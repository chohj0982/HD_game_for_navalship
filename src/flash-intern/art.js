// 번개 인턴십 공통 그리기 도구 (논리 좌표 600×800)
import { shipArt } from './ships.js'

const TAU = Math.PI * 2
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

/** 측면 함정: ships.js의 상세 일러스트로 그린다 (색 옵션은 무시) */
export function shipSide(g, kind, x, y, s = 1, opts = {}) {
  shipArt(g, kind, x, y, s, { palette: opts.palette, shadow: opts.shadow ?? true })
}

/** 하늘·구름·먼 산·바다가 있는 원경. horizon=수평선 y */
export function skyScene(g, t, horizon, { mood = 'day', hills = true, to = H } = {}) {
  const sky = mood === 'dusk'
    ? [[0, '#24365e'], [0.55, '#c76b6b'], [1, '#ffc58a']]
    : [[0, '#4aa3d6'], [0.7, '#a9dcf2'], [1, '#e6f6fc']]
  const grd = g.createLinearGradient(0, 0, 0, horizon)
  sky.forEach(([o, c]) => grd.addColorStop(o, c))
  g.fillStyle = grd
  g.fillRect(0, 0, W, horizon + 2)
  const sunX = mood === 'dusk' ? 430 : 470, sunY = mood === 'dusk' ? horizon - 30 : horizon * 0.35
  const sun = g.createRadialGradient(sunX, sunY, 4, sunX, sunY, 160)
  sun.addColorStop(0, mood === 'dusk' ? '#fff1c8' : '#ffffff')
  sun.addColorStop(0.12, mood === 'dusk' ? '#ffd08acc' : '#fffbe6cc')
  sun.addColorStop(1, '#ffffff00')
  g.fillStyle = sun
  g.fillRect(0, 0, W, horizon)
  g.fillStyle = mood === 'dusk' ? '#ffd9c255' : '#ffffffaa'
  for (let k = 0; k < 4; k += 1) {
    const cx = ((k * 190 + t * (8 + k * 3)) % (W + 240)) - 120, cy = 40 + k * 26 + (k % 2) * 18
    if (cy > horizon - 30) continue
    for (const [dx, dy, r] of [[0, 0, 26], [26, -8, 22], [50, 2, 24], [-24, 4, 18], [74, 6, 16]]) {
      g.beginPath(); g.ellipse(cx + dx, cy + dy, r * 1.4, r * 0.7, 0, 0, TAU); g.fill()
    }
  }
  if (hills) {
    g.fillStyle = mood === 'dusk' ? '#4a3d5a' : '#7aa5b8'
    g.beginPath(); g.moveTo(0, horizon)
    for (let x = 0; x <= W; x += 20) g.lineTo(x, horizon - 10 - Math.abs(Math.sin(x * 0.011 + 1)) * 22 - Math.sin(x * 0.037) * 5)
    g.lineTo(W, horizon); g.fill()
  }
  const sea = g.createLinearGradient(0, horizon, 0, to)
  sea.addColorStop(0, mood === 'dusk' ? '#5a6f93' : '#3d9bc7')
  sea.addColorStop(0.4, mood === 'dusk' ? '#2f4a6e' : '#1f76a3')
  sea.addColorStop(1, mood === 'dusk' ? '#132a44' : '#0b3f60')
  g.fillStyle = sea
  g.fillRect(0, horizon, W, to - horizon)
  g.fillStyle = mood === 'dusk' ? '#ffd59a66' : '#ffffff55'
  for (let k = 0; k < 26; k += 1) {
    const yy = horizon + 6 + (k * k * 3) % Math.max(10, to - horizon - 10)
    const ww = 10 + (k * 7) % 30
    const xx = ((k * 97 + t * 14 * ((k % 3) + 1)) % (W + 60)) - 30
    g.fillRect(xx, yy, ww * (1 + (yy - horizon) / 300), 1.5)
  }
}

/** 배 앞을 덮는 반투명 물 (배가 물에 잠긴 것처럼 보이게) */
export function waterFront(g, y, t, { alpha = 0.72, to = H, color = '31,118,163', width = W } = {}) {
  const grd = g.createLinearGradient(0, y, 0, to)
  grd.addColorStop(0, `rgba(${color},${alpha * 0.85})`)
  grd.addColorStop(1, `rgba(11,50,80,${Math.min(1, alpha + 0.2)})`)
  g.fillStyle = grd
  g.beginPath(); g.moveTo(0, to)
  for (let x = 0; x <= width; x += 8) g.lineTo(x, y + Math.sin(x / 34 + t * 2.4) * 2.2 + Math.sin(x / 13 - t * 3) * 1)
  g.lineTo(width, to); g.closePath(); g.fill()
  g.strokeStyle = '#ffffffaa'; g.lineWidth = 1.6
  g.beginPath()
  for (let x = 0; x <= width; x += 8) g.lineTo(x, y + Math.sin(x / 34 + t * 2.4) * 2.2 + Math.sin(x / 13 - t * 3) * 1)
  g.stroke()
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
