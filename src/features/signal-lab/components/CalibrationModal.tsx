import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, RotateCcw, SlidersHorizontal } from 'lucide-react'
import type { CalibrationPhase, CalibrationProfile, SignalQuality } from '@/common/types/signal.types'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import { Modal } from '@/common/components/Modal'
import { buildCalibrationProfile, calibrationStore, computeMeanAndStd } from '@/services/signals/SignalProcessing'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import styles from './SignalLabComponents.module.css'

interface CalibrationModalProps {
  open: boolean
  onClose: () => void
  signalType: 'eeg' | 'emg'
  onSignalTypeChange: (next: 'eeg' | 'emg') => void
  overallQuality: SignalQuality
  isFresh: boolean
  existingProfile: CalibrationProfile | null
  readCurrentMetric: (signalType: 'eeg' | 'emg') => number
  onApplyPresetHint?: (phase: 'rest' | 'active', signalType: 'eeg' | 'emg') => void
}

const CAPTURE_DURATION_MS = 1200
const SAMPLE_STEP_MS = 80

export function CalibrationModal({
  open,
  onClose,
  signalType,
  onSignalTypeChange,
  overallQuality,
  isFresh,
  existingProfile,
  readCurrentMetric,
  onApplyPresetHint,
}: CalibrationModalProps) {
  const [phase, setPhase] = useState<CalibrationPhase>('idle')
  const [capturing, setCapturing] = useState<'rest' | 'active' | null>(null)
  const [progress, setProgress] = useState(0)
  const [restSamples, setRestSamples] = useState<number[]>([])
  const [activeSamples, setActiveSamples] = useState<number[]>([])
  const [savedProfile, setSavedProfile] = useState<CalibrationProfile | null>(null)
  const timerRef = useRef<number | null>(null)
  const restSamplesRef = useRef<number[]>([])

  useEffect(() => {
    if (!open) {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      setCapturing(null)
      setProgress(0)
      setPhase('idle')
      setRestSamples([])
      setActiveSamples([])
      restSamplesRef.current = []
      setSavedProfile(null)
    }
  }, [open])

  function stopCaptureTimer() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  function startCapture(stage: 'rest' | 'active') {
    stopCaptureTimer()
    setCapturing(stage)
    setPhase(stage)
    setProgress(0)
    const collected: number[] = []
    const startedAt = Date.now()

    timerRef.current = window.setInterval(() => {
      collected.push(readCurrentMetric(signalType))
      const elapsed = Date.now() - startedAt
      const pct = Math.min(100, Math.round((elapsed / CAPTURE_DURATION_MS) * 100))
      setProgress(pct)

      if (elapsed >= CAPTURE_DURATION_MS) {
        stopCaptureTimer()
        setCapturing(null)
        setProgress(100)
        if (stage === 'rest') {
          restSamplesRef.current = collected
          setRestSamples(collected)
          setPhase('active')
        } else {
          setActiveSamples(collected)
          const profile = buildCalibrationProfile(signalType, restSamplesRef.current, collected, true)
          calibrationStore.saveProfile(profile)
          setSavedProfile(profile)
          setPhase('complete')
          diagnosticsService.log(
            'signal',
            `${signalType.toUpperCase()} calibration saved`,
            `Rest ${profile.restMean.toFixed(1)}, active ${profile.activeMean.toFixed(1)}, threshold ${profile.threshold}`,
            'good',
          )
        }
      }
    }, SAMPLE_STEP_MS)
  }

  function handleClearCalibration() {
    calibrationStore.clearProfile(signalType)
    setSavedProfile(null)
    setRestSamples([])
    setActiveSamples([])
    setPhase('idle')
    diagnosticsService.log(
      'signal',
      `${signalType.toUpperCase()} calibration cleared`,
      'Reverted to default synthetic normalization range.',
      'info',
    )
  }

  const contactReady = isFresh && overallQuality !== 'no-contact'
  const restStats = restSamples.length > 0 ? computeMeanAndStd(restSamples) : null
  const activeStats = activeSamples.length > 0 ? computeMeanAndStd(activeSamples) : null
  const unitLabel = signalType === 'emg' ? 'power (0–1023)' : 'alpha %'
  const displayedProfile = savedProfile ?? existingProfile

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Local Baseline Calibration"
      size="md"
    >
      <div className={styles.calBody}>
        <div className={styles.calHeaderRow}>
          <div className={styles.calModeTabs} role="tablist" aria-label="Calibration signal target">
            <button
              type="button"
              role="tab"
              aria-selected={signalType === 'eeg'}
              className={[styles.calTab, signalType === 'eeg' ? styles.calTabActive : ''].join(' ')}
              onClick={() => onSignalTypeChange('eeg')}
              disabled={capturing !== null}
            >
              EEG Alpha Calibration
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={signalType === 'emg'}
              className={[styles.calTab, signalType === 'emg' ? styles.calTabActive : ''].join(' ')}
              onClick={() => onSignalTypeChange('emg')}
              disabled={capturing !== null}
            >
              EMG Muscle Calibration
            </button>
          </div>
          <Badge variant="simulated" size="sm">Local Browser Only</Badge>
        </div>

        <p className={styles.cardHint}>
          Captures a resting baseline and active target window from the live {signalType.toUpperCase()} stream to
          compute your normalized activation range and event threshold. Stored in browser localStorage only.
        </p>

        <div className={styles.calStepCard}>
          <div className={styles.calStepHead}>
            <strong>1. Signal &amp; Contact Check</strong>
            <Badge variant={contactReady ? 'connected' : 'error'} size="sm">
              {contactReady ? `Ready (${overallQuality})` : 'Check Contact / Dropout'}
            </Badge>
          </div>
          <p className={styles.cardHint}>
            {contactReady
              ? 'Stream is fresh and electrode contact is valid for calibration.'
              : 'Resolve simulated dropout or no-contact state before capturing calibration.'}
          </p>
        </div>

        <div className={styles.calStepCard}>
          <div className={styles.calStepHead}>
            <strong>2. Resting Baseline Window ({unitLabel})</strong>
            {restStats && (
              <span className={styles.calStatBadge}>
                Mean {restStats.mean.toFixed(1)} ± {restStats.std.toFixed(1)}
              </span>
            )}
          </div>
          <div className={styles.calActionsRow}>
            {onApplyPresetHint && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onApplyPresetHint('rest', signalType)}
                disabled={capturing !== null}
              >
                Set Resting Preview
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => startCapture('rest')}
              disabled={!contactReady || capturing !== null}
            >
              <SlidersHorizontal size={13} />
              {capturing === 'rest' ? 'Capturing Rest…' : 'Capture Rest Baseline'}
            </Button>
          </div>
        </div>

        <div className={styles.calStepCard}>
          <div className={styles.calStepHead}>
            <strong>3. Active Target Window ({unitLabel})</strong>
            {activeStats && (
              <span className={styles.calStatBadge}>
                Mean {activeStats.mean.toFixed(1)} (Peak {activeStats.peak.toFixed(1)})
              </span>
            )}
          </div>
          <div className={styles.calActionsRow}>
            {onApplyPresetHint && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onApplyPresetHint('active', signalType)}
                disabled={capturing !== null}
              >
                Set Active Preview
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={() => startCapture('active')}
              disabled={!contactReady || restSamples.length === 0 || capturing !== null}
            >
              {capturing === 'active' ? 'Capturing Active…' : 'Capture Active & Save'}
            </Button>
          </div>
        </div>

        {capturing && (
          <div className={styles.calProgressWrap} role="status" aria-live="polite">
            <span>Collecting {capturing} baseline samples… {progress}%</span>
            <div className={styles.calProgressBar}>
              <div className={styles.calProgressFill} style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {displayedProfile && (
          <div className={styles.calSummaryBox}>
            <div className={styles.calSummaryHead}>
              <CheckCircle2 size={15} />
              <strong>Active {signalType.toUpperCase()} Calibration Profile</strong>
              {phase === 'complete' && <Badge variant="connected" size="sm">Just Saved</Badge>}
            </div>
            <div className={styles.calSummaryGrid}>
              <span>Rest Mean: <strong>{displayedProfile.restMean.toFixed(1)}</strong></span>
              <span>Active Mean: <strong>{displayedProfile.activeMean.toFixed(1)}</strong></span>
              <span>Threshold: <strong>{Math.round(displayedProfile.threshold * 100)}%</strong></span>
            </div>
          </div>
        )}

        <div className={styles.calFooter}>
          {displayedProfile && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearCalibration}
              disabled={capturing !== null}
            >
              <RotateCcw size={13} />
              Clear Calibration
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  )
}
