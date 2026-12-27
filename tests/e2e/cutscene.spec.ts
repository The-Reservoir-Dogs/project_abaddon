import { expect, test } from '@playwright/test'
import { openMenu } from './story.ts'

test('the opening cut scene plays once per run and replays after a floor reset', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('./')
  const cutscene = page.getByRole('dialog', { name: 'The Revelation' })
  const anonymous = page.getByRole('region', { name: 'Anonymous' })
  await expect(cutscene).toBeVisible({ timeout: 30_000 })
  await expect(cutscene.getByText('The world in 2045')).toBeAttached()
  await expect(anonymous).toBeHidden()

  const caption = cutscene.getByText('The world in 2045')
  await caption.scrollIntoViewIfNeeded()
  await caption.evaluate((node) =>
    node.parentElement?.scrollIntoView({ block: 'center' }),
  )
  await expect(caption).toHaveCSS('opacity', '1')
  await page.keyboard.press('End')
  await cutscene.getByRole('button', { name: 'Begin' }).click()
  await expect(cutscene).toBeHidden()
  await expect(anonymous).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Skip tutorials' }).click()
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
  await expect(
    page.getByRole('button', { name: 'Run', exact: true }),
  ).toBeEnabled()

  await page.reload()
  await expect(anonymous).toBeVisible({ timeout: 30_000 })
  await expect(cutscene).toBeHidden()

  await openMenu(page)
  await page.getByRole('button', { name: 'Reset Ground Floor' }).click()
  await page.getByRole('button', { name: 'Reset floor', exact: true }).click()
  await expect(cutscene).toBeVisible({ timeout: 30_000 })
  await page.keyboard.press('Escape')
  await expect(cutscene).toBeHidden()
  await expect(anonymous).toBeVisible()
})

test('a gamepad scrolls the cut scene and skips it', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const pad = {
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    }
    Object.defineProperty(window, 'testPad', { value: pad })
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    document.hasFocus = () => true
  })
  await page.goto('./')
  const cutscene = page.getByRole('dialog', { name: 'The Revelation' })
  await expect(cutscene).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => {
    ;(window as unknown as { testPad: { axes: number[] } }).testPad.axes[1] = 1
  })
  await expect
    .poll(() => page.locator('.cutscene-scroll').evaluate((n) => n.scrollTop), {
      timeout: 30_000,
    })
    .toBeGreaterThan(200)
  await page.evaluate(() => {
    const { buttons } = (
      window as unknown as { testPad: { buttons: { pressed: boolean }[] } }
    ).testPad
    buttons[9].pressed = true
  })
  await expect(cutscene).toBeHidden()
  await expect(
    page.getByRole('button', { name: 'SQL editor (E)' }),
  ).toBeEnabled({ timeout: 30_000 })
  await expect(page.locator('#menu')).toBeHidden()
})

test('advancing with a gamepad jumps when motion is reduced', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const pad = {
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    }
    const behaviors: unknown[] = []
    const scrollBy = Element.prototype.scrollBy
    Element.prototype.scrollBy = function (...args: unknown[]) {
      const [options] = args
      if (typeof options === 'object')
        behaviors.push((options as ScrollToOptions).behavior)
      return Reflect.apply(scrollBy, this, args)
    }
    Object.assign(window, { testPad: pad, behaviors })
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    document.hasFocus = () => true
  })
  await page.goto('./')
  await expect(
    page.getByRole('dialog', { name: 'The Revelation' }),
  ).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => {
    const { buttons } = (
      window as unknown as { testPad: { buttons: { pressed: boolean }[] } }
    ).testPad
    buttons[0].pressed = true
  })
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { behaviors: string[] }).behaviors,
      ),
    )
    .toEqual(['auto'])
})
