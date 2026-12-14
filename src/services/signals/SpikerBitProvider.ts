import type { ChannelQuality, EMGSample, SignalQuality } from '@/common/types/signal.types'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { safetyManager } from '@/services/safety/SafetyManager'
import { Float64RingBuffer, ObjectRingBuffer } from './RingBuffer'
import { buildCalibrationProfile, normalizeWithCalibration } from './SignalProcessing'
import {
  SIGNAL_MAX_AGE_MS,
  type EMGSignalProvider,
  type SignalStreamFrame,
} from './SignalProvider'
import { providerRegistry } from './ProviderRegistry'
import {
  SPIKERBIT_PROTOCOL_VERSION,
  UartLineReassembler,
  parseSpikerBitLine,
  spikerBitCommands,
  type SpikerBitHandshake,
} from './SpikerBitProtocol'
import {
  WebBluetoothUartTransport,
  type BleDiscoveryMode,
  type BleGattProfileSnapshot,
  type BleUartConnection,
  type BleUartTransport,
  type StationSelection,
} from './SpikerBitBleTransport'
import { ThresholdHysteresis } from './ThresholdHysteresis'

export type SpikerBitConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'handshaking'
  | 'connected'
  | 'incompatible'
  | 'error'

export type SpikerBitCompatibility = 'unknown' | 'compatible' | 'incompatible'

export interface SpikerBitConfig {
  thresholdNormalized: number
  releaseThresholdNormalized: number
  maxPower: number
}

export interface SpikerBitPacketTrace {
  id: number
  timestamp: number
  direction: 'rx' | 'tx'
  rawText: string
  byteLength: number
  parsedTag: string
}

export interface SpikerBitDiagnosticsSnapshot {
  supported: boolean
  discoveryMode: BleDiscoveryMode
  connectionState: SpikerBitConnectionState
  compatibility: SpikerBitCompatibility
  compatibilityReason: string | null
  deviceId: string | null
  deviceName: string | null
  gattProfile: BleGattProfileSnapshot | null
  handshake: SpikerBitHandshake | null
  streaming: boolean
  fwArmed: boolean
  fwStopped: boolean
  servoDeg: number
  packetsReceived: number
  duplicatePackets: number
  missedPackets: number
  malformedPackets: number
  packetLossRate: number
  measuredHz: number
  acquisitionHz: number | null
  clock: string
  lastRttMs: number | null
  lastDiagCounter: number | null
  lastButtonEvent: string | null
  lastPacketAt: number | null
  lastError: string | null
  recentPackets: SpikerBitPacketTrace[]
  recentLogs: string[]
}

const DEFAULT_CONFIG: SpikerBitConfig = {
  thresholdNormalized: 0.25,
  releaseThresholdNormalized: 0.18,
  maxPower: 1023,
}

const HANDSHAKE_TIMEOUT_MS = 4000
const KEEPALIVE_INTERVAL_MS = 400
const POWER_HISTORY_CAPACITY = 600
const SAMPLE_HISTORY_CAPACITY = 600
const HZ_WINDOW_SIZE = 30
const MAX_DIAGNOSTIC_LOGS = 20
const MAX_PACKET_TRACE = 50
const packetEncoder = new TextEncoder()
const packetDecoder = new TextDecoder()
const VALID_DEVICE_IDS: Record<'diag' | 'emg', string> = {
  diag: 'NL-SB-DIAG',
  emg: 'NL-SB-EMG',
}

/**
 * Hardware Backyard Brains Spiker:bit provider over direct micro:bit V2 BLE UART (`NL-SB1`).
 *
 * Truthfulness & Safety Invariants:
 * - `isSimulated = false` and `supportsRawSamples = false`: hardware transmits processed EMG
 *   envelope (`0..1023`); `EMGSample.raw` is ALWAYS `null` and never synthesized.
 * - Requires explicit user gesture to connect and verified `H` protocol handshake before streaming.
 * - Never auto-reconnects or auto-rearms physical outputs upon disconnect/recovery.
 * - Forwards NeuroLab STOP transitions (`X\n`) and safety disarm (`W,0\n`) to firmware.
 */
export class SpikerBitProvider implements EMGSignalProvider {
  readonly id = 'spikerbit-ble'
  readonly name = 'Backyard Brains Spiker:bit'
  readonly kind = 'emg' as const
  readonly isSimulated = false
  readonly supportsRawSamples = false
  readonly sampleRateHz = 25

  private transport: BleUartTransport
  private connection: BleUartConnection | null = null
  private unsubReceive: (() => void) | null = null
  private unsubDisconnect: (() => void) | null = null
  private handshakeTimer: ReturnType<typeof setTimeout> | null = null
  private keepaliveTimer: ReturnType<typeof setInterval> | null = null
  private sessionToken = 0
  private outputEpoch = 0
  private armRequested = false
  private boardMs: number | null = null
  private arrivalMs = 0
  private lagMs = 0

  private clockFault(reason: string) {
    this.outputEpoch++
    this.lastSampleTimestampMs = null
    this.thresholdLatch.reset()
    safetyManager.disarm(reason)
    this.patchDiagnostics({ acquisitionHz: null, clock: reason })
  }

  private resetClock() {
    this.boardMs = null
    this.lagMs = 0
    this.diagState = { ...this.diagState, acquisitionHz: null, clock: 'waiting' }
  }

