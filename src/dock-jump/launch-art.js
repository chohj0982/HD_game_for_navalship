import { oval, polygon, round, stroke } from './canvas-shapes.js'
import { makeShipSprite, paintShipSprite } from './fleet-art.js'

export const launchTimeline = { lower: 1.6, water: 3.35, reveal: 5.05, end: 7.5 }

const width = 720
const height = 354
const waterline = 221
const clamp = (t) => Math.max(0, Math.min(1, t))
const ease = (t) => {
  const progress = clamp(t)
  return progress * progress * (3 - 2 * progress)
}
const mix = (a, b, amount) => a + (b - a) * amount
const palettes = {
  opv: { night: '#102e42', horizon: '#7fb7ab', hill: '#3a7c83', sea: '#307c8a', moon: '#fff0bb', celebrate: paintBeacons },
  frigate: { night: '#122647', horizon: '#7ca9cd', hill: '#4c759a', sea: '#3c6d99', moon: '#d7edff', celebrate: paintSearchlights },
  destroyer: { night: '#292340', horizon: '#c78d68', hill: '#77566b', sea: '#5c637b', moon: '#ffe0a3', celebrate: paintFlares },
  hds1500: { night: '#201c41', horizon: '#8b8cc9', hill: '#576497', sea: '#4f638f', moon: '#e4ddff', celebrate: paintBubbleTrail },
  hds3000: { night: '#0d263f', horizon: '#61a7b2', hill: '#387485', sea: '#286f89', moon: '#c7fcfb', celebrate: paintWaterRings },
}

function makeBackdrop(palette) {
  const image = document.createElement('canvas')
  image.width = width
  image.height = height
  const ctx = image.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, waterline)
  sky.addColorStop(0, palette.night)
  sky.addColorStop(1, palette.horizon)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, waterline)

  const moonGlow = ctx.createRadialGradient(561, 71, 5, 561, 71, 80)
  moonGlow.addColorStop(0, `${palette.moon}88`)
  moonGlow.addColorStop(1, `${palette.moon}00`)
  oval(ctx, 561, 71, 80, 77, moonGlow)
  oval(ctx, 561, 71, 24, 24, palette.moon)
  for (const [x, y, span] of [[131, 75, 171], [423, 108, 146], [613, 139, 79]]) {
    const mist = ctx.createLinearGradient(x - span / 2, 0, x + span / 2, 0)
    mist.addColorStop(0, `${palette.moon}00`)
    mist.addColorStop(.54, `${palette.moon}3b`)
    mist.addColorStop(1, `${palette.moon}00`)
    oval(ctx, x, y, span / 2, 5, mist)
  }
  polygon(ctx, [[0, 162], [64, 146], [121, 158], [193, 133], [276, 165], [367, 144], [434, 166], [501, 142], [579, 155], [659, 131], [720, 150], [720, 236], [0, 236]], palette.hill)
  polygon(ctx, [[0, 190], [81, 179], [166, 199], [243, 188], [348, 198], [432, 180], [509, 194], [613, 175], [720, 188], [720, 233], [0, 233]], '#274957')
  for (const [x, y, size] of [[126, 178, .72], [510, 171, .7], [628, 159, .96]]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    stroke(ctx, [[-13, 50], [0, -19], [16, 48]], '#1a374a', 3.6)
    stroke(ctx, [[0, -19], [38, -11], [89, -11]], '#1a374a', 2.7)
    stroke(ctx, [[0, -19], [39, -11], [50, 31]], '#283f53', 1.5)
    stroke(ctx, [[79, -10], [79, 26]], '#213d50', 1.5)
    ctx.restore()
  }
  for (let i = 0; i < 15; i += 1) {
    const x = i * 51 - 18
    const roof = 194 - (i % 4) * 5
    polygon(ctx, [[x, 224], [x, roof + 8], [x + 38, roof], [x + 50, roof + 9], [x + 50, 224]], '#183a4e')
    stroke(ctx, [[x + 6, roof + 9], [x + 36, roof + 4]], `${palette.moon}6b`, 1.6)
    round(ctx, x + 10, roof + 16, 19, 3, 1, `${palette.moon}ab`)
  }
  const water = ctx.createLinearGradient(0, waterline, 0, height)
  water.addColorStop(0, palette.sea)
  water.addColorStop(1, '#08192d')
  ctx.fillStyle = water
  ctx.fillRect(0, waterline, width, height - waterline)
  return image
}

