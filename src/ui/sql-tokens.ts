import { predictSql } from '../engine/sql-predictions.ts'

const dragType = 'application/x-abaddon-sql-token'

export function sqlTokens(panel: HTMLElement, sql: HTMLTextAreaElement) {
  const list = panel.querySelector('.sql-predictions')!
  let context: Parameters<typeof predictSql>[1]
  let rendered = ''
  const prediction = () =>
    predictSql(sql.value.slice(0, sql.selectionStart), context)
  const isTokenDrag = (event: DragEvent) =>
    event.dataTransfer?.types.includes(dragType)

  function refresh() {
    const { tokens } = prediction()
    const key = JSON.stringify(tokens)
    if (rendered === key) return
    rendered = key
    const restoreFocus = list.contains(document.activeElement)
    list.replaceChildren(
      ...tokens.map((token) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = token
        button.draggable = true
        button.onclick = () => add(token)
        button.ondragstart = (event) =>
          event.dataTransfer?.setData(dragType, token)
        return button
      }),
    )
    list.scrollLeft = 0
    if (restoreFocus) (list.querySelector('button') ?? sql).focus()
  }

  function add(token: string) {
    const { tokens, replace } = prediction()
    if (!tokens.includes(token)) return
    const { selectionStart, selectionEnd, value } = sql
    const start = selectionStart - replace
    const suffix =
      replace && selectionStart === selectionEnd
        ? (value.slice(selectionEnd).match(/^[\w$.]+/)?.[0].length ?? 0)
        : 0
    const end = selectionEnd + suffix
    const before = value.slice(0, start)
    const after = value.slice(end)
    const left =
      before && !/[\s(]$/.test(before) && !/^[,;)]/.test(token) ? ' ' : ''
    const right = after && !/^[\s,;)]/.test(after) && token !== '(' ? ' ' : ''
    const text = left + token + right
    if (value.length - (end - start) + text.length <= sql.maxLength)
      sql.setRangeText(text, start, end, 'end')
    refresh()
  }

  sql.addEventListener('input', refresh)
  sql.addEventListener('select', refresh)
  sql.addEventListener('selectionchange', refresh)
  sql.ondragover = (event) => {
    if (isTokenDrag(event)) event.preventDefault()
  }
  sql.ondrop = (event) => {
    if (!isTokenDrag(event)) return
    event.preventDefault()
    add(event.dataTransfer!.getData(dragType))
  }
  return {
    refresh,
    setContext(object?: typeof context) {
      context = object
      refresh()
    },
  }
}

export function moveEditorFocus(editor: HTMLElement, x: number, y: number) {
  const targets = Array.from(
    editor.querySelectorAll<HTMLElement>(
      'button:not(:disabled), textarea, #results',
    ),
  ).filter((node) => node.getClientRects().length)
  const current = document.activeElement
  if (x && current?.parentElement?.matches('.sql-predictions')) {
    const sibling =
      x > 0 ? current.nextElementSibling : current.previousElementSibling
    if (sibling instanceof HTMLButtonElement) {
      sibling.focus()
      return
    }
  }
  if (current?.matches('textarea') && y > 0) {
    const first = editor.querySelector<HTMLButtonElement>(
      '.sql-predictions button',
    )
    if (first) {
      first.focus()
      return
    }
  }
  if (!targets.includes(current as HTMLElement)) {
    targets[0]?.focus()
    return
  }
  const origin = current!.getBoundingClientRect()
  let best: HTMLElement | undefined
  let score = Infinity
  for (const target of targets) {
    if (target === current) continue
    const box = target.getBoundingClientRect()
    const dx = box.x + box.width / 2 - origin.x - origin.width / 2
    const dy = box.y + box.height / 2 - origin.y - origin.height / 2
    const forward = dx * x + dy * y
    const across = Math.abs(dx * y - dy * x)
    if (forward <= 2) continue
    const distance = forward + across * 3
    if (distance < score) {
      score = distance
      best = target
    }
  }
  best?.focus()
}
