import { expect, test, type Page } from '@playwright/test'
import { answerZolom, closeCutscene, openMenu, startGame } from './story.ts'

const card = (page: Page, name: string) => page.getByRole('dialog', { name })

async function runSql(page: Page, sql: string) {
  await page.getByRole('textbox', { name: 'SQL' }).fill(sql)
  await page.getByRole('button', { name: 'Run SQL' }).click()
}

async function placePlayer(page: Page, x: number, y: number) {
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await runSql(
    page,
    `UPDATE ground_floor.prop_placements SET x = ${x}, y = ${y} WHERE prop_id = 'player'`,
  )
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
}

test('tutorials follow Episode 1 from the first message to the lift', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.goto('./')
  await closeCutscene(page)
  await expect(card(page, 'Conversations')).toBeVisible({ timeout: 30_000 })
  await page.keyboard.press('f')
  await expect(card(page, 'Take action')).toContainText('Press F')
  await page.reload()
  await expect(card(page, 'Take action')).toBeVisible({ timeout: 30_000 })
  await answerZolom(page)

  await expect(card(page, 'Minimap')).toBeVisible()
  await page.keyboard.press('f')
  await expect(card(page, 'Find your target')).toBeVisible()
  await page.keyboard.press('Enter')
  const move = card(page, 'Follow the route')
  await expect(move).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Inspect Intake Desk' }),
  ).toBeVisible()
  await expect(page.getByRole('img', { name: 'Game world' })).toBeFocused()
  await page.keyboard.down('q')
  await page.keyboard.down('s')
  await expect(move).toBeHidden()
  await page.keyboard.up('q')
  await page.keyboard.up('s')

  await placePlayer(page, 160, 616)
  await expect(card(page, 'Inspect objects')).toBeVisible()
  await page.keyboard.press('f')
  for (const name of [
    'SQL editor',
    'Suggestions',
    'Run it',
    'Close and reopen',
  ]) {
    await expect(card(page, name)).toBeVisible({ timeout: 15_000 })
    await page.keyboard.press('f')
  }
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeFocused()

  const run = page.getByRole('button', { name: 'Run SQL' })
  await run.click()
  await expect(card(page, 'Query results')).toBeVisible({ timeout: 15_000 })
  await page.keyboard.press('f')
  await expect(card(page, 'Next query')).toBeVisible()
  await page.keyboard.press('f')
  await run.click()
  await expect(card(page, 'What is $1?')).toBeVisible({ timeout: 15_000 })
  await page.keyboard.press('f')
  await run.click()
  await expect(page.getByText('list every table')).toBeVisible({
    timeout: 15_000,
  })
  await run.click()
  await expect(page.getByText('I found an elevators table')).toBeVisible({
    timeout: 15_000,
  })
  await runSql(page, 'SELECT * FROM ground_floor.elevators')
  await expect(page.getByText('Go near the elevator')).toBeVisible({
    timeout: 15_000,
  })
  await placePlayer(page, 1300, 264)
  await expect(card(page, 'The world is data')).toBeVisible()
  await page.keyboard.press('f')
  await expect(card(page, 'Change the lift')).toBeVisible()
  await page.keyboard.press('f')
  await page.getByRole('button', { name: 'Open Lift Command' }).click()
  await expect(page.getByRole('textbox', { name: 'SQL' })).toHaveValue(
    /UPDATE ground_floor\.elevators/,
  )
})

test('yellow mission icon tutorial highlights the distant server during the search', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('./')
  await closeCutscene(page)
  await expect(card(page, 'Conversations')).toBeVisible({ timeout: 30_000 })
  await page.keyboard.press('f')
  await answerZolom(page)
  await expect(card(page, 'Minimap')).toBeVisible()
  await page.keyboard.press('f')
  await expect(card(page, 'Find your target')).toBeVisible()
  await page.keyboard.press('f')
  await expect(card(page, 'Follow the route')).toBeVisible()
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  for (const statement of [
    "UPDATE ground_floor.prop_placements SET x = 160, y = 616 WHERE prop_id = 'player'",
    "UPDATE ground_floor.prop_placements SET x = 160, y = 500 WHERE prop_id = 'server1'",
  ]) {
    await runSql(page, statement)
    await expect(page.getByRole('button', { name: 'Run SQL' })).toBeEnabled({
      timeout: 15_000,
    })
    await expect(page.getByText('1 row(s) affected.')).toBeVisible()
  }
  await expect(card(page, 'Yellow mission icon')).toBeHidden()
  await page.getByRole('button', { name: 'Close editor' }).click()
  const hint = card(page, 'Yellow mission icon')
  await expect(hint).toBeVisible()
  await expect(hint).toContainText('Move closer to use it')
  const icon = page.locator('#inspect-icon')
  await expect(icon).toBeVisible()
  await expect(icon).toHaveAttribute('data-required', 'true')
  const box = await icon.boundingBox()
  const ring = await page.locator('#tutorial-ring').boundingBox()
  expect(box).not.toBeNull()
  expect(ring).not.toBeNull()
  expect(ring!.x).toBeCloseTo(box!.x, 1)
  expect(ring!.y).toBeCloseTo(box!.y, 1)
  await expect(
    page.getByRole('button', { name: 'Open DB Editor' }),
  ).toBeHidden()
  await page.keyboard.press('f')
  await expect(hint).toBeHidden()
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await page.getByRole('button', { name: 'Close editor' }).click()
  await expect(hint).toBeHidden()
})

