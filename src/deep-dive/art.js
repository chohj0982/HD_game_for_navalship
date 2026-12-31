// 딥 다이브 화면 그리기. 배경과 장애물은 2D 캔버스, 잠수함은 3D 함형을 렌더링한 그림을 쓴다.
import { seabedAt, viewDepth } from './courses.js'
import { activePower, ghostPosition, hazardBottom, inLayer, pingCountdown, pingWarn, subBody } from './model.js'
import { capsuleDepth, capsuleThemes } from './ultimates.js'
import { subSprite } from './sub-sprite.js'

const sky = 64
const palettes = {
  day: { skyTop: '#8fd0ef', skyBottom: '#d6eef4', surface: '#5ec4dd', shallow: '#2d8fb4', deep: '#0b3550', abyss: '#061c2c', sand: '#6b6450', sandDark: '#3d3a2f', haze: 'rgba(210,240,255,.08)' },
  night: { skyTop: '#0c1830', skyBottom: '#2a3b5c', surface: '#2a6f8f', shallow: '#164f6d', deep: '#082638', abyss: '#03111c', sand: '#3f4140', sandDark: '#232726', haze: 'rgba(150,200,255,.05)' },
}

function spriteFor(sub, tail) {
  if (!sub) return null
  return subSprite(sub.cls, { view: 'run', tail, width: 640, height: 198 })
}

export function drawSub(ctx, sprite, x, y, length, angle = 0, alpha = 1) {
  if (!sprite) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#4a545e'
    ctx.beginPath()
    ctx.ellipse(x, y, length / 2, length * .1, angle, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    return
  }
  const { canvas, bounds } = sprite
  const pixels = bounds.bowX - bounds.sternX
  const k = length / pixels
  const centerX = (bounds.bowX + bounds.sternX) / 2
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.drawImage(canvas, -centerX * k, -bounds.axisY * k, canvas.width * k, canvas.height * k)
  ctx.restore()
}

function waterGradient(ctx, palette, depthToY, width) {
  const gradient = ctx.createLinearGradient(0, depthToY(0), 0, depthToY(viewDepth))
  gradient.addColorStop(0, palette.shallow)
  gradient.addColorStop(.45, palette.deep)
  gradient.addColorStop(1, palette.abyss)
  ctx.fillStyle = gradient
  ctx.fillRect(0, depthToY(0), width, depthToY(viewDepth + 80) - depthToY(0))
}

function drawSky(ctx, palette, width, camera, stage, night, time) {
  const gradient = ctx.createLinearGradient(0, -sky, 0, 0)
  gradient.addColorStop(0, palette.skyTop)
  gradient.addColorStop(1, palette.skyBottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, -sky, width, sky)
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,.7)'
    for (let i = 0; i < 26; i += 1) {
      const sx = ((i * 157.3 - camera * .05) % (width + 40) + width + 40) % (width + 40) - 20
      ctx.fillRect(sx, -sky + 6 + (i * 37 % 40), 1.4, 1.4)
    }
  }
  // 먼 해안선과 조선소 크레인 실루엣(시차)
  ctx.fillStyle = night ? '#1b2944' : '#9cc3cf'
  const far = camera * .12
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (let x = 0; x <= width + 40; x += 40) {
    const wx = x + far
    ctx.lineTo(x, -8 - 10 * Math.abs(Math.sin(wx * .004)) - 6 * Math.abs(Math.sin(wx * .013)))
  }
  ctx.lineTo(width + 40, 0)
  ctx.fill()
  if (stage === 0) {
    ctx.strokeStyle = night ? '#34476a' : '#7aa3b2'
    ctx.lineWidth = 3
    for (const base of [180, 520, 900, 1320]) {
      const cx = base - camera * .35
      if (cx < -80 || cx > width + 80) continue
      ctx.beginPath()
      ctx.moveTo(cx, -2); ctx.lineTo(cx, -52); ctx.lineTo(cx + 54, -52); ctx.moveTo(cx - 18, -52); ctx.lineTo(cx, -52)
      ctx.moveTo(cx, -40); ctx.lineTo(cx + 28, -52)
      ctx.stroke()
    }
  }
  // 수면 물결
  ctx.fillStyle = palette.surface
  ctx.beginPath()
  ctx.moveTo(0, 2)
  for (let x = 0; x <= width + 12; x += 12) ctx.lineTo(x, Math.sin((x + camera) * .05 + time * 2.4) * 1.8)
  ctx.lineTo(width + 12, 6)
  ctx.lineTo(0, 6)
  ctx.fill()
}

