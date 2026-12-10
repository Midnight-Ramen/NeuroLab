export const leaseMs = 750
export const games = [
  { id: 'relay', release: '1.0.0', title: 'Signal Relay', objective: 'Explore proportional movement and threshold crossings.', capabilities: ['speed', 'jump'] },
  { id: 'tempo', release: '1.0.0', title: 'Tempo Track', objective: 'Compare continuous activation with the pace of a moving marker.', capabilities: ['speed'] },
] as const
export type Manifest = typeof games[number]
export type Command = 'initialize' | 'start' | 'resume' | 'pause' | 'reset' | 'dispose' | 'inputs' | 'jump' | 'signal'
export type GameEvent = 'ready' | 'ack' | 'signalInterrupted'
type Packet = Record<string, unknown>
const object = (v: unknown): v is Packet => !!v && typeof v === 'object' && !Array.isArray(v)
const keys = (v: Packet, names: string[]) => Object.keys(v).length === names.length && names.every(k => Object.hasOwn(v, k))
export const unit = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
const identity = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(v)

export class Channel {
  private sent = 0
  private received = 0
  private seen = new Set<string>()
  private since = -Infinity
  private count = 0
  constructor(readonly game: Manifest, readonly session: string, private peer: Window, private origin: string, private host: boolean) {
    if (origin === 'null' || new URL(origin).origin !== origin || !identity(session)) throw Error('Invalid peer')
  }
  send(kind: Command | GameEvent, payload: Packet = {}, requestId = String(crypto.randomUUID())) {
    this.peer.postMessage({ protocol: 'neurolab-games', version: 1, sender: this.host ? 'neurolab-host' : this.game.id + '-game',
      gameId: this.game.id, sessionId: this.session, requestId, sequence: ++this.sent,
      [this.host ? 'command' : 'event']: kind, payload }, this.origin)
    return requestId
  }
  read(e: MessageEvent, now = performance.now()) {
    if (e.origin !== this.origin || e.source !== this.peer) return
    if (now - this.since >= 1000) { this.count = 0; this.since = now }
    if (++this.count > 80) return
    const v: unknown = e.data
    const field = this.host ? 'event' : 'command'
    if (!object(v) || !keys(v, ['protocol','version','sender','gameId','sessionId','requestId','sequence',field,'payload']) ||
      v.protocol !== 'neurolab-games' || v.version !== 1 || v.gameId !== this.game.id || v.sessionId !== this.session ||
      v.sender !== (this.host ? this.game.id + '-game' : 'neurolab-host') || !identity(v.requestId) ||
      typeof v.sequence !== 'number' || !Number.isSafeInteger(v.sequence) || v.sequence <= this.received || !object(v.payload)) return
    const kind = v[field], p = v.payload, id = String(v.requestId)
    if (this.seen.has(id)) return
    const valid = this.host ? (
      kind === 'ready' && keys(p,['apiVersion','capabilities']) && p.apiVersion === this.game.release &&
        Array.isArray(p.capabilities) && p.capabilities.length === this.game.capabilities.length &&
        this.game.capabilities.every(c => (p.capabilities as unknown[]).includes(c)) ||
      kind === 'ack' && keys(p,['accepted']) && typeof p.accepted === 'boolean' ||
      kind === 'signalInterrupted' && keys(p,['reason']) && typeof p.reason === 'string' && ['expired','hidden','unavailable'].includes(p.reason)
    ) : (
      typeof kind === 'string' && ['initialize','start','resume','pause','dispose','reset'].includes(kind) && keys(p,[]) ||
      kind === 'inputs' && keys(p,['speed']) && unit(p.speed) ||
      kind === 'jump' && this.game.capabilities.some(c => c === 'jump') && keys(p,['strength']) && unit(p.strength) && p.strength > 0 ||
      kind === 'signal' && keys(p,['available','quality']) && typeof p.available === 'boolean' && unit(p.quality)
    )
    if (!valid) return
    this.received = v.sequence
    this.seen.add(id)
    if (this.seen.size > 256) this.seen.delete(this.seen.values().next().value!)
    return { kind, payload: p, id }
  }
}
