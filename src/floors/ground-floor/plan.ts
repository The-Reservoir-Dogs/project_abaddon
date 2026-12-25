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
      width: 320,
      height: 320,
      color: steel,
      accent: white,
    },
    {
      label: '02 / Med Bay',
      x: 320,
      y: 0,
      width: 384,
      height: 320,
      color: 0x3b4a55,
      accent: cyan,
    },
    {
      label: '03 / Tank Store',
      x: 704,
      y: 0,
      width: 352,
      height: 320,
      color: 0x2c3138,
      accent: red,
    },
    {
      label: '04 / Cryo Vault',
      x: 1056,
      y: 0,
      width: 224,
      height: 320,
      color: 0x2f4f58,
      accent: cyan,
    },
    {
      label: '05 / Service Corridor',
      x: 480,
      y: 320,
      width: 1056,
      height: 240,
      color: 0x3c4852,
      accent: white,
    },
    {
      label: '06 / Operations',
      x: 0,
      y: 320,
      width: 480,
      height: 640,
      color: pale,
      accent: cyan,
    },
    {
      label: '07 / Relay Room',
      x: 480,
      y: 560,
      width: 576,
      height: 224,
      color: steel,
      accent: red,
    },
    {
      label: '08 / Generator Hall',
      x: 1056,
      y: 560,
      width: 480,
      height: 480,
      color: 0x1f2328,
      accent: white,
    },
    {
      label: '09 / Sentinel Control',
      x: 480,
      y: 784,
      width: 576,
      height: 576,
      color: 0x4d373e,
      accent: amber,
    },
  ],
  bulkheads: [
    { axis: 'x', x: 0, y: 0, end: 1280 },
    { axis: 'x', x: 0, y: 320, end: 1536, openings: [160, 560, 880, 1168] },
    { axis: 'x', x: 480, y: 560, end: 1536, openings: [768, 1296] },
    { axis: 'x', x: 480, y: 784, end: 1056, openings: [768] },
    { axis: 'x', x: 0, y: 960, end: 480 },
    { axis: 'x', x: 1056, y: 1040, end: 1536 },
    { axis: 'x', x: 480, y: 1360, end: 1056 },
    { axis: 'y', x: 0, y: 0, end: 960 },
    { axis: 'y', x: 320, y: 0, end: 320 },
    { axis: 'y', x: 704, y: 0, end: 320 },
    { axis: 'y', x: 1056, y: 0, end: 320 },
    { axis: 'y', x: 1280, y: 0, end: 320 },
    { axis: 'y', x: 480, y: 320, end: 1360, openings: [440, 660] },
    { axis: 'y', x: 1056, y: 560, end: 1360, openings: [672] },
    { axis: 'y', x: 1536, y: 320, end: 1040 },
  ],
}
