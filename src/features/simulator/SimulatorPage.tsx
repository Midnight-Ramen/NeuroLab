import { useEffect, useState } from 'react'
import { Fan, Gauge, Lightbulb, RotateCcw, Maximize2, Minimize2, Play, Pause, Power } from 'lucide-react'
import { useSafety } from '@/app/providers/SafetyContext'
import s from './SimulatorPage.module.css'

const devices = [
  { name: 'Virtual LED', icon: Lightbulb },
  { name: 'Virtual Servo', icon: Gauge },
  { name: 'Virtual Motor', icon: Fan },
] as const
const colors = { off: '#d7daea', red: '#ed4256', green: '#0bab80', blue: '#4076eb' }
type Color = keyof typeof colors

export default function SimulatorPage() {
  const { isStopped } = useSafety()
  const [device, select] = useState(0)
  const [expanded, expand] = useState(false)
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') expand(false) }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  return <section className={s.page}>
    {!expanded && <>
      <h1>Environments</h1>
      <div className={s.choices}>
        {devices.map(({name,icon:Icon}, index) =>
          <button key={name} aria-pressed={device === index} onClick={() => select(index)}>
            <Icon size={28}/>{name}
          </button>)}
      </div>
    </>}
    <header>
      <h2>{devices[device].name}</h2>
      <span>{isStopped ? 'Stopped' : 'Simulation only'}</span>
      <button aria-label={expanded ? 'Collapse' : 'Expand'} title={expanded ? 'Collapse' : 'Expand'} onClick={() => expand(!expanded)}>
        {expanded ? <Minimize2/> : <Maximize2/>}
      </button>
    </header>
    <Controls key={device + ':' + isStopped} device={device} stopped={isStopped} />
  </section>
}

function Controls({ device, stopped }: { device: number; stopped: boolean }) {
  const [value, setValue] = useState(device === 0 ? 85 : 0)
  const [color, change] = useState<Color>('off')
  const [cycling, cycle] = useState(false)
  useEffect(() => {
    if (!cycling || stopped) return
    const timer = window.setInterval(() => change(c => c === 'green' ? 'blue' : c === 'blue' ? 'red' : 'green'), 900)
    return () => clearInterval(timer)
  }, [cycling, stopped])

  return <fieldset className={s.controls} disabled={stopped} aria-label="Virtual controls">
    <div className={s.stage}>
      {device === 0 ? <Lightbulb size={190} strokeWidth={1.2} color={colors[color]} fill={colors[color]} opacity={value / 100}/>
        : device === 1 ? <div className={s.dial}><i style={{transform:'rotate('+value+'deg)'}}/></div>
        : <Fan size={192} className={value ? s.spin : undefined} style={{animationDuration:80 / Math.max(value,1)+'s'}}/>}
    </div>
    <label>{['Brightness','Servo angle','Motor speed'][device]} <b>{value}{device === 1 ? '°' : '%'}</b>
      <input type="range" min={device === 0 ? 10 : 0} max={device === 1 ? 180 : 100}
        value={value} onChange={e => setValue(e.target.valueAsNumber)}/>
    </label>
    <div className={s.row}>
      {device === 0 && <>
        {(Object.keys(colors) as Color[]).map(c => <button key={c} title={c} aria-label={c} aria-pressed={color === c}
          onClick={() => { cycle(false); change(c) }}>
          {c === 'off' ? <Power size={18}/> : <i style={{background:colors[c]}}/>}
        </button>)}
        <button title={cycling ? 'Pause' : 'Cycle Preview'} aria-label={cycling ? 'Pause' : 'Cycle Preview'}
          onClick={() => cycle(!cycling)}>{cycling ? <Pause/> : <Play/>}</button>
      </>}
      <button title="Reset" aria-label="Reset" onClick={() => { cycle(false); change('off'); setValue(device === 0 ? 85 : 0) }}>
        <RotateCcw/>
      </button>
    </div>
  </fieldset>
}
