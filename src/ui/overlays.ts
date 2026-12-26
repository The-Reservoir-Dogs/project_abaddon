import type { QueryResult } from '../db/protocol.ts'

export function element<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id)
  if (!node) throw new Error(`Missing #${id}`)
  return node as T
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
