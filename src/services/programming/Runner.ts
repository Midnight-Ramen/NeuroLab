import { parseProgram, type NodeState, type Program } from './Program'
import type { VirtualLEDState } from '../simulation/SimulationEnvironment'

export interface Frame {
  activation: number
  active: boolean
  bands: Record<string, number>
}
export const idle = () => ({
  led: false,
  color: 'green' as Exclude<VirtualLEDState['color'], 'off'>,
  pattern: 'clear',
  angle: 0,
  motor: 0,
  robot: 'home',
})
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))

// One cooperative task per run. Waiting never creates a queued callback.
export class Runner {
  output = idle()
  running = false
  private vars = new Map<string, number>()
  private task?: Generator<number>
  private frame!: Frame
  private due = 0
  private budget = 0
  cancel() {
    this.task = undefined
    this.running = false
    this.output = idle()
    this.vars.clear()
  }
  start(program: Program) {
    this.cancel()
    const { blocks } = parseProgram(JSON.stringify(program))
    if (!blocks.length || blocks.some((b) => !['nl_tick', 'nl_start'].includes(b.type) || !b.next))
      throw Error('Connect every stack to an event with an action.')
    this.task = this.events(blocks)
    this.running = true
    this.due = 0
  }
  tick(now: number, frame: Frame | null) {
    if (!this.task) return
    if (!frame) {
      this.cancel()
      return
    }
    this.frame = frame
    if (now < this.due) return
    try {
      for (let i = 0; i < 64; i++) {
        const step = this.task.next()
        if (step.done) {
          this.task = undefined
          break
        }
        if (step.value > 0) {
          this.due = now + step.value
          break
        }
      }
    } catch (error) {
      this.cancel()
      throw error
    }
  }
  private *events(blocks: NodeState[]): Generator<number> {
    this.budget = 5000
    for (const b of blocks) if (b.type === 'nl_start') yield* this.stack(b.next?.block)
    const updates = blocks.filter((b) => b.type === 'nl_tick')
    while (updates.length) {
      this.budget = 5000
      for (const b of updates) yield* this.stack(b.next?.block)
      yield 50
    }
    // Hold one-shot outputs until cancellation or signal loss.
    while (true) yield 50
  }
  private spend() {
    if (--this.budget < 0) throw Error('Too many steps. Reduce the repeat count.')
  }
  private child(b: NodeState, key: string) {
    const c = b.inputs?.[key]
    return c?.block ?? c?.shadow
  }
  private value(b: NodeState, key: string): number {
    this.spend()
    const n = this.child(b, key)
    if (!n) throw Error('Fill the empty input in ' + b.type.slice(3) + '.')
    const f = n.fields ?? {}
    switch (n.type) {
      case 'nl_num':
        return Number(f.N)
      case 'nl_emg':
        return this.frame.activation
      case 'nl_active':
        return Number(this.frame.active)
      case 'nl_eeg': {
        const power = this.frame.bands[f.BAND]
        if (!Number.isFinite(power)) throw Error('Brain blocks require synthetic EEG.')
        return power
      }
      case 'nl_get':
        return this.vars.get(String(f.VAR)) ?? 0
      case 'nl_not':
        return Number(!this.value(n, 'TEST'))
      default: {
        const a = this.value(n, 'A'),
          v = this.value(n, 'B'),
          op = f.OP
        if (n.type === 'nl_compare')
          return Number(
            op === '>' ? a > v : op === '<' ? a < v : op === '=' ? a === v : op === '≥' ? a >= v : a <= v,
          )
        const result = op === '+' ? a + v : op === '−' ? a - v : op === '×' ? a * v : a / v
        if (!Number.isFinite(result)) throw Error('Check the math inputs.')
        return result
      }
    }
  }
  private *stack(first?: NodeState): Generator<number> {
    for (let b = first; b; b = b.next?.block) {
      this.spend()
      const f = b.fields ?? {},
        out = this.output
      let wait = 0
      switch (b.type) {
        case 'nl_if':
          yield* this.stack(this.child(b, this.value(b, 'TEST') ? 'YES' : 'NO'))
          break
        case 'nl_repeat': {
          const count = this.value(b, 'N')
          if (!Number.isInteger(count) || count < 0 || count > 100)
            throw Error('Repeat needs a whole number from 0 to 100.')
          for (let i = 0; i < count; i++) {
            this.spend()
            yield 0
            yield* this.stack(this.child(b, 'DO'))
          }
          break
        }
        case 'nl_set':
          this.vars.set(String(f.VAR), this.value(b, 'N'))
          break
        case 'nl_light':
          out.led = f.STATE === 'on'
          break
        case 'nl_color':
          out.color = f.COLOR as typeof out.color
          break
        case 'nl_pattern':
          out.pattern = String(f.PATTERN)
          break
        case 'nl_servo':
          out.angle = Math.round(clamp(this.value(b, 'N'), 0, 180))
          break
        case 'nl_motor':
          out.motor = Math.round(clamp(this.value(b, 'N'), -100, 100))
          break
        case 'nl_robot':
          out.robot = String(f.ACTION)
          break
        case 'nl_wait':
          wait = this.value(b, 'N') * 1000
          if (wait < 0 || wait > 30000) throw Error('Wait must be between 0 and 30 seconds.')
      }
      yield wait
    }
  }
}
