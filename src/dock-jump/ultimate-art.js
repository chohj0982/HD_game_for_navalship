import { paintShipSprite } from './fleet-art.js'
import { oval, polygon, round, stroke } from './canvas-shapes.js'
import { potionHeight, potionThemes } from './ultimates.js'

function potionIcon(ctx, icon, ink) {
  if (icon === 'brief') {
    stroke(ctx, [[-5, 6], [-5, -5], [2, -5], [5, -2], [5, 6], [-5, 6]], ink, 1.45)
    stroke(ctx, [[-2, -1], [2, -1]], ink, 1.2)
    stroke(ctx, [[-2, 2], [2, 2]], ink, 1.2)
  } else if (icon === 'blueprint') {
    stroke(ctx, [[-6, 4], [-6, -5], [6, -5], [6, 4], [-6, 4]], ink, 1.4)
    stroke(ctx, [[-6, -1], [6, -1]], ink, 1.1)
    stroke(ctx, [[-2, -5], [-2, 4], [2, 4], [2, -5]], ink, 1.1)
  } else if (icon === 'block') {
    polygon(ctx, [[-6, -2], [0, -6], [6, -2], [6, 4], [0, 7], [-6, 4]], ink)
    stroke(ctx, [[-6, -2], [0, 1], [6, -2]], '#ffe6b5', 1.2)
    stroke(ctx, [[0, 1], [0, 7]], '#ffe6b5', 1.15)
  } else {
    ctx.beginPath()
    ctx.arc(0, 3, 6, Math.PI, 2 * Math.PI)
    ctx.lineWidth = 1.5
    ctx.strokeStyle = ink
    ctx.stroke()
    stroke(ctx, [[-6, 4], [6, 4]], ink, 1.3)
    stroke(ctx, [[0, 3], [3, -1]], ink, 1.6)
  }
}

export function paintPotion(ctx, potion, time, reduce) {
  const theme = potionThemes[potion.stage]
  ctx.save()
  ctx.translate(potion.x, -potionHeight(potion, time))
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.globalAlpha = .32
  oval(ctx, 0, 0, 20, 23, theme.fill)
  ctx.globalAlpha = 1
  if (!reduce) ctx.rotate(Math.sin(time * 4 + potion.x) * .11)
  round(ctx, -10.5, -7, 21, 21, 5, '#20384c')
  round(ctx, -8.6, -5.5, 17.2, 17.4, 4, theme.fill)
  round(ctx, -6.5, -4.5, 3.1, 9, 1.25, theme.light)
  round(ctx, -6.8, -12.5, 13.6, 6.5, 2, theme.shade)
  round(ctx, -5.5, -12.5, 11, 2.15, 1, theme.light)
  potionIcon(ctx, theme.icon, '#20384c')
  ctx.restore()
}

export function paintRide(ctx, run, sprite, boarding, submerged, reduce) {
  const { ship, ride } = run
  const age = run.motionTime - ride.startedAt
  const progress = Math.min(1, age / (ride.dashAt - ride.startedAt))
  const wakeTime = reduce ? 0 : age
  const shift = boarding ? 24 + 136 * (1 - progress) ** 2 : 24
  const width = ship.submarine ? 188 : 206
  const water = run.floor?.afloat
  const depth = submerged ? (water ? 21 : 12) : 0
  const bob = reduce ? 0 : Math.sin(wakeTime * 16) * (water ? 2.5 : 1.4)
  const keel = boarding ? -ride.deckY + 2 + 13 * (1 - progress) : -run.y + depth + bob

  ctx.save()
  ctx.translate(run.x + shift, keel)
  ctx.lineCap = 'round'
  const glow = ctx.createLinearGradient(-201, 0, 105, 0)
  glow.addColorStop(0, '#6efceb00')
  glow.addColorStop(.63, submerged ? '#55bef2bf' : '#a7ffcfb3')
  glow.addColorStop(1, '#ebfff100')
  oval(ctx, -32, -2 + depth * .2, 147, 11, glow)
  for (let i = 0; i < 6; i += 1) {
    const offset = (wakeTime * (water ? 245 : 170) + i * 18) % 80
    const y = -19 + i * 4
    stroke(ctx, [[-78 - offset, y], [-66 - offset * .42, y], [-50 + i * 4, -10]], i % 2 ? '#d7fff0ce' : ship.tint, i % 2 ? 1.6 : 2.7)
    if (submerged) oval(ctx, -68 - offset, y - (offset % 31), 1.4 + i * .33, 1.4 + i * .33, '#a3f5faad')
  }

  paintShipSprite(ctx, sprite, 0, 0, width, boarding ? -.06 * (1 - progress) : bob * .009)
  stroke(ctx, [[-width * .35, -13], [-24, -12], [width * .29, -13]], ship.tint, 1.5)
  if (submerged) {
    oval(ctx, 20, -6, width * .42, 8, '#45b9e766')
    stroke(ctx, [[-width * .47, -16], [-20, -15], [30, -18], [width * .47, -16]], '#a5ffffa6', 2)
  }
  if (boarding) {
    const mark = -42
    const pulse = reduce ? 16 : 14 + Math.sin(progress * Math.PI * 2) * 4
    ctx.strokeStyle = '#f1ffd4'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(mark, -24, pulse, 5, 0, 0, Math.PI * 2)
    ctx.stroke()
    polygon(ctx, [[mark - 5, -38], [mark + 5, -38], [mark, -31]], '#f1ffd4')
  }
  ctx.restore()
  return { x: run.x + shift - (ship.submarine ? 25 : 41), y: keel - (ship.submarine ? 27 : 24) }
}

export function paintBreach(ctx, obstacle, impact, time, tint, reduce) {
  const age = time - impact.at
  if (age >= .42) return
  const life = age / .42
  ctx.save()
  ctx.translate(impact.x, -impact.bottom - obstacle.height / 2)
  ctx.globalAlpha = 1 - life
  const radius = reduce ? 18 : 8 + life * 42
  ctx.beginPath()
  ctx.ellipse(0, 0, radius, radius * .77, .2, 0, Math.PI * 2)
  ctx.strokeStyle = '#fff0b3'
  ctx.lineWidth = 3
  ctx.stroke()
  for (let i = 0; i < 9; i += 1) {
    const angle = i * 2.399
    const travel = (reduce ? 6 : 14 + life * (29 + i * 8))
    const x = Math.cos(angle) * travel + life * 26
    const y = Math.sin(angle) * travel + life * life * 25
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle + life * 2)
    polygon(ctx, [[-3, -3], [6, -1], [2, 4]], ['#f2eada', '#ffd281', tint][i % 3])
    ctx.restore()
  }
  ctx.restore()
}
