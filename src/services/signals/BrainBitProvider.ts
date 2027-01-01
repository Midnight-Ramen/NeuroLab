import {
  requestSensor,
  type BrainBit2,
  type ResistSample,
  type SignalSample,
} from '@neurosdk2/websdk'
import type {
  ArtifactSimulationMode,
  BandPowerResult,
  ChannelQuality,
  EEGSample,
  SignalQuality,
} from '@/common/types/signal.types'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { safetyManager } from '@/services/safety/SafetyManager'
import { Float64RingBuffer } from './RingBuffer'
import { providerRegistry } from './ProviderRegistry'
import { SIGNAL_MAX_AGE_MS, type EEGSignalProvider, type SignalStreamFrame } from './SignalProvider'
import {
  BiquadHighPassFilter,
  BiquadNotchFilter,
  computeConditionedBrainBitPSD,
} from './brainbit/brainbitDsp'
import {
  evaluateEegChannelDiagnostics,
  summarizeChannelDiagnostics,
  type BrainBitChannelQualityDetail,
} from './brainbit/eegQualityDiagnostics'
import {
  getBrainBitSdkChannelLabels,
  getSixChannelSelectionMask,
  type BrainBitMontageId,
} from './brainbit/brainbitMontages'

export const VOLTS_TO_MICROVOLTS = 1_000_000

const EEG_BUFFER_CAPACITY = 1024 // ~4.1 s @ 250 Hz
const EEG_ANALYSIS_WINDOW = 512
const RATE_WINDOW_MS = 2000
const RATE_MIN_SPAN_MS = 400
const MAX_LOGS = 20

export type BrainBitConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error'
export type BrainBitMode = 'disconnected' | 'idle' | 'signal' | 'resist'
export type BrainBitPsdStatus = 'idle' | 'active' | 'suppressed'

export interface BrainBitExcludedChannelInfo {
  sdkIndex: number
  label: string
  reason: string
}

export interface BrainBitDiagnosticsSnapshot {
  supported: boolean
  connectionState: BrainBitConnectionState
  mode: BrainBitMode
  montage: BrainBitMontageId
  deviceId: string | null
  deviceName: string | null
  firmwareVersion: string | null
  batteryLevel: number | null
  sensorMode: string
  channelLabels: readonly string[]
  selectedChannels: boolean[]
  analysisChannelIndex: number
  firstValidChannelIndex: number | null
  psdStatus: BrainBitPsdStatus
  psdSuppressionReason: string | null
  excludedChannels: BrainBitExcludedChannelInfo[]
  notch60Hz: boolean
  dcOffsetRemovalDisplay: boolean
  displayScaleUv: number
  configuredRateHz: number
  measuredHz: number
  totalSamples: number
  bleCallbacks: number
  sequenceGaps: number
  nonFiniteRejected: number
  lastPackNum: number | null
  lastPacketAt: number | null
  lastResistAt: number | null
  latestResistOhms: (number | null)[]
  channelDetails: BrainBitChannelQualityDetail[]
  overallQuality: SignalQuality
  teardownStatus: string
  lastError: string | null
  recentLogs: string[]
}

export interface BluetoothDevicesProviderLike {
  getDevices?: () => Promise<
    Array<{
      id: string
      gatt?: { connected?: boolean; disconnect: () => void }
    }>
  >
}

export type BrainBitSensorConnector = () => Promise<BrainBit2>

export interface BrainBitProviderOptions {
  connector?: BrainBitSensorConnector
  getBluetooth?: () => BluetoothDevicesProviderLike | undefined
}

function ensurePromiseTryPolyfill(): void {
  const ctor = Promise as PromiseConstructor & {
    try?: <T>(fn: (...args: unknown[]) => T | PromiseLike<T>, ...args: unknown[]) => Promise<T>
  }
  if (typeof ctor.try !== 'function') {
    ctor.try = (fn, ...args) =>
      new Promise((resolve, reject) => {
        try {
          resolve(fn(...args))
        } catch (err) {
          reject(err)
        }
      })
  }
}

async function defaultConnectBrainBit2(): Promise<BrainBit2> {
  ensurePromiseTryPolyfill()
  const sensor = await requestSensor(['BrainBit2'])
  if (sensor.deviceType !== 'BrainBit2') {
    throw new Error(`Expected BrainBit2 device, received ${sensor.deviceType}`)
  }
  return sensor
}

function getNavigatorBluetooth(): BluetoothDevicesProviderLike | undefined {
  if (typeof navigator === 'undefined') return undefined
  return (navigator as Navigator & { bluetooth?: BluetoothDevicesProviderLike }).bluetooth
}

function isWebBluetoothSupported(): boolean {
  return Boolean(getNavigatorBluetooth())
}

