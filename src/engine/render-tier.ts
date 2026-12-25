import { MeshLambertMaterial, MeshStandardMaterial, type Material } from 'three'

export const softwareRenderer = (() => {
  if (typeof document === 'undefined') return false
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const name = info
    ? String(gl?.getParameter(info.UNMASKED_RENDERER_WEBGL))
    : ''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return /swiftshader|llvmpipe|software/i.test(name)
})()

const lite = new WeakMap<Material, Material>()

export function tierMaterial<T extends Material>(material: T): T {
  if (!softwareRenderer || !(material instanceof MeshStandardMaterial))
    return material
  let cheap = lite.get(material)
  if (!cheap) {
    cheap = new MeshLambertMaterial({
      color: material.color,
      map: material.map,
      emissive: material.emissive,
      emissiveIntensity: material.emissiveIntensity,
      emissiveMap: material.emissiveMap,
      transparent: material.transparent,
      opacity: material.opacity,
      side: material.side,
    })
    lite.set(material, cheap)
  }
  return cheap as unknown as T
}
