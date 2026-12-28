import { expect, test } from '@playwright/test'

test('server room collects racks without moving the database server or losing edits', async ({
  page,
}) => {
  await page.route('**/server-room-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./server-room-test')
  const report = await page.evaluate(async () => {
    const storePath = '/src/db/floor-store.ts'
    const gridPath = '/src/engine/shell-grid.ts'
    const planPath = '/src/floors/ground-floor/plan.ts'
    const { openFloorStore, resetFloor } = (await import(
      storePath
    )) as typeof import('../../src/db/floor-store.ts')
    const { planShellGrid, shellBlocks } = (await import(
      gridPath
    )) as typeof import('../../src/engine/shell-grid.ts')
    const { groundPlan } = (await import(
      planPath
    )) as typeof import('../../src/floors/ground-floor/plan.ts')
    const db = await openFloorStore('server-room', 'ground-floor')
    const select = `SELECT id, x, y, width, height FROM world.scene_objects
      WHERE "assetKey" = 'server-rack' OR id = 'server1' ORDER BY id`
    const { rows: fresh } = await db.query<{
      id: string
      x: number
      y: number
      width: number
      height: number
    }>(select)
    const buffer = await fetch('./assets/world/ground-floor-shell.glb').then(
      (response) => response.arrayBuffer(),
    )
    const grid = planShellGrid(buffer, groundPlan.shell!)
    const racks = fresh.filter(({ id }) => id.startsWith('rack'))
    const room = groundPlan.rooms.find(
      ({ label }) => label === '09 / Server Room',
    )!
    const racksInside = racks.every(
      (rack) =>
        rack.x >= room.x &&
        rack.y >= room.y &&
        rack.x + rack.width <= room.x + room.width &&
        rack.y + rack.height <= room.y + room.height &&
        !shellBlocks(grid, rack),
    )
    const aisleClear = Array.from({ length: 55 }, (_, index) => ({
      x: 704,
      y: 848 + index * 4,
      width: 32,
      height: 40,
    })).every(
      (area) =>
        !shellBlocks(grid, area) &&
        racks.every(
          (rack) =>
            area.x + area.width <= rack.x ||
            area.x >= rack.x + rack.width ||
            area.y + area.height <= rack.y ||
            area.y >= rack.y + rack.height,
        ),
    )
    const oldIds = '/tests/integration/old-ids.ts'
    const { restoreOldIds } = (await import(
      oldIds
    )) as typeof import('./old-ids.ts')
    await db.close()
    const fixture = '/tests/integration/ground-floor-v24.ts'
    const { openVersionTwentyFour } = (await import(
      fixture
    )) as typeof import('./ground-floor-v24.ts')
    const previous = await openVersionTwentyFour('server-room-old')
    await restoreOldIds(previous)
    await previous.exec(`UPDATE world.objects SET x = 360, y = 420 WHERE id = 'rack-01';
      UPDATE world.objects SET x = 370, y = 500 WHERE id = 'rack-02';
      DELETE FROM world.objects WHERE id = 'rack-03';
      DELETE FROM abaddon_internal.schema_migrations
        WHERE version >= (SELECT max(version) - 2 FROM abaddon_internal.schema_migrations)`)
    await previous.close()
    const upgraded = await openFloorStore('server-room-old', 'ground-floor')
    try {
      const { rows: afterUpgrade } = await upgraded.query(select)
      await upgraded.transaction((tx) => resetFloor(tx, 'ground-floor'))
      const { rows: afterReset } = await upgraded.query(select)
      const { rows: lifts } = await upgraded.query(
        'SELECT elevator_id, cta_key, door_state, current_floor FROM ground_floor.elevators',
      )
      return { fresh, racksInside, aisleClear, afterUpgrade, afterReset, lifts }
    } finally {
      await upgraded.close()
    }
  })
  expect(report.racksInside).toBe(true)
  expect(report.aisleClear).toBe(true)
  expect(report.fresh).toEqual([
    { id: 'rack1', x: 540, y: 880, width: 50, height: 66 },
    { id: 'rack2', x: 540, y: 956, width: 50, height: 66 },
    { id: 'rack3', x: 540, y: 1032, width: 50, height: 66 },
    { id: 'rack4', x: 840, y: 880, width: 50, height: 66 },
    { id: 'rack5', x: 840, y: 956, width: 50, height: 66 },
    { id: 'rack6', x: 840, y: 1032, width: 50, height: 66 },
    { id: 'server1', x: 48, y: 700, width: 86, height: 56 },
  ])
  expect(report.afterUpgrade).toEqual(
    report.fresh
      .filter(({ id }) => id !== 'rack3')
      .map((row) => (row.id === 'rack2' ? { ...row, x: 370, y: 500 } : row)),
  )
  expect(report.afterReset).toEqual(report.fresh)
  expect(report.lifts).toEqual([
    {
      elevator_id: 'lift1',
      cta_key: 'operate-lift',
      door_state: 'open',
      current_floor: 0,
    },
  ])
})
