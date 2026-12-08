import type { CalibrationProfile, EEGSample, EMGSample, SignalRecording } from '@/common/types/signal.types'
import { calibrationStore, isValidCalibrationProfile } from './SignalProcessing'
import { ObjectRingBuffer } from './RingBuffer'

const RECORDINGS_STORAGE_KEY = 'neurolab:recordings'
const MAX_SAVED_RECORDINGS = 5
const MAX_RECORDED_EEG_FRAMES = 6000
const MAX_RECORDED_EMG_FRAMES = 12000
const MAX_IMPORT_BYTES = 5_000_000
const SYNTHETIC_NOTE = 'Synthetic preview recording — generated locally, not physiological data.'
type CalibrationSnapshot = { eeg: CalibrationProfile | null; emg: CalibrationProfile | null }
const copyCalibration = (snapshot: CalibrationSnapshot): CalibrationSnapshot => ({
  eeg: snapshot.eeg ? { ...snapshot.eeg } : null, emg: snapshot.emg ? { ...snapshot.emg } : null,
})
const copyEEG = (sample: EEGSample): EEGSample => ({ ...sample, channels: [...sample.channels] })

/** Epoch milliseconds shared across streams. End is exclusive (last sample + its period). Gaps remain gaps. */
export function recordingTimeline(recording: Pick<SignalRecording, 'metadata' | 'eegSamples' | 'emgSamples'>) {
  const { eegSamples: eeg, emgSamples: emg, metadata: meta } = recording
  const starts = [eeg[0]?.timestamp, emg[0]?.timestamp].filter((v): v is number => v !== undefined)
  const ends = [eeg.length ? eeg[eeg.length - 1]!.timestamp + 1000 / meta.eegSampleRateHz : undefined,
    emg.length ? emg[emg.length - 1]!.timestamp + 1000 / meta.emgSampleRateHz : undefined].filter((v): v is number => v !== undefined)
  const startMs = starts.length ? Math.min(...starts) : 0
  const endMs = ends.length ? Math.max(...ends) : startMs
  return { startMs, endMs, durationMs: endMs - startMs }
}

export class SignalSessionRecorder {
  private eegSamples = new ObjectRingBuffer<EEGSample>(MAX_RECORDED_EEG_FRAMES)
  private emgSamples = new ObjectRingBuffer<EMGSample>(MAX_RECORDED_EMG_FRAMES)
  private startTimeMs = 0
  private recording = false
  private calibration: CalibrationSnapshot = { eeg: null, emg: null }
  isRecording(): boolean { return this.recording }
  start(): void {
    this.eegSamples.clear(); this.emgSamples.clear()
    this.startTimeMs = Date.now()
    this.calibration = copyCalibration(calibrationStore.getSnapshot())
    this.recording = true
  }
  appendEEG(samples: EEGSample[]): void {
    if (this.recording) for (const sample of samples) this.eegSamples.push(copyEEG(sample))
  }
  appendEMG(samples: EMGSample[]): void {
    if (this.recording) for (const sample of samples) this.emgSamples.push({ ...sample })
  }
  getStats(nowMs = Date.now()) {
    return { durationMs: this.recording ? Math.max(0, nowMs - this.startTimeMs) : 0,
      eegCount: this.eegSamples.length, emgCount: this.emgSamples.length }
  }
  stop(name?: string): SignalRecording {
    this.recording = false
    const now = Date.now()
    const recording: SignalRecording = { version: 1, note: SYNTHETIC_NOTE,
      metadata: { id: `rec_${crypto.randomUUID()}`, name: name?.trim() || `Synthetic Session ${new Date(now).toLocaleTimeString()}`,
        recordedAt: new Date(now).toISOString(), durationMs: 0, eegSampleRateHz: 250, emgSampleRateHz: 500,
        eegFrameCount: this.eegSamples.length, emgFrameCount: this.emgSamples.length, isSimulated: true,
        calibrationSnapshot: copyCalibration(this.calibration) },
      eegSamples: this.eegSamples.toArray(), emgSamples: this.emgSamples.toArray() }
    recording.metadata.durationMs = recordingTimeline(recording).durationMs
    return recording
  }
}

function validTime(timestamp: unknown): timestamp is number {
  return typeof timestamp === 'number' && Number.isFinite(timestamp) && timestamp >= 0 && timestamp <= Number.MAX_SAFE_INTEGER
}
function isValidEEGSample(item: unknown): item is EEGSample {
  if (!item || typeof item !== 'object') return false
  const s = item as EEGSample
  return validTime(s.timestamp) && Array.isArray(s.channels) && s.channels.length === 8 &&
    s.channels.every(v => Number.isFinite(v) && Math.abs(v) <= 10000)
}
function isValidEMGSample(item: unknown): item is EMGSample {
  if (!item || typeof item !== 'object') return false
  const s = item as EMGSample
  return validTime(s.timestamp) && (s.raw === null || (Number.isFinite(s.raw) && Math.abs(s.raw) <= 10000)) &&
    Number.isFinite(s.musclePower) && s.musclePower >= 0 && s.musclePower <= 1023 &&
    Number.isFinite(s.normalizedActivation) && s.normalizedActivation >= 0 && s.normalizedActivation <= 1 &&
    typeof s.thresholdActive === 'boolean' && (s.rms === undefined || (Number.isFinite(s.rms) && s.rms >= 0 && s.rms <= 10000))
}
function monotonic(samples: { timestamp: number }[]): boolean {
  return samples.every((s, i) => i === 0 || s.timestamp > samples[i - 1]!.timestamp)
}
function validRate(rate: unknown): rate is number {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0 && rate <= 10000
}