  private advanceClock(ms: number, now: number): boolean {
    const prev = this.boardMs
    const elapsed = now - this.arrivalMs
    this.arrivalMs = now
    this.boardMs = ms
    if (prev === null) return true // Display only until progress is observed.
    const delta = (ms - prev) >>> 0
    if (!delta || delta >= 0x80000000 || elapsed < 0) {
      this.clockFault(!delta ? 'frozen' : 'clock discontinuity')
      this.boardMs = prev
      this.arrivalMs = now - elapsed
      return false
    }
    // BLE batches can arrive together. Carry delivery debt until the board catches up.
    this.lagMs = Math.max(0, this.lagMs + elapsed - delta)
    if (elapsed > SIGNAL_MAX_AGE_MS || delta > SIGNAL_MAX_AGE_MS) {
      this.clockFault('acquisition gap')
    }
    if (this.lagMs > SIGNAL_MAX_AGE_MS || delta > elapsed + SIGNAL_MAX_AGE_MS) {
      this.clockFault('clock skew or delayed data')
      return false
    }
    this.diagState = { ...this.diagState, clock: 'advancing', acquisitionHz: 1000 / delta }
    return true
  }

  private packetTraceId = 0

  private config: SpikerBitConfig = { ...DEFAULT_CONFIG }
  private calibration: ReturnType<typeof buildCalibrationProfile> | null = null

  getCalibration() { return this.calibration }

  calibrate(rest: number[], flex: number[]) {
    if (!this.isFresh() || [rest, flex].some(values => values.length < 20 || values.some(v => v >= 1023))) {
      throw new Error('Need two fresh, unclipped captures of at least 20 samples.')
    }
    const profile = buildCalibrationProfile('emg', rest, flex, false)
    this.calibration = Object.freeze(profile)
    this.thresholdLatch.reset()
    this.patchDiagnostics({})
    return profile
  }

  clearCalibration() {
    this.calibration = null
    this.thresholdLatch.reset()
    this.patchDiagnostics({})
  }

  private clearEnvelope() {
    this.resetClock()
    this.latestSample = null
    this.lastSampleTimestampMs = null
    this.powerBuffer.clear()
    this.sampleBuffer.clear()
    this.thresholdLatch.reset()
    this.calibration = null
  }

  private thresholdLatch = new ThresholdHysteresis()
  private reassembler = new UartLineReassembler()
  private powerBuffer = new Float64RingBuffer(POWER_HISTORY_CAPACITY)
  private sampleBuffer = new ObjectRingBuffer<EMGSample>(SAMPLE_HISTORY_CAPACITY)
  private arrivalTimestamps: number[] = []
  private lastAcceptedSeq: number | null = null
  private lastSampleTimestampMs: number | null = null
  private latestSample: EMGSample | null = null
  private running = false

  private frameListeners = new Set<(frame: SignalStreamFrame) => void>()
  private diagListeners = new Set<() => void>()
  private statusListeners = new Set<(state: { fwArmed: boolean; fwStopped: boolean; servoDeg: number }) => void>()
  private ackListeners = new Set<(cmd: string, detail: string) => void>()

  private diagState: SpikerBitDiagnosticsSnapshot

  constructor(transport: BleUartTransport = new WebBluetoothUartTransport()) {
    this.transport = transport
    this.diagState = this.createInitialDiagState()
    safetyManager.subscribe(snapshot => {
      if (!this.connection) return
      const needsDisarm = this.armRequested || this.diagState.fwArmed
      if (!snapshot.isOutputPermitted) {
        this.outputEpoch++
        this.armRequested = false
      }
      if (snapshot.isStopped && !this.diagState.fwStopped) {
        if (this.running) {
          this.running = false
          this.clearEnvelope()
          this.patchDiagnostics({ streaming: false, measuredHz: 0, fwArmed: false })
          providerRegistry.disconnect(this)
        }
        void this.connection.writeLine(spikerBitCommands.stop()).catch(() => undefined)
      } else if (!snapshot.isOutputPermitted && needsDisarm) {
        this.patchDiagnostics({ fwArmed: false })
        void this.connection.writeLine(spikerBitCommands.arm(false)).catch(() => undefined)
      }
    })
  }

  private createInitialDiagState(discoveryMode: BleDiscoveryMode = 'microbit'): SpikerBitDiagnosticsSnapshot {
    return {
      supported: this.transport.isSupported(),
      discoveryMode,
      connectionState: 'disconnected',
      compatibility: 'unknown',
      compatibilityReason: null,
      deviceId: null,
      deviceName: null,
      gattProfile: null,
      handshake: null,
      streaming: false,
      fwArmed: false,
      fwStopped: false,
      servoDeg: 0,
      packetsReceived: 0,
      duplicatePackets: 0,
      missedPackets: 0,
      malformedPackets: 0,
      packetLossRate: 0,
      measuredHz: 0,
      acquisitionHz: null,
      clock: 'waiting',
      lastRttMs: null,
      lastDiagCounter: null,
      lastButtonEvent: null,
      lastPacketAt: null,
      lastError: null,
      recentPackets: [],
      recentLogs: [],
    }
  }

  /** Replace BLE transport cleanly (e.g., unit test mock) while disconnected. */
  setTransport(next: BleUartTransport): void {
    this.transport = next
    this.patchDiagnostics({ supported: next.isSupported() })
  }

  getConfig(): SpikerBitConfig {
    return { ...this.config }
  }

