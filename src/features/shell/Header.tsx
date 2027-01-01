import { SIGNAL_MAX_AGE_MS } from '@/services/signals/SignalProvider'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { useSyncExternalStore, useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useProject } from '@/app/providers/ProjectContext'
import { useSafety } from '@/app/providers/SafetyContext'
import type { OutputDeviceType, SignalSourceType } from '@/common/types/project.types'
import { signalSessionService } from '@/services/signals/SignalSessionService'
import { EmergencyStop } from './EmergencyStop'
import { DeviceStatusPill } from './DeviceStatusPill'
import styles from './Header.module.css'

const WORKSPACE_TITLES: Record<string, string> = {
  '/': 'Home',
  '/game-studio': 'Game Studio',
  '/signal-lab': 'Signal Lab',
  '/code-studio': 'Code Studio',
  '/simulator': 'Simulator',
  '/devices': 'Devices',
  '/experiments': 'Experiments',
  '/settings': 'Settings',
  '/help': 'Help & Documentation',
}

function boardMeta(stopped: boolean) {
  const provider = signalRuntime.spikerBit
  const diag = provider.getDiagnostics()
  if (diag.connectionState !== 'connected') return { name: 'Spiker:bit (Disconnected)', status: 'disconnected' as const }
  if (stopped || diag.fwStopped) return { name: 'Spiker:bit (Stopped)', status: 'error' as const }
  if (!diag.streaming) return { name: 'Spiker:bit (Connected idle)', status: 'connected' as const }
  const diagnostic = diag.handshake?.variant === 'diag'
  const fresh = diagnostic ? diag.lastPacketAt !== null && Date.now() - diag.lastPacketAt <= SIGNAL_MAX_AGE_MS : provider.isFresh()
  if (!fresh) return { name: 'Spiker:bit (Stale)', status: 'error' as const }
  return { name: diagnostic ? 'Spiker:bit (Counters)' : 'Spiker:bit (Live EMG)', status: 'connected' as const }
}

function brainBitMeta(stopped: boolean) {
  const provider = signalRuntime.brainBit
  const diag = provider.getDiagnostics()
  if (diag.connectionState !== 'connected') return { name: 'BrainBit (Disconnected)', status: 'disconnected' as const }
  if (stopped) return { name: 'BrainBit (Stopped)', status: 'error' as const }
  if (diag.mode === 'resist') return { name: 'BrainBit (Contact check)', status: 'connected' as const }
  if (diag.mode !== 'signal') return { name: 'BrainBit (Connected idle)', status: 'connected' as const }
  if (!provider.isFresh()) return { name: 'BrainBit (Stale)', status: 'error' as const }
  if (diag.overallQuality === 'poor' || diag.overallQuality === 'no-contact') {
    return { name: 'BrainBit (Signal Artifact)', status: 'simulated' as const }
  }
  return { name: 'BrainBit (Live EEG)', status: 'connected' as const }
}

function getSignalStatusMeta(source: Exclude<SignalSourceType, 'spikerbit' | 'brainbit'>) {
  switch (source) {
    case 'synthetic-eeg':
      return { name: 'Synthetic EEG', status: 'simulated' as const }
    case 'synthetic-emg':
      return { name: 'Synthetic EMG', status: 'simulated' as const }
    case 'none':
      return { name: 'None', status: 'disconnected' as const }
  }
}

function getOutputStatusMeta(device: OutputDeviceType, isStopped: boolean) {
  if (isStopped) {
    return { name: 'Halted (STOP)', status: 'error' as const }
  }
  switch (device) {
    case 'virtual-led':
      return { name: 'Virtual LED', status: 'simulated' as const }
    case 'virtual-servo':
      return { name: 'Virtual Servo (Planned)', status: 'disconnected' as const }
    case 'spikerbit-servo':
      return boardMeta(isStopped)
    case 'hummingbird':
      return { name: 'Hummingbird (Disconnected)', status: 'disconnected' as const }
    case 'finch':
      return { name: 'Finch 2 (Disconnected)', status: 'disconnected' as const }
    case 'microbit':
    case 'esp32':
    case 'aihand':
      return { name: 'Unavailable device', status: 'disconnected' as const }
    case 'none':
      return { name: 'None', status: 'disconnected' as const }
  }
}

export function Header() {
  const { pathname } = useLocation()
  const { currentProject, activeSignalSource, activeOutputDevice } = useProject()
  const { isStopped } = useSafety()
  const signalQuality = useSyncExternalStore(
    signalSessionService.subscribe,
    signalSessionService.getSnapshot,
  )

  const workspaceTitle = WORKSPACE_TITLES[pathname] ?? 'NeuroLab'
  const board = signalRuntime.spikerBit
  const brainBit = signalRuntime.brainBit
  const diag = useSyncExternalStore(board.subscribeDiagnostics, board.getDiagnostics)
  const brainBitDiag = useSyncExternalStore(brainBit.subscribeDiagnostics, brainBit.getDiagnostics)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!diag.streaming && brainBitDiag.mode !== 'signal') return
    const timer = setInterval(() => tick(n => n + 1), 200)
    return () => clearInterval(timer)
  }, [diag.streaming, brainBitDiag.mode])
  const inputMeta =
    activeSignalSource === 'spikerbit'
      ? boardMeta(isStopped)
      : activeSignalSource === 'brainbit'
        ? brainBitMeta(isStopped)
        : !signalQuality.isFresh
          ? {
              name:
                signalQuality.lastSampleTimestamp === null
                  ? 'Signal Unavailable / Paused'
                  : 'Signal Stale / Invalid',
              status: 'error' as const,
            }
          : getSignalStatusMeta(activeSignalSource)
  const outputMeta = getOutputStatusMeta(activeOutputDevice, isStopped)

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <span className={styles.workspace}>{workspaceTitle}</span>
        {currentProject && (
          <>
            <ChevronRight size={14} className={styles.sep} aria-hidden="true" />
            <span className={styles.projectName} title={currentProject.name}>
              {currentProject.name}
            </span>
          </>
        )}
      </div>

      <div className={styles.right}>
        <DeviceStatusPill
          label="Input"
          type="input"
          status={inputMeta.status}
          name={inputMeta.name}
        />
        <DeviceStatusPill
          label="Output"
          type="output"
          status={outputMeta.status}
          name={outputMeta.name}
        />
        <EmergencyStop />
      </div>
    </header>
  )
}
