import type { idle } from '@/services/programming/Runner'

type Output = ReturnType<typeof idle>

// Only render fresh live frames. A fast rise and slower release keep short
// flexes visible. The runner, thresholds and safety checks never see this state.
export function previewFilter() {
  let angle: number | undefined
  let lit: Output | undefined
  let until = 0
  return {
    reset() {
      angle = lit = undefined
      until = 0
    },
    render(output: Output, now: number) {
      angle ??= output.angle
      angle += (output.angle - angle) * (output.angle > angle ? 0.55 : 0.25)
      if (output.led) {
        lit = { ...output }
        until = now + 200
      }
      const display = { ...output, angle: Math.round(angle) }
      if (lit && now < until && !output.led && output.pattern === 'clear') {
        return { ...display, led: true, pattern: lit.pattern, color: lit.color }
      }
      return display
    },
  }
}
