import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shellBlocks, type ShellGrid } from '../../src/engine/shell-grid.ts'

test('shell queries include thin overlaps but not touching edges', () => {
  const grid: ShellGrid = {
    columns: 6,
    rows: 6,
    originX: 10,
    originZ: 20,
    solid: new Uint8Array(36),
    floor: new Uint8Array(36).fill(1),
  }
  grid.solid[4] = 1
  const player = { x: 10, y: 20, width: 32, height: 40 }
  assert.equal(shellBlocks(grid, player), false)
  assert.equal(shellBlocks(grid, { ...player, x: 10.005 }), true)
  grid.solid[4] = 0
  grid.floor[4] = 0
  assert.equal(shellBlocks(grid, { ...player, x: 10.005 }), true)
})
