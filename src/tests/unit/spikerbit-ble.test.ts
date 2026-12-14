import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { safetyManager } from '@/services/safety/SafetyManager'
import { SpikerBitOutputAdapter } from '@/services/devices/SpikerBitOutputAdapter'
import { buildCalibrationProfile, calibrationStore } from '@/services/signals/SignalProcessing'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { signalSessionService } from '@/services/signals/SignalSessionService'
import {
  UartLineReassembler,
  chunkUartPayload,
  parseSpikerBitLine,
  spikerBitCommands,
} from '@/services/signals/SpikerBitProtocol'
import { SpikerBitProvider } from '@/services/signals/SpikerBitProvider'
import { UartWriteQueue } from '@/services/signals/SpikerBitBleTransport'
import type {
  BleGattProfileSnapshot,
  BleUartConnection,
  BleUartTransport,
} from '@/services/signals/SpikerBitBleTransport'
import { MICROBIT_UART_SERVICE_UUID, MICROBIT_UART_TX_CHARACTERISTIC_UUID, MICROBIT_UART_RX_CHARACTERISTIC_UUID } from '@/services/signals/SpikerBitProtocol'

class MockBleConnection implements BleUartConnection {
  readonly deviceId: string
  readonly deviceName: string
  readonly gattProfile: BleGattProfileSnapshot
  readonly writtenLines: string[] = []
  private receiveListeners = new Set<(chunk: Uint8Array | string) => void>()
  private disconnectListeners = new Set<() => void>()
  disconnected = false

  constructor(deviceId = 'mock-sb-1', deviceName = 'BBC micro:bit [test]') {
    this.deviceId = deviceId
    this.deviceName = deviceName
    this.gattProfile = {
      discoveryMode: 'microbit',
      deviceId,
      deviceName,
      enumeratedAt: Date.now(),
      hasUartService: true,
      hasUartTx: true,
      hasUartRx: true,
      services: [
        {
          uuid: MICROBIT_UART_SERVICE_UUID,
          label: 'micro:bit / Nordic UART Service',
          characteristics: [
            { uuid: MICROBIT_UART_TX_CHARACTERISTIC_UUID, label: 'UART TX', properties: ['indicate'] },
            { uuid: MICROBIT_UART_RX_CHARACTERISTIC_UUID, label: 'UART RX', properties: ['write'] },
          ],
        },
      ],
      deviceInfo: { firmwareRevision: '1.1.0' },
    }
  }

  async writeLine(line: string): Promise<void> {
    if (this.disconnected) throw new Error('Mock connection closed')
    this.writtenLines.push(line)
  }

  onReceive(listener: (chunk: Uint8Array | string) => void): () => void {
    this.receiveListeners.add(listener)
    return () => this.receiveListeners.delete(listener)
  }

  onDisconnect(listener: () => void): () => void {
    this.disconnectListeners.add(listener)
    return () => this.disconnectListeners.delete(listener)
  }

  emit(chunk: Uint8Array | string): void {
    for (const listener of this.receiveListeners) {
      listener(chunk)
    }
  }

  async disconnect(): Promise<void> {
    if (this.disconnected) return
    this.disconnected = true
    for (const listener of this.disconnectListeners) {
      listener()
    }
  }
}

class MockBleTransport implements BleUartTransport {
  supported = true
  nextConnection: MockBleConnection | null = null
  failConnectError: Error | null = null
  onConnected?: (conn: MockBleConnection) => void

  isSupported(): boolean {
    return this.supported
  }

  async requestAndConnect(): Promise<BleUartConnection> {
    if (this.failConnectError) throw this.failConnectError
    const conn = this.nextConnection ?? new MockBleConnection()
    this.onConnected?.(conn)
    return conn
  }
}

