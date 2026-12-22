// Bakes reference-matched vertex colours (COLOR_0) into the untextured Tripo GLBs.
// Usage: node tools/colorize/colorize-meshes.mjs
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
const SRC = 'public/assets/ground-floor/meshes', DST = 'public/assets/ground-floor/charcter'
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => (v / 255) ** 2.2) // sRGB -> linear
const noise = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

// p: {x,y,z} normalised by height (y 0 = feet, 1 = top; x,z centred), n: normal
const CHARACTERS = {
  'brute-mech': { src: 'output_mesh_e760a4fb-aa4a-4900-bda0-267fece09899', metal: .55, rough: .55,
    paint(p, n) {
      const plate = hex(0x8f8b80), joint = hex(0x2a2a2c), glass = hex(0x0c0f14)
      if (p.y > .62 && p.y < .9 && Math.abs(p.x) < .13 && p.z > .1 && n.z > .5) return glass // cockpit canopy
      const exposed = Math.abs(n.y) < .35 && (n.x * p.x < 0 || n.z * p.z < -.0) // inward faces -> joints
      const g = noise(p.x * 40, p.y * 40, p.z * 40)
      return mix(exposed && g > .35 ? joint : plate, hex(0x4a4436), g * .25) // grime
    } },
  'neon-operative': { src: 'output_mesh_f5119a55-40c1-4986-881a-71bebced1889', metal: .35, rough: .35,
    paint(p, n) {
      if (p.y > .8 && (p.z < .0 || Math.abs(p.x) > .04 || p.y > .955)) return hex(0x1a1214) // long dark hair
      if (p.y > .86) return hex(0xe0b49c)
      if (p.y > .55 && p.y < .62 && Math.abs(p.x) > .3) return hex(0xe0b49c) // hands
      if (p.y > .78 && p.y < .87 && p.z < -.02 && Math.abs(p.x) < .12) return hex(0x1a1214) // hair down back
      const side = Math.abs(Math.abs(p.x) - .055) < .004 && p.y > .1 && p.y < .82, seam = Math.abs(Math.sin(p.y * 38)) > .993
      if (side || seam) return p.y > .5 ? hex(0xc23cff) : hex(0x2fd7e6)
      return hex(0x141419)
    } },
  'cyber-brawler': { src: 'output_mesh_3b36eb9e-07b4-4093-823d-bbd33796af6a', metal: .1, rough: .7, cyberSide: 1,
    paint(p, n) {
      const skin = hex(0xd29a6c)
      if (p.y > .955) return hex(0x221a14)
      if (p.y > .86) return skin
      if (p.y < .09) return hex(0x1b1b1d) // boots
      if (p.y < .5) return mix(hex(0x5c6066), hex(0x45484d), noise(p.x * 30, p.y * 30, p.z * 30) * .5) // cargo pants
      if (p.y < .545) return hex(0x1d1d1f) // belt
      const arm = Math.abs(p.x) > .14
      if (arm) return p.x * this.cyberSide > 0 ? hex(0x0e0f12) : skin
      return hex(0x2a2c30) // tank top
    } },
  'cyber-drifter': { src: 'output_mesh_617af456-f5ec-45e1-bee5-1bf716b0f6ed', metal: .15, rough: .75,
    paint(p, n) {
      const g = noise(p.x * 50, p.y * 50, p.z * 50)
      if (p.y > .95 || (p.y > .88 && p.z < -.02)) return hex(0x3b2a1f) // hair
      if (p.y > .86) return hex(0xc99777)
      if (p.y < .07) return hex(0x2b241f)
      if (p.y < .5) return mix(hex(0x403c36), hex(0x2a2723), g * .7) // camo cargo
      if (p.y < .53) return hex(0x1c1a18)
      if (p.x > .1 && p.y > .45 && p.y < .83) return hex(0xb8bcc2) // chrome cyber arm
      if (p.y > .58 && p.y < .82 && Math.abs(p.x) < .06 && p.z > 0) return hex(0x4c4a48) // grey tee
      return mix(hex(0x2f2f30), hex(0x1d1d1e), g * .6) // leather jacket
    } },
  'frost-hacker': { src: 'output_mesh_65c3c4c2-6d10-4b7f-9ab4-19c982719a83', metal: .3, rough: .3,
    paint(p, n) {
      if (p.y > .93 || (p.y > .45 && p.z < -.06)) return hex(0xd8e2ea) // silver hair + ponytail
      if (p.y > .86) return hex(0xf0d2c2)
      if (p.y < .06) return hex(0xf2f2f2) // white sneakers
      if (p.y < .09) return hex(0x3cc9c7)
      if (p.y > .62 && p.y < .67 && Math.abs(p.x) < .1) return hex(0xf0d2c2) // midriff
      if (Math.abs(p.x) > .22 && p.y > .7) return hex(0xf4f4f4) // white sleeves
      if (Math.abs(Math.sin(p.y * 22)) > .992 || (p.x > .06 && p.x < .08 && p.y > .2 && p.y < .55)) return hex(0x3cc9c7) // teal straps + side ribbon
      return hex(0x0d0e11) // glossy black
    } },
}