  updateConfig(partial: Partial<SpikerBitConfig>): void {
    const nextThresh =
      partial.thresholdNormalized !== undefined
        ? Math.max(0.05, Math.min(0.95, partial.thresholdNormalized))
        : this.config.thresholdNormalized
    const maxRelease = Math.max(0.01, Number((nextThresh - 0.02).toFixed(2)))
    const nextRelease =
      partial.releaseThresholdNormalized !== undefined
        ? Math.max(0.01, Math.min(maxRelease, partial.releaseThresholdNormalized))
        : Math.min(this.config.releaseThresholdNormalized, maxRelease)
    this.config = {
      ...this.config,
      ...partial,
      thresholdNormalized: nextThresh,
      releaseThresholdNormalized: nextRelease,
    }
  }

  getDiagnostics = (): SpikerBitDiagnosticsSnapshot => {
    const now = Date.now()
    if (
      this.diagState.lastPacketAt !== null &&
      now - this.diagState.lastPacketAt > SIGNAL_MAX_AGE_MS &&
      this.diagState.measuredHz !== 0
    ) {
      this.diagState = { ...this.diagState, measuredHz: 0 }
    }
    return this.diagState
  }

  subscribeDiagnostics = (listener: () => void): (() => void) => {
    this.diagListeners.add(listener)
    return () => {
      this.diagListeners.delete(listener)
    }
  }

