// A deliberately small JSON subset of Blockly block state. No extensions or code fields.
export type NodeState = {
  type: string
  fields?: Record<string, string | number>
  inputs?: Record<string, { block?: NodeState; shadow?: NodeState }>
  next?: { block: NodeState }
  x?: number
  y?: number
  collapsed?: boolean
}
export type Program = { version: 1; blocks: NodeState[] }
export type Kind = 'event' | 'statement' | 'Boolean' | 'Number'
export interface Spec {
  kind: Kind
  label: string
  category: string
  fields?: Record<string, string[] | number>
  inputs?: Record<string, Kind>
}
export const categories: Record<string, string> = {
  Events: '#b96b08',
  'Brain signals': '#7651c8',
  'Muscle signals': '#087f79',
  Logic: '#3566bb',
  Loops: '#348158',
  Math: '#3753a2',
  Variables: '#ba571b',
  'Virtual LEDs': '#b03379',
  'Virtual servos': '#1675ac',
  Motion: '#496186',
  Timing: '#9050aa',
}
const slots = ['score', 'level', 'count', 'speed']
export const specs: Record<string, Spec> = {
  nl_start: { kind: 'event', category: 'Events', label: 'when Run starts' },
  nl_tick: { kind: 'event', category: 'Events', label: 'on each signal update' },
  nl_eeg: {
    kind: 'Number',
    category: 'Brain signals',
    label: '%1 power %',
    fields: { BAND: ['alpha', 'beta', 'theta', 'delta', 'gamma'] },
  },
  nl_emg: { kind: 'Number', category: 'Muscle signals', label: 'muscle activation %' },
  nl_active: { kind: 'Boolean', category: 'Muscle signals', label: 'muscle is flexed' },
  nl_if: {
    kind: 'statement',
    category: 'Logic',
    label: 'if %1 do %2 else %3',
    inputs: { TEST: 'Boolean', YES: 'statement', NO: 'statement' },
  },
  nl_compare: {
    kind: 'Boolean',
    category: 'Logic',
    label: '%1 %2 %3',
    inputs: { A: 'Number', B: 'Number' },
    fields: { OP: ['>', '<', '=', '≥', '≤'] },
  },
  nl_not: { kind: 'Boolean', category: 'Logic', label: 'not %1', inputs: { TEST: 'Boolean' } },
  nl_repeat: {
    kind: 'statement',
    category: 'Loops',
    label: 'repeat %1 times %2',
    inputs: { N: 'Number', DO: 'statement' },
  },
  nl_num: { kind: 'Number', category: 'Math', label: '%1', fields: { N: 0 } },
  nl_math: {
    kind: 'Number',
    category: 'Math',
    label: '%1 %2 %3',
    inputs: { A: 'Number', B: 'Number' },
    fields: { OP: ['+', '−', '×', '÷'] },
  },
  nl_set: {
    kind: 'statement',
    category: 'Variables',
    label: 'set %1 to %2',
    fields: { VAR: slots },
    inputs: { N: 'Number' },
  },
  nl_get: { kind: 'Number', category: 'Variables', label: '%1', fields: { VAR: slots } },
  nl_light: {
    kind: 'statement',
    category: 'Virtual LEDs',
    label: 'turn LED %1',
    fields: { STATE: ['on', 'off'] },
  },
  nl_color: {
    kind: 'statement',
    category: 'Virtual LEDs',
    label: 'set LED color %1',
    fields: { COLOR: ['green', 'red', 'blue'] },
  },
  nl_pattern: {
    kind: 'statement',
    category: 'Virtual LEDs',
    label: 'show matrix %1',
    fields: { PATTERN: ['heart', 'smile', 'arrow', 'check', 'clear'] },
  },
  nl_servo: {
    kind: 'statement',
    category: 'Virtual servos',
    label: 'set servo to %1 °',
    inputs: { N: 'Number' },
  },
  nl_motor: { kind: 'statement', category: 'Motion', label: 'set motor to %1 %', inputs: { N: 'Number' } },
  nl_robot: {
    kind: 'statement',
    category: 'Motion',
    label: 'robot %1',
    fields: { ACTION: ['forward', 'back', 'left', 'right', 'home'] },
  },
  nl_wait: { kind: 'statement', category: 'Timing', label: 'wait %1 seconds', inputs: { N: 'Number' } },
}
export const input = (block: NodeState) => ({ block })
export const num = (N: number): NodeState => ({ type: 'nl_num', fields: { N } })
const emg = input({ type: 'nl_emg' })
const event = (first: NodeState): Program => ({
  version: 1,
  blocks: [{ type: 'nl_tick', x: 48, y: 48, next: input(first) }],
})
const lamp = (on: boolean): NodeState => ({
  type: 'nl_light',
  fields: { STATE: on ? 'on' : 'off' },
  next: input({ type: 'nl_pattern', fields: { PATTERN: on ? 'heart' : 'clear' } }),
})
const muscleLed = (): NodeState => ({
    type: 'nl_if',
    inputs: { TEST: input({ type: 'nl_active' }), YES: input(lamp(true)), NO: input(lamp(false)) },
})
const muscleServo = (): NodeState => ({
    type: 'nl_servo',
    inputs: { N: input({ type: 'nl_math', fields: { OP: '×' }, inputs: { A: emg, B: input(num(1.8)) } }) },
})
export const examples: Record<string, Program> = {
  'Muscle LED': event(muscleLed()),
  'Muscle servo': event(muscleServo()),
  'LED + servo': event({ ...muscleLed(), next: input(muscleServo()) }),
  'Alpha motor': event({
    type: 'nl_motor',
    inputs: { N: input({ type: 'nl_eeg', fields: { BAND: 'alpha' } }) },
  }),
  'Blank workspace': { version: 1, blocks: [] },
}

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid or unsupported Code Studio project.')
}
function record(value: unknown): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value))
}
export function parseProgram(text: string): Program {
  check(text.length <= 200000)
  const data: unknown = JSON.parse(text)
  record(data)
  check(data.version === 1 && Array.isArray(data.blocks) && Object.keys(data).length === 2)
  let count = 0
  function visit(raw: unknown, depth: number, kind?: Kind): void {
    record(raw)
    check(++count <= 200 && depth <= 40 && typeof raw.type === 'string' && Object.hasOwn(specs, raw.type))
    const spec = specs[raw.type]
    check(!kind || spec.kind === kind)
    check(
      Object.keys(raw).every((key) =>
        ['type', 'fields', 'inputs', 'next', 'x', 'y', 'collapsed'].includes(key),
      ),
    )
    for (const k of ['x', 'y'])
      if (k in raw) check(depth === 0 && typeof raw[k] === 'number' && Math.abs(raw[k]) <= 20000)
    if ('collapsed' in raw) check(typeof raw.collapsed === 'boolean')
    const fields = raw.fields === undefined ? {} : raw.fields
    record(fields)
    check(Object.keys(fields).length === Object.keys(spec.fields ?? {}).length)
    for (const [key, allowed] of Object.entries(spec.fields ?? {})) {
      const v = fields[key]
      check(
        typeof allowed === 'number'
          ? typeof v === 'number' && Math.abs(v) <= 1e6
          : typeof v === 'string' && allowed.includes(v),
      )
    }
    if ('inputs' in raw) {
      record(raw.inputs)
      for (const [name, connection] of Object.entries(raw.inputs)) {
        check(spec.inputs && Object.hasOwn(spec.inputs, name))
        record(connection)
        check(Object.keys(connection).length > 0)
        for (const [key, child] of Object.entries(connection)) {
          record(child)
          check(key === 'block' || (key === 'shadow' && child.type === 'nl_num'))
          visit(child, depth + 1, spec.inputs[name])
        }
      }
    }
    if ('next' in raw) {
      check(spec.kind === 'event' || spec.kind === 'statement')
      record(raw.next)
      check(Object.keys(raw.next).length === 1)
      visit(raw.next.block, depth + 1, 'statement')
    }
  }
  for (const block of data.blocks) visit(block, 0)
  return data as Program
}