for (const [name, c] of Object.entries(CHARACTERS)) {
  const buf = readFileSync(`${SRC}/${c.src}.glb`)
  const jl = buf.readUInt32LE(12), j = JSON.parse(buf.subarray(20, 20 + jl))
  const bin = buf.subarray(20 + jl + 8)
  const read = a => { const v = j.bufferViews[a.bufferView]; return new Float32Array(bin.buffer.slice(bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0)), 0, a.count * 3) }
  const chunks = [bin]; let off = bin.length
  for (const prim of j.meshes.flatMap(m => m.primitives)) {
    const pa = j.accessors[prim.attributes.POSITION], P = read(pa), N = read(j.accessors[prim.attributes.NORMAL])
    // FBX2glTF stores Z-up data under a -90deg X rotation: world (x, y, z) = local (x, z, -y)
    const W = (A, i) => [A[i*3], A[i*3+2], -A[i*3+1]]
    const [mx, Mx] = [pa.min[0], pa.max[0]], [my, My] = [pa.min[2], pa.max[2]], [mz, Mz] = [-pa.max[1], -pa.min[1]]
    const h = My - my, cx = (mx + Mx) / 2, cz = (mz + Mz) / 2
    const col = new Uint8Array(pa.count * 4)
    for (let i = 0; i < pa.count; i++) {
      const [px, py, pz] = W(P, i), [nx, ny, nz] = W(N, i)
      // Tripo meshes face +X: rotate into a painting frame where +Z is the character's front
      const p = {x: -(pz - cz) / h, y: (py - my) / h, z: (px - cx) / h}, n = {x: -nz, y: ny, z: nx}
      const lin = c.paint(p, n)
      lin.forEach((v, k) => col[i*4+k] = Math.round(Math.min(1, v) * 255)); col[i*4+3] = 255
    }
    j.bufferViews.push({buffer: 0, byteOffset: off, byteLength: col.length, target: 34962})
    j.accessors.push({bufferView: j.bufferViews.length - 1, componentType: 5121, normalized: true, count: pa.count, type: 'VEC4'})
    prim.attributes.COLOR_0 = j.accessors.length - 1
    chunks.push(Buffer.from(col)); off += col.length
    const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad }
  }
  j.buffers[0].byteLength = off
  for (const m of j.materials) { m.name = name; m.pbrMetallicRoughness = {baseColorFactor: [1,1,1,1], metallicFactor: c.metal, roughnessFactor: c.rough}; delete m.extensions }
  delete j.extensionsUsed; j.meshes.forEach(m => m.name = name)
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)])
  const binc = Buffer.concat(chunks), hdr = Buffer.alloc(12)
  hdr.write('glTF'); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(12 + 8 + js.length + 8 + binc.length, 8)
  const ch = (t, d) => { const b = Buffer.alloc(8); b.writeUInt32LE(d.length); b.write(t, 4); return Buffer.concat([b, d]) }
  mkdirSync(`${DST}/${name}`, {recursive: true})
  writeFileSync(`${DST}/${name}/${name}.glb`, Buffer.concat([hdr, ch('JSON', js), ch('BIN\0', binc)]))
  console.log('wrote', name)
}
