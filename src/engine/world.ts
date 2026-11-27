export type SceneObject = Readonly<{
  source: string
  id: string
  kind: 'prop'
  x: number
  y: number
  width: number
  height: number
  layer: number
  label: string
  solid: boolean
  assetKey: string | null
  ctaKey: string | null
  attrs: null
}>

export function objectKey({ source, id }: Pick<SceneObject, 'source' | 'id'>): string {
  return JSON.stringify([source, id])
}

export function isSceneObject(row: unknown): row is SceneObject {
  if (!row || typeof row !== 'object') return false
  const { source, id, kind, x, y, width, height, layer, label, solid, assetKey, ctaKey, attrs } = row as Record<string, unknown>
  return typeof source === 'string' && source.length > 0
    && typeof id === 'string' && id.length > 0 && kind === 'prop'
    && Number.isSafeInteger(x) && Number.isSafeInteger(y)
    && typeof width === 'number' && Number.isSafeInteger(width) && width > 0
    && typeof height === 'number' && Number.isSafeInteger(height) && height > 0
    && Number.isSafeInteger(layer) && typeof label === 'string' && typeof solid === 'boolean'
    && (assetKey === null || typeof assetKey === 'string')
    && (ctaKey === null || typeof ctaKey === 'string') && attrs === null
}
