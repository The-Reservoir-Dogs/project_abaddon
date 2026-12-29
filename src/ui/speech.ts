const charactersPerSecond = 45

export function createSpeech(lines: HTMLElement, call: HTMLElement) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const highlights = globalThis.CSS?.highlights
  const subtitle = lines.parentElement!
  let startedAt = 0
  let speaking = false

  function finish() {
    const interrupted = speaking
    speaking = false
    highlights?.delete('unspoken')
    subtitle.style.removeProperty('--spoken-width')
    subtitle.style.removeProperty('--spoken-height')
    call.dataset.speaking = 'false'
    return interrupted
  }

  function update() {
    const text = lines.firstChild
    if (!speaking || !(text instanceof Text)) return false
    const spoken = Math.floor(
      ((performance.now() - startedAt) / 1000) * charactersPerSecond,
    )
    if (spoken >= text.length) {
      finish()
      return false
    }
    const revealed = new Range()
    revealed.setStart(text, 0)
    revealed.setEnd(text, Math.max(spoken, 1))
    const box = subtitle.getBoundingClientRect()
    const { right, bottom } = revealed.getBoundingClientRect()
    const { paddingRight, paddingBottom } = getComputedStyle(subtitle)
    subtitle.style.setProperty(
      '--spoken-width',
      `${Math.min(right - box.left + parseFloat(paddingRight), box.width)}px`,
    )
    subtitle.style.setProperty(
      '--spoken-height',
      `${bottom - box.top + parseFloat(paddingBottom)}px`,
    )
    const unspoken = new Range()
    unspoken.setStart(text, spoken)
    unspoken.setEnd(text, text.length)
    highlights?.set('unspoken', new Highlight(unspoken))
    return true
  }

  return {
    say(line: string) {
      finish()
      lines.textContent = line
      call.hidden = !line
      speaking = Boolean(line) && !reducedMotion.matches
      startedAt = performance.now()
      call.dataset.speaking = String(speaking)
    },
    update,
    finish,
  }
}
