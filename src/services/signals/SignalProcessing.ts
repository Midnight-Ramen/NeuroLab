import type {
  BandPowerResult,
  CalibrationProfile,
  EEGSample,
  FrequencyBand,
  FrequencyBandPower,
  SpectrumBin,
} from '@/common/types/signal.types'

export type { CalibrationProfile }

export interface BandPowerEstimator {
  estimate(windowSamples: EEGSample[]): FrequencyBandPower[]
}

export interface CalibrationService {
  captureBaseline(signalType: 'eeg' | 'emg', durationMs: number): Promise<CalibrationProfile>
  getActiveProfile(signalType: 'eeg' | 'emg'): CalibrationProfile | null
  clearProfile(signalType: 'eeg' | 'emg'): void
}

export const EEG_BAND_RANGES: Readonly<Record<FrequencyBand, readonly [number, number]>> = {
  delta: [0.5, 4],
  theta: [4, 8],
  alpha: [8, 12],
  beta: [12, 30],
  gamma: [30, 100],
}

export interface WelchOptions {
  /** Power-of-two segment size in samples (default 256 -> ~0.98 Hz bins at 250 Hz). */
  segmentLength?: number
  /** Fractional overlap between adjacent segments in [0, 0.9) (default 0.5). */
  overlapRatio?: number
  /** Subtract each segment's DC mean before applying Hann window (default true). */
  detrend?: boolean
}

export interface WelchPSDResult {
  freqs: Float64Array
  psd: Float64Array
  df: number
  segmentCount: number
}

const hannWindowCache = new Map<number, { weights: Float64Array; sumSq: number }>()

/** Returns a cached periodic Hann window and sum of squared weights. */
export function getHannWindow(length: number): { weights: Float64Array; sumSq: number } {
  const cached = hannWindowCache.get(length)
  if (cached) return cached

  const weights = new Float64Array(length)
  let sumSq = 0
  for (let i = 0; i < length; i += 1) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / length))
    weights[i] = w
    sumSq += w * w
  }
  const entry = { weights, sumSq }
  hannWindowCache.set(length, entry)
  return entry
}

/**
 * In-place Radix-2 Cooley-Tukey decimation-in-time complex FFT.
 * `real` and `imag` must have identical power-of-two lengths >= 2.
 */
export function fftInPlace(real: Float64Array, imag: Float64Array): void {
  const n = real.length
  if (n !== imag.length) {
    throw new Error('FFT real and imaginary buffers must have identical length')
  }
  if (n < 2 || (n & (n - 1)) !== 0) {
    throw new Error(`FFT length must be a power of two >= 2, got ${n}`)
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1
    while ((j & bit) !== 0) {
      j ^= bit
      bit >>= 1
    }
    j ^= bit
    if (i < j) {
      const tr = real[i] ?? 0
      real[i] = real[j] ?? 0
      real[j] = tr
      const ti = imag[i] ?? 0
      imag[i] = imag[j] ?? 0
      imag[j] = ti
    }
  }

  // Iterative butterfly stages
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1
    const angleStep = (-2 * Math.PI) / size
    const wStepReal = Math.cos(angleStep)
    const wStepImag = Math.sin(angleStep)

    for (let start = 0; start < n; start += size) {
      let wReal = 1
      let wImag = 0
      for (let k = 0; k < half; k += 1) {
        const evenIdx = start + k
        const oddIdx = evenIdx + half
        const or = real[oddIdx] ?? 0
        const oi = imag[oddIdx] ?? 0
        const tReal = wReal * or - wImag * oi
        const tImag = wReal * oi + wImag * or

        const er = real[evenIdx] ?? 0
        const ei = imag[evenIdx] ?? 0
        real[oddIdx] = er - tReal
        imag[oddIdx] = ei - tImag
        real[evenIdx] = er + tReal
        imag[evenIdx] = ei + tImag

        const nextWReal = wReal * wStepReal - wImag * wStepImag
        wImag = wReal * wStepImag + wImag * wStepReal
        wReal = nextWReal
      }
    }
  }
}

function chooseSegmentLength(sampleCount: number, requested: number): number {
  if (requested >= 16 && (requested & (requested - 1)) === 0 && sampleCount >= requested) {
    return requested
  }
  let n = 16
  while ((n << 1) <= Math.min(sampleCount, requested)) {
    n <<= 1
  }
  return n
}

/**
 * Computes one-sided Welch power spectral density (µV²/Hz) using Hann-windowed
 * overlapping FFT segments scaled by `1 / (fs * sum(w²))` (exact Parseval scaling).
 */
