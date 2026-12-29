import { expect, test } from '@playwright/test'
import { startGame } from './story.ts'

test('the caller box speaks while a line streams and Skip reveals it first', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startGame(page)
  const call = page.locator('#call')
  const unspoken = () =>
    page.evaluate(() => {
      const [range] = CSS.highlights.get('unspoken') ?? []
      return range?.toString().length ?? 0
    })
  await expect(call).toContainText('Anonymous')
  await expect(call).toHaveAttribute('data-speaking', 'false')

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(call).toContainText('Zolom')
  await expect(call).toHaveAttribute('data-speaking', 'false')
  await page.getByRole('button', { name: 'Next', exact: true }).click()

  await expect(call).toHaveAttribute('data-speaking', 'true')
  const backdrop = () =>
    page.locator('.subtitle').evaluate((node) => {
      const { width, height } = getComputedStyle(node, '::before')
      return {
        width: parseFloat(width),
        height: parseFloat(height),
        full: node.clientHeight,
      }
    })
  await expect
    .poll(async () => {
      const { height, full } = await backdrop()
      return height / full
    })
    .toBeLessThan(0.6)
  const uncovered = await page.evaluate(() => {
    const subtitle = document.querySelector('.subtitle')!
    const [hidden] = CSS.highlights.get('unspoken')! as unknown as Set<Range>
    const spoken = new Range()
    spoken.setStart(hidden.startContainer, 0)
    spoken.setEnd(hidden.startContainer, hidden.startOffset)
    return (
      spoken.getBoundingClientRect().right -
      subtitle.getBoundingClientRect().left -
      parseFloat(getComputedStyle(subtitle, '::before').width)
    )
  })
  expect(uncovered).toBeLessThanOrEqual(0)
  const before = await unspoken()
  expect(before).toBeGreaterThan(0)
  await expect.poll(unspoken).toBeLessThan(before)
  await page.screenshot({ path: test.info().outputPath('speaking.png') })
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(call).toHaveAttribute('data-speaking', 'false')
  expect(await unspoken()).toBe(0)
  await expect
    .poll(async () => {
      const { height, full } = await backdrop()
      return height / full
    })
    .toBe(1)
  const frame = (await page.locator('.call-screen').boundingBox())!
  const map = (await page.locator('#minimap').boundingBox())!
  expect(Math.abs(frame.y - map.y)).toBeLessThan(3)
  expect(Math.abs(frame.width - map.width)).toBeLessThan(3)
  expect(Math.abs(frame.x - (1280 - map.x - map.width))).toBeLessThan(3)
  await page.screenshot({ path: test.info().outputPath('spoken.png') })
  await expect(page.locator('#lines')).toContainText('I got rid of my chip')

  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.locator('#lines')).toContainText('bring humanity back')
  await page.getByRole('button', { name: 'Help Zolom' }).click()
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await expect(call).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('editor.png') })
  await page.setViewportSize({ width: 1000, height: 720 })
  await expect(call).toBeHidden()
})

test('speech pauses behind the menu, hands focus on and respects display settings', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startGame(page)
  const call = page.locator('#call')
  const skip = page.getByRole('button', { name: 'Skip', exact: true })
  const next = page.getByRole('button', { name: 'Next', exact: true })
  const unspoken = () =>
    page.evaluate(() => CSS.highlights.get('unspoken')?.size ?? 0)
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await expect(next).toBeVisible()

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await next.click()
  await expect(skip).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(call).toHaveAttribute('data-speaking', 'false')
  await page.waitForTimeout(6_000)
  expect(await unspoken()).toBe(1)
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(call).toHaveAttribute('data-speaking', 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(next).toBeVisible()
  expect(await unspoken()).toBe(0)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await next.click()
  await skip.focus()
  const help = page.getByRole('button', { name: 'Help Zolom' })
  await expect(help).toBeFocused()
  await help.click()
  await expect(skip).toBeVisible()
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(skip).toBeHidden()
  expect(await unspoken()).toBe(0)
})
