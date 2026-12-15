// 번개 인턴십 미니게임 12종. 한 판 5~7초, 직무 하나씩.
// 인스턴스: update(dt, t) / draw(g, t) / down(x, y) / move(x, y) / up(x, y) / key(name, isDown), state: null | 'win' | 'lose'
// key name: left right up down action 1..6
import { W, H, C, rr, text, bg, blueprint, waves, shipSide, check, cross, keyHint } from './art.js'

const TAU = Math.PI * 2
const randInt = (rng, a, b) => a + Math.floor(rng() * (b - a + 1))
const shuffle = (rng, list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const angDiff = (a, b) => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI)

// 1. 선체설계: 휘는 철판에 보강재 대기
function stiffen(level, rng) {
  const n = level >= 2 ? 4 : 3
  const spots = []
  while (spots.length < n) {
    const p = { x: 110 + rng() * 380, y: 230 + rng() * 380, fixed: false, at: 0 }
    if (spots.every((s) => Math.hypot(s.x - p.x, s.y - p.y) > 130)) spots.push(p)
  }
  spots.sort((a, b) => a.x - b.x)
  let cursor = -1
  let shake = 0
  const fix = (s, t) => { s.fixed = true; s.at = t }
  let now = 0
  const game = {
    state: null,
    debug: () => ({ spots }),
    update(dt, t) { now = t; shake = Math.max(0, shake - dt * 3); if (spots.every((s) => s.fixed)) game.state = 'win' },
    down(x, y) {
      const s = spots.find((p) => !p.fixed && Math.hypot(p.x - x, p.y - y) < 66)
      if (s) fix(s, now); else shake = 1
    },
    key(name, isDown) {
      if (!isDown) return
      const open = spots.map((s, i) => (s.fixed ? -1 : i)).filter((i) => i >= 0)
      if (!open.length) return
      if (name === 'left' || name === 'right') {
        const pos = open.indexOf(cursor)
        const step = name === 'left' ? -1 : 1
        cursor = open[(pos < 0 ? (step > 0 ? 0 : open.length - 1) : (pos + step + open.length) % open.length)]
      } else if (name === 'action') {
        if (!open.includes(cursor)) cursor = open[0]
        fix(spots[cursor], now)
        const rest = spots.map((s, i) => (s.fixed ? -1 : i)).filter((i) => i >= 0)
        cursor = rest[0] ?? -1
      }
    },
    draw(g, t) {
      bg(g, '#1d3446', '#0e1e2b')
      const sx = Math.sin(t * 60) * shake * 6
      g.save(); g.translate(sx, 0)
      const grd = g.createLinearGradient(0, 170, 0, 680)
      grd.addColorStop(0, '#9fb3c1'); grd.addColorStop(1, '#6d8496')
      g.fillStyle = grd
      rr(g, 40, 160, 520, 520, 18); g.fill()
      g.strokeStyle = '#ffffff30'; g.lineWidth = 2
      for (let y = 220; y < 680; y += 110) { g.beginPath(); g.moveTo(40, y); g.lineTo(560, y); g.stroke() }
      g.strokeStyle = '#3d5466'; g.lineWidth = 3
      for (let x = 130; x < 560; x += 120) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x, 680); g.stroke() }
      g.fillStyle = '#ffffff22'
      for (let i = 0; i < 26; i += 1) { g.beginPath(); g.arc(60 + (i * 97) % 480, 180 + (i * 53) % 480, 2.5, 0, TAU); g.fill() }
      for (const [i, s] of spots.entries()) {
        if (s.fixed) {
          const k = Math.min(1, (t - s.at) * 6)
          g.fillStyle = '#2c4252'
          rr(g, s.x - 12, s.y - 80 * k, 24, 160 * k, 5); g.fill()
          g.fillStyle = '#d6e3ec'
          rr(g, s.x - 7, s.y - 80 * k, 14, 160 * k, 4); g.fill()
          check(g, s.x + 34, s.y - 50, 17)
        } else {
          const p = 1 + Math.sin(t * 9 + i) * 0.12
          const rg = g.createRadialGradient(s.x, s.y, 4, s.x, s.y, 58 * p)
          rg.addColorStop(0, '#ff5d6cee'); rg.addColorStop(0.55, '#ff8a5c88'); rg.addColorStop(1, '#ff8a5c00')
          g.fillStyle = rg
          g.beginPath(); g.arc(s.x, s.y, 58 * p, 0, TAU); g.fill()
          g.strokeStyle = '#fff3'; g.lineWidth = 2
          for (const r of [22, 36]) { g.beginPath(); g.arc(s.x, s.y, r * p, 0, TAU); g.stroke() }
          text(g, '!', s.x, s.y + 1, { size: 30, color: '#fff' })
          if (i === cursor) { g.setLineDash([8, 6]); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(s.x, s.y, 64, 0, TAU); g.stroke(); g.setLineDash([]) }
        }
      }
      g.restore()
      text(g, `남은 변형 ${spots.filter((s) => !s.fixed).length}곳`, W / 2, 132, { size: 20, color: C.amber })
      keyHint(g, '빨갛게 휘는 곳을 탭 · 키보드 ←→ 고르고 Space', 720)
    },
  }
  return game
}

