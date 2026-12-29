import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/staff-props-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./staff-props-test')
})

test('moving staff and props onto the floor keeps the scene and player edits', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const outcome = await page.evaluate(async () => {
    const paths = [
      '/src/db/floor-store.ts',
      '/tests/integration/ground-floor-v24.ts',
    ]
    const [{ openFloorStore, resetFloor }, { openVersionTwentyFour }] =
      (await Promise.all(paths.map((path) => import(path)))) as [
        typeof import('../../src/db/floor-store.ts'),
        typeof import('./ground-floor-v24.ts'),
      ]
    const scene =
      "SELECT id, kind, x, y, width, height, layer, label, solid, \"assetKey\", \"ctaKey\", attrs FROM world.scene_objects WHERE source IN ('props', 'objects', 'staff', 'npcs', 'desktops') ORDER BY kind, id"
    const previous = await openVersionTwentyFour('staff-props')
    const authored = (await previous.query(scene)).rows
    await previous.exec(`UPDATE world.npcs SET x = 77, name = 'Edited' WHERE id = 'npc3';
      UPDATE world.objects SET rotation = 90, label = 'Turned' WHERE id = 'rack1';
      DELETE FROM world.objects WHERE id = 'rack2';
      INSERT INTO world.objects (id, x, y, width, height) VALUES ('mine', 9, 8, 7, 6)`)
    const before = (await previous.query(scene)).rows
    await previous.close()
    const db = await openFloorStore('staff-props', 'ground-floor')
    try {
      const after = (await db.query(scene)).rows
      const old = (
        await db.query(
          "SELECT to_regclass('world.objects') AS objects, to_regclass('world.npcs') AS npcs",
        )
      ).rows
      await db.transaction((tx) => resetFloor(tx, 'ground-floor'))
      const reset = (await db.query(scene)).rows
      return { authored, before, after, old, reset }
    } finally {
      await db.close()
    }
  })
  expect(outcome.before).not.toEqual(outcome.authored)
  expect(outcome.after).toEqual(outcome.before)
  expect(outcome.old).toEqual([{ objects: null, npcs: null }])
  expect(outcome.reset).toEqual(outcome.authored)
})

test('players place, move and remove staff and props through floor tables', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const outcome = await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const run = async (sql: string, id: string) =>
      (
        await requestFloor({
          type: 'run',
          saveId: 'staff-props-edits',
          floorId: 'ground-floor',
          sql,
          checkpoint: '',
          nearLift: false,
        })
      ).objects
        ?.filter((object) => object.id === id)
        .map(({ source, x, y }) => ({ source, x, y }))
    return [
      await run(
        "INSERT INTO ground_floor.staff (name, job) VALUES ('Ada', 'Clerk')",
        'npc6',
      ),
      await run(
        "INSERT INTO ground_floor.staff_placements VALUES ('npc6', 60, 560)",
        'npc6',
      ),
      await run(
        "UPDATE ground_floor.staff_placements SET x = 90 WHERE staff_id = 'npc6'",
        'npc6',
      ),
      await run(
        "DELETE FROM ground_floor.staff WHERE staff_id = 'npc6'",
        'npc6',
      ),
      await run(
        "UPDATE ground_floor.prop_placements SET y = 300 WHERE prop_id = 'board1'",
        'board1',
      ),
      await run(
        "DELETE FROM ground_floor.prop_placements WHERE prop_id = 'board1'",
        'board1',
      ),
    ]
  })
  expect(outcome).toEqual([
    [],
    [{ source: 'staff', x: 60, y: 560 }],
    [{ source: 'staff', x: 90, y: 560 }],
    [],
    [{ source: 'props', x: 880, y: 300 }],
    [],
  ])
})
