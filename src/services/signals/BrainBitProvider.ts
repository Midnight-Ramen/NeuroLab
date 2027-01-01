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
import { BiquadNotchFilter, WelchBandPowerAnalyzer } from './SignalProcessing'
import { SIGNAL_MAX_AGE_MS, type EEGSignalProvider, type SignalStreamFrame } from './SignalProvider'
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
const HZ_WINDOW_SIZE = 32
const MAX_LOGS = 20

export type BrainBitConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error'
export type BrainBitMode = 'disconnected' | 'idle' | 'signal' | 'resist'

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
  effectiveAnalysisChannelIndex: number | null
  excludedChannels: BrainBitExcludedChannelInfo[]
  notch60Hz: boolean
  dcOffsetRemovalDisplay: boolean
  configuredRateHz: number
  measuredHz: number
  totalSamples: number
  bleCallbacks: number
  sequenceGaps: number
  nonFiniteRejected: number
  lastPackNum: number | null
  lastPacketAt: number | null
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
): BrainBitChannelQualityDetail[] {
  const labels = getBrainBitSdkChannelLabels(montage)
  return labels.map((label, channel) =>
    evaluateEegChannelDiagnostics(
      channel,
      label,
      [],
      250,
      resistOhms[channel] ?? null,
      undefined,
      selectedChannels[channel] ?? true,
    ),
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
 * Lifecycle, privacy, and signal integrity guarantees:
 * - Boots in non-streaming `idle` state after explicit user-gesture pairing.
 * - Never auto-reconnects or auto-rearms outputs on BLE disconnect or signal resume.
 * - Rejects non-finite samples and evaluates flatline, clipping, baseline drift, and 50/60 Hz
 *   periodic interference before marking any channel quality validated.
 * - Keeps raw EEG strictly local in volatile memory (`isSimulated = false`; zero cloud/storage export).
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
  private readonly notchFilters: BiquadNotchFilter[] = Array.from(
    { length: 8 },
    () => new BiquadNotchFilter(250, 60, 10),
  )
  private readonly filteredBuffers: Float64RingBuffer[] = Array.from(
    { length: 8 },
    () => new Float64RingBuffer(EEG_BUFFER_CAPACITY),
  )
  private readonly analysisScratch = new Float64Array(EEG_ANALYSIS_WINDOW)
  private readonly qualityScratch = new Float64Array(256)
  private readonly psdAnalyzer = new WelchBandPowerAnalyzer(250, 256)

  private frameListeners = new Set<(frame: SignalStreamFrame) => void>()
  private diagListeners = new Set<() => void>()

  private selectedChannels: boolean[] = Array(8).fill(true)
  private montage: BrainBitMontageId = 'standard'
  private analysisChannelIndex = 0
  private effectiveAnalysisChannelIndex: number | null = 0
  private notch60Hz = false

  private lastSampleTimestampMs: number | null = null
  private latestSample: EEGSample | null = null
  private latestBandResult: BandPowerResult = emptyBandResult()
  private latestResistOhms: (number | null)[] = Array(8).fill(null)
  private channelDetails: BrainBitChannelQualityDetail[] = createInitialChannelDetails(
    this.latestResistOhms,
    this.montage,
    this.selectedChannels,
  )
  private lastPackNum: number | null = null
  private recentSampleTimes: number[] = []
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
    effectiveAnalysisChannelIndex: 0,
    excludedChannels: [],
    notch60Hz: false,
    dcOffsetRemovalDisplay: true,
    configuredRateHz: 250,
    measuredHz: 0,
    totalSamples: 0,
    bleCallbacks: 0,
    sequenceGaps: 0,
    nonFiniteRejected: 0,
    lastPackNum: null,
    lastPacketAt: null,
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

  getChannelBuffer(channelIndex: number): Float64RingBuffer | undefined {
    return this.notch60Hz
      ? this.filteredBuffers[channelIndex]
      : this.rawBuffers[channelIndex]
  }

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

  setNotch60Hz(enabled: boolean): void {
    if (this.notch60Hz === enabled) return
    this.notch60Hz = enabled
    for (const filter of this.notchFilters) filter.reset()
    this.recomputeSpectra()
    this.patchDiagnostics({ notch60Hz: enabled })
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
    this.recentSampleTimes = []
    this.lastSampleTimestampMs = null
    this.latestSample = null
    for (const buf of this.rawBuffers) buf.clear()
    for (const buf of this.filteredBuffers) buf.clear()
    for (const filter of this.notchFilters) filter.reset()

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

      const microvolts = sample.channels.map(v => v * VOLTS_TO_MICROVOLTS) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ]

      for (let ch = 0; ch < 8; ch += 1) {
        const valUv = microvolts[ch] ?? 0
        this.rawBuffers[ch]?.push(valUv)
        const notched = this.notchFilters[ch]?.processSample(valUv) ?? valUv
        this.filteredBuffers[ch]?.push(this.notch60Hz ? notched : valUv)
      }

      const sanitizedMicrovolts = microvolts.map((val, ch) => {
        if (!this.selectedChannels[ch]) return 0
        const detail = this.channelDetails[ch]
        if (detail && !detail.validForCalculations) return 0
        return val
      }) as [number, number, number, number, number, number, number, number]

      const sampleTime = nowMs - (samples.length - 1 - i) * 4
      const eegSample: EEGSample = {
        timestamp: sampleTime,
        channels: sanitizedMicrovolts,
      }
      validSamples.push(eegSample)
      this.recentSampleTimes.push(nowMs)
    }

    if (this.recentSampleTimes.length > HZ_WINDOW_SIZE) {
      this.recentSampleTimes.splice(0, this.recentSampleTimes.length - HZ_WINDOW_SIZE)
    }

    let measuredHz = this.diag.measuredHz
    if (this.recentSampleTimes.length >= 2) {
      const first = this.recentSampleTimes[0] ?? nowMs
      const last = this.recentSampleTimes[this.recentSampleTimes.length - 1] ?? nowMs
      const spanSec = (last - first) / 1000
      if (spanSec > 0.01) {
        measuredHz = Number(((this.recentSampleTimes.length - 1) / spanSec).toFixed(1))
      }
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

    const latestSample = validSamples[validSamples.length - 1]!
    this.latestSample = latestSample
    this.lastSampleTimestampMs = nowMs

    this.diagnosticCounter += 1
    if (this.diagnosticCounter % 6 === 1) {
      this.recomputeChannelDiagnostics()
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
    const nextOhms = sample.channels.slice(0, 8).map(v => (typeof v === 'number' ? v : null))
    this.latestResistOhms = nextOhms
    this.recomputeChannelDiagnostics()
    const summary = summarizeChannelDiagnostics(
      this.channelDetails,
      this.getActiveChannelIndices(),
    )
    this.patchDiagnostics({
      latestResistOhms: nextOhms,
      overallQuality: summary.overallQuality,
    })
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
          reason: detail.issues[0] ?? 'Invalid signal/open contact',
        })
      }
    }
    return excluded
  }

  private recomputeChannelDiagnostics(): void {
    const labels = getBrainBitSdkChannelLabels(this.montage)
    this.channelDetails = labels.map((label, channel) => {
      const buf = this.rawBuffers[channel]
      const count = buf ? buf.copyLatestInto(this.qualityScratch) : 0
      const windowSlice = this.qualityScratch.subarray(0, count)
      return evaluateEegChannelDiagnostics(
        channel,
        label,
        windowSlice,
        this.sampleRateHz,
        this.latestResistOhms[channel] ?? null,
        undefined,
        this.selectedChannels[channel] ?? true,
      )
    })
    const activeIndices = this.getActiveChannelIndices()
    const summary = summarizeChannelDiagnostics(this.channelDetails, activeIndices)
    const excludedChannels = this.getExcludedChannels()
    this.patchDiagnostics({
      channelDetails: this.channelDetails,
      excludedChannels,
      overallQuality: summary.overallQuality,
    })
  }

  private recomputeSpectra(): void {
    const validIndices = this.channelDetails
      .filter(detail => detail.active && detail.validForCalculations)
      .map(detail => detail.channel)

    if (validIndices.length === 0) {
      this.effectiveAnalysisChannelIndex = null
      this.latestBandResult = emptyBandResult()
      this.patchDiagnostics({ effectiveAnalysisChannelIndex: null })
      return
    }

    const chosenIndex = validIndices.includes(this.analysisChannelIndex)
      ? this.analysisChannelIndex
      : validIndices[0]!

    this.effectiveAnalysisChannelIndex = chosenIndex
    const targetBuf =
      (this.notch60Hz
        ? this.filteredBuffers[chosenIndex]
        : this.rawBuffers[chosenIndex]) ?? this.rawBuffers[0]
    if (!targetBuf) return

    const written = targetBuf.copyLatestInto(this.analysisScratch)
    if (written >= 16) {
      this.latestBandResult = this.psdAnalyzer.analyzeChannel(
        this.analysisScratch.subarray(0, written),
        false,
      )
    } else {
      this.latestBandResult = emptyBandResult()
    }
    this.patchDiagnostics({
      effectiveAnalysisChannelIndex: this.effectiveAnalysisChannelIndex,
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
    if (relevant.some(d => d.flat || d.clipping || d.baselineDrift || d.contactQuality === 'poor')) {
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
    this.latestSample = null
    this.lastPackNum = null
    this.recentSampleTimes = []
    this.latestResistOhms = Array(8).fill(null)
    for (const buf of this.rawBuffers) buf.clear()
    for (const buf of this.filteredBuffers) buf.clear()
    for (const filter of this.notchFilters) filter.reset()
    this.latestBandResult = emptyBandResult()
    this.channelDetails = createInitialChannelDetails(
      this.latestResistOhms,
      this.montage,
      this.selectedChannels,
    )
    this.diag = {
      ...this.diag,
      totalSamples: 0,
      bleCallbacks: 0,
      sequenceGaps: 0,
      nonFiniteRejected: 0,
      lastPackNum: null,
      latestResistOhms: [...this.latestResistOhms],
      channelDetails: this.channelDetails,
      excludedChannels: this.getExcludedChannels(),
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
