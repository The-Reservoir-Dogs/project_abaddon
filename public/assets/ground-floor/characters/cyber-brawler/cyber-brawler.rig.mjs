import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  dequantize,
  transformMesh,
  meshopt,
  simplify,
  weld,
  textureCompress,
  prune,
  dedup,
} from '@gltf-transform/functions'
import {
  MeshoptDecoder,
  MeshoptEncoder,
  MeshoptSimplifier,
} from 'meshoptimizer'
import sharp from 'sharp'
await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  })
const [source, output] = process.argv.slice(2)
const doc = await io.read(source)
await doc.transform(dequantize())
{
  const root = doc.getRoot(),
    scene = root.listScenes()[0],
    node = root.listNodes().find((n) => n.getMesh())
  transformMesh(node.getMesh(), node.getWorldMatrix())
  for (const n of root.listNodes()) if (n !== node) n.dispose()
  node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1])
  scene.addChild(node)
  for (const e of root.listExtensionsUsed())
    if (
      ['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(
        e.extensionName,
      )
    )
      e.dispose()
}
const root = doc.getRoot(),
  scene = root.listScenes()[0],
  buf = root.listBuffers()[0]
const cfg = {
  joints: {
    hips: [-0.01, 0.95, 0],
    spine: [0, 1.15, 0.03],
    chest: [0.02, 1.4, 0.06],
    head: [-0.04, 1.68, 0.12],
    legL: [0.13, 0.9, 0],
    shinL: [0.28, 0.55, 0],
    legR: [-0.15, 0.9, 0.02],
    shinR: [-0.28, 0.55, 0.05],
    armL: [0.2, 1.55, 0.05],
    foreL: [0.36, 1.25, 0.08],
    armR: [-0.24, 1.55, 0.05],
    foreR: [-0.42, 1.28, 0.03],
  },
  tips: {
    head: [-0.06, 1.9, 0.2],
    shinL: [0.455, 0.1, -0.2],
    shinR: [-0.36, 0.1, 0.06],
    foreL: [0.03, 1.08, 0.35],
    foreR: [-0.27, 1.58, 0.2],
  },
  radius: {
    hips: 0.18,
    spine: 0.2,
    chest: 0.22,
    head: 0.12,
    legL: 0.11,
    legR: 0.11,
    shinL: 0.09,
    shinR: 0.09,
    armL: 0.08,
    armR: 0.08,
    foreL: 0.07,
    foreR: 0.07,
  },
  base: {
    legL: [-0.4, -0.33],
    legR: [0, 0.2],
    shinL: 0,
    shinR: 0,
    armL: -0.35,
    armR: 0.45,
  },
  walk: {
    leg: 0.42,
    knee: 1.0,
    stanceKnee: 0.15,
    arm: 0.3,
    elbow: 0.15,
    bob: 0.03,
    lean: 0.04,
    sway: 0.012,
    roll: 0.04,
    twist: 0.08,
    run: false,
  },
  run: {
    leg: 0.75,
    knee: 1.7,
    stanceKnee: 0.35,
    arm: 0.55,
    elbow: 0.25,
    bob: 0.06,
    lean: 0.15,
    sway: 0.01,
    roll: 0.03,
    twist: 0.14,
    run: true,
  },
  armOut: 0.18,
  foreFwd: 0.35,
  keepArmPose: true,
}
const meshNode = root.listNodes().find((n) => n.getMesh())
transformMesh(
  meshNode.getMesh(),
  [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1],
)
const prim = meshNode.getMesh().listPrimitives()[0],
  P = prim.getAttribute('POSITION').getArray(),
  n = P.length / 3
const J = cfg.joints,
  tips = cfg.tips
const parent = {
  spine: 'hips',
  chest: 'spine',
  head: 'chest',
  legL: 'hips',
  legR: 'hips',
  shinL: 'legL',
  shinR: 'legR',
  armL: 'chest',
  armR: 'chest',
  foreL: 'armL',
  foreR: 'armR',
}
const child = {
  hips: 'spine',
  spine: 'chest',
  chest: 'head',
  legL: 'shinL',
  legR: 'shinR',
  armL: 'foreL',
  armR: 'foreR',
}
const names = Object.keys(parent)
    .concat('hips')
    .sort((a, b) => (a === 'hips' ? -1 : b === 'hips' ? 1 : 0)),
  idx = Object.fromEntries(names.map((k, i) => [k, i])),
  nodes = {}
