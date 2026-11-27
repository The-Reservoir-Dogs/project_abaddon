import { expect, test } from '@playwright/test'

test('worker loads isolated floor edits after the tab closes', async ({
  page,
  context,
}) => {
  // This test opens several real WASM databases on shared CI runners.
  test.setTimeout(90_000)
  await page.goto('/')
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
  await reopened.goto('/')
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
