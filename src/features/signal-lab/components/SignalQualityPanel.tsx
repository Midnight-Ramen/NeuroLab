import { SlidersHorizontal, Download, Play, Pause } from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import styles from './SignalLabComponents.module.css'

interface SignalQualityPanelProps {
  streaming: boolean
  alphaBias: number
  onAlphaBiasChange: (val: number) => void
  onOpenCalibration: () => void
  onToggleStream: () => void
  onExportSnapshot: () => void
}

export function SignalQualityPanel({
  streaming,
  alphaBias,
  onAlphaBiasChange,
  onOpenCalibration,
  onToggleStream,
  onExportSnapshot,
}: SignalQualityPanelProps) {
  return (
    <div className={styles.sideCard}>
      <div className={styles.subHeader}>
        <h3 className={styles.subTitle}>Signal Quality & Playback</h3>
        <Badge variant="simulated" size="sm">Synthetic</Badge>
      </div>

      <div className={styles.qualityStats}>
        <div className={styles.statRow}>
          <span>Sample rate</span>
          <strong>250 Hz (EEG) / 500 Hz (EMG)</strong>
        </div>
        <div className={styles.statRow}>
          <span>Freshness</span>
          <strong className={streaming ? styles.freshOk : styles.freshIdle}>
            {streaming ? 'Fresh (< 40 ms)' : 'Paused'}
          </strong>
        </div>
        <div className={styles.statRow}>
          <span>Calibration</span>
          <Badge variant="planned" size="sm">Phase 2</Badge>
        </div>
      </div>

      <label className={styles.sliderField}>
        <span>Synthetic Alpha Emphasis: {Math.round(alphaBias * 100)}%</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={alphaBias}
          onChange={e => onAlphaBiasChange(Number(e.target.value))}
        />
      </label>

      <div className={styles.actionStack}>
        <Button variant="secondary" size="sm" fullWidth onClick={onToggleStream}>
          {streaming ? <Pause size={14} /> : <Play size={14} />}
          {streaming ? 'Pause Preview Stream' : 'Resume Preview Stream'}
        </Button>
        <Button variant="secondary" size="sm" fullWidth onClick={onOpenCalibration}>
          <SlidersHorizontal size={14} />
          Calibration Preview (Phase 2)
        </Button>
        <Button variant="outline" size="sm" fullWidth onClick={onExportSnapshot}>
          <Download size={14} />
          Export Synthetic Snapshot
        </Button>
      </div>
      <p className={styles.cardHint}>
        Continuous signal recording & session playback will be implemented in Phase 2.
      </p>
    </div>
  )
}
