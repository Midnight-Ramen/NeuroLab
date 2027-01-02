import { useEffect, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ReturnToSimulation } from '@/common/components/ReturnToSimulation'
import { Route, Timer, Blocks, Maximize, RotateCcw } from 'lucide-react'
import { games } from '@/services/games/protocol'
import { GameSession } from '@/services/games/GameSession'
import { liveGameEnabled, liveGameValue } from '@/services/games/EmgPreflight'
import { readFeature, type Mapping, type Source } from '@/services/games/InputMapper'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { signalSessionService } from '@/services/signals/SignalSessionService'
import { safetyManager } from '@/services/safety/SafetyManager'
import styles from './Studio.module.css'


const local = ['http://127.0.0.1:4173','http://127.0.0.1:5173','http://localhost:5173','http://localhost:4173'].includes(location.origin)
export default function GameStudio() {
  const [game,setGame] = useState<typeof games[number]>(games[0])
  const neuro = game.id === 'neurojump'
  const origin = neuro ? 'http://127.0.0.1:4175' : 'http://127.0.0.1:4174'
  const [pattern,setPattern] = useState(() => signalRuntime.emg.getConfig().preset)
  const [level,setLevel] = useState(1)
  const [mapping,setMapping] = useState<Mapping>({ source: 'emg', band: 'alpha', action: 'speed', high: .65, low: .3 })
  const [session, setSession] = useState(() => String(crypto.randomUUID()))
  const manager = useRef<GameSession | null>(null), viewport = useRef<HTMLDivElement>(null)
  const [,refresh] = useReducer(n => n+1,0)
  const [error,setError] = useState('')
  const active = manager.current
  function reconnect() { manager.current?.dispose(); manager.current = null; setError(''); setSession(crypto.randomUUID()) }
  function configure(change: Partial<Mapping>) {
    const next = { ...mapping, ...change }
    active?.configure(next)
    setMapping(next)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!neuro || e.code !== 'Space') return
      if (e.type === 'keyup') { manager.current?.press(false); return }
      if (manager.current?.state !== 'playing' || (e.target instanceof HTMLElement && e.target.matches('input,select,button'))) return
      e.preventDefault()
      if (!e.repeat) manager.current.press(true)
    }
    window.addEventListener('keydown',key)
    window.addEventListener('keyup',key)
    return () => { window.removeEventListener('keydown',key); window.removeEventListener('keyup',key) }
  },[neuro])
  useEffect(() => {
    if (!local) return
    const timer = window.setTimeout(() => {
      if (!manager.current) setError('Endpoint unavailable. Check the local server.')
    },15000)
    return () => clearTimeout(timer)
  },[session])
  useEffect(() => {
    const blur = () => manager.current?.pause('Window lost focus')
    window.addEventListener('blur',blur)
    return () => { window.removeEventListener('blur',blur); manager.current?.dispose(); manager.current = null }
  },[])
  const t = signalSessionService.getTelemetry(), source = mapping.source, state = active?.state ?? 'connecting'
  const available = mapping.live ? neuro && liveGameValue() !== null : readFeature(t,mapping,false) !== null
  const invalid = !(mapping.low >= 0 && mapping.high <= 1 && mapping.low < mapping.high)
  const params = new URLSearchParams({ host: location.origin, session, game: game.id, release: game.release })
  return <section className={styles.studio}>
    <header aria-label="Game library">{games.map(next => {
      const Icon = next.id === 'relay' ? Route : next.id === 'tempo' ? Timer : Blocks
      return <button key={next.id} aria-pressed={game.id === next.id} onClick={() => {
        if (next.id === game.id) return
        reconnect()
        setGame(next)
        setMapping(m => ({ ...m, live:false, action:next.id === 'neurojump' ? 'jump' : 'speed',
          ...(next.id === 'neurojump' && m.source === 'emg' ? { low: .2, high: .35 } : {}) }))
      }}><Icon size={28}/>{next.title}</button>
    })}</header>
    <div className={styles.settings}>
      <label>Input source<select value={mapping.live ? 'live' : source} onChange={e => configure(e.target.value === 'live' ? {source:'emg', live:true, action:'jump'} : {source:e.target.value as Source, live:false})}>
        {neuro && liveGameEnabled() && <option value="live">Spiker:bit muscle control</option>}
        <option value="emg">Muscle activity (EMG)</option><option value="eeg">Brain waves (EEG)</option><option value="keyboard">Keyboard</option></select></label>
      {neuro && !mapping.live && source === 'emg' && <label>Simulated EMG<select aria-label="Simulated EMG" value={pattern} onChange={e => {
        const preset = e.target.value as typeof pattern
        setPattern(preset)
        signalRuntime.emg.updateConfig({preset})
        viewport.current?.focus()
      }}>
        <option value="idle">Rest</option><option value="moderate">Moderate</option>
        <option value="strong">Flex</option><option value="intermittent">Burst cycle</option>
      </select></label>}
      {source === 'eeg' && <label>Band<select value={mapping.band} onChange={e => configure({band:e.target.value})}>{['delta','theta','alpha','beta','gamma'].map(b => <option key={b}>{b}</option>)}</select></label>}
      <label>Action<select aria-label="Action" disabled={mapping.live} value={mapping.action} onChange={e => configure({action:e.target.value as Mapping['action']})}>
        <option value="speed">Proportional speed</option>{game.capabilities.some(c => c === 'jump') && <option value="jump">Threshold pulse</option>}</select></label>
      {!mapping.live && mapping.action === 'jump' && (['low','high'] as const).map(k => <label key={k}>{k === 'low' ? 'Release' : 'Activation'} threshold (%)
        <input type="number" min="0" max="100" step="1" value={Number.isFinite(mapping[k]) ? Math.round(mapping[k]*100) : ''} onChange={e => configure({[k]:e.target.valueAsNumber/100})}/></label>)}
      {neuro && !mapping.live && source === 'emg' && mapping.action === 'jump' &&
        <button title="Restore 20% release and 35% activation" aria-label="Reset practice thresholds" onClick={() => configure({low:.2, high:.35})}><RotateCcw size={16}/></button>}
      {source === 'keyboard' && <button onKeyDown={e => { if (active && [' ','Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) active.press(true) } }}
        onKeyUp={() => { active?.press(false) }} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); active?.press(true) }}
        onLostPointerCapture={() => { active?.press(false) }} onBlur={() => { active?.press(false) }}>Hold for activation</button>}
      {invalid && !mapping.live && <span role="alert">Choose 0% &le; release &lt; activation &le; 100%.</span>}
      <label>{mapping.live ? 'Live activation' : source === 'keyboard' ? 'Key activation' : 'Simulated activation'} {Math.round((active?.value ?? 0)*100)}%<meter min="0" max="1" value={active?.value ?? 0}/></label>
      <ReturnToSimulation selected={mapping.live} onSwitch={() => {
        manager.current?.pause('Source changed')
        configure({live:false, source:'emg'})
      }}/>
      {mapping.live && <Link to="/devices?device=spikerbit">Calibrate in Devices</Link>}
    </div>
    <p>{mapping.live ? 'Authenticated Spiker:bit only. Calibrate and set thresholds in Devices. Relax before each jump.' : source !== 'keyboard' && t.sourceKind === 'hardware'
      ? 'Live signals stay out of games. Choose Keyboard or return to simulation.'
      : neuro && mapping.action === 'jump'
      ? source === 'keyboard' ? 'Press Space to jump. Release before the next jump.'
        : source === 'eeg' ? 'Simulated EEG: cross the activation threshold after returning below release.'
        : invalid ? 'Set release below activation.'
        : state !== 'playing' ? 'Start at Rest. Choose Flex to jump, then Rest before the next jump.'
        : !available ? 'Waiting for simulated EMG.'
        : (active?.value ?? 0) <= mapping.low ? 'At rest. Choose Flex to jump.' : 'Choose Rest before the next jump.'
      : game.objective}</p>
    <div className={styles.player} ref={viewport} tabIndex={-1}>
    <div className={styles.stage}>
      {local ? <iframe key={session} title={game.title} src={origin+(neuro ? '/#' : '/mock.html#')+params}
        sandbox="allow-scripts allow-same-origin" allow="bluetooth 'none'; camera 'none'; microphone 'none'; usb 'none'; serial 'none'"
        referrerPolicy="no-referrer" onLoad={e => {
          setError('')
          if (manager.current) { manager.current.dispose(); return }
          manager.current = new GameSession(e.currentTarget,game,mapping,origin,session,refresh); refresh()
        }} /> : <p>Local reference games are unavailable on this origin.</p>}
      {local && neuro && state !== 'playing' && <div className={styles.curtain}>
        <strong>{state === 'connecting' ? (error ? 'NeuroJump unavailable' : 'Loading NeuroJump') : state === 'closed' ? 'Connection closed' :
          state === 'paused' ? 'Paused' : active?.phase === 'completed' ? 'Level complete' : 'NeuroJump'}</strong>
        <span>{state === 'closed' || (state === 'connecting' && error) ? 'No active session on port 4175' :
          state === 'connecting' ? 'Waiting for the local game' :
          available ? (state === 'paused' ? 'Resume when ready' : 'Choose a level and press Play') : 'Waiting for available input'}</span>
      </div>}
      <button title="Fullscreen"  aria-label="Fullscreen" onClick={() => {
        viewport.current?.focus()
        if (document.fullscreenElement) void document.exitFullscreen()
        else void viewport.current?.requestFullscreen().catch(() => setError('Fullscreen unavailable'))
      }}><Maximize size={17}/></button>
    </div>
    <div className={styles.controls}>
      {neuro && <label>Level <select value={level} disabled={state !== 'ready'} onChange={e => setLevel(Number(e.target.value))}>
        {[1,2,3,4].map(n => <option key={n}>{n}</option>)}</select></label>}
      <button disabled={state !== 'ready' || !available} onClick={() => {
        if (active) { active.level = level; active.play(); viewport.current?.focus() }
      }}>Play</button>
      <button disabled={state !== 'playing'} onClick={() => active?.pause('Manual pause')}>Pause</button>
      <button disabled={state !== 'paused' || !available} onClick={() => {
        if (active) { active.level = level; active.play(); viewport.current?.focus() }
      }}>Resume</button>
      <button title="Reset game" aria-label="Reset game" onClick={() => active?.reset()}><RotateCcw size={16}/></button>
      {neuro && <button className={styles.stop} onClick={() => safetyManager.emergencyStop('Game Studio STOP')}>STOP</button>}
      {(state === 'closed' || error) && <button onClick={reconnect}>Reconnect</button>}
      <output aria-label="Session diagnostics">{state} · {error || active?.reason || 'Waiting for local endpoint'}</output>
      {neuro && <span className={styles.score}>Score {active?.score ?? 0} / Jumps {active?.jumps ?? 0}</span>}
    </div>
    </div>
    <footer>{source === 'keyboard' ? 'Keyboard' : (t.isSimulated ? 'Simulated' : 'Hardware')+' · '+t.streamQuality[source]} · {available ? 'Available' : 'Unavailable'} · {source === 'keyboard' ? 'No calibration required' : t.calibration[source] && (source === 'emg' || mapping.band === 'alpha') ? 'Calibrated' : 'Default scaling'} <details><summary>Game details</summary>API {active?.api || 'pending'} / Release {game.release}</details></footer>
  </section>
}
