import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { groundPlan } from '../../src/floors/ground-floor/plan.ts'
import {
  furnitureOverlap,
  planShellGrid,
  shellBlocks,
} from '../../src/engine/shell-grid.ts'

const bytes = readFileSync('public/assets/world/ground-floor-shell.glb')
const grid = planShellGrid(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  groundPlan.shell!,
)

test('the north bulkhead closes the exposed floor edge', () => {
  const area = { x: 960, y: 168, width: 32, height: 40 }
  assert(shellBlocks(grid, area))
  assert(!shellBlocks(grid, { ...area, y: 248 }))
})

test('the central passage fits the full player with room to steer', () => {
  for (const x of [688, 704, 720])
    for (let y = 434; y <= 514; y += 4)
      assert(!shellBlocks(grid, { x, y, width: 32, height: 40 }), `${x},${y}`)
})

test('the Med Bay bed is solid and the opening walkway is clear', () => {
  const body = { x: 568, y: 240, width: 32, height: 40 }
  assert(furnitureOverlap(grid, body) > 0, 'bed blocks the body')
  assert.equal(furnitureOverlap(grid, { ...body, x: 524, y: 224 }), 0)
  for (let y = 312; y <= 536; y += 4) {
    const area = { ...body, x: 144, y }
    assert(!shellBlocks(grid, area) && !furnitureOverlap(grid, area), `${y}`)
  }
})

test('every Ground Floor room is reachable inside the shell', () => {
  const step = 8
  const stand = (x: number, y: number) =>
    !shellBlocks(grid, { x: x - 12, y: y - 12, width: 24, height: 24 })
  const start = [144, 400] as const
  assert(stand(...start), 'operations start is open')
  const seen = new Set([start.join()])
  const queue: (readonly [number, number])[] = [start]
  for (const [x, y] of queue)
    for (const [dx, dy] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      const point = [x + dx, y + dy] as const
      if (seen.has(point.join()) || !stand(...point)) continue
      seen.add(point.join())
      queue.push(point)
    }
  for (const room of groundPlan.rooms) {
    const inside = [...seen].some((key) => {
      const [x, y] = key.split(',').map(Number)
      return (
        x > room.x &&
        x < room.x + room.width &&
        y > room.y &&
        y < room.y + room.height
      )
    })
    assert(inside, `No route to ${room.label}`)
  }
  assert(!stand(64, 1000), 'outside the shell is blocked')
})
