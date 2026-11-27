import { loadFloorSnapshot } from './db/floor-client.ts'
import { createCanvas } from './engine/canvas.ts'
import './ui/game.css'

const canvas = document.querySelector<HTMLCanvasElement>('#world')
const status = document.querySelector('#status')
if (!canvas || !status) throw new Error('Missing game shell')

try {
  const engine = createCanvas(canvas)
  if (import.meta.hot) import.meta.hot.dispose(engine.destroy)
  const [, objects] = await Promise.all([engine.ready, loadFloorSnapshot('default', 'engine-preview')])
  engine.apply(objects)
  status.textContent = 'Engine ready. No campaign floor loaded.'
} catch (error) {
  console.error(error)
  status.textContent = 'Engine could not start. Check browser storage and reload.'
}
