// 번개 인턴십 함정 측면도 (가상 함형, 공개된 일반 형태만 참고한 일러스트)
// shipArt(g, kind, x, y, s, opts): (x, y)=수선 중앙, s=배율(선체 길이 약 300*s)

const TAU = Math.PI * 2

function vgrad(g, y0, y1, stops) {
  const grd = g.createLinearGradient(0, y0, 0, y1)
  stops.forEach(([o, c]) => grd.addColorStop(o, c))
  return grd
}

function poly(g, pts, fill, stroke) {
  g.beginPath()
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)))
  g.closePath()
  if (fill) { g.fillStyle = fill; g.fill() }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke() }
}

/** 상부 구조 블록: 위가 밝고 아래가 어두운 면 + 윗선 하이라이트 */
function block(g, pts, pal, { top = null, bottom = null } = {}) {
  const ys = pts.map((p) => p[1])
  const y0 = top ?? Math.min(...ys), y1 = bottom ?? Math.max(...ys)
  poly(g, pts, vgrad(g, y0, y1, [[0, pal.light], [1, pal.mid]]))
  g.strokeStyle = pal.edge
  g.lineWidth = 1.2
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.stroke()
}

function windows(g, x0, x1, y, h, color = '#1a2a36') {
  g.fillStyle = color
  for (let x = x0; x < x1 - 4; x += 9) g.fillRect(x, y, 6, h)
  g.fillStyle = '#9fd6ff55'
  for (let x = x0; x < x1 - 4; x += 9) g.fillRect(x, y, 6, 1.2)
}

function hullPath(g, L, fBow, fStern, draft, rake) {
  const xb = L / 2, xs = -L / 2
  g.beginPath()
  g.moveTo(xs, -fStern)
  g.bezierCurveTo(xs + L * 0.35, -fStern - 1, xb - L * 0.25, -fStern - 2, xb + rake, -fBow)
  g.quadraticCurveTo(xb + rake * 0.55, -fBow * 0.35, xb, 0)
  g.quadraticCurveTo(xb - 6, draft * 0.9, xb - 24, draft)
  g.lineTo(xs + 18, draft * 0.92)
  g.quadraticCurveTo(xs + 4, draft * 0.7, xs, draft * 0.2)
  g.closePath()
}

function hull(g, { L, fBow, fStern, draft, rake, pal, number }) {
  g.save()
  hullPath(g, L, fBow, fStern, draft, rake)
  g.fillStyle = vgrad(g, -fBow, draft, [[0, pal.hullLight], [0.55, pal.hull], [1, pal.hullDark]])
  g.fill()
  g.clip()
  // 수선 아래 방오도료와 수선대
  g.fillStyle = vgrad(g, 0, draft, [[0, '#8a2b2b'], [1, '#5a1a1d']])
  g.fillRect(-L, 1, L * 2, draft + 10)
  g.fillStyle = '#1c2228'
  g.fillRect(-L, -2.5, L * 2, 4)
  // 갑판선 하이라이트와 외판 이음선
  g.strokeStyle = '#ffffff20'
  g.lineWidth = 1
  for (let k = -L / 2 + 40; k < L / 2; k += 46) { g.beginPath(); g.moveTo(k, -fBow); g.lineTo(k, 0); g.stroke() }
  g.restore()
  g.strokeStyle = pal.edge
  g.lineWidth = 1.6
  g.beginPath()
  g.moveTo(-L / 2, -fStern)
  g.bezierCurveTo(-L / 2 + L * 0.35, -fStern - 1, L / 2 - L * 0.25, -fStern - 2, L / 2 + rake, -fBow)
  g.stroke()
  // 닻 구멍과 함번
  g.fillStyle = '#1c2228'
  g.beginPath(); g.ellipse(L / 2 - 16, -fBow * 0.55, 3.2, 2.4, 0, 0, TAU); g.fill()
  if (number) {
    g.font = `900 ${Math.round(fBow * 0.5)}px system-ui, sans-serif`
    g.fillStyle = '#f4f7f9'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(number, L / 2 - 46, -fBow * 0.5)
  }
}

