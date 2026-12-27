import { expect, test } from '@playwright/test'
import { answerZolom, startGame } from './story.ts'

test('Zolom dialogue leaves the SQL toolbar clickable', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await startGame(page)
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
  await answerZolom(page)
  await expect(page.getByRole('region', { name: 'Zolom' })).toContainText(
    'find any server in your place',
  )

  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  const editor = page.getByRole('form', { name: 'Database editor' })
  await expect(editor).toBeVisible()
  await expect
    .poll(async () => {
      const subtitle = (await page
        .getByRole('region', { name: 'Zolom' })
        .boundingBox())!
      return subtitle.y + subtitle.height - (await editor.boundingBox())!.y
    })
    .toBeLessThanOrEqual(0)
})
