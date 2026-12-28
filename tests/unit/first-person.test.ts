import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import {
  cameraRelative,
  createCameraMotion,
  updateCameraMotion,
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

test('camera bob follows travelled distance and sprinting increases its strength', () => {
  const walk = createCameraMotion()
  const run = createCameraMotion()
  let walkPeak = 0
  let runPeak = 0
  for (let frame = 0; frame < 120; frame++) {
    updateCameraMotion(walk, { x: 0, y: -200 / 60, dt: 1 / 60, enabled: true })
    updateCameraMotion(run, { x: 0, y: -320 / 60, dt: 1 / 60, enabled: true })
    walkPeak = Math.max(walkPeak, Math.abs(walk.y))
    runPeak = Math.max(runPeak, Math.abs(run.y))
  }
  assert.ok(walkPeak > 0.3)
  assert.ok(runPeak > walkPeak * 1.3)
  assert.ok(runPeak < 1.5)
  const phase = walk.phase
  for (let frame = 0; frame < 120; frame++)
    updateCameraMotion(walk, { x: 0, y: 0, dt: 1 / 60, enabled: true })
  assert.equal(walk.phase, phase)
  for (const value of [walk.x, walk.y, walk.pitch, walk.roll])
    assert.ok(Math.abs(value) < 1e-5)
})

test('strafe lean and momentum settle; disabling motion clears all offsets immediately', () => {
  const motion = createCameraMotion()
  updateCameraMotion(motion, { x: 4, y: -4, dt: 0.02, enabled: true })
  assert.notEqual(motion.roll, 0)
  assert.notEqual(motion.pitch, 0)
  assert.ok(motion.pitch < 0)
  updateCameraMotion(motion, { x: 0, y: 0, dt: 0.02, enabled: true })
  assert.ok(motion.pitch > 0)
  updateCameraMotion(motion, { x: 0, y: 0, dt: 0.02, enabled: false })
  assert.deepEqual(motion, createCameraMotion())
})

test('equal travel preserves stride phase at different speeds and view headings', () => {
  const slow = createCameraMotion()
  const fast = createCameraMotion()
  updateCameraMotion(slow, { x: 0, y: -7, dt: 0.05, enabled: true })
  updateCameraMotion(fast, { x: 0, y: -7, dt: 0.025, enabled: true })
  close(slow.phase, fast.phase)
  for (const yaw of [0, Math.PI / 2, -1]) {
    const world = cameraRelative({ x: 2, y: -7 }, yaw)
    const local = cameraRelative(world, -yaw)
    close(local.x, 2)
    close(local.y, -7)
  }
})

test('backward pitch and both strafe lean directions follow actual movement', () => {
  const backward = createCameraMotion()
  updateCameraMotion(backward, { x: 0, y: 4, dt: 0.02, enabled: true })
  assert.ok(backward.pitch > 0)
  for (const x of [-4, 4]) {
    const motion = createCameraMotion()
    updateCameraMotion(motion, { x, y: 0, dt: 0.02, enabled: true })
    assert.equal(Math.sign(motion.lean), -Math.sign(x))
    updateCameraMotion(motion, { x, y: 0, dt: 0, enabled: true })
    assert.deepEqual(motion, createCameraMotion())
  }
})

test('camera motion is consistent across frame rates', () => {
  const simulate = (hz: number) => {
    const motion = createCameraMotion()
    for (let frame = 0; frame < hz * 2; frame++)
      updateCameraMotion(motion, {
        x: 50 / hz,
        y: -200 / hz,
        dt: 1 / hz,
        enabled: true,
      })
    for (let frame = 0; frame < hz / 10; frame++)
      updateCameraMotion(motion, { x: 0, y: 0, dt: 1 / hz, enabled: true })
    return motion
  }
  const slow = simulate(30)
  const fast = simulate(120)
  for (const key of ['phase', 'x', 'y', 'pitch', 'roll'] as const)
    assert.ok(Math.abs(slow[key] - fast[key]) < 1e-5, key)
})

test('camera motion is additive without drift and leaves aim yaw unchanged', () => {
  const camera = new PerspectiveCamera()
  const motion = createCameraMotion()
  updateCameraMotion(motion, { x: 2, y: -3, dt: 0.02, enabled: true })
  const at = { x: 160, y: 556 }
  const angle = { yaw: Math.PI / 2, pitch: 0.2 }
  setFirstPersonView(camera, at, 6, angle, motion)
  const position = camera.position.clone()
  const rotation = camera.quaternion.clone()
  for (let frame = 0; frame < 100; frame++)
    setFirstPersonView(camera, at, 6, angle, motion)
  assert.ok(camera.position.equals(position))
  assert.ok(camera.quaternion.equals(rotation))
  close(camera.rotation.y, angle.yaw)
  close(camera.position.x, at.x)
  close(camera.position.z, at.y - motion.x)
  close(camera.position.y, 68 + motion.y)
  setFirstPersonView(camera, at, 6, angle)
  close(camera.position.y, 68)
  close(camera.rotation.x, angle.pitch)
  close(camera.rotation.z, 0)
})

test('Q/C turn and the right stick looks vertically with a dead zone', () => {
  assert.deepEqual(lookInput(['q']), { x: -1, y: 0 })
  assert.deepEqual(lookInput(['c']), { x: 1, y: 0 })
  assert.deepEqual(lookInput([], { axes: [0, 0, 0.1, -0.8], buttons: [] }), {
    x: 0,
    y: -0.8,
  })
})
