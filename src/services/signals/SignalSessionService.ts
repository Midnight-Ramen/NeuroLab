import type {
  CalibrationProfile,
  EEGSample,
  EMGSample,
  FrequencyBandPower,
  SignalQualityReport,
} from '@/common/types/signal.types'
import type { SafetySnapshot } from '@/common/types/safety.types'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { safetyManager } from '@/services/safety/SafetyManager'
import { calibrationStore } from './SignalProcessing'
import { SIGNAL_MAX_AGE_MS } from './SignalProvider'

export type SignalStreamSourceKind = 'idle' | 'synthetic' | 'playback' | 'hardware'

export interface SignalTelemetrySnapshot {
  sourceKind: SignalStreamSourceKind
  isSimulated: boolean
  quality: SignalQualityReport
  calibration: {
    eeg: CalibrationProfile | null
    emg: CalibrationProfile | null
  }
  eeg: EEGSample | null
  bands: FrequencyBandPower[]
  peakFreqHz: number
  emg: {
    sample: EMGSample | null
    calibratedActivation: number
    thresholdActive: boolean
    thresholdJustTriggered: boolean
    thresholdEventCount: number
  }
  safety: SafetySnapshot
}

export interface PublishTelemetryInput {
  sourceKind: SignalStreamSourceKind
  isSimulated: boolean
  quality: Omit<SignalQualityReport, 'freshnessAgeMs' | 'isFresh'>
  eeg?: EEGSample | null
  bands?: FrequencyBandPower[]
  peakFreqHz?: number
  emg?: EMGSample | null
}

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

const DEFAULT_BANDS: FrequencyBandPower[] = [
  { band: 'delta', power: 0, powerDb: -60, absolutePowerUv2: 0 },
  { band: 'theta', power: 0, powerDb: -60, absolutePowerUv2: 0 },
  { band: 'alpha', power: 0, powerDb: -60, absolutePowerUv2: 0 },
  { band: 'beta', power: 0, powerDb: -60, absolutePowerUv2: 0 },
  { band: 'gamma', power: 0, powerDb: -60, absolutePowerUv2: 0 },
]

