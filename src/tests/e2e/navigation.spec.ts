import { test, expect } from '@playwright/test'

const PRIMARY_ROUTES = [
  { name: 'Home', url: '/', checkText: 'Turn signals into possibilities.' },
  { name: 'Signal Lab', url: '/signal-lab', checkText: 'Synthetic preview data only.' },
  { name: 'Code Studio', url: '/code-studio', checkText: 'Blockly Programming Workspace' },
  { name: 'Simulator', url: '/simulator', checkText: 'Environments' },
  { name: 'Devices', url: '/devices', checkText: 'BrainBit Headband Pro' },
  { name: 'Experiments', url: '/experiments', checkText: 'Understanding Brain Signals' },
  { name: 'Settings', url: '/settings', checkText: 'Classroom Station Identification' },
  { name: 'Help & Docs', url: '/help', checkText: 'Getting Started (No Hardware Required)' },
]

test.describe('Navigation & Layout', () => {
  test('all primary and secondary workspaces load with zero horizontal overflow', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/NeuroLab/)

    for (const route of PRIMARY_ROUTES) {
      await page.getByRole('link', { name: route.name }).click()
      await expect(page).toHaveURL(new RegExp(`${route.url === '/' ? '/$' : route.url}`))
      await expect(page.getByText(route.checkText).first()).toBeVisible()

      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth
      })
      expect(hasOverflow).toBe(false)
    }
  })

  test('sidebar collapse toggle persists and restores', async ({ page }) => {
    await page.goto('/')
    const toggleBtn = page.getByRole('button', { name: /collapse sidebar/i })
    await toggleBtn.click()
    await expect(page.locator('nav')).toHaveClass(/collapsed/)

    const expandBtn = page.getByRole('button', { name: /expand sidebar/i })
    await expandBtn.click()
    await expect(page.locator('nav')).not.toHaveClass(/collapsed/)
  })

  test('emergency STOP engages latch and resets manually', async ({ page }) => {
    await page.goto('/')
    const stopBtn = page.getByRole('button', { name: /emergency stop/i })
    await expect(stopBtn).toBeVisible()
    await stopBtn.click()

    await expect(page.getByRole('alert')).toContainText(/Emergency STOP active/i)
    await page.getByRole('button', { name: /Safety stopped/i }).click()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})
