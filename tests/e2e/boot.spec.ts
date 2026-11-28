import { expect, test } from '@playwright/test'

test('boots the WebGL2 renderer and storage worker without a campaign floor', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('status')).toHaveText('Engine ready. No campaign floor loaded.', { timeout: 20_000 })
  const canvas = page.locator('canvas#world')
  const renderWidth = () => canvas.evaluate(element => {
    const gl = (element as HTMLCanvasElement).getContext('webgl2')
    return gl?.drawingBufferWidth ?? 0
  })
  const initialWidth = await renderWidth()
  expect(initialWidth).toBeGreaterThan(0)
  await page.setViewportSize({ width: 480, height: 640 })
  await expect.poll(renderWidth).toBeLessThan(initialWidth)
  expect(await renderWidth()).toBeGreaterThan(0)
})
