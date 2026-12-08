import { describe, it, expect, beforeEach, vi } from 'vitest'
import { projectStorage } from '@/services/project/ProjectStorage'

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value }),
    removeItem: vi.fn((key: string) => { delete store[key] }),
    clear: vi.fn(() => { store = {} }),
  }
})()

Object.defineProperty(global, 'localStorage', { value: localStorageMock })

describe('ProjectStorage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-28T10:00:00.000Z'))
    localStorageMock.clear()
    vi.clearAllMocks()
  })

  it('creates a project with versioned schema defaults', () => {
    const project = projectStorage.create('Test Project')
    expect(project.version).toBe(1)
    expect(project.name).toBe('Test Project')
    expect(project.id).toMatch(/^proj_/)
    expect(project.config.signalSource).toBe('synthetic-eeg')
    expect(project.config.outputDevice).toBe('virtual-led')
    expect(project.programXml).toBe('')

    const spikerProject = projectStorage.create('Spiker Project', {
      signalSource: 'spikerbit',
      outputDevice: 'spikerbit-servo',
    })
    expect(spikerProject.config.signalSource).toBe('spikerbit')
    expect(spikerProject.config.outputDevice).toBe('spikerbit-servo')
  })

  it('retrieves created project by id', () => {
    const created = projectStorage.create('My Project')
    const found = projectStorage.getById(created.id)
    expect(found).toBeDefined()
    expect(found?.name).toBe('My Project')
  })

  it('returns all projects sorted by updatedAt desc', () => {
    projectStorage.create('Project A')
    vi.advanceTimersByTime(1000)
    projectStorage.create('Project B')
    const all = projectStorage.getAll()
    expect(all.length).toBe(2)
    expect(all[0]?.name).toBe('Project B')
    expect(all[1]?.name).toBe('Project A')
  })

  it('updates and deletes a project cleanly', () => {
    const project = projectStorage.create('Original Name')
    const updated = projectStorage.update(project.id, { name: 'Updated Name' })
    expect(updated?.name).toBe('Updated Name')
    expect(updated?.id).toBe(project.id)

    projectStorage.delete(project.id)
    expect(projectStorage.getById(project.id)).toBeUndefined()
  })

  it('exports and imports valid JSON while rejecting malformed input', () => {
    const created = projectStorage.create('Exportable')
    const json = projectStorage.exportJson(created.id)
    expect(json).not.toBeNull()

    const imported = projectStorage.importJson(json!)
    expect(imported.name).toBe('Exportable')
    expect(imported.id).not.toBe(created.id)

    expect(() => projectStorage.importJson('not json')).toThrow()
    expect(() => projectStorage.importJson('{"foo": "bar"}')).toThrow()
  })

  it('trims whitespace and falls back for empty project name', () => {
    expect(projectStorage.create('  Trimmed  ').name).toBe('Trimmed')
    expect(projectStorage.create('').name).toBe('Untitled Project')
  })
})
