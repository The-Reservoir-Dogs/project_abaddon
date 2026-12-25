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
  MeshPhongMaterial,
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
import { createShellSurfaces } from './shell-surfaces.ts'
import { mergeModel } from './merge-model.ts'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ceilingHeight, wallSections, type FloorPlan } from './floor-plan.ts'
import { openShellPortals, removeGroundFloorSlab } from './shell-portals.ts'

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

const outerColor = 0x6d8fbf
const innerColor = 0xc8d4e6
const sentinelRed = 0xff2a40
const capColor = 0x9fb8da
const wallHeight = 112
const stripWall = /crew.*med|med.*crew|generator|sentinel/i
const frameColor = 0x14181f
const stripColor = 0xf4f8ff

const groundFloorPalette: ReadonlyMap<string, number> = new Map([
  ['wallOut', 0x54728a],
  ['cap', 0x859cad],
  ['wallIn', 0xa4b2be],
  ['capIn', 0x8ea4b7],
  ['floor', 0x929faa],
  ['opsFloor', 0x788793],
  ['sentFloor', 0x939da7],
  ['sentWall', 0xa6b0bb],
  ['grate', 0x7f8d99],
  ['dark', 0x424d57],
  ['teal', 0x608c97],
  ['bedRed', 0x647d89],
  // The shell shares this material across the vault floor and tank shell.
  // Keep its emission restrained so the separate tank prop reads brightest.
  ['cryo', 0x699da8],
  ['ring', 0x252731],
  ['ringFloor', 0x632632],
  ['lamp', 0xffbb73],
  ['screen', 0xc2f6ff],
])

const groundFloorEmission: ReadonlyMap<string, [number, number]> = new Map([
  ['cryo', [0x69bdd0, 0.12]],
  ['ring', [0x901828, 0.075]],
  ['ringFloor', [0xff3045, 0.46]],
  ['lamp', [0xffb65d, 0.9]],
  ['screen', [0xc2f6ff, 1.4]],
])

// Selected glass/indicator bands on the authored static equipment. The GLB
// shares these materials with other rooms, so keep emission local to the model.
function finishEquipment(material: Material, sourceName: string) {
  const bands: Record<string, string> = {
    wallIn:
      'p.x > 69.0 && p.x < 116.0 && p.z > 66.0 && p.z < 123.0 && p.y > 40.0 && p.y < 106.0',
    cryo: 'p.x > 1280.0 && p.x < 1383.0 && p.z < 249.0 && p.y > 32.0 && p.y < 119.0',
    dark: 'p.x > 1038.0 && p.x < 1120.0 && p.z > 778.0 && p.z < 855.0 && p.y > 52.0 && p.y < 72.0',
    bedRed:
      'p.x > 1038.0 && p.x < 1120.0 && p.z > 778.0 && p.z < 855.0 && p.y > 55.0 && p.y < 75.0',
  }
  const band = bands[sourceName]
  if (!band) return
  material.customProgramCacheKey = () => `shell-equipment-${sourceName}`
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `varying vec3 vShellPoint;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vShellPoint = position;',
      )
    shader.fragmentShader =
      `varying vec3 vShellPoint;\n${shader.fragmentShader}`.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
       vec3 p = vShellPoint;
       if (${band}) totalEmissiveRadiance += vec3(0.065, 0.62, 0.79);`,
      )
  }
}

function tint(base: number, accent: number, amount: number) {
  return new Color(base).lerp(new Color(accent), amount).getHex()
}

const shellBuffers = new Map<string, Promise<ArrayBuffer>>()

export function shellBuffer(asset: string) {
  let buffer = shellBuffers.get(asset)
  if (!buffer) {
    buffer = fetch(`${import.meta.env.BASE_URL}assets/world/${asset}.glb`).then(
      (response) => {
        if (!response.ok) throw new Error(`Missing shell ${asset}`)
        return response.arrayBuffer()
      },
    )
    buffer.catch(() => shellBuffers.delete(asset))
    shellBuffers.set(asset, buffer)
  }
  return buffer
}

