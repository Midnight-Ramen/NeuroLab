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
import { recordingTimeline } from './SignalRecorder'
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
  readonly sampleRatesHz: { eeg: number; emg: number }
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
  private positionMs = 0
  private lastTickMs: number | null = null
  private readonly durationMs: number
  private readonly eegOffsets: number[]
  private readonly emgOffsets: number[]
  private eegIdx = 0
  private emgIdx = 0
  private lastSampleTimestampMs: number | null = null
  private latestEegSample: EEGSample | null = null
  private latestEmgSample: EMGSample | null = null
  private latestBandResult: BandPowerResult = EMPTY_BAND_RESULT

  constructor(recording: SignalRecording) {
    this.recording = structuredClone(recording)
    const timeline = recordingTimeline(recording)
    // JSON imports require strictly increasing timestamps. Trusted in-process legacy callers
    // may supply repeated timestamps; use their declared sampling clock for that stream.
    const offsets = (samples: { timestamp: number }[], rate: number) => {
      const increasing = samples.every((sample, i) => !i || sample.timestamp > samples[i - 1]!.timestamp)
      return samples.map((sample, i) => increasing ? sample.timestamp - timeline.startMs : i * 1000 / rate)
    }
    this.eegOffsets = offsets(recording.eegSamples, recording.metadata.eegSampleRateHz)
    this.emgOffsets = offsets(recording.emgSamples, recording.metadata.emgSampleRateHz)
    this.durationMs = Math.max(timeline.durationMs,
      this.eegOffsets.length ? this.eegOffsets.at(-1)! + 1000 / recording.metadata.eegSampleRateHz : 0,
      this.emgOffsets.length ? this.emgOffsets.at(-1)! + 1000 / recording.metadata.emgSampleRateHz : 0)
    this.id = `playback:${recording.metadata.id}`
    this.name = `Playback: ${recording.metadata.name}`
    this.sampleRateHz = recording.metadata.eegSampleRateHz || 250
    this.sampleRatesHz = { eeg: recording.metadata.eegSampleRateHz, emg: recording.metadata.emgSampleRateHz }
    this.supportsRawSamples = recording.emgSamples.some(s => s.raw !== null)
    this.psdAnalyzer = new WelchBandPowerAnalyzer(this.sampleRateHz, 256)
  }

  getRecording(): SignalRecording {
    return structuredClone(this.recording)
  }

  getSpeed(): 0.5 | 1 | 2 {
    return this.speed
  }

  setSpeed(nextSpeed: 0.5 | 1 | 2): void {
    if (![0.5, 1, 2].includes(nextSpeed)) throw new Error('Playback speed must be 0.5, 1 or 2.')
    this.speed = nextSpeed
  }

  getProgress(): number { return this.durationMs > 0 ? this.positionMs / this.durationMs : 0 }

  seek(progressRatio: number): void {
    if (!Number.isFinite(progressRatio)) throw new Error('Seek position must be finite.')
    this.positionMs = Math.max(0, Math.min(1, progressRatio)) * this.durationMs
    this.eegIdx = this.eegOffsets.findIndex(time => time >= this.positionMs)
    this.emgIdx = this.emgOffsets.findIndex(time => time >= this.positionMs)
    if (this.eegIdx < 0) this.eegIdx = this.eegOffsets.length
    if (this.emgIdx < 0) this.emgIdx = this.emgOffsets.length
    this.clearWindows()
    this.lastTickMs = null
    for (const listener of this.listeners) listener({ timestamp: Date.now(), isSimulated: true,
      quality: 'no-contact', bands: [], bandResult: EMPTY_BAND_RESULT })
  }

  private clearWindows(): void {
    for (const buffer of this.eegBuffers) buffer.clear()
    this.emgBuffer.clear()
    this.latestEegSample = null
    this.latestEmgSample = null
    this.latestBandResult = EMPTY_BAND_RESULT
    this.lastSampleTimestampMs = null
    this.thresholdLatch.reset()
  }

  async start(): Promise<void> {
    if (this.playing) return
    providerRegistry.connect(this)
    this.playing = true
    this.lastTickMs = Date.now()
    this.timerId = globalThis.setInterval(() => {
      this.stepPlayback(Date.now())
    }, 40) as unknown as number
  }

  async stop(): Promise<void> {
    this.playing = false
    this.lastTickMs = null
    this.thresholdLatch.reset()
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
    if (!this.playing || this.lastSampleTimestampMs === null || nowMs < this.lastSampleTimestampMs) return false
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
    if (this.durationMs <= 0) return null
    const elapsedMs = this.lastTickMs === null || nowMs <= this.lastTickMs ? 40 : nowMs - this.lastTickMs
    this.lastTickMs = nowMs
    const advanceMs = elapsedMs * this.speed
    let targetMs = this.positionMs + advanceMs
    if (this.positionMs >= this.durationMs) {
      this.positionMs = 0; this.eegIdx = 0; this.emgIdx = 0; this.clearWindows()
      targetMs = advanceMs
    }
    // A delayed tab can skip complete loops; process at most the tail and one current loop.
    if (targetMs > this.durationMs && targetMs - this.durationMs >= this.durationMs) {
      targetMs = this.durationMs + (targetMs % this.durationMs)
    }
    const consume = (endMs: number, wallEndMs: number) => {
      let delivered = false
      while (this.eegIdx < this.eegOffsets.length && this.eegOffsets[this.eegIdx]! < endMs) {
        const index = this.eegIdx++
        const recorded = this.recording.eegSamples[index]!
        for (let c = 0; c < 8; c++) this.eegBuffers[c]?.push(recorded.channels[c]!)
        this.latestEegSample = { ...recorded, channels: [...recorded.channels],
          recordedTimestamp: recorded.timestamp, timestamp: wallEndMs - (endMs - this.eegOffsets[index]!) / this.speed }
        delivered = true
      }
      const emgCal = calibrationStore.getActiveProfile('emg')
      while (this.emgIdx < this.emgOffsets.length && this.emgOffsets[this.emgIdx]! < endMs) {
        const index = this.emgIdx++
        const recorded = this.recording.emgSamples[index]!
        this.emgBuffer.push(recorded.raw ?? (recorded.musclePower / 1023) * 60)
        const norm = emgCal ? Number(normalizeWithCalibration(recorded.musclePower, emgCal, 1023).toFixed(3)) : recorded.normalizedActivation
        this.latestEmgSample = { ...recorded, recordedTimestamp: recorded.timestamp,
          timestamp: wallEndMs - (endMs - this.emgOffsets[index]!) / this.speed,
          normalizedActivation: norm,
          thresholdActive: this.thresholdLatch.update(norm, emgCal?.threshold ?? 0.35, emgCal?.releaseThreshold) }
        delivered = true
      }
      if (delivered) this.lastSampleTimestampMs = Math.max(this.latestEegSample?.timestamp ?? -Infinity, this.latestEmgSample?.timestamp ?? -Infinity)
    }
    if (targetMs > this.durationMs) {
      const remainder = targetMs - this.durationMs
      consume(this.durationMs, nowMs - remainder / this.speed)
      this.eegIdx = 0; this.emgIdx = 0; this.clearWindows()
      targetMs = remainder
    }
    consume(targetMs, nowMs)
    this.positionMs = targetMs
    const o1 = this.eegBuffers[4]?.toArray(512) ?? []
    if (o1.length >= 64) this.latestBandResult = this.psdAnalyzer.analyzeChannel(o1, false)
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
