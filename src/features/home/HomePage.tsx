import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PlusCircle,
  FolderOpen,
  Clock,
  Activity,
  Zap,
  Layers,
  FlaskConical,
  ArrowRight,
  BookOpen,
  Cpu,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/common/components/Button'
import { Modal } from '@/common/components/Modal'
import { Badge } from '@/common/components/Badge'
import { EmptyState } from '@/common/components/EmptyState'
import { useProject } from '@/app/providers/ProjectContext'
import type { OutputDeviceType, SignalSourceType } from '@/common/types/project.types'
import styles from './HomePage.module.css'

const FEATURED_EXPERIMENTS = [
  {
    id: 'exp-brain-signals',
    title: 'Understanding Brain Signals',
    description: 'Explore how EEG captures electrical activity across frequency bands.',
    badge: 'EEG' as const,
    badgeVariant: 'eeg' as const,
    difficulty: 'Beginner',
    duration: '20 min',
    available: true,
  },
  {
    id: 'exp-muscle-signals',
    title: 'Understanding Muscle Signals',
    description: 'Observe surface EMG bursts and RMS muscle activation levels.',
    badge: 'EMG' as const,
    badgeVariant: 'emg' as const,
    difficulty: 'Beginner',
    duration: '20 min',
    available: true,
  },
  {
    id: 'exp-virtual-hand',
    title: 'Virtual Prosthetic Hand',
    description: 'Control a 3D simulated prosthetic hand using biosignals.',
    badge: 'EEG + EMG' as const,
    badgeVariant: 'eeg' as const,
    difficulty: 'Intermediate',
    duration: '45 min',
    available: false,
  },
  {
    id: 'exp-biofeedback',
    title: 'Brainwave Biofeedback',
    description: 'Watch real-time frequency band feedback respond to focus and relaxation.',
    badge: 'EEG' as const,
    badgeVariant: 'eeg' as const,
    difficulty: 'Intermediate',
    duration: '40 min',
    available: false,
  },
]

const QUICK_START = [
  { icon: Activity, label: 'Explore EEG', to: '/signal-lab?mode=eeg', color: 'var(--color-eeg)' },
  { icon: Zap, label: 'Explore EMG', to: '/signal-lab?mode=emg', color: 'var(--color-emg)' },
  { icon: Layers, label: 'Start Virtual Lab', to: '/simulator', color: 'var(--color-code)' },
  { icon: FlaskConical, label: 'Experiments', to: '/experiments', color: '#F59E0B' },
]

