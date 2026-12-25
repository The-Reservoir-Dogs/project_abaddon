import {
  CanvasTexture,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { ceilingHeight, type FloorPlan } from './floor-plan.ts'
import { tierMaterial } from './render-tier.ts'

const panelSpan = 80
// The authored Ground Floor shell stops at 150 and contains no roof geometry.
const groundFloorWallTop = 150
function roofHeight(plan: FloorPlan) {
  return (
    (plan.shell?.asset === 'ground-floor-shell'
      ? groundFloorWallTop
      : ceilingHeight) - 0.5
  )
}

function fixtureStyle(label: string) {
  if (/med bay|cryo|operations/i.test(label)) return 'cool'
  if (/sentinel|relay|tank/i.test(label)) return 'alert'
  return 'warm'
}

const stripColor = {
  neutral: '#eff6ff',
  warm: '#ffce93',
  cool: '#79ddf7',
  alert: '#ff987c',
} as const

type PanelKind = 'plain' | keyof typeof stripColor

function panelTexture(kind: PanelKind) {
  const size = 128
  const make = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    draw(canvas.getContext('2d')!)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return texture
  }
  return make((g) => {
    g.fillStyle = '#101824'
    g.fillRect(0, 0, size, size)
    const face = g.createLinearGradient(0, 6, 0, 122)
    face.addColorStop(0, '#53667b')
    face.addColorStop(0.08, '#35465d')
    face.addColorStop(0.92, '#2a394d')
    face.addColorStop(1, '#1a2535')
    g.fillStyle = face
    g.fillRect(4, 4, 120, 120)
    g.fillStyle = '#172231'
    for (const x of [9, 116]) for (const y of [9, 116]) g.fillRect(x, y, 3, 3)
    if (kind === 'plain') {
      g.fillStyle = '#1d2938'
      g.fillRect(77, 79, 32, 24)
      g.fillStyle = '#111b28'
      for (let y = 82; y < 100; y += 4) g.fillRect(80, y, 26, 2)
    } else {
      g.fillStyle = '#0c1622'
      g.fillRect(10, 53, 108, 22)
      g.fillStyle = stripColor[kind]
      g.fillRect(14, 60, 100, 8)
    }
  })
}

export function createCeiling(plan: FloorPlan) {
  const root = new Group()
  const height = roofHeight(plan)
  const groundFloor = plan.shell?.asset === 'ground-floor-shell'
  const geometry = new PlaneGeometry()
  // Front faces point down; the roof never masks a view from above.
  geometry.rotateX(Math.PI / 2)
  const fixtures: {
    x: number
    y?: number
    z: number
    tint: number
    intensity: number
    range: number
  }[] = []
  const panels = new Map<PanelKind, Matrix4[]>()
  for (const room of plan.rooms) {
    const cols = Math.ceil(room.width / panelSpan)
    const rows = Math.ceil(room.height / panelSpan)
    const width = room.width / cols
    const depth = room.height / rows
    const style = groundFloor ? 'neutral' : fixtureStyle(room.label)
    const industrial = /generator/i.test(room.label)
    let nearest = Infinity
    let fixture: (typeof fixtures)[number] | undefined
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const lit = row % 2 === 0 && (col % 2 === 1 || cols === 1)
        const kind = lit ? style : 'plain'
        const x = room.x + (col + 0.5) * width
        const z = room.y + (row + 0.5) * depth
        if (lit) {
          const distance = Math.hypot(
            x - room.x - room.width / 2,
            z - room.y - room.height / 2,
          )
          if (distance < nearest) {
            nearest = distance
            fixture = {
              x,
              z,
              tint:
                industrial && !groundFloor
                  ? 0xffe3c4
                  : parseInt(stripColor[style].slice(1), 16),
              intensity: groundFloor ? 38000 : industrial ? 36000 : 21000,
              range: groundFloor ? 225 : industrial ? 320 : 230,
            }
          }
        }
        const batch = panels.get(kind) ?? []
        batch.push(
          new Matrix4().makeScale(width, 1, depth).setPosition(x, height, z),
        )
        panels.set(kind, batch)
      }
    if (fixture) fixtures.push(fixture)
  }
  if (groundFloor) {
    fixtures.push(
      { x: 125, y: 52, z: 133, tint: 0x56ecff, intensity: 9600, range: 125 },
      { x: 1323, y: 66, z: 235, tint: 0x44e2ff, intensity: 14400, range: 155 },
      { x: 1085, y: 46, z: 825, tint: 0x4fcaff, intensity: 23000, range: 158 },
      { x: 704, y: 37, z: 962, tint: 0xff2239, intensity: 15500, range: 108 },
      { x: 840, y: 54, z: 867, tint: 0xff3450, intensity: 18500, range: 134 },
    )
  }
  const resources: { dispose(): void }[] = [geometry]
  for (const [kind, batch] of panels) {
    const map = panelTexture(kind)
    const standard = new MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      // A faint self-lit face keeps the seams legible without extra global fill.
      emissiveMap: map,
      emissiveIntensity: kind === 'plain' ? 0.42 : 0.62,
      roughness: 0.85,
    })
    const material = tierMaterial(standard)
    resources.push(map, standard)
    if (material !== standard) resources.push(material)
    const mesh = new InstancedMesh(geometry, material, batch.length)
    mesh.name = `ceiling-${kind}`
    batch.forEach((matrix, index) => mesh.setMatrixAt(index, matrix))
    mesh.computeBoundingSphere()
    root.add(mesh)
  }
  return {
    root,
    height,
    fixtures,
    dispose() {
      for (const resource of resources) resource.dispose()
    },
  }
}
