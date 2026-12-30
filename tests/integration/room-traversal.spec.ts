import { expect, test } from '@playwright/test'

test('authored Ground Floor rooms are connected from the saved spawn', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.route('**/room-traversal-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./room-traversal-test')
  const report = await page.evaluate(async () => {
    const storePath = '/src/db/floor-store.ts'
    const fixturePath = '/tests/integration/room-traversal.ts'
    const { openFloorStore } = (await import(
      storePath
    )) as typeof import('../../src/db/floor-store.ts')
    const { traceRooms } = (await import(
      fixturePath
    )) as typeof import('./room-traversal.ts')
    const db = await openFloorStore('room-traversal', 'ground-floor')
    try {
      const { rows } = await db.query<Parameters<typeof traceRooms>[0][number]>(
        "SELECT id, kind, x, y, width, height, solid, attrs FROM world.scene_objects WHERE solid OR kind = 'player'",
      )
      const buffer = await fetch('./assets/world/ground-floor-shell.glb').then(
        (r) => r.arrayBuffer(),
      )
      return traceRooms(rows, buffer)
    } finally {
      await db.close()
    }
  })
  expect(report).toEqual({
    missing: [],
    spawn: { x: 144, y: 536, width: 32, height: 40 },
    spawnClear: true,
    opsAisleClear: true,
    crossing: true,
    wallBlocked: true,
    liftBoards: true,
    liftWallBlocked: true,
    bakedFurnitureClear: true,
    outsideBlocked: true,
  })
})

test('Ground Floor clearance upgrades preserve edited lift, rack and staff placements', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.route('**/room-traversal-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./room-traversal-test')
  const placements = await page.evaluate(async () => {
    const storePath = '/src/db/floor-store.ts'
    const { openFloorStore } = (await import(
      storePath
    )) as typeof import('../../src/db/floor-store.ts')
    const oldIds = '/tests/integration/old-ids.ts'
    const { restoreOldIds } = (await import(
      oldIds
    )) as typeof import('./old-ids.ts')
    const fixture = '/tests/integration/ground-floor-v24.ts'
    const { openVersionTwentyFour } = (await import(
      fixture
    )) as typeof import('./ground-floor-v24.ts')
    const results = []
    for (const { id, width } of [
      { id: 'unedited', width: 100 },
      { id: 'edited', width: 96 },
    ]) {
      const previous = await openVersionTwentyFour(id)
      try {
        await previous.query(
          "UPDATE ground_floor.elevator_placements SET x = 1090, y = 708, width = $1 WHERE elevator_id = 'lift1'",
          [width],
        )
        await previous.query("UPDATE world.npcs SET y = $1 WHERE id = 'npc3'", [
          width === 100 ? 560 : 597,
        ])
        await previous.query(
          "UPDATE world.objects SET x = $1, y = 420 WHERE id = 'rack1'",
          [width === 100 ? 380 : 370],
        )
        await restoreOldIds(previous)
        await previous.exec(
          'DELETE FROM abaddon_internal.schema_migrations WHERE version >= (SELECT max(version) - 6 FROM abaddon_internal.schema_migrations)',
        )
      } finally {
        await previous.close()
      }
      const upgraded = await openFloorStore(id, 'ground-floor')
      try {
        const { rows } = await upgraded.query(
          "SELECT x, y, width, (SELECT y FROM ground_floor.staff_placements WHERE staff_id = 'npc3') AS staff_y, (SELECT x FROM ground_floor.prop_placements WHERE prop_id = 'rack1') AS rack_x FROM ground_floor.elevator_placements WHERE elevator_id = 'lift1'",
        )
        results.push(rows[0])
      } finally {
        await upgraded.close()
      }
    }
    return results
  })
  expect(placements).toEqual([
    { x: 1240, y: 184, width: 152, staff_y: 604, rack_x: 540 },
    { x: 1090, y: 708, width: 96, staff_y: 597, rack_x: 370 },
  ])
})
