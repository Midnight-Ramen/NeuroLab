import {
  requestSensor,
  type AmpStatus,
  type BrainBit2,
  type ConnectionState,
  type ResistSample,
  type SignalSample,
} from '@neurosdk2/websdk'

export const BRAINBIT2_CHANNEL_ORDER = ['O2', 'T4', 'T6', 'Fp2', 'T5', 'T3', 'O1', 'Fp1'] as const
export const VOLTS_TO_MICROVOLTS = 1_000_000
export const RING_BUFFER_CAPACITY = 1000 // 4.0 s @ 250 Hz
export const FRESHNESS_TIMEOUT_MS = 750

export type DiagnosticMode = 'disconnected' | 'idle' | 'signal' | 'resist'

export interface DiagnosticSnapshot {
  connectionState: ConnectionState | 'Disconnected'
  mode: DiagnosticMode
  sensorMode: AmpStatus | '—'
  deviceName: string
  deviceType: string
  deviceId: string
  firmwareVersion: string
  batteryLevel: number | null
  configuredHz: number
  measuredHz: number
  isFresh: boolean
  channelNames: readonly string[]
  latestResistOhms: (number | null)[]
  totalSamples: number
  signalCallbacks: number
  resistPackets: number
  sequenceGaps: number
  nonFiniteCount: number
  lastPackNum: number | null
  teardownStatus: string
  lastError: string | null
}

export interface BluetoothDeviceLookup {
  getDevices?: () => Promise<Array<{ id: string; gatt?: { connected: boolean; disconnect: () => void } }>>
}

export function ensurePromiseTryPolyfill(): void {
  const ctor = Promise as unknown as { try?: <T, Args extends unknown[]>(fn: (...args: Args) => T, ...args: Args) => Promise<T> }
  if (typeof ctor.try !== 'function') {
    ctor.try = function <T, Args extends unknown[]>(fn: (...args: Args) => T, ...args: Args): Promise<T> {
      return new Promise((resolve, reject) => {
        try {
          resolve(fn(...args))
        } catch (err) {
          reject(err)
        }
      })
    }
  }
}

export function formatResistanceOhms(ohms: number | null): { text: string; tone: 'good' | 'fair' | 'high' | 'open' } {
  if (ohms === null || Number.isNaN(ohms)) {
    return { text: '—', tone: 'open' }
  }
  if (!Number.isFinite(ohms) || ohms < 0) {
    return { text: 'Open (>4 MΩ)', tone: 'open' }
  }
  if (ohms >= 1_000_000) {
    return { text: `${(ohms / 1_000_000).toFixed(2)} MΩ`, tone: ohms <= 2_500_000 ? 'fair' : 'high' }
  }
  if (ohms >= 1_000) {
    return { text: `${Math.round(ohms / 1_000)} kΩ`, tone: 'good' }
  }
  return { text: `${Math.round(ohms)} Ω`, tone: 'good' }
}

export type BrainBit2Factory = () => Promise<BrainBit2>

