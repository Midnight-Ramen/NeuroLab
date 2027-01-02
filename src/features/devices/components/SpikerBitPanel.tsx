import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  Activity,
  AlertTriangle,
  Bluetooth,
  BluetoothOff,
  Play,
  Shield,
  ShieldAlert,
  Square,
  Zap,
} from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import { useProject } from '@/app/providers/ProjectContext'
import { useSafety } from '@/app/providers/SafetyContext'
import { spikerBitOutputAdapter } from '@/services/devices/SpikerBitOutputAdapter'
import {
  signalRuntime,
  signalSessionService,
  spikerBitCommands,
  type BleDiscoveryMode,
} from '@/services/signals'
import styles from './SpikerBitPanel.module.css'
import { readBoard, saveBoard, pairingHelp } from '@/services/signals/ClassroomStation'
import { instructorEmgEnabled, OPEN_EMG_ID } from '@/services/signals/SpikerBitProtocol'
import { supportsRememberedBoards } from '@/services/signals/SpikerBitBleTransport'

const LED_PRESETS: Record<string, [number, number, number, number, number]> = {
  Clear: [0, 0, 0, 0, 0],
  Heart: [10, 31, 31, 14, 4],
  Check: [0, 1, 2, 20, 8],
  Flex: [4, 14, 31, 4, 4],
}

const subscribeDiag = signalRuntime.spikerBit.subscribeDiagnostics
const getDiagSnapshot = signalRuntime.spikerBit.getDiagnostics
const subscribeOutput = spikerBitOutputAdapter.subscribe
const getOutputSnapshot = spikerBitOutputAdapter.getState

// Require sustained hysteresis changes on fresh samples, never a delayed timer.
// This affects the instructor's display only, not the signal or physical commands.
function useStableLed(sample: { timestamp: number; thresholdActive: boolean } | null) {
  const [lit, setLit] = useState(false)
  const pendingSince = useRef<number | null>(null)
  useEffect(() => {
    if (!sample || sample.thresholdActive === lit) {
      pendingSince.current = null
      if (!sample) setLit(false)
      return
    }
    pendingSince.current ??= sample.timestamp
    if (sample.timestamp - pendingSince.current >= (lit ? 240 : 160)) {
      pendingSince.current = null
      setLit(sample.thresholdActive)
    }
  }, [sample, lit])
  return !!sample && lit
}

