import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import {
  Brain,
  Zap,
  Cpu,
  Bot,
  Info,
  ArrowLeft,
  ChevronRight,
  Settings,
} from 'lucide-react'
import ui from '@/common/components/Launch.module.css'
import { Button } from '@/common/components/Button'
import { Modal } from '@/common/components/Modal'
import { useProject } from '@/app/providers/ProjectContext'
import { spikerBitOutputAdapter } from '@/services/devices/SpikerBitOutputAdapter'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { SpikerBitPanel } from './components/SpikerBitPanel'
import { BrainBitPanel } from './components/BrainBitPanel'
import styles from './DevicesPage.module.css'

interface DeviceEntry {
  id: string
  name: string
  category: 'input' | 'output'
  description: string
  label: string
  note?: string
  icon: React.ComponentType<{ size?: number }>
  connectionType?: string
  specs?: string[]
  setupSteps: string[]
  troubleshooting: string[]
}

const devices: DeviceEntry[] = [
  {
    id: 'brainbit',
    name: 'BrainBit',
    label: 'Brain activity',
    category: 'input',
    description: 'BrainBit Headband Pro measures 8-channel electrical EEG activity at the scalp via direct Web Bluetooth.',
    icon: Brain,
    connectionType: 'Direct Web Bluetooth (`@neurosdk2/websdk@1.0.1`, Windows Chrome)',
    specs: ['8 EEG channels (O2..Fp1)', '250 Hz', 'Dry contact impedance & local Welch bands'],
    note: 'Direct browser acquisition keeps raw EEG in local volatile memory only. No unvalidated attention or relaxation scores are shown.',
    setupSteps: [
      'Use Google Chrome on Windows (HTTPS or localhost) with Bluetooth enabled.',
      'Power on the BrainBit Headband Pro matching your Station sticker.',
      'Check dry-electrode contact resistance and waveform quality indicators before interpreting bands.',
    ],
    troubleshooting: [
      'If not visible in Chrome Bluetooth picker, ensure no other tab owns the headset.',
      'Seat all eight scalp/forehead contacts cleanly if channels report Open (>4 MΩ) or flatline.',
    ],
  },
  {
    id: 'spikerbit',
    name: 'Spiker:bit',
    label: 'Muscle activity',
    category: 'input',
    description: 'micro:bit V2 biosignal interface capturing EMG muscle power envelope via AnalogPin P1, powered by 2× AA batteries.',
    icon: Zap,
    connectionType: 'Direct Web Bluetooth UART (`NL-SB1`, No BlueBird)',
    specs: ['1 analog channel (P1)', '25 Hz BLE envelope (`raw: null`)', '2× AA battery powered', 'Optional P0 servo'],
    note: 'Battery-powered only while electrodes are attached to students (schematic has no galvanic isolation — unplug USB/mains). Stock pxt-spikerbit emits envelope only, not raw EMG.',
    setupSteps: [
      'Flash `firmware/spikerbit/ble-diagnostic` (bench test) or `firmware/spikerbit/emg-streaming` onto micro:bit V2 via MakeCode while disconnected from skin.',
      'Insert micro:bit V2 into Spiker:bit edge connector and power strictly from 2× AA batteries (`SW3` ON; unplug USB).',
      'Use Connect Spiker:bit or Reconnect with an existing bond. For first-time authenticated EMG pairing, hold A + B, tap Reset and pair in Windows using the board PIN. Reset once for normal operation.',
    ],
    troubleshooting: [
      'If Chrome rejects pairing after flashing new firmware, remove the cached micro:bit device in Windows Bluetooth Settings and re-pair.',
      'p9/LED Matrix conflict only affects micro:bit V1 boards; micro:bit V2 keeps P0/P1/P8/P9 independent of the display.',
      'Spiker:bit exposes musclePowerSignal() envelope (0..1023), NOT raw EMG waveform samples.',
    ],
  },
  {
    id: 'hummingbird',
    name: 'Hummingbird',
    label: 'Robotics kit',
    category: 'output',
    description: 'BirdBrain robotics controller for LEDs, servos, and sensors.',
    icon: Cpu,
    connectionType: 'BlueBird Connector (127.0.0.1:30061)',
    specs: ['LEDs', 'Position & rotation servos', 'Sensors'],
    setupSteps: [
      'Launch BirdBrain BlueBird Connector on the classroom Windows laptop.',
      'Pair the Hummingbird matching your Station ID sticker.',
      'Manual arming will be required before servo motion.',
    ],
    troubleshooting: [
      'Verify BlueBird Connector is listening on http://127.0.0.1:30061/hummingbird.',
      'Check Chrome local network permission prompts when running from HTTPS.',
    ],
  },
  {
    id: 'finch',
    name: 'Finch',
    label: 'Programmable robot',
    category: 'output',
    description: 'Programmable classroom robot with RGB beak, tail LEDs, micro:bit display, and wheels.',
    icon: Bot,
    connectionType: 'BlueBird Connector (127.0.0.1:30061)',
    specs: ['RGB beak', 'Wheel motors', 'Station Identify blink'],
    setupSteps: [
      'Match your laptop Station sticker to the Finch Bluetooth sticker.',
      'Connect in BlueBird Connector as Slot A, B, or C.',
      'Run Identify Finch (flashes purple + prints Station ID) before wheel movement.',
    ],
    troubleshooting: [
      'If the wrong Finch flashes during Identify, disconnect in BlueBird and pick the matching Bluetooth sticker.',
      'Software/Bluetooth STOP cannot guarantee physical stopping after communication loss.',
    ],
  },
]

