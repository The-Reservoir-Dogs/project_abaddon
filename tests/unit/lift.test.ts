import assert from 'node:assert/strict'
import { test } from 'node:test'
import { overlap } from '../../src/engine/floor-plan.ts'
import { insideCabin, solidParts } from '../../src/engine/lift.ts'
import type { SceneObject } from '../../src/engine/world.ts'

const lift = (doorState: 'open' | 'closed'): SceneObject => ({
  source: 'elevators',
  id: 'lift1',
  kind: 'elevator',
  x: 1240,
  y: 184,
  width: 152,
  height: 128,
  layer: 10,
  label: '',
  solid: true,
  assetKey: null,
  ctaKey: 'operate-lift',
  attrs: { doorState, currentFloor: 0 },
})
const body = { x: 1300, y: 232, width: 32, height: 40 }
const blocked = (object: SceneObject, area: typeof body) =>
  solidParts(object).some((part) => overlap(part, area) > 0)

test('an open lift can be walked into and closed doors seal it', () => {
  for (let y = 232; y <= 320; y += 4)
    assert(!blocked(lift('open'), { ...body, y }), `${y}`)
  assert(blocked(lift('closed'), { ...body, y: 280 }))
  assert(!blocked(lift('closed'), body))
  assert(blocked(lift('open'), { ...body, x: 1236 }))
  assert(blocked(lift('open'), { ...body, y: 180 }))
  assert(blocked(lift('open'), { ...body, x: 1260, y: 280 }))
})

test('only a player clear of the doors is inside the cabin', () => {
  assert(insideCabin(lift('open'), body))
  assert(!insideCabin(lift('open'), { ...body, y: 264 }))
  assert(!insideCabin(lift('open'), { ...body, y: 340 }))
})