export function computeWelchPSD(
  samples: ArrayLike<number>,
  sampleRateHz: number,
  options: WelchOptions = {},
): WelchPSDResult {
  const requestedLen = options.segmentLength ?? 256
  const overlapRatio = Math.min(0.85, Math.max(0, options.overlapRatio ?? 0.5))
  const detrend = options.detrend ?? true

  if (sampleRateHz <= 0 || samples.length < 16) {
    const bins = (requestedLen >> 1) + 1
    const freqs = new Float64Array(bins)
    const psd = new Float64Array(bins)
    const df = sampleRateHz > 0 ? sampleRateHz / requestedLen : 1
    for (let k = 0; k < bins; k += 1) freqs[k] = k * df
    return { freqs, psd, df, segmentCount: 0 }
  }

  const segLen = chooseSegmentLength(samples.length, requestedLen)
  const step = Math.max(1, Math.floor(segLen * (1 - overlapRatio)))
  const binCount = (segLen >> 1) + 1
  const df = sampleRateHz / segLen
  const freqs = new Float64Array(binCount)
  for (let k = 0; k < binCount; k += 1) {
    freqs[k] = k * df
  }

  const psd = new Float64Array(binCount)
  const real = new Float64Array(segLen)
  const imag = new Float64Array(segLen)
  const { weights, sumSq } = getHannWindow(segLen)
  const scale = 1 / (sampleRateHz * Math.max(1e-12, sumSq))

  let segmentCount = 0
  for (let offset = 0; offset + segLen <= samples.length; offset += step) {
    let mean = 0
    if (detrend) {
      for (let i = 0; i < segLen; i += 1) {
        mean += samples[offset + i] ?? 0
      }
      mean /= segLen
    }

    for (let i = 0; i < segLen; i += 1) {
      real[i] = ((samples[offset + i] ?? 0) - mean) * (weights[i] ?? 0)
      imag[i] = 0
    }

    fftInPlace(real, imag)

    for (let k = 0; k < binCount; k += 1) {
      const re = real[k] ?? 0
      const im = imag[k] ?? 0
      const magSq = re * re + im * im
      const oneSidedFactor = k === 0 || k === binCount - 1 ? 1 : 2
      psd[k] = (psd[k] ?? 0) + magSq * oneSidedFactor * scale
    }
    segmentCount += 1
  }

  if (segmentCount > 1) {
    for (let k = 0; k < binCount; k += 1) {
      psd[k] = (psd[k] ?? 0) / segmentCount
    }
  }

  return { freqs, psd, df, segmentCount }
}

/** Integrates Welch PSD across standard EEG frequency bands and locates the dominant peak (0.5–45 Hz). */
export function computeBandPowersFromPSD(
  psdResult: WelchPSDResult,
  maxDisplayHz = 65,
): BandPowerResult {
  const { freqs, psd, df } = psdResult
  const bandAbs: Record<FrequencyBand, number> = {
    delta: 0,
    theta: 0,
    alpha: 0,
    beta: 0,
    gamma: 0,
  }

  let totalBandPower = 0
  let peakFreqHz = 0
  let peakPower = -1
  const spectrum: SpectrumBin[] = []

  for (let k = 0; k < psd.length; k += 1) {
    const f = freqs[k] ?? 0
    const p = psd[k] ?? 0
    if (f >= 0.5 && f <= maxDisplayHz) {
      spectrum.push({
        freqHz: Number(f.toFixed(2)),
        power: p,
        powerDb: Number((10 * Math.log10(Math.max(1e-6, p))).toFixed(2)),
      })
    }
    if (f >= 0.5 && f <= 45 && p > peakPower) {
      peakPower = p
      peakFreqHz = f
    }

    const binEnergy = p * df
    if (f >= EEG_BAND_RANGES.delta[0] && f < EEG_BAND_RANGES.delta[1]) {
      bandAbs.delta += binEnergy
      totalBandPower += binEnergy
    } else if (f >= EEG_BAND_RANGES.theta[0] && f < EEG_BAND_RANGES.theta[1]) {
      bandAbs.theta += binEnergy
      totalBandPower += binEnergy
    } else if (f >= EEG_BAND_RANGES.alpha[0] && f < EEG_BAND_RANGES.alpha[1]) {
      bandAbs.alpha += binEnergy
      totalBandPower += binEnergy
    } else if (f >= EEG_BAND_RANGES.beta[0] && f < EEG_BAND_RANGES.beta[1]) {
      bandAbs.beta += binEnergy
      totalBandPower += binEnergy
    } else if (f >= EEG_BAND_RANGES.gamma[0] && f <= EEG_BAND_RANGES.gamma[1]) {
      bandAbs.gamma += binEnergy
      totalBandPower += binEnergy
    }
  }

  const denom = Math.max(1e-9, totalBandPower)
  const order: FrequencyBand[] = ['delta', 'theta', 'alpha', 'beta', 'gamma']
  const bands: FrequencyBandPower[] = order.map(band => {
    const absPower = bandAbs[band]
    const rel = totalBandPower > 1e-9 ? absPower / denom : 0
    return {
      band,
      power: Number(Math.min(1, Math.max(0, rel)).toFixed(3)),
      powerDb: Number((10 * Math.log10(Math.max(1e-6, absPower))).toFixed(1)),
      absolutePowerUv2: Number(absPower.toFixed(3)),
    }
  })

  return {
    bands,
    spectrum,
    totalPower: Number(totalBandPower.toFixed(3)),
    peakFreqHz: Number(peakFreqHz.toFixed(1)),
    sampleCount: psdResult.segmentCount > 0 ? (psd.length - 1) * 2 : 0,
  }
}

