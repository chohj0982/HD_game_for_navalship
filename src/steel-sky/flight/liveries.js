// 항공사 도장: 색·글자·꼬리 그림을 모두 코드로 직접 그린다(로고 파일을 가져다 쓰지 않음).
// USE_REAL을 false로 바꾸거나 화면의 도장 설정을 바꾸면 실제 항공사 대신 가상 항공사 도장이 나온다.
export const USE_REAL = true

const TAU = Math.PI * 2
const path = (g, pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath() }
const fill = (g, c, pts) => { g.fillStyle = c; path(g, pts); g.fill() }
/** 태극 */
export function taegeuk(g, x, y, r, red = '#cd2e3a', blue = '#0f4c9c', { tilt = -0.55, ring = 0, ringCol = '#fff' } = {}) {
  g.save(); g.translate(x, y); g.rotate(tilt)
  if (ring) { g.fillStyle = ringCol; g.beginPath(); g.arc(0, 0, r * (1 + ring), 0, TAU); g.fill() }
  g.fillStyle = blue; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill()
  g.fillStyle = red; g.beginPath(); g.arc(0, 0, r, Math.PI, TAU); g.arc(r / 2, 0, r / 2, 0, Math.PI, false); g.arc(-r / 2, 0, r / 2, 0, Math.PI, true); g.fill()
  g.restore()
}
/** 대한항공식 태극: 흰 물결로 나뉜 원 */
const kalMark = (g, x, y, r) => {
  g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip()
  g.fillStyle = '#fff'; g.fillRect(-r, -r, 2 * r, 2 * r)
  g.fillStyle = '#d9203a'; g.beginPath(); g.moveTo(-r * 1.1, 0.02 * r); g.bezierCurveTo(-r * 0.7, -r * 0.75, -r * 0.15, -r * 0.3, 0.05 * r, -0.12 * r); g.bezierCurveTo(r * 0.35, r * 0.14, r * 0.7, 0.05 * r, r * 1.05, -r * 0.3); g.lineTo(r * 1.1, -r * 1.2); g.lineTo(-r * 1.1, -r * 1.2); g.fill()
  g.fillStyle = '#0b4ea2'; g.beginPath(); g.moveTo(r * 1.1, -0.02 * r); g.bezierCurveTo(r * 0.7, r * 0.75, r * 0.15, r * 0.3, -0.05 * r, 0.12 * r); g.bezierCurveTo(-r * 0.35, -r * 0.14, -r * 0.7, -0.05 * r, -r * 1.05, r * 0.3); g.lineTo(-r * 1.1, r * 1.2); g.lineTo(r * 1.1, r * 1.2); g.fill()
  g.restore()
}
const FONT = '"Helvetica Neue",Arial,"IBM Plex Sans KR",sans-serif'
const SERIF = '"Times New Roman",Georgia,serif'

/**
 * 항공사. top/belly/line: 동체 색 띠, fuse(g, k): 동체 추가 그림, title: 글자, fin(g, k): 꼬리 그림
 * k = { L, R(동체 반지름), w, h, X(d) } — 단위 m, 꼬리 캔버스는 0~1 사각형에 앞이 왼쪽(k.f=1)이 되도록 뒤집혀 들어온다.
 */
