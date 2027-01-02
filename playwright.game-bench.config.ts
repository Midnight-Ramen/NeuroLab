import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// Explicit local bench: the private game must already be served at 4175.
export default defineConfig({
  ...base, webServer: undefined, workers: 1, reporter: 'list',
  use: { ...base.use, baseURL: process.env.RC2_BENCH ? 'http://127.0.0.1:4173' : 'http://localhost:5173' },
  testMatch: ['**/spikerbit.spec.ts', '**/neurojump-local.spec.ts'], grep: /mock .* variant streams|local NeuroJump:/,
  projects: [base.projects![0]],
})
