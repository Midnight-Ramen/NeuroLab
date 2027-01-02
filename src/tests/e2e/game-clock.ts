import { expect, type Page } from '@playwright/test'

// An obstacle collision temporarily prevents jumping. Hold activation until
// the game's state packets show a new attempt; never inject private game state.
export async function observeGameClock(page: Page) {
  await page.evaluate(() => {
    window.addEventListener('message', event => {
      if (event.origin !== 'http://127.0.0.1:4175' || event.data?.event !== 'state') return
      const data = document.documentElement.dataset
      const elapsed = event.data.payload.elapsedSeconds
      if (elapsed < Number(data.gameTime)) data.restarts = String(Number(data.restarts ?? 0) + 1)
      data.gameTime = String(elapsed)
    })
  })
  const restarts = () => page.evaluate(() => Number(document.documentElement.dataset.restarts ?? 0))
  return async () => {
    const start = await restarts()
    await expect.poll(restarts, { timeout: 15000, intervals: [50, 100] }).toBeGreaterThan(start)
  }
}
