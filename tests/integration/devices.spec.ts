import { expect, test } from '@playwright/test'

test('ground floor devices follow the #45 rules and drive server visuals', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.route('**/devices-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Devices test</title>',
    }),
  )
  await page.goto('./devices-test')
  const outcome = await page.evaluate(async () => {
    const store = '/src/db/floor-store.ts'
    const { openFloorStore } = (await import(
      store
    )) as typeof import('../../src/db/floor-store.ts')
    const db = await openFloorStore('devices-rules', 'ground-floor')
    const rejects = async (sql: string) =>
      db.query(sql).then(
        () => false,
        () => true,
      )
    try {
      const unlinked = await db.query<{ total: number }>(
        `SELECT count(*)::int AS total FROM ground_floor.desktops AS desktop
         LEFT JOIN ground_floor.devices AS device ON device.device_id = desktop.desktop_id
         WHERE device.device_id IS NULL OR desktop.mission_id IS NULL`,
      )
      const hot = await rejects(
        "UPDATE ground_floor.servers SET temperature_c = 60, workload = 90 WHERE server_id = 'server-01'",
      )
      const range = await rejects(
        "UPDATE ground_floor.servers SET temperature_c = 95 WHERE server_id = 'server-01'",
      )
      await db.query(
        "UPDATE ground_floor.servers SET temperature_c = 70, workload = 10 WHERE server_id = 'server-01'",
      )
      await db.query(
        "UPDATE ground_floor.sectors SET power_state = 'off' WHERE sector_id = 'sector-ops'",
      )
      const { rows } = await db.query<{ id: string; attrs: unknown }>(
        `SELECT id, attrs FROM world.scene_objects WHERE id IN ('server-01', 'desk-02') ORDER BY id`,
      )
      await db.query(
        "DELETE FROM ground_floor.devices WHERE device_id = 'rack-01'",
      )
      const cascaded = await db.query<{ total: number }>(
        "SELECT count(*)::int AS total FROM ground_floor.servers WHERE server_id = 'rack-01'",
      )
      return {
        unlinked: unlinked.rows[0].total,
        hot,
        range,
        rows,
        cascaded: cascaded.rows[0].total,
      }
    } finally {
      await db.close()
    }
  })
  expect(outcome.unlinked).toBe(0)
  expect(outcome.hot).toBe(true)
  expect(outcome.range).toBe(true)
  expect(outcome.rows).toEqual([
    { id: 'desk-02', attrs: { powerState: 'off' } },
    {
      id: 'server-01',
      attrs: {
        temperatureC: 70,
        workload: 10,
        aisle: 'cold',
        powerState: 'on',
      },
    },
  ])
  expect(outcome.cascaded).toBe(0)
})
