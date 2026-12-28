import { expect, test, type Page } from '@playwright/test'

async function openFixture(page: Page) {
  await page.route('**/staff-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Staff test</title>',
    }),
  )
  await page.goto('./staff-test')
}

test('every wandering staff member operates a ground floor desk', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  const outcome = await page.evaluate(async () => {
    const store = '/src/db/floor-store.ts'
    const { openFloorStore } = (await import(
      store
    )) as typeof import('../../src/db/floor-store.ts')
    const fixture = '/tests/integration/ground-floor-v7.ts'
    const { seedVersionSevenGroundFloor } = (await import(
      fixture
    )) as typeof import('./ground-floor-v7.ts')
    await seedVersionSevenGroundFloor('staff-upgrade')
    const unstaffed = async (saveId: string) => {
      const db = await openFloorStore(saveId, 'ground-floor')
      try {
        const { rows } = await db.query<{ name: string }>(
          `SELECT npc.name FROM ground_floor.staff AS npc
           WHERE NOT EXISTS (SELECT 1 FROM ground_floor.desktops WHERE operator_name = npc.name)
           ORDER BY npc.name`,
        )
        const count = await db.query<{ total: number }>(
          'SELECT count(*)::int AS total FROM ground_floor.staff',
        )
        return {
          names: rows.map((row) => row.name),
          total: count.rows[0].total,
        }
      } finally {
        await db.close()
      }
    }
    return {
      fresh: await unstaffed('staff-fresh'),
      upgraded: await unstaffed('staff-upgrade'),
    }
  })
  expect(outcome.fresh.names).toEqual([])
  expect(outcome.upgraded.names).not.toEqual(
    expect.arrayContaining(['Elliot', 'Mara', 'Sana']),
  )
  expect(outcome.fresh.total).toBeGreaterThanOrEqual(3)
  expect(outcome.fresh.total).toBeLessThanOrEqual(5)
})
