import { activeUltimate, ghostPosition, isBoarding, isEvading, isSliding, obstaclePosition } from './model.js'
import { jobs } from './courses.js'
import { findRunner } from './runners.js'
import { oval, polygon, round, stroke } from './canvas-shapes.js'
import { makeBlueprintSheets } from './blueprints.js'
import { makeShipSprite, paintShipSprite } from './fleet-art.js'
import { paintBreach, paintPotion, paintRide } from './ultimate-art.js'
import { boardingKick, boardingTime } from './ultimates.js'

const inks = {
  day: { sky: '#4b9fd6', horizon: '#e7f4e2', hill: '#6bacc6', shop: '#47778e', sea: '#288fa8', wash: '#70d4d7', light: '#fff4c8' },
  evening: { sky: '#46518c', horizon: '#ffd5a2', hill: '#817fa5', shop: '#535677', sea: '#296d8b', wash: '#8ebac5', light: '#ffeab7' },
}
const airRollDuration = .32

const wrap = (index, width) => ((index % width) + width) % width
const drawRange = (camera, width, step, offset, paint) => {
  const first = Math.floor((camera * offset - step) / step)
  const last = Math.ceil((camera * offset + width + step) / step)
  for (let i = first; i < last; i += 1) paint(i * step - camera * offset, i)
}

