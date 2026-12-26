import { expect, test, type Page } from '@playwright/test'

async function openFixture(page: Page) {
  await page.route('**/gameplay-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Gameplay test</title>',
    }),
  )
  await page.goto('./gameplay-test')
}

test('Episode 1 follows the story order and checks results, not query text', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openFixture(page)
  const outcome = await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { loadMissionGuidance, requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const floor = { saveId: 'gameplay-check', floorId: 'ground-floor' }
    const run = (sql: string, checkpoint: string) =>
      requestFloor({ ...floor, type: 'run', sql, checkpoint, nearLift: false })
    const guidance = await loadMissionGuidance('ground-floor')
    const equivalent = await run(
      'SELECT operator_name, label, desktop_id FROM ground_floor.desktops',
      'list-desktops',
    )
    const partial = await run(
      "SELECT desktop_id, label, operator_name FROM ground_floor.desktops WHERE desktop_id = 'desk-01'",
      'list-desktops',
    )
    const ownDesk = await run(
      "SELECT label, desktop_id FROM ground_floor.desktops WHERE operator_name = 'Riley'",
      'find-own-desktop',
    )
    const lifts = await run(
      'SELECT current_floor, door_state, label, elevator_id FROM ground_floor.elevators',
      'inspect-elevators',
    )
    const hidden = await run('SELECT * FROM missions', 'list-tables').then(
      () => 'allowed',
      (error: Error) => error.message,
    )
    return {
      order: guidance.map((step) => step.id),
      objective: [
        guidance[2].mission,
        guidance[2].title,
        guidance[2].anchor.id,
      ],
      speakers: guidance.map((step) => step.speaker),
      grading: guidance.some((step) =>
        Object.keys(step).some((key) => /expected|precondition/.test(key)),
      ),
      equivalent: equivalent.matched,
      partial: partial.matched,
      ownDesk: ownDesk.matched,
      lifts: lifts.matched,
      hidden,
    }
  })
  expect(outcome).toEqual({
    objective: ['The Revelation', 'Find the database server', 'server-01'],
    order: [
      'desktop-message',
      'zolom-contact',
      'find-server',
      'inspect-database',
      'list-desktops',
      'find-own-desktop',
      'list-tables',
      'inspect-elevators',
      'operate-lift',
    ],
    speakers: [
      'Anonymous',
      'Zolom',
      'Zolom',
      'Zolom',
      'Zolom',
      'Zolom',
      'Zolom',
      'Zolom',
      'Zolom',
    ],
    grading: false,
    equivalent: true,
    partial: false,
    ownDesk: true,
    lifts: true,
    hidden: 'This SQL feature is not available on this floor.',
  })
})
