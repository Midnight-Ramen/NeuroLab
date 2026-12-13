import {test,expect} from '@playwright/test'
test('held UART write cannot release queued LED after STOP', async ({ page }, info) => {
  await page.addInitScript(() => {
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
    let ms = 0
    const rx = {
      async writeValueWithResponse(data: ArrayBuffer) {
        const cmd = new TextDecoder().decode(data).trim()
        const root = document.documentElement
        if(cmd.startsWith('P,') && root.dataset.hold) {
          root.dataset.blocked='yes'
          while(root.dataset.hold) await new Promise(r=>setTimeout(r,15))
        }
        if(cmd==='X') root.dataset.stopped='yes'
        if (cmd === 'I') emit('H,1,emg,1.0.0,NL-SB-EMG,emg-env:led:servo-p0,P0')
        if (cmd === 'S,1') {
          root.dataset.starts = String(Number(root.dataset.starts ?? 0) + 1)
          timer = window.setInterval(() => {
            ms += 40
            if (root.dataset.freeze) return
            emit('E,' + (++seq) + ',' + (root.dataset.power ?? '100') + ',' + ms)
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
      gatt: { connect: async () => ({ connected: true, disconnect: () => {}, getPrimaryService: async () => service }) },
    })
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => device } })
  })
  const external:string[]=[]
  page.on('request',r=>{if(r.url().startsWith('http') && new URL(r.url()).hostname!=='127.0.0.1')external.push(r.url())})
  await page.goto('/devices')
  await page.getByRole('button', { name: 'Open connection wizard' }).click()
  const button = (name: RegExp) => page.getByRole('button', { name })
  const root = page.locator('html')
  await button(/^Connect Spiker:bit$/).click()
  const header = page.locator('header').first()
  await expect(header).toContainText('Spiker:bit (Connected idle)')
  await button(/matches my board/).click()
  await button(/^Start Stream$/).click()
  await expect(header).toContainText('Spiker:bit (Live EMG)')
  await page.evaluate(() => { document.documentElement.dataset.freeze = 'yes' })
  await expect(header).toContainText('Spiker:bit (Stale)')
  await page.evaluate(() => { delete document.documentElement.dataset.freeze })
  await expect(header).toContainText('Spiker:bit (Live EMG)')
  await button(/Capture Rest/).click()
  await expect(page.getByText(/Rest captured/)).toBeVisible()
  await page.evaluate(() => { document.documentElement.dataset.power = '500' })
  await button(/Capture Flex/).click()
  await expect(page.getByText(/Session only: rest 100.0, flex 500.0/)).toBeVisible()
  await page.evaluate(() => { document.documentElement.dataset.power = '300' })
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  await expect(page.getByText('Virtual LED ON')).toBeVisible()
  await expect(root).not.toHaveAttribute('data-armed')
  await expect(page.locator('meter').filter({visible:true}).first()).toHaveAttribute('value','90')
  await page.getByLabel('Spiker:bit live muscle power graph').scrollIntoViewIfNeeded()
  await page.screenshot({path:'logs/devices-'+info.project.name+'.png'})
  await button(/^Arm Physical Outputs$/).click()
  await button(/^Heart$/).click()
  await page.evaluate(()=>{document.documentElement.dataset.hold='yes'})
  await button(/^Ping UART$/).click()
  await expect(root).toHaveAttribute('data-blocked','yes')
  await button(/Send LED to Board/).click()
  await page.getByRole('button',{name:/Emergency stop/i}).click()
  await expect(page.getByText('STOP Latched',{exact:true})).toBeVisible()
  await expect(root).not.toHaveAttribute('data-led')
  await page.evaluate(()=>{delete document.documentElement.dataset.hold})
  await expect(root).toHaveAttribute('data-stopped','yes')
  await expect(root).not.toHaveAttribute('data-led')
  await expect(header).toContainText('Spiker:bit (Stopped)')
  await button(/^Disconnect$/).click()
  await expect(header).toContainText('Spiker:bit (Disconnected)')
  expect(external).toEqual([])
})
