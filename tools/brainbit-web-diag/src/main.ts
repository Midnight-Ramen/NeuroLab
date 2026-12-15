import './styles.css'
import {
  BRAINBIT2_CHANNEL_ORDER,
  BrainBitDiagnosticSession,
  ensurePromiseTryPolyfill,
  formatResistanceOhms,
} from './brainbitSession'
import { drawEightChannelWaveforms } from './waveformCanvas'

ensurePromiseTryPolyfill()

const session = new BrainBitDiagnosticSession()

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const btnConnect = el<HTMLButtonElement>('btn-connect')
const btnDisconnect = el<HTMLButtonElement>('btn-disconnect')
const btnStartEeg = el<HTMLButtonElement>('btn-start-eeg')
const btnStopEeg = el<HTMLButtonElement>('btn-stop-eeg')
const btnStartResist = el<HTMLButtonElement>('btn-start-resist')
const btnStopResist = el<HTMLButtonElement>('btn-stop-resist')
const selectScale = el<HTMLSelectElement>('select-scale')
const chkDetrend = el<HTMLInputElement>('chk-detrend')
const canvas = el<HTMLCanvasElement>('eeg-canvas')
const resistGrid = el<HTMLDivElement>('resist-grid')
const eventLog = el<HTMLUListElement>('event-log')

const logs: string[] = []
session.onLog(entry => {
  logs.unshift(entry)
  if (logs.length > 40) logs.pop()
  eventLog.innerHTML = ''
  for (const item of logs) {
    const li = document.createElement('li')
    li.textContent = item
    eventLog.appendChild(li)
  }
})

function render(): void {
  const s = session.getSnapshot()
  const connected = s.mode !== 'disconnected'
  const btSupported = typeof navigator !== 'undefined' && 'bluetooth' in navigator

  btnConnect.disabled = !btSupported || connected
  btnDisconnect.disabled = !connected
  btnStartEeg.disabled = !connected || s.mode === 'signal'
  btnStopEeg.disabled = s.mode !== 'signal'
  btnStartResist.disabled = !connected || s.mode === 'resist'
  btnStopResist.disabled = s.mode !== 'resist'

  el('meta-state').textContent = !btSupported ? 'Web Bluetooth unavailable' : s.connectionState
  el('meta-name').textContent = connected ? `${s.deviceName} (${s.deviceType})` : '—'
  el('meta-id').textContent = s.deviceId
  el('meta-fw').textContent = s.firmwareVersion
  el('meta-battery').textContent = s.batteryLevel !== null ? `${s.batteryLevel}%` : '—'
  el('meta-mode').textContent = s.sensorMode
  el('meta-channels').textContent = s.channelNames.join(', ')
  el('meta-teardown').textContent = s.teardownStatus

  el('stat-configured-hz').textContent = `${s.configuredHz} Hz`
  el('stat-measured-hz').textContent = `${s.measuredHz.toFixed(1)} Hz`
  el('stat-freshness').textContent =
    s.mode === 'signal' ? (s.isFresh ? 'Fresh (<=750 ms)' : 'Stale / waiting') : s.mode === 'resist' ? 'Resistance mode' : 'Idle'
  el('stat-samples').textContent = String(s.totalSamples)
  el('stat-callbacks').textContent = String(s.signalCallbacks)
  el('stat-gaps').textContent = String(s.sequenceGaps)
  el('stat-nonfinite').textContent = String(s.nonFiniteCount)
  el('stat-packnum').textContent = s.lastPackNum !== null ? String(s.lastPackNum) : '—'

  resistGrid.innerHTML = ''
  BRAINBIT2_CHANNEL_ORDER.forEach((name, idx) => {
    const ohms = s.latestResistOhms[idx] ?? null
    const formatted = formatResistanceOhms(ohms)
    const cell = document.createElement('div')
    cell.className = 'resist-cell'
    cell.dataset.tone = formatted.tone
    const chLabel = document.createElement('div')
    chLabel.className = 'resist-name'
    chLabel.textContent = `${idx}: ${name}`
    const chVal = document.createElement('div')
    chVal.className = 'resist-val'
    chVal.textContent = formatted.text
    cell.append(chLabel, chVal)
    resistGrid.appendChild(cell)
  })
}

session.subscribe(render)
render()

btnConnect.addEventListener('click', () => {
  void session.connect().catch(() => undefined)
})
btnDisconnect.addEventListener('click', () => {
  void session.disconnect('Manual Disconnect button').catch(() => undefined)
})
btnStartEeg.addEventListener('click', () => {
  void session.startEeg().catch(err => {
    alert(err instanceof Error ? err.message : String(err))
  })
})
btnStopEeg.addEventListener('click', () => {
  void session.stopEeg().catch(() => undefined)
})
btnStartResist.addEventListener('click', () => {
  void session.startResist().catch(err => {
    alert(err instanceof Error ? err.message : String(err))
  })
})
btnStopResist.addEventListener('click', () => {
  void session.stopResist().catch(() => undefined)
})

window.addEventListener('pagehide', () => {
  void session.disconnect('Tab pagehide teardown')
})

function paintLoop(): void {
  const scale = Number(selectScale.value) || 150
  drawEightChannelWaveforms(canvas, session.getChannelSlices(500), scale, chkDetrend.checked)
  requestAnimationFrame(paintLoop)
}
requestAnimationFrame(paintLoop)
