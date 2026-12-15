import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Square,
  Save,
  FolderOpen,
  Download,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize,
  Blocks,
  GripVertical,
} from 'lucide-react'
import { useProject } from '@/app/providers/ProjectContext'
import { useSafety } from '@/app/providers/SafetyContext'
import { Modal } from '@/common/components/Modal'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { safetyManager } from '@/services/safety/SafetyManager'
import { editor } from '@/services/programming/BlocklyBridge'
import { examples, parseProgram } from '@/services/programming/Program'
import { Runner, idle, type Frame } from '@/services/programming/Runner'
import { readFrame } from '@/services/programming/Frame'
import Preview from './Preview'
import s from './CodeStudioPage.module.css'

function Divider({
  label,
  width,
  min,
  max,
  set,
  reverse = false,
}: {
  label: string
  width: number
  min: number
  max: number
  set: (n: number) => void
  reverse?: boolean
}) {
  const start = useRef(0)
  const change = (delta: number) => set(Math.min(max, Math.max(min, width + (reverse ? -delta : delta))))
  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      tabIndex={0}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      className={s.divider}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          change(e.key === 'ArrowLeft' ? -10 : 10)
        }
      }}
      onPointerDown={(e) => {
        start.current = e.clientX
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          change(e.clientX - start.current)
          start.current = e.clientX
        }
      }}
    >
      <GripVertical size={15} />
    </div>
  )
}

