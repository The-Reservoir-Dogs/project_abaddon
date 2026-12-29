import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/object-ids-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./object-ids-test')
})

test('players get short sequential IDs when they insert without one', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const outcome = await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const run = async (sql: string) =>
      (
        await requestFloor({
          type: 'run',
          saveId: 'object-ids',
          floorId: 'ground-floor',
          sql,
          checkpoint: '',
          nearLift: false,
        })
      ).query?.rows.flat()
    const seeded = await run(`SELECT id FROM world.scene_objects ORDER BY id`)
    await run(
      "INSERT INTO ground_floor.staff (name, job) VALUES ('Ada', 'Clerk'), ('Bo', 'Clerk')",
    )
    await run("INSERT INTO ground_floor.props (label) VALUES ('Box')")
    return {
      seeded,
      npcs: await run(
        "SELECT staff_id, name FROM ground_floor.staff WHERE job = 'Clerk' ORDER BY staff_id",
      ),
      objects: await run(
        "SELECT prop_id FROM ground_floor.props WHERE prop_id LIKE 'obj%'",
      ),
    }
  })
  expect(outcome.seeded).toHaveLength(31)
  for (const id of outcome.seeded!) expect(id).toMatch(/^(player|[a-z]+\d+)$/)
  expect(outcome.npcs).toEqual(['npc6', 'Ada', 'npc7', 'Bo'])
  expect(outcome.objects).toEqual(['obj1'])
})

test('saves with old IDs are renamed without losing edits, links or player rows', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const outcome = await page.evaluate(async () => {
    const paths = [
      '/src/db/floor-store.ts',
      '/tests/integration/old-ids.ts',
      '/tests/integration/ground-floor-v24.ts',
    ]
    const [{ openFloorStore }, { restoreOldIds }, { openVersionTwentyFour }] =
      (await Promise.all(paths.map((path) => import(path)))) as [
        typeof import('../../src/db/floor-store.ts'),
        typeof import('./old-ids.ts'),
        typeof import('./ground-floor-v24.ts'),
      ]
    const previous = await openVersionTwentyFour('old-ids')
    await restoreOldIds(previous)
    await previous.exec(`UPDATE world.npcs SET name = 'Edited' WHERE id = 'mara';
      DELETE FROM world.npcs WHERE id = 'ivo';
      INSERT INTO world.npcs (id, name, job, x, y) VALUES ('npc3', 'Mine', 'Guest', 60, 560);
      UPDATE ground_floor.servers SET workload = 7 WHERE server_id = 'rack-01';
      DELETE FROM abaddon_internal.schema_migrations
        WHERE version = (SELECT max(version) FROM abaddon_internal.schema_migrations)`)
    await previous.close()
    const db = await openFloorStore('old-ids', 'ground-floor')
    const read = async (sql: string) => (await db.query(sql)).rows
    const ground = {
      npcs: await read(
        "SELECT id, label AS name FROM world.scene_objects WHERE source = 'staff' ORDER BY id",
      ),
      rack: await read(
        "SELECT attrs->'workload' AS workload FROM world.scene_objects WHERE id = 'rack1'",
      ),
      desk: await read(
        "SELECT desktop_id FROM ground_floor.desktop_placements WHERE desktop_id = 'desk1'",
      ),
      sectors: await read(
        'SELECT DISTINCT sector_id FROM ground_floor.devices ORDER BY sector_id',
      ),
      old: await read("SELECT id FROM world.scene_objects WHERE id LIKE '%-%'"),
    }
    await db.close()
    const second = await openFloorStore('old-ids', 'second-floor')
    await second.exec(`UPDATE world.objects SET id = 'arrival' WHERE id = 'sign1';
      DELETE FROM abaddon_internal.schema_migrations WHERE version = 4`)
    await second.close()
    const reopened = await openFloorStore('old-ids', 'second-floor')
    const arrival = (
      await reopened.query('SELECT id FROM world.objects ORDER BY id')
    ).rows
    await reopened.close()
    return { ...ground, arrival }
  })
  expect(outcome).toEqual({
    npcs: [
      { id: 'npc1', name: 'Jules' },
      { id: 'npc3', name: 'Edited' },
      { id: 'npc4', name: 'Rowan' },
      { id: 'npc5', name: 'Mina' },
      { id: 'npc6', name: 'Mine' },
    ],
    rack: [{ workload: 7 }],
    desk: [{ desktop_id: 'desk1' }],
    sectors: [
      { sector_id: 'sector1' },
      { sector_id: 'sector2' },
      { sector_id: 'sector3' },
    ],
    old: [],
    arrival: [{ id: 'player' }, { id: 'sign1' }],
  })
})

test('running a checkpoint reuses the loaded gameplay rules', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const requests = await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { loadMissionGuidance, requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const types: string[] = []
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (message: unknown) {
      types.push((message as { type: string }).type)
      Reflect.apply(post, this, [message])
    }
    await loadMissionGuidance('ground-floor')
    const matched = []
    for (let i = 0; i < 2; i++)
      matched.push(
        (
          await requestFloor({
            type: 'run',
            saveId: 'rules-cache',
            floorId: 'ground-floor',
            sql: 'SELECT * FROM ground_floor.desktops',
            checkpoint: 'list-desktops',
            nearLift: false,
          })
        ).matched,
      )
    return { types, matched }
  })
  expect(requests).toEqual({
    types: ['guidance', 'run', 'run'],
    matched: [true, true],
  })
})
