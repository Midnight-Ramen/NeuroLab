import { Play, Pause, X } from 'lucide-react'
import type { SignalRecording } from '@/common/types/signal.types'
import { Badge } from '@/common/components/Badge'
import { Button } from '@/common/components/Button'
import styles from './SignalLabComponents.module.css'

interface PlaybackBarProps {
  recording: SignalRecording
  playing: boolean
  progress: number
  speed: 0.5 | 1 | 2
  onTogglePlay: () => void
  onSeek: (nextProgress: number) => void
  onSpeedChange: (speed: 0.5 | 1 | 2) => void
  onExit: () => void
}

export function PlaybackBar({
  recording,
  playing,
  progress,
  speed,
  onTogglePlay,
  onSeek,
  onSpeedChange,
  onExit,
}: PlaybackBarProps) {
  const totalSec = recording.metadata.durationMs / 1000
  const currentSec = totalSec * progress

  return (
    <div className={styles.playbackBanner} role="region" aria-label="Recorded session playback">
      <div className={styles.playbackMeta}>
        <Badge variant="simulated" size="sm">Synthetic Playback</Badge>
        <strong>{recording.metadata.name}</strong>
        <span className={styles.playbackTime}>
          {currentSec.toFixed(1)}s / {totalSec.toFixed(1)}s
        </span>
      </div>

      <div className={styles.playbackControls}>
        <Button variant="secondary" size="sm" onClick={onTogglePlay}>
          {playing ? <Pause size={13} /> : <Play size={13} />}
          {playing ? 'Pause' : 'Play'}
        </Button>

        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={progress}
          aria-label="Playback position"
          className={styles.playbackScrub}
          onChange={e => onSeek(Number(e.target.value))}
        />

        <select
          className={styles.playbackSpeed}
          aria-label="Playback speed"
          value={speed}
          onChange={e => onSpeedChange(Number(e.target.value) as 0.5 | 1 | 2)}
        >
          <option value={0.5}>0.5x</option>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
        </select>

        <Button variant="outline" size="sm" onClick={onExit}>
          <X size={13} />
          Exit Playback
        </Button>
      </div>
    </div>
  )
}
