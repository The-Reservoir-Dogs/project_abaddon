const range = 450
const loudest = 0.04

export function createSiren() {
  let context: AudioContext | undefined
  let volume: GainNode | undefined
  const listeners = new AbortController()
  const resume = () => {
    if (context?.state === 'suspended') context.resume().catch(() => {})
  }
  for (const input of ['pointerdown', 'keydown'])
    window.addEventListener(input, resume, { signal: listeners.signal })
  return {
    update(distance: number) {
      const level =
        document.hidden || distance >= range
          ? 0
          : loudest * (1 - distance / range)
      if (!context) {
        if (!level || !navigator.userActivation?.hasBeenActive) return
        context = new AudioContext()
        volume = context.createGain()
        volume.gain.value = 0
        const tone = context.createOscillator()
        const sweep = context.createOscillator()
        const depth = context.createGain()
        tone.frequency.value = 640
        sweep.frequency.value = 0.8
        depth.gain.value = 160
        sweep.connect(depth).connect(tone.frequency)
        tone.connect(volume).connect(context.destination)
        tone.start()
        sweep.start()
      }
      volume?.gain.setTargetAtTime(level, context.currentTime, 0.1)
    },
    destroy() {
      listeners.abort()
      void context?.close()
    },
  }
}
