import { expect, test, type Page } from '@playwright/test'

async function openFixture(page: Page) {
  await page.route('**/player-save-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Player save test</title>',
    }),
  )
  await page.goto('./player-save-test')
}

async function seedLegacy(page: Page, value: unknown) {
  await page.evaluate(async (legacy) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('abaddon-progress', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('floors')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('floors', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      tx.objectStore('floors').put(legacy, 'default/ground-floor')
    })
    db.close()
  }, value)
}

async function readLegacy(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('abaddon-progress', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const value = await new Promise<unknown>((resolve, reject) => {
      const request = db
        .transaction('floors')
        .objectStore('floors')
        .get('default/ground-floor')
      request.onsuccess = () => resolve(request.result ?? null)
      request.onerror = () => reject(request.error)
    })
    db.close()
    return value
  })
}

async function openAndRead(page: Page, saveId: string) {
  return page.evaluate(async (id) => {
    const path = '/src/game/progress.ts'
    const { openProgress } = (await import(
      path
    )) as typeof import('../../src/game/progress.ts')
    const store = await openProgress(id)
    try {
      return await store.read()
    } finally {
      await store.close()
    }
  }, saveId)
}

test('fresh save starts empty and persists progress across reopen', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  const reads = await page.evaluate(async () => {
    const path = '/src/game/progress.ts'
    const { openProgress } = (await import(
      path
    )) as typeof import('../../src/game/progress.ts')
    const first = await openProgress('fresh')
    const initial = await first.read()
    await first.save({
      ...initial,
      currentFloor: 'second-floor',
      completed: ['contact'],
      resetPending: true,
      tutorials: ['dialogue'],
    })
    await first.close()
    const second = await openProgress('fresh')
    try {
      return [initial, await second.read()]
    } finally {
      await second.close()
    }
  })
  expect(reads).toEqual([
    {
      version: 1,
      currentFloor: 'ground-floor',
      completed: [],
      resetPending: false,
      tutorials: [],
    },
    {
      version: 1,
      currentFloor: 'second-floor',
      completed: ['contact'],
      resetPending: true,
      tutorials: ['dialogue'],
    },
  ])
})

test('valid legacy progress migrates and the legacy key is removed', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  await seedLegacy(page, {
    version: 1,
    completed: ['contact', 'query'],
    resetPending: true,
  })
  expect(await openAndRead(page, 'default')).toEqual({
    version: 1,
    currentFloor: 'ground-floor',
    completed: ['contact', 'query'],
    resetPending: true,
    tutorials: [],
  })
  expect(await readLegacy(page)).toBeNull()
  expect(await openAndRead(page, 'default')).toMatchObject({
    completed: ['contact', 'query'],
  })
})

test('corrupt legacy progress rejects without a save and stays untouched', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  const corrupt = { version: 1, completed: [7], resetPending: 'no' }
  await seedLegacy(page, corrupt)
  await expect(openAndRead(page, 'default')).rejects.toThrow(
    'Unsupported legacy progress save.',
  )
  expect(await readLegacy(page)).toEqual(corrupt)
  const names = await page.evaluate(async () =>
    (await indexedDB.databases()).map((db) => db.name ?? ''),
  )
  expect(names.filter((name) => name.includes('player'))).toEqual([])
})

test('saved progress survives a reload without closing the store', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  await page.evaluate(async () => {
    const path = '/src/game/progress.ts'
    const { openProgress } = (await import(
      path
    )) as typeof import('../../src/game/progress.ts')
    const store = await openProgress('reload')
    await store.save({ ...(await store.read()), completed: ['contact'] })
  })
  await page.reload()
  expect(await openAndRead(page, 'reload')).toMatchObject({
    completed: ['contact'],
  })
})

test('a save from before tutorials upgrades without losing progress', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  await page.evaluate(async () => {
    const paths = [
      '/src/game/progress.ts',
      '/node_modules/@electric-sql/pglite/dist/index.js',
    ]
    const [{ openProgress }, { PGlite }] = (await Promise.all(
      paths.map((path) => import(path)),
    )) as [
      typeof import('../../src/game/progress.ts'),
      typeof import('@electric-sql/pglite'),
    ]
    const store = await openProgress('older')
    await store.save({ ...(await store.read()), completed: ['contact'] })
    await store.close()
    const db = await PGlite.create('idb://abaddon/older/player')
    await db.exec(
      'ALTER TABLE progress DROP COLUMN tutorials; DELETE FROM save_meta WHERE version = 2',
    )
    await db.close()
  })
  expect(await openAndRead(page, 'older')).toMatchObject({
    completed: ['contact'],
    tutorials: [],
  })
})
