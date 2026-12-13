import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { safetyManager } from '@/services/safety/SafetyManager'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import type { SpikerBitProvider } from '@/services/signals/SpikerBitProvider'
import { HardwareRequestGate, type OutputCommand, type OutputDeviceAdapter, type OutputOwnershipKey } from './DeviceAdapter'

const DEFAULT_COMMAND_MAX_AGE_MS = 1000

export interface SpikerBitOutputStateSnapshot {
  physicalPermitted: boolean
  fwArmed: boolean
  fwStopped: boolean
  virtualLedMask: [number, number, number, number, number]
  virtualServoDeg: number
  physicalServoDeg: number
  lastCommandAt: number | null
  lastBlockedReason: string | null
}

/**
 * Safety-gated output adapter for Spiker:bit onboard LED matrix and Pin P0 servo (`J1`).
 *
 * Safety invariants:
 * - Physical outputs are disabled by default; requires explicit manual `SafetyManager.arm()`
 *   AND fresh EMG stream AND compatible `emg` firmware (`servoPin === 'P0'`).
 * - STOP latch (`X\n`), disconnect, stale signals, or command expiration immediately inhibit
 *   all movement and never auto-resume on reconnection.
 * - Virtual 5x5 LED and virtual servo state operate cleanly for bench/preview verification
 *   even while physical outputs remain safely disabled.
 */
export class SpikerBitOutputAdapter implements OutputDeviceAdapter {
  readonly id = 'spikerbit-output'
  readonly name = 'Spiker:bit Onboard Servo (P0) & LED Matrix'
  readonly isPhysical = true

  private provider: SpikerBitProvider
  private gate = new HardwareRequestGate()
  private listeners = new Set<() => void>()
  private ledMask: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  private virtualServoDeg = 0
  private physicalServoDeg = 0
  private lastCommandAt: number | null = null
  private lastBlockedReason: string | null = null
  private cachedState: SpikerBitOutputStateSnapshot | null = null

  constructor(provider: SpikerBitProvider) {
    this.provider = provider
    this.provider.subscribeDiagnostics(() => this.notify())
    this.provider.onStatus(status => {
      this.physicalServoDeg = status.servoDeg
      if (!status.fwArmed || status.fwStopped) {
        this.gate.invalidate()
      }
      this.notify()
    })
    safetyManager.subscribe(snapshot => {
      if (snapshot.isStopped || !snapshot.isOutputPermitted) {
        this.gate.invalidate()
      }
      this.notify()
    })
  }

  get connected(): boolean {
    return this.provider.getDiagnostics().connectionState === 'connected'
  }

