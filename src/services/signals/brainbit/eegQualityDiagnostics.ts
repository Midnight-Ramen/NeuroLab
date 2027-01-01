import type { SignalQuality } from '@/common/types/signal.types'
import { computeWelchPSD } from '../SignalProcessing'

/** Confirmed physical 8-channel order for BrainBit Headband Pro (`DIS "48.3"`, FW `1.11.0`). */
export const BRAINBIT_CHANNEL_ORDER = [
  'O2',
  'T4',
  'T6',
  'Fp2',
  'T5',
  'T3',
  'O1',
  'Fp1',
] as const

export type EegPeriodicInterference = 50 | 60 | null

export interface BrainBitChannelQualityDetail {
  channel: number
  label: string
  active: boolean
  validForCalculations: boolean
  impedanceOhms: number | null
  contactQuality: SignalQuality | null
  flat: boolean
  clipping: boolean
  baselineDrift: boolean
  periodicInterferenceHz: EegPeriodicInterference
  periodicPowerRatio: number
  dcOffsetUv: number
  rmsUv: number
  peakToPeakUv: number
  validatedQuality: SignalQuality
  issues: string[]
}

export interface DiagnosticThresholds {
  minSamplesForWindow: number
  flatPeakToPeakUv: number
  flatStdUv: number
  clipAbsUv: number
  clipPeakToPeakUv: number
  driftDcOffsetUv: number
  driftHalfShiftUv: number
  periodicRatioThreshold: number
}

const DEFAULT_THRESHOLDS: DiagnosticThresholds = {
  minSamplesForWindow: 125, // 0.5 s @ 250 Hz
  flatPeakToPeakUv: 1.0,
  flatStdUv: 0.35,
  clipAbsUv: 100_000, // 100 mV severe ADC saturation
  clipPeakToPeakUv: 120_000,
  driftDcOffsetUv: 25_000, // 25 mV half-cell DC offset
  driftHalfShiftUv: 500, // 500 uV step/drift across window
  periodicRatioThreshold: 0.35,
}

const QUALITY_RANK: Record<SignalQuality, number> = {
  good: 0,
  fair: 1,
  poor: 2,
  'no-contact': 3,
}

function worseQuality(a: SignalQuality, b: SignalQuality): SignalQuality {
  return QUALITY_RANK[a] >= QUALITY_RANK[b] ? a : b
}

/**
 * Dry-electrode impedance quality classification calibrated for BrainBit Headband Pro
 * (observed dry skin contacts: ~190-700 kOhm; vendor threshold < 2.0 MOhm; Open >= 4 MOhm).
 */
export function classifyDryEegImpedanceQuality(impedanceOhms: number): SignalQuality {
  if (!Number.isFinite(impedanceOhms) || impedanceOhms < 0 || impedanceOhms >= 4_000_000) {
    return 'no-contact'
  }
  if (impedanceOhms <= 800_000) return 'good'
  if (impedanceOhms <= 2_000_000) return 'fair'
  return 'poor'
}

export function formatBrainBitImpedance(ohms: number | null): { text: string; tone: 'good' | 'warn' | 'open' } {
  if (ohms === null) return { text: 'Not checked', tone: 'warn' }
  if (!Number.isFinite(ohms) || ohms < 0 || ohms >= 4_000_000) {
    return { text: 'Open (>4 MΩ)', tone: 'open' }
  }
  if (ohms >= 1_000_000) {
    return { text: `${(ohms / 1_000_000).toFixed(2)} MΩ`, tone: 'warn' }
  }
  const kOhm = Math.round(ohms / 1_000)
  return { text: `${kOhm} kΩ`, tone: ohms <= 800_000 ? 'good' : 'warn' }
}

/**
 * Evaluates flatline, rail clipping, baseline drift / DC offset, and 50/60 Hz periodic
 * interference on an individual EEG channel window before reporting quality as validated.
 */
