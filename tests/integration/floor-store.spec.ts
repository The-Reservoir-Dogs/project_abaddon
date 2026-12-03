import { expect, test, type Page } from '@playwright/test'

async function openFixture(page: Page) {
  await page.route('**/floor-store-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Floor store test</title>',
    }),
  )
  await page.goto('./floor-store-test')
}

test('version-one floor upgrades preserve legacy objects and their geometry', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  const rows = await page.evaluate(async () => {
    const vite = '/src/db/floor-store.ts'
    const { openFloorStore } = (await import(
      vite
    )) as typeof import('../../src/db/floor-store.ts')
    const fixture = '/tests/integration/legacy-floor.ts'
    const { seedLegacyFloor } = (await import(
      fixture
    )) as typeof import('./legacy-floor.ts')
    await seedLegacyFloor()
    const copies = []
    for (let i = 0; i < 2; i++) {
      const store = await openFloorStore('legacy', 'fixture')
      try {
        copies.push(
          (
            await store.query(
              'SELECT id, x, y, asset_key, cta_key FROM world.objects',
            )
          ).rows,
        )
      } finally {
        await store.close()
      }
    }
    return copies
  })
  expect(rows).toEqual(
    Array.from({ length: 2 }, () => [
      { id: 'legacy', x: 12, y: 34, asset_key: null, cta_key: null },
    ]),
  )
})

test('worker loads isolated floor edits after the tab closes', async ({
  page,
  context,
}) => {
  // This test opens several real WASM databases on shared CI runners.
  test.setTimeout(90_000)
  await openFixture(page)
  await page.evaluate(async () => {
    const path = '/src/db/floor-store.ts'
    const { openFloorStore } = (await import(
      path
    )) as typeof import('../../src/db/floor-store.ts')
    for (const [floorId, label] of [
      ['fixture-a', 'Alpha'],
      ['fixture-b', 'Beta'],
    ]) {
      const db = await openFloorStore('integration', floorId)
      try {
        await db.query(
          'INSERT INTO world.objects (id, x, y, width, height, label) VALUES ($1, 0, 0, 24, 16, $2)',
          ['shared-id', label],
        )
      } finally {
        await db.close()
      }
    }
  })
  await page.close()

  const reopened = await context.newPage()
  await openFixture(reopened)
  const worlds = await reopened.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { loadFloorSnapshot } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const alpha = await loadFloorSnapshot('integration', 'fixture-a')
    const beta = await loadFloorSnapshot('integration', 'fixture-b')
    return [alpha, beta].map((objects) => objects.map((object) => object.label))
  })

  expect(worlds).toEqual([['Alpha'], ['Beta']])
})
