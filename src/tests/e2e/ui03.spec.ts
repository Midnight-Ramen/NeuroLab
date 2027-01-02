import { expect, test } from '@playwright/test'

test('simulator selections and STOP clear motor speed without resuming', async ({ page }) => {
  await page.goto('/simulator')
  await page.getByRole('button', {name: 'Virtual Servo'}).click()
  const value = page.getByRole('slider')
  await value.press('End')
  await expect(value).toHaveValue('180')
  await page.getByRole('button', {name: 'Virtual Motor'}).click()
  await expect(value).toHaveValue('0')
  await value.press('End')
  await expect(value).toHaveValue('100')
  await page.getByRole('button', {name:/Emergency stop/}).click()
  await expect(value).toBeDisabled()
  await expect(value).toHaveValue('0')
  await page.getByRole('button',{name:'Reset to safe state'}).click()
  await expect(value).toHaveValue('0')
})

test('Code Studio returns to synthetic input without running', async ({page}) => {
  await page.goto('/code-studio')
  await page.getByLabel('Preview input').selectOption('live')
  await page.getByRole('button', {name:'Return to Simulation'}).click()
  await expect(page.getByLabel('Preview input')).toHaveValue('synthetic')
  await expect(page.getByRole('button',{name:'Run',exact:true})).toBeEnabled()
})
