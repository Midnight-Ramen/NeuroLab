export type SafetyState = 'safe' | 'armed' | 'stopped'

/** Reason for a safety event */
export type SafetyEventReason =
  | 'emergency-stop'
  | 'signal-stale'
  | 'signal-invalid'
  | 'device-disconnected'
  | 'manual-arm'
  | 'manual-reset'

export interface SafetyEvent {
  id: string
  timestamp: string
  reason: SafetyEventReason
  detail?: string
}

export interface SafetySnapshot {
  safetyState: SafetyState
  stopLatch: boolean
  signalFresh: boolean
  isArmed: boolean
  isStopped: boolean
  isOutputPermitted: boolean
  events: SafetyEvent[]
}
