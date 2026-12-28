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
      look: 'Q / C or click + mouse',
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

const stickAxis = (value = 0) => (Math.abs(value) > 0.25 ? value : 0)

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
    x =
      Number(pad.buttons[15]?.pressed) - Number(pad.buttons[14]?.pressed) ||
      stickAxis(pad.axes[0])
    y =
      Number(pad.buttons[13]?.pressed) - Number(pad.buttons[12]?.pressed) ||
      stickAxis(pad.axes[1])
  }
  const length = Math.max(1, Math.hypot(x, y))
  return { x: x / length + 0, y: y / length + 0 }
}

const turnKeys: Record<string, number> = { q: -1, c: 1 }

export function isCameraKey(key: string) {
  return Object.hasOwn(turnKeys, key) || key === 'shift'
}

export function lookInput(keys: Iterable<string>, pad?: GamepadInput) {
  let turn = 0
  for (const key of keys) turn += turnKeys[key] ?? 0
  return {
    x: Math.sign(turn) || stickAxis(pad?.axes[2]),
    y: stickAxis(pad?.axes[3]),
  }
}
