import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'

test('negotiates across origins, STOP requires resume, reload requires reconnect, switches games',async ({page}) => {
  await page.goto('/game-studio')
  const status = page.getByLabel('Session diagnostics')
  await expect(status).toContainText('ready')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await expect(status).toContainText('playing')
  await page.getByRole('button',{name:/Emergency stop/}).click()
  await expect(status).toContainText('paused')
  await expect(page.getByRole('button',{name:'Resume'})).toBeDisabled()
  await page.getByRole('button',{name:'Reset to safe state'}).click()
  await expect(status).toContainText('paused')
  await page.getByRole('button',{name:'Resume'}).click()
  const frame = page.frames().find(f=>f.url().startsWith('http://127.0.0.1:4174/mock.html'))!
  await frame.evaluate(()=>location.reload())
  await expect(status).toContainText('closed')
  await page.getByRole('button',{name:'Reconnect'}).click()
  await expect(status).toContainText('ready')
  await page.getByLabel('Game library').selectOption('tempo')
  await expect(status).toContainText('ready')
  await expect(page.getByLabel('Action',{exact:true}).locator('option')).toHaveCount(1)
  await page.getByRole('link',{name:'Signal Lab',exact:true}).first().click()
  await expect(page.locator('iframe')).toHaveCount(0)
})
test('samples active workspace frame scheduling and captures both viewports', async ({page},info) => {
  const dir='logs/phase2-audit/studio'
  await mkdir(dir,{recursive:true})
  for(const route of ['signal-lab','game-studio']) {
    await page.goto('/'+route)
    if(route==='game-studio') await page.getByRole('button',{name:'Start',exact:true}).click()
    else await page.getByRole('tab',{name:'COMBINED'}).click()
    const samples = await page.evaluate(()=>new Promise<number[]>(resolve=>{
      const intervals:number[]=[]; let last=performance.now(); const start=last
      function frame(now:number){ if(now>last) intervals.push(now-last);last=now
        if(now-start>=3000) resolve(intervals);else requestAnimationFrame(frame) }
      requestAnimationFrame(frame)
    }))
    expect(samples.length).toBeGreaterThan(0)
    const mean = samples.reduce((a,b)=>a+b,0)/samples.length
    const result={route,viewport:page.viewportSize(),samples:samples.length,meanMs:mean,p95Ms:samples.sort((a,b)=>a-b)[Math.floor(samples.length*.95)]}
    await writeFile(dir+'/'+route+'-'+info.project.name+'.json',JSON.stringify(result))
    await page.screenshot({path:dir+'/'+route+'-'+info.project.name+'.png'})
    if(route==='game-studio') await expect(page.getByLabel('Session diagnostics')).toContainText('playing')
  }
})