describe('Spiker:bit BLE protocol, provider, & safety gates (EMG-01)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    safetyManager.resetForTests()
    calibrationStore.clearProfile('emg')
    signalRuntime.stop()
    signalRuntime.exitPlayback()
    signalRuntime.setEmgSource('synthetic')
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('parses fragmented and coalesced BLE UART chunks and chunks outbound commands <= 20B', () => {
    const reassembler = new UartLineReassembler()
    expect(reassembler.push('H,1,emg,1.0.0,')).toEqual([])
    expect(reassembler.push('NL-SB-EMG,emg-env:led:servo-p0,P0\r\nE,1,320,100\nE,2,450')).toEqual([
      'H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0',
      'E,1,320,100',
    ])
    expect(reassembler.push(',140\n')).toEqual(['E,2,450,140'])

    const chunks = chunkUartPayload(spikerBitCommands.ledMask([31, 17, 21, 17, 31]))
    expect(chunks.length).toBeGreaterThanOrEqual(1)
    expect(chunks.every(c => c.byteLength <= 20)).toBe(true)

    expect(parseSpikerBitLine('E,4,1500,200').kind).toBe('malformed')
    expect(parseSpikerBitLine('H,1,emg,1.0.0,NL-SB-EMG,emg-env,P8').kind).toBe('malformed')
  })

  it.each([
    ['NL-SB-EMG-OPEN,emg-env,none', true],
    ['NL-SB-EMG-OPEN,emg-env:led,none', false],
    ['NL-SB-EMG-OPEN,emg-env,P0', false],
    ['NL-SB-EMG-OPEN,cnt,none', false],
    ['NL-SB-EMG-OTHER,emg-env,P0', false],
  ] as const)('validates instructor handshake %s and denies physical dispatch', async (fields, accepted) => {
    vi.stubEnv('VITE_INSTRUCTOR_EMG', '1')
    const transport = new MockBleTransport()
    const conn = new MockBleConnection()
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)
    try {
      const pending = provider.connect()
      await vi.advanceTimersByTimeAsync(10)
      conn.emit('H,1,emg,1.0.0,NL-SB-')
      conn.emit(fields.slice(6) + '\r\n')
      expect(await pending).toBe(accepted)
      expect(provider.canStreamEmg()).toBe(accepted)
      expect(provider.canControlPhysicalOutputs()).toBe(false)
      if (!accepted) return
      await provider.start()
      conn.emit('K,1,0,0,0\r\nE,1,220,1000\r\n')
      expect(provider.isFresh()).toBe(false)
      conn.emit('E,2,340,1040\r\n')
      expect(provider.isFresh()).toBe(true)
      expect(provider.getLatestEMG()).toMatchObject({ musclePower: 340, raw: null })
      await expect(provider.setFirmwareArmed(true)).rejects.toThrow()
      await expect(provider.setLedMask([1, 1, 1, 1, 1])).rejects.toThrow()
      await expect(provider.setServoAngle(90)).rejects.toThrow()
      expect(conn.writtenLines.some(l => /^(W,1|M,|L,)/.test(l))).toBe(false)
      await vi.advanceTimersByTimeAsync(850)
      expect(provider.isFresh()).toBe(false)
    } finally {
      vi.unstubAllEnvs()
      await provider.disconnect()
    }
  })

  it('rejects wrong device or incompatible firmware protocol versions cleanly', async () => {
    const transport = new MockBleTransport()
    const conn = new MockBleConnection()
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)

    const connectPromise = provider.connect()
    await vi.advanceTimersByTimeAsync(10)
    conn.emit('H,2,emg,2.0.0,OTHER-BOARD,emg-env,P0\n')
    const ok = await connectPromise

    expect(ok).toBe(false)
    const diag = provider.getDiagnostics()
    expect(diag.connectionState).toBe('incompatible')
    expect(diag.compatibility).toBe('incompatible')
    expect(provider.canStreamEmg()).toBe(false)
  })

  it('enrolls JustWorks only as a counter diagnostic after physical Button A', async () => {
    const transport = new MockBleTransport()
    const conn = new MockBleConnection()
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)
    const ready = provider.connect({ station: {sticker:'popoz'} })
    await vi.advanceTimersByTimeAsync(10)
    conn.emit('H,1,diag,1.1.0,NL-SB-DIAG-JW,cnt:led:btn,none\n')
    expect(await ready).toBe(true)
    await expect(provider.start()).rejects.toThrow('Confirm')
    await expect(provider.sendDiagnosticCommand('S,1')).rejects.toThrow('Confirm')
    expect(provider.confirmStation(conn.deviceId)).toBe(false)
    conn.emit('A,BTN,A\n')
    expect(provider.confirmStation(conn.deviceId)).toBe(true)
    await provider.start()
    expect(provider.canStreamEmg()).toBe(false)
    expect(provider.canControlPhysicalOutputs()).toBe(false)
    await provider.disconnect()
  })

  it('accepts the picker-selected open diagnostic without Button A and never enables EMG or motors', async () => {
    const transport = new MockBleTransport()
    const conn = new MockBleConnection()
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)
    const ready = provider.connect({station:{}})
    await vi.advanceTimersByTimeAsync(10)
    conn.emit('H,1,diag,1.1.0,NL-SB-DIAG-OPEN,cnt:led:btn,none\n')
    expect(await ready).toBe(true)
    expect(provider.confirmStation(conn.deviceId)).toBe(true)
    expect(conn.writtenLines).not.toContain('S,1\n')
    await provider.start()
    expect(provider.canStreamEmg()).toBe(false)
    expect(provider.canControlPhysicalOutputs()).toBe(false)
    await provider.disconnect()
  })

  async function liveBoard() {
    const transport = new MockBleTransport()
    const conn = new MockBleConnection()
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)
    signalRuntime.setMode('emg')
    const connect = provider.connect()
    await vi.advanceTimersByTimeAsync(10)
    conn.emit('H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0\n')
    expect(await connect).toBe(true)
    await provider.start()
    return { conn, provider, transport }
  }

  it('distinguishes 25 Hz deliveries from a frozen board clock', async () => {
    const { conn, provider } = await liveBoard()
    for (let i = 1; i <= 30; i++) {
      conn.emit('E,' + i + ',300,1000\n')
      await vi.advanceTimersByTimeAsync(40)
    }
    expect(provider.isFresh()).toBe(false)
    expect(provider.getDiagnostics()).toMatchObject({
      measuredHz: 25, packetsReceived: 30, clock: 'frozen', acquisitionHz: null,
    })
    await provider.disconnect()
  })

  it('handles fragmented wrap, backward and invalid clocks, restart, delay and batch catch-up', async () => {
    const { conn, provider } = await liveBoard()
    conn.emit('E,8,300,42949672')
    conn.emit('76\nE,9,300,20\n')
    expect(provider.isFresh()).toBe(true)
    expect(provider.getDiagnostics().acquisitionHz).toBe(25)
    conn.emit('E,10,300,19\n')
    expect(provider.isFresh()).toBe(false)
    conn.emit('E,11,300,4294967296\n')
    expect(provider.getDiagnostics().clock).toBe('invalid EMG frame')
    conn.emit('E,0,300,1\n')
    expect(provider.isFresh()).toBe(false)
    conn.emit('E,1,300,41\n')
    expect(provider.isFresh()).toBe(true)
    await vi.advanceTimersByTimeAsync(1000)
    conn.emit('E,2,300,81\n')
    expect(provider.isFresh()).toBe(false)
    conn.emit('E,3,300,481\nE,4,300,1041\n')
    expect(provider.isFresh()).toBe(true)
    await provider.disconnect()
  })

  it('rejects fragmented outputs before any prefix can swallow a priority STOP', async () => {
    const sent: string[] = []
    const queue = new UartWriteQueue(async bytes => { sent.push(new TextDecoder().decode(bytes)) }, () => true)
    const fragmented = queue.writeLine('L,' + '1,'.repeat(20) + '0\n')
    await queue.writeLine('X\n')
    await expect(fragmented).rejects.toThrow(/atomic/)
    expect(sent).toEqual(['X\n'])
  })

  it.each(['STOP', 'watchdog', 'stale', 'disconnect', 'expired', 'disarm', 'frozen'])(
    'drops queued LED and servo on %s behind an in-flight ping', async reason => {
      const { conn, provider, transport } = await liveBoard()
      const adapter = new SpikerBitOutputAdapter(provider)
      conn.emit('E,1,300,1000\nE,2,300,1040\n')
      expect(await adapter.armPhysicalOutputs()).toBe(true)
      conn.emit('K,1,1,0,0\n')
      let release!: () => void
      const held = new Promise<void>(resolve => { release = resolve })
      const sent: string[] = []
      conn.writeLine = new UartWriteQueue(async bytes => {
        sent.push(new TextDecoder().decode(bytes))
        if (sent.length === 1) await held
      }, () => !conn.disconnected).writeLine
      const ping = provider.sendPing()
      const issued = Date.now() - (reason === 'expired' ? 990 : 0)
      const led = adapter.sendLedPattern([31, 0, 0, 0, 31], issued)
      const servo = adapter.sendServoPosition(120, issued)
      expect(sent).toHaveLength(1)
      if (reason === 'STOP') safetyManager.emergencyStop()
      if (reason === 'watchdog') conn.emit('A,W,0,WATCHDOG\n')
      if (reason === 'stale') await vi.advanceTimersByTimeAsync(850)
      if (reason === 'expired') await vi.advanceTimersByTimeAsync(20)
      if (reason === 'frozen') conn.emit('E,3,300,1040\n')
      if (reason === 'disarm') safetyManager.disarm()
      if (reason === 'disconnect') {
        await conn.disconnect()
        const replacement = new MockBleConnection()
        transport.nextConnection = replacement
        const connected = provider.connect()
        await vi.advanceTimersByTimeAsync(10)
        replacement.emit('H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0\n')
        expect(await connected).toBe(true)
        expect(replacement.writtenLines).toEqual(['I\n', 'W,0\n'])
      }
      release()
      await ping
      expect(await Promise.all([led, servo])).toEqual([false, false])
      if (reason === 'STOP') expect(sent[1]).toBe('X\n')
      if (reason === 'frozen') {
        conn.emit('E,4,300,1080\n')
        expect(adapter.isPhysicalPermitted()).toBe(false)
        expect(await adapter.armPhysicalOutputs()).toBe(true)
        conn.emit('K,1,1,0,0\n')
      }
      expect(sent.some(line => /^[ML],/.test(line))).toBe(false)
      await provider.disconnect()
    },
  )

  it('tracks duplicate/missing sequences, malformed frames, and forbids raw EMG fabrication', async () => {
    const transport = new MockBleTransport()
    const conn = new MockBleConnection()
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)
    signalRuntime.setMode('emg')

    const connectPromise = provider.connect()
    await vi.advanceTimersByTimeAsync(10)
    conn.emit('H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0\n')
    expect(await connectPromise).toBe(true)

    await provider.start()
    expect(conn.writtenLines).toContain('S,1\n')

    const received: number[] = []
    const unsub = provider.subscribe(frame => {
      expect(frame.isSimulated).toBe(false)
      expect(frame.emg?.raw).toBeNull() // Real pxt-spikerbit emits envelope only
      received.push(frame.emg!.musclePower)
    })

    conn.emit('E,1,220,1000\n')
    await vi.advanceTimersByTimeAsync(40)
    conn.emit('E,1,999,1000\n') // duplicate seq 1 -> ignored
    conn.emit('BAD_FRAME,abc\n') // malformed -> counted
    await vi.advanceTimersByTimeAsync(40)
    conn.emit('E,4,510,1120\n') // skipped seq 2 & 3 -> 2 missed

    expect(received).toEqual([220, 510])
    const diag = provider.getDiagnostics()
    expect(diag.packetsReceived).toBe(2)
    expect(diag.duplicatePackets).toBe(1)
    expect(diag.missedPackets).toBe(2)
    expect(diag.malformedPackets).toBe(1)
    expect(diag.packetLossRate).toBe(0.5)
    expect(diag.measuredHz).toBeGreaterThan(0)
    expect(provider.isFresh()).toBe(true)
    unsub()
  })

  it('applies calibration to musclePower envelope and refuses real hardware recording in EMG-01', async () => {
    calibrationStore.saveProfile(
      buildCalibrationProfile('emg', [95, 100, 105], [490, 500, 510], true),
    )

    const transport = new MockBleTransport()
    const conn = new MockBleConnection()
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)

    const p = provider.connect()
    await vi.advanceTimersByTimeAsync(10)
    conn.emit('H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0\n')
    await p
    await provider.start()

    expect(provider.getCalibration()).toBeNull()
    conn.emit('E,0,300,920\n')
    expect(provider.isFresh()).toBe(false)
    conn.emit('E,1,300,960\n')
    expect(provider.getLatestEMG()?.normalizedActivation).toBe(0.293)
    expect(() => provider.calibrate(Array(25).fill(100), Array(25).fill(100))).toThrow()
    expect(() => provider.calibrate(Array(25).fill(100), Array(25).fill(1023))).toThrow()
    provider.calibrate(Array(25).fill(100), Array(25).fill(500))
    provider.updateConfig({ thresholdNormalized: 0.4, releaseThresholdNormalized: 0.2 })

    // Simulate recorder accidentally started while hardware is running
    signalRuntime.recorder.start()
    conn.emit('E,2,300,1000\n') // halfway between 100 & 500 => normalized 0.500 >= 0.4 threshold
    const sample = provider.getLatestEMG()
    expect(sample?.raw).toBeNull()
    expect(sample?.normalizedActivation).toBe(0.5)
    expect(sample?.thresholdActive).toBe(true)

    conn.emit('E,3,220,1040\n')
    expect(provider.getLatestEMG()?.thresholdActive).toBe(true)
    conn.emit('E,4,150,1080\n')
    expect(provider.getLatestEMG()?.thresholdActive).toBe(false)
    expect(provider.getDiagnostics().recentPackets.some(p => p.rawText.startsWith('E,'))).toBe(false)
    await provider.stop()
    expect(provider.getCalibration()).toBeNull()
    expect(provider.getLatestEMG()).toBeNull()
    expect(provider.getPowerSnapshot(20)).toHaveLength(0)
    const recorded = signalRuntime.recorder.stop('blocked')
    expect(recorded.emgSamples.length).toBe(0)
  })

  it('disarms outputs on stale data, disconnect, firmware watchdog, and STOP without auto-rearming', async () => {
    const transport = new MockBleTransport()
    const conn1 = new MockBleConnection('id-1', 'BBC micro:bit [one]')
    transport.nextConnection = conn1
    const provider = new SpikerBitProvider(transport)
    const adapter = new SpikerBitOutputAdapter(provider)
    signalRuntime.setMode('emg')

    const connectP = provider.connect()
    await vi.advanceTimersByTimeAsync(10)
    conn1.emit('H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0\n')
    await connectP
    await provider.start()

    // Before emitting EMG packets, stream is NOT fresh -> arm refused
    expect(await adapter.armPhysicalOutputs()).toBe(false)
    expect(await adapter.sendServoPosition(90)).toBe(false)
    expect(conn1.writtenLines.some(l => l.startsWith('M,'))).toBe(false)

    // After fresh EMG packet, manual arm succeeds and sends W,1 then M,120
    conn1.emit('E,0,280,960\n')
    conn1.emit('E,1,280,1000\n')
    expect(provider.isFresh()).toBe(true)
    expect(await adapter.armPhysicalOutputs()).toBe(true)
    expect(conn1.writtenLines).toContain('W,1\n')
    expect(await adapter.sendServoPosition(120)).toBe(false)
    conn1.emit('K,1,1,0,0\n')
    await expect(provider.sendDiagnosticCommand('M,100')).rejects.toThrow(/Blocked/)
    expect(await adapter.sendLedPattern([0, 10, 31, 14, 4])).toBe(true)
    expect(conn1.writtenLines).toContain('L,0,10,31,14,4\n')
    expect(await adapter.sendServoPosition(120)).toBe(true)
    expect(conn1.writtenLines).toContain('M,120\n')

    // Reject expired commands before dispatch
    expect(await adapter.sendServoPosition(45, Date.now() - 2000)).toBe(false)

    // Stale (>750 ms) inhibits physical outputs & never auto-rearms
    await vi.advanceTimersByTimeAsync(850)
    expect(provider.isFresh()).toBe(false)
    expect(safetyManager.isOutputPermitted()).toBe(false)
    expect(safetyManager.getSnapshot().isArmed).toBe(false)

    // Resume fresh frame: STILL disarmed until explicit user action
    conn1.emit('E,2,280,1900\n')
    expect(provider.isFresh()).toBe(true)
    expect(safetyManager.getSnapshot().isArmed).toBe(false)

    expect(await adapter.armPhysicalOutputs()).toBe(true)
    conn1.emit('K,1,1,0,0\nA,W,0,WATCHDOG\n')
    expect(safetyManager.getSnapshot().isArmed).toBe(false)
    expect(await adapter.sendLedPattern([0, 10, 31, 14, 4])).toBe(false)
    expect(conn1.writtenLines.filter(line => line === 'W,1\n')).toHaveLength(2)

    // Re-arm, then engage STOP latch -> forwards X\n to board and blocks arming
    expect(await adapter.armPhysicalOutputs()).toBe(true)
    await provider.sendEmergencyStop()
    expect(safetyManager.getSnapshot().isStopped).toBe(true)
    expect(conn1.writtenLines).toContain('X\n')
    expect(provider.getLatestEMG()).toBeNull()
    await expect(provider.start()).rejects.toThrow(/STOP/)
    expect(await adapter.armPhysicalOutputs()).toBe(false)
    expect(await adapter.sendServoPosition(60)).toBe(false)

    // Reset STOP -> remains safe (disarmed), disconnect -> safety handleDeviceDisconnected
    await provider.sendResetStop()
    expect(safetyManager.getSnapshot().isStopped).toBe(false)
    expect(safetyManager.getSnapshot().isArmed).toBe(false)

    // Unexpected BLE disconnect & reconnect never auto-rearms
    await conn1.disconnect()
    expect(provider.getDiagnostics().connectionState).toBe('disconnected')
    expect(safetyManager.getSnapshot().isArmed).toBe(false)
  })

  it('ignores delayed chunks arriving after session replacement / disposal lifecycle', async () => {
    const transport = new MockBleTransport()
    const connOld = new MockBleConnection('old', 'BBC micro:bit [old]')
    const connNew = new MockBleConnection('new', 'BBC micro:bit [new]')
    const provider = new SpikerBitProvider(transport)

    transport.nextConnection = connOld
    const p1 = provider.connect()
    await vi.advanceTimersByTimeAsync(10)
    connOld.emit('H,1,diag,1.0.0,NL-SB-DIAG,cnt:led,none\n')
    await p1
    await provider.start()

    // Connect a new board (replaces session & increments token)
    transport.nextConnection = connNew
    const p2 = provider.connect()
    await vi.advanceTimersByTimeAsync(10)
    connNew.emit('H,1,diag,1.0.0,NL-SB-DIAG,cnt:led,none\n')
    await p2
    await provider.start()

    // Stale frame emitted on old connection is ignored
    connOld.emit('D,99,99,5000\n')
    expect(provider.getDiagnostics().packetsReceived).toBe(0)

    connNew.emit('D,1,7,100\n')
    expect(provider.getDiagnostics().packetsReceived).toBe(1)
    expect(provider.getDiagnostics().lastDiagCounter).toBe(7)
    expect(signalSessionService.getTelemetry().sourceKind).toBe('idle')
  })

  it('enumerates GATT UART services, traces RX/TX packets, handles Button A, and gates unsafe manual commands', async () => {
    const transport = new MockBleTransport()
    const conn = new MockBleConnection('diag-1', 'BBC micro:bit [diag]')
    transport.nextConnection = conn
    const provider = new SpikerBitProvider(transport)

    const p = provider.connect({ discoveryMode: 'all' })
    await vi.advanceTimersByTimeAsync(10)
    conn.emit('H,1,diag,1.1.0,NL-SB-DIAG,cnt:led:btn,none\n')
    expect(await p).toBe(true)

    expect(provider.getDiagnostics().gattProfile?.hasUartService).toBe(true)
    expect(provider.getDiagnostics().discoveryMode).toBe('all')

    await provider.sendDiagnosticCommand('P,diag')
    conn.emit('A,P,diag\n')
    conn.emit('A,BTN,A\n')

    const diag = provider.getDiagnostics()
    expect(diag.lastButtonEvent).toContain('Button A')
    expect(diag.recentPackets.some(pkt => pkt.direction === 'tx' && pkt.rawText.includes('P,diag'))).toBe(true)
    expect(diag.recentPackets.some(pkt => pkt.direction === 'rx' && pkt.rawText.includes('A,BTN,A'))).toBe(true)

    await expect(provider.sendDiagnosticCommand('M,90')).rejects.toThrow(/Blocked unsafe diagnostic command/i)
    await expect(provider.sendDiagnosticCommand('W,1')).rejects.toThrow(/Blocked unsafe diagnostic command/i)
  })
})