export default function CodeStudioPage() {
  const { currentProject, recentProjects, updateProject, openProject, importProject } = useProject()
  const { isStopped } = useSafety()
  const node = useRef<HTMLDivElement>(null)
  const ws = useRef<ReturnType<typeof editor> | null>(null)
  const [runner] = useState(() => new Runner())
  const [initial] = useState(() => currentProject?.programXml)
  const [name, setName] = useState(currentProject?.name ?? 'Muscle LED')
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState('Ready')
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState(154)
  const [right, setRight] = useState(292)
  const [live, setLive] = useState(false)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [out, setOut] = useState(idle)
  const [config] = useState(() => signalRuntime.emg.getConfig())
  const [level, setLevel] = useState(Math.round(config.contractionLevel * 100))
  const changed = useRef(false)
  const importEpoch = useRef(0)

  function closeOpenDialog() {
    importEpoch.current++
    setOpen(false)
  }

  function stop(message: string) {
    runner.cancel()
    setOut(idle())
    setStatus(message)
  }
  useEffect(() => {
    const cancel = (msg: string) => {
      runner.cancel()
      setOut(idle())
      setStatus(msg)
    }
    const view = editor(node.current!, () => {
      setDirty(true)
      cancel('Edited')
    })
    ws.current = view
    try {
      view.load(initial ? parseProgram(initial) : examples['Muscle LED'])
    } catch {
      cancel('Unsupported saved program')
    }
    const unsub = safetyManager.subscribe((state) => {
      if (state.isStopped) cancel('Stopped')
    })
    const hide = () => {
      if (document.hidden) cancel('Paused tab · stopped')
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      importEpoch.current = -1
      runner.cancel()
      unsub()
      view.dispose()
      ws.current = null
      document.removeEventListener('visibilitychange', hide)
      if (changed.current) signalRuntime.emg.updateConfig(config)
    }
  }, [runner, initial, config])
  useEffect(() => {
    ws.current?.resize()
  }, [left])
  useEffect(() => {
    const disconnect = live
      ? signalRuntime.spikerBit.subscribeDiagnostics(() => {
          if (runner.running && !readFrame(true)) {
            runner.cancel()
            setOut(idle())
            setStatus('Live signal lost · stopped')
          }
        })
      : undefined
    const poll = window.setInterval(() => {
      const sample = readFrame(live)
      setFrame(sample)
      if (!runner.running) return
      try {
        runner.tick(performance.now(), sample)
        setOut({ ...runner.output })
        if (!sample) setStatus('Signal unavailable · stopped')
      } catch (err) {
        setOut(idle())
        setStatus((err as Error).message)
      }
    }, 50)
    return () => {
      disconnect?.()
      window.clearInterval(poll)
    }
  }, [runner, live])

  function run() {
    try {
      if (!readFrame(live)) return stop('Waiting for a fresh signal')
      runner.start(ws.current!.save())
      setStatus('Running')
    } catch (err) {
      stop((err as Error).message)
    }
  }
  const discard = () => !dirty || window.confirm('Discard unsaved changes?')
  function save(download = false) {
    try {
      const project = {
        version: 1 as const,
        name: name.trim() || 'Untitled Project',
        programXml: JSON.stringify(ws.current!.save()),
      }
      if (download) {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([JSON.stringify(project)], { type: 'application/json' }))
        link.download = project.name + '.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        return
      }
      if (currentProject) updateProject(project)
      else importProject(JSON.stringify(project))
      setName(project.name)
      setDirty(false)
      if (!runner.running) setStatus('Saved locally')
    } catch {
      stop('Cannot save. Check blocks and local storage.')
    }
  }
  function load(project: { name: string; programXml: string; id: string }) {
    closeOpenDialog()
    stop('Ready')
    try {
      const program = project.programXml ? parseProgram(project.programXml) : examples['Blank workspace']
      ws.current!.load(program)
      openProject(project.id)
      setDirty(false)
      setName(project.name)
    } catch {
      setStatus('Unsupported project')
    }
  }
  return (
    <section className={s.studio}>
      <div className={s.bar}>
        <Blocks size={21} />
        <input
          aria-label="Project name"
          value={name}
          maxLength={80}
          onChange={(e) => {
            setDirty(true)
            setName(e.target.value)
          }}
        />
        <select
          aria-label="Starter activities"
          value=""
          onChange={(e) => {
            const key = e.target.value
            if (!key || !discard()) return
            stop('Ready')
            ws.current!.load(examples[key])
            setDirty(true)
            if (!currentProject) setName(key)
          }}
        >
          <option disabled value="">
            Starters
          </option>
          {Object.keys(examples).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button onClick={() => save()}>
          <Save />
          Save
        </button>
        <button
          onClick={() => {
            if (discard()) {
              stop('Ready')
              setOpen(true)
            }
          }}
        >
          <FolderOpen />
          Open
        </button>
        <button title="Download project" aria-label="Download project" onClick={() => save(true)}>
          <Download />
        </button>
        <button className={s.run} disabled={runner.running || isStopped || !frame} onClick={run}>
          <Play />
          Run
        </button>
        <button className={s.stop} disabled={!runner.running} onClick={() => stop('Stopped')}>
          <Square />
          Stop
        </button>
      </div>
      <div className={s.body} style={{ gridTemplateColumns: 'minmax(0,1fr) 10px ' + right + 'px' }}>
        <div className={s.work} style={{ '--tools': left + 'px' } as React.CSSProperties}>
          <div ref={node} className={s.editor} />
          <div className={s.handle}>
            <Divider label="Resize toolbox" width={left} min={144} max={230} set={setLeft} />
          </div>
          <div className={s.tools}>
            {(
              [
                ['Undo', Undo2, () => ws.current?.undo()],
                ['Redo', Redo2, () => ws.current?.undo(true)],
                ['Zoom out', ZoomOut, () => ws.current?.zoom(-1)],
                ['Fit blocks', Maximize, () => ws.current?.zoom(0)],
                ['Zoom in', ZoomIn, () => ws.current?.zoom(1)],
              ] as const
            ).map(([title, Icon, action]) => (
              <button key={title} title={title} aria-label={title} onClick={action}>
                <Icon />
              </button>
            ))}
          </div>
        </div>
        <Divider label="Resize preview" width={right} min={254} max={390} set={setRight} reverse />
        <Preview
          {...{ out, frame, live, level }}
          setLive={(v) => {
            stop('Ready')
            setFrame(null)
            setLive(v)
          }}
          setLevel={(v) => {
            changed.current = true
            setLevel(v)
            signalRuntime.emg.updateConfig({ preset: 'moderate', contractionLevel: v / 100 })
          }}
        />
      </div>
      <footer>
        <span>Blockly Programming Workspace</span>
        {dirty && 'Unsaved'}
        <strong role="status">{isStopped ? 'Emergency STOP' : status}</strong>
      </footer>
      <Modal open={open} title="Open project" onClose={closeOpenDialog}>
        <div className={s.list}>
          <input
            aria-label="Import JSON project"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const epoch = ++importEpoch.current
              try {
                if (file.size > 1048576) throw Error()
                const text = await file.text()
                if (epoch !== importEpoch.current) return
                const data = JSON.parse(text)
                if (data?.version !== 1 || typeof data.programXml !== 'string' || !data.programXml)
                  throw Error()
                load(
                  importProject(JSON.stringify({ version: 1, name: data.name, programXml: data.programXml })),
                )
              } catch {
                if (epoch !== importEpoch.current) return
                setStatus('Invalid project file')
                closeOpenDialog()
              }
            }}
          />
          {recentProjects.map((p) => (
            <button key={p.id} onClick={() => load(p)}>
              <FolderOpen />
              {p.name}
            </button>
          ))}
        </div>
      </Modal>
    </section>
  )
}
