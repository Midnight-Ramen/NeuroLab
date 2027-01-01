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
  BRAINBIT_CHANNEL_ORDER,
  formatBrainBitImpedance,
  signalRuntime,
  signalSessionService,
} from '@/services/signals'
import { WaveformDisplay } from '@/features/signal-lab/components/WaveformDisplay'
import styles from './BrainBitPanel.module.css'

const subscribeBrainBitDiag = signalRuntime.brainBit.subscribeDiagnostics
const getBrainBitDiag = signalRuntime.brainBit.getDiagnostics
const subscribeTelemetry = signalSessionService.subscribeTelemetry
const getTelemetry = signalSessionService.getTelemetry

const DISPLAY_WINDOW_SAMPLES = 250 // 1.0 s @ 250 Hz

export function BrainBitPanel() {
  const navigate = useNavigate()
  const diag = useSyncExternalStore(subscribeBrainBitDiag, getBrainBitDiag)
  const telemetry = useSyncExternalStore(subscribeTelemetry, getTelemetry)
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

  const visibleIndices = BRAINBIT_CHANNEL_ORDER.map((_, idx) => idx).filter(
    idx => diag.selectedChannels[idx],
  )

  return (
    <section className={styles.panel} id="brainbit-connect" aria-label="BrainBit Headband Pro workspace">
      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>BrainBit Headband Pro (8-Channel EEG)</h2>
            <Badge
              variant={connected ? 'connected' : 'disconnected'}
              size="sm"
            >
              {connecting ? 'Connecting…' : connected ? 'Connected' : 'Not connected'}
            </Badge>
            <Badge variant="eeg" size="sm">
              Direct Web Bluetooth · 250 Hz
            </Badge>
          </div>
          <p className={styles.subtitle}>
            Local in-memory EEG waveforms, channel selection, and dry contact diagnostics. No cloud uploads or saved recordings.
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

      <div className={styles.notice} role="note">
        <AlertTriangle size={15} />
        <div>
          <strong>SDK Redistribution &amp; Pedagogical Boundary:</strong> Direct Chrome Web Bluetooth via <code>@neurosdk2/websdk@1.0.1</code> (ISC) with localized 8-channel 104-byte frame handling remains local/instructor-gated pending vendor confirmation. No Python or desktop connector required. Displays waveforms, contact diagnostics, and local frequency bands only — no unvalidated attention or relaxation scores.
        </div>
      </div>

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
          <span className={styles.statLabel}>Stream Integrity</span>
          <span className={styles.statValue}>
            {diag.totalSamples} smp · {diag.sequenceGaps} gaps · {diag.nonFiniteRejected} inv
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Freshness / Quality</span>
          <span className={styles.statValue}>
            {telemetry.sourceKind === 'hardware' && telemetry.streamFreshness.eeg ? 'Fresh' : streaming ? 'Waiting' : 'Idle'} · {diag.overallQuality}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Teardown</span>
          <span className={styles.statValue}>{diag.teardownStatus}</span>
        </div>
      </div>

      <div className={styles.controlsBar}>
        <div className={styles.channelPills} role="group" aria-label="Visible EEG channels">
          {BRAINBIT_CHANNEL_ORDER.map((label, idx) => (
            <label key={label} className={styles.channelToggle}>
              <input
                type="checkbox"
                checked={diag.selectedChannels[idx] ?? true}
                onChange={e => signalRuntime.brainBit.setChannelSelected(idx, e.target.checked)}
                aria-label={`Show channel ${label}`}
              />
              <span>{label}</span>
            </label>
          ))}
          <Button variant="outline" size="sm" onClick={() => signalRuntime.brainBit.selectAllChannels()}>
            All 8
          </Button>
        </div>

        <div className={styles.displayOptions}>
          <label>
            Scale{' '}
            <select
              aria-label="Waveform scale"
              className={styles.select}
              value={displayScaleUv}
              onChange={e => setDisplayScaleUv(Number(e.target.value))}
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
              {BRAINBIT_CHANNEL_ORDER.map((label, idx) => (
                <option key={label} value={idx}>{label}</option>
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
            <h3 className={styles.cardTitle}>Live 8-Channel Waveforms (µV)</h3>
            <Badge variant={streaming ? 'connected' : 'disconnected'} size="sm">
              {visibleIndices.length}/8 visible
            </Badge>
          </div>
          {visibleIndices.length === 0 ? (
            <p className={styles.emptyNote}>Select at least one channel above to display live EEG waveforms.</p>
          ) : (
            <div className={styles.channelList}>
              {visibleIndices.map(idx => {
                const label = BRAINBIT_CHANNEL_ORDER[idx]!
                const detail = diag.channelDetails[idx]
                const quality = detail?.validatedQuality ?? 'no-contact'
                return (
                  <div key={label} className={styles.channelRow}>
                    <span className={styles.channelTag}>
                      <span className={[styles.dot, styles[`dot-${quality}`]].join(' ')} />
                      {label}
                    </span>
                    <WaveformDisplay
                      data={windowsRef.current[idx] ?? []}
                      color="#7656D8"
                      running={streaming}
                      revision={frameRevision}
                      scaleMax={displayScaleUv}
                      unitLabel={`±${displayScaleUv} µV`}
                      centerDc={diag.dcOffsetRemovalDisplay}
                      label={`${label} BrainBit EEG waveform`}
                    />
                    <span className={styles.channelValue}>
                      {streaming ? `${(latestValues[idx] ?? 0).toFixed(1)} µV` : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h3 className={styles.cardTitle}>Dry Contact &amp; Signal Quality Checks</h3>
            <Badge variant="eeg" size="sm">O2 → Fp1</Badge>
          </div>
          <p className={styles.emptyNote}>
            Checks resistance (&lt;2 MΩ good/fair dry pin contact, &gt;4 MΩ Open) plus flatline, clipping, baseline drift, and 50/60 Hz interference before validating signal quality.
          </p>
          <div className={styles.contactGrid}>
            {diag.channelDetails.map(detail => {
              const formatted = formatBrainBitImpedance(detail.impedanceOhms)
              return (
                <div key={detail.label} className={styles.contactCard}>
                  <div className={styles.contactTop}>
                    <span>
                      <span className={[styles.dot, styles[`dot-${detail.validatedQuality}`]].join(' ')} />{' '}
                      <strong>{detail.label}</strong>
                    </span>
                    <span>{formatted.text}</span>
                  </div>
                  <div className={styles.contactIssues}>
                    {detail.issues.length > 0
                      ? detail.issues.join(' · ')
                      : streaming
                        ? `RMS ${detail.rmsUv.toFixed(1)} µV · Validated (${detail.validatedQuality})`
                        : `Contact state: ${detail.validatedQuality}`}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
