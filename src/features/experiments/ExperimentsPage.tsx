import { signalRuntime } from '@/services/signals/SignalRuntime'
import { ReturnToSimulation } from '@/common/components/ReturnToSimulation'
import { instructorEmgEnabled } from '@/services/signals/SpikerBitProtocol'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  FlaskConical,
  Brain,
  Zap,
  Clock,
  ChevronRight,
  BookOpen,
  CheckCircle,
  Lock,
  Filter,
} from 'lucide-react'
import { Badge } from '@/common/components/Badge'
import { AlphaWavesExperiment } from './components/AlphaWavesExperiment'
import { BlinksArtifactsExperiment } from './components/BlinksArtifactsExperiment'
import { BrainVsMuscleExperiment } from './components/BrainVsMuscleExperiment'
import styles from './ExperimentsPage.module.css'

type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced'
type SignalType = 'eeg' | 'emg' | 'both'

interface Experiment {
  id: string
  title: string
  description: string
  objectives: string[]
  difficulty: Difficulty
  duration: string
  signalType: SignalType
  requiredInput: string[]
  requiredOutput: string[]
  simulationAvailable: boolean
  available: boolean
  launchRoute?: string
}

const EXPERIMENTS: Experiment[] = [
  {
    id: 'exp-eyes-open-closed',
    title: 'Exploring Alpha Waves (Eyes Open vs Eyes Closed)',
    description:
      'Compare 8–12 Hz occipital (O1/O2) alpha power with eyes open versus eyes closed across repeated trials, with inconclusive detection when signal quality drops.',
    objectives: [
      'Select and verify a valid O1 or O2 posterior EEG channel',
      'Compare relative (%) and absolute (µV²) alpha-band power across timed trials',
      'Recognize inconclusive results when contact quality or 60 Hz hum is high',
    ],
    difficulty: 'Beginner',
    duration: '15 min',
    signalType: 'eeg',
    requiredInput: ['Synthetic EEG or BrainBit Pro (O1/O2)'],
    requiredOutput: ['None (Local Chart Only)'],
    simulationAvailable: true,
    available: true,
  },
  {
    id: 'exp-blinks-artifacts',
    title: 'Blinks and Electrical Artifacts',
    description:
      'Observe Fp1 and Fp2 forehead signals during stillness, blinking, and movement to separate biological/electrical artifacts from underlying brain waves.',
    objectives: [
      'Compare Fp1/Fp2 forehead spikes against O1 during intentional blinks',
      'Test electrode contact indicators and 60 Hz notch filtering',
      'Explain how eye and motion artifacts differ from cortical EEG',
    ],
    difficulty: 'Beginner',
    duration: '15 min',
    signalType: 'eeg',
    requiredInput: ['Synthetic EEG or BrainBit Pro (Fp1/Fp2/O1)'],
    requiredOutput: ['None'],
    simulationAvailable: true,
    available: true,
  },
  {
    id: 'exp-brain-vs-muscle',
    title: 'Brain vs. Muscle',
    description:
      'Explore visual differences between EEG brain rhythms and EMG muscle bursts, and complete a safe virtual muscle-controlled LED and servo challenge.',
    objectives: [
      'Contrast slow microvolt EEG oscillations with fast EMG muscle contractions',
      'Practice with synthetic EMG or authorized instructor-only Spiker:bit telemetry',
      'Complete a virtual LED and servo threshold hold challenge safely',
    ],
    difficulty: 'Beginner',
    duration: '20 min',
    signalType: 'both',
    requiredInput: ['Synthetic EEG + EMG (Optional Instructor Spiker:bit)'],
    requiredOutput: ['Virtual LED & Servo Challenge'],
    simulationAvailable: true,
    available: true,
  },
  {
    id: 'exp-brain-signals',
    title: 'Understanding Brain Signals',
    description: 'Explore how electroencephalography (EEG) captures electrical activity across frequency bands.',
    objectives: [
      'Identify the five main EEG frequency bands',
      'Understand 10-20 electrode placement and contact impedance',
      'Observe synthetic alpha and beta wave patterns',
    ],
    difficulty: 'Beginner',
    duration: '20 min',
    signalType: 'eeg',
    requiredInput: ['Synthetic EEG'],
    requiredOutput: ['None'],
    simulationAvailable: true,
    available: true,
    launchRoute: '/signal-lab?mode=eeg',
  },
  {
    id: 'exp-muscle-signals',
    title: 'Understanding Muscle Signals',
    description: 'Learn how electromyography (EMG) measures electrical signals produced by muscle contractions.',
    objectives: [
      'Distinguish raw samples, muscle power, normalized activation, and threshold events',
      'Observe EMG envelope amplitude during simulated muscle activation',
      'Learn battery-powered electrical isolation safety for Spiker:bit electrodes',
    ],
    difficulty: 'Beginner',
    duration: '20 min',
    signalType: 'emg',
    requiredInput: ['Synthetic EMG'],
    requiredOutput: ['None'],
    simulationAvailable: true,
    available: true,
    launchRoute: '/signal-lab?mode=emg',
  },
  {
    id: 'exp-muscle-led',
    title: 'Muscle-Controlled LED',
    description: 'Write a Blockly program that lights a virtual LED when EMG signal exceeds a threshold.',
    objectives: [
      'Use Blockly to set an EMG threshold',
      'Control a virtual LED with muscle activity',
      'Understand the input-program-output model',
    ],
    difficulty: 'Beginner',
    duration: '30 min',
    signalType: 'emg',
    requiredInput: ['Synthetic EMG'],
    requiredOutput: ['Virtual LED'],
    simulationAvailable: true,
    available: false,
  },
  {
    id: 'exp-muscle-servo',
    title: 'Muscle-Controlled Servo',
    description: 'Map EMG signal amplitude to servo motor angle in a virtual simulation.',
    objectives: [
      'Map continuous EMG values to servo angles',
      'Understand proportional control',
      'Test with virtual and optional physical servo',
    ],
    difficulty: 'Intermediate',
    duration: '35 min',
    signalType: 'emg',
    requiredInput: ['Synthetic EMG'],
    requiredOutput: ['Virtual Servo'],
    simulationAvailable: false,
    available: false,
  },
  {
    id: 'exp-virtual-hand',
    title: 'Virtual Prosthetic Hand',
    description: 'Control individual fingers of a 3D simulated prosthetic hand using biosignals.',
    objectives: [
      'Understand proportional control from biosignals',
      'Map gestures to finger positions',
      'Explore assistive technology principles',
    ],
    difficulty: 'Intermediate',
    duration: '45 min',
    signalType: 'both',
    requiredInput: ['Synthetic EEG', 'Synthetic EMG'],
    requiredOutput: ['3D Prosthetic Simulator'],
    simulationAvailable: false,
    available: false,
  },
  {
    id: 'exp-biofeedback',
    title: 'Brainwave Biofeedback',
    description: 'Observe real-time frequency band feedback respond to focus and relaxation exercises.',
    objectives: [
      'Understand alpha/theta biofeedback principles',
      'Practice focused and relaxed mental states',
      'Identify vendor-derived indices as experimental',
    ],
    difficulty: 'Intermediate',
    duration: '40 min',
    signalType: 'eeg',
    requiredInput: ['BrainBit Pro (or Synthetic EEG)'],
    requiredOutput: ['NeuroFeedback Simulator'],
    simulationAvailable: false,
    available: false,
  },
  {
    id: 'exp-smart-home',
    title: 'Accessible Smart Home',
    description: 'Control smart home devices using EEG focus cues and EMG gestures for assistive interfaces.',
    objectives: [
      'Design accessible input interfaces',
      'Combine EEG and EMG control signals',
      'Apply to real-world assistive technology',
    ],
    difficulty: 'Advanced',
    duration: '50 min',
    signalType: 'both',
    requiredInput: ['BrainBit Pro', 'Spiker:bit EMG'],
    requiredOutput: ['NeuroHome Simulator'],
    simulationAvailable: false,
    available: false,
  },
  {
    id: 'exp-hybrid-control',
    title: 'Hybrid EEG + EMG Control',
    description: 'Use combined brainwave and muscle signals to control a robot with high precision and safety.',
    objectives: [
      'Understand multi-modal biosignal fusion',
      'Implement safety thresholds and confirmation gestures',
      'Control a physical or virtual robot',
    ],
    difficulty: 'Advanced',
    duration: '60 min',
    signalType: 'both',
    requiredInput: ['BrainBit Pro', 'Spiker:bit EMG'],
    requiredOutput: ['NeuroRobotics Simulator or Finch 2'],
    simulationAvailable: false,
    available: false,
  },
]

