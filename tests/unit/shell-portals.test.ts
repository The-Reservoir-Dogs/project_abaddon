import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  openShellPortals,
  removeGroundFloorSlab,
  removeSealedArch,
} from '../../src/engine/shell-portals.ts'
import { groundPlan } from '../../src/floors/ground-floor/plan.ts'

test('Operations freestanding pillars are absent from shell geometry', async () => {
  const bytes = readFileSync('public/assets/world/ground-floor-shell.glb')
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  scene.updateMatrixWorld(true)
  for (const [x, z] of [
    [164, 492],
    [340, 492],
    [164, 676],
    [344, 676],
  ]) {
    const ray = new Raycaster(
      new Vector3(x, 200, z),
      new Vector3(0, -1, 0),
      0,
      180,
    )
    assert.equal(ray.intersectObject(scene).length, 0, `pillar at ${x},${z}`)
  }
})

test('authored passages have real openings and keep the adjoining walls', async () => {
  const bytes = readFileSync('public/assets/world/ground-floor-shell.glb')
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  const doors = groundPlan.shell!.doors
  scene.updateMatrixWorld(true)
  const overhead = new Raycaster(
    new Vector3(563, 200, 378),
    new Vector3(0, -1, 0),
    0,
    100,
  )
  assert(overhead.intersectObject(scene).length, 'source slab covers the bay')
  removeGroundFloorSlab(scene)
  assert.equal(
    overhead.intersectObject(scene).length,
    0,
    'central bay is open from above',
  )
  overhead.ray.origin.set(590, 200, 443)
  assert.equal(
    overhead.intersectObject(scene).length,
    0,
    'diagonal extension does not cover the walkway',
  )
  const arch = new Raycaster(
    new Vector3(340, 70, 300),
    new Vector3(0, 0, 1),
    0,
    40,
  )
  assert(arch.intersectObject(scene)[0].distance < 20, 'sealed arch post')
  removeSealedArch(scene)
  scene.updateMatrixWorld(true)
  assert(
    arch.intersectObject(scene)[0].distance > 22,
    'sealed arch beside Crew Quarters door is gone',
  )
  openShellPortals(scene, doors)
  const frames = scene.getObjectByName('Open passage frames')!
  assert.equal(
    frames.children.length,
    doors.filter((door) => door.frame !== false).length,
  )
  scene.updateMatrixWorld(true)
  const beside = new Raycaster()
  const wallBeside = (door: (typeof doors)[number], along: number) => {
    const horizontal = door.axis === 'x'
    const start = horizontal ? door.y : door.x
    const depth = horizontal ? door.height : door.width
    beside.set(
      new Vector3(
        horizontal ? along : start - 8,
        70,
        horizontal ? start - 8 : along,
      ),
      new Vector3(horizontal ? 0 : 1, 0, horizontal ? 1 : 0),
    )
    beside.far = depth + 16
    const point = horizontal
      ? { x: along, y: start + depth / 2 }
      : { x: start + depth / 2, y: along }
    return (
      beside.intersectObject(scene).length > 0 ||
      groundPlan.shell!.infillWalls!.some(
        (wall) =>
          point.x >= wall.x &&
          point.x <= wall.x + wall.width &&
          point.y >= wall.y &&
          point.y <= wall.y + wall.height,
      )
    )
  }
  for (const door of doors) {
    const edge = door.axis === 'x' ? door.x : door.y
    const span = door.axis === 'x' ? door.width : door.height
    const walled =
      wallBeside(door, edge - 10) && wallBeside(door, edge + span + 10)
    assert.equal(
      door.frame !== false,
      walled,
      `frame matches wall at ${door.x},${door.y}`,
    )
  }
  scene.updateMatrixWorld(true)
  const ray = new Raycaster()
  for (const { x, y, width, height, axis } of doors) {
    const horizontal = axis === 'x'
    const direction = new Vector3(horizontal ? 0 : 1, 0, horizontal ? 1 : 0)
    ray.set(
      new Vector3(
        x + (horizontal ? width / 2 : 1),
        70,
        y + (horizontal ? 1 : height / 2),
      ),
      direction,
    )
    ray.far = (horizontal ? height : width) - 2
    assert.equal(ray.intersectObject(scene).length, 0, `blocked at ${x},${y}`)
  }
  ray.set(new Vector3(224, 70, 306), new Vector3(0, 0, 1))
  ray.far = 44
  assert.ok(
    ray.intersectObject(scene).length,
    'wall beside Operations stays solid',
  )
})
