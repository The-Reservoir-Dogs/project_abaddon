import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  glbPositions,
  rasteriseShell,
  wallAt,
  cellSize,
} from '../../src/engine/shell-grid.ts'

const bytes = readFileSync('public/assets/world/ground-floor-shell.glb')
const grid = rasteriseShell(
  glbPositions(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  ),
)

test('shell grid covers the shell footprint', () => {
  assert.equal(grid.columns, Math.ceil(1426 / cellSize) + 1)
  assert.equal(grid.rows, Math.ceil(1132 / cellSize) + 1)
})

test('shell grid has walls and open floor', () => {
  let walls = 0
  for (const value of grid.solid) if (value === 1) walls++
  assert(walls > 500, `too few wall cells: ${walls}`)
  assert(walls < grid.solid.length / 3, `too many wall cells: ${walls}`)
  assert(wallAt(grid, -10, -10), 'outside is solid')
})
