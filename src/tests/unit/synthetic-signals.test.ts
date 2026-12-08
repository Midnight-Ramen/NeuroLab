import { describe, it, expect } from 'vitest'
import {
  buildEMGSample,
  classifyImpedanceQuality,
  computeSyntheticBandPowers,
  generateSyntheticEEGChannels,
  generateSyntheticEMGSample,
} from '@/services/signals/SignalProvider'

describe('Synthetic EEG & EMG Generators', () => {
  it('generates 8 channels of bounded synthetic EEG preview values', () => {
    for (let frame = 0; frame < 60; frame++) {
      const channels = generateSyntheticEEGChannels(frame)
      expect(channels).toHaveLength(8)
      for (const val of channels) {
        expect(val).toBeGreaterThanOrEqual(-60)
        expect(val).toBeLessThanOrEqual(60)
      }
    }
  })

  it('generates synthetic EMG samples and distinguishes power, normalized activation, and threshold events', () => {
    for (let frame = 0; frame < 60; frame++) {
      const sample = generateSyntheticEMGSample(frame, 0.8)
      expect(sample.burstEnvelope).toBeGreaterThanOrEqual(0.05)
      expect(sample.burstEnvelope).toBeLessThanOrEqual(0.8)
      expect(sample.musclePower).toBeGreaterThan(0)
      expect(sample.normalizedActivation).toBeLessThanOrEqual(1)
      expect(Math.abs(sample.raw)).toBeLessThan(120)
    }
    const below = buildEMGSample(null, 120, 1023, 0.25, 100)
    expect(below.raw).toBeNull()
    expect(below.thresholdActive).toBe(false)
    const above = buildEMGSample(640, 512, 1023, 0.25, 200)
    expect(above.raw).toBe(640)
    expect(above.normalizedActivation).toBeGreaterThan(0.49)
    expect(above.thresholdActive).toBe(true)
  })

  it('computes all 5 frequency band power entries', () => {
    const bands = computeSyntheticBandPowers(0.7, 10)
    expect(bands.map(b => b.band)).toEqual(['delta', 'theta', 'alpha', 'beta', 'gamma'])
    for (const band of bands) {
      expect(band.power).toBeGreaterThan(0)
      expect(band.power).toBeLessThanOrEqual(1)
    }
  })

  it('classifies electrode contact impedance quality accurately', () => {
    expect(classifyImpedanceQuality(5000)).toBe('good')
    expect(classifyImpedanceQuality(25000)).toBe('fair')
    expect(classifyImpedanceQuality(100000)).toBe('poor')
    expect(classifyImpedanceQuality(300000)).toBe('no-contact')
    expect(classifyImpedanceQuality(-1)).toBe('no-contact')
  })
})
