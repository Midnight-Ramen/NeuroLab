import type {
  BandPowerResult,
  CalibrationProfile,
  ChannelQuality,
  EEGSample,
  EMGSample,
  FrequencyBandPower,
  SignalQuality,
} from '@/common/types/signal.types'

/** Maximum age (ms) before a signal frame is considered stale and outputs are inhibited. */
export const SIGNAL_MAX_AGE_MS = 750

export const EEG_CHANNEL_LABELS = ['F3', 'F4', 'C3', 'C4', 'O1', 'O2', 'T3', 'T4'] as const

export interface SignalStreamFrame {
  timestamp: number
  isSimulated: boolean
  eeg?: EEGSample
  emg?: EMGSample
  hardwareCalibration?: CalibrationProfile | null
  bands?: FrequencyBandPower[]
  bandResult?: BandPowerResult
  quality: SignalQuality
  eegSamples?: EEGSample[]
  emgSamples?: EMGSample[]
  artifactMode?: import('@/common/types/signal.types').ArtifactSimulationMode
  artifactScore?: number
}

/**
 * Hardware-independent input signal interface.
 * Both synthetic sources (Phase 2), recorded playback (Phase 2), and physical sensors
 * (BrainBit Phase 5, Spiker:bit Phase 6, or additional EMG hardware) implement this contract
 * so student programs, Game Studio (Phase 2A), and Blockly rules (Phase 3) remain source-agnostic.
 */
export interface SignalProvider {
  readonly id: string
  readonly name: string
  readonly kind: 'eeg' | 'emg' | 'combined'
  readonly isSimulated: boolean
  readonly sampleRateHz: number
  /** Combined providers declare each stream's clock separately. */
  readonly sampleRatesHz?: { eeg?: number; emg?: number }

  start(): Promise<void>
  stop(): Promise<void>
  isRunning(): boolean
  isFresh(nowMs?: number): boolean
  getChannelQuality(): ChannelQuality[]
  subscribe(listener: (frame: SignalStreamFrame) => void): () => void
}

/**
 * Hardware-independent EEG capability contract exposing raw multi-channel frames and Welch band powers.
 */
export interface EEGSignalProvider extends SignalProvider {
  readonly kind: 'eeg' | 'combined'
  getLatestEEG(): EEGSample | null
  getLatestBandResult(): BandPowerResult
}

/**
 * Hardware-independent EMG capability contract accommodating Backyard Brains Spiker:bit
 * (envelope-only default firmware vs. custom raw-streaming firmware) and future EMG sensors.
 */
export interface EMGSignalProvider extends SignalProvider {
  readonly kind: 'emg' | 'combined'
  readonly supportsRawSamples: boolean
  getLatestEMG(): EMGSample | null
}

/** Normalize raw/envelope muscle power to [0, 1] and evaluate threshold state cleanly. */
export function buildEMGSample(
  raw: number | null,
  musclePower: number,
  maxPower = 1023,
  thresholdNormalized = 0.25,
  timestamp = Date.now(),
  rms?: number,
): EMGSample {
  const clampedPower = Math.max(0, musclePower)
  const normalizedActivation = Math.min(1, Math.max(0, clampedPower / Math.max(1, maxPower)))
  return {
    timestamp,
    raw,
    musclePower: Number(clampedPower.toFixed(2)),
    normalizedActivation: Number(normalizedActivation.toFixed(3)),
    thresholdActive: normalizedActivation >= thresholdNormalized,
    ...(rms !== undefined ? { rms: Number(rms.toFixed(2)) } : {}),
  }
}

/** Generate a single synthetic 8-channel EEG frame (microvolts, preview helper). */
export function generateSyntheticEEGChannels(
  frameIndex: number,
  alphaGain = 1.0,
  noiseLevel = 0.25,
): [number, number, number, number, number, number, number, number] {
  const t = frameIndex * 0.04
  const channels = EEG_CHANNEL_LABELS.map((_, idx) => {
    const alpha = Math.sin(t * 10 + idx * 0.8) * (idx % 2 === 0 ? 20 : 15) * alphaGain
    const beta = Math.sin(t * 24 + idx * 1.15) * 8
    const theta = Math.sin(t * 5.5 + idx * 0.4) * 6
    const deterministicJitter = Math.sin(t * 47 + idx * 2.3) * 10 * noiseLevel
    return Number((alpha + beta + theta + deterministicJitter).toFixed(2))
  })
  return channels as [number, number, number, number, number, number, number, number]
}

/** Generate a single synthetic EMG preview sample distinguishing raw, muscle power, normalized, and threshold. */
export function generateSyntheticEMGSample(
  frameIndex: number,
  contractionLevel = 0.5,
): { raw: number; burstEnvelope: number; musclePower: number; normalizedActivation: number } {
  const t = frameIndex * 0.02
  const burstEnvelope = Math.max(0.05, Math.abs(Math.sin(t * 0.35)) * contractionLevel)
  const carrier =
    Math.sin(t * 58) * 45 +
    Math.sin(t * 113) * 28 +
    Math.cos(t * 83) * 22
  const raw = Number((carrier * burstEnvelope).toFixed(2))
  const musclePower = Number((burstEnvelope * 1023).toFixed(1))
  const normalizedActivation = Number(Math.min(1, burstEnvelope).toFixed(3))
  return { raw, burstEnvelope, musclePower, normalizedActivation }
}

/** Estimate synthetic normalized frequency band powers for lightweight preview fallback. */
export function computeSyntheticBandPowers(
  alphaBias = 0.5,
  frameIndex = 0,
): FrequencyBandPower[] {
  const wave = Math.sin(frameIndex * 0.05) * 0.04
  const alpha = Math.max(0.1, Math.min(0.85, 0.25 + alphaBias * 0.45 + wave))
  const beta = Math.max(0.08, Math.min(0.75, 0.2 + (1 - alphaBias) * 0.25 - wave * 0.5))
  const theta = 0.18 + Math.cos(frameIndex * 0.03) * 0.03
  const delta = 0.14
  const gamma = 0.09 + (1 - alphaBias) * 0.06

  const toDb = (p: number) => Number((10 * Math.log10(Math.max(0.01, p))).toFixed(1))

  return [
    { band: 'delta', power: delta, powerDb: toDb(delta) },
    { band: 'theta', power: Number(theta.toFixed(2)), powerDb: toDb(theta) },
    { band: 'alpha', power: Number(alpha.toFixed(2)), powerDb: toDb(alpha) },
    { band: 'beta', power: Number(beta.toFixed(2)), powerDb: toDb(beta) },
    { band: 'gamma', power: Number(gamma.toFixed(2)), powerDb: toDb(gamma) },
  ]
}

export function classifyImpedanceQuality(impedanceOhms: number): SignalQuality {
  if (!Number.isFinite(impedanceOhms) || impedanceOhms < 0) return 'no-contact'
  if (impedanceOhms < 15_000) return 'good'
  if (impedanceOhms < 50_000) return 'fair'
  if (impedanceOhms < 200_000) return 'poor'
  return 'no-contact'
}

// FUTURE: Phase 5 — BrainBitWebBluetoothProvider implementing SignalProvider
// FUTURE: Phase 6 — SpikerBitProvider implementing EMGSignalProvider over direct micro:bit BLE UART/custom GATT (no BlueBird required)
export {
  SyntheticEEGProvider,
  SyntheticEMGProvider,
  type SyntheticEEGConfig,
  type SyntheticEMGConfig,
} from './SyntheticProviders'
export { PlaybackSignalProvider } from './PlaybackProvider'
