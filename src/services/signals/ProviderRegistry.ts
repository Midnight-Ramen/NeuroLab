import type { SignalProvider, SignalStreamFrame } from './SignalProvider'

type Observer = (provider: SignalProvider, frame: SignalStreamFrame | null) => void

/** One acquisition owner per stream. Connections are independent of React subscribers. */
class ProviderRegistry {
  private connections = new Map<SignalProvider, () => void>()
  private observers = new Set<Observer>()

  connect(provider: SignalProvider): void {
    if (this.connections.has(provider)) return
    for (const current of this.connections.keys()) {
      if (current.kind === provider.kind || current.kind === 'combined' || provider.kind === 'combined') {
        void current.stop()
      }
    }
    const unsubscribe = provider.subscribe(frame => this.emit(provider, frame))
    this.connections.set(provider, unsubscribe)
  }

  disconnect(provider: SignalProvider): void {
    const unsubscribe = this.connections.get(provider)
    if (!unsubscribe) return
    unsubscribe()
    this.connections.delete(provider)
    this.emit(provider, null)
  }

  subscribe(observer: Observer): () => void {
    this.observers.add(observer)
    return () => { this.observers.delete(observer) }
  }

  private emit(provider: SignalProvider, frame: SignalStreamFrame | null): void {
    for (const observer of this.observers) observer(provider, frame)
  }
}

export const providerRegistry = new ProviderRegistry()
