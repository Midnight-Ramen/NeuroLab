import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requestSensor, type BrainBit2, type ResistSample, type SignalSample } from '@neurosdk2/websdk'
import { safetyManager } from '@/services/safety/SafetyManager'
import {
  BRAINBIT_CHANNEL_ORDER,
  BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL,
  BrainBitProvider,
  VOLTS_TO_MICROVOLTS,
  classifyDryEegImpedanceQuality,
  evaluateEegChannelDiagnostics,
  formatBrainBitImpedance,
  getBrainBitMontageElectrodes,
  getSixChannelSelectionMask,
  signalRuntime,
  signalSessionService,
} from '@/services/signals'
import {
  isNeurosdkWebsdkEntry,
  patchNeurosdkWebsdkFrameSize,
} from '@/services/signals/brainbit/websdkFrameSizePatch'

interface MockBrainBitHandle {
  sensor: BrainBit2
  emitSignal: (samples: SignalSample[]) => void
  emitResist: (sample: ResistSample) => void
  triggerDisconnect: () => void
  gattDisconnect: ReturnType<typeof vi.fn<() => void>>
}

function createMockBrainBit2(channelOverride?: string[]): MockBrainBitHandle {
  let state: 'InRange' | 'OutOfRange' = 'InRange'
  let mode: 'Idle' | 'Signal' | 'Resist' | 'PowerDown' = 'Idle'
  const gattDisconnect = vi.fn<() => void>(() => {
    state = 'OutOfRange'
    sensor.disconnectedCallback()
  })

  const channelNames = channelOverride ?? [...BRAINBIT_CHANNEL_ORDER]
  const sensor: BrainBit2 = {
    deviceType: 'BrainBit2',
    id: 'bbpro-48-3-mock',
    name: 'BB Pro',
    get state() {
      return state
    },
    firmwareVersion: { major: 1, minor: 11, patch: 0 },
    batteryLevel: 85,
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

describe('EEG-02 Signal Quality Diagnostics (flat, clipping, drift, periodic interference)', () => {
  it('classifies dry BrainBit impedances cleanly against Open >4 MOhm threshold', () => {
    expect(classifyDryEegImpedanceQuality(195_000)).toBe('good')
    expect(classifyDryEegImpedanceQuality(1_400_000)).toBe('fair')
    expect(classifyDryEegImpedanceQuality(2_800_000)).toBe('poor')
    expect(classifyDryEegImpedanceQuality(Infinity)).toBe('no-contact')
    expect(formatBrainBitImpedance(195_000).text).toBe('195 kΩ')
    expect(formatBrainBitImpedance(Infinity).text).toBe('Open (>4 MΩ)')
  })

  it('flags flatline, rail clipping, baseline drift, and 60 Hz periodic interference before validating', () => {
    const n = 256
    const flat = new Float64Array(n).fill(12.5)
    expect(evaluateEegChannelDiagnostics(0, 'O2', flat, 250, 200_000).flat).toBe(true)
    expect(evaluateEegChannelDiagnostics(0, 'O2', flat, 250, 200_000).validatedQuality).toBe('poor')

    const clipped = Float64Array.from({ length: n }, (_, i) => (i % 10 === 0 ? 130_000 : 15))
    const clipRes = evaluateEegChannelDiagnostics(1, 'T4', clipped, 250, 200_000)
    expect(clipRes.clipping).toBe(true)
    expect(clipRes.validatedQuality).toBe('poor')

    const drifted = Float64Array.from({ length: n }, (_, i) => i * 6 + Math.sin(i * 0.25) * 15)
    const driftRes = evaluateEegChannelDiagnostics(2, 'T6', drifted, 250, 200_000)
    expect(driftRes.baselineDrift).toBe(true)
    expect(driftRes.validatedQuality).not.toBe('good')

    const mains60 = Float64Array.from(
      { length: n },
      (_, i) => Math.sin((2 * Math.PI * 60 * i) / 250) * 60 + Math.sin((2 * Math.PI * 10 * i) / 250) * 5,
    )
    const mainsRes = evaluateEegChannelDiagnostics(3, 'Fp2', mains60, 250, 200_000)
    expect(mainsRes.periodicInterferenceHz).toBe(60)
    expect(mainsRes.validatedQuality).toBe('poor')

    const cleanAlpha = Float64Array.from(
      { length: n },
      (_, i) => Math.sin((2 * Math.PI * 10 * i) / 250) * 24 + Math.sin((2 * Math.PI * 19 * i) / 250) * 4,
    )
    const cleanRes = evaluateEegChannelDiagnostics(6, 'O1', cleanAlpha, 250, 190_000)
    expect(cleanRes.flat).toBe(false)
    expect(cleanRes.clipping).toBe(false)
    expect(cleanRes.baselineDrift).toBe(false)
    expect(cleanRes.periodicInterferenceHz).toBeNull()
    expect(cleanRes.validatedQuality).toBe('good')
  })
})

describe('EEG-02 BrainBitProvider, SignalRuntime, STOP, & @neurosdk2/websdk frame patch', () => {
  const originalBluetoothDescriptor = Object.getOwnPropertyDescriptor(navigator, 'bluetooth')
  const originalBluetoothUUID = (globalThis as Record<string, unknown>).BluetoothUUID

  beforeEach(() => {
    safetyManager.resetForTests()
    signalSessionService.resetToIdle()
    signalRuntime.setEegSource('synthetic')
    signalRuntime.recorder.stop()
  })

  afterEach(async () => {
    await signalRuntime.brainBit.disconnect('Test cleanup')
    signalRuntime.setEegSource('synthetic')
    vi.useRealTimers()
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

  it('connects idle, rejects invalid samples, tracks freshness, enforces STOP, and disconnects cleanly', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)

    const mock = createMockBrainBit2()
    const provider = new BrainBitProvider({
      connector: async () => mock.sensor,
      getBluetooth: () => ({
        getDevices: async () => [
          {
            id: mock.sensor.id,
            gatt: { connected: true, disconnect: mock.gattDisconnect },
          },
        ],
      }),
    })

    await provider.connect()
    expect(provider.isRunning()).toBe(false)
    expect(provider.getDiagnostics().connectionState).toBe('connected')
    expect(provider.getDiagnostics().mode).toBe('idle')
    expect(provider.channelLabels).toEqual(BRAINBIT_CHANNEL_ORDER)

    await provider.startEeg()
    expect(provider.isRunning()).toBe(true)

    // Non-finite batch must be rejected without advancing freshness
    mock.emitSignal([{ packNum: 1, marker: 0, channels: [Number.NaN, 0, 0, 0, 0, 0, 0, 0] }])
    expect(provider.getDiagnostics().nonFiniteRejected).toBe(1)
    expect(provider.getDiagnostics().totalSamples).toBe(0)
    expect(provider.isFresh(1_000_050)).toBe(false)

    // Emit valid 8-channel 10 Hz physiological wave in Volts
    const validBatch: SignalSample[] = Array.from({ length: 4 }, (_, k) => ({
      packNum: 10 + k,
      marker: 0,
      channels: BRAINBIT_CHANNEL_ORDER.map(
        (_, ch) => (Math.sin((2 * Math.PI * 10 * (k + ch)) / 250) * 20) / VOLTS_TO_MICROVOLTS,
      ),
    }))
    mock.emitSignal(validBatch)

    const telemetry = signalSessionService.getTelemetry()
    expect(telemetry.sourceKind).toBe('hardware')
    expect(telemetry.isSimulated).toBe(false)
    expect(telemetry.streamFreshness.eeg).toBe(true)
    expect(provider.getDiagnostics().totalSamples).toBe(4)
    expect(provider.isFresh(1_000_500)).toBe(true)
    expect(provider.isFresh(1_000_800)).toBe(false)

    // STOP latch immediately halts BrainBit and blocks restarting until reset
    safetyManager.emergencyStop('Test stop latch')
    await vi.waitFor(() => expect(provider.isRunning()).toBe(false))
    await expect(provider.startEeg()).rejects.toThrow(/STOP/i)
    safetyManager.reset()

    // Explicit disconnect tears down sensor notifications and GATT
    await provider.disconnect()
    expect(mock.sensor.goIdle).toHaveBeenCalledTimes(1)
    expect(mock.gattDisconnect).toHaveBeenCalledTimes(1)
    expect(provider.getDiagnostics().connectionState).toBe('disconnected')
  })

  it('prevents hardware EEG persistence in SignalSessionRecorder', async () => {
    const mock = createMockBrainBit2()
    signalRuntime.recorder.start()
    const origConnect = signalRuntime.brainBit.connect.bind(signalRuntime.brainBit)
    expect(typeof origConnect).toBe('function')

    // Connect a provider directly through ProviderRegistry on hardware source
    const provider = new BrainBitProvider({
      connector: async () => mock.sensor,
    })
    await provider.connect()
    await provider.startEeg()
    mock.emitSignal([
      { packNum: 1, marker: 0, channels: [0.00001, 0, 0, 0, 0, 0, 0, 0] },
    ])
    const recording = signalRuntime.recorder.stop()
    expect(recording.metadata.eegFrameCount).toBe(0)
    await provider.disconnect()
  })

  it('maps Standard (T3/T4) and Central Strap (C3/C4) onto verified SDK indices and excludes invalid/inactive channels from calculations', async () => {
    const std = getBrainBitMontageElectrodes('standard')
    const central = getBrainBitMontageElectrodes('central-strap')
    expect(std.map(e => e.label)).toEqual(['Fp1', 'Fp2', 'T3', 'T4', 'T5', 'T6', 'O1', 'O2'])
    expect(central.map(e => e.label)).toEqual(['Fp1', 'Fp2', 'C3', 'C4', 'T5', 'T6', 'O1', 'O2'])
    expect(central.find(e => e.label === 'C3')?.sdkIndex).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T3)
    expect(central.find(e => e.label === 'C4')?.sdkIndex).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T4)

    const mock = createMockBrainBit2()
    const provider = new BrainBitProvider({ connector: async () => mock.sensor })
    await provider.connect()

    // Manual Central Strap montage + 6-channel preset (excludes SDK ch[5]=C3 and ch[1]=C4)
    provider.setMontage('central-strap')
    provider.applySixChannelPreset()
    expect(provider.getDiagnostics().excludedChannels.map(c => c.label)).toEqual(['C4', 'C3'])
    expect(getSixChannelSelectionMask().filter(Boolean)).toHaveLength(6)

    // Make ch[0]=O2 valid (10 Hz alpha, 190 kOhm) and ch[6]=O1 open (>4 MOhm invalid)
    await provider.startResist()
    mock.emitResist({
      packNum: 1,
      channels: [190_000, 190_000, 190_000, 190_000, 190_000, 190_000, Infinity, 190_000],
    })
    await provider.startEeg()

    const samples: SignalSample[] = Array.from({ length: 160 }, (_, k) => ({
      packNum: k + 1,
      marker: 0,
      channels: [
        (Math.sin((2 * Math.PI * 10 * k) / 250) * 25) / VOLTS_TO_MICROVOLTS, // O2 valid
        (Math.sin((2 * Math.PI * 10 * k) / 250) * 25) / VOLTS_TO_MICROVOLTS, // C4 excluded inactive
        (Math.sin((2 * Math.PI * 10 * k) / 250) * 25) / VOLTS_TO_MICROVOLTS, // T6 valid
        (Math.sin((2 * Math.PI * 10 * k) / 250) * 25) / VOLTS_TO_MICROVOLTS, // Fp2 valid
        (Math.sin((2 * Math.PI * 10 * k) / 250) * 25) / VOLTS_TO_MICROVOLTS, // T5 valid
        (Math.sin((2 * Math.PI * 10 * k) / 250) * 25) / VOLTS_TO_MICROVOLTS, // C3 excluded inactive
        0, // O1 open contact invalid
        (Math.sin((2 * Math.PI * 10 * k) / 250) * 25) / VOLTS_TO_MICROVOLTS, // Fp1 valid
      ],
    }))
    mock.emitSignal(samples)

    // Trying to target invalid O1 (ch 6) or inactive C3 (ch 5) falls back to valid active channel (ch 0 O2)
    provider.setAnalysisChannelIndex(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1)
    expect(provider.getDiagnostics().effectiveAnalysisChannelIndex).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2)
    expect(provider.getLatestBandResult().sampleCount).toBeGreaterThan(0)

    // Telemetry output masks out inactive (C4/C3) and invalid (O1) channel indices
    const telemetry = signalSessionService.getTelemetry()
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T4]).toBe(0)
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T3]).toBe(0)
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1]).toBe(0)
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2]).not.toBe(0)

    // Disabling all channels pauses Welch spectrum calculation cleanly
    provider.setChannelSelectionMask(Array(8).fill(false))
    expect(provider.getDiagnostics().effectiveAnalysisChannelIndex).toBeNull()
    expect(provider.getLatestBandResult().sampleCount).toBe(0)
    expect(provider.getLatestBandResult().totalPower).toBe(0)

    await provider.disconnect()
  })

  it('patches @neurosdk2/websdk@1.0.1 in Vitest/Vite so 104-byte 8-ch packets decode without errors', async () => {
    expect(isNeurosdkWebsdkEntry('C:\\repo\\node_modules\\@neurosdk2\\websdk\\dist\\index.js?v=1')).toBe(true)
    expect(() => patchNeurosdkWebsdkFrameSize('no-match')).toThrow(/Expected exactly 1/)

    class FakeChar extends EventTarget {
      uuid: string
      value: DataView | undefined
      onWrite?: (bytes: Uint8Array) => void
      constructor(uuid: string, init?: Uint8Array) {
        super()
        this.uuid = uuid
        this.value = init ? new DataView(init.buffer.slice(0)) : undefined
      }
      async readValue(): Promise<DataView> {
        if (!this.value) throw new Error('missing value')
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

    const statusChar = new FakeChar('7e400002-b534-f393-68a9-e50e24dcca97', new Uint8Array([85, 0, 2, 0]))
    const cmdChar = new FakeChar('7e400003-b534-f393-68a9-e50e24dcca97')
    const dataChar = new FakeChar('7e400004-b534-f393-68a9-e50e24dcca97')
    const resistChar = new FakeChar('7e400005-b534-f393-68a9-e50e24dcca97')
    const modelChar = new FakeChar('00002a24-0000-1000-8000-00805f9b34fb', new TextEncoder().encode('48.3'))
    const fwChar = new FakeChar('00002a26-0000-1000-8000-00805f9b34fb', new TextEncoder().encode('1.11.0'))

    let ampMode = 2
    cmdChar.onWrite = bytes => {
      const code = bytes[0] ?? 0
      if (code === 3) ampMode = 3
      if (code === 1 || code === 2) ampMode = 2
      queueMicrotask(() => statusChar.emit(new Uint8Array([85, 0, ampMode, code])))
    }

    const disChars = new Map<string, FakeChar>([
      ['00002a24-0000-1000-8000-00805f9b34fb', modelChar],
      ['model_number_string', modelChar],
      ['00002a26-0000-1000-8000-00805f9b34fb', fwChar],
      ['firmware_revision_string', fwChar],
    ])
    const bbChars = new Map<string, FakeChar>([
      [statusChar.uuid, statusChar],
      [cmdChar.uuid, cmdChar],
      [dataChar.uuid, dataChar],
      [resistChar.uuid, resistChar],
    ])
    const devTarget = new EventTarget()
    const makeSvc = (uuid: string, chars: Map<string, FakeChar>) => ({
      uuid,
      device: devTarget,
      getCharacteristic: async (id: string) => chars.get(id),
      getCharacteristics: async (id: string) => {
        const ch = chars.get(id)
        return ch ? [ch] : []
      },
    })
    Object.assign(devTarget, {
      id: 'mock-48-3',
      name: 'BB Pro',
      gatt: {
        connected: true,
        connect: async () => devTarget,
        getPrimaryServices: async () => [
          makeSvc('0000180a-0000-1000-8000-00805f9b34fb', disChars),
          makeSvc('7e400001-b534-f393-68a9-e50e24dcca97', bbChars),
        ],
      },
    })
    ;(globalThis as Record<string, unknown>).BluetoothUUID = {
      getService: (n: string) => (n === 'device_information' ? '0000180a-0000-1000-8000-00805f9b34fb' : n),
      getCharacteristic: (n: string) =>
        n === 'model_number_string'
          ? '00002a24-0000-1000-8000-00805f9b34fb'
          : n === 'firmware_revision_string'
            ? '00002a26-0000-1000-8000-00805f9b34fb'
            : n,
    }
    Object.defineProperty(navigator, 'bluetooth', {
      configurable: true,
      value: { getAvailability: async () => true, requestDevice: async () => devTarget },
    })

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sensor = await requestSensor(['BrainBit2'])
    if (sensor.deviceType !== 'BrainBit2') throw new Error('Expected BrainBit2')
    const out: SignalSample[] = []
    sensor.signalCallback = s => out.push(...s)
    await sensor.startSignal()

    const packet = new Uint8Array(104)
    new DataView(packet.buffer).setUint32(0, 7, true)
    dataChar.emit(packet)
    expect(errSpy).not.toHaveBeenCalled()
    expect(out).toHaveLength(4)
  })
})
