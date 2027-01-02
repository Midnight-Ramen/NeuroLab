import type { SignalQuality } from '@/common/types/signal.types'
import {
  BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL,
  computeBandPowersFromPSD,
  computeConditionedBrainBitPSD,
  computeWelchPSD,
  type BrainBitChannelQualityDetail,
} from '@/services/signals'

export interface ChannelLookup {
  index: number
  label: string
}

export interface ExperimentChannelMap {
  fp1: ChannelLookup
  fp2: ChannelLookup
  o1: ChannelLookup
  o2: ChannelLookup
}

export function getExperimentChannelMap(isHardwareBrainBit: boolean): ExperimentChannelMap {
  if (isHardwareBrainBit) {
    return {
      fp1: { index: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.Fp1, label: 'Fp1' },
      fp2: { index: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.Fp2, label: 'Fp2' },
      o1: { index: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1, label: 'O1' },
      o2: { index: BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2, label: 'O2' },
    }
  }
  // Matches SyntheticEEGProvider channel indices where ch[0..1] carry frontal blink bells
  // and ch[4..5] carry occipital O1/O2 alpha amplification.
  return {
    fp1: { index: 0, label: 'Fp1 (Sim)' },
    fp2: { index: 1, label: 'Fp2 (Sim)' },
    o1: { index: 4, label: 'O1' },
    o2: { index: 5, label: 'O2' },
  }
}

export interface AlphaWindowMetrics {
  relativeAlphaPct: number
  absoluteAlphaUv2: number
  peakFreqHz: number
  sampleCount: number
}

/**
 * Computes both relative (%) and absolute (uV^2) alpha (8-12 Hz) band power from
 * NeuroLab's audited Welch PSD pipeline for a single occipital channel (O1 or O2).
 */
export function analyzeChannelAlphaWindow(
  samplesUv: ArrayLike<number>,
  sampleRateHz = 250,
  isBrainBitHardware = false,
): AlphaWindowMetrics {
  const n = samplesUv.length
  if (n < 256) {
    return { relativeAlphaPct: 0, absoluteAlphaUv2: 0, peakFreqHz: 0, sampleCount: n }
  }
  const tail = n > 512 ? Array.prototype.slice.call(samplesUv, n - 512) : samplesUv
  const result = isBrainBitHardware
    ? computeConditionedBrainBitPSD(tail, sampleRateHz, 256)
    : computeBandPowersFromPSD(
        computeWelchPSD(tail, sampleRateHz, {
          segmentLength: 256,
          overlapRatio: 0.5,
          detrend: true,
        }),
      )

  const alphaBand = result.bands.find((b) => b.band === 'alpha')
  return {
    relativeAlphaPct: Number(((alphaBand?.power ?? 0) * 100).toFixed(1)),
    absoluteAlphaUv2: Number((alphaBand?.absolutePowerUv2 ?? 0).toFixed(2)),
    peakFreqHz: Number(result.peakFreqHz.toFixed(1)),
    sampleCount: tail.length,
  }
}

export interface AlphaValidityInput {
  isFresh: boolean
  overallQuality: SignalQuality
  isHardwareBrainBit: boolean
  channelDetail?: BrainBitChannelQualityDetail
  windowLength: number
}

export interface AlphaValidityStatus {
  valid: boolean
  reason: string | null
}

/**
 * Ensures inconclusive results are reported transparently whenever contact,
 * interference, or stream freshness cannot support spectral comparison.
 */
export function evaluateAlphaTrialValidity(input: AlphaValidityInput): AlphaValidityStatus {
  if (!input.isFresh) {
    return {
      valid: false,
      reason: 'Inconclusive: signal paused or stale (> 750 ms without fresh samples).',
    }
  }
  if (input.windowLength < 256) {
    return {
      valid: false,
      reason: 'Inconclusive: fewer than 256 EEG samples collected for Welch analysis.',
    }
  }
  if (input.isHardwareBrainBit) {
    const d = input.channelDetail
    if (!d) {
      return { valid: false, reason: 'Inconclusive: occipital channel telemetry unavailable.' }
    }
    if (!d.validForCalculations) {
      const details = d.issues.length > 0 ? d.issues.join(', ') : `quality ${d.validatedQuality}`
      return {
        valid: false,
        reason: `Inconclusive: ${d.label} signal quality insufficient (${details}).`,
      }
    }
    return { valid: true, reason: null }
  }
  if (input.overallQuality === 'poor' || input.overallQuality === 'no-contact') {
    return {
      valid: false,
      reason: `Inconclusive: simulated channel quality is ${input.overallQuality} — adjust contact/noise before retrying.`,
    }
  }
  return { valid: true, reason: null }
}

export interface AlphaStageReading {
  relativeAlphaPct: number
  absoluteAlphaUv2: number
  peakFreqHz: number
  valid: boolean
  reason: string | null
}

export interface AlphaTrialRecord {
  trialNumber: number
  channel: 'O1' | 'O2'
  sourceLabel: string
  eyesOpen: AlphaStageReading
  eyesClosed: AlphaStageReading
  conclusive: boolean
  inconclusiveReason: string | null
}

export interface AlphaComparisonSummary {
  conclusiveTrials: number
  totalTrials: number
  avgOpenRelPct: number | null
  avgClosedRelPct: number | null
  avgOpenAbsUv2: number | null
  avgClosedAbsUv2: number | null
}

export function summarizeAlphaTrials(trials: readonly AlphaTrialRecord[]): AlphaComparisonSummary {
  const valid = trials.filter((t) => t.conclusive)
  if (valid.length === 0) {
    return {
      conclusiveTrials: 0,
      totalTrials: trials.length,
      avgOpenRelPct: null,
      avgClosedRelPct: null,
      avgOpenAbsUv2: null,
      avgClosedAbsUv2: null,
    }
  }
  const avg = (vals: number[]) =>
    Number((vals.reduce((sum, v) => sum + v, 0) / vals.length).toFixed(1))

  return {
    conclusiveTrials: valid.length,
    totalTrials: trials.length,
    avgOpenRelPct: avg(valid.map((t) => t.eyesOpen.relativeAlphaPct)),
    avgClosedRelPct: avg(valid.map((t) => t.eyesClosed.relativeAlphaPct)),
    avgOpenAbsUv2: Number(
      (valid.reduce((s, t) => s + t.eyesOpen.absoluteAlphaUv2, 0) / valid.length).toFixed(2),
    ),
    avgClosedAbsUv2: Number(
      (valid.reduce((s, t) => s + t.eyesClosed.absoluteAlphaUv2, 0) / valid.length).toFixed(2),
    ),
  }
}

export function computePeakToPeakUv(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] ?? 0
    if (!Number.isFinite(v)) continue
    if (v < min) min = v
    if (v > max) max = v
  }
  return Number.isFinite(min) && Number.isFinite(max) ? Number((max - min).toFixed(1)) : 0
}