export const AIRLINES = {
  ke: { name: '대한항공', top: '#5fb4e2', topY: 0.02, line: ['#c3c8cc', -0.16, 0.02], base: '#f2f3f2', belly: '#e3e6e8', eng: 0xd7dcdf, title: { t: 'KOREAN AIR', c: '#15447f', s: 1.0, w: 700 }, finBase: '#5fb4e2', fin: (g) => kalMark(g, 0.5, 0.46, 0.27) },
  oz: { name: '아시아나항공', base: '#efece4', belly: '#dcd7ca', eng: 0xe4dfd2, title: { t: 'ASIANA AIRLINES', c: '#6b625c', s: 0.78, w: 600 }, mark: (g, x, y, s) => { fill(g, '#d2232a', [[x, y - s * 0.75], [x + s * 0.8, y - s * 0.4], [x, y - s * 0.02]]) }, finBase: '#efece4', fin: (g) => { const c = ['#8b8178', '#d2232a', '#e9a01b', '#2f6fb3', '#7cb6d9', '#8b8178', '#d2232a']; c.forEach((q, i) => fill(g, q, [[-0.1 + i * 0.17, 1.05], [0.07 + i * 0.17, 1.05], [0.42 + i * 0.17, -0.05], [0.25 + i * 0.17, -0.05]])) } },
  '7c': { name: '제주항공', base: '#f7f7f5', belly: '#f7f7f5', eng: 0xf26722, title: { t: 'JEJUair', c: '#f26722', s: 1.5, w: 800, it: true }, finBase: '#f26722', sweep: '#f26722', fin: (g) => { g.fillStyle = '#fff'; g.font = `italic 800 0.2px ${FONT}`; g.textAlign = 'center'; g.fillText('JEJU', 0.52, 0.5); g.fillText('air', 0.55, 0.68) } },
  lj: { name: '진에어', base: '#f7f7f5', belly: '#f7f7f5', eng: 0xb7d433, title: { t: 'JINAIR', c: '#3a3f87', s: 1.25, w: 800 }, finBase: '#b7d433', sweep: '#b7d433', fin: (g) => { const p = (c, r, x, y, a, b) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill() }; p('#3a3f87', 0.7, 0.4, 0.38, 0.17, 0.085); p('#6a3f97', -0.7, 0.62, 0.38, 0.17, 0.085); p('#5b63b3', -0.6, 0.42, 0.57, 0.12, 0.065); p('#8b62b0', 0.6, 0.6, 0.57, 0.12, 0.065) } },
  tw: { name: '티웨이항공', base: '#f7f7f5', belly: '#f7f7f5', eng: 0xd81f2a, title: { t: "t'way", c: '#d81f2a', s: 1.55, w: 800 }, finBase: '#d81f2a', sweep: '#d81f2a', fin: (g) => { g.fillStyle = '#fff'; g.font = `800 0.62px ${FONT}`; g.textAlign = 'center'; g.fillText("t'", 0.52, 0.7) } },
  bx: { name: '에어부산', base: '#f8f8f7', belly: '#f8f8f7', eng: 0xf4f4f3, title: { t: 'AIR BUSAN', c: '#0a4b91', s: 1.0, w: 700 }, finBase: '#f8f8f7', fin: (g) => { const wv = (c, y0, y1, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(-0.1, y0); g.bezierCurveTo(0.3, y0 - k, 0.6, y0 + k, 1.1, y0 - k); g.lineTo(1.1, y1); g.lineTo(-0.1, y1); g.fill() }; wv('#0a4b91', 0.08, 1.1, 0.18); wv('#2a8bc9', 0.42, 1.1, 0.18); wv('#6cc0c4', 0.62, 1.1, 0.16); wv('#a5cf4c', 0.8, 1.1, 0.14) } },
  jl: { name: '일본항공', base: '#fafafa', belly: '#fafafa', eng: 0xfafafa, title: { t: 'JAPAN AIRLINES', c: '#1a1a1a', s: 0.85, w: 700, it: true }, finBase: '#fafafa', fin: (g) => { g.fillStyle = '#c8102e'; g.beginPath(); g.arc(0.52, 0.47, 0.29, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.022; for (let i = 0; i < 11; i += 1) { const a = 0.28 + i * 0.235; for (const s of [1, -1]) { g.beginPath(); g.moveTo(0.52 + s * Math.sin(a) * 0.15, 0.47 - Math.cos(a) * 0.15); g.lineTo(0.52 + s * Math.sin(a) * 0.3, 0.47 - Math.cos(a) * 0.3); g.stroke() } } g.fillStyle = '#c8102e'; g.beginPath(); g.arc(0.52, 0.5, 0.15, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.52, 0.62); g.quadraticCurveTo(0.44, 0.45, 0.53, 0.36); g.lineTo(0.62, 0.38); g.stroke() } },
  nh: { name: '전일본공수(ANA)', base: '#f7f8f9', top: '#12387e', topY: 0.12, line: ['#4d9fd8', -0.02, 0.12], belly: '#d9dcdf', eng: 0xd9dcdf, title: { t: 'ANA', c: '#ffffff', s: 1.25, w: 900, it: true, y: 0.52 }, finBase: '#12387e', fin: (g) => { fill(g, '#4d9fd8', [[-0.1, 1.05], [0.2, 1.05], [0.75, -0.05], [0.55, -0.05]]); g.fillStyle = '#fff'; g.font = `italic 900 0.3px ${FONT}`; g.textAlign = 'center'; g.fillText('ANA', 0.6, 0.62) } },
  sq: { name: '싱가포르항공', base: '#f7f6f2', belly: '#e8e6e0', line: ['#0f2a5c', -0.2, 0.0], line2: ['#d8a02f', -0.27, -0.2], eng: 0xf4f3ef, title: { t: 'SINGAPORE AIRLINES', c: '#0f2a5c', s: 0.82, w: 700 }, finBase: '#0f2a5c', fin: (g) => { g.fillStyle = '#d8a02f'; for (let i = 0; i < 4; i += 1) { g.beginPath(); g.moveTo(0.18 + i * 0.05, 0.7 - i * 0.1); g.quadraticCurveTo(0.5, 0.62 - i * 0.12, 0.92 - i * 0.03, 0.3 - i * 0.02); g.quadraticCurveTo(0.55, 0.48 - i * 0.1, 0.18 + i * 0.05, 0.62 - i * 0.1); g.fill() } g.beginPath(); g.arc(0.24, 0.24, 0.05, 0, TAU); g.fill() } },
  ek: { name: '에미레이트항공', base: '#f8f7f3', belly: '#f8f7f3', eng: 0xf8f7f3, title: { t: 'Emirates', c: '#c19a4b', s: 1.75, w: 600, serif: true, y: 0.42 }, finBase: '#f8f7f3', fin: (g) => { const w = (c, a, b) => { g.fillStyle = c; g.beginPath(); g.moveTo(a, 1.1); g.bezierCurveTo(a + 0.28, 0.75, a - 0.02, 0.35, a + 0.38, -0.1); g.lineTo(b + 0.38, -0.1); g.bezierCurveTo(b - 0.02, 0.35, b + 0.28, 0.75, b, 1.1); g.fill() }; w('#c8202f', -0.35, 0.12); w('#1a1a1a', 0.62, 1.3); w('#f8f7f3', 0.4, 0.62); w('#0d7a3e', 0.12, 0.4) } },
  lh: { name: '루프트한자', base: '#f6f6f6', belly: '#f6f6f6', eng: 0xf6f6f6, title: { t: 'LUFTHANSA', c: '#05164d', s: 1.0, w: 700 }, finBase: '#05164d', sweep: '#05164d', fin: (g) => { g.strokeStyle = '#fff'; g.lineWidth = 0.028; g.beginPath(); g.arc(0.52, 0.46, 0.27, 0, TAU); g.stroke(); fill(g, '#fff', [[0.75, 0.31], [0.55, 0.45], [0.46, 0.27], [0.485, 0.45], [0.31, 0.38], [0.45, 0.52], [0.33, 0.64], [0.47, 0.56], [0.52, 0.55], [0.6, 0.47]]); g.beginPath(); g.stroke() } },
  dl: { name: '델타항공', base: '#f7f8f9', belly: '#1c2f63', bellyY: -0.72, eng: 0x1c2f63, title: { t: 'DELTA', c: '#1c2f63', s: 1.3, w: 700 }, finBase: '#1c2f63', fin: (g) => { fill(g, '#c01933', [[0.2, 1.05], [0.62, 1.05], [1.1, 0.1], [1.1, -0.1], [0.85, -0.1]]); fill(g, '#8d1027', [[0.45, 1.05], [0.62, 1.05], [1.1, 0.1], [1.1, -0.1]]); fill(g, '#fff', [[0.4, 0.3], [0.62, 0.72], [0.4, 0.6]]); fill(g, '#e3e6ee', [[0.4, 0.3], [0.18, 0.72], [0.4, 0.6]]) } },
  ua: { name: '유나이티드항공', base: '#f5f7f9', belly: '#c8d3dc', bellyY: -0.45, swoop: '#0d2f7e', eng: 0x0d2f7e, title: { t: 'UNITED', c: '#0d2f7e', s: 1.6, w: 800 }, finBase: '#0d2f7e', fin: (g) => { g.strokeStyle = '#7fb2e5'; g.lineWidth = 0.02; for (let i = 1; i < 6; i += 1) { g.beginPath(); g.ellipse(1.0, 0.8, 0.16 * i, 0.75, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(1.0, 0.8, 0.8, 0.15 * i, 0, 0, TAU); g.stroke() } g.beginPath(); g.arc(1, 0.8, 0.8, 0, TAU); g.stroke() } },
  af: { name: '에어프랑스', base: '#f8f8f8', belly: '#f8f8f8', eng: 0xf8f8f8, title: { t: 'AIRFRANCE', c: '#0a2458', s: 1.35, w: 700 }, mark: (g, x, y, s) => fill(g, '#d4122c', [[x, y], [x + s * 0.55, y - s * 0.8], [x + s * 0.75, y - s * 0.8], [x + s * 0.2, y]]), finBase: '#f8f8f8', fin: (g) => { const b = (c, a, w) => fill(g, c, [[a, 1.05], [a + w, 1.05], [a + w + 0.5, -0.05], [a + 0.5, -0.05]]); b('#0a2458', -0.55, 0.42); b('#0a2458', -0.08, 0.22); b('#0a2458', 0.19, 0.12); b('#d4122c', 0.4, 0.24) } },
  ba: { name: '영국항공', base: '#f7f8fa', belly: '#0a2f7a', bellyY: -0.3, eng: 0x0a2f7a, title: { t: 'BRITISH AIRWAYS', c: '#0a2f7a', s: 0.95, w: 600, serif: true }, finBase: '#f7f8fa', fin: (g) => { const w = (c, y, t) => { g.fillStyle = c; g.beginPath(); g.moveTo(-0.1, y); g.bezierCurveTo(0.3, y - 0.25, 0.6, y + 0.2, 1.1, y - 0.2); g.lineTo(1.1, y - 0.2 + t); g.bezierCurveTo(0.6, y + 0.2 + t, 0.3, y - 0.25 + t, -0.1, y + t); g.fill() }; w('#0a2f7a', -0.05, 0.28); w('#c8102e', 0.3, 0.2); w('#0a2f7a', 0.62, 0.5); fill(g, '#c8102e', [[0.05, 1.05], [0.25, 1.05], [0.75, 0.3], [0.6, 0.28]]) } },
  qf: { name: '콴타스항공', base: '#f8f8f8', belly: '#d9dcde', bellyY: -0.6, eng: 0xf4f4f4, title: { t: 'QANTAS', c: '#1f1f1f', s: 1.3, w: 700, it: true }, finBase: '#d8121b', sweep: '#d8121b', fin: (g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0.22, 0.36); g.quadraticCurveTo(0.32, 0.3, 0.38, 0.38); g.quadraticCurveTo(0.56, 0.36, 0.72, 0.52); g.quadraticCurveTo(0.84, 0.66, 1.0, 0.68); g.quadraticCurveTo(0.8, 0.74, 0.66, 0.62); g.lineTo(0.5, 0.72); g.lineTo(0.62, 0.8); g.lineTo(0.56, 0.82); g.lineTo(0.42, 0.7); g.lineTo(0.52, 0.58); g.quadraticCurveTo(0.42, 0.52, 0.38, 0.46); g.lineTo(0.28, 0.54); g.lineTo(0.33, 0.43); g.fill() } },
  boeing: { name: '보잉 시범 도장', house: 'boeing', base: '#f4f6f8', belly: '#0d3a86', bellyY: -0.35, swoop: '#2f7fc6', eng: 0xf2f4f6, title: { t: 'BOEING', c: '#0d3a86', s: 1.15, w: 600, it: true }, finBase: '#0d3a86', fin: (g, k) => { fill(g, '#2f7fc6', [[-0.1, 1.05], [0.5, 1.05], [1.1, 0.0], [1.1, -0.4]]); g.fillStyle = '#fff'; g.font = `700 0.26px ${FONT}`; g.textAlign = 'center'; g.fillText(k.num, 0.55, 0.62) } },
  airbus: { name: '에어버스 시범 도장', house: 'airbus', base: '#f6f7f8', belly: '#f6f7f8', eng: 0x0f2f5c, title: { t: 'AIRBUS', c: '#0f2f5c', s: 1.2, w: 700 }, finBase: '#0f2f5c', sweep: '#0f2f5c', fin: (g, k) => { for (let i = 0; i < 7; i += 1) { g.strokeStyle = i % 2 ? '#2e6fb4' : '#5fa3d8'; g.lineWidth = 0.012; g.beginPath(); g.moveTo(-0.1, 0.95 - i * 0.05); g.quadraticCurveTo(0.6, 0.9 - i * 0.1, 1.1, 0.4 - i * 0.12); g.stroke() } g.fillStyle = '#fff'; g.font = `700 0.24px ${FONT}`; g.textAlign = 'center'; g.fillText(k.num, 0.55, 0.62) } },
}
/** 가상 항공사: 외부 공개 때 쓰는 도장 */
export const FICTION = {
  hb: { name: '한빛항공(가상)', base: '#f7f5ef', top: '#f3b63a', topY: 0.35, line: ['#ffffff', 0.27, 0.35], belly: '#e9e4d6', eng: 0xf3b63a, title: { t: 'HANBIT AIR', c: '#4a3208', s: 1.0, w: 800, y: 0.14 }, finBase: '#f3b63a', fin: (g) => { g.strokeStyle = '#fff'; g.lineWidth = 0.05; for (let i = 0; i < 9; i += 1) { const a = i / 9 * TAU; g.beginPath(); g.moveTo(0.52 + Math.cos(a) * 0.16, 0.48 + Math.sin(a) * 0.16); g.lineTo(0.52 + Math.cos(a) * 0.28, 0.48 + Math.sin(a) * 0.28); g.stroke() } g.fillStyle = '#fff'; g.beginPath(); g.arc(0.52, 0.48, 0.11, 0, TAU); g.fill() } },
  gg: { name: '갈매기항공(가상)', base: '#f4f8f8', belly: '#1f8a8a', bellyY: -0.35, eng: 0x1f8a8a, title: { t: 'GULL AIR', c: '#0f5e60', s: 1.25, w: 800 }, finBase: '#1f8a8a', sweep: '#1f8a8a', fin: (g) => { g.strokeStyle = '#fff'; g.lineWidth = 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.22, 0.5); g.quadraticCurveTo(0.38, 0.3, 0.52, 0.52); g.quadraticCurveTo(0.66, 0.3, 0.84, 0.46); g.stroke() } },
  db: { name: '동백에어(가상)', base: '#faf7f7', belly: '#faf7f7', eng: 0xb3203c, title: { t: 'DONGBAEK', c: '#8d1530', s: 1.05, w: 800 }, finBase: '#b3203c', sweep: '#b3203c', fin: (g) => { for (let i = 0; i < 6; i += 1) { const a = i / 6 * TAU; g.fillStyle = '#f7dfe2'; g.beginPath(); g.ellipse(0.52 + Math.cos(a) * 0.14, 0.48 + Math.sin(a) * 0.14, 0.13, 0.09, a, 0, TAU); g.fill() } g.fillStyle = '#f0c040'; g.beginPath(); g.arc(0.52, 0.48, 0.08, 0, TAU); g.fill() } },
}
/** 기종마다 처음 보여 줄 도장 */
export const DEFAULT = { b738: '7c', b748: 'ke', b77w: 'ek', b789: 'ke', a223: 'ke', a20n: 'lh', a21n: 'oz', a333: 'tw', a359: 'oz', a388: 'sq' }
export const listOf = (id, maker, real) => Object.entries(real ? AIRLINES : FICTION).filter(([, a]) => !a.house || a.house === maker)

