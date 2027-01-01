import type { SignalQuality } from '@/common/types/signal.types'
import { computeWelchPSD } from '../SignalProcessing'
import { linearDetrend } from './brainbitDsp'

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

/** True +/-0.4 V ADC rail at BrainBit Gain6 (`2.4 V / 6 = 400,000 uV`). */
export const BRAINBIT_ADC_RAIL_UV = 400_000
export const BRAINBIT_ADC_SATURATION_THRESHOLD_UV = 380_000

export type EegPeriodicInterference = 50 | 60 | null

export interface BrainBitChannelQualityDetail {
  channel: number
  label: string
  active: boolean
  validForCalculations: boolean
  impedanceOhms: number | null
  contactQuality: SignalQuality | null
  resistAgeSec: number | null
  liveSignalDetected: boolean
  contactStaleHint: boolean
  waveformQuality: SignalQuality
  adcSaturated: boolean
  displayClipped: boolean
  flat: boolean
  baselineDrift: boolean
  periodicInterferenceHz: EegPeriodicInterference
  periodicPowerRatio: number
  rawDcOffsetUv: number
  rmsUv: number
  peakToPeakUv: number
  validatedQuality: SignalQuality
  issues: string[]
}

export interface EvaluateChannelInput {
  channel: number
  label: string
  rawSamplesUv: ArrayLike<number>
  conditionedSamplesUv: ArrayLike<number>
  sampleRateHz: number
  impedanceOhms: number | null
  resistMeasuredAtMs: number | null
  nowMs?: number
  displayScaleUv?: number
  active?: boolean
}

const MIN_SAMPLES_FOR_QUALITY = 125 // 0.5 s @ 250 Hz
const FLAT_PEAK_TO_PEAK_UV = 1.0
const FLAT_RMS_UV = 0.35
const AC_DRIFT_HALF_SHIFT_UV = 450
const PERIODIC_RATIO_THRESHOLD = 0.35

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
 * (observed dry skin contacts: ~30 kOhm-1.5 MOhm; vendor threshold < 2.0 MOhm; Open >= 4 MOhm).
 */
export function classifyDryEegImpedanceQuality(impedanceOhms: number): SignalQuality {
  if (!Number.isFinite(impedanceOhms) || impedanceOhms < 0 || impedanceOhms >= 4_000_000) {
    return 'no-contact'
  }
  if (impedanceOhms <= 800_000) return 'good'
  if (impedanceOhms <= 2_000_000) return 'fair'
  return 'poor'
}

export function formatBrainBitImpedance(
  ohms: number | null,
  ageSec?: number | null,
): { text: string; tone: 'good' | 'warn' | 'open' } {
  const ageSuffix = ageSec !== undefined && ageSec !== null ? ` (${ageSec}s ago)` : ''
  if (ohms === null) return { text: 'Not checked', tone: 'warn' }
  if (!Number.isFinite(ohms) || ohms < 0 || ohms >= 4_000_000) {
    return { text: `Open (>4 MΩ)${ageSuffix}`, tone: 'open' }
  }
  if (ohms >= 1_000_000) {
    return { text: `${(ohms / 1_000_000).toFixed(2)} MΩ${ageSuffix}`, tone: 'warn' }
  }
  const kOhm = Math.round(ohms / 1_000)
  return {
    text: `${kOhm} kΩ${ageSuffix}`,
    tone: ohms <= 800_000 ? 'good' : 'warn',
  }
}

/**
 * Separates electrode impedance (with measurement age), raw ADC saturation (+/-380 mV rail),
 * dry half-cell DC offset, display scale clipping, AC baseline drift, flatline, and 50/60 Hz
 * periodic interference BEFORE validating waveform quality for downstream PSD/control.
 */
