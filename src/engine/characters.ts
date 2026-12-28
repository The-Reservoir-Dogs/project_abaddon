import {
  AnimationMixer,
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from 'three'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

export const characterModels = [
  'rico',
  'mira',
  'sargon',
  'karen',
  'apollyon-bot',
] as const
export type CharacterModel = (typeof characterModels)[number]
export type Gait = 'Idle' | 'Walk' | 'Run'

export const runSpeed = 150
export const walkClipSpeed = 88
export const runClipSpeed = 300
export const chippedSpeed = 70
export type Look = 'operator' | 'chipped'

export function clipTimeScale(gait: Gait, speed: number) {
  if (gait === 'Idle') return 1
  const natural = gait === 'Run' ? runClipSpeed : walkClipSpeed
  return Math.min(2, Math.max(0.5, speed / natural))
}

export function turnToward(
  current: number,
  target: number,
  dt: number,
  rate = 10,
) {
  const delta = Math.atan2(
    Math.sin(target - current),
    Math.cos(target - current),
  )
  return current + delta * (1 - Math.exp(-rate * dt))
}

const looks: Record<
  Look,
  { tint: [number, number, number]; keep: number; desaturate: number }
> = {
  operator: { tint: [0.22, 0.3, 0.52], keep: 0.15, desaturate: 0.55 },
  chipped: { tint: [0.6, 0.68, 0.78], keep: 0.1, desaturate: 0.85 },
}

export function idHash(id: string) {
  let hash = 2166136261
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  return (hash >>> 0) / 4294967295
}

export function lookScale(look: Look | undefined, id: string) {
  if (look === 'chipped') return 0.95 + idHash(id) * 0.1
  if (look === 'operator') return 1.03
  return 1
}

export const chippedHeadDrop = 0.35

function tinted(source: MeshStandardMaterial, look: Look) {
  const copy = source.clone()
  const { tint, keep, desaturate } = looks[look]
  copy.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        float warm = smoothstep(0.03, 0.12, c.r - c.b) * smoothstep(0.0, 0.05, c.g - c.b) * smoothstep(0.08, 0.2, l);
        vec3 cloth = mix(c, vec3(l), ${desaturate.toFixed(3)}) * vec3(${tint.map((v) => (v * 2.2).toFixed(3)).join(', ')});
        cloth = mix(cloth, c, ${keep.toFixed(3)});
        diffuseColor.rgb = mix(cloth, c, warm);
      }`,
    )
  }
  copy.customProgramCacheKey = () => `look-${look}`
  return copy
}

function dress(model: Object3D, look: Look, scale: number) {
  const owned: { dispose(): void }[] = []
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return
    node.castShadow = true
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material]
    const dressed = materials.map((source) => {
      if (!(source instanceof MeshStandardMaterial)) return source
      const copy = tinted(source, look)
      owned.push(copy)
      return copy
    })
    node.material = Array.isArray(node.material) ? dressed : dressed[0]
  })
  if (look !== 'chipped') return owned
  let neck: Object3D | undefined
  model.traverse((node) => {
    if (!neck && /neck/i.test(node.name)) neck = node
  })
  model.traverse((node) => {
    if (!neck && /head/i.test(node.name)) neck = node
  })
  const chipMaterial = new MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff1a1a,
    emissiveIntensity: 2.4,
  })
  const chipGeometry = new SphereGeometry(1.4, 12, 8)
  const chip = new Mesh(chipGeometry, chipMaterial)
  owned.push(chipMaterial, chipGeometry)
  if (neck) {
    const world = new Vector3()
    neck.getWorldScale(world)
    chip.scale.setScalar(1 / (world.x * scale || 1))
    chip.position.set(0, 0, -6 / (world.x * scale || 1))
    neck.add(chip)
  } else {
    chip.position.set(0, 58 / scale, -6 / scale)
    model.add(chip)
  }
  return owned
}

export function gaitFor(speed: number): Gait {
  if (speed <= 1) return 'Idle'
  return speed >= runSpeed ? 'Run' : 'Walk'
}

export function createCharacters(loader: GLTFLoader, height = 66) {
  const models = new Map<
    CharacterModel,
    Promise<{ scene: Object3D; animations: AnimationClip[] }>
  >()
  const loaded: Object3D[] = []
  let factoryDisposed = false
  function disposeModel(scene: Object3D) {
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return
      node.geometry.dispose()
      for (const material of [node.material].flat()) {
        material.map?.dispose()
        material.dispose()
      }
    })
  }
  const contactGeometry = new PlaneGeometry(28, 22)
  contactGeometry.rotateX(-Math.PI / 2)
  const contactMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 contactUv;
      void main() {
        contactUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 contactUv;
      void main() {
        float radius = length(contactUv * 2.0 - 1.0);
        gl_FragColor = vec4(0.015, 0.023, 0.035, 0.38 * (1.0 - smoothstep(0.12, 1.0, radius)));
      }`,
  })
  let spawned = 0
  function load(name: CharacterModel) {
    let model = models.get(name)
    if (!model) {
      model = loader
        .loadAsync(
          `${import.meta.env?.BASE_URL ?? '/'}assets/characters/${name}/${name}.glb`,
        )
        .then(({ scene, animations }) => {
          if (factoryDisposed) disposeModel(scene)
          else loaded.push(scene)
          return { scene, animations }
        })
      models.set(name, model)
    }
    return model
  }

  function spawn(
    name: CharacterModel,
    look?: Look,
    id = `${spawned++}`,
    firstPerson = false,
  ) {
    const root = new Group()
    let mixer: AnimationMixer | undefined
    let actions = new Map<Gait, AnimationAction>()
    let current: AnimationAction | undefined
    let gait: Gait = 'Idle'
    let owned: { dispose(): void }[] = []
    let head: Object3D | undefined
    let disposed = false
    const size = lookScale(look, id)
    root.scale.setScalar(size)
    const ready = load(name).then(({ scene, animations }) => {
      if (disposed || factoryDisposed) return
      const model = clone(scene)
      const bounds = new Box3().setFromObject(model)
      const scale = height / (bounds.max.y - bounds.min.y)
      const center = bounds.getCenter(new Vector3())
      const soleLift = (name === 'rico' ? 2.4 : 1.2) * (height / 66)
      model.scale.multiplyScalar(scale)
      model.position.set(
        -center.x * scale,
        soleLift - bounds.min.y * scale,
        -center.z * scale,
      )
      if (look) owned = dress(model, look, scale)
      if (firstPerson)
        model.traverse((node) => {
          if (!(node instanceof SkinnedMesh)) return
          const headJoints = new Set<number>()
          node.skeleton.bones.forEach((bone, index) => {
            for (let joint: Object3D | null = bone; joint; joint = joint.parent)
              if (/^head$/i.test(joint.name)) headJoints.add(index)
          })
          const geometry = node.geometry.clone()
          const skin = geometry.getAttribute('skinIndex')
          const weights = geometry.getAttribute('skinWeight')
          const headVertex = (vertex: number) => {
            let weight = 0
            for (let joint = 0; joint < 4; joint++)
              if (headJoints.has(skin.getComponent(vertex, joint)))
                weight += weights.getComponent(vertex, joint)
            return weight >= 0.5
          }
          const kept: number[] = []
          const count = geometry.index?.count ?? skin.count
          for (let triangle = 0; triangle < count; triangle += 3) {
            const vertices = [0, 1, 2].map(
              (corner) =>
                geometry.index?.getX(triangle + corner) ?? triangle + corner,
            )
            if (!vertices.some(headVertex)) kept.push(...vertices)
          }
          geometry.setIndex(kept)
          node.geometry = geometry
          owned.push(geometry)
        })
      if (look === 'chipped')
        model.traverse((node) => {
          if (!head && /^head$/i.test(node.name)) head = node
        })
      const contact = new Mesh(contactGeometry, contactMaterial)
      contact.position.y = 0.12
      root.add(model, contact)
      mixer = new AnimationMixer(model)
      for (const clip of animations) {
        const key = clip.name.split('|').pop() as Gait
        if (key === 'Idle' || key === 'Walk' || key === 'Run')
          actions.set(key, mixer.clipAction(clip))
      }
      current = actions.get(gait)?.play()
      mixer.update(0)
    })
    return {
      root,
      ready,
      top: height * size,
      gait: () => gait,
      update(dt: number, speed: number, next = gaitFor(Math.abs(speed))) {
        if (next !== gait) {
          gait = next
          const action = actions.get(next)
          if (action && action !== current) {
            current?.fadeOut(0.18)
            action.reset().fadeIn(0.18).play()
            current = action
          }
        }
        if (current)
          current.timeScale =
            clipTimeScale(gait, Math.abs(speed)) * (speed < 0 ? -1 : 1)
        mixer?.update(dt)
        if (head) head.rotation.x += chippedHeadDrop
      },
      dispose() {
        disposed = true
        mixer?.stopAllAction()
        actions = new Map()
        for (const item of owned) item.dispose()
        owned = []
        root.removeFromParent()
      },
    }
  }

  return {
    load,
    spawn,
    spawnPlayer() {
      return spawn(playerModel, 'operator', 'player', true)
    },
    dispose() {
      factoryDisposed = true
      for (const scene of loaded) disposeModel(scene)
      loaded.length = 0
      contactGeometry.dispose()
      contactMaterial.dispose()
      models.clear()
    },
  }
}

export const playerModel: CharacterModel = 'sargon'

export function staffModel(avatar: string, id: string): CharacterModel {
  const pool: CharacterModel[] = ['mira', 'karen', 'rico']
  const byAvatar: Record<string, CharacterModel> = {
    teal: 'mira',
    amber: 'rico',
    violet: 'karen',
  }
  return (
    byAvatar[avatar] ??
    pool[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % pool.length]
  )
}
