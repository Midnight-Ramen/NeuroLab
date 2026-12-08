import type { ChannelQuality, SignalQuality } from '@/common/types/signal.types'
import { Badge } from '@/common/components/Badge'
import { EEG_CHANNEL_LABELS } from '@/services/signals/SignalProvider'
import styles from './SignalLabComponents.module.css'

interface ElectrodeContactPanelProps {
  channels: ChannelQuality[]
  overallQuality: SignalQuality
}

const QUALITY_BADGE_VARIANT: Record<SignalQuality, 'connected' | 'simulated' | 'error' | 'disconnected'> = {
  good: 'connected',
  fair: 'simulated',
  poor: 'error',
  'no-contact': 'disconnected',
}

export function ElectrodeContactPanel({
  channels,
  overallQuality,
}: ElectrodeContactPanelProps) {
  return (
    <div className={styles.sideCard}>
      <div className={styles.subHeader}>
        <h3 className={styles.subTitle}>Electrode Contact</h3>
        <Badge variant={QUALITY_BADGE_VARIANT[overallQuality]} size="sm">
          {overallQuality === 'no-contact' ? 'No Contact' : `Sim: ${overallQuality}`}
        </Badge>
      </div>
      <p className={styles.cardHint}>
        8-channel 10-20 synthetic contact simulation. Live hardware impedance activates in Phase 5.
      </p>
      <div className={styles.contactGrid}>
        {EEG_CHANNEL_LABELS.map((ch, idx) => {
          const item = channels.find(c => c.channel === idx)
          const ohms = item?.impedance ?? 10_000
          const q = item?.quality ?? 'good'
          return (
            <div key={ch} className={styles.contactItem}>
              <span className={[styles.contactDot, styles[`q-${q}`]].join(' ')} />
              <span className={styles.contactName}>{ch}</span>
              <span className={styles.contactOhms}>
                {ohms >= 200_000 ? 'Open' : `${(ohms / 1000).toFixed(1)}kΩ`}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