const MIL = {
  p8: { base: '#8e979d', belly: '#8e979d', title: null, num: '430', eng: 0x8a9399 },
  e737: { base: '#aeb7bd', belly: '#aeb7bd', title: { t: '대한민국공군', c: '#3c464d', s: 0.95, w: 700 }, num: '65-327', eng: 0xa9b2b8, kr: true },
  kc330: { base: '#8f999f', belly: '#8f999f', title: { t: '대한민국공군', c: '#30383e', s: 1.1, w: 700 }, num: '18-001', eng: 0x8a9399, kr: true },
  c130: { base: '#7a8388', belly: '#7a8388', title: { t: '대한민국공군', c: '#2b3237', s: 0.8, w: 700 }, num: '45-030', eng: 0x757e83, kr: true },
  c17: { base: '#858d91', belly: '#858d91', title: null, num: '0153', eng: 0x80888c },
}
export const liveryOf = (craft, key, real = true) => MIL[craft.id] ?? (real ? AIRLINES : FICTION)[key] ?? (real ? AIRLINES[DEFAULT[craft.id]] : FICTION.hb)

/** 동체 양쪽을 한 장에 그린다. 위 절반 = 오른쪽 면, 아래 절반 = 왼쪽 면. fus: 동체 형상 함수 모음 */
export function paintFuselage(craft, liv, fus, width) {
  const { L, R } = fus, H = width / 4 | 0, half = H / 2
  const c = document.createElement('canvas'), e = document.createElement('canvas')
  c.width = width; c.height = H; e.width = width / 2; e.height = H / 2
  const g = c.getContext('2d'), n = e.getContext('2d')
  n.fillStyle = '#000'; n.fillRect(0, 0, e.width, e.height)
  const arc = Math.PI / 2 * R // 중심선에서 등까지 둘레 길이
  for (const side of [1, -1]) {
    const y0 = side > 0 ? 0 : half
    const X = (d) => (side > 0 ? L - d : d)
    for (const [q, k] of [[g, 1], [n, 0.5]]) { q.save(); q.beginPath(); q.rect(0, y0 * k, width * k, half * k); q.clip(); q.setTransform(width / L * k, 0, 0, half / (2 * arc) * k, 0, (y0 + half / 2) * k) }
    // 이제 x: 0~L(m), y: -arc(등)~+arc(배)
    const Y = (t) => -t * arc // t: -1 배, 0 옆, 1 등
    g.fillStyle = liv.base; g.fillRect(0, -arc, L, arc * 2)
    if (liv.top) { g.fillStyle = liv.top; g.fillRect(0, -arc, L, arc + Y(liv.topY)) }
    g.fillStyle = liv.belly; g.fillRect(0, Y(liv.bellyY ?? -0.62), L, arc * 2)
    for (const l of [liv.line, liv.line2]) if (l) { g.fillStyle = l[0]; g.fillRect(0, Y(l[2]), L, Y(l[1]) - Y(l[2])) }
    const poly = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach(([d, t], i) => (i ? g.lineTo(X(d), Y(t)) : g.moveTo(X(d), Y(t)))); g.fill() }
    if (liv.swoop) { g.strokeStyle = liv.swoop; g.lineWidth = arc * 0.12; g.beginPath(); g.moveTo(X(0), Y(-0.55)); g.bezierCurveTo(X(L * 0.4), Y(-0.75), X(L * 0.65), Y(-0.3), X(L), Y(0.75)); g.stroke() }
    if (liv.sweep) { const q = L - fus.finRoot - 1; poly(liv.sweep, [[L - q * 1.0, 1.02], [L - q * 0.62, 0.35], [L - q * 0.3, -0.35], [L - q * 0.18, -1.02], [L + 1, -1.02], [L + 1, 1.02]]) }
    // 이음매
    g.strokeStyle = 'rgba(40,50,60,.13)'; g.lineWidth = 0.025
    for (let d = fus.nose; d < L - 2; d += Math.max(2.4, L / 18)) { g.beginPath(); g.moveTo(X(d), -arc); g.lineTo(X(d), arc); g.stroke() }
    for (const t of [0.42, -0.35]) { g.beginPath(); g.moveTo(X(fus.nose), Y(t)); g.lineTo(X(L * 0.86), Y(t)); g.stroke() }
    // 창문
    const cargo = craft.id === 'c130' || craft.id === 'c17' || craft.id === 'p8'
    const rows = craft.id === 'a388' ? [[0.03, fus.nose * 0.9, L * 0.8], [0.4, fus.nose * 1.1, L * 0.78]] : craft.id === 'b748' ? [[0.06, fus.nose * 0.55, L * 0.82], [0.45, fus.nose * 0.95, L * 0.4]] : [[craft.id === 'a359' || craft.id === 'b789' ? 0.12 : 0.13, fus.nose * 0.95, L * 0.83]]
    const doors = craft.L < 48 ? [fus.nose * 0.78, L * 0.835] : [fus.nose * 0.75, L * 0.29, L * 0.56, L * 0.81]
    if (cargo) { for (const d of craft.id === 'p8' ? [L * 0.2, L * 0.7] : [L * 0.24, L * 0.5, L * 0.66]) win(d, 0.2, 0.32, 0.36) } else for (const [t, a, b] of rows) {
      const big = craft.id === 'b789' || craft.id === 'a359' || craft.id === 'a223'
      const pitch = 0.53, ww = big ? 0.29 : 0.24, wh = big ? 0.44 : 0.34
      for (let d = a; d < b; d += pitch) { if (doors.some((q) => Math.abs(q - d) < 0.95) || (craft.L < 48 && Math.abs(d - L * 0.47) < 0.2)) continue; win(d, t, ww, wh) }
    }
    function win(d, t, w, h) {
      const x = X(d), y = Y(t)
      g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, x - w / 2 - 0.035, y - h / 2 - 0.035, w + 0.07, h + 0.07, w / 2); g.fill()
      g.fillStyle = '#1a2229'; rr(g, x - w / 2, y - h / 2, w, h, w / 2.2); g.fill()
      if (Math.sin(d * 91.7 + t * 40) > -0.55) { n.fillStyle = '#ffdf9e'; rr(n, x - w / 2, y - h / 2, w, h, w / 2.2); n.fill() }
    }
    if (!cargo) for (const d of doors) for (const [t] of rows) { g.strokeStyle = 'rgba(50,58,66,.75)'; g.lineWidth = 0.045; rr(g, X(d) - 0.52, Y(t) - 0.95, 1.04, 1.9, 0.2); g.stroke(); g.fillStyle = '#1a2229'; rr(g, X(d) - 0.1, Y(t) - 0.3, 0.2, 0.28, 0.08); g.fill() }
    // 화물칸 문(오른쪽)
    if (side > 0 && !cargo) for (const d of [L * 0.24, L * 0.7]) { g.strokeStyle = 'rgba(50,58,66,.5)'; g.lineWidth = 0.04; g.strokeRect(X(d) - 1, Y(-0.35), 2, arc * 0.24) }
    // 글자
    const T = liv.title
    if (T) {
      const s = T.s * R * 0.62, serif = T.serif
      g.save()
      g.fillStyle = T.c; g.font = `${T.it ? 'italic ' : ''}${T.w} ${s}px ${serif ? SERIF : FONT}`; g.textBaseline = 'alphabetic'
      const wd = g.measureText(T.t).width, d0 = fus.nose * 1.15 + (craft.id === 'b748' || craft.id === 'a388' ? 1 : 0)
      const yb = Y(T.y ?? (T.s > 1.2 ? 0.3 : craft.id === 'a388' ? 0.55 : craft.id === 'b748' ? 0.6 : 0.32))
      const x0 = side > 0 ? L - d0 - wd : d0
      if (liv.mark) liv.mark(g, side > 0 ? x0 - s * 1.2 : x0 + wd + s * 0.35, yb, s)
      g.textAlign = 'left'; g.fillStyle = T.c
      if (T.t === 'KOREAN AIR') { // O 자리에 태극
        const a = g.measureText('K').width, o = g.measureText('O').width
        g.fillText('K', x0, yb); g.fillText('REAN AIR', x0 + a + o, yb); kalMark(g, x0 + a + o / 2, yb - s * 0.36, s * 0.37)
      } else g.fillText(T.t, x0, yb)
      g.restore()
    }
    if (liv.kr) roundelKr(g, X(L * 0.66), Y(0.1), R * 0.36)
    else if (craft.cls === 'mil') star(g, X(L * 0.68), Y(0.05), R * 0.42)
    // 배기 그을음과 배 쪽 때
    const grd = g.createLinearGradient(0, Y(-0.5), 0, Y(-1)); grd.addColorStop(0, 'rgba(60,60,55,0)'); grd.addColorStop(1, 'rgba(60,60,55,.2)'); g.fillStyle = grd; g.fillRect(0, Y(-0.5), L, arc)
    g.restore(); n.restore()
    // 조종석 유리: 실제 곡면 위 높이로 판정해 한 점씩 칠한다
    const pxw = Math.ceil(fus.nose * 1.5 / L * width), img = g.getImageData(side > 0 ? width - pxw : 0, y0, pxw, half)
    const ck = fus.cockpit
    for (let j = 0; j < half; j += 1) for (let i = 0; i < pxw; i += 1) {
      const d = (side > 0 ? pxw - i - 0.5 : i + 0.5) / width * L, a = (0.5 - (j + 0.5) / half) * Math.PI
      if (a < 0) continue
      const s = fus.at(d), y = s.c + (s.t - s.c) * Math.sin(a), z = s.w * Math.cos(a)
      const k = ck(d, y, z)
      if (!k) continue
      const q = (j * pxw + i) * 4
      const col = k === 1 ? [16, 22, 28] : k === 2 ? [20, 21, 23] : [70, 76, 82]
      img.data[q] = col[0]; img.data[q + 1] = col[1]; img.data[q + 2] = col[2]
    }
    g.putImageData(img, side > 0 ? width - pxw : 0, y0)
  }
  return [c, e]
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r) }
export function roundelKr(g, x, y, r) {
  for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.fillRect(s > 0 ? x : x - r * 2.5, y - r * 0.42, r * 2.5, r * 0.84); g.fillStyle = '#0f4c9c'; g.strokeStyle = '#0f4c9c'; g.lineWidth = r * 0.1; g.strokeRect(s > 0 ? x : x - r * 2.5, y - r * 0.42, r * 2.5, r * 0.84); g.fillStyle = '#cd2e3a'; g.fillRect(s > 0 ? x : x - r * 2.45, y - r * 0.1, r * 2.45, r * 0.2) }
  taegeuk(g, x, y, r, '#cd2e3a', '#0f4c9c', { ring: 0.12, ringCol: '#0f4c9c' })
}
function star(g, x, y, r) {
  const c = '#5c666d'
  g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); for (const s of [-1, 1]) { g.fillRect(s > 0 ? x : x - r * 2, y - r * 0.28, r * 2, r * 0.56) }
  g.fillStyle = '#939ca2'; g.beginPath(); for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.38 : r * 0.98; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.fill()
}