export function evaluateEegChannelDiagnostics(
  channel: number,
  label: string,
  samplesUv: ArrayLike<number>,
  sampleRateHz: number,
  impedanceOhms: number | null,
  thresholds: DiagnosticThresholds = DEFAULT_THRESHOLDS,
  active = true,
): BrainBitChannelQualityDetail {
  const contactQuality = impedanceOhms !== null ? classifyDryEegImpedanceQuality(impedanceOhms) : null
  const n = samplesUv.length

  if (n < thresholds.minSamplesForWindow) {
    const baseQuality = contactQuality ?? 'fair'
    return {
      channel,
      label,
      active,
      validForCalculations: active && contactQuality !== 'no-contact',
      impedanceOhms,
      contactQuality,
      flat: false,
      clipping: false,
      baselineDrift: false,
      periodicInterferenceHz: null,
      periodicPowerRatio: 0,
      dcOffsetUv: 0,
      rmsUv: 0,
      peakToPeakUv: 0,
      validatedQuality: baseQuality,
      issues: contactQuality === 'no-contact' ? ['Open electrode contact'] : [],
    }
  }

  let sum = 0
  let min = Infinity
  let max = -Infinity
  let maxAbs = 0
  const mid = Math.floor(n / 2)
  let firstHalfSum = 0
  let secondHalfSum = 0

  for (let i = 0; i < n; i += 1) {
    const v = samplesUv[i] ?? 0
    if (!Number.isFinite(v)) {
      return {
        channel,
        label,
        active,
        validForCalculations: false,
        impedanceOhms,
        contactQuality,
        flat: false,
        clipping: true,
        baselineDrift: false,
        periodicInterferenceHz: null,
        periodicPowerRatio: 0,
        dcOffsetUv: 0,
        rmsUv: 0,
        peakToPeakUv: 0,
        validatedQuality: 'no-contact',
        issues: ['Non-finite sample detected'],
      }
    }
    sum += v
    if (v < min) min = v
    if (v > max) max = v
    const abs = Math.abs(v)
    if (abs > maxAbs) maxAbs = abs
    if (i < mid) firstHalfSum += v
    else secondHalfSum += v
  }

  const mean = sum / n
  const firstHalfMean = firstHalfSum / Math.max(1, mid)
  const secondHalfMean = secondHalfSum / Math.max(1, n - mid)
  const halfShift = Math.abs(secondHalfMean - firstHalfMean)
  const peakToPeakUv = max - min

  let varSum = 0
  for (let i = 0; i < n; i += 1) {
    const centered = (samplesUv[i] ?? 0) - mean
    varSum += centered * centered
  }
  const rmsUv = Math.sqrt(varSum / n)

  const flat = peakToPeakUv < thresholds.flatPeakToPeakUv || rmsUv < thresholds.flatStdUv
  const clipping = maxAbs >= thresholds.clipAbsUv || peakToPeakUv >= thresholds.clipPeakToPeakUv
  const baselineDrift =
    Math.abs(mean) >= thresholds.driftDcOffsetUv || halfShift >= thresholds.driftHalfShiftUv

  let periodicInterferenceHz: EegPeriodicInterference = null
  let periodicPowerRatio = 0

  if (!flat && n >= 128 && sampleRateHz >= 130) {
    const psd = computeWelchPSD(samplesUv, sampleRateHz, {
      segmentLength: n >= 256 ? 256 : 128,
      overlapRatio: 0.5,
      detrend: true,
    })
    let totalPower = 0
    let p50 = 0
    let p60 = 0
    for (let k = 0; k < psd.psd.length; k += 1) {
      const f = psd.freqs[k] ?? 0
      const p = psd.psd[k] ?? 0
      if (f >= 0.5 && f <= 65) {
        const energy = p * psd.df
        totalPower += energy
        if (f >= 48 && f <= 52) p50 += energy
        if (f >= 58 && f <= 62) p60 += energy
      }
    }
    if (totalPower > 0) {
      const r50 = p50 / totalPower
      const r60 = p60 / totalPower
      if (r60 >= thresholds.periodicRatioThreshold && r60 >= r50) {
        periodicInterferenceHz = 60
        periodicPowerRatio = r60
      } else if (r50 >= thresholds.periodicRatioThreshold) {
        periodicInterferenceHz = 50
        periodicPowerRatio = r50
      } else {
        periodicPowerRatio = Math.max(r50, r60)
      }
    }
  }

  let validatedQuality: SignalQuality = contactQuality ?? 'good'
  const issues: string[] = []

  if (contactQuality === 'no-contact') {
    issues.push('Open contact (>4 MΩ)')
  } else if (contactQuality === 'poor') {
    issues.push('High impedance (>2 MΩ)')
  }

  if (flat) {
    issues.push('Flat channel (<1 µVpp)')
    validatedQuality = worseQuality(validatedQuality, 'poor')
  }
  if (clipping) {
    issues.push('Clipping / rail saturation')
    validatedQuality = worseQuality(validatedQuality, 'poor')
  }
  if (baselineDrift) {
    issues.push('Baseline drift / high DC offset')
    validatedQuality = worseQuality(validatedQuality, halfShift >= thresholds.driftHalfShiftUv * 2 ? 'poor' : 'fair')
  }
  if (periodicInterferenceHz !== null) {
    issues.push(`${periodicInterferenceHz} Hz periodic interference (${Math.round(periodicPowerRatio * 100)}%)`)
    validatedQuality = worseQuality(validatedQuality, periodicPowerRatio >= 0.6 ? 'poor' : 'fair')
  }

  return {
    channel,
    label,
    active,
    validForCalculations: active && !flat && !clipping && validatedQuality !== 'no-contact',
    impedanceOhms,
    contactQuality,
    flat,
    clipping,
    baselineDrift,
    periodicInterferenceHz,
    periodicPowerRatio: Number(periodicPowerRatio.toFixed(3)),
    dcOffsetUv: Number(mean.toFixed(1)),
    rmsUv: Number(rmsUv.toFixed(1)),
    peakToPeakUv: Number(peakToPeakUv.toFixed(1)),
    validatedQuality,
    issues,
  }
}

