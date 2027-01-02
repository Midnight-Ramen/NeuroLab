import { signalSessionService as signals } from '../signals/SignalSessionService'
import { Channel, initMs, leaseMs, type Manifest } from './protocol'
import { InputMapper, readFeature, type Mapping } from './InputMapper'
import { EmgPreflight, liveGameValue } from './EmgPreflight'

export type State = 'connecting' | 'ready' | 'playing' | 'paused' | 'closed'
export class GameSession {
  state: State = 'connecting'
  reason = 'Negotiating capabilities'
  value = 0
  key = false
  level = 1
  api = ''
  score = 0
  phase = ''
  jumps = 0
  private pressed = false
  private calibration = ''
  private channel: Channel
  private mapper = new InputMapper()
  private liveGate = new EmgPreflight(() => this.pause('Live signal interrupted'))
  private timer: number
  private unsubscribe: () => void
  private deadline = performance.now() + initMs
  private pending = new Map<string, number>()
  private init: string
  private lastTick = -Infinity
  private observer: MutationObserver
  constructor(readonly frame: HTMLIFrameElement, readonly game: Manifest, public mapping: Mapping,
    origin: string, session: string, private changed: () => void) {
    this.channel = new Channel(game, session, frame.contentWindow!, origin, true)
    this.init = this.channel.send('initialize')
    window.addEventListener('message', this.receive)
    document.addEventListener('visibilitychange', this.visibility)
    frame.addEventListener('load', this.dispose)
    this.observer = new MutationObserver(() => { if (!frame.isConnected) this.dispose() })
    this.observer.observe(document.body, { childList: true, subtree: true })
    this.unsubscribe = signals.subscribeTelemetry(this.check)
    this.timer = window.setInterval(this.tick, 50)
  }
  private receive = (event: MessageEvent) => {
    const now = performance.now()
    if (now >= this.deadline) { this.dispose(); return }
    const m = this.channel.read(event, now)
    if (!m) return
    if (this.state === 'connecting' && m.kind === 'ready' && m.id === this.init) {
      this.api = String(m.payload.apiVersion)
      this.state = 'ready'; this.reason = 'Capabilities verified'
      this.syncCalibration()
    } else if (m.kind === 'error' || m.kind === 'disposed') {
      this.dispose()
      this.reason = String(m.payload.code ?? 'Game closed')
      this.changed()
      return
    } else if (this.state === 'connecting') return
    else if (m.kind === 'signalInterrupted') { this.pause('Game suspended: ' + m.payload.reason); return }
    else if (m.kind === 'ack') {
      const sent = this.pending.get(m.id)
      if (sent === undefined || now - sent >= leaseMs || !this.pending.delete(m.id) || !m.payload.accepted) return
    } else {
      if (m.kind === 'state' || m.kind === 'levelComplete') {
        this.score = Number(m.payload.score)
        this.phase = String(m.payload.state ?? 'completed')
        if (m.kind === 'levelComplete' && this.state === 'playing') {
          this.pause('Level complete')
          this.state = 'ready'
        }
      }
      if (m.kind === 'jump') this.jumps++
      this.changed()
      return
    }
    this.deadline = now + leaseMs
    this.changed()
  }
  private syncCalibration() {
    if (this.game.id !== 'neurojump' || this.state !== 'ready' || this.phase === 'completed') return
    const stage = this.feature() === null ? 'baseline' : 'ready'
    if (stage === this.calibration) return
    this.calibration = stage
    this.channel.send('calibration', { stage, progress: stage === 'ready' ? 1 : 0 })
  }
  press(down: boolean) {
    if (this.mapping.live) return
    if (!down) { this.pressed = false; this.key = false; return }
    if (this.pressed || this.state !== 'playing' || document.hidden || performance.now() >= this.deadline || this.feature() === null) return
    this.pressed = true
    if (this.mapping.source === 'keyboard') this.key = true
    if (this.game.id === 'neurojump' && (this.mapping.action === 'speed' || this.mapping.source === 'keyboard')) {
      this.channel.send('jump', { strength: 1 })
    }
  }
  configure(mapping: Mapping) {
    this.pause('Mapping changed')
    this.mapping = mapping
    this.calibration = ''
    this.changed()
  }
  private feature() {
    if (this.mapping.live) return this.game.id === 'neurojump' && this.mapping.action === 'jump' && this.mapping.source === 'emg' ? liveGameValue() : null
    return readFeature(signals.getTelemetry(), this.mapping, this.key)
  }
  private check = () => {
    if (this.state === 'playing' && this.feature() === null) this.pause('STOP or unavailable input')
  }
  private visibility = () => { if (document.hidden) this.pause('Hidden workspace') }
  private tick = () => {
    const now = performance.now()
    if (!this.frame.isConnected || now >= this.deadline) { this.dispose(); return }
    if (this.state === 'connecting' || now - this.lastTick < 95) return
    this.lastTick = now
    this.check()
    this.syncCalibration()
    const value = this.feature()
    this.value = value ?? 0
    for (const [id,time] of this.pending) if (now - time >= leaseMs) this.pending.delete(id)
    this.pending.set(this.channel.send('signal', { available: value !== null && !document.hidden, quality: value === null ? 0 : 1 }), now)
    if (this.state === 'playing' && value !== null) {
      const keyboardPulse = this.game.id === 'neurojump' && this.mapping.source === 'keyboard' && this.mapping.action === 'jump'
      const action = this.mapping.live ? this.liveGate.poll('jump') : keyboardPulse ? undefined : this.mapper.map(value, this.mapping)
      if (this.mapping.live && action === null) { this.pause('Live input expired'); return }
      if (action) this.channel.send(action.command, action.payload)
    }
    this.changed()
  }
  play() {
    if ((this.state !== 'ready' && this.state !== 'paused') || document.hidden || this.feature() === null || performance.now() >= this.deadline) return
    if (this.mapping.live && !this.liveGate.resume()) return
    this.pending.set(this.channel.send('signal', { available: true, quality: 1 }), performance.now())
    if (this.state === 'paused') this.channel.send('resume')
    else this.channel.send('start', this.game.id === 'neurojump' ? { level: this.level } : {})
    this.state = 'playing'; this.reason = 'Active'; this.changed()
  }
  pause(reason: string) {
    this.liveGate.pause()
    this.pressed = false; this.key = false; this.mapper.clear(); this.value = 0
    if (this.state !== 'playing') return
    this.pending.clear()
    this.channel.send('signal', { available: false, quality: 0 })
    this.channel.send('pause'); this.state = 'paused'; this.reason = reason; this.changed()
  }
  reset() {
    if (!['ready','paused','playing'].includes(this.state)) return
    this.phase = ''; this.calibration = ''; this.score = 0; this.jumps = 0
    this.pause('Reset'); this.channel.send('reset'); this.state = 'ready'; this.reason = 'Reset'; this.changed()
  }
  dispose = () => {
    if (this.state === 'closed') return
    this.pause('Disconnected'); this.channel.send('dispose'); this.pending.clear()
    this.state = 'closed'; this.reason = 'Disconnected; reconnect required'
    clearInterval(this.timer); this.unsubscribe(); this.observer.disconnect()
    document.removeEventListener('visibilitychange', this.visibility)
    window.removeEventListener('message', this.receive); this.frame.removeEventListener('load', this.dispose)
    this.changed()
  }
}
