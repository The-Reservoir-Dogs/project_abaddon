import assert from 'node:assert/strict'
import { test } from 'node:test'
import { routeField, traceRoute } from '../../src/engine/route.ts'
import { cellSize, type ShellGrid } from '../../src/engine/shell-grid.ts'

const body = { x: 40, y: 120, width: 32, height: 40 }
const start = { x: 40, y: 120 }

function room(door: boolean): ShellGrid {
  const columns = 60
  const rows = 40
  const solid = new Uint8Array(columns * rows)
  for (let row = 0; row < rows; row++)
    if (!door || row < 28 || row > 35) solid[row * columns + 30] = 1
  return {
    columns,
    rows,
    originX: 0,
    originZ: 0,
    solid,
    floor: new Uint8Array(columns * rows).fill(1),
  }
}

const east = ({ x }: { x: number }) => x >= 400

test('a route goes through the doorway and ends at the goal', () => {
  const route = traceRoute(routeField(room(true), [], body, east), start)
  assert(route.length > 0)
  assert(east(route.at(-1)!))
  const crossing = route.filter(
    ({ x }) => x + body.width > 240 && x < 240 + cellSize,
  )
  assert(crossing.length > 0)
  assert(crossing.every(({ y }) => y >= 224 && y + body.height <= 288))
})

test('a route goes around solid objects', () => {
  const crate = { x: 120, y: 80, width: 60, height: 120 }
  const route = traceRoute(routeField(room(true), [crate], body, east), start)
  assert(route.length > 0)
  assert(
    route.every(
      ({ x, y }) =>
        x + body.width <= crate.x ||
        x >= crate.x + crate.width ||
        y + body.height <= crate.y ||
        y >= crate.y + crate.height,
    ),
  )
})

test('an unreachable goal has no route', () => {
  assert.deepEqual(
    traceRoute(routeField(room(false), [], body, east), start),
    [],
  )
})
