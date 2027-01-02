import { test, expect } from '@playwright/test'
import { observeGameClock } from './game-clock'

test.describe('EMG-01 Spiker:bit Device Testing Interface', () => {
  test('renders Spiker:bit testing panel, virtual actuators, and safe disabled defaults without horizontal overflow', async ({
    page,
  }) => {
    // Linux Chrome may omit Web Bluetooth. Exercise the supported path deterministically.
    await page.addInitScript(() => Object.defineProperty(navigator, 'bluetooth', {
      value: { requestDevice: async () => { throw new DOMException('Cancelled', 'NotFoundError') } },
    }))
    await page.goto('/devices')
    await expect(page.getByRole('button', { name: 'Connect Spiker:bit' })).toBeHidden()
    await page.getByRole('button', { name: /^Spiker:bit Muscle/ }).click()
    await expect(page.getByText('Incoming Packet Visualizer (Raw RX / TX)')).toBeHidden()
    await page.getByText('Bluetooth diagnostics and troubleshooting', { exact: true }).click()
    await page.getByText('Signal and firmware details', { exact: true }).click()
    await expect(
      page.getByRole('heading', { name: /^Spiker:bit$/i }),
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
    await page.getByRole('button', {name:'Devices', exact:true}).click()
    await page.getByRole('button', {name:/^Spiker:bit Muscle/}).click()
    await expect(page.getByRole('button', {name:'Connect Spiker:bit',exact:true})).toBeFocused()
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

test('unsupported browsers keep Connect disabled and focus accessible Bluetooth guidance', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'bluetooth', { value: undefined }))
  await page.goto('/devices')
  await page.getByRole('button', { name: /^Spiker:bit Muscle/ }).click()
  await expect(page.getByRole('button', { name: 'Connect Spiker:bit', exact: true })).toBeDisabled()
  await expect(page.getByText(/Web Bluetooth API is unavailable/)).toBeFocused()
})

for (const bench of [false, true]) {
test(`mock ${bench ? 'instructor' : 'authenticated'} variant streams a local envelope through Devices and Signal Lab`, async ({ page }) => {
  await page.addInitScript((bench) => {
    const tx = Object.assign(new EventTarget(), {
      startNotifications: async () => {}, stopNotifications: async () => {},
      value: new DataView(new ArrayBuffer(0)),
    })
    const emit = (line: string) => {
      tx.value = new DataView(new TextEncoder().encode(line + '\n').buffer)
      tx.dispatchEvent(new Event('characteristicvaluechanged'))
    }
    let seq = 0
    let timer = 0
    const rx = {
      async writeValueWithResponse(data: ArrayBuffer) {
        const cmd = new TextDecoder().decode(data).trim()
        const root = document.documentElement
        if (cmd === 'I') emit(bench ? 'H,1,emg,1.0.0,NL-SB-EMG-OPEN,emg-env,none' : 'H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0')
        if (cmd.startsWith('P,')) root.dataset.ping = 'yes'
        if (cmd === 'S,1') {
          root.dataset.starts = String(Number(root.dataset.starts ?? 0) + 1)
          const started = performance.now()
          timer = window.setInterval(() => {
            // Simulate a delivery gap, not a frozen acquisition clock.
            if (root.dataset.freeze) return
            const power = root.dataset.jitter ? (seq % 2 ? '100' : '300') : root.dataset.power ?? '100'
            emit('E,' + (++seq) + ',' + power + ',' + Math.round(performance.now() - started))
          }, 40)
        }
        if (cmd === 'S,0' || cmd === 'X') { window.clearInterval(timer); timer = 0 }
        if (cmd === 'W,1') { root.dataset.armed = 'yes'; emit('K,1,1,0,0') }
        if (cmd === 'W,0') emit('K,' + (timer ? 1 : 0) + ',0,0,0')
        if (cmd.startsWith('L,')) root.dataset.led = cmd
        if (cmd.startsWith('M,')) root.dataset.servo = cmd
      },
    }
    const service = { getCharacteristic: async (uuid: string) => uuid.startsWith('6e400002') ? tx : rx }
    const device = Object.assign(new EventTarget(), {
      id: 'mock', name: 'BBC micro:bit [abcde]',
      gatt: { connect: async () => ({ connected: true, getPrimaryService: async () => service }) },
    })
    window.addEventListener('mock-board-loss', () => {
      window.clearInterval(timer)
      device.dispatchEvent(new Event('gattserverdisconnected'))
    })
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => {
      const { dataset } = document.documentElement
      dataset.picks = String(Number(dataset.picks ?? 0) + 1)
      return device
    } } })
  }, bench)
  const gameBench = process.env.NEUROLAB_GAME_BENCH === '1'
  await page.goto('/devices')
  await page.getByRole('button', { name: /^Spiker:bit Muscle/ }).click()
  const button = (name: RegExp) => page.getByRole('button', { name })
  const root = page.locator('html')
  await button(/^Connect Spiker:bit$/).click()
  if (bench && process.env.VITE_INSTRUCTOR_EMG !== '1') {
    await expect(page.getByRole('alert').filter({ hasText: /NL-SB-EMG-OPEN is instructor-only/ })).toBeVisible()
    const arm = page.getByRole('button', { name: /^Arm Physical Outputs$/, includeHidden: true })
    await expect(arm).toBeHidden()
    await expect(arm).toBeDisabled()
    await expect(root).not.toHaveAttribute('data-armed')
    await expect(root).not.toHaveAttribute('data-starts')
    return
  }
  if (!bench) await button(/matches my board/).click()
  await button(/^Start Stream$/).click()
  await button(/Capture Rest/).click()
  await expect(page.getByText(/Rest captured/)).toBeVisible()
  await page.evaluate(() => { document.documentElement.dataset.power = '500' })
  await button(/Capture Flex/).click()
  await expect(page.getByText(/Session only: rest 100.0, flex 500.0/)).toBeVisible()
  await page.evaluate(() => { document.documentElement.dataset.power = '300' })
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  await expect(page.getByText('Virtual LED ON')).toBeVisible()
  await expect(root).not.toHaveAttribute('data-armed')
  if (gameBench) {
    const waitForRespawn = await observeGameClock(page)
    await page.getByRole('link', {name:'Game Studio', exact:true}).click()
    await page.getByRole('button', { name: 'NeuroJump' }).click()
    await page.getByLabel('Input source').selectOption('live')
    await expect(page.getByLabel('Session diagnostics')).toContainText('ready')
    if (bench) { await expect(button(/^Play$/)).toBeDisabled(); return }
    await button(/^Play$/).click()
    const power = (n: number) => page.evaluate(n => { document.documentElement.dataset.power = String(n) }, n)
    await power(100)
    await expect(page.getByText('Live activation 0%', {exact:true})).toBeVisible()
    await page.waitForTimeout(450)
    await power(500)
    await expect(page.getByText(/Jumps 1$/)).toBeVisible()
    await page.evaluate(() => { document.documentElement.dataset.freeze = 'yes' })
    await expect(page.getByLabel('Session diagnostics')).toContainText('paused')
    await page.evaluate(() => { delete document.documentElement.dataset.freeze })
    await button(/^Resume$/).click()
    await page.waitForTimeout(500)
    await waitForRespawn()
    await expect(page.getByText(/Jumps 1$/)).toBeVisible()
    await power(100)
    await expect(page.getByText('Live activation 0%', { exact:true })).toBeVisible()
    await page.waitForTimeout(450)
    await power(500)
    await expect(page.getByText(/Jumps 2$/)).toBeVisible()
    if (process.env.NEUROLAB_TEST_DISCONNECT === '1') {
      await page.evaluate(() => window.dispatchEvent(new Event('mock-board-loss')))
      await expect(page.getByLabel('Session diagnostics')).toContainText('paused')
      await expect(button(/^Resume$/)).toBeDisabled()
    }
    await page.getByRole('button', {name:'STOP', exact:true}).click()
    await expect(page.getByLabel('Session diagnostics')).toContainText('paused')
    await expect(button(/^Resume$/)).toBeDisabled()
    await expect(root).toHaveAttribute('data-picks','1')
    await expect(root).toHaveAttribute('data-starts','1')
    await expect(root).not.toHaveAttribute('data-servo')
    return
  }
  if (bench) {
    const heart = button(/^LED row 1 col 2$/)
    await expect(heart).toBeDisabled()
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('90°', { exact: true })).toBeVisible()
    await page.locator('[data-live="true"]').screenshot({ path: 'logs/virtual-' + test.info().project.name + '.png' })
    const flickered = await heart.evaluate(async cell => {
      let changed = false
      const observer = new MutationObserver(() => { changed = true })
      observer.observe(cell, { attributes: true, attributeFilter: ['aria-pressed'] })
      const { dataset } = document.documentElement
      dataset.jitter = 'yes'
      await new Promise(resolve => setTimeout(resolve, 600))
      delete dataset.jitter
      observer.disconnect()
      return changed
    })
    expect(flickered).toBe(false)
    await expect(page.getByText('90°', { exact: true })).toBeVisible()
    await expect(page.getByText('50%', { exact: true })).toBeVisible()
    await page.evaluate(() => { document.documentElement.dataset.power = '180' })
    await expect(page.getByText('36°', { exact: true })).toBeVisible()
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    const manual = page.getByText('Manual Testing', { exact: true })
    await expect(button(/^Heart$/)).toBeHidden()
    await manual.click()
    await expect(heart).toBeEnabled()
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    await button(/^Heart$/).click()
    await page.evaluate(() => { document.documentElement.dataset.power = '100' })
    await page.getByLabel('Virtual and test servo angle').fill('120')
    await expect(page.getByText('120° (0–180°)')).toBeVisible()
    await manual.click()
    await expect(heart).toBeDisabled()
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByText('0°', { exact: true })).toBeVisible()
    await page.evaluate(() => { document.documentElement.dataset.power = '180' })
    await expect(page.getByText('36°', { exact: true })).toBeVisible()
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    await page.evaluate(() => { document.documentElement.dataset.power = '300' })
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText(/Instructor only: unencrypted/)).toBeVisible()
    for (const name of [/^Arm Physical Outputs$/, /Send LED to Board/, /Move Servo/]) {
      const control = page.getByRole('button', { name, includeHidden: true })
      await expect(control).toBeHidden()
      await expect(control).toBeDisabled()
    }
    await expect(root).toHaveAttribute('data-ping', 'yes')
    await expect(root).not.toHaveAttribute('data-led')
  } else {
  await button(/^Arm Physical Outputs$/).click()
  await button(/^Heart$/).click()
  await button(/Send LED to Board/).click()
  await expect(root).toHaveAttribute('data-led', /^L,/)
  await expect(button(/Move Servo/)).toBeDisabled()
  await button(/Disarm Physical Outputs/).click()
  }
  await page.locator('a[href="/signal-lab"]').first().click()
  await expect(page.getByLabel('Input Source')).toHaveValue('spikerbit')
  await expect(page.getByText('50.0%', { exact: true }).first()).toBeVisible()
  await page.evaluate(() => { document.documentElement.dataset.power = '400' })
  await expect(page.getByText('75.0%', { exact: true }).first()).toBeVisible()
  await expect(root).toHaveAttribute('data-picks', '1')
  await page.evaluate(() => { document.documentElement.dataset.power = '300' })
  await expect(page.getByText('50.0%', { exact: true }).first()).toBeVisible()
  await expect(button(/Record Local Session/)).toBeDisabled()
  await page.locator('details').filter({hasText: 'EMG target 25 Hz'}).locator('summary').click()
  await expect(page.getByText('EMG target 25 Hz')).toBeVisible()
  await expect(button(/Simulate Dropout/)).toBeDisabled()
  await expect(root).toHaveAttribute('data-starts', '1')
  await expect(root).not.toHaveAttribute('data-servo')
  expect(await page.evaluate(() => localStorage.getItem('neurolab:calibration:emg'))).toBeNull()
  await page.getByRole('link', { name: 'Code Studio', exact: true }).click()
  const run = page.getByRole('button', { name: 'Run', exact: true })
  await expect(run).toBeDisabled()
  await page.getByLabel('Preview input').selectOption('live')
  await page.getByLabel('Starter activities').selectOption({ label: 'Muscle servo' })
  await run.click()
  await expect(page.getByText('90°', { exact: true })).toBeVisible()
  await expect(root).toHaveAttribute('data-picks', '1')
  await expect(root).toHaveAttribute('data-starts', '1')
  await expect(root).not.toHaveAttribute('data-servo')
  await page.evaluate(() => { document.documentElement.dataset.freeze = 'yes' })
  await expect(page.locator('main aside strong').first()).toHaveText('0°')
  await expect(run).toBeDisabled()
  await page.evaluate(() => { delete document.documentElement.dataset.freeze })
  await expect(run).toBeEnabled()
  await expect(page.locator('main aside strong').first()).toHaveText('0°')
  await page.getByRole('link', {name:'Game Studio', exact:true}).click()
  await expect(page.getByText(/Live signals stay out of games/)).toBeVisible()
  await expect(button(/^Play$/)).toBeDisabled()
  await page.getByRole('link', {name:'Signal Lab', exact:true}).click()
  await expect(page.getByText('50.0%', { exact:true }).first()).toBeVisible()
  await expect(root).toHaveAttribute('data-starts','1')
  await expect(root).not.toHaveAttribute('data-servo')
  if (bench) {
    await page.locator('a[href="/devices"]').first().click()
    await button(/^Spiker:bit Muscle/).click()
    await expect(page.getByText('90°', { exact: true })).toBeVisible()
    await page.evaluate(() => { document.documentElement.dataset.freeze = 'yes' })
    const heart = button(/^LED row 1 col 2$/)
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByText('90°', { exact: true })).toBeHidden()
    await expect(page.getByText('Manual Testing', { exact: true })).toBeHidden()
    await page.evaluate(() => { delete document.documentElement.dataset.freeze })
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    await button(/Emergency stop/i).click()
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByText('90°', { exact: true })).toBeHidden()
    await button(/^Disconnect$/).click()
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    await expect(root).not.toHaveAttribute('data-led')
    await expect(root).not.toHaveAttribute('data-servo')
  }
})
}