// 2. 종합설계: 갑판 화물을 옮겨 수평 맞추기
function balance(level, rng) {
  const heavy = randInt(rng, 3, 4)
  const light = level >= 2 && heavy === 4 && rng() < 0.5 ? 1 : heavy - 2
  const heavySide = rng() < 0.5 ? -1 : 1
  const boxes = []
  const slots = { '-1': [], 1: [] }
  const slotX = (side, i) => side * (52 + i * 44)
  const place = (side) => { const i = [0, 1, 2, 3].find((k) => !slots[side].includes(k)); slots[side].push(i); return i }
  for (let i = 0; i < heavy; i += 1) { const slot = place(heavySide); boxes.push({ side: heavySide, slot, x: slotX(heavySide, slot) }) }
  for (let i = 0; i < light; i += 1) { const slot = place(-heavySide); boxes.push({ side: -heavySide, slot, x: slotX(-heavySide, slot) }) }
  const cx = 300, cy = 470
  let heel = 0
  let settle = 0
  const count = (side) => boxes.filter((b) => b.side === side).length
  const target = () => (count(1) - count(-1)) * 0.075
  const move = (box) => {
    const to = -box.side
    if (count(to) >= 4) return
    slots[box.side] = slots[box.side].filter((k) => k !== box.slot)
    box.side = to
    box.slot = place(to)
  }
  const game = {
    state: null,
    debug: () => ({ heavySide, L: count(-1), R: count(1) }),
    update(dt) {
      heel += (target() - heel) * Math.min(1, dt * 5)
      for (const b of boxes) b.x += (slotX(b.side, b.slot) - b.x) * Math.min(1, dt * 12)
      settle = count(1) === count(-1) && Math.abs(heel) < 0.02 ? settle + dt : 0
      if (settle > 0.15) game.state = 'win'
    },
    down(x, y) {
      const dx = x - cx, dy = y - cy
      const c = Math.cos(-heel), s = Math.sin(-heel)
      const lx = dx * c - dy * s, ly = dx * s + dy * c
      const hit = boxes.find((b) => Math.abs(lx - b.x) < 24 && ly > -88 && ly < -40)
      if (hit) move(hit)
    },
    key(name, isDown) {
      if (!isDown) return
      const from = name === 'left' ? 1 : name === 'right' ? -1 : 0
      if (!from) return
      const b = boxes.filter((k) => k.side === from).sort((a, b2) => Math.abs(a.x) - Math.abs(b2.x))[0]
      if (b) move(b)
    },
    draw(g, t) {
      bg(g, '#7cc4e6', '#d9f1fb')
      g.save(); g.translate(cx, cy); g.rotate(heel)
      g.fillStyle = C.hullDark
      g.beginPath(); g.moveTo(-210, -40); g.lineTo(210, -40); g.lineTo(196, 60); g.quadraticCurveTo(180, 130, 60, 140); g.lineTo(-60, 140); g.quadraticCurveTo(-180, 130, -196, 60); g.closePath(); g.fill()
      g.fillStyle = '#c0392b'
      g.beginPath(); g.moveTo(-200, 40); g.lineTo(200, 40); g.lineTo(196, 60); g.quadraticCurveTo(180, 130, 60, 140); g.lineTo(-60, 140); g.quadraticCurveTo(-180, 130, -196, 60); g.closePath(); g.fill()
      g.fillStyle = C.deck; g.fillRect(-214, -46, 428, 8)
      g.fillStyle = '#dfe8ee'; rr(g, -26, -120, 52, 74, 6); g.fill()
      g.fillStyle = '#9fb0bc'; g.fillRect(-4, -168, 8, 50); g.fillRect(-22, -150, 44, 5)
      g.fillStyle = C.ink; g.beginPath(); g.arc(0, 30, 6, 0, TAU); g.fill()
      for (const b of boxes) {
        g.fillStyle = b.side === 1 ? '#f4a261' : '#f4a261'
        rr(g, b.x - 20, -86, 40, 40, 5); g.fill()
        g.strokeStyle = '#8a4b1f'; g.lineWidth = 2; g.strokeRect(b.x - 14, -80, 28, 28)
        g.beginPath(); g.moveTo(b.x - 14, -80); g.lineTo(b.x + 14, -52); g.stroke()
      }
      g.restore()
      waves(g, cy + 40, t, { color: '#2a8fbf', deep: '#0d4d70', amp: 5 })
      // 경사계
      g.save(); g.translate(W / 2, 205)
      g.fillStyle = '#0b1d2ccc'; rr(g, -150, -70, 300, 112, 16); g.fill()
      g.lineWidth = 14; g.lineCap = 'butt'
      g.strokeStyle = '#ff5d6c66'; g.beginPath(); g.arc(0, 26, 100, Math.PI * 1.15, Math.PI * 1.85); g.stroke()
      g.strokeStyle = C.green; g.beginPath(); g.arc(0, 26, 100, Math.PI * 1.5 - 0.06, Math.PI * 1.5 + 0.06); g.stroke()
      g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'
      const a = Math.PI * 1.5 + Math.max(-0.33, Math.min(0.33, heel * 1.4))
      g.beginPath(); g.moveTo(0, 26); g.lineTo(Math.cos(a) * 92, 26 + Math.sin(a) * 92); g.stroke()
      text(g, `기울기 ${Math.abs(heel * 57.3).toFixed(1)}°`, 0, 18, { size: 18, color: '#fff' })
      g.restore()
      keyHint(g, '무거운 쪽 화물을 탭해 반대편으로 · 키보드 ←→', 724)
    },
  }
  return game
}

