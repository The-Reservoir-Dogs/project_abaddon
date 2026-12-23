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
const meshNode = root.listNodes().find((n) => n.getMesh())
transformMesh(
  meshNode.getMesh(),
  [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1],
)
const prim = meshNode.getMesh().listPrimitives()[0],
  P = prim.getAttribute('POSITION').getArray(),
  n = P.length / 3
const SH = 1.45,
  J = {
    hips: [0, 0.95, 0],
    spine: [0, 1.14, 0],
    chest: [0, 1.34, 0],
    head: [0, 1.58, 0],
    hair: [0, 1.6, -0.08],
    legL: [0.12, 0.9, 0],
    shinL: [0.155, 0.55, 0],
    legR: [-0.12, 0.9, 0],
    shinR: [-0.155, 0.55, 0],
    armL: [0.21, SH, 0],
    foreL: [0.5, SH, 0],
    armR: [-0.21, SH, 0],
    foreR: [-0.5, SH, 0],
  }
const parent = {
  spine: 'hips',
  chest: 'spine',
  head: 'chest',
  hair: 'head',
  legL: 'hips',
  legR: 'hips',
  shinL: 'legL',
  shinR: 'legR',
  armL: 'chest',
  armR: 'chest',
  foreL: 'armL',
  foreR: 'armR',
}
const names = Object.keys(J),
  idx = Object.fromEntries(names.map((k, i) => [k, i])),
  nodes = {}
for (const k of names) {
  const p = parent[k] ? J[parent[k]] : [0, 0, 0]
  nodes[k] = doc.createNode(k).setTranslation(J[k].map((v, i) => v - p[i]))
}
for (const k of names) if (parent[k]) nodes[parent[k]].addChild(nodes[k])
const armature = doc.createNode('Armature').addChild(nodes.hips)
scene.addChild(armature)
const cl = (t) => Math.min(1, Math.max(0, t)),
  ramp = (v, a, b) => cl((v - a) / (b - a))
const JW = new Uint16Array(n * 4),
  WW = new Float32Array(n * 4)
for (let i = 0; i < n; i++) {
  const x = P[i * 3],
    y = P[i * 3 + 1],
    z = P[i * 3 + 2],
    ax = Math.abs(x),
    s = x > 0 ? 'L' : 'R'
  const w = {}
  const add = (k, v) => {
    if (v > 0) w[k] = (w[k] || 0) + v
  }
  const armT = ramp(ax, 0.22, 0.28) * ramp(y, 1.12, 1.2)
  const hairT =
    (1 - armT) *
    ramp(-z, 0.07, 0.12) *
    ramp(y, 1.05, 1.2) *
    (1 - ramp(y, 1.55, 1.62))
  const legT = (1 - armT) * (1 - hairT) * (1 - ramp(y, 0.86, 0.98))
  const rest = 1 - armT - hairT - legT
  const f = ramp(ax, 0.46, 0.54)
  add('fore' + s, armT * f)
  add('arm' + s, armT * (1 - f))
  add('hair', hairT * ramp(-z, 0, 1) + hairT * (1 - ramp(-z, 0, 1)))
  const k = ramp(y, 0.51, 0.59)
  add('shin' + s, legT * (1 - k))
  add('leg' + s, legT * k)
  const t1 = ramp(y, 0.98, 1.08),
    t2 = ramp(y, 1.2, 1.28),
    t3 = ramp(y, 1.44, 1.5)
  add('hips', rest * (1 - t1))
  add('spine', rest * t1 * (1 - t2))
  add('chest', rest * t2 * (1 - t3))
  add('head', rest * t3)
  const e = Object.entries(w)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4),
    tot = e.reduce((a, b) => a + b[1], 0)
  e.forEach(([k, v], j) => {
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
const DOWN = 1.35
const armL = (sw, out = 0) => mul(q('x', -sw), q('z', -DOWN + out)),
  armR = (sw, out = 0) => mul(q('x', -sw), q('z', DOWN - out))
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
const gait =
  ({
    leg,
    knee,
    stanceKnee,
    arm,
    elbow,
    bob,
    lean,
    sway,
    roll,
    twist,
    hair,
    out,
    run,
  }) =>
  (ph) => {
    const s = Math.sin(ph),
      c = Math.cos(ph)
    const swingKnee = (v) =>
      knee * Math.pow(cl(0.5 + 0.5 * Math.cos(v + 0.2)), 2.2) +
      stanceKnee * Math.pow(cl(Math.sin(v)), 3)
    const lift = run ? Math.abs(Math.sin(ph)) : 1 - Math.abs(Math.sin(ph))
    return {
      'hips.translation': [sway * s, J.hips[1] - bob + bob * lift, 0],
      'hips.rotation': mul(q('y', twist * s), q('z', -roll * s)),
      'spine.rotation': mul(q('x', lean), q('z', roll * 0.6 * s)),
      'chest.rotation': mul(q('y', -twist * 1.6 * s), q('z', roll * 0.5 * s)),
      'head.rotation': mul(q('y', twist * 0.6 * s), q('z', roll * 0.3 * s)),
      'hair.rotation': mul(
        q('z', hair * Math.sin(ph - 1.1)),
        q('x', hair * 0.6 * (0.5 + 0.5 * Math.cos(2 * ph - 1.1)) + lean * 0.5),
      ),
      'legL.rotation': mul(q('x', -leg * s), q('z', 0.04)),
      'legR.rotation': mul(q('x', leg * s), q('z', -0.04)),
      'shinL.rotation': q('x', swingKnee(ph)),
      'shinR.rotation': q('x', swingKnee(ph + Math.PI)),
      'armL.rotation': armL(-arm * s, out),
      'armR.rotation': armR(arm * s, out),
      'foreL.rotation': q('y', -(elbow[0] + elbow[1] * cl(-s))),
      'foreR.rotation': q('y', elbow[0] + elbow[1] * cl(s)),
    }
  }
clip('Idle', 3.2, (ph) => {
  const s = Math.sin(ph)
  return {
    'hips.translation': [0.008 * s, J.hips[1] - 0.006 * (1 - Math.cos(ph)), 0],
    'hips.rotation': q('z', -0.02 * s),
    'spine.rotation': q('z', 0.015 * s),
    'chest.rotation': q('x', 0.012 * Math.sin(2 * ph)),
    'head.rotation': q('y', 0.04 * s),
    'hair.rotation': q('z', 0.02 * Math.sin(ph - 1)),
    'legL.rotation': q('z', 0.03),
    'legR.rotation': q('z', -0.03),
    'armL.rotation': armL(0.03 * s, 0.06),
    'armR.rotation': armR(-0.03 * s, 0.06),
    'foreL.rotation': q('y', -0.18),
    'foreR.rotation': q('y', 0.18),
  }
})
clip(
  'Walk',
  1.15,
  gait({
    leg: 0.42,
    knee: 1.0,
    stanceKnee: 0.15,
    run: false,
    arm: 0.5,
    elbow: [0.3, 0.45],
    bob: 0.03,
    lean: 0.03,
    sway: 0.025,
    roll: 0.09,
    twist: 0.1,
    hair: 0.12,
    out: 0.05,
  }),
)
clip(
  'Run',
  0.7,
  gait({
    leg: 0.75,
    knee: 1.7,
    stanceKnee: 0.35,
    run: true,
    arm: 0.85,
    elbow: [1.4, 0.35],
    bob: 0.06,
    lean: 0.14,
    sway: 0.02,
    roll: 0.07,
    twist: 0.16,
    hair: 0.28,
    out: 0.15,
  }),
)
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
