import type { ReactNode } from 'react'
import { ProjectProvider } from './ProjectProvider'
import { SafetyProvider } from './SafetyProvider'

interface AppProvidersProps {
  children: ReactNode
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <SafetyProvider>
      <ProjectProvider>
        {children}
      </ProjectProvider>
    </SafetyProvider>
  )
}
