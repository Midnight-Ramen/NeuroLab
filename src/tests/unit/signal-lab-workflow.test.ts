import { describe, it, expect, beforeEach } from 'vitest'
import {
  PlaybackSignalProvider,
  SignalSessionRecorder,
  SyntheticEEGProvider,
  SyntheticEMGProvider,
  buildCalibrationProfile,
  calibrationStore,
  SIGNAL_MAX_AGE_MS,
  evaluateSignalFreshness,
  recordingStorage,
  signalSessionService,
  validateRecordingJson,
} from '@/services/signals'
import { safetyManager } from '@/services/safety/SafetyManager'

describe('Phase 2 Providers, Calibration, Recording, and Safety Integration', () => {
  beforeEach(() => {
    localStorage.clear()
    calibrationStore.resetForTests()
    recordingStorage.clear()
    safetyManager.resetForTests()
    signalSessionService.resetToIdle()
  })

  it('SyntheticEEGProvider shifts spectral dominance across presets and detects poor contact', () => {
    const provider = new SyntheticEEGProvider({ preset: 'alpha-relaxed', noiseLevel: 0.05 })
    provider.stepSamples(256, 1000, false)
    const alphaBands = provider.getLatestBandResult().bands
    const alphaDominant = alphaBands.reduce((a, b) => (b.power > a.power ? b : a))
    expect(alphaDominant.band).toBe('alpha')

    provider.updateConfig({ preset: 'beta-focused' })
    provider.stepSamples(512, 3000, false)
    const betaBands = provider.getLatestBandResult().bands
    const betaDominant = betaBands.reduce((a, b) => (b.power > a.power ? b : a))
    expect(betaDominant.band).toBe('beta')

    provider.updateConfig({ artifactMode: 'loose-contact' })
    expect(provider.getOverallQuality()).toBe('poor')
  })

  it('SyntheticEMGProvider separates raw mV, RMS, muscle power, calibration, and thresholds', () => {
    const provider = new SyntheticEMGProvider({
      preset: 'strong',
      contractionLevel: 0.9,
      thresholdNormalized: 0.3,
    })
    const frames = provider.stepSamples(300, 2000, false)
    const latest = frames[frames.length - 1]
    expect(latest).toBeDefined()
    expect(latest?.raw).not.toBeNull()
    expect(latest?.rms).toBeGreaterThan(5)
    expect(latest?.musclePower).toBeGreaterThan(200)
    expect(latest?.normalizedActivation).toBeGreaterThan(0.2)
    expect(latest?.thresholdActive).toBe(true)

    provider.updateConfig({ preset: 'idle', contractionLevel: 0.05 })
    const idleFrames = provider.stepSamples(500, 3000, false)
    const idleLatest = idleFrames[idleFrames.length - 1]
    expect(idleLatest?.normalizedActivation).toBeLessThan(0.25)
    expect(idleLatest?.thresholdActive).toBe(false)
  })

  it('disarms armed outputs when signal exceeds SIGNAL_MAX_AGE_MS and never auto-rearms', () => {
    expect(evaluateSignalFreshness(1000, 1000 + SIGNAL_MAX_AGE_MS - 1, false).isFresh).toBe(true)
    expect(evaluateSignalFreshness(1000, 1000 + SIGNAL_MAX_AGE_MS + 1, false).isFresh).toBe(false)

    signalSessionService.publishTelemetry({ sourceKind: 'synthetic', isSimulated: true,
      quality: { overall: 'good', channels: [], artifactMode: 'none', artifactScore: 0, dropoutActive: false, lastSampleTimestamp: Date.now() },
      eeg: { timestamp: Date.now(), channels: [0,0,0,0,0,0,0,0] },
    })
    expect(safetyManager.arm()).toBe(true)
    expect(safetyManager.isOutputPermitted()).toBe(true)

    signalSessionService.updateReport(
      {
        overall: 'no-contact',
        channels: [],
        artifactMode: 'dropout',
        artifactScore: 1,
        dropoutActive: true,
        lastSampleTimestamp: 1000,
      },
      1000 + SIGNAL_MAX_AGE_MS + 50,
    )

    expect(safetyManager.getSnapshot().signalFresh).toBe(false)
    expect(safetyManager.getSnapshot().isArmed).toBe(false)
    expect(safetyManager.isOutputPermitted()).toBe(false)
    expect(safetyManager.arm()).toBe(false)

    // Recovery restores freshness only; outputs remain safely disarmed until manual arm()
    signalSessionService.publishTelemetry(
      { sourceKind: 'synthetic', isSimulated: true,
        eeg: { timestamp: 5000, channels: [0,0,0,0,0,0,0,0] },
        quality: {
        overall: 'good',
        channels: [],
        artifactMode: 'none',
        artifactScore: 0.05,
        dropoutActive: false,
        lastSampleTimestamp: 5000,
      } },
      5020,
    )
    expect(safetyManager.getSnapshot().signalFresh).toBe(true)
    expect(safetyManager.getSnapshot().isArmed).toBe(false)
    expect(safetyManager.isOutputPermitted()).toBe(false)
  })

  it('records, persists, validates, and rejects malformed signal recordings', () => {
    const eeg = new SyntheticEEGProvider({ preset: 'alpha-relaxed' })
    const emg = new SyntheticEMGProvider({ preset: 'moderate' })
    const recorder = new SignalSessionRecorder()

    recorder.start()
    recorder.appendEEG(eeg.stepSamples(30, 1000, false))
    recorder.appendEMG(emg.stepSamples(40, 1000, false))
    const saved = recorder.stop('Unit Recording')

    expect(saved.metadata.isSimulated).toBe(true)
    expect(saved.eegSamples.length).toBe(30)
    expect(saved.emgSamples.length).toBe(40)

    const list = recordingStorage.save(saved)
    expect(list).toHaveLength(1)
    expect(recordingStorage.list()[0]?.metadata.name).toBe('Unit Recording')

    const validImport = validateRecordingJson(JSON.stringify(saved))
    expect(validImport.error).toBeNull()
    expect(validImport.recording?.eegSamples).toHaveLength(30)

    const badSchema = validateRecordingJson('{"version": 99}')
    expect(badSchema.recording).toBeNull()
    expect(badSchema.error).toBeTruthy()
  })

  it('provides headless access to calibrated EMG, threshold edges, EEG bands, playback, and STOP state', () => {
    const eeg = new SyntheticEEGProvider({ preset: 'alpha-relaxed', noiseLevel: 0.05 })
    const emg = new SyntheticEMGProvider({ preset: 'strong', contractionLevel: 0.9 })
    const recorder = new SignalSessionRecorder()

    recorder.start()
    recorder.appendEEG(eeg.stepSamples(128, 1000, false))
    recorder.appendEMG(emg.stepSamples(200, 1000, false))
    const saved = recorder.stop('Headless Consumer Recording')

    const emgProfile = buildCalibrationProfile('emg', [60, 70, 65], [700, 740, 720], true)
    calibrationStore.saveProfile(emgProfile)

    const playback = new PlaybackSignalProvider(saved)
    playback.setSpeed(2)
    let frame = null
    for (let step = 0; step < 4; step += 1) {
      frame = playback.stepPlayback(2000 + step * 40, false)
    }
    expect(frame).not.toBeNull()
    expect(playback.getLatestEEG()).not.toBeNull()
    expect(playback.getLatestEMG()).not.toBeNull()

    const snapshots: boolean[] = []
    const unsub = signalSessionService.subscribeTelemetry(() => {
      snapshots.push(signalSessionService.getTelemetry().emg.thresholdJustTriggered)
    })

    const t1 = signalSessionService.publishTelemetry(
      {
        sourceKind: 'playback',
        isSimulated: true,
        quality: {
          overall: 'good',
          channels: playback.getChannelQuality(),
          artifactMode: 'none',
          artifactScore: 0.04,
          dropoutActive: false,
          lastSampleTimestamp: 2000,
        },
        eeg: { ...playback.getLatestEEG()!, timestamp: 2000 },
        bands: playback.getLatestBandResult().bands,
        peakFreqHz: playback.getLatestBandResult().peakFreqHz,
        emg: {
          timestamp: 2000,
          raw: 32,
          musclePower: 680,
          normalizedActivation: 0.94,
          thresholdActive: true,
          rms: 34,
        },
      },
      2010,
    )

    expect(t1.calibration.emg?.id).toBe(emgProfile.id)
    expect(t1.emg.calibratedActivation).toBe(0.94)
    expect(t1.emg.thresholdJustTriggered).toBe(true)
    expect(t1.emg.thresholdEventCount).toBe(1)
    expect(t1.bands.find(b => b.band === 'alpha')?.power).toBeGreaterThan(0.5)
    expect(t1.quality.isFresh).toBe(true)
    expect(snapshots).toContain(true)

    safetyManager.emergencyStop('Headless STOP verification')
    expect(signalSessionService.getTelemetry().safety.stopLatch).toBe(true)
    expect(signalSessionService.getTelemetry().safety.isStopped).toBe(true)
    unsub()
  })
})
