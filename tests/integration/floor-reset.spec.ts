import { expect, test } from '@playwright/test'
import { openMenu, skipCutscene, startGame } from '../e2e/story.ts'

test('Reset Ground Floor is available after departure and returns to the opening', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await startGame(page)
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
  await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    await requestFloor({
      type: 'run',
      saveId: 'default',
      floorId: 'ground-floor',
      checkpoint: 'operate-lift',
      nearLift: true,
      sql: "UPDATE ground_floor.elevators SET door_state = 'closed', current_floor = 1 WHERE elevator_id = 'lift-02'",
    })
  })
  await page.reload()
  await expect(
    page.getByRole('status').filter({ hasText: 'Floor 1' }),
  ).toBeVisible({ timeout: 30_000 })
  const reset = page.getByRole('button', { name: 'Reset Ground Floor' })
  await openMenu(page)
  await expect(reset).toBeEnabled()
  await reset.click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Floor 1' }),
  ).toBeVisible()
  await openMenu(page)
  await reset.click()
  await page.getByRole('button', { name: 'Reset floor', exact: true }).click()
  await skipCutscene(page)
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Anonymous' })).toBeVisible({
    timeout: 30_000,
  })
})
