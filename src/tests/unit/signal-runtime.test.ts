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