  onStatus(listener: (state: { fwArmed: boolean; fwStopped: boolean; servoDeg: number }) => void): () => void {
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  onAck(listener: (cmd: string, detail: string) => void): () => void {
    this.ackListeners.add(listener)
    return () => this.ackListeners.delete(listener)
  }

  getPowerBuffer(): Float64RingBuffer {
    return this.powerBuffer
  }

  getPowerSnapshot(count = 200): number[] {
    return this.powerBuffer.toArray(count)
  }

  canStreamEmg(): boolean {
    return (
      this.connection !== null &&
      this.diagState.compatibility === 'compatible' &&
      this.diagState.handshake?.variant === 'emg' &&
      this.diagState.handshake.capabilities.includes('emg-env')
    )
  }

  canControlPhysicalOutputs(): boolean {
    return (
      this.canStreamEmg() &&
      this.diagState.handshake?.deviceId === VALID_DEVICE_IDS.emg &&
      this.diagState.handshake.servoPin === 'P0' &&
      this.diagState.handshake?.capabilities.includes('servo-p0') === true
    )
  }

  private pendingStationConfirmation = false

  confirmStation(deviceId: string): boolean {
    if (!this.connection || this.diagState.connectionState !== 'connected' || deviceId !== this.connection.deviceId) return false
    if (this.pendingStationConfirmation && this.diagState.handshake?.variant === 'diag' &&
        this.diagState.handshake.deviceId !== 'NL-SB-DIAG-OPEN' && !this.diagState.lastButtonEvent) return false
    this.pendingStationConfirmation = false
    return true
  }

  async connect(options?: { autoStart?: boolean; discoveryMode?: BleDiscoveryMode; station?: StationSelection }): Promise<boolean> {
    if (this.connection) {
      await this.disconnect('Replacing active Spiker:bit session')
    }

    const token = ++this.sessionToken
    this.pendingStationConfirmation = !!options?.station && !options.station.deviceId
    const discoveryMode = options?.discoveryMode ?? this.diagState.discoveryMode
    this.reassembler.reset()
    this.lastAcceptedSeq = null
    this.arrivalTimestamps = []
    this.clearEnvelope()

    this.diagState = {
      ...this.createInitialDiagState(discoveryMode),
      supported: this.transport.isSupported(),
      connectionState: 'connecting',
    }
    this.pushLog(`Requesting BLE UART picker (mode: ${discoveryMode})...`)
    this.notifyDiagnostics()

    try {
      const conn = await this.transport.requestAndConnect({ discoveryMode, station: options?.station })
      if (token !== this.sessionToken) {
        await conn.disconnect().catch(() => undefined)
        return false
      }

      this.connection = conn
      this.unsubReceive = conn.onReceive(chunk => this.handleIncomingChunk(token, chunk))
      this.unsubDisconnect = conn.onDisconnect(() => this.handleTransportDisconnected(token))

      this.patchDiagnostics({
        connectionState: 'handshaking',
        deviceId: conn.deviceId,
        deviceName: conn.deviceName,
        gattProfile: conn.gattProfile,
        lastError: null,
      })
      this.pushLog(
        `Connected to ${conn.deviceName} (${conn.gattProfile.services.length} GATT services); awaiting NL-SB1 handshake...`,
      )

      const handshakeOk = await this.awaitHandshake(token, conn)
      if (!handshakeOk || token !== this.sessionToken) {
        return false
      }

      this.startKeepaliveLoop(token)
      if (safetyManager.getSnapshot().isStopped) {
        await this.sendCommand(spikerBitCommands.stop())
      } else {
        // Explicit safety invariant: never start physical outputs on connect.
        await this.sendCommand(spikerBitCommands.arm(false))
      }

      if (options?.autoStart && !safetyManager.getSnapshot().isStopped) {
        await this.start()
      }
      return true
    } catch (error) {
      if (token !== this.sessionToken) return false
      const message = error instanceof Error ? error.message : 'Unable to connect to Spiker:bit over Web Bluetooth.'
      this.patchDiagnostics({
        connectionState: 'error',
        lastError: message,
      })
      this.pushLog(`Connection error: ${message}`)
      diagnosticsService.log('device', 'Spiker:bit connection failed', message, 'warn')
      return false
    }
  }

  async disconnect(reason = 'User disconnected Spiker:bit'): Promise<void> {
    this.armRequested = false
    this.sessionToken += 1
    const token = this.sessionToken
    this.clearTimers()
    const conn = this.connection
    this.connection = null
    this.unsubReceive?.()
    this.unsubDisconnect?.()
    this.unsubReceive = null
    this.unsubDisconnect = null

    this.running = false
    safetyManager.disarm(reason)
    if (conn) {
      await conn.writeLine(spikerBitCommands.arm(false)).catch(() => undefined)
      await conn.writeLine(spikerBitCommands.stream(false)).catch(() => undefined)
      await conn.disconnect().catch(() => undefined)
    }

    if (token !== this.sessionToken) return
    this.clearEnvelope()
    this.lastAcceptedSeq = null
    this.arrivalTimestamps = []
    this.thresholdLatch.reset()
    providerRegistry.disconnect(this)
    safetyManager.handleDeviceDisconnected(this.name)

    this.patchDiagnostics({
      connectionState: 'disconnected',
      streaming: false,
      fwArmed: false,
      measuredHz: 0,
      servoDeg: 0,
      compatibilityReason: null,
    })
    this.pushLog(reason)
  }

  async start(): Promise<void> {
    if (this.pendingStationConfirmation) throw new Error('Confirm the station board before streaming.')
    if (!this.connection || this.diagState.compatibility !== 'compatible') {
      throw new Error('Cannot start streaming before a compatible Spiker:bit handshake completes.')
    }
    if (safetyManager.getSnapshot().isStopped || this.diagState.fwStopped) throw new Error('Reset STOP before starting.')
    if (this.running) return

    this.lastAcceptedSeq = null
    this.arrivalTimestamps = []
    this.thresholdLatch.reset()
    this.resetClock()
    this.running = true

    if (this.diagState.handshake?.variant === 'emg') {
      providerRegistry.connect(this)
    }

    const token = this.sessionToken
    try {
      await this.sendCommand(spikerBitCommands.stream(true))
    } catch (error) {
      if (token === this.sessionToken) await this.stop()
      throw error
    }
    if (!this.running || token !== this.sessionToken) return
    this.patchDiagnostics({ streaming: true, measuredHz: 0 })
    this.pushLog(`Started ${this.diagState.handshake?.variant === 'emg' ? 'EMG' : 'diagnostic'} stream`)
  }

  async stop(): Promise<void> {
    const token = this.sessionToken
    if (this.canStreamEmg()) safetyManager.disarm('EMG stream stopped')
    const wasRunning = this.running || this.diagState.streaming
    this.running = false
    this.clearEnvelope()
    providerRegistry.disconnect(this)

    if (this.connection) {
      await this.sendCommand(spikerBitCommands.stream(false)).catch(() => undefined)
    }
    if (wasRunning && token === this.sessionToken && !this.running) {
      this.patchDiagnostics({ streaming: false, measuredHz: 0 })
      this.pushLog('Stopped stream')
    }
  }

  async sendPing(): Promise<void> {
    await this.sendCommand(spikerBitCommands.ping(Date.now()))
  }

  async setFirmwareArmed(armed: boolean): Promise<void> {
    if (armed) {
      if (!this.canControlPhysicalOutputs()) {
        throw new Error('Connected firmware does not support Spiker:bit P0 physical actuator control.')
      }
      if (!this.isFresh() || this.diagState.fwStopped || !safetyManager.isOutputPermitted()) {
        throw new Error('SafetyManager has not permitted armed outputs.')
      }
    }
    this.armRequested = armed
    if (!armed) {
      this.outputEpoch++
      safetyManager.disarm('Firmware disarm requested')
    }
    await this.sendCommand(spikerBitCommands.arm(armed))
  }

  async setServoAngle(angleDeg: number, issuedAt = Date.now()): Promise<void> {
    if (!this.canControlPhysicalOutputs()) {
      throw new Error('Physical servo output requires compatible EMG firmware with Pin P0 support.')
    }
    if (!this.isFresh() || !this.diagState.fwArmed || this.diagState.fwStopped || !safetyManager.isOutputPermitted()) {
      throw new Error('Physical servo command blocked by SafetyManager.')
    }
    await this.sendCommand(spikerBitCommands.servo(angleDeg), issuedAt)
  }

  async setLedMask(rows: readonly number[], issuedAt = Date.now()): Promise<void> {
    if (safetyManager.getSnapshot().isStopped || this.diagState.fwStopped) throw new Error('STOP latched.')
    if (!this.connection || this.diagState.compatibility !== 'compatible') {
      throw new Error('Spiker:bit is not connected.')
    }
    if (this.diagState.handshake?.variant === 'emg' && (!this.isFresh() || !this.diagState.fwArmed || this.diagState.fwStopped || !safetyManager.isOutputPermitted())) {
      throw new Error('Physical LED matrix command blocked until SafetyManager permits outputs.')
    }
    await this.sendCommand(spikerBitCommands.ledMask(rows), issuedAt)
  }

  async sendEmergencyStop(): Promise<void> {
    safetyManager.emergencyStop('Spiker:bit emergency STOP triggered')
    if (this.connection) {
      await this.sendCommand(spikerBitCommands.stop()).catch(() => undefined)
    }
  }

  async sendResetStop(): Promise<void> {
    safetyManager.reset()
    if (this.connection) {
      await this.sendCommand(spikerBitCommands.resetStop()).catch(() => undefined)
    }
  }

  setDiscoveryMode(mode: BleDiscoveryMode): void {
    this.patchDiagnostics({ discoveryMode: mode })
  }

  clearPacketLog(): void {
    this.patchDiagnostics({ recentPackets: [] })
  }

  /**
   * Sends a manual BLE UART line from the diagnostics console while preserving
   * physical output & STOP safety gates (rejects M,/W,1 unless output is permitted).
   */
  async sendDiagnosticCommand(rawLine: string): Promise<void> {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      throw new Error('Cannot send empty UART line.')
    }
    const upper = trimmed.toUpperCase()
    if (/[\r\n]/.test(trimmed)) throw new Error('Send one command at a time.')
    if (this.pendingStationConfirmation && !/^(I|P,[^,]+|X)$/.test(upper)) throw new Error('Confirm the station board first.')
    if (upper === 'X') return this.sendEmergencyStop()
    if (upper === 'S,1' && !this.canStreamEmg()) return this.start()
    if (upper === 'S,0') return this.stop()
    if (!/^(I|P,[^,]+)$/.test(upper)) {
      throw new Error('Blocked unsafe diagnostic command: use the dedicated controls.')
    }
    await this.sendCommand(`${trimmed}\n`)
  }

