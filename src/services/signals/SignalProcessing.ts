import type { EEGSample, FrequencyBandPower } from '@/common/types/signal.types'

/**
 * Architectural boundary for Phase 2 signal processing and calibration,
 * and Phase 10 student-trained biosignal classifiers.
 */

export interface CalibrationProfile {
  id: string
  signalType: 'eeg' | 'emg'
  baselineMean: number
  baselineStd: number
  threshold: number
  capturedAt: string
  isSimulated: boolean
}

export interface BandPowerEstimator {
  estimate(windowSamples: EEGSample[]): FrequencyBandPower[]
}

export interface CalibrationService {
  captureBaseline(signalType: 'eeg' | 'emg', durationMs: number): Promise<CalibrationProfile>
  getActiveProfile(signalType: 'eeg' | 'emg'): CalibrationProfile | null
  clearProfile(signalType: 'eeg' | 'emg'): void
}

// FUTURE: Phase 2 — Implement FFT/Welch band power estimation and baseline calibration
// FUTURE: Phase 10 — Add lightweight client-side biosignal classifier interface
