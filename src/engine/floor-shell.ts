import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  AdditiveBlending,
  BoxGeometry,
  DoubleSide,
  PlaneGeometry,
  Color,
  CylinderGeometry,
  PointLight,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Box3,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three'
import { softwareRenderer, tierMaterial } from './render-tier.ts'
import { mergeModel } from './merge-model.ts'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ceilingHeight, wallSections, type FloorPlan } from './floor-plan.ts'

function chunks(matrices: Matrix4[]) {
  const groups = new Map<string, Matrix4[]>()
  for (const matrix of matrices) {
    const { elements: e } = matrix
    const key = `${Math.floor(e[12] / 320)}:${Math.floor(e[14] / 320)}`
    const group = groups.get(key) ?? []
    group.push(matrix)
    groups.set(key, group)
  }
  return [...groups.values()]
}

const outerColor = 0x86a3cc
const innerColor = 0xd6dfea
const sentinelRed = 0xff2a40
const frameColor = 0x14181f
const stripColor = 0xf4f8ff

function tint(base: number, accent: number, amount: number) {
  return new Color(base).lerp(new Color(accent), amount).getHex()
}

export function createFloorShell(plan: FloorPlan) {
  const root = new Group()
  const cube = new BoxGeometry()
  const octagon = new CylinderGeometry(0.5, 0.5, 1, 8).toNonIndexed()
  octagon.rotateY(Math.PI / 8)
  octagon.computeVertexNormals()
  const plane = new PlaneGeometry()
  const disc = new CylinderGeometry(0.5, 0.5, 1, 24)
  const batches = new Map<string, Matrix4[]>()
  const discs: Matrix4[] = []
  const halos: Matrix4[] = []
  let discColor = 0
  const placements = {
    hex: [] as Matrix4[],
    grate: [] as Matrix4[],
    panel: [] as Matrix4[],
  }
  const place = (
    group: keyof typeof placements,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) =>
    placements[group].push(
      new Matrix4().makeScale(w, h, d).setPosition(x, y, z),
    )
  let disposed = false
  const extra: InstancedMesh[] = []
  const owned: (BufferGeometry | Material)[] = []
  const box = (
    kind: string,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    if (w <= 0 || d <= 0) return
    const key = `${color}:${kind}`
    const batch = batches.get(key) ?? []
    batch.push(new Matrix4().makeScale(w, h, d).setPosition(x, y, z))
    batches.set(key, batch)
  }

  for (const room of plan.rooms) {
    const { x, y: z, width, height: depth, accent, label } = room
    const focal = /sentinel/i.test(label)
    if (focal) {
      const size = Math.min(width, depth)
      discs.push(
        new Matrix4()
          .makeScale(size * 0.5, 1, size * 0.5)
          .setPosition(x + width / 2, 0.4, z + depth / 2),
        new Matrix4()
          .makeScale(size * 0.32, 1.1, size * 0.32)
          .setPosition(x + width / 2, 0.5, z + depth / 2),
        new Matrix4()
          .makeScale(size * 0.16, 1.2, size * 0.16)
          .setPosition(x + width / 2, 0.6, z + depth / 2),
      )
      discColor = sentinelRed
    }
    const grate = /generator|corridor|spine/i.test(label)
    box(
      grate ? 'grate' : 'floor',
      grate ? 0x1b1f26 : focal ? 0x8c4652 : tint(0xb4bfcc, accent, 0.14),
      x + width / 2,
      -5,
      z + depth / 2,
      width,
      10,
      depth,
    )
    for (let dx = 0; dx < width; dx += 64)
      for (let dz = 0; dz < depth; dz += 64) {
        const w = Math.min(64, width - dx)
        const d = Math.min(64, depth - dz)
        place(
          grate ? 'grate' : 'hex',
          x + dx + w / 2,
          -2.5,
          z + dz + d / 2,
          w,
          3,
          d,
        )
      }
    if (!softwareRenderer) {
      const fill = new PointLight(
        focal ? sentinelRed : accent,
        focal ? 20000 : 9000,
        Math.max(width, depth),
        2,
      )
      fill.position.set(x + width / 2, ceilingHeight * 0.7, z + depth / 2)
      root.add(fill)
    }
  }

  const joints = new Map<string, [number, number]>()
  const joint = (x: number, z: number) =>
    joints.set(`${Math.round(x / 12)}:${Math.round(z / 12)}`, [x, z])
  for (const section of wallSections(plan)) {
    const { x, y: z, width: w, height: d, axis } = section
    const cx = x + w / 2
    const cz = z + d / 2
    const horizontal = axis === 'x'
    const run = horizontal ? w : d
    const thick = horizontal ? d : w
    const along = (offset: number): [number, number] =>
      horizontal ? [cx + offset, cz] : [cx, cz + offset]
    if (section.portal) {
      for (const side of [-1, 1]) {
        const [px, pz] = along((side * (run - 10)) / 2)
        box(
          'frame',
          frameColor,
          px,
          (ceilingHeight - 30) / 2,
          pz,
          horizontal ? 10 : thick + 6,
          ceilingHeight - 30,
          horizontal ? thick + 6 : 10,
        )
      }
      box(
        'frame',
        frameColor,
        cx,
        ceilingHeight - 50,
        cz,
        horizontal ? run : thick + 6,
        12,
        horizontal ? thick + 6 : run,
      )
      continue
    }
    const inside = (px: number, pz: number) =>
      plan.rooms.some(
        (room) =>
          px > room.x &&
          px < room.x + room.width &&
          pz > room.y &&
          pz < room.y + room.height,
      )
    const outer = !(horizontal
      ? inside(cx, cz - 24) && inside(cx, cz + 24)
      : inside(cx - 24, cz) && inside(cx + 24, cz))
    const grow = outer ? 14 : 0
    box(
      outer ? 'outer' : 'inner',
      outer ? outerColor : innerColor,
      cx,
      ceilingHeight / 2,
      cz,
      horizontal ? w : w + grow,
      ceilingHeight,
      horizontal ? d + grow : d,
    )
    if (!outer)
      for (let offset = -run / 2 + 40; offset < run / 2 - 32; offset += 64)
        for (const side of [-1, 1]) {
          const [px, pz] = along(offset)
          const ox = horizontal ? 0 : (side * (thick + 2)) / 2
          const oz = horizontal ? (side * (thick + 2)) / 2 : 0
          placements.panel.push(
            new Matrix4()
              .makeTranslation(px + ox, 18, pz + oz)
              .multiply(
                new Matrix4().makeRotationY(
                  (horizontal ? 0 : Math.PI / 2) + (side < 0 ? Math.PI : 0),
                ),
              )
              .multiply(new Matrix4().makeScale(8, ceilingHeight * 0.7, 3)),
          )
          halos.push(
            new Matrix4()
              .makeTranslation(
                px + ox * 1.6,
                ceilingHeight * 0.45,
                pz + oz * 1.6,
              )
              .multiply(
                new Matrix4().makeRotationY(horizontal ? 0 : Math.PI / 2),
              )
              .multiply(new Matrix4().makeScale(30, ceilingHeight * 0.85, 1)),
          )
          box(
            'strip',
            stripColor,
            px + ox,
            ceilingHeight * 0.45,
            pz + oz,
            horizontal ? 2 : 1,
            ceilingHeight * 0.7,
            horizontal ? 1 : 2,
          )
        }
  }
  const pillars: Matrix4[] = []
  const ends = new Map<string, { x: number; z: number; count: number }>()
  for (const { x, y, end, axis } of plan.bulkheads)
    for (const [px, pz] of axis === 'x'
      ? [
          [x, y],
          [end, y],
        ]
      : [
          [x, y],
          [x, end],
        ]) {
      const key = `${Math.round(px / 12)}:${Math.round(pz / 12)}`
      const entry = ends.get(key) ?? { x: px, z: pz, count: 0 }
      entry.count++
      ends.set(key, entry)
    }
  const edge = (px: number, pz: number) =>
    [
      [px - 24, pz - 24],
      [px + 24, pz - 24],
      [px - 24, pz + 24],
      [px + 24, pz + 24],
    ].some(
      ([qx, qz]) =>
        !plan.rooms.some(
          (room) =>
            qx > room.x &&
            qx < room.x + room.width &&
            qz > room.y &&
            qz < room.y + room.height,
        ),
    )
  for (const { x, z, count } of ends.values())
    if (count > 1 || edge(x, z)) joint(x, z)
  for (const [x, z] of joints.values()) {
    pillars.push(
      new Matrix4()
        .makeScale(52, ceilingHeight, 52)
        .setPosition(x, ceilingHeight / 2, z),
      new Matrix4().makeScale(72, 22, 72).setPosition(x, ceilingHeight + 6, z),
    )
  }

  const material = (color: number, lit: boolean) => {
    const made = tierMaterial(
      new MeshStandardMaterial({
        color,
        roughness: 0.72,
        emissive: lit ? color : 0,
        emissiveIntensity: lit ? 1.1 : 0,
      }),
    )
    owned.push(made)
    return made
  }
  const glow = (color: number, opacity: number) => {
    const made = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: DoubleSide,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    owned.push(made)
    return made
  }
  const panelMaterial = new MeshBasicMaterial({ color: stripColor })
  owned.push(panelMaterial)
  const pillarMaterial = tierMaterial(
    new MeshStandardMaterial({
      color: 0xa9c0de,
      roughness: 0.7,
      flatShading: true,
    }),
  )
  pillarMaterial.flatShading = true
  owned.push(pillarMaterial)
  const instance = (
    geometry: BufferGeometry,
    made: Material,
    matrices: Matrix4[],
    name: string,
  ) =>
    chunks(matrices).map((chunk) => {
      const mesh = new InstancedMesh(geometry, made, chunk.length)
      chunk.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
      mesh.computeBoundingSphere()
      mesh.name = name
      root.add(mesh)
      return mesh
    })
  const meshes = [
    ...Array.from(batches, ([key, matrices]) => {
      const [code, kind] = key.split(':')
      const color = Number(code)
      return instance(cube, material(color, kind === 'strip'), matrices, kind)
    }).flat(),
    ...instance(octagon, pillarMaterial, pillars, 'pillar'),
    ...instance(disc, glow(discColor, 0.22), discs, 'disc'),
    ...(softwareRenderer
      ? []
      : instance(plane, glow(0xdfeaff, 0.12), halos, 'halo')),
  ]
  const assets = {
    hex: 'floor-hex',
    grate: 'floor-grate',
    panel: 'wall-light-panel',
  } as const
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  for (const [group, asset] of Object.entries(assets) as [
    keyof typeof assets,
    string,
  ][]) {
    const targets = placements[group]
    if (!targets.length) continue
    if (softwareRenderer && group !== 'panel') continue
    loader
      .loadAsync(`${import.meta.env.BASE_URL}assets/world/${asset}.glb`)
      .then((gltf) => {
        if (disposed) return
        const scene = mergeModel(gltf.scene)
        if (scene !== gltf.scene)
          gltf.scene.traverse((node: Object3D) => {
            if (node instanceof Mesh) node.geometry.dispose()
          })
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
          owned.push(node.geometry, node.material)
          for (const chunk of chunks(targets)) {
            const mesh = new InstancedMesh(
              node.geometry,
              group === 'panel' ? panelMaterial : tierMaterial(node.material),
              chunk.length,
            )
            chunk.forEach((matrix, i) =>
              mesh.setMatrixAt(i, matrix.clone().multiply(base)),
            )
            mesh.computeBoundingSphere()
            extra.push(mesh)
            root.add(mesh)
          }
        })
        if (group === 'panel')
          for (const mesh of meshes)
            if (mesh.name === 'strip') mesh.visible = false
      })
      .catch(() => undefined)
  }
  return {
    root,
    dispose() {
      disposed = true
      for (const mesh of extra) mesh.dispose()
      for (const item of owned) item.dispose()
      for (const mesh of meshes) mesh.dispose()
      cube.dispose()
      octagon.dispose()
      disc.dispose()
      plane.dispose()
    },
  }
}
