import type {
  BandPowerResult,
  ChannelQuality,
  EEGSample,
  EMGSample,
  SignalQuality,
  SignalRecording,
} from '@/common/types/signal.types'
import { Float64RingBuffer } from './RingBuffer'
import { providerRegistry } from './ProviderRegistry'
import { ThresholdHysteresis } from './ThresholdHysteresis'
import {
  WelchBandPowerAnalyzer,
  calibrationStore,
  computeArtifactScore,
  normalizeWithCalibration,
} from './SignalProcessing'
import {
  EEG_CHANNEL_LABELS,
  SIGNAL_MAX_AGE_MS,
  type EEGSignalProvider,
  type EMGSignalProvider,
  type SignalStreamFrame,
} from './SignalProvider'

const EEG_PLAYBACK_CAPACITY = 512
const EMG_PLAYBACK_CAPACITY = 300

const EMPTY_BAND_RESULT: BandPowerResult = {
  bands: [
    { band: 'delta', power: 0, powerDb: -60, absolutePowerUv2: 0 },
    { band: 'theta', power: 0, powerDb: -60, absolutePowerUv2: 0 },
    { band: 'alpha', power: 0, powerDb: -60, absolutePowerUv2: 0 },
    { band: 'beta', power: 0, powerDb: -60, absolutePowerUv2: 0 },
    { band: 'gamma', power: 0, powerDb: -60, absolutePowerUv2: 0 },
  ],
  spectrum: [],
  totalPower: 0,
  peakFreqHz: 0,
  sampleCount: 0,
}

/**
 * Hardware-independent recorded-session playback provider implementing both EEGSignalProvider
 * and EMGSignalProvider so Signal Lab UI and future consumers (Blockly Phase 3, Game Studio
 * Phase 2A) replay local recordings through one unified provider contract.
 */
export class PlaybackSignalProvider implements EEGSignalProvider, EMGSignalProvider {
  private thresholdLatch = new ThresholdHysteresis()
  readonly id: string
  readonly name: string
  readonly kind = 'combined' as const
  readonly isSimulated = true
  readonly sampleRateHz: number
  readonly supportsRawSamples: boolean

  private readonly recording: SignalRecording
  private readonly eegBuffers: Float64RingBuffer[] = Array.from(
    { length: 8 },
    () => new Float64RingBuffer(EEG_PLAYBACK_CAPACITY),
  )
  private readonly emgBuffer = new Float64RingBuffer(EMG_PLAYBACK_CAPACITY)
  private readonly psdAnalyzer: WelchBandPowerAnalyzer
  private readonly listeners = new Set<(frame: SignalStreamFrame) => void>()

  private timerId: number | null = null
  private playing = false
  private speed: 0.5 | 1 | 2 = 1
  private eegIdx = 0
  private emgIdx = 0
  private lastSampleTimestampMs: number | null = null
  private latestEegSample: EEGSample | null = null
  private latestEmgSample: EMGSample | null = null
  private latestBandResult: BandPowerResult = EMPTY_BAND_RESULT

  constructor(recording: SignalRecording) {
    this.recording = recording
    this.id = `playback:${recording.metadata.id}`
    this.name = `Playback: ${recording.metadata.name}`
    this.sampleRateHz = recording.metadata.eegSampleRateHz || 250
    this.supportsRawSamples = recording.emgSamples.some(s => s.raw !== null)
    this.psdAnalyzer = new WelchBandPowerAnalyzer(this.sampleRateHz, 256)
  }

  getRecording(): SignalRecording {
    return this.recording
  }

  getSpeed(): 0.5 | 1 | 2 {
    return this.speed
  }

  setSpeed(nextSpeed: 0.5 | 1 | 2): void {
    this.speed = nextSpeed
  }

  getProgress(): number {
    const eegLen = this.recording.eegSamples.length
    const emgLen = this.recording.emgSamples.length
    if (eegLen > 0) return this.eegIdx / eegLen
    if (emgLen > 0) return this.emgIdx / emgLen
    return 0
  }

  seek(progressRatio: number): void {
    const clamped = Math.max(0, Math.min(0.99, progressRatio))
    this.eegIdx = Math.floor(clamped * this.recording.eegSamples.length)
    this.emgIdx = Math.floor(clamped * this.recording.emgSamples.length)
  }

  async start(): Promise<void> {
    if (this.playing) return
    providerRegistry.connect(this)
    this.playing = true
    this.lastSampleTimestampMs = Date.now()
    this.timerId = globalThis.setInterval(() => {
      this.stepPlayback(Date.now())
    }, 40) as unknown as number
  }

