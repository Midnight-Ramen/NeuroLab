import { test, expect } from '@playwright/test'
test('Code Studio: edit, run, save, reopen and cancel virtual outputs', async ({ page }, info) => {
  await page.goto('/code-studio')
  const main = page.locator('main')
  const run = main.getByRole('button', { name: 'Run', exact: true })
  const stop = main.getByRole('button', { name: 'Stop', exact: true })
  const starter = main.getByLabel('Starter activities')
  await expect(run).toBeEnabled()
  const slider = main.getByLabel('Synthetic muscle contraction')
  await slider.press('End')
  await run.click()
  await expect(main.getByLabel('Matrix heart')).toBeVisible()
  await page.screenshot({ path: 'logs/code01-' + info.project.name + '.png' })
  await slider.press('Home')
  await expect(main.getByLabel('Matrix clear')).toBeVisible()
  await stop.click()
  await starter.selectOption({ label: 'Muscle servo' })
  await slider.press('End')
  await run.click()
  await expect(main.locator('aside strong').first()).not.toHaveText('0°')
  await stop.click()
  await expect(main.locator('aside strong').first()).toHaveText('0°')
  await main.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(main.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await expect(main.locator('.blocklyWorkspace').first()).toBeVisible()
  await run.click()
  await expect(main.locator('aside strong').first()).not.toHaveText('0°')
  await starter.selectOption({ label: 'Alpha motor' })
  await run.click()
  await expect(main.locator('aside strong').nth(1)).not.toHaveText('0%')
  await page.getByRole('button', { name: /Emergency stop/i }).click()
  await expect(run).toBeDisabled()
  await expect(main.locator('aside strong').nth(1)).toHaveText('0%')
  await page.getByRole('link', { name: 'Home' }).click()
  await page.getByRole('link', { name: 'Code Studio' }).click()
  await expect(run).toBeDisabled()
})
test('Blockly toolbox and panel resizing', async ({ page }) => {
  await page.goto('/code-studio')
  const tools = page.locator('.blocklyToolbox')
  await expect(tools).toBeVisible()
  const width = await tools.evaluate((e) => e.clientWidth)
  await page.getByLabel('Resize toolbox').press('ArrowRight')
  await expect.poll(() => tools.evaluate((e) => e.clientWidth)).toBe(width + 10)
  await page.locator('.blocklyToolboxCategory').filter({ hasText: 'Timing' }).click()
  const block = page.locator('.blocklyFlyout .blocklyDraggable').first()
  await expect(block).toBeVisible()
  const rect = (await block.boundingBox())!
  await page.mouse.move(rect.x + 14, rect.y + 15)
  await page.mouse.down()
  await page.mouse.move(815, 470, { steps: 20 })
  await page.mouse.up()
  await expect(page.getByText('Unsaved')).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  const run = page.getByRole('button', { name: 'Run', exact: true })
  await run.click()
  await expect(page.getByText('Running', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(run).toBeEnabled()
  await expect(page.getByLabel('Matrix clear')).toBeVisible()
})
test('local JSON import rejects unknown blocks and restores a downloaded workspace', async ({ page }) => {
  await page.goto('/code-studio')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download project' }).click()
  const path = await (await download).path()
  const open = page.locator('main').getByRole('button', { name: 'Open', exact: true })
  const file = page.getByLabel('Import JSON project')
  await open.click()
  await file.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        name: 'bad',
        version: 1,
        programXml: JSON.stringify({ version: 1, blocks: [{ type: 'script' }] }),
      }),
    ),
  })
  await expect(page.getByText('Invalid project file')).toBeVisible()
  await page.evaluate(() => {
    const read = File.prototype.text
    File.prototype.text = function () {
      File.prototype.text = read
      return new Promise<string>((resolve) =>
        window.addEventListener('resume-import', () => resolve(read.call(this)), { once: true }),
      )
    }
  })
  await open.click()
  await file.setInputFiles(path)
  await page.getByRole('button', { name: 'Close dialog' }).click()
  await page.evaluate(() => window.dispatchEvent(new Event('resume-import')))
  await open.click()
  await expect(page.getByRole('dialog').getByText('Muscle LED')).toHaveCount(0)
  await file.setInputFiles(path)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('header').getByText('Muscle LED')).toBeVisible()
  await page.locator('main').getByRole('button', { name: 'Run', exact: true }).click()
  await expect(page.getByLabel('Matrix heart')).toBeVisible()
  await page.getByLabel('Preview input').selectOption('live')
  await expect(page.getByLabel('Matrix clear')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeDisabled()
})
