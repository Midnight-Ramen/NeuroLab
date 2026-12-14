import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// Never serve the opt-in instructor build from the standard dist directory.
const baseURL = 'http://127.0.0.1:5188'
export default defineConfig({
  ...base,
  testMatch: ['**/spikerbit.spec.ts', '**/queued-output.spec.ts'],
  reporter: 'list',
  use: { ...base.use, baseURL },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5188 --strictPort --outDir logs/instructor-preview',
    url: baseURL,
  },
})
