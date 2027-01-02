import { useEffect, useState, useSyncExternalStore } from 'react'
import { SyntheticEEGProvider } from '@/services/signals/SyntheticProviders'
import { ReturnToSimulation } from '@/common/components/ReturnToSimulation'
import { readFrame } from '@/services/programming/Frame'
import { Award, ShieldAlert } from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { useSafety } from '@/app/providers/SafetyContext'
import { signalRuntime } from '@/services/signals'
import { instructorEmgEnabled } from '@/services/signals/SpikerBitProtocol'
import { analyzeChannelAlphaWindow, getExperimentChannelMap } from '../experimentCalculations'
import { ExperimentHeaderBanner } from './ExperimentHeaderBanner'
import { GuidedWaveformView } from './GuidedWaveformView'
import { ReflectionCard } from './ReflectionCard'
import styles from './ExperimentShared.module.css'

const subscribeSpiker = signalRuntime.spikerBit.subscribeDiagnostics
const getSpikerDiag = signalRuntime.spikerBit.getDiagnostics

export function BrainVsMuscleExperiment({ onBack }: { onBack: () => void }) {
  const { isStopped } = useSafety()
  const spikerDiag = useSyncExternalStore(subscribeSpiker, getSpikerDiag)
  const instructorAllowed = instructorEmgEnabled()
  const hardwareEmgConnected =
    instructorAllowed &&
    signalRuntime.getEmgSource() === 'spikerbit' &&
    spikerDiag.connectionState === 'connected'

  const [useInstructorHw, setUseInstructorHw] = useState(false)
  const [emgPreset, setEmgPreset] = useState<'idle' | 'moderate' | 'strong' | 'intermittent'>('moderate')
  const [targetThresholdPct, setTargetThresholdPct] = useState(55)
  const [eegWave, setEegWave] = useState<number[]>([])
  const [emgWave, setEmgWave] = useState<number[]>([])
  const [activationPct, setActivationPct] = useState(0)
  const [musclePower, setMusclePower] = useState(0)
  const [alphaPct, setAlphaPct] = useState(0)
  const [holdProgressPct, setHoldProgressPct] = useState(0)
  const [challengesWon, setChallengesWon] = useState(0)

  const liveHardwareDemo = hardwareEmgConnected
  // Never register a synthetic provider alongside the selected Spiker:bit.
  const [comparison] = useState(() => new SyntheticEEGProvider({ preset: 'alpha-relaxed' }))
  useEffect(() => {
    if (isStopped || !liveHardwareDemo) setUseInstructorHw(false)
  }, [isStopped, liveHardwareDemo])

  useEffect(() => {
    if (liveHardwareDemo) return
    const saved = signalRuntime.emg.getConfig()
    return () => signalRuntime.emg.updateConfig(saved)
  }, [liveHardwareDemo])

  useEffect(() => {
    if (liveHardwareDemo) return
    const contractionLevel =
      emgPreset === 'idle' ? 0.08 : emgPreset === 'moderate' ? 0.45 : emgPreset === 'strong' ? 0.85 : 0.78
    signalRuntime.emg.updateConfig({
      preset: emgPreset,
      contractionLevel,
      notch60Hz: true,
    })
  }, [emgPreset, liveHardwareDemo])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const eeg = liveHardwareDemo ? comparison : signalRuntime.eeg
      if (liveHardwareDemo && !isStopped) comparison.stepSamples(25, Date.now(), false)
      const snap = eeg.getChannelSnapshot(getExperimentChannelMap(false).o1.index, 512)
      setEegWave(snap.slice(-250))
      setAlphaPct(analyzeChannelAlphaWindow(snap, 250, false).relativeAlphaPct)

      const frame = readFrame(liveHardwareDemo)
      const ready = frame && (!liveHardwareDemo || useInstructorHw)
      if (liveHardwareDemo && !frame) setUseInstructorHw(false)
      const val = ready ? Math.round(frame.activation) : 0
      const provider = liveHardwareDemo ? signalRuntime.spikerBit : signalRuntime.emg
      setEmgWave(!ready ? [] : liveHardwareDemo
        ? signalRuntime.spikerBit.getPowerBuffer().toArray(200)
        : signalRuntime.emg.getRawSnapshot(250))
      setActivationPct(val)
      setMusclePower(ready ? Math.round(provider.getLatestEMG()?.musclePower ?? 0) : 0)
      setHoldProgressPct(prev => !ready || val < targetThresholdPct ? 0 : Math.min(100, prev + 10))
    }, 100)
    return () => window.clearInterval(timer)
  }, [comparison, liveHardwareDemo, useInstructorHw, isStopped, targetThresholdPct])

  useEffect(() => {
    if (holdProgressPct === 100) setChallengesWon(c => c + 1)
  }, [holdProgressPct])

  const challengeActive = !isStopped && activationPct >= targetThresholdPct
  const virtualServoAngle = isStopped ? 0 : Math.min(180, Math.round((activationPct / 100) * 180))

  function handleReset() {
    setUseInstructorHw(false)
    setActivationPct(0)
    setEmgPreset('moderate')
    setTargetThresholdPct(55)
    setHoldProgressPct(0)
    setChallengesWon(0)
  }

  const sourceLabel = liveHardwareDemo
    ? 'Spiker:bit (instructor only) + Synthetic EEG'
    : 'Synthetic EEG (250 Hz) + Synthetic EMG (500 Hz)'

  return (
    <div className={styles.workspace}>
      <ExperimentHeaderBanner
        title="Experiment 3 — Brain vs. Muscle"
        intro="Compare brain signals (EEG) and muscle signals (EMG) side by side, explore why engineers choose each signal for different devices, and complete a safe virtual muscle-controlled output challenge."
        isSimulated={!liveHardwareDemo}
        sourceLabel={sourceLabel}
        stepNumber={challengesWon > 0 ? 3 : challengeActive ? 2 : 1}
        totalSteps={3}
        isStopped={isStopped}
        onBack={onBack}
        onReset={handleReset}
      />

      <div className={styles.gridTwo}>
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>1. Brain Signals (EEG)</h2>
            <Badge variant="eeg" size="sm">~10–80 µV · Slower Rhythms</Badge>
          </div>
          <GuidedWaveformView label="Brain (Synthetic O1 EEG)" data={eegWave} color="#7656D8" scaleUv={90} />
          <p className={styles.introText}>
            <strong>Where it comes from:</strong> Tiny electrical rhythms summed across thousands of brain neurons. Useful for studying state patterns like 8–12 Hz alpha ({alphaPct}% now).
          </p>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>2. Muscle Signals (EMG)</h2>
            <Badge variant="emg" size="sm">Envelope 0–1023 · Fast Control</Badge>
          </div>
          <GuidedWaveformView
            label={liveHardwareDemo ? 'Muscle (Spiker:bit Power)' : 'Muscle (Simulated EMG)'}
            data={emgWave}
            color="#119D91"
            scaleUv={liveHardwareDemo ? 600 : 120}
            centerDc={!liveHardwareDemo}
            unit={liveHardwareDemo ? 'raw' : 'µV'}
          />
          <p className={styles.introText}>
            <strong>Where it comes from:</strong> Strong electrical bursts when muscle fibers contract ({musclePower} envelope · {activationPct}% level). Fast and clear for prosthetics or switches.
          </p>
        </section>
      </div>

      <section className={styles.card} aria-label="Virtual muscle-controlled output challenge">
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>3. Virtual Muscle-Controlled Output Challenge (Safe Practice)</h2>
          <Badge variant={challengesWon > 0 ? 'connected' : 'default'} size="sm">
            <Award size={12} /> Goals Completed: {challengesWon}
          </Badge>
        </div>

        <div className={styles.controlsRow}>
          {liveHardwareDemo ? <ReturnToSimulation onSwitch={onBack} /> : <span>Simulated EMG Practice</span>}
          {liveHardwareDemo && (
            <button
              type="button"
              aria-pressed={useInstructorHw}
              disabled={isStopped || !readFrame(true)}
              className={[styles.pillBtn, useInstructorHw ? styles.pillBtnActive : ''].join(' ')}
              onClick={() => setUseInstructorHw(true)}
            >
              Instructor Spiker:bit Demo (Read-Only)
            </button>
          )}
        </div>

        {liveHardwareDemo && (
          <div className={styles.safetyNotice}>
            <ShieldAlert size={14} />
            <span>
              Authorized instructor-only read-only demonstration (2× AA battery isolation; physical outputs remain disabled here).
            </span>
          </div>
        )}

        {!liveHardwareDemo && (
          <div className={styles.controlsRow} role="group" aria-label="Simulated muscle squeeze strength">
            {(
              [
                ['idle', 'Rest (~8%)'],
                ['moderate', 'Gentle (~45%)'],
                ['strong', 'Strong Flex (~85%)'],
                ['intermittent', 'Burst Cycle'],
              ] as const
            ).map(([presetKey, label]) => (
              <button
                key={presetKey}
                type="button"
                aria-pressed={emgPreset === presetKey}
                className={[styles.pillBtn, emgPreset === presetKey ? styles.pillBtnActive : ''].join(' ')}
                onClick={() => setEmgPreset(presetKey)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <label className={styles.controlsRow}>
          <span className={styles.progressText}>Target Threshold: {targetThresholdPct}%</span>
          <input
            type="range"
            min={30}
            max={80}
            value={targetThresholdPct}
            aria-label="Virtual challenge threshold"
            onChange={(e) => setTargetThresholdPct(Number(e.target.value))}
          />
        </label>

        <div className={styles.outputGrid}>
          <div className={styles.metricBox}>
            <span className={styles.metricLabel}>Muscle Level vs Goal ({targetThresholdPct}%)</span>
            <strong className={styles.metricValue}>{activationPct}%</strong>
            <div className={styles.meterTrack}>
              <div className={styles.meterFill} style={{ width: `${Math.min(100, activationPct)}%` }} />
            </div>
          </div>

          <div className={styles.controlsRow}>
            <div
              className={[styles.ledLamp, challengeActive ? styles.ledLampOn : ''].join(' ')}
              role="img"
              aria-label={`Virtual Challenge LED ${challengeActive ? 'Green On' : 'Off'}`}
            />
            <div>
              <div className={styles.progressText}>Virtual LED: {challengeActive ? 'GREEN ON' : 'OFF'}</div>
              <div className={styles.progressText}>Virtual Servo: {virtualServoAngle}°</div>
            </div>
          </div>

          <div className={styles.metricBox}>
            <span className={styles.metricLabel}>Hold above {targetThresholdPct}% (~1 s)</span>
            <strong className={styles.metricValue}>{holdProgressPct}%</strong>
            <div className={styles.meterTrack}>
              <div className={styles.meterFill} style={{ width: `${holdProgressPct}%` }} />
            </div>
          </div>
        </div>
      </section>

      <ReflectionCard
        question="Why do assistive devices like prosthetic hands often use EMG muscle signals instead of scalp EEG?"
        options={[
          {
            id: 'emg-strong',
            label: 'EMG produces large, fast contraction bursts tied directly to deliberate movement.',
            feedback:
              'Correct! EMG gives clearer on/off and proportional timing for simple virtual or assistive triggers, while safe NeuroLab hardware still requires battery isolation and manual STOP protection.',
            recommended: true,
          },
          {
            id: 'eeg-stronger',
            label: 'Scalp EEG waves are much larger and easier to detect than muscle signals.',
            feedback:
              'Actually, the opposite is true: muscle EMG bursts are much larger than microvolt brain waves at the scalp.',
          },
        ]}
      />
    </div>
  )
}
