// 잠수함 도면: 3D 정측면 그림을 청사진처럼 깔고, 장착한 모듈 자리만 실제 색으로 보여 준다.
import { sToX } from '../submarine/geometry.js'
import { subSprite } from './sub-sprite.js'

// 모듈별 영역(s: 선수에서 길이 비율, h: 지름 단위 높이)
function regions(cls) {
  const sailA = cls.sail.at - .012
  const sailB = cls.sail.at + cls.sail.chord + .015
  return {
    sonar: [[-.02, .085, -.7, .7]],
    pressure: [[.085, .72, -.7, .62]],
    battery: [[.44, .68, -.5, -.08]],
    tiles: [[.72, .87, -.7, .62]],
    rudder: [[.87, .955, -1.2, 1.2]],
    propulsor: [[.955, 1.03, -.6, .6]],
    sail: [[sailA, sailB, .5, 1.16]],
    planes: [[cls.sail.at + cls.sail.chord * .02, cls.sail.at + cls.sail.chord * .36, .78, .92]],
    mast: [[sailA, sailB, 1.16, 2.2]],
  }
}

let blueprints = new Map()

function blueprint(sprite) {
  if (blueprints.has(sprite)) return blueprints.get(sprite)
  const canvas = document.createElement('canvas')
  canvas.width = sprite.canvas.width
  canvas.height = sprite.canvas.height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(sprite.canvas, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = 'rgba(150,215,235,.26)'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  blueprints.set(sprite, canvas)
  return canvas
}

export function planSprite(sub, tail, width = 1280, height = 460) {
  return subSprite(sub.cls, { view: 'side', tail, width, height, masts: true })
}

/** 모듈 자리를 도면 비율(0~1)로 돌려준다. */
export function stationPoint(sub, spot, tail) {
  const station = { ...spot, ...(sub.spots?.[spot.id] ?? {}) }
  const sprite = planSprite(sub, tail)
  if (!sprite) return { x: station.s, y: .5 - station.h * .2 }
  const { cls } = sub
  const [px, py] = sprite.bounds.project(sToX(cls, station.s * cls.length), station.h * cls.beam)
  return { x: px / sprite.canvas.width, y: py / sprite.canvas.height }
}

function regionRect(sprite, cls, [s0, s1, h0, h1]) {
  const [xa, ya] = sprite.bounds.project(sToX(cls, s0 * cls.length), h1 * cls.beam)
  const [xb, yb] = sprite.bounds.project(sToX(cls, s1 * cls.length), h0 * cls.beam)
  return [Math.min(xa, xb), Math.min(ya, yb), Math.abs(xb - xa), Math.abs(yb - ya)]
}

export function paintSubPlan(canvas, sub, { installed = [], preview = '', tail = sub.cls.tail } = {}) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const sprite = planSprite(sub, tail)
  if (!sprite) return
  const complete = installed.length >= sub.parts.length
  const scale = Math.min(canvas.width / sprite.canvas.width, canvas.height / sprite.canvas.height)
  const w = sprite.canvas.width * scale
  const h = sprite.canvas.height * scale
  ctx.save()
  ctx.translate((canvas.width - w) / 2, (canvas.height - h) / 2)
  ctx.scale(scale, scale)
  if (complete) {
    ctx.drawImage(sprite.canvas, 0, 0)
  } else {
    ctx.drawImage(blueprint(sprite), 0, 0)
    const zones = regions(sub.cls)
    for (const id of [...installed, preview].filter(Boolean)) {
      if (id === 'battery') continue
      for (const zone of zones[id] ?? []) {
        const [x, y, rw, rh] = regionRect(sprite, sub.cls, zone)
        ctx.save()
        ctx.beginPath()
        ctx.rect(x, y, rw, rh)
        ctx.clip()
        ctx.globalAlpha = id === preview && !installed.includes(id) ? .55 : 1
        ctx.drawImage(sprite.canvas, 0, 0)
        ctx.restore()
      }
    }
  }
  // 축전지 구획은 단면처럼 색 띠로 표시
  for (const id of ['battery']) {
    if (!installed.includes(id) && preview !== id) continue
    const [x, y, rw, rh] = regionRect(sprite, sub.cls, regions(sub.cls).battery[0])
    ctx.fillStyle = preview === id && !installed.includes(id) ? 'rgba(255,170,100,.35)' : 'rgba(255,150,90,.55)'
    ctx.fillRect(x, y, rw, rh)
    ctx.strokeStyle = 'rgba(255,220,180,.8)'
    ctx.lineWidth = 3
    ctx.strokeRect(x, y, rw, rh)
    ctx.fillStyle = 'rgba(255,240,220,.9)'
    for (let i = 1; i < 6; i += 1) ctx.fillRect(x + rw * i / 6 - 2, y + 6, 4, rh - 12)
  }
  if (installed.includes('tiles') && !complete) {
    const [x, y, rw, rh] = regionRect(sprite, sub.cls, [.085, .87, -.55, .55])
    ctx.strokeStyle = 'rgba(160,230,255,.35)'
    ctx.lineWidth = 1
    for (let gx = x; gx < x + rw; gx += 18) { ctx.beginPath(); ctx.moveTo(gx, y + rh * .3); ctx.lineTo(gx, y + rh * .7); ctx.stroke() }
  }
  ctx.restore()
}

/** 부품 카드용 그림: 도면에서 해당 영역을 잘라 확대한다. */
export function paintSubPart(canvas, sub, partId, tail = sub.cls.tail) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const sprite = planSprite(sub, tail)
  if (!sprite) return
  if (partId === 'battery') {
    const cw = canvas.width
    const ch = canvas.height
    ctx.fillStyle = '#ff9a5c'
    ctx.strokeStyle = '#ffe0c0'
    ctx.lineWidth = Math.max(2, cw / 60)
    for (let i = 0; i < 4; i += 1) {
      const bx = cw * (.14 + i * .19)
      ctx.fillRect(bx, ch * .3, cw * .15, ch * .46)
      ctx.strokeRect(bx, ch * .3, cw * .15, ch * .46)
      ctx.fillStyle = '#ffe0c0'
      ctx.fillRect(bx + cw * .045, ch * .24, cw * .06, ch * .06)
      ctx.fillStyle = '#ff9a5c'
    }
    return
  }
  const zones = regions(sub.cls)
  const zone = partId === 'tiles' ? [.2, .5, -.6, .6] : partId === 'pressure' ? [.1, .72, -.7, .7] : zones[partId][0]
  let [x, y, rw, rh] = regionRect(sprite, sub.cls, zone)
  const pad = Math.max(rw, rh) * .18
  x -= pad; y -= pad; rw += pad * 2; rh += pad * 2
  const k = Math.min(canvas.width / rw, canvas.height / rh)
  const dx = (canvas.width - rw * k) / 2
  const dy = (canvas.height - rh * k) / 2
  ctx.drawImage(sprite.canvas, x, y, rw, rh, dx, dy, rw * k, rh * k)
  if (partId === 'tiles') {
    ctx.strokeStyle = 'rgba(170,235,255,.5)'
    ctx.lineWidth = 1
    for (let gx = 0; gx < canvas.width; gx += canvas.width / 9) { ctx.beginPath(); ctx.moveTo(gx, canvas.height * .3); ctx.lineTo(gx, canvas.height * .7); ctx.stroke() }
  }
}
