import { useEffect, useRef, useState } from 'react'
import {
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Play,
  Pause,
  Lightbulb,
  Settings,
  Hand,
  Brain,
  Home,
  Bot,
  Rocket,
  Accessibility,
  CheckCircle,
  Lock,
} from 'lucide-react'
import { Button } from '@/common/components/Button'
import { Badge } from '@/common/components/Badge'
import { useSafety } from '@/app/providers/SafetyContext'
import styles from './SimulatorPage.module.css'

type Environment = {
  id: string
  name: string
  description: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  available: boolean
  badge: string
}

const ENVIRONMENTS: Environment[] = [
  {
    id: 'virtual-led',
    name: 'Virtual LED',
    description: 'Interactive LED output preview for testing signal thresholds safely.',
    icon: Lightbulb,
    available: true,
    badge: 'Phase 1',
  },
  {
    id: 'virtual-servo',
    name: 'Virtual Servo',
    description: 'Map EMG signals to a simulated servo motor angle.',
    icon: Settings,
    available: false,
    badge: 'Phase 3',
  },
  {
    id: 'neuroprosthetics',
    name: 'NeuroProsthetics',
    description: '3D animated prosthetic hand controlled using EEG and EMG biosignals.',
    icon: Hand,
    available: false,
    badge: 'Phase 8A',
  },
  {
    id: 'neurofeedback',
    name: 'NeuroFeedback',
    description: 'Real-time brainwave frequency band feedback and focus training.',
    icon: Brain,
    available: false,
    badge: 'Phase 8B',
  },
  {
    id: 'neurohome',
    name: 'NeuroHome',
    description: 'Accessible smart home environment driven by neural and muscle triggers.',
    icon: Home,
    available: false,
    badge: 'Phase 8B',
  },
  {
    id: 'neurorobotics',
    name: 'NeuroRobotics',
    description: 'Virtual robotics arena testing Finch & Hummingbird control rules.',
    icon: Bot,
    available: false,
    badge: 'Phase 8B',
  },
  {
    id: 'neurospace',
    name: 'NeuroSpace',
    description: 'Navigate a virtual space module using brainwave state cues.',
    icon: Rocket,
    available: false,
    badge: 'Phase 8B',
  },
  {
    id: 'neuroaccess',
    name: 'NeuroAccess',
    description: 'Assistive communication & adaptive switch simulation.',
    icon: Accessibility,
    available: false,
    badge: 'Phase 8B',
  },
]

const LED_COLORS = ['off', 'red', 'green', 'blue'] as const
type LedColor = (typeof LED_COLORS)[number]