// 3. 기장설계: 배관 타일 돌려 물길 잇기
function pipes(level, rng) {
  const rows = 3, cols = 4, cell = 116, x0 = (W - cols * cell) / 2, y0 = 230
  const r0 = randInt(rng, 0, 2), r1 = randInt(rng, 0, 2), tc = randInt(rng, 0, 3)
  const path = []
  for (let c = 0; c < tc; c += 1) path.push({ r: r0, c })
  const step = r1 >= r0 ? 1 : -1
  for (let r = r0; r !== r1 + step; r += step) path.push({ r, c: tc })
  for (let c = tc + 1; c < cols; c += 1) path.push({ r: r1, c })
  const dirMask = (a, b) => (b.c > a.c ? 2 : b.c < a.c ? 8 : b.r < a.r ? 1 : 4)
  const rot = (m) => ((m << 1) | (m >> 3)) & 15
  path.forEach((p, i) => {
    const prev = i === 0 ? { r: p.r, c: p.c - 1 } : path[i - 1]
    const next = i === path.length - 1 ? { r: p.r, c: p.c + 1 } : path[i + 1]
    p.req = dirMask(p, prev) | dirMask(p, next)
    p.cur = p.req
    for (let k = randInt(rng, 0, 3); k > 0; k -= 1) p.cur = rot(p.cur)
    p.spin = 0
  })
  const need = Math.min(path.length, level >= 2 ? 3 : 2)
  let guard = 0
  while (path.filter((p) => p.cur !== p.req).length < need && guard < 50) {
    const p = path[randInt(rng, 0, path.length - 1)]
    if (p.cur === p.req) p.cur = rot(p.cur)
    guard += 1
  }
  let cursor = -1
  let done = 0
  const spin = (p) => { p.cur = rot(p.cur); p.spin = -Math.PI / 2 }
  const prefix = () => { let n = 0; while (n < path.length && path[n].cur === path[n].req) n += 1; return n }
  const game = {
    state: null,
    debug: () => ({ path, cursor }),
    update(dt) {
      for (const p of path) p.spin *= Math.max(0, 1 - dt * 16)
      if (prefix() === path.length) { done += dt; if (done > 0.25) game.state = 'win' }
    },
    down(x, y) {
      const c = Math.floor((x - x0) / cell), r = Math.floor((y - y0) / cell)
      const p = path.find((k) => k.r === r && k.c === c)
      if (p) { spin(p); cursor = path.indexOf(p) }
    },
    key(name, isDown) {
      if (!isDown) return
      if (name === 'left' || name === 'up') cursor = cursor <= 0 ? path.length - 1 : cursor - 1
      if (name === 'right' || name === 'down') cursor = (cursor + 1) % path.length
      if (name === 'action') { if (cursor < 0) cursor = 0; spin(path[cursor]) }
    },
    draw(g, t) {
      blueprint(g)
      const flow = prefix()
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          g.fillStyle = '#ffffff08'
          rr(g, x0 + c * cell + 4, y0 + r * cell + 4, cell - 8, cell - 8, 10); g.fill()
        }
      }
      // 탱크와 세면실
      const iy = y0 + r0 * cell + cell / 2, oy = y0 + r1 * cell + cell / 2
      g.fillStyle = '#2f8fd0'; rr(g, 6, iy - 44, 36, 88, 10); g.fill()
      g.fillStyle = '#7fd0ff'; rr(g, 10, iy - 10 + Math.sin(t * 3) * 3, 28, 50, 8); g.fill()
      text(g, '청수', 24, iy - 60, { size: 15, color: '#bfe6ff' })
      g.fillStyle = '#e8f4fb'; rr(g, W - 44, oy - 30, 38, 46, 8); g.fill()
      g.fillStyle = '#b7d4e4'; g.fillRect(W - 40, oy - 44, 6, 16)
      text(g, '세면실', W - 26, oy - 60, { size: 15, color: '#bfe6ff' })
      path.forEach((p, i) => {
        const cxp = x0 + p.c * cell + cell / 2, cyp = y0 + p.r * cell + cell / 2
        g.fillStyle = i === cursor ? '#ffffff30' : '#ffffff18'
        rr(g, cxp - cell / 2 + 4, cyp - cell / 2 + 4, cell - 8, cell - 8, 10); g.fill()
        g.save(); g.translate(cxp, cyp); g.rotate(p.spin)
        const arms = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]].filter(([m]) => p.cur & m)
        for (const [width, color] of [[34, '#2b3f4f'], [24, '#a9bccb'], i < flow ? [12, '#4fc3ff'] : [0, '']]) {
          if (!width) continue
          g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'
          for (const [, ax, ay] of arms) { g.beginPath(); g.moveTo(0, 0); g.lineTo(ax * cell / 2, ay * cell / 2); g.stroke() }
        }
        g.fillStyle = '#2b3f4f'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill()
        g.restore()
      })
      g.strokeStyle = '#4fc3ff'; g.lineWidth = 12; g.lineCap = 'round'
      g.beginPath(); g.moveTo(42, iy); g.lineTo(x0, iy); g.stroke()
      if (flow === path.length) { g.beginPath(); g.moveTo(x0 + cols * cell, oy); g.lineTo(W - 44, oy); g.stroke() }
      text(g, '청수 탱크에서 세면실까지 물길을 이어요', W / 2, 160, { size: 20, color: '#d8f0ff' })
      keyHint(g, '배관을 탭해서 돌리기 · 키보드 ←→ 고르고 Space', 650)
    },
  }
  return game
}

