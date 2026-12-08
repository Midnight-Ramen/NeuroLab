import type {
  CalibrationProfile,
  EEGSample,
  EMGSample,
  SignalRecording,
  SignalRecordingMetadata,
} from '@/common/types/signal.types'

const RECORDINGS_STORAGE_KEY = 'neurolab:recordings'
const MAX_SAVED_RECORDINGS = 5
const MAX_RECORDED_EEG_FRAMES = 6000 // ~24 s @ 250 Hz or ~4 min @ 25 Hz batches
const MAX_RECORDED_EMG_FRAMES = 12000 // ~24 s @ 500 Hz
const MAX_IMPORT_BYTES = 1_500_000

const SYNTHETIC_NOTE =
  'Synthetic preview recording — mathematically generated in local browser storage, not physiological data.'

export class SignalSessionRecorder {
  private eegSamples: EEGSample[] = []
  private emgSamples: EMGSample[] = []
  private startTimeMs = 0
  private recording = false

  isRecording(): boolean {
    return this.recording
  }

  start(): void {
    this.eegSamples = []
    this.emgSamples = []
    this.startTimeMs = Date.now()
    this.recording = true
  }

  appendEEG(samples: EEGSample[]): void {
    if (!this.recording || samples.length === 0) return
    for (const sample of samples) {
      if (this.eegSamples.length >= MAX_RECORDED_EEG_FRAMES) break
      this.eegSamples.push(sample)
    }
  }

  appendEMG(samples: EMGSample[]): void {
    if (!this.recording || samples.length === 0) return
    for (const sample of samples) {
      if (this.emgSamples.length >= MAX_RECORDED_EMG_FRAMES) break
      this.emgSamples.push(sample)
    }
  }

  getStats(nowMs = Date.now()): { durationMs: number; eegCount: number; emgCount: number } {
    return {
      durationMs: this.recording ? Math.max(0, nowMs - this.startTimeMs) : 0,
      eegCount: this.eegSamples.length,
      emgCount: this.emgSamples.length,
    }
  }

