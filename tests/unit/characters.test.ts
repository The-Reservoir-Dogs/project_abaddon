import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Box3, Mesh, Raycaster, SkinnedMesh, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  chippedSpeed,
  clipTimeScale,
  createCharacters,
  gaitFor,
  lookScale,
  playerModel,
  runSpeed,
  staffModel,
  turnToward,
  walkClipSpeed,
} from '../../src/engine/characters.ts'
import { groundPlan } from '../../src/floors/ground-floor/plan.ts'

test('speed picks the Idle, Walk or Run clip', () => {
  assert.equal(gaitFor(0), 'Idle')
  assert.equal(gaitFor(60), 'Walk')
  assert.equal(gaitFor(runSpeed + 1), 'Run')
})

test('clip time scale follows movement speed', () => {
  assert.equal(clipTimeScale('Idle', 0), 1)
  assert.equal(clipTimeScale('Walk', walkClipSpeed), 1)
  assert.ok(Math.abs(clipTimeScale('Walk', chippedSpeed) - 0.8) < 0.05)
  assert.equal(clipTimeScale('Walk', 10000), 2)
  assert.equal(clipTimeScale('Walk', 1), 0.5)
})

test('turning eases toward the target along the short arc', () => {
  const step = turnToward(0, Math.PI / 2, 1 / 60)
  assert.ok(step > 0 && step < Math.PI / 2)
  assert.ok(turnToward(3, -3, 1 / 60) > 3)
  assert.ok(Math.abs(turnToward(0, 1, 10) - 1) < 1e-6)
})

test('staff never uses the Apollyon bot and player has its own rig', () => {
  for (const id of ['a', 'bb', 'ccc', 'dddd'])
    assert.notEqual(staffModel('', id), 'apollyon-bot')
  assert.notEqual(playerModel, 'apollyon-bot')
})

test('staff model is deterministic per id and never the bot', () => {
  for (let i = 0; i < 200; i++) {
    const id = `npc-${i}`
    const model = staffModel('', id)
    assert.notEqual(model, 'apollyon-bot')
    assert.equal(staffModel('', id), model)
    assert.notEqual(staffModel('teal', id), 'apollyon-bot')
  }
})

test('chipped scale stays in range and is deterministic per id', () => {
  const sizes = new Set<number>()
  for (let i = 0; i < 200; i++) {
    const id = `npc-${i}`
    const size = lookScale('chipped', id)
    assert.ok(size >= 0.95 && size <= 1.05)
    assert.equal(lookScale('chipped', id), size)
    sizes.add(size)
  }
  assert.ok(sizes.size > 50)
  assert.notEqual(lookScale('operator', 'x'), 1)
})

function characterLoader() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  // Geometry and clips are enough here. Node has no browser image decoder.
  loader.register((parser) => ({
    name: 'skip-textures',
    async beforeRoot() {
      for (const material of parser.json.materials) {
        delete material.normalTexture
        delete material.occlusionTexture
        const pbr = material.pbrMetallicRoughness
        if (pbr) {
          delete pbr.baseColorTexture
          delete pbr.metallicRoughnessTexture
        }
      }
    },
  }))
  const parse = async (path: string) => {
    const file = await readFile(new URL(`../../public${path}`, import.meta.url))
    return loader.parseAsync(new Uint8Array(file).buffer, '')
  }
  loader.loadAsync = parse
  return loader
}