/** 꼬리날개 양쪽. 왼쪽 절반 = 오른쪽 면(기수가 오른쪽), 오른쪽 절반 = 왼쪽 면 */
export function paintFin(craft, liv, px = 512) {
  const c = document.createElement('canvas'); c.width = px * 2; c.height = px
  const g = c.getContext('2d')
  for (const side of [1, -1]) {
    g.save(); g.beginPath(); g.rect(side > 0 ? 0 : px, 0, px, px); g.clip(); g.translate(side > 0 ? 0 : px, 0); g.scale(px, px)
    g.fillStyle = liv.finBase ?? liv.base; g.fillRect(0, 0, 1, 1)
    if (liv.fin) { // 글자·상징이 거꾸로 보이지 않도록 방향성 있는 무늬만 뒤집는다
      const text = /fillText|kalMark|lh/.test(liv.fin.toString()) || liv === AIRLINES.ke
      if (side > 0 && !text) { g.translate(1, 0); g.scale(-1, 1); g.translate(0.11, 0) } else g.translate(side > 0 ? -0.11 : 0.11, 0)
      liv.fin(g, { num: craft.name.replace(/[^0-9]/g, '').slice(0, 3) || '1' })
    } else if (liv.num) { g.translate(side > 0 ? -0.11 : 0.11, 0); g.fillStyle = '#33393e'; g.font = `700 0.15px ${FONT}`; g.textAlign = 'center'; g.fillText(liv.num, 0.55, 0.72); if (liv.kr) flag(g, 0.55, 0.42) }
    g.restore()
  }
  return c
}
function flag(g, x, y) { g.fillStyle = '#fff'; g.fillRect(x - 0.17, y - 0.115, 0.34, 0.23); taegeuk(g, x, y, 0.058); g.fillStyle = '#1c1c1c'; for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { g.save(); g.translate(x + a * 0.115, y + b * 0.07); g.rotate(a * b * 0.6 + Math.PI / 2 * 0 + (a * b > 0 ? 0.95 : -0.95)); for (let i = -1; i < 2; i += 1) g.fillRect(-0.024, i * 0.014 - 0.005, 0.048, 0.009); g.restore() } }