export function createFloorShell(source: FloorPlan) {
  const plan: FloorPlan = source.shell ? { rooms: [], bulkheads: [] } : source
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
  const seams: Matrix4[] = []
  const cyanDiscs: Matrix4[] = []
  const washes: Matrix4[] = []
  const ceilings: Matrix4[] = []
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
  const surfaces = createShellSurfaces(
    source.rooms.find((room) => /service corridor/i.test(room.label)),
  )
  let disposed = false
  const extra: InstancedMesh[] = []
  const owned: (BufferGeometry | Material)[] = []
  for (const { x, y, width, height } of source.shell?.infillFloors ?? []) {
    const geometry = new PlaneGeometry(width, height)
    const material = new MeshStandardMaterial({
      name: 'grate',
      color: 0x7f8d99,
    })
    const floor = new Mesh(geometry, material)
    floor.rotation.x = -Math.PI / 2
    floor.position.set(
      x + width / 2,
      source.shell?.deckY ?? 6.34,
      y + height / 2,
    )
    floor.receiveShadow = true
    floor.updateMatrixWorld(true)
    surfaces.apply(floor, material)
    floor.material = tierMaterial(material)
    owned.push(geometry, floor.geometry, material, floor.material)
    root.add(floor)
  }
  if (source.shell?.infillWalls?.length) {
    const cap = tierMaterial(new MeshStandardMaterial({ color: 0x7895ad }))
    owned.push(cap)
    for (const { x, y, width, height } of source.shell.infillWalls) {
      const geometry = new BoxGeometry(width, 118, height)
      const material = new MeshStandardMaterial({
        name: 'wallIn',
        color: 0x8b9fae,
      })
      const wall = new Mesh(geometry, material)
      wall.position.set(x + width / 2, 64, y + height / 2)
      wall.castShadow = wall.receiveShadow = true
      wall.updateMatrixWorld(true)
      surfaces.apply(wall, material)
      wall.material = tierMaterial(material)
      owned.push(geometry, wall.geometry, material, wall.material)
      root.add(wall)
      const coping = new Mesh(cube, cap)
      coping.position.set(x + width / 2, 125, y + height / 2)
      coping.scale.set(width, 4, height + 4)
      root.add(coping)
    }
  }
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
      grate
        ? 0x2c3139
        : /cryo/i.test(label)
          ? 0x3e7c8c
          : focal
            ? 0x7a3a46
            : tint(0x8b9bb3, accent, 0.06),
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
    if (grate)
      for (let g = 24; g < Math.max(width, depth); g += 24) {
        if (g < width)
          seams.push(
            new Matrix4()
              .makeScale(1.2, 0.4, depth)
              .setPosition(x + g, 0.3, z + depth / 2),
          )
        if (g < depth)
          seams.push(
            new Matrix4()
              .makeScale(width, 0.4, 1.2)
              .setPosition(x + width / 2, 0.3, z + g),
          )
      }
    else {
      const r = 72
      const hx = r * 1.5
      const hz = r * Math.sqrt(3)
      for (let col = 0; col * hx < width + hx; col++)
        for (let row = 0; row * hz < depth + hz; row++) {
          const px = x + col * hx
          const pz = z + row * hz + (col % 2 ? hz / 2 : 0)
          for (const edge of [0, 1, 2]) {
            const angle = (edge * Math.PI) / 3
            const ex = px + Math.cos(angle + Math.PI / 6) * r * 0.866
            const ez = pz + Math.sin(angle + Math.PI / 6) * r * 0.866
            if (
              ex < x + 4 ||
              ex > x + width - 4 ||
              ez < z + 4 ||
              ez > z + depth - 4
            )
              continue
            seams.push(
              new Matrix4()
                .makeTranslation(ex, 0.3, ez)
                .multiply(
                  new Matrix4().makeRotationY(-angle - (2 * Math.PI) / 3),
                )
                .multiply(new Matrix4().makeScale(r, 0.4, 1.6)),
            )
          }
        }
    }
    if (/cryo/i.test(label))
      washes.push(
        new Matrix4()
          .makeTranslation(x + width / 2, wallHeight * 0.5, z + 12)
          .multiply(new Matrix4().makeScale(width - 20, wallHeight, 1)),
      )
    if (/cryo/i.test(label))
      cyanDiscs.push(
        new Matrix4()
          .makeScale(
            Math.min(width, depth) * 0.9,
            1,
            Math.min(width, depth) * 0.9,
          )
          .setPosition(x + width / 2, 0.4, z + depth / 2),
      )
    ceilings.push(
      new Matrix4()
        .makeTranslation(x + width / 2, ceilingHeight, z + depth / 2)
        .multiply(new Matrix4().makeRotationX(Math.PI / 2))
        .multiply(new Matrix4().makeScale(width, depth, 1)),
    )
    if (!softwareRenderer) {
      const fill = new PointLight(
        focal ? sentinelRed : accent,
        focal ? 20000 : 9000,
        Math.max(width, depth),
        2,
      )
      fill.position.set(x + width / 2, wallHeight, z + depth / 2)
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
          (wallHeight - 14) / 2,
          pz,
          horizontal ? 10 : thick + 6,
          wallHeight - 14,
          horizontal ? thick + 6 : 10,
        )
      }
      box(
        'frame',
        frameColor,
        cx,
        wallHeight - 14,
        cz,
        horizontal ? run : thick + 6,
        12,
        horizontal ? thick + 6 : run,
      )
      continue
    }
    const roomAt = (px: number, pz: number) =>
      plan.rooms.find(
        (room) =>
          px > room.x &&
          px < room.x + room.width &&
          pz > room.y &&
          pz < room.y + room.height,
      )
    const sides = horizontal
      ? [roomAt(cx, cz - 24), roomAt(cx, cz + 24)]
      : [roomAt(cx - 24, cz), roomAt(cx + 24, cz)]
    const outer = !sides[0] || !sides[1]
    const labels = sides.map((room) => room?.label ?? '').join(' ')
    const grow = outer ? 18 : 0
    const tall = outer ? wallHeight : wallHeight - 6
    box(
      outer ? 'outer' : 'inner',
      outer ? outerColor : innerColor,
      cx,
      tall / 2,
      cz,
      horizontal ? w : w + grow,
      tall,
      horizontal ? d + grow : d,
    )
    if (outer)
      box(
        'cap',
        capColor,
        cx,
        tall + 2,
        cz,
        horizontal ? w : w + grow + 4,
        4,
        horizontal ? d + grow + 4 : d,
      )
    if (!outer && /corridor/i.test(labels))
      for (let offset = -run / 2 + 90; offset < run / 2 - 60; offset += 180)
        for (const side of [-1, 1]) {
          const [px, pz] = along(offset)
          const ox = horizontal ? 0 : (side * (thick + 2)) / 2
          const oz = horizontal ? (side * (thick + 2)) / 2 : 0
          box(
            'door',
            frameColor,
            px + ox,
            (tall - 16) / 2,
            pz + oz,
            horizontal ? 44 : 3,
            tall - 16,
            horizontal ? 3 : 44,
          )
          box(
            'doorpane',
            0x9fb3c6,
            px + ox * 1.15,
            (tall - 16) / 2,
            pz + oz * 1.15,
            horizontal ? 32 : 2,
            tall - 34,
            horizontal ? 2 : 32,
          )
        }
    if (!outer && stripWall.test(labels))
      for (let offset = -run / 2 + 24; offset < run / 2 - 16; offset += 36)
        for (const side of [-1, 1]) {
          const [px, pz] = along(offset)
          const ox = horizontal ? 0 : (side * (thick + 2)) / 2
          const oz = horizontal ? (side * (thick + 2)) / 2 : 0
          placements.panel.push(
            new Matrix4()
              .makeTranslation(px + ox, 10, pz + oz)
              .multiply(
                new Matrix4().makeRotationY(
                  (horizontal ? 0 : Math.PI / 2) + (side < 0 ? Math.PI : 0),
                ),
              )
              .multiply(new Matrix4().makeScale(4, tall * 0.8, 3)),
          )
          halos.push(
            new Matrix4()
              .makeTranslation(px + ox * 1.6, tall * 0.5, pz + oz * 1.6)
              .multiply(
                new Matrix4().makeRotationY(horizontal ? 0 : Math.PI / 2),
              )
              .multiply(new Matrix4().makeScale(20, tall * 0.9, 1)),
          )
          box(
            'strip',
            stripColor,
            px + ox,
            tall * 0.5,
            pz + oz,
            horizontal ? 2 : 1,
            tall * 0.8,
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
        .makeScale(56, wallHeight + 8, 56)
        .setPosition(x, (wallHeight + 8) / 2, z),
      new Matrix4().makeScale(70, 14, 70).setPosition(x, wallHeight + 14, z),
    )
  }

  const material = (color: number, lit: boolean, glossy = false) => {
    const made = glossy
      ? new MeshPhongMaterial({ color, specular: 0x2e3c52, shininess: 18 })
      : tierMaterial(
          new MeshStandardMaterial({
            color,
            roughness: 0.72,
            emissive: lit ? color : 0,
            emissiveIntensity: lit ? 1.6 : 0,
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
  // Faces down only, so it closes the room from the chase camera but
  // stays invisible from the overview camera above.
  const ceilingMaterial = new MeshBasicMaterial({ color: 0x1a1216 })
  owned.push(ceilingMaterial)
  const panelMaterial = new MeshBasicMaterial({ color: stripColor })
  owned.push(panelMaterial)
  const pillarMaterial = (
    softwareRenderer ? (m: MeshStandardMaterial) => m : tierMaterial
  )(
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
      return instance(
        cube,
        material(color, kind === 'strip', /outer|inner|cap/.test(kind)),
        matrices,
        kind,
      )
    }).flat(),
    ...instance(octagon, pillarMaterial, pillars, 'pillar'),
    ...instance(disc, glow(0xff4a60, 0.26), discs, 'disc'),
    ...instance(disc, glow(0x40d8f0, 0.22), cyanDiscs, 'cyan'),
    ...instance(plane, glow(0x40d8f0, 0.35), washes, 'wash'),
    ...instance(cube, material(0x2a3240, false), seams, 'seam'),
    ...instance(plane, ceilingMaterial, ceilings, 'ceiling'),
    ...(softwareRenderer
      ? []
      : instance(plane, glow(0xffffff, 0.16), halos, 'halo')),
  ]
  const assets = {
    hex: 'floor-hex',
    grate: 'floor-grate',
    panel: 'wall-light-panel',
  } as const
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const authoredShell = source.shell
  let authoredScene: Object3D | undefined
  if (authoredShell)
    shellBuffer(authoredShell.asset)
      .then((buffer) => loader.parseAsync(buffer, ''))
      .then((gltf) => {
        const resources = new Set<BufferGeometry | Material>()
        if (authoredShell.asset === 'ground-floor-shell')
          removeGroundFloorSlab(gltf.scene)
        for (const resource of openShellPortals(
          gltf.scene,
          authoredShell.doors,
        ))
          resources.add(resource)
        gltf.scene.updateMatrixWorld(true)
        gltf.scene.traverse((node: Object3D) => {
          if (!(node instanceof Mesh)) return
          if (
            !softwareRenderer &&
            authoredShell.asset === 'ground-floor-shell'
          ) {
            node.receiveShadow = true
            node.castShadow =
              !/^(floor|opsFloor|sentFloor|grate|seam|ringFloor)$/.test(
                node.material.name,
              )
          }
          resources.add(node.geometry)
          const materialForTier = (material: Material) => {
            if (
              source.shell?.asset === 'ground-floor-shell' &&
              material instanceof MeshStandardMaterial
            ) {
              const color = groundFloorPalette.get(material.name)
              if (color !== undefined) material.color.setHex(color)
              const emission = groundFloorEmission.get(material.name)
              if (emission) {
                material.emissive.setHex(emission[0])
                material.emissiveIntensity = emission[1]
              }
              if (/^(dark|teal|bedRed)$/.test(material.name))
                material.roughness = 0.82
              if (!disposed) surfaces.apply(node, material)
              resources.add(node.geometry)
            }
            const rendered = tierMaterial(material)
            if (authoredShell.asset === 'ground-floor-shell')
              finishEquipment(rendered, material.name)
            if (
              source.shell?.asset === 'ground-floor-shell' &&
              material.name === 'floor' &&
              !disposed
            )
              surfaces.finishCorridor(rendered)
            resources.add(material)
            resources.add(rendered)
            return rendered
          }
          node.material = Array.isArray(node.material)
            ? node.material.map(materialForTier)
            : materialForTier(node.material)
        })
        if (disposed) {
          for (const resource of resources) resource.dispose()
          return
        }
        owned.push(...resources)
        authoredScene = gltf.scene
        root.add(gltf.scene)
      })
      .catch(() => undefined)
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
    get authoredScene() {
      return authoredScene
    },
    dispose() {
      disposed = true
      surfaces.dispose()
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
