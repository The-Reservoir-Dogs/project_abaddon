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

export function setFirstPersonView(
  camera: PerspectiveCamera,
  centre: { x: number; y: number },
  deckY: number,
  { yaw, pitch }: ViewAngle,
) {
  camera.position.set(centre.x, deckY + eyeHeight, centre.y)
  camera.rotation.set(pitch, yaw, 0, 'YXZ')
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
