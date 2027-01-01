import type { BandPowerResult } from '@/common/types/signal.types'
import {
  BiquadNotchFilter,
  computeBandPowersFromPSD,
  computeWelchPSD,
} from '../SignalProcessing'

/**
 * 2nd-order Butterworth high-pass biquad filter (default 1.0 Hz @ 250 Hz).
 *
 * Pre-seeds internal delay state on the very first sample (`x0`) at exact DC
 * steady-state equilibrium (`H(1) = 0 -> y[0] = 0`) so dry-electrode half-cell DC
 * offsets (+/-10..150 mV) do NOT trigger massive step-response ringing in downstream
 * notch filters or Welch PSD windows.
 */
export class BiquadHighPassFilter {
  private readonly b0: number
  private readonly b1: number
  private readonly b2: number
  private readonly a1: number
  private readonly a2: number
  private z1 = 0
  private z2 = 0
  private seeded = false

  constructor(sampleRateHz = 250, cutoffHz = 1.0, qualityFactor = Math.SQRT1_2) {
    const w0 = (2 * Math.PI * cutoffHz) / Math.max(1, sampleRateHz)
    const cosW0 = Math.cos(w0)
    const alpha = Math.sin(w0) / (2 * Math.max(0.25, qualityFactor))
    const a0 = 1 + alpha

    this.b0 = ((1 + cosW0) / 2) / a0
    this.b1 = (-(1 + cosW0)) / a0
    this.b2 = ((1 + cosW0) / 2) / a0
    this.a1 = (-2 * cosW0) / a0
    this.a2 = (1 - alpha) / a0
  }

  processSample(x: number): number {
    if (!Number.isFinite(x)) return 0
    if (!this.seeded) {
      // Exact DC steady-state equilibrium: b0 + b1 + b2 == 0 -> y = 0 at constant x
      this.z1 = -this.b0 * x
      this.z2 = this.b2 * x
      this.seeded = true
    }
    const y = this.b0 * x + this.z1
    this.z1 = this.b1 * x - this.a1 * y + this.z2
    this.z2 = this.b2 * x - this.a2 * y
    return y
  }

  processArray(samples: ArrayLike<number>): Float64Array {
    const out = new Float64Array(samples.length)
    for (let i = 0; i < samples.length; i += 1) {
      out[i] = this.processSample(samples[i] ?? 0)
    }
    return out
  }

  reset(): void {
    this.z1 = 0
    this.z2 = 0
    this.seeded = false
  }
}

/** Subtracts ordinary least-squares linear trend across a sample array to suppress slow baseline drift leakage. */
export function linearDetrend(samples: ArrayLike<number>): Float64Array {
  const n = samples.length
  const out = new Float64Array(n)
  if (n === 0) return out
  if (n === 1) {
    out[0] = 0
    return out
  }

  const meanX = (n - 1) / 2
  let meanY = 0
  for (let i = 0; i < n; i += 1) {
    meanY += samples[i] ?? 0
  }
  meanY /= n

  let num = 0
  let den = 0
  for (let i = 0; i < n; i += 1) {
    const dx = i - meanX
    const dy = (samples[i] ?? 0) - meanY
    num += dx * dy
    den += dx * dx
  }

  const slope = den > 0 ? num / den : 0
  const intercept = meanY - slope * meanX

  for (let i = 0; i < n; i += 1) {
    out[i] = (samples[i] ?? 0) - (slope * i + intercept)
  }
  return out
}

/**
 * Computes BrainBit spectral band powers after linear detrending.
 * Preserves NeuroLab's audited `computeWelchPSD` & `computeBandPowersFromPSD` formulas cleanly.
 */
export function computeConditionedBrainBitPSD(
  conditionedSamplesUv: ArrayLike<number>,
  sampleRateHz = 250,
  segmentLength = 256,
): BandPowerResult {
  const detrended = linearDetrend(conditionedSamplesUv)
  const psd = computeWelchPSD(detrended, sampleRateHz, {
    segmentLength,
    overlapRatio: 0.5,
    detrend: true,
  })
  return computeBandPowersFromPSD(psd)
}

export { BiquadNotchFilter }
