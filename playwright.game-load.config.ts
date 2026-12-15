import base from './playwright.config'

// Reserve one worker for the sustained workload while the other runs the game cases.
export default {
  ...base,
  workers: 2,
  reporter: 'list' as const,
  projects: [
    { ...base.projects![0], testMatch: '**/session-lifecycle.spec.ts', grep: /sustained Combined/ },
    ...base.projects!.map((project) => ({ ...project, testMatch: '**/game-studio.spec.ts' })),
  ],
}