function paintCrane(ctx, trolley, keel, wet) {
  round(ctx, -10, 212, 128, 15, 4, '#183448')
  round(ctx, -8, 207, 124, 7, 2, '#9aaead')
  for (const post of [25, 85]) {
    round(ctx, post, 198, 10, 10, 2, '#233b49')
    oval(ctx, post + 4, 215, 3, 5, '#cb9261')
  }
  stroke(ctx, [[42, 206], [75, 55], [99, 53], [62, 206]], '#714631', 8)
  stroke(ctx, [[51, 203], [83, 55], [638, 55]], '#bd6d3a', 14)
  stroke(ctx, [[80, 57], [638, 57], [638, 39], [90, 39]], '#f5b372', 4)
  for (let x = 97; x < 616; x += 25) stroke(ctx, [[x, 55], [x + 13, 42], [x + 26, 55]], '#c88a56', 2)
  round(ctx, 67, 63, 35, 22, 3, '#e2995c')
  round(ctx, 73, 66, 22, 11, 2, '#204958')
  round(ctx, trolley - 89, 50, 178, 13, 3, '#385565')
  round(ctx, trolley - 51, 60, 102, 11, 3, '#b9784c')
  for (const x of [trolley - 80, trolley + 80]) {
    oval(ctx, x, 59, 5.5, 5.5, '#fff3bf')
    const hook = mix(keel - 57, 78, ease(wet / 1.25))
    stroke(ctx, [[x, 65], [x, hook]], '#193144', 4.7)
    stroke(ctx, [[x - 1, 65], [x - 1, hook]], '#bbd0ca', 1.25)
    round(ctx, x - 8, hook, 16, 9, 2, '#ebad60')
    if (wet < .24) {
      const length = 19 * (1 - wet / .24)
      stroke(ctx, [[x - 12, hook + 8 + length], [x, hook + 6], [x + 12, hook + 8 + length]], '#b8d6d5', 1.6)
    }
  }
}

function paintSea(ctx, time, tint) {
  for (let i = 0; i < 32; i += 1) {
    const y = waterline + 1 + (i * 41 % 129)
    const x = (i * 89 + time * (18 + i % 5 * 4)) % (width + 40) - 31
    const length = 13 + i % 7 * 8
    stroke(ctx, [[x, y], [x + length * .63, y + .7], [x + length, y]], i % 4 ? `${tint}44` : '#e5ffff69', 1 + i % 2)
  }
}

function waterOval(ctx, x, y, radius, ink, line = 2) {
  ctx.beginPath()
  ctx.ellipse(x, y, radius, Math.max(2, radius * .16), 0, 0, Math.PI * 2)
  ctx.strokeStyle = ink
  ctx.lineWidth = line
  ctx.stroke()
}

function paintSplash(ctx, center, length, age, tint) {
  if (age >= 1.45) return
  ctx.save()
  ctx.globalAlpha = 1 - ease(age / 1.45)
  waterOval(ctx, center, waterline + 10 + age * 18, length * .37 + age * 116, tint, 2.5)
  waterOval(ctx, center, waterline + 5 + age * 10, length * .35 + age * 87, '#e8fffa', 2)
  for (let i = 0; i < 35; i += 1) {
    const side = i % 2 ? 1 : -1
    const x = center + side * (length * (.23 + (i % 11) * .015) + age * (38 + i % 8 * 16))
    const y = waterline + age * age * (46 + i % 4 * 7) - age * (i % 13 * 9 + 61)
    if (y > waterline + 17) continue
    stroke(ctx, [[x, y], [x + side * (3 + i % 5), y + 1 + i % 4]], i % 3 ? '#e4fffc' : tint, 1.6 + i % 3)
  }
  ctx.restore()
}

function paintBeacons(ctx, _time, age, _x, tint) {
  for (let i = 0; i < 6; i += 1) {
    const x = 139 + i * 88
    const y = 206 - (i % 2) * 10
    const light = .5 + .43 * Math.sin(i * 1.05 - age * 5)
    ctx.save()
    ctx.globalAlpha = light
    const beam = ctx.createLinearGradient(0, y - 113, 0, y)
    beam.addColorStop(0, `${tint}00`)
    beam.addColorStop(1, `${tint}58`)
    polygon(ctx, [[x - 4, y], [x - 24, y - 113], [x + 24, y - 113], [x + 4, y]], beam)
    oval(ctx, x, y, 8, 4, tint)
    ctx.restore()
  }
}

