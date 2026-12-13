import { test, expect } from '@playwright/test'

test('launches synthetic modes and opens device help with a keyboard', async ({ page }) => {
  for (const [name, mode] of [['Brain Signals', 'eeg'], ['Muscle Signals', 'emg']] as const) {
    await page.goto('/')
    const tile = page.getByRole('button', { name: new RegExp(name) })
    await tile.focus()
    await expect(tile).toBeFocused()
    await tile.press('Enter')
    await expect(page.getByRole('tab', { selected: true })).toContainText(mode.toUpperCase())
    await expect(page.getByLabel('Input Source')).toHaveValue('synthetic-' + mode)
  }
  await page.goto('/')
  await page.getByRole('button', { name: /Devices Choose/ }).click()
  const guide = page.getByRole('button', { name: /^Hummingbird Robotics kit/ })
  await expect(page.getByText('Setup Instructions')).toBeHidden()
  await guide.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('Troubleshooting')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(guide).toBeFocused()
  await page.getByRole('button', { name: 'Station settings' }).click()
  await expect(page.getByLabel('Bluetooth Code')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Safety', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('STOP')
  await page.keyboard.press('Shift+Tab')
  const stop = page.getByRole('button', { name: /Emergency stop/i })
  await expect(stop).toBeFocused()
  await stop.click()
  await expect(page.getByRole('alert')).toContainText('Emergency STOP active')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Safety stopped/i })).toBeVisible()
})

test('four classroom devices with two signal simulations', async ({page}) => {
  await page.goto('/devices')
  const main = page.getByRole('main')
  await expect(main.getByRole('button')).toHaveCount(6) // four devices, station settings and safety
  await expect(main).not.toContainText(/micro:bit|Hiwonder|ESP32|Onboard Servo|Virtual Devices|Synthetic/)
  for (const [device, mode] of [['BrainBit','eeg'], ['Spiker:bit','emg']]) {
    await main.getByRole('button', { name: new RegExp('^' + device) }).press('Enter')
    await expect(main.getByRole('button', { name: 'Live device' })).toHaveAttribute('aria-pressed','true')
    if (mode === 'emg') await expect(main.getByText(/AA batteries only/)).toBeVisible()
    await main.getByRole('button', { name: 'Simulation', exact:true }).click()
    await expect(main.getByLabel('Input Source')).toHaveValue('synthetic-' + mode)
    await expect(main.getByRole('heading', {name: new RegExp(mode.toUpperCase() + ' .*Acquisition')})).toBeVisible()
    await main.getByRole('button', { name:'Devices', exact:true }).click()
  }
})