  async stop(): Promise<void> {
    this.playing = false
    providerRegistry.disconnect(this)
    if (this.timerId !== null) {
      globalThis.clearInterval(this.timerId)
      this.timerId = null
    }
  }

  isRunning(): boolean {
    return this.playing
  }

  isFresh(nowMs = Date.now()): boolean {
    if (this.lastSampleTimestampMs === null) return false
    return nowMs - this.lastSampleTimestampMs <= SIGNAL_MAX_AGE_MS
  }

  getLastSampleTimestamp(): number | null {
    return this.lastSampleTimestampMs
  }

  getLatestEEG(): EEGSample | null {
    return this.latestEegSample
  }

  getLatestBandResult(): BandPowerResult {
    return this.latestBandResult
  }

  getLatestEMG(): EMGSample | null {
    return this.latestEmgSample
  }

  getEEGChannelBuffer(channelIndex: number): Float64RingBuffer | undefined {
    return this.eegBuffers[channelIndex]
  }

  getEMGRawBuffer(): Float64RingBuffer {
    return this.emgBuffer
  }

  getArtifactScore(): number {
    const frontal = this.eegBuffers[0]?.toArray(256) ?? []
    return computeArtifactScore(frontal, this.latestBandResult.spectrum, 55)
  }

  getChannelQuality(): ChannelQuality[] {
    return EEG_CHANNEL_LABELS.map((_, channel) => ({
      channel,
      quality: 'good' as SignalQuality,
      impedance: 9000,
    }))
  }

  subscribe(listener: (frame: SignalStreamFrame) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Advances playback by one 40 ms slice scaled by playback speed, recomputing Welch PSD
   * and applying current active EMG calibration dynamically.
   */
  stepPlayback(nowMs = Date.now(), notifyListeners = true): SignalStreamFrame | null {
    const eegLen = this.recording.eegSamples.length
    const emgLen = this.recording.emgSamples.length
    if (eegLen === 0 && emgLen === 0) return null

    const eegStep = Math.max(1, Math.round(10 * this.speed))
    const emgStep = Math.max(1, Math.round(20 * this.speed))

    if (eegLen > 0) {
      for (let s = 0; s < eegStep; s += 1) {
        const frame = this.recording.eegSamples[this.eegIdx % eegLen]
        this.eegIdx = (this.eegIdx + 1) % eegLen
        if (frame) {
          for (let c = 0; c < 8; c += 1) {
            this.eegBuffers[c]?.push(frame.channels[c] ?? 0)
          }
          if (s === eegStep - 1) {
            this.latestEegSample = { timestamp: nowMs, channels: [...frame.channels] }
          }
        }
      }
      const o1 = this.eegBuffers[4]?.toArray(512) ?? []
      if (o1.length >= 64) {
        this.latestBandResult = this.psdAnalyzer.analyzeChannel(o1, false)
      }
    }

    if (emgLen > 0) {
      const emgCal = calibrationStore.getActiveProfile('emg')
      for (let s = 0; s < emgStep; s += 1) {
        const recorded = this.recording.emgSamples[this.emgIdx % emgLen]
        this.emgIdx = (this.emgIdx + 1) % emgLen
        if (recorded) {
          this.emgBuffer.push(recorded.raw ?? (recorded.musclePower / 1023) * 60)
          if (s === emgStep - 1) {
            const norm = emgCal
              ? Number(normalizeWithCalibration(recorded.musclePower, emgCal, 1023).toFixed(3))
              : recorded.normalizedActivation
            const threshold = emgCal?.threshold ?? 0.35
            this.latestEmgSample = {
              ...recorded,
              timestamp: nowMs,
              normalizedActivation: norm,
              thresholdActive: this.thresholdLatch.update(norm, threshold, emgCal?.releaseThreshold),
            }
          }
        }
      }
    }

    this.lastSampleTimestampMs = nowMs
    const outFrame: SignalStreamFrame = {
      timestamp: nowMs,
      isSimulated: true,
      ...(this.latestEegSample ? { eeg: this.latestEegSample } : {}),
      ...(this.latestEmgSample ? { emg: this.latestEmgSample } : {}),
      bands: this.latestBandResult.bands,
      bandResult: this.latestBandResult,
      quality: 'good',
    }

    if (notifyListeners) {
      for (const listener of this.listeners) {
        listener(outFrame)
      }
    }

    return outFrame
  }
}
