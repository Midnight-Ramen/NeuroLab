import { defineConfig, devices } from '@playwright/test'

/** Portable runner for the untouched original six browser audit cases at all established sizes. */
export default defineConfig({
  testDir: './logs/phase2-audit', testMatch: 'browser-audit.spec.ts',
  workers: 1, retries: 0, timeout: 30_000,
  reporter: [['list'], ['json', { outputFile: 'logs/phase2-audit/browser-results.json' }]],
  outputDir: 'test-results/audit',
  use: { baseURL: 'http://127.0.0.1:4173', channel: 'chrome', screenshot: 'only-on-failure' },
  projects: [1366, 1600, 1920].map(width => ({ name: `audit-${width}`,
    use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width, height: width === 1366 ? 768 : width === 1600 ? 900 : 1080 } } })),
  webServer: {
    command: `${process.platform === 'win32' ? 'npm.cmd' : 'npm'} run preview -- --host 127.0.0.1 --port 4173`,
    url: 'http://127.0.0.1:4173', reuseExistingServer: false,
  },
})
