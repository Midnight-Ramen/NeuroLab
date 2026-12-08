import { test, expect } from '@playwright/test'

test.describe('Phase 2 Signal Lab Workflows', () => {
  test('switches EEG/EMG/Combined modes cleanly without horizontal overflow', async ({ page }) => {
    await page.goto('/signal-lab')
    await expect(page.getByText(/Synthetic preview data only/i)).toBeVisible()
    await expect(page.getByRole('heading', { name: /EEG — 8-Channel Acquisition/i })).toBeVisible()
    await expect(page.getByText(/Welch Power Spectral Density/i)).toBeVisible()

    // Switch preset from Alpha Dominant to Beta Dominant
    const presetSelect = page.getByLabel('EEG waveform preset')
    await presetSelect.selectOption('beta-focused')
    await expect(presetSelect).toHaveValue('beta-focused')

    // Switch to EMG mode
    await page.getByRole('tab', { name: 'EMG' }).click()
    await expect(page.getByRole('heading', { name: /EMG — Muscle Signal Acquisition/i })).toBeVisible()

    // Switch to Combined mode
    await page.getByRole('tab', { name: 'COMBINED' }).click()
    await expect(page.getByRole('heading', { name: /EEG — 8-Channel Acquisition/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /EMG — Muscle Signal Acquisition/i })).toBeVisible()

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth
    })
    expect(hasOverflow).toBe(false)
  })

  test('runs calibration wizard and persists threshold locally across reload', async ({ page }) => {
    await page.goto('/signal-lab?mode=emg')
    await page.getByRole('button', { name: /Run Calibration Wizard/i }).click()
    const dialog = page.getByRole('dialog', { name: /Local Baseline Calibration/i })
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: /Set Resting Preview/i }).click()
    await dialog.getByRole('button', { name: /Capture Rest Baseline/i }).click()
    await expect(dialog.getByRole('button', { name: /Capture Active & Save/i })).toBeEnabled({ timeout: 4000 })

    await dialog.getByRole('button', { name: /Set Active Preview/i }).click()
    await dialog.getByRole('button', { name: /Capture Active & Save/i }).click()
    await expect(dialog.getByText(/Just Saved/i)).toBeVisible({ timeout: 4000 })
    await dialog.getByRole('button', { name: /^Done$/i }).click()

    await expect(page.getByText('Calibrated', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Calibrated', { exact: true })).toBeVisible()
  })

  test('records a synthetic session and plays it back cleanly', async ({ page }) => {
    await page.goto('/signal-lab')
    await page.getByRole('button', { name: /Record Local Session/i }).click()
    await page.waitForTimeout(450)
    await page.getByRole('button', { name: /Stop & Save/i }).click()

    const playBtn = page.getByRole('button', { name: /Play Session/i })
    await expect(playBtn).toBeEnabled()
    await playBtn.click()

    const playbackRegion = page.getByRole('region', { name: /Recorded session playback/i })
    await expect(playbackRegion).toBeVisible()
    await playbackRegion.getByRole('button', { name: /Exit Playback/i }).click()
    await expect(playbackRegion).toHaveCount(0)
  })

  test('disarms armed test output on signal dropout (>750 ms stale) and never auto-rearms', async ({ page }) => {
    await page.goto('/signal-lab')
    await page.getByRole('button', { name: /Arm Test Output/i }).click()
    await expect(page.getByText('Armed', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: /Simulate Dropout/i }).click()
    await expect(page.getByRole('alert')).toContainText(/Signal Stale \/ Dropout Detected/i, {
      timeout: 3000,
    })
    await expect(page.getByText('Safe (Disabled)')).toBeVisible()
    await expect(page.getByRole('button', { name: /Arm Test Output/i })).toBeDisabled()

    await page.getByRole('button', { name: /Restore Signal/i }).click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    // Safety Rule #5: recovery never automatically rearms
    await expect(page.getByText('Safe (Disabled)')).toBeVisible()
  })
})
