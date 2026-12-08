import { describe, it, expect, beforeEach } from 'vitest'
import { safetyManager } from '@/services/safety/SafetyManager'
import { signalSessionService } from '@/services/signals/SignalSessionService'

describe('SafetyManager Singleton', () => {
  beforeEach(() => {
    safetyManager.resetForTests()
    const now = Date.now()
    signalSessionService.publishTelemetry({
      sourceKind: 'synthetic', isSimulated: true,
      quality: { overall: 'good', channels: [], artifactMode: 'none', artifactScore: 0, dropoutActive: false, lastSampleTimestamp: now },
      emg: { timestamp: now, raw: 0, musclePower: 0, normalizedActivation: 0, thresholdActive: false },
    })
  })

  it('boots in a safe, inactive state with outputs disabled by default', () => {
    const snap = safetyManager.getSnapshot()
    expect(snap.safetyState).toBe('safe')
    expect(snap.stopLatch).toBe(false)
    expect(snap.isOutputPermitted).toBe(false)
    expect(safetyManager.isOutputPermitted()).toBe(false)
  })

  it('requires explicit manual arming before permitting outputs', () => {
    expect(safetyManager.arm()).toBe(true)
    expect(safetyManager.getSnapshot().safetyState).toBe('armed')
    expect(safetyManager.isOutputPermitted()).toBe(true)
  })

  it('latches STOP on emergencyStop and blocks arming until explicit reset', () => {
    safetyManager.arm()
    safetyManager.emergencyStop('Test emergency stop')
    const snap = safetyManager.getSnapshot()
    expect(snap.safetyState).toBe('stopped')
    expect(snap.stopLatch).toBe(true)
    expect(snap.isOutputPermitted).toBe(false)

    // Cannot arm while STOP latch is active
    expect(safetyManager.arm()).toBe(false)
    expect(safetyManager.getSnapshot().safetyState).toBe('stopped')
  })

  it('only permits arming again after explicit manual reset', () => {
    safetyManager.emergencyStop()
    expect(safetyManager.arm()).toBe(false)
    safetyManager.reset()
    expect(safetyManager.getSnapshot().safetyState).toBe('safe')
    expect(safetyManager.getSnapshot().stopLatch).toBe(false)
    expect(safetyManager.isOutputPermitted()).toBe(false)
    expect(safetyManager.arm()).toBe(true)
    expect(safetyManager.isOutputPermitted()).toBe(true)
  })

  it('inhibits armed outputs when signals become stale', () => {
    safetyManager.arm()
    expect(safetyManager.isOutputPermitted()).toBe(true)
    safetyManager.setSignalFreshness(false)
    expect(safetyManager.getSnapshot().safetyState).toBe('safe')
    expect(safetyManager.isOutputPermitted()).toBe(false)
    expect(safetyManager.arm()).toBe(false)
  })

  it('disarms on device disconnect and never automatically rearms', () => {
    safetyManager.arm()
    safetyManager.handleDeviceDisconnected('Finch 2')
    expect(safetyManager.getSnapshot().safetyState).toBe('safe')
    expect(safetyManager.isOutputPermitted()).toBe(false)
  })
})