function lightRays(ctx, width, camera, time, palette) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 6; i += 1) {
    const rx = ((i * 233 - camera * .3) % (width + 300) + width + 300) % (width + 300) - 150
    const sway = Math.sin(time * .5 + i) * 18
    const gradient = ctx.createLinearGradient(0, 0, 0, 220)
    gradient.addColorStop(0, palette.haze)
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(rx, 0); ctx.lineTo(rx + 40, 0); ctx.lineTo(rx + 110 + sway, 230); ctx.lineTo(rx + 30 + sway, 230)
    ctx.fill()
  }
  ctx.restore()
}

function thermocline(ctx, course, width, camera, time, active) {
  const [top, bottom] = course.thermo
  ctx.save()
  const gradient = ctx.createLinearGradient(0, top, 0, bottom)
  gradient.addColorStop(0, 'rgba(120,220,255,0)')
  gradient.addColorStop(.5, active ? 'rgba(140,230,255,.2)' : 'rgba(120,220,255,.11)')
  gradient.addColorStop(1, 'rgba(120,220,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, top, width, bottom - top)
  ctx.strokeStyle = 'rgba(170,235,255,.22)'
  ctx.setLineDash([6, 9])
  ctx.lineWidth = 1
  for (const d of [top + 6, bottom - 6]) {
    ctx.beginPath()
    for (let x = 0; x <= width; x += 16) ctx.lineTo(x, d + Math.sin((x + camera) * .02 + time) * 2.5)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.fillStyle = 'rgba(190,240,255,.55)'
  ctx.font = '600 9px system-ui, sans-serif'
  ctx.fillText('변온층 · 아래로 내려가면 수면 소나가 덜 들어요', 10, bottom + 11)
  ctx.restore()
}

function seabed(ctx, course, palette, width, camera) {
  ctx.fillStyle = palette.sandDark
  ctx.beginPath()
  ctx.moveTo(0, viewDepth + 120)
  for (let x = 0; x <= width + 10; x += 10) ctx.lineTo(x, seabedAt(course, x + camera))
  ctx.lineTo(width + 10, viewDepth + 120)
  ctx.fill()
  ctx.fillStyle = palette.sand
  ctx.beginPath()
  for (let x = 0; x <= width + 10; x += 10) ctx.lineTo(x, seabedAt(course, x + camera) + 1)
  for (let x = width + 10; x >= 0; x -= 10) ctx.lineTo(x, seabedAt(course, x + camera) + 7)
  ctx.fill()
  // 해초
  ctx.strokeStyle = 'rgba(80,140,90,.55)'
  ctx.lineWidth = 2
  for (let i = 0; i < 40; i += 1) {
    const wx = Math.floor(camera / 90) * 90 + i * 90 + (i * 37 % 50)
    const sx = wx - camera
    if (sx < -10 || sx > width + 10) continue
    const base = seabedAt(course, wx)
    ctx.beginPath()
    ctx.moveTo(sx, base)
    ctx.quadraticCurveTo(sx + 5, base - 10, sx - 2, base - 18 - (i % 3) * 5)
    ctx.stroke()
  }
}

function drawHazard(ctx, hazard, sx, time, course, night) {
  const bottom = hazard.kind === 'rock' ? seabedAt(course, hazard.x) + 30 : hazardBottom(hazard, time)
  const half = hazard.width / 2
  ctx.save()
  if (hazard.kind === 'pile') {
    const gradient = ctx.createLinearGradient(sx - half, 0, sx + half, 0)
    gradient.addColorStop(0, '#5d6a70'); gradient.addColorStop(.5, '#a8b3b5'); gradient.addColorStop(1, '#4b565c')
    ctx.fillStyle = gradient
    ctx.fillRect(sx - half, hazard.top, hazard.width, bottom - hazard.top)
    ctx.fillStyle = '#3f5c4b'
    for (let d = 12; d < bottom; d += 14) ctx.fillRect(sx - half, d, hazard.width, 3)
    ctx.fillStyle = '#e0a53d'
    ctx.fillRect(sx - half - 4, -10, hazard.width + 8, 6)
  } else if (hazard.kind === 'hook') {
    ctx.strokeStyle = '#2b3237'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(sx, hazard.top); ctx.lineTo(sx, bottom - 30); ctx.stroke()
    ctx.fillStyle = '#e39a3b'
    ctx.fillRect(sx - half, bottom - 30, hazard.width, 30)
    ctx.fillStyle = '#9d5d1f'
    ctx.fillRect(sx - half, bottom - 8, hazard.width, 8)
    ctx.strokeStyle = 'rgba(0,0,0,.35)'
    for (let i = 1; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(sx - half + i * hazard.width / 4, bottom - 30); ctx.lineTo(sx - half + i * hazard.width / 4, bottom - 8); ctx.stroke() }
    ctx.fillStyle = '#fff6'
    ctx.font = '700 8px system-ui'
    ctx.fillText('블록', sx - 9, bottom - 16)
  } else if (hazard.kind === 'net') {
    ctx.strokeStyle = night ? 'rgba(200,220,210,.45)' : 'rgba(230,240,220,.6)'
    ctx.lineWidth = 1
    for (let x = -half; x <= half; x += 10) { ctx.beginPath(); ctx.moveTo(sx + x, hazard.top); ctx.lineTo(sx + x + Math.sin(time + x) * 3, bottom); ctx.stroke() }
    for (let d = hazard.top; d <= bottom; d += 10) { ctx.beginPath(); ctx.moveTo(sx - half, d); ctx.lineTo(sx + half, d + Math.sin(time * 1.3 + d) * 2); ctx.stroke() }
    ctx.fillStyle = '#ff7b4a'
    for (let x = -half; x <= half; x += 18) { ctx.beginPath(); ctx.arc(sx + x, -2, 4, 0, Math.PI * 2); ctx.fill() }
  } else if (hazard.kind === 'keel') {
    ctx.fillStyle = night ? '#232b33' : '#39424b'
    ctx.beginPath()
    ctx.moveTo(sx - half, hazard.top)
    ctx.lineTo(sx + half, hazard.top)
    ctx.lineTo(sx + half - 18, bottom - 6)
    ctx.quadraticCurveTo(sx, bottom + 4, sx - half + 30, bottom - 6)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#8f3a32'
    ctx.beginPath()
    ctx.moveTo(sx - half + 4, 4); ctx.lineTo(sx + half - 4, 4); ctx.lineTo(sx + half - 18, bottom - 6)
    ctx.quadraticCurveTo(sx, bottom + 4, sx - half + 30, bottom - 6)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#c9a35a'
    ctx.fillRect(sx - half + 14, bottom - 22, 6, 16)
    ctx.fillStyle = 'rgba(255,255,255,.65)'
    ctx.font = '700 8px system-ui'
    ctx.fillText('상선 선저', sx - 18, 22)
  } else if (hazard.kind === 'rock') {
    ctx.fillStyle = night ? '#2b2f33' : '#4a4d4b'
    ctx.beginPath()
    ctx.moveTo(sx - half, bottom)
    ctx.lineTo(sx - half * .7, hazard.top + 30)
    ctx.lineTo(sx - half * .25, hazard.top + 6)
    ctx.lineTo(sx + half * .05, hazard.top)
    ctx.lineTo(sx + half * .45, hazard.top + 18)
    ctx.lineTo(sx + half * .8, hazard.top + 44)
    ctx.lineTo(sx + half, bottom)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.08)'
    ctx.beginPath(); ctx.moveTo(sx - half * .25, hazard.top + 6); ctx.lineTo(sx + half * .05, hazard.top); ctx.lineTo(sx, hazard.top + 40); ctx.fill()
  }
  ctx.restore()
}

function drawRing(ctx, ring, sx, state, time) {
  ctx.save()
  const pulse = 1 + Math.sin(time * 4) * .04
  ctx.lineWidth = 5
  ctx.strokeStyle = state === 'hit' ? '#7cf2c6' : state === 'miss' ? '#ff8a6b' : '#ffd46b'
  ctx.globalAlpha = state ? .5 : .95
  ctx.beginPath()
  ctx.ellipse(sx, ring.depth, 9 * pulse, 30 * pulse, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = .8
  ctx.fillStyle = '#ffe9a8'
  ctx.font = '700 8px system-ui'
  ctx.fillText('심도 링', sx - 14, ring.depth - 36)
  ctx.restore()
}

function drawEmitter(ctx, ping, sx, time, warn, run) {
  // 수면의 대항 함정(가상) 실루엣과 탐지음 파문
  ctx.save()
  ctx.fillStyle = '#4b5560'
  ctx.beginPath()
  ctx.moveTo(sx - 60, -2); ctx.lineTo(sx + 62, -2); ctx.lineTo(sx + 48, 8); ctx.lineTo(sx - 52, 8); ctx.closePath(); ctx.fill()
  ctx.fillRect(sx - 24, -16, 34, 14)
  ctx.fillRect(sx - 4, -30, 4, 14)
  ctx.fillStyle = warn ? '#ff6a5a' : '#ffc070'
  ctx.beginPath(); ctx.arc(sx - 2, -32, 3, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,.7)'
  ctx.font = '700 8px system-ui'
  ctx.fillText('대항 함정', sx - 18, -36)
  const since = ping.period - pingCountdown(ping, time)
  if (since < 1.4) {
    const radius = since / 1.4 * ping.range
    ctx.strokeStyle = `rgba(255,150,120,${.55 * (1 - since / 1.4)})`
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(sx, 8, radius, 0, Math.PI); ctx.stroke()
  }
  if (warn) {
    const k = 1 - pingCountdown(ping, time) / pingWarn
    ctx.strokeStyle = `rgba(255,110,90,${.25 + .4 * k})`
    ctx.setLineDash([5, 6])
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(sx, 8, ping.range, 0, Math.PI); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
  return run
}

function drawStop(ctx, sx, label, done) {
  ctx.save()
  ctx.strokeStyle = done ? 'rgba(124,242,198,.5)' : 'rgba(255,214,120,.75)'
  ctx.setLineDash([4, 6])
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(sx, -40); ctx.lineTo(sx, viewDepth); ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = done ? '#7cf2c6' : '#ffd678'
  ctx.beginPath(); ctx.arc(sx, -6, 6, 0, Math.PI * 2); ctx.fill()
  ctx.font = '800 9px system-ui'
  ctx.fillText(label, sx + 9, -10)
  ctx.restore()
}

function drawNut(ctx, x, y, big) {
  const r = big ? 6.5 : 5
  ctx.fillStyle = big ? '#ffd166' : '#f7c35c'
  ctx.beginPath()
  for (let i = 0; i < 6; i += 1) {
    const a = Math.PI / 3 * i + Math.PI / 6
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#8a5a12'
  ctx.beginPath(); ctx.arc(x, y, r * .38, 0, Math.PI * 2); ctx.fill()
}

// 설계 캡슐: 유리 캡슐 안에 단계 글자가 떠 있는 모양(원본 포션 그림을 복제하지 않고 새로 그림)
function drawCapsule(ctx, capsule, x, time) {
  const theme = capsuleThemes[capsule.stage] ?? capsuleThemes[0]
  const y = capsuleDepth(capsule, time)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.sin(time * 2 + capsule.x) * .12)
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26)
  glow.addColorStop(0, theme.glow + 'cc'); glow.addColorStop(1, theme.glow + '00')
  ctx.fillStyle = glow
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(230,248,255,.35)'
  ctx.strokeStyle = 'rgba(255,255,255,.85)'
  ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.roundRect(-9, -15, 18, 30, 9); ctx.fill(); ctx.stroke()
  ctx.fillStyle = theme.core
  ctx.beginPath(); ctx.roundRect(-6.5, -2, 13, 14.5, 6); ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.font = '900 9px "Pretendard","Noto Sans KR",sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(theme.mark, 0, 5.5)
  ctx.fillStyle = 'rgba(255,255,255,.7)'
  ctx.fillRect(-5, -11, 2.4, 9)
  ctx.restore()
}

function drawBuoy(ctx, x, y, time) {
  const bob = Math.sin(time * 3 + x) * 2
  ctx.save()
  ctx.translate(x, y + bob)
  ctx.fillStyle = '#ffcf4a'
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.fillRect(-5, -6, 10, 12)
  ctx.fillStyle = '#4b7a96'
  for (let i = 0; i < 3; i += 1) ctx.fillRect(-3, -3 + i * 3, 6, 1.2)
  ctx.strokeStyle = 'rgba(255,230,140,.5)'
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -y); ctx.stroke()
  ctx.restore()
}

export function mountTrack(canvas, { reduce, record, sub, tail, ghostSub }) {
  const ctx = canvas.getContext('2d')
  const sprite = spriteFor(sub, tail)
  const ghostSprite = spriteFor(ghostSub ?? sub, tail)
  let size
  let particles = []
  let bubbles = []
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
      if (reduce) return
      const color = { charge: '#c9f7ff', 'charge-ready': '#ffe27a', ultimate: '#ffe9a8', graze: '#ffd08a', 'silent-evade': '#a8f0ff', bolt: '#ffd276', buoy: '#ffe27a', ring: '#7cf2c6', hit: '#ff9c78', ground: '#d9c79a', evaded: '#9be8ff', detected: '#ff6a5a', exposed: '#ffffff', 'ring-miss': '#ff8a6b' }[event]
      if (!color) return
      for (let i = 0; i < 8; i += 1) {
        particles.push({ x: run.x + 20, y: run.depth, at: run.time, vx: -80 + i * 22, vy: -60 + Math.sin(i * 1.7) * 70, color })
      }
    },
    draw(run) {
      const { width, height, ratio } = size
      const field = viewDepth + sky + 8
      const scale = height / field
      const worldWidth = width / scale
      const camera = run.x - worldWidth * .26
      const night = run.course.id === 'strait'
      const palette = palettes[night ? 'night' : 'day']
      const time = run.motionTime
      ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, sky * ratio * scale)
      waterGradient(ctx, palette, (d) => d, worldWidth)
      lightRays(ctx, worldWidth, camera, time, palette)
      thermocline(ctx, run.course, worldWidth, camera, time, inLayer(run))
      drawSky(ctx, palette, worldWidth, camera, run.stage, night, time)

      const visible = (x, w = 120) => x - camera > -w && x - camera < worldWidth + w
      for (const [index, stop] of run.course.stops.entries()) {
        if (visible(stop)) drawStop(ctx, stop - camera, index === run.course.stops.length - 1 ? '시운전 보고' : `${['기본설계', '상세설계', '생산설계'][index]} 인계`, run.handedOff.includes(index))
      }
      for (const [index, ring] of run.course.rings.entries()) {
        if (!visible(ring.x)) continue
        const state = run.rings.get(index) ?? ''
        drawRing(ctx, ring, ring.x - camera, state, time)
      }
      for (const ping of run.course.pings) {
        if (!visible(ping.x, ping.range)) continue
        const inRange = Math.abs(run.x - ping.x) <= ping.range
        drawEmitter(ctx, ping, ping.x - camera, time, inRange && pingCountdown(ping, time) < pingWarn, run)
      }
      for (const hazard of run.course.hazards) {
        if (visible(hazard.x, hazard.width)) drawHazard(ctx, hazard, hazard.x - camera, time, run.course, night)
      }
      for (const [index, capsule] of (run.course.capsules ?? []).entries()) {
        if (!run.capsules.has(index) && visible(capsule.x)) drawCapsule(ctx, capsule, capsule.x - camera, time)
      }
      for (const [index, buoy] of run.course.buoys.entries()) {
        if (!run.gotBuoys.has(index) && visible(buoy.x)) drawBuoy(ctx, buoy.x - camera, buoy.depth, time)
      }
      for (const [index, part] of run.course.bolts.entries()) {
        if (!run.collected.has(index) && visible(part.x)) drawNut(ctx, part.x - camera, part.depth + Math.sin(time * 2 + index) * 1.5, part.value > 1)
      }
      seabed(ctx, run.course, palette, worldWidth, camera)

      const ghost = record && ghostPosition(record.ghost, run.time)
      if (ghost && visible(ghost.x)) drawSub(ctx, ghostSprite, ghost.x - camera, ghost.depth, subBody.length, 0, .28)

      // 프로펠러 거품: 정숙 항주 중에는 적게
      if (!reduce && !run.done && run.gate === null && !run.breakType) {
        const rate = run.quiet ? .15 : .6
        if (Math.random() < rate) bubbles.push({ x: run.x - subBody.length / 2 - 4, y: run.depth + (Math.random() - .5) * 6, at: time, r: 1 + Math.random() * 2.2 })
      }
      bubbles = bubbles.filter((bubble) => time - bubble.at < 1.6)
      ctx.fillStyle = 'rgba(220,245,255,.5)'
      for (const bubble of bubbles) {
        const age = time - bubble.at
        ctx.beginPath(); ctx.arc(bubble.x - camera - age * 18, bubble.y - age * 14, bubble.r, 0, Math.PI * 2); ctx.fill()
      }

      const angle = Math.max(-.16, Math.min(.16, run.vd / 900))
      const blink = run.hurt > 0 && Math.floor(run.time * 14) % 2 === 0
      const power = activePower(run)
      if (power) {
        // 궁극기 효과: 함 둘레의 물결 고리와 뒤로 흐르는 빛 줄기
        ctx.save()
        const pulse = (time * 2.4) % 1
        ctx.strokeStyle = power.silent ? `rgba(160,240,255,${.7 * (1 - pulse)})` : `rgba(255,214,120,${.7 * (1 - pulse)})`
        ctx.lineWidth = 2.5
        ctx.beginPath(); ctx.ellipse(run.x - camera, run.depth, subBody.length * (.6 + pulse * .5), 18 + pulse * 22, angle, 0, Math.PI * 2); ctx.stroke()
        ctx.fillStyle = power.silent ? 'rgba(150,235,255,.22)' : 'rgba(255,210,120,.22)'
        for (let i = 0; i < 6; i += 1) ctx.fillRect(run.x - camera - subBody.length / 2 - 20 - ((time * 260 + i * 37) % 160), run.depth - 12 + i * 5, 40, 1.6)
        ctx.restore()
      }
      drawSub(ctx, sprite, run.x - camera, run.depth, subBody.length, angle, blink ? .45 : power?.silent ? .6 : 1)
      if (run.quiet) {
        ctx.save()
        ctx.strokeStyle = 'rgba(140,230,255,.55)'
        ctx.setLineDash([3, 5])
        ctx.beginPath(); ctx.ellipse(run.x - camera, run.depth, subBody.length * .62, 20, angle, 0, Math.PI * 2); ctx.stroke()
        ctx.restore()
      }
      particles = particles.filter((particle) => run.time - particle.at < .7)
      for (const particle of particles) {
        const age = run.time - particle.at
        ctx.globalAlpha = Math.max(0, 1 - age / .7)
        ctx.fillStyle = particle.color
        ctx.fillRect(particle.x - camera + particle.vx * age, particle.y + particle.vy * age, 3.5, 3.5)
      }
      ctx.globalAlpha = 1
    },
    close() {
      observer.disconnect()
    },
  }
}
