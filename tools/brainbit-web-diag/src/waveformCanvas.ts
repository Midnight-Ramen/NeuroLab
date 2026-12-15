import { BRAINBIT2_CHANNEL_ORDER } from './brainbitSession'

const COLORS = [
  '#38bdf8',
  '#22d3ee',
  '#34d399',
  '#a3e635',
  '#facc15',
  '#fb923c',
  '#f472b6',
  '#c084fc',
] as const

export function drawEightChannelWaveforms(
  canvas: HTMLCanvasElement,
  channels: Float64Array[],
  scaleUv: number,
  detrendMean: boolean,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const width = canvas.width
  const height = canvas.height
  ctx.fillStyle = '#0b1220'
  ctx.fillRect(0, 0, width, height)

  const rowHeight = height / BRAINBIT2_CHANNEL_ORDER.length
  const labelWidth = 68

  ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

  for (let ch = 0; ch < BRAINBIT2_CHANNEL_ORDER.length; ch++) {
    const top = ch * rowHeight
    const mid = top + rowHeight / 2

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)'
    ctx.beginPath()
    ctx.moveTo(0, top + rowHeight)
    ctx.lineTo(width, top + rowHeight)
    ctx.moveTo(labelWidth, mid)
    ctx.lineTo(width, mid)
    ctx.stroke()

    ctx.fillStyle = COLORS[ch] ?? '#e2e8f0'
    ctx.fillText(`${ch}:${BRAINBIT2_CHANNEL_ORDER[ch]}`, 10, mid + 4)

    const trace = channels[ch]
    if (!trace || trace.length < 2) continue

    let mean = 0
    if (detrendMean) {
      for (let i = 0; i < trace.length; i++) {
        mean += trace[i] ?? 0
      }
      mean /= trace.length
    }

    const plotW = width - labelWidth - 12
    const halfAmp = rowHeight * 0.42
    ctx.strokeStyle = COLORS[ch] ?? '#38bdf8'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    for (let i = 0; i < trace.length; i++) {
      const x = labelWidth + (i / (trace.length - 1)) * plotW
      const uv = (trace[i] ?? 0) - mean
      const clamped = Math.max(-1, Math.min(1, uv / scaleUv))
      const y = mid - clamped * halfAmp
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}
