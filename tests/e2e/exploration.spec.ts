import { expect, test } from '@playwright/test'

test('mouse orbits the player and opening SQL releases pointer lock', async ({
  page,
}) => {
  await page.goto('./')
  const canvas = page.getByRole('img', { name: 'Game world' })
  await expect(canvas).toBeFocused({ timeout: 20_000 })
  const inspect = page.getByRole('button', { name: 'Inspect Intake Desk' })
  await expect(inspect).toBeVisible()
  const before = (await inspect.boundingBox())!.x
  await canvas.click({ position: { x: 75, y: 210 } })
  await expect
    .poll(() =>
      canvas.evaluate((element) => document.pointerLockElement === element),
    )
    .toBe(true)
  await canvas.dispatchEvent('mousemove', { movementX: 100 })
  await expect
    .poll(async () => {
      const after = await inspect.boundingBox()
      return after ? Math.abs(after.x - before) : 0
    })
    .toBeGreaterThan(10)
  await page.keyboard.press('e')
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeFocused()
  await expect
    .poll(() => page.evaluate(() => document.pointerLockElement === null))
    .toBe(true)
})

test('unmapped Kzly gamepad walks through a portal and controls SQL', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 15 }, () => ({ pressed: false }))
    const axes = [0, 0, 0, 0, -1, -1, 0, 0]
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [
        {
          id: 'Kzly Gamepad (Vendor: 0079 Product: 181c)',
          mapping: '',
          buttons,
          axes,
        },
      ],
    })
    document.addEventListener('pad-input', (event) => {
      const { axis, button, value } = (event as CustomEvent).detail
      if (axis !== undefined) axes[axis] = value
      if (button !== undefined) buttons[button].pressed = Boolean(value)
    })
  })
  const input = (detail: { axis?: number; button?: number; value: number }) =>
    page.evaluate(
      (detail) =>
        document.dispatchEvent(new CustomEvent('pad-input', { detail })),
      detail,
    )
  await page.goto('./')
  const open = page.getByRole('button', { name: 'SQL editor (E)' })
  await expect(open).toBeEnabled({ timeout: 20_000 })
  await open.click()
  await page
    .getByRole('textbox', { name: 'SQL' })
    .fill("UPDATE world.objects SET x = 432, y = 674 WHERE id = 'player'")
  await page.getByRole('button', { name: 'Run SQL' }).click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible()
  const room = page.locator('#room-name')
  await expect(room).toHaveText('01 / Server Operations')
  await input({ axis: 7, value: -1 })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await open.focus()
  await expect(room).toHaveText('02 / Systems Lab', { timeout: 6_000 })
  await input({ axis: 7, value: 0 })
  await input({ button: 4, value: 1 })
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeFocused()
  await input({ button: 4, value: 0 })
  await input({ axis: 1, value: 1 })
  await expect(room).toHaveText('02 / Systems Lab')
  await input({ axis: 1, value: 0 })
  await input({ button: 1, value: 1 })
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
})

test('nearby NPC opens its own SQL row for inspection', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('./')
  const open = page.getByRole('button', { name: 'SQL editor (E)' })
  await expect(open).toBeEnabled({ timeout: 20_000 })
  await open.click()
  const sql = page.getByRole('textbox', { name: 'SQL' })
  const run = page.getByRole('button', { name: 'Run SQL' })
  await sql.fill(
    "UPDATE world.npcs SET behavior = 'idle', x = 666, y = 1050 WHERE id = 'mara'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible()
  await sql.fill(
    "UPDATE world.objects SET x = 664, y = 1098 WHERE id = 'player'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible()
  await page.getByRole('button', { name: 'Close editor' }).click()
  await page.getByRole('button', { name: 'Inspect Mara' }).click()
  await expect(page.getByText('Mara · world.npcs')).toBeVisible()
  await expect(
    page.getByRole('cell', { name: 'Floor Technician' }),
  ).toBeVisible()
})
