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
export { signalRuntime, type ActiveEegSourceKind, type ActiveEmgSourceKind } from './SignalRuntime'
export {
  BrainBitProvider,
  VOLTS_TO_MICROVOLTS,
  type BluetoothDevicesProviderLike,
  type BrainBitConnectionState,
  type BrainBitDiagnosticsSnapshot,
  type BrainBitExcludedChannelInfo,
  type BrainBitMode,
  type BrainBitProviderOptions,
  type BrainBitSensorConnector,
} from './BrainBitProvider'
export {
  BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL,
  HEADBAND_PRO_GETTING_STARTED_URL,
  HEADBAND_PRO_MANUAL_URL,
  getBrainBitMontageElectrodes,
  getBrainBitSdkChannelLabels,
  getSixChannelSelectionMask,
  type BrainBitElectrodeDescriptor,
  type BrainBitMontageId,
} from './brainbit/brainbitMontages'
export {
  BRAINBIT_CHANNEL_ORDER,
  classifyDryEegImpedanceQuality,
  evaluateEegChannelDiagnostics,
  formatBrainBitImpedance,
  summarizeChannelDiagnostics,
  type BrainBitChannelQualityDetail,
  type EegPeriodicInterference,
} from './brainbit/eegQualityDiagnostics'
export {
  BLE_UART_CHUNK_BYTES,
  DEVICE_INFORMATION_SERVICE_UUID,
  MAX_INBOUND_LINE_BYTES,
  MICROBIT_UART_RX_CHARACTERISTIC_UUID,
  MICROBIT_UART_SERVICE_UUID,
  MICROBIT_UART_TX_CHARACTERISTIC_UUID,
  SPIKERBIT_PROTOCOL_VERSION,
  UartLineReassembler,
  chunkUartPayload,
  parseSpikerBitLine,
  spikerBitCommands,
  type ParsedSpikerBitMessage,
  type SpikerBitFirmwareVariant,
  type SpikerBitHandshake,
} from './SpikerBitProtocol'
export {
  WebBluetoothUartTransport,
  type BleDiscoveredCharacteristic,
  type BleDiscoveredService,
  type BleDiscoveryMode,
  type BleGattProfileSnapshot,
  type BleUartConnection,
  type BleUartTransport,
} from './SpikerBitBleTransport'
export {
  SpikerBitProvider,
  type SpikerBitCompatibility,
  type SpikerBitConfig,
  type SpikerBitConnectionState,
  type SpikerBitDiagnosticsSnapshot,
  type SpikerBitPacketTrace,
} from './SpikerBitProvider'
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
