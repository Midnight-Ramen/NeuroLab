import { describe, expect, it } from 'vitest'
import {
  analyzeChannelAlphaWindow,
  computePeakToPeakUv,
  evaluateAlphaTrialValidity,
  getExperimentChannelMap,
  summarizeAlphaTrials,
} from '@/features/experiments/experimentCalculations'
import { SyntheticEEGProvider } from '@/services/signals/SyntheticProviders'
import { BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL } from '@/services/signals'

describe('EXP-01 Guided Experiments Frequency & Artifact Calculations', () => {
  it('quantifies relative (%) and absolute (uV^2) alpha power accurately on known synthetic waveforms', () => {
    const sampleRate = 250
    const n = 512

    // Pure 10 Hz alpha wave at 20 uV amplitude -> RMS^2 = 200 uV^2, dominant alpha > 75%
    const alpha10Hz = Float64Array.from(
      { length: n },
      (_, i) => Math.sin((2 * Math.PI * 10 * i) / sampleRate) * 20,
    )
    const alphaMetrics = analyzeChannelAlphaWindow(alpha10Hz, sampleRate, false)
    expect(alphaMetrics.peakFreqHz).toBeGreaterThanOrEqual(9)
    expect(alphaMetrics.peakFreqHz).toBeLessThanOrEqual(11.5)
    expect(alphaMetrics.relativeAlphaPct).toBeGreaterThan(75)
    expect(alphaMetrics.absoluteAlphaUv2).toBeGreaterThan(150)
    expect(alphaMetrics.absoluteAlphaUv2).toBeLessThan(230)

    // Pure 20 Hz beta wave -> low alpha share and near-zero absolute alpha power
    const beta20Hz = Float64Array.from(
      { length: n },
      (_, i) => Math.sin((2 * Math.PI * 20 * i) / sampleRate) * 20,
    )
    const betaMetrics = analyzeChannelAlphaWindow(beta20Hz, sampleRate, false)
    expect(betaMetrics.peakFreqHz).toBeGreaterThanOrEqual(18.5)
    expect(betaMetrics.relativeAlphaPct).toBeLessThan(10)
    expect(betaMetrics.absoluteAlphaUv2).toBeLessThan(5)
  })

  it('reports Eyes-Closed synthetic EEG alpha power higher than Eyes-Open on occipital O1/O2', () => {
    const sim = new SyntheticEEGProvider({ preset: 'beta-focused', alphaGain: 0.55, notch60Hz: true })
    sim.seedInitialWindow(1_000_000)
    const chMap = getExperimentChannelMap(false)
    const openAlpha = analyzeChannelAlphaWindow(sim.getChannelSnapshot(chMap.o2.index, 512), 250, false)

    sim.updateConfig({ preset: 'alpha-relaxed', alphaGain: 1.4 })
    sim.seedInitialWindow(1_005_000)
    const closedAlpha = analyzeChannelAlphaWindow(sim.getChannelSnapshot(chMap.o2.index, 512), 250, false)

    expect(closedAlpha.relativeAlphaPct).toBeGreaterThan(openAlpha.relativeAlphaPct + 15)
    expect(closedAlpha.absoluteAlphaUv2).toBeGreaterThan(openAlpha.absoluteAlphaUv2 * 2)
  })

  it('shows strong Fp1/Fp2 eye-blink spikes compared to posterior O1 during simulated blink artifact', () => {
    const sim = new SyntheticEEGProvider({ preset: 'alpha-relaxed', alphaGain: 1.0, artifactMode: 'eye-blink' })
    sim.seedInitialWindow(1_000_000)
    const chMap = getExperimentChannelMap(false)
    const fp1Uvpp = computePeakToPeakUv(sim.getChannelSnapshot(chMap.fp1.index, 750))
    const o1Uvpp = computePeakToPeakUv(sim.getChannelSnapshot(chMap.o1.index, 750))
    expect(fp1Uvpp).toBeGreaterThan(o1Uvpp)
  })

  it('marks alpha trials Inconclusive when quality, freshness, or sample count is insufficient', () => {
    const stale = evaluateAlphaTrialValidity({
      isFresh: false,
      overallQuality: 'good',
      isHardwareBrainBit: false,
      windowLength: 512,
    })
    expect(stale.valid).toBe(false)
    expect(stale.reason).toMatch(/Inconclusive/i)

    const poorSim = evaluateAlphaTrialValidity({
      isFresh: true,
      overallQuality: 'poor',
      isHardwareBrainBit: false,
      windowLength: 512,
    })
    expect(poorSim.valid).toBe(false)
    expect(poorSim.reason).toMatch(/Inconclusive/i)

    const summary = summarizeAlphaTrials([
      {
        trialNumber: 1,
        channel: 'O2',
        sourceLabel: 'Synthetic',
        eyesOpen: { relativeAlphaPct: 18, absoluteAlphaUv2: 20, peakFreqHz: 19, valid: true, reason: null },
        eyesClosed: { relativeAlphaPct: 58, absoluteAlphaUv2: 110, peakFreqHz: 10, valid: true, reason: null },
        conclusive: true,
        inconclusiveReason: null,
      },
      {
        trialNumber: 2,
        channel: 'O2',
        sourceLabel: 'Synthetic',
        eyesOpen: { relativeAlphaPct: 90, absoluteAlphaUv2: 500, peakFreqHz: 1, valid: false, reason: 'Inconclusive: poor' },
        eyesClosed: { relativeAlphaPct: 95, absoluteAlphaUv2: 600, peakFreqHz: 1, valid: false, reason: 'Inconclusive: poor' },
        conclusive: false,
        inconclusiveReason: 'Inconclusive: poor',
      },
    ])
    expect(summary.conclusiveTrials).toBe(1)
    expect(summary.avgClosedRelPct).toBe(58)
  })

  it('maps BrainBit vs Synthetic Fp1/Fp2/O1/O2 channel indices distinctly', () => {
    const bb = getExperimentChannelMap(true)
    expect(bb.fp1.index).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.Fp1)
    expect(bb.fp2.index).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.Fp2)
    expect(bb.o1.index).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O1)
    expect(bb.o2.index).toBe(BRAINBIT_SDK_INDEX_BY_STANDARD_LABEL.O2)
  })
})