// 4. 전장설계: 배전반 케이블을 장비에 연결
function power(level, rng) {
  const all = [
    { color: '#ffb35c', name: '레이더', icon: 'radar' },
    { color: '#7fe3c7', name: '조명', icon: 'bulb' },
    { color: '#ff7ab6', name: '펌프', icon: 'pump' },
    { color: '#7aa8ff', name: '통신', icon: 'antenna' },
  ]
  const n = level >= 2 ? 4 : 3
  const left = all.slice(0, n)
  const right = shuffle(rng, left)
  const pos = (i) => 250 + i * (n === 4 ? 125 : 180)
  const links = new Map()
  let drag = null, selected = null, wrong = { j: -1, t: 0 }, now = 0
  const hitLeft = (x, y) => left.findIndex((_, i) => Math.hypot(x - 110, y - pos(i)) < 48)
  const hitRight = (x, y) => right.findIndex((_, j) => Math.hypot(x - 470, y - pos(j)) < 60)
  const connect = (i, j) => {
    if (i < 0 || j < 0 || links.has(i) || [...links.values()].includes(j)) return
    if (right[j].color === left[i].color) links.set(i, j)
    else wrong = { j, t: now }
    selected = null
  }
  const game = {
    state: null,
    debug: () => ({ map: left.map((l) => right.findIndex((r) => r.color === l.color)) }),
    update(dt, t) { now = t; if (links.size === n) game.state = 'win' },
    down(x, y) {
      const i = hitLeft(x, y)
      if (i >= 0 && !links.has(i)) { drag = { i, x, y, moved: false }; selected = i; return }
      const j = hitRight(x, y)
      if (j >= 0 && selected !== null) connect(selected, j)
    },
    move(x, y) { if (drag) { drag.x = x; drag.y = y; drag.moved = true } },
    up(x, y) {
      if (!drag) return
      const j = hitRight(x, y)
      if (j >= 0) connect(drag.i, j)
      drag = null
    },
    key(name, isDown) {
      if (!isDown) return
      const k = Number(name) - 1
      if (!(k >= 0 && k < n)) return
      if (selected === null) { if (!links.has(k)) selected = k } else connect(selected, k)
    },
    draw(g, t) {
      bg(g, '#14283a', '#0a1824')
      g.fillStyle = '#22394d'; rr(g, 40, 180, 140, 520, 16); g.fill()
      text(g, '배전반', 110, 205, { size: 17, color: '#cfe2ee' })
      g.fillStyle = '#ffffff0c'; rr(g, 380, 180, 180, 520, 16); g.fill()
      for (const [i, j] of links) {
        g.strokeStyle = left[i].color; g.lineWidth = 10; g.lineCap = 'round'
        g.beginPath(); g.moveTo(140, pos(i)); g.bezierCurveTo(280, pos(i), 320, pos(j), 430, pos(j)); g.stroke()
      }
      if (drag) {
        g.strokeStyle = left[drag.i].color; g.lineWidth = 10; g.lineCap = 'round'
        g.beginPath(); g.moveTo(140, pos(drag.i)); g.bezierCurveTo(260, pos(drag.i), drag.x - 100, drag.y, drag.x, drag.y); g.stroke()
      }
      left.forEach((item, i) => {
        const y = pos(i)
        g.fillStyle = links.has(i) ? '#ffffff22' : '#0b1d2c'
        g.beginPath(); g.arc(110, y, 36, 0, TAU); g.fill()
        g.fillStyle = item.color
        g.beginPath(); g.arc(110, y, selected === i ? 30 : 26, 0, TAU); g.fill()
        if (selected === i) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(110, y, 38 + Math.sin(t * 10) * 2, 0, TAU); g.stroke() }
        text(g, String(i + 1), 110, y + 1, { size: 22, color: C.ink })
      })
      right.forEach((item, j) => {
        const y = pos(j)
        const bad = wrong.j === j && now - wrong.t < 0.35
        const on = [...links.values()].includes(j)
        g.save(); g.translate(470 + (bad ? Math.sin(now * 80) * 5 : 0), y)
        g.fillStyle = bad ? '#ff5d6c55' : on ? '#ffffff26' : '#ffffff12'
        rr(g, -70, -48, 140, 96, 14); g.fill()
        g.strokeStyle = item.color; g.lineWidth = 5
        g.beginPath(); g.arc(-40, 0, 14, 0, TAU); g.stroke()
        g.fillStyle = on ? item.color : '#dfe9f0'; g.strokeStyle = g.fillStyle; g.lineWidth = 4; g.lineCap = 'round'
        if (item.icon === 'radar') { g.beginPath(); g.arc(18, 4, 22, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.fillRect(16, 4, 4, 20) }
        if (item.icon === 'bulb') { g.beginPath(); g.arc(18, -4, 15, 0, TAU); g.fill(); g.fillRect(12, 10, 12, 10) }
        if (item.icon === 'pump') { g.beginPath(); g.arc(18, 0, 18, 0, TAU); g.stroke(); for (let k = 0; k < 3; k += 1) { const a = k * TAU / 3 + now * (on ? 8 : 0); g.beginPath(); g.moveTo(18, 0); g.lineTo(18 + Math.cos(a) * 14, Math.sin(a) * 14); g.stroke() } }
        if (item.icon === 'antenna') { g.fillRect(16, -18, 4, 38); g.beginPath(); g.arc(18, -18, 9, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.beginPath(); g.arc(18, -18, 17, Math.PI * 1.2, Math.PI * 1.8); g.stroke() }
        g.restore()
        text(g, `${j + 1} ${item.name}`, 470, y + 64, { size: 16, color: '#cfe2ee' })
      })
      text(g, '같은 색끼리 이어서 장비에 전기를 보내요', W / 2, 140, { size: 20, color: '#ffe2bf' })
      keyHint(g, '끌어서 연결 또는 탭-탭 · 키보드 숫자 두 번', 735)
    },
  }
  return game
}

// 5. 전무장설계: 센서 탐지 범위로 사각지대 덮기
function sensor(level, rng) {
  const cx = 300, cy = 450, R = 210
  const gap = rng() * TAU
  const gapW = level >= 2 ? 1.95 : 1.75
  const arcW = 2.35
  let a = gap + Math.PI + (rng() - 0.5) * 0.8
  let hold = 0, dir = 0, pressing = false
  const covered = () => angDiff(a, gap) <= (arcW - gapW) / 2 + 0.03
  const aim = (x, y) => { a = Math.atan2(y - cy, x - cx) }
  const game = {
    state: null,
    debug: () => ({ a, gap }),
    update(dt) {
      a += dir * 2.8 * dt
      hold = covered() ? hold + dt : 0
      if (hold > 0.2) game.state = 'win'
    },
    down(x, y) { pressing = true; aim(x, y) },
    move(x, y) { if (pressing) aim(x, y) },
    up() { pressing = false },
    key(name, isDown) {
      if (name === 'left') dir = isDown ? -1 : (dir === -1 ? 0 : dir)
      if (name === 'right') dir = isDown ? 1 : (dir === 1 ? 0 : dir)
    },
    draw(g, t) {
      bg(g, '#06222b', '#031317')
      g.strokeStyle = '#2fe0a522'; g.lineWidth = 1.5
      for (const r of [70, 140, 210, 260]) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke() }
      for (let k = 0; k < 12; k += 1) { const q = k * TAU / 12; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(q) * 270, cy + Math.sin(q) * 270); g.stroke() }
      const wedge = (from, to, fill, r = R) => { g.fillStyle = fill; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, from, to); g.closePath(); g.fill() }
      const gs = gap - gapW / 2, ge = gap + gapW / 2
      const mid = ge + (TAU - gapW) / 2
      wedge(ge, mid, '#2fe0a52e'); wedge(mid, gs + TAU, '#4fb8de2e')
      const pulse = 0.3 + Math.sin(t * 10) * 0.15
      wedge(gs, ge, `rgba(255,93,108,${pulse})`)
      wedge(a - arcW / 2, a + arcW / 2, covered() ? '#59e39a66' : '#ffb35c55')
      g.strokeStyle = covered() ? C.green : C.amber; g.lineWidth = 4
      g.beginPath(); g.arc(cx, cy, R, a - arcW / 2, a + arcW / 2); g.stroke()
      // 미확인 접촉
      const rr2 = 250 - ((t * 40) % 120)
      g.fillStyle = covered() ? C.green : C.red
      g.beginPath(); g.arc(cx + Math.cos(gap) * rr2, cy + Math.sin(gap) * rr2, 9, 0, TAU); g.fill()
      text(g, covered() ? '포착!' : '?', cx + Math.cos(gap) * (rr2 + 26), cy + Math.sin(gap) * (rr2 + 26), { size: 18, color: '#fff' })
      // 함정 평면
      g.save(); g.translate(cx, cy)
      g.fillStyle = '#c3d3dd'
      g.beginPath(); g.moveTo(0, -78); g.quadraticCurveTo(26, -30, 22, 50); g.lineTo(-22, 50); g.quadraticCurveTo(-26, -30, 0, -78); g.fill()
      g.fillStyle = '#7f97a8'; rr(g, -12, -20, 24, 34, 4); g.fill()
      g.fillStyle = covered() ? C.green : C.amber
      g.beginPath(); g.arc(Math.cos(a) * 14, Math.sin(a) * 14 - 4, 6, 0, TAU); g.fill()
      g.restore()
      text(g, '빨간 사각지대를 새 레이더 범위로 덮어요', W / 2, 140, { size: 20, color: '#c8fff0' })
      keyHint(g, '원하는 방향을 탭하거나 끌기 · 키보드 ←→', 735)
    },
  }
  return game
}

