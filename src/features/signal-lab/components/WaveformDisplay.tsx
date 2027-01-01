import { useEffect, useRef } from 'react'
import styles from './SignalLabComponents.module.css'

interface WaveformDisplayProps {
  data: ArrayLike<number>
  color: string
  running: boolean
  height?: number
  scaleMax?: number
  unitLabel?: string
  /** Revision counter incremented on each sample batch to redraw canvas without cloning arrays */
  revision?: number
  /** Optional normalized threshold [0..1] or scaled level to draw reference marker */
  thresholdValue?: number
  thresholdLabel?: string
  centerDc?: boolean
  dropoutActive?: boolean
  label?: string
}

export function WaveformDisplay({
  data,
  color,
  running,
  height = 46,
  scaleMax = 100,
  unitLabel,
  revision = 0,
  thresholdValue,
  thresholdLabel,
  centerDc = false,
  dropoutActive = false,
  label = 'Signal waveform',
}: WaveformDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !running || dropoutActive) return

    let rafId = 0
    rafId = window.requestAnimationFrame(() => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const width = canvas.clientWidth > 0 ? canvas.clientWidth : 420
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const targetW = Math.round(width * dpr)
      const targetH = Math.round(height * dpr)

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }

      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, width, height)

      const mid = height / 2
      const yScale = height / 2.25

      // Zero baseline
      ctx.strokeStyle = '#E2E5EF'
      ctx.lineWidth = 1
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(0, mid)
      ctx.lineTo(width, mid)
      ctx.stroke()
      ctx.setLineDash([])

      // Optional symmetrical threshold reference for EMG
      if (thresholdValue !== undefined && thresholdValue > 0) {
        const threshOffset = Math.min(height / 2 - 3, thresholdValue * yScale)
        ctx.strokeStyle = '#F59E0B'
        ctx.lineWidth = 1
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        ctx.moveTo(0, mid - threshOffset)
        ctx.lineTo(width, mid - threshOffset)
        ctx.moveTo(0, mid + threshOffset)
        ctx.lineTo(width, mid + threshOffset)
        ctx.stroke()
        ctx.setLineDash([])
      }

      const len = data.length
      if (len > 1) {
        let mean = 0
        if (centerDc) {
          for (let i = 0; i < len; i += 1) {
            mean += data[i] ?? 0
          }
          mean /= len
        }
        ctx.strokeStyle = color
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        for (let i = 0; i < len; i += 1) {
          const x = (i / (len - 1)) * width
          const rawVal = (data[i] ?? 0) - mean
          const y = Math.max(2, Math.min(height - 2, mid - (rawVal / scaleMax) * yScale))
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      ctx.restore()
    })

    return () => window.cancelAnimationFrame(rafId)
  }, [centerDc, color, data, dropoutActive, height, revision, running, scaleMax, thresholdValue])

  if (dropoutActive) {
    return (
      <div className={styles.waveformDropout} style={{ height: `${height}px` }}>
        <span>No contact / signal dropout — output safety inhibited</span>
      </div>
    )
  }

  if (!running) {
    return (
      <div className={styles.waveformPaused} style={{ height: `${height}px` }}>
        <span>Stream paused — click Resume Stream</span>
      </div>
    )
  }

  return (
    <div className={styles.waveformBox}>
      <canvas
        ref={canvasRef}
        className={styles.waveformCanvas}
        style={{ width: '100%', height: `${height}px`, display: 'block' }}
        role="img"
        aria-label={label}
      />
      {thresholdLabel && (
        <span className={styles.thresholdTag}>{thresholdLabel}</span>
      )}
      {unitLabel && <span className={styles.unitTag}>{unitLabel}</span>}
    </div>
  )
}
