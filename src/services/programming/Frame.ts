import { signalRuntime as runtime } from '../signals/SignalRuntime'
import { safetyManager } from '../safety/SafetyManager'
import type { Frame } from './Runner'

export function readFrame(live: boolean): Frame | null {
  if (
    safetyManager.getSnapshot().isStopped ||
    runtime.playback ||
    runtime.getEegSource() !== 'synthetic' ||
    !runtime.streaming ||
    runtime.getEmgSource() !== (live ? 'spikerbit' : 'synthetic')
  )
    return null
  const provider = live ? runtime.spikerBit : runtime.emg
  if (live) {
    const d = runtime.spikerBit.getDiagnostics()
    if (
      !runtime.spikerBit.getCalibration() ||
      d.connectionState !== 'connected' ||
      !d.streaming ||
      d.fwStopped ||
      d.handshake?.variant !== 'emg'
    )
      return null
  } else if (!runtime.eeg.isFresh()) return null
  const sample = provider.getLatestEMG()
  if (!provider.isFresh() || !sample || !Number.isFinite(sample.normalizedActivation)) return null
  const bands: Record<string, number> = {}
  if (!live) for (const item of runtime.eeg.getLatestBandResult().bands) bands[item.band] = item.power * 100
  return { activation: sample.normalizedActivation * 100, active: sample.thresholdActive, bands }
}
