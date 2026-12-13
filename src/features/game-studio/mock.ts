import { apiVersion, Channel, games, leaseMs } from '@/services/games/protocol'
import './mock.css'
const args = new URLSearchParams(location.hash.slice(1))
const game = games.find(g => g.id === args.get('game') && g.release === args.get('release'))
const origin = args.get('host') ?? ''
if (game && game.id !== 'neurojump' && window.parent !== window && ['http://127.0.0.1:4173','http://127.0.0.1:5173','http://localhost:5173','http://localhost:4173'].includes(origin) && location.origin === 'http://127.0.0.1:4174') {
  const wire = new Channel(game, args.get('session') ?? '', parent, origin, false)
  const canvas = document.querySelector('canvas')!, ctx = canvas.getContext('2d')!
  let initialized = false, playing = false, disposed = false, available = false, deadline = 0
  let speed = 0, position = 0, pulse = 0, last = performance.now(), state = 'Ready'
  function pause(label: string) { playing = false; speed = 0; pulse = 0; state = label }
  function expire(now: number) {
    if (now >= deadline || document.hidden) {
      available = false
      if (playing) { pause('Paused'); wire.send('signalInterrupted',{ reason: document.hidden ? 'hidden' : 'expired' }) }
    }
  }
  function receive(event: MessageEvent) {
    const m = wire.read(event)
    if (!m || disposed) return
    const now = performance.now()
    expire(now)
    if (m.kind === 'initialize' && !initialized) {
      initialized = true; wire.send('ready',{ apiVersion, capabilities: game!.capabilities },m.id); return
    }
    if (!initialized) return
    if (m.kind === 'signal') {
      available = m.payload.available === true; deadline = now + leaseMs
      if (!available && playing) pause('Paused')
      wire.send('ack',{ accepted: true },m.id)
    } else if (m.kind === 'start' || m.kind === 'resume') {
      if (available && !document.hidden) { playing = true; state = 'Playing' }
    } else if (m.kind === 'pause') pause('Paused')
    else if (m.kind === 'reset') { pause('Ready'); position = 0 }
    else if (m.kind === 'inputs' && playing && available) speed = Number(m.payload.speed)
    else if (m.kind === 'jump' && playing && available) pulse = Number(m.payload.strength)
    else if (m.kind === 'dispose') { pause('Closed'); disposed = true; window.removeEventListener('message', receive); clearInterval(watch) }
  }
  window.addEventListener('message', receive)
  const watch = window.setInterval(() => expire(performance.now()), 50)
  function draw(now: number) {
    expire(now)
    const dt = Math.min(0.1, (now-last)/1000); last = now
    if (playing) { position = (position + dt * speed * .24) % 1; pulse = Math.max(0,pulse-dt*1.6) }
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    ctx.fillStyle = '#102827'; ctx.fillRect(0,0,w,h)
    ctx.strokeStyle = '#30534e'; ctx.beginPath()
    for (let x=24;x<w;x+=32) { ctx.moveTo(x,h*.36); ctx.lineTo(x,h*.84) }
    for (let y=h*.36;y<h*.84;y+=32) { ctx.moveTo(24,y); ctx.lineTo(w-24,y) }
    ctx.stroke(); ctx.fillStyle = '#9fd8c6'; ctx.font = '16px system-ui'; ctx.fillText(game!.title,24,35)
    ctx.fillStyle = '#eec55e'; ctx.fillText(state,24,61)
    const y = h*.65
    ctx.fillStyle = '#578477'; ctx.fillRect(24,y,w-48,3)
    ctx.fillStyle = '#fbcc63'; ctx.beginPath(); ctx.arc(30+position*(w-60),y-10-pulse*h*.2,10,0,Math.PI*2); ctx.fill()
    if (!disposed) requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}
