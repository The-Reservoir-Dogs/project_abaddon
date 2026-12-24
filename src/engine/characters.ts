import {
  AnimationMixer,
  Box3,
  Group,
  Mesh,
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

  function spawn(name: CharacterModel) {
    const root = new Group()
    let mixer: AnimationMixer | undefined
    let actions = new Map<Gait, AnimationAction>()
    let current: AnimationAction | undefined
    let gait: Gait = 'Idle'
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
        mixer?.update(dt)
      },
      dispose() {
        mixer?.stopAllAction()
        actions = new Map()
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

export function staffModel(avatar: string, id: string): CharacterModel {
  const pool: CharacterModel[] = ['mira', 'sargon', 'karen']
  const byAvatar: Record<string, CharacterModel> = {
    teal: 'mira',
    amber: 'sargon',
    violet: 'karen',
  }
  return (
    byAvatar[avatar] ??
    pool[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % pool.length]
  )
}
