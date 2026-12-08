import type { SignalQualityReport } from '@/common/types/signal.types'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { safetyManager } from '@/services/safety/SafetyManager'
import { SIGNAL_MAX_AGE_MS } from './SignalProvider'

const DEFAULT_REPORT: SignalQualityReport = {
  overall: 'good',
  channels: [],
  artifactMode: 'none',
  artifactScore: 0,
  dropoutActive: false,
  lastSampleTimestamp: null,
  freshnessAgeMs: null,
  isFresh: true,
}

type SessionListener = () => void

/** Pure freshness calculation against SIGNAL_MAX_AGE_MS (750 ms). */
export function evaluateSignalFreshness(
  lastSampleTimestampMs: number | null,
  nowMs: number,
  dropoutActive: boolean,
): { isFresh: boolean; ageMs: number | null } {
  if (lastSampleTimestampMs === null) {
    return { isFresh: !dropoutActive, ageMs: null }
  }
  const ageMs = Math.max(0, nowMs - lastSampleTimestampMs)
  return {
    isFresh: !dropoutActive && ageMs <= SIGNAL_MAX_AGE_MS,
    ageMs,
  }
}

/**
 * Coordinates signal freshness watchdog updates into the singleton SafetyManager
 * and notifies Signal Lab / shell status subscribers without coupling features directly.
 */
class SignalSessionService {
  private report: SignalQualityReport = DEFAULT_REPORT
  private listeners = new Set<SessionListener>()
  private wasFresh = true

  getSnapshot = (): SignalQualityReport => {
    return this.report
  }

  subscribe = (listener: SessionListener): () => void => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  updateReport(next: Omit<SignalQualityReport, 'freshnessAgeMs' | 'isFresh'>, nowMs = Date.now()): SignalQualityReport {
    const { isFresh, ageMs } = evaluateSignalFreshness(
      next.lastSampleTimestamp,
      nowMs,
      next.dropoutActive,
    )

    // Only treat aged timestamps (> 750 ms) or explicit dropout as stale when a stream was active
    const effectiveFresh =
      next.dropoutActive || (next.lastSampleTimestamp !== null && ageMs !== null && ageMs > SIGNAL_MAX_AGE_MS)
        ? false
        : isFresh

    this.report = {
      ...next,
      freshnessAgeMs: ageMs,
      isFresh: effectiveFresh,
    }

    if (effectiveFresh !== this.wasFresh) {
      this.wasFresh = effectiveFresh
      safetyManager.setSignalFreshness(effectiveFresh)
      diagnosticsService.log(
        'signal',
        effectiveFresh ? 'Signal stream fresh' : 'Signal stale / dropout',
        effectiveFresh
          ? 'Valid frames resumed; physical outputs remain disarmed until explicit user arm.'
          : `No valid sample within ${SIGNAL_MAX_AGE_MS} ms — SafetyManager inhibited outputs.`,
        effectiveFresh ? 'info' : 'warn',
      )
    } else {
      safetyManager.setSignalFreshness(effectiveFresh)
    }

    this.notify()
    return this.report
  }

  /** Restores neutral non-stale state when Signal Lab stream is not running or tests reset. */
  resetToIdle(): void {
    this.wasFresh = true
    this.report = DEFAULT_REPORT
    safetyManager.setSignalFreshness(true)
    this.notify()
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener()
    }
  }
}

export const signalSessionService = new SignalSessionService()
