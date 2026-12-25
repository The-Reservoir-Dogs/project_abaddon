import type { QueryResult } from '../db/protocol.ts'

export function element<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id)
  if (!node) throw new Error(`Missing #${id}`)
  return node as T
}

type Anchor = { x: number; y: number }

export function overlayTop(left: number, right: number, toolbar: DOMRect) {
  const gap = 8
  return left < toolbar.right + gap && right > toolbar.left - gap
    ? toolbar.bottom + gap
    : gap
}

export function place(
  node: HTMLElement,
  anchor: Anchor | undefined,
  ceiling: number,
  toolbar: DOMRect,
) {
  node.hidden =
    !anchor ||
    anchor.x < 0 ||
    anchor.x > innerWidth ||
    anchor.y < 0 ||
    anchor.y > innerHeight
  if (node.hidden || !anchor) return
  const width = node.offsetWidth
  const left = Math.max(
    8,
    Math.min(innerWidth - width - 8, anchor.x - width / 2),
  )
  const top = overlayTop(left, left + width, toolbar)
  const above = anchor.y - 12
  const below = Math.max(top, anchor.y + 18)
  const aboveSpace = Math.min(above, ceiling) - top
  const belowSpace = ceiling - below
  const lines = node.querySelector<HTMLElement>('#lines')
  const naturalHeight =
    node.offsetHeight + (lines ? lines.scrollHeight - lines.offsetHeight : 0)
  const flip = aboveSpace < naturalHeight && belowSpace > aboveSpace
  const available = flip ? belowSpace : aboveSpace
  if (
    (!lines && anchor.y > ceiling) ||
    available < (lines ? 108 : node.offsetHeight)
  ) {
    node.hidden = true
    return
  }
  node.style.setProperty(
    '--dialogue-height',
    `${Math.min(available, innerHeight * 0.56)}px`,
  )
  node.style.setProperty(
    '--anchor-x',
    `${Math.max(8, Math.min(width - 15, anchor.x - left - 7))}px`,
  )
  node.style.left = `${left}px`
  node.style.top = `${flip ? Math.min(below, ceiling - node.offsetHeight) : Math.max(top, Math.min(above, ceiling) - node.offsetHeight)}px`
  node.dataset.below = String(flip)
}

export function showResult(container: HTMLElement, result: QueryResult) {
  if (!result.columns.length) {
    container.textContent = `${result.affectedRows ?? 0} row(s) affected.`
    return
  }
  const table = document.createElement('table')
  const head = table.createTHead().insertRow()
  for (const column of result.columns) {
    const cell = document.createElement('th')
    cell.scope = 'col'
    cell.textContent = column
    head.append(cell)
  }
  const body = table.createTBody()
  for (const row of result.rows) {
    const line = body.insertRow()
    for (const value of row) {
      line.insertCell().textContent =
        value === null
          ? 'NULL'
          : typeof value === 'object'
            ? JSON.stringify(value)
            : String(value)
    }
  }
  container.replaceChildren(table)
}
