import { oval, polygon, round, stroke } from './canvas-shapes.js'
import { planHeight, planWidth } from './fleet.js'

const steel = '#9ebac5'
const edge = '#cbdde3'
const shadow = '#324c61'
const profiles = {
  ulsan: { bow: 69, stern: 505, roof: 94, upper: 144, lower: 258 },
  opv: { bow: 82, stern: 493, roof: 95, upper: 145, lower: 249 },
  frigate: { bow: 62, stern: 510, roof: 91, upper: 153, lower: 263 },
  destroyer: { bow: 37, stern: 529, roof: 78, upper: 152, lower: 284 },
}

function shell(ctx, ship) {
  const { bow, stern } = profiles[ship.id]
  const side = ctx.createLinearGradient(0, 147, 0, 208)
  side.addColorStop(0, steel)
  side.addColorStop(.26, ship.hullColor)
  side.addColorStop(1, '#1c3650')
  polygon(ctx, [[bow, 145], [bow + 96, 151], [stern, 151], [stern - 11, 193], [stern - 52, 205], [bow + 53, 205], [bow + 27, 183]], side)
  polygon(ctx, [[bow + 1, 146], [bow + 97, 151], [stern, 151], [stern - 3, 158], [bow + 12, 158]], edge)
  polygon(ctx, [[bow + 43, 194], [stern - 15, 193], [stern - 52, 205], [bow + 53, 205]], '#ae6c59')
  stroke(ctx, [[bow + 21, 171], [bow + 67, 175], [stern - 21, 175]], '#b3cbd387', 2)
  for (let x = bow + 46; x < stern - 45; x += 25) round(ctx, x, 163, 10, 3, 1.5, '#192d42')
  oval(ctx, bow + 46, 181, 4, 4, '#183348')
  oval(ctx, bow + 46, 181, 1.8, 1.8, edge)
}

function bulkheads(ctx, ship) {
  round(ctx, 194, 169, 184, 29, 4, '#0e2940')
  stroke(ctx, [[201, 173], [371, 173]], ship.tint, 1.5)
  stroke(ctx, [[201, 194], [371, 194]], '#86adbc', 1.4)
  for (const x of [212, 260, 308, 356]) {
    polygon(ctx, [[x, 170], [x + 9, 172], [x + 9, 194], [x, 196]], steel)
    stroke(ctx, [[x + 1, 173], [x + 1, 193]], edge, 2)
  }
}

function drive(ctx) {
  stroke(ctx, [[415, 195], [448, 209], [466, 209]], shadow, 9)
  stroke(ctx, [[415, 193], [448, 207], [466, 207]], steel, 3.7)
  oval(ctx, 458, 206, 5, 10, '#d29763')
  oval(ctx, 469, 216, 5, 9, '#a97345')
  oval(ctx, 463, 209, 6, 4, '#ffe0a1')
}

function bridge(ctx, ship) {
  const { roof, upper, lower } = profiles[ship.id]
  polygon(ctx, [[upper - 16, 150], [upper - 5, roof + 24], [upper + 13, roof], [lower - 33, roof], [lower + 1, 116], [lower + 8, 152]], shadow)
  polygon(ctx, [[upper - 5, roof + 24], [upper + 13, roof], [lower - 33, roof], [lower - 14, roof + 21], [lower + 1, 116], [lower - 5, 135], [upper - 12, 137]], steel)
  polygon(ctx, [[upper + 11, roof + 7], [lower - 35, roof + 7], [lower - 26, roof + 18], [upper + 1, roof + 18]], '#193347')
  for (let x = upper + 19; x < lower - 33; x += 10) stroke(ctx, [[x, roof + 8], [x, roof + 18]], '#568b9d', 2)
  stroke(ctx, [[upper - 10, 140], [lower - 5, 140]], '#87a3b7', 2)
  stroke(ctx, [[upper + 13, roof], [lower - 33, roof]], edge, 2)
}

function exhaust(ctx) {
  polygon(ctx, [[288, 152], [298, 113], [328, 113], [335, 152]], shadow)
  polygon(ctx, [[296, 146], [302, 116], [324, 116], [330, 146]], steel)
  polygon(ctx, [[295, 112], [329, 112], [331, 119], [294, 119]], '#20374a')
  stroke(ctx, [[304, 126], [324, 126]], edge, 2)
}

