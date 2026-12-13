import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import styles from './Modal.module.css'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg'
}

export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    const dialog = panel.current
    if (!dialog) return
    const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:enabled, input:enabled, select:enabled, textarea:enabled, a[href], summary, [tabindex="0"]',
    )).filter(el => el.getClientRects().length > 0)
    const initial = dialog.querySelector<HTMLElement>('[data-initial-focus]') ?? controls()[0]
    initial?.focus()

    // Keep the global STOP/reset controls available even during setup.
    function cycle(event: KeyboardEvent) {
      if (event.key !== 'Tab') return
      const safety = document.querySelectorAll<HTMLElement>('[data-safety-control]')
      const targets = [...controls(), ...Array.from(safety)]
      if (!targets.length) return
      const current = targets.findIndex(el => el === document.activeElement)
      const next = current < 0 ? 0 : (current + (event.shiftKey ? -1 : 1) + targets.length) % targets.length
      event.preventDefault()
      targets[next]?.focus()
    }
    window.addEventListener('keydown', cycle)
    return () => {
      window.removeEventListener('keydown', cycle)
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className={styles.overlay} role="dialog" aria-label={title}>
      <div
        className={styles.backdrop}
        onClick={onClose}
        aria-hidden="true"
      />
      <div ref={panel} className={[styles.panel, styles[`size-${size}`]].join(' ')}>
        <div className={styles.header}>
          <h2 className={styles.title}>{title}</h2>
          <button
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} />
          </button>
        </div>
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  )
}