  private async sendCommand(line: string, issuedAt = Date.now()): Promise<void> {
    if (!this.connection) {
      throw new Error('Spiker:bit is not connected.')
    }
    const normalized = line.endsWith('\n') ? line : `${line}\n`
    const token = this.sessionToken
    const epoch = this.outputEpoch
    const conn = this.connection
    const output = /^(L,|M,|W,1)/.test(normalized)
    await conn.writeLine(normalized, () => {
      if (token !== this.sessionToken || conn !== this.connection) return false
      if (normalized.startsWith('P,') && this.diagState.handshake?.variant === 'emg') {
        return epoch === this.outputEpoch && !safetyManager.getSnapshot().isStopped &&
          (!this.diagState.fwArmed || (this.isFresh() && safetyManager.isOutputPermitted()))
      }
      if (!output) return true
      const age = Date.now() - issuedAt
      if (!(age >= 0 && age <= 1000) || epoch !== this.outputEpoch ||
          safetyManager.getSnapshot().isStopped || this.diagState.fwStopped ||
          this.diagState.compatibility !== 'compatible') return false
      if (this.diagState.handshake?.variant === 'diag') return normalized.startsWith('L,')
      return this.armRequested && this.canControlPhysicalOutputs() && this.isFresh() &&
        safetyManager.isOutputPermitted() && (normalized === 'W,1\n' || this.diagState.fwArmed)
    })
    if (token === this.sessionToken) {
      this.recordPacket('tx', normalized, packetEncoder.encode(normalized).byteLength, normalized.split(',')[0]?.trim() || 'TX')
    }
  }

  isRunning(): boolean {
    return this.running
  }

  isFresh(nowMs = Date.now()): boolean {
    if (
      !this.running ||
      !this.canStreamEmg() ||
      this.diagState.clock !== 'advancing' ||
      this.lastSampleTimestampMs === null ||
      nowMs < this.lastSampleTimestampMs
    ) {
      return false
    }
    return nowMs - this.lastSampleTimestampMs + this.lagMs <= SIGNAL_MAX_AGE_MS
  }

  getChannelQuality(): ChannelQuality[] {
    if (!this.connection || !this.canStreamEmg() || !this.running) {
      return [{ channel: 0, quality: 'no-contact' }]
    }
    if (!this.isFresh()) {
      return [{ channel: 0, quality: 'no-contact' }]
    }
    const loss = this.diagState.packetLossRate
    const quality: SignalQuality = loss > 0.2 ? 'poor' : loss > 0.05 ? 'fair' : 'good'
    return [{ channel: 0, quality }]
  }

  getLatestEMG(): EMGSample | null {
    return this.latestSample
  }

  subscribe(listener: (frame: SignalStreamFrame) => void): () => void {
    this.frameListeners.add(listener)
    return () => {
      this.frameListeners.delete(listener)
    }
  }

  /** Helper mainly for unit tests and manual reset tracking */
  resetDiagnosticsCounters(): void {
    this.lastAcceptedSeq = null
    this.arrivalTimestamps = []
    this.patchDiagnostics({
      packetsReceived: 0,
      duplicatePackets: 0,
      missedPackets: 0,
      malformedPackets: 0,
      packetLossRate: 0,
      measuredHz: 0,
      lastRttMs: null,
      lastDiagCounter: null,
    })
  }

