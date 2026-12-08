import { expect, it } from 'vitest'
import { ThresholdHysteresis } from '@/services/signals/ThresholdHysteresis'
import { signalSessionService } from '@/services/signals/SignalSessionService'
import { safetyManager } from '@/services/safety/SafetyManager'

it('honors configurable rising/release thresholds and resets only below release', () => {
  const latch = new ThresholdHysteresis()
  expect([0.59, 0.6, 0.59, 0.45, 0.39, 0.6].map(v => latch.update(v, 0.6, 0.4)))
    .toEqual([false, true, true, true, false, true])
  expect(() => latch.update(0.6, 0.3, 0.4)).toThrow()
  expect(latch.update(NaN, 0.6, 0.4)).toBe(false)
})

it('retains event identity on STOP notifications and uses a new session identity after teardown', () => {
  signalSessionService.resetToIdle()
  const publish = () => signalSessionService.publishTelemetry({ sourceKind: 'synthetic', isSimulated: true,
    quality: { overall: 'good', channels: [], artifactMode: 'none', artifactScore: 0, dropoutActive: false, lastSampleTimestamp: Date.now() },
    emg: { timestamp: Date.now(), raw: 2, musclePower: 700, normalizedActivation: 0.7, thresholdActive: true },
  })
  const first = publish().emg.thresholdEventId
  expect(first).not.toBeNull()
  safetyManager.emergencyStop()
  expect(signalSessionService.getTelemetry().emg.thresholdJustTriggered).toBe(false)
  expect(signalSessionService.getTelemetry().emg.thresholdEventId).toBe(first)
  signalSessionService.resetToIdle()
  expect(publish().emg.thresholdEventId).not.toBe(first)
  signalSessionService.resetToIdle()
  safetyManager.resetForTests()
})
