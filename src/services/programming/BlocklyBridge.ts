import * as B from 'blockly/core'
import * as en from 'blockly/msg/en'
import { categories, num, parseProgram, specs, type Program } from './Program'

B.setLocale(
  Object.fromEntries(Object.entries(en).filter((e): e is [string, string] => typeof e[1] === 'string')),
)
B.common.defineBlocksWithJsonArray(
  Object.entries(specs).map(([type, s]) => {
    const fields = Object.entries(s.fields ?? {}).map(([name, choices]) =>
      typeof choices === 'number'
        ? { type: 'field_number', name, value: choices, min: -1000000, max: 1000000 }
        : { type: 'field_dropdown', name, options: choices.map((v) => [v, v]) },
    )
    const inputs = Object.entries(s.inputs ?? {}).map(([name, kind]) =>
      kind === 'statement' ? { type: 'input_statement', name } : { type: 'input_value', name, check: kind },
    )
    return {
      type,
      colour: categories[s.category],
      message0: s.label,
      args0: s.fields?.OP ? [inputs[0], ...fields, inputs[1]] : [...fields, ...inputs],
      inputsInline: true,
      ...(s.kind === 'event'
        ? { nextStatement: null }
        : s.kind === 'statement'
          ? { previousStatement: null, nextStatement: null }
          : { output: s.kind }),
    }
  }),
)

const defaults: Record<string, number> = {
  nl_repeat: 5,
  nl_wait: 1,
  nl_servo: 90,
  nl_motor: 50,
  nl_compare: 50,
}
const toolbox = {
  kind: 'categoryToolbox',
  contents: Object.entries(categories).map(([name, colour]) => ({
    kind: 'category',
    name,
    colour,
    contents: Object.entries(specs)
      .filter(([, s]) => s.category === name)
      .map(([type, s]) => ({
        kind: 'block',
        type,
        inputs: Object.fromEntries(
          Object.entries(s.inputs ?? {})
            .filter(([, kind]) => kind === 'Number')
            .map(([k]) => [k, { shadow: num(defaults[type] ?? 1) }]),
        ),
      })),
  })),
}

export function saveWorkspace(ws: B.Workspace) {
  const blocks = ws.getTopBlocks(true).map(b => B.serialization.blocks.save(b, { saveIds: false, addCoordinates: true }))
  // Blockly retains IDs in cached shadow states even with saveIds disabled.
  return parseProgram(JSON.stringify({ version: 1, blocks }, (key, value) => key === 'id' ? undefined : value))
}

export function editor(container: HTMLDivElement, onEdit: () => void) {
  const ws = B.inject(container, {
    toolbox,
    renderer: 'zelos',
    sounds: false,
    comments: false,
    disable: false,
    trashcan: false,
    maxBlocks: 200,
    grid: { spacing: 22, length: 2, colour: '#cfd3e0', snap: true },
    zoom: {
      startScale: 0.85,
      minScale: 0.45,
      maxScale: 1.5,
      scaleSpeed: 1.15,
      controls: false,
      wheel: false,
    },
    move: { scrollbars: true, drag: true, wheel: true },
  })
  ws.addChangeListener((e) => {
    // Undo and redo also change the executable stack, without recording a new undo.
    if (!e.isUiEvent && e.type !== B.Events.FINISHED_LOADING) onEdit()
  })
  const observer = new ResizeObserver(() => B.svgResize(ws))
  observer.observe(container)
  return {
    load(program: Program) {
      B.Events.disable()
      try {
        ws.getToolbox()?.clearSelection()
        ws.clear()
        for (const root of program.blocks) B.serialization.blocks.append(root, ws)
        ws.clearUndo()
        ws.scroll(0, 0)
      } finally {
        B.Events.enable()
      }
    },
    save() {
      return saveWorkspace(ws)
    },
    undo: (redo = false) => ws.undo(redo),
    zoom: (delta: number) => (delta ? ws.zoomCenter(delta) : ws.zoomToFit()),
    resize: () => {
      ws.getToolbox()?.position()
      ws.resize()
    },
    dispose() {
      observer.disconnect()
      ws.dispose()
    },
  }
}
