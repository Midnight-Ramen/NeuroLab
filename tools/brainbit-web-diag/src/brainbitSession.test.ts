import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BrainBit2, ResistSample, SignalSample } from '@neurosdk2/websdk'
import {
  BRAINBIT2_CHANNEL_ORDER,
  BrainBitDiagnosticSession,
  VOLTS_TO_MICROVOLTS,
  formatResistanceOhms,
} from './brainbitSession'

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
