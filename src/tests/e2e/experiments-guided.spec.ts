import { test, expect } from '@playwright/test'

test.describe('EXP-01 Three Guided Neuroscience Experiments', () => {
  test('runs Experiment 1 (Alpha Waves), checks inconclusive gate, Experiment 2 (Blinks), and Experiment 3 (Brain vs Muscle)', async ({
    page,
  }) => {
    const externalRequests: string[] = []
    page.on('request', (req) => {
      const url = req.url()
      if (!url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url)
      }
    })

    // 1. Exploring Alpha Waves (Eyes Open vs Eyes Closed)
    await page.goto('/experiments')
    await page.getByRole('button', { name: /Exploring Alpha Waves \(Eyes Open vs Eyes Closed\)/i }).click()
    await page.getByRole('button', { name: /Launch Guided Experiment/i }).click()

    await expect(page.getByText('Synthetic Preview Data')).toBeVisible()
    await expect(page.getByText(/do not measure attention, intelligence, or relaxation/i)).toBeVisible()

    // Select O1 and test quick 3s Eyes Open -> Eyes Closed trial
    await page.getByRole('button', { name: /^O1 \(/ }).click()
    await page.getByLabel('Stage duration seconds').selectOption('3')
    await page.getByRole('button', { name: /Start Eyes Open/i }).click()
    await expect(page.getByRole('button', { name: /Start Eyes Closed/i })).toBeEnabled({ timeout: 6000 })
    await page.getByRole('button', { name: /Start Eyes Closed/i }).click()

    await expect(page.getByText('Trial 1')).toBeVisible({ timeout: 6000 })
    await expect(page.getByRole('img', { name: /Bar chart comparing Eyes Open versus Eyes Closed alpha power/i })).toBeVisible()

    // Toggle loose contact to verify Inconclusive reporting in live gate + Trial 2
    await page.getByLabel(/Simulate loose contact/i).check()
    await expect(page.getByText(/Inconclusive: simulated channel quality is poor/i)).toBeVisible()
    await page.getByRole('button', { name: /Run Trial 2: Eyes Open/i }).click()
    await expect(page.getByRole('button', { name: /Start Eyes Closed/i })).toBeEnabled({ timeout: 6000 })
    await page.getByRole('button', { name: /Start Eyes Closed/i }).click()
    await expect(page.getByText('Trial 2')).toBeVisible({ timeout: 6000 })
    await expect(page.getByText('Inconclusive', { exact: true }).first()).toBeVisible()
    await page.getByLabel(/Simulate loose contact/i).uncheck()

    // Answer reflection check
    await page.getByRole('radio', { name: /Mark the trial Inconclusive/i }).click()
    await expect(page.getByText(/Response checked locally/i)).toBeVisible()

    // 2. Blinks and Electrical Artifacts
    await page.getByRole('button', { name: 'Experiments', exact: true }).click()
    await page.getByRole('button', { name: /Blinks and Electrical Artifacts/i }).click()
    await page.getByRole('button', { name: /Launch Guided Experiment/i }).click()

    await expect(page.getByText(/Fp1 \(Sim\) \(Left Forehead\)/i)).toBeVisible()
    await expect(page.getByText(/Fp2 \(Sim\) \(Right Forehead\)/i)).toBeVisible()
    await page.getByRole('button', { name: /Capture Stage Snapshot/i }).click()
    await page.getByRole('button', { name: /2\. Intentional Blinking/i }).click()
    await page.getByRole('button', { name: /Capture Stage Snapshot/i }).click()
    await page.getByRole('button', { name: /3\. Movement & Noise/i }).click()
    await expect(page.getByRole('cell', { name: 'Stillness baseline' })).toBeVisible()
    await expect(page.getByRole('cell', { name: 'Intentional blinking' })).toBeVisible()

    // 3. Brain vs. Muscle + virtual challenge + STOP guard
    await page.getByRole('button', { name: 'Experiments', exact: true }).click()
    await page.getByRole('button', { name: /Brain vs\. Muscle/i }).click()
    await page.getByRole('button', { name: /Launch Guided Experiment/i }).click()

    await expect(page.getByText(/Simulated EMG Practice/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Instructor Spiker:bit Demo/i })).toHaveCount(0)

    await page.getByLabel('Virtual challenge threshold').fill('40')
    await page.getByRole('button', { name: /Strong Flex/i }).click()
    await expect(page.getByText(/Virtual LED: GREEN ON/i)).toBeVisible({ timeout: 5000 })

    // Emergency STOP resets virtual output immediately
    await page.getByRole('button', { name: /Emergency stop/i }).click()
    await expect(page.getByText(/Emergency STOP is active/i)).toBeVisible()
    await expect(page.getByText(/Virtual LED: OFF/i)).toBeVisible()
    await expect(page.getByText(/Virtual Servo: 0°/i)).toBeVisible()
    await page.getByRole('button', { name: /Safety stopped/i }).click()

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(hasHorizontalOverflow).toBe(false)
    expect(externalRequests).toEqual([])
  })
})

test('guided navigation restores the Signal Lab preset and respects paused input', async ({ page }) => {
  await page.goto('/signal-lab?mode=eeg')
  const preset = page.getByLabel('EEG waveform preset')
  await preset.selectOption('beta-focused')
  const experiments = page.getByRole('link', { name: 'Experiments', exact: true })
  const launch = page.getByRole('button', { name: /Launch Guided Experiment/ })
  await experiments.click()
  await page.getByRole('button', { name: /Blinks and Electrical Artifacts/ }).click()
  await launch.click()
  await page.getByRole('button', { name: /Intentional Blinking/ }).click()
  await page.getByRole('link', { name: 'Signal Lab', exact: true }).click()
  await expect(preset).toHaveValue('beta-focused')
  await page.getByRole('button', { name: 'Pause Stream', exact: true }).click()
  await experiments.click()
  await launch.click()
  await page.getByRole('button', { name: 'Return to Simulation' }).click()
  await expect(page.getByText('Synthetic Preview Data')).toBeVisible()
  await expect(page.getByRole('button', {name: /Start Eyes Open/})).toBeEnabled()
})

test('STOP cancels the unfinished alpha trial past its original deadline', async ({page}) => {
  await page.goto('/experiments')
  await page.getByRole('button', {name:/Launch Guided Experiment/}).click()
  await page.getByLabel('Stage duration seconds').selectOption('3')
  const start = page.getByRole('button', {name:/Start Eyes Open/})
  await start.click()
  await page.getByRole('button', {name:/Emergency stop/i}).click()
  await page.getByRole('button', {name:/Safety stopped/i}).click()
  await page.waitForTimeout(3400)
  await expect(start).toBeEnabled()
  await expect(page.getByRole('button', {name:/Start Eyes Closed/})).toBeDisabled()
  await expect(page.getByText('Trial 1', {exact:true})).toHaveCount(0)
})
