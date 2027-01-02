import { ReturnToSimulation } from '@/common/components/ReturnToSimulation'
import { Bot, Fan } from 'lucide-react'
import type { Frame, idle } from '@/services/programming/Runner'
import s from './CodeStudioPage.module.css'

const patterns: Record<string, string> = {
  heart: '01010' + '11111' + '11111' + '01110' + '00100',
  smile: '00000' + '01010' + '00000' + '10001' + '01110',
  arrow: '00100' + '01110' + '10101' + '00100' + '00100',
  check: '00000' + '00001' + '00010' + '10100' + '01000',
}
const colors = { red: '#ff535d', green: '#22d79e', blue: '#499fff' }
export default function Preview({
  out,
  live,
  frame,
  level,
  setLevel,
  alphaMode,
  alphaGain,
  setAlphaGain,
  setLive,
}: {
  out: ReturnType<typeof idle>
  live: boolean
  frame: Frame | null
  level: number
  setLevel: (n: number) => void
  alphaMode: boolean
  alphaGain: number
  setAlphaGain: (n: number) => void
  setLive: (v: boolean) => void
}) {
  const color = colors[out.color]
  return (
    <aside className={s.preview}>
      <h2>Input</h2>
      <select
        value={live ? 'live' : 'synthetic'}
        aria-label="Preview input"
        onChange={(e) => setLive(e.target.value === 'live')}
      >
        <option value="synthetic">Synthetic EEG + EMG</option>
        <option value="live">Live Spiker:bit · read only</option>
      </select>
      <ReturnToSimulation selected={live} onSwitch={() => setLive(false)} />
      {!frame ? (
        <small>{live ? 'Start and calibrate EMG in Devices.' : 'Waiting for synthetic signals'}</small>
      ) : (
        <div className={s.values}>
          <span>EMG {Math.round(frame.activation)}%</span>
          {!live && <span>Alpha {Math.round(frame.bands.alpha)}%</span>}
        </div>
      )}
      {!live && (
        <input
          aria-label={alphaMode ? 'Synthetic alpha gain' : 'Synthetic muscle contraction'}
          title={alphaMode ? 'Synthetic alpha gain' : 'Synthetic muscle contraction'}
          type="range"
          min="0"
          max="100"
          value={alphaMode ? alphaGain * 50 : level}
          onChange={(e) => alphaMode ? setAlphaGain(+e.target.value / 50) : setLevel(+e.target.value)}
        />
      )}
      {!live && !alphaMode && (
        <div role="group" aria-label="Simulated contraction" className={s.presets}>
          {(['Rest', 'Half', 'Flex'] as const).map((label, i) => (
            <button key={label} aria-pressed={level === i * 50} onClick={() => setLevel(i * 50)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <div className={s.panel}>
        <h2>Virtual output</h2>
        <div className={s.values}>
          <b>LED</b>
          <span>
            <i style={{ background: out.led ? color : undefined }} />
            {out.led ? 'On' : 'Off'}
          </span>
        </div>
        <div className={s.matrix} role="img" aria-label={'Matrix ' + out.pattern}>
          {Array.from({ length: 25 }, (_, i) => (
            <i
              key={i}
              style={
                patterns[out.pattern]?.[i] === '1'
                  ? { background: color, boxShadow: '0 0 8px ' + color + '75' }
                  : undefined
              }
            />
          ))}
        </div>
      </div>
      <div className={s.values}>
        <b>Servo</b>
        <strong>{out.angle}°</strong>
      </div>
      <div className={s.dial}>
        <i style={{ transform: 'rotate(' + out.angle + 'deg)' }} />
      </div>
      <div className={s.values}>
        <Fan size={34} className={out.motor ? s.spin : undefined} style={{ animationDuration: 80 / Math.max(1,out.motor) + 's' }} />
        Motor<strong>{out.motor}%</strong>
      </div>
      <div className={s.values}>
        <Bot />
        Robot<strong>{out.robot}</strong>
      </div>
    </aside>
  )
}
