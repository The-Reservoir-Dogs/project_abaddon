import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  AnimationMixer,
  Box3,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PropertyBinding,
  SkinnedMesh,
  Texture,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const assetUrl = new URL(
  '../../public/assets/ground-floor/characters/mira/mira.glb',
  import.meta.url,
)

test('Mira ships as a self-contained GLB with playable character animation', async () => {
  const bytes = readFileSync(assetUrl)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2, 'GLB version')
  assert.equal(bytes.readUInt32LE(8), bytes.length, 'GLB file length')

  const jsonEnd = 20 + bytes.readUInt32LE(12)
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON')
  assert.equal(bytes.readUInt32LE(jsonEnd + 4), 0x004e4942, 'BIN chunk')
  const binLength = bytes.readUInt32LE(jsonEnd)
  assert.equal(jsonEnd + 8 + binLength, bytes.length, 'BIN chunk ends at EOF')

  const manifest = JSON.parse(bytes.toString('utf8', 20, jsonEnd)) as {
    buffers: { byteLength: number; uri?: string }[]
    bufferViews: { buffer: number; byteOffset?: number; byteLength: number }[]
    images?: { bufferView?: number; uri?: string }[]
    textures?: { source?: number }[]
  }
  assert.equal(manifest.buffers.length, 1, 'one embedded GLB buffer')
  const [buffer] = manifest.buffers
  assert.equal(buffer.uri, undefined, 'no external geometry buffer')
  assert(buffer.byteLength <= binLength && binLength - buffer.byteLength <= 3)
  for (const view of manifest.bufferViews) {
    const start = view.byteOffset ?? 0
    assert.equal(view.buffer, 0)
    assert(
      start >= 0 &&
        view.byteLength > 0 &&
        start + view.byteLength <= buffer.byteLength,
    )
  }
  assert(manifest.images?.length, 'embedded material textures')
  for (const image of manifest.images) {
    assert.equal(image.uri, undefined, 'no external texture')
    assert(
      image.bufferView !== undefined && manifest.bufferViews[image.bufferView],
    )
  }

  const loader = new GLTFLoader().register(() => ({
    name: 'MiraNodeTextureStub',
    loadTexture: async (index) => {
      const source = manifest.textures?.[index]?.source
      assert(
        source !== undefined && manifest.images?.[source],
        'texture has an embedded source',
      )
      return new Texture()
    },
  }))
  const { scene, animations } = await loader.parseAsync(
    Uint8Array.from(bytes).buffer,
    '',
  )
  const meshes: Mesh[] = []
  scene.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object)
  })
  assert(meshes.length > 0, 'the default scene has renderable geometry')
  const renderNodes = new Set<Object3D>()
  let usesEmbeddedNeon = false
  for (const mesh of meshes) {
    assert(
      mesh.geometry.getAttribute('position')?.count >= 3,
      'mesh has vertex positions',
    )
    for (let node: Object3D | null = mesh; node; node = node.parent) {
      renderNodes.add(node)
    }
    if (mesh instanceof SkinnedMesh) {
      assert(mesh.skeleton.bones.length > 0, 'skinned geometry has bound bones')
      for (const attribute of ['skinIndex', 'skinWeight']) {
        assert.equal(
          mesh.geometry.getAttribute(attribute)?.count,
          mesh.geometry.getAttribute('position').count,
        )
      }
      for (const bone of mesh.skeleton.bones) renderNodes.add(bone)
    }
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material]
    usesEmbeddedNeon ||= materials.some(
      (material) =>
        material instanceof MeshStandardMaterial &&
        material.map &&
        material.metalnessMap &&
        material.roughnessMap &&
        material.emissiveMap &&
        material.emissiveIntensity > 0,
    )
  }
  assert(usesEmbeddedNeon, 'visible suit geometry uses embedded PBR and neon')

  const bounds = new Box3().setFromObject(scene, true)
  const size = bounds.getSize(new Vector3())
  assert(
    [...bounds.min, ...bounds.max].every(Number.isFinite),
    'finite scene bounds',
  )
  assert(size.y >= 1 && size.y <= 3, `unexpected character height: ${size.y}`)
  assert(size.x > 0 && size.z > 0, 'non-flat character bounds')
  assert(
    Math.abs(bounds.min.y) < size.y / 4,
    'character stands near ground level',
  )

  assert.deepEqual(animations.map(({ name }) => name).sort(), [
    'idle',
    'jump',
    'run',
    'walk',
  ])
  const mixer = new AnimationMixer(scene)
  for (const clip of animations) {
    assert(
      Number.isFinite(clip.duration) && clip.duration > 0,
      `${clip.name} has a duration`,
    )
    assert(
      clip.tracks.length > 0 && clip.validate(),
      `${clip.name} has valid keyframes`,
    )
    let drivesGeometry = false
    for (const track of clip.tracks) {
      const { nodeName } = PropertyBinding.parseTrackName(track.name)
      const target = PropertyBinding.findNode(scene, nodeName)
      assert(
        target instanceof Object3D,
        `${clip.name}: missing target ${nodeName}`,
      )
      drivesGeometry ||= renderNodes.has(target)
    }
    assert(drivesGeometry, `${clip.name} targets rendered geometry`)
    const action = mixer.clipAction(clip).play()
    mixer.update(clip.duration / 2)
    assert(
      new Box3()
        .setFromObject(scene, true)
        .min.toArray()
        .every(Number.isFinite),
      `${clip.name} produces finite geometry`,
    )
    action.stop()
  }
})
