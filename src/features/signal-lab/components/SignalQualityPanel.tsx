import { useRef, type ChangeEvent } from 'react'
import {
  SlidersHorizontal,
  Download,
  Upload,
  Play,
  Pause,
  CircleDot,
  Square,
  ShieldCheck,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import type {
  ArtifactSimulationMode,
  CalibrationProfile,
  SignalQualityReport,
  SignalRecording,
} from '@/common/types/signal.types'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import { SIGNAL_MAX_AGE_MS } from '@/services/signals/SignalProvider'
import styles from './SignalLabComponents.module.css'

interface SignalQualityPanelProps {
  streaming: boolean
  packetFresh?: boolean
  isPlayback: boolean
  isHardwareSource?: boolean
  hardwareDeviceName?: 'BrainBit' | 'Spiker:bit'
  qualityReport: SignalQualityReport
  noiseLevel: number
  artifactMode: ArtifactSimulationMode
  notch60Hz: boolean
  isArmed: boolean
  isStopped: boolean
  eegCalibration: CalibrationProfile | null
  emgCalibration: CalibrationProfile | null
  isRecording: boolean
  recordingElapsedMs: number
  recordingFramesCount: number
  savedRecordings: SignalRecording[]
  selectedRecordingId: string
  onNoiseLevelChange: (val: number) => void
  onArtifactModeChange: (mode: ArtifactSimulationMode) => void
  onNotch60HzChange: (enabled: boolean) => void
  onToggleArmTest: () => void
  onOpenCalibration: () => void
  onToggleStream: () => void
  onToggleRecording: () => void
  onSelectRecording: (id: string) => void
  onPlayRecording: (id: string) => void
  onReturnToLive: () => void
  onDeleteRecording: (id: string) => void
  onExportRecording: () => void
  onImportRecording: (jsonText: string) => void
}

export function SignalQualityPanel({
  streaming,
  packetFresh,
  isPlayback,
  isHardwareSource = false,
  hardwareDeviceName = 'Spiker:bit',
  qualityReport,
  noiseLevel,
  artifactMode,
  notch60Hz,
  isArmed,
  isStopped,
  eegCalibration,
  emgCalibration,
  isRecording,
  recordingElapsedMs,
  recordingFramesCount,
  savedRecordings,
  selectedRecordingId,
  onNoiseLevelChange,
  onArtifactModeChange,
  onNotch60HzChange,
  onToggleArmTest,
  onOpenCalibration,
  onToggleStream,
  onToggleRecording,
  onSelectRecording,
  onPlayRecording,
  onReturnToLive,
  onDeleteRecording,
  onExportRecording,
  onImportRecording,
}: SignalQualityPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  async function handleFilePicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    onImportRecording(text)
  }

  const isHardwareBrainBit = isHardwareSource && hardwareDeviceName === 'BrainBit'

  const freshnessLabel = !qualityReport.isFresh
    ? `Stale (> ${SIGNAL_MAX_AGE_MS} ms)`
    : !streaming && !isPlayback
      ? 'Paused'
      : qualityReport.freshnessAgeMs !== null
        ? `Fresh (${qualityReport.freshnessAgeMs} ms)`
        : 'Fresh (< 40 ms)'

  const selectedRecording = savedRecordings.find(r => r.metadata.id === selectedRecordingId) ?? savedRecordings[0] ?? null

  return (
    <div className={styles.sideStack}>
      <div className={styles.sideCard}>
        <div className={styles.subHeader}>
          <h3 className={styles.subTitle}>Quality, Watchdog &amp; Artifacts</h3>
          <Badge variant={isHardwareSource ? (isHardwareBrainBit ? 'eeg' : 'emg') : 'simulated'} size="sm">
            {isHardwareSource ? hardwareDeviceName : isPlayback ? 'Playback' : 'Synthetic'}
          </Badge>
        </div>

        <div className={styles.qualityStats}>
          <div className={styles.statRow}>
            <span>Sample rates</span>
            <strong>
              {isHardwareBrainBit
                ? streaming
                  ? 'EEG target 250 Hz'
                  : 'No live EEG'
                : isHardwareSource
                  ? streaming
                    ? 'EMG target 25 Hz'
                    : 'No live EMG'
                  : '250 Hz EEG / 500 Hz EMG'}
            </strong>
          </div>
          <div className={styles.statRow}>
            <span>Watchdog</span>
            <strong
              className={
                !qualityReport.isFresh && !(isHardwareBrainBit && packetFresh)
                  ? styles.freshStale
                  : streaming || isPlayback
                    ? styles.freshOk
                    : styles.freshIdle
              }
            >
              {isHardwareSource && !streaming
                ? isHardwareBrainBit
                  ? 'No fresh EEG'
                  : 'No fresh EMG'
                : isHardwareBrainBit && packetFresh && !qualityReport.isFresh
                  ? `Packets fresh · Quality ${qualityReport.overall}`
                  : freshnessLabel}
            </strong>
          </div>
          <div className={styles.statRow}>
            <span>Artifact score</span>
            <strong>
              {isHardwareSource && !isHardwareBrainBit
                ? 'Unavailable'
                : `${Math.round(qualityReport.artifactScore * 100)}%`}
            </strong>
          </div>
          <div className={styles.statRow}>
            <span>Safety output</span>
            <Badge
              variant={isStopped ? 'error' : isArmed ? 'connected' : 'disconnected'}
              size="sm"
            >
              {isStopped ? 'STOP Latch' : isArmed ? 'Armed' : 'Safe (Disabled)'}
            </Badge>
          </div>
        </div>

        {!isHardwareSource && <>
        <label className={styles.sliderField}>
          <span>Condition &amp; Artifact Simulation</span>
          <select
            className={styles.sideSelect}
            aria-label="Artifact simulation mode"
            value={artifactMode}
            onChange={e => onArtifactModeChange(e.target.value as ArtifactSimulationMode)}
            disabled={isPlayback}
          >
            <option value="none">Clean Contact</option>
            <option value="mains-60hz">60 Hz Mains Hum</option>
            <option value="eye-blink">Eye Blink / Frontal Artifact</option>
            <option value="loose-contact">Poor Contact &amp; Drift</option>
            <option value="dropout">Signal Dropout (&gt;750 ms Stale)</option>
          </select>
        </label>

        <label className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={notch60Hz}
            onChange={e => onNotch60HzChange(e.target.checked)}
            disabled={isPlayback}
          />
          <span>Apply 60 Hz IIR Notch Filter</span>
        </label>

        {!isHardwareSource && <label className={styles.sliderField}>
          <span>Synthetic Noise Floor: {Math.round(noiseLevel * 100)}%</span>
          <input
            type="range"
            min="0"
            max="0.8"
            step="0.05"
            value={noiseLevel}
            onChange={e => onNoiseLevelChange(Number(e.target.value))}
            disabled={isPlayback}
          />
        </label>}
        </>}

        {isHardwareBrainBit && (
          <label className={styles.checkboxField}>
            <input
              type="checkbox"
              checked={notch60Hz}
              onChange={e => onNotch60HzChange(e.target.checked)}
              disabled={isPlayback}
            />
            <span>Apply 60 Hz IIR Notch Filter</span>
          </label>
        )}

        <div className={styles.actionStack}>
          {isPlayback ? (
            <Button variant="primary" size="sm" fullWidth onClick={onReturnToLive}>
              <Play size={14} />
              Return to Live Stream
            </Button>
          ) : (
            <Button variant="secondary" size="sm" fullWidth onClick={onToggleStream}>
              {streaming ? <Pause size={14} /> : <Play size={14} />}
              {isHardwareSource ? (streaming ? 'Stop Stream' : 'Open Devices') : streaming ? 'Pause Stream' : 'Resume Stream'}
            </Button>
          )}
          <Button
            variant={isArmed ? 'danger' : 'outline'}
            size="sm"
            fullWidth
            onClick={onToggleArmTest}
            disabled={!isArmed && (isHardwareSource || isStopped || !qualityReport.isFresh)}
          >
            {isArmed ? <ShieldAlert size={14} /> : <ShieldCheck size={14} />}
            {isArmed ? 'Disarm Test Output' : 'Arm Test Output (Watchdog)'}
          </Button>
        </div>
      </div>

      <div className={styles.sideCard}>
        <div className={styles.subHeader}>
          <h3 className={styles.subTitle}>Calibration &amp; Recordings</h3>
          <Badge
            variant={eegCalibration || emgCalibration ? 'connected' : 'simulated'}
            size="sm"
          >
            {eegCalibration || emgCalibration ? 'Calibrated' : 'Uncalibrated'}
          </Badge>
        </div>

        <div className={styles.qualityStats}>
          <div className={styles.statRow}>
            <span>EEG baseline</span>
            <strong>
              {isHardwareBrainBit
                ? 'Local bands only'
                : isHardwareSource
                  ? 'Unavailable'
                  : eegCalibration
                    ? `Thres ${Math.round(eegCalibration.threshold * 100)}%`
                    : 'Default'}
            </strong>
          </div>
          <div className={styles.statRow}>
            <span>EMG baseline</span>
            <strong>
              {isHardwareSource ? (emgCalibration ? 'Session only' : 'Full scale') : emgCalibration ? `Thres ${Math.round(emgCalibration.threshold * 100)}%` : 'Default (35%)'}
            </strong>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          fullWidth
          onClick={onOpenCalibration}
          disabled={isPlayback || isHardwareBrainBit}
        >
          <SlidersHorizontal size={14} />
          {isHardwareBrainBit
            ? 'No attention/relaxation scoring'
            : isHardwareSource
              ? 'Calibrate in Devices'
              : 'Run Calibration Wizard'}
        </Button>

        <div className={styles.recorderDivider}>
          <Button
            variant={isRecording ? 'danger' : 'primary'}
            size="sm"
            fullWidth
            onClick={onToggleRecording}
            disabled={!isRecording && (isPlayback || isHardwareSource || !qualityReport.isFresh)}
          >
            {isRecording ? <Square size={14} /> : <CircleDot size={14} />}
            {isRecording
              ? `Stop & Save (${(recordingElapsedMs / 1000).toFixed(1)}s · ${recordingFramesCount})`
              : 'Record Local Session'}
          </Button>
        </div>

        {savedRecordings.length > 0 && (
          <div className={styles.playbackBox}>
            <label className={styles.sliderField}>
              <span>Saved Synthetic Sessions ({savedRecordings.length})</span>
              <select
                className={styles.sideSelect}
                aria-label="Saved recording"
                value={selectedRecording?.metadata.id ?? ''}
                onChange={e => onSelectRecording(e.target.value)}
              >
                {savedRecordings.map(rec => (
                  <option key={rec.metadata.id} value={rec.metadata.id}>
                    {rec.metadata.name} ({(rec.metadata.durationMs / 1000).toFixed(1)}s)
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.playbackRow}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => selectedRecording && onPlayRecording(selectedRecording.metadata.id)}
                disabled={isHardwareSource || !selectedRecording}
              >
                <Play size={13} />
                Play Session
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => selectedRecording && onDeleteRecording(selectedRecording.metadata.id)}
                disabled={!selectedRecording || isPlayback}
                aria-label="Delete selected recording"
              >
                <Trash2 size={13} />
              </Button>
            </div>
          </div>
        )}

        <div className={styles.playbackRow}>
          <Button variant="outline" size="sm" disabled={isHardwareSource} onClick={onExportRecording}>
            <Download size={13} />
            Export JSON
          </Button>
          <Button variant="outline" size="sm" disabled={isHardwareSource} onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} />
            Import JSON
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className={styles.hiddenInput}
            aria-label="Import synthetic recording JSON"
            onChange={handleFilePicked}
          />
        </div>
      </div>
    </div>
  )
}