/**
 * Second-order IIR biquad notch filter centered at `centerHz` (default 60 Hz mains rejection).
 */
export class BiquadNotchFilter {
  private readonly b0: number
  private readonly b1: number
  private readonly b2: number
  private readonly a1: number
  private readonly a2: number
  private z1 = 0
  private z2 = 0

  constructor(sampleRateHz: number, centerHz = 60, qualityFactor = 10) {
    const w0 = (2 * Math.PI * centerHz) / Math.max(1, sampleRateHz)
    const cosW0 = Math.cos(w0)
    const alpha = Math.sin(w0) / (2 * Math.max(0.5, qualityFactor))
    const a0 = 1 + alpha

    this.b0 = 1 / a0
    this.b1 = (-2 * cosW0) / a0
    this.b2 = 1 / a0
    this.a1 = (-2 * cosW0) / a0
    this.a2 = (1 - alpha) / a0
  }

  processSample(x: number): number {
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
  }
}

/**
 * Estimates normalized artifact contamination in [0, 1] from high-amplitude transient
 * spikes (e.g., eye blinks/motion) and 58–62 Hz mains power concentration.
 */
export function computeArtifactScore(
  samples: ArrayLike<number>,
  spectrum: SpectrumBin[],
  spikeThresholdUv = 55,
): number {
  if (samples.length === 0) return 0
  let spikes = 0
  for (let i = 0; i < samples.length; i += 1) {
    if (Math.abs(samples[i] ?? 0) > spikeThresholdUv) {
      spikes += 1
    }
  }
  const spikeRatio = Math.min(1, (spikes / samples.length) * 4)

  let mainsPower = 0
  let totalPower = 0
  for (const bin of spectrum) {
    totalPower += bin.power
    if (bin.freqHz >= 57.5 && bin.freqHz <= 62.5) {
      mainsPower += bin.power
    }
  }
  const mainsRatio = totalPower > 1e-6 ? Math.min(1, (mainsPower / totalPower) * 1.5) : 0
  return Number(Math.min(1, Math.max(spikeRatio, mainsRatio)).toFixed(2))
}

/** Stateful Welch band-power estimator for 8-channel EEG sample windows. */
export class WelchBandPowerAnalyzer implements BandPowerEstimator {
  readonly sampleRateHz: number
  private readonly segmentLength: number

  constructor(sampleRateHz = 250, segmentLength = 256) {
    this.sampleRateHz = sampleRateHz
    this.segmentLength = segmentLength
  }

  /** Computes Welch PSD on one channel (`channelIndex`) or average PSD across all 8 channels. */
  analyzeChannel(samples: ArrayLike<number>, notch60Hz = false): BandPowerResult {
    const input = notch60Hz ? new BiquadNotchFilter(this.sampleRateHz, 60, 10).processArray(samples) : samples
    const psd = computeWelchPSD(input, this.sampleRateHz, {
      segmentLength: this.segmentLength,
      overlapRatio: 0.5,
      detrend: true,
    })
    return computeBandPowersFromPSD(psd)
  }