export function SpikerBitPanel() {
  const diag = useSyncExternalStore(subscribeDiag, getDiagSnapshot)
  const [saved, setSaved] = useState(readBoard)
  const [elapsed, setElapsed] = useState<number | null>(null)
  const startedAt = useRef<number | null>(null)
  const [streamElapsed, setStreamElapsed] = useState<number | null>(null)
  useEffect(() => {
    if (diag.packetsReceived > 0 && startedAt.current !== null) {
      setStreamElapsed((performance.now()-startedAt.current)/1000)
      startedAt.current = null
    }
  }, [diag.packetsReceived])
  const [attempt, setAttempt] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const busy = diag.connectionState === 'connecting' || diag.connectionState === 'handshaking'
  const output = useSyncExternalStore(subscribeOutput, getOutputSnapshot)
  const { setActiveSignalSource } = useProject()
  const calibration = signalRuntime.spikerBit.getCalibration()
  const [servoBench, setServoBench] = useState(false)
  const { isArmed, isStopped, disarm } = useSafety()

  const config = signalRuntime.spikerBit.getConfig()
  const [thresholdNorm, setThresholdNorm] = useState(
    config.thresholdNormalized,
  )
  const [releaseNorm, setReleaseNorm] = useState(
    config.releaseThresholdNormalized,
  )
  const [servoAngleInput, setServoAngleInput] = useState(0)
  const [driveServoOnThreshold, setDriveServoOnThreshold] = useState(false)
  const [flexServoDeg, setFlexServoDeg] = useState(140)
  const [restServoDeg, setRestServoDeg] = useState(20)
  const [latestSample, setLatestSample] = useState(() => signalRuntime.spikerBit.getLatestEMG())
  const [calStage, setCalStage] = useState<'idle' | 'rest' | 'active'>('idle')
  const [calRestSamples, setCalRestSamples] = useState<number[]>([])
  const [calError, setCalError] = useState<string | null>(null)
  const [calMessage, setCalMessage] = useState<string | null>(null)
  const [uartInput, setUartInput] = useState('P,hello')
  const [uartCmdStatus, setUartCmdStatus] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const lastThresholdActiveRef = useRef<boolean | null>(null)

  useEffect(() => {
    signalRuntime.spikerBit.updateConfig({
      thresholdNormalized: thresholdNorm,
      releaseThresholdNormalized: releaseNorm,
    })
  }, [thresholdNorm, releaseNorm])

  // Keep UI disabled when STOP or disconnect happens so reconnection never auto-moves servo.
  useEffect(() => {
    if (isStopped || diag.connectionState !== 'connected' || !isArmed) {
      setServoBench(false)
      setDriveServoOnThreshold(false)
      lastThresholdActiveRef.current = null
    }
  }, [isStopped, diag.connectionState, isArmed])

  useEffect(() => {
    const drawGraph = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const width = canvas.width
      const height = canvas.height
      ctx.clearRect(0, 0, width, height)

      ctx.fillStyle = '#0f172a'
      ctx.fillRect(0, 0, width, height)

      // Grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)'
      ctx.lineWidth = 1
      for (let i = 1; i <= 3; i += 1) {
        const y = (height / 4) * i
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }

      const values = signalRuntime.spikerBit.getPowerSnapshot(200)
      if (values.length > 0) {
        ctx.strokeStyle = '#14b8a6'
        ctx.lineWidth = 2
        ctx.beginPath()
        values.forEach((v, idx) => {
          const x = values.length === 1 ? width : (idx / (values.length - 1)) * width
          const clamped = Math.max(0, Math.min(1023, v))
          const y = height - 8 - (clamped / 1023) * (height - 16)
          if (idx === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.stroke()
      }

      // Threshold guide line in normalized space (or calibrated)
      const cal = calibration
      const approxPowerThreshold = cal
        ? cal.restMean + thresholdNorm * Math.max(1, cal.activeMean - cal.restMean)
        : thresholdNorm * 1023
      const threshY = height - 8 - (Math.max(0, Math.min(1023, approxPowerThreshold)) / 1023) * (height - 16)
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)'
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.moveTo(0, threshY)
      ctx.lineTo(width, threshY)
      ctx.stroke()
      ctx.setLineDash([])
    }

    drawGraph()
    const unsub = signalRuntime.spikerBit.subscribe(frame => {
      if (frame.emg) {
        setLatestSample(frame.emg)
      }
      drawGraph()
    })
    return () => unsub()
  }, [thresholdNorm, calibration, diag.streaming])

  // Optional explicitly-armed threshold -> Pin P0 servo reflex control
  useEffect(() => {
    if (!servoBench || !driveServoOnThreshold || !latestSample || !signalRuntime.spikerBit.isFresh()) return
    if (!spikerBitOutputAdapter.isPhysicalPermitted()) return
    if (lastThresholdActiveRef.current === latestSample.thresholdActive) return
    lastThresholdActiveRef.current = latestSample.thresholdActive
    const nextDeg = latestSample.thresholdActive ? flexServoDeg : restServoDeg
    void spikerBitOutputAdapter.sendServoPosition(nextDeg)
  }, [servoBench, driveServoOnThreshold, latestSample, flexServoDeg, restServoDeg])

  // Re-render on silence too, even when no BLE notification follows the last sample.
  const [, setClock] = useState(0)
  useEffect(() => {
    if (!diag.streaming) return
    const timer = window.setInterval(() => {
      if (!signalRuntime.spikerBit.isFresh()) setClock(Date.now())
    }, 200)
    return () => window.clearInterval(timer)
  }, [diag.streaming])

  const isConnected = diag.connectionState === 'connected'
  const isEmgVariant = diag.handshake?.variant === 'emg'
  const openBench = diag.handshake?.deviceId === OPEN_EMG_ID
  const isStreamingEmg = !isStopped && isConnected && diag.streaming && isEmgVariant && signalRuntime.spikerBit.isFresh()
  const [manualPreview, setManualPreview] = useState(false)
  const canPreview = openBench && isStreamingEmg && !diag.fwStopped
  const manual = canPreview && manualPreview
  const liveView = openBench && !manual
  const liveSample = isStreamingEmg && !diag.fwStopped && (!openBench || calibration) ? latestSample : null
  const activationPct = Math.round((liveSample?.normalizedActivation ?? 0) * 100)
  const liveAngle = Math.round((liveSample?.normalizedActivation ?? 0) * 180)
  const ledOn = useStableLed(openBench ? liveSample : null)
  // Presentation only: never write live values into the manual command buffer.
  const previewMask = liveView
    ? (ledOn ? LED_PRESETS.Heart : LED_PRESETS.Clear)
    : output.virtualLedMask
  const previewAngle = liveView ? (liveSample ? liveAngle : null) : output.virtualServoDeg

  useEffect(() => {
    if (!canPreview) setManualPreview(false)
    if ((openBench && !manual) || (manualPreview && !canPreview)) {
      spikerBitOutputAdapter.setVirtualLedMask(LED_PRESETS.Clear)
      spikerBitOutputAdapter.setVirtualServoAngle(0)
      setServoAngleInput(0)
    }
  }, [canPreview, openBench, manual, manualPreview])

  useEffect(() => {
    if (!isStreamingEmg) {
      setLatestSample(null)
      setCalStage('idle')
      setCalRestSamples([])
      setCalMessage(null)
    }
  }, [isStreamingEmg])

  async function handleConnect(reconnect = false) {
    if (busy) return
    if (signalRuntime.recorder.isRecording()) {
      setCalError('Finish the synthetic recording in Signal Lab first.')
      return
    }
    const started = performance.now()
    startedAt.current = started
    setStreamElapsed(null)
    setElapsed(null)
    setConfirmed(false)
    setAttempt(reconnect ? 'Remembered reconnect' : 'Picker connection')
    setCalError(null)
    setUartCmdStatus(null)
    if (signalRuntime.playback) signalRuntime.exitPlayback()
    setActiveSignalSource('spikerbit')
    signalRuntime.setEmgSource('spikerbit')
    signalRuntime.setMode('emg')
    if (await signalRuntime.spikerBit.connect({ discoveryMode: diag.discoveryMode,
      station: {sticker:saved?.sticker, deviceId:saved?.deviceId, reconnect} })) {
      setElapsed((performance.now() - started) / 1000)
      const selected = getDiagSnapshot()
      if (selected.handshake?.deviceId === 'NL-SB-DIAG-OPEN' || selected.handshake?.deviceId === 'NL-SB-EMG-OPEN') rememberSelection()
    }
  }

  function rememberSelection() {
    const selected = getDiagSnapshot()
    const sticker = /^BBC micro:bit \[([a-z]{5})\]$/i.exec(selected.deviceName ?? '')?.[1].toLowerCase()
    if (!sticker || !selected.deviceId || !signalRuntime.spikerBit.confirmStation(selected.deviceId)) return
    const board = {sticker, deviceId:selected.deviceId}
    saveBoard(board); setSaved(board); setConfirmed(true)
  }

  async function handleSendCustomUart(rawLine: string) {
    setUartCmdStatus(null)
    try {
      await signalRuntime.spikerBit.sendDiagnosticCommand(rawLine)
      setUartCmdStatus(`Sent "${rawLine.trim()}"`)
    } catch (error) {
      setUartCmdStatus(error instanceof Error ? error.message : 'Unable to send UART command.')
    }
  }

  async function handleDisconnect() {
    setDriveServoOnThreshold(false)
    await signalRuntime.spikerBit.disconnect()
  }

  async function handleToggleStream() {
    if (diag.streaming) {
      await signalRuntime.spikerBit.stop()
      signalSessionService.resetToIdle()
    } else {
      if (isEmgVariant) {
        if (signalRuntime.recorder.isRecording()) {
          setCalError('Finish the synthetic recording in Signal Lab first.')
          return
        }
        if (signalRuntime.playback) signalRuntime.exitPlayback()
        setActiveSignalSource('spikerbit')
        signalRuntime.setEmgSource('spikerbit')
        signalRuntime.setMode('emg')
        signalRuntime.setStreaming(true)
      }
      try {
        await signalRuntime.spikerBit.start()
      } catch (error) {
        setCalError(error instanceof Error ? error.message : 'Stream failed.')
      }
    }
  }

  async function handleTogglePhysicalArm() {
    if (isArmed) {
      setDriveServoOnThreshold(false)
      await spikerBitOutputAdapter.disarmPhysicalOutputs()
      disarm()
    } else {
      const ok = await spikerBitOutputAdapter.armPhysicalOutputs()
      if (!ok) setCalError('Arming failed. Check signal and STOP status.')
    }
  }

  function startCalibrationCapture(stage: 'rest' | 'active') {
    if (!isStreamingEmg || isArmed) return
    setCalError(null)
    setCalMessage(null)
    if (stage === 'rest') setCalRestSamples([])
    setCalStage(stage)
  }

  // Count received frames once, irrespective of redraw rate or BLE batching.
  useEffect(() => {
    if (calStage === 'idle' || !isStreamingEmg || isArmed) return
    const provider = signalRuntime.spikerBit
    const initial = provider.getDiagnostics()
    const collected: number[] = []
    const unsubscribe = provider.subscribe(frame => {
      if (frame.emg) collected.push(frame.emg.musclePower)
    })
    const timer = window.setTimeout(() => {
      unsubscribe()
      setCalStage('idle')
      try {
        const current = provider.getDiagnostics()
        if (!provider.isFresh() || current.missedPackets !== initial.missedPackets ||
            current.malformedPackets !== initial.malformedPackets ||
            collected.length < 20 || collected.some(v => v >= 1023)) {
          throw new Error('Incomplete or clipped signal. Check contact and retry.')
        }
        if (calStage === 'rest') {
          setCalRestSamples(collected)
          setCalMessage('Rest captured. Hold a comfortable flex and capture Flex.')
        } else {
          provider.calibrate(calRestSamples, collected)
          setCalRestSamples([])
        }
      } catch (error) {
        setCalError(error instanceof Error ? error.message : 'Calibration failed.')
      }
    }, 1200)
    return () => { unsubscribe(); window.clearTimeout(timer) }
  }, [calStage, calRestSamples, isStreamingEmg, isArmed])

  function toggleVirtualCell(row: number, col: number) {
    const bit = 1 << (4 - col)
    const next = [...output.virtualLedMask] as [number, number, number, number, number]
    next[row] = (next[row] ?? 0) ^ bit
    spikerBitOutputAdapter.setVirtualLedMask(next)
  }

  const ledPatterns = (
    <div className={styles.ledPresetBar}>
      {Object.entries(LED_PRESETS).map(([label, mask]) => (
        <Button
          key={label}
          variant="outline"
          size="sm"
          onClick={() => spikerBitOutputAdapter.setVirtualLedMask(mask)}
        >
          {label}
        </Button>
      ))}
    </div>
  )
  const servoControl = (
    <label className={[styles.sliderLabel, styles.servoSlider].join(' ')}>
      <span>Test Servo Position ({servoAngleInput}°)</span>
      <input
        type="range"
        aria-label="Virtual and test servo angle"
        min="0"
        max="180"
        step="5"
        value={servoAngleInput}
        onChange={e => {
          const deg = Number(e.target.value)
          setServoAngleInput(deg)
          spikerBitOutputAdapter.setVirtualServoAngle(deg)
        }}
      />
    </label>
  )

  return (
    <section className={styles.panel} aria-label="Spiker:bit Wireless BLE Testing Console">
      {openBench && <strong role="alert">Instructor only: unencrypted EMG. No students. Virtual outputs only.</strong>}
      {!isConnected && instructorEmgEnabled() && <strong>Instructor bench · Read-only EMG enabled</strong>}
      <div className={styles.station} id="station-connect" tabIndex={-1}>
        <div>
          <strong>{!isConnected ? '1. Select your station board' : !confirmed && saved?.deviceId !== diag.deviceId ? '2. Verify the board' : '3. Start streaming'}</strong>
          {!isConnected ? <div>
            {saved ? <><span>Assigned: {saved.sticker} </span><button type="button" disabled={busy} onClick={() => { saveBoard(null); setSaved(null); setConfirmed(false) }}>Forget station assignment</button></> : 'Choose the Bluetooth name printed on your board.'}
          </div> : <div>
            <span>{diag.deviceName} </span>
            {!confirmed && saved?.deviceId !== diag.deviceId && <>
              {!isEmgVariant && <span>Press A on your board. </span>}
              <Button size="sm" disabled={!isEmgVariant && !diag.lastButtonEvent} onClick={rememberSelection}>This matches my board sticker</Button>
            </>}
            {elapsed !== null && <span> {attempt}: {elapsed.toFixed(1)} s to ready</span>}
            {streamElapsed !== null && <span> · {streamElapsed.toFixed(1)} s to first packet</span>}
          </div>}
        </div>
      </div>
      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <Zap size={18} />

            {isConnected ? (
              <Badge variant="connected" size="sm">
                {diag.handshake?.variant === 'emg' ? 'Connected EMG board' : 'Connected · BLE Diagnostic'}
              </Badge>
            ) : diag.connectionState === 'incompatible' ? (
              <Badge variant="error" size="sm">Incompatible Firmware</Badge>
            ) : (
              <Badge variant="disconnected" size="sm">Not Connected</Badge>
            )}
          </div>
          <p className={styles.subtitle}>
            {isConnected ? 'Check your board before streaming.' : 'Connect your board, then start the stream.'}
          </p>
        </div>

        <div className={styles.actions}>
          {!isConnected ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleConnect()}
              id="station-picker"
              disabled={!diag.supported || busy}
            >
              <Bluetooth size={14} />
              {diag.connectionState === 'connecting'
                ? 'Selecting Device...'
                : diag.connectionState === 'handshaking'
                  ? 'Handshaking...'
                  : 'Connect Spiker:bit'}
            </Button>
          ) : (
            <>
              {diag.fwStopped && !isStopped && (
                <Button size="sm" onClick={() => void signalRuntime.spikerBit.sendResetStop()}>Reset Board STOP</Button>
              )}
              <Button variant="secondary" size="sm" disabled={!diag.streaming && (isStopped || diag.fwStopped || (!confirmed && saved?.deviceId !== diag.deviceId))} onClick={handleToggleStream}>
                {diag.streaming ? <Square size={14} /> : <Play size={14} />}
                {diag.streaming ? 'Stop Stream' : 'Start Stream'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => void signalRuntime.spikerBit.sendPing().catch(() => setUartCmdStatus('Ping cancelled'))}>
                <Activity size={14} />
                Ping UART
              </Button>
              <Button variant="outline" size="sm" onClick={() => void handleDisconnect()}>
                <BluetoothOff size={14} />
                Disconnect
              </Button>
            </>
          )}
          {!isConnected && saved && supportsRememberedBoards() && <Button size="sm" disabled={busy} onClick={() => void handleConnect(true)}>
            Reconnect {saved.sticker}
          </Button>}
        </div>
      </div>

      {!diag.supported && (
        <div className={styles.errorBanner} role="alert">
          <AlertTriangle size={14} />
          <span id="bluetooth-unavailable" tabIndex={-1}>Web Bluetooth API is unavailable in this browser. Open NeuroLab in Google Chrome on Windows (HTTPS or localhost).</span>
        </div>
      )}

      {(diag.compatibilityReason || diag.lastError) && (
        <div className={styles.errorBanner} role="alert">
          <ShieldAlert size={14} />
          <span>{diag.compatibilityReason ?? diag.lastError} {!diag.compatibilityReason && pairingHelp(diag.lastError ?? '')}</span>
        </div>
      )}

      <div className={styles.safetyNotice} role="note">
        <AlertTriangle size={15} />
        <div>
          <strong>Use 2× AA batteries only.</strong> Unplug USB and disconnect mains-powered equipment before attaching electrodes.
          Outputs require manual arming. STOP or signal loss disarms outputs, but Bluetooth cannot guarantee a physical stop.
        </div>
      </div>

      <div className={styles.grid}>
        {/* Left: Live EMG Envelope, Calibration, Thresholds & Diagnostics */}
        <div className={styles.card}>
          <div className={styles.cardTitleRow}>
            <h3 className={styles.cardTitle}>Muscle activity and calibration</h3>
            <Badge variant={isStreamingEmg ? 'emg' : 'disconnected'} size="sm">
              {isStreamingEmg ? `${diag.acquisitionHz?.toFixed(1)} Hz board` : diag.streaming ? `Stale / ${diag.clock}` : 'Stream Idle'}
            </Badge>
          </div>

          <div className={styles.canvasWrap}>
            <canvas
              ref={canvasRef}
              width={560}
              height={132}
              className={styles.canvas}
              aria-label="Spiker:bit live muscle power graph"
            />
          </div>

          <div className={styles.meterRow}>
            <span className={styles.meterLabel}>Normalized Flex</span>
            <div className={styles.meterTrack} role="progressbar" aria-label="Normalized Flex" aria-valuenow={activationPct} aria-valuemin={0} aria-valuemax={100}>
              <div className={styles.meterFill} style={{ width: `${activationPct}%` }} />
              <span className={styles.meterMarker} style={{ left: `${Math.round(thresholdNorm * 100)}%` }} />
            </div>
            <span className={openBench ? styles.activation : styles.meterValue}>{isStreamingEmg && (!openBench || liveSample) ? activationPct + '%' : '--'}</span>
          </div>

          {!openBench && isStreamingEmg && latestSample && (
            <div className={styles.controlsRow} aria-label="Live virtual outputs">
              <Badge variant={latestSample.thresholdActive ? 'emg' : 'disconnected'} size="sm">
                Virtual LED {latestSample.thresholdActive ? 'ON' : 'OFF'}
              </Badge>
              <label>Virtual servo <meter min={0} max={180} value={liveAngle} /> {liveAngle}&deg;</label>
            </div>
          )}
          <details>
            <summary>Signal and firmware details</summary>
            <Badge variant="simulated" size="sm">
              {diag.handshake?.variant === 'diag' ? 'Diagnostic · Counters only' : 'Envelope Only · Raw: Null'}
            </Badge>

          <div className={styles.statsGrid}>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Muscle Power</span>
              <strong className={styles.statValue}>{isStreamingEmg && latestSample ? Math.round(latestSample.musclePower) : '—'} / 1023</strong>
            </div>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Raw Sample</span>
              <strong className={styles.statValue}>Null (Envelope)</strong>
            </div>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Update Rate</span>
              <strong className={styles.statValue}>{diag.measuredHz.toFixed(1)} Hz BLE</strong>
            </div>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Packets / Loss</span>
              <strong className={styles.statValue}>
                {diag.packetsReceived} ({diag.missedPackets} lost · {(diag.packetLossRate * 100).toFixed(1)}%)
              </strong>
            </div>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Dup / Bad / RTT</span>
              <strong className={styles.statValue}>
                {diag.duplicatePackets} / {diag.malformedPackets} / {diag.lastRttMs !== null ? `${diag.lastRttMs}ms` : '—'}
              </strong>
            </div>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Firmware</span>
              <strong className={styles.statValue}>
                {diag.handshake ? `${diag.handshake.deviceId} v${diag.handshake.firmwareVersion}` : '—'}
              </strong>
            </div>
          </div>

          </details>
          <div className={styles.controlsRow}>
            <label className={styles.sliderLabel}>
              <span>Flex Threshold ({Math.round(thresholdNorm * 100)}%)</span>
              <input
                type="range"
                aria-label="Spiker:bit flex threshold"
                min="0.1"
                max="0.9"
                step="0.01"
                value={thresholdNorm}
                onChange={e => {
                  const next = Number(e.target.value)
                  setThresholdNorm(next)
                  if (releaseNorm > next - 0.05) {
                    setReleaseNorm(Math.max(0.05, Number((next - 0.05).toFixed(2))))
                  }
                }}
              />
            </label>
            <label className={styles.sliderLabel}>
              <span>Release Threshold ({Math.round(releaseNorm * 100)}%)</span>
              <input
                type="range"
                aria-label="Spiker:bit release threshold"
                min="0.05"
                max={Math.max(0.05, Number((thresholdNorm - 0.05).toFixed(2)))}
                step="0.01"
                value={releaseNorm}
                onChange={e => setReleaseNorm(Number(e.target.value))}
              />
            </label>
          </div>

          <div className={styles.calibrationRow}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => startCalibrationCapture('rest')}
              disabled={!isStreamingEmg || isArmed || calStage !== 'idle'}
            >
              {calStage === 'rest' ? 'Capturing Rest...' : '1. Capture Rest'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => startCalibrationCapture('active')}
              disabled={!isStreamingEmg || isArmed || calRestSamples.length === 0 || calStage !== 'idle'}
            >
              {calStage === 'active' ? 'Capturing Flex...' : '2. Capture Flex'}
            </Button>
            {calibration && (
              <Button variant="ghost" size="sm" disabled={isArmed || calStage !== 'idle'} onClick={() => {
                signalRuntime.spikerBit.clearCalibration()
                setCalMessage(null)
                setCalError(null)
                setCalRestSamples([])
              }}>
                Clear Cal
              </Button>
            )}
            <span className={styles.calStatus}>
              {calError ?? calMessage ?? (calibration ? `Session only: rest ${calibration.restMean.toFixed(1)}, flex ${calibration.activeMean.toFixed(1)}` : 'Uncalibrated (0..1023 scale)')}
            </span>
          </div>
        </div>

        {/* Right: Virtual LED / Servo & Gated Physical Outputs */}
        <div className={styles.card}>
          <div className={styles.cardTitleRow}>
            <h3 className={styles.cardTitle}>{openBench ? manual ? 'Manual preview' : 'Virtual outputs' : 'LED and servo controls'}</h3>
            <Badge variant={output.physicalPermitted ? 'safety' : 'connected'} size="sm">
              {isStopped ? 'STOP Latched' : output.physicalPermitted ? 'Physical Armed' : 'Safe (Read-Only)'}
            </Badge>
          </div>

          <div className={styles.actuatorSplit} data-live={liveView}>
            <div>
              <div className={styles.ledGrid} role="group" aria-label="Virtual 5x5 LED matrix">
                {Array.from({ length: 5 }, (_, row) =>
                  Array.from({ length: 5 }, (__, col) => {
                    const isOn = ((previewMask[row] ?? 0) & (1 << (4 - col))) !== 0
                    return (
                      <button
                        key={`${row}-${col}`}
                        type="button"
                        aria-label={`LED row ${row + 1} col ${col + 1}`}
                        aria-pressed={isOn}
                        disabled={liveView}
                        className={[styles.ledCell, isOn ? styles.ledCellOn : ''].join(' ')}
                        onClick={() => toggleVirtualCell(row, col)}
                      />
                    )
                  }),
                )}
              </div>
              {liveView ? (
                <strong className={styles.readout}>
                  {liveSample ? (ledOn ? 'Virtual LED ON' : 'Virtual LED OFF') : canPreview ? 'Calibrate first' : 'Idle'}
                </strong>
              ) : !openBench && ledPatterns}
            </div>

            <div>
              <div className={styles.servoDialBox}>
                <div className={styles.servoGauge} aria-hidden="true">
                  {previewAngle !== null && <div
                    className={styles.servoNeedle}
                    style={{ transform: `translateX(-50%) rotate(${previewAngle - 90}deg)` }}
                  />}
                </div>
                <div>
                  <div className={styles.statLabel}>Virtual Servo Angle</div>
                  <strong className={liveView ? styles.readout : styles.statValue}>
                    {liveView ? (previewAngle === null ? '--' : `${previewAngle}°`) : `${previewAngle}° (0–180°)`}
                  </strong>
                  <div className={styles.statLabel}>Physical Pin P0: {output.fwArmed ? `${output.physicalServoDeg}°` : 'Disabled'}</div>
                </div>
              </div>

              {!openBench && servoControl}
            </div>
          </div>

          {canPreview && (
            <details open={manual} onToggle={event => setManualPreview(event.currentTarget.open)}>
              <summary>Manual Testing</summary>
              <div className={styles.controlsRow}>
                {ledPatterns}
                {servoControl}
              </div>
            </details>
          )}
          <div className={styles.physicalBox} hidden={openBench || import.meta.env.VITE_GAME03 === '1'}>
            <div className={styles.actions}>
              <Button
                variant={isArmed ? 'danger' : 'secondary'}
                size="sm"
                onClick={() => void handleTogglePhysicalArm()}
                disabled={!isArmed && (openBench || !isStreamingEmg || calStage !== 'idle')}
              >
                <Shield size={14} />
                {isArmed ? 'Disarm Physical Outputs' : 'Arm Physical Outputs'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void spikerBitOutputAdapter.sendLedPattern(output.virtualLedMask)}
                disabled={openBench || !isConnected || isStopped || (isEmgVariant && !output.physicalPermitted)}
              >
                Send LED to Board
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void spikerBitOutputAdapter.sendServoPosition(servoAngleInput)}
                disabled={openBench || !servoBench || !output.physicalPermitted}
              >
                Move Servo (P0)
              </Button>
            </div>

            <label className={styles.checkboxRow}>
              <input type="checkbox" checked={servoBench} disabled={!output.physicalPermitted}
                onChange={e => { setServoBench(e.target.checked); setDriveServoOnThreshold(false) }} />
              Separate P0 servo bench test only. Leave off during EMG and LED checks.
            </label>
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={driveServoOnThreshold}
                disabled={!servoBench || !output.physicalPermitted}
                onChange={e => setDriveServoOnThreshold(e.target.checked)}
              />
              <span>Map EMG flex threshold to Pin P0 servo ({restServoDeg}° idle / {flexServoDeg}° flex — explicit armed opt-in)</span>
            </label>

            <div className={styles.controlsRow}>
              <label className={styles.sliderLabel}>
                <span>Idle Angle ({restServoDeg}°)</span>
                <input
                  type="range"
                  min="0"
                  max="180"
                  step="5"
                  value={restServoDeg}
                  onChange={e => setRestServoDeg(Number(e.target.value))}
                />
              </label>
              <label className={styles.sliderLabel}>
                <span>Flex Angle ({flexServoDeg}°)</span>
                <input
                  type="range"
                  min="0"
                  max="180"
                  step="5"
                  value={flexServoDeg}
                  onChange={e => setFlexServoDeg(Number(e.target.value))}
                />
              </label>
            </div>

            {output.lastBlockedReason && (
              <div className={styles.calStatus} role="status">{output.lastBlockedReason}</div>
            )}

          </div>
          {!openBench && diag.recentLogs.length > 0 && (
              <ul className={styles.logList} aria-label="Spiker:bit protocol diagnostics log">
                {diag.recentLogs.slice(0, 6).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
        </div>
      </div>

      {/* Dedicated Chrome BLE UART Diagnostics: GATT Enumeration, Packet Visualizer, Bidirectional Test & Troubleshooter */}
      <details>
        <summary>Bluetooth diagnostics and troubleshooting</summary>
        {openBench && <ul className={styles.logList} aria-label="Spiker:bit protocol diagnostics log">
          {diag.recentLogs.slice(0, 6).map((item, idx) => <li key={idx}>{item}</li>)}
        </ul>}
          {!isConnected && (
            <select
              aria-label="BLE discovery filter mode"
              className={styles.selectCompact}
              value={diag.discoveryMode}
              onChange={e => signalRuntime.spikerBit.setDiscoveryMode(e.target.value as BleDiscoveryMode)}
            >
              <option value="microbit">Discovery: BBC micro:bit Name Filter</option>
              <option value="all">Discovery: All BLE UART Devices (Debug)</option>
            </select>
          )}
        <p>Use authenticated firmware for student EMG. Diagnostic builds send counters only. Calibration lasts for this stream.</p>
        <p>Web Bluetooth UART (NL-SB1 v1) for micro:bit V2 and Spiker:bit. P1 reads EMG and P0 controls the servo.</p>
      <div className={styles.diagGrid}>
        <section className={styles.card} aria-label="Chrome BLE GATT Service Enumeration">
          <div className={styles.cardTitleRow}>
            <h3 className={styles.cardTitle}>BLE GATT Services &amp; Discovery Inspector</h3>
            <Badge variant={diag.gattProfile?.hasUartService ? 'connected' : 'disconnected'} size="sm">
              {diag.gattProfile
                ? `${diag.gattProfile.services.length} Services · TX/RX Ready`
                : 'Awaiting Connection'}
            </Badge>
          </div>

          <div className={styles.statsGrid}>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Discovered Name</span>
              <strong className={styles.statValue}>{diag.deviceName ?? 'None'}</strong>
            </div>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Button A Event</span>
              <strong className={styles.statValue}>{diag.lastButtonEvent ?? '—'}</strong>
            </div>
            <div className={styles.statCell}>
              <span className={styles.statLabel}>Diag Counter</span>
              <strong className={styles.statValue}>{diag.lastDiagCounter ?? '—'}</strong>
            </div>
          </div>

          {diag.gattProfile ? (
            <div className={styles.gattList}>
              {diag.gattProfile.services.map(svc => (
                <div key={svc.uuid} className={styles.gattService}>
                  <strong>{svc.label}</strong>
                  <div className={styles.gattUuid}>{svc.uuid}</div>
                  {svc.characteristics.map(ch => (
                    <div key={ch.uuid} className={styles.gattCharRow}>
                      <span>{ch.label}</span>
                      <span className={styles.gattUuid}>[{ch.properties.join(', ') || 'enumerated'}]</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.calStatus}>
              Connect via <strong>Connect Spiker:bit</strong> to enumerate UART (`6e400001-...`), TX Indicate (`0002`), RX Write (`0003`), and optional Device Information services.
            </div>
          )}

          <div className={styles.physicalBox}>
            <h4 className={styles.cardTitle}>Bidirectional UART Communication Test</h4>
            <div className={styles.actions}>
              <Button variant="outline" size="sm" disabled={!isConnected} onClick={() => void handleSendCustomUart(spikerBitCommands.ident())}>
                Query ID (I)
              </Button>
              <Button variant="outline" size="sm" disabled={!isConnected} onClick={() => void handleSendCustomUart(spikerBitCommands.ping('diag'))}>
                Echo Ping (P)
              </Button>
              <Button variant="outline" size="sm" disabled={!isConnected || diag.streaming || isStopped || diag.fwStopped || (!confirmed && saved?.deviceId !== diag.deviceId)} onClick={handleToggleStream}>
                Start 25Hz (S,1)
              </Button>
              <Button variant="outline" size="sm" disabled={!isConnected || !diag.streaming} onClick={handleToggleStream}>
                Stop (S,0)
              </Button>
            </div>
            <div className={styles.commandForm}>
              <input
                type="text"
                aria-label="Custom UART diagnostic command"
                className={styles.commandInput}
                value={uartInput}
                onChange={e => setUartInput(e.target.value)}
                placeholder="e.g. I or P,123"
              />
              <Button
                variant="secondary"
                size="sm"
                disabled={!isConnected}
                onClick={() => void handleSendCustomUart(uartInput)}
              >
                Send UART Line
              </Button>
            </div>
            {uartCmdStatus && <div className={styles.calStatus} role="status">{uartCmdStatus}</div>}
          </div>
        </section>

        <section className={styles.card} aria-label="Incoming BLE Packet Visualizer and Battery Troubleshooter">
          <div className={styles.cardTitleRow}>
            <h3 className={styles.cardTitle}>Incoming Packet Visualizer (Raw RX / TX)</h3>
            <Button variant="ghost" size="sm" onClick={() => signalRuntime.spikerBit.clearPacketLog()}>
              Clear Console
            </Button>
          </div>

          <div className={styles.packetConsole} role="log" aria-label="Live BLE UART packet stream">
            {diag.recentPackets.length === 0 ? (
              <span>Waiting for BLE UART packets (RX indications / TX writes)...</span>
            ) : (
              diag.recentPackets.slice(0, 20).map(pkt => (
                <div key={pkt.id} className={styles.packetRow}>
                  <span className={pkt.direction === 'rx' ? styles.packetRx : styles.packetTx}>
                    {pkt.direction.toUpperCase()}
                  </span>
                  <span className={styles.packetTag}>[{pkt.parsedTag} · {pkt.byteLength}B]</span>
                  <span>{pkt.rawText}</span>
                  <span className={styles.packetTag}>{new Date(pkt.timestamp).toLocaleTimeString()}</span>
                </div>
              ))
            )}
          </div>

          <div className={styles.physicalBox}>
            <h4 className={styles.cardTitle}>Battery Power &amp; Blank-LED Troubleshooting</h4>
            <ul className={styles.troubleshootList}>
              <li>
                <strong>Blank LED matrix on battery:</strong> Confirm micro:bit LEDs face <strong>outward</strong>, reseat edge connector firmly, verify fresh <code>2× AA</code> batteries (weak cells pass power-LED glow but brown out during BLE radio startup), and flash <code>firmware/spikerbit/battery-power-check/</code> first to verify non-BLE battery boot.
              </li>
              <li>
                <strong>Firmware state LEDs:</strong> Flash all 25 LEDs → <code>B</code>/<code>E</code> = Startup OK; pulsing <code>+</code> = BLE Advertising; solid <code>O</code> = Connected Idle; chevron <code>↑</code> = Streaming; diamond flash = Disconnected.
              </li>
              <li>
                <strong>MakeCode &ldquo;Show Data&rdquo; shows nothing over BLE:</strong> Expected — MakeCode Show Data reads USB serial only. Use this Chrome Web Bluetooth console after unplugging USB.
              </li>
              <li>
                <strong>Windows pairing fails after reflashing:</strong> Remove the old micro:bit entry under Windows <em>Settings → Bluetooth &amp; devices</em>, hold <strong>A + B + Reset</strong> for Pairing Mode, switch discovery filter if needed, and retry.
              </li>
            </ul>
          </div>
        </section>
      </div>
      </details>
    </section>
  )
}
