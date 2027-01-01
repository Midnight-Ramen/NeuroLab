import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Activity, Zap, AlertTriangle, Radio, ShieldAlert } from 'lucide-react'
import type {
  ArtifactSimulationMode,
  BandPowerResult,
  EEGWavePreset,
  EMGBurstPreset,
  EMGSample,
  SignalRecording,
} from '@/common/types/signal.types'
import type { SignalSourceType } from '@/common/types/project.types'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import { useProject } from '@/app/providers/ProjectContext'
import { useSafety } from '@/app/providers/SafetyContext'
import {
  EEG_CHANNEL_LABELS,
  getBrainBitMontageElectrodes,
} from '@/services/signals'
import { HeadbandMontageDiagram } from '@/features/devices/components/HeadbandMontageDiagram'
import { calibrationStore } from '@/services/signals/SignalProcessing'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import {
  recordingStorage,
  validateRecordingJson,
} from '@/services/signals/SignalRecorder'
import { signalSessionService } from '@/services/signals/SignalSessionService'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { WaveformDisplay } from './components/WaveformDisplay'
import { FrequencyBands } from './components/FrequencyBands'
import { ElectrodeContactPanel } from './components/ElectrodeContactPanel'
import { SignalQualityPanel } from './components/SignalQualityPanel'
import { CalibrationModal } from './components/CalibrationModal'
import { PlaybackBar } from './components/PlaybackBar'
import styles from './SignalLabPage.module.css'

type SignalMode = 'eeg' | 'emg' | 'combined'

const EEG_DISPLAY_SAMPLES = 250 // 1.0 s @ 250 Hz
const EMG_DISPLAY_SAMPLES = 300 // 0.6 s @ 500 Hz
const subscribeCalibration = calibrationStore.subscribe
const getCalibrationSnapshot = calibrationStore.getSnapshot
const subscribeSession = signalSessionService.subscribe
const getSessionSnapshot = signalSessionService.getSnapshot
const subscribeTelemetry = signalSessionService.subscribeTelemetry
const getTelemetrySnapshot = signalSessionService.getTelemetry
const subscribeSpikerDiag = signalRuntime.spikerBit.subscribeDiagnostics
const getSpikerDiagSnapshot = signalRuntime.spikerBit.getDiagnostics
const subscribeBrainBitDiag = signalRuntime.brainBit.subscribeDiagnostics
const getBrainBitDiagSnapshot = signalRuntime.brainBit.getDiagnostics

