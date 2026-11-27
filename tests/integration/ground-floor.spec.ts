import { expect, test } from '@playwright/test'

test('Ground Floor SQL edits are committed and only a nearby scripted write records departure', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('/')
  const outcome = await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const floor = { saveId: 'ground-integration', floorId: 'ground-floor' }
    const run = (sql: string, checkpoint = '', nearLift = false) =>
      requestFloor({ ...floor, type: 'run', sql, checkpoint, nearLift })
    const call = (type: 'snapshot' | 'reset') =>
      requestFloor({ ...floor, type })
    const update =
      "UPDATE ground_floor.elevators SET door_state = 'closed', current_floor = 1 WHERE elevator_id = 'lift-01'"
    const seed = await call('snapshot')
    const lookup = await run(
      'SELECT label, desktop_id FROM ground_floor.desktops WHERE operator_name = $1',
      'find-own-desktop',
    )
    const edit = await run(
      "UPDATE world.objects SET label = 'Open Meeting' WHERE id = 'board-01'",
    )
    const blocked = await run('DELETE FROM abaddon_internal.departure').then(
      () => false,
      () => true,
    )
    const npcUpdate = await run(
      "UPDATE world.npcs SET behavior = 'idle', job = 'Operator' WHERE id = 'mara'",
    )
    const distant = await run(update, 'operate-lift')
    const reset = await call('reset')
    const nearby = await run(update, 'operate-lift', true)
    const reopened = await call('snapshot')
    return {
      count: seed.objects?.length,
      matched: lookup.matched,
      label: edit.objects?.find((object) => object.id === 'board-01')?.label,
      blocked,
      distant: distant.departed,
      reset: reset.objects?.find((object) => object.id === 'board-01')?.label,
      nearby: nearby.departed,
      npc: npcUpdate.objects?.find((object) => object.id === 'mara')?.attrs,
      npcReset: reset.objects?.find((object) => object.id === 'mara')?.attrs,
      otherLift: nearby.objects?.find((object) => object.id === 'lift-02')
        ?.attrs,
      reopened: reopened.departed,
    }
  })
  expect(outcome).toEqual({
    count: 62,
    matched: true,
    label: 'Open Meeting',
    blocked: true,
    distant: false,
    reset: 'Meeting in Progress',
    nearby: true,
    npc: {
      avatar: 'teal',
      behavior: 'idle',
      job: 'Operator',
      speed: 45,
      wanderRadius: 110,
    },
    npcReset: {
      avatar: 'teal',
      behavior: 'wander',
      job: 'Floor Technician',
      speed: 45,
      wanderRadius: 110,
    },
    otherLift: { currentFloor: 3, doorState: 'closed' },
    reopened: true,
  })
})
