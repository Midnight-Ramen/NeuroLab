import { describe, it, expect } from 'vitest'
import {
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

  it('generates synthetic EMG samples with bounded burst envelope', () => {
    for (let frame = 0; frame < 60; frame++) {
      const sample = generateSyntheticEMGSample(frame, 0.8)
      expect(sample.burstEnvelope).toBeGreaterThanOrEqual(0.05)
      expect(sample.burstEnvelope).toBeLessThanOrEqual(0.8)
      expect(Math.abs(sample.raw)).toBeLessThan(120)
    }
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
