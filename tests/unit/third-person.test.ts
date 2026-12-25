import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cameraRelative,
  chaseOffset,
  defaultPitch,
  orbitView,
  turnInput,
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

test('keyboard turn and mouse drag orbit without flipping the camera', () => {
  assert.equal(turnInput(['q']), 1)
  assert.equal(turnInput(['c']), -1)
  const start = { yaw: 0, pitch: defaultPitch }
  const right = orbitView(start, 100, 1000)
  const left = orbitView(start, -100, -1000)
  assert.ok(right.yaw < 0 && left.yaw > 0)
  assert.equal(right.pitch, 0.56)
  assert.equal(left.pitch, 0.12)
  const strafe = cameraRelative({ x: -1, y: 0 }, right.yaw)
  const forward = cameraRelative({ x: 0, y: -1 }, right.yaw)
  close(strafe.x * forward.x + strafe.y * forward.y, 0)
})

test('speed picks the Idle, Walk or Run clip', () => {
  assert.equal(gaitFor(0), 'Idle')
  assert.equal(gaitFor(60), 'Walk')
  assert.equal(gaitFor(runSpeed + 1), 'Run')
})
