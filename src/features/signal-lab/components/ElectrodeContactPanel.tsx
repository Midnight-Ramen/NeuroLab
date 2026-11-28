import { Badge } from '@/common/components/Badge'
import { EEG_CHANNEL_LABELS, classifyImpedanceQuality } from '@/services/signals/SignalProvider'
import styles from './SignalLabComponents.module.css'

const PREVIEW_IMPEDANCES = [6200, 7400, 9100, 11800, 18500, 8900, 12400, 9800]

export function ElectrodeContactPanel() {
  return (
    <div className={styles.sideCard}>
      <div className={styles.subHeader}>
        <h3 className={styles.subTitle}>Electrode Contact</h3>
        <Badge variant="simulated" size="sm">Preview</Badge>
      </div>
      <p className={styles.cardHint}>
        8-channel 10-20 montage check. Live hardware impedance telemetry activates in Phase 5.
      </p>
      <div className={styles.contactGrid}>
        {EEG_CHANNEL_LABELS.map((ch, idx) => {
          const ohms = PREVIEW_IMPEDANCES[idx] ?? 10000
          const q = classifyImpedanceQuality(ohms)
          return (
            <div key={ch} className={styles.contactItem}>
              <span className={[styles.contactDot, styles[`q-${q}`]].join(' ')} />
              <span className={styles.contactName}>{ch}</span>
              <span className={styles.contactOhms}>{(ohms / 1000).toFixed(1)}kΩ</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
