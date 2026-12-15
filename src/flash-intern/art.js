// 번개 인턴십 공통 그리기 도구 (논리 좌표 600×800)
export const W = 600
export const H = 800
export const FONT = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", system-ui, sans-serif'

export const C = {
  navy: '#0b1d2c', deep: '#0f2a3d', steel: '#7f97a8', steelDark: '#4b6273', steelLight: '#c3d3dd',
  hull: '#5d7384', hullDark: '#34495a', deck: '#9fb0bc', red: '#ff5d6c', green: '#59e39a', mint: '#7fe3c7',
  amber: '#ffb35c', gold: '#ffd166', sea: '#1f6f95', seaDeep: '#0d3d5a', foam: '#e7f6ff', white: '#f4fbff', ink: '#0b1d2c',
}

export function rr(g, x, y, w, h, r) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}

export function text(g, str, x, y, { size = 24, weight = 800, color = C.white, align = 'center', base = 'middle', stroke = null } = {}) {
  g.font = `${weight} ${size}px ${FONT}`
  g.textAlign = align
  g.textBaseline = base
  if (stroke) { g.lineWidth = Math.max(3, size / 6); g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(str, x, y) }
  g.fillStyle = color
  g.fillText(str, x, y)
}

export function bg(g, top, bottom) {
  const grd = g.createLinearGradient(0, 0, 0, H)
  grd.addColorStop(0, top)
  grd.addColorStop(1, bottom)
  g.fillStyle = grd
  g.fillRect(0, 0, W, H)
}

/** 도면 모눈 배경 */
export function blueprint(g) {
  bg(g, '#123a57', '#0b2538')
  g.strokeStyle = '#ffffff10'
  g.lineWidth = 1
  for (let x = 0; x <= W; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke() }
  for (let y = 0; y <= H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }
  g.strokeStyle = '#ffffff1e'
  for (let x = 0; x <= W; x += 150) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke() }
  for (let y = 0; y <= H; y += 150) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }
}

/** 파도선 */
export function waves(g, y, t, { color = C.sea, deep = C.seaDeep, amp = 6, len = 80, to = H } = {}) {
  const grd = g.createLinearGradient(0, y, 0, to)
  grd.addColorStop(0, color)
  grd.addColorStop(1, deep)
  g.fillStyle = grd
  g.beginPath()
  g.moveTo(0, to)
  for (let x = 0; x <= W; x += 10) g.lineTo(x, y + Math.sin(x / len * Math.PI * 2 + t * 2) * amp)
  g.lineTo(W, to)
  g.closePath()
  g.fill()
  g.strokeStyle = '#ffffff55'
  g.lineWidth = 2
  g.beginPath()
  for (let x = 0; x <= W; x += 10) g.lineTo(x, y + Math.sin(x / len * Math.PI * 2 + t * 2) * amp)
  g.stroke()
}

/**
 * 측면 함정 실루엣. kind: destroyer | opv | fast | sub | supply | amphib
 * 중심 (x, y)=수선 중앙, s=배율(길이 약 300*s)
 */
export function shipSide(g, kind, x, y, s = 1, { hull = C.hull, top = C.deck, dark = C.hullDark } = {}) {
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  g.lineJoin = 'round'
  if (kind === 'sub') {
    g.fillStyle = dark
    rr(g, -150, -26, 290, 40, 20); g.fill()
    g.fillStyle = hull
    rr(g, -150, -26, 290, 22, [20, 20, 0, 0]); g.fill()
    g.fillStyle = dark
    g.beginPath(); g.moveTo(-40, -26); g.lineTo(-32, -64); g.lineTo(10, -64); g.lineTo(18, -26); g.closePath(); g.fill()
    g.fillRect(-36, -50, 64, 4)
    g.beginPath(); g.moveTo(-150, -6); g.lineTo(-184, -26); g.lineTo(-184, 14); g.closePath(); g.fill()
    g.restore()
    return
  }
  const L = kind === 'fast' ? 220 : kind === 'supply' ? 330 : kind === 'amphib' ? 320 : kind === 'opv' ? 280 : 300
  const hb = kind === 'fast' ? 22 : 30
  g.fillStyle = dark
  g.beginPath()
  g.moveTo(-L / 2, -hb)
  g.lineTo(L / 2 + 18, -hb - 8)
  g.lineTo(L / 2 - 14, 8)
  g.lineTo(-L / 2 + 6, 8)
  g.closePath()
  g.fill()
  g.fillStyle = hull
  g.beginPath()
  g.moveTo(-L / 2, -hb)
  g.lineTo(L / 2 + 18, -hb - 8)
  g.lineTo(L / 2 + 4, -hb + 10)
  g.lineTo(-L / 2, -hb + 10)
  g.closePath()
  g.fill()
  g.fillStyle = top
  if (kind === 'destroyer') {
    rr(g, -40, -hb - 38, 90, 38, 4); g.fill()
    g.beginPath(); g.moveTo(-10, -hb - 38); g.lineTo(0, -hb - 92); g.lineTo(14, -hb - 92); g.lineTo(26, -hb - 38); g.fill()
    rr(g, -110, -hb - 24, 50, 24, 3); g.fill()
    g.fillRect(90, -hb - 14, 26, 10); g.fillRect(110, -hb - 12, 34, 4)
  } else if (kind === 'opv') {
    rr(g, 10, -hb - 40, 80, 40, 4); g.fill()
    g.beginPath(); g.moveTo(40, -hb - 40); g.lineTo(48, -hb - 76); g.lineTo(58, -hb - 76); g.lineTo(66, -hb - 40); g.fill()
    rr(g, -60, -hb - 30, 66, 30, 3); g.fill()
    g.fillStyle = C.gold
    g.fillRect(-138, -hb - 3, 70, 3)
    g.fillStyle = top
  } else if (kind === 'fast') {
    rr(g, -10, -hb - 30, 70, 30, 6); g.fill()
    g.fillRect(24, -hb - 52, 6, 22)
    g.fillRect(70, -hb - 10, 16, 8)
  } else if (kind === 'supply') {
    rr(g, -150, -hb - 44, 60, 44, 4); g.fill()
    for (const px of [-60, 0, 60]) { g.fillRect(px, -hb - 60, 6, 60); g.fillRect(px - 20, -hb - 60, 46, 5) }
    rr(g, 110, -hb - 26, 40, 26, 3); g.fill()
  } else if (kind === 'amphib') {
    rr(g, 60, -hb - 46, 70, 46, 4); g.fill()
    g.fillRect(84, -hb - 76, 8, 30)
    g.fillStyle = '#8297a5'
    g.fillRect(-160, -hb - 12, 210, 12)
    g.fillStyle = top
    rr(g, -140, -hb - 28, 40, 16, 3); g.fill(); rr(g, -90, -hb - 28, 40, 16, 3); g.fill()
  }
  g.restore()
}

export function check(g, x, y, r = 22, color = C.green) {
  g.fillStyle = color
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  g.strokeStyle = C.ink
  g.lineWidth = r * 0.22
  g.lineCap = 'round'
  g.beginPath(); g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.35); g.lineTo(x + r * 0.5, y - r * 0.35); g.stroke()
}

export function cross(g, x, y, r = 22) {
  g.fillStyle = C.red
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  g.strokeStyle = C.ink
  g.lineWidth = r * 0.22
  g.lineCap = 'round'
  g.beginPath(); g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); g.stroke()
}

export function keyHint(g, str, y = 712) {
  text(g, str, W / 2, y, { size: 17, weight: 700, color: '#d8eaf3cc' })
}
