import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './src/tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 2,
  timeout: 45_000,
  reporter: [['list'], ['json', { outputFile: 'logs/phase2-audit/workflow-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    channel: 'chrome',
  },
  projects: [
    {
      name: 'chrome-1366',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1366, height: 768 } },
    },
    {
      name: 'chrome-1600',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1600, height: 900 } },
    },
    {
      name: 'chrome-1920',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: [{
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174/mock.html',
    reuseExistingServer: !process.env.CI,
  }, {
    command:
      process.platform === 'win32'
        ? 'npm.cmd run preview -- --host 127.0.0.1 --port 4173'
        : 'npm run preview -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  }],
})
