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
import { providerRegistry } from './ProviderRegistry'

export type SignalStreamSourceKind = 'idle' | 'synthetic' | 'playback' | 'hardware'

export interface SignalTelemetrySnapshot {
  readonly contractVersion: 1
  readonly sessionId: string
  streamFreshness: { eeg: boolean; emg: boolean }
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
    thresholdEventId: string | null
  }
  safety: SafetySnapshot
}

export interface PublishTelemetryInput {
  requiredStreams?: ('eeg' | 'emg')[]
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
  isFresh: false,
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
    contractVersion: 1,
    sessionId: crypto.randomUUID(),
    streamFreshness: { eeg: false, emg: false },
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
      thresholdEventId: null,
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
  if (lastSampleTimestampMs === null || !Number.isFinite(lastSampleTimestampMs) || !Number.isFinite(nowMs)) {
    return { isFresh: false, ageMs: null }
  }
  const ageMs = Math.max(0, nowMs - lastSampleTimestampMs)
  return {
    isFresh: !dropoutActive && lastSampleTimestampMs <= nowMs && ageMs <= SIGNAL_MAX_AGE_MS,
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
  private prevThresholdActive = false
  private thresholdEventCount = 0
  private input: PublishTelemetryInput | null = null
  private watchdog: ReturnType<typeof setTimeout> | null = null
  private publishing = false
  private requiredStreams: ('eeg' | 'emg')[] = ['eeg']

  setRequiredStreams(streams: ('eeg' | 'emg')[]): void {
    this.requiredStreams = [...streams]
    if (this.input) this.publishTelemetry({ ...this.input, requiredStreams: streams })
  }

  constructor() {
    safetyManager.setFreshnessCheck(() => this.currentFreshness(Date.now()).isFresh)
    providerRegistry.subscribe((provider, frame) => {
      const hasEEG = provider.kind !== 'emg'
      const hasEMG = provider.kind !== 'eeg'
      const eeg = hasEEG ? frame?.eeg ?? null : this.telemetry.eeg
      const emg = hasEMG ? frame?.emg ?? null : this.telemetry.emg.sample
      this.publishTelemetry({
        sourceKind: frame ? (provider.id.startsWith('playback:') ? 'playback' : provider.isSimulated ? 'synthetic' : 'hardware') : 'idle',
        isSimulated: provider.isSimulated,
        requiredStreams: this.requiredStreams,
        eeg, emg,
        bands: frame?.bands,
        peakFreqHz: frame?.bandResult?.peakFreqHz,
        quality: {
          overall: frame?.quality ?? 'no-contact',
          channels: provider.getChannelQuality(),
          artifactMode: frame?.artifactMode ?? 'none',
          artifactScore: frame?.artifactScore ?? 0,
          dropoutActive: frame?.artifactMode === 'dropout',
          lastSampleTimestamp: frame ? frame.timestamp : null,
        },
      })
    })
    calibrationStore.subscribe(() => {
      this.telemetry = {
        ...this.telemetry,
        calibration: calibrationStore.getSnapshot(),
        emg: { ...this.telemetry.emg, thresholdJustTriggered: false },
      }
      this.notifyTelemetry()
    })
    safetyManager.subscribe(() => {
      if (this.publishing) return
      this.telemetry = {
        ...this.telemetry,
        safety: safetyManager.getSnapshot(),
        emg: { ...this.telemetry.emg, thresholdJustTriggered: false },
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
    this.input = {
      ...input,
      eeg: input.eeg === undefined ? this.telemetry.eeg : input.eeg,
      emg: input.emg === undefined ? this.telemetry.emg.sample : input.emg,
      requiredStreams: input.requiredStreams ?? (input.eeg !== undefined && input.emg !== undefined ? ['eeg', 'emg'] : input.emg !== undefined ? ['emg'] : ['eeg']),
    }
    const { isFresh: effectiveFresh, ageMs, eegFresh, emgFresh } = this.currentFreshness(nowMs)

    this.report = {
      ...input.quality,
      freshnessAgeMs: ageMs,
      isFresh: effectiveFresh,
    }

    if (effectiveFresh !== this.telemetry.quality.isFresh) {
      diagnosticsService.log(
        'signal',
        effectiveFresh ? 'Signal stream fresh' : 'Signal stale / dropout',
        effectiveFresh
          ? 'Valid frames resumed; physical outputs remain disarmed until explicit user arm.'
          : `No valid sample within ${SIGNAL_MAX_AGE_MS} ms — SafetyManager inhibited outputs.`,
        effectiveFresh ? 'info' : 'warn',
      )
    }
    this.publishing = true
    safetyManager.setSignalFreshness(effectiveFresh)
    this.publishing = false

    const emgSample = input.emg === undefined ? this.telemetry.emg.sample : input.emg
    const currentThresh = Boolean(emgSample?.thresholdActive) && emgFresh
    const justTriggered = !this.prevThresholdActive && currentThresh
    if (justTriggered) {
      this.thresholdEventCount += 1
    }
    this.prevThresholdActive = currentThresh

    this.telemetry = {
      contractVersion: 1,
      sessionId: this.telemetry.sessionId,
      streamFreshness: { eeg: eegFresh, emg: emgFresh },
      sourceKind: input.sourceKind,
      isSimulated: input.isSimulated,
      quality: this.report,
      calibration: calibrationStore.getSnapshot(),
      eeg: input.eeg === undefined ? this.telemetry.eeg : input.eeg,
      bands: input.bands ?? this.telemetry.bands,
      peakFreqHz: input.peakFreqHz ?? this.telemetry.peakFreqHz,
      emg: {
        sample: emgSample,
        calibratedActivation: emgFresh ? (emgSample?.normalizedActivation ?? 0) : 0,
        thresholdActive: currentThresh,
        thresholdJustTriggered: justTriggered,
        thresholdEventCount: this.thresholdEventCount,
        thresholdEventId: justTriggered ? `${this.telemetry.sessionId}:${this.thresholdEventCount}` : this.telemetry.emg.thresholdEventId,
      },
      safety: safetyManager.getSnapshot(),
    }

    this.scheduleWatchdog(nowMs)

    this.notifyQuality()
    this.notifyTelemetry()
    return this.telemetry
  }

  private currentFreshness(nowMs: number) {
    const input = this.input
    const valid = !!input && input.sourceKind !== 'idle' && !input.quality.dropoutActive &&
      input.quality.overall !== 'poor' && input.quality.overall !== 'no-contact' &&
      evaluateSignalFreshness(input.quality.lastSampleTimestamp, nowMs, false).isFresh
    const eegFresh = valid && !!input?.eeg && input.eeg.channels.length === 8 && input.eeg.channels.every(Number.isFinite) &&
      evaluateSignalFreshness(input.eeg.timestamp, nowMs, false).isFresh
    const sample = input?.emg
    const emgFresh = valid && !!sample && Number.isFinite(sample.musclePower) && sample.musclePower >= 0 && sample.musclePower <= 1023 &&
      Number.isFinite(sample.normalizedActivation) && sample.normalizedActivation >= 0 && sample.normalizedActivation <= 1 &&
      (sample.raw === null || Number.isFinite(sample.raw)) && evaluateSignalFreshness(sample.timestamp, nowMs, false).isFresh
    const streams = input?.requiredStreams ?? []
    return {
      eegFresh, emgFresh,
      isFresh: streams.length > 0 && streams.every(stream => stream === 'eeg' ? eegFresh : emgFresh),
      ageMs: evaluateSignalFreshness(input?.quality.lastSampleTimestamp ?? null, nowMs, !valid).ageMs,
    }
  }

  private scheduleWatchdog(nowMs: number): void {
    if (this.watchdog !== null) clearTimeout(this.watchdog)
    this.watchdog = null
    if (!this.input || (!this.telemetry.streamFreshness.eeg && !this.telemetry.streamFreshness.emg)) return
    const times = [this.input.quality.lastSampleTimestamp, this.input.eeg?.timestamp, this.input.emg?.timestamp]
      .filter((time): time is number => time !== null && time !== undefined && Number.isFinite(time) && time + SIGNAL_MAX_AGE_MS >= nowMs)
    if (!times.length) return
    this.watchdog = setTimeout(() => {
      this.watchdog = null
      if (this.input) this.publishTelemetry(this.input)
    }, Math.max(1, Math.min(...times) + SIGNAL_MAX_AGE_MS + 1 - nowMs))
  }

  /** Explicit teardown fails closed and never releases STOP. */
  resetToIdle(): void {
    if (this.watchdog !== null) clearTimeout(this.watchdog)
    this.watchdog = null
    this.input = null
    this.prevThresholdActive = false
    this.thresholdEventCount = 0
    this.report = DEFAULT_REPORT
    this.publishing = true
    safetyManager.setSignalFreshness(false)
    this.publishing = false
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
