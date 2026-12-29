const kinds = [
  'player',
  'npc',
  'terminal',
  'desktop',
  'elevator',
  'sign',
  'prop',
] as const

export type NpcAttributes = {
  job: string
  avatar: 'teal' | 'amber' | 'violet'
  behavior: 'idle' | 'wander'
  wanderRadius: number
  speed: number
}

export type SceneObject = Readonly<{
  source: string
  id: string
  kind: (typeof kinds)[number]
  x: number
  y: number
  width: number
  height: number
  layer: number
  label: string
  solid: boolean
  assetKey: string | null
  ctaKey: string | null
  attrs:
    | { doorState: 'open' | 'closed'; currentFloor: number }
    | NpcAttributes
    | DeviceAttributes
    | null
}>

export type DeviceAttributes = {
  powerState?: 'on' | 'off'
  rotation?: number
  temperatureC?: number
  workload?: number
  aisle?: 'hot' | 'cold'
  fanRpm?: number
  angle?: number
  state?: 'standby' | 'running' | 'fault'
  status?: 'normal' | 'triggered'
}

function isDeviceAttributes(attrs: unknown): attrs is DeviceAttributes {
  if (!attrs || typeof attrs !== 'object') return false
  const {
    powerState,
    temperatureC,
    workload,
    aisle,
    rotation,
    fanRpm,
    angle,
    state,
    status,
  } = attrs as Record<string, unknown>
  return (
    (powerState === undefined || powerState === 'on' || powerState === 'off') &&
    (rotation === undefined ||
      (Number.isInteger(rotation) &&
        Number(rotation) >= 0 &&
        Number(rotation) < 360)) &&
    (temperatureC === undefined || Number.isInteger(temperatureC)) &&
    (workload === undefined || Number.isInteger(workload)) &&
    (aisle === undefined || aisle === 'hot' || aisle === 'cold') &&
    (fanRpm === undefined || Number.isInteger(fanRpm)) &&
    (angle === undefined || Number.isInteger(angle)) &&
    (state === undefined ||
      state === 'standby' ||
      state === 'running' ||
      state === 'fault') &&
    (status === undefined || status === 'normal' || status === 'triggered')
  )
}

export type ObjectRef = Pick<SceneObject, 'source' | 'id'>

export function objectKey({ source, id }: ObjectRef): string {
  return JSON.stringify([source, id])
}

export function isSceneObject(row: unknown): row is SceneObject {
  if (!row || typeof row !== 'object') return false
  const {
    source,
    id,
    kind,
    x,
    y,
    width,
    height,
    layer,
    label,
    solid,
    assetKey,
    ctaKey,
    attrs,
  } = row as Record<string, unknown>
  if (
    typeof source !== 'string' ||
    !source ||
    typeof id !== 'string' ||
    !id ||
    !kinds.some((value) => value === kind) ||
    !Number.isSafeInteger(x) ||
    !Number.isSafeInteger(y) ||
    typeof width !== 'number' ||
    !Number.isSafeInteger(width) ||
    width <= 0 ||
    typeof height !== 'number' ||
    !Number.isSafeInteger(height) ||
    height <= 0 ||
    !Number.isSafeInteger(layer) ||
    typeof label !== 'string' ||
    typeof solid !== 'boolean' ||
    (assetKey !== null && typeof assetKey !== 'string') ||
    (ctaKey !== null && typeof ctaKey !== 'string')
  )
    return false
  if (kind !== 'elevator' && kind !== 'npc')
    return attrs === null || isDeviceAttributes(attrs)
  if (!attrs || typeof attrs !== 'object') return false
  if (kind === 'npc') {
    const { job, avatar, behavior, wanderRadius, speed } = attrs as Record<
      string,
      unknown
    >
    return (
      typeof job === 'string' &&
      (avatar === 'teal' || avatar === 'amber' || avatar === 'violet') &&
      (behavior === 'idle' || behavior === 'wander') &&
      typeof wanderRadius === 'number' &&
      Number.isInteger(wanderRadius) &&
      wanderRadius >= 16 &&
      wanderRadius <= 192 &&
      typeof speed === 'number' &&
      Number.isInteger(speed) &&
      speed >= 16 &&
      speed <= 96
    )
  }
  const { doorState, currentFloor } = attrs as Record<string, unknown>
  return (
    (doorState === 'open' || doorState === 'closed') &&
    Number.isSafeInteger(currentFloor)
  )
}
