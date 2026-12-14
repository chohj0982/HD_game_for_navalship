import { oval, polygon, round, stroke } from './canvas-shapes.js'
import { planHeight, planWidth } from './fleet.js'

const steel = '#9ebac5'
const edge = '#cbdde3'
const shadow = '#324c61'
const profiles = {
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
  } else if (ship.id === 'frigate') {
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

const pieces = { shell, bulkheads, drive, bridge, exhaust, aft, radar, radio, lights }
const drawOrder = ['radar', 'radio', 'drive', 'exhaust', 'bridge', 'aft', 'shell', 'bulkheads', 'lights']
const partBounds = {
  shell: [34, 139, 500, 72], bulkheads: [187, 164, 195, 39], drive: [404, 186, 77, 43],
  bridge: [126, 73, 171, 83], exhaust: [279, 107, 63, 50], aft: [344, 103, 165, 56],
  radar: [216, 38, 79, 78], radio: [390, 53, 51, 87], lights: [119, 77, 50, 41],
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
  for (const id of drawOrder) {
    if (id === 'bulkheads' && !cutaway) continue
    ctx.save()
    if (preview === id) {
      ctx.globalAlpha = .87
      ctx.shadowColor = ship.tint
      ctx.shadowBlur = 14
    } else if (!installed.includes(id)) ctx.globalAlpha = .18
    pieces[id](ctx, ship)
    ctx.restore()
  }
  ctx.restore()
}

export function paintShipPart(canvas, ship, id) {
  const ctx = canvas.getContext('2d')
  const [x, y, w, h] = partBounds[id]
  const scale = Math.min((canvas.width - 14) / w, (canvas.height - 14) / h)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.translate((canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2)
  ctx.scale(scale, scale)
  ctx.translate(-x, -y)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  pieces[id](ctx, ship)
  ctx.restore()
}
