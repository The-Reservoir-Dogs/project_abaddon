import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  BoxGeometry,
  CanvasTexture,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  Box3,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ceilingHeight, wallSections, type FloorPlan } from './floor-plan.ts'

export function createFloorShell(plan: FloorPlan) {
  const root = new Group()
  const cube = new BoxGeometry()
  const batches = new Map<string, Matrix4[]>()
  const placements = {
    floor: [] as Matrix4[],
    wall: [] as Matrix4[],
    pillar: [] as Matrix4[],
    light: [] as Matrix4[],
  }
  let disposed = false
  const extra: InstancedMesh[] = []
  const owned: (BufferGeometry | Material)[] = []
  let tag = ''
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
    const key = `${color}:${tag}`
    const batch = batches.get(key) ?? []
    batch.push(new Matrix4().makeScale(w, h, d).setPosition(x, y, z))
    batches.set(key, batch)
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
    for (let dx = 0; dx < width; dx += 128) {
      for (let dz = 0; dz < depth; dz += 128) {
        const w = Math.min(128, width - dx)
        const d = Math.min(128, depth - dz)
        const cx = x + dx + w / 2
        const cz = z + dz + d / 2
        tag = 'floor'
        box(color, cx, -1, cz, w - 2, 3, d - 2)
        tag = ''
        placements.floor.push(
          new Matrix4().makeScale(w, 3, d).setPosition(cx, -2.5, cz),
        )
        if ((dx + dz) % 256 !== 0) continue
        box(accent, cx, 1, cz - d / 2 + 9, 27, 1, 3)
      }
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
    // Room fill light tinted by accent, like the replica's coloured rooms.
    const fill = new PointLight(accent, 26000, Math.max(width, depth) * 0.9, 2)
    fill.position.set(x + width / 2, ceilingHeight - 24, z + depth / 2)
    root.add(fill)
    // Glowing floor-standing light pillars in the room corners.
    for (const [fx, fz] of [
      [x + 28, z + 28],
      [x + width - 28, z + depth - 28],
    ]) {
      tag = 'glow'
      box(0xffd27a, fx, 40, fz, 8, 70, 8)
      tag = ''
      box(0x1e2630, fx, 3, fz, 18, 6, 18)
    }
    // Cable tray strip along the north wall.
    box(0x2a3642, x + width / 2, ceilingHeight - 40, z + 14, width - 40, 4, 10)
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
    tag = 'wall'
    box(0x26313d, cx, ceilingHeight / 2, cz, w, ceilingHeight, d)
    const run = horizontal ? w : d
    const thick = horizontal ? d : w
    const angle = horizontal ? 0 : Math.PI / 2
    const count = Math.max(1, Math.round(run / 96))
    const step = run / count
    for (let i = 0; i < count; i++) {
      const along = -run / 2 + step * (i + 0.5)
      const at = (y: number) =>
        new Matrix4()
          .makeTranslation(
            horizontal ? cx + along : cx,
            y,
            horizontal ? cz : cz + along,
          )
          .multiply(new Matrix4().makeRotationY(angle))
      placements.wall.push(
        at(0).multiply(new Matrix4().makeScale(step, ceilingHeight, thick)),
      )
      if (i % 2 === 0)
        placements.light.push(
          at(ceilingHeight - 30).multiply(
            new Matrix4().makeScale(step * 0.5, 6, thick + 6),
          ),
        )
    }
    for (let i = 0; i <= count; i++) {
      const along = -run / 2 + step * i
      placements.pillar.push(
        new Matrix4()
          .makeTranslation(
            horizontal ? cx + along : cx,
            0,
            horizontal ? cz : cz + along,
          )
          .multiply(new Matrix4().makeRotationY(angle))
          .multiply(
            new Matrix4().makeScale(thick + 6, ceilingHeight, thick + 6),
          ),
      )
    }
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
    tag = ''
    box(0x191f29, cx, 7, cz, w + 2, 14, d + 2)
    box(0x1e2630, cx, ceilingHeight - 6, cz, w + 4, 12, d + 4)
  }

  const meshes = Array.from(batches, ([key, matrices]) => {
    const [code, group] = key.split(':')
    const color = Number(code)
    const lit =
      color === 0x72dce7 ||
      color === 0xffd27a ||
      plan.rooms.some((room) => room.accent === color)
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.82,
      emissive: lit ? color : 0,
      emissiveIntensity: 0.75,
    })
    const mesh = new InstancedMesh(cube, material, matrices.length)
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.name = group
    root.add(mesh)
    return mesh
  })
  const assets = {
    floor: 'floor-tile',
    wall: 'wall-outer',
    pillar: 'wall-pillar',
    light: 'ceiling-light-panel',
  } as const
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  for (const [group, asset] of Object.entries(assets) as [
    keyof typeof assets,
    string,
  ][]) {
    const targets = placements[group]
    if (!targets.length) continue
    loader
      .loadAsync(`${import.meta.env.BASE_URL}assets/world/${asset}.glb`)
      .then(({ scene }) => {
        if (disposed) return
        scene.updateMatrixWorld(true)
        const bounds = new Box3().setFromObject(scene)
        const size = bounds.getSize(new Vector3())
        const center = bounds.getCenter(new Vector3())
        const fit = new Matrix4()
          .makeScale(1 / (size.x || 1), 1 / (size.y || 1), 1 / (size.z || 1))
          .multiply(
            new Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z),
          )
        scene.traverse((node: Object3D) => {
          if (!(node instanceof Mesh)) return
          const base = fit.clone().multiply(node.matrixWorld)
          const mesh = new InstancedMesh(
            node.geometry,
            node.material,
            targets.length,
          )
          targets.forEach((matrix, i) =>
            mesh.setMatrixAt(i, matrix.clone().multiply(base)),
          )
          owned.push(node.geometry, node.material)
          extra.push(mesh)
          root.add(mesh)
        })
        if (group === 'floor' || group === 'wall') {
          for (const mesh of meshes)
            if (mesh.name === group) mesh.visible = false
        }
      })
      .catch(() => undefined)
  }
  return {
    root,
    dispose() {
      disposed = true
      for (const mesh of extra) mesh.dispose()
      for (const item of owned) item.dispose()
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