function buildDefaultTelemetry(): SignalTelemetrySnapshot {
  return {
    sourceKind: 'idle',
    isSimulated: true,
    quality: DEFAULT_REPORT,
    calibration: calibrationStore.getSnapshot(),
    eeg: null,
    bands: DEFAULT_BANDS,
    peakFreqHz: 0,
    emg: {
      sample: null,
      calibratedActivation: 0,
      thresholdActive: false,
      thresholdJustTriggered: false,
      thresholdEventCount: 0,
    },
    safety: safetyManager.getSnapshot(),
  }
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
 * Headless runtime hub publishing calibrated EEG/EMG telemetry, threshold rising-edge
 * events, freshness watchdog state, calibration snapshots, and SafetyManager state so any
 * future consumer (Game Studio Phase 2A / NeuroJump, Blockly Phase 3) remains UI-independent.
 */
class SignalSessionService {
  private report: SignalQualityReport = DEFAULT_REPORT
  private telemetry: SignalTelemetrySnapshot = buildDefaultTelemetry()
  private qualityListeners = new Set<SessionListener>()
  private telemetryListeners = new Set<SessionListener>()
  private wasFresh = true
  private prevThresholdActive = false
  private thresholdEventCount = 0

  constructor() {
    calibrationStore.subscribe(() => {
      this.telemetry = {
        ...this.telemetry,
        calibration: calibrationStore.getSnapshot(),
      }
      this.notifyTelemetry()
    })
    safetyManager.subscribe(() => {
      this.telemetry = {
        ...this.telemetry,
        safety: safetyManager.getSnapshot(),
      }
      this.notifyTelemetry()
    })
  }

  getSnapshot = (): SignalQualityReport => {
    return this.report
  }

  getTelemetry = (): SignalTelemetrySnapshot => {
    return this.telemetry
  }

  getCalibrationState(): { eeg: CalibrationProfile | null; emg: CalibrationProfile | null } {
    return calibrationStore.getSnapshot()
  }

  getSafetySnapshot(): SafetySnapshot {
    return safetyManager.getSnapshot()
  }

  subscribe = (listener: SessionListener): () => void => {
    this.qualityListeners.add(listener)
    return () => {
      this.qualityListeners.delete(listener)
    }
  }

  subscribeTelemetry = (listener: SessionListener): () => void => {
    this.telemetryListeners.add(listener)
    return () => {
      this.telemetryListeners.delete(listener)
    }
  }

  /** Backward-compatible quality-only update helper. */
  updateReport(
    next: Omit<SignalQualityReport, 'freshnessAgeMs' | 'isFresh'>,
    nowMs = Date.now(),
  ): SignalQualityReport {
    return this.publishTelemetry(
      {
        sourceKind: next.lastSampleTimestamp !== null ? 'synthetic' : 'idle',
        isSimulated: true,
        quality: next,
      },
      nowMs,
    ).quality
  }

  /** Publishes unified calibrated telemetry and updates SafetyManager freshness atomically. */
  publishTelemetry(input: PublishTelemetryInput, nowMs = Date.now()): SignalTelemetrySnapshot {
    const { isFresh, ageMs } = evaluateSignalFreshness(
      input.quality.lastSampleTimestamp,
      nowMs,
      input.quality.dropoutActive,
    )

    const effectiveFresh =
      input.quality.dropoutActive ||
      (input.quality.lastSampleTimestamp !== null && ageMs !== null && ageMs > SIGNAL_MAX_AGE_MS)
        ? false
        : isFresh

    this.report = {
      ...input.quality,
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

    const emgSample = input.emg === undefined ? this.telemetry.emg.sample : input.emg
    const currentThresh = Boolean(emgSample?.thresholdActive) && effectiveFresh
    const justTriggered = !this.prevThresholdActive && currentThresh
    if (justTriggered) {
      this.thresholdEventCount += 1
    }
    this.prevThresholdActive = currentThresh

    this.telemetry = {
      sourceKind: input.sourceKind,
      isSimulated: input.isSimulated,
      quality: this.report,
      calibration: calibrationStore.getSnapshot(),
      eeg: input.eeg === undefined ? this.telemetry.eeg : input.eeg,
      bands: input.bands ?? this.telemetry.bands,
      peakFreqHz: input.peakFreqHz ?? this.telemetry.peakFreqHz,
      emg: {
        sample: emgSample,
        calibratedActivation: effectiveFresh ? (emgSample?.normalizedActivation ?? 0) : 0,
        thresholdActive: currentThresh,
        thresholdJustTriggered: justTriggered,
        thresholdEventCount: this.thresholdEventCount,
      },
      safety: safetyManager.getSnapshot(),
    }

    this.notifyQuality()
    this.notifyTelemetry()
    return this.telemetry
  }

  /** Restores neutral non-stale state when streams are torn down or tests reset. */
  resetToIdle(): void {
    this.wasFresh = true
    this.prevThresholdActive = false
    this.thresholdEventCount = 0
    this.report = DEFAULT_REPORT
    safetyManager.setSignalFreshness(true)
    this.telemetry = buildDefaultTelemetry()
    this.notifyQuality()
    this.notifyTelemetry()
  }

  private notifyQuality(): void {
    for (const listener of this.qualityListeners) {
      listener()
    }
  }

  private notifyTelemetry(): void {
    for (const listener of this.telemetryListeners) {
      listener()
    }
  }
}

export const signalSessionService = new SignalSessionService()

// FUTURE: Phase 2A — Universal GameInputBridge consuming signalSessionService telemetry without UI imports
// FUTURE: Phase 3 — Blockly RuleEngine consuming signalSessionService telemetry & EMG threshold events