for (const k of names) {
  const p = parent[k] ? J[parent[k]] : [0, 0, 0]
  nodes[k] = doc.createNode(k).setTranslation(J[k].map((v, i) => v - p[i]))
}
for (const k of names) if (parent[k]) nodes[parent[k]].addChild(nodes[k])
const armature = doc.createNode('Armature').addChild(nodes.hips)
scene.addChild(armature)
const segEnd = (k) => (child[k] ? J[child[k]] : tips[k])
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const segDist = (p, a, b) => {
  const ab = sub(b, a),
    t = Math.min(1, Math.max(0, dot(sub(p, a), ab) / dot(ab, ab)))
  const c = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]
  return Math.hypot(...sub(p, c))
}
const radius = cfg.radius
const side = (k) => (k.endsWith('L') ? 1 : k.endsWith('R') ? -1 : 0)
const JW = new Uint16Array(n * 4),
  WW = new Float32Array(n * 4)
for (let i = 0; i < n; i++) {
  const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]
  const c = names
    .map((k) => {
      let d = segDist(p, J[k], segEnd(k)) / (radius[k] || 0.1)
      const s = side(k)
      if (s && s * p[0] < -0.02) d += 4
      if (k.startsWith('leg') || k.startsWith('shin')) {
        if (p[1] > J.hips[1] + 0.05) d += 4
        if (cfg.legMaxX && Math.abs(p[0]) > cfg.legMaxX && p[1] > cfg.footTopY)
          d += 8
      }
      if (
        cfg.armMinX &&
        (k.startsWith('arm') || k.startsWith('fore')) &&
        Math.abs(p[0]) < cfg.armMinX &&
        p[1] < cfg.armZoneY
      )
        d += 8
      if (
        cfg.footTopY &&
        (k.startsWith('arm') || k.startsWith('fore')) &&
        p[1] < cfg.footTopY
      )
        d += 8
      return [k, d]
    })
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
  const w = cfg.rigid
      ? [[c[0][0], 1]]
      : c.map(([k, d]) => [k, 1 / Math.pow(d + 0.05, 6)]),
    tot = w.reduce((a, b) => a + b[1], 0)
  w.forEach(([k, v], j) => {
    JW[i * 4 + j] = idx[k]
    WW[i * 4 + j] = v / tot
  })
}
prim.setAttribute(
  'JOINTS_0',
  doc.createAccessor().setType('VEC4').setArray(JW).setBuffer(buf),
)
prim.setAttribute(
  'WEIGHTS_0',
  doc.createAccessor().setType('VEC4').setArray(WW).setBuffer(buf),
)
const ibm = new Float32Array(names.length * 16)
names.forEach((k, i) =>
  ibm.set(
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -J[k][0], -J[k][1], -J[k][2], 1],
    i * 16,
  ),
)
const skin = doc
  .createSkin('ArmatureSkin')
  .setSkeleton(nodes.hips)
  .setInverseBindMatrices(
    doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf),
  )
