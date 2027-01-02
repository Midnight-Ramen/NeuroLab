import { ArrowLeft, RotateCcw, ShieldAlert } from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import styles from './ExperimentShared.module.css'

interface ExperimentHeaderBannerProps {
  title: string
  intro: string
  isSimulated: boolean
  sourceLabel: string
  stepNumber: number
  totalSteps: number
  isStopped: boolean
  onBack: () => void
  onReset: () => void
}

export function ExperimentHeaderBanner({
  title,
  intro,
  isSimulated,
  sourceLabel,
  stepNumber,
  totalSteps,
  isStopped,
  onBack,
  onReset,
}: ExperimentHeaderBannerProps) {
  const pct = Math.min(100, Math.max(0, Math.round((stepNumber / Math.max(1, totalSteps)) * 100)))

  return (
    <>
      <div className={styles.topBar}>
        <div className={styles.topBarLeft}>
          <div className={styles.titleLine}>
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft size={14} /> Experiments
            </Button>
            <h1 className={styles.expTitle}>{title}</h1>
            {isSimulated ? (
              <Badge variant="simulated" size="sm">Synthetic Preview Data</Badge>
            ) : (
              <Badge variant="connected" size="sm">{sourceLabel}</Badge>
            )}
          </div>
          <p className={styles.introText}>{intro}</p>
        </div>

        <div className={styles.controlsRow}>
          <div className={styles.progressWrap} aria-label="Experiment progress">
            <span className={styles.progressText}>
              Step {stepNumber} of {totalSteps}
            </span>
            <div className={styles.progressTrack} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className={styles.progressFill} style={{ width: `${pct}%` }} />
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onReset}>
            <RotateCcw size={14} /> Reset
          </Button>
        </div>
      </div>

      <div className={styles.safetyNotice}>
        <span>
          <strong>Educational Scope &amp; Privacy:</strong> Measurements stay temporary in memory only (no recording, uploads, grading, or medical claims).
        </span>
        <span>
          <strong>Active source:</strong> {sourceLabel}
        </span>
      </div>

      {isStopped && (
        <div className={styles.stopBanner} role="alert">
          <ShieldAlert size={16} />
          <span>
            Emergency STOP is active — signal acquisition and challenge outputs are paused until manual reset.
          </span>
        </div>
      )}
    </>
  )
}
