import { signalSessionService as signals } from '../signals/SignalSessionService'
import { Channel, leaseMs, type Manifest } from './protocol'
import { InputMapper, readFeature, type Mapping } from './InputMapper'

export type State = 'connecting' | 'ready' | 'playing' | 'paused' | 'closed'
export class GameSession {
  state: State = 'connecting'
  reason = 'Negotiating capabilities'
  value = 0
  key = false
  private channel: Channel
  private mapper = new InputMapper()
  private timer: number
  private unsubscribe: () => void
  private deadline = performance.now() + leaseMs
  private pending = new Map<string, number>()
  private init: string
  private lastTick = -Infinity
  private observer: MutationObserver
  constructor(readonly frame: HTMLIFrameElement, readonly game: Manifest, readonly mapping: Mapping,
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
      this.state = 'ready'; this.reason = 'Capabilities verified'
    } else if (m.kind === 'signalInterrupted') { this.pause('Game suspended: ' + m.payload.reason); return }
    else if (m.kind !== 'ack' || !this.pending.delete(m.id) || !m.payload.accepted) return
    this.deadline = now + leaseMs
    this.changed()
  }
  private feature() { return readFeature(signals.getTelemetry(), this.mapping, this.key) }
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
    const value = this.feature()
    this.value = value ?? 0
    for (const [id,time] of this.pending) if (now - time >= leaseMs) this.pending.delete(id)
    this.pending.set(this.channel.send('signal', { available: value !== null && !document.hidden, quality: value === null ? 0 : 1 }), now)
    if (this.state === 'playing' && value !== null) {
      const action = this.mapper.map(value, this.mapping)
      if (action) this.channel.send(action.command, action.payload)
    }
    this.changed()
  }
  play() {
    if ((this.state !== 'ready' && this.state !== 'paused') || document.hidden || this.feature() === null || performance.now() >= this.deadline) return
    this.pending.set(this.channel.send('signal', { available: true, quality: 1 }), performance.now())
    this.channel.send(this.state === 'ready' ? 'start' : 'resume')
    this.state = 'playing'; this.reason = 'Active'; this.changed()
  }
  pause(reason: string) {
    this.key = false; this.mapper.clear(); this.value = 0
    if (this.state !== 'playing') return
    this.channel.send('pause'); this.state = 'paused'; this.reason = reason; this.changed()
  }
  reset() {
    if (!['ready','paused','playing'].includes(this.state)) return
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
