/**
 * Bounded diagnostics ring buffer and classroom station identification service.
 *
 * Combines NeuroLab prototype station pairing metadata (Station ID, Device Label,
 * Bluetooth sticker name) with Sight2Motion-inspired monotonic execution diagnostics
 * that explicitly mark physicalConfirmation: 'not-observed'.
 */

export type DiagnosticTone = 'info' | 'good' | 'warn' | 'error'

export interface DiagnosticEntry {
  id: string
  timestamp: string
  monotonicMs: number
  category: 'safety' | 'project' | 'signal' | 'device' | 'simulator'
  label: string
  detail: string
  tone: DiagnosticTone
  physicalConfirmation: 'not-observed'
}

export interface StationConfig {
  stationId: string
  finchLabel: string
  bluetoothSticker: string
}

const STATION_STORAGE_KEY = 'neurolab:station'
const MAX_ENTRIES = 64

type DiagnosticsListener = (entries: DiagnosticEntry[]) => void

class DiagnosticsService {
  private entries: DiagnosticEntry[] = []
  private listeners = new Set<DiagnosticsListener>()

  getEntries(): DiagnosticEntry[] {
    return this.entries
  }

  subscribe(listener: DiagnosticsListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  log(
    category: DiagnosticEntry['category'],
    label: string,
    detail: string,
    tone: DiagnosticTone = 'info',
  ): void {
    const entry: DiagnosticEntry = {
      id: `diag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      monotonicMs: Math.round(performance.now()),
      category,
      label,
      detail,
      tone,
      physicalConfirmation: 'not-observed',
    }
    this.entries = [entry, ...this.entries].slice(0, MAX_ENTRIES)
    for (const listener of this.listeners) {
      listener(this.entries)
    }
  }

  clearEntries(): void {
    this.entries = []
    for (const listener of this.listeners) {
      listener(this.entries)
    }
  }

  getStationConfig(): StationConfig {
    try {
      const raw = localStorage.getItem(STATION_STORAGE_KEY)
      if (!raw) {
        return { stationId: '1', finchLabel: 'FINCH 01', bluetoothSticker: '' }
      }
      const parsed = JSON.parse(raw) as Partial<StationConfig>
      return {
        stationId: typeof parsed.stationId === 'string' ? parsed.stationId : '1',
        finchLabel: typeof parsed.finchLabel === 'string' ? parsed.finchLabel : 'FINCH 01',
        bluetoothSticker:
          typeof parsed.bluetoothSticker === 'string' ? parsed.bluetoothSticker : '',
      }
    } catch {
      return { stationId: '1', finchLabel: 'FINCH 01', bluetoothSticker: '' }
    }
  }

  saveStationConfig(config: StationConfig): void {
    try {
      localStorage.setItem(STATION_STORAGE_KEY, JSON.stringify(config))
    } catch {
      // Storage unavailable
    }
  }
}

export const diagnosticsService = new DiagnosticsService()
