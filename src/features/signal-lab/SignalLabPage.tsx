import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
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
import { EEG_CHANNEL_LABELS } from '@/services/signals/SignalProvider'
import { Float64RingBuffer } from '@/services/signals/RingBuffer'
import {
  WelchBandPowerAnalyzer,
  calibrationStore,
  computeArtifactScore,
} from '@/services/signals/SignalProcessing'
import {
  SyntheticEEGProvider,
  SyntheticEMGProvider,
} from '@/services/signals/SyntheticProviders'
import {
  SignalSessionRecorder,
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

export default function SignalLabPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialMode = searchParams.get('mode')
  const [mode, setMode] = useState<SignalMode>(
    initialMode === 'emg' || initialMode === 'combined' ? initialMode : 'eeg',
  )
  const { activeSignalSource, setActiveSignalSource } = useProject()
  const { isArmed, isStopped, arm, disarm } = useSafety()
  const calibration = useSyncExternalStore(subscribeCalibration, getCalibrationSnapshot)
  const qualityReport = useSyncExternalStore(subscribeSession, getSessionSnapshot)

  // Live synthetic generator configuration
  const [streaming, setStreaming] = useState(true)
  const [eegPreset, setEegPreset] = useState<EEGWavePreset>('alpha-relaxed')
  const [alphaGain, setAlphaGain] = useState(1.0)
  const [emgPreset, setEmgPreset] = useState<EMGBurstPreset>('moderate')
  const [emgContraction, setEmgContraction] = useState(0.65)
  const [emgThreshold, setEmgThreshold] = useState(0.35)
  const [noiseLevel, setNoiseLevel] = useState(0.2)
  const [artifactMode, setArtifactMode] = useState<ArtifactSimulationMode>('none')
  const [notch60Hz, setNotch60Hz] = useState(false)

  // Calibration, recording & playback UI state
  const [calibrationOpen, setCalibrationOpen] = useState(false)
  const [calibrationTarget, setCalibrationTarget] = useState<'eeg' | 'emg'>('eeg')
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0)
  const [recordingFramesCount, setRecordingFramesCount] = useState(0)
  const [savedRecordings, setSavedRecordings] = useState<SignalRecording[]>(() => recordingStorage.list())
  const [selectedRecordingId, setSelectedRecordingId] = useState<string>(
    () => recordingStorage.list()[0]?.metadata.id ?? '',
  )
  const [activePlayback, setActivePlayback] = useState<SignalRecording | null>(null)
  const [playbackPlaying, setPlaybackPlaying] = useState(false)
  const [playbackProgress, setPlaybackProgress] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 1 | 2>(1)

  // Render telemetry state
  const [frameRevision, setFrameRevision] = useState(0)
  const [latestEegValues, setLatestEegValues] = useState<number[]>(() => Array(8).fill(0))
  const [latestEmgSample, setLatestEmgSample] = useState<EMGSample>({
    timestamp: Date.now(),
    raw: 0,
    musclePower: 80,
    normalizedActivation: 0.08,
    thresholdActive: false,
    rms: 4.1,
  })
  const [emgEventCount, setEmgEventCount] = useState(0)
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
  const eegProviderRef = useRef<SyntheticEEGProvider | null>(null)
  const emgProviderRef = useRef<SyntheticEMGProvider | null>(null)
  if (!eegProviderRef.current) {
    eegProviderRef.current = new SyntheticEEGProvider({ preset: 'alpha-relaxed' })
  }
  if (!emgProviderRef.current) {
    emgProviderRef.current = new SyntheticEMGProvider({ preset: 'moderate' })
  }

  const eegWindowsRef = useRef<Float64Array[]>(
    Array.from({ length: 8 }, () => new Float64Array(EEG_DISPLAY_SAMPLES)),
  )
  const emgWindowRef = useRef<Float64Array>(new Float64Array(EMG_DISPLAY_SAMPLES))
  const playbackEegBufsRef = useRef<Float64RingBuffer[]>(
    Array.from({ length: 8 }, () => new Float64RingBuffer(512)),
  )
  const playbackEmgBufRef = useRef<Float64RingBuffer>(new Float64RingBuffer(EMG_DISPLAY_SAMPLES))
  const playbackAnalyzerRef = useRef(new WelchBandPowerAnalyzer(250, 256))
  const playbackCursorRef = useRef({ eegIdx: 0, emgIdx: 0 })
  const recorderRef = useRef(new SignalSessionRecorder())
  const prevThreshRef = useRef(false)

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
  }, [alphaGain, artifactMode, eegPreset, noiseLevel, notch60Hz])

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

    for (let c = 0; c < 8; c += 1) {
      const buf = eegProv.getChannelBuffer(c)
      const target = eegWindowsRef.current[c]
      if (buf && target) buf.copyLatestInto(target)
    }
    emgProv.getRawBuffer().copyLatestInto(emgWindowRef.current)

    const eegSample = eegProv.getLatestSample()
    if (eegSample) setLatestEegValues([...eegSample.channels])
    setBandResult(eegProv.getLatestBandResult())

    const emgSample = emgProv.getLatestEMG()
    if (emgSample) {
      setLatestEmgSample(emgSample)
      if (!prevThreshRef.current && emgSample.thresholdActive) {
        setEmgEventCount(cnt => cnt + 1)
      }
      prevThreshRef.current = emgSample.thresholdActive
    }
    setFrameRevision(r => (r + 1) % 1_000_000)
  }, [])

  // Initial copy & clean teardown when unmounting Signal Lab
  useEffect(() => {
    copyLiveWindowsToDisplay()
    const eegProv = eegProviderRef.current
    const emgProv = emgProviderRef.current
    return () => {
      void eegProv?.stop()
      void emgProv?.stop()
      signalSessionService.resetToIdle()
    }
  }, [copyLiveWindowsToDisplay])

  // Live 250 Hz EEG / 500 Hz EMG acquisition loop + freshness watchdog
  useEffect(() => {
    if (activePlayback) return

    const eegProv = eegProviderRef.current
    const emgProv = emgProviderRef.current
    if (!eegProv || !emgProv) return

    if (!streaming) {
      signalSessionService.updateReport(
        {
          overall: eegProv.getOverallQuality(),
          channels: eegProv.getChannelQuality(),
          artifactMode,
          artifactScore: eegProv.getArtifactScore(),
          dropoutActive: artifactMode === 'dropout',
          lastSampleTimestamp: null,
        },
        Date.now(),
      )
      return
    }

    const stepId = window.setInterval(() => {
      const now = Date.now()
      const eegFrames = eegProv.stepSamples(10, now, true)
      const emgFrames = emgProv.stepSamples(20, now, true)

      if (recorderRef.current.isRecording()) {
        recorderRef.current.appendEEG(eegFrames)
        recorderRef.current.appendEMG(emgFrames)
        const stats = recorderRef.current.getStats(now)
        setRecordingElapsedMs(stats.durationMs)
        setRecordingFramesCount(stats.eegCount + stats.emgCount)
      }

      copyLiveWindowsToDisplay()

      const lastTs = mode === 'emg'
        ? emgProv.getLastSampleTimestamp()
        : eegProv.getLastSampleTimestamp()

      signalSessionService.updateReport(
        {
          overall: eegProv.getOverallQuality(),
          channels: eegProv.getChannelQuality(),
          artifactMode,
          artifactScore: eegProv.getArtifactScore(),
          dropoutActive: artifactMode === 'dropout',
          lastSampleTimestamp: lastTs,
        },
        now,
      )
    }, 40)

    return () => window.clearInterval(stepId)
  }, [activePlayback, artifactMode, copyLiveWindowsToDisplay, mode, streaming])

  // Playback loop for recorded local sessions
  useEffect(() => {
    if (!activePlayback || !playbackPlaying) return

    const id = window.setInterval(() => {
      const rec = activePlayback
      const eegStep = Math.max(1, Math.round(10 * playbackSpeed))
      const emgStep = Math.max(1, Math.round(20 * playbackSpeed))
      const eegLen = rec.eegSamples.length
      const emgLen = rec.emgSamples.length

      if (eegLen > 0) {
        for (let s = 0; s < eegStep; s += 1) {
          const idx = playbackCursorRef.current.eegIdx % eegLen
          const frame = rec.eegSamples[idx]
          playbackCursorRef.current.eegIdx = (idx + 1) % eegLen
          if (frame) {
            for (let c = 0; c < 8; c += 1) {
              playbackEegBufsRef.current[c]?.push(frame.channels[c] ?? 0)
            }
            if (s === eegStep - 1) setLatestEegValues([...frame.channels])
          }
        }
        for (let c = 0; c < 8; c += 1) {
          const target = eegWindowsRef.current[c]
          const buf = playbackEegBufsRef.current[c]
          if (target && buf) buf.copyLatestInto(target)
        }
        const o1 = playbackEegBufsRef.current[4]?.toArray(512) ?? []
        if (o1.length >= 64) {
          const res = playbackAnalyzerRef.current.analyzeChannel(o1, false)
          setBandResult(res)
        }
      }

      if (emgLen > 0) {
        for (let s = 0; s < emgStep; s += 1) {
          const idx = playbackCursorRef.current.emgIdx % emgLen
          const frame = rec.emgSamples[idx]
          playbackCursorRef.current.emgIdx = (idx + 1) % emgLen
          if (frame) {
            playbackEmgBufRef.current.push(frame.raw ?? (frame.musclePower / 1023) * 60)
            if (s === emgStep - 1) setLatestEmgSample(frame)
          }
        }
        playbackEmgBufRef.current.copyLatestInto(emgWindowRef.current)
      }

      const ratio = eegLen > 0
        ? playbackCursorRef.current.eegIdx / eegLen
        : emgLen > 0
          ? playbackCursorRef.current.emgIdx / emgLen
          : 0
      setPlaybackProgress(ratio)
      setFrameRevision(r => (r + 1) % 1_000_000)

      signalSessionService.updateReport(
        {
          overall: 'good',
          channels: EEG_CHANNEL_LABELS.map((_, channel) => ({ channel, quality: 'good', impedance: 9000 })),
          artifactMode: 'none',
          artifactScore: computeArtifactScore(eegWindowsRef.current[0] ?? [], []),
          dropoutActive: false,
          lastSampleTimestamp: Date.now(),
        },
        Date.now(),
      )
    }, 40)

    return () => window.clearInterval(id)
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
    if (!isRecording) {
      recorderRef.current.start()
      setIsRecording(true)
      setRecordingElapsedMs(0)
      setRecordingFramesCount(0)
      setToastMessage('Recording synthetic EEG/EMG stream locally in browser memory…')
      diagnosticsService.log('signal', 'Recording started', 'Local synthetic session capture started', 'info')
    } else {
      const rec = recorderRef.current.stop(undefined, {
        eeg: calibration.eeg,
        emg: calibration.emg,
      })
      setIsRecording(false)
      const updated = recordingStorage.save(rec)
      setSavedRecordings(updated)
      setSelectedRecordingId(rec.metadata.id)
      setToastMessage(
        `Saved "${rec.metadata.name}" (${rec.metadata.eegFrameCount} EEG · ${rec.metadata.emgFrameCount} EMG frames) locally.`,
      )
      diagnosticsService.log('signal', 'Recording saved', `Saved ${rec.metadata.name} to localStorage`, 'good')
    }
  }

  function handlePlayRecording(id: string) {
    const rec = savedRecordings.find(r => r.metadata.id === id)
    if (!rec) return
    if (isRecording) handleToggleRecording()
    for (const buf of playbackEegBufsRef.current) buf.clear()
    playbackEmgBufRef.current.clear()
    playbackCursorRef.current = { eegIdx: 0, emgIdx: 0 }
    setActivePlayback(rec)
    setPlaybackPlaying(true)
    setPlaybackProgress(0)
    setToastMessage(`Playing synthetic recording "${rec.metadata.name}".`)
  }

  function handleExitPlayback() {
    setActivePlayback(null)
    setPlaybackPlaying(false)
    setPlaybackProgress(0)
    setToastMessage('Returned to live synthetic stream.')
  }

  function handleSeekPlayback(progress: number) {
    if (!activePlayback) return
    const clamped = Math.max(0, Math.min(0.99, progress))
    playbackCursorRef.current.eegIdx = Math.floor(clamped * activePlayback.eegSamples.length)
    playbackCursorRef.current.emgIdx = Math.floor(clamped * activePlayback.emgSamples.length)
    setPlaybackProgress(clamped)
  }

  function handleDeleteRecording(id: string) {
    const next = recordingStorage.remove(id)
    setSavedRecordings(next)
    if (selectedRecordingId === id) {
      setSelectedRecordingId(next[0]?.metadata.id ?? '')
    }
    setToastMessage('Deleted local recording.')
  }

  function handleExportRecording() {
    const targetRec =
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
    const next = recordingStorage.save(recording)
    setSavedRecordings(next)
    setSelectedRecordingId(recording.metadata.id)
    setToastMessage(`Imported "${recording.metadata.name}" cleanly.`)
    handlePlayRecording(recording.metadata.id)
  }

  const readCurrentCalibrationMetric = useCallback(
    (target: 'eeg' | 'emg'): number => {
      if (target === 'emg') {
        return emgProviderRef.current?.getLatestEMG()?.musclePower ?? 0
      }
      const alpha = bandResult.bands.find(b => b.band === 'alpha')?.power ?? 0.25
      return Number((alpha * 100).toFixed(2))
    },
    [bandResult.bands],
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

  const activeCalibrationThreshold = calibration.emg?.threshold ?? emgThreshold

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <div className={styles.tabGroup} role="tablist" aria-label="Signal mode">
          {(['eeg', 'emg', 'combined'] as const).map(m => (
            <button
              key={m}
              type="button"
              role="tab"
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
              {m.toUpperCase()}
            </button>
          ))}
        </div>

        <div className={styles.sourceSelect}>
          <label className={styles.sourceLabel} htmlFor="signal-lab-source">
            Input Source
          </label>
          <select
            id="signal-lab-source"
            className={styles.select}
            value={activeSignalSource}
            onChange={e => setActiveSignalSource(e.target.value as SignalSourceType)}
          >
            <option value="synthetic-eeg">Synthetic EEG (250 Hz)</option>
            <option value="synthetic-emg">Synthetic EMG (500 Hz)</option>
            <option value="brainbit" disabled>
              BrainBit Headband Pro (Disconnected — Phase 5)
            </option>
            <option value="spikerbit" disabled>
              Backyard Brains Spiker:bit (Disconnected — Phase 6)
            </option>
          </select>
          <Badge variant="simulated" size="sm">Synthetic Preview Data</Badge>
        </div>

        <div className={styles.controls}>
          <Button
            variant={artifactMode === 'dropout' ? 'danger' : 'outline'}
            size="sm"
            onClick={() => setArtifactMode(a => (a === 'dropout' ? 'none' : 'dropout'))}
            disabled={activePlayback !== null}
          >
            <ShieldAlert size={14} />
            {artifactMode === 'dropout' ? 'Restore Signal' : 'Simulate Dropout'}
          </Button>
          <Button
            variant={streaming ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => setStreaming(s => !s)}
            disabled={activePlayback !== null}
          >
            {streaming ? 'Pause Stream' : 'Resume Stream'}
          </Button>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.warningBanner} role="note">
          <AlertTriangle size={15} />
          <div>
            <strong>Synthetic preview data only.</strong> Waveforms, Welch PSD spectra, EMG RMS
            activation, and baseline calibrations shown here use local synthetic streams — not
            physiological measurements. Hardware Bluetooth connections activate in Phases 5
            (BrainBit Pro) and 6 (Spiker:bit).
          </div>
        </div>

        {!qualityReport.isFresh && (
          <div className={styles.staleBanner} role="alert">
            <ShieldAlert size={16} />
            <div>
              <strong>Signal Stale / Dropout Detected (&gt; 750 ms).</strong> SafetyManager has
              inhibited armed output commands and blocked re-arming until fresh frames resume.
              Connection/signal recovery never automatically rearms outputs.
            </div>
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
                  <Badge variant="eeg" size="sm">8 Channels · 250 Hz</Badge>
                  <Badge variant="simulated" size="sm">Synthetic</Badge>
                </div>

                {!activePlayback && (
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
                  {EEG_CHANNEL_LABELS.map((ch, i) => {
                    const chQuality = qualityReport.channels.find(c => c.channel === i)?.quality ?? 'good'
                    return (
                      <div key={ch} className={styles.channelRow}>
                        <span className={styles.channelLabel}>
                          <span className={[styles.miniDot, styles[`dot-${chQuality}`]].join(' ')} />
                          {ch}
                        </span>
                        <div className={styles.waveformOuter}>
                          <WaveformDisplay
                            data={eegWindowsRef.current[i] ?? []}
                            color="#7656D8"
                            running={activePlayback ? playbackPlaying : streaming}
                            revision={frameRevision}
                            scaleMax={75}
                            unitLabel="±75 µV"
                            dropoutActive={qualityReport.dropoutActive}
                            label={`${ch} EEG waveform`}
                          />
                        </div>
                        <span className={styles.channelVal}>
                          {(latestEegValues[i] ?? 0).toFixed(1)}
                        </span>
                      </div>
                    )
                  })}
                </div>

                <FrequencyBands
                  bands={bandResult.bands}
                  spectrum={bandResult.spectrum}
                  peakFreqHz={bandResult.peakFreqHz}
                  notch60Hz={notch60Hz}
                  running={activePlayback ? playbackPlaying : streaming}
                  dropoutActive={qualityReport.dropoutActive}
                />
              </section>
            )}

            {(mode === 'emg' || mode === 'combined') && (
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <Zap size={16} className={styles.emgColor} />
                  <h2 className={styles.panelTitle}>EMG — Muscle Signal Acquisition</h2>
                  <Badge variant="emg" size="sm">1 Channel · 500 Hz</Badge>
                  <Badge variant="simulated" size="sm">Synthetic</Badge>
                </div>

                {!activePlayback && (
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

                <div className={styles.emgLayout}>
                  <div className={styles.emgWaveformOuter}>
                    <WaveformDisplay
                      data={emgWindowRef.current}
                      color="#119D91"
                      running={activePlayback ? playbackPlaying : streaming}
                      revision={frameRevision}
                      height={92}
                      scaleMax={90}
                      unitLabel="±90 mV (Preview)"
                      thresholdValue={activeCalibrationThreshold * 0.65}
                      thresholdLabel={`Threshold ${Math.round(activeCalibrationThreshold * 100)}%`}
                      dropoutActive={qualityReport.dropoutActive}
                      label="Synthetic EMG waveform"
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
                      <span>RMS / Muscle Power</span>
                      <strong>
                        {(latestEmgSample.rms ?? 0).toFixed(1)} RMS · {Math.round(latestEmgSample.musclePower)}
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
                          : 'Idle'} · #{emgEventCount}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className={styles.emgNote}>
                  <AlertTriangle size={13} />
                  <span>
                    Body-connected Spiker:bit boards must remain strictly battery-powered (2× AA)
                    with no USB cables or mains-powered robotics connected while electrodes are on skin.
                  </span>
                </div>
              </section>
            )}
          </div>

          <aside className={styles.sideColumn} aria-label="Signal quality, calibration, and playback">
            <SignalQualityPanel
              streaming={streaming}
              isPlayback={activePlayback !== null}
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
              onOpenCalibration={handleOpenCalibration}
              onToggleStream={() => setStreaming(s => !s)}
              onToggleRecording={handleToggleRecording}
              onSelectRecording={setSelectedRecordingId}
              onPlayRecording={handlePlayRecording}
              onReturnToLive={handleExitPlayback}
              onDeleteRecording={handleDeleteRecording}
              onExportRecording={handleExportRecording}
              onImportRecording={handleImportRecording}
            />
            <ElectrodeContactPanel
              channels={qualityReport.channels}
              overallQuality={qualityReport.overall}
            />
          </aside>
        </div>
      </div>

      <CalibrationModal
        open={calibrationOpen}
        onClose={() => setCalibrationOpen(false)}
        signalType={calibrationTarget}
        onSignalTypeChange={setCalibrationTarget}
        overallQuality={qualityReport.overall}
        isFresh={qualityReport.isFresh}
        existingProfile={calibrationTarget === 'eeg' ? calibration.eeg : calibration.emg}
        readCurrentMetric={readCurrentCalibrationMetric}
        onApplyPresetHint={handleApplyCalHint}
      />
    </div>
  )
}
