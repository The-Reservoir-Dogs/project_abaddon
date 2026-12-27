import './cutscene.css'

export type Cutscene = {
  id: string
  art: string
  title: string
  kicker: string
  skyline: string[]
  traffic: string
  prologue: string[]
  chapters: {
    heading: string
    tone: 'neon' | 'violet' | 'red' | 'cyan'
    drift: string[]
    panels: {
      art: string
      size: [number, number]
      tilt: number
      impact?: boolean
      crowd?: boolean
      captions: { text: string; speaker?: string }[]
    }[]
  }[]
  action: string
}

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
) {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children)
  return node
}

export function createCutscene(dialog: HTMLDialogElement, content: Cutscene) {
  const base = `${import.meta.env.BASE_URL}assets/cutscenes/${content.art}/`
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let scroller: HTMLElement | undefined
  let observer: IntersectionObserver | undefined

  function image(className: string, name: string, depth?: number) {
    const node = make('div', className)
    node.style.backgroundImage = `url("${base}${name}.webp")`
    if (depth !== undefined) node.style.setProperty('--z', String(depth))
    return node
  }

  function smoke(style: Record<string, string>) {
    const node = make('div', 'cutscene-smoke')
    node.style.setProperty('--tile', `url("${base}smoke.webp")`)
    for (const [name, value] of Object.entries(style))
      node.style.setProperty(`--${name}`, value)
    return node
  }

  function layer(shift: number, ...children: Node[]) {
    const node = make('div', 'cutscene-layer', ...children)
    node.style.setProperty('--shift', `${shift}%`)
    node.style.setProperty('--bleed', `${-Math.abs(shift) * 1.4 - 1}%`)
    return node
  }

  function trackScroll(area: HTMLElement) {
    const panels = [...area.querySelectorAll<HTMLElement>('.cutscene-panel')]
    let queued = false
    const update = () => {
      queued = false
      const half = area.clientHeight / 2
      const offsets = panels.map((node) => {
        const { top, height } = node.getBoundingClientRect()
        return (half - top - height / 2) / (half + height / 2)
      })
      panels.forEach((node, index) => {
        const offset = Math.max(-1, Math.min(1, offsets[index]))
        node.style.setProperty('--scroll', offset.toFixed(4))
      })
    }
    area.onscroll = () => {
      if (!queued) requestAnimationFrame(update)
      queued = true
    }
  }

  function panel(item: Cutscene['chapters'][number]['panels'][number]) {
    const frame = make(
      'div',
      'cutscene-frame',
      layer(7, image('cutscene-back', `${item.art}-back`)),
      layer(4, smoke({ low: '10%', tall: '75%', thick: '0.4', pace: '70s' })),
      layer(1, image('cutscene-cast', `${item.art}-cast`)),
      ...(item.crowd
        ? [
            layer(-2, smoke({ tall: '50%', thick: '0.35', pace: '45s' })),
            layer(-6, image('cutscene-cast', `${item.art}-front`)),
          ]
        : []),
      layer(-9, smoke({ tall: '45%', thick: '0.5', pace: '30s' })),
      make('div', 'cutscene-embers'),
    )
    const figure = make(
      'div',
      'cutscene-panel',
      make('div', 'cutscene-sway', make('div', 'cutscene-shake', frame)),
      ...item.captions.map(({ text, speaker }) =>
        make(
          'p',
          speaker ? 'cutscene-caption cutscene-speech' : 'cutscene-caption',
          ...(speaker ? [make('strong', '', speaker)] : []),
          text,
        ),
      ),
    )
    const [width, height] = item.size
    figure.style.setProperty('--ratio', String(width / height))
    figure.style.setProperty('--tilt', `${item.tilt}deg`)
    figure.dataset.impact = String(Boolean(item.impact))
    return figure
  }

  function build() {
    const title = make('h2', '', content.title)
    title.id = 'cutscene-title'
    const landing = make(
      'section',
      'cutscene-landing',
      make('div', 'cutscene-moon'),
      ...content.skyline.flatMap((name, index) => [
        image('cutscene-skyline', name, [-10, -4, 2][index]),
        smoke({
          z: String([-7, -1, 2.5][index]),
          low: ['12%', '0%', '-22%'][index],
          thick: ['0.5', '0.4', '0.45'][index],
          pace: ['140s', '90s', '55s'][index],
        }),
      ]),
      image('cutscene-traffic', content.traffic, -2),
      image('cutscene-traffic', content.traffic, -6),
      make('div', 'cutscene-rain'),
      make(
        'div',
        'cutscene-title',
        make('p', '', content.kicker),
        title,
        make('span', '', 'Scroll to descend ↓'),
      ),
    )
    landing.dataset.tone = 'night'
    const prologue = make(
      'section',
      'cutscene-prologue',
      ...content.prologue.map((text) => make('p', '', text)),
    )
    prologue.dataset.tone = 'night'
    const chapters = content.chapters.map((chapter) => {
      const section = make(
        'section',
        'cutscene-chapter',
        make('h3', '', chapter.heading),
        ...chapter.drift.map((name, index) =>
          image('cutscene-drift', name, index ? 3 : -3),
        ),
        smoke({
          z: '-4',
          low: '45%',
          tall: '90dvh',
          thick: '0.16',
          pace: '110s',
        }),
        ...chapter.panels.map(panel),
        smoke({
          z: '1.5',
          low: '-30dvh',
          tall: '70dvh',
          thick: '0.22',
          pace: '50s',
        }),
      )
      section.dataset.tone = chapter.tone
      return section
    })
    const begin = make('button', 'cutscene-begin', content.action)
    begin.type = 'button'
    begin.onclick = () => dialog.close()
    chapters.at(-1)?.append(begin)
    const skip = make('button', 'cutscene-skip', 'Skip')
    skip.type = 'button'
    skip.onclick = () => dialog.close()
    const area = make('div', 'cutscene-scroll', landing, prologue, ...chapters)
    area.tabIndex = 0
    area.autofocus = true
    area.setAttribute('role', 'region')
    area.setAttribute('aria-label', 'Story')
    dialog.dataset.tone = 'night'
    dialog.replaceChildren(area, skip)
    observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!(target instanceof HTMLElement)) continue
          if (target.dataset.tone) {
            if (isIntersecting) dialog.dataset.tone = target.dataset.tone
          } else {
            target.dataset.active = String(isIntersecting)
            if (isIntersecting) target.dataset.seen = 'true'
          }
        }
      },
      { root: area, rootMargin: '-45% 0px -45% 0px' },
    )
    for (const node of area.querySelectorAll('section, .cutscene-panel'))
      observer.observe(node)
    trackScroll(area)
    return area
  }

  return {
    isOpen: () => dialog.open,
    play(finished: () => void) {
      scroller = build()
      dialog.onclose = () => {
        observer?.disconnect()
        scroller = undefined
        dialog.replaceChildren()
        finished()
      }
      dialog.showModal()
    },
    close: () => dialog.close(),
    scroll(amount: number) {
      if (amount) scroller?.scrollBy(0, amount * innerHeight * 0.02)
    },
    advance() {
      if (!scroller) return
      const { scrollTop, clientHeight, scrollHeight } = scroller
      if (scrollTop + clientHeight >= scrollHeight - 4) dialog.close()
      else
        scroller.scrollBy({
          top: clientHeight * 0.75,
          behavior: reducedMotion.matches ? 'auto' : 'smooth',
        })
    },
  }
}
