import { ghostPosition, obstacleX } from './model.js'

const inks = {
  day: { sky: '#4b9fd6', horizon: '#e7f4e2', hill: '#6bacc6', shop: '#47778e', sea: '#288fa8', wash: '#70d4d7', light: '#fff4c8' },
  evening: { sky: '#46518c', horizon: '#ffd5a2', hill: '#817fa5', shop: '#535677', sea: '#296d8b', wash: '#8ebac5', light: '#ffeab7' },
}

function polygon(ctx, points, fill) {
  ctx.beginPath()
  ctx.moveTo(...points[0])
  for (const point of points.slice(1)) ctx.lineTo(...point)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

function stroke(ctx, points, color, width = 1) {
  ctx.beginPath()
  ctx.moveTo(...points[0])
  for (const point of points.slice(1)) ctx.lineTo(...point)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function round(ctx, x, y, w, h, radius, fill) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fillStyle = fill
  ctx.fill()
}

function oval(ctx, x, y, w, h, fill) {
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

const wrap = (index, width) => ((index % width) + width) % width
const drawRange = (camera, width, step, offset, paint) => {
  const first = Math.floor((camera * offset - step) / step)
  const last = Math.ceil((camera * offset + width + step) / step)
  for (let i = first; i < last; i += 1) paint(i * step - camera * offset, i)
}

function paintedShip(ctx, x, y, scale = 1, progress = 3) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  if (progress > 0) {
    polygon(ctx, [[-95, -9], [100, -9], [82, 19], [-72, 19]], '#1b6572')
    polygon(ctx, [[-95, -15], [105, -15], [100, -8], [-95, -8]], '#b7dcc9')
    stroke(ctx, [[-80, 11], [84, 11]], '#3b9a9c', 4)
    stroke(ctx, [[-79, -22], [78, -22]], '#d2e8d4', 2)
  } else {
    ctx.setLineDash([6, 5])
    stroke(ctx, [[-95, -15], [100, -15], [81, 19], [-72, 19], [-95, -15]], '#a3cfcdac', 2)
    ctx.setLineDash([])
  }
  if (progress > 1) {
    polygon(ctx, [[-35, -18], [-27, -50], [34, -50], [54, -18]], '#f3e6c6')
    polygon(ctx, [[-23, -45], [30, -45], [43, -28], [-29, -28]], '#346784')
    stroke(ctx, [[-7, -44], [-10, -29]], '#b6d8d2', 2)
    stroke(ctx, [[14, -44], [16, -29]], '#b6d8d2', 2)
  }
  if (progress > 2) {
    stroke(ctx, [[21, -49], [21, -72], [39, -72]], '#3e606a', 3)
    oval(ctx, 39, -72, 11, 11, '#ffde7a3d')
    oval(ctx, 39, -72, 4, 4, '#fff2a1')
  }
  ctx.restore()
}

function drawHarbor(ctx, width, height, ground, camera, clock, colors) {
  const sky = ctx.createLinearGradient(0, 0, 0, ground)
  sky.addColorStop(0, colors.sky)
  sky.addColorStop(1, colors.horizon)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)
  oval(ctx, width * .79, ground * .27, 33, 33, colors.light)
  drawRange(camera, width, 255, .09, (x, i) => {
    const y = ground * (.21 + wrap(i, 4) * .099)
    oval(ctx, x + 12, y + 8, 50, 8, '#fff3de52')
    oval(ctx, x, y, 25, 12, '#fff3de80')
    oval(ctx, x + 22, y + 2, 33, 10, '#fff3de74')
  })
  drawRange(camera, width, 250, .15, (x, i) => {
    const ridge = 44 + 22 * wrap(i, 3)
    polygon(ctx, [[x - 40, ground + 12], [x + 48, ground - ridge], [x + 111, ground - ridge + 26],
      [x + 170, ground - 39], [x + 255, ground + 12]], colors.hill)
  })
  const seawall = ground - 23
  ctx.fillStyle = colors.sea
  ctx.fillRect(0, seawall, width, height - seawall)
  drawRange(camera, width, 265, .34, (x, i) => {
    const h = 48 + wrap(i + 1, 4) * 19
    const y = seawall - h
    ctx.fillStyle = colors.shop
    ctx.fillRect(x, y, 137, h)
    polygon(ctx, [[x - 8, y], [x + 39, y - 25], [x + 128, y - 25], [x + 148, y]], '#364d6587')
    for (let n = 0; n < 5; n += 1) {
      ctx.fillStyle = '#c2d9d461'
      ctx.fillRect(x + 11 + n * 24, y + 15, 13, 15)
    }
    ctx.fillStyle = '#a4c1c1'
    ctx.fillRect(x - 4, seawall, 228, 6)
    if (wrap(i, 3) === 0) {
      stroke(ctx, [[x + 179, seawall], [x + 179, y - 58], [x + 71, y - 58]], '#925c4e', 7)
      stroke(ctx, [[x + 176, y - 32], [x + 121, y - 58], [x + 98, y - 98], [x + 70, y - 58]], '#d29167', 4)
      stroke(ctx, [[x + 72, y - 58], [x + 72, y - 22]], '#284a63', 2)
    } else if (wrap(i, 3) === 1) {
      paintedShip(ctx, x + 195, seawall + 7, .65)
    }
  })
  drawRange(camera, width, 468, .51, (x, i) => {
    const quay = seawall - 9
    const motion = wrap(i, 3)
    ctx.globalAlpha = .69
    for (let bay = 0; bay < 3; bay += 1) {
      const left = x + 19 + bay * 48
      const rows = 1 + wrap(i + bay, 3)
      const steel = ['#577e8e', '#c98f6f', '#6d9e9b'][wrap(motion + bay, 3)]
      for (let row = 0; row < rows; row += 1) {
        const y = quay - (row + 1) * 15
        round(ctx, left, y, 46, 14, 1.7, steel)
        stroke(ctx, [[left + 1, y + 1], [left + 44, y + 1]], '#ded5b5a3', 1.3)
        for (let slat = 1; slat < 6; slat += 1) {
          stroke(ctx, [[left + slat * 7, y + 4], [left + slat * 7, y + 12]], '#203e615e', 1.1)
        }
      }
    }
    ctx.globalAlpha = 1
  })
  ctx.globalAlpha = .43
  drawRange(camera, width, 85, .6, (x, i) => {
    const y = seawall + 18 + wrap(i, 5) * 14
    const streak = x + (clock * 18) % 42
    stroke(ctx, [[streak, y], [streak + 29, y]], colors.wash, 2)
  })
  ctx.globalAlpha = 1
}

