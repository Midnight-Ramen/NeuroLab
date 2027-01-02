import { useMemo } from 'react'
import { Badge } from '@/common/components/Badge'
import type { SignalQuality } from '@/common/types/signal.types'
import { computePeakToPeakUv } from '../experimentCalculations'
import styles from './ExperimentShared.module.css'

interface GuidedWaveformViewProps {
  label: string
  data: readonly number[]
  color?: string
  scaleUv?: number
  centerDc?: boolean
  quality?: SignalQuality
  unit?: string
}

export function GuidedWaveformView({
  label,
  data,
  color = '#8B5CF6',
  scaleUv = 100,
  centerDc = true,
  quality,
  unit = 'µV',
}: GuidedWaveformViewProps) {
  const pathData = useMemo(() => {
    const count = data.length
    if (count < 2) return 'M 0 38 L 320 38'
    let mean = 0
    if (centerDc) {
      let sum = 0
      for (let i = 0; i < count; i += 1) sum += data[i] ?? 0
      mean = sum / count
    }
    const pts: string[] = []
    const step = Math.max(1, Math.floor(count / 160))
    for (let i = 0; i < count; i += step) {
      const x = (i / Math.max(1, count - 1)) * 320
      const centered = (data[i] ?? 0) - mean
      const norm = Math.max(-1, Math.min(1, centered / Math.max(1, scaleUv)))
      const y = 38 - norm * 32
      pts.push(`${pts.length === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
    }
    return pts.join(' ')
  }, [data, scaleUv, centerDc])

  const peakToPeak = useMemo(() => computePeakToPeakUv(data), [data])

  return (
    <div className={styles.waveWrap}>
      <div className={styles.waveLabelRow}>
        <strong>{label}</strong>
        <span>
          {peakToPeak} {unit}pp
          {quality ? (
            <>
              {' '}
              <Badge
                size="sm"
                variant={
                  quality === 'good'
                    ? 'connected'
                    : quality === 'fair'
                      ? 'default'
                      : 'error'
                }
              >
                {quality}
              </Badge>
            </>
          ) : null}
        </span>
      </div>
      <svg
        className={styles.waveSvg}
        viewBox="0 0 320 76"
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label} live waveform (${peakToPeak} ${unit} peak-to-peak)`}
      >
        <line x1="0" y1="38" x2="320" y2="38" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
        <path d={pathData} fill="none" stroke={color} strokeWidth="2" />
      </svg>
    </div>
  )
}
