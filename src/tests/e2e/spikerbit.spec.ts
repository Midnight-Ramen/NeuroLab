import { test, expect } from '@playwright/test'

test.describe('EMG-01 Spiker:bit Device Testing Interface', () => {
  test('renders Spiker:bit testing panel, virtual actuators, and safe disabled defaults without horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/devices')
    await expect(
      page.getByRole('heading', { name: /Spiker:bit BLE Device Testing & Diagnostics/i }),
    ).toBeVisible()
    await expect(page.getByText(/Envelope Only · Raw: Null/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Connect Spiker:bit/i }).first()).toBeVisible()

    // Physical actuator controls remain disabled/safe by default without hardware
    await expect(page.getByRole('button', { name: /Arm Physical Outputs/i })).toBeDisabled()
    await expect(page.getByRole('button', { name: /Move Servo \(P0\)/i })).toBeDisabled()

    // Virtual 5x5 LED matrix and virtual servo controls function offline
    await page.getByRole('button', { name: 'Heart', exact: true }).click()
    await expect(page.getByRole('button', { name: 'LED row 1 col 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const slider = page.getByLabel(/Virtual and test servo angle/i)
    await slider.fill('120')
    await expect(page.getByText('120° (0–180°)')).toBeVisible()

    await expect(
      page.getByRole('heading', { name: /BLE GATT Services & Discovery Inspector/i }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: /Incoming Packet Visualizer/i }),
    ).toBeVisible()
    await expect(page.getByLabel(/BLE discovery filter mode/i)).toBeVisible()
    await expect(page.getByRole('region', {name:'Spiker:bit Wireless BLE Testing Console'}).getByRole('button',{name:'Connect Spiker:bit'})).toBeDisabled()
    await page.getByRole('button', {name:'Open connection wizard'}).click()
    await expect(page.getByLabel('Board sticker (five letters)')).toBeFocused()
    await page.getByLabel('Board sticker (five letters)').fill('popoz')
    await expect(page.getByRole('button', {name:'Connect Spiker:bit',exact:true})).toBeEnabled()

    // Emergency STOP works cleanly cleanly across Devices workspace
    await page.getByRole('button', { name: /Emergency stop/i }).click()
    await expect(page.getByText('STOP Latched', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: /Safety stopped/i }).click()
    await expect(page.getByText('Safe (Read-Only)')).toBeVisible()

    // Signal Lab allows selecting Spiker:bit source cleanly and blocks hardware recording persistence
    await page.goto('/signal-lab?mode=emg')
    const sourceSelect = page.getByLabel('Input Source')
    await sourceSelect.selectOption('spikerbit')
    await expect(page.getByText(/Spiker:bit Hardware BLE Mode/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Record Local Session/i })).toBeDisabled()

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth
    })
    expect(hasOverflow).toBe(false)
  })
})
