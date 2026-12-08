/**
 * Headless, hardware-independent signal layer barrel for NeuroLab workspaces
 * (Signal Lab Phase 2, Game Studio Phase 2A, Blockly Phase 3, and hardware Phases 5–6).
 */
export {
  EEG_CHANNEL_LABELS,
  SIGNAL_MAX_AGE_MS,
  buildEMGSample,
  classifyImpedanceQuality,
  type EEGSignalProvider,
  type EMGSignalProvider,
  type SignalProvider,
  type SignalStreamFrame,
} from './SignalProvider'
export {
  SyntheticEEGProvider,
  SyntheticEMGProvider,
  type SyntheticEEGConfig,
  type SyntheticEMGConfig,
} from './SyntheticProviders'
export { PlaybackSignalProvider } from './PlaybackProvider'
export { signalRuntime } from './SignalRuntime'
export { ThresholdHysteresis } from './ThresholdHysteresis'
export {
  Float64RingBuffer,
  ObjectRingBuffer,
} from './RingBuffer'
export {
  BiquadNotchFilter,
  EEG_BAND_RANGES,
  WelchBandPowerAnalyzer,
  buildCalibrationProfile,
  calibrationStore,
  computeArtifactScore,
  computeBandPowersFromPSD,
  computeMeanAndStd,
  computeRMS,
  computeWelchPSD,
  fftInPlace,
  normalizeWithCalibration,
  type BandPowerEstimator,
  type CalibrationProfile,
  type CalibrationService,
  type CalibrationSnapshot,
} from './SignalProcessing'
export {
  SignalSessionRecorder,
  recordingStorage,
  validateRecordingJson,
  recordingTimeline,
} from './SignalRecorder'
export {
  evaluateSignalFreshness,
  signalSessionService,
  type PublishTelemetryInput,
  type SignalStreamSourceKind,
  type SignalTelemetrySnapshot,
} from './SignalSessionService'
