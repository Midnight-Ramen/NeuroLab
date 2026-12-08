import { NavLink } from 'react-router-dom'
import {
  Home,
  Activity,
  Code2,
  Gamepad2,
  Layers,
  Cpu,
  FlaskConical,
  Settings,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import styles from './Sidebar.module.css'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

const primaryNav = [
  { to: '/', icon: Home, label: 'Home', end: true },
  { to: '/signal-lab', icon: Activity, label: 'Signal Lab', end: false },
  { to: '/game-studio', icon: Gamepad2, label: 'Game Studio', end: false },
  { to: '/code-studio', icon: Code2, label: 'Code Studio', end: false },
  { to: '/simulator', icon: Layers, label: 'Simulator', end: false },
  { to: '/devices', icon: Cpu, label: 'Devices', end: false },
  { to: '/experiments', icon: FlaskConical, label: 'Experiments', end: false },
]

const secondaryNav = [
  { to: '/settings', icon: Settings, label: 'Settings', end: false },
  { to: '/help', icon: HelpCircle, label: 'Help & Docs', end: false },
]

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <nav
      className={[styles.sidebar, collapsed ? styles.collapsed : ''].join(' ')}
      aria-label="Primary navigation"
    >
      <div className={styles.logo}>
        <svg
          className={styles.logoMark}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2 16 L8 16 L11 6 L14 26 L17 11 L20 21 L23 16 L46 16"
            stroke="#7656D8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="23" cy="16" r="3.5" fill="#28204D" stroke="#119D91" strokeWidth="1.5" />
        </svg>
        {!collapsed && (
          <div className={styles.logoText}>
            <span className={styles.logoName}>NeuroLab</span>
            <span className={styles.logoTagline}>Connect. Discover. Create.</span>
          </div>
        )}
      </div>

      <ul className={styles.navList} role="list">
        {primaryNav.map(({ to, icon: Icon, label, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                [styles.navItem, isActive ? styles.active : ''].join(' ')
              }
              title={collapsed ? label : undefined}
              aria-label={label}
            >
              <Icon className={styles.navIcon} size={18} />
              {!collapsed && <span className={styles.navLabel}>{label}</span>}
            </NavLink>
          </li>
        ))}
      </ul>

      <div className={styles.spacer} />

      <ul className={styles.navList} role="list">
        {secondaryNav.map(({ to, icon: Icon, label, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                [styles.navItem, styles.secondary, isActive ? styles.active : ''].join(' ')
              }
              title={collapsed ? label : undefined}
              aria-label={label}
            >
              <Icon className={styles.navIcon} size={18} />
              {!collapsed && <span className={styles.navLabel}>{label}</span>}
            </NavLink>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className={styles.toggleBtn}
        onClick={onToggle}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>
    </nav>
  )
}