  private async awaitHandshake(token: number, conn: BleUartConnection): Promise<boolean> {
    return await new Promise<boolean>(resolve => {
      let settled = false
      const settle = (ok: boolean) => {
        if (settled) return
        settled = true
        if (this.handshakeTimer) {
          clearTimeout(this.handshakeTimer)
          this.handshakeTimer = null
        }
        unsub()
        resolve(ok)
      }

      const unsub = this.subscribeDiagnostics(() => {
        if (token !== this.sessionToken) {
          settle(false)
          return
        }
        if (this.diagState.connectionState === 'connected') {
          settle(true)
        } else if (
          this.diagState.connectionState === 'incompatible' ||
          this.diagState.connectionState === 'disconnected' ||
          this.diagState.connectionState === 'error'
        ) {
          settle(false)
        }
      })

      this.handshakeTimer = setTimeout(() => {
        if (token !== this.sessionToken) {
          settle(false)
          return
        }
        const reason = 'Timed out waiting for NL-SB1 firmware handshake (`H,...`). Flash diagnostic or EMG firmware.'
        this.patchDiagnostics({
          connectionState: 'incompatible',
          compatibility: 'incompatible',
          compatibilityReason: reason,
          lastError: reason,
        })
        this.pushLog(reason)
        void this.connection?.disconnect().catch(() => undefined)
        settle(false)
      }, HANDSHAKE_TIMEOUT_MS)
      // Subscribe first: a fast board can notify before the write promise resolves.
      void conn.writeLine(spikerBitCommands.ident()).catch(error => {
        if (settled || token !== this.sessionToken) return
        this.patchDiagnostics({connectionState:'error', lastError: error instanceof Error ? error.message : 'UART identification failed.'})
        void conn.disconnect().catch(() => undefined)
        settle(false)
      })
    })
  }

  private startKeepaliveLoop(token: number): void {
    this.clearKeepalive()
    this.keepaliveTimer = setInterval(() => {
      if (token !== this.sessionToken || !this.connection) {
        this.clearKeepalive()
        return
      }
      const diagnostic = this.diagState.handshake?.variant === 'diag' && this.diagState.streaming
      if (this.armRequested && !this.isFresh()) safetyManager.disarm('EMG stream stale')
      const bench = this.diagState.handshake?.deviceId === 'NL-SB-EMG-OPEN' && this.isFresh()
      if (bench || diagnostic || (this.isFresh() && this.diagState.fwArmed && safetyManager.isOutputPermitted())) {
        void this.sendPing().catch(() => undefined)
      }
    }, KEEPALIVE_INTERVAL_MS)
  }

  private handleTransportDisconnected(token: number): void {
    if (token !== this.sessionToken) return
    this.armRequested = false
    this.sessionToken += 1
    this.clearTimers()
    this.unsubReceive?.()
    this.unsubDisconnect?.()
    this.unsubReceive = null
    this.unsubDisconnect = null
    this.connection = null
    this.running = false
    this.clearEnvelope()

    providerRegistry.disconnect(this)
    safetyManager.handleDeviceDisconnected(this.name)

    this.patchDiagnostics({
      connectionState: 'disconnected',
      streaming: false,
      fwArmed: false,
      servoDeg: 0,
      measuredHz: 0,
    })
    this.pushLog('Bluetooth link closed; SafetyManager disarmed physical outputs.')
    diagnosticsService.log('device', 'Spiker:bit disconnected', 'Bluetooth UART connection closed.', 'warn')
  }

  private handleIncomingChunk(token: number, chunk: Uint8Array | string): void {
    if (token !== this.sessionToken) return
    const rawText = typeof chunk === 'string' ? chunk : packetDecoder.decode(chunk)
    const byteLength = typeof chunk === 'string' ? packetEncoder.encode(chunk).byteLength : chunk.byteLength
    const lines = this.reassembler.push(chunk)
    const tagSummary = lines.length > 0 ? lines.map(l => l.split(',')[0] ?? '?').join('+') : 'FRAG'
    // Avoid retaining envelope bytes (including fragmented frames) in packet diagnostics.
    if (this.diagState.handshake?.variant === 'diag') this.recordPacket('rx', rawText, byteLength, tagSummary)
    else for (const line of lines) {
      if (!line.startsWith('E,')) this.recordPacket('rx', line, packetEncoder.encode(line).length, line.split(',')[0] ?? '?')
    }
    for (const line of lines) {
      this.handleParsedLine(token, line)
    }
  }

  private recordPacket(
    direction: 'rx' | 'tx',
    rawText: string,
    byteLength: number,
    parsedTag: string,
  ): void {
    const escaped = rawText.replace(/\r/g, '\\r').replace(/\n/g, '\\n')
    const entry: SpikerBitPacketTrace = {
      id: ++this.packetTraceId,
      timestamp: Date.now(),
      direction,
      rawText: escaped,
      byteLength,
      parsedTag,
    }
    this.diagState = {
      ...this.diagState,
      recentPackets: [entry, ...this.diagState.recentPackets].slice(0, MAX_PACKET_TRACE),
    }
    this.notifyDiagnostics()
  }