function aft(ctx, ship) {
  if (ship.id === 'opv') {
    round(ctx, 374, 143, 105, 9, 3, shadow)
    polygon(ctx, [[385, 134], [455, 134], [470, 137], [459, 145], [398, 145]], '#dd8e52')
    round(ctx, 398, 127, 37, 8, 3, '#f6cf9d')
    stroke(ctx, [[480, 146], [478, 109], [441, 109], [437, 128]], steel, 4)
  } else if (ship.id === 'frigate' || ship.id === 'ulsan') {
    polygon(ctx, [[361, 142], [475, 142], [487, 154], [348, 154]], '#529487')
    stroke(ctx, [[378, 147], [464, 147]], '#d5f0dc', 1.8)
    stroke(ctx, [[414, 144], [414, 151], [428, 151], [428, 144]], '#fff0b0', 2)
  } else {
    polygon(ctx, [[367, 151], [392, 116], [451, 116], [466, 151]], steel)
    polygon(ctx, [[396, 119], [450, 119], [462, 149], [395, 149]], shadow)
    round(ctx, 440, 128, 15, 19, 2, '#162d41')
    stroke(ctx, [[398, 124], [440, 124]], edge, 2)
    stroke(ctx, [[467, 150], [506, 150]], ship.tint, 3)
  }
}

function radar(ctx, ship) {
  stroke(ctx, [[224, 95], [254, 49], [266, 49], [278, 112]], steel, 4)
  stroke(ctx, [[241, 71], [269, 71], [232, 84], [270, 84]], '#6b929f', 2.5)
  round(ctx, 240, 43, 49, 10, 3, shadow)
  round(ctx, 240, 43, 48, 5, 2, ship.tint)
}

function radio(ctx, ship) {
  stroke(ctx, [[399, 136], [420, 69], [432, 136]], steel, 3.4)
  stroke(ctx, [[413, 91], [424, 91], [407, 110], [426, 110]], '#739cab', 2)
  stroke(ctx, [[421, 72], [421, 58]], edge, 2)
  oval(ctx, 421, 58, 3, 3, ship.tint)
}

function lights(ctx) {
  stroke(ctx, [[134, 94], [149, 95], [158, 112]], steel, 3.2)
  oval(ctx, 134, 94, 12, 12, '#a9ffd84d')
  oval(ctx, 134, 94, 5.1, 5.1, '#b2ffbf')
  oval(ctx, 145, 98, 3.9, 3.9, '#ffb5a1')
}

const submarinePieces = {
  shell(ctx, ship) {
    const large = ship.id === 'hds3000'
    const bow = large ? 51 : 86
    const stern = large ? 505 : 474
    const side = ctx.createLinearGradient(0, 127, 0, 210)
    side.addColorStop(0, '#819eac')
    side.addColorStop(.25, ship.hullColor)
    side.addColorStop(1, '#192d49')
    ctx.beginPath()
    ctx.moveTo(bow, 167)
    ctx.bezierCurveTo(bow + 3, 139, bow + 33, 130, bow + 70, 130)
    ctx.lineTo(stern - 73, 130)
    ctx.quadraticCurveTo(stern - 32, 132, stern, 160)
    ctx.quadraticCurveTo(stern - 28, 196, stern - 85, 200)
    ctx.lineTo(bow + 59, 200)
    ctx.quadraticCurveTo(bow + 6, 200, bow, 167)
    ctx.closePath()
    ctx.fillStyle = side
    ctx.fill()
    ctx.strokeStyle = '#a4c9d0'
    ctx.lineWidth = 2
    ctx.stroke()
    stroke(ctx, [[bow + 25, 151], [bow + 74, 145], [stern - 85, 145], [stern - 41, 150]], '#b6cdd66e', 2)
    stroke(ctx, [[bow + 19, 182], [bow + 70, 189], [stern - 96, 189], [stern - 39, 176]], '#21354b', 3)
    for (let x = bow + 80; x < stern - 90; x += 25) round(ctx, x, 139, 11, 2.5, 1, '#b3d0d698')
  },
  bulkheads,
  drive(ctx, ship) {
    const x = ship.id === 'hds3000' ? 514 : 482
    stroke(ctx, [[x - 31, 161], [x, 162]], shadow, 10)
    oval(ctx, x, 162, 10, 17, '#35526a')
    oval(ctx, x + 2, 162, 5, 13, '#79a6b5')
    stroke(ctx, [[x - 1, 150], [x + 3, 162], [x - 1, 173]], edge, 1.6)
  },
  bridge(ctx, ship) {
    const roof = ship.id === 'hds3000' ? 77 : 92
    polygon(ctx, [[192, 132], [215, roof + 2], [283, roof + 2], [301, 132]], shadow)
    polygon(ctx, [[205, 128], [219, roof + 2], [278, roof + 2], [286, 128]], ship.hullColor)
    stroke(ctx, [[219, roof + 3], [277, roof + 3], [286, 126]], steel, 2)
    round(ctx, 222, roof + 13, 41, 6, 2, '#132c47')
  },
  exhaust(ctx) {
    stroke(ctx, [[274, 110], [274, 63], [291, 63]], steel, 4.5)
    stroke(ctx, [[273, 63], [289, 63]], edge, 2)
  },
  aft(ctx, ship) {
    const x = ship.id === 'hds3000' ? 458 : 429
    polygon(ctx, [[x - 29, 146], [x - 5, 116], [x + 12, 115], [x + 7, 151]], '#547085')
    polygon(ctx, [[x - 10, 183], [x + 22, 207], [x + 33, 204], [x + 20, 177]], '#354e68')
    stroke(ctx, [[x - 5, 116], [x + 12, 115]], steel, 2)
  },
  radar(ctx, ship) {
    oval(ctx, 125, 158, 21, 15, '#193750')
    oval(ctx, 125, 158, 13, 9, ship.tint)
    stroke(ctx, [[116, 157], [125, 152], [135, 157]], '#e4f7f4', 1.4)
  },
  radio(ctx) {
    stroke(ctx, [[263, 95], [263, 55], [269, 47]], edge, 3)
    round(ctx, 254, 54, 19, 3, 1.5, '#8ab7c9')
  },
  lights(ctx) {
    stroke(ctx, [[232, 101], [232, 67], [223, 67]], steel, 4)
    oval(ctx, 221, 67, 4, 3, '#b3f8ec')
  },
}

