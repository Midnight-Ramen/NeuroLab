import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus, FolderOpen, Clock, Brain, BicepsFlexed, Layers, FlaskConical,
  ArrowRight, ArrowUpRight, Cpu, Trash2, Upload, Gamepad2, Code2,
} from 'lucide-react'
import { Button } from '@/common/components/Button'
import { Modal } from '@/common/components/Modal'
import ui from '@/common/components/Launch.module.css'
import { EmptyState } from '@/common/components/EmptyState'
import { useProject } from '@/app/providers/ProjectContext'
import type { OutputDeviceType, SignalSourceType } from '@/common/types/project.types'
import styles from './HomePage.module.css'

const signals = [
  { icon: Brain, label: 'Brain Signals', mode: 'eeg', hint: 'Explore synthetic brain waves.' },
  { icon: BicepsFlexed, label: 'Muscle Signals', mode: 'emg', hint: 'Try synthetic muscle activity.' },
]

const spaces = [
  { icon: Cpu, label: 'Devices', hint: 'Choose equipment', to: '/devices' },
  { icon: Gamepad2, label: 'Game Studio', hint: 'Coming soon', to: '/game-studio' },
  { icon: Code2, label: 'Code Studio', hint: 'Set up a project', to: '/code-studio' },
  { icon: Layers, label: 'Simulator', hint: 'Try virtual devices', to: '/simulator' },
  { icon: FlaskConical, label: 'Experiments', hint: 'Try a guided activity', to: '/experiments' },
]

// Decorative curves only, independent of the acquisition runtime.
function Wave({ muscle }: { muscle: boolean }) {
  return (
    <svg viewBox="0 0 245 150" aria-hidden="true" className={styles.wave}>
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} fill="none" stroke="currentColor" strokeWidth="1.5"
          opacity={0.23 + i * 0.033}
          d={muscle
            ? `M0 ${88+i} Q40 ${85+i*2} 59 ${72+i} T92 ${83+i} L114 ${25+i*2} L133 ${123-i} L155 ${12+i*3} L179 ${95+i} Q194 ${50+i} 260 ${68+i*2}`
            : `M-6 ${101-i} C52 ${148-i*4} 64 ${-80+i*6} 127 ${68+i*3} S188 ${-46+i*5} 255 ${64+i*3}`} />
      ))}
    </svg>
  )
}

export default function HomePage() {
  const { setActiveSignalSource, createProject, openProject, deleteProject, importProject, recentProjects } =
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
    <div className={ui.page}>
      <div className={ui.top}>
        <div>
          <h1>What will you explore?</h1>
          <p>Start with a signal or open a workspace.</p>
        </div>
        <div className={ui.actions}>
          <Button variant="secondary" onClick={() => setOpenProjectModal(true)}>
            <FolderOpen size={17} /> Open Project
          </Button>
          <Button variant="primary" onClick={() => setNewProjectModal(true)}>
            <Plus size={18} /> New Project
          </Button>
        </div>
      </div>

      <div className={styles.signals}>
        {signals.map(({ icon: Icon, label, mode, hint }) => (
          <button key={mode} className={`${ui.card} ${styles.signal}`} onClick={() => {
            setActiveSignalSource(mode === 'eeg' ? 'synthetic-eeg' : 'synthetic-emg')
            navigate('/signal-lab?mode=' + mode)
          }}>
            <Wave muscle={mode === 'emg'} />
            <span className={ui.icon}><Icon size={26} /></span>
            <strong>{label}</strong>
            <span>{hint}</span>
            <b>Open Signal Lab <ArrowRight size={16} /></b>
          </button>
        ))}
      </div>

      <h2>Workspaces</h2>
      <div className={styles.spaces}>
        {spaces.map(({ icon: Icon, label, hint, to }) => (
          <button key={to} className={`${ui.card} ${styles.space}`} disabled={to === '/game-studio'} onClick={() => navigate(to)}>
            <span className={ui.icon}><Icon size={23} /></span>
            <ArrowUpRight className={styles.arrow} size={18} />
            <strong>{label}</strong>
            <span>{hint}</span>
          </button>
        ))}
      </div>

      <h2>Recent projects</h2>
      {recentProjects.length === 0 ? (
        <div className={styles.empty}>
          <FolderOpen size={21} /> Projects you save on this computer will appear here.
        </div>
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
              data-initial-focus=""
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