export default function SimulatorPage() {
  const { isStopped } = useSafety()
  const viewportRef = useRef<HTMLDivElement>(null)
  const [selectedEnv, setSelectedEnv] = useState<string>('virtual-led')
  const [fullscreen, setFullscreen] = useState(false)
  const [ledState, setLedState] = useState<LedColor>('green')
  const [brightness, setBrightness] = useState(85)
  const [playingPreview, setPlayingPreview] = useState(false)

  const env = ENVIRONMENTS.find(e => e.id === selectedEnv) ?? ENVIRONMENTS[0]

  useEffect(() => {
    if (isStopped) {
      setPlayingPreview(false)
      setLedState('off')
    }
  }, [isStopped])

  useEffect(() => {
    if (!playingPreview || isStopped || !env.available) return
    const cycle: LedColor[] = ['green', 'blue', 'red']
    let idx = 0
    const id = window.setInterval(() => {
      idx = (idx + 1) % cycle.length
      setLedState(cycle[idx] ?? 'green')
    }, 900)
    return () => window.clearInterval(id)
  }, [env.available, isStopped, playingPreview])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && fullscreen) setFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])

  function handleReset() {
    setPlayingPreview(false)
    setLedState('off')
    setBrightness(85)
  }

  function handleToggleFullscreen() {
    setFullscreen(prev => !prev)
  }

  return (
    <div className={styles.page}>
      <aside className={styles.envList} aria-label="Simulation environments">
        <div className={styles.envListHeader}>
          <Layers size={15} />
          <span>Environments</span>
        </div>
        <ul className={styles.envItems} role="list">
          {ENVIRONMENTS.map(e => {
            const Icon = e.icon
            return (
              <li key={e.id}>
                <button
                  type="button"
                  className={[
                    styles.envItem,
                    selectedEnv === e.id ? styles.envItemActive : '',
                    !e.available ? styles.envItemPlanned : '',
                  ].join(' ')}
                  onClick={() => setSelectedEnv(e.id)}
                  aria-pressed={selectedEnv === e.id}
                >
                  <Icon size={16} className={styles.envItemIcon} />
                  <div className={styles.envItemMeta}>
                    <span className={styles.envItemName}>{e.name}</span>
                    <span className={styles.envItemPhase}>{e.badge}</span>
                  </div>
                  {e.available
                    ? <CheckCircle size={12} className={styles.envAvailable} />
                    : <Lock size={12} className={styles.envLocked} />
                  }
                </button>
              </li>
            )
          })}
        </ul>
      </aside>

      <div
        ref={viewportRef}
        className={[styles.viewport, fullscreen ? styles.viewportFullscreen : ''].join(' ')}
      >
        <div className={styles.viewportHeader}>
          <div className={styles.viewportTitle}>
            <span>{env.name}</span>
            <Badge variant={env.available ? 'simulated' : 'planned'} size="sm">
              {env.available ? 'Phase 1 Preview' : `Planned (${env.badge})`}
            </Badge>
          </div>
          <div className={styles.viewportControls}>
            <Button variant="ghost" size="sm" onClick={handleReset} disabled={!env.available}>
              <RotateCcw size={14} />
              Reset
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!env.available || isStopped}
              onClick={() => setPlayingPreview(p => !p)}
            >
              {playingPreview ? <Pause size={14} /> : <Play size={14} />}
              {playingPreview ? 'Pause' : 'Cycle Preview'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleToggleFullscreen}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </Button>
          </div>
        </div>

        <div className={styles.viewportBody}>
          <div className={styles.viewportContent}>
            {env.available ? (
              <div className={styles.ledSim}>
                <div
                  className={styles.ledBulb}
                  style={{
                    background:
                      isStopped || ledState === 'off'
                        ? '#374151'
                        : ledState === 'red'
                          ? '#DC3545'
                          : ledState === 'green'
                            ? '#22C55E'
                            : '#3B82F6',
                    opacity: ledState === 'off' || isStopped ? 0.55 : Math.max(0.25, brightness / 100),
                    boxShadow:
                      isStopped || ledState === 'off'
                        ? 'none'
                        : `0 0 ${Math.round(brightness * 0.45)}px ${
                            ledState === 'red'
                              ? '#DC354580'
                              : ledState === 'green'
                                ? '#22C55E80'
                                : '#3B82F680'
                          }`,
                  }}
                  role="img"
                  aria-label={`Virtual LED — ${isStopped ? 'stopped' : ledState}`}
                />
                <div className={styles.ledControls}>
                  {LED_COLORS.map(c => (
                    <Button
                      key={c}
                      variant={ledState === c ? 'primary' : 'secondary'}
                      size="sm"
                      disabled={isStopped}
                      onClick={() => {
                        setPlayingPreview(false)
                        setLedState(c)
                      }}
                    >
                      {c.charAt(0).toUpperCase() + c.slice(1)}
                    </Button>
                  ))}
                </div>
                <p className={styles.ledNote}>
                  Virtual LED preview. In Phase 3, Blockly programs will drive LED colors from live or
                  synthetic biosignals.
                </p>
              </div>
            ) : (
              <div className={styles.plannedEnv}>
                {(() => {
                  const Icon = env.icon
                  return <Icon size={56} className={styles.plannedIcon} />
                })()}
                <h2 className={styles.plannedTitle}>{env.name}</h2>
                <p className={styles.plannedDesc}>{env.description}</p>
                <Badge variant="planned">Planned — {env.badge}</Badge>
                <p className={styles.plannedNote}>
                  {env.id === 'neuroprosthetics'
                    ? 'The 3D prosthetic hand simulator (Phase 8A) must be validated before physical Hiwonder AiHand integration (Phase 12).'
                    : 'Scheduled for future milestone implementation. No 3D engine dependencies are loaded in Phase 1.'}
                </p>
              </div>
            )}
          </div>

          <aside className={styles.configPanel} aria-label="Output configuration">
            <h3 className={styles.configTitle}>Output Configuration</h3>
            <div className={styles.configGroup}>
              <span className={styles.configLabel}>Active State</span>
              <span className={styles.configValue}>
                {isStopped ? 'Stopped (STOP Latch)' : env.available ? ledState.toUpperCase() : 'Unavailable'}
              </span>
            </div>
            <label className={styles.configField}>
              <span>Brightness Limit: {brightness}%</span>
              <input
                type="range"
                min="10"
                max="100"
                value={brightness}
                disabled={!env.available || isStopped}
                onChange={e => setBrightness(Number(e.target.value))}
              />
            </label>
            <div className={styles.configNote}>
              Simulated outputs only. Physical robotics hardware remains disconnected and disabled by
              default.
            </div>
          </aside>
        </div>

        <div className={styles.viewportStatus}>
          <span
            className={styles.statusDot}
            style={{
              background: isStopped
                ? 'var(--color-safety)'
                : env.available
                  ? 'var(--color-status-simulated)'
                  : 'var(--color-status-planned)',
            }}
          />
          <span>
            {isStopped
              ? 'Simulation inhibited — Emergency STOP latch active'
              : env.available
                ? playingPreview
                  ? 'Running simulated LED preview cycle'
                  : 'Virtual LED ready (Phase 1 preview)'
                : `Planned environment — scheduled for ${env.badge}`}
          </span>
        </div>
      </div>
    </div>
  )
}
