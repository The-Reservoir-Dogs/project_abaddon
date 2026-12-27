const black = '#000'
const white = '#fff'
const cyan = '#5ef6ff'
const red = '#ff3a32'

function body(wide) {
  const w = 1.12 * wide
  return `M-.19.3C-.19.6-.2.72-.32.79-.6.92-${w - 0.12} .9-${w} 1.25-${w + 0.16} 1.9-${w + 0.2} 3-${w + 0.22} 9L${w + 0.22} 9C${w + 0.2} 3 ${w + 0.16} 1.9 ${w} 1.25 ${w - 0.12} .9.6.92.32.79.2.72.19.6.19.3Z`
}

function shape(c, path, fill, line, width = 0.035) {
  const p = path instanceof Path2D ? path : new Path2D(path)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (line) {
    c.strokeStyle = line
    c.lineWidth = width
    c.stroke(p)
  }
}

function smoothPath(trace) {
  const points = trace.split(' ').map((point) => point.split(',').map(Number))
  const path = new Path2D()
  path.moveTo(...points[0])
  points.forEach(([x, y], index) => {
    const [nextX, nextY] = points[index + 1] ?? points[0]
    path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2)
  })
  return path
}

function chip(c, x, y, size, first, second = first) {
  shape(
    c,
    `M${x - size} ${y - size}h${size * 2}v${size * 2}h${-size * 2}Z`,
    black,
    white,
    size * 0.22,
  )
  const s = size * 0.5
  shape(c, `M${x - s} ${y - s}h${s}v${s * 2}h${-s}Z`, first)
  shape(c, `M${x} ${y - s}h${s}v${s * 2}h${-s}Z`, second)
}

function bothSides(c, draw) {
  for (const side of [1, -1]) {
    c.save()
    c.scale(side, 1)
    draw(side === 1 ? cyan : red)
    c.restore()
  }
}

function behind(c) {
  shape(c, body(1), black, white, 0.028)
  bothSides(c, (lit) => {
    shape(
      c,
      'M-.42.84C-.78.93-1.02 1-1.12 1.27-1.22 1.6-1.27 2-1.3 2.6L-1.2 2.6C-1.17 2-1.12 1.62-1 1.36-.9 1.12-.68 1-.42.84Z',
      white,
    )
    shape(
      c,
      'M-.25.7C-.37.76-.42.84-.4.98L0 1.14V1.02C-.12 1-.22.88-.25.7Z',
      black,
      white,
      0.022,
    )
    shape(
      c,
      'M-.36 1.06C-.62 1.2-.76 1.5-.8 2.6M-.3 1.36H-.12V1.5H-.3Z',
      null,
      white,
      0.014,
    )
    shape(
      c,
      'M-.37-.04C-.5-.14-.53.06-.47.17-.44.25-.38.26-.36.2Z',
      white,
      black,
      0.02,
    )
    shape(c, 'M-.4.02C-.47-.02-.46.1-.41.14', null, black, 0.02)
    shape(
      c,
      'M-.05.46V.58L-.09.64V.92M-.11.45V.56L-.15.62V.78',
      null,
      lit,
      0.013,
    )
  })
  shape(
    c,
    'M0 .46V1M-.03.56H.03M-.03.64H.03M-.03.72H.03M-.03.8H.03M-.03.88H.03',
    null,
    white,
    0.014,
  )
  shape(
    c,
    'M0-.64C-.27-.64-.44-.46-.43-.18-.42.06-.36.24-.25.4-.12.5.12.5.25.4.36.24.42.06.43-.18.44-.46.27-.64 0-.64Z',
    black,
    white,
    0.024,
  )
  bothSides(c, (lit) => {
    shape(
      c,
      'M-.02-.53C-.22-.54-.36-.4-.36-.2-.36-.04-.28.08-.16.1-.08.12-.02.08-.02.02Z',
      black,
      white,
      0.016,
    )
    shape(
      c,
      'M-.03-.44C-.1-.48-.13-.42-.09-.38S-.12-.3-.04-.31M-.15-.5C-.2-.46-.13-.42-.18-.37S-.27-.4-.27-.44M-.35-.26C-.29-.32-.26-.26-.29-.22S-.26-.14-.34-.12M-.03-.2C-.09-.24-.14-.18-.09-.14S-.1-.04-.03-.06M-.28-.02C-.24-.08-.18-.04-.2.01S-.14.06-.12.02',
      null,
      white,
      0.012,
    )
    shape(
      c,
      'M-.05-.26H-.13L-.17-.3H-.23M-.05-.12H-.15L-.21-.18H-.25M-.13-.26V-.35M-.15-.12V-.04',
      null,
      lit,
      0.014,
    )
    for (const [x, y] of [
      [-0.23, -0.3],
      [-0.25, -0.18],
      [-0.13, -0.35],
      [-0.15, -0.04],
    ])
      shape(c, `M${x - 0.014} ${y - 0.014}h.028v.028h-.028Z`, lit)
    shape(
      c,
      'M-.02.1C-.1.13-.2.08-.29.1-.33.2-.26.33-.14.34-.07.34-.02.3-.02.24ZM-.07.12Q-.09.22-.06.31M-.13.12Q-.17.22-.13.33M-.19.1Q-.25.2-.2.31',
      null,
      lit,
      0.013,
    )
    shape(c, 'M-.39-.2C-.39-.4-.28-.55-.12-.59-.26-.51-.35-.38-.39-.2Z', white)
  })
  chip(c, 0, -0.19, 0.075, cyan, red)
}

