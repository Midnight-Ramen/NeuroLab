import styles from './DeviceStatusPill.module.css'

type PillStatus = 'connected' | 'disconnected' | 'simulated' | 'error'

interface DeviceStatusPillProps {
  label: string
  type: 'input' | 'output'
  status: PillStatus
  name: string
}

const statusDot: Record<PillStatus, string> = {
  connected: '#16A34A',
  disconnected: '#9CA3AF',
  simulated: '#F59E0B',
  error: '#DC3545',
}

const statusLabel: Record<PillStatus, string> = {
  connected: 'Connected',
  disconnected: 'Not connected',
  simulated: 'Simulated',
  error: 'Error',
}

export function DeviceStatusPill({ label, status, name }: DeviceStatusPillProps) {
  return (
    <div
      className={styles.pill}
      title={`${label}: ${name} (${statusLabel[status]})`}
      aria-label={`${label}: ${name}, ${statusLabel[status]}`}
    >
      <span
        className={styles.dot}
        style={{ background: statusDot[status] }}
        aria-hidden="true"
      />
      <span className={styles.label}>{label}</span>
      <span className={styles.name}>{name}</span>
    </div>
  )
}
