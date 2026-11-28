import { Info } from 'lucide-react'
import type { FrequencyBandPower } from '@/common/types/signal.types'
import { Badge } from '@/common/components/Badge'
import styles from './SignalLabComponents.module.css'

const BAND_META: Record<FrequencyBandPower['band'], { label: string; range: string; color: string }> = {
  delta: { label: 'Delta', range: '0.5–4 Hz', color: '#8B5CF6' },
  theta: { label: 'Theta', range: '4–8 Hz', color: '#06B6D4' },
  alpha: { label: 'Alpha', range: '8–12 Hz', color: '#7656D8' },
  beta: { label: 'Beta', range: '12–30 Hz', color: '#10B981' },
  gamma: { label: 'Gamma', range: '30–100 Hz', color: '#F59E0B' },
}

interface FrequencyBandsProps {
  bands: FrequencyBandPower[]
}

export function FrequencyBands({ bands }: FrequencyBandsProps) {
  return (
    <div className={styles.bandSection}>
      <div className={styles.subHeader}>
        <h3 className={styles.subTitle}>Frequency Band Power</h3>
        <Badge variant="simulated" size="sm">Synthetic Preview</Badge>
      </div>
      <div className={styles.bandGrid}>
        {bands.map(({ band, power, powerDb }) => {
          const meta = BAND_META[band]
          return (
            <div key={band} className={styles.bandCard}>
              <div className={styles.bandName} style={{ color: meta.color }}>{meta.label}</div>
              <div className={styles.bandRange}>{meta.range}</div>
              <div className={styles.bandBar}>
                <div
                  className={styles.bandFill}
                  style={{ width: `${Math.round(power * 100)}%`, background: meta.color }}
                />
              </div>
              <div className={styles.bandStats}>
                <span className={styles.bandValue} style={{ color: meta.color }}>
                  {Math.round(power * 100)}%
                </span>
                <span className={styles.bandDb}>{powerDb} dB</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className={styles.bandNote}>
        <Info size={12} />
        <span>
          Phase 5 BrainBit focus and relaxation indices are experimental derived metrics and are not
          scientific or diagnostic measures of mental state.
        </span>
      </div>
    </div>
  )
}
