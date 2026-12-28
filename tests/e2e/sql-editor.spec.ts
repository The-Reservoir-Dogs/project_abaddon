import { expect, test } from '@playwright/test'
import { answerZolom, startGame } from './story.ts'

test('nearby lift tokens build runnable SQL with click and drag', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await startGame(page)
  const open = page.getByRole('button', { name: 'SQL editor (E)' })
  await expect(open).toBeEnabled({ timeout: 30_000 })
  const sql = page.getByRole('textbox', { name: 'SQL' })
  await open.click()
  for (const statement of [
    "DELETE FROM ground_floor.staff WHERE staff_id = 'npc2'",
    "UPDATE ground_floor.prop_placements SET x = 1312, y = 816 WHERE prop_id = 'player'",
  ]) {
    await sql.fill(statement)
    await page.getByRole('button', { name: 'Run SQL' }).click()
    await expect(page.getByText('1 row(s) affected.')).toBeVisible({
      timeout: 15_000,
    })
  }
  await page.getByRole('button', { name: 'Close editor' }).click()
  await answerZolom(page)
  await page.getByRole('button', { name: 'Inspect Other Lift' }).click()
  const tokens = page.getByRole('region', { name: 'SQL predictions' })
  const token = (name: string) =>
    tokens.getByRole('button', { name, exact: true })
  await expect(token("'closed'")).toHaveCount(0)
  await expect(page.getByRole('cell', { name: 'lift1' })).toBeVisible({
    timeout: 15_000,
  })
  const clear = page.getByRole('button', { name: 'Clear SQL' })
  await clear.click()
  await sql.pressSequentially('sel')
  await token('SELECT').click()
  await expect(sql).toHaveValue('SELECT')
  await token('door_state').dragTo(sql)
  for (const name of [
    'FROM',
    'ground_floor.elevators',
    'WHERE',
    'elevator_id',
    '=',
    "'lift1'",
    ';',
  ]) {
    await token(name).click()
  }
  await expect(sql).toHaveValue(
    "SELECT door_state FROM ground_floor.elevators WHERE elevator_id = 'lift1';",
  )
  await page.getByRole('button', { name: 'Run SQL' }).click()
  await expect(
    page.getByRole('cell', { name: 'open', exact: true }),
  ).toBeVisible({ timeout: 15_000 })
  await clear.click()
  for (const name of [
    'UPDATE',
    'ground_floor.elevators',
    'SET',
    'door_state',
    '=',
    "'closed'",
    'WHERE',
    'elevator_id',
    '=',
    "'lift1'",
  ]) {
    await token(name).click()
  }
  await page.getByRole('button', { name: 'Run SQL' }).click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
})

test('right stick focuses a token and south inserts it without losing button focus', async ({
  page,
}) => {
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
  await startGame(page)
  await expect(
    page.getByRole('button', { name: 'SQL editor (E)' }),
  ).toBeEnabled({ timeout: 30_000 })
  const sql = page.getByRole('textbox', { name: 'SQL' })
  await page.keyboard.press('e')
  await sql.fill('')
  await page.evaluate(
    () =>
      ((
        (window as unknown as { testPad: Gamepad }).testPad.axes as number[]
      )[3] = 1),
  )
  const focusedToken = page.locator('#sql-tokens button:focus')
  await expect(focusedToken).toBeVisible()
  await expect(focusedToken).toHaveText('SELECT')
  await page.evaluate(
    () =>
      ((
        (window as unknown as { testPad: Gamepad }).testPad.buttons[0] as {
          pressed: boolean
        }
      ).pressed = true),
  )
  await expect(sql).toHaveValue('SELECT')
  await expect(focusedToken).toHaveText('*')
})

test('opening the editor beside a world object suggests Ground Floor tables', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await startGame(page)
  const sql = page.getByRole('textbox', { name: 'SQL' })
  const run = page.getByRole('button', { name: 'Run SQL' })
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await sql.fill(
    "UPDATE ground_floor.prop_placements SET x = 100, y = 760 WHERE prop_id = 'player'",
  )
  await run.click()
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await answerZolom(page)
  await expect(page.locator('#world-action')).toContainText(
    /Database Server|DB Editor/,
  )
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await sql.fill('SELECT * FROM ')
  const tokens = page.getByRole('region', { name: 'SQL predictions' })
  await expect(
    tokens.getByRole('button', { name: 'ground_floor.elevators' }),
  ).toBeVisible()
  await expect(
    tokens.getByRole('button', { name: 'world.objects' }),
  ).toHaveCount(0)
})