export default function HomePage() {
  const { createProject, openProject, deleteProject, importProject, recentProjects } =
    useProject()
  const navigate = useNavigate()
  const [newProjectModal, setNewProjectModal] = useState(false)
  const [openProjectModal, setOpenProjectModal] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [initialSignal, setInitialSignal] = useState<SignalSourceType>('synthetic-eeg')
  const [initialOutput, setInitialOutput] = useState<OutputDeviceType>('virtual-led')
  const [importError, setImportError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleCreateProject() {
    if (!projectName.trim()) return
    createProject(projectName.trim(), {
      signalSource: initialSignal,
      outputDevice: initialOutput,
    })
    setNewProjectModal(false)
    setProjectName('')
    navigate('/code-studio')
  }

  function handleOpenProject(id: string) {
    openProject(id)
    setOpenProjectModal(false)
    navigate('/code-studio')
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImportError(null)
    try {
      const text = await file.text()
      importProject(text)
      setOpenProjectModal(false)
      navigate('/code-studio')
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to import project file.')
    } finally {
      e.target.value = ''
    }
  }

  return (
    <div className={styles.page}>
      {/* Hero */}
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.heroMark}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48" fill="none" aria-hidden="true">
              <path
                d="M2 24 L12 24 L17 8 L22 40 L27 14 L32 34 L37 24 L70 24"
                stroke="#7656D8"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="37" cy="24" r="6" fill="#28204D" stroke="#119D91" strokeWidth="2.5" />
            </svg>
            <span className={styles.heroMono}>NeuroLab · Connect. Discover. Create.</span>
          </div>
          <h1 className={styles.heroHeadline}>Turn signals into possibilities.</h1>
          <p className={styles.heroSubtitle}>
            Explore brain and muscle signals, learn visual biosignal programming, and simulate
            neurotechnology devices directly in your browser without connecting hardware.
          </p>
          <div className={styles.heroCta}>
            <Button variant="primary" size="lg" onClick={() => setNewProjectModal(true)}>
              <PlusCircle size={18} />
              New Project
            </Button>
            <Button variant="secondary" size="lg" onClick={() => setOpenProjectModal(true)}>
              <FolderOpen size={18} />
              Open Project
            </Button>
            <Button variant="ghost" size="lg" className={styles.heroGhostBtn} onClick={() => navigate('/simulator')}>
              Start Virtual Lab
              <ArrowRight size={18} />
            </Button>
          </div>
        </div>
        <div className={styles.heroVisual} aria-hidden="true">
          <SignalPreview />
        </div>
      </section>

      <div className={styles.body}>
        {/* Quick Start */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Quick Start</h2>
            <span className={styles.quickGuideText}>
              1. Inspect signals in Signal Lab · 2. Configure inputs/outputs in Code Studio · 3. Test in Simulator
            </span>
          </div>
          <div className={styles.quickGrid}>
            {QUICK_START.map(({ icon: Icon, label, to, color }) => (
              <button
                key={label}
                type="button"
                className={styles.quickCard}
                onClick={() => navigate(to)}
              >
                <span className={styles.quickIcon}>
                  <Icon size={20} style={{ color }} />
                </span>
                <span className={styles.quickLabel}>{label}</span>
                <ArrowRight size={14} className={styles.quickArrow} />
              </button>
            ))}
          </div>
        </section>

        <div className={styles.columns}>
          {/* Recent Projects */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>Recent Projects</h2>
              <div className={styles.sectionActions}>
                <Button variant="ghost" size="sm" onClick={() => setNewProjectModal(true)}>
                  <PlusCircle size={14} />
                  New
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setOpenProjectModal(true)}>
                  <FolderOpen size={14} />
                  Open
                </Button>
              </div>
            </div>

            {recentProjects.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={32} />}
                title="No projects yet"
                description="Create a project to save your selected input source, output device, and workspace setup locally."
                action={
                  <Button variant="primary" size="sm" onClick={() => setNewProjectModal(true)}>
                    <PlusCircle size={14} />
                    Create Project
                  </Button>
                }
              />
            ) : (
              <ul className={styles.projectList} role="list">
                {recentProjects.slice(0, 6).map(project => (
                  <li key={project.id} className={styles.projectRow}>
                    <button
                      type="button"
                      className={styles.projectItem}
                      onClick={() => handleOpenProject(project.id)}
                    >
                      <div className={styles.projectIcon}>
                        <Layers size={16} />
                      </div>
                      <div className={styles.projectMeta}>
                        <span className={styles.projectName}>{project.name}</span>
                        <span className={styles.projectDate}>
                          <Clock size={11} />
                          {new Date(project.updatedAt).toLocaleDateString()} · {project.config.signalSource}
                        </span>
                      </div>
                      <ArrowRight size={14} className={styles.projectArrow} />
                    </button>
                    <button
                      type="button"
                      className={styles.deleteProjectBtn}
                      onClick={() => deleteProject(project.id)}
                      aria-label={`Delete project ${project.name}`}
                      title={`Delete ${project.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Featured Experiments */}
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>Featured Experiments</h2>
              <Button variant="ghost" size="sm" onClick={() => navigate('/experiments')}>
                View all
                <ArrowRight size={14} />
              </Button>
            </div>
            <div className={styles.expGrid}>
              {FEATURED_EXPERIMENTS.map(exp => (
                <div
                  key={exp.id}
                  className={[styles.expCard, !exp.available ? styles.expPlanned : ''].join(' ')}
                >
                  <div className={styles.expCardHeader}>
                    <Badge variant={exp.badgeVariant} size="sm">{exp.badge}</Badge>
                    {exp.available ? (
                      <Badge variant="connected" size="sm">Available</Badge>
                    ) : (
                      <Badge variant="planned" size="sm">Planned</Badge>
                    )}
                  </div>
                  <h3 className={styles.expTitle}>{exp.title}</h3>
                  <p className={styles.expDesc}>{exp.description}</p>
                  <div className={styles.expMeta}>
                    <span>{exp.difficulty}</span>
                    <span>·</span>
                    <span>{exp.duration}</span>
                  </div>
                  <button
                    type="button"
                    className={styles.expStart}
                    onClick={() => navigate(`/experiments?id=${exp.id}`)}
                  >
                    {exp.available ? 'Start activity' : 'View details'}
                    <ArrowRight size={13} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Devices teaser */}
        <section className={styles.section}>
          <div className={styles.devicesTeaser}>
            <Cpu size={20} style={{ color: 'var(--color-brand-teal)' }} />
            <div className={styles.devicesTeaserBody}>
              <span className={styles.devicesTeaserTitle}>No hardware required to begin</span>
              <span className={styles.devicesTeaserSub}>
                All Phase 1 workspaces use clearly labeled Synthetic Preview Data. Physical BrainBit,
                Spiker:bit, Finch 2, Hummingbird, and micro:bit V2 adapters arrive in Phases 4–6.
              </span>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/devices')}>
              View Devices
            </Button>
          </div>
        </section>
      </div>

      {/* New Project Modal */}
      <Modal
        open={newProjectModal}
        onClose={() => setNewProjectModal(false)}
        title="Create New Project"
        size="sm"
      >
        <div className={styles.modalBody}>
          <div>
            <label className={styles.fieldLabel} htmlFor="project-name">
              Project name
            </label>
            <input
              id="project-name"
              className={styles.fieldInput}
              type="text"
              value={projectName}
              onChange={e => setProjectName(e.target.value)}
              placeholder="My EEG Experiment"
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') handleCreateProject() }}
            />
          </div>
          <div>
            <label className={styles.fieldLabel} htmlFor="initial-signal">
              Initial input source
            </label>
            <select
              id="initial-signal"
              className={styles.fieldInput}
              value={initialSignal}
              onChange={e => setInitialSignal(e.target.value as SignalSourceType)}
            >
              <option value="synthetic-eeg">Synthetic EEG (Preview)</option>
              <option value="synthetic-emg">Synthetic EMG (Preview)</option>
            </select>
          </div>
          <div>
            <label className={styles.fieldLabel} htmlFor="initial-output">
              Target output device
            </label>
            <select
              id="initial-output"
              className={styles.fieldInput}
              value={initialOutput}
              onChange={e => setInitialOutput(e.target.value as OutputDeviceType)}
            >
              <option value="virtual-led">Virtual LED (Preview)</option>
              <option value="none">None (Signal observation only)</option>
            </select>
          </div>
          <div className={styles.modalFooter}>
            <Button variant="ghost" onClick={() => setNewProjectModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={handleCreateProject}
              disabled={!projectName.trim()}
            >
              Create Project
            </Button>
          </div>
        </div>
      </Modal>

      {/* Open Project Modal */}
      <Modal
        open={openProjectModal}
        onClose={() => {
          setOpenProjectModal(false)
          setImportError(null)
        }}
        title="Open Project"
        size="md"
      >
        <div className={styles.modalBody}>
          <div className={styles.openModalActions}>
            <span className={styles.openModalHint}>
              Select a locally saved project or import a `.json` project file.
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={handleFileImport}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              Import JSON
            </Button>
          </div>

          {importError && <div className={styles.importError}>{importError}</div>}

          {recentProjects.length === 0 ? (
            <EmptyState
              icon={<FolderOpen size={28} />}
              title="No saved projects found"
              description="Create a new project or import a saved NeuroLab JSON file."
            />
          ) : (
            <ul className={styles.projectList} role="list">
              {recentProjects.map(project => (
                <li key={project.id} className={styles.projectRow}>
                  <button
                    type="button"
                    className={styles.projectItem}
                    onClick={() => handleOpenProject(project.id)}
                  >
                    <div className={styles.projectIcon}>
                      <Layers size={16} />
                    </div>
                    <div className={styles.projectMeta}>
                      <span className={styles.projectName}>{project.name}</span>
                      <span className={styles.projectDate}>
                        Updated {new Date(project.updatedAt).toLocaleString()}
                      </span>
                    </div>
                    <ArrowRight size={14} className={styles.projectArrow} />
                  </button>
                  <button
                    type="button"
                    className={styles.deleteProjectBtn}
                    onClick={() => deleteProject(project.id)}
                    aria-label={`Delete project ${project.name}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>
    </div>
  )
}

function SignalPreview() {
  return (
    <div className={styles.signalPreview}>
      <svg viewBox="0 0 320 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="eegGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#7656D8" stopOpacity="0" />
            <stop offset="30%" stopColor="#7656D8" stopOpacity="1" />
            <stop offset="70%" stopColor="#7656D8" stopOpacity="1" />
            <stop offset="100%" stopColor="#7656D8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="emgGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#119D91" stopOpacity="0" />
            <stop offset="30%" stopColor="#119D91" stopOpacity="1" />
            <stop offset="70%" stopColor="#119D91" stopOpacity="1" />
            <stop offset="100%" stopColor="#119D91" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0,40 C10,40 15,20 20,25 S30,55 40,40 C50,25 55,15 60,30 S70,50 80,40 C90,30 95,20 100,35 S110,55 120,40 C130,25 135,15 140,30 S150,50 160,40 C170,30 175,18 180,32 S190,52 200,40 C210,28 215,16 220,30 S230,55 240,40 C250,25 255,12 260,28 S270,52 280,40 C290,28 300,20 310,35 S320,45 320,40"
          stroke="url(#eegGrad)"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M0,85 C10,85 18,80 20,70 S22,90 25,85 C30,80 38,75 42,78 S46,90 50,85 C55,80 90,85 95,72 S100,88 103,85 C110,82 115,75 118,70 S121,90 124,85 C130,82 180,85 185,74 S190,90 193,85 C200,82 240,85 245,70 S250,90 253,85 C260,82 300,85 310,80 S315,88 320,85"
          stroke="url(#emgGrad)"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        <text x="6" y="38" fill="#7656D8" fontSize="8" fontFamily="monospace" opacity="0.8">EEG</text>
        <text x="6" y="83" fill="#119D91" fontSize="8" fontFamily="monospace" opacity="0.8">EMG</text>
      </svg>
    </div>
  )
}
