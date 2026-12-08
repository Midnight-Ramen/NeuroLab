import type {
  SafetyEvent,
  SafetyEventReason,
  SafetySnapshot,
  SafetyState,
} from '@/common/types/safety.types'

const MAX_SAFETY_EVENTS = 50

type SafetyListener = (snapshot: SafetySnapshot) => void

/**
 * Singleton safety manager governing physical and virtual output permissions.
 *
 * Invariants:
 * - Boots in 'safe' state (physical outputs disabled by default).
 * - STOP sets a persistent one-way latch until explicit user reset().
 * - Connection recovery never automatically rearms outputs.
 * - Stale or disconnected signals inhibit physical output commands.
 */
class SafetyManager {
  private safetyState: SafetyState = 'safe'
  private stopLatch = false
  private signalFresh = true
  private events: SafetyEvent[] = []
  private listeners = new Set<SafetyListener>()
  private cachedSnapshot: SafetySnapshot | null = null

  getSnapshot(): SafetySnapshot {
    if (!this.cachedSnapshot) {
      this.cachedSnapshot = {
        safetyState: this.safetyState,
        stopLatch: this.stopLatch,
        signalFresh: this.signalFresh,
        isArmed: this.safetyState === 'armed',
        isStopped: this.safetyState === 'stopped',
        isOutputPermitted:
          this.safetyState === 'armed' && !this.stopLatch && this.signalFresh,
        events: this.events,
      }
    }
    return this.cachedSnapshot
  }

  subscribe(listener: SafetyListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private recordEvent(reason: SafetyEventReason, detail?: string): void {
    const entry: SafetyEvent = {
      id: `saf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      reason,
      detail,
    }
    this.events = [entry, ...this.events].slice(0, MAX_SAFETY_EVENTS)
  }

  private notify(): void {
    this.cachedSnapshot = null
    const snapshot = this.getSnapshot()
    for (const listener of this.listeners) {
      listener(snapshot)
    }
  }

  /** Activate STOP latch — inhibits all outputs until explicit user reset(). */
  emergencyStop(detail = 'User activated emergency STOP'): void {
    this.stopLatch = true
    this.safetyState = 'stopped'
    this.recordEvent('emergency-stop', detail)
    this.notify()
  }

  /** Attempt to arm outputs. Blocked if STOP latch is active or signal is stale. */
  arm(): boolean {
    if (this.stopLatch) {
      this.recordEvent('manual-arm', 'Arm rejected: STOP latch is active')
      this.notify()
      return false
    }
    if (!this.signalFresh) {
      this.recordEvent('signal-stale', 'Arm rejected: signal is stale or invalid')
      this.notify()
      return false
    }
    this.safetyState = 'armed'
    this.recordEvent('manual-arm', 'Outputs manually armed by user')
    this.notify()
    return true
  }

  /** Explicitly reset STOP latch back to 'safe' (inactive) state. Never automatic. */
  reset(): void {
    this.stopLatch = false
    this.safetyState = 'safe'
    this.recordEvent('manual-reset', 'Safety state manually reset to safe (inactive)')
    this.notify()
  }

  /** Manually disarm active outputs back to 'safe' without engaging STOP latch. */
  disarm(detail = 'Outputs manually disarmed by user'): void {
    if (this.stopLatch || this.safetyState !== 'armed') return
    this.safetyState = 'safe'
    this.recordEvent('manual-reset', detail)
    this.notify()
  }

  /** Update signal freshness; stale signals disarm active outputs automatically. */
  setSignalFreshness(fresh: boolean): void {
    if (this.signalFresh === fresh) return
    this.signalFresh = fresh
    if (!fresh && this.safetyState === 'armed') {
      this.safetyState = 'safe'
      this.recordEvent('signal-stale', 'Armed outputs inhibited due to stale signal')
    }
    this.notify()
  }

  /**
   * Handle device disconnect/reconnect lifecycle.
   * Connection recovery NEVER automatically rearms physical movement.
   */
  handleDeviceDisconnected(deviceName: string): void {
    if (this.safetyState === 'armed') {
      this.safetyState = 'safe'
    }
    this.recordEvent('device-disconnected', `${deviceName} disconnected; outputs disabled`)
    this.notify()
  }

  isOutputPermitted(): boolean {
    return this.safetyState === 'armed' && !this.stopLatch && this.signalFresh
  }

  /** Reset internal state cleanly for deterministic unit tests. */
  resetForTests(): void {
    this.safetyState = 'safe'
    this.stopLatch = false
    this.signalFresh = true
    this.events = []
    this.notify()
  }
}

export const safetyManager = new SafetyManager()
