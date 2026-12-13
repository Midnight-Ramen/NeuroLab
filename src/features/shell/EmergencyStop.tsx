import { OctagonX } from 'lucide-react'
import { useSafety } from '@/app/providers/SafetyContext'
import styles from './EmergencyStop.module.css'

export function EmergencyStop() {
  const { emergencyStop, reset, isStopped } = useSafety()

  if (isStopped) {
    return (
      <button data-safety-control=""
        type="button"
        className={[styles.stop, styles.stopped].join(' ')}
        onClick={reset}
        aria-label="Safety stopped — click to reset"
        title="System stopped — click to reset to safe state"
      >
        <OctagonX size={15} />
        <span>STOPPED — Reset</span>
      </button>
    )
  }

  return (
    <button data-safety-control=""
      type="button"
      className={styles.stop}
      onClick={() => emergencyStop('Header emergency STOP activated')}
      aria-label="Emergency stop — halt all outputs"
      title="Emergency stop — immediately halts all outputs"
    >
      <OctagonX size={15} />
      <span>STOP</span>
    </button>
  )
}