  stop(
    name?: string,
    calibrationSnapshot?: { eeg: CalibrationProfile | null; emg: CalibrationProfile | null },
  ): SignalRecording {
    this.recording = false
    const now = Date.now()
    const durationMs = Math.max(250, now - this.startTimeMs)
    const cleanName =
      name?.trim() || `Synthetic Session ${new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`

    const metadata: SignalRecordingMetadata = {
      id: `rec_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      recordedAt: new Date(now).toISOString(),
      durationMs,
      eegSampleRateHz: 250,
      emgSampleRateHz: 500,
      eegFrameCount: this.eegSamples.length,
      emgFrameCount: this.emgSamples.length,
      isSimulated: true,
      ...(calibrationSnapshot ? { calibrationSnapshot } : {}),
    }

    return {
      version: 1,
      metadata,
      note: SYNTHETIC_NOTE,
      eegSamples: this.eegSamples.slice(),
      emgSamples: this.emgSamples.slice(),
    }
  }
}

function isValidEEGSample(item: unknown): item is EEGSample {
  if (!item || typeof item !== 'object') return false
  const rec = item as Partial<EEGSample>
  if (typeof rec.timestamp !== 'number' || !Array.isArray(rec.channels)) return false
  if (rec.channels.length !== 8) return false
  return rec.channels.every(v => typeof v === 'number' && Number.isFinite(v))
}

function isValidEMGSample(item: unknown): item is EMGSample {
  if (!item || typeof item !== 'object') return false
  const rec = item as Partial<EMGSample>
  return (
    typeof rec.timestamp === 'number' &&
    (rec.raw === null || (typeof rec.raw === 'number' && Number.isFinite(rec.raw))) &&
    typeof rec.musclePower === 'number' &&
    Number.isFinite(rec.musclePower) &&
    typeof rec.normalizedActivation === 'number' &&
    Number.isFinite(rec.normalizedActivation) &&
    typeof rec.thresholdActive === 'boolean'
  )
}

export function validateRecordingJson(rawJson: string): {
  recording: SignalRecording | null
  error: string | null
} {
  if (rawJson.length > MAX_IMPORT_BYTES) {
    return { recording: null, error: 'Recording file exceeds 1.5 MB local import limit.' }
  }

  try {
    const parsed = JSON.parse(rawJson) as Partial<SignalRecording>
    if (!parsed || parsed.version !== 1 || !parsed.metadata || typeof parsed.metadata.id !== 'string') {
      return { recording: null, error: 'Unrecognized NeuroLab recording schema (expected version 1).' }
    }
    const eegSamples = Array.isArray(parsed.eegSamples)
      ? parsed.eegSamples.filter(isValidEEGSample).slice(0, MAX_RECORDED_EEG_FRAMES)
      : []
    const emgSamples = Array.isArray(parsed.emgSamples)
      ? parsed.emgSamples.filter(isValidEMGSample).slice(0, MAX_RECORDED_EMG_FRAMES)
      : []

    if (eegSamples.length === 0 && emgSamples.length === 0) {
      return { recording: null, error: 'Recording contains no valid EEG or EMG frames.' }
    }

    const meta = parsed.metadata
    const recording: SignalRecording = {
      version: 1,
      metadata: {
        id: meta.id,
        name: typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : 'Imported Synthetic Recording',
        recordedAt: typeof meta.recordedAt === 'string' ? meta.recordedAt : new Date().toISOString(),
        durationMs: typeof meta.durationMs === 'number' && meta.durationMs > 0 ? meta.durationMs : 1000,
        eegSampleRateHz: typeof meta.eegSampleRateHz === 'number' ? meta.eegSampleRateHz : 250,
        emgSampleRateHz: typeof meta.emgSampleRateHz === 'number' ? meta.emgSampleRateHz : 500,
        eegFrameCount: eegSamples.length,
        emgFrameCount: emgSamples.length,
        isSimulated: true,
      },
      note: typeof parsed.note === 'string' ? parsed.note : SYNTHETIC_NOTE,
      eegSamples,
      emgSamples,
    }
    return { recording, error: null }
  } catch {
    return { recording: null, error: 'Invalid JSON file format.' }
  }
}

class LocalRecordingStorage {
  list(): SignalRecording[] {
    try {
      const raw = localStorage.getItem(RECORDINGS_STORAGE_KEY)
      if (!raw) return []
      const arr = JSON.parse(raw) as unknown
      if (!Array.isArray(arr)) return []
      const valid: SignalRecording[] = []
      for (const item of arr) {
        if (item && typeof item === 'object') {
          const check = validateRecordingJson(JSON.stringify(item))
          if (check.recording) valid.push(check.recording)
        }
      }
      return valid
    } catch {
      return []
    }
  }

  save(recording: SignalRecording): SignalRecording[] {
    const existing = this.list().filter(r => r.metadata.id !== recording.metadata.id)
    // Trim very large recordings to stay safely within browser localStorage limits
    const compact: SignalRecording = {
      ...recording,
      eegSamples: recording.eegSamples.slice(-2500),
      emgSamples: recording.emgSamples.slice(-4000),
    }
    compact.metadata.eegFrameCount = compact.eegSamples.length
    compact.metadata.emgFrameCount = compact.emgSamples.length

    let next = [compact, ...existing].slice(0, MAX_SAVED_RECORDINGS)
    while (next.length > 0) {
      try {
        localStorage.setItem(RECORDINGS_STORAGE_KEY, JSON.stringify(next))
        return next
      } catch {
        next = next.slice(0, -1)
      }
    }
    return []
  }

  remove(id: string): SignalRecording[] {
    const next = this.list().filter(r => r.metadata.id !== id)
    try {
      localStorage.setItem(RECORDINGS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage unavailable
    }
    return next
  }

  clear(): void {
    try {
      localStorage.removeItem(RECORDINGS_STORAGE_KEY)
    } catch {
      // Storage unavailable
    }
  }
}

export const recordingStorage = new LocalRecordingStorage()