// 6. 선장설계: 닻 체인을 알맞게 풀기
function anchor(level, rng) {
  const zone = 62 + rng() * 18
  const zoneW = level >= 2 ? 11 : 14
  const speed = 30 * (1 + 0.15 * (level - 1))
  let len = 0, holding = false, msg = '', msgT = 0, now = 0
  const seabed = 640, ship = 250, bottomAt = 55
  const release = () => {
    if (!holding) return
    holding = false
    if (len >= zone && len <= zone + zoneW) game.state = 'win'
    else if (len < zone) { msg = len < bottomAt ? '닻이 아직 바닥에 안 닿았어요' : '조금 더 풀어야 버텨요'; msgT = now }
  }
  const game = {
    state: null,
    debug: () => ({ len, zone, zoneW }),
    update(dt, t) {
      now = t
      if (holding) len += speed * dt
      if (len > zone + zoneW) { len = Math.min(len, 100); game.state = 'lose'; msg = '체인을 너무 많이 풀었어요' }
    },
    down() { holding = true },
    up() { release() },
    key(name, isDown) { if (name === 'action') { if (isDown) holding = true; else release() } },
    draw(g, t) {
      bg(g, '#8fd3ef', '#cdeefa')
      waves(g, ship, t, { color: '#2a86b4', deep: '#0b3550', amp: 4, to: H })
      g.fillStyle = '#c9a66b'
      g.beginPath(); g.moveTo(0, H)
      for (let x = 0; x <= W; x += 20) g.lineTo(x, seabed + Math.sin(x * 0.03) * 8)
      g.lineTo(W, H); g.fill()
      shipSide(g, 'opv', 250, ship, 0.9)
      const hx = 360, hy = ship - 14
      const depthPx = seabed - hy - 10
      const drop = Math.min(len / bottomAt, 1) * depthPx
      const extra = Math.max(0, len - bottomAt) * 4
      const ax = hx + extra * 0.6, ay = hy + drop
      g.strokeStyle = '#2b3f4f'; g.lineWidth = 4; g.setLineDash([7, 4])
      g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(hx + extra * 0.2, hy + drop * 0.7, ax, ay)
      if (extra > 0) g.lineTo(ax + extra * 0.6, ay)
      g.stroke(); g.setLineDash([])
      const tipX = extra > 0 ? ax + extra * 0.6 : ax
      g.save(); g.translate(tipX, ay)
      g.strokeStyle = '#1d2c38'; g.lineWidth = 6; g.lineCap = 'round'
      g.beginPath(); g.moveTo(0, -24); g.lineTo(0, 4); g.stroke()
      g.beginPath(); g.arc(0, -8, 16, Math.PI * 0.15, Math.PI * 0.85); g.stroke()
      g.restore()
      // 게이지
      const gx = 520, gy = 300, gh = 360
      g.fillStyle = '#0b1d2ccc'; rr(g, gx - 30, gy - 40, 76, gh + 70, 14); g.fill()
      g.fillStyle = '#ffffff22'; rr(g, gx - 6, gy, 28, gh, 8); g.fill()
      const yAt = (v) => gy + gh - (v / 100) * gh
      g.fillStyle = C.green; g.fillRect(gx - 6, yAt(zone + zoneW), 28, (zoneW / 100) * gh)
      g.fillStyle = holding ? C.amber : '#fff'; g.fillRect(gx - 12, yAt(len) - 3, 40, 6)
      text(g, '체인', gx + 8, gy - 20, { size: 15, color: '#fff' })
      if (msg && now - msgT < 1.2) text(g, msg, W / 2, 190, { size: 22, color: '#0b1d2c' })
      keyHint(g, '꾹 눌러 체인 풀기 → 초록 칸에서 손 떼기 · Space', 744)
    },
  }
  return game
}

// 7. 생산설계: 골리앗 크레인으로 블록 내려놓기
function crane(level, rng) {
  const slotW = 92, x0 = (W - slotW * 5) / 2, floor = 650
  const gapI = randInt(rng, 1, 3)
  const gapX = x0 + gapI * slotW + slotW / 2
  const speed = 250 * (1 + 0.28 * (level - 1))
  let x = rng() < 0.5 ? 90 : 510, dir = x < 300 ? 1 : -1
  let falling = false, y = 330, vy = 0, landed = false, tilt = 0
  const drop = () => { if (!falling) falling = true }
  const game = {
    state: null,
    debug: () => ({ x, gapX }),
    update(dt) {
      if (!falling) {
        x += dir * speed * dt
        if (x > 520) { x = 520; dir = -1 }
        if (x < 80) { x = 80; dir = 1 }
      } else if (!landed) {
        vy += 2400 * dt; y += vy * dt
        const ok = Math.abs(x - gapX) <= 20
        const stop = ok ? floor - 90 : floor - 180
        if (y >= stop) { y = stop; landed = true; if (ok) { x = gapX; game.state = 'win' } else { tilt = x < gapX ? -0.25 : 0.25; game.state = 'lose' } }
      }
    },
    down: drop,
    key(name, isDown) { if (isDown && name === 'action') drop() },
    draw(g) {
      bg(g, '#f2c38b', '#9fd3ea')
      g.fillStyle = '#5c6b76'; g.fillRect(0, floor, W, H - floor)
      g.fillStyle = '#46535d'; g.fillRect(0, floor, W, 10)
      for (let i = 0; i < 5; i += 1) {
        if (i === gapI) {
          g.strokeStyle = '#ffd166'; g.setLineDash([10, 8]); g.lineWidth = 3
          g.strokeRect(x0 + i * slotW + 4, floor - 90, slotW - 8, 90); g.setLineDash([])
          continue
        }
        g.fillStyle = i % 2 ? '#6f8696' : '#7d95a6'
        rr(g, x0 + i * slotW + 2, floor - 90, slotW - 4, 90, 4); g.fill()
        g.fillStyle = '#c0392b'; g.fillRect(x0 + i * slotW + 2, floor - 30, slotW - 4, 30)
      }
      // 골리앗 크레인
      g.fillStyle = '#ffd166'
      g.fillRect(20, 160, 24, floor - 160); g.fillRect(W - 44, 160, 24, floor - 160)
      g.fillRect(10, 140, W - 20, 34)
      g.fillStyle = '#e0b04e'; for (let k = 30; k < W - 30; k += 40) g.fillRect(k, 146, 22, 22)
      g.fillStyle = '#2b3f4f'; rr(g, x - 40, 172, 80, 30, 6); g.fill()
      g.strokeStyle = '#2b3f4f'; g.lineWidth = 3
      g.beginPath(); g.moveTo(x - 20, 202); g.lineTo(x - 30, falling ? 260 : y - 10); g.moveTo(x + 20, 202); g.lineTo(x + 30, falling ? 260 : y - 10); g.stroke()
      g.save(); g.translate(x, y + 45); g.rotate(tilt)
      g.fillStyle = '#8fa7b8'; rr(g, -slotW / 2 + 4, -45, slotW - 8, 90, 4); g.fill()
      g.fillStyle = '#c0392b'; g.fillRect(-slotW / 2 + 4, 15, slotW - 8, 30)
      g.strokeStyle = '#ffffff44'; g.lineWidth = 2; g.strokeRect(-slotW / 2 + 12, -37, slotW - 24, 40)
      g.restore()
      text(g, '마지막 블록! 빈자리 위에서 내려놓아요', W / 2, 118, { size: 20, color: '#2b1d0e' })
      keyHint(g, '탭 또는 Space로 내리기', 740)
    },
  }
  return game
}