  estimate(windowSamples: EEGSample[]): FrequencyBandPower[] {
    if (windowSamples.length < 16) {
      return (['delta', 'theta', 'alpha', 'beta', 'gamma'] as const).map(band => ({
        band,
        power: 0,
        powerDb: -60,
        absolutePowerUv2: 0,
      }))
    }

    const accum = new Float64Array((chooseSegmentLength(windowSamples.length, this.segmentLength) >> 1) + 1)
    let freqsRef: Float64Array | null = null
    let dfRef = 1
    let validChannels = 0
    const chBuf = new Float64Array(windowSamples.length)

    for (let ch = 0; ch < 8; ch += 1) {
      for (let i = 0; i < windowSamples.length; i += 1) {
        chBuf[i] = windowSamples[i]?.channels[ch] ?? 0
      }
      const res = computeWelchPSD(chBuf, this.sampleRateHz, {
        segmentLength: this.segmentLength,
        overlapRatio: 0.5,
        detrend: true,
      })
      if (res.segmentCount === 0) continue
      freqsRef = res.freqs
      dfRef = res.df
      for (let k = 0; k < accum.length && k < res.psd.length; k += 1) {
        accum[k] = (accum[k] ?? 0) + (res.psd[k] ?? 0)
      }
      validChannels += 1
    }

    if (!freqsRef || validChannels === 0) {
      return (['delta', 'theta', 'alpha', 'beta', 'gamma'] as const).map(band => ({
        band,
        power: 0,
        powerDb: -60,
        absolutePowerUv2: 0,
      }))
    }

    for (let k = 0; k < accum.length; k += 1) {
      accum[k] = (accum[k] ?? 0) / validChannels
    }

    return computeBandPowersFromPSD({
      freqs: freqsRef,
      psd: accum,
      df: dfRef,
      segmentCount: 1,
    }).bands
  }
}

/** Root-mean-square amplitude over a numeric window. */
export function computeRMS(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0
  let sumSq = 0
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] ?? 0
    sumSq += v * v
  }
  return Math.sqrt(sumSq / samples.length)
}

/** Computes mean and population standard deviation of numeric values. */
export function computeMeanAndStd(values: ArrayLike<number>): { mean: number; std: number; peak: number } {
  if (values.length === 0) return { mean: 0, std: 0, peak: 0 }
  let sum = 0
  let peak = 0
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i] ?? 0
    sum += v
    if (v > peak) peak = v
  }
  const mean = sum / values.length
  let varSum = 0
  for (let i = 0; i < values.length; i += 1) {
    const diff = (values[i] ?? 0) - mean
    varSum += diff * diff
  }
  return {
    mean,
    std: Math.sqrt(varSum / values.length),
    peak,
  }
}

/** Normalizes EMG muscle power or EEG band power into [0, 1] using active calibration if available. */
export function normalizeWithCalibration(
  value: number,
  profile: CalibrationProfile | null,
  fallbackMax = 1023,
): number {
  if (!Number.isFinite(value)) return 0
  if (!profile) {
    return Math.min(1, Math.max(0, value / Math.max(1e-6, fallbackMax)))
  }
  const span = Math.max(1e-3, profile.activeMean - profile.restMean)
  return Math.min(1, Math.max(0, (value - profile.restMean) / span))
}

/** Builds a calibrated threshold profile from resting and active captured sample arrays. */
export function buildCalibrationProfile(
  signalType: 'eeg' | 'emg',
  restSamples: ArrayLike<number>,
  activeSamples: ArrayLike<number>,
  isSimulated = true,
): CalibrationProfile {
  const max = signalType === 'eeg' ? 100 : 1023
  for (const samples of [restSamples, activeSamples]) {
    if (!samples.length || Array.from(samples).some(v => !Number.isFinite(v) || v < 0 || v > max)) {
      throw new Error(`Calibration requires finite ${signalType.toUpperCase()} samples in 0–${max}.`)
    }
  }
  const rest = computeMeanAndStd(restSamples)
  const active = computeMeanAndStd(activeSamples)
  if (active.mean - rest.mean <= Math.max(0.01, 2 * rest.std)) {
    throw new Error('Active baseline must exceed rest by more than the resting noise margin. Recapture both stages.')
  }

  // Normalized threshold positioned safely above resting noise floor and below active mean
  let threshold = 0.35
  if (active.mean > rest.mean + 1e-4) {
    const separation = active.mean - rest.mean
    const noiseMargin = Math.min(separation * 0.45, Math.max(separation * 0.25, rest.std * 2))
    threshold = Math.min(0.85, Math.max(0.15, noiseMargin / separation))
  }

  return {
    id: `cal_${signalType}_${Date.now().toString(36)}`,
    signalType,
    restMean: Number(rest.mean.toFixed(3)),
    restStd: Number(rest.std.toFixed(3)),
    activeMean: Number(active.mean.toFixed(3)),
    activePeak: Number(Math.max(active.mean, active.peak).toFixed(3)),
    threshold: Number(threshold.toFixed(2)),
    releaseThreshold: Number(Math.max(0, threshold - 0.05).toFixed(2)),
    baselineMean: Number(rest.mean.toFixed(3)),
    baselineStd: Number(rest.std.toFixed(3)),
    capturedAt: new Date().toISOString(),
    isSimulated,
  }
}

