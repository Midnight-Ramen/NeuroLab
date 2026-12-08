import { useSyncExternalStore } from 'react'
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
  '/signal-lab': 'Signal Lab',
  '/game-studio': 'Game Studio',
  '/code-studio': 'Code Studio',
  '/simulator': 'Simulator',
  '/devices': 'Devices',
  '/experiments': 'Experiments',
  '/settings': 'Settings',
  '/help': 'Help & Documentation',
}

function getSignalStatusMeta(source: SignalSourceType) {
  switch (source) {
    case 'synthetic-eeg':
      return { name: 'Synthetic EEG', status: 'simulated' as const }
    case 'synthetic-emg':
      return { name: 'Synthetic EMG', status: 'simulated' as const }
    case 'brainbit':
      return { name: 'BrainBit (Disconnected)', status: 'disconnected' as const }
    case 'spikerbit':
      return { name: 'Spiker:bit (Disconnected)', status: 'disconnected' as const }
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
      return { name: 'Spiker:bit Servo P0 (Disconnected)', status: 'disconnected' as const }
    case 'hummingbird':
      return { name: 'Hummingbird (Disconnected)', status: 'disconnected' as const }
    case 'finch':
      return { name: 'Finch 2 (Disconnected)', status: 'disconnected' as const }
    case 'microbit':
      return { name: 'micro:bit V2 (Disconnected)', status: 'disconnected' as const }
    case 'esp32':
      return { name: 'ESP32 (Planned)', status: 'disconnected' as const }
    case 'aihand':
      return { name: 'AiHand (Planned)', status: 'disconnected' as const }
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
  const inputMeta = !signalQuality.isFresh
    ? { name: signalQuality.lastSampleTimestamp === null ? 'Signal Unavailable / Paused' : 'Signal Stale / Invalid', status: 'error' as const }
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
