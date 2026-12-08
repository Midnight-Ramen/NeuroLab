import { BookOpen, ShieldAlert, Cpu, Activity, Zap } from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import styles from '../settings/SecondaryPages.module.css'

export default function HelpPage() {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Help & Documentation</h1>
        <p className={styles.subtitle}>
          Student quick-start guide, biosignal reference, and classroom safety principles.
        </p>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <BookOpen size={17} />
            <h2>Getting Started (No Hardware Required)</h2>
          </div>
          <ol className={styles.list}>
            <li>Open <strong>Signal Lab</strong> to explore synthetic 8-channel EEG and EMG waveforms.</li>
            <li>Create a project from <strong>Home</strong> to save your signal source and output target locally.</li>
            <li>Use <strong>Simulator</strong> to test the Virtual LED preview and explore upcoming 3D environments.</li>
            <li>Browse <strong>Experiments</strong> for guided educational activities and learning objectives.</li>
          </ol>
        </section>

        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <Activity size={17} />
            <h2>Signal Basics: EEG vs. EMG</h2>
          </div>
          <div className={styles.glossary}>
            <div>
              <Badge variant="eeg" size="sm">EEG (Purple)</Badge>
              <p>
                Electroencephalography measures microvolt electrical patterns across scalp regions
                (Delta, Theta, Alpha, Beta, Gamma bands). BrainBit focus/relaxation indices in future
                phases are experimental derived metrics, not diagnostic measures.
              </p>
            </div>
            <div>
              <Badge variant="emg" size="sm">EMG (Teal)</Badge>
              <p>
                Electromyography measures millivolt electrical activity produced when muscles contract.
                RMS amplitude summarizes muscle activation strength.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <ShieldAlert size={17} />
            <h2>Safety & Electrical Isolation</h2>
          </div>
          <ul className={styles.list}>
            <li>
              <strong>STOP Disclaimer:</strong> Software STOP and Bluetooth STOP do <em>not</em>{' '}
              guarantee physical stopping after communication loss, wireless delay, or packet drop.
              Keep physical hardware power switches reachable at all times.
            </li>
            <li>
              <strong>EMG Isolation (Spiker:bit):</strong> Body-connected Spiker:bit boards must run
              strictly on <strong>2× AA battery power</strong> with all USB cables and mains-powered
              robotics disconnected while electrodes are attached to students.
            </li>
            <li>
              <strong>Privacy:</strong> NeuroLab runs locally in Chrome with zero student login or
              cloud biosignal uploads.
            </li>
          </ul>
        </section>

        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <Cpu size={17} />
            <h2>Phased Feature Availability</h2>
          </div>
          <ul className={styles.list}>
            <li><Badge variant="connected" size="sm">Phase 1</Badge> App shell, navigation, project storage, synthetic previews, Virtual LED.</li>
            <li><Badge variant="connected" size="sm">Phase 2</Badge> Functional synthetic Signal Lab, Welch PSD/FFT, calibration, recording/playback, freshness watchdog.</li>
            <li><Badge variant="planned" size="sm">Phase 2A</Badge> Game Studio and external game integration (`NeuroJump` / universal game adapter).</li>
            <li><Badge variant="planned" size="sm">Phase 3</Badge> Google Blockly visual programming runtime and Virtual Servo.</li>
            <li><Badge variant="planned" size="sm">Phases 4–6</Badge> Hummingbird, Finch 2, micro:bit V2, BrainBit Pro, and Backyard Brains Spiker:bit hardware.</li>
            <li><Badge variant="planned" size="sm">Phases 8A–12</Badge> 3D prosthetic hand simulator before physical Hiwonder AiHand.</li>
          </ul>
        </section>

        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <Zap size={17} />
            <h2>Classroom Browser Requirements</h2>
          </div>
          <p className={styles.cardDesc}>
            Classroom hardware stations are designed for Windows laptops running Google Chrome
            (required for Web Bluetooth in Phase 4/5) or BirdBrain BlueBird Connector on{' '}
            <code>127.0.0.1:30061</code>.
          </p>
        </section>
      </div>
    </div>
  )
}
