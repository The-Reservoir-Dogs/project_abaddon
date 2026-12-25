import { expect, test } from '@playwright/test'

test('Zolom dialogue leaves the SQL toolbar clickable', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('./')
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await page.getByRole('button', { name: 'Help Zolom' }).click()
  await expect(page.getByRole('region', { name: 'Zolom' })).toContainText(
    'find any server in your place',
  )

  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeVisible()
})
