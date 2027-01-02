import { SyntheticEEGProvider, SyntheticEMGProvider } from './SyntheticProviders'
import { PlaybackSignalProvider } from './PlaybackProvider'
import { SignalSessionRecorder } from './SignalRecorder'
import { signalSessionService } from './SignalSessionService'
import { providerRegistry } from './ProviderRegistry'
import { SpikerBitProvider } from './SpikerBitProvider'
import { BrainBitProvider } from './BrainBitProvider'
import type { SignalRecording } from '@/common/types/signal.types'

export type ActiveEegSourceKind = 'synthetic' | 'brainbit'
export type ActiveEmgSourceKind = 'synthetic' | 'spikerbit'

/** Application session lifetime, independent of routes and rendering. No output/device dependencies. */
class SignalRuntime {
  readonly eeg = new SyntheticEEGProvider({ preset: 'alpha-relaxed' })
  readonly brainBit = new BrainBitProvider()
  readonly emg = new SyntheticEMGProvider()
  readonly spikerBit = new SpikerBitProvider()
  readonly recorder = new SignalSessionRecorder()
  playback: PlaybackSignalProvider | null = null
  streaming = true
  private eegSource: ActiveEegSourceKind = 'synthetic'
  private emgSource: ActiveEmgSourceKind = 'synthetic'
  private mounted = false

  constructor() {
    providerRegistry.subscribe((provider, frame) => {
      if (!frame || provider.id.startsWith('playback:') || !provider.isSimulated || !frame.isSimulated) return
      this.recorder.appendEEG(frame.eegSamples ?? [])
      this.recorder.appendEMG(frame.emgSamples ?? [])
    })
  }

  getEegSource(): ActiveEegSourceKind {
    return this.eegSource
  }

  setEegSource(source: ActiveEegSourceKind): void {
    if (this.eegSource === source) return
    this.eegSource = source
    if (source === 'brainbit') {
      // The catalog selects one live source. Stop the previous provider
      // without starting its simulation or restarting an existing session.
      if (this.emgSource === 'spikerbit') {
        this.emgSource = 'synthetic'
        void this.spikerBit.stop()
      }
      void this.eeg.stop()
      signalSessionService.resetToIdle()
    } else {
      void this.brainBit.stop()
      signalSessionService.resetToIdle()
      this.resumeSelected()
    }
  }

  getEmgSource(): ActiveEmgSourceKind {
    return this.emgSource
  }

  setEmgSource(source: ActiveEmgSourceKind): void {
    if (this.emgSource === source) return
    this.emgSource = source
    if (source === 'spikerbit') {
      if (this.eegSource === 'brainbit') {
        this.eegSource = 'synthetic'
        void this.brainBit.stop()
      }
      void this.eeg.stop()
      void this.emg.stop()
      signalSessionService.resetToIdle()
    } else {
      void this.spikerBit.stop()
      signalSessionService.resetToIdle()
      this.resumeSelected()
    }
  }

  start(): void { this.mounted = true; this.resumeSelected() }
  stop(): void {
    this.mounted = false
    void this.eeg.stop(); void this.brainBit.stop(); void this.emg.stop(); void this.spikerBit.stop(); void this.playback?.stop()
    signalSessionService.resetToIdle()
  }

  setMode(mode: 'eeg' | 'emg' | 'combined'): void {
    signalSessionService.setRequiredStreams(mode === 'combined' ? ['eeg', 'emg'] : [mode])
  }

  setStreaming(streaming: boolean): void {
    this.streaming = streaming
    if (this.playback) return
    if (streaming) this.resumeSelected()
    else { void this.eeg.stop(); void this.brainBit.stop(); void this.emg.stop(); void this.spikerBit.stop(); signalSessionService.resetToIdle() }
  }

  play(recording: SignalRecording): PlaybackSignalProvider {
    void this.eeg.stop(); void this.brainBit.stop(); void this.emg.stop(); void this.spikerBit.stop(); void this.playback?.stop()
    signalSessionService.resetToIdle()
    this.playback = new PlaybackSignalProvider(recording)
    this.resumeSelected()
    return this.playback
  }

  setPlaying(playing: boolean): void {
    if (!this.playback) return
    if (playing) void this.playback.start()
    else { void this.playback.stop(); signalSessionService.resetToIdle() }
  }

  exitPlayback(): void {
    void this.playback?.stop()
    this.playback = null
    signalSessionService.resetToIdle()
    this.resumeSelected()
  }

  private resumeSelected(): void {
    if (!this.mounted) return
    if (this.playback) {
      void this.playback.start()
    } else if (this.streaming && this.emgSource === 'synthetic') {
      // Real acquisition starts only from a confirmed device and explicit Start EEG / Start Stream.
      if (this.eegSource === 'synthetic') {
        void this.eeg.start()
      }
      void this.emg.start()
    }
  }
}

export const signalRuntime = new SignalRuntime()