test('skipped tutorials stay skipped until replayed', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('./')
  await closeCutscene(page)
  await page.getByRole('button', { name: 'Skip tutorials' }).click()
  const run = page.getByRole('button', { name: 'Run', exact: true })
  await expect(run).toBeEnabled()
  await page.reload()
  await expect(run).toBeEnabled({ timeout: 30_000 })
  await expect(page.locator('#tutorial')).toBeHidden()
  await openMenu(page)
  await page.getByRole('button', { name: 'Replay tutorials' }).click()
  await expect(card(page, 'Conversations')).toBeVisible()
})

test('resetting the floor starts the tutorials again', async ({ page }) => {
  test.setTimeout(90_000)
  await startGame(page)
  await openMenu(page)
  await page.getByRole('button', { name: 'Reset Ground Floor' }).click()
  await page.getByRole('button', { name: 'Reset floor', exact: true }).click()
  await closeCutscene(page)
  await expect(card(page, 'Conversations')).toBeVisible()
})

test('resetting the floor during a hint does not finish that hint', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const reset = async () => {
    await openMenu(page)
    await page.getByRole('button', { name: 'Reset Ground Floor' }).click()
    await page.getByRole('button', { name: 'Reset floor', exact: true }).click()
    await closeCutscene(page)
  }
  await page.goto('./')
  await closeCutscene(page)
  for (const last of [false, true]) {
    await expect(card(page, 'Conversations')).toBeVisible({ timeout: 30_000 })
    await page.keyboard.press('f')
    await expect(card(page, 'Take action')).toBeVisible()
    await answerZolom(page)
    await expect(card(page, 'Minimap')).toBeVisible()
    await page.keyboard.press('f')
    await expect(card(page, 'Find your target')).toBeVisible()
    await page.keyboard.press('f')
    await expect(card(page, 'Follow the route')).toBeVisible()
    await placePlayer(page, 160, 616)
    await expect(card(page, 'Inspect objects')).toBeVisible()
    if (!last) await reset()
  }
})

test('deleting a mission object explains how to recover', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('./')
  await closeCutscene(page)
  await expect(card(page, 'Conversations')).toBeVisible({ timeout: 30_000 })
  await page.keyboard.press('f')
  await expect(card(page, 'Take action')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await runSql(page, "DELETE FROM ground_floor.props WHERE prop_id = 'server1'")
  await expect(card(page, 'Edits can break things')).toBeVisible({
    timeout: 15_000,
  })
})

test('a controller drives the tutorials and changes the prompts', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    const pad = {
      id: 'Wireless Controller (Vendor: 054c Product: 0ce6)',
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    }
    let polled = () => {}
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => {
        polled()
        return [pad]
      },
    })
    Object.assign(window, {
      holdConfirm: (pressed: boolean) => {
        pad.buttons[0].pressed = pressed
        return new Promise<void>((resolve) => (polled = resolve))
      },
    })
    document.hasFocus = () => true
  })
  const hold = (pressed: boolean) =>
    page.evaluate(
      (pressed) =>
        (
          window as unknown as {
            holdConfirm: (pressed: boolean) => Promise<void>
          }
        ).holdConfirm(pressed),
      pressed,
    )
  await page.goto('./')
  await closeCutscene(page)
  await expect(card(page, 'Conversations')).toBeVisible({ timeout: 30_000 })
  await hold(true)
  await expect(card(page, 'Take action')).toContainText('Press ✕')
  await expect(page.locator('#story-action kbd')).toHaveText('✕')
  await expect(page.locator('#open-editor kbd')).toHaveText('△')
  await hold(false)
  await expect(
    page.getByRole('button', { name: 'Run', exact: true }),
  ).toBeEnabled()
  await hold(true)
  await expect(page.getByRole('region', { name: 'Zolom' })).toBeVisible()
  await expect(page.locator('#tutorial')).toBeHidden()
  await hold(false)
  await page.keyboard.press('Shift')
  await expect(page.locator('#open-editor kbd')).toHaveText('E')
})
