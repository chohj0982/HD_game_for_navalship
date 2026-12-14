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

export function paintUltimateEffect(ctx, run, power, silhouette, reduce) {
  const age = power.duration - (run.ultimateUntil - run.motionTime)
  const time = reduce ? 0 : age
  const tint = run.ship.tint
  ctx.save()
  ctx.translate(run.x, -run.y - 20)
  ctx.lineCap = 'round'
  if (age < .78 && !reduce) {
    ctx.globalAlpha = .77 * (1 - age / .78)
    const below = power.id === 'dive' || power.id === 'phase'
    ctx.drawImage(silhouette, -57, below ? 10 : -62, 114, 40)
  }
  ctx.globalAlpha = .83
  if (power.id === 'guard') {
    ctx.globalAlpha = .17
    oval(ctx, 0, -5, 28, 35, tint)
    ctx.globalAlpha = .9
    ctx.beginPath()
    ctx.ellipse(0, -5, 28, 35, 0, -.15, Math.PI * 1.78)
    ctx.lineWidth = 2.1
    ctx.strokeStyle = tint
    ctx.stroke()
  } else if (power.id === 'rescue') {
    for (const [x, y] of [[-24, -8], [24, -24], [17, 3]]) {
      const lift = time * 19
      stroke(ctx, [[x - 4, y - lift], [x + 4, y - lift]], tint, 2.4)
      stroke(ctx, [[x, y - 4 - lift], [x, y + 4 - lift]], tint, 2.4)
    }
  } else if (power.id === 'leap') {
    stroke(ctx, [[-21, 31], [-15, 12], [-5, 0]], tint, 2.8)
    stroke(ctx, [[-5, 36], [2, 19], [9, 11]], '#e2f4ff', 2.1)
  } else if (power.id === 'phase') {
    ctx.beginPath()
    ctx.ellipse(0, -1, 27, 32, 0, time * 3, time * 3 + 2 * Math.PI)
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = tint
    ctx.lineWidth = 2
    ctx.stroke()
  } else {
    const water = power.id === 'dive'
    for (let i = 0; i < 4; i += 1) {
      const y = (water ? 16 : -18) + i * 6
      const offset = (time * 135 + i * 11) % 24
      const length = (water ? 32 : 46) + i * 4
      stroke(ctx, [[-length - offset, y], [1 - offset, y]], i % 2 ? tint : '#ddf6ff', 2.3)
      if (water) oval(ctx, -15 - offset, y - 8, 2.4, 2.4, tint)
    }
  }
  ctx.restore()
}