export class BrainBitDiagnosticSession {
  private sensor: BrainBit2 | null = null
  private mode: DiagnosticMode = 'disconnected'
  private channelBuffers: Float64Array[] = BRAINBIT2_CHANNEL_ORDER.map(() => new Float64Array(RING_BUFFER_CAPACITY))
  private writeIndex = 0
  private bufferedCount = 0
  private arrivalTimestamps: number[] = []
  private lastSampleAt: number | null = null
  private lastPackNum: number | null = null
  private totalSamples = 0
  private signalCallbacks = 0
  private resistPackets = 0
  private sequenceGaps = 0
  private nonFiniteCount = 0
  private latestResistOhms: (number | null)[] = new Array(8).fill(null)
  private teardownStatus = 'Not connected yet'
  private lastError: string | null = null
  private lastAmpStatus: AmpStatus | '—' = '—'
  private listeners = new Set<() => void>()
  private logListeners = new Set<(entry: string) => void>()
  private freshnessTimer: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly connectFactory: BrainBit2Factory = () => {
      ensurePromiseTryPolyfill()
      return requestSensor(['BrainBit2'])
    },
    private readonly getBluetoothApi: () => BluetoothDeviceLookup | undefined = () =>
      typeof navigator !== 'undefined' ? (navigator as Navigator & { bluetooth?: BluetoothDeviceLookup }).bluetooth : undefined,
  ) {}

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  onLog(listener: (entry: string) => void): () => void {
    this.logListeners.add(listener)
    return () => this.logListeners.delete(listener)
  }

  getSnapshot(nowMs = Date.now()): DiagnosticSnapshot {
    const sensor = this.sensor
    const isFresh =
      this.mode === 'signal' &&
      this.lastSampleAt !== null &&
      nowMs - this.lastSampleAt <= FRESHNESS_TIMEOUT_MS
    return {
      connectionState: sensor ? sensor.state : 'Disconnected',
      mode: this.mode,
      sensorMode: sensor ? sensor.sensorMode : this.lastAmpStatus,
      deviceName: sensor?.name || '—',
      deviceType: sensor?.deviceType || '—',
      deviceId: sensor?.id || '—',
      firmwareVersion: sensor
        ? `${sensor.firmwareVersion.major}.${sensor.firmwareVersion.minor}.${sensor.firmwareVersion.patch}`
        : '—',
      batteryLevel: sensor ? sensor.batteryLevel : null,
      configuredHz: sensor?.samplingFrequency ?? 250,
      measuredHz: this.computeMeasuredHz(),
      isFresh,
      channelNames: sensor ? sensor.channelInfo.map((c, idx) => c.name ?? `Ch${idx}`) : BRAINBIT2_CHANNEL_ORDER,
      latestResistOhms: [...this.latestResistOhms],
      totalSamples: this.totalSamples,
      signalCallbacks: this.signalCallbacks,
      resistPackets: this.resistPackets,
      sequenceGaps: this.sequenceGaps,
      nonFiniteCount: this.nonFiniteCount,
      lastPackNum: this.lastPackNum,
      teardownStatus: this.teardownStatus,
      lastError: this.lastError,
    }
  }

  /** Returns up to `maxSamples` oldest-to-newest microvolt values for each of the 8 channels. */
  getChannelSlices(maxSamples = 500): Float64Array[] {
    const available = Math.min(this.bufferedCount, maxSamples)
    const start = (this.writeIndex - available + RING_BUFFER_CAPACITY) % RING_BUFFER_CAPACITY
    return this.channelBuffers.map(buf => {
      const out = new Float64Array(available)
      for (let i = 0; i < available; i++) {
        out[i] = buf[(start + i) % RING_BUFFER_CAPACITY] ?? 0
      }
      return out
    })
  }

  async connect(): Promise<void> {
    if (this.sensor) {
      await this.disconnect('Replacing existing connection')
    }
    this.resetMetrics()
    this.lastError = null
    this.teardownStatus = 'Connecting via Web Bluetooth...'
    this.emit()

    try {
      const sensor = await this.connectFactory()
      const channels = sensor.channelInfo.map(c => c.name)
      if (channels.length !== 8 || !BRAINBIT2_CHANNEL_ORDER.every((name, idx) => channels[idx] === name)) {
        // Safely return device to idle & try GATT release before rejecting mismatch.
        await this.cleanupSensorHandle(sensor, 'Rejected non-48.3 channel layout')
        throw new Error(`Expected 8 channels (${BRAINBIT2_CHANNEL_ORDER.join(', ')}); received [${channels.join(', ')}].`)
      }

      this.sensor = sensor
      this.mode = 'idle'
      this.lastAmpStatus = sensor.sensorMode
      this.teardownStatus = 'Connected (Idle)'
      this.attachCallbacks(sensor)
      this.startFreshnessTimer()
      this.log(
        `Connected ${sensor.name || 'BrainBit2'} (${sensor.id}) | FW ${sensor.firmwareVersion.major}.${sensor.firmwareVersion.minor}.${sensor.firmwareVersion.patch} | Batt ${sensor.batteryLevel}% | Channels ${channels.join(',')}`,
      )
      this.emit()
    } catch (err) {
      this.sensor = null
      this.mode = 'disconnected'
      this.lastError = err instanceof Error ? err.message : String(err)
      this.teardownStatus = 'Connect failed'
      this.log(`Connection error: ${this.lastError}`)
      this.emit()
      throw err
    }
  }

  async startEeg(): Promise<void> {
    const sensor = this.requireSensor()
    if (this.mode === 'signal') return
    if (this.mode === 'resist') {
      await sensor.stopResist()
    }
    this.arrivalTimestamps = []
    this.lastSampleAt = null
    this.lastPackNum = null
    this.totalSamples = 0
    this.signalCallbacks = 0
    this.sequenceGaps = 0
    this.nonFiniteCount = 0
    this.clearWaveforms()
    await sensor.startSignal()
    this.mode = 'signal'
    this.lastAmpStatus = sensor.sensorMode
    this.lastError = null
    this.log('Started live 8-channel EEG stream (250 Hz nominal, scaled V -> µV).')
    this.emit()
  }

  async stopEeg(): Promise<void> {
    const sensor = this.sensor
    if (!sensor || this.mode !== 'signal') return
    await sensor.stopSignal()
    await sensor.goIdle()
    this.mode = 'idle'
    this.lastAmpStatus = sensor.sensorMode
    this.log('Stopped EEG stream and returned sensor to Idle (notifications stopped).')
    this.emit()
  }

  async startResist(): Promise<void> {
    const sensor = this.requireSensor()
    if (this.mode === 'resist') return
    if (this.mode === 'signal') {
      await sensor.stopSignal()
    }
    this.resistPackets = 0
    this.latestResistOhms = new Array(8).fill(null)
    await sensor.startResist()
    this.mode = 'resist'
    this.lastAmpStatus = sensor.sensorMode
    this.lastError = null
    this.log('Started electrode resistance measurement mode.')
    this.emit()
  }

  async stopResist(): Promise<void> {
    const sensor = this.sensor
    if (!sensor || this.mode !== 'resist') return
    await sensor.stopResist()
    await sensor.goIdle()
    this.mode = 'idle'
    this.lastAmpStatus = sensor.sensorMode
    this.log('Stopped electrode resistance mode and returned sensor to Idle.')
    this.emit()
  }

  async disconnect(reason = 'User requested disconnect'): Promise<void> {
    this.stopFreshnessTimer()
    const sensor = this.sensor
    this.sensor = null
    this.mode = 'disconnected'
    this.clearWaveforms()
    this.latestResistOhms = new Array(8).fill(null)

    if (!sensor) {
      this.teardownStatus = 'Already disconnected'
      this.emit()
      return
    }

    const status = await this.cleanupSensorHandle(sensor, reason)
    this.teardownStatus = status
    this.lastAmpStatus = 'PowerDown'
    this.emit()
  }

  private async cleanupSensorHandle(sensor: BrainBit2, reason: string): Promise<string> {
    let gattReleased = false
    let idleOk = false

    try {
      if (sensor.sensorMode === 'Signal') {
        await sensor.stopSignal().catch(() => undefined)
      } else if (sensor.sensorMode === 'Resist') {
        await sensor.stopResist().catch(() => undefined)
      }
      await sensor.goIdle()
      idleOk = true
    } catch {
      // Sensor may already be out of range
    }

    sensor.signalCallback = () => {}
    sensor.resistCallback = () => {}
    sensor.batteryLevelCallback = () => {}
    sensor.ampStatusCallback = () => {}
    sensor.disconnectedCallback = () => {}

    const bt = this.getBluetoothApi()
    if (bt && typeof bt.getDevices === 'function') {
      try {
        const devices = await bt.getDevices()
        const match = devices.find(d => d.id === sensor.id)
        if (match?.gatt?.connected) {
          match.gatt.disconnect()
          gattReleased = true
        } else if (match && match.gatt) {
          gattReleased = !match.gatt.connected
        }
      } catch {
        // Ignore browser permission lookup failure
      }
    }

    const statusText = gattReleased
      ? `Idle + notifications stopped + GATT disconnected (${reason})`
      : idleOk
        ? `Idle + notifications stopped; GATT device handle not exposed by getDevices()`
        : `Callbacks cleared (${reason})`
    this.log(`Teardown: ${statusText}`)
    return statusText
  }

  private attachCallbacks(sensor: BrainBit2): void {
    sensor.batteryLevelCallback = () => {
      this.emit()
    }
    sensor.ampStatusCallback = mode => {
      this.lastAmpStatus = mode
      this.emit()
    }
    sensor.disconnectedCallback = () => {
      this.stopFreshnessTimer()
      this.sensor = null
      this.mode = 'disconnected'
      this.lastAmpStatus = 'PowerDown'
      this.teardownStatus = 'Bluetooth link closed (gattserverdisconnected)'
      this.log('Device reported gattserverdisconnected.')
      this.emit()
    }
    sensor.signalCallback = samples => this.handleSignalSamples(samples)
    sensor.resistCallback = sample => this.handleResistSample(sample)
  }

  private handleSignalSamples(samples: SignalSample[]): void {
    if (this.mode !== 'signal' || samples.length === 0) return
    const now = Date.now()
    this.signalCallbacks += 1
    this.lastSampleAt = now

    for (const sample of samples) {
      if (this.lastPackNum !== null) {
        const diff = sample.packNum - this.lastPackNum
        if (diff > 1) {
          this.sequenceGaps += diff - 1
        }
      }
      this.lastPackNum = sample.packNum
      this.totalSamples += 1
      this.arrivalTimestamps.push(now)
      if (this.arrivalTimestamps.length > 250) {
        this.arrivalTimestamps.shift()
      }

      for (let ch = 0; ch < 8; ch++) {
        const volts = sample.channels[ch]
        if (volts === undefined || !Number.isFinite(volts)) {
          this.nonFiniteCount += 1
          this.channelBuffers[ch]![this.writeIndex] = 0
        } else {
          this.channelBuffers[ch]![this.writeIndex] = volts * VOLTS_TO_MICROVOLTS
        }
      }
      this.writeIndex = (this.writeIndex + 1) % RING_BUFFER_CAPACITY
      if (this.bufferedCount < RING_BUFFER_CAPACITY) {
        this.bufferedCount += 1
      }
    }
    this.emit()
  }

  private handleResistSample(sample: ResistSample): void {
    if (this.mode !== 'resist') return
    this.resistPackets += 1
    this.latestResistOhms = Array.from({ length: 8 }, (_, idx) => sample.channels[idx] ?? null)
    this.emit()
  }

  private computeMeasuredHz(): number {
    if (this.mode !== 'signal' || this.arrivalTimestamps.length < 2) return 0
    const spanMs = this.arrivalTimestamps[this.arrivalTimestamps.length - 1]! - this.arrivalTimestamps[0]!
    if (spanMs <= 0) return 0
    return Number((((this.arrivalTimestamps.length - 1) * 1000) / spanMs).toFixed(1))
  }

  private clearWaveforms(): void {
    for (const buf of this.channelBuffers) {
      buf.fill(0)
    }
    this.writeIndex = 0
    this.bufferedCount = 0
    this.arrivalTimestamps = []
    this.lastSampleAt = null
  }

  private resetMetrics(): void {
    this.clearWaveforms()
    this.lastPackNum = null
    this.totalSamples = 0
    this.signalCallbacks = 0
    this.resistPackets = 0
    this.sequenceGaps = 0
    this.nonFiniteCount = 0
    this.latestResistOhms = new Array(8).fill(null)
  }

  private startFreshnessTimer(): void {
    this.stopFreshnessTimer()
    this.freshnessTimer = setInterval(() => {
      if (this.mode === 'signal') {
        this.emit()
      }
    }, 250)
  }

  private stopFreshnessTimer(): void {
    if (this.freshnessTimer !== null) {
      clearInterval(this.freshnessTimer)
      this.freshnessTimer = null
    }
  }

  private requireSensor(): BrainBit2 {
    if (!this.sensor) {
      throw new Error('Connect BrainBit first.')
    }
    return this.sensor
  }

  private log(msg: string): void {
    const entry = `${new Date().toLocaleTimeString()} · ${msg}`
    for (const listener of this.logListeners) {
      listener(entry)
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}
