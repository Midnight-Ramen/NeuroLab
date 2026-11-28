import { useState } from 'react'
import { ShieldAlert, Database, Cpu, RotateCcw } from 'lucide-react'
import { Button } from '@/common/components/Button'
import { Badge } from '@/common/components/Badge'
import { useSafety } from '@/app/providers/SafetyContext'
import { useProject } from '@/app/providers/ProjectContext'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import styles from './SecondaryPages.module.css'

export default function SettingsPage() {
  const { safetyState, isStopped, reset, emergencyStop } = useSafety()
  const { recentProjects, clearAllProjects } = useProject()
  const [station, setStation] = useState(() => diagnosticsService.getStationConfig())
  const [savedToast, setSavedToast] = useState(false)

  function handleSaveStation(e: React.FormEvent) {
    e.preventDefault()
    diagnosticsService.saveStationConfig(station)
    setSavedToast(true)
    window.setTimeout(() => setSavedToast(false), 2500)
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Settings</h1>
        <p className={styles.subtitle}>
          Classroom station preferences, local storage management, and safety controls.
        </p>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <Cpu size={17} />
            <h2>Classroom Station Identification</h2>
          </div>
          <p className={styles.cardDesc}>
            Match physical robot and headset stickers to this workstation. Stored locally in your browser.
          </p>
          <form className={styles.form} onSubmit={handleSaveStation}>
            <label className={styles.field}>
              <span>Station ID</span>
              <input
                value={station.stationId}
                onChange={e => setStation({ ...station, stationId: e.target.value })}
                placeholder="1"
              />
            </label>
            <label className={styles.field}>
              <span>Device / Finch Label</span>
              <input
                value={station.finchLabel}
                onChange={e => setStation({ ...station, finchLabel: e.target.value })}
                placeholder="FINCH 01"
              />
            </label>
            <label className={styles.field}>
              <span>Bluetooth Sticker Code</span>
              <input
                value={station.bluetoothSticker}
                onChange={e => setStation({ ...station, bluetoothSticker: e.target.value })}
                placeholder="ABC#FN7K29P"
              />
            </label>
            <div className={styles.actions}>
              <Button variant="primary" size="sm" type="submit">
                Save Station Config
              </Button>
              {savedToast && <Badge variant="connected" size="sm">Saved locally</Badge>}
            </div>
          </form>
        </section>

        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <ShieldAlert size={17} />
            <h2>Safety & Output Lock</h2>
          </div>
          <p className={styles.cardDesc}>
            Physical outputs are disabled by default and require manual arming in Phase 4+.
            STOP latches the system into a safe, inactive state until manually reset.
          </p>
          <div className={styles.statusRow}>
            <span>Current state:</span>
            <Badge variant={isStopped ? 'safety' : 'connected'}>
              {safetyState.toUpperCase()}
            </Badge>
          </div>
          <div className={styles.actions}>
            <Button variant="danger" size="sm" onClick={() => emergencyStop('Manual test STOP')}>
              Trigger STOP Latch
            </Button>
            <Button variant="secondary" size="sm" onClick={reset} disabled={!isStopped}>
              <RotateCcw size={14} />
              Reset Latch
            </Button>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.cardTitleRow}>
            <Database size={17} />
            <h2>Local Data & Privacy</h2>
          </div>
          <p className={styles.cardDesc}>
            NeuroLab stores projects only in browser localStorage. No accounts are required,
            and no student biosignals are uploaded to cloud servers.
          </p>
          <div className={styles.statusRow}>
            <span>Saved local projects:</span>
            <strong>{recentProjects.length}</strong>
          </div>
          <div className={styles.actions}>
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllProjects}
              disabled={recentProjects.length === 0}
            >
              Clear All Local Projects
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}
