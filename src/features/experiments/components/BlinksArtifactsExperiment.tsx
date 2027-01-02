import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Button } from '@/common/components/Button'
import { Badge } from '@/common/components/Badge'
import { useSafety } from '@/app/providers/SafetyContext'
import { formatBrainBitImpedance, signalRuntime } from '@/services/signals'
import { computePeakToPeakUv, getExperimentChannelMap } from '../experimentCalculations'
import { ExperimentHeaderBanner } from './ExperimentHeaderBanner'
import { GuidedWaveformView } from './GuidedWaveformView'
import { ReflectionCard } from './ReflectionCard'
import styles from './ExperimentShared.module.css'

const subscribeBrainBit = signalRuntime.brainBit.subscribeDiagnostics
const getBrainBitDiag = signalRuntime.brainBit.getDiagnostics

type ArtifactCondition = 'stillness' | 'blinking' | 'movement-noise'

interface ArtifactSnapshot {
  conditionLabel: string
  fp1Uvpp: number
  fp2Uvpp: number
  o1Uvpp: number
  notchOn: boolean
  qualityLabel: string
}

export function BlinksArtifactsExperiment({ onBack }: { onBack: () => void }) {
  const { isStopped } = useSafety()
  const bbDiag = useSyncExternalStore(subscribeBrainBit, getBrainBitDiag)
  const isHardwareBrainBit =
    signalRuntime.getEegSource() === 'brainbit' && bbDiag.connectionState === 'connected'

  const chMap = useMemo(() => getExperimentChannelMap(isHardwareBrainBit), [isHardwareBrainBit])
  const [condition, setCondition] = useState<ArtifactCondition>('stillness')
  const [notch60Hz, setNotch60Hz] = useState<boolean>(true)
  const [fp1Data, setFp1Data] = useState<number[]>([])
  const [fp2Data, setFp2Data] = useState<number[]>([])
  const [o1Data, setO1Data] = useState<number[]>([])
  const [snapshots, setSnapshots] = useState<ArtifactSnapshot[]>([])

  useEffect(() => {
    const saved = signalRuntime.eeg.getConfig()
    if (isHardwareBrainBit) {
      const previous = signalRuntime.brainBit.getDiagnostics().notch60Hz
      return () => signalRuntime.brainBit.setNotch60Hz(previous)
    }
    return () => {
      signalRuntime.eeg.updateConfig(saved)
      signalRuntime.eeg.seedInitialWindow()
    }
  }, [isHardwareBrainBit])

  useEffect(() => {
    if (isHardwareBrainBit) {
      signalRuntime.brainBit.setNotch60Hz(notch60Hz)
      return
    }
    const mode =
      condition === 'stillness'
        ? 'none'
        : condition === 'blinking'
          ? 'eye-blink'
          : 'loose-contact'
    signalRuntime.eeg.updateConfig({
      preset: 'beta-focused',
      alphaGain: 0.75,
      artifactMode: mode,
      notch60Hz,
    })
    signalRuntime.eeg.seedInitialWindow()
  }, [condition, notch60Hz, isHardwareBrainBit])

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (isHardwareBrainBit) {
        setFp1Data(signalRuntime.brainBit.getChannelBuffer(chMap.fp1.index)?.toArray(750) ?? [])
        setFp2Data(signalRuntime.brainBit.getChannelBuffer(chMap.fp2.index)?.toArray(750) ?? [])
        setO1Data(signalRuntime.brainBit.getChannelBuffer(chMap.o1.index)?.toArray(750) ?? [])
      } else {
        setFp1Data(signalRuntime.eeg.getChannelSnapshot(chMap.fp1.index, 750))
        setFp2Data(signalRuntime.eeg.getChannelSnapshot(chMap.fp2.index, 750))
        setO1Data(signalRuntime.eeg.getChannelSnapshot(chMap.o1.index, 750))
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [isHardwareBrainBit, chMap])

  const fp1Detail = isHardwareBrainBit ? bbDiag.channelDetails[chMap.fp1.index] : undefined
  const fp2Detail = isHardwareBrainBit ? bbDiag.channelDetails[chMap.fp2.index] : undefined
  const o1Detail = isHardwareBrainBit ? bbDiag.channelDetails[chMap.o1.index] : undefined

  const overallQuality = isHardwareBrainBit
    ? bbDiag.overallQuality
    : signalRuntime.eeg.getOverallQuality()

  function canCapture() {
    if (isStopped || !fp1Data.length || !fp2Data.length || !o1Data.length) return false
    return isHardwareBrainBit
      ? signalRuntime.brainBit.isFresh() && [chMap.fp1, chMap.fp2, chMap.o1].every(ch => bbDiag.selectedChannels[ch.index])
      : signalRuntime.eeg.isFresh()
  }

  function captureSnapshot() {
    if (!canCapture()) return
    const labelMap: Record<ArtifactCondition, string> = {
      stillness: 'Stillness baseline',
      blinking: 'Intentional blinking',
      'movement-noise': 'Movement & mains noise',
    }
    setSnapshots((prev) => [
      ...prev,
      {
        conditionLabel: labelMap[condition],
        fp1Uvpp: computePeakToPeakUv(fp1Data),
        fp2Uvpp: computePeakToPeakUv(fp2Data),
        o1Uvpp: computePeakToPeakUv(o1Data),
        notchOn: notch60Hz,
        qualityLabel: overallQuality,
      },
    ])
  }

  function handleReset() {
    setCondition('stillness')
    setNotch60Hz(true)
    setSnapshots([])
  }

  const stepNumber = snapshots.length >= 2 ? 3 : condition !== 'stillness' ? 2 : 1
  const sourceLabel = isHardwareBrainBit
    ? `BrainBit Pro (${bbDiag.deviceName ?? 'BB Pro'}) · Fp1/Fp2`
    : 'Synthetic EEG (250 Hz) · Fp1/Fp2/O1'

  return (
    <div className={styles.workspace}>
      <ExperimentHeaderBanner
        title="Experiment 2 — Blinks and Electrical Artifacts"
        intro="Observe forehead electrodes (Fp1 and Fp2) alongside the back of the head (O1) to tell true brain waves apart from large eye blinks, movement, loose contacts, and 60 Hz electrical wall hum."
        isSimulated={!isHardwareBrainBit}
        sourceLabel={sourceLabel}
        stepNumber={stepNumber}
        totalSteps={3}
        isStopped={isStopped}
        onBack={onBack}
        onReset={handleReset}
      />

      <div className={styles.gridTwo}>
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>1. Forehead (Fp1/Fp2) vs. Back (O1) Traces</h2>
            <Badge variant={overallQuality === 'good' || overallQuality === 'fair' ? 'connected' : 'error'} size="sm">
              Contact: {overallQuality}
            </Badge>
          </div>

          <GuidedWaveformView
            label={`${chMap.fp1.label} (Left Forehead)`}
            data={fp1Data}
            color="#0EA5E9"
            scaleUv={110}
            quality={fp1Detail?.validatedQuality ?? overallQuality}
          />
          <GuidedWaveformView
            label={`${chMap.fp2.label} (Right Forehead)`}
            data={fp2Data}
            color="#22C55E"
            scaleUv={110}
            quality={fp2Detail?.validatedQuality ?? overallQuality}
          />
          <GuidedWaveformView
            label={`${chMap.o1.label} (Back Reference)`}
            data={o1Data}
            color="#7656D8"
            scaleUv={110}
            quality={o1Detail?.validatedQuality ?? overallQuality}
          />
        </section>

        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>2. Compare Conditions, Contact &amp; Filtering</h2>
          </div>

          <div className={styles.controlsRow} role="group" aria-label="Artifact condition selector">
            <button
              type="button"
              aria-pressed={condition === 'stillness'}
              className={[styles.pillBtn, condition === 'stillness' ? styles.pillBtnActive : ''].join(' ')}
              onClick={() => setCondition('stillness')}
            >
              1. Stillness
            </button>
            <button
              type="button"
              aria-pressed={condition === 'blinking'}
              className={[styles.pillBtn, condition === 'blinking' ? styles.pillBtnActive : ''].join(' ')}
              onClick={() => setCondition('blinking')}
            >
              2. Intentional Blinking
            </button>
            <button
              type="button"
              aria-pressed={condition === 'movement-noise'}
              className={[styles.pillBtn, condition === 'movement-noise' ? styles.pillBtnActive : ''].join(' ')}
              onClick={() => setCondition('movement-noise')}
            >
              3. Movement &amp; Noise
            </button>
          </div>

          <div className={styles.controlsRow}>
            <label className={styles.controlsRow}>
              <input
                type="checkbox"
                checked={notch60Hz}
                onChange={(e) => setNotch60Hz(e.target.checked)}
              />
              <span className={styles.progressText}>60 Hz Notch Filter (reduces wall-outlet hum)</span>
            </label>
            <Button variant="primary" size="sm" onClick={captureSnapshot} disabled={!canCapture()}>
              Capture Stage Snapshot
            </Button>
          </div>

          <div className={styles.metricBox}>
            <span className={styles.metricLabel}>What you are seeing</span>
            <p className={styles.introText}>
              {condition === 'stillness'
                ? 'Stillness shows smaller microvolt waves across Fp1, Fp2, and O1 when skin contact is solid.'
                : condition === 'blinking'
                  ? 'Eye blinks act like a moving battery near the eyes, creating huge slow spikes on Fp1 and Fp2 while O1 at the back stays much calmer.'
                  : 'Loose contacts and 60 Hz wall wiring add jagged spikes or fast hum. Toggling the 60 Hz filter helps clean electrical hum, while reseating electrodes fixes contact.'}
            </p>
          </div>

          {isHardwareBrainBit && (
            <div className={styles.metricsRow}>
              <div className={styles.metricBox}>
                <span className={styles.metricLabel}>Fp1 Contact</span>
                <strong>{formatBrainBitImpedance(fp1Detail?.impedanceOhms ?? null, fp1Detail?.resistAgeSec).text}</strong>
              </div>
              <div className={styles.metricBox}>
                <span className={styles.metricLabel}>Fp2 Contact</span>
                <strong>{formatBrainBitImpedance(fp2Detail?.impedanceOhms ?? null, fp2Detail?.resistAgeSec).text}</strong>
              </div>
              <div className={styles.metricBox}>
                <span className={styles.metricLabel}>O1 Contact</span>
                <strong>{formatBrainBitImpedance(o1Detail?.impedanceOhms ?? null, o1Detail?.resistAgeSec).text}</strong>
              </div>
            </div>
          )}

          {snapshots.length > 0 && (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Condition</th>
                  <th>Fp1 (µVpp)</th>
                  <th>Fp2 (µVpp)</th>
                  <th>O1 (µVpp)</th>
                  <th>Filter / Quality</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snap, idx) => (
                  <tr key={idx}>
                    <td>{snap.conditionLabel}</td>
                    <td>{snap.fp1Uvpp}</td>
                    <td>{snap.fp2Uvpp}</td>
                    <td>{snap.o1Uvpp}</td>
                    <td>
                      {snap.notchOn ? 'Notch ON' : 'Notch OFF'} · {snap.qualityLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <ReflectionCard
        question="Why do intentional eye blinks show up much larger at Fp1 and Fp2 than at O1?"
        options={[
          {
            id: 'forehead-proximity',
            label: 'Fp1 and Fp2 sit directly over the forehead near the eyes, where eyelid/eye movement creates a strong non-EEG electrical artifact.',
            feedback:
              'Correct! Recognizing artifacts near the eyes helps neuroengineers avoid mistaking blinks for brain rhythms.',
            recommended: true,
          },
          {
            id: 'o1-broken',
            label: 'O1 is broken whenever blinks only appear on Fp1 and Fp2.',
            feedback:
              'Not quite — blink potentials weaken quickly with distance across the scalp, so O1 normally stays much calmer during gentle blinks.',
          },
        ]}
      />
    </div>
  )
}
