import { expect, test, type Page } from '@playwright/test'

async function openFixture(page: Page) {
  await page.route('**/placements-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Placements test</title>',
    }),
  )
  await page.goto('./placements-test')
}

test('edited ground floor saves move geometry into placements without reseeding', async ({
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
    await seedVersionSevenGroundFloor('placements-upgrade')
    const db = await openFloorStore('placements-upgrade', 'ground-floor')
    try {
      const read = async (sql: string) => (await db.query(sql)).rows
      const desks = await read(
        'SELECT desktop_id, x, y FROM ground_floor.desktop_placements ORDER BY desktop_id',
      )
      const lift = await read(
        'SELECT label, "currentFloor" FROM (SELECT label, attrs->>\'currentFloor\' AS "currentFloor", id FROM world.scene_objects) AS s WHERE id = \'lift-01\'',
      )
      const geometry = await read(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'ground_floor' AND table_name IN ('desktops', 'elevators') AND column_name IN ('x', 'y', 'width', 'height', 'layer')",
      )
      await db.exec(
        "DELETE FROM ground_floor.desktops WHERE desktop_id = 'desk-02'",
      )
      const cascaded = await read(
        "SELECT desktop_id FROM ground_floor.desktop_placements WHERE desktop_id = 'desk-02'",
      )
      await db.exec(
        "DELETE FROM ground_floor.desktop_placements WHERE desktop_id = 'desk-01'",
      )
      const unplaced = await read(
        "SELECT (SELECT count(*)::int FROM ground_floor.desktops WHERE desktop_id = 'desk-01') AS asset, (SELECT count(*)::int FROM world.scene_objects WHERE id = 'desk-01') AS scene",
      )
      return { desks, lift, geometry, cascaded, unplaced }
    } finally {
      await db.close()
    }
  })
  expect(outcome).toEqual({
    desks: [
      { desktop_id: 'desk-01', x: 286, y: 1024 },
      { desktop_id: 'desk-02', x: 520, y: 1200 },
    ],
    lift: [{ label: 'Riley Lift', currentFloor: '0' }],
    geometry: [],
    cascaded: [],
    unplaced: [{ asset: 1, scene: 0 }],
  })
})
