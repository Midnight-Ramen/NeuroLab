import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import styles from './ExperimentShared.module.css'

export interface ReflectionOption {
  id: string
  label: string
  feedback: string
  recommended?: boolean
}

interface ReflectionCardProps {
  question: string
  options: readonly ReflectionOption[]
}

export function ReflectionCard({ question, options }: ReflectionCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const chosen = options.find((o) => o.id === selectedId) ?? null

  return (
    <section className={styles.card} aria-label="Reflection check">
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>Reflection Check (Ungraded)</h2>
        {chosen && (
          <span className={styles.progressText}>
            <CheckCircle2 size={13} /> Response checked locally
          </span>
        )}
      </div>
      <p className={styles.introText}>{question}</p>
      <div className={styles.waveWrap} role="radiogroup" aria-label={question}>
        {options.map((opt) => {
          const active = opt.id === selectedId
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={[styles.reflectionChoice, active ? styles.reflectionSelected : ''].join(' ')}
              onClick={() => setSelectedId(opt.id)}
            >
              <span>{opt.label}</span>
            </button>
          )
        })}
      </div>
      {chosen && (
        <div className={styles.reflectionFeedback} role="status">
          {chosen.feedback}
        </div>
      )}
    </section>
  )
}
