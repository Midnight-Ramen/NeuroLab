import { SyntheticEEGProvider, SyntheticEMGProvider } from './SyntheticProviders'
import { PlaybackSignalProvider } from './PlaybackProvider'
import { SignalSessionRecorder } from './SignalRecorder'
import { signalSessionService } from './SignalSessionService'
import { providerRegistry } from './ProviderRegistry'
import type { SignalRecording } from '@/common/types/signal.types'

/** Application session lifetime, independent of routes and rendering. No output/device dependencies. */
class SignalRuntime {
  readonly eeg = new SyntheticEEGProvider({ preset: 'alpha-relaxed' })
  readonly emg = new SyntheticEMGProvider()
  readonly recorder = new SignalSessionRecorder()
  playback: PlaybackSignalProvider | null = null
  streaming = true
  private mounted = false

  constructor() {
    providerRegistry.subscribe((provider, frame) => {
      if (!frame || provider.id.startsWith('playback:')) return
      this.recorder.appendEEG(frame.eegSamples ?? [])
      this.recorder.appendEMG(frame.emgSamples ?? [])
    })
  }

  start(): void { this.mounted = true; this.resumeSelected() }
  stop(): void {
    this.mounted = false
    void this.eeg.stop(); void this.emg.stop(); void this.playback?.stop()
    signalSessionService.resetToIdle()
  }

  setMode(mode: 'eeg' | 'emg' | 'combined'): void {
    signalSessionService.setRequiredStreams(mode === 'combined' ? ['eeg', 'emg'] : [mode])
  }

  setStreaming(streaming: boolean): void {
    this.streaming = streaming
    if (this.playback) return
    if (streaming) this.resumeSelected()
    else { void this.eeg.stop(); void this.emg.stop(); signalSessionService.resetToIdle() }
  }

  play(recording: SignalRecording): PlaybackSignalProvider {
    void this.eeg.stop(); void this.emg.stop(); void this.playback?.stop()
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
    if (this.playback) void this.playback.start()
    else if (this.streaming) { void this.eeg.start(); void this.emg.start() }
  }
}

export const signalRuntime = new SignalRuntime()
