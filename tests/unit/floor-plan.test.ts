import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groundPlan } from '../../src/floors/ground-floor/plan.ts'
import { fitsFloor } from '../../src/engine/floor-plan.ts'

test('Ground Floor has walkable routes through each wing, not through its bulkheads', () => {
  const step = 16
  const footprint = { width: 32, height: 40 }
  const canStand = (x: number, y: number) =>
    fitsFloor(groundPlan, { ...footprint, x: x - 16, y: y - 20 })
  const start = [336, 1120] as const
  const seen = new Set([start.join()])
  const queue: (readonly [number, number])[] = [start]
  for (const [x, y] of queue) {
    for (const [dx, dy] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      const point = [x + dx, y + dy] as const
      if (seen.has(point.join()) || !canStand(...point)) continue
      seen.add(point.join())
      queue.push(point)
    }
  }
  for (const room of groundPlan.rooms) {
    const center = [room.x + room.width / 2, room.y + room.height / 2]
    assert(seen.has(center.join()), `No route to ${room.label}`)
  }
  assert(!canStand(128, 640), 'solid lab bulkhead')
  assert(!canStand(64, 1792), 'outside the building footprint')
})
