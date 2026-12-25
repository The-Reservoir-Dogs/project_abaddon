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

test('baked-in furniture is absent and the opening walkway is clear', () => {
  const body = { x: 568, y: 240, width: 32, height: 40 }
  assert.equal(furnitureOverlap(grid, body), 0, 'old Med Bay bed is clear')
  assert(!shellBlocks(grid, body), 'old bed footprint remains walkable')
  for (const [x, y] of [
    [48, 432],
    [352, 152],
    [528, 112],
    [1128, 312],
    [688, 944],
    [1080, 800],
  ]) {
    const area = { ...body, x, y }
    assert.equal(furnitureOverlap(grid, area), 0, `${x},${y} has no baked prop`)
    assert(!shellBlocks(grid, area), `${x},${y} remains walkable`)
  }
  assert.equal(furnitureOverlap(grid, { ...body, x: 524, y: 224 }), 0)
  for (let y = 312; y <= 536; y += 4) {
    const area = { ...body, x: 144, y }
    assert(!shellBlocks(grid, area) && !furnitureOverlap(grid, area), `${y}`)
  }
})

test('freestanding pillar footprints are walkable', () => {
  for (const [x, y] of [
    [164, 492],
    [340, 492],
    [164, 676],
    [344, 676],
    [824, 684],
    [840, 684],
  ])
    assert(
      !shellBlocks(grid, { x: x - 4, y: y - 4, width: 8, height: 8 }),
      `pillar remains at ${x},${y}`,
    )
})

test('east room deck gaps and Relay window passages allow a full player', () => {
  for (const [x, y] of [
    [1280, 240],
    [1280, 400],
    [1320, 560],
    [992, 864],
  ])
    assert(
      !shellBlocks(grid, { x, y, width: 32, height: 40 }),
      `deck gap ${x},${y}`,
    )
  for (const start of [584, 1056])
    for (let x = start; x <= start + 64; x += 4)
      assert(
        !shellBlocks(grid, { x, y: 560, width: 32, height: 40 }),
        `passage ${x},560`,
      )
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

test('the full player can walk to all open floor except the sealed corridor pocket', () => {
  const stand = (x: number, y: number) => {
    const area = { x, y, width: 32, height: 40 }
    return !shellBlocks(grid, area) && !furnitureOverlap(grid, area)
  }
  const seen = new Set(['144,536'])
  const queue = [[144, 536]]
  for (const [x, y] of queue)
    for (const [dx, dy] of [
      [4, 0],
      [-4, 0],
      [0, 4],
      [0, -4],
    ]) {
      const key = `${x + dx},${y + dy}`
      if (seen.has(key) || !stand(x + dx, y + dy)) continue
      seen.add(key)
      queue.push([x + dx, y + dy])
    }
  const sealed = { x: 480, y: 336, width: 160, height: 80 }
  const unreachable: string[] = []
  for (let y = 0; y < 1136; y += 8)
    for (let x = 0; x < 1440; x += 8) {
      const pocket =
        x >= sealed.x &&
        x < sealed.x + sealed.width &&
        y >= sealed.y &&
        y < sealed.y + sealed.height
      if (!pocket && stand(x, y) && !seen.has(`${x},${y}`))
        unreachable.push(`${x},${y}`)
    }
  assert.deepEqual(unreachable, [])
})

test('see-through bays let the full player cross in a straight line', () => {
  const crossings = [
    { from: [992, 424], to: [992, 528] },
    { from: [416, 560], to: [512, 560] },
    { from: [688, 608], to: [688, 696] },
    { from: [872, 608], to: [872, 696] },
    { from: [1300, 264], to: [1300, 360] },
    { from: [1032, 752], to: [1032, 872] },
    { from: [1300, 432], to: [1300, 544] },
  ]
  for (const { from, to } of crossings)
    for (let step = 0; step <= 30; step++) {
      const x = from[0] + ((to[0] - from[0]) * step) / 30
      const y = from[1] + ((to[1] - from[1]) * step) / 30
      const area = { x, y, width: 32, height: 40 }
      assert(
        !shellBlocks(grid, area) && !furnitureOverlap(grid, area),
        `blocked at ${x},${y}`,
      )
    }
})

test('open-looking wall bays are filled where the player is blocked', () => {
  const walls = groundPlan.shell!.infillWalls!
  for (const [x, y] of [
    [560, 490],
    [1088, 958],
    [1404, 560],
  ]) {
    assert(
      walls.some(
        (wall) =>
          x >= wall.x &&
          x <= wall.x + wall.width &&
          y >= wall.y &&
          y <= wall.y + wall.height,
      ),
      `no visible wall at ${x},${y}`,
    )
    assert(shellBlocks(grid, { x: x - 4, y: y - 4, width: 8, height: 8 }))
  }
})