export function summarizeChannelDiagnostics(
  details: BrainBitChannelQualityDetail[],
  activeIndices: readonly number[],
): { overallQuality: SignalQuality; artifactScore: number } {
  if (activeIndices.length === 0) {
    return { overallQuality: 'no-contact', artifactScore: 1 }
  }
  const target = details.filter(d => activeIndices.includes(d.channel))
  if (target.length === 0) {
    return { overallQuality: 'no-contact', artifactScore: 1 }
  }
  if (target.every(d => d.validatedQuality === 'no-contact')) {
    return { overallQuality: 'no-contact', artifactScore: 1 }
  }
  let goodOrFairCount = 0
  let issueScore = 0
  for (const d of target) {
    if (d.validatedQuality === 'good' || d.validatedQuality === 'fair') {
      goodOrFairCount += 1
    }
    if (d.flat || d.clipping || d.validatedQuality === 'no-contact') issueScore += 1
    else if (d.baselineDrift || d.periodicInterferenceHz !== null) issueScore += 0.5
  }

  const artifactScore = Number(Math.min(1, issueScore / Math.max(1, target.length)).toFixed(2))
  if (goodOrFairCount === 0) {
    return { overallQuality: 'poor', artifactScore }
  }
  if (target.some(d => d.validatedQuality === 'poor' || d.validatedQuality === 'no-contact')) {
    return { overallQuality: goodOrFairCount >= Math.ceil(target.length / 2) ? 'fair' : 'poor', artifactScore }
  }
  if (target.some(d => d.validatedQuality === 'fair')) {
    return { overallQuality: 'fair', artifactScore }
  }
  return { overallQuality: 'good', artifactScore }
}
