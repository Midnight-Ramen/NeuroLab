import { useEffect, type ReactNode } from 'react'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { ProjectProvider } from './ProjectProvider'
import { SafetyProvider } from './SafetyProvider'

interface AppProvidersProps {
  children: ReactNode
}

export function AppProviders({ children }: AppProvidersProps) {
  useEffect(() => {
    signalRuntime.start()
    return () => signalRuntime.stop()
  }, [])
  return (
    <SafetyProvider>
      <ProjectProvider>
        {children}
      </ProjectProvider>
    </SafetyProvider>
  )
}
