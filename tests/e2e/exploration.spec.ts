import { expect, test } from '@playwright/test'
import { answerZolom, startGame } from './story.ts'

test('the player walks straight from the opening scene through the Operations doorway', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startGame(page)
  await answerZolom(page)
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

test('keys walk the player and dragging turns the view when pointer lock is refused', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () =>
      Promise.reject(new DOMException('Refused', 'NotAllowedError'))
  })
  await startGame(page)
  const canvas = page.getByRole('img', { name: 'Game world' })
  await answerZolom(page)
  const inspect = page.getByRole('button', { name: 'Inspect Intake Desk' })
  await expect(inspect).toBeVisible()
  const icon = page.locator('#inspect-icon')
  await expect(icon).toBeVisible()
  const compass = page.locator('#compass')
  const before = await compass.getAttribute('style')
  await page.mouse.move(445, 300)
  await page.mouse.down()
  await page.mouse.move(140, 350, { steps: 8 })
  await expect(compass).not.toHaveAttribute('style', before!)
  await expect(icon).toBeHidden()
  await expect(inspect).toBeVisible()
  await page.mouse.move(445, 300, { steps: 8 })
  await page.mouse.up()
  await expect(icon).toBeVisible()
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull()
  await expect(canvas).toBeFocused()
  await page.keyboard.down('ArrowDown')
  try {
    await expect(inspect).toBeHidden()
    await expect(icon).toBeHidden()
  } finally {
    await page.keyboard.up('ArrowDown')
  }
})

test('walking past the Operations jamb clears a small shoulder overlap', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startGame(page)
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  for (const [statement, result] of [
    ['DELETE FROM ground_floor.staff', /^([2-9]|\d{2,}) row\(s\) affected\.$/],
    [
      "UPDATE ground_floor.prop_placements SET x = 178, y = 264 WHERE prop_id = 'player'",
      '1 row(s) affected.',
    ],
  ] as const) {
    await page.getByRole('textbox', { name: 'SQL' }).fill(statement)
    await page.getByRole('button', { name: 'Run SQL' }).click()
    await expect(page.getByText(result)).toBeVisible({ timeout: 15_000 })
  }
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
  await startGame(page)
  const open = page.getByRole('button', { name: 'SQL editor (E)' })
  await expect(open).toBeEnabled({ timeout: 30_000 })
  await open.click()
  await page
    .getByRole('textbox', { name: 'SQL' })
    .fill(
      "UPDATE ground_floor.prop_placements SET x = 144, y = 370 WHERE prop_id = 'player'",
    )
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
  await startGame(page)
  const open = page.getByRole('button', { name: 'SQL editor (E)' })
  await expect(open).toBeEnabled({ timeout: 30_000 })
  await open.click()
  const sql = page.getByRole('textbox', { name: 'SQL' })
  const run = page.getByRole('button', { name: 'Run SQL' })
  await sql.fill(
    "UPDATE ground_floor.staff SET behavior = 'idle' WHERE staff_id = 'npc3'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await sql.fill(
    "UPDATE ground_floor.staff_placements SET x = 60, y = 560 WHERE staff_id = 'npc3'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await sql.fill(
    "UPDATE ground_floor.prop_placements SET x = 110, y = 560 WHERE prop_id = 'player'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await answerZolom(page)
  await page.getByRole('button', { name: 'Inspect Nora' }).click()
  await expect(page.getByText('Nora · ground_floor.staff')).toBeVisible()
  await expect(
    page.getByRole('cell', { name: 'Dispatch Operator' }),
  ).toBeVisible({ timeout: 15_000 })
})
