import { expect, test, type Page } from '@playwright/test'
import { answerZolom, skipCutscene, startGame } from './story.ts'

async function runSql(page: Page, sql: string) {
  await page.getByRole('textbox', { name: 'SQL' }).fill(sql)
  await page.getByRole('button', { name: 'Run SQL' }).click()
}

test('Episode 1 runs from the desk to the lift and arrives on Floor 1', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await startGame(page)
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
  await answerZolom(page)
  const zolom = page.getByRole('region', { name: 'Zolom' })
  await expect(zolom).toContainText('find any server in your place')
  const icon = page.locator('#inspect-icon')
  await expect(
    page.getByRole('button', { name: 'Inspect Intake Desk' }),
  ).toBeVisible()
  await expect(icon).toHaveAttribute('data-required', 'false')

  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  for (const statement of [
    "UPDATE ground_floor.staff SET behavior = 'idle'",
    'UPDATE ground_floor.staff_placements SET x = 60, y = 560',
  ]) {
    await runSql(page, statement)
    await expect(page.getByRole('button', { name: 'Run SQL' })).toBeEnabled({
      timeout: 15_000,
    })
    await expect(page.getByText(/^\d+ row\(s\) affected\.$/)).toBeVisible()
  }
  await runSql(
    page,
    "UPDATE ground_floor.prop_placements SET x = 160, y = 616 WHERE prop_id = 'player'",
  )
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await expect(
    page.getByRole('button', { name: 'Open DB Editor' }),
  ).toBeVisible()
  await expect(icon).toHaveAttribute('data-required', 'true')
  await page.getByRole('button', { name: 'Open DB Editor' }).click()
  const sql = page.getByRole('textbox', { name: 'SQL' })
  await expect(sql).toHaveValue(/information_schema\.columns/)
  await page.getByRole('button', { name: 'Close editor' }).click()
  await expect(
    page.getByRole('button', { name: 'Inspect Database Server' }),
  ).toBeVisible()
  await expect(icon).toHaveAttribute('data-required', 'true')
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()

  const advance = async (text: string) => {
    await page.getByRole('button', { name: 'Run SQL' }).click()
    await expect(page.getByText(text, { exact: false })).toBeVisible({
      timeout: 15_000,
    })
  }
  await advance('managed by this one database')
  await advance('find your desktop alone')
  await expect(page.getByText('$1: Riley')).toBeVisible()
  await advance('list every table')
  await advance('I found an elevators table')
  await expect(sql).toHaveValue('')
  await runSql(page, 'SELECT * FROM ground_floor.elevators')
  await expect(zolom).toContainText('Go near the elevator', {
    timeout: 15_000,
  })

  await expect(icon).toHaveAttribute('data-required', 'false')
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await runSql(
    page,
    "UPDATE ground_floor.prop_placements SET x = 1312, y = 816 WHERE prop_id = 'player'",
  )
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await expect(
    page.getByRole('button', { name: 'Open Lift Command' }),
  ).toBeVisible()
  await expect(icon).toHaveAttribute('data-required', 'true')
  await page.getByRole('button', { name: 'Open Lift Command' }).click()
  await runSql(
    page,
    "UPDATE ground_floor.elevators SET door_state = 'closed', current_floor = 1 WHERE elevator_id = 'lift1' AND door_state = 'open' AND current_floor = 0",
  )
  await expect(
    page.getByRole('status').filter({ hasText: 'Floor 1' }),
  ).toBeVisible({ timeout: 30_000 })
  await expect(zolom).toBeHidden()
  await expect(icon).toHaveAttribute('data-required', 'false')
  await page.reload()
  await expect(
    page.getByRole('status').filter({ hasText: 'Floor 1' }),
  ).toBeVisible({ timeout: 30_000 })
})

test('mission icon guides from beyond interaction range without enabling remote use', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await startGame(page)
  await answerZolom(page)
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  for (const statement of [
    "UPDATE ground_floor.staff SET behavior = 'idle' WHERE staff_id = 'npc3'",
    "UPDATE ground_floor.staff_placements SET x = 60, y = 560 WHERE staff_id = 'npc3'",
    "UPDATE ground_floor.prop_placements SET x = 160, y = 616 WHERE prop_id = 'player'",
    "UPDATE ground_floor.prop_placements SET x = 160, y = 500 WHERE prop_id = 'server1'",
  ]) {
    await runSql(page, statement)
    await expect(page.getByRole('button', { name: 'Run SQL' })).toBeEnabled({
      timeout: 15_000,
    })
    await expect(page.getByText('1 row(s) affected.')).toBeVisible({
      timeout: 15_000,
    })
  }
  await page.getByRole('button', { name: 'Close editor' }).click()
  const icon = page.locator('#inspect-icon')
  await expect(icon).toBeVisible()
  await expect(icon).toHaveAttribute('data-required', 'true')
  await expect(icon).toHaveCSS('color', 'rgb(252, 238, 10)')
  await expect(
    page.getByRole('button', { name: 'Open DB Editor' }),
  ).toBeHidden()
  await page.keyboard.press('f')
  await expect(page.getByRole('textbox', { name: 'SQL' })).toBeHidden()
  await expect(page.locator('#objective-text')).toHaveText(
    'Find the database server',
  )
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await expect(icon).toBeHidden()
})

test('deleting the server stalls the mission and Zolom offers a floor reset', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await startGame(page)
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
  await answerZolom(page)
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await runSql(page, "DELETE FROM ground_floor.props WHERE prop_id = 'server1'")
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  const zolom = page.getByRole('region', { name: 'Zolom' })
  await expect(zolom).toContainText('The Database Server is gone')
  await expect(page.locator('#inspect-icon')).toHaveAttribute(
    'data-required',
    'false',
  )
  await zolom.getByRole('button', { name: 'Reset floor' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Reset floor', exact: true })
    .click()
  await skipCutscene(page)
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
})
