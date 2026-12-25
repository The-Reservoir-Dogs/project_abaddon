import {
  Group,
  Mesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'
import { tierMaterial } from './render-tier.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function mergeModel(scene: Group) {
  scene.updateMatrixWorld(true)
  const parts = new Map<Material, BufferGeometry[]>()
  scene.traverse((node) => {
    if (!(node instanceof Mesh) || Array.isArray(node.material)) return
    const geometry = (node.geometry as BufferGeometry).clone()
    geometry.applyMatrix4(node.matrixWorld)
    const list = parts.get(node.material) ?? []
    list.push(geometry)
    parts.set(node.material, list)
  })
  const merged = new Group()
  for (const [material, geometries] of parts) {
    const geometry =
      geometries.length > 1 ? mergeGeometries(geometries) : geometries[0]
    if (!geometry) return scene
    if (geometry !== geometries[0])
      for (const item of geometries) item.dispose()
    merged.add(new Mesh(geometry, tierMaterial(material)))
  }
  return merged
}
