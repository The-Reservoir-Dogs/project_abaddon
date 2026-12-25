import {
  CanvasTexture,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import type { FloorPlan } from './floor-plan.ts'
import { tierMaterial } from './render-tier.ts'

export const ceilingTile = 80

function panelTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  g.fillStyle = '#2b3038'
  g.fillRect(0, 0, size, size)
  for (let i = 0; i < 2600; i++) {
    const shade = 38 + Math.random() * 14
    g.fillStyle = `rgba(${shade},${shade + 4},${shade + 10},0.35)`
    g.fillRect(Math.random() * size, Math.random() * size, 2, 2)
  }
  g.strokeStyle = '#14171c'
  g.lineWidth = 6
  g.strokeRect(0, 0, size, size)
  g.strokeStyle = '#3c434e'
  g.lineWidth = 2
  g.strokeRect(5, 5, size - 10, size - 10)
  g.fillStyle = '#101317'
  g.fillRect(size * 0.08, size * 0.44, size * 0.84, size * 0.12)
  g.fillStyle = '#fff1d8'
  g.fillRect(size * 0.1, size * 0.465, size * 0.8, size * 0.07)
  g.fillStyle = '#1a1e24'
  g.fillRect(size * 0.62, size * 0.66, size * 0.26, size * 0.26)
  g.fillStyle = '#0b0d10'
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 6; x++)
      g.fillRect(
        size * 0.635 + x * size * 0.04,
        size * 0.675 + y * size * 0.04,
        size * 0.028,
        size * 0.028,
      )
  const glow = document.createElement('canvas')
  glow.width = glow.height = size
  const e = glow.getContext('2d')!
  e.fillStyle = '#000'
  e.fillRect(0, 0, size, size)
  e.fillStyle = '#fff1d8'
  e.fillRect(size * 0.1, size * 0.465, size * 0.8, size * 0.07)
  const make = (source: HTMLCanvasElement, color: boolean) => {
    const texture = new CanvasTexture(source)
    texture.wrapS = texture.wrapT = RepeatWrapping
    if (color) texture.colorSpace = SRGBColorSpace
    return texture
  }
  return { map: make(canvas, true), emissive: make(glow, true) }
}

export function createCeiling(plan: FloorPlan, height: number) {
  const root = new Group()
  const { map, emissive } = panelTexture()
  const material = tierMaterial(
    new MeshStandardMaterial({
      map,
      emissive: 0xfff1d8,
      emissiveMap: emissive,
      emissiveIntensity: 1.4,
      roughness: 0.55,
      metalness: 0.25,
    }),
  )
  const geometry = new PlaneGeometry(ceilingTile, ceilingTile)
  geometry.rotateX(Math.PI / 2)
  const cells: { x: number; z: number }[] = []
  const seen = new Set<string>()
  for (const room of plan.rooms)
    for (
      let x = Math.floor(room.x / ceilingTile);
      x * ceilingTile < room.x + room.width;
      x++
    )
      for (
        let z = Math.floor(room.y / ceilingTile);
        z * ceilingTile < room.y + room.height;
        z++
      ) {
        const id = `${x}:${z}`
        if (seen.has(id)) continue
        seen.add(id)
        cells.push({ x: (x + 0.5) * ceilingTile, z: (z + 0.5) * ceilingTile })
      }
  const mesh = new InstancedMesh(geometry, material, cells.length)
  const matrix = new Matrix4()
  const hidden = new Matrix4().makeScale(0, 0, 0)
  cells.forEach(({ x, z }, i) =>
    mesh.setMatrixAt(i, matrix.makeTranslation(x, height, z)),
  )
  mesh.computeBoundingSphere()
  root.add(mesh)
  let cleared: number[] = []

  return {
    root,
    clearAround(x: number, z: number, radius: number) {
      const next: number[] = []
      if (radius > 0)
        cells.forEach((cell, i) => {
          if (Math.hypot(cell.x - x, cell.z - z) < radius) next.push(i)
        })
      if (next.join() === cleared.join()) return
      for (const i of cleared)
        mesh.setMatrixAt(
          i,
          matrix.makeTranslation(cells[i].x, height, cells[i].z),
        )
      for (const i of next) mesh.setMatrixAt(i, hidden)
      mesh.instanceMatrix.needsUpdate = true
      cleared = next
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      map.dispose()
      emissive.dispose()
    },
  }
}