function gun(g, x, y, s, pal) {
  poly(g, [[x - 10 * s, y], [x - 8 * s, y - 8 * s], [x + 6 * s, y - 9 * s], [x + 11 * s, y - 3 * s], [x + 11 * s, y]], vgrad(g, y - 9 * s, y, [[0, pal.light], [1, pal.mid]]))
  g.strokeStyle = pal.dark; g.lineWidth = 2.2 * s; g.lineCap = 'round'
  g.beginPath(); g.moveTo(x + 8 * s, y - 6 * s); g.lineTo(x + 30 * s, y - 9 * s); g.stroke()
}

function mastLattice(g, x, base, h, pal) {
  g.strokeStyle = pal.dark; g.lineWidth = 1.6
  g.beginPath(); g.moveTo(x - 6, base); g.lineTo(x - 1.5, base - h); g.moveTo(x + 6, base); g.lineTo(x + 1.5, base - h)
  for (let k = 1; k < 5; k += 1) { const yy = base - h * k / 5; const w = 6 - 4.5 * k / 5; g.moveTo(x - w, yy); g.lineTo(x + w, yy) }
  g.stroke()
  g.fillStyle = pal.light
  g.fillRect(x - 10, base - h * 0.62, 20, 2)
  g.fillRect(x - 7, base - h * 0.85, 14, 2)
  g.beginPath(); g.ellipse(x, base - h - 3, 7, 3, 0, 0, TAU); g.fill()
}

function boat(g, x, y, w = 22) {
  g.fillStyle = '#ff7a2f'
  g.beginPath(); g.moveTo(x - w / 2, y - 6); g.lineTo(x + w / 2, y - 6); g.quadraticCurveTo(x + w / 2, y, x + w / 2 - 6, y); g.lineTo(x - w / 2 + 3, y); g.closePath(); g.fill()
  g.fillStyle = '#f2f2f2'; g.fillRect(x - 4, y - 10, 9, 4)
}

function helideck(g, x0, x1, y, pal) {
  g.fillStyle = pal.deck
  g.fillRect(x0, y - 3, x1 - x0, 3)
  g.fillStyle = '#ffd166'
  g.fillRect(x0 + 6, y - 3, x1 - x0 - 12, 1.2)
  g.strokeStyle = pal.dark; g.lineWidth = 1
  for (let x = x0 + 4; x < x1; x += 8) { g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y - 7); g.stroke() }
  g.beginPath(); g.moveTo(x0, y - 7); g.lineTo(x1, y - 7); g.stroke()
}

const PALETTE = {
  navy: { hullLight: '#9aa7b1', hull: '#7c8994', hullDark: '#56636e', light: '#b4c0c9', mid: '#8a97a1', dark: '#3a4650', edge: '#d9e2e8', deck: '#5f6b74' },
  white: { hullLight: '#f2f5f7', hull: '#dde3e8', hullDark: '#aab4bc', light: '#ffffff', mid: '#d3dbe1', dark: '#4a5660', edge: '#ffffff', deck: '#7d8890' },
}