function desk(c, { frame }) {
  shape(c, 'M-10 470L190 372H1310L1510 470V650H-10Z', '#04080e', white, 3)
  shape(c, 'M-10 496L196 392H1304L1510 496', null, '#ffffff60', 2)
  shape(
    c,
    'M700 300H800V372H700ZM270 300L320 304V380H270ZM1230 300L1180 304V380H1230Z',
    black,
    white,
    3,
  )
  bothSidesOf(c, 750, () => {
    shape(c, 'M130 66L446 92V292L130 322Z', '#06202a', white, 5)
  })
  for (const x of [160, 1090])
    for (let row = 0; row < 8; row++) {
      const y = 108 + row * 24
      const length = 60 + ((row * 67 + x) % 140)
      shape(c, `M${x} ${y}h${length}`, null, row === 5 ? red : cyan, 5)
      shape(c, `M${x + 225} ${y}h20`, null, '#ffffff90', 5)
    }
  shape(c, 'M476 40H1024V300H476Z', '#07303a', white, 6)
  shape(c, 'M476 66H1024', null, white, 3)
  for (let row = 0; row < 6; row++)
    bothSidesOf(c, 750, () =>
      shape(
        c,
        `M504 ${100 + row * 30}h${36 + ((row * 41) % 70)}`,
        null,
        '#5ef6ff80',
        5,
      ),
    )
  const lift = frame % 3
  shape(c, `M672 ${88 - lift}h156v96h-156Z`, black, cyan, 6)
  shape(c, `M672 ${88 - lift}l78 56 78-56`, null, cyan, 6)
  shape(c, `M836 ${70 - lift}a17 17 0 1 0 .1 0Z`, red, white, 4)
}

function bothSidesOf(c, middle, draw) {
  draw()
  c.save()
  c.translate(middle * 2, 0)
  c.scale(-1, 1)
  draw()
  c.restore()
}

function hooded(c) {
  shape(
    c,
    'M58-316C92-286 110-236 106-184 104-152 98-128 110-108 156-92 214-80 246-42 272-8 280 60 288 130 294 190 298 240 292 288L244 294C242 240 230 176 212 112L204 110C194 180 204 270 230 440H-230C-204 270-194 180-204 110L-212 112C-230 176-242 240-244 294L-292 288C-298 240-294 190-288 130-280 60-272-8-246-42-214-80-156-90-104-102-86-108-80-122-90-136-116-164-116-214-92-250-60-296 6-292 58-316Z',
    black,
  )
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    shape(
      c,
      'M250 286H286C296 306 294 334 284 352 276 366 256 366 252 350L250 328C244 338 236 340 236 330 238 314 246 304 250 286Z',
      black,
    )
    c.restore()
  }
}

const photo = new Image()
photo.src = new URL('../../assets/cutscenes/crowd.png', import.meta.url).href
await photo.decode()

function pixels(canvas, edit) {
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const image = c.getImageData(0, 0, canvas.width, canvas.height)
  edit(image.data)
  c.putImageData(image, 0, 0)
  return canvas
}

function paint(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), {
    width,
    height,
  })
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.imageSmoothingQuality = 'high'
  draw(c)
  return canvas
}