  private handleParsedLine(token: number, rawLine: string): void {
    if (token !== this.sessionToken) return
    const msg = parseSpikerBitLine(rawLine)
    const nowMs = Date.now()

    if (msg.kind === 'malformed') {
      if (this.running && rawLine.startsWith('E,')) this.clockFault('invalid EMG frame')
      this.patchDiagnostics({
        malformedPackets: this.diagState.malformedPackets + 1,
        lastError: msg.error,
      })
      this.pushLog(`Malformed packet: ${msg.error}`)
      return
    }

    if (msg.kind === 'handshake') {
      if (this.diagState.handshake && this.running) {
        this.clockFault('new handshake')
        this.resetClock()
        this.lastAcceptedSeq = null
      }
      const h = msg.handshake
      const expectedId = VALID_DEVICE_IDS[h.variant]
      const validVersion = h.protocolVersion === SPIKERBIT_PROTOCOL_VERSION
      const bench = h.variant === 'emg' && h.deviceId === 'NL-SB-EMG-OPEN'
      const localBench = bench && import.meta.env.VITE_INSTRUCTOR_EMG === '1' &&
        ['localhost', '127.0.0.1'].includes(location.hostname) &&
        h.capabilities.length === 1 && h.capabilities[0] === 'emg-env'
      const validIdentity = localBench || h.deviceId === expectedId ||
        (h.variant === 'diag' && ['NL-SB-DIAG-JW','NL-SB-DIAG-OPEN'].includes(h.deviceId))
      const validPin = h.variant === 'diag' || bench ? h.servoPin === 'none' : h.servoPin === 'P0'

      if (!validVersion || !validIdentity || !validPin || (h.variant === 'emg' && !h.capabilities.includes('emg-env'))) {
        const reason = !validVersion
          ? `Incompatible protocol v${h.protocolVersion} (expected v${SPIKERBIT_PROTOCOL_VERSION}).`
          : !validIdentity
            ? `Unrecognized firmware identity "${h.deviceId}" (expected "${expectedId}").`
            : `Invalid capabilities or servo pin declaration "${h.servoPin}" for ${h.variant} firmware.`
        this.patchDiagnostics({
          connectionState: 'incompatible',
          compatibility: 'incompatible',
          compatibilityReason: reason,
          handshake: h,
          lastError: reason,
        })
        this.pushLog(`Incompatible firmware rejected: ${reason}`)
        return
      }

      this.patchDiagnostics({
        connectionState: 'connected',
        compatibility: 'compatible',
        compatibilityReason: null,
        handshake: h,
        lastError: null,
      })
      this.pushLog(`Verified ${h.deviceId} v${h.firmwareVersion} (${h.capabilities.join(', ')})`)
      return
    }

    if (this.diagState.compatibility !== 'compatible') {
      this.patchDiagnostics({
        malformedPackets: this.diagState.malformedPackets + 1,
        lastError: 'Ignored telemetry prior to compatible handshake.',
      })
      return
    }

    if (msg.kind === 'status') {
      if (this.diagState.fwArmed && !msg.fwArmed) safetyManager.disarm('Board disarmed')
      if (msg.fwStopped || (!msg.streaming && this.diagState.streaming)) {
        this.running = false
        this.clearEnvelope()
        providerRegistry.disconnect(this)
        safetyManager.disarm('Board stream stopped')
      }
      this.patchDiagnostics({
        streaming: msg.streaming,
        fwArmed: msg.fwArmed && this.armRequested,
        fwStopped: msg.fwStopped,
        servoDeg: msg.servoDeg,
      })
      if (msg.fwArmed && !this.armRequested) {
        void this.connection?.writeLine(spikerBitCommands.arm(false)).catch(() => undefined)
      }
      for (const listener of this.statusListeners) {
        listener({ fwArmed: this.diagState.fwArmed, fwStopped: msg.fwStopped, servoDeg: msg.servoDeg })
      }
      return
    }

    if (msg.kind === 'ack') {
      if (msg.cmd === 'P') {
        const sentAt = Number(msg.detail)
        if (Number.isFinite(sentAt) && sentAt > 0 && sentAt <= nowMs) {
          this.patchDiagnostics({ lastRttMs: Math.max(0, nowMs - sentAt) })
        }
      } else if (msg.cmd === 'BTN' && msg.detail === 'A') {
        this.patchDiagnostics({ lastButtonEvent: `${new Date(nowMs).toLocaleTimeString()} · Button ${msg.detail}` })
        this.pushLog(`Physical board Button ${msg.detail} event received via BLE UART`)
      } else {
        this.pushLog(`ACK ${msg.cmd}: ${msg.detail}`)
        if (msg.cmd === 'W' && msg.detail.startsWith('0,WATCHDOG')) {
          this.outputEpoch++
          this.patchDiagnostics({ fwArmed: false })
          safetyManager.disarm('Spiker:bit firmware output watchdog expired')
        }
      }
      for (const listener of this.ackListeners) {
        listener(msg.cmd, msg.detail)
      }
      return
    }

    if (msg.kind === 'diag') {
      if (this.diagState.handshake?.variant !== 'diag') {
        this.patchDiagnostics({ malformedPackets: this.diagState.malformedPackets + 1 })
        return
      }
      const seqUpdate = this.trackSequence(msg.seq, nowMs)
      if (!seqUpdate.accepted) return
      this.patchDiagnostics({
        lastDiagCounter: msg.counter,
        lastPacketAt: nowMs,
        packetsReceived: seqUpdate.packetsReceived,
        missedPackets: seqUpdate.missedPackets,
        packetLossRate: seqUpdate.packetLossRate,
        measuredHz: seqUpdate.measuredHz,
      })
      return
    }

    if (msg.kind === 'emg') {
      if (!this.running || this.diagState.fwStopped || safetyManager.getSnapshot().isStopped) return
      if (this.diagState.handshake?.variant !== 'emg') {
        this.patchDiagnostics({
          malformedPackets: this.diagState.malformedPackets + 1,
          lastError: 'Received EMG frame from non-EMG firmware.',
        })
        return
      }
      if (this.lastAcceptedSeq !== null && msg.seq < this.lastAcceptedSeq && msg.seq <= 1 &&
          this.boardMs !== null && msg.sampleMs < this.boardMs) {
        this.clockFault('possible board restart')
        this.resetClock()
        this.lastAcceptedSeq = null
      }
      const seqUpdate = this.trackSequence(msg.seq, nowMs)
      if (!seqUpdate.accepted) {
        this.clockFault('repeated or reordered sequence')
        return
      }
      if (this.lastSampleTimestampMs !== null && !this.isFresh(nowMs) && this.diagState.clock === 'advancing') {
        this.clockFault('Gap in live EMG')
      }
      if (!this.advanceClock(msg.sampleMs, nowMs)) {
        this.patchDiagnostics({ packetsReceived: seqUpdate.packetsReceived, measuredHz: seqUpdate.measuredHz,
          lastPacketAt: nowMs, missedPackets: seqUpdate.missedPackets, packetLossRate: seqUpdate.packetLossRate })
        return
      }
      const activeCal = this.calibration
      const normalizedActivation = Number(
        normalizeWithCalibration(msg.musclePower, activeCal, this.config.maxPower).toFixed(3),
      )
      const { thresholdNormalized: effectiveThreshold, releaseThresholdNormalized: effectiveRelease } = this.config
      const thresholdActive = this.thresholdLatch.update(
        normalizedActivation,
        effectiveThreshold,
        effectiveRelease,
      )

      const sample: EMGSample = {
        timestamp: nowMs,
        raw: null, // Hardware pxt-spikerbit emits envelope only; raw ADC is NOT fabricated.
        musclePower: Number(msg.musclePower.toFixed(1)),
        normalizedActivation,
        thresholdActive,
      }

      this.powerBuffer.push(sample.musclePower)
      this.sampleBuffer.push(sample)
      this.latestSample = sample
      this.lastSampleTimestampMs = nowMs

      this.patchDiagnostics({
        packetsReceived: seqUpdate.packetsReceived,
        missedPackets: seqUpdate.missedPackets,
        packetLossRate: seqUpdate.packetLossRate,
        measuredHz: seqUpdate.measuredHz,
        lastPacketAt: nowMs,
      })

      if (this.running) {
        const quality = this.getChannelQuality()[0]?.quality ?? 'good'
        const frame: SignalStreamFrame = {
          timestamp: nowMs,
          isSimulated: false,
          emg: sample,
          hardwareCalibration: this.calibration,
          emgSamples: [sample],
          quality,
        }
        for (const listener of this.frameListeners) {
          listener(frame)
        }
      }
    }
  }

