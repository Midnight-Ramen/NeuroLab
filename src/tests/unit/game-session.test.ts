import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GameSession } from '@/services/games/GameSession'
import { games } from '@/services/games/protocol'
import { readFrame } from '@/services/programming/Frame'
import { signalSessionService as signals } from '@/services/signals/SignalSessionService'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { safetyManager } from '@/services/safety/SafetyManager'

const origin='http://127.0.0.1:4174'
let session:GameSession
beforeEach(()=>{vi.useFakeTimers(); safetyManager.resetForTests(); signalRuntime.start(); vi.advanceTimersByTime(80)})
afterEach(()=>{session?.dispose(); document.body.replaceChildren();signalRuntime.stop();vi.restoreAllMocks();vi.useRealTimers()})
function setup(){
  const frame=document.body.appendChild(document.createElement('iframe'))
  const peer=frame.contentWindow!, send=vi.spyOn(peer,'postMessage').mockImplementation(()=>{})
  const subscribe=vi.spyOn(signals,'subscribeTelemetry')
  session=new GameSession(frame,games[0],{source:'emg',action:'speed',low:.3,high:.7,band:'alpha'},origin,'session-one',()=>{})
  const init=send.mock.calls[0][0]
  window.dispatchEvent(new MessageEvent('message',{origin,source:peer,data:{protocol:init.protocol,version:1,gameId:'relay',sender:'relay-game',
    sessionId:init.sessionId,requestId:init.requestId,sequence:1,event:'ready',payload:{apiVersion:'1.0.0',capabilities:['speed','jump']}}}))
  expect(session.state).toBe('ready')
  session.play(); expect(session.state).toBe('playing')
  return {send,frame,subscribe}
}
it('rejects cached studio samples immediately on BrainBit selection',()=>{
  setup()
  expect(readFrame(false)).not.toBeNull()
  vi.spyOn(signalRuntime, 'getEegSource').mockReturnValue('brainbit')
  expect(readFrame(false)).toBeNull()
  vi.advanceTimersByTime(150)
  expect(session.state).toBe('paused')
})
it('expires on the local clock without new messages and tears down exactly once',()=>{
  const {send,subscribe}=setup()
  vi.advanceTimersByTime(800)
  expect(session.state).toBe('closed')
  session.dispose(); vi.advanceTimersByTime(800)
  expect(send.mock.calls.filter(c=>c[0].command==='dispose')).toHaveLength(1)
  expect(subscribe).toHaveBeenCalledTimes(1)
  expect(send.mock.calls.at(-1)?.[0].command).toBe('dispose')
})
it('drops signal, requires explicit resume, suspends on visibility and closes on removal',async()=>{
  const {frame}=setup()
  await signalRuntime.emg.stop()
  expect(session.state).toBe('paused')
  await signalRuntime.emg.start();vi.advanceTimersByTime(80)
  expect(session.state).toBe('paused')
  session.play();expect(session.state).toBe('playing')
  vi.spyOn(document,'hidden','get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'));session.play()
  expect(session.state).toBe('paused')
  frame.remove();await Promise.resolve()
  expect(session.state).toBe('closed')
})

it('allows asynchronous scene loading but requires timely acknowledgements after ready',()=>{
  const frame=document.body.appendChild(document.createElement('iframe'))
  const peer=frame.contentWindow!, send=vi.spyOn(peer,'postMessage').mockImplementation(()=>{})
  session=new GameSession(frame,games[2],{source:'keyboard',action:'jump',low:.3,high:.7,band:'alpha'},origin,'session-two',()=>{})
  vi.advanceTimersByTime(3500)
  expect(session.state).toBe('connecting')
  const init=send.mock.calls[0][0]
  window.dispatchEvent(new MessageEvent('message',{origin,source:peer,data:{protocol:init.protocol,version:1,gameId:'neurojump',
    sender:'neurojump-game',sessionId:init.sessionId,requestId:init.requestId,sequence:1,event:'ready',
    payload:{apiVersion:'1.0.0',capabilities:games[2].capabilities}}}))
  session.play()
  session.press(true);session.press(true)
  vi.advanceTimersByTime(150)
  expect(send.mock.calls.filter(c=>c[0].command==='jump')).toHaveLength(1)
  vi.advanceTimersByTime(650)
  expect(session.state).toBe('closed')
})
