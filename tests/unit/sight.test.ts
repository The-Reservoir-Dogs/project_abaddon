import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ShellGrid } from '../../src/engine/shell-grid.ts'
import { sightEdge } from '../../src/engine/sight.ts'

const grid: ShellGrid = {
  columns: 100,
  rows: 100,
  originX: 0,
  originZ: 0,
  solid: new Uint8Array(10_000),
  floor: new Uint8Array(10_000).fill(1),
}
const from = { x: 400, y: 400 }

test('camera sight turns clockwise from north', () => {
  const middle = (angle: number) => {
    const { x, y } = sightEdge(grid, from, angle)[10]
    return [Math.round(x), Math.round(y)]
  }
  assert.deepEqual(middle(0), [400, 200])
  assert.deepEqual(middle(90), [600, 400])
})

test('camera sight stops at walls', () => {
  const walled = { ...grid, solid: new Uint8Array(10_000) }
  walled.solid.fill(1, 40 * 100, 41 * 100)
  for (const { y } of sightEdge(walled, from, 0)) assert(y >= 328)
})
