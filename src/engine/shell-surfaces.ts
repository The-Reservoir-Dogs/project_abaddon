import {
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Vector3,
  Vector4,
  type Material,
} from 'three'
import type { Footprint } from './floor-plan.ts'

type Finish = 'deck' | 'grate' | 'wall'

const finishes: ReadonlyMap<string, Finish> = new Map([
  ['floor', 'deck'],
  ['sentFloor', 'deck'],
  ['cryo', 'deck'],
  ['grate', 'grate'],
  ['opsFloor', 'grate'],
  ['wallIn', 'wall'],
  ['wallOut', 'wall'],
  ['sentWall', 'wall'],
])

const period: Record<Finish, [number, number]> = {
  deck: [132, 132],
  grate: [64, 64],
  wall: [132, 128],
}

function deck(u: number, v: number) {
  const x = Math.abs(u - 0.5)
  const y = Math.abs(v - 0.5)
  // Four clipped corners form diamond inserts where adjacent plates meet.
  const diagonal = (0.78 - x - y) * Math.SQRT1_2
  const edge = diagonal > 0 ? Math.min(0.5 - x, 0.5 - y, diagonal) : -diagonal
  if (edge < 0.01) return 0.28
  if (edge < 0.023) return u + v < 1 ? 1 : 0.54
  return diagonal > 0 ? 0.85 : 0.62
}

function grate(u: number, v: number) {
  if (Math.min(u, 1 - u, v, 1 - v) < 0.027) return 0.25
  if (Math.min(u, 1 - u, v, 1 - v) < 0.054) return 0.78
  const row = Math.floor(v * 16)
  const x = (((u * 16 + (row % 2) * 0.5) % 1) - 0.5) / 0.36
  const y = (((v * 16) % 1) - 0.5) / 0.29
  const hole = x * x + y * y
  return hole < 0.74 ? 0.15 : hole < 1.22 && y > 0 ? 0.93 : 0.59
}

function wall(u: number, v: number) {
  const x = Math.abs(u - 0.5)
  const y = Math.abs(v - 0.5)
  const edge = Math.min(0.479 - x, 0.389 - y, (0.81 - x - y) * Math.SQRT1_2)
  if (v < 0.055) return 0.48
  if (v < 0.068 || v > 0.94) return 1
  if (edge < 0) return 0.72
  if (edge < 0.012) return 0.38
  if (edge < 0.03) return v > 0.83 || u < 0.06 ? 1 : 0.59
  return 0.87
}

const patterns = { deck, grate, wall }

function makeTexture(finish: Finish) {
  const size = 256
  const bytes = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const value = patterns[finish]((x + 0.5) / size, (y + 0.5) / size)
      const grain =
        ((Math.imul(x ^ 83, 2747636419) ^ Math.imul(y ^ 29, 2654435761)) >>>
          24) /
        255
      const color = Math.min(
        255,
        Math.round((value + (grain - 0.5) * 0.07) * 255),
      )
      const i = (y * size + x) * 4
      bytes[i] = bytes[i + 1] = bytes[i + 2] = color
      bytes[i + 3] = 255
    }
  }
  const texture = new DataTexture(bytes, size, size)
  texture.name = `ground-shell-${finish}`
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

// Project authored vertices in scene units once per mesh. Standard UV sampling
// keeps the same color map on Standard and Lambert without custom shaders.
export function createShellSurfaces(corridor?: Footprint) {
  const textures = new Map<Finish, DataTexture>()
  function textureFor(finish: Finish) {
    let texture = textures.get(finish)
    if (!texture) {
      texture = makeTexture(finish)
      textures.set(finish, texture)
    }
    return texture
  }
  function apply(mesh: Mesh, material: MeshStandardMaterial) {
    const finish = finishes.get(material.name)
    if (!finish || material.map || Array.isArray(mesh.material)) return
    const original = mesh.geometry
    const geometry = original.index ? original.toNonIndexed() : original
    geometry.computeVertexNormals()
    mesh.geometry = geometry
    const positions = geometry.getAttribute('position')
    const point = new Vector3()
    const uv = new Float32Array(positions.count * 2)
    const [width, height] = period[finish]
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
      // Walls run along either horizontal axis, so x + z measures distance
      // along both and keeps the finish continuous across authored bevels.
      uv[2 * i] = (finish === 'wall' ? point.x + point.z : point.x) / width
      uv[2 * i + 1] = (finish === 'wall' ? point.y : point.z) / height
    }
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    material.map = textureFor(finish)
    material.roughness = finish === 'wall' ? 0.78 : 0.95
  }
  // Some of the service corridor is part of the neutral deck primitive in the
  // GLB. Sample the grate there without splitting or moving authored triangles.
  function finishCorridor(rendered: Material) {
    if (!corridor) return
    const { x, y, width, height } = corridor
    const bounds = new Vector4(x, y, x + width, y + height)
    const grateMap = textureFor('grate')
    rendered.onBeforeCompile = (shader) => {
      shader.uniforms.shellGrate = { value: grateMap }
      shader.uniforms.shellCorridor = { value: bounds }
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <map_pars_fragment>',
          `
          #include <map_pars_fragment>
          uniform sampler2D shellGrate;
          uniform vec4 shellCorridor;
        `,
        )
        .replace(
          '#include <map_fragment>',
          `
          vec2 deckPoint = vMapUv * vec2(${period.deck[0]}.0, ${period.deck[1]}.0);
          if (all(greaterThanEqual(deckPoint, shellCorridor.xy)) &&
              all(lessThan(deckPoint, shellCorridor.zw))) {
            diffuseColor.rgb *= 0.34 * texture2D(shellGrate,
              deckPoint / vec2(${period.grate[0]}.0, ${period.grate[1]}.0)).rgb;
          } else {
            #include <map_fragment>
          }
        `,
        )
    }
  }
  return {
    apply,
    finishCorridor,
    dispose() {
      for (const texture of textures.values()) texture.dispose()
      textures.clear()
    },
  }
}