// 8. 선체설계: 용접선 따라가기
function weld(level, rng, time) {
  const A = 55 + (level - 1) * 18, k = 0.012 + rng() * 0.006, ph = rng() * TAU
  const seam = (x) => 440 + Math.sin(x * k + ph) * A
  const dur = time * 0.82
  let x = 60, ty = seam(60), y = ty, good = 0, total = 0, dir = 0, elapsed = 0
  const bead = []
  const game = {
    state: null,
    debug: () => ({ x, y, seamY: seam(x + 8) }),
    update(dt) {
      elapsed += dt
      ty += dir * 380 * dt
      y += (ty - y) * Math.min(1, dt * 14)
      x = 60 + Math.min(1, elapsed / dur) * 480
      const on = Math.abs(y - seam(x)) < 24
      total += dt; if (on) good += dt
      bead.push({ x, y, on })
      if (elapsed >= dur) game.state = good / total >= 0.7 ? 'win' : 'lose'
    },
    down(px, py) { ty = py },
    move(px, py) { ty = py },
    key(name, isDown) {
      if (name === 'up') dir = isDown ? -1 : (dir === -1 ? 0 : dir)
      if (name === 'down') dir = isDown ? 1 : (dir === 1 ? 0 : dir)
    },
    draw(g, t) {
      bg(g, '#1a2a36', '#0c161e')
      const top = g.createLinearGradient(0, 200, 0, 680)
      top.addColorStop(0, '#8ea3b2'); top.addColorStop(1, '#5f7585')
      g.fillStyle = top
      g.beginPath(); g.moveTo(30, 200); g.lineTo(570, 200)
      for (let px = 570; px >= 30; px -= 10) g.lineTo(px, seam(px) - 3)
      g.closePath(); g.fill()
      g.fillStyle = '#6f8595'
      g.beginPath(); g.moveTo(30, 680); g.lineTo(570, 680)
      for (let px = 570; px >= 30; px -= 10) g.lineTo(px, seam(px) + 3)
      g.closePath(); g.fill()
      g.strokeStyle = '#ffffff40'; g.lineWidth = 2; g.setLineDash([6, 8])
      g.beginPath(); for (let px = 30; px <= 570; px += 8) g.lineTo(px, seam(px)); g.stroke(); g.setLineDash([])
      g.lineCap = 'round'
      for (let i = 1; i < bead.length; i += 1) {
        const a = bead[i - 1], b = bead[i]
        g.strokeStyle = b.on ? '#ffcf7a' : '#6b6b6b'; g.lineWidth = 10
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
      }
      const glow = g.createRadialGradient(x, y, 2, x, y, 46)
      glow.addColorStop(0, '#ffffffff'); glow.addColorStop(0.3, '#9fe8ffcc'); glow.addColorStop(1, '#9fe8ff00')
      g.fillStyle = glow; g.beginPath(); g.arc(x, y, 46, 0, TAU); g.fill()
      g.fillStyle = '#ffd166'
      for (let i = 0; i < 6; i += 1) { const q = t * 30 + i; g.fillRect(x + Math.cos(q) * (12 + (i * 7) % 20), y + Math.sin(q * 1.3) * 18, 3, 3) }
      g.fillStyle = '#2b3f4f'; g.save(); g.translate(x, y); g.rotate(-0.6); rr(g, -8, -90, 16, 80, 6); g.fill(); g.restore()
      const pct = total ? Math.round(good / total * 100) : 100
      text(g, `용접 품질 ${pct}%`, W / 2, 140, { size: 24, color: pct >= 70 ? C.green : C.red })
      keyHint(g, '손가락·마우스로 횃불 높이 맞추기 · 키보드 ↑↓', 730)
    },
  }
  return game
}

