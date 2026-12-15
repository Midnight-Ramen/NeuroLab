import { describe, it, expect } from 'vitest'
import {
  examples,
  input,
  num,
  parseProgram,
  type NodeState,
  type Program,
} from '@/services/programming/Program'
import { Runner, idle } from '@/services/programming/Runner'
import { projectStorage } from '@/services/project/ProjectStorage'
import * as B from 'blockly/core'
import { saveWorkspace } from '@/services/programming/BlocklyBridge'

const frame = { activation: 60, active: true, bands: { alpha: 37 } }
function start(...stack: NodeState[]): Program {
  const chain = stack.reduceRight((next, node) => ({ ...node, next: input(next) }))
  return { version: 1, blocks: [{ type: 'nl_start', next: input(chain) }] }
}
const led = { type: 'nl_light', fields: { STATE: 'on' } }
const value = (type: string, n: number) => ({ type, inputs: { N: input(num(n)) } })
describe('Code Studio', () => {
  it('runs an LED stack with a toolbox servo numeric shadow', () => {
    const ws = new B.Workspace()
    try {
      B.serialization.blocks.append(start(led, { type: 'nl_servo', inputs: { N: { shadow: num(90) } } }).blocks[0], ws)
      const r = new Runner()
      r.start(saveWorkspace(ws))
      r.tick(0, frame)
      expect(r.output).toMatchObject({ led: true, angle: 90 })
    } finally {
      ws.dispose()
    }
  })
  it('round trips all starter blocks and maps provider activation and bands', () => {
    const r = new Runner()
    for (const p of Object.values(examples)) expect(parseProgram(JSON.stringify(p))).toEqual(p)
    r.start(examples['Muscle LED'])
    r.tick(0, frame)
    expect(r.output).toMatchObject({ led: true, pattern: 'heart' })
    r.tick(50, { ...frame, active: false })
    expect(r.output).toEqual(idle())
    r.start(examples['Muscle servo'])
    r.tick(0, frame)
    expect(r.output.angle).toBe(108)
    r.start(examples['Alpha motor'])
    r.tick(0, frame)
    expect(r.output.motor).toBe(37)
    expect(() => r.tick(60, { ...frame, bands: {} })).toThrow(/synthetic/)
    expect(r.output).toEqual(idle())
  })
  it('bounds virtual outputs and resets after stale input', () => {
    const r = new Runner()
    r.start(
      start(
        led,
        value('nl_servo', 500),
        value('nl_motor', -120),
        { type: 'nl_color', fields: { COLOR: 'blue' } },
        { type: 'nl_robot', fields: { ACTION: 'back' } },
      ),
    )
    r.tick(0, frame)
    expect(r.output).toMatchObject({ led: true, angle: 180, motor: -100, color: 'blue', robot: 'back' })
    r.tick(20, null)
    expect(r.output).toEqual(idle())
    expect(r.running).toBe(false)
  })
  it('cancels delayed work on stop or disconnect and never resumes on its own', () => {
    const r = new Runner()
    for (const manual of [true, false]) {
      r.start(start(value('nl_wait', 1), led))
      r.tick(0, frame)
      if (manual) r.cancel()
      else r.tick(20, null)
      r.tick(1100, frame)
      expect(r.output).toEqual(idle())
      expect(r.running).toBe(false)
    }
    r.start(start(value('nl_wait', 1), led))
    r.tick(0, frame)
    r.tick(999, frame)
    expect(r.output.led).toBe(false)
    r.tick(1000, frame)
    expect(r.output.led).toBe(true)
  })
  it('yields even for nested empty loops, then exhausts its budget', () => {
    const r = new Runner()
    const repeat = (child: NodeState) => ({
      type: 'nl_repeat',
      inputs: { N: input(num(100)), DO: input(child) },
    })
    r.start(start(repeat(repeat(led))))
    r.tick(0, frame)
    expect(r.running).toBe(true)
    expect(() => {
      for (let i = 1; i <= 100; i++) r.tick(i, frame)
    }).toThrow(/steps/)
    expect(r.output).toEqual(idle())
  })
  it('rejects invalid imports before changing storage', () => {
    for (const data of [
      { version: 2, blocks: [] },
      { version: 1, blocks: [{ type: 'constructor' }] },
      start({ ...led, fields: { STATE: 'bad' } }),
      start({ type: 'nl_servo', inputs: { N: input(led) } }),
      { version: 1, blocks: [{ ...led, extraState: 'code' }] },
      { version: 1, blocks: Array(201).fill(led) },
    ]) {
      const programXml = JSON.stringify(data)
      expect(() => parseProgram(programXml)).toThrow()
      expect(() =>
        projectStorage.importJson(JSON.stringify({ name: 'bad', version: 1, programXml })),
      ).toThrow()
    }
  })
})