const DRAW = {
  destroyer(g, pal) {
    const L = 300
    hull(g, { L, fBow: 30, fStern: 22, draft: 18, rake: 22, pal, number: '801' })
    gun(g, 112, -27, 1.1, pal)
    block(g, [[70, -30], [96, -29], [96, -25], [70, -26]], pal)
    g.fillStyle = pal.dark; for (let k = 0; k < 4; k += 1) g.fillRect(73 + k * 6, -29, 4, 2)
    // 함교·통합 마스트
    block(g, [[-6, -60], [44, -60], [62, -28], [-14, -26]], pal)
    windows(g, 6, 46, -54, 4)
    block(g, [[0, -60], [30, -60], [26, -98], [6, -98]], pal)
    poly(g, [[8, -90], [24, -90], [22, -74], [10, -74]], '#c7d1d8')
    poly(g, [[10, -88], [22, -88], [21, -77], [11, -77]], '#2d3a45')
    g.fillStyle = pal.dark; g.fillRect(14, -118, 3, 20); g.fillRect(8, -108, 15, 2)
    // 연돌 2개
    block(g, [[-58, -52], [-36, -52], [-30, -24], [-64, -24]], pal)
    g.fillStyle = '#2b3138'; g.fillRect(-56, -55, 18, 4)
    block(g, [[-92, -46], [-74, -46], [-68, -24], [-98, -24]], pal)
    g.fillStyle = '#2b3138'; g.fillRect(-90, -49, 14, 4)
    // 후부 VLS·격납고·비행갑판
    block(g, [[-128, -40], [-104, -40], [-100, -22], [-136, -22]], pal)
    block(g, [[-30, -32], [-4, -32], [-4, -26], [-30, -26]], pal)
    helideck(g, -150, -134, -21, pal)
    boat(g, -16, -34, 20)
  },
  opv(g, pal) {
    const L = 280
    hull(g, { L, fBow: 32, fStern: 22, draft: 15, rake: 20, pal, number: '602' })
    gun(g, 104, -30, 0.9, pal)
    block(g, [[20, -62], [72, -62], [88, -30], [10, -28]], pal)
    windows(g, 30, 76, -56, 5)
    block(g, [[-30, -46], [20, -46], [20, -26], [-34, -26]], pal)
    mastLattice(g, 46, -62, 40, pal)
    block(g, [[-24, -62], [-6, -62], [-2, -46], [-28, -46]], pal)
    g.fillStyle = '#2b3138'; g.fillRect(-22, -65, 14, 4)
    boat(g, -10, -48, 24)
    block(g, [[-80, -42], [-36, -42], [-36, -24], [-80, -24]], pal)
    helideck(g, -140, -82, -22, pal)
  },
  fast(g, pal) {
    const L = 220
    hull(g, { L, fBow: 24, fStern: 16, draft: 10, rake: 18, pal, number: '305' })
    gun(g, 70, -22, 0.8, pal)
    block(g, [[-10, -46], [36, -46], [54, -22], [-20, -20]], pal)
    windows(g, 0, 44, -41, 5)
    mastLattice(g, 14, -46, 32, pal)
    block(g, [[-70, -30], [-24, -30], [-24, -18], [-74, -18]], pal)
    g.fillStyle = pal.dark; g.fillRect(-96, -24, 16, 6)
    g.fillStyle = '#ffffff99'; g.beginPath(); g.ellipse(-112, 0, 18, 3, 0, 0, TAU); g.fill()
  },
  supply(g, pal) {
    const L = 330
    hull(g, { L, fBow: 34, fStern: 28, draft: 20, rake: 18, pal, number: '708' })
    block(g, [[96, -66], [140, -66], [150, -34], [90, -32]], pal)
    windows(g, 102, 144, -60, 5)
    mastLattice(g, 118, -66, 34, pal)
    for (const px of [-70, -10, 50]) {
      g.fillStyle = pal.mid; g.fillRect(px - 2, -84, 5, 52); g.fillRect(px + 22, -84, 5, 52)
      block(g, [[px - 6, -88], [px + 31, -88], [px + 31, -82], [px - 6, -82]], pal)
      g.strokeStyle = '#222b33'; g.lineWidth = 1.4
      g.beginPath(); g.moveTo(px + 2, -82); g.quadraticCurveTo(px + 30, -60, px + 48, -40); g.stroke()
    }
    block(g, [[-136, -64], [-100, -64], [-94, -32], [-140, -30]], pal)
    g.fillStyle = '#2b3138'; g.fillRect(-128, -68, 24, 5)
    helideck(g, -168, -142, -29, pal)
  },
  amphib(g, pal) {
    const L = 320
    hull(g, { L, fBow: 46, fStern: 44, draft: 18, rake: 14, pal, number: '901' })
    g.fillStyle = pal.deck; g.fillRect(-160, -50, 316, 5)
    g.fillStyle = '#ffd166'; for (let x = -150; x < 140; x += 26) g.fillRect(x, -49.5, 12, 1.2)
    block(g, [[30, -96], [80, -96], [86, -50], [24, -50]], pal)
    windows(g, 36, 80, -88, 5)
    block(g, [[40, -112], [66, -112], [62, -96], [44, -96]], pal)
    mastLattice(g, 54, -112, 26, pal)
    g.fillStyle = '#2b3138'; g.fillRect(-160, -42, 4, 40)
    g.fillStyle = '#2b3138'; g.fillRect(-60, -54, 30, 4)
  },
  sub(g, pal) {
    // 둥근 선수, 원통 선체, 세일·세일 수평타, X타
    const body = new Path2D()
    body.moveTo(150, -6)
    body.bezierCurveTo(150, -24, 130, -27, 110, -27)
    body.lineTo(-90, -27)
    body.bezierCurveTo(-130, -27, -160, -14, -178, -6)
    body.lineTo(-178, 2)
    body.bezierCurveTo(-160, 10, -130, 15, -90, 15)
    body.lineTo(110, 15)
    body.bezierCurveTo(130, 15, 150, 12, 150, -6)
    g.fillStyle = vgrad(g, -27, 15, [[0, '#56636c'], [0.35, '#3a444c'], [1, '#1b2126']])
    g.fill(body)
    g.strokeStyle = '#ffffff22'; g.lineWidth = 1.2
    g.beginPath(); g.moveTo(120, -25); g.lineTo(-100, -25); g.stroke()
    // 상부 트렁크(케이싱)
    g.fillStyle = vgrad(g, -33, -26, [[0, '#5d6a73'], [1, '#3d4850']])
    g.beginPath(); g.moveTo(118, -27); g.quadraticCurveTo(110, -33, 96, -33); g.lineTo(-120, -33); g.quadraticCurveTo(-140, -31, -152, -22); g.lineTo(-120, -27); g.closePath(); g.fill()
    // 세일
    g.fillStyle = vgrad(g, -78, -33, [[0, '#606d76'], [1, '#3a444c']])
    g.beginPath(); g.moveTo(40, -33); g.quadraticCurveTo(42, -76, 52, -78); g.lineTo(78, -78); g.quadraticCurveTo(86, -76, 90, -33); g.closePath(); g.fill()
    g.fillStyle = '#2a3238'; g.fillRect(58, -92, 3, 14); g.fillRect(66, -88, 2, 10)
    g.fillStyle = '#4d5961'
    g.beginPath(); g.moveTo(80, -60); g.lineTo(100, -58); g.lineTo(100, -55); g.lineTo(84, -55); g.closePath(); g.fill()
    // X타
    g.fillStyle = '#2f383f'
    g.beginPath(); g.moveTo(-140, -14); g.lineTo(-170, -38); g.lineTo(-180, -36); g.lineTo(-166, -10); g.closePath(); g.fill()
    g.beginPath(); g.moveTo(-140, 4); g.lineTo(-170, 26); g.lineTo(-180, 24); g.lineTo(-166, 0); g.closePath(); g.fill()
    g.fillStyle = '#20272c'; g.fillRect(-186, -10, 8, 14)
    // 측면 소나 배열
    g.fillStyle = '#ffffff14'
    for (let x = -60; x < 40; x += 10) g.fillRect(x, -6, 6, 3)
    void pal
  },
}

export function shipArt(g, kind, x, y, s = 1, { palette = 'navy', shadow = true } = {}) {
  const pal = PALETTE[palette] ?? PALETTE.navy
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  if (shadow && kind !== 'sub') {
    g.fillStyle = '#00000022'
    g.beginPath(); g.ellipse(0, 4, 160, 8, 0, 0, TAU); g.fill()
  }
  g.lineJoin = 'round'
  ;(DRAW[kind] ?? DRAW.destroyer)(g, pal)
  g.restore()
}

/** 수선 앞 하얀 물보라 */
export function bowWave(g, x, y, s = 1, t = 0) {
  g.save(); g.translate(x, y); g.scale(s, s)
  g.fillStyle = '#ffffffcc'
  for (let k = 0; k < 5; k += 1) {
    const o = Math.sin(t * 4 + k) * 2
    g.beginPath(); g.ellipse(150 - k * 10, 1 + o * 0.3, 14 - k * 2, 2.4, 0, 0, TAU); g.fill()
  }
  g.fillStyle = '#ffffff55'
  g.beginPath(); g.ellipse(-60, 2, 110, 2.2, 0, 0, TAU); g.fill()
  g.restore()
}