export function evaluateEegChannelDiagnostics(input: EvaluateChannelInput): BrainBitChannelQualityDetail {
  const {
    channel,
    label,
    rawSamplesUv,
    conditionedSamplesUv,
    sampleRateHz,
    impedanceOhms,
    resistMeasuredAtMs,
    nowMs = Date.now(),
    displayScaleUv = 150,
    active = true,
  } = input

  const contactQuality = impedanceOhms !== null ? classifyDryEegImpedanceQuality(impedanceOhms) : null
  const resistAgeSec =
    resistMeasuredAtMs !== null ? Math.max(0, Math.round((nowMs - resistMeasuredAtMs) / 1000)) : null

  const n = Math.min(rawSamplesUv.length, conditionedSamplesUv.length)
  if (n < MIN_SAMPLES_FOR_QUALITY) {
    const baseQuality = contactQuality ?? 'fair'
    return {
      channel,
      label,
      active,
      validForCalculations: active && contactQuality !== 'no-contact',
      impedanceOhms,
      contactQuality,
      resistAgeSec,
      liveSignalDetected: false,
      contactStaleHint: false,
      waveformQuality: contactQuality ?? 'fair',
      adcSaturated: false,
      displayClipped: false,
      flat: false,
      baselineDrift: false,
      periodicInterferenceHz: null,
      periodicPowerRatio: 0,
      rawDcOffsetUv: 0,
      rmsUv: 0,
      peakToPeakUv: 0,
      validatedQuality: baseQuality,
      issues: contactQuality === 'no-contact' ? ['Pre-EEG check reported Open (>4 MΩ)'] : [],
    }
  }

  let rawSum = 0
  let maxRawAbs = 0
  let acSum = 0
  let acMin = Infinity
  let acMax = -Infinity
  let acMaxAbs = 0
  const mid = Math.floor(n / 2)
  let firstHalfAc = 0
  let secondHalfAc = 0

  for (let i = 0; i < n; i += 1) {
    const raw = rawSamplesUv[i] ?? 0
    const ac = conditionedSamplesUv[i] ?? 0
    if (!Number.isFinite(raw) || !Number.isFinite(ac)) {
      return {
        channel,
        label,
        active,
        validForCalculations: false,
        impedanceOhms,
        contactQuality,
        resistAgeSec,
        liveSignalDetected: false,
        contactStaleHint: false,
        waveformQuality: 'no-contact',
        adcSaturated: true,
        displayClipped: true,
        flat: false,
        baselineDrift: false,
        periodicInterferenceHz: null,
        periodicPowerRatio: 0,
        rawDcOffsetUv: 0,
        rmsUv: 0,
        peakToPeakUv: 0,
        validatedQuality: 'no-contact',
        issues: ['Non-finite sample detected'],
      }
    }
    rawSum += raw
    const absRaw = Math.abs(raw)
    if (absRaw > maxRawAbs) maxRawAbs = absRaw

    acSum += ac
    if (ac < acMin) acMin = ac
    if (ac > acMax) acMax = ac
    const absAc = Math.abs(ac)
    if (absAc > acMaxAbs) acMaxAbs = absAc
    if (i < mid) firstHalfAc += ac
    else secondHalfAc += ac
  }

  const rawDcOffsetUv = rawSum / n
  const acMean = acSum / n
  const peakToPeakUv = acMax - acMin
  const halfShiftAc = Math.abs(secondHalfAc / Math.max(1, n - mid) - firstHalfAc / Math.max(1, mid))

  let varSum = 0
  for (let i = 0; i < n; i += 1) {
    const centered = (conditionedSamplesUv[i] ?? 0) - acMean
    varSum += centered * centered
  }
  const rmsUv = Math.sqrt(varSum / n)

  const adcSaturated = maxRawAbs >= BRAINBIT_ADC_SATURATION_THRESHOLD_UV
  const displayClipped = peakToPeakUv > displayScaleUv * 2 || acMaxAbs > displayScaleUv
  const flat = peakToPeakUv < FLAT_PEAK_TO_PEAK_UV || rmsUv < FLAT_RMS_UV
  const baselineDrift = halfShiftAc >= AC_DRIFT_HALF_SHIFT_UV || Math.abs(rawDcOffsetUv) >= 350_000
  const liveSignalDetected = !flat && !adcSaturated && peakToPeakUv >= 2.0

  let periodicInterferenceHz: EegPeriodicInterference = null
  let periodicPowerRatio = 0

  if (!flat && !adcSaturated && n >= 128 && sampleRateHz >= 130) {
    const detrended = linearDetrend(conditionedSamplesUv)
    const psd = computeWelchPSD(detrended, sampleRateHz, {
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
      if (r60 >= PERIODIC_RATIO_THRESHOLD && r60 >= r50) {
        periodicInterferenceHz = 60
        periodicPowerRatio = r60
      } else if (r50 >= PERIODIC_RATIO_THRESHOLD) {
        periodicInterferenceHz = 50
        periodicPowerRatio = r50
      } else {
        periodicPowerRatio = Math.max(r50, r60)
      }
    }
  }

  let waveformQuality: SignalQuality = 'good'
  const issues: string[] = []

  if (adcSaturated) {
    issues.push('Raw ADC rail saturation (>=380 mV)')
    waveformQuality = 'no-contact'
  }
  if (flat) {
    issues.push('Flat channel (<1 µVpp)')
    waveformQuality = worseQuality(waveformQuality, 'poor')
  }
  if (baselineDrift) {
    issues.push('Low-frequency AC drift / electrode step')
    waveformQuality = worseQuality(
      waveformQuality,
      halfShiftAc >= AC_DRIFT_HALF_SHIFT_UV * 2 ? 'poor' : 'fair',
    )
  }
  if (periodicInterferenceHz !== null) {
    issues.push(
      `${periodicInterferenceHz} Hz interference (${Math.round(periodicPowerRatio * 100)}%) — toggle Notch`,
    )
    waveformQuality = worseQuality(waveformQuality, 'poor')
  }
  if (displayClipped && !adcSaturated) {
    issues.push(`Display scale exceeded (±${displayScaleUv} µV) — raw ADC intact`)
  }

  const contactStaleHint = contactQuality === 'no-contact' && liveSignalDetected
  if (contactStaleHint) {
    issues.push('Live activity present after earlier Open contact read — re-check Contact if unsure')
  } else if (contactQuality === 'no-contact') {
    issues.push('Open contact (>4 MΩ)')
  } else if (contactQuality === 'poor') {
    issues.push('High dry impedance (>2 MΩ)')
  }

  // Combine impedance with live waveform quality cleanly without locking recovered channels forever
  let validatedQuality = waveformQuality
  if (contactQuality === 'no-contact' && !liveSignalDetected) {
    validatedQuality = 'no-contact'
  } else if (contactStaleHint || contactQuality === 'poor') {
    validatedQuality = worseQuality(validatedQuality, 'fair')
  } else if (contactQuality === 'fair') {
    validatedQuality = worseQuality(validatedQuality, 'fair')
  }

  const validForCalculations =
    active &&
    !adcSaturated &&
    !flat &&
    periodicInterferenceHz === null &&
    halfShiftAc < AC_DRIFT_HALF_SHIFT_UV * 2 &&
    (liveSignalDetected || contactQuality !== 'no-contact')

  return {
    channel,
    label,
    active,
    validForCalculations,
    impedanceOhms,
    contactQuality,
    resistAgeSec,
    liveSignalDetected,
    contactStaleHint,
    waveformQuality,
    adcSaturated,
    displayClipped,
    flat,
    baselineDrift,
    periodicInterferenceHz,
    periodicPowerRatio: Number(periodicPowerRatio.toFixed(3)),
    rawDcOffsetUv: Number(rawDcOffsetUv.toFixed(1)),
    rmsUv: Number(rmsUv.toFixed(1)),
    peakToPeakUv: Number(peakToPeakUv.toFixed(1)),
    validatedQuality,
    issues,
  }
}

export function summarizeChannelDiagnostics(
  details: BrainBitChannelQualityDetail[],
  activeIndices: readonly number[],
): { overallQuality: SignalQuality; artifactScore: number; validActiveCount: number } {
  if (activeIndices.length === 0) {
    return { overallQuality: 'no-contact', artifactScore: 1, validActiveCount: 0 }
  }
  const target = details.filter(d => activeIndices.includes(d.channel))
  if (target.length === 0 || target.every(d => d.validatedQuality === 'no-contact')) {
    return { overallQuality: 'no-contact', artifactScore: 1, validActiveCount: 0 }
  }

  const validActiveCount = target.filter(d => d.validForCalculations).length
  let issueScore = 0
  for (const d of target) {
    if (!d.validForCalculations) issueScore += 1
    else if (d.validatedQuality === 'fair') issueScore += 0.35
  }

  const artifactScore = Number(Math.min(1, issueScore / Math.max(1, target.length)).toFixed(2))
  if (validActiveCount === 0) {
    return { overallQuality: 'poor', artifactScore, validActiveCount }
  }
  // Allow partial-channel experiments smoothly: if >= half or at least 1 valid active subset clean, keep usable
  if (validActiveCount < target.length) {
    return { overallQuality: 'fair', artifactScore, validActiveCount }
  }
  if (target.some(d => d.validatedQuality === 'fair')) {
    return { overallQuality: 'fair', artifactScore, validActiveCount }
  }
  return { overallQuality: 'good', artifactScore, validActiveCount }
}
