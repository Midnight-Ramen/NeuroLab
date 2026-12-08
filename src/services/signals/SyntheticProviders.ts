import type {
  ArtifactSimulationMode,
  BandPowerResult,
  ChannelQuality,
  EEGSample,
  EEGWavePreset,
  EMGBurstPreset,
  EMGSample,
  SignalQuality,
} from '@/common/types/signal.types'
import { Float64RingBuffer } from './RingBuffer'
import { providerRegistry } from './ProviderRegistry'
import { ThresholdHysteresis } from './ThresholdHysteresis'
import {
  BiquadNotchFilter,
  WelchBandPowerAnalyzer,
  calibrationStore,
  computeArtifactScore,
  computeRMS,
  normalizeWithCalibration,
} from './SignalProcessing'
import {
  EEG_CHANNEL_LABELS,
  SIGNAL_MAX_AGE_MS,
  classifyImpedanceQuality,
  type EEGSignalProvider,
  type EMGSignalProvider,
  type SignalStreamFrame,
} from './SignalProvider'

const EEG_BUFFER_CAPACITY = 1024 // ~4.1 s @ 250 Hz
const EEG_ANALYSIS_WINDOW = 512 // 2.048 s -> 3 overlapping 256-pt Welch segments
const EMG_BUFFER_CAPACITY = 1000 // 2.0 s @ 500 Hz
const EMG_RMS_WINDOW = 50 // 100 ms @ 500 Hz

const BASE_CHANNEL_IMPEDANCES = [6200, 7400, 9100, 11800, 14200, 8900, 12400, 9800]