type FilterKey = 'all' | 'available' | 'eeg' | 'emg' | 'both'

export default function ExperimentsPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const requestedId = searchParams.get('id')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [activeGuidedId, setActiveGuidedId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Experiment | null>(
    () => EXPERIMENTS.find(e => e.id === requestedId) ?? EXPERIMENTS[0] ?? null,
  )

  useEffect(() => {
    if (!requestedId) return
    const match = EXPERIMENTS.find(e => e.id === requestedId)
    if (match) setSelected(match)
  }, [requestedId])

  function activity(exp: Experiment) {
    return (
      <button
        key={exp.id}
        type="button"
        className={[
          styles.activityCard,
          selected?.id === exp.id ? styles.activitySelected : '',
          !exp.available ? styles.activityPlanned : '',
        ].join(' ')}
        onClick={() => setSelected(exp)}
        aria-pressed={selected?.id === exp.id}
      >
        <div className={styles.activityCardTop}>
          <Badge
            variant={exp.signalType === 'eeg' ? 'eeg' : exp.signalType === 'emg' ? 'emg' : 'default'}
            size="sm"
          >
            {exp.signalType === 'eeg' ? 'EEG' : exp.signalType === 'emg' ? 'EMG' : 'EEG + EMG'}
          </Badge>
          {exp.available
            ? <CheckCircle size={14} className={styles.availIcon} />
            : <Lock size={14} className={styles.lockedIcon} />
          }
        </div>
        <div className={styles.activityTitle}>{exp.title}</div>
        <div className={styles.activityMeta}>
          <span className={[
            styles.difficultyBadge,
            styles[`difficulty${exp.difficulty}`]
          ].join(' ')}>
            {exp.difficulty}
          </span>
          <span className={styles.duration}>
            <Clock size={11} />
            {exp.duration}
          </span>
        </div>
        {!exp.available && <span className={styles.phaseBadge}>Coming soon</span>}
      </button>
    )
  }

  const brain = useSyncExternalStore(signalRuntime.brainBit.subscribeDiagnostics, signalRuntime.brainBit.getDiagnostics)
  const muscle = useSyncExternalStore(signalRuntime.spikerBit.subscribeDiagnostics, signalRuntime.spikerBit.getDiagnostics)
  const [, refreshSource] = useState(0)
  const needsMuscle = activeGuidedId === 'exp-brain-vs-muscle'
  const incompatible = signalRuntime.playback || !signalRuntime.streaming ||
    (signalRuntime.getEegSource() === 'brainbit' && (needsMuscle || brain.connectionState !== 'connected' || !signalRuntime.brainBit.isRunning())) ||
    (signalRuntime.getEmgSource() === 'spikerbit' && (!needsMuscle || !instructorEmgEnabled() ||
      muscle.connectionState !== 'connected' || !muscle.streaming || !signalRuntime.spikerBit.getCalibration()))

  if (activeGuidedId && signalRuntime.recorder.isRecording()) {
    return <section className={styles.page}>
      <h1 className={styles.pageTitle}>{selected?.title}</h1>
      <p>Finish your synthetic recording in Signal Lab before starting this activity.</p>
      <button className={styles.filterBtn} onClick={() => navigate('/signal-lab')}>Signal Lab</button>
      <button className={styles.filterBtn} onClick={() => setActiveGuidedId(null)}>Experiments</button>
    </section>
  }

  if (activeGuidedId && incompatible) {
    return <section className={styles.page}>
      <h1 className={styles.pageTitle}>{selected?.title}</h1>
      <p>This activity needs a compatible stream. Start and calibrate in Devices, or use simulation.</p>
      <div className={styles.filterGroup}>
        <button className={styles.filterBtn} onClick={() => setActiveGuidedId(null)}>Experiments</button>
        <ReturnToSimulation selected onSwitch={() => refreshSource(n => n + 1)} />
      </div>
    </section>
  }

  if (activeGuidedId === 'exp-eyes-open-closed') {
    return <AlphaWavesExperiment onBack={() => setActiveGuidedId(null)} />
  }
  if (activeGuidedId === 'exp-blinks-artifacts') {
    return <BlinksArtifactsExperiment onBack={() => setActiveGuidedId(null)} />
  }
  if (activeGuidedId === 'exp-brain-vs-muscle') {
    return <BrainVsMuscleExperiment onBack={() => setActiveGuidedId(null)} />
  }

  const filtered = EXPERIMENTS.filter(e => {
    if (filter === 'available') return e.available
    if (filter === 'eeg') return e.signalType !== 'emg'
    if (filter === 'emg') return e.signalType !== 'eeg'
    if (filter === 'both') return e.signalType === 'both'
    return true
  })

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Experiments</h1>
          <p className={styles.pageSubtitle}>
            Try a guided activity with synthetic signals.
          </p>
        </div>
        <div className={styles.filterGroup} role="group" aria-label="Filter experiments">
          <Filter size={14} style={{ color: 'var(--color-text-muted)' }} />
          {(['all', 'available', 'eeg', 'emg', 'both'] as FilterKey[]).map(f => (
            <button
              key={f}
              type="button"
              className={[styles.filterBtn, filter === f ? styles.filterActive : ''].join(' ')}
              onClick={() => {
                setFilter(f)
                setSelected(EXPERIMENTS.find(e => e.available && (f === 'all' || f === 'available' || e.signalType === f || e.signalType === 'both')) ?? null)
              }}
              aria-pressed={filter === f}
            >
              {f === 'all' ? 'All' :
               f === 'available' ? 'Available' :
               f === 'eeg' ? 'EEG' :
               f === 'emg' ? 'EMG' : 'EEG + EMG'}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.layout}>
        <div className={styles.activityList}>
          <h2 className={styles.sectionTitle}>Ready now</h2>
          {filtered.filter(exp => exp.available).map(activity)}
          {!filtered.some(exp => exp.available) && <p>No available activities for this filter.</p>}
          {filtered.some(exp => !exp.available) && (
            <details className={styles.upcoming} open={!!requestedId && !selected?.available}>
              <summary>Upcoming activities ({filtered.filter(exp => !exp.available).length})</summary>
              {filtered.filter(exp => !exp.available).map(activity)}
            </details>
          )}
        </div>

        <div className={styles.detailPanel}>
          {selected ? (
            <ActivityDetail
              experiment={selected}
              onStart={() => {
                if (
                  selected.id === 'exp-eyes-open-closed' ||
                  selected.id === 'exp-blinks-artifacts' ||
                  selected.id === 'exp-brain-vs-muscle'
                ) {
                  setActiveGuidedId(selected.id)
                } else {
                  navigate(selected.launchRoute ?? '/signal-lab')
                }
              }}
            />
          ) : (
            <div className={styles.detailEmpty}>
              <BookOpen size={40} style={{ color: 'var(--color-text-muted)', opacity: 0.4 }} />
              <p>Select an experiment to view details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ActivityDetail({
  experiment: exp,
  onStart,
}: {
  experiment: Experiment
  onStart: () => void
}) {
  return (
    <div className={styles.detail}>
      <div className={styles.detailHeader}>
        <div className={styles.detailTitleRow}>
          <h2 className={styles.detailTitle}>{exp.title}</h2>
          {exp.available
            ? <Badge variant="connected" size="sm">Available</Badge>
            : <Badge variant="planned" size="sm">Coming soon</Badge>
          }
        </div>
        <p className={styles.detailDesc}>{exp.description}</p>
      </div>

      <div className={styles.detailMeta}>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Difficulty</span>
          <span className={[
            styles.difficultyBadge,
            styles[`difficulty${exp.difficulty}`]
          ].join(' ')}>
            {exp.difficulty}
          </span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Duration</span>
          <span className={styles.metaValue}>
            <Clock size={13} />
            {exp.duration}
          </span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Simulation</span>
          <span className={styles.metaValue}>
            {exp.simulationAvailable ? 'Available' : 'Not yet available'}
          </span>
        </div>
      </div>

      <div className={styles.detailSection}>
        <h3 className={styles.detailSectionTitle}>Learning Objectives</h3>
        <ul className={styles.objectiveList}>
          {exp.objectives.map((obj, i) => (
            <li key={i} className={styles.objectiveItem}>
              <ChevronRight size={13} />
              {obj}
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.detailSection}>
        <h3 className={styles.detailSectionTitle}>Required Sensors</h3>
        <div className={styles.chipList}>
          {exp.requiredInput.map(r => (
            <span key={r} className={[styles.chip, styles.chipInput].join(' ')}>
              <Brain size={11} />
              {r}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.detailSection}>
        <h3 className={styles.detailSectionTitle}>Required Output</h3>
        <div className={styles.chipList}>
          {exp.requiredOutput.map(r => (
            <span key={r} className={[styles.chip, styles.chipOutput].join(' ')}>
              <Zap size={11} />
              {r}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.detailFooter}>
        {exp.available ? (
          <button type="button" className={styles.startBtn} onClick={onStart}>
            <FlaskConical size={16} />
            {exp.launchRoute ? 'Start Experiment in Signal Lab' : 'Launch Guided Experiment'}
          </button>
        ) : (
          <div className={styles.plannedNote}>
            <Lock size={14} />
            <span>
              This activity is coming soon.
              Synthetic preview waveforms can be explored in Signal Lab today.
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
