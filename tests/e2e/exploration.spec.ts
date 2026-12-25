import { expect, test } from '@playwright/test'

test('the player walks straight from the opening scene through the Operations doorway', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await page.getByRole('button', { name: 'Run', exact: true }).click({
    timeout: 30_000,
  })
  await page.getByRole('button', { name: 'Help Zolom' }).click()
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
  await expect(page.getByText(/Crew Quarters exit/)).toBeVisible()

  await page.keyboard.down('w')
  try {
    await expect(page.locator('#room-name')).toHaveText('01 / Crew Quarters')
  } finally {
    await page.keyboard.up('w')
  }
  await expect(page.getByText(/Crew Quarters exit/)).toBeHidden()
})

test('third-person movement walks the player without pointer lock', async ({
  page,
}) => {
  await page.goto('./')
  const canvas = page.getByRole('img', { name: 'Game world' })
  await expect(canvas).toBeFocused({ timeout: 30_000 })
  const inspect = page.getByRole('button', { name: 'Inspect Intake Desk' })
  await expect(inspect).toBeVisible()
  const before = (await inspect.boundingBox())!
  await canvas.click({ position: { x: 75, y: 210 } })
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull()
  await page.keyboard.down('ArrowLeft')
  await expect
    .poll(async () => {
      const after = await inspect.boundingBox()
      return after ? Math.hypot(after.x - before.x, after.y - before.y) : 999
    })
    .toBeGreaterThan(10)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('e')
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeFocused()
})

test('walking past the Operations jamb clears a small shoulder overlap', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await page.getByRole('button', { name: 'Help Zolom' }).click()
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await page
    .getByRole('textbox', { name: 'SQL' })
    .fill("UPDATE world.objects SET x = 178, y = 264 WHERE id = 'player'")
  await page.getByRole('button', { name: 'Run SQL' }).click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await expect(page.locator('#room-name')).toHaveText('01 / Crew Quarters')
  await page.keyboard.down('s')
  try {
    await expect(page.locator('#room-name')).toHaveText('06 / Operations', {
      timeout: 10_000,
    })
  } finally {
    await page.keyboard.up('s')
  }
})

test('dragging the mouse changes the view without capturing the cursor', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  const canvas = page.getByRole('img', { name: 'Game world' })
  await expect(canvas).toBeFocused({ timeout: 30_000 })
  const inspect = page.getByRole('button', { name: 'Inspect Intake Desk' })
  const before = await inspect.boundingBox()
  expect(before).not.toBeNull()
  await page.mouse.move(140, 400)
  await page.mouse.down()
  await page.mouse.move(245, 450, { steps: 8 })
  await page.mouse.up()
  await expect
    .poll(async () => {
      const next = await inspect.boundingBox()
      return next ? Math.hypot(next.x - before!.x, next.y - before!.y) : 0
    })
    .toBeGreaterThan(20)
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull()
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
  await expect(open).toBeEnabled({ timeout: 30_000 })
  await open.click()
  await page
    .getByRole('textbox', { name: 'SQL' })
    .fill("UPDATE world.objects SET x = 144, y = 370 WHERE id = 'player'")
  await page.getByRole('button', { name: 'Run SQL' }).click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  const room = page.locator('#room-name')
  await expect(room).toHaveText('06 / Operations')
  await input({ axis: 7, value: -1 })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await open.focus()
  await expect(room).toHaveText('01 / Crew Quarters', { timeout: 6_000 })
  await input({ axis: 7, value: 0 })
  await input({ button: 4, value: 1 })
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeFocused()
  await input({ button: 4, value: 0 })
  await input({ axis: 1, value: 1 })
  await expect(room).toHaveText('01 / Crew Quarters')
  await input({ axis: 1, value: 0 })
  await input({ button: 1, value: 1 })
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
})

test('nearby NPC opens its own SQL row for inspection', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('./')
  const open = page.getByRole('button', { name: 'SQL editor (E)' })
  await expect(open).toBeEnabled({ timeout: 30_000 })
  await open.click()
  const sql = page.getByRole('textbox', { name: 'SQL' })
  const run = page.getByRole('button', { name: 'Run SQL' })
  await sql.fill(
    "UPDATE world.npcs SET behavior = 'idle', x = 60, y = 560 WHERE id = 'mara'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await sql.fill(
    "UPDATE world.objects SET x = 110, y = 560 WHERE id = 'player'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await page.getByRole('button', { name: 'Inspect Nora' }).click()
  await expect(page.getByText('Nora · world.npcs')).toBeVisible()
  await expect(
    page.getByRole('cell', { name: 'Dispatch Operator' }),
  ).toBeVisible({ timeout: 15_000 })
})
