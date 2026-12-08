import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SignalSessionRecorder, recordingStorage, validateRecordingJson } from '@/services/signals/SignalRecorder'
import { PlaybackSignalProvider } from '@/services/signals/PlaybackProvider'
import { buildCalibrationProfile, calibrationStore } from '@/services/signals/SignalProcessing'
import type { SignalRecording } from '@/common/types/signal.types'
import { signalSessionService } from '@/services/signals/SignalSessionService'

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); calibrationStore.resetForTests() })
afterEach(() => { signalSessionService.resetToIdle(); vi.clearAllTimers(); vi.useRealTimers() })
const fixture = (): SignalRecording => ({ version: 1, note: 'Synthetic gap fixture',
  metadata: { id: 'gap', name: 'Synthetic gaps', recordedAt: new Date().toISOString(), durationMs: 2004,
    eegSampleRateHz: 250, emgSampleRateHz: 500, eegFrameCount: 2, emgFrameCount: 2, isSimulated: true },
  eegSamples: [1000, 3000].map(timestamp => ({ timestamp, channels: [1,2,3,4,5,6,7,8] })),
  emgSamples: [1000, 3000].map(timestamp => ({ timestamp, raw: 2, musclePower: 200, normalizedActivation: 0.2, thresholdActive: false })),
})

it('keeps recording calibration from start and clones captured sample values', () => {
  const original = buildCalibrationProfile('emg', [10], [500])
  calibrationStore.saveProfile(original)
  const recorder = new SignalSessionRecorder()
  recorder.start()
  const sample = fixture().eegSamples[0]!
  recorder.appendEEG([sample])
  sample.channels[0] = 999
  calibrationStore.clearProfile('emg')
  const recording = recorder.stop()
  expect(recording.metadata.calibrationSnapshot?.emg).toEqual(original)
  expect(recording.eegSamples[0]?.channels[0]).toBe(1)
})

it('preserves a long timestamp gap and original epochs while expiring delivered activation', async () => {
  const playback = new PlaybackSignalProvider(fixture())
  signalSessionService.setRequiredStreams(['eeg', 'emg'])
  await playback.start()
  vi.advanceTimersByTime(40)
  expect(playback.getLatestEEG()?.recordedTimestamp).toBe(1000)
  expect(signalSessionService.getTelemetry().quality.isFresh).toBe(true)
  vi.advanceTimersByTime(1000)
  expect(playback.getLatestEEG()?.recordedTimestamp).toBe(1000)
  expect(signalSessionService.getTelemetry().quality.isFresh).toBe(false)
  expect(signalSessionService.getTelemetry().emg.calibratedActivation).toBe(0)
  // Advance just beyond the second sample, before the exclusive 2004 ms loop boundary.
  playback.stepPlayback(Date.now() + 961)
  expect(playback.getLatestEEG()?.recordedTimestamp).toBe(3000)
  await playback.stop()
})

it('clears samples, analysis and action validity synchronously on seek, including paused playback', async () => {
  const playback = new PlaybackSignalProvider(fixture())
  await playback.start()
  vi.advanceTimersByTime(40)
  playback.seek(0.5)
  expect(playback.getLatestEMG()).toBeNull()
  expect(playback.getLatestBandResult().sampleCount).toBe(0)
  expect(signalSessionService.getTelemetry().quality.isFresh).toBe(false)
  await playback.stop()
})

it('rejects an entire mixed-validity file, repeated timestamps and invalid calibration metadata', () => {
  const recording = fixture()
  recording.emgSamples[1]!.normalizedActivation = -0.1
  expect(validateRecordingJson(JSON.stringify(recording)).recording).toBeNull()
  recording.emgSamples[1]!.normalizedActivation = 0.1
  recording.eegSamples[1]!.timestamp = 1000
  expect(validateRecordingJson(JSON.stringify(recording)).recording).toBeNull()
  recording.eegSamples[1]!.timestamp = 3000
  recording.metadata.calibrationSnapshot = { eeg: null, emg: { ...buildCalibrationProfile('emg', [10], [500]), threshold: 2 } }
  expect(validateRecordingJson(JSON.stringify(recording)).recording).toBeNull()
})

it('reports storage failure without mutating or silently losing the supplied recording', () => {
  const recording = fixture()
  const original = structuredClone(recording)
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota') })
  try { expect(() => recordingStorage.save(recording)).toThrow(/Export/); expect(recording).toEqual(original) }
  finally { write.mockRestore() }
})
