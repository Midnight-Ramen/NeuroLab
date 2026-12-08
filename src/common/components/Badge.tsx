import type { CSSProperties } from 'react'
import styles from './Badge.module.css'

export type BadgeVariant =
  | 'default'
  | 'eeg'
  | 'emg'
  | 'safety'
  | 'simulated'
  | 'planned'
  | 'connected'
  | 'disconnected'
  | 'error'

interface BadgeProps {
  children: React.ReactNode
  variant?: BadgeVariant
  size?: 'sm' | 'md'
  style?: CSSProperties
}

export function Badge({ children, variant = 'default', size = 'md', style }: BadgeProps) {
  return (
    <span
      className={[styles.badge, styles[variant], styles[`size-${size}`]].filter(Boolean).join(' ')}
      style={style}
    >
      {children}
    </span>
  )
}
