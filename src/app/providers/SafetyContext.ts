import { createContext, useContext } from 'react'
import type { SafetyEvent, SafetyState } from '@/common/types/safety.types'

export interface SafetyContextValue {
  safetyState: SafetyState
  isArmed: boolean
  isStopped: boolean
  isOutputPermitted: boolean
  events: SafetyEvent[]
  emergencyStop: (detail?: string) => void
  arm: () => boolean
  disarm: (detail?: string) => void
  reset: () => void
}

export const SafetyContext = createContext<SafetyContextValue | null>(null)

export function useSafety(): SafetyContextValue {
  const ctx = useContext(SafetyContext)
  if (!ctx) throw new Error('useSafety must be used within SafetyProvider')
  return ctx
}
