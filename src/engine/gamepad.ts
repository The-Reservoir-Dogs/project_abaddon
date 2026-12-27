export type GamepadInput = {
  id?: string
  axes: readonly number[]
  buttons: readonly { pressed: boolean }[]
}

const unmappedPad = /\b0079\b.*\b181c\b/i

export function readGamepad(): GamepadInput | undefined {
  try {
    const devices = navigator.getGamepads?.() ?? []
    const standard = devices.find((device) => device?.mapping === 'standard')
    if (standard) return standard

    const raw = devices.find(
      (device) =>
        device?.mapping === '' &&
        unmappedPad.test(device.id) &&
        device.axes.length === 8 &&
        device.buttons.length >= 15,
    )
    if (!raw) return

    const [leftX, leftY, rightX, rightY, , , dpadX, dpadY] = raw.axes
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false }))
    buttons[0].pressed = raw.buttons[0].pressed
    buttons[1].pressed = raw.buttons[1].pressed
    buttons[2].pressed = raw.buttons[3].pressed
    buttons[3].pressed = raw.buttons[4].pressed
    buttons[12].pressed = dpadY < -0.5
    buttons[13].pressed = dpadY > 0.5
    buttons[14].pressed = dpadX < -0.5
    buttons[15].pressed = dpadX > 0.5
    return { id: raw.id, axes: [leftX, leftY, rightX, rightY], buttons }
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'SecurityError'))
      throw error
  }
}

export function promptLabels(pad?: Pick<GamepadInput, 'id'>) {
  if (!pad)
    return {
      interact: 'F',
      open: 'E',
      menu: 'Esc',
      close: 'Esc',
      move: 'WASD',
      look: 'Q / C or drag',
      run: 'Shift',
      submit: 'Ctrl + Enter',
    }
  const id = pad.id ?? ''
  const [interact, close, open, menu] =
    /054c|playstation|dualshock|dualsense/i.test(id)
      ? ['✕', '○', '△', 'Options']
      : /057e|nintendo/i.test(id)
        ? ['B', 'A', 'X', '+']
        : ['A', 'B', 'Y', unmappedPad.test(id) ? 'Esc' : 'Menu']
  return {
    interact,
    open,
    menu,
    close,
    move: 'Left stick',
    look: 'Right stick',
    run: 'Left stick press',
    submit: `Right stick, then ${interact}`,
  }
}

const floorKeys: Record<string, readonly [number, number]> = {
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
  w: [0, -1],
  arrowup: [0, -1],
  s: [0, 1],
  arrowdown: [0, 1],
}

export function isMovementKey(key: string) {
  return Object.hasOwn(floorKeys, key)
}

export function floorMovement(keys: Iterable<string>, pad?: GamepadInput) {
  let x = 0
  let y = 0
  for (const key of keys) {
    const direction = floorKeys[key]
    if (!direction) continue
    x += direction[0]
    y += direction[1]
  }
  if (pad && !x && !y) {
    const axis = (value = 0) => (Math.abs(value) > 0.25 ? value : 0)
    x =
      Number(pad.buttons[15]?.pressed) - Number(pad.buttons[14]?.pressed) ||
      axis(pad.axes[0])
    y =
      Number(pad.buttons[13]?.pressed) - Number(pad.buttons[12]?.pressed) ||
      axis(pad.axes[1])
  }
  const length = Math.max(1, Math.hypot(x, y))
  return { x: x / length + 0, y: y / length + 0 }
}

const turnKeys: Record<string, number> = { q: 1, c: -1 }

export function isCameraKey(key: string) {
  return Object.hasOwn(turnKeys, key) || key === 'shift'
}

export function turnInput(keys: Iterable<string>, pad?: GamepadInput) {
  let turn = 0
  for (const key of keys) turn += turnKeys[key] ?? 0
  if (!turn && pad) {
    const value = pad.axes[2] ?? 0
    turn = Math.abs(value) > 0.25 ? -value : 0
  }
  return Math.max(-1, Math.min(1, turn)) + 0
}

export const defaultPitch = (24 * Math.PI) / 180

export function orbitView(
  view: { yaw: number; pitch: number },
  dx: number,
  dy: number,
) {
  return {
    yaw: (view.yaw - dx * 0.006) % (2 * Math.PI),
    pitch: Math.max(0.12, Math.min(0.56, view.pitch + dy * 0.004)),
  }
}

export function cameraRelative(move: { x: number; y: number }, yaw: number) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  return {
    x: move.x * cos + move.y * sin + 0,
    y: -move.x * sin + move.y * cos + 0,
  }
}

export function chaseOffset(yaw: number, distance = 150, height = 110) {
  return {
    x: Math.sin(yaw) * distance,
    z: Math.cos(yaw) * distance,
    height,
  }
}