// 9. 시운전: 부표 사이 항로 유지
function channel(level, rng) {
  const ph = rng() * TAU
  const half = level >= 3 ? 92 : level >= 2 ? 98 : 108
  const center = (wy) => 300 + Math.sin(wy * 0.004 + ph) * 105 + Math.sin(wy * 0.009 + ph * 2) * 28
  const scroll = 230
  const shipY = 600
  let world = 0, x = center(H - shipY), vx = 0, steer = 0, keyDir = 0, crashed = false
  const at = (sy) => center(world + (H - sy))
  const game = {
    state: null,
    debug: () => ({ x, c: at(shipY + -40), vx }),
    survive: true,
    update(dt, t) {
      world += scroll * dt
      const drift = Math.sin(t * 1.7 + ph) * 140
      const s = keyDir || steer
      vx += (s * 1100 + drift) * dt
      vx *= Math.max(0, 1 - dt * 2.6)
      x += vx * dt
      if (Math.abs(x - at(shipY)) > half - 16) { crashed = true; game.state = 'lose' }
    },
    down(px) { steer = px < W / 2 ? -1 : 1 },
    move(px) { if (steer) steer = px < W / 2 ? -1 : 1 },
    up() { steer = 0 },
    key(name, isDown) {
      if (name === 'left') keyDir = isDown ? -1 : (keyDir === -1 ? 0 : keyDir)
      if (name === 'right') keyDir = isDown ? 1 : (keyDir === 1 ? 0 : keyDir)
    },
    draw(g, t) {
      bg(g, '#1c7cab', '#0f4f74')
      g.strokeStyle = '#ffffff14'; g.lineWidth = 2
      for (let i = 0; i < 18; i += 1) {
        const yy = ((i * 61 + world * 0.9) % (H + 40)) - 20
        const xx = (i * 137) % W
        g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + 14, yy - 6, xx + 28, yy); g.stroke()
      }
      g.fillStyle = '#ffffff10'
      g.beginPath()
      for (let sy = 0; sy <= H; sy += 20) g.lineTo(at(sy) - half, sy)
      for (let sy = H; sy >= 0; sy -= 20) g.lineTo(at(sy) + half, sy)
      g.fill()
      const spacing = 90
      const first = Math.floor(world / spacing)
      for (let k = first; k < first + 12; k += 1) {
        const wy = k * spacing
        const sy = H - (wy - world)
        if (sy < -20 || sy > H + 20) continue
        const c = center(wy)
        for (const [side, col] of [[-1, '#ff5d6c'], [1, '#59e39a']]) {
          const bx = c + side * half
          g.fillStyle = '#0b1d2c55'; g.beginPath(); g.ellipse(bx, sy + 8, 12, 5, 0, 0, TAU); g.fill()
          g.fillStyle = col; rr(g, bx - 8, sy - 16, 16, 24, 5); g.fill()
          g.fillStyle = '#fff'; g.fillRect(bx - 8, sy - 6, 16, 4)
        }
      }
      // 항적과 함정
      g.strokeStyle = '#ffffff55'; g.lineWidth = 6
      g.beginPath(); g.moveTo(x - 10, shipY + 40); g.lineTo(x - 30 - vx * 0.05, H); g.moveTo(x + 10, shipY + 40); g.lineTo(x + 30 - vx * 0.05, H); g.stroke()
      g.save(); g.translate(x, shipY); g.rotate(vx * 0.0012)
      g.fillStyle = crashed ? C.red : '#e3edf3'
      g.beginPath(); g.moveTo(0, -56); g.quadraticCurveTo(20, -20, 17, 44); g.lineTo(-17, 44); g.quadraticCurveTo(-20, -20, 0, -56); g.fill()
      g.fillStyle = '#7f97a8'; rr(g, -9, -10, 18, 28, 4); g.fill()
      g.restore()
      text(g, '빨강·초록 부표 사이를 지나가요', W / 2, 138, { size: 20, color: '#e9f8ff', stroke: '#0b1d2c88' })
      keyHint(g, '화면 왼쪽·오른쪽을 누르고 있기 · 키보드 ←→', 744)
    },
  }
  return game
}

// 10. 시운전: 진동하는 소음원 찾기
function noise(level, rng) {
  const names = ['발전기', '펌프', '압축기', '송풍기', '감속기', '냉동기']
  const loud = randInt(rng, 0, 5)
  const amp = level >= 3 ? 2.2 : level >= 2 ? 3 : 4.2
  let picked = -1
  const cellX = (i) => 160 + (i % 2) * 280
  const cellY = (i) => 260 + Math.floor(i / 2) * 160
  const choose = (i) => { if (picked >= 0) return; picked = i; game.state = i === loud ? 'win' : 'lose' }
  const game = {
    state: null,
    debug: () => ({ answer: loud }),
    down(x, y) { const i = names.findIndex((_, k) => Math.abs(x - cellX(k)) < 120 && Math.abs(y - cellY(k)) < 66); if (i >= 0) choose(i) },
    key(name, isDown) { if (!isDown) return; const k = Number(name) - 1; if (k >= 0 && k < 6) choose(k) },
    draw(g, t) {
      bg(g, '#2a2f3a', '#14171d')
      names.forEach((name, i) => {
        const shaking = i === loud
        const ox = shaking ? Math.sin(t * 70) * amp : 0
        const oy = shaking ? Math.cos(t * 53) * amp * 0.6 : 0
        g.save(); g.translate(cellX(i) + ox, cellY(i) + oy)
        g.fillStyle = picked === i ? (i === loud ? '#59e39a44' : '#ff5d6c44') : '#ffffff10'
        rr(g, -118, -64, 236, 128, 16); g.fill()
        g.fillStyle = ['#7f97a8', '#5ec8f2', '#c9a7ff', '#7fe3c7', '#ffb35c', '#9ec5ff'][i]
        rr(g, -60, -34, 74, 50, 8); g.fill()
        g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(-23, -9, 15, 0, TAU); g.fill()
        g.fillStyle = '#394552'; g.fillRect(-68, 16, 90, 8)
        text(g, `${i + 1}`, 60, -24, { size: 22, color: '#ffffffaa' })
        text(g, name, 60, 10, { size: 19, color: '#fff' })
        g.restore()
        if (shaking) {
          g.strokeStyle = `rgba(255,255,255,${0.12 + 0.08 * Math.sin(t * 12)})`; g.lineWidth = 2
          for (const r of [26, 38]) { g.beginPath(); g.arc(cellX(i) - 23, cellY(i) - 9, r + (t * 30) % 12, -0.9, 0.9); g.stroke() }
        }
        if (picked === i) (i === loud ? check : cross)(g, cellX(i) + 90, cellY(i) - 44, 18)
      })
      text(g, '기관실 장비 중 혼자 떨고 있는 범인을 찾아요', W / 2, 150, { size: 20, color: '#f1f4f8' })
      keyHint(g, '흔들리는 장비를 탭 · 키보드 1~6', 735)
    },
  }
  return game
}

