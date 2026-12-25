export type GamepadInput = {
  axes: readonly number[]
  buttons: readonly { pressed: boolean }[]
}

export function readGamepad(): GamepadInput | undefined {
  try {
    const devices = navigator.getGamepads?.() ?? []
    const standard = devices.find((device) => device?.mapping === 'standard')
    if (standard) return standard

    const raw = devices.find(
      (device) =>
        device?.mapping === '' &&
        /\b0079\b.*\b181c\b/i.test(device.id) &&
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
    return { axes: [leftX, leftY, rightX, rightY], buttons }
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'SecurityError'))
      throw error
  }
}
