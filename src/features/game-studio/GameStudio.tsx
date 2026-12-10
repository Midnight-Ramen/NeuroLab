import { useEffect, useReducer, useRef, useState } from 'react'
import { Maximize, RotateCcw } from 'lucide-react'
import { games } from '@/services/games/protocol'
import { GameSession } from '@/services/games/GameSession'
import { readFeature, type Mapping, type Source } from '@/services/games/InputMapper'
import { signalSessionService } from '@/services/signals/SignalSessionService'
import styles from './Studio.module.css'

const origin = 'http://127.0.0.1:4174'
const local = ['http://127.0.0.1:4173','http://127.0.0.1:5173','http://localhost:5173'].includes(location.origin)
export default function GameStudio() {
  const [game,setGame] = useState<typeof games[number]>(games[0])
  const [mapping,setMapping] = useState<Mapping>({ source: 'emg', band: 'alpha', action: 'speed', high: .65, low: .3 })
  const [session, setSession] = useState(() => String(crypto.randomUUID()))
  const manager = useRef<GameSession | null>(null), viewport = useRef<HTMLDivElement>(null)
  const [,refresh] = useReducer(n => n+1,0)
  const [error,setError] = useState('')
  const active = manager.current
  function reconnect() { manager.current?.dispose(); manager.current = null; setError(''); setSession(crypto.randomUUID()) }
  function configure(change: Partial<Mapping>) { reconnect(); setMapping(m => ({ ...m,...change })) }
  useEffect(() => {
    const blur = () => manager.current?.pause('Window lost focus')
    window.addEventListener('blur',blur)
    return () => { window.removeEventListener('blur',blur); manager.current?.dispose(); manager.current = null }
  },[])
  const t = signalSessionService.getTelemetry(), source = mapping.source, state = active?.state ?? 'connecting'
  const available = readFeature(t,mapping,false) !== null
  const params = new URLSearchParams({ host: location.origin, session, game: game.id, release: game.release })
  return <section className={styles.studio}>
    <header><h1>Game Studio</h1><label>Game library <select value={game.id} onChange={e => {
      reconnect(); setGame(games.find(g => g.id === e.target.value)!); setMapping(m => ({ ...m,action:'speed' }))
    }}>{games.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label></header>
    <p>{game.objective}</p>
    <div className={styles.stage} ref={viewport}>
      {local ? <iframe key={session} title={game.title} src={origin+'/mock.html#'+params}
        sandbox="allow-scripts allow-same-origin" allow="bluetooth 'none'; camera 'none'; microphone 'none'; usb 'none'; serial 'none'"
        referrerPolicy="no-referrer" onLoad={e => {
          if (manager.current) { manager.current.dispose(); return }
          manager.current = new GameSession(e.currentTarget,game,mapping,origin,session,refresh); refresh()
        }} /> : <p>Local reference games are unavailable on this origin.</p>}
      <button title="Fullscreen" aria-label="Fullscreen" onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen()
        else void viewport.current?.requestFullscreen().catch(() => setError('Fullscreen unavailable'))
      }}><Maximize size={17}/></button>
    </div>
    <div className={styles.controls}>
      <button disabled={state !== 'ready' || !available} onClick={() => active?.play()}>Start</button>
      <button disabled={state !== 'playing'} onClick={() => active?.pause('Manual pause')}>Pause</button>
      <button disabled={state !== 'paused' || !available} onClick={() => active?.play()}>Resume</button>
      <button title="Reset game" aria-label="Reset game" onClick={() => active?.reset()}><RotateCcw size={16}/></button>
      {state === 'closed' && <button onClick={reconnect}>Reconnect</button>}
      <output aria-label="Session diagnostics">{state} · {error || active?.reason || 'Waiting for local endpoint'}</output>
    </div>
    <div className={styles.settings}>
      <label>Input source<select value={source} onChange={e => configure({source:e.target.value as Source})}>
        <option value="emg">EMG activation</option><option value="eeg">EEG band power</option><option value="keyboard">Keyboard</option></select></label>
      {source === 'eeg' && <label>Band<select value={mapping.band} onChange={e => configure({band:e.target.value})}>{['delta','theta','alpha','beta','gamma'].map(b => <option key={b}>{b}</option>)}</select></label>}
      <label>Action<select aria-label="Action" value={mapping.action} onChange={e => configure({action:e.target.value as Mapping['action']})}>
        <option value="speed">Proportional speed</option>{game.capabilities.some(c => c === 'jump') && <option value="jump">Threshold pulse</option>}</select></label>
      {mapping.action === 'jump' && (['low','high'] as const).map(k => <label key={k}>{k === 'low' ? 'Release' : 'Activation'} threshold
        <input type="number" min="0" max="1" step=".05" value={Number.isFinite(mapping[k]) ? mapping[k] : ''} onChange={e => configure({[k]:e.target.valueAsNumber})}/></label>)}
      {source === 'keyboard' && <button onKeyDown={e => { if (active && [' ','Enter'].includes(e.key)) { e.preventDefault(); active.key = true } }}
        onKeyUp={() => { if (active) active.key = false }} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); if (active) active.key = true }}
        onLostPointerCapture={() => { if (active) active.key = false }} onBlur={() => { if (active) active.key = false }}>Hold for activation</button>}
      <label>Live activation<meter min="0" max="1" value={active?.value ?? 0}/></label>
    </div>
    <footer>{source === 'keyboard' ? 'Keyboard' : (t.isSimulated ? 'Simulated' : 'Hardware')+' · '+t.streamQuality[source]} · {available ? 'Available' : 'Unavailable'} · {source === 'keyboard' ? 'No calibration required' : t.calibration[source] && (source === 'emg' || mapping.band === 'alpha') ? 'Calibrated' : 'Default scaling'} · Contract v1 · Release {game.release}</footer>
  </section>
}