function ink(blur) {
  const side = photo.width * 4
  return paint(side, side, (c) => {
    c.filter = `grayscale(1) blur(${blur}px)`
    c.drawImage(photo, 0, 0, side, side)
  })
}
const surroundings = ink(60)
  .getContext('2d')
  .getImageData(0, 0, 2048, 2048).data
const inked = pixels(ink(2.4), (data) => {
  for (let at = 0; at < data.length; at += 4) {
    const contrast = (data[at] - surroundings[at]) / 255
    data.fill(255 / (1 + Math.exp(-170 * (contrast - 0.02))), at, at + 3)
  }
})

const outlines = {
  back: '0,108 14,115 18,165 60,200 85,215 88,185 100,162 130,158 148,175 150,205 195,225 235,280 245,320 265,300 268,275 290,266 314,278 316,315 332,325 365,290 362,245 375,230 400,230 411,245 408,290 440,295 470,245 463,225 466,195 490,183 515,192 518,225 512,238 560,265 570,290 600,300 635,262 675,235 668,190 680,175 705,172 718,185 716,235 740,200 770,185 763,150 775,128 800,125 817,138 815,185 845,210 850,243 862,255 860,295 880,312 890,260 900,215 950,190 955,150 975,136 1000,142 1003,185 990,205 1005,222 1024,222',
  middle:
    '0,283 25,285 37,310 36,345 80,365 100,370 130,372 135,400 132,415 170,435 190,455 205,425 235,405 228,365 240,350 268,350 276,370 272,408 300,425 306,448 330,448 345,465 352,420 370,402 395,408 405,440 408,465 440,485 480,465 484,440 474,430 482,408 500,402 520,408 526,430 518,440 520,465 545,485 558,470 560,450 585,445 605,455 608,490 640,520 660,515 685,500 675,460 685,440 710,438 720,450 718,490 745,500 760,480 785,465 780,425 795,405 820,406 830,420 828,465 870,485 885,520 900,500 925,470 962,455 960,410 975,393 1000,393 1013,410 1008,450 1024,465',
  front:
    '0,815 12,820 15,855 50,885 75,960 90,950 88,915 105,903 135,905 146,925 145,950 180,965 200,940 225,890 245,880 220,840 232,815 255,810 275,820 277,865 315,885 320,805 360,785 345,750 355,728 375,722 395,735 398,780 425,795 435,840 455,830 450,785 465,765 490,763 505,775 503,820 530,835 545,870 550,810 600,780 575,760 580,725 605,708 630,710 645,735 640,775 675,800 690,860 735,845 710,805 715,780 745,770 775,780 785,810 775,840 810,860 805,840 808,810 830,799 860,803 872,840 865,870 850,885 875,910 880,800 915,790 903,750 915,728 940,724 965,740 965,775 950,795 985,810 995,830 1000,815 1024,812',
}

function mass(c, { from, width, outline, flip }) {
  const scale = width / photo.width
  c.save()
  if (flip) c.transform(-1, 0, 0, 1, width, 0)
  c.scale(scale, scale)
  c.translate(0, -from)
  if (outline) {
    const points = outlines[outline]
      .split(' ')
      .map((point) => point.split(',').map((value) => value / 2))
    const edge = new Path2D()
    edge.moveTo(-9, points[0][1])
    points.forEach(([x, y], index) => {
      const [nextX, nextY] = points[index + 1] ?? [photo.width + 9, y]
      edge.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2)
    })
    const area = new Path2D(edge)
    area.lineTo(photo.width + 9, photo.height)
    area.lineTo(-9, photo.height)
    shape(c, area, black)
    c.save()
    c.clip(area)
    c.drawImage(inked, 0, 0, photo.width, photo.height)
    c.restore()
    shape(c, edge, null, white, 0.7)
  } else c.drawImage(inked, 0, 0, photo.width, photo.height)
  c.restore()
}

const headOutline =
  '195,240 240,165 320,100 420,70 520,62 620,72 720,110 800,180 850,260 868,340 862,430 840,520 800,590 778,650 772,740 790,830 840,910 940,1040 240,1040 330,990 445,972 448,940 425,880 320,905 270,895 235,860 230,810 215,790 205,765 210,745 193,720 200,700 197,675 160,655 146,630 160,595 185,545 178,490 172,460 160,430 165,380 170,310'

const brainOutline =
  '262,330 264,270 292,195 370,130 510,92 640,102 765,170 825,290 832,420 790,515 752,520 745,455 700,432 645,462 625,530 500,478 455,400 380,392 285,372'

