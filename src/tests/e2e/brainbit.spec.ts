import { test, expect } from '@playwright/test'

test.describe('EEG-02 BrainBit Headband Pro Devices & Signal Lab Integration', () => {
  test('renders BrainBit workspace, channel selection, STOP guard, and Signal Lab live handoff cleanly', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'bluetooth', {
        value: {
          getAvailability: async () => true,
          requestDevice: async () => {
            throw new DOMException('Cancelled', 'NotFoundError')
          },
        },
      }),
    )

    await page.goto('/devices')
    await page.getByRole('button', { name: /^BrainBit Brain activity/ }).click()

    await expect(
      page.getByRole('heading', { name: /BrainBit Headband Pro \(8-Channel EEG\)/i }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Connect BrainBit', exact: true })).toBeFocused()
    await expect(page.getByRole('button', { name: 'Connect BrainBit', exact: true })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Disconnect', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Start EEG', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Check Contact', exact: true })).toBeDisabled()

    // Channel toggles O2..Fp1
    await expect(page.getByText('8/8 visible')).toBeVisible()
    await page.getByRole('checkbox', { name: 'Show channel O2' }).uncheck()
    await expect(page.getByText('7/8 visible')).toBeVisible()
    await page.getByRole('button', { name: 'All 8', exact: true }).click()
    await expect(page.getByText('8/8 visible')).toBeVisible()

    // STOP inhibition banner appears when STOP engaged
    await page.getByRole('button', { name: /Emergency stop/i }).click()
    await expect(
      page.getByText(/Emergency STOP is active — BrainBit acquisition is inhibited/i),
    ).toBeVisible()
    await page.getByRole('button', { name: /Safety stopped/i }).click()

    // Open in Signal Lab switches seamlessly without requiring reconnection
    await page.getByRole('button', { name: 'Open Signal Lab', exact: true }).click()
    await expect(page.getByLabel('Input Source')).toHaveValue('brainbit')
    await expect(page.getByText(/BrainBit Headband Pro Hardware Mode/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Record Local Session/i })).toBeDisabled()
    await expect(page.getByRole('button', { name: /Export JSON/i })).toBeDisabled()

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(hasHorizontalOverflow).toBe(false)
  })
})
