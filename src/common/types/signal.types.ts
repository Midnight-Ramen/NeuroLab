export type FrequencyBand = 'delta' | 'theta' | 'alpha' | 'beta' | 'gamma'

export interface EEGSample {
  timestamp: number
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
  /** Raw ADC or millivolt sample when supported by hardware/firmware; null when envelope-only */
  raw: number | null
  /** Processed muscle power / envelope value (e.g. Spiker:bit 0..1023) */
  musclePower: number
  /** Normalized activation in [0, 1] */
  normalizedActivation: number
  /** Whether normalized activation exceeds configured event threshold */
  thresholdActive: boolean
  /** Optional RMS amplitude for synthetic/raw window calculations */
  rms?: number
}

export interface FrequencyBandPower {
  band: FrequencyBand
  power: number          // 0–1 normalized
  powerDb: number        // dB
}

export type SignalQuality = 'good' | 'fair' | 'poor' | 'no-contact'

export interface ChannelQuality {
  channel: number
  quality: SignalQuality
  impedance?: number    // ohms
}
