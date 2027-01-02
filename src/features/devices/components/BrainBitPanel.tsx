import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Bluetooth,
  BluetoothOff,
  Play,
  ShieldAlert,
  Square,
} from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import { useProject } from '@/app/providers/ProjectContext'
import { useSafety } from '@/app/providers/SafetyContext'
import {
  formatBrainBitImpedance,
  getBrainBitMontageElectrodes,
  signalRuntime,
} from '@/services/signals'
import { FrequencyBands } from '@/features/signal-lab/components/FrequencyBands'
import { WaveformDisplay } from '@/features/signal-lab/components/WaveformDisplay'
import { HeadbandMontageDiagram } from './HeadbandMontageDiagram'
import styles from './BrainBitPanel.module.css'

const subscribeBrainBitDiag = signalRuntime.brainBit.subscribeDiagnostics
const getBrainBitDiag = signalRuntime.brainBit.getDiagnostics

const DISPLAY_WINDOW_SAMPLES = 250 // 1.0 s @ 250 Hz

export function BrainBitPanel() {
  const navigate = useNavigate()
  const diag = useSyncExternalStore(subscribeBrainBitDiag, getBrainBitDiag)
  const { setActiveSignalSource } = useProject()
  const { isStopped } = useSafety()

  const [displayScaleUv, setDisplayScaleUv] = useState(150)
  const [frameRevision, setFrameRevision] = useState(0)
  const [latestValues, setLatestValues] = useState<number[]>(() => Array(8).fill(0))

  const windowsRef = useRef<Float64Array[]>(
    Array.from({ length: 8 }, () => new Float64Array(DISPLAY_WINDOW_SAMPLES)),
  )

  useEffect(() => {
    const syncWaveforms = () => {
      for (let i = 0; i < 8; i += 1) {
        const buf = signalRuntime.brainBit.getChannelBuffer(i)
        const target = windowsRef.current[i]
        if (buf && target) {
          target.fill(0)
          buf.copyLatestInto(target)
        }
      }
      const latest = signalRuntime.brainBit.getLatestEEG()
      if (latest) {
        setLatestValues([...latest.channels])
      }
      setFrameRevision(r => (r + 1) % 1_000_000)
    }

    syncWaveforms()
    let rafId: number | null = null
    const unsubscribe = signalRuntime.brainBit.subscribe(() => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        syncWaveforms()
      })
    })
    return () => {
      unsubscribe()
      if (rafId !== null) window.cancelAnimationFrame(rafId)
    }
  }, [diag.notch60Hz])

  const connected = diag.connectionState === 'connected'
  const connecting = diag.connectionState === 'connecting'
  const streaming = diag.mode === 'signal'
  const checkingResist = diag.mode === 'resist'

  async function handleConnect() {
    if (signalRuntime.playback) signalRuntime.exitPlayback()
    setActiveSignalSource('brainbit')
    signalRuntime.setEegSource('brainbit')
    try {
      await signalRuntime.brainBit.connect()
    } catch {
      // Surface message via diagnostics snapshot
    }
  }

  async function handleDisconnect() {
    await signalRuntime.brainBit.disconnect('Disconnected by user from BrainBit panel')
  }

  async function handleStartEeg() {
    if (signalRuntime.playback) signalRuntime.exitPlayback()
    setActiveSignalSource('brainbit')
    signalRuntime.setEegSource('brainbit')
    try {
      await signalRuntime.brainBit.startEeg()
    } catch {
      // Surface error via diagnostics snapshot
    }
  }

  async function handleStopEeg() {
    await signalRuntime.brainBit.stop()
  }

  async function handleToggleResist() {
    try {
      if (checkingResist) {
        await signalRuntime.brainBit.stopResist()
      } else {
        if (signalRuntime.playback) signalRuntime.exitPlayback()
        setActiveSignalSource('brainbit')
        signalRuntime.setEegSource('brainbit')
        await signalRuntime.brainBit.startResist()
      }
    } catch {
      // Surface error via diagnostics snapshot
    }
  }

  function handleOpenSignalLab() {
    setActiveSignalSource('brainbit')
    signalRuntime.setEegSource('brainbit')
    navigate('/signal-lab?mode=eeg')
  }

  const electrodes = getBrainBitMontageElectrodes(diag.montage)
  const visibleElectrodes = electrodes.filter(e => diag.selectedChannels[e.sdkIndex])
  const bandResult = signalRuntime.brainBit.getLatestBandResult()
  const selectedBandLabel = diag.channelLabels[diag.analysisChannelIndex] ?? electrodes[0]?.label
  const firstValidLabel =
    diag.firstValidChannelIndex !== null ? diag.channelLabels[diag.firstValidChannelIndex] : null
  const resistAgeText =
    diag.lastResistAt !== null
      ? `Checked ${Math.max(0, Math.round((Date.now() - diag.lastResistAt) / 1000))}s ago`
      : 'Not checked yet'

  return (
    <section className={styles.panel} id="brainbit-connect" aria-label="BrainBit Headband Pro workspace">
      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>BrainBit Headband Pro (8-Channel EEG)</h2>
            <Badge variant={connected ? 'connected' : 'disconnected'} size="sm">
              {connecting ? 'Connecting…' : connected ? 'Connected' : 'Not connected'}
            </Badge>
            <Badge variant="eeg" size="sm">
              {diag.montage === 'central-strap' ? 'Central Strap (C3/C4)' : 'Standard (T3/T4)'} · 250 Hz
            </Badge>
          </div>
          <p className={styles.subtitle}>
            Interactive 10-20 headset mapping, dry contact checks, individual waveforms, and local Welch bands. Zero uploads or saved recordings.
          </p>
        </div>

        <div className={styles.actions}>
          <Button
            id="brainbit-picker"
            variant="primary"
            size="sm"
            onClick={() => void handleConnect()}
            disabled={!diag.supported || connecting || connected}
          >
            <Bluetooth size={14} />
            {connecting ? 'Connecting…' : 'Connect BrainBit'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleDisconnect()}
            disabled={!connected}
          >
            <BluetoothOff size={14} />
            Disconnect
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleStartEeg()}
            disabled={!connected || streaming || isStopped}
          >
            <Play size={14} />
            Start EEG
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleStopEeg()}
            disabled={!connected || (!streaming && !checkingResist)}
          >
            <Square size={14} />
            Stop EEG
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleToggleResist()}
            disabled={!connected || isStopped}
          >
            <Activity size={14} />
            {checkingResist ? 'Stop Contact' : 'Check Contact'}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleOpenSignalLab}>
            Open Signal Lab
          </Button>
        </div>
      </div>

      {!diag.supported && (
        <div id="bluetooth-unavailable" className={styles.errorBanner} role="alert">
          <AlertTriangle size={15} />
          <span>Web Bluetooth is unavailable. Use Google Chrome on Windows (HTTPS or localhost).</span>
        </div>
      )}

      {isStopped && (
        <div className={styles.errorBanner} role="alert">
          <ShieldAlert size={15} />
          <span>Emergency STOP is active — BrainBit acquisition is inhibited until STOP is reset in the header.</span>
        </div>
      )}

      {diag.lastError && (
        <div className={styles.errorBanner} role="alert">
          <AlertTriangle size={15} />
          <span>{diag.lastError}</span>
        </div>
      )}

      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Device / Firmware</span>
          <span className={styles.statValue}>
            {diag.deviceName ? `${diag.deviceName} · ${diag.firmwareVersion ?? '—'}` : 'Not paired'}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Battery</span>
          <span className={styles.statValue}>
            <BatteryCharging size={12} aria-hidden="true" />{' '}
            {diag.batteryLevel !== null ? `${diag.batteryLevel}%` : '—'}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Mode / Rate</span>
          <span className={styles.statValue}>
            {diag.mode} · {streaming ? `${diag.measuredHz.toFixed(1)} Hz` : `${diag.configuredRateHz} Hz`}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Freshness / Quality</span>
          <span className={styles.statValue}>
            {signalRuntime.brainBit.isFresh() ? 'Packets Fresh' : streaming ? 'Stale / Waiting' : 'Idle'} · {diag.overallQuality}
          </span>
        </div>
      </div>

      <HeadbandMontageDiagram diag={diag} />

      <div className={styles.controlsBar}>
        <div className={styles.channelPills} role="group" aria-label="Visible EEG waveforms">
          {electrodes.map(electrode => (
            <label key={electrode.standardLabel} className={styles.channelToggle}>
              <input
                type="checkbox"
                checked={diag.selectedChannels[electrode.sdkIndex] ?? true}
                onChange={e =>
                  signalRuntime.brainBit.setChannelSelected(electrode.sdkIndex, e.target.checked)
                }
                aria-label={`Show channel ${electrode.label}`}
              />
              <span>{electrode.label}</span>
            </label>
          ))}
        </div>

        <div className={styles.displayOptions}>
          <label>
            Scale{' '}
            <select
              aria-label="Waveform scale"
              className={styles.select}
              value={displayScaleUv}
              onChange={e => {
                const nextScale = Number(e.target.value)
                setDisplayScaleUv(nextScale)
                signalRuntime.brainBit.setDisplayScaleUv(nextScale)
              }}
            >
              <option value={75}>±75 µV</option>
              <option value={150}>±150 µV</option>
              <option value={300}>±300 µV</option>
              <option value={1000}>±1000 µV</option>
            </select>
          </label>
          <label>
            Band Channel{' '}
            <select
              aria-label="Primary spectral analysis channel"
              className={styles.select}
              value={diag.analysisChannelIndex}
              onChange={e => signalRuntime.brainBit.setAnalysisChannelIndex(Number(e.target.value))}
            >
              {electrodes.map(electrode => (
                <option key={electrode.standardLabel} value={electrode.sdkIndex}>
                  {electrode.label}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={diag.dcOffsetRemovalDisplay}
              onChange={e => signalRuntime.brainBit.setDcOffsetRemovalDisplay(e.target.checked)}
            />
            <span>Center DC (display)</span>
          </label>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={diag.notch60Hz}
              onChange={e => signalRuntime.brainBit.setNotch60Hz(e.target.checked)}
            />
            <span>60 Hz Notch</span>
          </label>
        </div>
      </div>

      <div className={styles.mainGrid}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>Individual Channel Waveforms (µV)</h3>
            <Badge variant={streaming ? 'connected' : 'disconnected'} size="sm">
              {visibleElectrodes.length}/8 visible
            </Badge>
          </div>
          {visibleElectrodes.length === 0 ? (
            <p className={styles.emptyNote}>
              No channels selected. Enable channels in the headset map or checkboxes above to resume EEG calculations.
            </p>
          ) : (
            <div className={styles.channelList}>
              {visibleElectrodes.map(electrode => {
                const detail = diag.channelDetails[electrode.sdkIndex]
                const quality = detail?.validatedQuality ?? 'no-contact'
                return (
                  <div key={electrode.standardLabel} className={styles.channelRow}>
                    <span className={styles.channelTag} title={detail?.issues.join(' · ')}>
                      <span className={[styles.dot, styles[`dot-${quality}`]].join(' ')} />
                      {electrode.label}
                    </span>
                    <WaveformDisplay
                      data={windowsRef.current[electrode.sdkIndex] ?? []}
                      color="#7656D8"
                      running={streaming}
                      revision={frameRevision}
                      scaleMax={displayScaleUv}
                      unitLabel={`±${displayScaleUv} µV`}
                      centerDc={diag.dcOffsetRemovalDisplay}
                      label={`${electrode.label} BrainBit EEG waveform`}
                    />
                    <span className={styles.channelValue}>
                      {streaming && detail?.validForCalculations
                        ? `${(latestValues[electrode.sdkIndex] ?? 0).toFixed(1)} µV`
                        : !detail?.validForCalculations
                          ? 'Excluded'
                          : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className={styles.card}>
          {diag.psdStatus === 'suppressed' ? (
            <div>
              <p className={styles.emptyNote}>
                <strong>Band power paused for {selectedBandLabel}:</strong>{' '}
                {diag.psdSuppressionReason ?? 'Selected channel is excluded or contaminated — waveform remains visible for observation.'}
              </p>
              {diag.firstValidChannelIndex !== null &&
                diag.firstValidChannelIndex !== diag.analysisChannelIndex &&
                firstValidLabel && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      signalRuntime.brainBit.setAnalysisChannelIndex(diag.firstValidChannelIndex!)
                    }
                  >
                    Switch Band Channel to {firstValidLabel}
                  </Button>
                )}
            </div>
          ) : (
            <FrequencyBands
              bands={bandResult.bands}
              spectrum={bandResult.spectrum}
              peakFreqHz={bandResult.peakFreqHz}
              notch60Hz={diag.notch60Hz}
              running={streaming}
              dropoutActive={false}
              isSimulated={false}
              analysisChannelLabel={selectedBandLabel}
            />
          )}
        </div>
      </div>

      <details className={styles.advancedDetails}>
        <summary className={styles.advancedSummary}>
          Advanced Diagnostics, SDK Stream Telemetry &amp; Redistribution Notice
        </summary>
        <div className={styles.advancedBody}>
          <div className={styles.advancedGrid}>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Samples / Callbacks</span>
              <span className={styles.statValue}>{diag.totalSamples} / {diag.bleCallbacks}</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Gaps / Rejected</span>
              <span className={styles.statValue}>{diag.sequenceGaps} gaps · {diag.nonFiniteRejected} inv</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Last PackNum</span>
              <span className={styles.statValue}>{diag.lastPackNum ?? '—'}</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Teardown Status</span>
              <span className={styles.statValue}>{diag.teardownStatus}</span>
            </div>
          </div>

          <p className={styles.emptyNote}>
            <strong>Last contact check:</strong> {resistAgeText}.{' '}
            <strong>Excluded from calculations:</strong>{' '}
            {diag.excludedChannels.length === 0
              ? 'None (all 8 active & valid)'
              : diag.excludedChannels.map(item => `${item.label} (${item.reason})`).join(', ')}
          </p>

          <table className={styles.diagTable}>
            <thead>
              <tr>
                <th>Site</th>
                <th>SDK</th>
                <th>Impedance</th>
                <th>RMS (µV)</th>
                <th>Raw DC (µV)</th>
                <th>50/60 Hz</th>
                <th>Checks</th>
              </tr>
            </thead>
            <tbody>
              {electrodes.map(electrode => {
                const detail = diag.channelDetails[electrode.sdkIndex]
                const res = formatBrainBitImpedance(
                  detail?.impedanceOhms ?? null,
                  detail?.resistAgeSec,
                )
                return (
                  <tr key={electrode.standardLabel}>
                    <td>{electrode.label}</td>
                    <td>ch[{electrode.sdkIndex}]</td>
                    <td>{detail?.contactStaleHint ? 'Live (re-check)' : res.text}</td>
                    <td>{detail ? detail.rmsUv.toFixed(1) : '—'}</td>
                    <td>{detail ? detail.rawDcOffsetUv.toFixed(0) : '—'}</td>
                    <td>
                      {detail?.periodicInterferenceHz
                        ? `${detail.periodicInterferenceHz} Hz (${Math.round(detail.periodicPowerRatio * 100)}%)`
                        : 'Clear'}
                    </td>
                    <td>
                      {!diag.selectedChannels[electrode.sdkIndex]
                        ? 'Inactive'
                        : detail?.issues.length
                          ? detail.issues.join(', ')
                          : 'Validated'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <p className={styles.emptyNote}>
            <strong>SDK Gate:</strong> Direct Web Bluetooth via <code>@neurosdk2/websdk@1.0.1</code> (ISC) with localized 104-byte 8-ch frame handling remains local/instructor-gated pending vendor confirmation. Zero Python connector, zero cloud uploads, zero unvalidated mental-state metrics.
          </p>

          {diag.recentLogs.length > 0 && (
            <ul className={styles.logList}>
              {diag.recentLogs.map((entry, idx) => (
                <li key={idx}>{entry}</li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </section>
  )
}