function paintSearchlights(ctx, _time, age, _x, tint) {
  for (const side of [-1, 1]) {
    const origin = 360 + 272 * side
    const tilt = Math.cos(age * 1.35 + side * .65) * side * 132 - side * 135
    const beam = ctx.createLinearGradient(0, 1, 0, waterline)
    beam.addColorStop(0, `${tint}08`)
    beam.addColorStop(.62, `${tint}46`)
    beam.addColorStop(1, '#e4f9ff86')
    polygon(ctx, [[origin - 6, waterline], [origin + tilt - 46, 0], [origin + tilt + 46, 0], [origin + 6, waterline]], beam)
    oval(ctx, origin, waterline, 11, 4, '#e5f8ff')
  }
}

function paintFlares(ctx, _time, age, _x, tint) {
  for (const [x, y, offset] of [[170, 123, 0], [573, 113, .29], [493, 66, .73]]) {
    const progress = clamp((age - offset) / 1.26)
    if (progress === 0 || progress === 1) continue
    ctx.save()
    ctx.globalAlpha = 1 - progress * .89
    for (let i = 0; i < 15; i += 1) {
      const angle = i * Math.PI * 2 / 15
      const distance = 6 + (34 + i % 3 * 12) * ease(progress)
      const radius = Math.max(3, distance - 4 - i % 5)
      const fall = progress ** 2 * 17
      stroke(ctx, [[x + Math.cos(angle) * radius, y + Math.sin(angle) * radius + fall],
        [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance + fall]], i % 2 ? '#fff3cc' : tint, 2.5)
    }
    ctx.restore()
  }
}

function paintBubbleTrail(ctx, time, _age, x, tint) {
  for (let i = 0; i < 27; i += 1) {
    const phase = (time * .8 + i * .191) % 1
    const offset = (i % 3 - 1) * (17 + phase * 15)
    const px = x - 112 + offset - phase * 103
    const y = waterline + (1 - phase) * (22 + i % 6 * 13)
    const size = 1.6 + i % 5 * .7 + phase * 3
    ctx.save()
    ctx.globalAlpha = .7 - phase * .59
    ctx.beginPath()
    ctx.arc(px, y, size, 0, Math.PI * 2)
    ctx.strokeStyle = tint
    ctx.lineWidth = 1.25
    ctx.stroke()
    ctx.restore()
  }
}

function paintWaterRings(ctx, _time, age, x, tint) {
  for (let ring = 0; ring < 3; ring += 1) {
    const spread = clamp((age + ring * .33) / 2.26)
    ctx.save()
    ctx.globalAlpha = .88 * (1 - spread)
    waterOval(ctx, x - 33, waterline + 23 + spread * 23, 47 + spread * 235, tint, 2 + (1 - spread) * 2)
    ctx.restore()
  }
}

function paintConfetti(ctx, time, tint) {
  const age = time - launchTimeline.reveal
  if (age < 0) return
  const lifetime = age / (launchTimeline.end - launchTimeline.reveal)
  ctx.save()
  for (let i = 0; i < 48; i += 1) {
    const travel = 137 + i % 11 * 15 + age * (i % 9 * 5 - 20)
    const x = width / 2 + (i % 2 ? travel : -travel)
    const y = 138 - (58 + i % 7 * 24) * age + 44 * age ** 2 + i % 9 * 6
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(i * .71 + age * (1.2 + i % 3))
    ctx.globalAlpha = Math.max(.25, 1 - lifetime * .76)
    ctx.fillStyle = [tint, '#eaffec', '#ffcf86', '#a3d8eb'][i % 4]
    ctx.fillRect(-2, -2, 4, 4 + i % 4)
    ctx.restore()
  }
  ctx.restore()
}

