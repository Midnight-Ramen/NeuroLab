import { useEffect, useRef } from 'react'
import type { SpectrumBin } from '@/common/types/signal.types'
import styles from './SignalLabComponents.module.css'

interface SpectrumChartProps {
  spectrum: SpectrumBin[]
  peakFreqHz: number
  notch60Hz: boolean
  running: boolean
  dropoutActive?: boolean
}

const BAND_SHADES = [
  { min: 0.5, max: 4, color: 'rgba(139, 92, 246, 0.08)' },
  { min: 4, max: 8, color: 'rgba(6, 182, 212, 0.08)' },
  { min: 8, max: 12, color: 'rgba(118, 86, 216, 0.14)' },
  { min: 12, max: 30, color: 'rgba(16, 185, 129, 0.08)' },
  { min: 30, max: 65, color: 'rgba(245, 158, 11, 0.08)' },
] as const

export function SpectrumChart({
  spectrum,
  peakFreqHz,
  notch60Hz,
  running,
  dropoutActive = false,
}: SpectrumChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !running || (!dropoutActive && spectrum.length < 2)) return

    const rafId = window.requestAnimationFrame(() => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const width = canvas.clientWidth > 0 ? canvas.clientWidth : 520
      const height = 104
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

      const maxHz = 65
      const padLeft = 6
      const padRight = 6
      const padTop = 8
      const padBottom = 18
      const plotW = Math.max(10, width - padLeft - padRight)
      const plotH = Math.max(10, height - padTop - padBottom)
      const xForHz = (hz: number) => padLeft + (hz / maxHz) * plotW

      // Shaded EEG frequency band regions
      for (const shade of BAND_SHADES) {
        const x1 = xForHz(shade.min)
        const x2 = xForHz(shade.max)
        ctx.fillStyle = shade.color
        ctx.fillRect(x1, padTop, Math.max(1, x2 - x1), plotH)
      }

      // 60 Hz mains marker
      const x60 = xForHz(60)
      ctx.strokeStyle = notch60Hz ? '#16A34A' : '#9CA3AF'
      ctx.lineWidth = 1
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(x60, padTop)
      ctx.lineTo(x60, padTop + plotH)
      ctx.stroke()
      ctx.setLineDash([])

      if (dropoutActive) {
        ctx.strokeStyle = '#DC3545'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(padLeft, padTop + plotH - 2)
        ctx.lineTo(padLeft + plotW, padTop + plotH - 2)
        ctx.stroke()
      } else {
        // Normalize spectrum against peak PSD for clean responsive scale
        let maxPower = 1
        for (const bin of spectrum) {
          if (bin.power > maxPower) maxPower = bin.power
        }

        ctx.strokeStyle = '#7656D8'
        ctx.lineWidth = 1.8
        ctx.lineJoin = 'round'
        ctx.beginPath()
        spectrum.forEach((bin, i) => {
          const x = xForHz(bin.freqHz)
          const norm = Math.min(1, Math.max(0, bin.power / maxPower))
          const y = padTop + plotH - norm * (plotH - 4)
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.stroke()
      }

      // Axis frequency ticks
      ctx.fillStyle = '#8891A5'
      ctx.font = '10px "JetBrains Mono", monospace'
      for (const hz of [0, 10, 20, 30, 40, 50, 60]) {
        const x = xForHz(hz)
        ctx.fillText(`${hz}Hz`, Math.min(width - 28, Math.max(2, x - 8)), height - 4)
      }

      ctx.restore()
    })

    return () => window.cancelAnimationFrame(rafId)
  }, [dropoutActive, notch60Hz, running, spectrum])

  return (
    <div className={styles.spectrumWrap}>
      <div className={styles.spectrumMeta}>
        <span>Welch PSD (256-pt Hann, 50% overlap · 0.5–65 Hz)</span>
        <span className={styles.spectrumPeak}>
          Peak: <strong>{dropoutActive ? '—' : `${peakFreqHz.toFixed(1)} Hz`}</strong>
          {' · '}
          {notch60Hz ? '60 Hz Notch ON' : '60 Hz Notch OFF'}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        className={styles.spectrumCanvas}
        style={{ width: '100%', height: '104px', display: 'block' }}
        role="img"
        aria-label="EEG Welch power spectral density spectrum"
      />
    </div>
  )
}
