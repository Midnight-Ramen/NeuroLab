/**
 * Hardware-independent output device adapter boundaries.
 *
 * Pattern informed by Phase 0 architectural audit of Sight2Motion
 * (RobotAdapter, RobotRouter, RobotCapabilities, HardwareRequestGate),
 * independently authored for NeuroLab without copying Sight2Motion code.
 */

export type OutputOwnershipKey =
  | 'led'
  | 'beak'
  | 'tail'
  | 'wheels'
  | 'matrix'
  | 'spikerbit-servo:P0'
  | `servo:${number}`
  | `finger:${number}`

export type OutputCommand =
  | { kind: 'led'; r: number; g: number; b: number }
  | { kind: 'servo'; port: number; angleDeg: number }
  | { kind: 'wheels'; leftSpeed: number; rightSpeed: number; durationMs?: number }
  | { kind: 'stop' }

export interface OutputDeviceAdapter {
  readonly id: string
  readonly name: string
  readonly isPhysical: boolean
  readonly connected: boolean

  connect(): Promise<boolean>
  disconnect(): Promise<void>
  stop(): Promise<void>
  stopOutput?(key: OutputOwnershipKey): Promise<void>
  getCapabilities(): OutputCommand['kind'][]
  executeCommand(command: OutputCommand, signal: AbortSignal): Promise<void>
}

/**
 * Stable proxy routing commands to whichever OutputDeviceAdapter is selected.
 * Ensures switching devices cleanly disconnects the previous adapter first.
 */
export class DeviceRouter {
  private current: OutputDeviceAdapter | null = null

  getCurrent(): OutputDeviceAdapter | null {
    return this.current
  }

  async select(next: OutputDeviceAdapter | null): Promise<void> {
    const previous = this.current
    this.current = next
    if (previous && previous !== next) {
      await previous.stop().catch(() => undefined)
      await previous.disconnect().catch(() => undefined)
    }
  }

  async stopAll(): Promise<void> {
    if (this.current) {
      await this.current.stop()
    }
  }
}

/** Monotonic revision gate preventing stale pre-STOP requests from dispatching. */
export class HardwareRequestGate {
  private revision = 0

  begin(): number {
    return this.revision
  }

  invalidate(): number {
    this.revision += 1
    return this.revision
  }

  isCurrent(token: number): boolean {
    return token === this.revision
  }
}

// FUTURE: Phase 3 — VirtualLEDAdapter & VirtualServoAdapter
// FUTURE: Phase 4 — BirdBrainTransport + FinchAdapter + HummingbirdAdapter (BlueBird) + MicroBitBLEAdapter
// FUTURE: Phase 6 — SpikerBitServoAdapter (onboard Pin P0 servo capability over direct BLE; no BlueBird)
// FUTURE: Phase 12 — AiHandAdapter (requires Phase 8A 3D simulator validation first)
