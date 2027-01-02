import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { AlertTriangle, Play } from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import { useSafety } from '@/app/providers/SafetyContext'
import {
  formatBrainBitImpedance,
  signalRuntime,
  signalSessionService,
} from '@/services/signals'
import {
  analyzeChannelAlphaWindow,
  evaluateAlphaTrialValidity,
  getExperimentChannelMap,
  summarizeAlphaTrials,
  type AlphaStageReading,
  type AlphaTrialRecord,
} from '../experimentCalculations'
import { ExperimentHeaderBanner } from './ExperimentHeaderBanner'
import { GuidedWaveformView } from './GuidedWaveformView'
import { ReflectionCard } from './ReflectionCard'
import styles from './ExperimentShared.module.css'

const subscribeBrainBit = signalRuntime.brainBit.subscribeDiagnostics
const getBrainBitDiag = signalRuntime.brainBit.getDiagnostics

interface AlphaWavesExperimentProps {
  onBack: () => void
}

type StagePhase = 'ready' | 'eyes-open' | 'open-complete' | 'eyes-closed'

export function AlphaWavesExperiment({ onBack }: AlphaWavesExperimentProps) {
  const { isStopped } = useSafety()
  const bbDiag = useSyncExternalStore(subscribeBrainBit, getBrainBitDiag)
  const isHardwareBrainBit =
    signalRuntime.getEegSource() === 'brainbit' && bbDiag.connectionState === 'connected'

  const chMap = useMemo(() => getExperimentChannelMap(isHardwareBrainBit), [isHardwareBrainBit])
  const [selectedChannel, setSelectedChannel] = useState<'O1' | 'O2'>(isHardwareBrainBit && !bbDiag.selectedChannels[chMap.o2.index] ? 'O1' : 'O2')
  const [durationSec, setDurationSec] = useState<number>(6)
  const [simulatePoorQuality, setSimulatePoorQuality] = useState(false)
  const [phase, setPhase] = useState<StagePhase>('ready')
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [pendingOpen, setPendingOpen] = useState<AlphaStageReading | null>(null)
  const [trials, setTrials] = useState<AlphaTrialRecord[]>([])
  const [liveWindow, setLiveWindow] = useState<number[]>([])

  const origConfigRef = useRef(signalRuntime.eeg.getConfig())
  const phaseStateRef = useRef<{
    stage: StagePhase
    endsAt: number
    channel: 'O1' | 'O2'
    pendingOpen: AlphaStageReading | null
    simulatePoorQuality: boolean
    isStopped: boolean
  }>({
    stage: 'ready',
    endsAt: 0,
    channel: 'O2',
    pendingOpen: null,
    simulatePoorQuality: false,
    isStopped: false,
  })
  phaseStateRef.current.channel = selectedChannel
  phaseStateRef.current.pendingOpen = pendingOpen
  phaseStateRef.current.simulatePoorQuality = simulatePoorQuality
  phaseStateRef.current.isStopped = isStopped

  const targetDescriptor = selectedChannel === 'O1' ? chMap.o1 : chMap.o2
  const sourceLabel = isHardwareBrainBit
    ? `BrainBit Pro (${bbDiag.deviceName ?? 'BB Pro'}) · ${selectedChannel}`
    : `Synthetic EEG (250 Hz) · ${selectedChannel}`

  // Restore user synthetic EEG settings cleanly when leaving experiment
  useEffect(() => {
    const saved = signalRuntime.eeg.getConfig()
    origConfigRef.current = saved
    if (!isHardwareBrainBit) {
      signalRuntime.eeg.updateConfig({
        preset: 'beta-focused',
        alphaGain: 0.6,
        artifactMode: simulatePoorQuality ? 'loose-contact' : 'none',
        notch60Hz: true,
      })
    }
    return () => {
      signalRuntime.eeg.updateConfig(saved)
      if (!isHardwareBrainBit) signalRuntime.eeg.seedInitialWindow()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHardwareBrainBit])

  useEffect(() => {
    if (!isHardwareBrainBit) {
      signalRuntime.eeg.updateConfig({
        artifactMode: simulatePoorQuality ? 'loose-contact' : 'none',
      })
    }
  }, [simulatePoorQuality, isHardwareBrainBit])

  useEffect(() => {
    if (isHardwareBrainBit && signalRuntime.brainBit.getDiagnostics().selectedChannels[targetDescriptor.index]) {
      const previous = signalRuntime.brainBit.getDiagnostics().analysisChannelIndex
      signalRuntime.brainBit.setAnalysisChannelIndex(targetDescriptor.index)
      return () => signalRuntime.brainBit.setAnalysisChannelIndex(previous)
    }
  }, [isHardwareBrainBit, targetDescriptor.index])

  // Cancel any active timed stage if emergency STOP engages
  useEffect(() => {
    if (isStopped && phase !== 'ready') {
      phaseStateRef.current.stage = 'ready'
      setPendingOpen(null)
      setPhase('ready')
      setSecondsLeft(0)
    }
  }, [isStopped, phase])

  const captureCurrentStageReading = (channelKey: 'O1' | 'O2'): AlphaStageReading => {
    const desc = channelKey === 'O1' ? chMap.o1 : chMap.o2
    if (isHardwareBrainBit) {
      const diag = signalRuntime.brainBit.getDiagnostics()
      const buf = signalRuntime.brainBit.getChannelBuffer(desc.index)
      const samples = buf ? buf.toArray(512) : []
      const validity = evaluateAlphaTrialValidity({
        isFresh: signalRuntime.brainBit.isFresh() && !phaseStateRef.current.isStopped,
        overallQuality: diag.overallQuality,
        isHardwareBrainBit: true,
        channelDetail: diag.channelDetails[desc.index],
        windowLength: samples.length,
      })
      const metrics = analyzeChannelAlphaWindow(samples, 250, true)
      return {
        relativeAlphaPct: metrics.relativeAlphaPct,
        absoluteAlphaUv2: metrics.absoluteAlphaUv2,
        peakFreqHz: metrics.peakFreqHz,
        valid: validity.valid,
        reason: validity.reason,
      }
    }

    const samples = signalRuntime.eeg.getChannelSnapshot(desc.index, 512)
    const validity = evaluateAlphaTrialValidity({
      isFresh: signalRuntime.eeg.isFresh() && !phaseStateRef.current.isStopped,
      overallQuality: signalRuntime.eeg.getOverallQuality(),
      isHardwareBrainBit: false,
      windowLength: samples.length,
    })
    const metrics = analyzeChannelAlphaWindow(samples, 250, false)
    return {
      relativeAlphaPct: metrics.relativeAlphaPct,
      absoluteAlphaUv2: metrics.absoluteAlphaUv2,
      peakFreqHz: metrics.peakFreqHz,
      valid: validity.valid,
      reason: validity.reason,
    }
  }

  // Live waveform + timed countdown ticker
  useEffect(() => {
    const timer = window.setInterval(() => {
      const desc = phaseStateRef.current.channel === 'O1' ? chMap.o1 : chMap.o2
      if (isHardwareBrainBit) {
        const buf = signalRuntime.brainBit.getChannelBuffer(desc.index)
        setLiveWindow(buf ? buf.toArray(250) : [])
      } else {
        setLiveWindow(signalRuntime.eeg.getChannelSnapshot(desc.index, 250))
      }

      const st = phaseStateRef.current.stage
      if (st === 'eyes-open' || st === 'eyes-closed') {
        const remainingMs = Math.max(0, phaseStateRef.current.endsAt - Date.now())
        setSecondsLeft(Math.ceil(remainingMs / 1000))
        if (remainingMs <= 0 && !phaseStateRef.current.isStopped) {
          phaseStateRef.current.stage = 'ready'
          const reading = captureCurrentStageReading(phaseStateRef.current.channel)
          if (st === 'eyes-open') {
            setPendingOpen(reading)
            setPhase('open-complete')
          } else {
            const openReading = phaseStateRef.current.pendingOpen
            if (openReading) {
              const conclusive = openReading.valid && reading.valid
              const inconclusiveReason = !openReading.valid
                ? openReading.reason
                : !reading.valid
                  ? reading.reason
                  : null
              setTrials((prev) => [
                ...prev,
                {
                  trialNumber: prev.length + 1,
                  channel: phaseStateRef.current.channel,
                  sourceLabel: isHardwareBrainBit ? 'BrainBit Pro' : 'Synthetic EEG',
                  eyesOpen: openReading,
                  eyesClosed: reading,
                  conclusive,
                  inconclusiveReason,
                },
              ])
            }
            setPendingOpen(null)
            setPhase('ready')
          }
        }
      }
    }, 120)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHardwareBrainBit, chMap])

  const liveStats = analyzeChannelAlphaWindow(
    isHardwareBrainBit
      ? signalRuntime.brainBit.getChannelBuffer(targetDescriptor.index)?.toArray(512) ?? []
      : signalRuntime.eeg.getChannelSnapshot(targetDescriptor.index, 512),
    250,
    isHardwareBrainBit,
  )

  const currentValidity = isHardwareBrainBit
    ? evaluateAlphaTrialValidity({
        isFresh: signalRuntime.brainBit.isFresh() && !isStopped,
        overallQuality: bbDiag.overallQuality,
        isHardwareBrainBit: true,
        channelDetail: bbDiag.channelDetails[targetDescriptor.index],
        windowLength: liveStats.sampleCount,
      })
    : evaluateAlphaTrialValidity({
        isFresh: signalRuntime.eeg.isFresh() && !isStopped,
        overallQuality: simulatePoorQuality ? 'poor' : signalRuntime.eeg.getOverallQuality(),
        isHardwareBrainBit: false,
        windowLength: liveStats.sampleCount,
      })

  function startEyesOpenStage() {
    if (isStopped) return
    if (!isHardwareBrainBit) {
      signalRuntime.eeg.updateConfig({
        preset: 'beta-focused',
        alphaGain: 0.55,
        artifactMode: simulatePoorQuality ? 'loose-contact' : 'none',
        notch60Hz: true,
      })
      signalRuntime.eeg.seedInitialWindow()
    }
    phaseStateRef.current.endsAt = Date.now() + durationSec * 1000
    phaseStateRef.current.stage = 'eyes-open'
    setSecondsLeft(durationSec)
    setPhase('eyes-open')
  }

  function startEyesClosedStage() {
    if (isStopped) return
    if (!isHardwareBrainBit) {
      signalRuntime.eeg.updateConfig({
        preset: 'alpha-relaxed',
        alphaGain: 1.4,
        artifactMode: simulatePoorQuality ? 'loose-contact' : 'none',
        notch60Hz: true,
      })
      signalRuntime.eeg.seedInitialWindow()
    }
    phaseStateRef.current.endsAt = Date.now() + durationSec * 1000
    phaseStateRef.current.stage = 'eyes-closed'
    setSecondsLeft(durationSec)
    setPhase('eyes-closed')
  }

  function handleReset() {
    phaseStateRef.current.stage = 'ready'
    setPhase('ready')
    setSecondsLeft(0)
    setPendingOpen(null)
    setTrials([])
    setSimulatePoorQuality(false)
    if (!isHardwareBrainBit) {
      signalRuntime.eeg.updateConfig({
        preset: 'beta-focused',
        alphaGain: 0.6,
        artifactMode: 'none',
        notch60Hz: true,
      })
    }
  }

  const summary = useMemo(() => summarizeAlphaTrials(trials), [trials])
  const maxAbs = Math.max(
    10,
    ...trials.flatMap((t) => [t.eyesOpen.absoluteAlphaUv2, t.eyesClosed.absoluteAlphaUv2]),
  )
  const stepNumber = trials.length > 0 ? 3 : pendingOpen ? 2 : 1
  const telemetrySnap = signalSessionService.getTelemetry()
  void telemetrySnap

  const o1Detail = isHardwareBrainBit ? bbDiag.channelDetails[chMap.o1.index] : undefined
  const o2Detail = isHardwareBrainBit ? bbDiag.channelDetails[chMap.o2.index] : undefined

  return (
    <div className={styles.workspace}>
      <ExperimentHeaderBanner
        title="Experiment 1 — Exploring Alpha Waves"
        intro="Compare brain rhythms between 8 and 12 Hz at the back of the head (O1 and O2) while looking at a steady target versus gently closing your eyes. Measurements stay temporary in browser memory and do not measure attention, intelligence, or relaxation."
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
            <h2 className={styles.cardTitle}>1. Select &amp; Check Channel (O1 or O2)</h2>
            <Badge variant={currentValidity.valid ? 'connected' : 'error'} size="sm">
              {currentValidity.valid ? `${selectedChannel} Valid` : 'Quality Insufficient'}
            </Badge>
          </div>

          <div className={styles.controlsRow} role="group" aria-label="Occipital electrode selector">
            {(['O1', 'O2'] as const).map((chKey) => {
              const detail = chKey === 'O1' ? o1Detail : o2Detail
              const impText = isHardwareBrainBit
                ? formatBrainBitImpedance(detail?.impedanceOhms ?? null, detail?.resistAgeSec).text
                : simulatePoorQuality
                  ? 'Poor (Simulated)'
                  : 'Good (Simulated)'
              return (
                <button
                  key={chKey}
                  type="button"
                  aria-pressed={selectedChannel === chKey}
                  disabled={phase !== 'ready' || (isHardwareBrainBit && !bbDiag.selectedChannels[chMap[chKey === 'O1' ? 'o1' : 'o2'].index])}
                  className={[
                    styles.pillBtn,
                    selectedChannel === chKey ? styles.pillBtnActive : '',
                  ].join(' ')}
                  onClick={() => setSelectedChannel(chKey)}
                >
                  {chKey} ({impText})
                </button>
              )
            })}
          </div>

          {!isHardwareBrainBit && (
            <label className={styles.controlsRow}>
              <input
                type="checkbox"
                checked={simulatePoorQuality}
                onChange={(e) => {
                  const poor = e.target.checked
                  setSimulatePoorQuality(poor)
                  if (!isHardwareBrainBit) {
                    signalRuntime.eeg.updateConfig({
                      artifactMode: poor ? 'loose-contact' : 'none',
                    })
                    signalRuntime.eeg.seedInitialWindow()
                  }
                }}
              />
              <span className={styles.progressText}>
                Simulate loose contact (test inconclusive quality gate)
              </span>
            </label>
          )}

          <GuidedWaveformView
            label={`${selectedChannel} Live Signal`}
            data={liveWindow}
            color="#7656D8"
            scaleUv={90}
            quality={
              isHardwareBrainBit
                ? (selectedChannel === 'O1' ? o1Detail?.validatedQuality : o2Detail?.validatedQuality) ?? 'no-contact'
                : signalRuntime.eeg.getOverallQuality()
            }
          />

          <div className={styles.metricsRow}>
            <div className={styles.metricBox}>
              <span className={styles.metricLabel}>Live Relative Alpha</span>
              <strong className={styles.metricValue}>{liveStats.relativeAlphaPct}%</strong>
            </div>
            <div className={styles.metricBox}>
              <span className={styles.metricLabel}>Live Absolute Alpha</span>
              <strong className={styles.metricValue}>{liveStats.absoluteAlphaUv2} µV²</strong>
            </div>
            <div className={styles.metricBox}>
              <span className={styles.metricLabel}>Peak Frequency</span>
              <strong className={styles.metricValue}>{liveStats.peakFreqHz} Hz</strong>
            </div>
          </div>

          {!currentValidity.valid && currentValidity.reason && (
            <div className={styles.inconclusiveBanner} role="status">
              <AlertTriangle size={16} />
              <span>{currentValidity.reason}</span>
            </div>
          )}
        </section>

        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>2. Timed Eyes-Open &amp; Eyes-Closed Trials</h2>
            <label className={styles.progressText}>
              Stage timer{' '}
              <select
                aria-label="Stage duration seconds"
                value={durationSec}
                disabled={phase !== 'ready'}
                onChange={(e) => setDurationSec(Number(e.target.value))}
              >
                <option value={3}>3 s (Quick)</option>
                <option value={6}>6 s (Standard)</option>
                <option value={12}>12 s (Extended)</option>
              </select>
            </label>
          </div>

          <div className={styles.controlsRow}>
            <Button
              variant="primary"
              size="sm"
              disabled={isStopped || phase !== 'ready' || (isHardwareBrainBit && !bbDiag.selectedChannels[targetDescriptor.index])}
              onClick={startEyesOpenStage}
            >
              <Play size={14} />{' '}
              {phase === 'eyes-open'
                ? `Eyes Open (${secondsLeft}s)`
                : trials.length > 0
                  ? `Run Trial ${trials.length + 1}: Eyes Open`
                  : 'Start Eyes Open'}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={isStopped || phase !== 'open-complete'}
              onClick={startEyesClosedStage}
            >
              <Play size={14} />{' '}
              {phase === 'eyes-closed' ? `Eyes Closed (${secondsLeft}s)` : 'Start Eyes Closed'}
            </Button>
          </div>

          <p className={styles.introText}>
            {phase === 'eyes-open'
              ? `Keep eyes gently open on a steady point (${secondsLeft}s remaining)...`
              : phase === 'open-complete'
                ? `Eyes Open captured (${pendingOpen?.relativeAlphaPct ?? 0}% / ${pendingOpen?.absoluteAlphaUv2 ?? 0} µV²). Click Start Eyes Closed and relax facial muscles.`
                : phase === 'eyes-closed'
                  ? `Keep eyes gently closed without clenching jaw (${secondsLeft}s remaining)...`
                  : 'Complete Eyes Open, then Eyes Closed to add a trial to the chart below. Repeat trials to inspect consistency.'}
          </p>

          {summary.conclusiveTrials > 0 && (
            <div className={styles.metricsRow}>
              <div className={styles.metricBox}>
                <span className={styles.metricLabel}>Valid Trials</span>
                <strong className={styles.metricValue}>
                  {summary.conclusiveTrials} / {summary.totalTrials}
                </strong>
              </div>
              <div className={styles.metricBox}>
                <span className={styles.metricLabel}>Avg Rel Alpha (Open → Closed)</span>
                <strong className={styles.metricValue}>
                  {summary.avgOpenRelPct}% → {summary.avgClosedRelPct}%
                </strong>
              </div>
              <div className={styles.metricBox}>
                <span className={styles.metricLabel}>Avg Abs Alpha (Open → Closed)</span>
                <strong className={styles.metricValue}>
                  {summary.avgOpenAbsUv2} → {summary.avgClosedAbsUv2} µV²
                </strong>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className={styles.card} aria-label="Trial comparison results">
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>3. Trial Comparison (Relative % &amp; Absolute µV²)</h2>
          <span className={styles.progressText}>
            {trials.length} {trials.length === 1 ? 'trial' : 'trials'} recorded temporarily in memory
          </span>
        </div>

        {trials.length === 0 ? (
          <p className={styles.introText}>
            Run your first Eyes-Open then Eyes-Closed pair above to plot side-by-side alpha-band comparisons.
          </p>
        ) : (
          <>
            <svg
              className={styles.chartSvg}
              viewBox="0 0 600 180"
              role="img"
              aria-label="Bar chart comparing Eyes Open versus Eyes Closed alpha power across trials"
            >
              <line x1="40" y1="145" x2="585" y2="145" stroke="#94A3B8" strokeWidth="1" />
              {trials.map((t, idx) => {
                const slotWidth = Math.min(130, 520 / trials.length)
                const baseX = 55 + idx * slotWidth
                const openH = t.conclusive ? (t.eyesOpen.relativeAlphaPct / 100) * 110 : 6
                const closedH = t.conclusive ? (t.eyesClosed.relativeAlphaPct / 100) * 110 : 6
                const absClosedScaled = t.conclusive
                  ? (t.eyesClosed.absoluteAlphaUv2 / maxAbs) * 110
                  : 0
                return (
                  <g key={t.trialNumber}>
                    <rect
                      x={baseX}
                      y={145 - openH}
                      width="18"
                      height={openH}
                      rx="3"
                      fill={t.conclusive ? '#64748B' : '#F59E0B'}
                    />
                    <rect
                      x={baseX + 22}
                      y={145 - closedH}
                      width="18"
                      height={closedH}
                      rx="3"
                      fill={t.conclusive ? '#7656D8' : '#F59E0B'}
                    />
                    {t.conclusive && (
                      <circle cx={baseX + 49} cy={145 - absClosedScaled} r="4" fill="#119D91" />
                    )}
                    <text x={baseX + 20} y="162" fontSize="11" textAnchor="middle" fill="currentColor">
                      T{t.trialNumber} ({t.channel})
                    </text>
                  </g>
                )
              })}
              <text x="48" y="18" fontSize="11" fill="#64748B">■ Eyes Open %</text>
              <text x="150" y="18" fontSize="11" fill="#7656D8">■ Eyes Closed %</text>
              <text x="275" y="18" fontSize="11" fill="#119D91">● Closed Abs (µV² scaled)</text>
            </svg>

            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Trial</th>
                  <th>Channel</th>
                  <th>Eyes Open (Rel / Abs)</th>
                  <th>Eyes Closed (Rel / Abs)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {trials.map((t) => (
                  <tr key={t.trialNumber}>
                    <td>Trial {t.trialNumber}</td>
                    <td>{t.channel}</td>
                    <td>
                      {t.eyesOpen.relativeAlphaPct}% · {t.eyesOpen.absoluteAlphaUv2} µV²
                    </td>
                    <td>
                      {t.eyesClosed.relativeAlphaPct}% · {t.eyesClosed.absoluteAlphaUv2} µV²
                    </td>
                    <td>
                      {t.conclusive ? (
                        <Badge variant="connected" size="sm">Valid</Badge>
                      ) : (
                        <Badge variant="error" size="sm">Inconclusive</Badge>
                      )}
                      {t.inconclusiveReason ? ` ${t.inconclusiveReason}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>

      <ReflectionCard
        question="If your O2 sensor loses good contact during a trial, what should NeuroLab report for alpha wave comparisons?"
        options={[
          {
            id: 'inconclusive',
            label: 'Mark the trial Inconclusive until contact and signal quality recover.',
            feedback:
              'Correct. Without reliable contact or when 60 Hz / motion noise dominates, frequency calculations cannot safely tell eyes-open from eyes-closed brain rhythms.',
            recommended: true,
          },
          {
            id: 'guess-focus',
            label: 'Use noisy signals anyway to compute an attention or relaxation score.',
            feedback:
              'Not quite — artifacts mimic brain waves, and NeuroLab never presents EEG band values as measurements of attention or intelligence.',
          },
          {
            id: 'silent-swap',
            label: 'Silently switch to another electrode without telling the student.',
            feedback:
              'Not quite — each scalp location records a different region, so NeuroLab always matches calculations to the exact channel you chose.',
          },
        ]}
      />
    </div>
  )
}