  getState = (): SpikerBitOutputStateSnapshot => {
    if (!this.cachedState) {
      this.cachedState = {
        physicalPermitted: this.isPhysicalPermitted(),
        fwArmed: this.provider.getDiagnostics().fwArmed,
        fwStopped: this.provider.getDiagnostics().fwStopped,
        virtualLedMask: [...this.ledMask] as [number, number, number, number, number],
        virtualServoDeg: this.virtualServoDeg,
        physicalServoDeg: this.physicalServoDeg,
        lastCommandAt: this.lastCommandAt,
        lastBlockedReason: this.lastBlockedReason,
      }
    }
    return this.cachedState
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async connect(): Promise<boolean> {
    return await this.provider.connect()
  }

  async disconnect(): Promise<void> {
    this.gate.invalidate()
    await this.provider.disconnect()
    this.notify()
  }

  getCapabilities(): OutputCommand['kind'][] {
    return ['led', 'servo', 'stop']
  }

  isPhysicalPermitted(): boolean {
    const diag = this.provider.getDiagnostics()
    return (
      diag.connectionState === 'connected' &&
      this.provider.canControlPhysicalOutputs() &&
      this.provider.isFresh() &&
      safetyManager.isOutputPermitted() &&
      diag.fwArmed && !diag.fwStopped
    )
  }

  async stop(): Promise<void> {
    this.gate.invalidate()
    this.virtualServoDeg = 0
    this.physicalServoDeg = 0
    if (this.connected) {
      await this.provider.setFirmwareArmed(false).catch(() => undefined)
    }
    this.notify()
  }

  async stopOutput(key: OutputOwnershipKey): Promise<void> {
    if (key === 'spikerbit-servo:P0' || key === 'servo:0') {
      this.gate.invalidate()
      this.virtualServoDeg = 0
      if (this.connected) {
        await this.provider.setFirmwareArmed(false).catch(() => undefined)
      }
      this.notify()
    } else if (key === 'matrix') {
      this.ledMask = [0, 0, 0, 0, 0]
      if (this.isPhysicalPermitted()) {
        await this.provider.setLedMask(this.ledMask).catch(() => undefined)
      }
      this.notify()
    }
  }

  /** Update virtual preview state without commanding physical hardware. */
  setVirtualLedMask(rows: readonly number[]): void {
    this.ledMask = Array.from({ length: 5 }, (_, idx) => {
      const value = rows[idx] ?? 0
      return Math.max(0, Math.min(31, Math.round(Number.isFinite(value) ? value : 0))) & 31
    }) as [number, number, number, number, number]
    this.notify()
  }

  /** Update virtual servo angle [0..180] cleanly without hardware output. */
  setVirtualServoAngle(angleDeg: number): number {
    const clamped = Math.max(0, Math.min(180, Math.round(Number.isFinite(angleDeg) ? angleDeg : 0)))
    this.virtualServoDeg = clamped
    this.notify()
    return clamped
  }

  /** Explicitly arm physical outputs in both SafetyManager & Spiker:bit firmware. */
  async armPhysicalOutputs(): Promise<boolean> {
    if (!this.connected || !this.provider.canControlPhysicalOutputs()) {
      this.lastBlockedReason = 'Connect a Spiker:bit running EMG firmware (`NL-SB-EMG`) first.'
      this.notify()
      return false
    }
    if (!this.provider.isFresh()) {
      this.lastBlockedReason = 'Start live EMG acquisition before arming physical actuators.'
      this.notify()
      return false
    }
    if (!safetyManager.arm()) {
      this.lastBlockedReason = 'SafetyManager refused arming (STOP latched or signal stale).'
      this.notify()
      return false
    }
    try {
      await this.provider.setFirmwareArmed(true)
    } catch {
      safetyManager.disarm('Unable to arm board')
      return false
    }
    this.lastBlockedReason = null
    this.notify()
    return true
  }

  async disarmPhysicalOutputs(): Promise<void> {
    this.gate.invalidate()
    safetyManager.disarm('Spiker:bit actuators disarmed')
    if (this.connected) {
      await this.provider.setFirmwareArmed(false).catch(() => undefined)
    }
    this.notify()
  }

  async sendLedPattern(rows: readonly number[], issuedAtMs = Date.now()): Promise<boolean> {
    this.setVirtualLedMask(rows)
    const diag = this.provider.getDiagnostics()
    if (diag.handshake?.variant === 'diag' && diag.connectionState === 'connected' && !safetyManager.getSnapshot().isStopped) {
      // Diagnostic firmware supports safe bench LED verification with zero motor commands.
      if (!await this.provider.setLedMask(this.ledMask, issuedAtMs).then(() => true, () => false)) return false
      this.lastCommandAt = Date.now()
      this.lastBlockedReason = null
      this.notify()
      return true
    }

    if (!this.verifyDispatchGate(issuedAtMs)) return false
    const token = this.gate.begin()
    if (!this.gate.isCurrent(token) || !this.isPhysicalPermitted()) return false
    if (!await this.provider.setLedMask(this.ledMask, issuedAtMs).then(() => true, () => false)) return false
    this.lastCommandAt = Date.now()
    this.lastBlockedReason = null
    this.notify()
    return true
  }

  async sendServoPosition(angleDeg: number, issuedAtMs = Date.now()): Promise<boolean> {
    const safeDeg = this.setVirtualServoAngle(angleDeg)
    if (!this.verifyDispatchGate(issuedAtMs)) return false
    const token = this.gate.begin()
    if (!this.gate.isCurrent(token) || !this.isPhysicalPermitted()) return false
    if (!await this.provider.setServoAngle(safeDeg, issuedAtMs).then(() => true, () => false)) return false
    this.physicalServoDeg = safeDeg
    this.lastCommandAt = Date.now()
    this.lastBlockedReason = null
    this.notify()
    return true
  }

  async executeCommand(
    command: OutputCommand,
    signal: AbortSignal,
    issuedAtMs = Date.now(),
  ): Promise<void> {
    if (signal.aborted) {
      this.lastBlockedReason = 'Command aborted before dispatch.'
      this.notify()
      return
    }
    if (command.kind === 'stop') {
      await this.stop()
      return
    }
    if (command.kind === 'led') {
      const bright = command.r + command.g + command.b > 0
      const pattern = bright ? [31, 31, 31, 31, 31] : [0, 0, 0, 0, 0]
      await this.sendLedPattern(pattern, issuedAtMs)
      return
    }
    if (command.kind === 'servo') {
      if (command.port !== 0) {
        this.lastBlockedReason = `Rejected servo port P${command.port}: Spiker:bit supports onboard P0 only.`
        this.notify()
        return
      }
      await this.sendServoPosition(command.angleDeg, issuedAtMs)
    }
  }

  private verifyDispatchGate(issuedAtMs: number): boolean {
    if (Date.now() - issuedAtMs > DEFAULT_COMMAND_MAX_AGE_MS) {
      this.lastBlockedReason = 'Output command expired before BLE dispatch.'
      diagnosticsService.log('safety', 'Expired Spiker:bit command dropped', this.lastBlockedReason, 'warn')
      this.notify()
      return false
    }
    if (safetyManager.getSnapshot().isStopped) {
      this.lastBlockedReason = 'Physical command blocked: Emergency STOP latch is active.'
      this.notify()
      return false
    }
    if (!this.connected || !this.provider.canControlPhysicalOutputs()) {
      this.lastBlockedReason = 'Physical command kept virtual: Spiker:bit EMG firmware not connected.'
      this.notify()
      return false
    }
    if (!this.provider.isFresh()) {
      this.lastBlockedReason = 'Physical command inhibited: EMG signal stream is stale or paused.'
      this.notify()
      return false
    }
    if (!safetyManager.isOutputPermitted()) {
      this.lastBlockedReason = 'Physical command inhibited: click Arm Physical Outputs explicitly.'
      this.notify()
      return false
    }
    return true
  }

  private notify(): void {
    this.cachedState = null
    for (const listener of this.listeners) {
      listener()
    }
  }
}

export const spikerBitOutputAdapter = new SpikerBitOutputAdapter(signalRuntime.spikerBit)