const CAL_STORAGE_KEYS: Record<'eeg' | 'emg', string> = {
  eeg: 'neurolab:calibration:eeg',
  emg: 'neurolab:calibration:emg',
}

type CalibrationListener = () => void

export function isValidCalibrationProfile(value: unknown, target?: 'eeg' | 'emg'): value is CalibrationProfile {
  if (!value || typeof value !== 'object') return false
  const p = value as CalibrationProfile
  if ((p.signalType !== 'eeg' && p.signalType !== 'emg') || (target && target !== p.signalType)) return false
  const max = p.signalType === 'eeg' ? 100 : 1023
  return typeof p.id === 'string' && p.id.length > 0 && p.id.length <= 200 &&
    [p.restMean, p.activeMean, p.activePeak, p.baselineMean, p.restStd, p.baselineStd].every(n => Number.isFinite(n) && n >= 0 && n <= max) &&
    p.activeMean - p.restMean > Math.max(0.01, 2 * p.restStd) && p.activePeak >= p.activeMean &&
    p.baselineMean === p.restMean && p.baselineStd === p.restStd &&
    Number.isFinite(p.threshold) && p.threshold > 0 && p.threshold <= 1 &&
    (p.releaseThreshold === undefined || (Number.isFinite(p.releaseThreshold) && p.releaseThreshold >= 0 && p.releaseThreshold < p.threshold)) &&
    typeof p.capturedAt === 'string' && Number.isFinite(Date.parse(p.capturedAt)) && typeof p.isSimulated === 'boolean'
}

export interface CalibrationSnapshot {
  eeg: CalibrationProfile | null
  emg: CalibrationProfile | null
}

function loadCalibrationFromStorage(signalType: 'eeg' | 'emg'): CalibrationProfile | null {
  try {
    const raw = localStorage.getItem(CAL_STORAGE_KEYS[signalType])
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValidCalibrationProfile(parsed, signalType) && parsed.isSimulated === true ? Object.freeze({ ...parsed }) : null
  } catch {
    return null
  }
}

class LocalCalibrationStore {
  private eegProfile: CalibrationProfile | null = loadCalibrationFromStorage('eeg')
  private emgProfile: CalibrationProfile | null = loadCalibrationFromStorage('emg')
  private snapshot: CalibrationSnapshot = {
    eeg: this.eegProfile,
    emg: this.emgProfile,
  }
  private listeners = new Set<CalibrationListener>()

  getSnapshot = (): CalibrationSnapshot => {
    return this.snapshot
  }

  getActiveProfile(signalType: 'eeg' | 'emg'): CalibrationProfile | null {
    return signalType === 'eeg' ? this.eegProfile : this.emgProfile
  }

  saveProfile(profile: CalibrationProfile): CalibrationProfile {
    if (!isValidCalibrationProfile(profile)) throw new Error('Invalid calibration profile.')
    profile = Object.freeze({ ...profile })
    if (profile.signalType === 'eeg') {
      this.eegProfile = profile
    } else {
      this.emgProfile = profile
    }
    if (profile.isSimulated) {
      try {
        localStorage.setItem(CAL_STORAGE_KEYS[profile.signalType], JSON.stringify(profile))
      } catch {
        // Storage unavailable
      }
    }
    this.notify()
    return profile
  }

  clearProfile(signalType: 'eeg' | 'emg'): void {
    if (signalType === 'eeg') {
      this.eegProfile = null
    } else {
      this.emgProfile = null
    }
    try {
      localStorage.removeItem(CAL_STORAGE_KEYS[signalType])
    } catch {
      // Storage unavailable
    }
    this.notify()
  }

  resetForTests(): void {
    this.eegProfile = loadCalibrationFromStorage('eeg')
    this.emgProfile = loadCalibrationFromStorage('emg')
    this.notify()
  }

  subscribe = (listener: CalibrationListener): () => void => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify(): void {
    this.snapshot = { eeg: this.eegProfile, emg: this.emgProfile }
    for (const listener of this.listeners) {
      listener()
    }
  }
}

export const calibrationStore = new LocalCalibrationStore()

// FUTURE: Phase 10 — Add lightweight client-side biosignal classifier interface
