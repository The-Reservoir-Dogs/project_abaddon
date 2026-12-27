import type {
  Tutorial,
  TutorialState,
} from '../floors/ground-floor/tutorials.ts'
import type { promptLabels } from '../engine/gamepad.ts'
import { element } from './overlays.ts'

type Labels = ReturnType<typeof promptLabels>

const gap = 14

export function showPrompts(labels: Labels) {
  for (const node of document.querySelectorAll<HTMLElement>('[data-prompt]'))
    node.textContent = labels[node.dataset.prompt as keyof Labels]
}

export function createTutorial(
  dialog: HTMLDialogElement,
  find: (state: TutorialState) => Tutorial | undefined,
  labels: () => Labels,
  finished: (id?: string) => void,
) {
  const ring = element('tutorial-ring')
  const card = element('tutorial-card')
  const count = element('tutorial-count')
  const title = element('tutorial-title')
  const text = element('tutorial-text')
  const next = element<HTMLButtonElement>('tutorial-next')
  const nextLabel = element('tutorial-next-label')
  const skip = element<HTMLButtonElement>('tutorial-skip')
  let active: Tutorial | undefined
  let index = 0

  function render({ steps, until }: Tutorial) {
    const step = steps[index]
    title.textContent = step.title
    text.replaceChildren(
      ...step.text.split(/\{(\w+)\}/).map((part, position) => {
        if (position % 2 === 0) return part
        const key = document.createElement('kbd')
        key.dataset.prompt = part
        return key
      }),
    )
    showPrompts(labels())
    count.textContent = steps.length > 1 ? `${index + 1} / ${steps.length}` : ''
    next.hidden = Boolean(until)
    nextLabel.textContent = index < steps.length - 1 ? 'Next' : 'Got it'
  }

  function place() {
    if (!active) return
    const box = element(active.steps[index].target)
    const target = box.getClientRects().length
      ? box.getBoundingClientRect()
      : new DOMRect(innerWidth / 2, innerHeight / 2, 0, 0)
    Object.assign(ring.style, {
      left: `${target.x}px`,
      top: `${target.y}px`,
      width: `${target.width}px`,
      height: `${target.height}px`,
    })
    const { offsetWidth: width, offsetHeight: height } = card
    const fit = (value: number, size: number, limit: number) =>
      Math.max(gap, Math.min(limit - size - gap, value))
    const x = fit(target.x + (target.width - width) / 2, width, innerWidth)
    const y = fit(target.y + (target.height - height) / 2, height, innerHeight)
    const spots = [
      [x, target.top - height - gap],
      [target.left - width - gap, y],
      [target.right + gap, y],
      [x, target.bottom + gap],
    ]
    const [left, top] = (target.width &&
      spots.find(
        ([left, top]) =>
          left >= 0 &&
          top >= 0 &&
          left + width <= innerWidth &&
          top + height <= innerHeight,
      )) || [x, y]
    card.style.left = `${left}px`
    card.style.top = `${top}px`
  }

  function hide() {
    active = undefined
    if (dialog.open) dialog.close()
  }

  function finish({ id }: Tutorial) {
    hide()
    finished(id)
  }

  function advance() {
    if (!active || active.until) return
    if (index < active.steps.length - 1) {
      index++
      render(active)
      place()
      return
    }
    finish(active)
  }

  next.onclick = advance
  skip.onclick = () => {
    hide()
    finished()
  }

  return {
    advance,
    cancel: hide,
    isOpen: () => Boolean(active && !active.until && dialog.open),
    update(state: TutorialState | undefined) {
      if (active && (!dialog.open || (state && active.until?.(state)))) {
        finish(active)
        return
      }
      if (state) {
        const wanted = find(state)
        if (wanted !== active) {
          hide()
          if (wanted) {
            active = wanted
            index = 0
            render(wanted)
            if (wanted.until) dialog.open = true
            else dialog.showModal()
          }
        }
      }
      place()
    },
  }
}
