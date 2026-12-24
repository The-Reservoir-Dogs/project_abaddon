import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cameraRelative,
  chaseOffset,
  clampZoom,
  turnInput,
  zoomRange,
} from '../../src/engine/gamepad.ts'
import { gaitFor, runSpeed } from '../../src/engine/characters.ts'

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9)

test('forward moves away from the chase camera', () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, 1]) {
    const offset = chaseOffset(yaw)
    const move = cameraRelative({ x: 0, y: -1 }, yaw)
    close(move.x, -offset.x / Math.hypot(offset.x, offset.z))
    close(move.y, -offset.z / Math.hypot(offset.x, offset.z))
  }
})

test('the camera sits behind and above the player', () => {
  const offset = chaseOffset(0)
  assert.equal(offset.x, 0)
  assert.ok(offset.z > 0)
  assert.ok(offset.height > 60 && offset.height < 188)
})

test('Q and C turn the camera', () => {
  assert.equal(turnInput(['q']), 1)
  assert.equal(turnInput(['c']), -1)
  assert.equal(turnInput(['q', 'c']), 0)
})

test('speed picks the Idle, Walk or Run clip', () => {
  assert.equal(gaitFor(0), 'Idle')
  assert.equal(gaitFor(60), 'Walk')
  assert.equal(gaitFor(runSpeed + 1), 'Run')
})

test('zoom stays within the chase camera range', () => {
  assert.equal(clampZoom(0.1), zoomRange[0])
  assert.equal(clampZoom(9), zoomRange[1])
  assert.equal(clampZoom(1), 1)
})
