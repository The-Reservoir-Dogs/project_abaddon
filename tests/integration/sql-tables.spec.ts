import { expect, test } from '@playwright/test'

test('suggested tables and columns match each floor database', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.route('**/sql-tables-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.goto('./sql-tables-test')
  const floors = await page.evaluate(async () => {
    const paths = ['/src/db/floor-store.ts', '/src/floors/catalog.ts']
    const [{ openFloorStore }, { floorCatalog }] = (await Promise.all(
      paths.map((path) => import(path)),
    )) as [
      typeof import('../../src/db/floor-store.ts'),
      typeof import('../../src/floors/catalog.ts'),
    ]
    const results = []
    for (const [floorId, floor] of Object.entries(floorCatalog)) {
      const db = await openFloorStore('sql-tables', floorId)
      try {
        const { rows } = await db.query<{ name: string; columns: string[] }>(
          `SELECT table_schema || '.' || table_name AS name,
             array_agg(column_name::text ORDER BY column_name::text) AS columns
           FROM information_schema.columns GROUP BY 1`,
        )
        const { rows: owned } = await db.query<{ name: string }>(
          `SELECT table_schema || '.' || table_name AS name
           FROM information_schema.tables
           WHERE table_schema = 'ground_floor' AND table_type = 'BASE TABLE'`,
        )
        results.push({
          floorId,
          owned: owned.map(({ name }) => name).sort(),
          suggested: floor.tables.map(({ name }) => name).sort(),
          columns: floor.tables.map((table) => ({
            name: table.name,
            columns: table.columns.split(' ').sort(),
          })),
          actual: floor.tables.map(({ name }) => ({
            name,
            columns: rows.find((row) => row.name === name)?.columns.sort(),
          })),
        })
      } finally {
        await db.close()
      }
    }
    return results
  })
  for (const floor of floors) expect(floor.columns).toEqual(floor.actual)
  const [ground, second] = floors
  expect(ground.suggested).toEqual(ground.owned)
  expect(second.suggested).toEqual(['world.objects'])
})
