import type { Object3D, PerspectiveCamera } from 'three'

type ViewAngle = { yaw: number; pitch: number }
const eyeHeight = 62
const bodyBehindEyes = 9
const pitchLimit = (85 * Math.PI) / 180

export function lookAround(view: ViewAngle, dx: number, dy: number): ViewAngle {
  return {
    yaw: (view.yaw - dx * 0.006) % (2 * Math.PI),
    pitch: Math.max(-pitchLimit, Math.min(pitchLimit, view.pitch - dy * 0.004)),
  }
}

export function createCameraMotion() {
  return {
    phase: 0,
    strength: 0,
    speed: 0,
    lean: 0,
    x: 0,
    y: 0,
    pitch: 0,
    roll: 0,
  }
}

type CameraMotion = ReturnType<typeof createCameraMotion>

export function updateCameraMotion(
  motion: CameraMotion,
  { x, y, dt, enabled }: { x: number; y: number; dt: number; enabled: boolean },
) {
  if (!enabled || dt <= 0) {
    Object.assign(motion, createCameraMotion())
    return
  }
  const distance = Math.hypot(x, y)
  const speed = -y / dt
  const decay = Math.exp(-12 * dt)
  const strength = Math.min(1.6, distance / dt / 200)
  motion.phase = (motion.phase + (distance / 100) * Math.PI * 2) % (Math.PI * 2)
  motion.strength = strength + (motion.strength - strength) * decay
  motion.lean = (-x / dt / 200) * 0.012 * (1 - decay) + motion.lean * decay
  motion.speed = speed + (motion.speed - speed) * decay
  motion.pitch = Math.max(
    -0.018,
    Math.min(0.018, (motion.speed - speed) * 0.000035),
  )
  motion.x = Math.sin(motion.phase) * 0.35 * motion.strength
  motion.y = Math.cos(motion.phase * 2) * 0.7 * motion.strength
  motion.roll = motion.lean + Math.sin(motion.phase) * 0.003 * motion.strength
}

export function setFirstPersonView(
  camera: PerspectiveCamera,
  centre: { x: number; y: number },
  deckY: number,
  { yaw, pitch }: ViewAngle,
  motion?: CameraMotion,
) {
  const sway = motion?.x ?? 0
  camera.position.set(
    centre.x + Math.cos(yaw) * sway,
    deckY + eyeHeight + (motion?.y ?? 0),
    centre.y - Math.sin(yaw) * sway,
  )
  camera.rotation.set(
    pitch + (motion?.pitch ?? 0),
    yaw,
    motion?.roll ?? 0,
    'YXZ',
  )
  camera.updateMatrixWorld()
}

export function setFirstPersonBody(
  body: Object3D,
  centre: { x: number; y: number },
  deckY: number,
  yaw: number,
) {
  body.position.set(
    centre.x + Math.sin(yaw) * bodyBehindEyes,
    deckY,
    centre.y + Math.cos(yaw) * bodyBehindEyes,
  )
  body.rotation.set(0, yaw + Math.PI, 0)
}

export function cameraRelative(move: { x: number; y: number }, yaw: number) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  return {
    x: move.x * cos + move.y * sin + 0,
    y: -move.x * sin + move.y * cos + 0,
  }
}
