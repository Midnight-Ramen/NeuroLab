import { test, expect } from '@playwright/test'

test.describe('Project Persistence', () => {
  test('creates a new project, persists across reload, and opens via Open Project modal', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /New Project/i }).first().click()
    await page.getByLabel('Project name').fill('Test Biosignal Project')
    await page
      .getByRole('dialog', { name: 'Create New Project' })
      .getByRole('button', { name: /^Create Project$/i })
      .click()

    await expect(page).toHaveURL(/\/code-studio/)
    await expect(page.locator('header').getByText('Test Biosignal Project')).toBeVisible()

    // Navigate back home and verify recent project list persists after reload
    await page.getByRole('link', { name: 'Home' }).click()
    await expect(page.locator('main').getByText('Test Biosignal Project')).toBeVisible()

    await page.reload()
    await expect(page.locator('main').getByText('Test Biosignal Project')).toBeVisible()

    // Open via Open Project modal
    await page.getByRole('button', { name: /Open Project/i }).click()
    await expect(page.getByRole('dialog', { name: 'Open Project' })).toBeVisible()
    await page.getByRole('dialog').getByText('Test Biosignal Project').click()
    await expect(page).toHaveURL(/\/code-studio/)
  })
})
