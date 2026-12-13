import { useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Brain,
  Zap,
  Cpu,
  Bot,
  Wifi,
  WifiOff,
  Info,
  AlertTriangle,
  Usb,
  Layers,
  Hand,
  Bluetooth,
  Wrench,
  Settings,
} from 'lucide-react'
import { Badge } from '@/common/components/Badge'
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
  const [inspectDevice, setInspectDevice] = useState<DeviceEntry | null>(null)
  const [station, setStation] = useState(() => diagnosticsService.getStationConfig())

  function handleUseSimulated(device: DeviceEntry) {
    if (device.id === 'synthetic-eeg') setActiveSignalSource('synthetic-eeg')
    if (device.id === 'synthetic-emg') setActiveSignalSource('synthetic-emg')
    if (device.id === 'virtual-led') setActiveOutputDevice('virtual-led')
    navigate('/code-studio')
  }

  async function handleSpikerBitAction() {
    if (spikerDiag.connectionState === 'connected') {
      await signalRuntime.spikerBit.disconnect()
      return
    }
    setActiveSignalSource('spikerbit')
    const panel = document.getElementById('station-connect')
    panel?.scrollIntoView({ block: 'center' })
    const picker = document.querySelector<HTMLButtonElement>('#station-picker:enabled')
    const help = document.getElementById('bluetooth-unavailable')
    ;(picker ?? help ?? panel)?.focus()
  }

  function handleStationChange(field: 'stationId' | 'finchLabel' | 'bluetoothSticker', value: string) {
    const next = { ...station, [field]: value }
    setStation(next)
    diagnosticsService.saveStationConfig(next)
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Devices</h1>
        <p className={styles.pageSubtitle}>
          Manage input signal sources and output devices. Physical hardware connection starts in Phase 4.
        </p>
      </div>

      <div className={styles.safetyBanner}>
        <Info size={15} />
        <div>
          <strong>Safety &amp; Control Notice:</strong> Physical outputs are disabled by default and
          require explicit manual arming in Phase 4+. Software STOP and Bluetooth STOP do{' '}
          <em>not</em> guarantee physical stopping after communication loss or packet delay.
          Connection recovery never automatically rearms physical movement.
        </div>
      </div>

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

      <div className={styles.sections}>
        <section>
          <h2 className={styles.sectionTitle}>
            <Brain size={16} />
            Input Devices
          </h2>
          <div className={styles.deviceGrid}>
            {INPUT_DEVICES.map(d => {
              const liveStatus =
                d.id === 'spikerbit' && spikerDiag.connectionState === 'connected' ? 'connected' : d.status
              return (
                <DeviceCard
                  key={d.id}
                  device={{ ...d, status: liveStatus }}
                  onSetup={() => setInspectDevice(d)}
                  onUseSimulated={() => handleUseSimulated(d)}
                  onConnect={d.id === 'spikerbit' ? () => void handleSpikerBitAction() : undefined}
                  connectLabel={
                    d.id === 'spikerbit'
                      ? spikerDiag.connectionState === 'connected'
                        ? 'Disconnect Spiker:bit'
                        : 'Open connection wizard'
                      : undefined
                  }
                />
              )
            })}
          </div>
        </section>

        <SpikerBitPanel />

        <section>
          <h2 className={styles.sectionTitle}>
            <Usb size={16} />
            Output Devices
          </h2>
          <div className={styles.deviceGrid}>
            {OUTPUT_DEVICES.map(d => {
              const liveStatus =
                d.id === 'spikerbit-servo' && spikerDiag.connectionState === 'connected' && spikerOutput.physicalPermitted
                  ? 'connected'
                  : d.status
              return (
                <DeviceCard
                  key={d.id}
                  device={{ ...d, status: liveStatus }}
                  onSetup={() => setInspectDevice(d)}
                  onUseSimulated={() => handleUseSimulated(d)}
                />
              )
            })}
          </div>
        </section>
      </div>

      <Modal
        open={inspectDevice !== null}
        onClose={() => setInspectDevice(null)}
        title={inspectDevice ? `${inspectDevice.name} — Setup & Troubleshooting` : ''}
        size="md"
      >
        {inspectDevice && (
          <div className={styles.setupModalBody}>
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

function DeviceCard({
  device,
  onSetup,
  onUseSimulated,
  onConnect,
  connectLabel,
}: {
  device: DeviceEntry
  onSetup: () => void
  onUseSimulated: () => void
  onConnect?: () => void
  connectLabel?: string
}) {
  const Icon = device.icon

  const statusConfig = {
    simulated: { dot: 'var(--color-status-simulated)', label: 'Simulated', badge: 'simulated' as const },
    connected: { dot: 'var(--color-status-connected)', label: 'Connected', badge: 'connected' as const },
    disconnected: { dot: 'var(--color-status-disconnected)', label: 'Not connected', badge: 'disconnected' as const },
    planned: { dot: 'var(--color-status-planned)', label: 'Planned', badge: 'planned' as const },
  }[device.status]

  return (
    <div className={[styles.deviceCard, device.status === 'planned' ? styles.devicePlanned : ''].join(' ')}>
      <div className={styles.deviceCardHeader}>
        <div className={styles.deviceIconWrap}>
          <Icon size={18} />
        </div>
        <div className={styles.deviceCardMeta}>
          <span className={styles.deviceCardName}>{device.name}</span>
          {device.phase && <span className={styles.devicePhase}>{device.phase}</span>}
        </div>
        <div className={styles.deviceStatus}>
          <span className={styles.statusDot} style={{ background: statusConfig.dot }} />
          <Badge variant={statusConfig.badge} size="sm">{statusConfig.label}</Badge>
        </div>
      </div>

      <p className={styles.deviceDesc}>{device.description}</p>

      {device.connectionType && (
        <div className={styles.deviceMeta}>
          <Bluetooth size={12} />
          <span>{device.connectionType}</span>
        </div>
      )}

      {device.specs && (
        <ul className={styles.deviceSpecs}>
          {device.specs.map(s => (
            <li key={s} className={styles.deviceSpec}>{s}</li>
          ))}
        </ul>
      )}

      {device.note && (
        <div className={styles.deviceNote}>
          <AlertTriangle size={12} />
          <span>{device.note}</span>
        </div>
      )}

      <div className={styles.deviceCardFooter}>
        {device.status === 'simulated' ? (
          <button type="button" className={styles.useBtn} onClick={onUseSimulated}>
            Use in Code Studio
          </button>
        ) : onConnect ? (
          <button type="button" className={styles.connectBtnReady} onClick={onConnect}>
            <Wifi size={13} />
            {connectLabel ?? `Connect (${device.phase ?? 'BLE'})`}
          </button>
        ) : (
          <button type="button" className={styles.connectBtn} disabled aria-disabled="true">
            <WifiOff size={13} />
            Connect ({device.phase ?? 'Planned'})
          </button>
        )}
        <button type="button" className={styles.setupBtn} onClick={onSetup}>
          <Wrench size={13} />
          Setup Guide
        </button>
      </div>
    </div>
  )
}