function deterministicNoise(sampleIndex: number, channel: number): number {
  const x = Math.sin(sampleIndex * 12.9898 + channel * 78.233) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

/** Deliver on the sample clock, not overlapping backdated wall-clock batches after timer jitter. */
function timedBatch(previousMs: number | null, nowMs: number, rateHz: number) {
  const period = 1000 / rateHz
  const due = Math.floor((nowMs - (previousMs ?? nowMs)) / period)
  if (due <= 0) return null
  const limit = Math.round(rateHz * 0.16)
  return { count: Math.min(limit, due), endMs: due > limit ? nowMs : previousMs! + due * period }
}

function getPresetBandGains(preset: EEGWavePreset): {
  delta: number
  theta: number
  alpha: number
  beta: number
  gamma: number
} {
  switch (preset) {
    case 'alpha-relaxed':
      return { delta: 0.35, theta: 0.5, alpha: 1.55, beta: 0.55, gamma: 0.3 }
    case 'beta-focused':
      return { delta: 0.25, theta: 0.35, alpha: 0.55, beta: 1.55, gamma: 0.65 }
    case 'theta-slow':
      return { delta: 0.55, theta: 1.55, alpha: 0.55, beta: 0.4, gamma: 0.25 }
    case 'delta-deep':
      return { delta: 1.6, theta: 0.65, alpha: 0.35, beta: 0.25, gamma: 0.2 }
    case 'mixed':
      return { delta: 0.5, theta: 0.65, alpha: 1.0, beta: 0.85, gamma: 0.4 }
  }
}

export interface SyntheticEEGConfig {
  preset: EEGWavePreset
  alphaGain: number
  noiseLevel: number
  artifactMode: ArtifactSimulationMode
  notch60Hz: boolean
}

/**
 * Ring-buffered 8-channel synthetic EEG acquisition provider running at 250 Hz.
 * Pre-computes true Hz multi-band oscillations, artifact injection, and Welch PSD.
 */
export class SyntheticEEGProvider implements EEGSignalProvider {
  readonly id = 'synthetic-eeg'
  readonly name = 'Synthetic EEG (250 Hz)'
  readonly kind = 'eeg' as const
  readonly isSimulated = true
  readonly sampleRateHz = 250

  private config: SyntheticEEGConfig = {
    preset: 'mixed',
    alphaGain: 1.0,
    noiseLevel: 0.2,
    artifactMode: 'none',
    notch60Hz: false,
  }

  private readonly channelBuffers: Float64RingBuffer[] = Array.from(
    { length: 8 },
    () => new Float64RingBuffer(EEG_BUFFER_CAPACITY),
  )
  private readonly notchFilters: BiquadNotchFilter[] = Array.from(
    { length: 8 },
    () => new BiquadNotchFilter(250, 60, 10),
  )
  private readonly analysisScratch = new Float64Array(EEG_ANALYSIS_WINDOW)
  private readonly psdAnalyzer = new WelchBandPowerAnalyzer(250, 256)

  private listeners = new Set<(frame: SignalStreamFrame) => void>()
  private timerId: number | null = null
  private running = false
  private sampleIndex = 0
  private lastSampleTimestampMs: number | null = null
  private latestSample: EEGSample | null = null
  private latestBandResult: BandPowerResult = this.psdAnalyzer.analyzeChannel(
    new Float64Array(256),
    false,
  )

  constructor(initialConfig?: Partial<SyntheticEEGConfig>) {
    if (initialConfig) {
      this.config = { ...this.config, ...initialConfig }
    }
    this.seedInitialWindow(Date.now())
  }

  getConfig(): SyntheticEEGConfig {
    return { ...this.config }
  }

  updateConfig(partial: Partial<SyntheticEEGConfig>): void {
    const prevNotch = this.config.notch60Hz
    const prevDropout = this.config.artifactMode === 'dropout'
    this.config = { ...this.config, ...partial }
    if (prevNotch !== this.config.notch60Hz) {
      for (const filter of this.notchFilters) filter.reset()
    }
    if (prevDropout && this.config.artifactMode !== 'dropout' && this.running) {
      this.lastSampleTimestampMs = Date.now()
    }
  }

  /** Pre-fills the ring buffers with coherent 250 Hz synthetic history so Welch PSD is immediate. */
  seedInitialWindow(nowMs = Date.now()): void {
    for (const buf of this.channelBuffers) buf.clear()
    for (const filter of this.notchFilters) filter.reset()
    this.sampleIndex = 0
    this.stepSamples(EEG_ANALYSIS_WINDOW, nowMs, false)
  }

  async start(): Promise<void> {
    if (this.running) return
    providerRegistry.connect(this)
    this.running = true
    this.lastSampleTimestampMs = Date.now()
    this.timerId = globalThis.setInterval(() => {
      const batch = timedBatch(this.lastSampleTimestampMs, Date.now(), this.sampleRateHz)
      if (batch) this.stepSamples(batch.count, batch.endMs, true)
    }, 40) as unknown as number
  }

  async stop(): Promise<void> {
    this.running = false
    providerRegistry.disconnect(this)
    if (this.timerId !== null) {
      globalThis.clearInterval(this.timerId)
      this.timerId = null
    }
  }

  isRunning(): boolean {
    return this.running
  }

  isFresh(nowMs = Date.now()): boolean {
    if (!this.running || this.lastSampleTimestampMs === null || nowMs < this.lastSampleTimestampMs) return false
    return nowMs - this.lastSampleTimestampMs <= SIGNAL_MAX_AGE_MS
  }

  getLastSampleTimestamp(): number | null {
    return this.lastSampleTimestampMs
  }

  getLatestEEG(): EEGSample | null {
    return this.latestSample
  }

  getLatestSample(): EEGSample | null {
    return this.latestSample
  }

  getLatestBandResult(): BandPowerResult {
    return this.latestBandResult
  }

  getArtifactScore(): number {
    if (this.config.artifactMode === 'dropout') return 1
    const frontal = this.channelBuffers[0]
    if (!frontal) return 0
    const written = frontal.copyLatestInto(this.analysisScratch)
    const slice = written === this.analysisScratch.length ? this.analysisScratch : this.analysisScratch.subarray(0, written)
    return computeArtifactScore(slice, this.latestBandResult.spectrum, 55)
  }

  getChannelSnapshot(channelIndex: number, count = 250): number[] {
    return this.channelBuffers[channelIndex]?.toArray(count) ?? []
  }

  getChannelBuffer(channelIndex: number): Float64RingBuffer | undefined {
    return this.channelBuffers[channelIndex]
  }

  getChannelQuality(): ChannelQuality[] {
    return EEG_CHANNEL_LABELS.map((_, idx) => {
      let ohms = BASE_CHANNEL_IMPEDANCES[idx] ?? 9000
      if (this.config.artifactMode === 'mains-60hz') {
        ohms = ohms + (idx % 2 === 0 ? 14_000 : 8_000)
      } else if (this.config.artifactMode === 'loose-contact') {
        ohms = idx === 2 || idx === 4 || idx === 6 ? 115_000 : ohms + 18_000
      } else if (this.config.artifactMode === 'dropout') {
        ohms = 320_000
      }
      return {
        channel: idx,
        impedance: ohms,
        quality: classifyImpedanceQuality(ohms),
      }
    })
  }

  getOverallQuality(): SignalQuality {
    const qualities = this.getChannelQuality()
    if (qualities.every(q => q.quality === 'no-contact')) return 'no-contact'
    if (qualities.some(q => q.quality === 'no-contact' || q.quality === 'poor')) return 'poor'
    if (qualities.some(q => q.quality === 'fair')) return 'fair'
    return 'good'
  }

  subscribe(listener: (frame: SignalStreamFrame) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Advances synthetic EEG synthesis by `count` samples at 250 Hz.
   * Exposed publicly for deterministic unit tests and timed batch playback.
   */
  stepSamples(count: number, nowMs = Date.now(), notifyListeners = true): EEGSample[] {
    if (this.config.artifactMode === 'dropout') {
      // Simulate lost signal stream: do not advance lastSampleTimestampMs so watchdog detects stale
      for (let s = 0; s < count; s += 1) {
        for (let ch = 0; ch < 8; ch += 1) {
          this.channelBuffers[ch]?.push(0)
        }
      }
      this.latestSample = {
        timestamp: this.lastSampleTimestampMs ?? nowMs,
        channels: [0, 0, 0, 0, 0, 0, 0, 0],
      }
      if (notifyListeners) {
        this.latestBandResult = this.psdAnalyzer.analyzeChannel(new Float64Array(256), false)
        for (const listener of this.listeners) listener({ timestamp: nowMs, isSimulated: true, quality: 'no-contact', artifactMode: 'dropout' })
      }
      return []
    }

    const gains = getPresetBandGains(this.config.preset)
    const generated: EEGSample[] = []

    for (let s = 0; s < count; s += 1) {
      const idx = this.sampleIndex
      const t = idx / this.sampleRateHz
      this.sampleIndex += 1

      const tuple: [number, number, number, number, number, number, number, number] = [
        0, 0, 0, 0, 0, 0, 0, 0,
      ]

      for (let ch = 0; ch < 8; ch += 1) {
        const chPhase = ch * 0.45
        const occipitalBoost = ch === 4 || ch === 5 ? 1.25 : 1.0
        const frontalBoost = ch === 0 || ch === 1 ? 1.2 : 1.0

        const delta = Math.sin(2 * Math.PI * 2.2 * t + chPhase) * 8 * gains.delta
        const theta = Math.sin(2 * Math.PI * 6.0 * t + chPhase * 1.1) * 9 * gains.theta
        const alpha =
          Math.sin(2 * Math.PI * 10.0 * t + chPhase * 0.8) *
          18 *
          gains.alpha *
          this.config.alphaGain *
          occipitalBoost
        const beta =
          Math.sin(2 * Math.PI * 19.0 * t + chPhase * 1.4) *
          10 *
          gains.beta *
          frontalBoost
        const gamma = Math.sin(2 * Math.PI * 38.0 * t + chPhase * 1.9) * 5 * gains.gamma
        const noise = deterministicNoise(idx, ch) * 14 * this.config.noiseLevel

        let artifact = 0
        if (this.config.artifactMode === 'mains-60hz') {
          artifact += Math.sin(2 * Math.PI * 60 * t + ch * 0.2) * 26
        } else if (this.config.artifactMode === 'eye-blink') {
          // Periodic 0.35 Hz smooth frontal eye blink every ~2.85 s
          const phaseInBlink = idx % 712
          if (phaseInBlink < 75) {
            const bell = Math.sin((Math.PI * phaseInBlink) / 75)
            const spatial = ch <= 1 ? 45 : ch <= 3 ? 16 : 4
            artifact += bell * bell * spatial
          }
        } else if (this.config.artifactMode === 'loose-contact') {
          if (ch === 2 || ch === 4 || ch === 6) {
            artifact +=
              Math.sin(2 * Math.PI * 0.8 * t + ch) * 24 +
              Math.sin(2 * Math.PI * 60 * t) * 16 +
              deterministicNoise(idx, ch + 10) * 18
          }
        }

        const rawUv = delta + theta + alpha + beta + gamma + noise + artifact
        const processed = this.config.notch60Hz
          ? (this.notchFilters[ch]?.processSample(rawUv) ?? rawUv)
          : rawUv
        const clamped = Number(clamp(processed, -95, 95).toFixed(2))
        tuple[ch] = clamped
        this.channelBuffers[ch]?.push(clamped)
      }

      const sampleTimestamp = nowMs - Math.round((count - 1 - s) * (1000 / this.sampleRateHz))
      const eegSample: EEGSample = { timestamp: sampleTimestamp, channels: tuple }
      generated.push(eegSample)
      this.latestSample = eegSample
    }

    this.lastSampleTimestampMs = nowMs
    this.recomputeSpectrum()

    if (notifyListeners && this.latestSample) {
      const frame: SignalStreamFrame = {
        timestamp: nowMs,
        isSimulated: true,
        eeg: this.latestSample,
        eegSamples: generated,
        bandResult: this.latestBandResult,
        artifactMode: this.config.artifactMode,
        artifactScore: this.getArtifactScore(),
        bands: this.latestBandResult.bands,
        quality: this.getOverallQuality(),
      }
      for (const listener of this.listeners) {
        listener(frame)
      }
    }

    return generated
  }

  private recomputeSpectrum(): void {
    // Analyze occipital channel O1 (index 4) or mean across active channels for clear spectral readout
    const targetBuf = this.channelBuffers[4]
    if (!targetBuf) return
    const written = targetBuf.copyLatestInto(this.analysisScratch)
    if (written < 32) return
    this.latestBandResult = this.psdAnalyzer.analyzeChannel(
      written === this.analysisScratch.length
        ? this.analysisScratch
        : this.analysisScratch.subarray(0, written),
      false,
    )
  }
}

export interface SyntheticEMGConfig {
  preset: EMGBurstPreset
  contractionLevel: number
  noiseLevel: number
  thresholdNormalized: number
  releaseThresholdNormalized?: number
  artifactMode: ArtifactSimulationMode
  notch60Hz: boolean
}

/**
 * Ring-buffered single-channel synthetic EMG acquisition provider running at 500 Hz.
 * Exposes raw mV samples, sliding RMS, processed muscle power (0..1023),
 * calibrated normalized activation (0..1), and threshold event triggers.
 */
export class SyntheticEMGProvider implements EMGSignalProvider {
  private thresholdLatch = new ThresholdHysteresis()
  readonly id = 'synthetic-emg'
  readonly name = 'Synthetic EMG (500 Hz)'
  readonly kind = 'emg' as const
  readonly isSimulated = true
  readonly sampleRateHz = 500
  readonly supportsRawSamples = true

  private config: SyntheticEMGConfig = {
    preset: 'moderate',
    contractionLevel: 0.65,
    noiseLevel: 0.15,
    thresholdNormalized: 0.35,
    artifactMode: 'none',
    notch60Hz: false,
  }

  private readonly rawBuffer = new Float64RingBuffer(EMG_BUFFER_CAPACITY)
  private readonly rmsScratch = new Float64Array(EMG_RMS_WINDOW)
  private readonly notchFilter = new BiquadNotchFilter(500, 60, 10)
  private listeners = new Set<(frame: SignalStreamFrame) => void>()

  private timerId: number | null = null
  private running = false
  private sampleIndex = 0
  private envelope = 0.08
  private lastSampleTimestampMs: number | null = null
  private latestSample: EMGSample | null = null

  constructor(initialConfig?: Partial<SyntheticEMGConfig>) {
    if (initialConfig) {
      this.config = { ...this.config, ...initialConfig }
    }
    this.seedInitialWindow(Date.now())
  }

  getConfig(): SyntheticEMGConfig {
    return { ...this.config }
  }

  updateConfig(partial: Partial<SyntheticEMGConfig>): void {
    const prevNotch = this.config.notch60Hz
    const prevDropout = this.config.artifactMode === 'dropout'
    this.config = { ...this.config, ...partial }
    if (prevNotch !== this.config.notch60Hz) {
      this.notchFilter.reset()
    }
    if (prevDropout && this.config.artifactMode !== 'dropout' && this.running) {
      this.lastSampleTimestampMs = Date.now()
    }
  }

  seedInitialWindow(nowMs = Date.now()): void {
    this.rawBuffer.clear()
    this.notchFilter.reset()
    this.sampleIndex = 0
    this.envelope = 0.08
    this.stepSamples(250, nowMs, false)
  }

  async start(): Promise<void> {
    if (this.running) return
    providerRegistry.connect(this)
    this.running = true
    this.lastSampleTimestampMs = Date.now()
    this.timerId = globalThis.setInterval(() => {
      const batch = timedBatch(this.lastSampleTimestampMs, Date.now(), this.sampleRateHz)
      if (batch) this.stepSamples(batch.count, batch.endMs, true)
    }, 40) as unknown as number
  }

  async stop(): Promise<void> {
    this.running = false
    this.thresholdLatch.reset()
    providerRegistry.disconnect(this)
    if (this.timerId !== null) {
      globalThis.clearInterval(this.timerId)
      this.timerId = null
    }
  }

  isRunning(): boolean {
    return this.running
  }

  isFresh(nowMs = Date.now()): boolean {
    if (!this.running || this.lastSampleTimestampMs === null || nowMs < this.lastSampleTimestampMs) return false
    return nowMs - this.lastSampleTimestampMs <= SIGNAL_MAX_AGE_MS
  }

  getLastSampleTimestamp(): number | null {
    return this.lastSampleTimestampMs
  }

  getLatestEMG(): EMGSample | null {
    return this.latestSample
  }

  getRawSnapshot(count = 300): number[] {
    return this.rawBuffer.toArray(count)
  }

  getRawBuffer(): Float64RingBuffer {
    return this.rawBuffer
  }

  getChannelQuality(): ChannelQuality[] {
    const ohms =
      this.config.artifactMode === 'dropout'
        ? 300_000
        : this.config.artifactMode === 'loose-contact'
          ? 95_000
          : this.config.artifactMode === 'mains-60hz'
            ? 24_000
            : 8_200
    return [{ channel: 0, impedance: ohms, quality: classifyImpedanceQuality(ohms) }]
  }

  subscribe(listener: (frame: SignalStreamFrame) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  stepSamples(count: number, nowMs = Date.now(), notifyListeners = true): EMGSample[] {
    if (this.config.artifactMode === 'dropout') {
      this.thresholdLatch.reset()
      for (let s = 0; s < count; s += 1) {
        this.rawBuffer.push(0)
      }
      this.envelope = 0
      this.latestSample = {
        timestamp: this.lastSampleTimestampMs ?? nowMs,
        raw: 0,
        musclePower: 0,
        normalizedActivation: 0,
        thresholdActive: false,
        rms: 0,
      }
      if (notifyListeners) {
        for (const listener of this.listeners) listener({ timestamp: nowMs, isSimulated: true, quality: 'no-contact', artifactMode: 'dropout' })
      }
      return []
    }

    const activeCal = calibrationStore.getActiveProfile('emg')
    const effectiveThreshold = activeCal?.threshold ?? this.config.thresholdNormalized
    const generated: EMGSample[] = []

    for (let s = 0; s < count; s += 1) {
      const idx = this.sampleIndex
      const t = idx / this.sampleRateHz
      this.sampleIndex += 1

      let envelopeTarget = this.config.contractionLevel
      if (this.config.preset === 'idle') {
        envelopeTarget = 0.06
      } else if (this.config.preset === 'strong') {
        envelopeTarget = Math.max(0.75, this.config.contractionLevel)
      } else if (this.config.preset === 'intermittent') {
        // Periodic squeeze-and-relax burst cycle (1.6 s on, 1.4 s rest)
        const cycle = (idx % 1500) / 1500
        envelopeTarget = cycle < 0.52 ? this.config.contractionLevel : 0.07
      }

      // Smooth muscle force envelope (first-order attack/release filter)
      this.envelope = this.envelope * 0.96 + envelopeTarget * 0.04

      // Motor unit action potential (MUAP) carrier in 45–155 Hz range
      const carrier =
        Math.sin(2 * Math.PI * 52 * t) * 32 +
        Math.sin(2 * Math.PI * 88 * t + 0.7) * 28 +
        Math.sin(2 * Math.PI * 134 * t + 1.3) * 20 +
        deterministicNoise(idx, 1) * 18

      const baselineNoise = deterministicNoise(idx, 2) * (3.5 + this.config.noiseLevel * 12)
      let artifact = 0
      if (this.config.artifactMode === 'mains-60hz') {
        artifact += Math.sin(2 * Math.PI * 60 * t) * 24
      } else if (this.config.artifactMode === 'loose-contact') {
        artifact += Math.sin(2 * Math.PI * 1.4 * t) * 22 + deterministicNoise(idx, 5) * 16
      }

      const rawUnfiltered = carrier * this.envelope + baselineNoise + artifact
      const raw = Number(
        clamp(
          this.config.notch60Hz ? this.notchFilter.processSample(rawUnfiltered) : rawUnfiltered,
          -120,
          120,
        ).toFixed(2),
      )

      this.rawBuffer.push(raw)
      const written = this.rawBuffer.copyLatestInto(this.rmsScratch)
      const rms = computeRMS(
        written === this.rmsScratch.length
          ? this.rmsScratch
          : this.rmsScratch.subarray(0, written),
      )

      // Map RMS (µV/mV preview) onto Spiker:bit compatible 0..1023 envelope scale
      const musclePower = Number(clamp((rms / 52) * 1023, 0, 1023).toFixed(1))
      const normalizedActivation = Number(
        normalizeWithCalibration(musclePower, activeCal, 1023).toFixed(3),
      )

      const sampleTimestamp = nowMs - Math.round((count - 1 - s) * (1000 / this.sampleRateHz))
      const emgSample: EMGSample = {
        timestamp: sampleTimestamp,
        raw,
        musclePower,
        normalizedActivation,
        thresholdActive: this.thresholdLatch.update(normalizedActivation, effectiveThreshold, activeCal?.releaseThreshold ?? this.config.releaseThresholdNormalized ?? Math.max(0, effectiveThreshold - 0.05)),
        rms: Number(rms.toFixed(2)),
      }
      generated.push(emgSample)
      this.latestSample = emgSample
    }

    this.lastSampleTimestampMs = nowMs

    if (notifyListeners && this.latestSample) {
      const chQ = this.getChannelQuality()[0]?.quality ?? 'good'
      const frame: SignalStreamFrame = {
        timestamp: nowMs,
        isSimulated: true,
        emg: this.latestSample,
        emgSamples: generated,
        artifactMode: this.config.artifactMode,
        quality: chQ,
      }
      for (const listener of this.listeners) {
        listener(frame)
      }
    }

    return generated
  }
}