const portrait = new Image()
portrait.src = new URL(
  '../../assets/cutscenes/implant.png',
  import.meta.url,
).href
await portrait.decode()

function inkPortrait(failing) {
  const size = portrait.width * 2
  const blurred = (blur) =>
    paint(size, size, (c) => {
      c.filter = `blur(${blur}px)`
      c.drawImage(portrait, 0, 0, size, size)
    })
  const mask = paint(size, size, (c) => {
    c.scale(2, 2)
    c.filter = 'blur(5px)'
    shape(c, smoothPath(brainOutline), white)
  })
    .getContext('2d')
    .getImageData(0, 0, size, size).data
  const around = blurred(50)
    .getContext('2d')
    .getImageData(0, 0, size, size).data
  const light = (data, at) =>
    (data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11) / 255
  const step = (value) => 1 / (1 + Math.exp(-60 * value))
  return pixels(blurred(1.6), (data) => {
    for (let at = 0; at < data.length; at += 4) {
      const x = ((at / 4) % size) / 2
      const [r, g, b] = [data[at], data[at + 1], data[at + 2]].map(
        (v) => v / 255,
      )
      const brain = mask[at + 3] / 255
      const tone = light(data, at)
      const local = tone - light(around, at)
      const cool = brain * step(Math.min(g, b) - r - 0.12)
      const warm = brain * step(r - g - 0.27) * (1 - cool)
      const skin =
        step(local - 0.1) * brain +
        step(local * 1.6 + tone - 0.56) * (1 - brain)
      const white = skin * (1 - cool) * (1 - warm)
      const lit = failing && x > 552 ? [255, 58, 50] : [94, 246, 255]
      const glow = [255, 58, 90]
      for (let c = 0; c < 3; c++)
        data[at + c] = white * 255 + cool * lit[c] + warm * glow[c]
    }
  })
}

const implanted = { working: inkPortrait(false), failing: inkPortrait(true) }

function implant(c, { state }) {
  const outline = smoothPath(headOutline)
  outline.closePath()
  shape(c, outline, black)
  c.save()
  c.clip(outline)
  c.drawImage(implanted[state], 0, 0, portrait.width, portrait.height)
  c.restore()
  const second = state === 'failing' ? red : cyan
  shape(c, 'M498 231h112v112h-112Z', black)
  shape(c, 'M508 333V241H554M508 333H554', null, cyan, 6)
  shape(c, 'M554 241H600V333H554', null, second, 6)
  shape(c, 'M528 261H552V313H528Z', cyan)
  shape(c, 'M556 261H580V313H556Z', second)
  shape(c, outline, null, white, 5)
}

const figures = { mass, implant, desk, behind, hooded }

export function drawPeople(context, frame, people) {
  context.lineCap = context.lineJoin = 'round'
  people.forEach((who, index) => {
    const { x = 0, y, scale = 1, streams, figure } = who
    context.strokeStyle = '#ffffffb0'
    for (let line = 0; streams && line < 18; line++) {
      const [fromX, fromY] = streams
      const end = 40 + line * 26
      context.lineWidth = 1 + (line % 3) * 0.6
      context.beginPath()
      context.moveTo(fromX, fromY)
      context.lineTo(
        fromX + 280 + ((line * 47) % 90),
        end + (fromY - end) * 0.35,
      )
      context.lineTo(fromX + 420 + ((line * 31) % 90), end)
      context.lineTo(1500, end)
      context.stroke()
    }
    context.save()
    context.translate(
      x + Math.sin(index * 5 + frame * 2.1) * 1.1,
      y + Math.cos(index * 3 + frame * 2.1) * 1.1,
    )
    context.scale(scale, scale)
    figures[figure](context, { ...who, frame })
    context.restore()
  })
}

export const crowd = (...groups) =>
  groups.map((group, index) => ({
    figure: 'mass',
    front: index > 0,
    ...group,
  }))

export const connected = () => [
  {
    figure: 'implant',
    x: 467,
    y: -14,
    scale: 0.64,
    state: 'working',
    streams: [800, 230],
  },
]
export const partial = () => [
  { figure: 'implant', x: 20, y: -20, scale: 0.92, state: 'failing' },
]
export const shadow = () => [{ figure: 'hooded', x: 600, y: 385 }]
export const watcher = () => [
  { figure: 'desk', y: 0 },
  { figure: 'behind', x: 750, y: 345, scale: 230 },
]