function paintedShip(ctx, x, y, scale = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  polygon(ctx, [[-95, -9], [100, -9], [82, 19], [-72, 19]], '#1b6572')
  polygon(ctx, [[-95, -15], [105, -15], [100, -8], [-95, -8]], '#b7dcc9')
  stroke(ctx, [[-80, 11], [84, 11]], '#3b9a9c', 4)
  stroke(ctx, [[-79, -22], [78, -22]], '#d2e8d4', 2)
  polygon(ctx, [[-35, -18], [-27, -50], [34, -50], [54, -18]], '#f3e6c6')
  polygon(ctx, [[-23, -45], [30, -45], [43, -28], [-29, -28]], '#346784')
  stroke(ctx, [[-7, -44], [-10, -29]], '#b6d8d2', 2)
  stroke(ctx, [[14, -44], [16, -29]], '#b6d8d2', 2)
  stroke(ctx, [[21, -49], [21, -72], [39, -72]], '#3e606a', 3)
  oval(ctx, 39, -72, 11, 11, '#ffde7a3d')
  oval(ctx, 39, -72, 4, 4, '#fff2a1')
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

function propLabel(ctx, text, x, y, color = '#f7ffe9', size = 12) {
  ctx.font = `850 ${size}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

function requirementsOffice(ctx, width, field, ground, camera) {
  const paint = ctx.createLinearGradient(0, 0, 0, ground)
  paint.addColorStop(0, '#52788e')
  paint.addColorStop(.62, '#92bdbd')
  paint.addColorStop(1, '#c8dbc6')
  ctx.fillStyle = paint
  ctx.fillRect(0, 0, width, field)
  ctx.fillStyle = '#668591'
  ctx.fillRect(0, ground - 13, width, field - ground + 13)
  drawRange(camera, width, 342, .39, (x, index) => {
    const top = ground - 227
    round(ctx, x + 12, top + 4, 314, 151, 7, '#29475e52')
    round(ctx, x + 8, top, 314, 148, 7, '#3c6072')
    if (wrap(index, 2) === 0) {
      round(ctx, x + 14, top + 6, 302, 135, 4, '#dae4d3')
      round(ctx, x + 25, top + 16, 137, 24, 4, '#557d79')
      propLabel(ctx, '선주 요구 검토', x + 93, top + 32, '#f4f4d9', 13)
      for (const [i, label] of ['POR', 'POS', 'BS', '계약서'].entries()) {
        const left = x + 25 + i * 69
        round(ctx, left, top + 52, 57, 36, 3, ['#d8ba89', '#acc8c7', '#c0d19e', '#dbc1af'][i])
        stroke(ctx, [[left + 10, top + 79], [left + 44, top + 79]], '#63817e9c', 1)
        propLabel(ctx, label, left + 28, top + 72, '#365660', 12)
      }
      stroke(ctx, [[x + 33, top + 101], [x + 83, top + 109], [x + 279, top + 109], [x + 267, top + 124],
        [x + 60, top + 124], [x + 33, top + 101]], '#648e8d', 2)
      stroke(ctx, [[x + 102, top + 108], [x + 116, top + 96], [x + 173, top + 96], [x + 189, top + 108]], '#648e8d', 1.4)
      stroke(ctx, [[x + 41, top + 119], [x + 285, top + 119]], '#7da5a19c', 1)
    } else {
      round(ctx, x + 14, top + 6, 302, 135, 4, '#b5d4d4')
      polygon(ctx, [[x + 15, top + 109], [x + 81, top + 78], [x + 142, top + 105],
        [x + 231, top + 75], [x + 315, top + 98], [x + 315, top + 140], [x + 15, top + 140]], '#83b0b9')
      polygon(ctx, [[x + 183, top + 6], [x + 222, top + 6], [x + 140, top + 140], [x + 101, top + 140]], '#d8ebe551')
      stroke(ctx, [[x + 113, top + 7], [x + 113, top + 139]], '#507683', 4)
      stroke(ctx, [[x + 218, top + 7], [x + 218, top + 139]], '#507683', 4)
      stroke(ctx, [[x + 16, top + 65], [x + 314, top + 65]], '#507683', 4)
    }
    const desk = ground - 51
    polygon(ctx, [[x + 34, desk], [x + 304, desk], [x + 324, desk + 13], [x + 18, desk + 13]], '#ad987f')
    round(ctx, x + 24, desk + 11, 292, 8, 2, '#73818a')
    stroke(ctx, [[x + 47, desk + 18], [x + 47, ground - 9], [x + 288, ground - 9], [x + 288, desk + 18]], '#536e7f', 5)
    polygon(ctx, [[x + 130, desk - 4], [x + 218, desk - 4], [x + 230, desk + 6], [x + 117, desk + 6]], '#d9e1ce')
    round(ctx, x + 268, desk - 20, 20, 22, 3, '#4d7886')
    round(ctx, x + 288, desk - 16, 13, 18, 3, '#7d9997')
    stroke(ctx, [[x + 89, desk], [x + 89, desk - 31], [x + 110, desk - 43], [x + 128, desk - 31]], '#617c84', 3)
    stroke(ctx, [[x + 119, desk - 31], [x + 138, desk - 31]], '#f0c38b', 5)
  })
}

function detailedOffice(ctx, width, field, ground, camera, sheets) {
  const wall = ctx.createLinearGradient(0, 0, 0, ground)
  wall.addColorStop(0, '#102b44')
  wall.addColorStop(1, '#3c7886')
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, width, field)
  ctx.fillStyle = '#233f52'
  ctx.fillRect(0, ground - 19, width, field - ground + 19)
  drawRange(camera, width, 386, .58, (x, index) => {
    const y = ground - 226 + wrap(index, 2) * 6
    round(ctx, x + 21, y + 6, 354, 202, 7, '#0e263d9c')
    ctx.drawImage(sheets[wrap(index, sheets.length)], x + 16, y, 354, 202)
    round(ctx, x + 158, y - 2, 71, 5, 2, '#84a9b6')
    stroke(ctx, [[x + 8, ground - 18], [x + 376, ground - 18]], '#81a5ae', 2)
  })
}

function trialStation(ctx, x, lampOn) {
  round(ctx, x - 54, -135, 108, 70, 7, '#16394d')
  round(ctx, x - 49, -130, 98, 60, 5, '#244e61')
  propLabel(ctx, '작업등 시험', x - 6, -110, '#d2e9e8')
  oval(ctx, x + 33, -111, 8, 8, lampOn ? '#98f9b4' : '#a36764')
  propLabel(ctx, lampOn ? '켜짐' : '꺼짐', x, -86, lampOn ? '#adf9ce' : '#ffbd9c', 18)
  stroke(ctx, [[x - 31, -66], [x - 31, -18], [x + 31, -18], [x + 31, -66]], '#527482', 4)
}

function trialBridge(ctx, width, ground, camera) {
  ctx.fillStyle = '#203849db'
  ctx.fillRect(0, 0, width, 24)
  drawRange(camera, width, 305, .58, (x, index) => {
    polygon(ctx, [[x + 1, 12], [x + 15, 12], [x + 65, ground], [x + 50, ground]], '#274656b0')
    round(ctx, x + 25, 7, 31, 7, 3, wrap(index, 2) ? '#87dcb4' : '#ffd9a2')
  })
}

function flyingPaper(ctx, obstacle, position, reduce) {
  const { x, bottom, age } = position
  const { width, height, overhead, label } = obstacle
  const y = -bottom - height / 2
  const accent = overhead ? '#a0e7d9' : '#ffd196'
  stroke(ctx, [[x + width / 2 + 8, y - 5], [x + width / 2 + 47, y - 5]], '#f4ffff9c', 2.2)
  stroke(ctx, [[x + width / 2 + 5, y + 4], [x + width / 2 + 34, y + 4]], '#cdeaeeb8', 1.5)
  ctx.save()
  ctx.translate(x, y)
  if (!reduce) ctx.rotate(.08 * Math.sin(age * 12) + .035)
  round(ctx, -width / 2 - 2, -height / 2 - 1, width + 4, height + 3, 4, '#233e53')
  round(ctx, -width / 2, -height / 2, width, height, 3, '#fff6dc')
  round(ctx, -width / 2 + 2, -height / 2 + 2, 14, height - 4, 2, accent)
  polygon(ctx, [[width / 2 - 8, -height / 2], [width / 2, -height / 2 + 7], [width / 2 - 8, -height / 2 + 7]], '#b7ccc2')
  propLabel(ctx, overhead ? '↓' : '↑', -width / 2 + 9, 4.5, '#28414f', 13)
  propLabel(ctx, label, 7.8, 4, '#243b4d', label === '계약서' ? 11.5 : 15)
  ctx.restore()
}

function obstacleArt(ctx, obstacle, position, reduce) {
  const { x, bottom } = position
  if (obstacle.kind === 'paper') {
    flyingPaper(ctx, obstacle, position, reduce)
    return
  }
  const y = -bottom
  const left = x - obstacle.width / 2
  const width = obstacle.width
  const height = obstacle.height
  if (obstacle.kind === 'beam') {
    stroke(ctx, [[left + 4, y - height - 30], [left + 4, y - height], [left + width - 4, y - height], [left + width - 4, y - height - 30]], '#779097', 3)
    round(ctx, left, y - height, width, height, 4, '#213c50')
    stroke(ctx, [[left + 3, y - 4], [left + width - 3, y - 4]], '#ffc175', 4)
    propLabel(ctx, '↓ 슬라이드', x, y - 10, '#fff0c2', 10)
    return
  }
  if (obstacle.look === 'spec' || obstacle.look === 'reel') {
    round(ctx, left, y - height, width, height, 4, '#20394f')
    round(ctx, left + 4, y - height + 4, width - 8, height - 8, 3, '#3d6b7d')
    if (obstacle.look === 'reel') {
      oval(ctx, x, y - height * .46, width * .35, height * .32, '#e4bd82')
      oval(ctx, x, y - height * .46, width * .2, height * .17, '#36556c')
    } else propLabel(ctx, obstacle.label, x, y - height * .44, '#e2ffec')
    return
  }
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
  if (obstacle.look === 'test') {
    round(ctx, left + 9, y - height + 8, width - 18, 13, 3, '#16384b')
    propLabel(ctx, '시험', x, y - height + 18, '#c4f4df', 9)
  } else if (obstacle.look === 'cable') {
    stroke(ctx, [[x - 7, y - height * .55], [x, y - height * .65], [x + 7, y - height * .53]], '#bbedd9', 3)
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

const runnerInk = '#192733'
const hairInk = '#302735'

function runnerHead(ctx, x, y, runner, scale = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  const longHair = runner.hair === 'bob'
  const swept = runner.hair === 'sweep'
  if (longHair) {
    round(ctx, -13, -7, 19, 21, [7, 5, 8, 8], runnerInk)
    round(ctx, -11.7, -7, 17, 19, [7, 5, 7, 6], '#654051')
  }
  oval(ctx, .1, -.1, 12.6, 11.1, runnerInk)
  oval(ctx, 2, 0, 11, 9.7, runner.skin)
  oval(ctx, 11.7, 1.2, 2.9, 2.6, runner.skin)
  oval(ctx, -9, 2.3, 3.8, 3.9, runner.skin)
  oval(ctx, -9.4, 2.7, 1.4, 2, '#c47b6b')
  polygon(ctx, [[-10, -7], [9, -8], [5, -3.9], [-1, -2.8], [-4.1, 1.2], [-7.6, -.4], [-9.4, -.4]], hairInk)
  if (longHair) {
    round(ctx, -12.4, -4, 4.7, 16, [2, 3, 3, 4], '#512f43')
    stroke(ctx, [[-10.6, 1.3], [-10.6, 6.4], [-9.5, 8.6]], '#8b5d6b', 1.15)
  } else if (runner.hair === 'part') {
    polygon(ctx, [[-8, -5.1], [2.3, -5.4], [-1.3, -.8], [-3, -2.7], [-6.9, -.8]], '#564050')
  }
  oval(ctx, -.4, 4, 2.25, 1.35, '#e9927b')
  stroke(ctx, [[6, 5.6], [8.3, 6.35], [10.4, 5.2]], '#9c524a', 1.05)
  if (runner.hair === 'frames') {
    round(ctx, .2, -3.7, 7.9, 7.5, 1.65, '#302831')
    round(ctx, 8.5, -3.6, 6, 7.1, 1.45, '#302831')
    stroke(ctx, [[-5, -2], [.6, -.8], [12, -.8]], '#302831', 1.6)
    round(ctx, 1.9, -2.5, 4.7, 4.9, .75, '#f6ddbd')
    round(ctx, 9.7, -2.4, 3.6, 4.6, .65, '#f6ddbd')
    oval(ctx, 5.25, -.1, .95, 1.6, runnerInk)
    oval(ctx, 12, -.1, .75, 1.45, runnerInk)
  } else {
    oval(ctx, 4.2, -.75, 1.85, 2.7, '#fff6dc')
    oval(ctx, 10.2, -.95, 1.48, 2.45, '#fff6dc')
    oval(ctx, 4.8, -.6, 1.16, 2.1, runnerInk)
    oval(ctx, 10.7, -.8, .98, 1.92, runnerInk)
    if (longHair) stroke(ctx, [[2.65, -2.2], [3.6, -3.55], [5.4, -3.25]], hairInk, .95)
  }

  const capX = swept ? -17 : -13.7
  const capY = swept ? -1.5 : 0
  const capWidth = swept ? 22.5 : 27.9
  round(ctx, capX, -18.2 + capY, capWidth, 13.9, [10, 11, 2, 2], runnerInk)
  round(ctx, capX + 1.2, -17 + capY, capWidth - 2.4, 11.8, [9, 9, 1, 1], runner.helmet)
  round(ctx, capX + 6.1, -16.4 + capY, 6, 5.6, [3, 2, 1, 1], '#ffffff47')
  round(ctx, capX - 1, -8.6 + capY, capWidth + 4, 4.1, 2, runnerInk)
  round(ctx, capX, -8.5 + capY, capWidth + 1.9, 2.7, 1.2, runner.visor)
  if (swept) {
    ctx.beginPath()
    ctx.moveTo(-3, -4)
    ctx.bezierCurveTo(-4, -10, 1, -15, 8, -17.4)
    ctx.quadraticCurveTo(12, -18.9, 15.5, -21)
    ctx.quadraticCurveTo(17, -12, 11.5, -7)
    ctx.quadraticCurveTo(4, -6.6, -3, -4)
    ctx.fillStyle = hairInk
    ctx.fill()
    stroke(ctx, [[3.9, -10.4], [8.4, -13.4], [12.2, -15.4]], '#815449', 1.4)
  }
  ctx.restore()
}

function limb(ctx, points, fill, width) {
  stroke(ctx, points, runnerInk, width + 2.3)
  stroke(ctx, points, fill, width)
}

function boot(ctx, x, y, fill) {
  round(ctx, x - 4, y - 5.3, 13, 7, 2.8, runnerInk)
  round(ctx, x - 2.7, y - 4.9, 10.6, 4.25, [2, 3, 2, 1], fill)
  round(ctx, x + 2, y - 4.6, 3.7, 1.55, .7, '#e8c5a2')
}

function avatar(ctx, x, y, pose, runner) {
  const stride = pose.still ? 0 : pose.air ? .72 : Math.sin(pose.time * (pose.fast ? 21 : 16))
  const bob = pose.air || pose.slide ? 0 : Math.abs(stride) * 1.6
  ctx.save()
  ctx.translate(x, y - bob)
  if (pose.scale) ctx.scale(pose.scale, pose.scale)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (pose.ghost) ctx.globalAlpha = .38
  if (pose.slide) {
    limb(ctx, [[-2, -9], [-13, -5], [-21, -4]], runner.shade, 6)
    boot(ctx, -22, -2, '#9b6a50')
    limb(ctx, [[-6, -8], [5, -11]], runner.suit, 11)
    stroke(ctx, [[-2, -12], [3, -13.3]], runner.tint, 2.5)
    limb(ctx, [[6, -10], [13, -6], [21, -8]], runner.skin, 4.4)
    runnerHead(ctx, 14.8, -11, runner, .74)
    ctx.restore()
    return
  }

  const hip = -14.5 * runner.legLength
  const shoulder = hip - 15.5
  const roll = pose.roll ?? 0
  const tuck = Math.sin(roll * Math.PI)
  if (roll) {
    const pivotY = shoulder + 3
    ctx.translate(2, pivotY)
    ctx.rotate(roll * 2 * Math.PI)
    ctx.translate(-2, -pivotY)
  }
  ctx.rotate(pose.hurt ? -.14 : pose.air ? .11 : .045)
  const body = 9.8 * runner.build
  const lead = stride * 10
  const heel = pose.air ? 7 : Math.abs(stride) * 5
  const backX = pose.still ? -6 : -lead - 3 + tuck * 10
  const frontX = pose.still ? 4 : lead + 2.5 - tuck * 2
  const backY = -2 - (stride > 0 ? heel : 0) - tuck * 7
  const frontY = -2 - (stride < 0 ? heel : 0) - tuck * 12
  limb(ctx, [
    [-4, hip], [backX * .66 + tuck * 2, hip * .49 - heel * .3 - tuck * 4], [backX, backY],
  ], runner.shade, 6 * runner.build)
  boot(ctx, backX, backY, '#765447')
  limb(ctx, [[3.4, hip], [frontX * .6 + 2 + tuck * 4, hip * .51 - tuck * 8], [frontX, frontY]], runner.suit, 6.5 * runner.build)
  boot(ctx, frontX, frontY, '#ac7650')

  limb(ctx, [
    [-body + 2, shoulder + 4],
    [-body - 3 - lead * .5 + tuck * 8, shoulder + 11],
    [-body - 6 - lead * .35 + tuck * 13, shoulder + 10 - heel * .4 + tuck * 6],
  ], runner.skin, 4.8)
  round(ctx, -body - 1, shoulder, 2 * body + 2, 17.8, [6, 6, 4, 4], runnerInk)
  round(ctx, -body + .35, shoulder + .9, 2 * body - .7, 15.6, [5, 5, 4, 3], runner.suit)
  round(ctx, -body + 2.8, shoulder + 2.6, 3.4, 11.1, 1.2, runner.tint)
  round(ctx, body - 6, shoulder + 2.6, 3.5, 11.1, 1.2, runner.tint)
  round(ctx, -body + 1.2, shoulder + 12.3, 2 * body - 2.3, 2.2, 1, runner.shade)
  round(ctx, -.8, shoulder + 6.2, 3, 2.6, .7, '#edf1dc')

  runnerHead(ctx, 1.8, shoulder - 6.8 + tuck * 2, runner)
  limb(ctx, [
    [body - 1, shoulder + 5],
    [body + 4 + lead * .48 - tuck * 3, shoulder + 10],
    [body + 7 + lead * .5 - tuck * 7, shoulder + 7.5 - heel * .55 + tuck * 9],
  ], runner.skin, 5.2)
  if (pose.cargo === 'production') {
    round(ctx, -body - 9, shoulder + 2, 14, 16, 3, runnerInk)
    round(ctx, -body - 8, shoulder + 3, 12, 14, 2, '#bd855a')
    stroke(ctx, [[-body - 4, shoulder + 5], [-body - 4, shoulder + 15]], '#f7cb88', 2.4)
  } else if (pose.cargo) {
    round(ctx, -body - 6, shoulder + 4, 9, 12.5, 1.6, runnerInk)
    round(ctx, -body - 5, shoulder + 5, 7, 10.5, 1, pose.cargo === 'detail' ? '#91ddeb' : '#f2e4bb')
    stroke(ctx, [[-body - 3, shoulder + 8], [-body, shoulder + 8]], '#527284', .9)
  }
  ctx.restore()
}

export function paintRunner(canvas, runner, faceOnly = false) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.translate(canvas.width / 2, canvas.height * (faceOnly ? .57 : .9))
  const scale = canvas.height / (faceOnly ? 40 : 72)
  ctx.scale(scale, scale)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (faceOnly) runnerHead(ctx, -1, 0, runner)
  else {
    oval(ctx, 0, 1.7, 19, 3.05, '#071c374a')
    avatar(ctx, -1, 0, { still: true }, runner)
  }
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
  ctx.fillText('보고', x, -124)
}

function handoffSign(ctx, x) {
  stroke(ctx, [[x + 20, -5], [x + 20, -78], [x - 10, -78]], '#3f6579', 3.6)
  round(ctx, x - 41, -91, 62, 23, 4, '#1d6262')
  propLabel(ctx, '인계', x - 10, -75, '#e1ffdb', 12)
}

export function mountTrack(canvas, reduce, record) {
  const ctx = canvas.getContext('2d')
  const ghostRunner = findRunner(record?.runner)
  let size
  let particles = []
  let blueprints
  let supportShip
  let airRollStart = -Infinity
  let departure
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
      if (event === 'air' && !reduce) airRollStart = run.motionTime
      if (event === 'dismount' && !reduce) departure = { x: run.x + 24, y: -run.y, at: run.motionTime }
      const skill = `${run.runner?.id}:${event}`
      const activeSkill = skill === 'gu:jump' || skill === 'kim:slide' || skill === 'jo:bolt'
      const rideEvent = ['board', 'board-flip', 'ultimate', 'dash-evade', 'ultimate-guard'].includes(event)
      const color = activeSkill ? run.runner.tint : rideEvent ? run.ship.tint
        : { bolt: '#ffd276', land: '#dcf5e2', air: '#fff0bd', hit: '#ff9c78', shortcut: '#85f1db', fall: '#aae6f2', slide: '#b2e1d9' }[event]
      if (reduce || !color) return
      for (let i = 0; i < 6; i += 1) {
        particles.push({ x: run.x, y: run.y + (event === 'bolt' || rideEvent ? 24 : 4), at: run.time,
          vx: -94 + i * 24, vy: 43 + Math.sin(i) * 65, color })
      }
    },
    draw(run) {
      const { width, height, ratio } = size
      const desiredWidth = width < 550 ? 475 : Math.min(820, width * 1.09)
      const scale = Math.min(width / desiredWidth, height / 345)
      const worldWidth = width / scale
      const field = height / scale
      const ground = field * .73 + Math.max(0, run.y + 60 - field * .7) * .55
      const camera = run.x - worldWidth * .24
      ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0)
      if (run.stage === 0) requirementsOffice(ctx, worldWidth, field, ground, camera)
      else if (run.stage === 1) detailedOffice(ctx, worldWidth, field, ground, camera, blueprints ??= makeBlueprintSheets())
      else drawHarbor(ctx, worldWidth, field, ground, camera, run.motionTime, inks[run.stage === 3 || run.course.id === 'quay' ? 'evening' : 'day'])
      if (run.stage === 3) trialBridge(ctx, worldWidth, ground, camera)
      ctx.save()
      ctx.translate(-camera, ground)
      for (const deck of run.course.surfaces) drawDeck(ctx, deck, camera, worldWidth)
      for (const deck of run.course.decks) {
        if (!deck.fast && Math.abs(deck.start - camera - worldWidth / 2) < worldWidth / 2) directionSign(ctx, deck.start + 32, deck.height)
      }
      for (const [index, obstacle] of run.course.hazards.entries()) {
        const impact = run.breaches.get(index)
        const position = impact ?? obstaclePosition(run, obstacle)
        if (!position || position.x < camera - 110 || position.x > camera + worldWidth + 110) continue
        if (impact) paintBreach(ctx, obstacle, impact, run.motionTime, run.ship.tint, reduce)
        else obstacleArt(ctx, obstacle, position, reduce)
      }
      for (const [index, part] of run.course.bolts.entries()) {
        if (run.collected.has(index) || part.x < camera - 20 || part.x > camera + worldWidth + 20) continue
        nut(ctx, part, reduce ? 0 : run.time, index)
      }
      for (const [index, potion] of (run.course.potions ?? []).entries()) {
        if (run.potions.has(index) || potion.x < camera - 25 || potion.x > camera + worldWidth + 25) continue
        paintPotion(ctx, potion, run.motionTime, reduce)
      }
      if (run.course.length - 100 < camera + worldWidth) finishGate(ctx, run.course.length)
      const handoff = run.course.stops[run.stage]
      if (run.quizzes[run.stage] && handoff > camera - 60 && handoff < camera + worldWidth + 60) handoffSign(ctx, handoff)
      const station = run.course.length - 395
      if (station > camera - 60 && station < camera + worldWidth + 60) trialStation(ctx, station, run.course.lampOn)
      const prior = ghostPosition(record?.ghost, run.time)
      if (prior && prior.x > camera - 50 && prior.x < camera + worldWidth + 50 && prior.y > -60) {
        avatar(ctx, prior.x, -prior.y, { air: prior.y > 6, time: reduce ? 0 : run.time, slide: prior.slide, ghost: true }, ghostRunner)
      }
      if (run.recovery <= 0) {
        const power = activeUltimate(run)
        const boarding = isBoarding(run)
        if (departure) {
          const age = run.motionTime - departure.at
          if (age < .34) {
            ctx.save()
            ctx.globalAlpha = (1 - age / .34) * .8
            paintShipSprite(ctx, supportShip, departure.x + age * (run.vx + 230), departure.y + 26 * age, 192)
            ctx.restore()
          } else departure = null
        }
        if (run.ride) {
          supportShip ??= makeShipSprite(run.ship)
          const submerged = isEvading(run, power) || run.ship.ultimate.id === 'dive'
          const pilot = paintRide(ctx, run, supportShip, boarding, submerged, reduce)
          if (boarding) {
            const approach = (run.motionTime - run.ride.startedAt) / boardingTime
            const roll = reduce ? 0 : Math.max(0, (approach - boardingKick) / (1 - boardingKick))
            avatar(ctx, run.x + (pilot.x - run.x) * approach ** 3, -run.y - 24 * approach ** 2,
              { air: true, roll, scale: 1 - .28 * approach, cargo: jobs[run.stage].id }, run.runner)
          } else avatar(ctx, pilot.x, pilot.y, { still: true, scale: .72 }, run.runner)
        } else {
          if (run.floor) oval(ctx, run.x, -run.y + 1, 15, 3, '#102c4066')
          if (run.guardUntil > run.motionTime) {
            oval(ctx, run.x, -run.y - 23, 26, 31, '#c1ffb13b')
            ctx.beginPath()
            ctx.ellipse(run.x, -run.y - 23, 26, 31, .12, -.32, Math.PI * 1.68)
            ctx.strokeStyle = '#d9ffbd'
            ctx.lineWidth = 2
            ctx.stroke()
          }
          const progress = (run.motionTime - airRollStart) / airRollDuration
          const roll = !run.floor && run.jumps === 2 && progress < 1 ? progress : 0
          avatar(ctx, run.x, -run.y, {
            air: !run.floor, fast: run.floor?.fast, time: reduce ? 0 : run.motionTime, hurt: run.hurt > 0,
            cargo: jobs[run.stage].id, slide: isSliding(run), roll }, run.runner)
        }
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