  private trackSequence(
    seq: number,
    nowMs: number,
  ): {
    accepted: boolean
    packetsReceived: number
    missedPackets: number
    packetLossRate: number
    measuredHz: number
  } {
    if (this.lastAcceptedSeq !== null && seq <= this.lastAcceptedSeq) {
      this.patchDiagnostics({ duplicatePackets: this.diagState.duplicatePackets + 1 })
      return {
        accepted: false,
        packetsReceived: this.diagState.packetsReceived,
        missedPackets: this.diagState.missedPackets,
        packetLossRate: this.diagState.packetLossRate,
        measuredHz: this.diagState.measuredHz,
      }
    }

    const gap =
      this.lastAcceptedSeq !== null && seq > this.lastAcceptedSeq + 1
        ? seq - this.lastAcceptedSeq - 1
        : 0

    this.lastAcceptedSeq = seq
    const packetsReceived = this.diagState.packetsReceived + 1
    const missedPackets = this.diagState.missedPackets + gap
    const totalExpected = packetsReceived + missedPackets
    const packetLossRate = totalExpected > 0 ? Number((missedPackets / totalExpected).toFixed(4)) : 0

    this.arrivalTimestamps.push(nowMs)
    if (this.arrivalTimestamps.length > HZ_WINDOW_SIZE) {
      this.arrivalTimestamps.shift()
    }

    let measuredHz = this.diagState.measuredHz
    if (this.arrivalTimestamps.length >= 2) {
      const spanMs =
        this.arrivalTimestamps[this.arrivalTimestamps.length - 1]! - this.arrivalTimestamps[0]!
      if (spanMs > 0) {
        measuredHz = Number((((this.arrivalTimestamps.length - 1) * 1000) / spanMs).toFixed(1))
      }
    }

    return { accepted: true, packetsReceived, missedPackets, packetLossRate, measuredHz }
  }

  private clearKeepalive(): void {
    if (this.keepaliveTimer !== null) {
      clearInterval(this.keepaliveTimer)
      this.keepaliveTimer = null
    }
  }

  private clearTimers(): void {
    this.clearKeepalive()
    if (this.handshakeTimer !== null) {
      clearTimeout(this.handshakeTimer)
      this.handshakeTimer = null
    }
  }

  private pushLog(message: string): void {
    const entry = `${new Date().toLocaleTimeString()} · ${message}`
    this.diagState = {
      ...this.diagState,
      recentLogs: [entry, ...this.diagState.recentLogs].slice(0, MAX_DIAGNOSTIC_LOGS),
    }
    this.notifyDiagnostics()
  }

  private patchDiagnostics(patch: Partial<SpikerBitDiagnosticsSnapshot>): void {
    this.diagState = { ...this.diagState, ...patch }
    this.notifyDiagnostics()
  }

  private notifyDiagnostics(): void {
    for (const listener of this.diagListeners) {
      listener()
    }
  }
}