export default function SignalLabPage({ simulation }: { simulation?: 'eeg' | 'emg' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialMode = simulation ?? searchParams.get('mode')
  const [mode, setMode] = useState<SignalMode>(
    initialMode === 'emg' || initialMode === 'combined' ? initialMode : 'eeg',
  )
  const { activeSignalSource, setActiveSignalSource } = useProject()
  const { isArmed, isStopped, arm, disarm } = useSafety()
  const syntheticCalibration = useSyncExternalStore(subscribeCalibration, getCalibrationSnapshot)
  const qualityReport = useSyncExternalStore(subscribeSession, getSessionSnapshot)
  const telemetry = useSyncExternalStore(subscribeTelemetry, getTelemetrySnapshot)
  const spikerDiag = useSyncExternalStore(subscribeSpikerDiag, getSpikerDiagSnapshot)
  const brainBitDiag = useSyncExternalStore(subscribeBrainBitDiag, getBrainBitDiagSnapshot)
  const isHardwareSpikerBit = activeSignalSource === 'spikerbit'
  const isHardwareBrainBit = activeSignalSource === 'brainbit'
  const isAnyHardware = isHardwareSpikerBit || isHardwareBrainBit

  const calibration = isHardwareSpikerBit
    ? { eeg: null, emg: signalRuntime.spikerBit.getCalibration() }
    : isHardwareBrainBit
      ? { eeg: null, emg: syntheticCalibration.emg }
      : syntheticCalibration
  const hardwareLive = isHardwareSpikerBit && !isStopped && signalRuntime.spikerBit.isFresh()
  const brainBitConnected = brainBitDiag.connectionState === 'connected'
  const brainBitLive = isHardwareBrainBit && !isStopped && brainBitDiag.mode === 'signal'
  const brainBitLabel = !brainBitConnected
    ? 'BrainBit Disconnected'
    : brainBitDiag.mode === 'resist'
      ? 'Checking Contact (Resist)'
      : brainBitLive
        ? `Live EEG (${brainBitDiag.measuredHz.toFixed(1)} Hz)`
        : 'Connected (Idle) — click Start EEG'
  const hardwareLabel = spikerDiag.connectionState !== 'connected' ? 'Spiker:bit Disconnected'
    : spikerDiag.handshake?.variant === 'diag' ? 'Diagnostic counters only - no EMG'
    : hardwareLive ? 'Live hardware EMG' : 'No fresh EMG - use Start Stream in Devices'

  // Live synthetic generator configuration
  const [streaming, setStreaming] = useState(signalRuntime.streaming)
  const [brainBitScaleUv, setBrainBitScaleUv] = useState(150)
  const [eegPreset, setEegPreset] = useState<EEGWavePreset>(signalRuntime.eeg.getConfig().preset)
  const [alphaGain, setAlphaGain] = useState(signalRuntime.eeg.getConfig().alphaGain)
  const [emgPreset, setEmgPreset] = useState<EMGBurstPreset>(signalRuntime.emg.getConfig().preset)
  const [emgContraction, setEmgContraction] = useState(signalRuntime.emg.getConfig().contractionLevel)
  const [emgThreshold, setEmgThreshold] = useState(signalRuntime.emg.getConfig().thresholdNormalized)
  const [noiseLevel, setNoiseLevel] = useState(signalRuntime.eeg.getConfig().noiseLevel)
  const [artifactMode, setArtifactMode] = useState<ArtifactSimulationMode>(signalRuntime.eeg.getConfig().artifactMode)
  const [notch60Hz, setNotch60Hz] = useState(signalRuntime.eeg.getConfig().notch60Hz)

  // Calibration, recording & playback UI state
  const [calibrationOpen, setCalibrationOpen] = useState(false)
  const [calibrationTarget, setCalibrationTarget] = useState<'eeg' | 'emg'>('eeg')
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [unsavedRecording, setUnsavedRecording] = useState<SignalRecording | null>(null)
  const [isRecording, setIsRecording] = useState(signalRuntime.recorder.isRecording())
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0)
  const [recordingFramesCount, setRecordingFramesCount] = useState(0)
  const [savedRecordings, setSavedRecordings] = useState<SignalRecording[]>(() => recordingStorage.list())
  const [selectedRecordingId, setSelectedRecordingId] = useState<string>(
    () => recordingStorage.list()[0]?.metadata.id ?? '',
  )
  const [activePlayback, setActivePlayback] = useState<SignalRecording | null>(signalRuntime.playback?.getRecording() ?? null)
  const [playbackPlaying, setPlaybackPlaying] = useState(signalRuntime.playback?.isRunning() ?? false)
  const [playbackProgress, setPlaybackProgress] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 1 | 2>(signalRuntime.playback?.getSpeed() ?? 1)

  // Render telemetry state
  const [frameRevision, setFrameRevision] = useState(0)
  const [latestEegValues, setLatestEegValues] = useState<number[]>(() => Array(8).fill(0))
  const [displaySample, setLatestEmgSample] = useState<EMGSample>({
    timestamp: Date.now(),
    raw: 0,
    musclePower: 80,
    normalizedActivation: 0.08,
    thresholdActive: false,
    rms: 4.1,
  })
  // Never label the last synthetic render as a hardware sample during a route change.
  const latestEmgSample = hardwareLive ? signalRuntime.spikerBit.getLatestEMG() ?? displaySample : displaySample
  const [bandResult, setBandResult] = useState<BandPowerResult>(() => ({
    bands: [
      { band: 'delta', power: 0.14, powerDb: -8.5 },
      { band: 'theta', power: 0.18, powerDb: -7.4 },
      { band: 'alpha', power: 0.44, powerDb: -3.6 },
      { band: 'beta', power: 0.16, powerDb: -8.0 },
      { band: 'gamma', power: 0.08, powerDb: -11.0 },
    ],
    spectrum: [],
    totalPower: 1,
    peakFreqHz: 10.0,
    sampleCount: 256,
  }))

  // Zero-GC ring buffers & pre-allocated typed display windows
  const eegProviderRef = useRef(signalRuntime.eeg)
  const emgProviderRef = useRef(signalRuntime.emg)

  const eegWindowsRef = useRef<Float64Array[]>(
    Array.from({ length: 8 }, () => new Float64Array(EEG_DISPLAY_SAMPLES)),
  )
  const envelopeWindowRef = useRef(new Float64Array(200))
  const emgWindowRef = useRef<Float64Array>(new Float64Array(EMG_DISPLAY_SAMPLES))
  const playbackProviderRef = useRef(signalRuntime.playback)
  const recorderRef = useRef(signalRuntime.recorder)

  useEffect(() => {
    const paramMode = searchParams.get('mode')
    if (paramMode === 'eeg' || paramMode === 'emg' || paramMode === 'combined') {
      setMode(paramMode)
    }
  }, [searchParams])

  // Sync user EMG calibration threshold when saved
  useEffect(() => {
    if (calibration.emg) {
      setEmgThreshold(calibration.emg.threshold)
    }
  }, [calibration.emg])

  // Apply config updates cleanly to providers
  useEffect(() => {
    eegProviderRef.current?.updateConfig({
      preset: eegPreset,
      alphaGain,
      noiseLevel,
      artifactMode,
      notch60Hz,
    })
    if (isHardwareBrainBit) {
      signalRuntime.brainBit.setNotch60Hz(notch60Hz)
    }
  }, [alphaGain, artifactMode, eegPreset, isHardwareBrainBit, noiseLevel, notch60Hz])

  useEffect(() => {
    emgProviderRef.current?.updateConfig({
      preset: emgPreset,
      contractionLevel: emgContraction,
      noiseLevel,
      thresholdNormalized: emgThreshold,
      artifactMode,
      notch60Hz,
    })
  }, [artifactMode, emgContraction, emgPreset, emgThreshold, noiseLevel, notch60Hz])

  const copyLiveWindowsToDisplay = useCallback(() => {
    const eegProv = eegProviderRef.current
    const emgProv = emgProviderRef.current
    if (!eegProv || !emgProv) return

    const activeEegSource = signalRuntime.getEegSource() === 'brainbit'
    for (let c = 0; c < 8; c += 1) {
      const buf = activeEegSource
        ? signalRuntime.brainBit.getChannelBuffer(c)
        : eegProv.getChannelBuffer(c)
      const target = eegWindowsRef.current[c]
      if (buf && target) {
        target.fill(0)
        buf.copyLatestInto(target)
      }
    }
    if (signalRuntime.getEmgSource() === 'spikerbit') {
      const window = envelopeWindowRef.current
      const count = signalRuntime.spikerBit.getPowerBuffer().copyLatestInto(window)
      window.copyWithin(window.length - count, 0, count)
      window.fill(0, 0, window.length - count)
    } else {
      emgProv.getRawBuffer().copyLatestInto(emgWindowRef.current)
      const emgSample = emgProv.getLatestEMG()
      if (emgSample) setLatestEmgSample(emgSample)
    }

    const eegSample = activeEegSource
      ? signalRuntime.brainBit.getLatestEEG()
      : eegProv.getLatestSample()
    if (eegSample) setLatestEegValues([...eegSample.channels])
    setBandResult(
      activeEegSource
        ? signalRuntime.brainBit.getLatestBandResult()
        : eegProv.getLatestBandResult(),
    )
    setFrameRevision(r => (r + 1) % 1_000_000)
  }, [])

  // Rendering subscribes to the application session; navigation never stops acquisition.
  useEffect(() => {
    const updateDisplay = () => {
      const provider = signalRuntime.playback
      if (provider) {
        for (let c = 0; c < 8; c += 1) {
          const target = eegWindowsRef.current[c]
          if (target) { target.fill(0); provider.getEEGChannelBuffer(c)?.copyLatestInto(target) }
        }
        emgWindowRef.current.fill(0)
        provider.getEMGRawBuffer().copyLatestInto(emgWindowRef.current)
        setLatestEegValues(provider.getLatestEEG()?.channels ?? Array(8).fill(0))
        setBandResult(provider.getLatestBandResult())
        const sample = signalSessionService.getTelemetry().emg.sample
        if (sample) setLatestEmgSample(sample)
        setPlaybackProgress(provider.getProgress())
        setFrameRevision(r => (r + 1) % 1_000_000)
      } else copyLiveWindowsToDisplay()
      const stats = recorderRef.current.getStats()
      setRecordingElapsedMs(stats.durationMs)
      setRecordingFramesCount(stats.eegCount + stats.emgCount)
    }
    updateDisplay()
    let pendingFrame: number | null = null
    const unsubscribe = signalSessionService.subscribeTelemetry(() => {
      if (pendingFrame !== null) return
      pendingFrame = requestAnimationFrame(() => { pendingFrame = null; updateDisplay() })
    })
    return () => {
      unsubscribe()
      if (pendingFrame !== null) cancelAnimationFrame(pendingFrame)
    }
  }, [copyLiveWindowsToDisplay])

  useEffect(() => { signalRuntime.setMode(mode) }, [mode])
  useEffect(() => { signalRuntime.setStreaming(streaming) }, [streaming])
  useEffect(() => {
    signalRuntime.setEmgSource(isHardwareSpikerBit ? 'spikerbit' : 'synthetic')
    if (isHardwareSpikerBit && mode !== 'emg') {
      setMode('emg')
    }
  }, [isHardwareSpikerBit, mode])
  useEffect(() => {
    signalRuntime.setEegSource(isHardwareBrainBit ? 'brainbit' : 'synthetic')
    if (isHardwareBrainBit && mode === 'emg') {
      setMode('eeg')
    }
  }, [isHardwareBrainBit, mode])
  useEffect(() => {
    if (!activePlayback) return
    signalRuntime.playback?.setSpeed(playbackSpeed)
    signalRuntime.setPlaying(playbackPlaying)
  }, [activePlayback, playbackPlaying, playbackSpeed])

  function handleModeSelect(nextMode: SignalMode) {
    setMode(nextMode)
    setSearchParams({ mode: nextMode })
    if (nextMode === 'eeg' || nextMode === 'emg') {
      setCalibrationTarget(nextMode)
    }
  }

  function handleOpenCalibration() {
    setCalibrationTarget(mode === 'emg' ? 'emg' : 'eeg')
    setCalibrationOpen(true)
  }

  function handleToggleRecording() {
    if (isAnyHardware || telemetry.sourceKind === 'hardware') {
      setToastMessage('Recording and JSON export are disabled for live hardware biosignals.')
      return
    }
    if (!isRecording) {
      recorderRef.current.start()
      setIsRecording(true)
      setRecordingElapsedMs(0)
      setRecordingFramesCount(0)
      setToastMessage('Recording synthetic EEG/EMG stream locally in browser memory…')
      diagnosticsService.log('signal', 'Recording started', 'Local synthetic session capture started', 'info')
    } else {
      const rec = recorderRef.current.stop()
      setIsRecording(false)
      setUnsavedRecording(rec)
      try {
      const updated = recordingStorage.save(rec)
      setUnsavedRecording(null)
      setSavedRecordings(updated)
      setSelectedRecordingId(rec.metadata.id)
      setToastMessage(
        `Saved "${rec.metadata.name}" (${rec.metadata.eegFrameCount} EEG · ${rec.metadata.emgFrameCount} EMG frames) locally.`,
      )
      diagnosticsService.log('signal', 'Recording saved', `Saved ${rec.metadata.name} to localStorage`, 'good')
      } catch (error) {
        setToastMessage(error instanceof Error ? error.message : 'Unable to save locally. Export JSON to preserve this session.')
      }
    }
  }

  function handlePlayRecording(id: string, imported?: SignalRecording) {
    const rec = imported ?? savedRecordings.find(r => r.metadata.id === id)
    if (!rec) return
    if (isRecording) handleToggleRecording()
    playbackProviderRef.current = signalRuntime.play(rec)
    setActivePlayback(rec)
    setPlaybackPlaying(true)
    setPlaybackProgress(0)
    setToastMessage(`Playing synthetic recording "${rec.metadata.name}".`)
  }

  function handleExitPlayback() {
    signalRuntime.exitPlayback()
    playbackProviderRef.current = null
    setActivePlayback(null)
    setPlaybackPlaying(false)
    setPlaybackProgress(0)
    setToastMessage('Returned to live synthetic stream.')
  }

  function handleSeekPlayback(progress: number) {
    if (!activePlayback || !playbackProviderRef.current) return
    playbackProviderRef.current.seek(progress)
    setPlaybackProgress(playbackProviderRef.current.getProgress())
  }

  function handleDeleteRecording(id: string) {
    try {
    const next = recordingStorage.remove(id)
    setSavedRecordings(next)
    if (selectedRecordingId === id) {
      setSelectedRecordingId(next[0]?.metadata.id ?? '')
    }
    setToastMessage('Deleted local recording.')
    } catch { setToastMessage('Local storage unavailable; the recording was not deleted.') }
  }

  function handleExportRecording() {
    if (isAnyHardware || telemetry.sourceKind === 'hardware' || latestEmgSample.raw === null) return
    const targetRec =
      unsavedRecording ??
      savedRecordings.find(r => r.metadata.id === selectedRecordingId) ??
      {
        version: 1 as const,
        metadata: {
          id: `rec_snap_${Date.now().toString(36)}`,
          name: `Synthetic ${mode.toUpperCase()} Snapshot`,
          recordedAt: new Date().toISOString(),
          durationMs: 1000,
          eegSampleRateHz: 250,
          emgSampleRateHz: 500,
          eegFrameCount: 1,
          emgFrameCount: 1,
          isSimulated: true as const,
        },
        note: 'Synthetic preview snapshot — not physiological measurements.',
        eegSamples: [
          eegProviderRef.current?.getLatestSample() ?? {
            timestamp: Date.now(),
            channels: [0, 0, 0, 0, 0, 0, 0, 0],
          },
        ],
        emgSamples: [latestEmgSample],
      }

    const blob = new Blob([JSON.stringify(targetRec, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `neurolab-synthetic-recording-${Date.now()}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setToastMessage(`Exported "${targetRec.metadata.name}" JSON cleanly.`)
    diagnosticsService.log('signal', 'Recording exported', `Exported ${targetRec.metadata.name} JSON`, 'info')
  }

  function handleImportRecording(rawJson: string) {
    const { recording, error } = validateRecordingJson(rawJson)
    if (!recording) {
      setToastMessage(error ?? 'Unable to import recording JSON.')
      return
    }
    try {
    const next = recordingStorage.save(recording)
    setSavedRecordings(next)
    setSelectedRecordingId(recording.metadata.id)
    setToastMessage(`Imported "${recording.metadata.name}" cleanly.`)
    handlePlayRecording(recording.metadata.id, next.find(r => r.metadata.id === recording.metadata.id) ?? recording)
    } catch {
      setUnsavedRecording(recording)
      handlePlayRecording(recording.metadata.id, recording)
      setToastMessage('Imported for memory playback. Local storage unavailable; Export JSON preserves this session.')
    }
  }

  const readCurrentCalibrationMetric = useCallback(
    (target: 'eeg' | 'emg'): number => {
      if (target === 'emg') {
        return signalSessionService.getTelemetry().emg.sample?.musclePower ?? NaN
      }
      const alpha = signalSessionService.getTelemetry().bands.find(b => b.band === 'alpha')?.power ?? NaN
      return Number((alpha * 100).toFixed(2))
    },
    [],
  )

  const handleApplyCalHint = useCallback((phase: 'rest' | 'active', target: 'eeg' | 'emg') => {
    if (target === 'emg') {
      if (phase === 'rest') {
        setEmgPreset('idle')
        setEmgContraction(0.08)
      } else {
        setEmgPreset('strong')
        setEmgContraction(0.85)
      }
    } else if (phase === 'rest') {
      setEegPreset('mixed')
      setAlphaGain(0.45)
    } else {
      setEegPreset('alpha-relaxed')
      setAlphaGain(1.45)
    }
  }, [])

  function handleToggleArmTest() {
    if (isArmed) disarm('Disarmed Signal Lab watchdog test output')
    else arm()
  }

  const activeCalibrationThreshold = isHardwareSpikerBit
    ? signalRuntime.spikerBit.getConfig().thresholdNormalized
    : calibration.emg?.threshold ?? emgThreshold

  function toggleStream() {
    if (isHardwareSpikerBit) {
      if (hardwareLive) void signalRuntime.spikerBit.stop()
      else navigate('/devices#station-connect')
    } else if (isHardwareBrainBit) {
      if (brainBitLive || brainBitDiag.mode === 'resist') void signalRuntime.brainBit.stop()
      else if (brainBitConnected) void signalRuntime.brainBit.startEeg()
      else navigate('/devices?device=brainbit')
    } else setStreaming(s => !s)
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        {!simulation && <div className={styles.tabGroup} role="tablist" aria-label="Signal mode">
          {(['eeg', 'emg', 'combined'] as const).map(m => (
            <button
              key={m}
              type="button"
              role="tab"
              disabled={(isHardwareSpikerBit && m !== 'emg') || (isHardwareBrainBit && m === 'emg')}
              aria-selected={mode === m}
              className={[styles.tab, mode === m ? styles.tabActive : ''].join(' ')}
              onClick={() => handleModeSelect(m)}
              style={
                mode === m && m === 'eeg'
                  ? { color: 'var(--color-eeg)' }
                  : mode === m && m === 'emg'
                    ? { color: 'var(--color-emg)' }
                    : undefined
              }
            >
              {m === 'eeg' && <Activity size={14} />}
              {m === 'emg' && <Zap size={14} />}
              {m === 'combined' && <Radio size={14} />}
              {m === 'eeg' ? 'Brain (EEG)' : m === 'emg' ? 'Muscle (EMG)' : 'Combined'}
            </button>
          ))}
        </div>}

        <div className={styles.sourceSelect}>
          <label className={styles.sourceLabel} htmlFor="signal-lab-source">
            Input Source
          </label>
          <select
            id="signal-lab-source"
            className={styles.select}
            value={activeSignalSource}
            disabled={!!simulation || !!activePlayback || isRecording}
            onChange={e => setActiveSignalSource(e.target.value as SignalSourceType)}
          >
            <option value="synthetic-eeg">Synthetic EEG (250 Hz)</option>
            <option value="synthetic-emg">Synthetic EMG (500 Hz)</option>
            <option value="brainbit">
              BrainBit Headband Pro ({brainBitConnected ? 'Connected BLE' : '250 Hz BLE'})
            </option>
            <option value="spikerbit">
              Backyard Brains Spiker:bit ({spikerDiag.connectionState === 'connected' ? 'Connected BLE' : 'BLE UART'})
            </option>
          </select>
          {isHardwareSpikerBit ? (
            <Badge variant={spikerDiag.connectionState === 'connected' ? 'connected' : 'disconnected'} size="sm">
              {hardwareLabel}
            </Badge>
          ) : isHardwareBrainBit ? (
            <Badge variant={brainBitConnected ? 'connected' : 'disconnected'} size="sm">
              {brainBitLabel}
            </Badge>
          ) : (
            <Badge variant="simulated" size="sm">Synthetic Preview Data</Badge>
          )}
          {isHardwareSpikerBit && (
            <Button
              variant={spikerDiag.connectionState === 'connected' ? 'outline' : 'primary'}
              size="sm"
              onClick={() => {
                if (spikerDiag.connectionState === 'connected') {
                  void signalRuntime.spikerBit.disconnect()
                } else {
                  navigate('/devices#station-connect')
                }
              }}
            >
              {spikerDiag.connectionState === 'connected' ? 'Disconnect Spiker:bit' : 'Connect Spiker:bit'}
            </Button>
          )}
          {isHardwareBrainBit && (
            <Button
              variant={brainBitConnected ? 'outline' : 'primary'}
              size="sm"
              onClick={() => {
                if (brainBitConnected) {
                  void signalRuntime.brainBit.disconnect('Disconnected from Signal Lab')
                } else {
                  void signalRuntime.brainBit.connect().catch(() => {})
                }
              }}
            >
              {brainBitConnected ? 'Disconnect BrainBit' : 'Connect BrainBit'}
            </Button>
          )}
        </div>

        <div className={styles.controls}>
          <Button
            variant={artifactMode === 'dropout' ? 'danger' : 'outline'}
            size="sm"
            onClick={() => setArtifactMode(a => (a === 'dropout' ? 'none' : 'dropout'))}
            disabled={isAnyHardware || activePlayback !== null}
          >
            <ShieldAlert size={14} />
            {artifactMode === 'dropout' ? 'Restore Signal' : 'Simulate Dropout'}
          </Button>
          <Button
            variant={streaming ? 'secondary' : 'primary'}
            size="sm"
            onClick={toggleStream}
            disabled={activePlayback !== null}
          >
            {isHardwareSpikerBit
              ? hardwareLive
                ? 'Stop Stream'
                : 'Open Devices'
              : isHardwareBrainBit
                ? brainBitLive
                  ? 'Stop EEG'
                  : brainBitConnected
                    ? 'Start EEG'
                    : 'Open Devices'
                : streaming
                  ? 'Pause Stream'
                  : 'Resume Stream'}
          </Button>
        </div>
      </div>

      <div className={styles.content}>
        {isHardwareSpikerBit ? (
          <div className={styles.warningBanner} role="note">
            <AlertTriangle size={15} />
            <div>
              <strong>Spiker:bit Hardware BLE Mode.</strong> Use two AA batteries only. Unplug USB before attaching electrodes.
              {spikerDiag.handshake?.deviceId === 'NL-SB-EMG-OPEN' && <strong> Instructor only: unencrypted EMG. No students.</strong>}
              Recording and export are off. Calibrate in Devices.
            </div>
          </div>
        ) : isHardwareBrainBit ? (
          <div className={styles.warningBanner} role="note">
            <AlertTriangle size={15} />
            <div>
              <strong>BrainBit Headband Pro Hardware Mode.</strong> Direct Web Bluetooth EEG stays local and non-persistent; recording and JSON export are disabled.
              {brainBitDiag.batteryLevel !== null ? ` Battery: ${brainBitDiag.batteryLevel}% ·` : ''} Displays raw waveforms, dry contact checks, and local Welch band power only (no unvalidated attention/relaxation metrics).
            </div>
          </div>
        ) : !simulation && <p className={styles.previewNote}>Synthetic preview data only. No sensor required.</p>}

        {!qualityReport.isFresh && (
          <div className={styles.staleBanner} role="alert">
            <ShieldAlert size={16} />
            {isHardwareBrainBit && signalRuntime.brainBit.isFresh() ? (
              <div>
                <strong>Quality Gate Active (Packets Fresh at {brainBitDiag.measuredHz.toFixed(1)} Hz).</strong>{' '}
                BLE acquisition is live, but channel quality ({brainBitDiag.overallQuality}) is currently below calculation criteria.
                Raw waveforms remain visible for observation while downstream control and band calculations are gated.
              </div>
            ) : (
              <div>
                <strong>Signal Stale / Dropout Detected.</strong> SafetyManager has
                inhibited armed output commands and blocked re-arming until fresh frames resume.
                Connection/signal recovery never automatically rearms outputs.
              </div>
            )}
          </div>
        )}

        {activePlayback && (
          <PlaybackBar
            recording={activePlayback}
            playing={playbackPlaying}
            progress={playbackProgress}
            speed={playbackSpeed}
            onTogglePlay={() => setPlaybackPlaying(p => !p)}
            onSeek={handleSeekPlayback}
            onSpeedChange={setPlaybackSpeed}
            onExit={handleExitPlayback}
          />
        )}

        {toastMessage && (
          <div className={styles.toastBanner} role="status">
            <span>{toastMessage}</span>
            <button type="button" onClick={() => setToastMessage(null)}>Dismiss</button>
          </div>
        )}

        <div className={styles.labGrid}>
          <div className={styles.mainColumn}>
            {(mode === 'eeg' || mode === 'combined') && (
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <Activity size={16} className={styles.eegColor} />
                  <h2 className={styles.panelTitle}>EEG — 8-Channel Acquisition</h2>
                  <Badge variant="eeg" size="sm">
                    {isHardwareBrainBit
                      ? `8 Channels · ${brainBitLive ? `${brainBitDiag.measuredHz.toFixed(1)} Hz BLE` : '250 Hz BLE'}`
                      : '8 Channels · 250 Hz'}
                  </Badge>
                  {isHardwareBrainBit ? (
                    <Badge variant={brainBitLive ? 'connected' : 'disconnected'} size="sm">
                      {brainBitLabel}
                    </Badge>
                  ) : (
                    <Badge variant="simulated" size="sm">Synthetic</Badge>
                  )}
                </div>

                {!activePlayback && isHardwareBrainBit && (
                  <div className={styles.inlineControls}>
                    <div className={styles.hardwareActions}>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!brainBitConnected || brainBitLive || isStopped}
                        onClick={() => void signalRuntime.brainBit.startEeg().catch(() => {})}
                      >
                        Start EEG
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!brainBitConnected || (!brainBitLive && brainBitDiag.mode !== 'resist')}
                        onClick={() => void signalRuntime.brainBit.stop()}
                      >
                        Stop EEG
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!brainBitConnected || isStopped}
                        onClick={() =>
                          void (brainBitDiag.mode === 'resist'
                            ? signalRuntime.brainBit.stopResist()
                            : signalRuntime.brainBit.startResist()
                          ).catch(() => {})
                        }
                      >
                        {brainBitDiag.mode === 'resist' ? 'Stop Contact' : 'Check Contact'}
                      </Button>
                    </div>
                    <div className={styles.channelToggleGroup} role="group" aria-label="Select visible BrainBit EEG channels">
                      {getBrainBitMontageElectrodes(brainBitDiag.montage).map(electrode => (
                        <label key={electrode.standardLabel} className={styles.channelChip}>
                          <input
                            type="checkbox"
                            checked={brainBitDiag.selectedChannels[electrode.sdkIndex] ?? true}
                            onChange={e =>
                              signalRuntime.brainBit.setChannelSelected(
                                electrode.sdkIndex,
                                e.target.checked,
                              )
                            }
                            aria-label={`Toggle channel ${electrode.label}`}
                          />
                          <span>{electrode.label}</span>
                        </label>
                      ))}
                    </div>
                    <label className={styles.inlineField}>
                      <span>Band Channel</span>
                      <select
                        className={styles.select}
                        aria-label="BrainBit primary spectral channel"
                        value={brainBitDiag.analysisChannelIndex}
                        onChange={e => signalRuntime.brainBit.setAnalysisChannelIndex(Number(e.target.value))}
                      >
                        {getBrainBitMontageElectrodes(brainBitDiag.montage).map(electrode => (
                          <option key={electrode.standardLabel} value={electrode.sdkIndex}>
                            {electrode.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.inlineField}>
                      <span>Scale</span>
                      <select
                        className={styles.select}
                        aria-label="BrainBit EEG display scale"
                        value={brainBitScaleUv}
                        onChange={e => {
                          const nextScale = Number(e.target.value)
                          setBrainBitScaleUv(nextScale)
                          signalRuntime.brainBit.setDisplayScaleUv(nextScale)
                        }}
                      >
                        <option value={75}>±75 µV</option>
                        <option value={150}>±150 µV</option>
                        <option value={300}>±300 µV</option>
                        <option value={1000}>±1000 µV</option>
                      </select>
                    </label>
                    <label className={styles.inlineCheckbox}>
                      <input
                        type="checkbox"
                        checked={brainBitDiag.dcOffsetRemovalDisplay}
                        onChange={e => signalRuntime.brainBit.setDcOffsetRemovalDisplay(e.target.checked)}
                      />
                      <span>Center DC (display)</span>
                    </label>
                  </div>
                )}

                {!activePlayback && isHardwareBrainBit && (
                  <HeadbandMontageDiagram diag={brainBitDiag} compact />
                )}

                {!activePlayback && !isHardwareBrainBit && (
                  <div className={styles.inlineControls}>
                    <label className={styles.inlineField}>
                      <span>Wave Preset</span>
                      <select
                        className={styles.select}
                        aria-label="EEG waveform preset"
                        value={eegPreset}
                        onChange={e => setEegPreset(e.target.value as EEGWavePreset)}
                      >
                        <option value="alpha-relaxed">Alpha Dominant (~10 Hz)</option>
                        <option value="beta-focused">Beta Dominant (~19 Hz)</option>
                        <option value="theta-slow">Theta Dominant (~6 Hz)</option>
                        <option value="delta-deep">Delta Dominant (~2.2 Hz)</option>
                        <option value="mixed">Mixed Brainwaves</option>
                      </select>
                    </label>
                    <label className={styles.inlineSlider}>
                      <span>Alpha Gain ({alphaGain.toFixed(2)}×)</span>
                      <input
                        type="range"
                        min="0.2"
                        max="1.6"
                        step="0.05"
                        value={alphaGain}
                        onChange={e => setAlphaGain(Number(e.target.value))}
                      />
                    </label>
                  </div>
                )}

                <div className={styles.channelGrid}>
                  {(isHardwareBrainBit
                    ? getBrainBitMontageElectrodes(brainBitDiag.montage).map(e => ({
                        label: e.label,
                        idx: e.sdkIndex,
                      }))
                    : EEG_CHANNEL_LABELS.map((label, idx) => ({ label, idx }))
                  ).map(({ label, idx }) => {
                    if (isHardwareBrainBit && !brainBitDiag.selectedChannels[idx]) return null
                    const chDetail = isHardwareBrainBit ? brainBitDiag.channelDetails[idx] : undefined
                    const chQuality = chDetail?.validatedQuality ?? qualityReport.channels.find(c => c.channel === idx)?.quality ?? 'good'
                    const eegRunning = isHardwareBrainBit
                      ? brainBitLive
                      : activePlayback
                        ? playbackPlaying
                        : streaming
                    return (
                      <div key={label} className={styles.channelRow}>
                        <span className={styles.channelLabel} title={chDetail?.issues.join(' · ')}>
                          <span className={[styles.miniDot, styles[`dot-${chQuality}`]].join(' ')} />
                          {label}
                        </span>
                        <div className={styles.waveformOuter}>
                          <WaveformDisplay
                            data={eegWindowsRef.current[idx] ?? []}
                            color="#7656D8"
                            running={eegRunning}
                            revision={frameRevision}
                            scaleMax={isHardwareBrainBit ? brainBitScaleUv : 75}
                            unitLabel={isHardwareBrainBit ? `±${brainBitScaleUv} µV` : '±75 µV'}
                            centerDc={isHardwareBrainBit && brainBitDiag.dcOffsetRemovalDisplay}
                            dropoutActive={isHardwareBrainBit ? false : qualityReport.dropoutActive}
                            label={`${label} EEG waveform`}
                          />
                        </div>
                        <span className={styles.channelVal}>
                          {isHardwareBrainBit && chDetail && !chDetail.validForCalculations
                            ? 'Excl'
                            : (latestEegValues[idx] ?? 0).toFixed(1)}
                        </span>
                      </div>
                    )
                  })}
                  {isHardwareBrainBit && brainBitDiag.selectedChannels.every(v => !v) && (
                    <p className={styles.issueTag}>No BrainBit channels selected — enable one or more channels above.</p>
                  )}
                </div>

                {isHardwareBrainBit && brainBitDiag.psdStatus === 'suppressed' ? (
                  <div className={styles.staleBanner} role="status">
                    <ShieldAlert size={16} />
                    <div>
                      <strong>
                        Band power paused for {brainBitDiag.channelLabels[brainBitDiag.analysisChannelIndex]}:
                      </strong>{' '}
                      {brainBitDiag.psdSuppressionReason ??
                        'Selected channel is excluded or contaminated — waveform remains visible for observation.'}
                      {brainBitDiag.firstValidChannelIndex !== null &&
                        brainBitDiag.firstValidChannelIndex !== brainBitDiag.analysisChannelIndex && (
                          <>
                            {' '}
                            <button
                              type="button"
                              onClick={() =>
                                signalRuntime.brainBit.setAnalysisChannelIndex(
                                  brainBitDiag.firstValidChannelIndex!,
                                )
                              }
                            >
                              Switch Band Channel to {brainBitDiag.channelLabels[brainBitDiag.firstValidChannelIndex]}
                            </button>
                          </>
                        )}
                    </div>
                  </div>
                ) : (
                  <FrequencyBands
                    bands={bandResult.bands}
                    spectrum={bandResult.spectrum}
                    peakFreqHz={bandResult.peakFreqHz}
                    notch60Hz={notch60Hz}
                    running={isHardwareBrainBit ? brainBitLive : activePlayback ? playbackPlaying : streaming}
                    dropoutActive={qualityReport.dropoutActive}
                    isSimulated={!isHardwareBrainBit}
                    analysisChannelLabel={
                      isHardwareBrainBit
                        ? brainBitDiag.channelLabels[brainBitDiag.analysisChannelIndex]
                        : undefined
                    }
                  />
                )}

                {isHardwareBrainBit && (
                  <details>
                    <summary className={styles.inlineCheckbox}>
                      Advanced BrainBit Diagnostics ({brainBitDiag.totalSamples} samples · {brainBitDiag.sequenceGaps} gaps)
                    </summary>
                    <p className={styles.previewNote}>
                      Last contact check:{' '}
                      {brainBitDiag.lastResistAt !== null
                        ? `${Math.max(0, Math.round((Date.now() - brainBitDiag.lastResistAt) / 1000))}s ago`
                        : 'Not checked yet'}
                      . Excluded from calculations:{' '}
                      {brainBitDiag.excludedChannels.length === 0
                        ? 'None (all 8 active & valid)'
                        : brainBitDiag.excludedChannels.map(c => `${c.label} (${c.reason})`).join(', ')}
                      . BLE callbacks: {brainBitDiag.bleCallbacks}, non-finite rejected: {brainBitDiag.nonFiniteRejected}.
                    </p>
                  </details>
                )}
              </section>
            )}

            {(mode === 'emg' || mode === 'combined') && (
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <Zap size={16} className={styles.emgColor} />
                  <h2 className={styles.panelTitle}>EMG — Muscle Signal Acquisition</h2>
                  <Badge variant="emg" size="sm">
                    {isHardwareSpikerBit
                      ? (hardwareLive ? `1 Channel / ${spikerDiag.measuredHz.toFixed(1)} Hz BLE` : 'EMG idle')
                      : '1 Channel / 500 Hz'}
                  </Badge>
                  <Badge variant={isHardwareSpikerBit ? (hardwareLive ? 'connected' : 'disconnected') : 'simulated'} size="sm">
                    {isHardwareSpikerBit ? hardwareLabel : 'Synthetic'}
                  </Badge>
                </div>

                {!activePlayback && !isHardwareSpikerBit && (
                  <div className={styles.inlineControls}>
                    <label className={styles.inlineField}>
                      <span>Muscle Pattern</span>
                      <select
                        className={styles.select}
                        aria-label="EMG burst pattern"
                        value={emgPreset}
                        onChange={e => setEmgPreset(e.target.value as EMGBurstPreset)}
                      >
                        <option value="idle">Resting Baseline</option>
                        <option value="moderate">Moderate Contraction</option>
                        <option value="strong">Strong Contraction</option>
                        <option value="intermittent">Intermittent Burst Cycle</option>
                      </select>
                    </label>
                    <label className={styles.inlineSlider}>
                      <span>Effort ({Math.round(emgContraction * 100)}%)</span>
                      <input
                        type="range"
                        min="0.05"
                        max="1"
                        step="0.05"
                        value={emgContraction}
                        onChange={e => setEmgContraction(Number(e.target.value))}
                      />
                    </label>
                    <label className={styles.inlineSlider}>
                      <span>Threshold ({Math.round(activeCalibrationThreshold * 100)}%)</span>
                      <input
                        type="range"
                        min="0.1"
                        max="0.9"
                        step="0.05"
                        value={activeCalibrationThreshold}
                        onChange={e => setEmgThreshold(Number(e.target.value))}
                      />
                    </label>
                  </div>
                )}

                {isHardwareSpikerBit && !hardwareLive ? (
                  <p role="status">{hardwareLabel}</p>
                ) : (
                <div className={styles.emgLayout}>
                  <div className={styles.emgWaveformOuter}>
                    <WaveformDisplay
                      data={isHardwareSpikerBit ? envelopeWindowRef.current : emgWindowRef.current}
                      color="#119D91"
                      running={activePlayback ? playbackPlaying : streaming}
                      revision={frameRevision}
                      height={92}
                      scaleMax={isHardwareSpikerBit ? 1023 : 90}
                      unitLabel={isHardwareSpikerBit ? '0–1023 Envelope (BLE)' : '±90 mV (Preview)'}
                      thresholdValue={
                        isHardwareSpikerBit
                          ? (calibration.emg
                              ? calibration.emg.restMean + activeCalibrationThreshold * Math.max(1, calibration.emg.activeMean - calibration.emg.restMean)
                              : activeCalibrationThreshold * 1023)
                          : activeCalibrationThreshold * 0.65
                      }
                      thresholdLabel={`Threshold ${Math.round(activeCalibrationThreshold * 100)}%`}
                      dropoutActive={qualityReport.dropoutActive}
                      label={isHardwareSpikerBit ? 'Spiker:bit muscle envelope graph' : 'Synthetic EMG waveform'}
                    />
                  </div>
                  <div className={styles.emgMeter}>
                    <span className={styles.emgMeterLabel}>
                      {calibration.emg ? 'Calibrated Activation' : 'Normalized Activation'}
                    </span>
                    <div className={styles.emgMeterBar}>
                      <div
                        className={styles.emgMeterFill}
                        style={{ width: `${Math.round(latestEmgSample.normalizedActivation * 100)}%` }}
                      />
                      <span
                        className={styles.emgThresholdTick}
                        style={{ left: `${Math.round(activeCalibrationThreshold * 100)}%` }}
                        aria-hidden="true"
                      />
                    </div>
                    <span className={styles.emgMeterValue}>
                      {(latestEmgSample.normalizedActivation * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className={styles.emgMetricsGrid}>
                    <div className={styles.emgMetricCell}>
                      <span>Raw Sample</span>
                      <strong>
                        {latestEmgSample.raw !== null
                          ? `${latestEmgSample.raw.toFixed(1)} mV`
                          : 'Null (Envelope)'}
                      </strong>
                    </div>
                    <div className={styles.emgMetricCell}>
                      <span>{isHardwareSpikerBit ? 'Muscle Power' : 'RMS / Muscle Power'}</span>
                      <strong>
                        {!isHardwareSpikerBit && `${(latestEmgSample.rms ?? 0).toFixed(1)} RMS / `}{Math.round(latestEmgSample.musclePower)}
                      </strong>
                    </div>
                    <div className={styles.emgMetricCell}>
                      <span>Normalized</span>
                      <strong>
                        {latestEmgSample.normalizedActivation.toFixed(2)}
                        {calibration.emg ? ' (Cal)' : ''}
                      </strong>
                    </div>
                    <div className={styles.emgMetricCell}>
                      <span>Threshold Event</span>
                      <strong>
                        {latestEmgSample.thresholdActive
                          ? `Active (≥ ${activeCalibrationThreshold.toFixed(2)})`
                          : 'Idle'} · #{telemetry.emg.thresholdEventCount}
                      </strong>
                    </div>
                  </div>
                </div>

                )}
              </section>
            )}
          </div>

          <aside className={styles.sideColumn} aria-label="Signal quality, calibration, and playback">
            <SignalQualityPanel
              streaming={isHardwareSpikerBit ? hardwareLive : isHardwareBrainBit ? brainBitLive : streaming}
              isPlayback={activePlayback !== null}
              isHardwareSource={isAnyHardware}
              hardwareDeviceName={isHardwareBrainBit ? 'BrainBit' : 'Spiker:bit'}
              packetFresh={isHardwareBrainBit ? signalRuntime.brainBit.isFresh() : undefined}
              qualityReport={qualityReport}
              noiseLevel={noiseLevel}
              artifactMode={artifactMode}
              notch60Hz={notch60Hz}
              isArmed={isArmed}
              isStopped={isStopped}
              eegCalibration={calibration.eeg}
              emgCalibration={calibration.emg}
              isRecording={isRecording}
              recordingElapsedMs={recordingElapsedMs}
              recordingFramesCount={recordingFramesCount}
              savedRecordings={savedRecordings}
              selectedRecordingId={selectedRecordingId}
              onNoiseLevelChange={setNoiseLevel}
              onArtifactModeChange={setArtifactMode}
              onNotch60HzChange={setNotch60Hz}
              onToggleArmTest={handleToggleArmTest}
              onOpenCalibration={isHardwareSpikerBit ? () => navigate('/devices#station-connect') : handleOpenCalibration}
              onToggleStream={toggleStream}
              onToggleRecording={handleToggleRecording}
              onSelectRecording={setSelectedRecordingId}
              onPlayRecording={handlePlayRecording}
              onReturnToLive={handleExitPlayback}
              onDeleteRecording={handleDeleteRecording}
              onExportRecording={handleExportRecording}
              onImportRecording={handleImportRecording}
            />
            {!simulation && (
              <ElectrodeContactPanel
                channels={qualityReport.channels}
                overallQuality={qualityReport.overall}
                isHardwareBrainBit={isHardwareBrainBit}
                channelLabels={isHardwareBrainBit ? brainBitDiag.channelLabels : EEG_CHANNEL_LABELS}
                channelDetails={isHardwareBrainBit ? brainBitDiag.channelDetails : undefined}
              />
            )}
          </aside>
        </div>
      </div>

      <CalibrationModal
        open={calibrationOpen}
        onClose={() => setCalibrationOpen(false)}
        signalType={calibrationTarget}
        onSignalTypeChange={setCalibrationTarget}
        overallQuality={telemetry.streamQuality[calibrationTarget]}
        isFresh={telemetry.streamFreshness[calibrationTarget]}
        isSimulated={telemetry.isSimulated}
        sourceKey={`${telemetry.sourceKind}:${telemetry.sessionId}`}
        existingProfile={calibrationTarget === 'eeg' ? calibration.eeg : calibration.emg}
        readCurrentMetric={readCurrentCalibrationMetric}
        onApplyPresetHint={handleApplyCalHint}
      />
    </div>
  )
}
