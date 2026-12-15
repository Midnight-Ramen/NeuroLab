import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestSensor, type BrainBit2, type ResistSample, type SignalSample } from '@neurosdk2/websdk'
import {
  BRAINBIT2_CHANNEL_ORDER,
  BrainBitDiagnosticSession,
  VOLTS_TO_MICROVOLTS,
  formatResistanceOhms,
} from './brainbitSession'
import { isNeurosdkWebsdkEntry, patchNeurosdkWebsdkFrameSize } from './websdkFrameSizePatch'

interface MockSensorHandle {
  sensor: BrainBit2
  emitSignal: (samples: SignalSample[]) => void
  emitResist: (sample: ResistSample) => void
  triggerDisconnect: () => void
  gattDisconnect: ReturnType<typeof vi.fn<() => void>>
}

function createMockBrainBit2(channelOverride?: string[]): MockSensorHandle {
  let state: 'InRange' | 'OutOfRange' = 'InRange'
  let mode: 'Idle' | 'Signal' | 'Resist' | 'PowerDown' = 'Idle'
  const gattDisconnect = vi.fn<() => void>(() => {
    state = 'OutOfRange'
    sensor.disconnectedCallback()
  })

  const channelNames = channelOverride ?? [...BRAINBIT2_CHANNEL_ORDER]
  const sensor: BrainBit2 = {
    deviceType: 'BrainBit2',
    id: 'mock-bbpro-48-3',
    name: 'BB Pro',
    get state() {
      return state
    },
    firmwareVersion: { major: 1, minor: 11, patch: 0 },
    batteryLevel: 69,
    samplingFrequency: 250,
    channelInfo: channelNames.map((name, index) => ({ index, name })),
    amplifierConfig: {
      chSignalMode: Array(8).fill('Normal'),
      chResistUse: Array(8).fill(true),
      chGain: Array(8).fill('Gain6'),
      current: 'Curr6nA',
    },
    get sensorMode() {
      return mode
    },
    disconnectedCallback: () => {},
    batteryLevelCallback: () => {},
    ampStatusCallback: () => {},
    signalCallback: () => {},
    resistCallback: () => {},
    setAmplifierConfig: vi.fn(async () => {}),
    goIdle: vi.fn(async () => {
      mode = 'Idle'
    }),
    startSignal: vi.fn(async () => {
      mode = 'Signal'
    }),
    stopSignal: vi.fn(async () => {
      mode = 'Idle'
    }),
    ping: vi.fn(async () => {}),
    startResist: vi.fn(async () => {
      mode = 'Resist'
    }),
    stopResist: vi.fn(async () => {
      mode = 'Idle'
    }),
  }

  return {
    sensor,
    emitSignal: samples => sensor.signalCallback(samples),
    emitResist: sample => sensor.resistCallback(sample),
    triggerDisconnect: () => {
      state = 'OutOfRange'
      sensor.disconnectedCallback()
    },
    gattDisconnect,
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('BrainBitDiagnosticSession (isolated Web SDK diagnostic)', () => {
  it('connects idle, verifies O2..Fp1 order, converts Volts to microvolts, and counts gaps', async () => {
    const mock = createMockBrainBit2()
    const session = new BrainBitDiagnosticSession(
      async () => mock.sensor,
      () => ({
        getDevices: async () => [{ id: mock.sensor.id, gatt: { connected: true, disconnect: mock.gattDisconnect } }],
      }),
    )

    await session.connect()
    let snap = session.getSnapshot()
    expect(snap.connectionState).toBe('InRange')
    expect(snap.mode).toBe('idle')
    expect(snap.firmwareVersion).toBe('1.11.0')
    expect(snap.batteryLevel).toBe(69)
    expect(snap.channelNames).toEqual(BRAINBIT2_CHANNEL_ORDER)
    expect(mock.sensor.startSignal).not.toHaveBeenCalled()

    await session.startEeg()
    mock.emitSignal([
      { packNum: 10, marker: 0, channels: [0.0001, -0.00005, 0, 0, 0, 0, 0, 0.00002] },
      { packNum: 13, marker: 0, channels: [0.0002, 0.00004, 0, 0, 0, 0, 0, -0.00003] },
    ])

    snap = session.getSnapshot()
    expect(snap.totalSamples).toBe(2)
    expect(snap.sequenceGaps).toBe(2) // missed packNum 11 and 12
    expect(snap.nonFiniteCount).toBe(0)
    expect(snap.isFresh).toBe(true)

    const slices = session.getChannelSlices(2)
    expect(slices[0]![0]).toBeCloseTo(0.0001 * VOLTS_TO_MICROVOLTS, 4)
    expect(slices[1]![0]).toBeCloseTo(-0.00005 * VOLTS_TO_MICROVOLTS, 4)
    expect(slices[7]![1]).toBeCloseTo(-0.00003 * VOLTS_TO_MICROVOLTS, 4)

    await session.disconnect('Test complete')
    expect(mock.sensor.stopSignal).toHaveBeenCalledTimes(1)
    expect(mock.sensor.goIdle).toHaveBeenCalledTimes(1)
    expect(mock.gattDisconnect).toHaveBeenCalledTimes(1)
    expect(session.getSnapshot().mode).toBe('disconnected')
    expect(session.getSnapshot().teardownStatus).toContain('GATT disconnected')
  })

  it('rejects 4-channel fallback devices safely and cleans up handle', async () => {
    const wrong = createMockBrainBit2(['O2', 'T3', 'T4', 'O1'])
    const session = new BrainBitDiagnosticSession(
      async () => wrong.sensor,
      () => ({
        getDevices: async () => [{ id: wrong.sensor.id, gatt: { connected: true, disconnect: wrong.gattDisconnect } }],
      }),
    )

    await expect(session.connect()).rejects.toThrow(/Expected 8 channels/)
    expect(wrong.sensor.goIdle).toHaveBeenCalled()
    expect(wrong.gattDisconnect).toHaveBeenCalled()
    expect(session.getSnapshot().mode).toBe('disconnected')
  })

  it('switches cleanly between EEG and Resistance modes without overlap', async () => {
    const mock = createMockBrainBit2()
    const session = new BrainBitDiagnosticSession(async () => mock.sensor)
    await session.connect()

    await session.startEeg()
    expect(session.getSnapshot().mode).toBe('signal')

    await session.startResist()
    expect(mock.sensor.stopSignal).toHaveBeenCalledTimes(1)
    expect(session.getSnapshot().mode).toBe('resist')

    mock.emitResist({ packNum: 1, channels: [Infinity, Infinity, Infinity, 460_000, Infinity, Infinity, Infinity, 694_000] })
    const resist = session.getSnapshot().latestResistOhms
    expect(formatResistanceOhms(resist[3] ?? null)).toEqual({ text: '460 kΩ', tone: 'good' })
    expect(formatResistanceOhms(resist[7] ?? null)).toEqual({ text: '694 kΩ', tone: 'good' })
    expect(formatResistanceOhms(resist[0] ?? null)).toEqual({ text: 'Open (>4 MΩ)', tone: 'open' })
  })

  it('marks EEG freshness stale after 750 ms without incoming samples', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
    const mock = createMockBrainBit2()
    const session = new BrainBitDiagnosticSession(async () => mock.sensor)
    await session.connect()
    await session.startEeg()

    mock.emitSignal([{ packNum: 1, marker: 0, channels: new Array(8).fill(0) }])
    expect(session.getSnapshot(1_000_500).isFresh).toBe(true)
    expect(session.getSnapshot(1_000_800).isFresh).toBe(false)
  })
})

describe('@neurosdk2/websdk@1.0.1 8-channel 104-byte EEG frame-size workaround', () => {
  const originalBluetoothDescriptor = Object.getOwnPropertyDescriptor(navigator, 'bluetooth')
  const originalBluetoothUUID = (globalThis as Record<string, unknown>).BluetoothUUID

  afterEach(() => {
    vi.restoreAllMocks()
    if (originalBluetoothDescriptor) {
      Object.defineProperty(navigator, 'bluetooth', originalBluetoothDescriptor)
    } else {
      delete (navigator as unknown as Record<string, unknown>).bluetooth
    }
    if (originalBluetoothUUID !== undefined) {
      ;(globalThis as Record<string, unknown>).BluetoothUUID = originalBluetoothUUID
    } else {
      delete (globalThis as unknown as Record<string, unknown>).BluetoothUUID
    }
  })

  it('patches exact SDK frame guard and preserves Windows/POSIX entry matching', () => {
    expect(isNeurosdkWebsdkEntry('C:\\repo\\node_modules\\@neurosdk2\\websdk\\dist\\index.js?v=123')).toBe(true)
    expect(isNeurosdkWebsdkEntry('/app/node_modules/@neurosdk2/websdk/dist/index.js')).toBe(true)
    expect(isNeurosdkWebsdkEntry('/app/src/main.ts')).toBe(false)

    const sample =
      'function b(t,e,i,a,s){if(n.byteLength%i!==0)return void t.error("incomplete message received");const r=n.byteLength/i;for(let c=0;c<r;c++)try{const r=a(n,c*i);}}class C{constructor(){b(this.m,this.characteristic,this.S(this.config),(t,e)=>this.A(this.config,t,e),this.k)}}'
    const patched = patchNeurosdkWebsdkFrameSize(sample)
    expect(patched).toContain('const _sz="function"==typeof i?i():i;if(n.byteLength%_sz!==0)')
    expect(patched).toContain('b(this.m,this.characteristic,()=>this.S(this.config),')
    expect(() => patchNeurosdkWebsdkFrameSize('unexpected bundle')).toThrow(/Expected exactly 1/)
  })

  it('decodes 104-byte 4-sample 8-channel Signal packets after protocol sets samplesPerPack=4', async () => {
    class FakeCharacteristic extends EventTarget {
      uuid: string
      value: DataView | undefined
      onWrite?: (bytes: Uint8Array) => void
      constructor(uuid: string, initialValue?: Uint8Array) {
        super()
        this.uuid = uuid
        this.value = initialValue ? new DataView(initialValue.buffer.slice(0)) : undefined
      }
      async readValue(): Promise<DataView> {
        if (!this.value) throw new Error(`No initial value for ${this.uuid}`)
        return this.value
      }
      async writeValueWithResponse(data: BufferSource): Promise<void> {
        const view = ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
          : new Uint8Array(data)
        this.onWrite?.(view)
      }
      async startNotifications(): Promise<this> {
        return this
      }
      async stopNotifications(): Promise<this> {
        return this
      }
      emit(bytes: Uint8Array): void {
        this.value = new DataView(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
        this.dispatchEvent(new Event('characteristicvaluechanged'))
      }
    }

    const encodeAscii = (text: string) => new TextEncoder().encode(text)
    const statusChar = new FakeCharacteristic('7e400002-b534-f393-68a9-e50e24dcca97', new Uint8Array([87, 0, 2, 0]))
    const commandChar = new FakeCharacteristic('7e400003-b534-f393-68a9-e50e24dcca97')
    const dataChar = new FakeCharacteristic('7e400004-b534-f393-68a9-e50e24dcca97')
    const resistChar = new FakeCharacteristic('7e400005-b534-f393-68a9-e50e24dcca97')
    const modelChar = new FakeCharacteristic('00002a24-0000-1000-8000-00805f9b34fb', encodeAscii('48.3'))
    const firmwareChar = new FakeCharacteristic('00002a26-0000-1000-8000-00805f9b34fb', encodeAscii('1.11.0'))

    const seenCommands: Uint8Array[] = []
    let currentAmpMode = 2 // Idle
    commandChar.onWrite = bytes => {
      seenCommands.push(bytes.slice())
      const cmdCode = bytes[0] ?? 0
      if (cmdCode === 3) currentAmpMode = 3 // Signal
      if (cmdCode === 1 || cmdCode === 2) currentAmpMode = 2 // Idle
      queueMicrotask(() => {
        statusChar.emit(new Uint8Array([87, 0, currentAmpMode, cmdCode]))
      })
    }

    const disChars = new Map<string, FakeCharacteristic>([
      ['00002a24-0000-1000-8000-00805f9b34fb', modelChar],
      ['model_number_string', modelChar],
      ['00002a26-0000-1000-8000-00805f9b34fb', firmwareChar],
      ['firmware_revision_string', firmwareChar],
    ])
    const bb2Chars = new Map<string, FakeCharacteristic>([
      [statusChar.uuid, statusChar],
      [commandChar.uuid, commandChar],
      [dataChar.uuid, dataChar],
      [resistChar.uuid, resistChar],
    ])

    const deviceTarget = new EventTarget()
    const makeService = (uuid: string, chars: Map<string, FakeCharacteristic>) => ({
      uuid,
      device: deviceTarget,
      getCharacteristic: async (id: string) => chars.get(id),
      getCharacteristics: async (id: string) => {
        const ch = chars.get(id)
        return ch ? [ch] : []
      },
    })

    const services = [
      makeService('0000180a-0000-1000-8000-00805f9b34fb', disChars),
      makeService('7e400001-b534-f393-68a9-e50e24dcca97', bb2Chars),
    ]

    Object.assign(deviceTarget, {
      id: 'mock-bbpro-48-3',
      name: 'BB Pro',
      gatt: {
        connected: true,
        connect: async () => deviceTarget,
        getPrimaryServices: async () => services,
      },
    })

    ;(globalThis as Record<string, unknown>).BluetoothUUID = {
      getService: (name: string) =>
        name === 'device_information' ? '0000180a-0000-1000-8000-00805f9b34fb' : name,
      getCharacteristic: (name: string) =>
        name === 'model_number_string'
          ? '00002a24-0000-1000-8000-00805f9b34fb'
          : name === 'firmware_revision_string'
            ? '00002a26-0000-1000-8000-00805f9b34fb'
            : name,
    }
    Object.defineProperty(navigator, 'bluetooth', {
      configurable: true,
      value: {
        getAvailability: async () => true,
        requestDevice: async () => deviceTarget,
      },
    })

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sensor = await requestSensor(['BrainBit2'])
    if (sensor.deviceType !== 'BrainBit2') {
      throw new Error(`Expected BrainBit2, got ${sensor.deviceType}`)
    }
    expect(sensor.channelInfo.map(c => c.name)).toEqual(BRAINBIT2_CHANNEL_ORDER)
    // Confirm init sent [11, 4] (samplesPerPack = 4) for 8-channel BrainBit2
    expect(seenCommands.some(c => c[0] === 11 && c[1] === 4)).toBe(true)

    const received: SignalSample[] = []
    sensor.signalCallback = samples => received.push(...samples)
    await sensor.startSignal()

    // Build an authentic 104-byte 4-sample 8-channel notification frame:
    // 4-byte uint32 LE packNum (42) + 4 * (1-byte marker + 8 * 3-byte int24 LE) = 104 bytes
    const packet = new Uint8Array(104)
    const view = new DataView(packet.buffer)
    view.setUint32(0, 42, true)
    let offset = 4
    for (let s = 0; s < 4; s++) {
      packet[offset++] = s
      for (let ch = 0; ch < 8; ch++) {
        // Put +1000 raw counts on sample 0 ch 0 (Fp2 at ch 3 gets -500 on sample 1), 0 elsewhere
        const raw = s === 0 && ch === 0 ? 1000 : s === 1 && ch === 3 ? -500 : 0
        const u24 = raw & 0xffffff
        packet[offset++] = u24 & 0xff
        packet[offset++] = (u24 >> 8) & 0xff
        packet[offset++] = (u24 >> 16) & 0xff
      }
    }
    expect(offset).toBe(104)

    dataChar.emit(packet)

    expect(errorSpy).not.toHaveBeenCalled()
    expect(received).toHaveLength(4)
    expect(received.map(s => s.packNum)).toEqual([42, 43, 44, 45])
    expect(received[0]?.channels).toHaveLength(8)
    const lsbVolts = 2.4 / ((2 ** 23 - 1) * 6)
    expect(received[0]!.channels[0]).toBeCloseTo(1000 * lsbVolts, 12)
    expect(received[1]!.channels[3]).toBeCloseTo(-500 * lsbVolts, 12)
  })
})
