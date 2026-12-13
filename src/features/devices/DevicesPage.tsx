import { useEffect, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Brain,
  Zap,
  Cpu,
  Bot,
  Wifi,
  Info,
  ArrowRight,
  ChevronRight,
  Layers,
  Hand,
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
import styles from './DevicesPage.module.css'

interface DeviceEntry {
  id: string
  name: string
  category: 'input' | 'output'
  description: string
  status: 'simulated' | 'connected' | 'disconnected' | 'planned'
  phase?: string
  note?: string
  icon: React.ComponentType<{ size?: number }>
  connectionType?: string
  specs?: string[]
  setupSteps: string[]
  troubleshooting: string[]
}

const INPUT_DEVICES: DeviceEntry[] = [
  {
    id: 'synthetic-eeg',
    name: 'Synthetic EEG',
    category: 'input',
    description: 'Mathematically generated 8-channel EEG preview data for classroom exploration without hardware.',
    status: 'simulated',
    icon: Brain,
    specs: ['8 channels', '250 Hz', 'No hardware required'],
    setupSteps: [
      'Select Synthetic EEG in Signal Lab or Code Studio.',
      'Adjust alpha emphasis in Signal Lab to observe frequency band changes.',
    ],
    troubleshooting: [
      'If waveforms appear paused, click Start Preview in the Signal Lab toolbar.',
    ],
  },
  {
    id: 'synthetic-emg',
    name: 'Synthetic EMG',
    category: 'input',
    description: 'Mathematically generated single-channel EMG preview burst data.',
    status: 'simulated',
    icon: Zap,
    specs: ['1 channel', '250–500 Hz preview', 'No hardware required'],
    setupSteps: [
      'Select Synthetic EMG in Signal Lab or Code Studio.',
      'Use Simulated Muscle RMS slider in Code Studio to preview normalized activation and threshold events.',
    ],
    troubleshooting: [
      'Synthetic EMG is preview data only and never replaces battery-isolated sensor safety checks.',
    ],
  },
  {
    id: 'brainbit',
    name: 'BrainBit Headband Pro',
    category: 'input',
    description: '8-channel EEG headband with Web Bluetooth SDK support, real-time raw EEG streaming, and precalculated frequency bands (3 classroom units shipped).',
    status: 'disconnected',
    phase: 'Phase 5',
    icon: Brain,
    connectionType: 'Web Bluetooth (Windows Chrome)',
    specs: ['8 EEG channels', '250 Hz', 'Experimental focus/relaxation indices'],
    note: 'Vendor focus and relaxation metrics are experimental derived indices, not medical measures.',
    setupSteps: [
      'Use Google Chrome on Windows (HTTPS or localhost) with Bluetooth enabled.',
      'Power on the BrainBit Headband Pro matching your Station sticker.',
      'Check electrode contact resistance once connected in Phase 5.',
    ],
    troubleshooting: [
      'If not visible in Chrome Bluetooth picker, ensure no other tab owns the headset.',
      'Moisten contact pads slightly if impedance remains high (Phase 5 check).',
    ],
  },
  {
    id: 'spikerbit',
    name: 'Backyard Brains Spiker:bit',
    category: 'input',
    description: 'micro:bit V2 biosignal interface capturing EMG muscle power envelope via AnalogPin P1, powered by 2× AA batteries.',
    status: 'disconnected',
    phase: 'EMG-01',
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
]

const OUTPUT_DEVICES: DeviceEntry[] = [
  {
    id: 'virtual-led',
    name: 'Virtual Devices',
    category: 'output',
    description: 'On-screen simulated outputs including Virtual LED (Phase 1), Virtual Servo (Phase 3), and 3D hand (Phase 8A).',
    status: 'simulated',
    icon: Layers,
    specs: ['Virtual LED', 'Virtual Servo (Phase 3)', '3D hand (Phase 8A)'],
    setupSteps: [
      'Select Virtual LED in Simulator or Code Studio.',
      'Physical outputs remain disabled so students can iterate safely.',
    ],
    troubleshooting: [
      'If Virtual LED stays dark, check if the global Emergency STOP latch is active in the header.',
    ],
  },
  {
    id: 'spikerbit-servo',
    name: 'Spiker:bit Onboard Servo (P0)',
    category: 'output',
    description: 'Onboard 3-pin +5V servo header (micro:bit Pin P0) on the Backyard Brains Spiker:bit board.',
    status: 'disconnected',
    phase: 'Phase 6',
    icon: Settings,
    connectionType: 'Direct micro:bit BLE (No BlueBird)',
    specs: ['Pin P0 (+5V boost)', '0°–180° control', 'Manual arming required'],
    note: 'Keep Spiker:bit strictly battery-powered (2× AA) whenever body electrodes are connected; do not attach mains-powered actuators.',
    setupSteps: [
      'Connect standard 3-pin hobby servo to Spiker:bit SERVO header J1 (GND / +5V / P0).',
      'Pair via SpikerBitProvider in Phase 6 and manually arm outputs before servo movement.',
    ],
    troubleshooting: [
      'Servo power comes from onboard 5V boost converter driven by 2× AA batteries — replace batteries if brownouts occur.',
    ],
  },
  {
    id: 'hummingbird',
    name: 'Hummingbird Bit',
    category: 'output',
    description: 'BirdBrain robotics controller for LEDs, servos, and sensors.',
    status: 'disconnected',
    phase: 'Phase 4',
    icon: Cpu,
    connectionType: 'BlueBird Connector (127.0.0.1:30061)',
    specs: ['LEDs', 'Position & rotation servos', 'Sensors'],
    setupSteps: [
      'Launch BirdBrain BlueBird Connector on the classroom Windows laptop.',
      'Pair the Hummingbird matching your Station ID sticker.',
      'Manual arming will be required in Phase 4 before servo motion.',
    ],
    troubleshooting: [
      'Verify BlueBird Connector is listening on http://127.0.0.1:30061/hummingbird.',
      'Check Chrome local network permission prompts when running from HTTPS.',
    ],
  },
  {
    id: 'microbit',
    name: 'micro:bit V2',
    category: 'output',
    description: 'Educational microcontroller (V2 with nRF52833 BLE) supporting 5×5 LED matrix, speaker, sensors, and Bluetooth.',
    status: 'disconnected',
    phase: 'Phase 4',
    icon: Cpu,
    connectionType: 'Web Bluetooth',
    specs: ['5×5 LED matrix', 'Bluetooth 5.0 (nRF52833)', 'Onboard sensors'],
    setupSteps: [
      'Flash the classroom micro:bit V2 Bluetooth firmware (Phase 4 guide).',
      'Connect via Chrome Web Bluetooth picker.',
    ],
    troubleshooting: [
      'Re-pair in Windows Bluetooth settings if GATT services fail to enumerate.',
      'micro:bit V2 (128 KB RAM) is required for concurrent BLE workflows.',
    ],
  },
  {
    id: 'finch',
    name: 'Finch 2',
    category: 'output',
    description: 'Programmable classroom robot with RGB beak, tail LEDs, micro:bit display, and wheels.',
    status: 'disconnected',
    phase: 'Phase 4',
    icon: Bot,
    connectionType: 'BlueBird Connector (127.0.0.1:30061)',
    specs: ['RGB beak', 'Wheel motors', 'Station Identify blink'],
    setupSteps: [
      'Match your laptop Station sticker to the Finch Bluetooth sticker.',
      'Connect in BlueBird Connector as Slot A, B, or C.',
      'In Phase 4, run Identify Finch (flashes purple + prints Station ID) before wheel movement.',
    ],
    troubleshooting: [
      'If the wrong Finch flashes during Identify, disconnect in BlueBird and pick the matching Bluetooth sticker.',
      'Software/Bluetooth STOP cannot guarantee physical stopping after communication loss.',
    ],
  },
  {
    id: 'esp32',
    name: 'ESP32',
    category: 'output',
    description: 'Wi-Fi and Bluetooth microcontroller for custom classroom hardware extensions.',
    status: 'planned',
    phase: 'Phase TBD',
    icon: Wifi,
    connectionType: 'Wi-Fi / BLE',
    setupSteps: ['Planned for future phase after core BirdBrain, micro:bit, and Spiker:bit adapters.'],
    troubleshooting: ['Not yet implemented in Phase 1.'],
  },
  {
    id: 'aihand',
    name: 'Hiwonder AiHand',
    category: 'output',
    description: 'Physical robotic prosthetic hand with individual articulated finger control.',
    status: 'planned',
    phase: 'Phase 12',
    icon: Hand,
    connectionType: 'Serial / USB',
    note: 'Physical AiHand integration is intentionally the final milestone. The 3D simulator (Phase 8A) must be validated first.',
    setupSteps: [
      'Complete Phase 8A 3D NeuroProsthetics simulator validation first.',
      'Physical AiHand adapter ships in Phase 12.',
    ],
    troubleshooting: ['Physical hardware not connected or supported in Phase 1.'],
  },
]

export default function DevicesPage() {
  const navigate = useNavigate()
  const { setActiveSignalSource, setActiveOutputDevice } = useProject()
  const spikerDiag = useSyncExternalStore(
    signalRuntime.spikerBit.subscribeDiagnostics,
    signalRuntime.spikerBit.getDiagnostics,
  )
  const spikerOutput = useSyncExternalStore(
    spikerBitOutputAdapter.subscribe,
    spikerBitOutputAdapter.getState,
  )
  const [stationOpen, setStationOpen] = useState(false)
  const [safetyOpen, setSafetyOpen] = useState(false)
  const [inspectDevice, setInspectDevice] = useState<DeviceEntry | null>(null)
  const [station, setStation] = useState(() => diagnosticsService.getStationConfig())

  function handleUseSimulated(device: DeviceEntry) {
    if (device.id === 'synthetic-eeg') setActiveSignalSource('synthetic-eeg')
    if (device.id === 'synthetic-emg') setActiveSignalSource('synthetic-emg')
    if (device.id === 'virtual-led') setActiveOutputDevice('virtual-led')
    navigate('/code-studio')
  }

  const [showBoard, setShowBoard] = useState(false)
  const connected = spikerDiag.connectionState === 'connected'
  const showPanel = showBoard || connected || spikerOutput.physicalPermitted
  useEffect(() => {
    if (!showBoard) return
    const panel = document.getElementById('station-connect')
    const picker = document.querySelector<HTMLButtonElement>('#station-picker:enabled')
    const help = document.getElementById('bluetooth-unavailable')
    panel?.scrollIntoView({ block: 'center' })
    ;(picker ?? help ?? panel)?.focus()
  }, [showBoard])

  function handleStationChange(field: 'stationId' | 'finchLabel' | 'bluetoothSticker', value: string) {
    const next = { ...station, [field]: value }
    setStation(next)
    diagnosticsService.saveStationConfig(next)
  }

  function renderDevice(device: DeviceEntry) {
    const simulated = device.status === 'simulated'
    const setup = () => setInspectDevice(device)
    const Icon = device.icon
    const label = labels[device.id]
    const board = device.id === 'spikerbit'
    const online = connected && (board || (device.id === 'spikerbit-servo' && spikerOutput.physicalPermitted))
    const primary = board || simulated
    const action = board ? (connected ? 'Disconnect Spiker:bit' : 'Open connection wizard') : null
    const selectBoard = () => {
      if (connected) return void signalRuntime.spikerBit.disconnect()
      if (showBoard) {
        const picker = document.querySelector<HTMLButtonElement>('#station-picker:enabled')
        ;(picker ?? document.getElementById('bluetooth-unavailable'))?.focus()
      }
      setShowBoard(true)
    }
    return (
      <article aria-label={device.name} className={`${ui.card} ${styles.device}`} key={device.id}>
        <div className={styles.row}>
          <span className={ui.icon}><Icon size={21} /></span>
          <div>
            <h3>{device.name}</h3>
            <p>{label}</p>
          </div>
          {primary && (
            <button className={styles.info} aria-label={'Setup for ' + device.name} onClick={setup}>
              <Info size={17} />
            </button>
          )}
        </div>
        <div className={styles.footer}>
          <span className={online ? styles.online : simulated ? styles.virtual : undefined}>
            {online ? 'Connected' : simulated ? 'Simulated' : device.status === 'planned' ? 'Planned' : 'Not connected'}
          </span>
          <button className={primary ? styles.use : styles.details}
            onClick={simulated ? () => handleUseSimulated(device) : board ? selectBoard : setup}>
            {action ?? (simulated ? 'Use in Code Studio' : 'Details')}
            {primary ? <ArrowRight size={14} /> : <ChevronRight size={15} />}
          </button>
        </div>
      </article>
    )
  }

  return (
    <div className={ui.page}>
      <div className={ui.top}>
        <div>
          <h1>Devices</h1>
          <p>Try a simulation or explore classroom equipment.</p>
        </div>
        <div className={ui.actions}>
          <Button variant="secondary" onClick={() => setStationOpen(true)}>
            <Settings size={16} /> Station settings
          </Button>
          <Button variant="secondary" onClick={() => setSafetyOpen(true)}>
            <Info size={16} /> Safety
          </Button>
        </div>
      </div>

      <h2>Ready to use</h2>
      <div className={styles.grid}>
        {[...INPUT_DEVICES, ...OUTPUT_DEVICES].filter(d => d.status === 'simulated').map(renderDevice)}
      </div>

      <h2>Classroom devices</h2>
      <div className={styles.grid}>
        {INPUT_DEVICES.filter(d => d.status !== 'simulated').map(renderDevice)}
        {OUTPUT_DEVICES.filter(d => d.status !== 'simulated').map(renderDevice)}
      </div>

      <div hidden={!showPanel} className={styles.board}>
        {!connected && <button className={styles.details} onClick={() => setShowBoard(false)}>Close connection wizard</button>}
        <SpikerBitPanel />
      </div>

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
            <p>{[inspectDevice.phase, inspectDevice.connectionType, ...(inspectDevice.specs ?? [])].filter(Boolean).join(' / ')}</p>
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

const labels: Record<string, string> = {
  'synthetic-eeg': 'Brain waves',
  'synthetic-emg': 'Muscle activity',
  'virtual-led': 'On-screen outputs',
  brainbit: 'Brain wave sensor',
  spikerbit: 'Muscle sensor',
  'spikerbit-servo': 'Servo motor',
  hummingbird: 'Robotics controller',
  microbit: 'Programmable board',
  finch: 'Robot',
  esp32: 'Wireless controller',
  aihand: 'Robotic hand',
}
