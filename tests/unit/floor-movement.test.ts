import assert from 'node:assert/strict'
import { test } from 'node:test'
import { floorMovement } from '../../src/engine/gamepad.ts'

const pad = (axes: number[], pressed: number[] = []) => ({
  axes,
  buttons: Array.from({ length: 16 }, (_, index) => ({
    pressed: pressed.includes(index),
  })),
})

test('keys move along floor axes', () => {
  assert.deepEqual(floorMovement(['w']), { x: 0, y: -1 })
  assert.deepEqual(floorMovement(['arrowdown']), { x: 0, y: 1 })
  assert.deepEqual(floorMovement(['arrowleft', 'd']), { x: 0, y: 0 })
  assert.deepEqual(floorMovement(['arrowright', 's']), {
    x: 1 / Math.SQRT2,
    y: 1 / Math.SQRT2,
  })
  assert.deepEqual(floorMovement(['e']), { x: 0, y: 0 })
})

test('gamepad stick and D-pad move along floor axes without turning', () => {
  assert.deepEqual(floorMovement([], pad([0.5, 0.1, 1, 0])), { x: 0.5, y: 0 })
  assert.deepEqual(floorMovement([], pad([0, 0, 1, 1], [12])), { x: 0, y: -1 })
  assert.deepEqual(floorMovement(['a'], pad([1, 0], [15])), { x: -1, y: 0 })
})
