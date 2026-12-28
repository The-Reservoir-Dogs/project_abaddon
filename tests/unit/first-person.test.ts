import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import {
  cameraRelative,
  lookAround,
  setFirstPersonBody,
  setFirstPersonView,
} from '../../src/engine/first-person.ts'
import { lookInput } from '../../src/engine/gamepad.ts'

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9)

test('turning keeps the camera at the player’s eyes above the floor deck', () => {
  const camera = new PerspectiveCamera()
  for (const yaw of [0, Math.PI / 2, -1]) {
    setFirstPersonView(camera, { x: 160, y: 556 }, 6.34, { yaw, pitch: 0.5 })
    assert.equal(camera.position.x, 160)
    assert.equal(camera.position.z, 556)
    assert.equal(camera.position.y, 68.34)
  }
})

test('body stays upright behind the eyes and faces view yaw, not movement', () => {
  const camera = new PerspectiveCamera()
  const body = new Group()
  for (const yaw of [0, Math.PI / 2, Math.PI, -1]) {
    setFirstPersonView(camera, { x: 160, y: 556 }, 6.34, { yaw, pitch: -1 })
    setFirstPersonBody(body, { x: 160, y: 556 }, 6.34, yaw)
    body.updateMatrixWorld(true)
    const direction = body.getWorldDirection(new Vector3())
    const forward = cameraRelative({ x: 0, y: -1 }, yaw)
    close(direction.x, forward.x)
    close(direction.z, forward.y)
    close(direction.y, 0)
    close(body.position.y, 6.34)
    const behind = body.position.clone().sub(camera.position).setY(0)
    assert.ok(behind.dot(direction) < 0)
    assert.ok(behind.length() < 10)
  }
})

test('walking forward follows the view on the floor even when looking up', () => {
  const camera = new PerspectiveCamera()
  for (const yaw of [0, Math.PI / 2, Math.PI, -1]) {
    setFirstPersonView(camera, { x: 0, y: 0 }, 0, { yaw, pitch: 0.5 })
    const { x, y } = cameraRelative({ x: 0, y: -1 }, yaw)
    const forward = camera.getWorldDirection(new Vector3())
    assert.ok(forward.y > 0)
    forward.setY(0).normalize()
    close(x, forward.x)
    close(y, forward.z)
  }
})

test('dragging looks left, right, up and down without flipping the view', () => {
  const start = { yaw: 0, pitch: 0 }
  const downRight = lookAround(start, 100, 1000)
  const upLeft = lookAround(start, -100, -1000)
  assert.ok(downRight.yaw < 0 && upLeft.yaw > 0)
  assert.ok(downRight.pitch < -1 && downRight.pitch > -Math.PI / 2)
  assert.ok(upLeft.pitch > 1 && upLeft.pitch < Math.PI / 2)
  assert.equal(lookAround(downRight, 0, 1000).pitch, downRight.pitch)
  assert.equal(lookAround(upLeft, 0, -1000).pitch, upLeft.pitch)
})

test('Q/C turn and the right stick looks vertically with a dead zone', () => {
  assert.deepEqual(lookInput(['q']), { x: -1, y: 0 })
  assert.deepEqual(lookInput(['c']), { x: 1, y: 0 })
  assert.deepEqual(lookInput([], { axes: [0, 0, 0.1, -0.8], buttons: [] }), {
    x: 0,
    y: -0.8,
  })
})
