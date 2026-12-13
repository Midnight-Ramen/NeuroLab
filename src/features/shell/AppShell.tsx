import { Outlet } from 'react-router-dom'
import { AlertOctagon } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { useSafety } from '@/app/providers/SafetyContext'
import { useLocalStorage } from '@/common/hooks/useLocalStorage'
import styles from './AppShell.module.css'

export function AppShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorage(
    'neurolab:sidebar-collapsed',
    false,
  )
  const { isStopped, reset } = useSafety()

  return (
    <div className={[styles.root, sidebarCollapsed ? styles.collapsed : ''].join(' ')}>
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(c => !c)} />
      <div className={styles.main}>
        <Header />
        {isStopped && (
          <div className={styles.stopBanner} role="alert" aria-live="assertive">
            <AlertOctagon size={15} />
            <span>
              <strong>Emergency STOP active.</strong> Outputs are latched off in a safe, inactive
              state until manually reset.
            </span>
            <button data-safety-control="" className={styles.resetLink} onClick={reset} type="button">
              Reset to safe state
            </button>
          </div>
        )}
        <main className={styles.content} id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