export function validateRecordingJson(rawJson: string): { recording: SignalRecording | null; error: string | null } {
  const reject = (error: string) => ({ recording: null, error })
  if (new TextEncoder().encode(rawJson).byteLength > MAX_IMPORT_BYTES) return reject('Recording exceeds the 5 MB local import limit.')
  try {
    const r = JSON.parse(rawJson) as SignalRecording
    if (!r || r.version !== 1 || !r.metadata) return reject('Unrecognized NeuroLab recording schema (expected version 1).')
    const m = r.metadata
    if (m.isSimulated !== true) return reject('Only explicitly synthetic recordings are supported in this phase.')
    if (typeof m.id !== 'string' || !m.id.trim() || m.id.length > 200 || typeof m.name !== 'string' || !m.name.trim() || m.name.length > 200 ||
      typeof m.recordedAt !== 'string' || !Number.isFinite(Date.parse(m.recordedAt)) || !Number.isFinite(m.durationMs) || m.durationMs <= 0 ||
      !validRate(m.eegSampleRateHz) || !validRate(m.emgSampleRateHz)) return reject('Invalid recording metadata, date or sampling rate.')
    if (!Array.isArray(r.eegSamples) || !Array.isArray(r.emgSamples) || r.eegSamples.length > MAX_RECORDED_EEG_FRAMES || r.emgSamples.length > MAX_RECORDED_EMG_FRAMES ||
      !r.eegSamples.every(isValidEEGSample) || !r.emgSamples.every(isValidEMGSample) || !monotonic(r.eegSamples) || !monotonic(r.emgSamples)) {
      return reject('Invalid signal values, frame limits or non-increasing timestamps. The complete file was rejected.')
    }
    if (!r.eegSamples.length && !r.emgSamples.length) return reject('Recording contains no signal frames.')
    const snapshot = m.calibrationSnapshot
    if (snapshot !== undefined && (!snapshot || !['eeg', 'emg'].every(target => {
      const key = target as 'eeg' | 'emg'
      return snapshot[key] === null || isValidCalibrationProfile(snapshot[key], key)
    }))) return reject('Invalid recorded calibration snapshot.')
    if (typeof r.note !== 'string' || r.note.length > 2000) return reject('Invalid recording note.')
    const timeline = recordingTimeline(r)
    if (!Number.isFinite(timeline.durationMs) || timeline.durationMs <= 0 || timeline.durationMs > 3_600_000) return reject('Invalid recording timeline (maximum one hour including gaps).')
    // Version 1 counts/duration were advisory. Canonicalize from the validated sample timeline.
    return { recording: { version: 1, note: r.note,
      metadata: { id: m.id, name: m.name.trim(), recordedAt: m.recordedAt, durationMs: timeline.durationMs,
        eegSampleRateHz: m.eegSampleRateHz, emgSampleRateHz: m.emgSampleRateHz,
        eegFrameCount: r.eegSamples.length, emgFrameCount: r.emgSamples.length, isSimulated: true,
        ...(snapshot ? { calibrationSnapshot: copyCalibration(snapshot) } : {}) },
      eegSamples: r.eegSamples.map(copyEEG), emgSamples: r.emgSamples.map(s => ({ ...s })) }, error: null }
  } catch { return reject('Invalid JSON file format.') }
}

class LocalRecordingStorage {
  list(): SignalRecording[] {
    try {
      const arr: unknown = JSON.parse(localStorage.getItem(RECORDINGS_STORAGE_KEY) ?? '[]')
      if (!Array.isArray(arr)) return []
      return arr.slice(0, MAX_SAVED_RECORDINGS).flatMap(item => {
        const check = validateRecordingJson(JSON.stringify(item))
        return check.recording ? [check.recording] : []
      })
    } catch { return [] }
  }
  save(recording: SignalRecording): SignalRecording[] {
    // Use one cutoff for both streams; never truncate at different time origins.
    const cutoff = Math.max(recording.eegSamples.at(-2500)?.timestamp ?? -Infinity,
      recording.emgSamples.at(-4000)?.timestamp ?? -Infinity)
    const eegSamples = recording.eegSamples.filter(s => s.timestamp >= cutoff).map(copyEEG)
    const emgSamples = recording.emgSamples.filter(s => s.timestamp >= cutoff).map(s => ({ ...s }))
    const compact = { ...recording, metadata: { ...recording.metadata }, eegSamples, emgSamples }
    compact.metadata.durationMs = recordingTimeline(compact).durationMs
    const check = validateRecordingJson(JSON.stringify(compact))
    if (!check.recording) throw new Error(check.error ?? 'Invalid recording.')
    const next = [check.recording, ...this.list().filter(r => r.metadata.id !== recording.metadata.id)].slice(0, MAX_SAVED_RECORDINGS)
    while (next.length) {
      try { localStorage.setItem(RECORDINGS_STORAGE_KEY, JSON.stringify(next)); return next }
      catch {
        if (next.length === 1) throw new Error('Local recording storage unavailable or full. Export the recording JSON to preserve it.')
        next.pop()
      }
    }
    return []
  }
  remove(id: string): SignalRecording[] {
    const next = this.list().filter(r => r.metadata.id !== id)
    localStorage.setItem(RECORDINGS_STORAGE_KEY, JSON.stringify(next))
    return next
  }
  clear(): void { try { localStorage.removeItem(RECORDINGS_STORAGE_KEY) } catch { /* Storage unavailable. */ } }
}
export const recordingStorage = new LocalRecordingStorage()
