import {
  BoxGeometry,
  CanvasTexture,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { ceilingHeight, wallSections, type FloorPlan } from './floor-plan.ts'

export function createFloorShell(plan: FloorPlan) {
  const root = new Group()
  const cube = new BoxGeometry()
  const batches = new Map<number, Matrix4[]>()
  const signs: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  const box = (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    if (w <= 0 || d <= 0) return
    const batch = batches.get(color) ?? []
    batch.push(new Matrix4().makeScale(w, h, d).setPosition(x, y, z))
    batches.set(color, batch)
  }

  for (const {
    x,
    y: z,
    width,
    height: depth,
    color,
    accent,
    label,
  } of plan.rooms) {
    box(0x181e25, x + width / 2, -5, z + depth / 2, width, 10, depth)
    box(
      0x252c35,
      x + width / 2,
      ceilingHeight + 5,
      z + depth / 2,
      width,
      10,
      depth,
    )
    for (let dx = 0; dx < width; dx += 128) {
      for (let dz = 0; dz < depth; dz += 128) {
        const w = Math.min(128, width - dx)
        const d = Math.min(128, depth - dz)
        const cx = x + dx + w / 2
        const cz = z + dz + d / 2
        box(color, cx, -1, cz, w - 2, 3, d - 2)
        box(0x3e495a, cx, ceilingHeight - 1, cz, w - 3, 2, d - 3)
        if ((dx + dz) % 256 !== 0) continue
        box(0x232e3b, cx, ceilingHeight - 6, cz, 88, 10, 21)
        const diffuser = (dx + 2 * dz) % 512 === 0 ? 0xaebdcc : accent
        box(diffuser, cx, ceilingHeight - 12, cz, 74, 4, 9)
        box(accent, cx, 1, cz - d / 2 + 9, 27, 1, 3)
      }
      box(0x202631, x + dx + 1, ceilingHeight - 8, z + depth / 2, 9, 16, depth)
    }
    const caption = document.createElement('canvas')
    caption.width = 512
    caption.height = 96
    const ctx = caption.getContext('2d')!
    ctx.fillStyle = '#141b23'
    ctx.fillRect(0, 0, 512, 96)
    ctx.fillStyle = `#${accent.toString(16).padStart(6, '0')}`
    ctx.fillRect(0, 0, 9, 96)
    ctx.font = 'bold 30px monospace'
    ctx.textBaseline = 'middle'
    ctx.fillText(label.toUpperCase(), 26, 50, 460)
    const map = new CanvasTexture(caption)
    map.colorSpace = SRGBColorSpace
    const sign = new Mesh(
      new PlaneGeometry(130, 24),
      new MeshBasicMaterial({ map }),
    )
    sign.rotation.x = -Math.PI / 2
    sign.position.set(x + width / 2, 1.4, z + depth / 2 + 96)
    signs.push(sign)
    root.add(sign)
  }

  for (const section of wallSections(plan)) {
    const { x, y: z, width: w, height: d, axis } = section
    const cx = x + w / 2
    const cz = z + d / 2
    const horizontal = axis === 'x'
    if (section.portal) {
      box(0x344752, cx, 158, cz, w, 60, d)
      for (const side of [-1, 1]) {
        const offset = side * ((horizontal ? w : d) / 2 - 2)
        const px = horizontal ? cx + offset : cx
        const pz = horizontal ? cz : cz + offset
        box(
          0x324555,
          px,
          66,
          pz,
          horizontal ? 4 : w + 3,
          132,
          horizontal ? d + 3 : 4,
        )
        box(
          0x72dce7,
          px,
          73,
          pz,
          horizontal ? 2 : w + 4,
          70,
          horizontal ? d + 4 : 2,
        )
      }
      box(0xffa24f, cx, 1.7, cz, w, 2, d)
      continue
    }
    box(0x26313d, cx, ceilingHeight / 2, cz, w, ceilingHeight, d)
    const run = horizontal ? w : d
    for (let start = 4; start < run - 8; start += 96) {
      const span = Math.min(89, run - start - 4)
      const px = horizontal ? x + start + span / 2 : cx
      const pz = horizontal ? cz : z + start + span / 2
      box(
        0x384754,
        px,
        61,
        pz,
        horizontal ? span : w + 1,
        94,
        horizontal ? d + 1 : span,
      )
      box(
        0x475663,
        px,
        119,
        pz,
        horizontal ? span : w + 2,
        5,
        horizontal ? d + 2 : span,
      )
    }
    box(0x191f29, cx, 7, cz, w + 2, 14, d + 2)
    box(0x1e2630, cx, ceilingHeight - 6, cz, w + 4, 12, d + 4)
  }

  const meshes = Array.from(batches, ([color, matrices]) => {
    const lit =
      color === 0x72dce7 ||
      color === 0xaebdcc ||
      plan.rooms.some((room) => room.accent === color)
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.82,
      emissive: lit ? color : 0,
      emissiveIntensity: 0.75,
    })
    const mesh = new InstancedMesh(cube, material, matrices.length)
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    root.add(mesh)
    return mesh
  })
  return {
    root,
    dispose() {
      for (const mesh of meshes) {
        mesh.dispose()
        mesh.material.dispose()
      }
      for (const sign of signs) {
        sign.geometry.dispose()
        sign.material.map?.dispose()
        sign.material.dispose()
      }
      cube.dispose()
    },
  }
}