function createInitialChannelDetails(
  resistOhms: (number | null)[],
  montage: BrainBitMontageId,
  selectedChannels: readonly boolean[],
  lastResistAt: number | null,
  displayScaleUv: number,
): BrainBitChannelQualityDetail[] {
  const labels = getBrainBitSdkChannelLabels(montage)
  return labels.map((label, channel) =>
    evaluateEegChannelDiagnostics({
      channel,
      label,
      rawSamplesUv: [],
      conditionedSamplesUv: [],
      sampleRateHz: 250,
      impedanceOhms: resistOhms[channel] ?? null,
      resistMeasuredAtMs: lastResistAt,
      displayScaleUv,
      active: selectedChannels[channel] ?? true,
    }),
  )
}

function emptyBandResult(): BandPowerResult {
  return {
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
}

/**
 * Hardware BrainBit Headband Pro (`DIS "48.3"`, FW `1.11.0`) provider over direct Web Bluetooth.
 *
 * Signal integrity & lifecycle guarantees:
 * - Stages conditioning in physiological order: raw ADC -> 1.0 Hz Butterworth DC-blocking HPF
 *   (pre-seeded at zero-transient DC equilibrium) -> optional 60 Hz IIR notch -> linear-detrended Welch PSD.
 * - Tracks callback-arrival windowed sample rate over 2000 ms (avoids BLE burst inflation).
 * - Separates electrode impedance age, BLE packet freshness, raw ADC saturation (+/-380 mV), and waveform quality.
 * - Never silently substitutes another channel when the selected PSD channel is excluded/invalid.
 */
export class BrainBitProvider implements EEGSignalProvider {
  readonly id = 'brainbit-ble'
  readonly name = 'BrainBit Headband Pro'
  readonly kind = 'eeg' as const
  readonly isSimulated = false
  readonly sampleRateHz = 250

  get channelLabels(): readonly string[] {
    return this.diag.channelLabels
  }

  private readonly connector: BrainBitSensorConnector
  private readonly getBluetooth: () => BluetoothDevicesProviderLike | undefined

  private sensor: BrainBit2 | null = null
  private sessionToken = 0
  private streamingMode: BrainBitMode = 'disconnected'

  private readonly rawBuffers: Float64RingBuffer[] = Array.from(
    { length: 8 },
    () => new Float64RingBuffer(EEG_BUFFER_CAPACITY),
  )
  private readonly hpfFilters: BiquadHighPassFilter[] = Array.from(
    { length: 8 },
    () => new BiquadHighPassFilter(250, 1.0),
  )
  private readonly notchFilters: BiquadNotchFilter[] = Array.from(
    { length: 8 },
    () => new BiquadNotchFilter(250, 60, 10),
  )
  private readonly conditionedBuffers: Float64RingBuffer[] = Array.from(
    { length: 8 },
    () => new Float64RingBuffer(EEG_BUFFER_CAPACITY),
  )
  private readonly analysisScratch = new Float64Array(EEG_ANALYSIS_WINDOW)
  private readonly rawQualityScratch = new Float64Array(256)
  private readonly conditionedQualityScratch = new Float64Array(256)

  private frameListeners = new Set<(frame: SignalStreamFrame) => void>()
  private diagListeners = new Set<() => void>()

  private selectedChannels: boolean[] = Array(8).fill(true)
  private montage: BrainBitMontageId = 'standard'
  private analysisChannelIndex = 0
  private notch60Hz = false
  private displayScaleUv = 150

  private lastSampleTimestampMs: number | null = null
  private lastResistAt: number | null = null
  private latestSample: EEGSample | null = null
  private latestBandResult: BandPowerResult = emptyBandResult()
  private latestResistOhms: (number | null)[] = Array(8).fill(null)
  private channelDetails: BrainBitChannelQualityDetail[] = createInitialChannelDetails(
    this.latestResistOhms,
    this.montage,
    this.selectedChannels,
    null,
    this.displayScaleUv,
  )
  private lastPackNum: number | null = null
  private callbackRateWindow: Array<{ atMs: number; count: number }> = []
  private diagnosticCounter = 0

  private diag: BrainBitDiagnosticsSnapshot = {
    supported: isWebBluetoothSupported(),
    connectionState: 'disconnected',
    mode: 'disconnected',
    montage: 'standard',
    deviceId: null,
    deviceName: null,
    firmwareVersion: null,
    batteryLevel: null,
    sensorMode: 'Disconnected',
    channelLabels: getBrainBitSdkChannelLabels('standard'),
    selectedChannels: [...this.selectedChannels],
    analysisChannelIndex: 0,
    firstValidChannelIndex: 0,
    psdStatus: 'idle',
    psdSuppressionReason: null,
    excludedChannels: [],
    notch60Hz: false,
    dcOffsetRemovalDisplay: true,
    displayScaleUv: 150,
    configuredRateHz: 250,
    measuredHz: 0,
    totalSamples: 0,
    bleCallbacks: 0,
    sequenceGaps: 0,
    nonFiniteRejected: 0,
    lastPackNum: null,
    lastPacketAt: null,
    lastResistAt: null,
    latestResistOhms: [...this.latestResistOhms],
    channelDetails: this.channelDetails,
    overallQuality: 'no-contact',
    teardownStatus: 'Not connected',
    lastError: null,
    recentLogs: [],
  }

  constructor(options: BrainBitProviderOptions = {}) {
    this.connector = options.connector ?? defaultConnectBrainBit2
    this.getBluetooth = options.getBluetooth ?? getNavigatorBluetooth

    safetyManager.subscribe(() => {
      if (
        safetyManager.getSnapshot().isStopped &&
        (this.isRunning() || this.streamingMode === 'resist')
      ) {
        this.appendLog('Emergency STOP latched — halting BrainBit acquisition')
        void this.stop()
      }
    })
  }

  getDiagnostics = (): BrainBitDiagnosticsSnapshot => this.diag

  subscribeDiagnostics = (listener: () => void): (() => void) => {
    this.diagListeners.add(listener)
    return () => {
      this.diagListeners.delete(listener)
    }
  }

  /** Returns HPF-conditioned (+ optionally 60 Hz notched) EEG buffer for clean visualization and PSD. */
  getChannelBuffer(channelIndex: number): Float64RingBuffer | undefined {
    return this.conditionedBuffers[channelIndex]
  }

  /** Returns authentic unconditioned raw µV buffer (including half-cell DC offsets and rails). */
  getRawChannelBuffer(channelIndex: number): Float64RingBuffer | undefined {
    return this.rawBuffers[channelIndex]
  }

  setMontage(montage: BrainBitMontageId): void {
    if (this.montage === montage) return
    this.montage = montage
    const labels = getBrainBitSdkChannelLabels(montage)
    this.patchDiagnostics({ montage, channelLabels: labels })
    this.recomputeChannelDiagnostics()
    this.recomputeSpectra()
    this.appendLog(
      montage === 'central-strap'
        ? 'Switched manual montage to Central strap (SDK ch 5->C3, ch 1->C4)'
        : 'Switched manual montage to Standard (T3/T4 lateral sites)',
    )
  }

  setChannelSelected(channelIndex: number, selected: boolean): void {
    if (channelIndex < 0 || channelIndex >= 8) return
    const next = [...this.selectedChannels]
    next[channelIndex] = selected
    this.selectedChannels = next
    this.patchDiagnostics({ selectedChannels: next })
    this.recomputeChannelDiagnostics()
    this.recomputeSpectra()
  }

  setChannelSelectionMask(mask: readonly boolean[]): void {
    if (mask.length !== 8) return
    const next = mask.map(Boolean)
    this.selectedChannels = next
    this.patchDiagnostics({ selectedChannels: next })
    this.recomputeChannelDiagnostics()
    this.recomputeSpectra()
  }

  selectAllChannels(): void {
    this.setChannelSelectionMask(Array(8).fill(true))
  }

  applySixChannelPreset(): void {
    this.setChannelSelectionMask(getSixChannelSelectionMask())
  }

  setAnalysisChannelIndex(channelIndex: number): void {
    if (channelIndex < 0 || channelIndex >= 8) return
    this.analysisChannelIndex = channelIndex
    this.patchDiagnostics({ analysisChannelIndex: channelIndex })
    this.recomputeSpectra()
  }

  setDisplayScaleUv(scaleUv: number): void {
    if (!Number.isFinite(scaleUv) || scaleUv <= 0 || this.displayScaleUv === scaleUv) return
    this.displayScaleUv = scaleUv
    this.patchDiagnostics({ displayScaleUv: scaleUv })
    this.recomputeChannelDiagnostics()
  }

  setNotch60Hz(enabled: boolean): void {
    if (this.notch60Hz === enabled) return
    this.notch60Hz = enabled
    // Replay raw buffer cleanly through HPF -> (optional Notch) so existing history updates immediately
    for (let ch = 0; ch < 8; ch += 1) {
      const hpf = this.hpfFilters[ch]
      const notch = this.notchFilters[ch]
      const rawBuf = this.rawBuffers[ch]
      const condBuf = this.conditionedBuffers[ch]
      if (!hpf || !notch || !rawBuf || !condBuf) continue
      hpf.reset()
      notch.reset()
      const existing = rawBuf.toArray()
      condBuf.clear()
      for (let i = 0; i < existing.length; i += 1) {
        const hpVal = hpf.processSample(existing[i] ?? 0)
        condBuf.push(enabled ? notch.processSample(hpVal) : hpVal)
      }
    }
    this.patchDiagnostics({ notch60Hz: enabled })
    this.recomputeChannelDiagnostics()
    this.recomputeSpectra()
  }

  setDcOffsetRemovalDisplay(enabled: boolean): void {
    this.patchDiagnostics({ dcOffsetRemovalDisplay: enabled })
  }

  async connect(): Promise<void> {
    if (this.diag.connectionState === 'connecting') return
    if (this.sensor) {
      await this.disconnect('Replacing existing BrainBit connection')
    }

    const token = ++this.sessionToken
    this.patchDiagnostics({
      supported: isWebBluetoothSupported(),
      connectionState: 'connecting',
      mode: 'disconnected',
      lastError: null,
      teardownStatus: 'Requesting Web Bluetooth permission...',
    })

    let sensor: BrainBit2
    try {
      sensor = await this.connector()
    } catch (error) {
      if (token !== this.sessionToken) return
      const message = error instanceof Error ? error.message : String(error)
      this.patchDiagnostics({
        connectionState: 'error',
        mode: 'disconnected',
        lastError: message,
        teardownStatus: 'Connection failed',
      })
      this.appendLog(`Connection failed: ${message}`)
      throw error
    }

    if (token !== this.sessionToken) {
      await this.releaseSensorHandle(sensor)
      return
    }

    const channels = sensor.channelInfo.map((info, idx) => info.name ?? `Ch${idx + 1}`)
    if (channels.length !== 8) {
      const msg = `Expected 8 channels for BrainBit Headband Pro (48.3), received ${channels.length}`
      await this.releaseSensorHandle(sensor)
      this.patchDiagnostics({
        connectionState: 'error',
        mode: 'disconnected',
        lastError: msg,
        teardownStatus: 'Rejected non-8-channel device',
      })
      throw new Error(msg)
    }

    this.resetBuffersAndCounters()
    this.sensor = sensor
    this.streamingMode = 'idle'

    const firmware = sensor.firmwareVersion
      ? `${sensor.firmwareVersion.major}.${sensor.firmwareVersion.minor}.${sensor.firmwareVersion.patch}`
      : 'unknown'

    sensor.batteryLevelCallback = level => {
      if (this.sensor !== sensor || token !== this.sessionToken) return
      this.patchDiagnostics({ batteryLevel: level })
    }
    sensor.ampStatusCallback = ampMode => {
      if (this.sensor !== sensor || token !== this.sessionToken) return
      this.patchDiagnostics({ sensorMode: ampMode })
    }
    sensor.signalCallback = samples => {
      if (this.sensor !== sensor || token !== this.sessionToken) return
      this.handleSignalSamples(samples)
    }
    sensor.resistCallback = sample => {
      if (this.sensor !== sensor || token !== this.sessionToken) return
      this.handleResistSample(sample)
    }
    sensor.disconnectedCallback = () => {
      if (this.sensor !== sensor || token !== this.sessionToken) return
      this.handleUnexpectedDisconnect()
    }

    this.patchDiagnostics({
      connectionState: 'connected',
      mode: 'idle',
      deviceId: sensor.id,
      deviceName: sensor.name || 'BB Pro',
      firmwareVersion: firmware,
      batteryLevel: Number.isFinite(sensor.batteryLevel) ? sensor.batteryLevel : null,
      sensorMode: sensor.sensorMode ?? 'Idle',
      configuredRateHz: sensor.samplingFrequency || 250,
      teardownStatus: 'Connected (Idle)',
      lastError: null,
    })

    diagnosticsService.log(
      'device',
      'BrainBit connected',
      `${sensor.name || 'BB Pro'} · FW ${firmware} · Battery ${sensor.batteryLevel ?? '?'}%`,
      'good',
    )
    this.appendLog(
      `Connected ${sensor.name || 'BB Pro'} (FW ${firmware}, Battery ${sensor.batteryLevel ?? '?'}%)`,
    )
  }

  async start(): Promise<void> {
    await this.startEeg()
  }

  async startEeg(): Promise<void> {
    const sensor = this.sensor
    if (!sensor) {
      throw new Error('BrainBit headset is not connected')
    }
    if (safetyManager.getSnapshot().isStopped) {
      const msg = 'Emergency STOP is active — reset STOP before streaming EEG'
      this.patchDiagnostics({ lastError: msg })
      throw new Error(msg)
    }
    if (this.streamingMode === 'signal') return
    if (this.streamingMode === 'resist') {
      await sensor.stopResist()
    }

    this.lastPackNum = null
    this.callbackRateWindow = []
    this.lastSampleTimestampMs = null
    this.latestSample = null
    this.latestBandResult = emptyBandResult()
    for (const buf of this.rawBuffers) buf.clear()
    for (const buf of this.conditionedBuffers) buf.clear()
    for (const filter of this.hpfFilters) filter.reset()
    for (const filter of this.notchFilters) filter.reset()
    this.recomputeChannelDiagnostics()
    this.recomputeSpectra()

    providerRegistry.connect(this)
    await sensor.startSignal()
    this.streamingMode = 'signal'
    this.patchDiagnostics({
      mode: 'signal',
      sensorMode: sensor.sensorMode ?? 'Signal',
      measuredHz: 0,
      totalSamples: 0,
      bleCallbacks: 0,
      sequenceGaps: 0,
      nonFiniteRejected: 0,
      lastPackNum: null,
      lastPacketAt: null,
      lastError: null,
    })
    this.appendLog('Started 8-channel BrainBit EEG stream (250 Hz nominal)')
  }

  async stop(): Promise<void> {
    const sensor = this.sensor
    const prevMode = this.streamingMode
    this.streamingMode = 'idle'
    providerRegistry.disconnect(this)

    if (sensor) {
      try {
        if (prevMode === 'signal') await sensor.stopSignal()
        else if (prevMode === 'resist') await sensor.stopResist()
      } catch (error) {
        this.appendLog(
          `Stop warning: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }

    this.patchDiagnostics({
      mode: sensor ? 'idle' : 'disconnected',
      sensorMode: sensor?.sensorMode ?? 'Idle',
    })
    if (prevMode === 'signal' || prevMode === 'resist') {
      this.appendLog(`Stopped ${prevMode === 'signal' ? 'EEG stream' : 'resistance check'}`)
    }
  }

  async startResist(): Promise<void> {
    const sensor = this.sensor
    if (!sensor) {
      throw new Error('BrainBit headset is not connected')
    }
    if (this.streamingMode === 'resist') return
    if (this.streamingMode === 'signal') {
      await sensor.stopSignal()
      providerRegistry.disconnect(this)
    }

    await sensor.startResist()
    this.streamingMode = 'resist'
    this.patchDiagnostics({
      mode: 'resist',
      sensorMode: sensor.sensorMode ?? 'Resist',
      lastError: null,
    })
    this.appendLog('Started dry-electrode contact resistance check')
  }

  async stopResist(): Promise<void> {
    const sensor = this.sensor
    if (!sensor || this.streamingMode !== 'resist') return
    this.streamingMode = 'idle'
    await sensor.stopResist()
    this.patchDiagnostics({
      mode: 'idle',
      sensorMode: sensor.sensorMode ?? 'Idle',
    })
    this.appendLog('Stopped electrode resistance check')
  }

  async disconnect(reason = 'Disconnected by user'): Promise<void> {
    this.sessionToken += 1
    const sensor = this.sensor
    this.sensor = null
    this.streamingMode = 'disconnected'
    providerRegistry.disconnect(this)
    this.resetBuffersAndCounters()

    let teardownStatus = reason
    if (sensor) {
      teardownStatus = await this.releaseSensorHandle(sensor)
    }

    this.patchDiagnostics({
      connectionState: 'disconnected',
      mode: 'disconnected',
      sensorMode: 'Disconnected',
      measuredHz: 0,
      lastPacketAt: null,
      teardownStatus,
      lastError: null,
    })
    diagnosticsService.log('device', 'BrainBit disconnected', teardownStatus, 'info')
    this.appendLog(teardownStatus)
  }

  isRunning(): boolean {
    return this.streamingMode === 'signal'
  }

  isFresh(nowMs = Date.now()): boolean {
    if (this.streamingMode !== 'signal' || this.lastSampleTimestampMs === null) return false
    if (nowMs < this.lastSampleTimestampMs) return false
    return nowMs - this.lastSampleTimestampMs <= SIGNAL_MAX_AGE_MS
  }

  getLatestEEG(): EEGSample | null {
    return this.latestSample
  }

  getLatestBandResult(): BandPowerResult {
    return this.latestBandResult
  }

  getChannelQuality(): ChannelQuality[] {
    return this.channelDetails.map(detail => ({
      channel: detail.channel,
      quality: detail.validatedQuality,
      ...(detail.impedanceOhms !== null ? { impedance: detail.impedanceOhms } : {}),
    }))
  }

  subscribe(listener: (frame: SignalStreamFrame) => void): () => void {
    this.frameListeners.add(listener)
    return () => {
      this.frameListeners.delete(listener)
    }
  }

  private handleUnexpectedDisconnect(): void {
    this.sessionToken += 1
    const sensor = this.sensor
    if (sensor) {
      sensor.batteryLevelCallback = () => {}
      sensor.ampStatusCallback = () => {}
      sensor.signalCallback = () => {}
      sensor.resistCallback = () => {}
      sensor.disconnectedCallback = () => {}
    }
    this.sensor = null
    this.streamingMode = 'disconnected'
    providerRegistry.disconnect(this)
    this.lastSampleTimestampMs = null

    this.patchDiagnostics({
      connectionState: 'disconnected',
      mode: 'disconnected',
      sensorMode: 'OutOfRange',
      measuredHz: 0,
      teardownStatus: 'BLE link lost (no auto-reconnect)',
      lastError: 'BrainBit Bluetooth connection lost',
    })
    diagnosticsService.log(
      'device',
      'BrainBit connection lost',
      'GATT link dropped; reconnect manually to resume',
      'warn',
    )
    this.appendLog('BLE connection lost (OutOfRange)')
  }

  private handleSignalSamples(samples: SignalSample[]): void {
    if (this.streamingMode !== 'signal' || samples.length === 0) return
    if (safetyManager.getSnapshot().isStopped) {
      void this.stop()
      return
    }

    const nowMs = Date.now()
    const validSamples: EEGSample[] = []
    let seqGapsAdded = 0
    let rejectedAdded = 0

    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i]
      if (
        !sample ||
        !Array.isArray(sample.channels) ||
        sample.channels.length !== 8 ||
        !sample.channels.every(Number.isFinite)
      ) {
        rejectedAdded += 1
        continue
      }

      if (this.lastPackNum !== null && sample.packNum > this.lastPackNum + 1) {
        seqGapsAdded += sample.packNum - this.lastPackNum - 1
      }
      this.lastPackNum = sample.packNum

      const rawUv = sample.channels.map(v => v * VOLTS_TO_MICROVOLTS)
      const conditionedUv = new Array<number>(8)

      for (let ch = 0; ch < 8; ch += 1) {
        const valRaw = rawUv[ch] ?? 0
        this.rawBuffers[ch]?.push(valRaw)
        const hpVal = this.hpfFilters[ch]?.processSample(valRaw) ?? valRaw
        const condVal = this.notch60Hz
          ? (this.notchFilters[ch]?.processSample(hpVal) ?? hpVal)
          : hpVal
        this.conditionedBuffers[ch]?.push(condVal)
        conditionedUv[ch] = condVal
      }

      const maskedConditioned = conditionedUv.map((val, ch) => {
        if (!this.selectedChannels[ch]) return 0
        const detail = this.channelDetails[ch]
        if (detail && !detail.validForCalculations) return 0
        return val
      }) as [number, number, number, number, number, number, number, number]

      const sampleTime = nowMs - (samples.length - 1 - i) * 4
      validSamples.push({
        timestamp: sampleTime,
        channels: maskedConditioned,
      })
    }

    if (validSamples.length === 0) {
      if (rejectedAdded > 0) {
        this.patchDiagnostics({
          nonFiniteRejected: this.diag.nonFiniteRejected + rejectedAdded,
          bleCallbacks: this.diag.bleCallbacks + 1,
          lastError: 'Rejected invalid/non-finite EEG sample batch',
        })
      }
      return
    }

    // Track BLE callback arrival window over 2000 ms so bursty 4-sample notifications report steady ~250 Hz
    this.callbackRateWindow.push({ atMs: nowMs, count: validSamples.length })
    const cutoff = nowMs - RATE_WINDOW_MS
    while (this.callbackRateWindow.length > 2 && (this.callbackRateWindow[0]?.atMs ?? 0) < cutoff) {
      this.callbackRateWindow.shift()
    }

    let measuredHz = this.diag.measuredHz
    if (this.callbackRateWindow.length >= 2) {
      const firstAt = this.callbackRateWindow[0]!.atMs
      const lastAt = this.callbackRateWindow[this.callbackRateWindow.length - 1]!.atMs
      const spanMs = lastAt - firstAt
      if (spanMs >= RATE_MIN_SPAN_MS) {
        let samplesAfterFirst = 0
        for (let i = 1; i < this.callbackRateWindow.length; i += 1) {
          samplesAfterFirst += this.callbackRateWindow[i]!.count
        }
        measuredHz = Number((samplesAfterFirst / (spanMs / 1000)).toFixed(1))
      }
    }

    const latestSample = validSamples[validSamples.length - 1]!
    this.latestSample = latestSample
    this.lastSampleTimestampMs = nowMs

    this.diagnosticCounter += 1
    if (this.diagnosticCounter % 6 === 1) {
      this.recomputeChannelDiagnostics(nowMs)
    }
    this.recomputeSpectra()

    const activeIndices = this.getActiveChannelIndices()
    const summary = summarizeChannelDiagnostics(this.channelDetails, activeIndices)
    const artifactMode = this.inferArtifactMode(activeIndices)

    this.patchDiagnostics({
      measuredHz,
      totalSamples: this.diag.totalSamples + validSamples.length,
      bleCallbacks: this.diag.bleCallbacks + 1,
      sequenceGaps: this.diag.sequenceGaps + seqGapsAdded,
      nonFiniteRejected: this.diag.nonFiniteRejected + rejectedAdded,
      lastPackNum: this.lastPackNum,
      lastPacketAt: nowMs,
      overallQuality: summary.overallQuality,
      lastError: rejectedAdded > 0 ? 'Rejected non-finite EEG samples' : null,
    })

    const frame: SignalStreamFrame = {
      timestamp: nowMs,
      isSimulated: false,
      eeg: latestSample,
      eegSamples: validSamples,
      bands: this.latestBandResult.bands,
      bandResult: this.latestBandResult,
      quality: summary.overallQuality,
      artifactMode,
      artifactScore: summary.artifactScore,
    }
    for (const listener of this.frameListeners) {
      listener(frame)
    }
  }

  private handleResistSample(sample: ResistSample): void {
    if (!sample || !Array.isArray(sample.channels) || sample.channels.length !== 8) return
    const nowMs = Date.now()
    const nextOhms = sample.channels.slice(0, 8).map(v => (typeof v === 'number' ? v : null))
    this.latestResistOhms = nextOhms
    this.lastResistAt = nowMs
    this.patchDiagnostics({ latestResistOhms: nextOhms, lastResistAt: nowMs })
    this.recomputeChannelDiagnostics(nowMs)
    this.recomputeSpectra()
  }

  private getActiveChannelIndices(): number[] {
    const active: number[] = []
    for (let i = 0; i < 8; i += 1) {
      if (this.selectedChannels[i]) active.push(i)
    }
    return active
  }

  private getExcludedChannels(): BrainBitExcludedChannelInfo[] {
    const excluded: BrainBitExcludedChannelInfo[] = []
    for (const detail of this.channelDetails) {
      if (!detail.active) {
        excluded.push({ sdkIndex: detail.channel, label: detail.label, reason: 'Inactive (unchecked)' })
      } else if (!detail.validForCalculations) {
        excluded.push({
          sdkIndex: detail.channel,
          label: detail.label,
          reason: detail.issues[0] ?? 'Insufficient waveform quality',
        })
      }
    }
    return excluded
  }

  private recomputeChannelDiagnostics(nowMs = Date.now()): void {
    const labels = getBrainBitSdkChannelLabels(this.montage)
    this.channelDetails = labels.map((label, channel) => {
      const rawBuf = this.rawBuffers[channel]
      const condBuf = this.conditionedBuffers[channel]
      const rawCount = rawBuf ? rawBuf.copyLatestInto(this.rawQualityScratch) : 0
      const condCount = condBuf ? condBuf.copyLatestInto(this.conditionedQualityScratch) : 0
      const n = Math.min(rawCount, condCount)
      return evaluateEegChannelDiagnostics({
        channel,
        label,
        rawSamplesUv: this.rawQualityScratch.subarray(0, n),
        conditionedSamplesUv: this.conditionedQualityScratch.subarray(0, n),
        sampleRateHz: this.sampleRateHz,
        impedanceOhms: this.latestResistOhms[channel] ?? null,
        resistMeasuredAtMs: this.lastResistAt,
        nowMs,
        displayScaleUv: this.displayScaleUv,
        active: this.selectedChannels[channel] ?? true,
      })
    })
    const activeIndices = this.getActiveChannelIndices()
    const summary = summarizeChannelDiagnostics(this.channelDetails, activeIndices)
    const excludedChannels = this.getExcludedChannels()
    const firstValid = this.channelDetails.find(d => d.active && d.validForCalculations)?.channel ?? null

    this.patchDiagnostics({
      channelDetails: this.channelDetails,
      excludedChannels,
      firstValidChannelIndex: firstValid,
      overallQuality: summary.overallQuality,
    })
  }

  private recomputeSpectra(): void {
    // Never silently substitute another channel for the user-selected analysisChannelIndex.
    const selected = this.channelDetails[this.analysisChannelIndex]
    const label = selected?.label ?? this.channelLabels[this.analysisChannelIndex] ?? 'Ch'

    if (!selected || !selected.active) {
      this.latestBandResult = emptyBandResult()
      this.patchDiagnostics({
        psdStatus: 'suppressed',
        psdSuppressionReason: `${label} is inactive (unchecked). Enable ${label} or select another channel.`,
      })
      return
    }

    if (!selected.validForCalculations) {
      this.latestBandResult = emptyBandResult()
      this.patchDiagnostics({
        psdStatus: 'suppressed',
        psdSuppressionReason: `${label} PSD suppressed: ${selected.issues[0] ?? 'insufficient signal quality'}.`,
      })
      return
    }

    const targetBuf = this.conditionedBuffers[this.analysisChannelIndex]
    if (!targetBuf) {
      this.latestBandResult = emptyBandResult()
      this.patchDiagnostics({ psdStatus: 'idle', psdSuppressionReason: null })
      return
    }

    const written = targetBuf.copyLatestInto(this.analysisScratch)
    if (written < 128) {
      this.latestBandResult = emptyBandResult()
      this.patchDiagnostics({
        psdStatus: 'idle',
        psdSuppressionReason:
          written > 0 ? `Collecting >=128 samples (~0.5 s) on ${label}...` : null,
      })
      return
    }

    const segLen = written >= 256 ? 256 : 128
    this.latestBandResult = computeConditionedBrainBitPSD(
      this.analysisScratch.subarray(0, written),
      this.sampleRateHz,
      segLen,
    )
    this.patchDiagnostics({
      psdStatus: 'active',
      psdSuppressionReason: null,
    })
  }

  private inferArtifactMode(activeIndices: readonly number[]): ArtifactSimulationMode {
    const relevant = this.channelDetails.filter(d => activeIndices.includes(d.channel))
    if (relevant.length > 0 && relevant.every(d => d.validatedQuality === 'no-contact')) {
      return 'dropout'
    }
    if (relevant.some(d => d.periodicInterferenceHz !== null)) {
      return 'mains-60hz'
    }
    if (relevant.some(d => d.flat || d.adcSaturated || d.baselineDrift)) {
      return 'loose-contact'
    }
    return 'none'
  }

  private async releaseSensorHandle(sensor: BrainBit2): Promise<string> {
    sensor.batteryLevelCallback = () => {}
    sensor.ampStatusCallback = () => {}
    sensor.signalCallback = () => {}
    sensor.resistCallback = () => {}
    sensor.disconnectedCallback = () => {}

    const parts: string[] = []
    try {
      await sensor.goIdle()
      parts.push('Idle + notifications stopped')
    } catch {
      parts.push('goIdle skipped/failed')
    }

    const bt = this.getBluetooth()
    if (bt?.getDevices) {
      try {
        const devices = await bt.getDevices()
        const match = devices.find(d => d.id === sensor.id)
        if (match?.gatt) {
          match.gatt.disconnect()
          parts.push('GATT disconnected')
        } else {
          parts.push('device handle not exposed by getDevices()')
        }
      } catch {
        parts.push('getDevices() failed')
      }
    } else {
      parts.push('GATT handle left idle')
    }

    return parts.join(' -> ')
  }

  private resetBuffersAndCounters(): void {
    this.lastSampleTimestampMs = null
    this.lastResistAt = null
    this.latestSample = null
    this.lastPackNum = null
    this.callbackRateWindow = []
    this.latestResistOhms = Array(8).fill(null)
    for (const buf of this.rawBuffers) buf.clear()
    for (const buf of this.conditionedBuffers) buf.clear()
    for (const filter of this.hpfFilters) filter.reset()
    for (const filter of this.notchFilters) filter.reset()
    this.latestBandResult = emptyBandResult()
    this.channelDetails = createInitialChannelDetails(
      this.latestResistOhms,
      this.montage,
      this.selectedChannels,
      null,
      this.displayScaleUv,
    )
    this.diag = {
      ...this.diag,
      totalSamples: 0,
      bleCallbacks: 0,
      sequenceGaps: 0,
      nonFiniteRejected: 0,
      lastPackNum: null,
      lastResistAt: null,
      latestResistOhms: [...this.latestResistOhms],
      channelDetails: this.channelDetails,
      excludedChannels: this.getExcludedChannels(),
      firstValidChannelIndex: this.channelDetails.find(d => d.active)?.channel ?? null,
      psdStatus: 'idle',
      psdSuppressionReason: null,
      overallQuality: 'no-contact',
    }
  }

  private patchDiagnostics(partial: Partial<BrainBitDiagnosticsSnapshot>): void {
    this.diag = {
      ...this.diag,
      ...partial,
    }
    for (const listener of this.diagListeners) {
      listener()
    }
  }

  private appendLog(entry: string): void {
    const line = `${new Date().toLocaleTimeString()} · ${entry}`
    const next = [line, ...this.diag.recentLogs].slice(0, MAX_LOGS)
    this.patchDiagnostics({ recentLogs: next })
  }
}
