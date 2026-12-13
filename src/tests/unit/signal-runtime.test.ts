import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { signalSessionService } from '@/services/signals/SignalSessionService'
import { safetyManager } from '@/services/safety/SafetyManager'

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  safetyManager.resetForTests()
  signalRuntime.stop()
  signalRuntime.exitPlayback()
  signalRuntime.setStreaming(true)
  signalRuntime.setMode('combined')
})
afterEach(() => { signalRuntime.stop(); vi.clearAllTimers(); vi.useRealTimers() })

it('boots missing, recovers without rearming, pauses immediately and owns one loop per provider', () => {
  expect(safetyManager.arm()).toBe(false)
  let frames = 0
  const unsubscribe = signalRuntime.emg.subscribe(() => frames++)
  signalRuntime.start(); signalRuntime.start()
  vi.advanceTimersByTime(200)
  expect(frames).toBe(5)
  expect(signalSessionService.getTelemetry().quality.isFresh).toBe(true)
  expect(safetyManager.arm()).toBe(true)
  signalRuntime.setStreaming(false)
  expect(safetyManager.isOutputPermitted()).toBe(false)
  signalRuntime.setStreaming(true)
  vi.advanceTimersByTime(40)
  expect(safetyManager.getSnapshot().isArmed).toBe(false)
  unsubscribe()
  signalRuntime.stop()
  const count = frames
  vi.advanceTimersByTime(2000)
  expect(frames).toBe(count)
})

it('expires EMG independently while EEG continues and requires manual recovery arm', async () => {
  signalRuntime.start()
  vi.advanceTimersByTime(80)
  expect(safetyManager.arm()).toBe(true)
  await signalRuntime.emg.stop()
  vi.advanceTimersByTime(1000)
  const snapshot = signalSessionService.getTelemetry()
  expect(snapshot.streamFreshness).toEqual({ eeg: true, emg: false })
  expect(snapshot.quality.isFresh).toBe(false)
  expect(snapshot.emg.calibratedActivation).toBe(0)
  expect(safetyManager.arm()).toBe(false)
  await signalRuntime.emg.start()
  vi.advanceTimersByTime(40)
  expect(safetyManager.getSnapshot().isArmed).toBe(false)
  expect(safetyManager.arm()).toBe(true)
})

it('checks age at output authorization even before a delayed watchdog executes', () => {
  signalRuntime.start()
  vi.advanceTimersByTime(40)
  expect(safetyManager.arm()).toBe(true)
  vi.setSystemTime(Date.now() + 5000)
  expect(safetyManager.isOutputPermitted()).toBe(false)
  expect(safetyManager.arm()).toBe(false)
})

it('retains required dropout independently of the latest healthy provider and recomputes on selection', () => {
  signalRuntime.eeg.updateConfig({ artifactMode: 'dropout' })
  try {
    signalRuntime.start()
    vi.advanceTimersByTime(240)
    expect(signalSessionService.getSnapshot()).toMatchObject({dropoutActive:true,artifactMode:'dropout'})
    signalRuntime.setMode('emg')
    expect(signalSessionService.getSnapshot()).toMatchObject({dropoutActive:false,artifactMode:'none'})
    signalRuntime.setMode('combined')
    expect(signalSessionService.getSnapshot().dropoutActive).toBe(true)
  } finally { signalRuntime.eeg.updateConfig({artifactMode:'none'}) }
})

it('retains poor EEG contact when good EMG frames continue and preserves eight EEG contact indicators', () => {
  signalRuntime.eeg.updateConfig({ artifactMode: 'loose-contact' })
  signalRuntime.emg.updateConfig({ artifactMode: 'none' })
  signalRuntime.start()
  vi.advanceTimersByTime(200)
  const snapshot = signalSessionService.getTelemetry()
  expect(snapshot.streamQuality.eeg).toBe('poor')
  expect(snapshot.streamFreshness.eeg).toBe(false)
  expect(snapshot.streamFreshness.emg).toBe(true)
  expect(snapshot.quality.overall).toBe('poor')
  expect(snapshot.quality.channels).toHaveLength(8)
  expect(safetyManager.arm()).toBe(false)
  signalRuntime.eeg.updateConfig({ artifactMode: 'none' })
})

it('keeps acquisition timestamps ordered and full-rate through a delayed timer followed by catch-up', () => {
  const eegTimes: number[] = [], emgTimes: number[] = []
  const unsubEEG = signalRuntime.eeg.subscribe(frame => eegTimes.push(...(frame.eegSamples ?? []).map(sample => sample.timestamp)))
  const unsubEMG = signalRuntime.emg.subscribe(frame => emgTimes.push(...(frame.emgSamples ?? []).map(sample => sample.timestamp)))
  signalRuntime.start()
  vi.advanceTimersByTime(40)
  // Clock advances while the timer queue is delayed, then returns to its usual cadence.
  vi.setSystemTime(Date.now() + 25)
  vi.advanceTimersByTime(40)
  vi.advanceTimersByTime(40)
  for (const times of [eegTimes, emgTimes]) expect(times.every((time, i) => !i || time > times[i - 1]!)).toBe(true)
  expect(eegTimes).toHaveLength(36)
  expect(emgTimes).toHaveLength(72)
  unsubEEG(); unsubEMG()
})

it('keeps buffers bounded over a minute of headless Combined acquisition with subscriber churn', () => {
  signalRuntime.start()
  for (let i = 0; i < 60; i++) {
    const unsubscribe = signalSessionService.subscribeTelemetry(() => {})
    vi.advanceTimersByTime(1000)
    unsubscribe()
  }
  expect(signalRuntime.eeg.getChannelBuffer(0)?.length).toBe(1024)
  expect(signalRuntime.emg.getRawBuffer().length).toBe(1000)
  expect(signalSessionService.getTelemetry().quality.isFresh).toBe(true)
})
