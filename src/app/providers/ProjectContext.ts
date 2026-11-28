import { createContext, useContext } from 'react'
import type {
  OutputDeviceType,
  Project,
  ProjectConfig,
  SignalSourceType,
} from '@/common/types/project.types'

export interface ProjectContextValue {
  currentProject: Project | null
  recentProjects: Project[]
  activeSignalSource: SignalSourceType
  activeOutputDevice: OutputDeviceType
  setActiveSignalSource: (source: SignalSourceType) => void
  setActiveOutputDevice: (device: OutputDeviceType) => void
  createProject: (name: string, config?: Partial<ProjectConfig>) => Project
  openProject: (id: string) => void
  updateProject: (updates: Partial<Project>) => void
  closeProject: () => void
  deleteProject: (id: string) => void
  importProject: (jsonText: string) => Project
  exportProject: (id: string) => string | null
  clearAllProjects: () => void
}

export const ProjectContext = createContext<ProjectContextValue | null>(null)

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext)
  if (!ctx) throw new Error('useProject must be used within ProjectProvider')
  return ctx
}