for (const k of names) skin.addJoint(nodes[k])
meshNode.setSkin(skin)
armature.addChild(meshNode)
const cl = (t) => Math.min(1, Math.max(0, t))
const q = (ax, a) => {
  const h = a / 2,
    s = Math.sin(h)
  return ax === 'x'
    ? [s, 0, 0, Math.cos(h)]
    : ax === 'z'
      ? [0, 0, s, Math.cos(h)]
      : [0, s, 0, Math.cos(h)]
}
const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
const B = cfg.base
function clip(name, dur, f) {
  const N = 32,
    times = new Float32Array(N + 1).map((_, i) => (dur * i) / N),
    a = doc.createAnimation('Armature|' + name),
    tr = {}
  for (let i = 0; i <= N; i++) {
    for (const [k, v] of Object.entries(f((2 * Math.PI * i) / N)))
      (tr[k] ??= []).push(...v)
  }
  for (const [k, v] of Object.entries(tr)) {
    const [node, path] = k.split('.')
    const smp = doc
      .createAnimationSampler()
      .setInput(
        doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buf),
      )
      .setOutput(
        doc
          .createAccessor()
          .setType(path === 'rotation' ? 'VEC4' : 'VEC3')
          .setArray(new Float32Array(v))
          .setBuffer(buf),
      )
      .setInterpolation('LINEAR')
    a.addSampler(smp).addChannel(
      doc
        .createAnimationChannel()
        .setTargetNode(nodes[node])
        .setTargetPath(path)
        .setSampler(smp),
    )
  }
}
const norm = (v) => {
  const l = Math.hypot(...v)
  return v.map((x) => x / l)
}
const conj = (a) => [-a[0], -a[1], -a[2], a[3]]
const rotv = (qq, v) => {
  const r = mul(mul(qq, [...v, 0]), conj(qq))
  return r.slice(0, 3)
}
const fromTo = (a, b) => {
  a = norm(a)
  b = norm(b)
  const c = [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    w = 1 + dot(a, b)
  return norm([...c, w])
}
const I = [0, 0, 0, 1],
  armBase = { L: I, R: I },
  foreBase = { L: I, R: I }
for (const s of cfg.keepArmPose ? [] : ['L', 'R']) {
  const sh = J['arm' + s],
    el = J['fore' + s],
    tip = tips['fore' + s]
  const sg = s === 'L' ? 1 : -1
  armBase[s] = fromTo(sub(el, sh), [sg * cfg.armOut, -1, 0])
  const foreRestInArm = rotv(conj(armBase[s]), norm(sub(tip, el)))
  foreBase[s] = fromTo(
    sub(tip, el),
    rotv(conj(armBase[s]), norm([sg * 0.05, -0.9, cfg.foreFwd])),
  )
}
const legBase = (s) => mul(q('z', B['leg' + s][1]), q('x', B['leg' + s][0]))
const gait =
  ({ leg, knee, stanceKnee, arm, elbow, bob, lean, sway, roll, twist, run }) =>
  (ph) => {
    const s = Math.sin(ph)
    const swingKnee = (v) =>
      knee * Math.pow(cl(0.5 + 0.5 * Math.cos(v + 0.2)), 2.2) +
      stanceKnee * Math.pow(cl(Math.sin(v)), 3)
    const lift = run ? Math.abs(Math.sin(ph)) : 1 - Math.abs(Math.sin(ph))
    return {
      'hips.translation': [
        J.hips[0] + sway * s,
        J.hips[1] - bob + bob * lift,
        J.hips[2],
      ],
      'hips.rotation': mul(q('y', twist * s), q('z', -roll * s)),
      'spine.rotation': mul(q('x', lean), q('z', roll * 0.5 * s)),
      'chest.rotation': q('y', -twist * 1.8 * s),
      'head.rotation': q('y', twist * 0.9 * s),
      'legL.rotation': mul(legBase('L'), q('x', -leg * s)),
      'legR.rotation': mul(legBase('R'), q('x', leg * s)),
      'shinL.rotation': q('x', B.shinL + swingKnee(ph)),
      'shinR.rotation': q('x', B.shinR + swingKnee(ph + Math.PI)),
      'armL.rotation': mul(q('x', arm * (cfg.armScaleL ?? 1) * s), armBase.L),
      'armR.rotation': mul(q('x', -arm * (cfg.armScaleR ?? 1) * s), armBase.R),
      'foreL.rotation': mul(
        q('x', -(elbow * (cfg.armScaleL ?? 1) * cl(-s))),
        foreBase.L,
      ),
      'foreR.rotation': mul(
        q('x', -(elbow * (cfg.armScaleR ?? 1) * cl(s))),
        foreBase.R,
      ),
    }
  }
clip('Idle', 2.6, (ph) => {
  const s = Math.sin(ph)
  return {
    'hips.translation': [
      J.hips[0],
      J.hips[1] - 0.008 * (1 - Math.cos(ph)),
      J.hips[2],
    ],
    'chest.rotation': q('x', 0.02 * s),
    'head.rotation': q('y', 0.03 * Math.sin(ph * 0.5)),
    'legL.rotation': legBase('L'),
    'legR.rotation': legBase('R'),
    'shinL.rotation': q('x', B.shinL),
    'shinR.rotation': q('x', B.shinR),
    'armL.rotation': mul(q('x', 0.03 * s), armBase.L),
    'armR.rotation': mul(q('x', -0.03 * s), armBase.R),
    'foreL.rotation': foreBase.L,
    'foreR.rotation': foreBase.R,
  }
})
clip('Walk', 1.05, gait(cfg.walk))
clip('Run', 0.66, gait(cfg.run))
{
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0],
    before = prim.getIndices().getCount() / 3
  await doc.transform(
    weld(),
    simplify({
      simplifier: MeshoptSimplifier,
      ratio: Math.min(1, 24000 / before),
      error: 0.01,
      lockBorder: false,
    }),
    dedup(),
    prune(),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [1024, 1024],
      quality: 82,
    }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  )
}
await io.write(output, doc)
