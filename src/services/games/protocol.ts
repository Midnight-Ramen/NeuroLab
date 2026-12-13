export const leaseMs = 750
export const initMs = 15000
export const apiVersion = '1.0.0'
export const games = [
  { id: 'relay', release: '1.0.0', title: 'Signal Relay', objective: 'Explore proportional movement and threshold crossings.', capabilities: ['speed', 'jump'] },
  { id: 'tempo', release: '1.0.0', title: 'Tempo Track', objective: 'Compare continuous activation with the pace of a moving marker.', capabilities: ['speed'] },
  { id: 'neurojump', release: '0.1.0', title: 'NeuroJump', objective: 'Clear obstacles and collect nodes. Use Space to jump in speed mode.', capabilities: ['jump','speed','levels','calibration','pause'] },
] as const
export type Manifest = typeof games[number]
export type Command = 'initialize' | 'start' | 'resume' | 'pause' | 'reset' | 'dispose' | 'inputs' | 'jump' | 'signal' | 'calibration'
export type GameEvent = 'ready' | 'ack' | 'signalInterrupted' | 'state' | 'error' | 'jump' | 'collect' | 'levelComplete' | 'disposed'
type Packet = Record<string, unknown>
const object = (v: unknown): v is Packet => !!v && typeof v === 'object' && Object.prototype.toString.call(v) === '[object Object]'
const keys = (v: Packet, names: string[]) => Object.keys(v).length === names.length && names.every(k => Object.hasOwn(v, k))
export const unit = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
const identity = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(v)

const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0
const oneOf = (value: unknown, options: string[]) => typeof value === 'string' && options.includes(value)
function gameEvent(kind: unknown, p: Packet, game: Manifest) {
  switch (kind) {
    case 'ready': return keys(p,['apiVersion','capabilities']) && typeof p.apiVersion === 'string' &&
      /^1\.\d{1,6}\.\d{1,6}$/.test(p.apiVersion) && Array.isArray(p.capabilities) &&
      p.capabilities.length <= 32 && new Set(p.capabilities).size === p.capabilities.length &&
      Array.from(p.capabilities).every(c => typeof c === 'string' && /^[a-z-]{1,48}$/.test(c)) &&
      game.capabilities.every(c => (p.capabilities as unknown[]).includes(c))
    case 'ack': return keys(p,['accepted']) && typeof p.accepted === 'boolean'
    case 'signalInterrupted': return keys(p,['reason']) && oneOf(p.reason,['hidden','expired','unavailable','low-quality','disposed'])
    case 'error': return keys(p,['code']) && oneOf(p.code,['unsupported-version','invalid-message','not-ready','stale-input','disposed'])
    case 'state': return keys(p,['state','level','score','elapsedSeconds','signalAvailable','disposed']) &&
      oneOf(p.state,['title','calibration','validation','ready','playing','paused','completed']) &&
      integer(p.level) && p.level <= 4 && integer(p.score) && typeof p.elapsedSeconds === 'number' &&
      p.elapsedSeconds >= 0 && p.elapsedSeconds <= Number.MAX_SAFE_INTEGER &&
      typeof p.signalAvailable === 'boolean' && typeof p.disposed === 'boolean'
    case 'levelComplete': return keys(p,['level','score','nodesCollected','totalNodes']) &&
      integer(p.level) && p.level >= 1 && p.level <= 4 && integer(p.score) &&
      integer(p.nodesCollected) && integer(p.totalNodes) && p.nodesCollected <= p.totalNodes
    case 'jump': return keys(p,['strength']) && typeof p.strength === 'number' && p.strength > 0 && p.strength <= 1.5
    case 'collect': return keys(p,['nodeId','points']) && integer(p.nodeId) && integer(p.points)
    case 'disposed': return keys(p,[])
    default: return false
  }
}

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
    const valid = this.host ? gameEvent(kind,p,this.game) : (
      kind === 'start' && this.game.id === 'neurojump' && keys(p,['level']) && integer(p.level) && p.level >= 1 && p.level <= 4 ||
      kind === 'calibration' && this.game.id === 'neurojump' && keys(p,['stage','progress']) && oneOf(p.stage,['baseline','validation','ready']) && unit(p.progress) ||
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
