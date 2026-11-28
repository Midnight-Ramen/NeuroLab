import styles from './SignalLabComponents.module.css'

interface WaveformDisplayProps {
  data: number[]
  color: string
  running: boolean
  height?: number
  scaleMax?: number
  unitLabel?: string
}

export function WaveformDisplay({
  data,
  color,
  running,
  height = 46,
  scaleMax = 100,
  unitLabel,
}: WaveformDisplayProps) {
  if (!running) {
    return (
      <div className={styles.waveformPaused} style={{ height: `${height}px` }}>
        <span>Preview paused — click Start Preview</span>
      </div>
    )
  }

  const width = 420
  const mid = height / 2
  const scale = height / 2.2

  const pts = data.map((v, i) => {
    const x = (i / Math.max(1, data.length - 1)) * width
    const y = mid - (v / scaleMax) * scale
    return `${x.toFixed(1)},${Math.max(2, Math.min(height - 2, y)).toFixed(1)}`
  })

  return (
    <div className={styles.waveformBox}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{ width: '100%', height: `${height}px`, display: 'block' }}
        aria-hidden="true"
      >
        <line
          x1="0"
          y1={mid}
          x2={width}
          y2={mid}
          stroke="var(--color-border)"
          strokeDasharray="3 3"
          strokeWidth="0.7"
        />
        <polyline
          points={pts.join(' ')}
          fill="none"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {unitLabel && <span className={styles.unitTag}>{unitLabel}</span>}
    </div>
  )
}