function drawDeck(ctx, deck, camera, width) {
  const start = Math.max(deck.start, camera - 15)
  const end = Math.min(deck.end, camera + width + 15)
  if (start >= end) return
  const y = -deck.height
  const span = end - start
  const surface = deck.fast ? '#5fe3cb' : deck.height ? '#f0bf7a' : '#a7bac0'
  ctx.fillStyle = '#263c50'
  ctx.fillRect(start, y, span, deck.height ? 14 : 66)
  ctx.fillStyle = surface
  ctx.fillRect(start, y, span, 4)
  ctx.fillStyle = deck.height ? '#195468' : '#334c61'
  ctx.fillRect(start, y + 6, span, deck.height ? 8 : 14)
  for (let x = Math.max(deck.start + 12, Math.floor(start / 35) * 35); x < end - 6; x += 35) {
    if (deck.fast) polygon(ctx, [[x - 3, y + 7], [x + 8, y + 7], [x + 4, y + 12], [x - 6, y + 12]], '#65cbb788')
    else stroke(ctx, [[x, y + 11], [x + 14, y + 11]], '#b6cede55', 2)
  }
  if (deck.height) {
    const posts = [deck.start + 16, deck.end - 16]
    for (const x of posts) {
      if (x < start - 16 || x > end + 16) continue
      stroke(ctx, [[x - 6, y + 12], [x, y + 31], [x + 6, y + 12]], '#274456', 3)
    }
  } else if (end === deck.end) {
    ctx.fillStyle = '#e7a866'
    ctx.fillRect(end - 18, y, 18, 4)
    stroke(ctx, [[end - 2, y + 1], [end - 2, y + 13]], '#ffc580', 3)
  }
}

function directionSign(ctx, x, height) {
  const y = -height - 67
  stroke(ctx, [[x, y + 16], [x, -height - 4]], '#366477', 3.6)
  round(ctx, x - 39, y, 78, 21, 4, '#165964')
  ctx.fillStyle = '#bbfbe3'
  ctx.textAlign = 'center'
  ctx.font = '850 12.5px system-ui, sans-serif'
  ctx.fillText('↑ 지름길', x, y + 15)
}

