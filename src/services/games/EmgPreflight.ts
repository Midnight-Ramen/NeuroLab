import { safetyManager } from '../safety/SafetyManager'
import { isValidCalibrationProfile } from '../signals/SignalProcessing'
import { signalRuntime } from '../signals/SignalRuntime'
import { signalSessionService, evaluateSignalFreshness } from '../signals/SignalSessionService'
import { instructorEmgEnabled } from '../signals/SpikerBitProtocol'
import { leaseMs, unit } from './protocol'

// Read the existing session only; never connect, arm, write or record here.
function readInput() {
  if (
    !instructorEmgEnabled() ||
    !signalRuntime.streaming ||
    signalRuntime.playback ||
    signalRuntime.getEegSource() !== 'synthetic' ||
    signalRuntime.recorder.isRecording() ||
    signalRuntime.getEmgSource() !== 'spikerbit'
  )
    return null
  const board = signalRuntime.spikerBit
  const d = board.getDiagnostics()
  const t = signalSessionService.getTelemetry()
  const safety = safetyManager.getSnapshot()
  if (
    safety.stopLatch ||
    safety.isStopped ||
    safety.isArmed ||
    t.safety.stopLatch ||
    t.safety.isArmed ||
    d.fwStopped ||
    d.fwArmed ||
    d.connectionState !== 'connected' ||
    !d.streaming ||
    d.clock !== 'advancing' ||
    d.compatibility !== 'compatible' ||
    d.handshake?.variant !== 'emg' ||
    d.handshake.deviceId !== 'NL-SB-EMG'
  )
    return null

  const profile = board.getCalibration()
  const sample = board.getLatestEMG()
  const now = Date.now()
  // Identity, not just a matching timestamp: exclude replay and the previous calibration.
  if (
    t.sourceKind !== 'hardware' ||
    t.isSimulated !== false ||
    !t.streamFreshness.emg ||
    !['good', 'fair'].includes(t.streamQuality.emg) ||
    !board.isFresh(now) ||
    !profile ||
    profile !== t.calibration.emg ||
    profile.isSimulated !== false ||
    !isValidCalibrationProfile(profile, 'emg') ||
    !sample ||
    sample !== t.emg.sample ||
    !evaluateSignalFreshness(sample.timestamp, now, t.quality.dropoutActive).isFresh ||
    !unit(sample.normalizedActivation) ||
    sample.normalizedActivation !== t.emg.calibratedActivation ||
    sample.thresholdActive !== t.emg.thresholdActive
  )
    return null

  const { thresholdNormalized: high, releaseThresholdNormalized: low } = board.getConfig()
  if (!unit(low) || !unit(high) || low >= high) return null
  return { profile, sample, high, low }
}

export const liveGameEnabled = () => instructorEmgEnabled() && import.meta.env.VITE_GAME03 === '1'
export const liveGameValue = () => liveGameEnabled() ? readInput()?.sample.normalizedActivation ?? null : null

export class EmgPreflight {
  constructor(private interrupted?: () => void) {}
  private interrupt() { this.pause(); this.interrupted?.() }
  private baseline: Omit<NonNullable<ReturnType<typeof readInput>>, 'sample'> | null = null
  private released = false
  private releaseSince: number | null = null
  private last = 0
  private lastPoll = 0
  private detach?: () => void

  pause() {
    this.detach?.()
    this.detach = undefined
    this.baseline = null
    this.releaseSince = null
    this.released = false
  }

  // Only an explicit operator action may establish a new baseline.
  resume() {
    this.pause()
    const input = readInput()
    if (!input) return false
    this.baseline = { profile: input.profile, low: input.low, high: input.high }
    this.last = input.sample.timestamp
    this.lastPoll = performance.now()
    const board = signalRuntime.spikerBit
    const offBoard = board.subscribeDiagnostics(() => {
      const d = board.getDiagnostics()
      if (!d.streaming || d.clock !== 'advancing' || d.connectionState !== 'connected' ||
          d.fwStopped || d.fwArmed || board.getCalibration() !== this.baseline?.profile) this.interrupt()
    })
    const offSafety = safetyManager.subscribe(s => {
      if (s.stopLatch || s.isStopped || s.isArmed) this.interrupt()
    })
    this.detach = () => { offBoard(); offSafety() }
    return true
  }

  // null means unavailable (pause); undefined means valid but no new command.
  poll(action: 'speed' | 'jump') {
    const prior = this.baseline
    const now = performance.now()
    if (!prior) return null
    const input = readInput()
    if (
      !input ||
      now - this.lastPoll >= leaseMs ||
      prior.profile !== input.profile ||
      prior.high !== input.high ||
      prior.low !== input.low ||
      input.sample.timestamp < this.last ||
      input.sample.timestamp - this.last >= leaseMs
    ) {
      this.pause()
      return null
    }
    this.lastPoll = now
    if (input.sample.timestamp === this.last) return
    this.last = input.sample.timestamp
    const value = input.sample.normalizedActivation
    if (action === 'speed') {
      this.released = false
      return { command: 'inputs', payload: { speed: value } } as const
    }
    // The board provider owns hysteresis. Require a post-resume release before an edge.
    if (!input.sample.thresholdActive && value <= input.low) {
      this.releaseSince ??= this.last
      if (this.last - this.releaseSince >= 100) this.released = true
    } else this.releaseSince = null
    if (this.released && input.sample.thresholdActive) {
      this.released = false
      return { command: 'jump', payload: { strength: value } } as const
    }
  }
}
