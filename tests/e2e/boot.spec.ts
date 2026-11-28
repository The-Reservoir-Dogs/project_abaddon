import { expect, test } from '@playwright/test'

test('boots the canvas and storage worker without a campaign floor', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText('Engine ready. No campaign floor loaded.', { timeout: 20_000 })
  expect(await page.locator('canvas#world').evaluate(canvas => canvas instanceof HTMLCanvasElement && canvas.width > 0 && canvas.height > 0)).toBe(true)
})