// 11. 종합설계(잠수함): 중성부력 유지
function buoyancy(level) {
  const mid = 440, half = level >= 3 ? 56 : level >= 2 ? 64 : 74
  let y = mid - 10, vy = 0, bubbles = [], out = false
  const blow = () => { vy = -150; for (let i = 0; i < 6; i += 1) bubbles.push({ x: 300 + (Math.random() - 0.5) * 120, y: y + 10, v: 60 + Math.random() * 60, life: 1 }) }
  const game = {
    state: null,
    debug: () => ({ y, mid, vy }),
    survive: true,
    update(dt) {
      vy += 220 * dt; vy = Math.min(vy, 200); y += vy * dt
      bubbles = bubbles.filter((b) => (b.life -= dt) > 0).map((b) => ({ ...b, y: b.y - b.v * dt }))
      if (Math.abs(y - mid) > half) { out = true; game.state = 'lose' }
    },
    down: blow,
    key(name, isDown) { if (isDown && (name === 'action' || name === 'up')) blow() },
    draw(g, t) {
      bg(g, '#0f5b80', '#03141f')
      g.fillStyle = '#ffffff08'
      for (let i = 0; i < 6; i += 1) { g.beginPath(); g.moveTo(80 + i * 100, 0); g.lineTo(40 + i * 100 + Math.sin(t + i) * 20, H); g.lineTo(70 + i * 100, H); g.closePath(); g.fill() }
      g.fillStyle = out ? '#ff5d6c22' : '#59e39a1c'
      g.fillRect(0, mid - half, W, half * 2)
      g.strokeStyle = out ? C.red : C.green; g.lineWidth = 2; g.setLineDash([12, 8])
      g.beginPath(); g.moveTo(0, mid - half); g.lineTo(W, mid - half); g.moveTo(0, mid + half); g.lineTo(W, mid + half); g.stroke(); g.setLineDash([])
      for (let d = 0; d <= 8; d += 1) { const yy = 180 + d * 60; text(g, `${d * 25}m`, 34, yy, { size: 13, weight: 600, color: '#ffffff66' }); g.fillStyle = '#ffffff33'; g.fillRect(60, yy, 12, 2) }
      text(g, '작전 심도', W - 70, mid, { size: 16, color: out ? C.red : C.green })
      for (const b of bubbles) { g.strokeStyle = `rgba(255,255,255,${b.life})`; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, 5, 0, TAU); g.stroke() }
      shipSide(g, 'sub', 300, y + 6, 0.95, { hull: '#4a5966', dark: '#262f37' })
      text(g, '탭할 때마다 밸러스트를 불어 살짝 떠올라요', W / 2, 140, { size: 20, color: '#d9f3ff' })
      keyHint(g, '초록 띠 안에 머물기 · 탭 또는 Space', 740)
    },
  }
  return game
}

// 12. 기본설계: 선주 요구에 맞는 함정 고르기
const ORDERS = [
  { ask: '헬기를 싣고 먼 바다를 오래 순찰해 주세요', kind: 'opv' },
  { ask: '바다 위에서 다른 함정에 연료와 물을 보급해 주세요', kind: 'supply' },
  { ask: '물속에 숨어서 조용히 오래 머물러야 해요', kind: 'sub' },
  { ask: '높은 레이더로 넓은 하늘과 바다를 지켜 주세요', kind: 'destroyer' },
  { ask: '병력과 차량을 해안에 내려 줘야 해요', kind: 'amphib' },
  { ask: '연안에서 누구보다 빠르게 출동해야 해요', kind: 'fast' },
]
const KIND_NAME = { destroyer: '구축함', opv: '원해경비함', fast: '고속정', sub: '잠수함', supply: '군수지원함', amphib: '상륙함' }

function order(level, rng) {
  const req = ORDERS[randInt(rng, 0, ORDERS.length - 1)]
  const others = shuffle(rng, Object.keys(KIND_NAME).filter((k) => k !== req.kind)).slice(0, 2)
  const options = shuffle(rng, [req.kind, ...others])
  let picked = -1
  const cardY = (i) => 330 + i * 140
  const choose = (i) => { if (picked >= 0) return; picked = i; game.state = options[i] === req.kind ? 'win' : 'lose' }
  const game = {
    state: null,
    debug: () => ({ answer: options.indexOf(req.kind) }),
    down(x, y) { const i = options.findIndex((_, k) => Math.abs(y - cardY(k)) < 62 && x > 40 && x < 560); if (i >= 0) choose(i) },
    key(name, isDown) { if (!isDown) return; const k = Number(name) - 1; if (k >= 0 && k < 3) choose(k) },
    draw(g) {
      bg(g, '#efe6d2', '#d9cdb3')
      g.fillStyle = '#fffaf0'; rr(g, 40, 130, 520, 120, 14); g.fill()
      g.strokeStyle = '#c94f4f'; g.lineWidth = 3; g.strokeRect(470, 145, 72, 30)
      text(g, '선주 요구', 506, 160, { size: 15, color: '#c94f4f' })
      text(g, '선주 요구서 · 가상 해군', 64, 160, { size: 15, weight: 700, color: '#7b6b55', align: 'left' })
      text(g, `“${req.ask}”`, W / 2, 210, { size: req.ask.length > 22 ? 20 : 22, color: '#2b241a' })
      options.forEach((kind, i) => {
        const y = cardY(i)
        const state = picked === i ? (kind === req.kind ? 'ok' : 'bad') : picked >= 0 && kind === req.kind ? 'ok' : ''
        g.fillStyle = state === 'ok' ? '#d9f7e3' : state === 'bad' ? '#ffe0e3' : '#ffffffcc'
        rr(g, 40, y - 60, 520, 120, 16); g.fill()
        g.save(); g.beginPath(); g.rect(40, y - 60, 330, 120); g.clip()
        g.fillStyle = '#a9d6ea'; g.fillRect(40, y + 22, 330, 38)
        shipSide(g, kind, 205, y + 26, 0.58, { hull: '#56697a', top: '#b7c4ce', dark: '#33444f' })
        g.restore()
        text(g, `${i + 1}`, 400, y, { size: 26, color: '#9b8a70' })
        text(g, KIND_NAME[kind], 480, y, { size: 24, color: '#2b241a' })
        if (state === 'ok') check(g, 540, y - 40, 15)
        if (state === 'bad') cross(g, 540, y - 40, 15)
      })
      keyHint(g, '알맞은 함정을 탭 · 키보드 1~3', 744)
      void level
    },
  }
  return game
}

export const GAMES = [
  { id: 'order', job: 'basic', verb: '요구에 맞는 배를 골라!', time: 5.5, create: order },
  { id: 'stiffen', job: 'hull', verb: '보강재를 대!', time: 5, create: stiffen },
  { id: 'balance', job: 'general', verb: '수평을 맞춰!', time: 6, create: balance },
  { id: 'pipes', job: 'machinery', verb: '물길을 이어!', time: 7, create: pipes },
  { id: 'power', job: 'electric', verb: '전기를 연결해!', time: 6.5, create: power },
  { id: 'sensor', job: 'combat', verb: '사각지대를 없애!', time: 5, create: sensor },
  { id: 'anchor', job: 'deck', verb: '닻을 내려!', time: 5.5, create: anchor },
  { id: 'crane', job: 'production', verb: '블록을 올려!', time: 5, create: crane },
  { id: 'weld', job: 'hull', verb: '용접선을 따라가!', time: 5.5, create: weld },
  { id: 'channel', job: 'trial', verb: '항로를 지켜!', time: 6, survive: true, create: channel },
  { id: 'noise', job: 'trial', verb: '소음원을 찾아!', time: 4.5, create: noise },
  { id: 'buoyancy', job: 'general', verb: '심도를 유지해!', time: 5.5, survive: true, create: buoyancy },
]

export { W, H }