test('first-person body removes head triangles without changing the shared rig', async () => {
  const characters = createCharacters(characterLoader())
  const original = characters.spawn(playerModel, 'operator')
  const player = characters.spawnPlayer()
  await Promise.all([original.ready, player.ready])
  const meshes: SkinnedMesh[] = []
  for (const body of [original, player])
    body.root.traverse((node) => {
      if (node instanceof SkinnedMesh) meshes.push(node)
    })
  const [full, headless] = meshes
  const originalIndexCount = full.geometry.index!.count
  assert.notEqual(full.geometry, headless.geometry)
  assert.ok(headless.geometry.index!.count < full.geometry.index!.count)
  assert.ok(headless.geometry.index!.count > full.geometry.index!.count / 2)
  const skin = headless.geometry.getAttribute('skinIndex')
  const weights = headless.geometry.getAttribute('skinWeight')
  const head = headless.skeleton.bones.findIndex((bone) => bone.name === 'head')
  assert.ok(head >= 0)
  for (const vertex of headless.geometry.index!.array)
    for (let joint = 0; joint < 4; joint++)
      assert.ok(
        skin.getComponent(vertex, joint) !== head ||
          weights.getComponent(vertex, joint) < 0.5,
      )
  for (const bone of ['chest', 'legL', 'legR', 'foreL', 'foreR']) {
    const index = headless.skeleton.bones.findIndex(
      (joint) => joint.name === bone,
    )
    assert.ok(index >= 0)
    assert.ok(
      [...headless.geometry.index!.array].some(
        (vertex) => skin.getX(vertex) === index && weights.getX(vertex) > 0.5,
      ),
    )
  }
  player.update(0.1, 200, 'Walk')
  assert.equal(player.gait(), 'Walk')
  player.update(0.1, 320, 'Run')
  assert.equal(player.gait(), 'Run')
  player.update(0.3, 200, 'Walk')
  const forwardPose = headless.skeleton.bones.map((bone) =>
    bone.quaternion.clone(),
  )
  player.update(0.1, 200, 'Walk')
  player.update(0.1, -200, 'Walk')
  assert.equal(player.gait(), 'Walk')
  headless.skeleton.bones.forEach((bone, index) =>
    assert.ok(
      bone.quaternion
        .clone()
        .normalize()
        .angleTo(forwardPose[index].clone().normalize()) < 1e-6,
    ),
  )
  player.update(0.1, 0)
  assert.equal(player.gait(), 'Idle')
  let disposed = false
  headless.geometry.addEventListener('dispose', () => (disposed = true))
  player.dispose()
  assert.ok(disposed)
  assert.equal(full.geometry.index!.count, originalIndexCount)
  original.dispose()
  characters.dispose()
})

test('disposing the player and factory releases a late model without attaching it', async () => {
  const loader = characterLoader()
  const source = await loader.loadAsync('/assets/characters/sargon/sargon.glb')
  const resources: {
    dispose(): void
    addEventListener: Mesh['geometry']['addEventListener']
  }[] = []
  source.scene.traverse((node) => {
    if (!(node instanceof Mesh)) return
    resources.push(node.geometry)
    for (const material of [node.material].flat()) {
      resources.push(material)
      if (material.map) resources.push(material.map)
    }
  })
  let disposals = 0
  for (const resource of resources)
    resource.addEventListener('dispose', () => disposals++)
  let finish!: (model: typeof source) => void
  loader.loadAsync = () => new Promise((resolve) => (finish = resolve))
  const characters = createCharacters(loader)
  const player = characters.spawnPlayer()
  player.dispose()
  characters.dispose()
  finish(source)
  await player.ready
  assert.equal(player.root.children.length, 0)
  assert.ok(resources.length > 0)
  assert.equal(disposals, resources.length)
})

test('authored deck meets the animated character soles', async () => {
  const loader = characterLoader()
  const { scene } = await loader.loadAsync(
    '/assets/world/ground-floor-shell.glb',
  )
  scene.updateMatrixWorld(true)
  const ray = new Raycaster(new Vector3(500, 14, 560), new Vector3(0, -1, 0))
  const deck = ray.intersectObject(scene)[0].point.y
  const deckY = groundPlan.shell!.deckY!
  assert.ok(Math.abs(deckY - deck) < 0.01)

  const characters = createCharacters(loader)
  for (const model of [playerModel, 'rico', 'mira', 'karen'] as const) {
    const body = characters.spawn(
      model,
      model === playerModel ? 'operator' : 'chipped',
    )
    body.root.position.y = deckY
    await body.ready
    const [rig, contact] = body.root.children
    for (let frame = 0; frame < 16; frame++) {
      body.root.updateMatrixWorld(true)
      const sole = new Box3().setFromObject(rig, true).min.y
      assert.ok(sole >= deck && sole < deck + 1.5, `${model} sole y=${sole}`)
      body.update(0.1, 0)
    }
    const contactY = contact.getWorldPosition(new Vector3()).y
    assert.ok(contactY > deck && contactY < deck + 0.2)
    body.dispose()
  }
  characters.dispose()
})
