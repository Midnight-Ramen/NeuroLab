import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Activity, Zap, AlertTriangle, Radio } from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import { Modal } from '@/common/components/Modal'
import { useProject } from '@/app/providers/ProjectContext'
import type { SignalSourceType } from '@/common/types/project.types'
import {
  EEG_CHANNEL_LABELS,
  computeSyntheticBandPowers,
  generateSyntheticEEGChannels,
  generateSyntheticEMGSample,
} from '@/services/signals/SignalProvider'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { WaveformDisplay } from './components/WaveformDisplay'
import { FrequencyBands } from './components/FrequencyBands'
import { ElectrodeContactPanel } from './components/ElectrodeContactPanel'
import { SignalQualityPanel } from './components/SignalQualityPanel'
import styles from './SignalLabPage.module.css'

type SignalMode = 'eeg' | 'emg' | 'combined'

export default function SignalLabPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialMode = searchParams.get('mode')
  const [mode, setMode] = useState<SignalMode>(
    initialMode === 'emg' || initialMode === 'combined' ? initialMode : 'eeg',
  )
  const { activeSignalSource, setActiveSignalSource } = useProject()
  const [streaming, setStreaming] = useState(true)
  const [alphaBias, setAlphaBias] = useState(0.6)
  const [calibrationOpen, setCalibrationOpen] = useState(false)
  const [snapshotMessage, setSnapshotMessage] = useState<string | null>(null)
  const [frameTick, setFrameTick] = useState(0)

  const [eegSamples, setEegSamples] = useState<number[][]>(() => {
    const chSeries: number[][] = Array.from({ length: 8 }, () => [])
    for (let f = 0; f < 180; f += 1) {
      const vals = generateSyntheticEEGChannels(f, 0.7 + 0.6 * 0.6)
      for (let c = 0; c < 8; c += 1) {
        chSeries[c]?.push(vals[c] ?? 0)
      }
    }
    return chSeries
  })
  const [emgSamples, setEmgSamples] = useState<number[]>(() =>
    Array.from({ length: 240 }, (_, f) => generateSyntheticEMGSample(f, 0.75).raw),
  )
  const [emgRms, setEmgRms] = useState(0.32)
  const frameRef = useRef(240)

  useEffect(() => {
    const paramMode = searchParams.get('mode')
    if (paramMode === 'eeg' || paramMode === 'emg' || paramMode === 'combined') {
      setMode(paramMode)
    }
  }, [searchParams])

  useEffect(() => {
    if (!streaming) return
    const id = window.setInterval(() => {
      frameRef.current += 1
      const tick = frameRef.current
      setFrameTick(tick)

      if (mode === 'eeg' || mode === 'combined') {
        const chFrame = generateSyntheticEEGChannels(tick, 0.7 + alphaBias * 0.6)
        setEegSamples(prev => prev.map((series, idx) => [...series.slice(1), chFrame[idx]]))
      }

      if (mode === 'emg' || mode === 'combined') {
        const { raw } = generateSyntheticEMGSample(tick, 0.75)
        setEmgSamples(prev => {
          const next = [...prev.slice(1), raw]
          const tail = next.slice(-50)
          const rmsVal = Math.sqrt(tail.reduce((acc, v) => acc + v * v, 0) / tail.length) / 60
          setEmgRms(Math.min(1, rmsVal))
          return next
        })
      }
    }, 40)

    return () => window.clearInterval(id)
  }, [alphaBias, mode, streaming])

  function handleModeSelect(nextMode: SignalMode) {
    setMode(nextMode)
    setSearchParams({ mode: nextMode })
  }

  function handleExportSnapshot() {
    const snapshot = {
      syntheticPreviewOnly: true,
      note: 'Generated synthetic preview data — not physiological measurements.',
      capturedAt: new Date().toISOString(),
      mode,
      source: activeSignalSource,
      eegLatestMicrovolts: eegSamples.map(ch => ch[ch.length - 1] ?? 0),
      emgRmsNormalized: Number(emgRms.toFixed(3)),
    }
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `neurolab-synthetic-snapshot-${Date.now()}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setSnapshotMessage('Exported synthetic preview snapshot JSON.')
    diagnosticsService.log('signal', 'Snapshot exported', `Synthetic ${mode} snapshot saved`, 'info')
  }

  const bandPowers = computeSyntheticBandPowers(alphaBias, frameTick)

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
            <option value="synthetic-eeg">Synthetic EEG (Preview)</option>
            <option value="synthetic-emg">Synthetic EMG (Preview)</option>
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
            variant={streaming ? 'danger' : 'primary'}
            size="sm"
            onClick={() => setStreaming(s => !s)}
          >
            {streaming ? 'Pause Preview' : 'Start Preview'}
          </Button>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.warningBanner} role="note">
          <AlertTriangle size={15} />
          <div>
            <strong>Synthetic preview data only.</strong> Waveforms shown here are mathematically
            generated preview signals — not real EEG or EMG measurements. Live hardware acquisition,
            filtering, and calibration arrive in Phases 2, 5 (BrainBit), and 6 (Spiker:bit).
          </div>
        </div>

        {snapshotMessage && (
          <div className={styles.toastBanner} role="status">
            <span>{snapshotMessage}</span>
            <button type="button" onClick={() => setSnapshotMessage(null)}>Dismiss</button>
          </div>
        )}

        <div className={styles.labGrid}>
          <div className={styles.mainColumn}>
            {(mode === 'eeg' || mode === 'combined') && (
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <Activity size={16} className={styles.eegColor} />
                  <h2 className={styles.panelTitle}>EEG — 8-Channel Preview</h2>
                  <Badge variant="eeg" size="sm">8 Channels · 250 Hz</Badge>
                  <Badge variant="simulated" size="sm">Synthetic</Badge>
                </div>

                <div className={styles.channelGrid}>
                  {EEG_CHANNEL_LABELS.map((ch, i) => (
                    <div key={ch} className={styles.channelRow}>
                      <span className={styles.channelLabel}>{ch}</span>
                      <div className={styles.waveformOuter}>
                        <WaveformDisplay
                          data={eegSamples[i] ?? []}
                          color="#7656D8"
                          running={streaming}
                          scaleMax={60}
                          unitLabel="±60 µV"
                        />
                      </div>
                      <span className={styles.channelVal}>
                        {(eegSamples[i]?.[eegSamples[i].length - 1] ?? 0).toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>

                <FrequencyBands bands={bandPowers} />
              </section>
            )}

            {(mode === 'emg' || mode === 'combined') && (
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <Zap size={16} className={styles.emgColor} />
                  <h2 className={styles.panelTitle}>EMG — Muscle Activation Preview</h2>
                  <Badge variant="emg" size="sm">1 Channel · 500 Hz</Badge>
                  <Badge variant="simulated" size="sm">Synthetic</Badge>
                </div>

                <div className={styles.emgLayout}>
                  <div className={styles.emgWaveformOuter}>
                    <WaveformDisplay
                      data={emgSamples}
                      color="#119D91"
                      running={streaming}
                      height={90}
                      scaleMax={100}
                      unitLabel="mV"
                    />
                  </div>
                  <div className={styles.emgMeter}>
                    <span className={styles.emgMeterLabel}>Normalized Activation</span>
                    <div className={styles.emgMeterBar}>
                      <div
                        className={styles.emgMeterFill}
                        style={{ width: `${Math.round(emgRms * 100)}%` }}
                      />
                    </div>
                    <span className={styles.emgMeterValue}>{(emgRms * 100).toFixed(1)}%</span>
                  </div>
                  <div className={styles.emgMetricsGrid}>
                    <div className={styles.emgMetricCell}>
                      <span>Raw Sample</span>
                      <strong>{(emgSamples[emgSamples.length - 1] ?? 0).toFixed(1)} mV (Preview)</strong>
                    </div>
                    <div className={styles.emgMetricCell}>
                      <span>Muscle Power</span>
                      <strong>{Math.round(emgRms * 1023)} / 1023</strong>
                    </div>
                    <div className={styles.emgMetricCell}>
                      <span>Normalized</span>
                      <strong>{emgRms.toFixed(2)}</strong>
                    </div>
                    <div className={styles.emgMetricCell}>
                      <span>Threshold Event</span>
                      <strong>{emgRms >= 0.35 ? 'Active (≥ 0.35)' : 'Idle'}</strong>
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

          <aside className={styles.sideColumn} aria-label="Signal quality and calibration">
            <SignalQualityPanel
              streaming={streaming}
              alphaBias={alphaBias}
              onAlphaBiasChange={setAlphaBias}
              onOpenCalibration={() => setCalibrationOpen(true)}
              onToggleStream={() => setStreaming(s => !s)}
              onExportSnapshot={handleExportSnapshot}
            />
            <ElectrodeContactPanel />
          </aside>
        </div>
      </div>

      <Modal
        open={calibrationOpen}
        onClose={() => setCalibrationOpen(false)}
        title="Signal Calibration (Phase 2 Boundary)"
        size="md"
      >
        <div className={styles.calBody}>
          <Badge variant="planned">Planned for Phase 2</Badge>
          <p>
            Signal calibration records a student&apos;s resting baseline and active contraction/focus
            threshold locally so programs adapt cleanly to each user without storing identifiable
            biosignals in the cloud.
          </p>
          <div className={styles.calSteps}>
            <div>1. Verify electrode contact quality is Good or Fair.</div>
            <div>2. Capture 10-second resting baseline (local browser memory only).</div>
            <div>3. Capture 5-second active signal window to compute personalized threshold.</div>
          </div>
          <div className={styles.calFooter}>
            <Button variant="primary" onClick={() => setCalibrationOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
