import type { FloorPlan } from '../../engine/floor-plan.ts'

const steel = 0x344453
const pale = 0x8a98a6
const cyan = 0x63dce2
const white = 0xeaf6ff
const red = 0xff3a4a
const amber = 0xffb347

export const groundPlan: FloorPlan = {
  rooms: [
    {
      label: '01 / Crew Quarters',
      x: 0,
      y: 0,
      width: 480,
      height: 336,
      color: steel,
      accent: white,
    },
    {
      label: '02 / Med Bay',
      x: 480,
      y: 0,
      width: 336,
      height: 336,
      color: 0x3b4a55,
      accent: cyan,
    },
    {
      label: '03 / Tank Store',
      x: 816,
      y: 160,
      width: 264,
      height: 336,
      color: 0x2c3138,
      accent: red,
    },
    {
      label: '04 / Cryo Vault',
      x: 1080,
      y: 160,
      width: 352,
      height: 336,
      color: 0x2f4f58,
      accent: cyan,
    },
    {
      label: '05 / Service Corridor',
      x: 480,
      y: 336,
      width: 464,
      height: 160,
      color: 0x3c4852,
      accent: white,
    },
    {
      label: '06 / Operations',
      hint: 'Crew Quarters exit: look for the lit doorway by the Intake Desk.',
      x: 0,
      y: 336,
      width: 480,
      height: 480,
      color: pale,
      accent: cyan,
    },
    {
      label: '07 / Relay Room',
      x: 480,
      y: 496,
      width: 464,
      height: 320,
      color: steel,
      accent: red,
    },
    {
      label: '08 / Generator Hall',
      x: 944,
      y: 496,
      width: 496,
      height: 480,
      color: 0x1f2328,
      accent: white,
    },
    {
      label: '09 / Sentinel Control',
      x: 464,
      y: 816,
      width: 480,
      height: 320,
      color: 0x4d373e,
      accent: amber,
    },
  ],
  bulkheads: [],
  shell: {
    asset: 'ground-floor-shell',
    deckY: 6.34,
    // Bridge the missing exterior wall between the Med Bay and Cryo columns.
    infillWalls: [{ x: 808, y: 160, width: 408, height: 16 }],
    doors: [
      { x: 112, y: 304, width: 96, height: 48, axis: 'x' },
      { x: 464, y: 192, width: 48, height: 80, axis: 'y' },
      { x: 784, y: 368, width: 56, height: 64, axis: 'y' },
      { x: 680, y: 472, width: 80, height: 32, axis: 'x' },
      { x: 784, y: 544, width: 48, height: 64, axis: 'y' },
      { x: 912, y: 544, width: 64, height: 64, axis: 'y' },
      { x: 920, y: 736, width: 64, height: 64, axis: 'y' },
      { x: 1040, y: 640, width: 64, height: 56, axis: 'x' },
      { x: 1216, y: 800, width: 64, height: 64, axis: 'y' },
      { x: 688, y: 864, width: 40, height: 48, axis: 'x' },
    ],
  },
}
