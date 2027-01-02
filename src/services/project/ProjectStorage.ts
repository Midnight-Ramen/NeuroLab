import {parseProgram} from '../programming/Program'
import type {
  OutputDeviceType,
  Project,
  ProjectConfig,
  SignalSourceType,
} from '@/common/types/project.types'

const STORAGE_KEY = 'neurolab:projects'
const MAX_IMPORT_BYTES = 1_048_576
const MAX_PROJECTS = 100

const VALID_SIGNAL_SOURCES: readonly SignalSourceType[] = [
  'synthetic-eeg',
  'synthetic-emg',
  'brainbit',
  'spikerbit',
  'none',
]

const VALID_OUTPUT_DEVICES: readonly OutputDeviceType[] = [
  'virtual-led',
  'virtual-servo',
  'spikerbit-servo',
  'hummingbird',
  'finch',
  'microbit',
  'esp32',
  'aihand',
  'none',
]

function generateId(): string {
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function now(): string {
  return new Date().toISOString()
}

function sanitizeProject(raw: unknown): Project | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>

  if (typeof record.id !== 'string' || !record.id.trim()) return null
  if (typeof record.name !== 'string') return null

  const configRaw =
    record.config && typeof record.config === 'object'
      ? (record.config as Record<string, unknown>)
      : {}

  const signalSource = VALID_SIGNAL_SOURCES.includes(configRaw.signalSource as SignalSourceType)
    ? (configRaw.signalSource as SignalSourceType)
    : 'synthetic-eeg'

  const outputDevice = VALID_OUTPUT_DEVICES.includes(configRaw.outputDevice as OutputDeviceType)
    ? (configRaw.outputDevice as OutputDeviceType)
    : 'virtual-led'

  const createdAt =
    typeof record.createdAt === 'string' && !Number.isNaN(Date.parse(record.createdAt))
      ? record.createdAt
      : now()
  const updatedAt =
    typeof record.updatedAt === 'string' && !Number.isNaN(Date.parse(record.updatedAt))
      ? record.updatedAt
      : createdAt

  return {
    version: 1,
    id: record.id.trim(),
    name: record.name.trim() || 'Untitled Project',
    createdAt,
    updatedAt,
    config: {
      signalSource,
      outputDevice,
      ...(typeof configRaw.stationId === 'string' && configRaw.stationId.trim()
        ? { stationId: configRaw.stationId.trim() }
        : {}),
    },
    programXml: typeof record.programXml === 'string' ? record.programXml : '',
  }
}

class ProjectStorage {
  private load(): Project[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw) as unknown
      if (!Array.isArray(parsed)) return []
      return parsed
        .map(sanitizeProject)
        .filter((p): p is Project => p !== null)
    } catch {
      return []
    }
  }

  private save(projects: Project[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects.slice(0, MAX_PROJECTS)))
  }

  getAll(): Project[] {
    const items = this.load()
    return items
      .map((item, idx) => ({ item, idx }))
      .sort((a, b) => {
        const diff =
          new Date(b.item.updatedAt).getTime() - new Date(a.item.updatedAt).getTime()
        return diff !== 0 ? diff : b.idx - a.idx
      })
      .map(({ item }) => item)
  }

  getById(id: string): Project | undefined {
    return this.load().find(p => p.id === id)
  }

  create(name: string, config?: Partial<ProjectConfig>): Project {
    const timestamp = now()
    const project: Project = {
      version: 1,
      id: generateId(),
      name: name.trim() || 'Untitled Project',
      createdAt: timestamp,
      updatedAt: timestamp,
      config: {
        signalSource: 'synthetic-eeg',
        outputDevice: 'virtual-led',
        ...config,
      },
      programXml: '',
    }
    const projects = this.load()
    projects.push(project)
    this.save(projects)
    return project
  }

  update(id: string, updates: Partial<Project>): Project | undefined {
    const projects = this.load()
    const index = projects.findIndex(p => p.id === id)
    if (index === -1) return undefined

    const existing = projects[index]
    const next = sanitizeProject({
      ...existing,
      ...updates,
      config: {
        ...existing.config,
        ...(updates.config ?? {}),
      },
      id,
      version: 1,
      updatedAt: now(),
    })

    if (!next) return undefined
    projects[index] = next
    this.save(projects)
    return next
  }

  touch(id: string): void {
    this.update(id, {})
  }

  delete(id: string): void {
    const projects = this.load().filter(p => p.id !== id)
    this.save(projects)
  }

  exportJson(id: string): string | null {
    const project = this.getById(id)
    if (!project) return null
    return JSON.stringify(project, null, 2)
  }

  importJson(jsonText: string): Project {
    if (jsonText.length > MAX_IMPORT_BYTES) {
      throw new Error('Project file exceeds maximum allowed size (1 MB).')
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(jsonText)
    } catch {
      throw new Error('Invalid JSON in project file.')
    }
    if (!parsed || typeof parsed !== 'object' || ('version' in parsed && parsed.version !== 1)) {
      throw new Error('Unsupported project format.')
    }
    if ('programXml' in parsed && parsed.programXml !== '') {
      if (typeof parsed.programXml !== 'string') throw new Error('Invalid program.')
      parseProgram(parsed.programXml)
    }
    const sanitized = sanitizeProject({
      ...(typeof parsed === 'object' && parsed !== null ? parsed : {}),
      id: generateId(),
      updatedAt: now(),
    })
    if (!sanitized) {
      throw new Error('Invalid NeuroLab project schema.')
    }
    const projects = this.load()
    if (projects.length >= MAX_PROJECTS) throw new Error('Project storage is full.')
    projects.push(sanitized)
    this.save(projects)
    return sanitized
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY)
  }
}

export const projectStorage = new ProjectStorage()
