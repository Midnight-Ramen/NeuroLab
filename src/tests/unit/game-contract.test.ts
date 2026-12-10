import { expect, it, vi } from 'vitest'
import { Channel, games } from '@/services/games/protocol'
import { InputMapper, readFeature, type Mapping } from '@/services/games/InputMapper'
import { signalSessionService } from '@/services/signals/SignalSessionService'

const source = { postMessage: vi.fn() } as unknown as Window, origin = 'http://localhost:4174'
it('pins manifests, peer identity, strict capabilities, replay and frequency', () => {
  expect(new Set(games.map(g => g.id)).size).toBe(games.length)
  const c = new Channel(games[0], 'session-one', source, origin, true)
  const data = { protocol:'neurolab-games',version:1,gameId:'relay',sessionId:'session-one',requestId:'request-one',
    sequence:1,sender:'relay-game',event:'ready',payload:{ apiVersion:'1.0.0',capabilities:['speed','jump'] } }
  const event = {source,origin,data} as MessageEvent
  expect(c.read({...event,origin:'null'} as MessageEvent)).toBeUndefined()
  expect(c.read({...event,source:window} as MessageEvent)).toBeUndefined()
  expect(c.read({...event,data:{...data,extra:true}} as MessageEvent)).toBeUndefined()
  expect(c.read({...event,data:{...data,payload:{...data.payload,capabilities:['speed']}}} as MessageEvent)).toBeUndefined()
  expect(c.read(event)?.kind).toBe('ready')
  expect(c.read(event)).toBeUndefined()
  for(let i=0;i<81;i++) c.read(event)
  expect(c.read({...event,data:{...data,sequence:2,requestId:'request-two'}} as MessageEvent)).toBeUndefined()
})
it('assigns exactly one action owner and requires release after reset', () => {
  const mapper = new InputMapper()
  const m: Mapping = { source:'keyboard',action:'jump',band:'alpha',low:.3,high:.7 }
  expect(mapper.map(.9,m)).toBeUndefined()
  mapper.map(.3,m); expect(mapper.map(.8,m)?.command).toBe('jump')
  expect(mapper.map(.8,m)).toBeUndefined()
  mapper.clear(); expect(mapper.map(1,m)).toBeUndefined()
  expect(mapper.map(.9,{...m,action:'speed'})).toEqual({command:'inputs',payload:{speed:.9}})
  const t = signalSessionService.getTelemetry()
  expect(readFeature(t,{...m,source:'emg'},true)).toBeNull()
  expect(readFeature(t,{...m,high:NaN},true)).toBeNull()
  expect(readFeature(t,m,true)).toBe(1)
  expect(readFeature({...t,safety:{...t.safety,stopLatch:true}},m,true)).toBeNull()
})
