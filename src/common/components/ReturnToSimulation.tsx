import { useProject } from '@/app/providers/ProjectContext'
import { useSafety } from '@/app/providers/SafetyContext'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { safetyManager } from '@/services/safety/SafetyManager'
import { spikerBitOutputAdapter } from '@/services/devices/SpikerBitOutputAdapter'

export function ReturnToSimulation({ onSwitch, selected = false }: { onSwitch: () => void; selected?: boolean }) {
  const { setActiveSignalSource } = useProject()
  const { isStopped, isArmed } = useSafety()
  if (!selected && !signalRuntime.playback && signalRuntime.getEegSource() === 'synthetic'
    && signalRuntime.getEmgSource() === 'synthetic') return null

  function switchSource() {
    const safety = safetyManager.getSnapshot()
    if (safety.isStopped || safety.isArmed || spikerBitOutputAdapter.getState().physicalPermitted
      || signalRuntime.spikerBit.getDiagnostics().fwArmed) return
    onSwitch()
    // Exit playback only after both live sources have been deselected.
    signalRuntime.setEegSource('synthetic')
    signalRuntime.setEmgSource('synthetic')
    if (signalRuntime.playback) signalRuntime.exitPlayback()
    setActiveSignalSource('synthetic-emg')
    signalRuntime.setMode('combined')
    signalRuntime.setStreaming(true)
  }

  return <button disabled={isStopped || isArmed} onClick={switchSource}>Return to Simulation</button>
}
