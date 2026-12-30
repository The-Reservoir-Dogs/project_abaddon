import { expect, test } from '@playwright/test'
import { inRooms, overlap, wallSections } from '../../src/engine/floor-plan.ts'
import { groundPlan } from '../../src/floors/ground-floor/plan.ts'

test('Ground Floor SQL edits are committed and only a nearby scripted write records departure', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('/')
  const { placements, ...outcome } = await page.evaluate(async () => {
    const path = '/src/db/floor-client.ts'
    const { requestFloor } = (await import(
      path
    )) as typeof import('../../src/db/floor-client.ts')
    const floor = { saveId: 'ground-integration', floorId: 'ground-floor' }
    const run = (sql: string, checkpoint = '', aboard = false) =>
      requestFloor({ ...floor, type: 'run', sql, checkpoint, aboard })
    const call = (type: 'snapshot' | 'reset') =>
      requestFloor({ ...floor, type })
    const update =
      "UPDATE ground_floor.elevators SET current_floor = 1 WHERE elevator_id = 'lift1'"
    const seed = await call('snapshot')
    const lookup = await run(
      'SELECT label, desktop_id FROM ground_floor.desktops WHERE operator_name = $1',
      'find-own-desktop',
    )
    const edit = await run(
      "UPDATE ground_floor.props SET label = 'Open Meeting' WHERE prop_id = 'board1'",
    )
    const blocked = await run('DELETE FROM abaddon_internal.departure').then(
      () => false,
      () => true,
    )
    const npcUpdate = await run(
      "UPDATE ground_floor.staff SET behavior = 'idle', job = 'Operator' WHERE staff_id = 'npc3'",
    )
    const distant = await run(update, 'operate-lift')
    const called = await run(
      "UPDATE ground_floor.elevators SET current_floor = 0 WHERE elevator_id = 'lift1'",
    )
    const refuse = (sql: string, checkpoint: string) =>
      run(sql, checkpoint, true).then(
        () => '',
        (error: Error) => error.message,
      )
    const locked = [
      await refuse(update, 'list-tables'),
      await refuse(update.replace('= 1', '= 3'), 'operate-lift'),
    ]
    const reset = await call('reset')
    const nearby = await run(update, 'operate-lift', true)
    const reopened = await call('snapshot')
    return {
      placements: reset.objects ?? [],
      machines: seed.objects
        ?.filter(
          (object) =>
            object.assetKey &&
            ['air-handler', 'coolant-pump', 'scanner-gantry'].includes(
              object.assetKey,
            ),
        )
        .map((object) => object.id)
        .sort(),
      matched: lookup.matched,
      label: edit.objects?.find((object) => object.id === 'board1')?.label,
      blocked,
      distant: distant.departed,
      left: distant.objects?.find((object) => object.id === 'lift1')?.attrs,
      called: called.objects?.find((object) => object.id === 'lift1')?.attrs,
      locked,
      reset: reset.objects?.find((object) => object.id === 'board1')?.label,
      nearby: nearby.departed,
      npc: npcUpdate.objects?.find((object) => object.id === 'npc3')?.attrs,
      npcReset: reset.objects?.find((object) => object.id === 'npc3')?.attrs,
      otherLift: nearby.objects?.find((object) => object.id === 'lift1')?.attrs,
      reopened: reopened.departed,
    }
  })
  expect(placements.length).toBeGreaterThan(0)
  const walls = [...wallSections(groundPlan)]
  for (const [index, object] of placements.entries()) {
    const { x, y, width, height } = object
    const clearance = {
      x: x - 4,
      y: y - 4,
      width: width + 8,
      height: height + 8,
    }
    expect(inRooms(groundPlan, clearance), `${object.id} outside floor`).toBe(
      true,
    )
    expect(
      walls.some((wall) => overlap(wall, clearance)),
      `${object.id} clips wall or doorway`,
    ).toBe(false)
    for (const other of placements.slice(index + 1)) {
      expect(overlap(object, other), `${object.id} overlaps ${other.id}`).toBe(
        0,
      )
    }
  }
  expect(outcome).toEqual({
    machines: [],
    matched: true,
    label: 'Open Meeting',
    blocked: true,
    distant: false,
    left: { currentFloor: 1, doorState: 'closed' },
    called: { currentFloor: 0, doorState: 'open' },
    locked: [
      'The lift can’t take you to Floor 1 yet.',
      'The lift can’t take you to Floor 3 yet.',
    ],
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
      job: 'Dispatch Operator',
      speed: 45,
      wanderRadius: 110,
    },
    otherLift: { currentFloor: 1, doorState: 'closed' },
    reopened: true,
  })
})
