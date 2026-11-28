export type FrequencyBand = 'delta' | 'theta' | 'alpha' | 'beta' | 'gamma'

export interface EEGSample {
  timestamp: number
  /** 8-channel sample values in microvolts */
  channels: [number, number, number, number, number, number, number, number]
}

export interface EMGSample {
  timestamp: number
  /** RMS amplitude in millivolts */
  rms: number
  /** Raw sample value in millivolts */
  raw: number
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
