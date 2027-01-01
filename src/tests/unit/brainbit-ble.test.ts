import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requestSensor, type BrainBit2, type ResistSample, type SignalSample } from '@neurosdk2/websdk'
import { safetyManager } from '@/services/safety/SafetyManager'
import {
  BRAINBIT_ADC_SATURATION_THRESHOLD_UV,
  BRAINBIT_CHANNEL_ORDER,
  BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL,
  BiquadHighPassFilter,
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

  it('separates ADC rail saturation, dry DC half-cell offset, display clipping, flatline, drift, stale contact, and 60 Hz hum', () => {
    expect(formatBrainBitImpedance(195_000).text).toBe('195 kΩ')
    expect(formatBrainBitImpedance(195_000, 14).text).toBe('195 kΩ (14s ago)')
    expect(formatBrainBitImpedance(Infinity).text).toBe('Open (>4 MΩ)')

    const n = 256
    const hpf = new BiquadHighPassFilter(250, 1.0)
    const zeroDcCheck = Float64Array.from({ length: n }, () => hpf.processSample(50_000))
    expect(Math.max(...Array.from(zeroDcCheck).map(Math.abs))).toBeLessThan(1e-6)

    // Dry electrode half-cell DC offset (+50,000 uV) with clean 10 Hz conditioned AC must stay valid (not clipped/saturated)
    const dryRawAlpha = Float64Array.from(
      { length: n },
      (_, i) => 50_000 + Math.sin((2 * Math.PI * 10 * i) / 250) * 24,
    )
    const cleanAlpha = Float64Array.from(
      { length: n },
      (_, i) => Math.sin((2 * Math.PI * 10 * i) / 250) * 24 + Math.sin((2 * Math.PI * 19 * i) / 250) * 4,
    )
    const dryCleanRes = evaluateEegChannelDiagnostics({
      channel: 6,
      label: 'O1',
      rawSamplesUv: dryRawAlpha,
      conditionedSamplesUv: cleanAlpha,
      sampleRateHz: 250,
      impedanceOhms: 190_000,
      resistMeasuredAtMs: 1_000_000,
      nowMs: 1_012_000,
      displayScaleUv: 150,
    })
    expect(dryCleanRes.adcSaturated).toBe(false)
    expect(dryCleanRes.displayClipped).toBe(false)
    expect(Math.round(dryCleanRes.rawDcOffsetUv)).toBe(50_000)
    expect(dryCleanRes.resistAgeSec).toBe(12)
    expect(dryCleanRes.validatedQuality).toBe('good')
    expect(dryCleanRes.validForCalculations).toBe(true)

    // True ADC rail saturation (>= 380,000 uV)
    const adcSat = Float64Array.from({ length: n }, (_, i) =>
      i % 10 === 0 ? BRAINBIT_ADC_SATURATION_THRESHOLD_UV + 5_000 : 15,
    )
    const adcSatRes = evaluateEegChannelDiagnostics({
      channel: 1,
      label: 'T4',
      rawSamplesUv: adcSat,
      conditionedSamplesUv: adcSat,
      sampleRateHz: 250,
      impedanceOhms: 200_000,
      resistMeasuredAtMs: 1_000_000,
    })
    expect(adcSatRes.adcSaturated).toBe(true)
    expect(adcSatRes.validatedQuality).toBe('no-contact')
    expect(adcSatRes.validForCalculations).toBe(false)

    // Display clipping only (+/- 200 uV AC on +/- 150 uV graph, while far below 380 mV ADC rail)
    const dispClip = Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 10 * i) / 250) * 200)
    const dispClipRes = evaluateEegChannelDiagnostics({
      channel: 4,
      label: 'T5',
      rawSamplesUv: dispClip,
      conditionedSamplesUv: dispClip,
      sampleRateHz: 250,
      impedanceOhms: 200_000,
      resistMeasuredAtMs: 1_000_000,
      displayScaleUv: 150,
    })
    expect(dispClipRes.adcSaturated).toBe(false)
    expect(dispClipRes.displayClipped).toBe(true)

    const flat = new Float64Array(n).fill(12.5)
    const flatRes = evaluateEegChannelDiagnostics({
      channel: 0,
      label: 'O2',
      rawSamplesUv: flat,
      conditionedSamplesUv: new Float64Array(n),
      sampleRateHz: 250,
      impedanceOhms: 200_000,
      resistMeasuredAtMs: null,
    })
    expect(flatRes.flat).toBe(true)
    expect(flatRes.validatedQuality).toBe('poor')

    const drifted = Float64Array.from({ length: n }, (_, i) => i * 6 + Math.sin(i * 0.25) * 15)
    const driftRes = evaluateEegChannelDiagnostics({
      channel: 2,
      label: 'T6',
      rawSamplesUv: drifted,
      conditionedSamplesUv: drifted,
      sampleRateHz: 250,
      impedanceOhms: 200_000,
      resistMeasuredAtMs: null,
    })
    expect(driftRes.baselineDrift).toBe(true)
    expect(driftRes.validatedQuality).not.toBe('good')

    const mains60 = Float64Array.from(
      { length: n },
      (_, i) => Math.sin((2 * Math.PI * 60 * i) / 250) * 60 + Math.sin((2 * Math.PI * 10 * i) / 250) * 5,
    )
    const mainsRes = evaluateEegChannelDiagnostics({
      channel: 3,
      label: 'Fp2',
      rawSamplesUv: mains60,
      conditionedSamplesUv: mains60,
      sampleRateHz: 250,
      impedanceOhms: 200_000,
      resistMeasuredAtMs: null,
    })
    expect(mainsRes.periodicInterferenceHz).toBe(60)
    expect(mainsRes.validatedQuality).toBe('poor')

    // Pre-EEG open contact with active live electrical signal flags contactStaleHint
    const staleContactRes = evaluateEegChannelDiagnostics({
      channel: 0,
      label: 'O2',
      rawSamplesUv: dryRawAlpha,
      conditionedSamplesUv: cleanAlpha,
      sampleRateHz: 250,
      impedanceOhms: Infinity,
      resistMeasuredAtMs: 1_000_000,
      nowMs: 1_020_000,
    })
    expect(staleContactRes.liveSignalDetected).toBe(true)
    expect(staleContactRes.contactStaleHint).toBe(true)
    expect(staleContactRes.validatedQuality).toBe('fair')
    expect(staleContactRes.validForCalculations).toBe(true)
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

    // Selecting invalid O1 must NOT silently substitute O2; instead PSD is suppressed with explicit firstValidChannelIndex
    provider.setAnalysisChannelIndex(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1)
    expect(provider.getDiagnostics().analysisChannelIndex).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1)
    expect(provider.getDiagnostics().psdStatus).toBe('suppressed')
    expect(provider.getDiagnostics().psdSuppressionReason).toMatch(/O1/i)
    expect(provider.getDiagnostics().firstValidChannelIndex).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2)
    expect(provider.getLatestBandResult().sampleCount).toBe(0)

    // Explicit switch to valid O2 activates Welch PSD for O2
    provider.setAnalysisChannelIndex(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2)
    expect(provider.getDiagnostics().psdStatus).toBe('active')
    expect(provider.getLatestBandResult().sampleCount).toBeGreaterThan(0)

    // Telemetry output masks out inactive (C4/C3) and invalid (O1) channel indices
    const telemetry = signalSessionService.getTelemetry()
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T4]).toBe(0)
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.T3]).toBe(0)
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1]).toBe(0)
    expect(telemetry.eeg?.channels[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2]).not.toBe(0)

    // Disabling all channels pauses Welch spectrum calculation cleanly
    provider.setChannelSelectionMask(Array(8).fill(false))
    expect(provider.getDiagnostics().firstValidChannelIndex).toBeNull()
    expect(provider.getDiagnostics().psdStatus).toBe('suppressed')
    expect(provider.getLatestBandResult().sampleCount).toBe(0)
    expect(provider.getLatestBandResult().totalPower).toBe(0)

    await provider.disconnect()
  })

  it('keeps conditioned 10 Hz alpha intact under 50 mV DC + 60 Hz notch, suppresses un-notched 60 Hz, and avoids 419 Hz rate spikes', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(2_000_000)

    const mock = createMockBrainBit2()
    const provider = new BrainBitProvider({ connector: async () => mock.sensor })
    await provider.connect()
    provider.setNotch60Hz(true)
    provider.setAnalysisChannelIndex(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1)
    await provider.startEeg()

    // 135 callbacks x 4 samples = 540 samples (~2.16 s @ 250 Hz), including coalesced bursts
    let packNum = 1
    for (let cb = 0; cb < 135; cb += 1) {
      // Simulate realistic BLE burst jitter (alternating 8 ms and 24 ms -> 16 ms average = 250 Hz)
      vi.advanceTimersByTime(cb % 2 === 0 ? 8 : 24)
      const batch: SignalSample[] = Array.from({ length: 4 }, (_, k) => {
        const sIdx = cb * 4 + k
        const o1Volts =
          (50_000 +
            Math.sin((2 * Math.PI * 10 * sIdx) / 250) * 28 +
            Math.sin((2 * Math.PI * 60 * sIdx) / 250) * 70) /
          VOLTS_TO_MICROVOLTS
        return {
          packNum: packNum++,
          marker: 0,
          channels: BRAINBIT_CHANNEL_ORDER.map((_, ch) =>
            ch === BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1
              ? o1Volts
              : (20_000 + Math.sin((2 * Math.PI * 10 * sIdx) / 250) * 18) / VOLTS_TO_MICROVOLTS,
          ),
        }
      })
      mock.emitSignal(batch)
    }

    const diagNotchOn = provider.getDiagnostics()
    expect(diagNotchOn.measuredHz).toBeGreaterThan(225)
    expect(diagNotchOn.measuredHz).toBeLessThan(275)
    expect(diagNotchOn.psdStatus).toBe('active')
    const alphaBands = provider.getLatestBandResult()
    expect(alphaBands.peakFreqHz).toBeGreaterThanOrEqual(8)
    expect(alphaBands.peakFreqHz).toBeLessThanOrEqual(12.5)
    const alphaPower = alphaBands.bands.find(b => b.band === 'alpha')?.power ?? 0
    const deltaPower = alphaBands.bands.find(b => b.band === 'delta')?.power ?? 0
    expect(alphaPower).toBeGreaterThan(0.65)
    expect(deltaPower).toBeLessThan(0.2)

    // Disabling 60 Hz notch under 70 uV mains hum suppresses misleading Gamma% while keeping packets fresh
    provider.setNotch60Hz(false)
    const diagNotchOff = provider.getDiagnostics()
    expect(diagNotchOff.channelDetails[BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1]?.periodicInterferenceHz).toBe(60)
    expect(diagNotchOff.psdStatus).toBe('suppressed')
    expect(provider.isFresh()).toBe(true)
    expect(provider.getLatestBandResult().sampleCount).toBe(0)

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
