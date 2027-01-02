import type { SignalTelemetrySnapshot } from '@/services/signals/SignalSessionService'
import { unit } from './protocol'
import { signalRuntime } from '../signals/SignalRuntime'
import { normalizeWithCalibration } from '@/services/signals/SignalProcessing'

export type Source = 'keyboard' | 'eeg' | 'emg'
export interface Mapping { source: Source; live?: boolean; band: string; action: 'speed' | 'jump'; high: number; low: number }
export function readFeature(t: SignalTelemetrySnapshot, m: Mapping, key: boolean, now = Date.now()) {
  if (m.live || t.safety.stopLatch || !unit(m.low) || !unit(m.high) || m.low >= m.high) return null
  if (m.source === 'keyboard') return Number(key)
  if (signalRuntime.getEegSource() !== 'synthetic' || signalRuntime.getEmgSource() !== 'synthetic') return null
  if (!t.isSimulated || t.sourceKind !== 'synthetic') return null
  const s = m.source
  const stamp = (s === 'emg' ? t.emg.sample : t.eeg)?.timestamp
  const profile = t.calibration[s]
  if (profile && (profile.signalType !== s || profile.isSimulated !== t.isSimulated)) return null
  if (!t.streamFreshness[s] || !['good','fair'].includes(t.streamQuality[s]) || stamp == null || !Number.isFinite(stamp) || now < stamp || now - stamp > 750) return null
  const value = s === 'emg' ? t.emg.calibratedActivation : t.bands.find(b => b.band === m.band)?.power
  if (!unit(value)) return null
  return s === 'eeg' && m.band === 'alpha' && profile ? normalizeWithCalibration(value * 100, profile, 100) : value
}

export class InputMapper {
  private released = false
  clear() { this.released = false }
  map(value: number, m: Mapping) {
    if (m.action === 'speed') return { command: 'inputs' as const, payload: { speed: value } }
    if (value <= m.low) this.released = true
    if (this.released && value >= m.high) {
      this.released = false
      return { command: 'jump' as const, payload: { strength: value } }
    }
  }
}
