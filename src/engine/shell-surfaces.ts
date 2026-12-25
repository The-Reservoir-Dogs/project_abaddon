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
import { softwareRenderer } from './render-tier.ts'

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

const period: Record<Finish, readonly [number, number]> = {
  deck: [238, 412],
  grate: [112, 112],
  wall: [296, 220],
}

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const wrap = (value: number) => value - Math.floor(value + 0.5)

type Sample = readonly [color: number, relief: number]

function deck(u: number, v: number): Sample {
  // A rectangular repeat contains two staggered hex plates. Choose the
  // nearest center in scene proportions so grooves match at each texture edge.
  let x = wrap(u)
  let y = wrap(v) * Math.sqrt(3)
  const bx = wrap(u - 0.5)
  const by = wrap(v - 0.5) * Math.sqrt(3)
  const alternate = bx * bx + by * by < x * x + y * y
  if (alternate) {
    x = bx
    y = by
  }
  const flat = Math.abs(x)
  const diagonal = flat * 0.5 + Math.abs(y) * Math.sqrt(3) * 0.5
  const edge = 0.5 - Math.max(flat, diagonal)
  const relief = clamp((edge - 0.009) / 0.026)
  const bevel = clamp((edge - 0.006) / 0.008) * (1 - relief)
  const facing = flat > diagonal ? Math.sign(x) : Math.sign(y)
  return [
    0.065 +
      relief * (alternate ? 0.43 : 0.48) +
      bevel * (facing < 0 ? 0.57 : 0.21),
    relief,
  ]
}

function grate(u: number, v: number): Sample {
  const row = Math.floor(v * 24)
  const x = wrap(u * 24 + (row % 2) * 0.5 - 0.5) / 0.31
  const y = wrap(v * 24 - 0.5) / 0.25
  const radius = Math.hypot(x, y)
  const relief = clamp((radius - 0.69) / 0.38)
  const rim = clamp((radius - 0.87) / 0.22) * clamp((1.4 - radius) / 0.29)
  return [0.025 + relief * 0.33 + (y < 0 ? rim * 0.21 : 0), relief]
}

function wall(u: number, v: number): Sample {
  const seam = Math.min(u, 1 - u)
  const base = v < 0.055 ? 0.48 : 0.63
  const relief = clamp((seam - 0.003) / 0.016)
  const lip = clamp(1 - Math.abs(v - 0.055) / 0.013)
  return [
    0.15 + (base - 0.15) * relief + lip * 0.09,
    relief * (0.63 + lip * 0.15),
  ]
}

const patterns = { deck, grate, wall }

function noise(x: number, y: number) {
  return (
    ((Math.imul(x ^ 83, 2747636419) ^ Math.imul(y ^ 29, 2654435761)) >>> 24) /
      255 -
    0.5
  )
}

function makeTexture(finish: Finish, reliefMap = false) {
  const size = finish === 'deck' ? 512 : 256
  const bytes = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [color, relief] = patterns[finish](
        (x + 0.5) / size,
        (y + 0.5) / size,
      )
      // Long horizontal streaks plus a finer isotropic grain. Keep recesses
      // clean so they read as machined joints instead of surface speckle.
      const brush = noise(0, y) * 0.028 + noise(x, y) * 0.024
      const grain = brush * relief
      const value = reliefMap ? relief + grain * 0.3 : color + grain
      const i = (y * size + x) * 4
      bytes[i] = Math.round(clamp(value * (reliefMap ? 1 : 0.92)) * 255)
      bytes[i + 1] = Math.round(clamp(value * (reliefMap ? 1 : 0.97)) * 255)
      bytes[i + 2] = Math.round(clamp(value) * 255)
      bytes[i + 3] = 255
    }
  }
  const texture = new DataTexture(bytes, size, size)
  texture.name = `ground-shell-${finish}${reliefMap ? '-relief' : ''}`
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
  const reliefTextures = new Map<Finish, DataTexture>()
  function textureFor(finish: Finish, relief = false) {
    const cache = relief ? reliefTextures : textures
    let texture = cache.get(finish)
    if (!texture) {
      texture = makeTexture(finish, relief)
      cache.set(finish, texture)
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
    material.roughness =
      finish === 'wall' ? 0.64 : finish === 'deck' ? 0.76 : 0.88
    if (!softwareRenderer) {
      material.bumpMap = textureFor(finish, true)
      material.bumpScale = finish === 'wall' ? 0.13 : 0.22
    }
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
          bool inShellCorridor = all(greaterThanEqual(deckPoint, shellCorridor.xy)) &&
              all(lessThan(deckPoint, shellCorridor.zw));
          if (inShellCorridor) {
            diffuseColor.rgb *= 0.75 * texture2D(shellGrate,
              deckPoint / vec2(${period.grate[0]}.0, ${period.grate[1]}.0)).rgb;
          } else {
            #include <map_fragment>
          }
        `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #ifdef USE_BUMPMAP
            vec3 shellBaseNormal = normal;
          #endif
          #include <normal_fragment_maps>
          #ifdef USE_BUMPMAP
            // Keep the deck relief from showing through the corridor overlay.
            if (inShellCorridor) normal = shellBaseNormal;
          #endif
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
      for (const texture of reliefTextures.values()) texture.dispose()
      reliefTextures.clear()
    },
  }
}