interface DeviceProps {
  simulation: (mode: 'eeg' | 'emg') => React.ReactNode
}

export default function DevicesPage({ simulation }: DeviceProps) {
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const { setActiveSignalSource } = useProject()
  const selected = devices.find(d => d.category === 'input' && d.id === params.get('device'))
    ?? (location.hash === '#station-connect' ? devices.find(d => d.id === 'spikerbit') : undefined)
  const [simulationId, setSimulationId] = useState<string | null>(null)
  const simulating = !!selected && selected.id === simulationId
  const mode = selected?.id === 'brainbit' ? 'eeg' : 'emg'
  const spikerDiag = useSyncExternalStore(
    signalRuntime.spikerBit.subscribeDiagnostics,
    signalRuntime.spikerBit.getDiagnostics,
  )
  const brainbitDiag = useSyncExternalStore(
    signalRuntime.brainBit.subscribeDiagnostics,
    signalRuntime.brainBit.getDiagnostics,
  )
  const spikerOutput = useSyncExternalStore(
    spikerBitOutputAdapter.subscribe,
    spikerBitOutputAdapter.getState,
  )
  const [stationOpen, setStationOpen] = useState(false)
  const [safetyOpen, setSafetyOpen] = useState(false)
  const [inspectDevice, setInspectDevice] = useState<DeviceEntry | null>(null)
  const [station, setStation] = useState(() => diagnosticsService.getStationConfig())

  const connected = spikerDiag.connectionState === 'connected'
  const brainbitConnected = brainbitDiag.connectionState === 'connected'
  const liveSpiker = selected?.id === 'spikerbit' && !simulating
  const liveBrainBit = selected?.id === 'brainbit' && !simulating
  useEffect(() => {
    if (!liveSpiker && !liveBrainBit) return
    const picker = document.querySelector<HTMLButtonElement>(
      liveSpiker ? '#station-picker:enabled' : '#brainbit-picker:enabled',
    )
    const help = document.getElementById('bluetooth-unavailable')
    ;(picker ?? help ?? document.getElementById(liveSpiker ? 'station-connect' : 'brainbit-connect'))?.focus({
      preventScroll: true,
    })
  }, [liveSpiker, liveBrainBit])

  function chooseSimulation() {
    if (!selected || simulating || spikerOutput.physicalPermitted || spikerDiag.fwArmed) return
    if (signalRuntime.playback) signalRuntime.exitPlayback()
    setActiveSignalSource(mode === 'eeg' ? 'synthetic-eeg' : 'synthetic-emg')
    if (mode === 'eeg') signalRuntime.setEegSource('synthetic')
    else signalRuntime.setEmgSource('synthetic')
    setSimulationId(selected.id)
  }

  function handleStationChange(field: 'stationId' | 'finchLabel' | 'bluetoothSticker', value: string) {
    const next = { ...station, [field]: value }
    setStation(next)
    diagnosticsService.saveStationConfig(next)
  }

  function renderDevice(device: DeviceEntry) {
    const Icon = device.icon
    const isInputLive = device.id === 'spikerbit' || device.id === 'brainbit'
    const isConnected = device.id === 'spikerbit' ? connected : brainbitConnected
    return (
      <button key={device.id} className={`${ui.card} ${styles.device}`} onClick={() => {
        if (device.category === 'output') return setInspectDevice(device)
        setSimulationId(null)
        setParams({ device: device.id })
      }}>
        <span className={ui.icon}><Icon size={27} aria-hidden="true" /></span>
        <span className={styles.meta}><strong>{device.name}</strong>{device.label}</span>
        <span className={styles.status}>
          {isInputLive ? (isConnected ? 'Connected' : 'Not connected') : 'Coming soon'}
        </span>
        <ChevronRight size={19} aria-hidden="true" />
      </button>
    )
  }

  const armed = spikerOutput.physicalPermitted || spikerDiag.fwArmed
  return (
    <div className={ui.page} key={selected?.id ?? 'catalog'}>
      <div className={ui.top}>
        {selected ? (
          <button className={styles.back} onClick={() => { setSimulationId(null); setParams({}) }}>
            <ArrowLeft size={17} /> Devices
          </button>
        ) : <h1>Devices</h1>}
        <div className={ui.actions}>
          <Button variant="secondary" onClick={() => setStationOpen(true)}>
            <Settings size={16} /> Station settings
          </Button>
          <Button variant="secondary" onClick={() => setSafetyOpen(true)}>
            <Info size={16} /> Safety
          </Button>
        </div>
      </div>
      {connected && !liveSpiker && <div className={styles.safetyBanner} role="note">
        <strong>Spiker:bit connected.</strong> Use 2x AA batteries only. Unplug USB before attaching electrodes.
      </div>}
      {brainbitConnected && !liveBrainBit && <div className={styles.safetyBanner} role="note">
        <strong>BrainBit connected.</strong> Local in-memory EEG stream ready ({brainbitDiag.batteryLevel ?? '?'}% battery).
      </div>}
      {armed && <div role="alert" className={styles.safetyBanner}>Spiker:bit outputs armed. Disarm before switching to simulation.</div>}
      {!selected ? (
        <>
          <h2>Input devices</h2>
          <div className={styles.grid}>{devices.filter(d => d.category === 'input').map(renderDevice)}</div>
          <h2>Output devices</h2>
          <div className={styles.grid}>{devices.filter(d => d.category === 'output').map(renderDevice)}</div>
        </>
      ) : (
        <>
          <div className={styles.workspace}>
            <h1>{selected.name}</h1>
            <div role="group" aria-label="Device mode" className={styles.modes}>
              <button aria-pressed={!simulating} onClick={() => setSimulationId(null)}>Live device</button>
              <button aria-pressed={simulating} disabled={armed} onClick={chooseSimulation}>Simulation</button>
            </div>
            <button className={styles.back} onClick={() => setInspectDevice(selected)}>Setup and details</button>
          </div>
          {simulating ? <div className={styles.lab}>{simulation(mode)}</div> : liveSpiker ? (
            <SpikerBitPanel />
          ) : liveBrainBit ? (
            <BrainBitPanel />
          ) : (
            <section className={styles.upcoming}>
              <Brain size={36} />
              <h2>Live device workspace unavailable</h2>
              <p>Choose Simulation to explore synthetic signals.</p>
            </section>
          )}
        </>
      )}

      <Modal open={stationOpen} onClose={() => setStationOpen(false)} title="Station settings" size="md">
      <section className={styles.stationBar} aria-label="Classroom station identification">
        <div className={styles.stationInfo}>
          <strong>Station Identification (Local)</strong>
          <span>Match sticker labels on your laptop and classroom hardware before pairing.</span>
        </div>
        <div className={styles.stationFields}>
          <label>
            Station
            <input
              value={station.stationId}
              onChange={e => handleStationChange('stationId', e.target.value)}
              placeholder="1"
            />
          </label>
          <label>
            Device Label
            <input
              value={station.finchLabel}
              onChange={e => handleStationChange('finchLabel', e.target.value)}
              placeholder="FINCH 01"
            />
          </label>
          <label>
            Bluetooth Code
            <input
              value={station.bluetoothSticker}
              onChange={e => handleStationChange('bluetoothSticker', e.target.value)}
              placeholder="ABC#FN7K29P"
            />
          </label>
        </div>
      </section>

      </Modal>
      <Modal open={safetyOpen} onClose={() => setSafetyOpen(false)} title="Device safety" size="md">
        <div className={styles.setupModalBody}>
          <p>Physical outputs start off. You must arm them manually, including after reconnecting.</p>
          <p>Bluetooth delays or a lost connection can prevent STOP from reaching a device.</p>
          <strong>Use batteries only with skin electrodes. Unplug USB first.</strong>
        </div>
      </Modal>

      <Modal
        open={inspectDevice !== null}
        onClose={() => setInspectDevice(null)}
        title={inspectDevice ? `${inspectDevice.name} — Setup & Troubleshooting` : ''}
        size="md"
      >
        {inspectDevice && (
          <div className={styles.setupModalBody}>
            {inspectDevice.note && <div className={styles.safetyBanner}>{inspectDevice.note}</div>}
            <p>{inspectDevice.description}</p>
            {inspectDevice.category === 'output' && <strong>Control in Code Studio is coming soon.</strong>}
            <p>{[inspectDevice.connectionType, ...(inspectDevice.specs ?? [])].filter(Boolean).join(' / ')}</p>
            <div className={styles.setupModalSection}>
              <h3>Setup Instructions</h3>
              <ol>
                {inspectDevice.setupSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
            <div className={styles.setupModalSection}>
              <h3>Troubleshooting</h3>
              <ul>
                {inspectDevice.troubleshooting.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
            <div className={styles.setupModalFooter}>
              <Button variant="primary" size="sm" onClick={() => setInspectDevice(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