function makeShipHighlights(sprite, tint) {
  const layer = document.createElement('canvas')
  layer.width = sprite.width
  layer.height = sprite.height
  const ctx = layer.getContext('2d')
  return (age) => {
    if (age < 0 || age >= 1.24) return sprite
    const x = mix(-180, layer.width + 160, age / 1.24)
    const light = ctx.createLinearGradient(x - 130, 0, x + 130, 63)
    light.addColorStop(0, `${tint}00`)
    light.addColorStop(.36, `${tint}37`)
    light.addColorStop(.54, '#f5fff5b3')
    light.addColorStop(.77, `${tint}48`)
    light.addColorStop(1, `${tint}00`)
    ctx.clearRect(0, 0, layer.width, layer.height)
    ctx.drawImage(sprite, 0, 0)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = light
    ctx.fillRect(0, 0, layer.width, layer.height)
    ctx.globalCompositeOperation = 'source-over'
    return layer
  }
}

export function mountLaunchScene(canvas, ship) {
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  ctx.lineCap = 'round'
  const palette = palettes[ship.id] ?? palettes.opv
  const backdrop = makeBackdrop(palette)
  const sprite = makeShipSprite(ship)
  const highlight = makeShipHighlights(sprite, ship.tint)
  return (time) => {
    const { lower, water, reveal } = launchTimeline
    const transfer = ease(time / lower)
    const lowering = ease((time - lower) / (water - lower))
    const wet = Math.max(0, time - water)
    const sail = ease(wet / 3.15)
    const push = ease((time - water - .12) / 2.3)
    const dip = ship.submarine ? Math.sin(Math.PI * clamp((wet - .38) / 1.85)) * (ship.id === 'hds3000' ? 17 : 11) : 0
    const trolley = mix(238, 355, transfer)
    const x = trolley + 69 * sail
    const keel = 163 + 67 * lowering + 17 * ease(wet / .62) + dip + Math.sin(wet * 6) * 2 * (1 - sail)
    const length = mix(387, ship.submarine ? 421 : 445, push)
    const tilt = .035 * (1 - lowering) - .026 * Math.sin(sail * Math.PI) - dip * .0013

    ctx.drawImage(backdrop, 0, 0)
    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.scale(1 + push * .13, 1 + push * .13)
    ctx.translate(-width / 2 - push * 42, -height / 2)
    ctx.drawImage(backdrop, 0, 0)
    paintSea(ctx, time, ship.tint)
    paintCrane(ctx, trolley, 163 + 67 * lowering, wet)

    if (time >= reveal - .57) {
      const age = time - reveal + .57
      const bloom = ctx.createRadialGradient(x, keel - 70, 12, x, keel - 70, 288)
      bloom.addColorStop(0, `${ship.tint}73`)
      bloom.addColorStop(1, `${ship.tint}00`)
      ctx.save()
      ctx.globalAlpha = .78 * ease(age / .81)
      oval(ctx, x, keel - 70, 288, 157, bloom)
      palette.celebrate(ctx, time, age, x, ship.tint)
      ctx.restore()
    }

    if (wet > 0) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, waterline, width, height - waterline)
      ctx.clip()
      ctx.translate(0, waterline * 1.48)
      ctx.scale(1, -.48)
      ctx.globalAlpha = .21 * ease(wet / .65)
      paintShipSprite(ctx, sprite, x, keel, length, tilt)
      ctx.restore()
    }
    paintShipSprite(ctx, highlight(time - reveal), x, keel, length, tilt)
    if (wet > 0) {
      const drift = 13 * Math.sin(time * 2)
      stroke(ctx, [[x - length * .45 + drift, waterline + 8], [x - length * .34, waterline + 1],
        [x - 88, waterline + 6], [x + 64, waterline + 4], [x + length * .42, waterline - 2]], '#dbfff2b5', 2.9)
      stroke(ctx, [[x - length * .52, waterline + 18], [x - length * .34, waterline + 13], [x - 32, waterline + 15]], `${ship.tint}8f`, 2.5)
      paintSplash(ctx, trolley, length, wet, ship.tint)
    }
    ctx.restore()

    paintConfetti(ctx, time, ship.tint)
    const shade = ctx.createLinearGradient(0, 0, 0, height)
    shade.addColorStop(0, '#071a2944')
    shade.addColorStop(.47, '#071a2900')
    shade.addColorStop(.71, '#071a2900')
    shade.addColorStop(1, '#071522ba')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, width, height)
  }
}
