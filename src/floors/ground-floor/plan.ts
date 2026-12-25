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
      width: 512,
      height: 512,
      color: steel,
      accent: white,
    },
    {
      label: '02 / Med Bay',
      x: 512,
      y: 0,
      width: 576,
      height: 512,
      color: 0x3b4a55,
      accent: cyan,
    },
    {
      label: '03 / Tank Store',
      x: 1088,
      y: 0,
      width: 576,
      height: 512,
      color: 0x2c3138,
      accent: red,
    },
    {
      label: '04 / Cryo Vault',
      x: 1664,
      y: 0,
      width: 320,
      height: 512,
      color: 0x2f4f58,
      accent: cyan,
    },
    {
      label: '05 / Service Corridor',
      x: 768,
      y: 512,
      width: 1664,
      height: 256,
      color: 0x3c4852,
      accent: white,
    },
    {
      label: '06 / Operations',
      x: 0,
      y: 512,
      width: 768,
      height: 896,
      color: pale,
      accent: cyan,
    },
    {
      label: '07 / Relay Room',
      x: 768,
      y: 768,
      width: 896,
      height: 384,
      color: steel,
      accent: red,
    },
    {
      label: '08 / Generator Hall',
      x: 1664,
      y: 768,
      width: 768,
      height: 768,
      color: 0x1f2328,
      accent: white,
    },
    {
      label: '09 / Sentinel Control',
      x: 768,
      y: 1152,
      width: 896,
      height: 896,
      color: 0x4d373e,
      accent: amber,
    },
  ],
  bulkheads: [
    { axis: 'x', x: 0, y: 0, end: 1984 },
    { axis: 'x', x: 0, y: 512, end: 2432, openings: [384, 900, 1376, 1824] },
    { axis: 'x', x: 768, y: 768, end: 2432, openings: [1216, 2048] },
    { axis: 'x', x: 768, y: 1152, end: 1664, openings: [1216] },
    { axis: 'x', x: 0, y: 1408, end: 768 },
    { axis: 'x', x: 1664, y: 1536, end: 2432 },
    { axis: 'x', x: 768, y: 2048, end: 1664 },
    { axis: 'y', x: 0, y: 0, end: 1408 },
    { axis: 'y', x: 512, y: 0, end: 512, openings: [256] },
    { axis: 'y', x: 1088, y: 0, end: 512 },
    { axis: 'y', x: 1664, y: 0, end: 512 },
    { axis: 'y', x: 1984, y: 0, end: 512 },
    { axis: 'y', x: 768, y: 512, end: 2048, openings: [640, 1024] },
    { axis: 'y', x: 1664, y: 768, end: 2048, openings: [1344] },
    { axis: 'y', x: 2432, y: 512, end: 1536 },
  ],
}
