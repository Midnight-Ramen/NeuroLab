import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  Zap,
  Play,
  Square,
  ChevronLeft,
  ChevronRight,
  Code2,
  Info,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react'
import { Button } from '@/common/components/Button'
import { Badge } from '@/common/components/Badge'
import { Modal } from '@/common/components/Modal'
import { useSafety } from '@/app/providers/SafetyContext'
import { useProject } from '@/app/providers/ProjectContext'
import type { OutputDeviceType, SignalSourceType } from '@/common/types/project.types'
import { calibrationStore } from '@/services/signals/SignalProcessing'
import { diagnosticsService, type DiagnosticEntry } from '@/services/diagnostics/DiagnosticsService'
import styles from './CodeStudioPage.module.css'

const DEFAULT_LEFT = 240
const DEFAULT_RIGHT = 230
const COLLAPSED_WIDTH = 40
const MIN_PANEL = 180
const MAX_PANEL = 340

export default function CodeStudioPage() {
  const navigate = useNavigate()
  const calibration = useSyncExternalStore(calibrationStore.subscribe, calibrationStore.getSnapshot)
  const { isStopped, emergencyStop } = useSafety()
  const {
    currentProject,
    activeSignalSource,
    activeOutputDevice,
    setActiveSignalSource,
    setActiveOutputDevice,
    updateProject,
    createProject,
  } = useProject()

  const studioRef = useRef<HTMLDivElement>(null)
  const [leftCollapsed, setLeftCollapsed] = useState(false)
  const [rightCollapsed, setRightCollapsed] = useState(false)
  const [leftWidth, setLeftWidth] = useState(DEFAULT_LEFT)
  const [rightWidth, setRightWidth] = useState(DEFAULT_RIGHT)

  const [synthFocus, setSynthFocus] = useState(55)
  const [synthEmg, setSynthEmg] = useState(24)
  const [calibrationOpen, setCalibrationOpen] = useState(false)
  const [titleDraft, setTitleDraft] = useState(currentProject?.name ?? 'Untitled Project')
  const [diagnostics, setDiagnostics] = useState<DiagnosticEntry[]>(() =>
    diagnosticsService.getEntries().slice(0, 4),
  )

  useEffect(() => {
    setTitleDraft(currentProject?.name ?? 'Untitled Project')
  }, [currentProject?.id, currentProject?.name])

  useEffect(() => {
    return diagnosticsService.subscribe(entries => {
      setDiagnostics(entries.slice(0, 4))
    })
  }, [])

  function commitProjectTitle() {
    const trimmed = titleDraft.trim()
    if (!trimmed) {
      setTitleDraft(currentProject?.name ?? 'Untitled Project')
      return
    }
    if (currentProject) {
      if (trimmed !== currentProject.name) {
        updateProject({ name: trimmed })
      }
    } else if (trimmed !== 'Untitled Project') {
      createProject(trimmed)
    }
  }

  function startResize(side: 'left' | 'right', e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault()
    const startX = e.clientX
    const initialLeft = leftWidth
    const initialRight = rightWidth

    function onMove(moveEvent: PointerEvent) {
      const containerWidth = studioRef.current?.clientWidth ?? 1200
      const delta = moveEvent.clientX - startX
      if (side === 'left') {
        const maxAllowed = Math.min(MAX_PANEL, containerWidth - 520 - (rightCollapsed ? COLLAPSED_WIDTH : rightWidth))
        setLeftWidth(Math.max(MIN_PANEL, Math.min(Math.max(MIN_PANEL, maxAllowed), initialLeft + delta)))
      } else {
        const maxAllowed = Math.min(MAX_PANEL, containerWidth - 520 - (leftCollapsed ? COLLAPSED_WIDTH : leftWidth))
        setRightWidth(Math.max(MIN_PANEL, Math.min(Math.max(MIN_PANEL, maxAllowed), initialRight - delta)))
      }
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const effectiveLeft = leftCollapsed ? COLLAPSED_WIDTH : leftWidth
  const effectiveRight = rightCollapsed ? COLLAPSED_WIDTH : rightWidth

  const gridStyle = {
    gridTemplateColumns: `${effectiveLeft}px 5px minmax(420px, 1fr) 5px ${effectiveRight}px`,
  }

  const simulatedAlpha = (0.18 + (synthFocus / 100) * 0.65).toFixed(2)
  const simulatedRms = (synthEmg / 100).toFixed(2)
  const ledColor = isStopped
    ? '#6B7280'
    : activeOutputDevice === 'none'
      ? '#9CA3AF'
      : activeSignalSource === 'synthetic-emg'
        ? (synthEmg > 50 ? '#119D91' : '#334155')
        : (synthFocus > 60 ? '#7656D8' : '#22C55E')

  return (
    <div ref={studioRef} className={styles.studio} style={gridStyle}>
      {/* Left Panel — Inputs */}
      <aside
        className={[styles.panel, leftCollapsed ? styles.panelCollapsed : ''].join(' ')}
        aria-label="Signal inputs"
      >
        <div className={styles.panelHeader}>
          {!leftCollapsed && <span className={styles.panelTitle}>Inputs</span>}
          <button
            type="button"
            className={styles.collapseBtn}
            onClick={() => setLeftCollapsed(c => !c)}
            aria-label={leftCollapsed ? 'Expand inputs panel' : 'Collapse inputs panel'}
            title={leftCollapsed ? 'Expand inputs panel' : 'Collapse inputs panel'}
          >
            {leftCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {!leftCollapsed && (
          <div className={styles.panelBody}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="studio-signal-source">
                Signal Source
              </label>
              <select
                id="studio-signal-source"
                className={styles.select}
                value={activeSignalSource}
                onChange={e => setActiveSignalSource(e.target.value as SignalSourceType)}
              >
                <option value="synthetic-eeg">Synthetic EEG (Preview)</option>
                <option value="synthetic-emg">Synthetic EMG (Preview)</option>
                <option value="brainbit" disabled>BrainBit Pro (Disconnected — Phase 5)</option>
                <option value="spikerbit" disabled>Spiker:bit EMG (Disconnected — Phase 6)</option>
                <option value="none">None</option>
              </select>
            </div>

            {activeSignalSource !== 'none' && (
              <div className={styles.signalReadout}>
                <div className={styles.readoutRow}>
                  <Activity size={13} style={{ color: 'var(--color-eeg)' }} />
                  <span className={styles.readoutLabel}>Alpha Power</span>
                  <span className={styles.readoutValue} style={{ color: 'var(--color-eeg)' }}>
                    {simulatedAlpha}
                  </span>
                </div>
                <div className={styles.readoutRow}>
                  <Zap size={13} style={{ color: 'var(--color-emg)' }} />
                  <span className={styles.readoutLabel}>EMG RMS</span>
                  <span className={styles.readoutValue} style={{ color: 'var(--color-emg)' }}>
                    {simulatedRms}
                  </span>
                </div>
                <div className={styles.readoutRow}>
                  <span className={styles.readoutLabel}>Quality</span>
                  <Badge variant="simulated" size="sm">Synthetic</Badge>
                </div>
              </div>
            )}

            <Button
              variant="secondary"
              size="sm"
              fullWidth
              onClick={() => setCalibrationOpen(true)}
            >
              <SlidersHorizontal size={13} />
              Baseline Calibration
            </Button>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Synthetic Input Controls</span>
              <div className={styles.synthSlider}>
                <label className={styles.sliderLabel} htmlFor="synth-focus-slider">
                  Simulated Focus / Alpha ({synthFocus}%)
                </label>
                <input
                  id="synth-focus-slider"
                  type="range"
                  min="0"
                  max="100"
                  value={synthFocus}
                  onChange={e => setSynthFocus(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>
              <div className={styles.synthSlider}>
                <label className={styles.sliderLabel} htmlFor="synth-emg-slider">
                  Simulated Muscle RMS ({synthEmg}%)
                </label>
                <input
                  id="synth-emg-slider"
                  type="range"
                  min="0"
                  max="100"
                  value={synthEmg}
                  onChange={e => setSynthEmg(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>
            </div>

            <div className={styles.infoCard}>
              <Info size={13} />
              <span>Synthetic preview values only — not real biosignals.</span>
            </div>
          </div>
        )}
      </aside>

      {/* Left Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize inputs panel"
        tabIndex={0}
        className={styles.resizer}
        onPointerDown={e => !leftCollapsed && startResize('left', e)}
        onDoubleClick={() => setLeftWidth(DEFAULT_LEFT)}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft') setLeftWidth(w => Math.max(MIN_PANEL, w - 16))
          if (e.key === 'ArrowRight') setLeftWidth(w => Math.min(MAX_PANEL, w + 16))
        }}
      />

      {/* Center Panel — Programming */}
      <section className={styles.centerPanel} aria-label="Programming workspace">
        <div className={styles.programToolbar}>
          <div className={styles.titleWrap}>
            <input
              type="text"
              className={styles.programTitleInput}
              value={titleDraft}
              onChange={e => setTitleDraft(e.target.value)}
              onBlur={commitProjectTitle}
              onKeyDown={e => { if (e.key === 'Enter') commitProjectTitle() }}
              aria-label="Project title"
            />
            {!currentProject && (
              <Badge variant="default" size="sm">Unsaved session</Badge>
            )}
          </div>

          <div className={styles.programActions}>
            <Button
              variant="primary"
              size="sm"
              disabled
              title="Blockly execution runtime will be enabled in Phase 3"
            >
              <Play size={14} />
              Run (Phase 3)
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => emergencyStop('Code Studio STOP pressed')}
            >
              <Square size={14} />
              STOP
            </Button>
          </div>
        </div>

        <div className={styles.blocklyArea}>
          <div className={styles.blocklyPlaceholder}>
            <Code2 size={44} style={{ color: 'var(--color-code)', opacity: 0.7 }} />
            <h2 className={styles.blocklyTitle}>Blockly Programming Workspace</h2>
            <p className={styles.blocklyDesc}>
              Visual biosignal programming with Google Blockly is scheduled for <strong>Phase 3</strong>.
              Student programs will remain completely independent of specific input sensors or output hardware.
            </p>
            <div className={styles.boundaryPillRow}>
              <Badge variant="eeg" size="sm">Signal Rules Boundary</Badge>
              <Badge variant="emg" size="sm">Device Adapter Boundary</Badge>
              <Badge variant="planned" size="sm">Blockly Runtime: Phase 3</Badge>
            </div>
          </div>
        </div>

        <div className={styles.statusBar}>
          <span className={styles.statusItem}>
            <span
              className={styles.statusDot}
              style={{
                background: isStopped ? 'var(--color-safety)' : 'var(--color-status-connected)',
              }}
            />
            {isStopped ? 'STOP Latch Active' : 'Safe (Idle)'}
          </span>
          <span className={styles.statusItem}>
            Input: <strong>{activeSignalSource}</strong>
          </span>
          <span className={styles.statusItem}>
            Output: <strong>{activeOutputDevice}</strong>
          </span>
        </div>
      </section>

      {/* Right Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize outputs panel"
        tabIndex={0}
        className={styles.resizer}
        onPointerDown={e => !rightCollapsed && startResize('right', e)}
        onDoubleClick={() => setRightWidth(DEFAULT_RIGHT)}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft') setRightWidth(w => Math.min(MAX_PANEL, w + 16))
          if (e.key === 'ArrowRight') setRightWidth(w => Math.max(MIN_PANEL, w - 16))
        }}
      />

      {/* Right Panel — Outputs */}
      <aside
        className={[styles.panel, styles.rightPanel, rightCollapsed ? styles.panelCollapsed : ''].join(' ')}
        aria-label="Output devices"
      >
        <div className={styles.panelHeader}>
          {!rightCollapsed && <span className={styles.panelTitle}>Outputs</span>}
          <button
            type="button"
            className={styles.collapseBtn}
            onClick={() => setRightCollapsed(c => !c)}
            aria-label={rightCollapsed ? 'Expand outputs panel' : 'Collapse outputs panel'}
            title={rightCollapsed ? 'Expand outputs panel' : 'Collapse outputs panel'}
          >
            {rightCollapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
        </div>

        {!rightCollapsed && (
          <div className={styles.panelBody}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="studio-output-device">
                Output Device
              </label>
              <select
                id="studio-output-device"
                className={styles.select}
                value={activeOutputDevice}
                onChange={e => setActiveOutputDevice(e.target.value as OutputDeviceType)}
              >
                <option value="virtual-led">Virtual LED (Preview)</option>
                <option value="virtual-servo" disabled>Virtual Servo (Planned — Phase 3)</option>
                <option value="spikerbit-servo" disabled>Spiker:bit Servo P0 (Disconnected — Phase 6)</option>
                <option value="finch" disabled>Finch 2 (Disconnected — Phase 4)</option>
                <option value="hummingbird" disabled>Hummingbird (Disconnected — Phase 4)</option>
                <option value="microbit" disabled>micro:bit V2 (Disconnected — Phase 4)</option>
                <option value="none">None</option>
              </select>
            </div>

            <div className={styles.virtualPreview}>
              <div
                className={styles.virtualLED}
                style={{ background: ledColor }}
                aria-label={isStopped ? 'Virtual output halted by STOP' : 'Virtual LED preview'}
              />
              <span className={styles.virtualLabel}>
                {isStopped ? 'Halted (STOP)' : activeOutputDevice === 'none' ? 'No output' : 'Virtual Preview'}
              </span>
            </div>

            <div className={styles.commandStatus}>
              <div className={styles.commandRow}>
                <span className={styles.commandLabel}>Physical Outputs</span>
                <Badge variant="disconnected" size="sm">Disabled</Badge>
              </div>
              <div className={styles.commandRow}>
                <span className={styles.commandLabel}>Execution</span>
                <Badge variant="planned" size="sm">Phase 3</Badge>
              </div>
            </div>

            <div className={styles.feedbackSection}>
              <div className={styles.feedbackTitle}>
                <Terminal size={12} />
                <span>Execution Feedback</span>
              </div>
              {diagnostics.length === 0 ? (
                <p className={styles.feedbackEmpty}>No safety or device events yet.</p>
              ) : (
                <ul className={styles.feedbackList}>
                  {diagnostics.map(entry => (
                    <li key={entry.id} className={styles.feedbackItem}>
                      <strong>{entry.label}:</strong> {entry.detail}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </aside>

      <Modal
        open={calibrationOpen}
        onClose={() => setCalibrationOpen(false)}
        title="Baseline Calibration Profiles"
        size="sm"
      >
        <div className={styles.calModalBody}>
          <Badge variant={calibration.eeg || calibration.emg ? 'connected' : 'simulated'}>
            {calibration.eeg || calibration.emg ? 'Calibrated Locally' : 'Default Thresholds'}
          </Badge>
          <p>
            EEG Calibration: {calibration.eeg
              ? `Threshold ${Math.round(calibration.eeg.threshold * 100)}% (Rest ${calibration.eeg.restMean.toFixed(1)}, Active ${calibration.eeg.activeMean.toFixed(1)})`
              : 'Not yet captured — using default baseline.'}
          </p>
          <p>
            EMG Calibration: {calibration.emg
              ? `Threshold ${Math.round(calibration.emg.threshold * 100)}% (Rest ${calibration.emg.restMean.toFixed(1)}, Active ${calibration.emg.activeMean.toFixed(1)})`
              : 'Not yet captured — using default 35% threshold.'}
          </p>
          <div className={styles.calModalActions}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCalibrationOpen(false)
                navigate('/signal-lab')
              }}
            >
              Open Signal Lab Calibration
            </Button>
            <Button variant="primary" size="sm" onClick={() => setCalibrationOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
