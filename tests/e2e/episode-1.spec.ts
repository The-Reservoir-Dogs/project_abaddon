import { expect, test, type Page } from '@playwright/test'

async function runSql(page: Page, sql: string) {
  await page.getByRole('textbox', { name: 'SQL' }).fill(sql)
  await page.getByRole('button', { name: 'Run SQL' }).click()
}

test('Episode 1 runs from the desk to the lift and arrives on Floor 1', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('./')
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await page.getByRole('button', { name: 'Help Zolom' }).click()
  const zolom = page.getByRole('region', { name: 'Zolom' })
  await expect(zolom).toContainText('find any server in your place')

  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await runSql(
    page,
    "UPDATE world.objects SET x = 160, y = 616 WHERE id = 'player'",
  )
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await page.getByRole('button', { name: 'Open DB Editor' }).click()
  const sql = page.getByRole('textbox', { name: 'SQL' })
  await expect(sql).toHaveValue(/information_schema\.columns/)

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

  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await runSql(
    page,
    "UPDATE world.objects SET x = 1312, y = 816 WHERE id = 'player'",
  )
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  await page.getByRole('button', { name: 'Open Lift Command' }).click()
  await runSql(
    page,
    "UPDATE ground_floor.elevators SET door_state = 'closed', current_floor = 1 WHERE elevator_id = 'lift-02' AND door_state = 'open' AND current_floor = 0",
  )
  await expect(
    page.getByRole('status').filter({ hasText: 'Floor 1' }),
  ).toBeVisible({ timeout: 30_000 })
  await expect(zolom).toBeHidden()
  await page.reload()
  await expect(
    page.getByRole('status').filter({ hasText: 'Floor 1' }),
  ).toBeVisible({ timeout: 30_000 })
})

test('deleting the server stalls the mission and Zolom offers a floor reset', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('./')
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
  await page.getByRole('button', { name: 'Run', exact: true }).click()
  await page.getByRole('button', { name: 'Help Zolom' }).click()
  await page.getByRole('button', { name: 'SQL editor (E)' }).click()
  await runSql(page, "DELETE FROM world.objects WHERE id = 'server-01'")
  await expect(page.getByText('1 row(s) affected.')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Close editor' }).click()
  const zolom = page.getByRole('region', { name: 'Zolom' })
  await expect(zolom).toContainText('The Database Server is gone')
  await zolom.getByRole('button', { name: 'Reset floor' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Reset floor', exact: true })
    .click()
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
})
