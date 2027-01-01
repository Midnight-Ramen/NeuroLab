import type { ChannelQuality, SignalQuality } from '@/common/types/signal.types'
import { Badge } from '@/common/components/Badge'
import {
  EEG_CHANNEL_LABELS,
  formatBrainBitImpedance,
  type BrainBitChannelQualityDetail,
} from '@/services/signals'
import styles from './SignalLabComponents.module.css'

interface ElectrodeContactPanelProps {
  channels: ChannelQuality[]
  overallQuality: SignalQuality
  isHardwareBrainBit?: boolean
  channelLabels?: readonly string[]
  channelDetails?: BrainBitChannelQualityDetail[]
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
  isHardwareBrainBit = false,
  channelLabels = EEG_CHANNEL_LABELS,
  channelDetails,
}: ElectrodeContactPanelProps) {
  const montageLabelText =
    channelLabels.includes('C3') || channelLabels.includes('C4')
      ? 'Central Strap: C3/C4'
      : 'Standard: T3/T4'

  return (
    <div className={styles.sideCard}>
      <div className={styles.subHeader}>
        <h3 className={styles.subTitle}>Electrode Contact</h3>
        <Badge variant={QUALITY_BADGE_VARIANT[overallQuality]} size="sm">
          {isHardwareBrainBit
            ? `HW: ${overallQuality}`
            : overallQuality === 'no-contact'
              ? 'No Contact'
              : `Sim: ${overallQuality}`}
        </Badge>
      </div>
      <p className={styles.cardHint}>
        {isHardwareBrainBit
          ? `BrainBit dry-pin contact (${montageLabelText}) plus REF/GND forehead requirement and flat/clip/drift/mains checks.`
          : '8-channel 10-20 synthetic contact simulation. Live contact checks are coming soon.'}
      </p>
      <div className={styles.contactGrid}>
        {channelLabels.map((ch, idx) => {
          const item = channels.find(c => c.channel === idx)
          const detail = channelDetails?.[idx]
          const isInactive = isHardwareBrainBit && detail && !detail.active
          const q = isInactive
            ? 'no-contact'
            : detail?.validatedQuality ?? item?.quality ?? (isHardwareBrainBit ? 'no-contact' : 'good')
          const impedanceText = isInactive
            ? 'Inactive'
            : isHardwareBrainBit
              ? detail?.contactStaleHint
                ? 'Live (re-check)'
                : formatBrainBitImpedance(detail?.impedanceOhms ?? item?.impedance ?? null, detail?.resistAgeSec).text
              : (item?.impedance ?? 10_000) >= 200_000
                ? 'Open'
                : `${((item?.impedance ?? 10_000) / 1000).toFixed(1)}kΩ`

          return (
            <div
              key={ch}
              className={styles.contactItem}
              title={detail?.issues.length ? detail.issues.join(' · ') : undefined}
            >
              <span className={[styles.contactDot, styles[`q-${q}`]].join(' ')} />
              <span className={styles.contactName}>{ch}</span>
              <span className={styles.contactOhms}>{impedanceText}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
