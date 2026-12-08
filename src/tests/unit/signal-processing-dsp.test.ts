import { describe, it, expect, beforeEach } from 'vitest'
import { Float64RingBuffer } from '@/services/signals/RingBuffer'
import {
  BiquadNotchFilter,
  WelchBandPowerAnalyzer,
  buildCalibrationProfile,
  calibrationStore,
  computeArtifactScore,
  computeBandPowersFromPSD,
  computeRMS,
  computeWelchPSD,
  fftInPlace,
  normalizeWithCalibration,
} from '@/services/signals/SignalProcessing'

function makeSine(length: number, freqHz: number, amplitude: number, sampleRateHz = 250): Float64Array {
  const arr = new Float64Array(length)
  for (let i = 0; i < length; i += 1) {
    arr[i] = amplitude * Math.sin((2 * Math.PI * freqHz * i) / sampleRateHz)
  }
  return arr
}

describe('Phase 2 DSP & SignalProcessing Accuracy', () => {
  beforeEach(() => {
    localStorage.clear()
    calibrationStore.resetForTests()
  })

  it('maintains ring buffer chronological wrap-around without slice shifts', () => {
    const rb = new Float64RingBuffer(5)
    for (let i = 1; i <= 8; i += 1) rb.push(i)
    expect(rb.length).toBe(5)
    expect(rb.totalWritten).toBe(8)
    expect(rb.toArray()).toEqual([4, 5, 6, 7, 8])

    const scratch = new Float64Array(3)
    const count = rb.copyLatestInto(scratch)
    expect(count).toBe(3)
    expect(Array.from(scratch)).toEqual([6, 7, 8])
  })

  it('computes Radix-2 FFT peak cleanly on an exact bin cosine', () => {
    const n = 64
    const real = new Float64Array(n)
    const imag = new Float64Array(n)
    const targetBin = 8
    for (let i = 0; i < n; i += 1) {
      real[i] = Math.cos((2 * Math.PI * targetBin * i) / n)
    }
    fftInPlace(real, imag)

    const magTarget = Math.hypot(real[targetBin] ?? 0, imag[targetBin] ?? 0)
    const magDc = Math.hypot(real[0] ?? 0, imag[0] ?? 0)
    expect(magTarget).toBeCloseTo(n / 2, 4)
    expect(magDc).toBeCloseTo(0, 4)
  })

  it('satisfies Parseval variance consistency on Welch PSD for a known sinusoid', () => {
    const fs = 250
    const amp = 24
    const expectedVariance = (amp * amp) / 2 // 288 µV²
    const sine10Hz = makeSine(1024, 10, amp, fs)

    const psdRes = computeWelchPSD(sine10Hz, fs, { segmentLength: 256, overlapRatio: 0.5 })
    expect(psdRes.segmentCount).toBe(7)

    let integratedPower = 0
    for (let k = 0; k < psdRes.psd.length; k += 1) {
      integratedPower += (psdRes.psd[k] ?? 0) * psdRes.df
    }
    expect(Math.abs(integratedPower - expectedVariance) / expectedVariance).toBeLessThan(0.04)

    const bandResult = computeBandPowersFromPSD(psdRes)
    const alpha = bandResult.bands.find(b => b.band === 'alpha')
    expect(alpha?.power).toBeGreaterThan(0.92)
    expect(bandResult.peakFreqHz).toBeGreaterThan(9.3)
    expect(bandResult.peakFreqHz).toBeLessThan(10.6)
  })

  it('separates Delta, Theta, Alpha, Beta, and Gamma bands accurately', () => {
    const fs = 250
    const cases: Array<{ freqHz: number; expectedBand: 'delta' | 'theta' | 'alpha' | 'beta' | 'gamma' }> = [
      { freqHz: 2.0, expectedBand: 'delta' },
      { freqHz: 6.0, expectedBand: 'theta' },
      { freqHz: 10.0, expectedBand: 'alpha' },
      { freqHz: 20.0, expectedBand: 'beta' },
      { freqHz: 42.0, expectedBand: 'gamma' },
    ]

    for (const c of cases) {
      const wave = makeSine(512, c.freqHz, 20, fs)
      const res = new WelchBandPowerAnalyzer(fs, 256).analyzeChannel(wave)
      const dominant = res.bands.reduce((best, cur) => (cur.power > best.power ? cur : best))
      expect(dominant.band).toBe(c.expectedBand)
      expect(dominant.power).toBeGreaterThan(0.85)
    }
  })

  it('preserves theoretical amplitude-squared power ratio across composite EEG waves', () => {
    const fs = 250
    const alphaWave = makeSine(1024, 10, 20, fs) // 20² = 400
    const betaWave = makeSine(1024, 20, 10, fs) // 10² = 100
    const mixed = new Float64Array(1024)
    for (let i = 0; i < 1024; i += 1) {
      mixed[i] = (alphaWave[i] ?? 0) + (betaWave[i] ?? 0)
    }

    const res = computeBandPowersFromPSD(computeWelchPSD(mixed, fs, { segmentLength: 256 }))
    const alphaPower = res.bands.find(b => b.band === 'alpha')?.absolutePowerUv2 ?? 0
    const betaPower = res.bands.find(b => b.band === 'beta')?.absolutePowerUv2 ?? 1
    const ratio = alphaPower / betaPower
    expect(ratio).toBeGreaterThan(3.5)
    expect(ratio).toBeLessThan(4.5)
  })

  it('handles flatline zero signals safely without NaN or -Infinity', () => {
    const zeros = new Float64Array(512)
    const res = new WelchBandPowerAnalyzer(250, 256).analyzeChannel(zeros)
    expect(res.totalPower).toBe(0)
    for (const b of res.bands) {
      expect(Number.isFinite(b.power)).toBe(true)
      expect(Number.isFinite(b.powerDb)).toBe(true)
      expect(b.power).toBe(0)
    }
  })

  it('attenuates 60 Hz mains hum strongly while preserving 10 Hz alpha with IIR notch filter', () => {
    const fs = 250
    const alpha = makeSine(1024, 10, 20, fs)
    const hum60 = makeSine(1024, 60, 40, fs)
    const contaminated = new Float64Array(1024)
    for (let i = 0; i < 1024; i += 1) {
      contaminated[i] = (alpha[i] ?? 0) + (hum60[i] ?? 0)
    }

    const unfilteredPsd = computeBandPowersFromPSD(computeWelchPSD(contaminated, fs))
    const rawArtifact = computeArtifactScore(contaminated, unfilteredPsd.spectrum)

    const notch = new BiquadNotchFilter(fs, 60, 10)
    const filtered = notch.processArray(contaminated)
    // Skip first 64 settling samples
    const settled = filtered.subarray(64)
    const filteredPsd = computeBandPowersFromPSD(computeWelchPSD(settled, fs))
    const filteredArtifact = computeArtifactScore(settled, filteredPsd.spectrum)

    const alphaBefore = unfilteredPsd.bands.find(b => b.band === 'alpha')?.absolutePowerUv2 ?? 0
    const alphaAfter = filteredPsd.bands.find(b => b.band === 'alpha')?.absolutePowerUv2 ?? 0
    const alphaRetention = alphaAfter / Math.max(1e-6, alphaBefore)

    expect(alphaRetention).toBeGreaterThan(0.88)
    expect(rawArtifact).toBeGreaterThan(0.5)
    expect(filteredArtifact).toBeLessThan(0.1)
  })

  it('computes exact RMS and calibrated EMG activation normalization', () => {
    const emgTone = makeSine(1000, 80, 40, 500)
    expect(computeRMS(emgTone)).toBeCloseTo(40 / Math.SQRT2, 1)

    const restSamples = [70, 82, 78, 74, 80]
    const activeSamples = [680, 720, 700, 690, 710]
    const profile = buildCalibrationProfile('emg', restSamples, activeSamples, true)

    expect(profile.restMean).toBeCloseTo(76.8, 1)
    expect(profile.activeMean).toBeCloseTo(700, 1)
    expect(profile.threshold).toBeGreaterThanOrEqual(0.15)
    expect(profile.threshold).toBeLessThanOrEqual(0.85)

    expect(normalizeWithCalibration(profile.restMean, profile)).toBeCloseTo(0, 2)
    expect(normalizeWithCalibration(profile.activeMean, profile)).toBeCloseTo(1, 2)
    expect(normalizeWithCalibration((profile.restMean + profile.activeMean) / 2, profile)).toBeCloseTo(0.5, 2)
  })
})
