import { test, expect } from '@playwright/test'

test.describe('EEG-02 BrainBit Headband Pro Devices & Signal Lab Integration', () => {
  test('renders interactive montage diagram, Standard/Central strap mapping, 6-ch subsets, assembly guide, and collapsed advanced diagnostics', async ({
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
    await expect(page.getByRole('button', { name: 'Disconnect', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Start EEG', exact: true })).toBeDisabled()

    // Advanced diagnostics must be collapsed by default
    await expect(page.getByText(/Teardown Status/i)).toBeHidden()
    await expect(page.getByText('REF / GND (Req)')).toBeVisible()

    // Standard -> Central Strap montage relabels T3/T4 to C3/C4 and preserves SDK slots
    await page.getByRole('button', { name: 'Standard (T3 / T4)' }).click()
    await expect(page.getByRole('button', { name: /^T3,/ })).toBeVisible()
    await page.getByRole('button', { name: 'Central Strap (C3 / C4)' }).click()
    await expect(page.getByRole('button', { name: /^T3,/ })).toBeHidden()

    const c3Button = page.getByRole('button', { name: /^C3,/ })
    await expect(c3Button).toBeVisible()
    await c3Button.click()
    await expect(page.getByRole('heading', { name: /C3 — Left Central/i })).toBeVisible()
    await expect(page.getByText(/SDK slot:.*ch\[5\] \(T3\)/i)).toBeVisible()

    // 6-channel preset excludes C3/C4
    await page.getByRole('button', { name: /6-Ch \(No C3\/C4\)/i }).click()
    await expect(page.getByText(/6\/8 selected/i)).toBeVisible()
    await expect(page.getByText('6/8 visible')).toBeVisible()

    // Restore 8 channels cleanly
    await page.getByRole('button', { name: 'All 8 Channels', exact: true }).click()
    await expect(page.getByText('8/8 visible')).toBeVisible()

    // Headset assembly guide opens manufacturer manual link
    await page.getByText(/Headset Assembly Guide & Official Manual/i).click()
    await expect(
      page.getByRole('link', { name: /BrainBit Headband Pro Manufacturer Page/i }),
    ).toBeVisible()

    // Expanding Advanced Diagnostics reveals telemetry table
    await page.getByText(/Advanced Diagnostics, SDK Stream Telemetry/i).click()
    await expect(page.getByText('Teardown Status')).toBeVisible()

    // STOP inhibition banner appears cleanly
    await page.getByRole('button', { name: /Emergency stop/i }).click()
    await expect(
      page.getByText(/Emergency STOP is active — BrainBit acquisition is inhibited/i),
    ).toBeVisible()
    await page.getByRole('button', { name: /Safety stopped/i }).click()

    // Open Signal Lab carries montage and active channels without reconnecting
    await page.getByRole('button', { name: 'Open Signal Lab', exact: true }).click()
    await expect(page.getByLabel('Input Source')).toHaveValue('brainbit')
    await expect(page.getByText(/BrainBit Headband Pro Hardware Mode/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /^C3,/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Record Local Session/i })).toBeDisabled()
    await expect(page.getByRole('button', { name: /Export JSON/i })).toBeDisabled()

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(hasHorizontalOverflow).toBe(false)

    // Experiments shows the unlocked EXP-01 Exploring Alpha Waves (Eyes Open vs Eyes Closed) activity
    await page.goto('/experiments')
    const eyesOpenCard = page.getByRole('button', {
      name: /Exploring Alpha Waves \(Eyes Open vs Eyes Closed\)/i,
    })
    const future = page.getByRole('button', { name: /Hybrid EEG . EMG Control/ })
    await expect(eyesOpenCard).toBeVisible()
    await expect(future).toBeHidden()
    await page.getByText(/Upcoming activities/).click()
    await expect(eyesOpenCard).toBeVisible()
    await expect(future).toBeVisible()
    await eyesOpenCard.click()
    await expect(
      page.getByRole('heading', { name: /Exploring Alpha Waves \(Eyes Open vs Eyes Closed\)/i }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /Launch Guided Experiment/i })).toBeVisible()
  })
})