function obstacleArt(ctx, obstacle, x) {
  const y = -obstacle.bottom
  const left = x - obstacle.width / 2
  const width = obstacle.width
  const height = obstacle.height
  if (obstacle.kind === 'load') stroke(ctx, [[x - 15, y - 160], [x, y - height], [x + 16, y - 160]], '#2a4968ab', 2)
  const steel = obstacle.kind === 'cart' ? '#db8453' : '#385c75'
  round(ctx, left, y - height, width, height, 4, '#1a344c')
  round(ctx, left + 3, y - height + 3, width - 6, height - 7, 3, steel)
  stroke(ctx, [[left + 5, y - height + 6], [left + width - 5, y - height + 6]], '#b5cdd0a1', 3)
  for (const strap of [.16, .79]) {
    ctx.fillStyle = '#ffc775'
    ctx.fillRect(left + width * strap, y - height + 3, 5, height - 7)
  }
  if (obstacle.kind === 'cart') {
    oval(ctx, x - width / 3, y - 5, 7, 7, '#0f2538')
    oval(ctx, x + width / 3, y - 5, 7, 7, '#0f2538')
    oval(ctx, x + width / 3, y - height + 11, 4, 3, '#fff1aa')
  }
}

function nut(ctx, part, clock, index) {
  ctx.save()
  ctx.translate(part.x, -part.y)
  ctx.rotate(clock * 2.4 + index / 10)
  const radius = part.value > 1 ? 10 : 8.5
  const points = Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * radius, Math.sin(i * Math.PI / 3) * radius])
  oval(ctx, 0, 0, radius + 5, radius + 5, '#ffd97952')
  polygon(ctx, points, part.value > 1 ? '#ffec9f' : '#ffd470')
  oval(ctx, 0, 0, radius * .39, radius * .39, '#b16c2d')
  oval(ctx, -radius * .5, -radius * .48, 2, 1.1, '#fff4bc')
  ctx.restore()
}

function avatar(ctx, x, y, pose, ghost = false) {
  const stride = pose.air ? .62 : Math.sin(pose.time * (pose.fast ? 21 : 16))
  const bob = pose.air ? 0 : Math.abs(stride) * 2.4
  ctx.save()
  ctx.translate(x, y - bob)
  if (ghost) ctx.globalAlpha = .4
  ctx.rotate(pose.hurt ? -.13 : pose.air ? .10 : .045)
  const teal = ghost ? '#70f2f1' : '#008783'
  const boot = ghost ? '#4ea8b9' : '#734833'
  const glove = ghost ? '#c2ffff' : '#ffdb9b'
  const lead = stride * 11
  const kick = pose.air ? 6 : Math.abs(stride) * 6
  stroke(ctx, [[-5, -18], [4 - lead, -10], [-lead, -3 - kick]], boot, 6)
  stroke(ctx, [[5, -18], [lead, -10 - kick], [lead + 6, -3]], boot, 6)
  round(ctx, lead + 1, -5, 11, 5, 2, '#332e32')
  stroke(ctx, [[-5, -28], [-5 - lead, -21 - kick], [-9 - lead, -22]], '#e8c193', 5.6)
  round(ctx, -9, -31, 19, 18, 5, teal)
  round(ctx, -5, -29, 4.3, 12, 2, '#ffc86f')
  round(ctx, 3, -29, 4.3, 12, 2, '#ffc86f')
  oval(ctx, 5, -37, 10, 8.4, ghost ? '#adffff' : '#eeb586')
  oval(ctx, 10.5, -37.6, 1.4, 2, '#182d3c')
  round(ctx, -8, -47, 22, 11, [6, 7, 1, 1], ghost ? '#99ffed' : '#ff9a39')
  round(ctx, -10, -38.5, 27, 3.7, 2, ghost ? '#d2ffed' : '#f6c367')
  stroke(ctx, [[6, -27], [12 + lead / 2, -21], [14 + lead / 2, -24 - kick]], glove, 6)
  ctx.restore()
}

function finishGate(ctx, x) {
  stroke(ctx, [[x - 66, 0], [x - 66, -130], [x + 66, -130], [x + 66, 0]], '#2c505f', 9)
  round(ctx, x - 64, -144, 128, 31, 5, '#17394d')
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 ? '#69cabc' : '#d6eadd'
    ctx.fillRect(x - 63 + i * 12.6, -141, 12.7, 5)
    ctx.fillRect(x - 63 + i * 12.6, -120, 12.7, 5)
  }
  ctx.fillStyle = '#f3fff4'
  ctx.textAlign = 'center'
  ctx.font = '900 14px system-ui, sans-serif'
  ctx.fillText('도착', x, -124)
}

