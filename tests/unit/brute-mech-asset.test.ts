import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const assetUrl = new URL(
  '../../public/assets/ground-floor/charcter/brute-mech/brute-mech.glb',
  import.meta.url,
)

test('brute-mech ships a skinned mesh with idle, walk and run clips', () => {
  const bytes = readFileSync(assetUrl)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  const jsonEnd = 20 + bytes.readUInt32LE(12)
  const manifest = JSON.parse(bytes.toString('utf8', 20, jsonEnd)) as {
    skins?: { joints: number[] }[]
    meshes: { primitives: { attributes: Record<string, number> }[] }[]
    animations?: { name?: string }[]
  }
  assert.ok(manifest.skins?.[0]?.joints.length, 'skeleton')
  const attributes = manifest.meshes[0].primitives[0].attributes
  assert.ok('JOINTS_0' in attributes && 'WEIGHTS_0' in attributes)
  const clips = (manifest.animations ?? []).map(({ name }) => name)
  for (const clip of ['|Idle', '|Walk', '|Run'])
    assert.ok(
      clips.some((name) => name?.endsWith(clip)),
      `${clip} clip`,
    )
})
