import { test, expect, type Page } from '@playwright/test'
import { defaults } from '../src/store/settings'
type Pair = [number, number]
async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  return async (type: 'touchStart' | 'touchEnd' | 'touchMove', ...points: Pair[]) => {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  }
}
async function open(page: Page) {
  const touch = await fingers(page)
  await touch('touchStart', [105, 380], [285, 380])
  for (let i = 1; i <= 14; i++) {
    await page.waitForTimeout(33)
    const t = (-i * Math.PI) / 26,
      x = 90 * Math.cos(t),
      y = 90 * Math.sin(t)
    await touch('touchMove', [195 - x, 380 - y], [195 + x, 380 + y])
  }
  await touch('touchEnd')
  await expect(page.getByText('Roll Dice')).toHaveCount(0)
  await page.waitForTimeout(1050)
}
async function enter(page: Page) {
  for (let i = 0; i < 5; i++) await page.touchscreen.tap(195, 30)
  const touch = await fingers(page)
  await touch('touchStart', [195, 810])
  await expect(page.getByText('Enter PIN')).toBeVisible()
  await touch('touchEnd')
  await page.keyboard.type('0000')
  await expect(page.getByText('Enter PIN')).toBeVisible()
  await page.keyboard.type('7319')
  await expect(page.getByText('Performance tools')).toBeVisible()
}
async function start(page: Page, custom = {}) {
  await page.addInitScript(
    (s) => {
      if (!localStorage.getItem('roller.settings'))
        localStorage.setItem('roller.settings', JSON.stringify(s))
    },
    {
      ...defaults,
      minRoll: 800,
      maxRoll: 800,
      persist: true,
      accessTime: 500,
      openSpeed: 2,
      speed: 2,
      resetTime: 500,
      ...custom,
    },
  )
  await page.goto('/')
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Die showing 5')
  await expect(page.locator('.error')).toHaveCount(0)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
}
async function pending(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('roller.pending') || 'null'))
}
async function select(page: Page) {
  const touch = await fingers(page)
  await touch('touchStart', [340, 721])
  await page.waitForTimeout(800)
  await touch('touchEnd')
  expect(await pending(page)).toMatchObject({ face: 6, left: 2 })
}
// Sample the browser's composited image, including WebGL with a non-preserved buffer.
async function colorCount(page: Page, full = false) {
  const png = (await page.screenshot()).toString('base64')
  return page.evaluate(
    async ({ data, full }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + data
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 390
      canvas.height = 844
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, 390, 844)
      const arr = ctx.getImageData(40, full ? 214 : 290, 310, full ? 418 : 207).data
      let red = 0,
        blue = 0,
        black = 0
      for (let i = 0; i < arr.length; i += 4) {
        const [r, g, b] = [arr[i], arr[i + 1], arr[i + 2]]
        if (r > g + 60 && r > b + 60) red++
        if (b > r + 90 && b > g + 30) blue++
        if (Math.max(r, g, b) < 70) black++
      }
      return { red, blue, black }
    },
    { data: png, full },
  )
}
test('production cache supports offline launches, persisted settings and rolling', async ({
  page,
  context,
}) => {
  await start(page)
  await page.getByRole('button', { name: 'Mute sound' }).tap()
  await expect(page.getByRole('button', { name: 'Enable sound' })).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Enable sound' })).toBeVisible()
  const deck = await page.evaluate(async () => {
    const names = await caches.keys(),
      cache = await caches.open(names.find((n) => n.startsWith('dice:'))!)
    return (await cache.keys()).filter(
      (k) => k.url.endsWith('.svg') && k.url.includes('assets/cards/'),
    ).length
  })
  expect(deck).toBe(56)
  await page.getByText('Roll Dice').tap()
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Rolling')
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', /Die showing [1-6]/)
  await open(page)
  expect((await colorCount(page)).red).toBeGreaterThan(350)
})
test('a hold survives reload, clips repeated inputs and commits once on roll three', async ({
  page,
}) => {
  await start(page)
  await select(page)
  await page.reload()
  await page.getByText('Roll Dice').tap()
  await page.touchscreen.tap(195, 390)
  await page.waitForTimeout(120)
  await page.reload()
  expect(await pending(page)).toMatchObject({ face: 6, left: 2 })
  for (let i = 1; i <= 3; i++) {
    if (i === 2) await page.touchscreen.tap(195, 405)
    else await page.getByText('Roll Dice').tap()
    await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Rolling')
    await page.touchscreen.tap(195, 697)
    await expect(page.locator('canvas')).toHaveAttribute('aria-label', /Die showing [1-6]/)
    if (i < 3) expect((await pending(page)).left).toBe(2 - i)
  }
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Die showing 6')
  expect(await pending(page)).toBeNull()
})
test('touch unlock, hidden art, blue back, court face, reverse and quick reset', async ({
  page,
}) => {
  await start(page, { card: 'Hq', back: 'Blue' })
  await select(page)
  const before = await colorCount(page)
  expect(before.red).toBe(0)
  await open(page)
  const tray = await colorCount(page)
  expect(tray.blue).toBeGreaterThan(before.blue + 350)
  expect(tray.red).toBe(0)
  const tap = async (x = 195) => {
    await page.touchscreen.tap(x, 422)
    await page.waitForTimeout(510)
  }
  await tap()
  const held = await colorCount(page, true)
  await tap()
  const half = await colorCount(page, true)
  expect(held.blue).toBeGreaterThan(tray.blue * 2)
  expect(half.blue).toBeGreaterThan(held.blue * 1.4)
  expect(half.red).toBe(0)
  await tap()
  const face = await colorCount(page, true)
  expect(face.red).toBeGreaterThan(500)
  expect(face.black).toBeGreaterThan(500)
  await tap()
  expect((await colorCount(page, true)).blue).toBeGreaterThan(half.blue * 1.6)
  for (let i = 0; i < 5; i++) await tap(18)
  await expect(page.getByText('Roll Dice')).toBeVisible()
  expect((await pending(page)).left).toBe(2)
  const touch = await fingers(page)
  await touch('touchStart', [110, 378], [250, 378], [190, 422])
  await page.waitForTimeout(650)
  await touch('touchEnd')
  expect(await pending(page)).toBeNull()
})
test('PIN, profile, 52-card selection and isolated rehearsal stay private', async ({ page }) => {
  await start(page)
  await select(page)
  await enter(page)
  await page.getByText('Playing card').tap()
  await expect(page.locator('.suit button')).toHaveCount(52)
  await page.getByRole('button', { name: '9 of diamonds' }).tap()
  await page.getByLabel('Card back').selectOption('Blue')
  await page.getByLabel('Back', { exact: true }).tap()
  await page.getByText('Profiles & transfer').tap()
  await page.getByPlaceholder('Profile name').fill('Example')
  await page.getByText('Save', { exact: true }).tap()
  await expect(page.locator('.profile').filter({ hasText: 'Example' })).toBeVisible()
  await page.getByLabel('Back', { exact: true }).tap()
  await page.getByText('Performance tools').tap()
  await page.getByText('Rehearsal').tap()
  await expect(page.locator('.zones div')).toHaveCount(6)
  await page.getByText('Roll Dice').tap()
  await page.waitForTimeout(1100)
  await page.getByLabel('End test').tap()
  await page.getByText('Done').tap()
  await expect(page.locator('.zones,.panel,.practice')).toHaveCount(0)
  expect(await pending(page)).toMatchObject({ face: 6, left: 2 })
  await page.reload()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('roller.settings')!)),
  ).toMatchObject({ card: 'D9', back: 'Blue' })
})
