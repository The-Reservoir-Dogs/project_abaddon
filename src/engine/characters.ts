import {
  AnimationMixer,
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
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

const looks: Record<Look, { dim: number }> = {
  operator: { dim: 1 },
  chipped: { dim: 0.78 },
}

function dress(model: Object3D, look: Look, scale: number) {
  const owned: { dispose(): void }[] = []
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return
    node.castShadow = true
    if (look !== 'chipped') return
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material]
    const dimmed = materials.map((source) => {
      const copy = source.clone()
      if ('color' in copy) copy.color.multiplyScalar(looks[look].dim)
      owned.push(copy)
      return copy
    })
    node.material = Array.isArray(node.material) ? dimmed : dimmed[0]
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
  function load(name: CharacterModel) {
    let model = models.get(name)
    if (!model) {
      model = loader
        .loadAsync(
          `${import.meta.env.BASE_URL}assets/characters/${name}/${name}.glb`,
        )
        .then(({ scene, animations }) => {
          loaded.push(scene)
          return { scene, animations }
        })
      models.set(name, model)
    }
    return model
  }

  function spawn(name: CharacterModel, look?: Look) {
    const root = new Group()
    let mixer: AnimationMixer | undefined
    let actions = new Map<Gait, AnimationAction>()
    let current: AnimationAction | undefined
    let gait: Gait = 'Idle'
    let owned: { dispose(): void }[] = []
    const ready = load(name).then(({ scene, animations }) => {
      const model = clone(scene)
      const bounds = new Box3().setFromObject(model)
      const scale = height / (bounds.max.y - bounds.min.y)
      const center = bounds.getCenter(new Vector3())
      model.scale.multiplyScalar(scale)
      model.position.set(
        -center.x * scale,
        -bounds.min.y * scale,
        -center.z * scale,
      )
      if (look) owned = dress(model, look, scale)
      root.add(model)
      mixer = new AnimationMixer(model)
      for (const clip of animations) {
        const key = clip.name.split('|').pop() as Gait
        if (key === 'Idle' || key === 'Walk' || key === 'Run')
          actions.set(key, mixer.clipAction(clip))
      }
      current = actions.get(gait)?.play()
    })
    return {
      root,
      ready,
      top: height,
      gait: () => gait,
      update(dt: number, speed: number) {
        const next = gaitFor(speed)
        if (next !== gait) {
          gait = next
          const action = actions.get(next)
          if (action && action !== current) {
            current?.fadeOut(0.18)
            action.reset().fadeIn(0.18).play()
            current = action
          }
        }
        if (current) current.timeScale = clipTimeScale(gait, speed)
        mixer?.update(dt)
      },
      dispose() {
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
    dispose() {
      for (const scene of loaded)
        scene.traverse((node) => {
          if (!(node instanceof Mesh)) return
          node.geometry.dispose()
          for (const material of Array.isArray(node.material)
            ? node.material
            : [node.material]) {
            material.map?.dispose()
            material.dispose()
          }
        })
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
