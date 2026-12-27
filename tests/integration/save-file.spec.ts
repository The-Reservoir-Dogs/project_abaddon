import { expect, test, type Page } from '@playwright/test'

async function openFixture(page: Page) {
  await page.route('**/save-file-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Save file test</title>',
    }),
  )
  await page.goto('./save-file-test')
}

test('a round trip keeps deletions and resumes the active mission', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await openFixture(page)
  const outcome = await page.evaluate(async () => {
    const paths = [
      '/src/db/floor-client.ts',
      '/src/game/progress.ts',
      '/src/game/save-transfer.ts',
    ]
    const [client, progressModule, transfer] = (await Promise.all(
      paths.map((path) => import(path)),
    )) as [
      typeof import('../../src/db/floor-client.ts'),
      typeof import('../../src/game/progress.ts'),
      typeof import('../../src/game/save-transfer.ts'),
    ]
    const saveId = 'round-trip'
    await client.requestFloor({
      type: 'run',
      saveId,
      floorId: 'ground-floor',
      sql: "DELETE FROM ground_floor.desktops WHERE desktop_id = 'desk-06'",
      checkpoint: '',
      nearLift: false,
    })
    const store = await progressModule.openProgress(saveId)
    const saved = {
      ...(await store.read()),
      completed: ['cutscene-the-revelation', 'contact', 'list-desktops'],
      tutorials: ['dialogue'],
    }
    void store.save(saved)
    await store.flush()
    const progress = await store.read()
    await store.close()
    const text = await transfer.exportSave(saveId, progress)
    const slot = await transfer.importSave(text)
    const olderSlot = await transfer.importSave(
      text.replace(',"tutorials":["dialogue"]', ''),
    )
    const older = await progressModule.openProgress(olderSlot)
    const olderTutorials = (await older.read()).tutorials
    await older.close()
    localStorage.setItem('abaddon-active-save', slot)
    const imported = await progressModule.openProgress(slot)
    const resumed = await imported.read()
    await imported.close()
    const desks = await client.requestFloor({
      type: 'run',
      saveId: slot,
      floorId: 'ground-floor',
      sql: 'SELECT desktop_id FROM ground_floor.desktops ORDER BY desktop_id',
      checkpoint: '',
      nearLift: false,
    })
    const guidance = await client.loadMissionGuidance('ground-floor')
    return {
      text,
      slot,
      olderTutorials,
      active: transfer.activeSlot(),
      resumed,
      desks: desks.query?.rows.map((row) => row[0]),
      next: guidance.find((item) => !resumed.completed.includes(item.id))?.id,
      expectedNext: guidance.find((item) => !saved.completed.includes(item.id))
        ?.id,
    }
  })
  expect(outcome.text).toMatch(/^-- Project Abaddon save file/)
  expect(outcome.text).toContain('-- format: abaddon-save 1')
  expect(outcome.text).not.toContain('abaddon_internal')
  expect(outcome.text).not.toContain('checkpoints')
  expect(outcome.slot).not.toBe('round-trip')
  expect(outcome.active).toBe(outcome.slot)
  expect(outcome.resumed.completed).toEqual([
    'cutscene-the-revelation',
    'contact',
    'list-desktops',
  ])
  expect(outcome.resumed.tutorials).toEqual(['dialogue'])
  expect(outcome.olderTutorials).toEqual([])
  expect(outcome.desks).not.toContain('desk-06')
  expect(outcome.desks).toContain('desk-01')
  expect(outcome.next).toBe(outcome.expectedNext)
})

test('a corrupt file leaves the save unchanged', async ({ page }) => {
  test.setTimeout(120_000)
  await openFixture(page)
  const outcome = await page.evaluate(async () => {
    const paths = ['/src/game/progress.ts', '/src/game/save-transfer.ts']
    const [progressModule, transfer] = (await Promise.all(
      paths.map((path) => import(path)),
    )) as [
      typeof import('../../src/game/progress.ts'),
      typeof import('../../src/game/save-transfer.ts'),
    ]
    const store = await progressModule.openProgress('default')
    await store.save({ ...(await store.read()), completed: ['contact'] })
    const progress = await store.read()
    await store.close()
    const text = await transfer.exportSave('default', progress)
    const slotsBefore = localStorage.getItem('abaddon-save-slots') ?? '[]'
    const databasesBefore = (await indexedDB.databases()).length
    const broken = [
      text.replace('"floors":[', '"floors":[{"floorId":"nowhere"},'),
      text.slice(0, text.length / 2),
      'DROP TABLE everything;',
      text.replace(/"desktop_id":"desk-01"/g, '"desktop_id":null'),
    ]
    const errors: string[] = []
    for (const file of broken)
      errors.push(
        await transfer.importSave(file, { replace: 'default' }).then(
          () => 'imported',
          (error: Error) => error.message,
        ),
      )
    const after = await progressModule.openProgress('default')
    const unchanged = await after.read()
    await after.close()
    return {
      errors,
      unchanged,
      active: transfer.activeSlot(),
      slotsSame:
        (localStorage.getItem('abaddon-save-slots') ?? '[]') === slotsBefore,
      databasesSame: (await indexedDB.databases()).length === databasesBefore,
    }
  })
  expect(outcome.errors).not.toContain('imported')
  expect(outcome.unchanged.completed).toEqual(['contact'])
  expect(outcome.active).toBe('default')
  expect(outcome.slotsSame).toBe(true)
  expect(outcome.databasesSame).toBe(true)
})
