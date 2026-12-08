export type FrequencyBand = 'delta' | 'theta' | 'alpha' | 'beta' | 'gamma'

export interface EEGSample {
  timestamp: number
  /** Original recording epoch; playback timestamp is mapped to the current delivery clock. */
  recordedTimestamp?: number
  /** 8-channel sample values in microvolts */
  channels: [number, number, number, number, number, number, number, number]
}

/**
 * Hardware-independent EMG measurement structure distinguishing:
 * - raw sample (ADC / mV when exposed by firmware)
 * - processed muscle power (e.g., Spiker:bit envelope 0..1023)
 * - normalized activation (0..1 relative to baseline/calibration)
 * - threshold event (boolean trigger when activation crosses threshold)
 */
export interface EMGSample {
  timestamp: number
  recordedTimestamp?: number
  /** Raw ADC or millivolt sample when supported by hardware/firmware; null when envelope-only */
  raw: number | null
  /** Processed muscle power / envelope value (e.g. Spiker:bit 0..1023) */
  musclePower: number
  /** Normalized activation in [0, 1] */
  normalizedActivation: number
  /** Whether normalized activation exceeds configured event threshold */
  thresholdActive: boolean
  /** RMS amplitude over recent sliding EMG window */
  rms?: number
}

export interface FrequencyBandPower {
  band: FrequencyBand
  /** Normalized relative band power in [0, 1] */
  power: number
  /** Absolute band power in dB (10 * log10(µV²)) */
  powerDb: number
  /** Integrated band power in µV² */
  absolutePowerUv2?: number
}

export interface SpectrumBin {
  freqHz: number
  /** One-sided power spectral density (µV²/Hz) */
  power: number
  /** Power spectral density in dB (10 * log10(µV²/Hz)) */
  powerDb: number
}

export interface BandPowerResult {
  bands: FrequencyBandPower[]
  spectrum: SpectrumBin[]
  totalPower: number
  peakFreqHz: number
  sampleCount: number
}

export type SignalQuality = 'good' | 'fair' | 'poor' | 'no-contact'

export interface ChannelQuality {
  channel: number
  quality: SignalQuality
  impedance?: number    // ohms
}

export type ArtifactSimulationMode =
  | 'none'
  | 'mains-60hz'
  | 'eye-blink'
  | 'loose-contact'
  | 'dropout'

export type EEGWavePreset =
  | 'mixed'
  | 'alpha-relaxed'
  | 'beta-focused'
  | 'theta-slow'
  | 'delta-deep'

export type EMGBurstPreset = 'idle' | 'moderate' | 'strong' | 'intermittent'

export interface SignalQualityReport {
  overall: SignalQuality
  channels: ChannelQuality[]
  artifactMode: ArtifactSimulationMode
  artifactScore: number
  dropoutActive: boolean
  lastSampleTimestamp: number | null
  freshnessAgeMs: number | null
  isFresh: boolean
}

export type CalibrationPhase = 'idle' | 'rest' | 'active' | 'complete'

export interface CalibrationProfile {
  id: string
  signalType: 'eeg' | 'emg'
  restMean: number
  restStd: number
  activeMean: number
  activePeak: number
  threshold: number
  /** Normalized release threshold; strictly below the rising threshold. */
  releaseThreshold?: number
  baselineMean: number
  baselineStd: number
  capturedAt: string
  isSimulated: boolean
}

export interface SignalRecordingMetadata {
  id: string
  name: string
  recordedAt: string
  durationMs: number
  eegSampleRateHz: number
  emgSampleRateHz: number
  eegFrameCount: number
  emgFrameCount: number
  isSimulated: true
  calibrationSnapshot?: {
    eeg: CalibrationProfile | null
    emg: CalibrationProfile | null
  }
}

export interface SignalRecording {
  version: 1
  metadata: SignalRecordingMetadata
  note: string
  eegSamples: EEGSample[]
  emgSamples: EMGSample[]
}