const pieces = { shell, bulkheads, drive, bridge, exhaust, aft, radar, radio, lights }
const drawOrder = ['radar', 'radio', 'drive', 'exhaust', 'bridge', 'aft', 'shell', 'bulkheads', 'lights']
const subOrder = ['radio', 'drive', 'exhaust', 'bridge', 'aft', 'shell', 'bulkheads', 'radar', 'lights']
const partBounds = {
  shell: [34, 139, 500, 72], bulkheads: [187, 164, 195, 39], drive: [404, 186, 77, 43],
  bridge: [126, 73, 171, 83], exhaust: [279, 107, 63, 50], aft: [344, 103, 165, 56],
  radar: [216, 38, 79, 78], radio: [390, 53, 51, 87], lights: [119, 77, 50, 41],
}
const subBounds = {
  shell: [47, 123, 466, 87], bulkheads: partBounds.bulkheads, drive: [450, 139, 80, 45],
  bridge: [185, 72, 125, 68], exhaust: [262, 52, 41, 65], aft: [396, 109, 102, 105],
  radar: [97, 136, 56, 45], radio: [246, 41, 35, 61], lights: [209, 58, 35, 49],
}

export function paintShipPlan(canvas, ship, { installed = ship.parts.map((part) => part.id), preview = '', miniature = false, cutaway = false } = {}) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.scale(canvas.width / planWidth, canvas.height / (miniature ? 190 : planHeight))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (miniature) ctx.translate(0, -32)
  else {
    const wake = ctx.createLinearGradient(24, 0, 536, 0)
    wake.addColorStop(0, '#95e2ee00')
    wake.addColorStop(.45, '#95e2ee54')
    wake.addColorStop(1, '#95e2ee00')
    stroke(ctx, [[24, 208], [536, 208]], wake, 2)
    stroke(ctx, [[77, 230], [303, 230], [320, 225], [514, 225]], wake, 1)
  }
  const painters = ship.submarine ? submarinePieces : pieces
  for (const id of ship.submarine ? subOrder : drawOrder) {
    if (id === 'bulkheads' && !cutaway) continue
    ctx.save()
    if (preview === id) {
      ctx.globalAlpha = .87
      ctx.shadowColor = ship.tint
      ctx.shadowBlur = 14
    } else if (!installed.includes(id)) ctx.globalAlpha = .18
    painters[id](ctx, ship)
    ctx.restore()
  }
  ctx.restore()
}

export function paintShipPart(canvas, ship, id) {
  const ctx = canvas.getContext('2d')
  const [x, y, w, h] = (ship.submarine ? subBounds : partBounds)[id]
  const painters = ship.submarine ? submarinePieces : pieces
  const scale = Math.min((canvas.width - 14) / w, (canvas.height - 14) / h)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.translate((canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2)
  ctx.scale(scale, scale)
  ctx.translate(-x, -y)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  painters[id](ctx, ship)
  ctx.restore()
}

export function makeShipSprite(ship) {
  const canvas = document.createElement('canvas')
  canvas.width = planWidth
  canvas.height = 190
  paintShipPlan(canvas, ship, { miniature: true })
  return canvas
}

export function paintShipSprite(ctx, sprite, x, keel, width, tilt = 0) {
  const height = width * sprite.height / sprite.width
  ctx.save()
  ctx.translate(x, keel)
  ctx.rotate(tilt)
  ctx.scale(-1, 1)
  ctx.drawImage(sprite, -width / 2, -height * .97, width, height)
  ctx.restore()
}
