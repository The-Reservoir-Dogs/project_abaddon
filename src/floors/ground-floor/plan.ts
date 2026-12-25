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
      height: 288,
      color: steel,
      accent: white,
    },
    {
      label: '02 / Med Bay',
      x: 320,
      y: 0,
      width: 384,
      height: 288,
      color: 0x3b4a55,
      accent: cyan,
    },
    {
      label: '03 / Tank Store',
      x: 704,
      y: 0,
      width: 320,
      height: 288,
      color: 0x2c3138,
      accent: red,
    },
    {
      label: '04 / Cryo Vault',
      x: 1024,
      y: 0,
      width: 256,
      height: 288,
      color: 0x2f4f58,
      accent: cyan,
    },
    {
      label: '05 / Service Corridor',
      x: 480,
      y: 288,
      width: 640,
      height: 160,
      color: 0x3c4852,
      accent: white,
    },
    {
      label: '06 / Operations',
      x: 0,
      y: 288,
      width: 480,
      height: 640,
      color: pale,
      accent: cyan,
    },
    {
      label: '07 / Relay Room',
      x: 480,
      y: 448,
      width: 640,
      height: 224,
      color: steel,
      accent: red,
    },
    {
      label: '08 / Generator Hall',
      x: 1120,
      y: 288,
      width: 416,
      height: 640,
      color: 0x1f2328,
      accent: white,
    },
    {
      label: '09 / Sentinel Control',
      x: 480,
      y: 672,
      width: 640,
      height: 608,
      color: 0x4d373e,
      accent: amber,
    },
  ],
  bulkheads: [
    { axis: 'x', x: 0, y: 0, end: 1280 },
    { axis: 'x', x: 0, y: 288, end: 1536, openings: [160, 512, 864, 1152] },
    { axis: 'x', x: 480, y: 448, end: 1120, openings: [800] },
    { axis: 'x', x: 480, y: 672, end: 1120, openings: [800] },
    { axis: 'x', x: 0, y: 928, end: 480 },
    { axis: 'x', x: 1120, y: 928, end: 1536 },
    { axis: 'x', x: 480, y: 1280, end: 1120 },
    { axis: 'y', x: 0, y: 0, end: 928 },
    { axis: 'y', x: 320, y: 0, end: 288 },
    { axis: 'y', x: 704, y: 0, end: 288 },
    { axis: 'y', x: 1024, y: 0, end: 288 },
    { axis: 'y', x: 1280, y: 0, end: 288 },
    { axis: 'y', x: 480, y: 288, end: 1280, openings: [368, 560] },
    { axis: 'y', x: 1120, y: 288, end: 1280, openings: [368, 560, 800] },
    { axis: 'y', x: 1536, y: 288, end: 928 },
  ],
}
