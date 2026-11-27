import kaplay from 'kaplay'
import { diffScene } from './reconcile.ts'
import { interactionRadius, walkNpc, type NpcMotion } from './wander.ts'
import { objectKey, type ObjectRef, type SceneObject } from './world.ts'

const room = { width: 1792, height: 1120 }
const cameraView = { width: 850, height: 480 }
const spriteNames = [
  'barrier',
  'battery',
  'bench',
  'cooler',
  'crate',
  'kiosk',
  'lockers',
  'vending',
  'desktop',
  'server',
  'server-rack',
  'elevator',
  'chair',
  'plant',
  'sofa',
  'coffee-table',
  'stool',
  'meeting-table',
  'board',
]
// Match the running POC’s steel floor, not its unused bright map art.
const groundBackdrop: [number, number, number] = [49, 68, 79]
const arrivalBackdrop: [number, number, number] = [15, 21, 31]
const avatarColors = { teal: '#86e6cc', amber: '#ffd196', violet: '#d4b4ff' }

export function createCanvas(
  canvas: HTMLCanvasElement,
  onFrame: (pad: Gamepad | undefined) => void,
) {
  const game = kaplay({
    canvas,
    global: false,
    crisp: true,
    maxFPS: 60,
    background: groundBackdrop,
  })
  // Standalone textures bypass the canvas atlas upload that swaps red and blue on some Firefox GPUs.
  game.loadSprite('worker', '/assets/episode-01/player-spritesheet.png', {
    sliceX: 4,
    sliceY: 4,
    singular: true,
  })
  game.loadSprite('floor', '/assets/episode-01/floor.png?v=industrial', {
    singular: true,
  })
  for (const name of spriteNames)
    game.loadSprite(name, `/assets/episode-01/props/${name}.png?v=industrial`, {
      singular: true,
    })
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const keys = new Set<string>()
  const controls: Record<string, [number, number]> = {
    arrowleft: [-1, 0],
    a: [-1, 0],
    arrowright: [1, 0],
    d: [1, 0],
    arrowup: [0, -1],
    w: [0, -1],
    arrowdown: [0, 1],
    s: [0, 1],
  }
  const listeners = new AbortController()
  const { signal } = listeners
  window.addEventListener(
    'keydown',
    (event) => {
      const key = event.key.toLowerCase()
      if (document.activeElement !== canvas || !Object.hasOwn(controls, key))
        return
      event.preventDefault()
      keys.add(key)
    },
    { signal },
  )
  window.addEventListener(
    'keyup',
    (event) => keys.delete(event.key.toLowerCase()),
    { signal },
  )
  window.addEventListener('blur', () => keys.clear(), { signal })
  canvas.addEventListener('blur', () => keys.clear(), { signal })

  const handles = new Map<string, SceneObject>()
  const npcs = new Map<string, NpcMotion & { moving?: boolean }>()
  let previous: readonly SceneObject[] = []
  let player: SceneObject | undefined
  let position = game.vec2(0)
  let snapCamera = true
  let showGroundArt = true
  let direction = 0
  let moving = false
  let closure: { id: string; started: number } | undefined

  const rect = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    radius = 0,
  ) =>
    game.drawRect({
      pos: game.vec2(x, y),
      width,
      height,
      color: game.Color.fromHex(color),
      radius,
    })
  game.onDraw(() => {
    if (game.loadProgress() < 1) return
    if (showGroundArt)
      game.drawSprite({ sprite: 'floor', pos: game.vec2(0), ...room })
    else rect(26, 52, room.width - 52, room.height - 78, '#283541')
    for (const object of previous) {
      const { id, kind, x, y, width, height, attrs, assetKey } = object
      if (kind === 'player' || (attrs && 'avatar' in attrs)) {
        const npc =
          attrs && 'avatar' in attrs ? npcs.get(objectKey(object)) : undefined
        const actorPosition = npc ? game.vec2(npc.x, npc.y) : position
        const walking = npc ? npc.moving : moving
        const frame =
          (npc ? (npc.direction ?? 0) : direction) * 4 +
          (walking && !reducedMotion.matches
            ? Math.floor(game.time() * 8) % 4
            : 0)
        game.drawSprite({
          sprite: 'worker',
          frame,
          pos: actorPosition,
          width,
          height,
          color:
            npc && attrs && 'avatar' in attrs
              ? game.Color.fromHex(avatarColors[attrs.avatar])
              : undefined,
        })
        if (npc)
          game.drawText({
            text: object.label,
            pos: actorPosition.add(game.vec2(width / 2, -5)),
            anchor: 'bot',
            size: 12,
            color: game.Color.fromHex('#c8d0cf'),
          })
        continue
      }
      const sprite = assetKey ?? (kind === 'sign' ? 'board' : kind)
      if (spriteNames.includes(sprite))
        game.drawSprite({ sprite, pos: game.vec2(x, y), width, height })
      else rect(x, y, width, height, '#71838a', 3)
      if (attrs && 'doorState' in attrs) {
        const closing =
          closure?.id === id
            ? Math.min(1, (game.time() - closure.started) / 0.55)
            : 1
        const open =
          attrs.doorState === 'open'
            ? 1
            : reducedMotion.matches
              ? 0
              : 1 - closing
        if (open > 0) {
          const gap = width * 0.73 * open
          rect(
            x + (width - gap) / 2,
            y + height * 0.17,
            gap,
            height * 0.73,
            '#182931',
          )
        }
        const text = String(attrs.currentFloor)
        game.drawText({
          text,
          pos: game.vec2(x + width / 2, y + 8),
          anchor: 'center',
          size: 13,
          color: game.Color.fromHex('#c8d0cf'),
        })
      } else if (
        (sprite === 'server-rack' ||
          sprite === 'server' ||
          sprite === 'battery' ||
          sprite === 'kiosk' ||
          sprite === 'vending') &&
        width >= 16 &&
        height >= 20
      ) {
        if (reducedMotion.matches || Math.sin(game.time() * 2 + x) > -0.4)
          rect(x + width * 0.7, y + height * 0.24, 4, 3, '#8ab6b8')
      }
      if (kind === 'sign')
        game.drawText({
          text: object.label,
          pos: game.vec2(x + width / 2, y + height / 2),
          anchor: 'center',
          size: 11,
          color: game.Color.fromHex('#182931'),
        })
    }
  })

  function distanceToPlayer(object: SceneObject, at: { x: number; y: number }) {
    if (!player) return Infinity
    const dx = Math.max(
      at.x - position.x - player.width,
      position.x - at.x - object.width,
      0,
    )
    const dy = Math.max(
      at.y - position.y - player.height,
      position.y - at.y - object.height,
      0,
    )
    return Math.hypot(dx, dy)
  }

  function canMove(x: number, y: number) {
    if (
      !player ||
      x < 26 ||
      y < 52 ||
      x + player.width > room.width - 26 ||
      y + player.height > room.height - 26
    )
      return false
    const { width: playerWidth, height: playerHeight } = player
    const overlaps = (atX: number, atY: number, object: SceneObject) => {
      const width = Math.max(
        0,
        Math.min(atX + playerWidth, object.x + object.width) -
          Math.max(atX, object.x),
      )
      const height = Math.max(
        0,
        Math.min(atY + playerHeight, object.y + object.height) -
          Math.max(atY, object.y),
      )
      return width * height
    }
    for (const object of handles.values()) {
      if (
        object !== player &&
        object.solid &&
        overlaps(x, y, object) > overlaps(position.x, position.y, object)
      )
        return false
    }
    return true
  }

  game.onUpdate(() => {
    let dx = 0
    let dy = 0
    for (const key of keys) {
      dx += controls[key][0]
      dy += controls[key][1]
    }
    const pad = document.hasFocus()
      ? (navigator
          .getGamepads?.()
          .find((device) => device?.mapping === 'standard') ?? undefined)
      : undefined
    if (pad && document.activeElement === canvas && !dx && !dy) {
      const axis = (value = 0) =>
        Math.abs(value) > 0.25 ? Math.sign(value) : 0
      dx =
        Number(pad.buttons[15]?.pressed) - Number(pad.buttons[14]?.pressed) ||
        axis(pad.axes[0])
      dy =
        Number(pad.buttons[13]?.pressed) - Number(pad.buttons[12]?.pressed) ||
        axis(pad.axes[1])
    }
    moving = Boolean(player && (dx || dy))
    if (moving) {
      direction = dx < 0 ? 1 : dx > 0 ? 2 : dy < 0 ? 3 : 0
      const step = (190 * Math.min(game.dt(), 0.05)) / Math.hypot(dx, dy)
      if (canMove(position.x + dx * step, position.y)) position.x += dx * step
      if (canMove(position.x, position.y + dy * step)) position.y += dy * step
    }
    for (const object of previous) {
      const attrs = object.attrs
      if (!attrs || !('behavior' in attrs)) continue
      const motion = npcs.get(objectKey(object))
      if (!motion) continue
      motion.moving = walkNpc(
        motion,
        object,
        attrs,
        Math.min(game.dt(), 0.05),
        distanceToPlayer(object, motion) <= interactionRadius,
        (x, y) => {
          if (
            x < 26 ||
            y < 52 ||
            x + object.width > room.width - 26 ||
            y + object.height > room.height - 26
          )
            return false
          return !previous.some(
            (prop) =>
              prop.solid &&
              x < prop.x + prop.width &&
              x + object.width > prop.x &&
              y < prop.y + prop.height &&
              y + object.height > prop.y,
          )
        },
      )
    }
    const scale = Math.max(
      1,
      Math.min(
        game.width() / cameraView.width,
        game.height() / cameraView.height,
      ),
    )
    game.setCamScale(scale)
    const axis = (value: number, viewport: number, size: number) => {
      const half = viewport / scale / 2
      return half >= size / 2
        ? size / 2
        : Math.max(half, Math.min(size - half, value))
    }
    const target = game.vec2(
      axis(
        player ? position.x + player.width / 2 : room.width / 2,
        game.width(),
        room.width,
      ),
      axis(
        player ? position.y + player.height / 2 : room.height / 2,
        game.height(),
        room.height,
      ),
    )
    const blend =
      snapCamera || reducedMotion.matches ? 1 : 1 - Math.exp(-12 * game.dt())
    const center = game.getCamPos().lerp(target, blend)
    game.setCamPos(
      axis(center.x, game.width(), room.width),
      axis(center.y, game.height(), room.height),
    )
    snapCamera = false
    onFrame(pad)
  })

  return {
    ready: new Promise<void>((resolve, reject) => {
      game.onLoad(resolve)
      game.onLoadError((name) => reject(new Error(`Could not load ${name}.`)))
    }),
    apply(objects: readonly SceneObject[], groundArt = true) {
      if (showGroundArt !== groundArt) {
        game.setBackground(...(groundArt ? groundBackdrop : arrivalBackdrop))
        showGroundArt = groundArt
      }
      const { removed, updated, added } = diffScene(previous, objects)
      for (const object of removed) {
        const key = objectKey(object)
        handles.delete(key)
        npcs.delete(key)
      }
      for (const object of [...updated, ...added]) {
        if (object.kind !== 'npc') continue
        const key = objectKey(object)
        const old = handles.get(key)
        if (!old || old.x !== object.x || old.y !== object.y)
          npcs.set(key, { x: object.x, y: object.y })
        else if (JSON.stringify(old.attrs) !== JSON.stringify(object.attrs)) {
          const motion = npcs.get(key)
          if (motion) motion.target = undefined
        }
      }
      for (const object of [...updated, ...added])
        handles.set(objectKey(object), object)
      previous = objects
      const next = objects.find((object) => object.kind === 'player')
      if (
        next &&
        (next.id !== player?.id || next.x !== player.x || next.y !== player.y)
      ) {
        position = game.vec2(next.x, next.y)
        snapCamera = true
      }
      player = next
    },
    nearest(action: string, target?: ObjectRef) {
      if (!player) return undefined
      let closest: SceneObject | undefined
      let distance = interactionRadius
      for (const object of previous) {
        if (
          target &&
          (target.id !== object.id || target.source !== object.source)
        )
          continue
        if (
          action === 'inspect'
            ? object.kind === 'player'
            : object.ctaKey !== action
        )
          continue
        const next = distanceToPlayer(
          object,
          npcs.get(objectKey(object)) ?? object,
        )
        if (next <= distance) {
          closest = object
          distance = next
        }
      }
      return closest
    },
    anchor(target: ObjectRef, edge: 'top' | 'bottom' = 'top') {
      const object = handles.get(objectKey(target))
      if (!object || object.kind === 'player') return undefined
      const at = npcs.get(objectKey(object)) ?? object
      const y = edge === 'bottom' ? at.y + object.height : at.y
      const point = game.toScreen(game.vec2(at.x + object.width / 2, y))
      const box = canvas.getBoundingClientRect()
      return {
        x: box.left + (point.x * box.width) / game.width(),
        y: box.top + (point.y * box.height) / game.height(),
      }
    },
    closeLift(id: string) {
      closure = { id, started: game.time() }
      return reducedMotion.matches ? 0 : 560
    },
    destroy() {
      listeners.abort()
      game.quit()
    },
  }
}