export function mountTrack(canvas, reduce) {
  const ctx = canvas.getContext('2d')
  let size
  let particles = []
  const resize = () => {
    const bounds = canvas.getBoundingClientRect()
    const width = Math.max(1, bounds.width)
    const height = Math.max(1, bounds.height)
    const ratio = Math.min(2, devicePixelRatio || 1)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    size = { width, height, ratio }
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  return {
    burst(run, event) {
      if (reduce || !['bolt', 'land', 'air', 'hit', 'shortcut', 'fall'].includes(event)) return
      const color = { bolt: '#ffd276', land: '#dcf5e2', air: '#fff0bd', hit: '#ff9c78', shortcut: '#85f1db', fall: '#aae6f2' }[event]
      for (let i = 0; i < 6; i += 1) {
        particles.push({ x: run.x, y: run.y + (event === 'bolt' ? 24 : 4), at: run.time,
          vx: -94 + i * 24, vy: 43 + Math.sin(i) * 65, color })
      }
    },
    draw(run, ghost) {
      const { width, height, ratio } = size
      const desiredWidth = width < 550 ? 475 : Math.min(820, width * 1.09)
      const scale = Math.min(width / desiredWidth, height / 345)
      const worldWidth = width / scale
      const field = height / scale
      const ground = field * .73 + Math.max(0, run.y + 60 - field * .7) * .55
      const camera = run.x - worldWidth * .24
      ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0)
      drawHarbor(ctx, worldWidth, field, ground, camera, run.time, inks[run.course.id === 'quay' ? 'evening' : 'day'])
      ctx.save()
      ctx.translate(-camera, ground)
      for (const deck of run.course.surfaces) drawDeck(ctx, deck, camera, worldWidth)
      for (const deck of run.course.decks) {
        if (!deck.fast && Math.abs(deck.start - camera - worldWidth / 2) < worldWidth / 2) directionSign(ctx, deck.start + 32, deck.height)
      }
      for (const obstacle of run.course.hazards) {
        const x = obstacleX(obstacle, run.time)
        if (x > camera - 110 && x < camera + worldWidth + 110) obstacleArt(ctx, obstacle, x)
      }
      for (const [index, part] of run.course.bolts.entries()) {
        if (run.collected.has(index) || part.x < camera - 20 || part.x > camera + worldWidth + 20) continue
        nut(ctx, part, reduce ? 0 : run.time, index)
      }
      if (run.course.length - 100 < camera + worldWidth) finishGate(ctx, run.course.length)
      const prior = ghostPosition(ghost, run.time)
      if (prior && prior.x > camera - 50 && prior.x < camera + worldWidth + 50 && prior.y > -60) {
        avatar(ctx, prior.x, -prior.y, { air: prior.y > 6, time: run.time }, true)
      }
      if (run.recovery <= 0) {
        if (run.floor) oval(ctx, run.x, -run.y + 1, 15, 3, '#102c4066')
        avatar(ctx, run.x, -run.y, { air: !run.floor, fast: run.floor?.fast, time: reduce ? 0 : run.time, hurt: run.hurt > 0 })
      }
      particles = particles.filter((particle) => run.time - particle.at < .38)
      for (const particle of particles) {
        const age = run.time - particle.at
        ctx.globalAlpha = 1 - age / .38
        oval(ctx, particle.x + age * particle.vx, -particle.y - age * particle.vy + age * age * 120, 3, 2.1, particle.color)
      }
      ctx.globalAlpha = 1
      ctx.restore()
    },
    close() { observer.disconnect() },
  }
}

export function paintDock(canvas, progress) {
  const bounds = canvas.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  const ratio = Math.min(2, devicePixelRatio || 1)
  canvas.width = Math.round(bounds.width * ratio)
  canvas.height = Math.round(bounds.height * ratio)
  const ctx = canvas.getContext('2d')
  const field = 450
  const scale = bounds.width / field
  const height = bounds.height / scale
  ctx.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0)
  drawHarbor(ctx, field, height * 1.5, height * .64, 0, 0, inks.day)
  oval(ctx, field * .54, height * .72, 110, 11, '#123e5763')
  paintedShip(ctx, field * .54, height * .68, Math.min(1.33, height / 91), progress)
  polygon(ctx, [[0, height], [0, height * .72], [137, height * .76], [158, height]], '#34556a')
  stroke(ctx, [[0, height * .72], [137, height * .76]], '#f7c789', 2.8)
}
