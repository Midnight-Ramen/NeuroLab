import {
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import type { SafetySnapshot } from '@/common/types/safety.types'
import { safetyManager } from '@/services/safety/SafetyManager'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { SafetyContext, type SafetyContextValue } from './SafetyContext'

const subscribeSafety = (listener: () => void) => safetyManager.subscribe(listener)
const getSafetySnapshot = (): SafetySnapshot => safetyManager.getSnapshot()

interface SafetyProviderProps {
  children: ReactNode
}

export function SafetyProvider({ children }: SafetyProviderProps) {
  const snapshot = useSyncExternalStore(subscribeSafety, getSafetySnapshot, getSafetySnapshot)

  const emergencyStop = useCallback((detail?: string) => {
    safetyManager.emergencyStop(detail)
    diagnosticsService.log(
      'safety',
      'Emergency STOP',
      detail ?? 'All outputs halted and STOP latch engaged.',
      'error',
    )
  }, [])

  const arm = useCallback(() => {
    const ok = safetyManager.arm()
    diagnosticsService.log(
      'safety',
      ok ? 'Outputs armed' : 'Arm blocked',
      ok
        ? 'Physical/virtual outputs manually armed.'
        : 'Arming blocked — reset STOP latch first.',
      ok ? 'warn' : 'error',
    )
    return ok
  }, [])

  const reset = useCallback(() => {
    safetyManager.reset()
    diagnosticsService.log(
      'safety',
      'Safety reset',
      'STOP latch released to safe (inactive) state.',
      'good',
    )
  }, [])

  const disarm = useCallback((detail?: string) => {
    safetyManager.disarm(detail)
    diagnosticsService.log(
      'safety',
      'Outputs disarmed',
      detail ?? 'Outputs returned to safe (inactive) state.',
      'info',
    )
  }, [])

  const value: SafetyContextValue = {
    safetyState: snapshot.safetyState,
    isArmed: snapshot.isArmed,
    isStopped: snapshot.isStopped,
    isOutputPermitted: snapshot.isOutputPermitted,
    events: snapshot.events,
    emergencyStop,
    arm,
    disarm,
    reset,
  }

  return (
    <SafetyContext.Provider value={value}>
      {children}
    </SafetyContext.Provider>
  )
}
