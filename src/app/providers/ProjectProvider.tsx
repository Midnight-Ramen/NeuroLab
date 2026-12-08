import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type {
  OutputDeviceType,
  Project,
  ProjectConfig,
  SignalSourceType,
} from '@/common/types/project.types'
import { projectStorage } from '@/services/project/ProjectStorage'
import { diagnosticsService } from '@/services/diagnostics/DiagnosticsService'
import { ProjectContext, type ProjectContextValue } from './ProjectContext'

const ACTIVE_PROJECT_KEY = 'neurolab:active-project-id'

interface ProjectProviderProps {
  children: ReactNode
}

export function ProjectProvider({ children }: ProjectProviderProps) {
  const [currentProject, setCurrentProject] = useState<Project | null>(() => {
    try {
      const savedId = localStorage.getItem(ACTIVE_PROJECT_KEY)
      return savedId ? (projectStorage.getById(savedId) ?? null) : null
    } catch {
      return null
    }
  })
  const [recentProjects, setRecentProjects] = useState<Project[]>([])
  const [sessionSignalSource, setSessionSignalSource] =
    useState<SignalSourceType>('synthetic-eeg')
  const [sessionOutputDevice, setSessionOutputDevice] =
    useState<OutputDeviceType>('virtual-led')

  useEffect(() => {
    setRecentProjects(projectStorage.getAll())
  }, [])

  const persistActiveId = (id: string | null) => {
    try {
      if (id) localStorage.setItem(ACTIVE_PROJECT_KEY, id)
      else localStorage.removeItem(ACTIVE_PROJECT_KEY)
    } catch {
      // Storage unavailable
    }
  }

  const activeSignalSource = currentProject?.config.signalSource ?? sessionSignalSource
  const activeOutputDevice = currentProject?.config.outputDevice ?? sessionOutputDevice

  const createProject = useCallback(
    (name: string, config?: Partial<ProjectConfig>): Project => {
      const project = projectStorage.create(name, {
        signalSource: config?.signalSource ?? sessionSignalSource,
        outputDevice: config?.outputDevice ?? sessionOutputDevice,
        ...config,
      })
      setRecentProjects(projectStorage.getAll())
      setCurrentProject(project)
      persistActiveId(project.id)
      diagnosticsService.log('project', 'Project created', `Created "${project.name}"`, 'good')
      return project
    },
    [sessionOutputDevice, sessionSignalSource],
  )

  const openProject = useCallback((id: string) => {
    const project = projectStorage.getById(id)
    if (project) {
      projectStorage.touch(id)
      const refreshed = projectStorage.getById(id) ?? project
      setCurrentProject(refreshed)
      persistActiveId(refreshed.id)
      setRecentProjects(projectStorage.getAll())
      diagnosticsService.log('project', 'Project opened', `Opened "${refreshed.name}"`, 'info')
    }
  }, [])

  const updateProject = useCallback(
    (updates: Partial<Project>) => {
      if (!currentProject) return
      const updated = projectStorage.update(currentProject.id, updates)
      if (updated) {
        setCurrentProject(updated)
        setRecentProjects(projectStorage.getAll())
      }
    },
    [currentProject],
  )

  const setActiveSignalSource = useCallback(
    (source: SignalSourceType) => {
      setSessionSignalSource(source)
      if (currentProject) {
        const updated = projectStorage.update(currentProject.id, {
          config: { ...currentProject.config, signalSource: source },
        })
        if (updated) {
          setCurrentProject(updated)
          setRecentProjects(projectStorage.getAll())
        }
      }
      diagnosticsService.log('signal', 'Input source selected', `Active input: ${source}`, 'info')
    },
    [currentProject],
  )

  const setActiveOutputDevice = useCallback(
    (device: OutputDeviceType) => {
      setSessionOutputDevice(device)
      if (currentProject) {
        const updated = projectStorage.update(currentProject.id, {
          config: { ...currentProject.config, outputDevice: device },
        })
        if (updated) {
          setCurrentProject(updated)
          setRecentProjects(projectStorage.getAll())
        }
      }
      diagnosticsService.log('device', 'Output selected', `Active output: ${device}`, 'info')
    },
    [currentProject],
  )

  const closeProject = useCallback(() => {
    setCurrentProject(null)
    persistActiveId(null)
  }, [])

  const deleteProject = useCallback(
    (id: string) => {
      projectStorage.delete(id)
      if (currentProject?.id === id) {
        setCurrentProject(null)
        persistActiveId(null)
      }
      setRecentProjects(projectStorage.getAll())
      diagnosticsService.log('project', 'Project deleted', `Removed project ${id}`, 'warn')
    },
    [currentProject],
  )

  const importProject = useCallback((jsonText: string): Project => {
    const project = projectStorage.importJson(jsonText)
    setRecentProjects(projectStorage.getAll())
    setCurrentProject(project)
    persistActiveId(project.id)
    diagnosticsService.log('project', 'Project imported', `Imported "${project.name}"`, 'good')
    return project
  }, [])

  const exportProject = useCallback((id: string): string | null => {
    return projectStorage.exportJson(id)
  }, [])

  const clearAllProjects = useCallback(() => {
    projectStorage.clear()
    setCurrentProject(null)
    persistActiveId(null)
    setRecentProjects([])
    diagnosticsService.log('project', 'Storage cleared', 'Removed all local projects', 'warn')
  }, [])

  const value: ProjectContextValue = {
    currentProject,
    recentProjects,
    activeSignalSource,
    activeOutputDevice,
    setActiveSignalSource,
    setActiveOutputDevice,
    createProject,
    openProject,
    updateProject,
    closeProject,
    deleteProject,
    importProject,
    exportProject,
    clearAllProjects,
  }

  return (
    <ProjectContext.Provider value={value}>
      {children}
    </ProjectContext.Provider>
  )
}
