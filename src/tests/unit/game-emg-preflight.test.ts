import { afterEach, expect, it, vi } from 'vitest'
import { EmgPreflight } from '@/services/games/EmgPreflight'
import { signalRuntime as runtime } from '@/services/signals/SignalRuntime'
import { signalSessionService as signals } from '@/services/signals/SignalSessionService'
import { buildCalibrationProfile } from '@/services/signals/SignalProcessing'
import { safetyManager } from '@/services/safety/SafetyManager'
import { leaseMs } from '@/services/games/protocol'

let active: EmgPreflight
afterEach(() => {
  active?.pause()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

function fixture() {
  vi.useFakeTimers()
  vi.stubEnv('VITE_INSTRUCTOR_EMG', '1')
  const board = runtime.spikerBit
  const profile = buildCalibrationProfile('emg', [100, 100], [500, 500], false)
  const d = {
    ...board.getDiagnostics(),
    connectionState: 'connected' as const,
    streaming: true,
    clock: 'advancing',
    compatibility: 'compatible' as const,
    handshake: {
      variant: 'emg' as const,
      protocolVersion: 1,
      firmwareVersion: '1.0.0',
      deviceId: 'NL-SB-EMG',
      servoPin: 'P0' as const,
      capabilities: ['emg-env'],
    },
  }
  vi.spyOn(runtime, 'getEmgSource').mockReturnValue('spikerbit')
  vi.spyOn(board, 'getDiagnostics').mockReturnValue(d)
  vi.spyOn(board, 'isFresh').mockReturnValue(true)
  vi.spyOn(board, 'getCalibration').mockReturnValue(profile)
  const t = {
    ...signals.getTelemetry(),
    sourceKind: 'hardware' as const,
    isSimulated: false,
    calibration: { eeg: null, emg: profile },
    streamQuality: { eeg: 'good' as const, emg: 'good' as const },
    streamFreshness: { eeg: false, emg: true },
    quality: { ...signals.getTelemetry().quality, dropoutActive: false },
  }
  vi.spyOn(signals, 'getTelemetry').mockReturnValue(t)
  const latest = vi.spyOn(board, 'getLatestEMG')
  function emit(value: number) {
    vi.advanceTimersByTime(40)
    const sample = {
      timestamp: Date.now(),
      raw: null,
      musclePower: 100 + 400 * value,
      normalizedActivation: value,
      thresholdActive: value >= 0.25,
    }
    t.emg = { ...t.emg, sample, calibratedActivation: value, thresholdActive: sample.thresholdActive }
    latest.mockReturnValue(sample)
  }
  emit(0.8)
  let notify = () => {}
  vi.spyOn(board, 'subscribeDiagnostics').mockImplementation(fn => {
    notify = fn
    return () => { notify = () => {} }
  })
  active = new EmgPreflight()
  return { gate: active, emit, t, d, profile, notify: () => notify() }
}

it('rejects an ambiguous BrainBit and calibrated Spiker:bit selection', () => {
  const { gate } = fixture()
  vi.spyOn(runtime, 'getEegSource').mockReturnValue('brainbit')
  expect(gate.resume()).toBe(false)
})

it('requires manual resume after a transient clock fault or a suspended consumer', () => {
  const { gate, emit, d, notify } = fixture()
  expect(gate.resume()).toBe(true)
  emit(0)
  gate.poll('jump')
  d.clock = 'waiting'
  notify()
  d.clock = 'advancing'
  emit(0.8)
  expect(gate.poll('jump')).toBeNull()
  expect(gate.resume()).toBe(true)
  emit(0.8)
  expect(gate.poll('jump')).toBeUndefined()
  vi.advanceTimersByTime(500)
  emit(0.8)
  vi.advanceTimersByTime(220)
  expect(gate.poll('speed')).toBeNull()
})

it('requires a new release after every resume and emits only normalized controls', () => {
  const { gate, emit, d } = fixture()
  expect(gate.poll('jump')).toBeNull()
  expect(gate.resume()).toBe(true)
  emit(0.8)
  expect(gate.poll('jump')).toBeUndefined()
  emit(0)
  expect(gate.poll('jump')).toBeUndefined()
  emit(0.8)
  expect(gate.poll('jump')).toBeUndefined()
  for (let i = 0; i < 4; i++) {
    emit(0)
    expect(gate.poll('jump')).toBeUndefined()
  }
  emit(0.8)
  expect(gate.poll('jump')).toEqual({ command: 'jump', payload: { strength: 0.8 } })
  expect(gate.poll('jump')).toBeUndefined()
  emit(0.5)
  expect(gate.poll('speed')).toEqual({ command: 'inputs', payload: { speed: 0.5 } })
  d.streaming = false
  expect(gate.poll('jump')).toBeNull()
  d.streaming = true
  emit(0.8)
  expect(gate.poll('jump')).toBeNull()
  expect(gate.resume()).toBe(true)
  emit(0.8)
  expect(gate.poll('jump')).toBeUndefined()
})
it('rejects missing, synthetic, malformed or mismatched profiles and sample provenance', () => {
  const { gate, t, profile } = fixture()
  expect(gate.resume()).toBe(true)
  vi.spyOn(runtime.spikerBit, 'getCalibration').mockReturnValueOnce(null)
  expect(gate.poll('speed')).toBeNull()
  profile.isSimulated = true
  expect(gate.resume()).toBe(false)
  profile.isSimulated = false
  profile.activeMean = 100
  expect(gate.resume()).toBe(false)
  profile.activeMean = 500
  t.calibration.emg = { ...profile }
  expect(gate.resume()).toBe(false)
  t.calibration.emg = profile
  t.emg.sample = { ...t.emg.sample! }
  expect(gate.resume()).toBe(false)
})
it('blocks standard builds, OPEN boards, arming, poor signal and STOP', () => {
  const { gate, d, t } = fixture()
  vi.stubEnv('VITE_INSTRUCTOR_EMG', '0')
  expect(gate.resume()).toBe(false)
  vi.stubEnv('VITE_INSTRUCTOR_EMG', '1')
  d.handshake.deviceId = 'NL-SB-EMG-OPEN'
  expect(gate.resume()).toBe(false)
  d.handshake.deviceId = 'NL-SB-EMG'
  d.fwArmed = true
  expect(gate.resume()).toBe(false)
  d.fwArmed = false
  t.streamFreshness.emg = false
  expect(gate.resume()).toBe(false)
  t.streamFreshness.emg = true
  expect(gate.resume()).toBe(true)
  vi.spyOn(safetyManager, 'getSnapshot').mockReturnValue({ ...safetyManager.getSnapshot(), stopLatch: true })
  expect(gate.poll('speed')).toBeNull()
})
it('latches unavailable across dropout and recovery', () => {
  const { gate, emit } = fixture()
  expect(gate.resume()).toBe(true)
  vi.advanceTimersByTime(leaseMs + 1)
  expect(gate.poll('speed')).toBeNull()
  emit(0.5)
  expect(gate.poll('speed')).toBeNull()
  expect(gate.resume()).toBe(true)
  vi.advanceTimersByTime(leaseMs)
  emit(0.5)
  expect(gate.poll('speed')).toBeNull()
})
