// 항공사 도장: 색·글자·꼬리 그림을 모두 코드로 직접 그린다(로고 파일을 가져다 쓰지 않음).
// USE_REAL을 false로 바꾸거나 화면의 도장 설정을 바꾸면 실제 항공사 대신 가상 항공사 도장이 나온다.
import { flagKr, markKr, markKrColor } from './kr.js'

export const USE_REAL = true

const TAU = Math.PI * 2
const path = (g, pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath() }
const fill = (g, c, pts) => { g.fillStyle = c; path(g, pts); g.fill() }
/** 대한항공 태극(2025년 이전 도장). 빨강 쉼표를 그리고 180도 돌려 파랑을 그린다. 두 색 사이는 흰 물결 */
export const kalMark = (g, x, y, r, { ring = 0, gap = '#fff' } = {}) => {
  g.save(); g.translate(x, y); g.scale(r, r)
  if (ring) { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 1 + ring, 0, TAU); g.fill() }
  if (gap) { g.fillStyle = gap; g.beginPath(); g.arc(0, 0, 0.985, 0, TAU); g.fill() }
  for (const c of ['#d8322e', '#1f56a5']) {
    g.fillStyle = c; g.beginPath(); g.arc(0, 0, 1, 0.3, -3.04, true)
    g.bezierCurveTo(-0.98, 0.1, -0.8, 0.27, -0.5, 0.27); g.bezierCurveTo(-0.2, 0.27, -0.05, 0.06, -0.05, -0.2); g.bezierCurveTo(-0.05, -0.45, 0.1, -0.61, 0.3, -0.61); g.bezierCurveTo(0.66, -0.61, 0.94, -0.2, 0.955, 0.295); g.closePath(); g.fill(); g.rotate(Math.PI)
  }
  g.restore()
}
/** 대한항공 새 심벌(2025년): 한 색 선으로만 그린 태극 */
const kalNew = (g, x, y, r, c = '#0c2350') => {
  g.save(); g.translate(x, y); g.scale(r, r)
  g.fillStyle = c
  for (let i = 0; i < 2; i += 1) { // 위 초승달이 왼쪽을 돌아 가운데 물결로 이어진다. 180도 돌려 한 번 더
    g.beginPath(); g.arc(0, 0, 1, -0.59, -Math.PI, true); g.bezierCurveTo(-0.97, 0.36, -0.75, 0.57, -0.42, 0.57); g.bezierCurveTo(-0.08, 0.57, 0.03, 0.3, 0.08, 0.0)
    g.lineTo(-0.07, 0); g.bezierCurveTo(-0.11, 0.2, -0.24, 0.28, -0.45, 0.26); g.bezierCurveTo(-0.72, 0.23, -0.9, 0.04, -0.88, -0.2); g.bezierCurveTo(-0.84, -0.6, -0.4, -0.9, 0.05, -0.88); g.bezierCurveTo(0.4, -0.86, 0.65, -0.72, 0.83, -0.557); g.closePath(); g.fill(); g.rotate(Math.PI)
  }
  g.restore()
}
/** 대한항공 예전 도장의 굵은 글자. 1칸 높이로 적은 모양을 그대로 채운다 */
const SLAB = (() => {
  const R = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], st = [R(0.1, 0, 0.32, 1), R(0, 0, 0.52, 0.13)]
  return {
    K: [0.99, [...st, R(0, 0.87, 0.52, 0.13), [[0.42, 0.38], [0.42, 0.56], [0.65, 0.87], [0.55, 0.87], [0.55, 1], [0.96, 1], [0.96, 0.87], [0.87, 0.87], [0.64, 0.58], [0.88, 0.13], [1, 0.13], [1, 0], [0.63, 0]]]],
    R: [0.99, [...st, R(0, 0.87, 0.5, 0.13), 'bowl', [[0.42, 0.46], [0.66, 0.48], [0.86, 0.14], [1.02, 0.12], [1, 0], [0.66, 0]]]],
    E: [0.83, [...st, R(0, 0.87, 0.8, 0.13), [[0.8, 0.95], [0.8, 0.68], [0.69, 0.68], [0.55, 0.87]], R(0.4, 0.44, 0.2, 0.12), [[0.5, 0.5], [0.58, 0.68], [0.65, 0.68], [0.65, 0.32], [0.58, 0.32]], R(0, 0, 0.84, 0.13), [[0.84, 0.05], [0.84, 0.34], [0.73, 0.34], [0.58, 0.13]]]],
    A: [1.04, ['A']], I: [0.52, [...st, R(0, 0.87, 0.52, 0.13)]],
    N: [1.05, [[[0, 1], [0.4, 1], [0.74, 0.42], [0.74, 0.87], [0.62, 0.87], [0.62, 1], [1.04, 1], [1.04, 0.87], [0.93, 0.87], [0.93, 0], [0.68, 0], [0.3, 0.62], [0.3, 0.13], [0.42, 0.13], [0.42, 0], [0, 0], [0, 0.13], [0.11, 0.13], [0.11, 0.87], [0, 0.87]]]],
  }
})()
const KAL_W = 1.02
function kalTitle(g, x, yb, s, c, draw = true) {
  let w = 0
  for (const ch of 'KOREAN AIR') {
    if (ch === ' ') { w += 0.3; continue }
    if (ch === 'O') { if (draw) kalMark(g, x + (w + 0.53) * s, yb - 0.47 * s, 0.56 * s, { ring: 0.05 }); w += KAL_W + 0.03; continue }
    const [a, P] = SLAB[ch]
    if (draw) {
      g.save(); g.translate(x + w * s, yb); g.scale(s, -s); g.fillStyle = c; g.beginPath()
      for (const p of P) {
        if (p === 'bowl') { g.moveTo(0.3, 1); g.lineTo(0.56, 1); g.bezierCurveTo(1.0, 1, 1.0, 0.43, 0.56, 0.43); g.lineTo(0.42, 0.43); g.lineTo(0.42, 0.56); g.bezierCurveTo(0.64, 0.54, 0.64, 0.88, 0.42, 0.87); g.lineTo(0.3, 0.87); g.closePath() } else if (p === 'A') { [[0.34, 1], [0.62, 1], [0.95, 0.13], [1.05, 0.13], [1.05, 0], [0.56, 0], [0.56, 0.13], [0.64, 0.13], [0.61, 0.24], [0.36, 0.24], [0.33, 0.13], [0.41, 0.13], [0.41, 0], [0, 0], [0, 0.13], [0.1, 0.13]].forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.closePath(); g.moveTo(0.4, 0.37); g.lineTo(0.485, 0.66); g.lineTo(0.565, 0.37); g.closePath() } else { p.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.closePath() }
        if (p !== 'A') { g.fill(); g.beginPath() }
      }
      g.fill('evenodd'); g.restore()
    }
    w += a + 0.03
  }
  return w * s
}
const FONT = '"Helvetica Neue",Arial,"IBM Plex Sans KR",sans-serif'
const NUM = (g, t) => { g.fillStyle = '#fff'; g.font = `700 0.27px ${FONT}`; g.textAlign = 'center'; g.fillText(t, 0.52, 0.56) }
const SERIF = '"Times New Roman",Georgia,serif'

/** 트리니티항공 상징: 위쪽 삼각 조각 하나와 아래로 모이는 두 조각. +x가 기수 쪽, 크기는 대략 ±1 */
const trinity = (g, [a, b, c]) => {
  const p = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.closePath(); g.fill() }
  p(a, () => { g.moveTo(-0.62, -0.95); g.lineTo(1.0, -0.95); g.quadraticCurveTo(0.45, -0.72, 0.22, -0.42); g.quadraticCurveTo(-0.05, -0.75, -0.62, -0.95) })
  p(b, () => { g.moveTo(-0.92, -0.62); g.quadraticCurveTo(-0.35, -0.6, -0.12, -0.2); g.quadraticCurveTo(0.02, 0.2, -0.02, 1.0); g.lineTo(-0.3, 0.92) })
  p(c, () => { g.moveTo(1.02, -0.78); g.quadraticCurveTo(0.42, -0.55, 0.3, -0.12); g.quadraticCurveTo(0.2, 0.3, 0.12, 1.0); g.lineTo(0.3, 0.92) })
}

/**
 * 항공사. top/belly/line: 동체 색 띠, fuse(g, k): 동체 추가 그림, title: 글자, fin(g, k): 꼬리 그림
 * k = { L, R(동체 반지름), w, h, X(d) } — 단위 m, 꼬리 캔버스는 0~1 사각형에 앞이 왼쪽(k.f=1)이 되도록 뒤집혀 들어온다.
 */
export const AIRLINES = {
  ke: { name: '대한항공', tip: true, top: '#5fb4e2', topY: 0.02, line: ['#c3c8cc', -0.16, 0.02], base: '#f2f3f2', belly: '#e3e6e8', eng: 0xd7dcdf, title: { t: 'KOREAN AIR', c: '#174a92', s: 1.05, w: 700, kal: true }, sub: ['대한항공', '#174a92'], finBase: '#5fb4e2', emb: 0.66, fin: (g) => kalMark(g, 0.52, 0.47, 0.27) },
  ke2: { name: '대한항공 (2025년 새 도장)', top: '#4ba6dd', topY: -0.12, base: '#efece4', belly: '#efece4', eng: 0xe9e7e1, title: { t: 'KOREAN', c: '#0c2350', s: 2.3, w: 700, y: -0.02 }, finBase: '#4ba6dd', emb: 0.66, fin: (g) => kalNew(g, 0.52, 0.47, 0.27) },
  oz: { name: '아시아나항공', base: '#efece4', belly: '#dcd7ca', eng: 0xe4dfd2, title: { t: 'ASIANA AIRLINES', c: '#6b625c', s: 0.78, w: 600 }, mark: (g, x, y, s) => { fill(g, '#d2232a', [[x, y - s * 0.75], [x + s * 0.8, y - s * 0.4], [x, y - s * 0.02]]) }, finBase: '#efece4', fin: (g) => { const c = ['#8b8178', '#d2232a', '#e9a01b', '#2f6fb3', '#7cb6d9', '#8b8178', '#d2232a']; c.forEach((q, i) => fill(g, q, [[-0.1 + i * 0.17, 1.05], [0.07 + i * 0.17, 1.05], [0.42 + i * 0.17, -0.05], [0.25 + i * 0.17, -0.05]])) } },
  '7c': { name: '제주항공', emb: 0.8, base: '#f7f7f5', belly: '#f7f7f5', eng: 0xf26722, title: { t: 'JEJUair', c: '#f26722', s: 1.5, w: 800, it: true }, finBase: '#f26722', sweep: '#f26722', fin: (g) => { g.fillStyle = '#fff'; g.font = `italic 800 0.2px ${FONT}`; g.textAlign = 'center'; g.fillText('JEJU', 0.52, 0.5); g.fillText('air', 0.55, 0.68) } },
  lj: { name: '진에어', emb: 0.8, base: '#f7f7f5', belly: '#f7f7f5', eng: 0xb7d433, title: { t: 'JINAIR', c: '#3a3f87', s: 1.25, w: 800 }, finBase: '#b7d433', sweep: '#b7d433', fin: (g) => { const p = (c, r, x, y, a, b) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill() }; p('#3a3f87', 0.7, 0.4, 0.38, 0.17, 0.085); p('#6a3f97', -0.7, 0.62, 0.38, 0.17, 0.085); p('#5b63b3', -0.6, 0.42, 0.57, 0.12, 0.065); p('#8b62b0', 0.6, 0.6, 0.57, 0.12, 0.065) } },
  tw: { name: '티웨이항공 (2026년 9월까지)', emb: 0.8, base: '#f7f7f5', belly: '#f7f7f5', eng: 0xd81f2a, title: { t: "t'way", c: '#d81f2a', s: 1.55, w: 800 }, finBase: '#d81f2a', sweep: '#d81f2a', fin: (g) => { g.fillStyle = '#fff'; g.font = `800 0.62px ${FONT}`; g.textAlign = 'center'; g.fillText("t'", 0.52, 0.7) } },
  tr: { name: '트리니티항공 (옛 티웨이)', fore: true, base: '#f4f3f1', belly: '#3c3a3b', bellyY: -0.72, eng: 0x3a3839, title: { t: 'TRINITY', c: '#3a3839', s: 2.0, w: 500, y: -0.02 }, mark: (g, x, y, s, side) => { g.save(); g.translate(x + s * 0.5, y - s * 0.36); g.scale(side > 0 ? s * 0.62 : -s * 0.62, s * 0.62); trinity(g, ['#a9a7b2', '#d3645c', '#d9b45a']); g.restore() }, finBase: '#383536', fin: (g) => { g.save(); g.translate(0.62, 0.62); g.scale(-0.36, 0.46); trinity(g, ['#d9d3ea', '#cf7f86', '#cdb083']); g.restore() } },
  bx: { name: '에어부산', base: '#f8f8f7', belly: '#f8f8f7', eng: 0xf4f4f3, title: { t: 'AIR BUSAN', c: '#0a4b91', s: 1.0, w: 700 }, finBase: '#f8f8f7', fin: (g) => { const wv = (c, y0, y1, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(-0.1, y0); g.bezierCurveTo(0.3, y0 - k, 0.6, y0 + k, 1.1, y0 - k); g.lineTo(1.1, y1); g.lineTo(-0.1, y1); g.fill() }; wv('#0a4b91', 0.08, 1.1, 0.18); wv('#2a8bc9', 0.42, 1.1, 0.18); wv('#6cc0c4', 0.62, 1.1, 0.16); wv('#a5cf4c', 0.8, 1.1, 0.14) } },
  jl: { name: '일본항공', emb: 0.7, base: '#fafafa', belly: '#fafafa', eng: 0xfafafa, title: { t: 'JAPAN AIRLINES', c: '#1a1a1a', s: 0.85, w: 700, it: true }, finBase: '#fafafa', fin: (g) => { // 두 날개를 모아 원을 이룬 학
    g.save(); g.translate(0.52, 0.47); g.scale(0.28, 0.28); g.fillStyle = '#c8102e'; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.fillStyle = '#fafafa'
    for (const s of [1, -1]) for (let i = 0; i < 9; i += 1) { const a = 0.36 + i * 0.27, r0 = 0.62 - Math.sin(i / 8 * 3.1) * 0.12, p = (r, b) => [s * Math.sin(b) * r, -Math.cos(b) * r]; path(g, [p(r0, a), p(1.05, a - 0.035), p(1.05, a + 0.035)]); g.fill() }
    path(g, [[-0.17, -1.05], [0.17, -1.05], [0.1, -0.5], [0.16, -0.12], [-0.16, -0.12], [-0.1, -0.5]]); g.fill()
    g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(-0.09, 0); g.quadraticCurveTo(-0.07, -0.4, -0.05, -0.66); g.quadraticCurveTo(0, -0.8, 0.07, -0.68); g.lineTo(0.3, -0.6); g.lineTo(0.06, -0.56); g.quadraticCurveTo(0.03, -0.3, 0.09, 0); g.fill()
    g.fillStyle = '#fafafa'; g.font = `italic 800 0.46px ${FONT}`; g.textAlign = 'center'; g.fillText('JAL', 0, 0.4); g.restore() } },
  nh: { name: '전일본공수(ANA)', base: '#f7f8f9', top: '#12387e', topY: 0.12, line: ['#4d9fd8', -0.02, 0.12], belly: '#d9dcdf', eng: 0xd9dcdf, title: { t: 'ANA', c: '#ffffff', s: 1.25, w: 900, it: true, y: 0.52 }, finBase: '#12387e', fin: (g) => { fill(g, '#4d9fd8', [[-0.1, 1.05], [0.2, 1.05], [0.75, -0.05], [0.55, -0.05]]) }, over: (g) => { g.translate(0.52, 0.5); g.rotate(-0.95); g.fillStyle = '#fff'; g.font = `italic 900 0.27px ${FONT}`; g.textAlign = 'center'; g.fillText('ANA', 0, 0.09) } },
  sq: { name: '싱가포르항공', emb: 0.72, flip: true, base: '#f7f6f2', belly: '#e8e6e0', line: ['#0f2a5c', -0.2, 0.0], line2: ['#d8a02f', -0.27, -0.2], eng: 0xf4f3ef, title: { t: 'SINGAPORE AIRLINES', c: '#0f2a5c', s: 0.82, w: 700 }, finBase: '#0f2a5c', fin: (g) => { g.fillStyle = '#d8a02f'; for (let i = 0; i < 4; i += 1) { g.beginPath(); g.moveTo(0.18 + i * 0.05, 0.7 - i * 0.1); g.quadraticCurveTo(0.5, 0.62 - i * 0.12, 0.92 - i * 0.03, 0.3 - i * 0.02); g.quadraticCurveTo(0.55, 0.48 - i * 0.1, 0.18 + i * 0.05, 0.62 - i * 0.1); g.fill() } g.beginPath(); g.arc(0.24, 0.24, 0.05, 0, TAU); g.fill() } },
  ek: { name: '에미레이트항공', base: '#f8f7f3', belly: '#f8f7f3', eng: 0xf8f7f3, title: { t: 'Emirates', c: '#c19a4b', s: 1.75, w: 600, serif: true, y: 0.24 }, finBase: '#f8f7f3', fin: (g) => { const w = (c, a, b) => { g.fillStyle = c; g.beginPath(); g.moveTo(a, 1.1); g.bezierCurveTo(a + 0.28, 0.75, a - 0.02, 0.35, a + 0.38, -0.1); g.lineTo(b + 0.38, -0.1); g.bezierCurveTo(b - 0.02, 0.35, b + 0.28, 0.75, b, 1.1); g.fill() }; w('#c8202f', -0.35, 0.12); w('#1a1a1a', 0.62, 1.3); w('#f8f7f3', 0.4, 0.62); w('#0d7a3e', 0.12, 0.4) } },
  lh: { name: '루프트한자', emb: 0.72, flip: true, base: '#f6f6f6', belly: '#f6f6f6', eng: 0xf6f6f6, title: { t: 'LUFTHANSA', c: '#05164d', s: 1.0, w: 700 }, finBase: '#05164d', sweep: '#05164d', fin: (g) => { g.strokeStyle = '#fff'; g.lineWidth = 0.022; g.beginPath(); g.arc(0.52, 0.47, 0.27, 0, TAU); g.stroke(); const W = (p) => fill(g, '#fff', p)
    W([[0.72, 0.32], [0.735, 0.335], [0.6, 0.5], [0.55, 0.545], [0.5, 0.53], [0.57, 0.47]]); W([[0.58, 0.47], [0.52, 0.55], [0.4, 0.61], [0.285, 0.625], [0.46, 0.515]]); W([[0.57, 0.485], [0.47, 0.5], [0.42, 0.4], [0.4, 0.27], [0.47, 0.37]]); W([[0.52, 0.51], [0.44, 0.525], [0.35, 0.47], [0.275, 0.38], [0.39, 0.44]]) } },
  dl: { name: '델타항공', base: '#f7f8f9', belly: '#1c2f63', bellyY: -0.72, eng: 0x1c2f63, title: { t: 'DELTA', c: '#1c2f63', s: 1.3, w: 700 }, finBase: '#1c2f63', fin: (g) => { fill(g, '#c01933', [[0.2, 1.05], [0.62, 1.05], [1.1, 0.1], [1.1, -0.1], [0.85, -0.1]]); fill(g, '#8d1027', [[0.45, 1.05], [0.62, 1.05], [1.1, 0.1], [1.1, -0.1]]); fill(g, '#fff', [[0.4, 0.3], [0.62, 0.72], [0.4, 0.6]]); fill(g, '#e3e6ee', [[0.4, 0.3], [0.18, 0.72], [0.4, 0.6]]) } },
  ua: { name: '유나이티드항공', base: '#f5f7f9', belly: '#c8d3dc', bellyY: -0.45, swoop: '#0d2f7e', eng: 0x0d2f7e, title: { t: 'UNITED', c: '#0d2f7e', s: 1.6, w: 800 }, finBase: '#0d2f7e', fin: (g) => { g.strokeStyle = '#7fb2e5'; g.lineWidth = 0.02; for (let i = 1; i < 6; i += 1) { g.beginPath(); g.ellipse(1.0, 0.8, 0.16 * i, 0.75, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(1.0, 0.8, 0.8, 0.15 * i, 0, 0, TAU); g.stroke() } g.beginPath(); g.arc(1, 0.8, 0.8, 0, TAU); g.stroke() } },
  af: { name: '에어프랑스', base: '#f8f8f8', belly: '#f8f8f8', eng: 0xf8f8f8, title: { t: 'AIRFRANCE', c: '#0a2458', s: 1.35, w: 700 }, mark: (g, x, y, s) => fill(g, '#d4122c', [[x, y], [x + s * 0.55, y - s * 0.8], [x + s * 0.75, y - s * 0.8], [x + s * 0.2, y]]), finBase: '#f8f8f8', fin: (g) => { const b = (c, a, w) => fill(g, c, [[a, 1.05], [a + w, 1.05], [a + w + 0.5, -0.05], [a + 0.5, -0.05]]); b('#0a2458', -0.55, 0.42); b('#0a2458', -0.08, 0.22); b('#0a2458', 0.19, 0.12); b('#d4122c', 0.4, 0.24) } },
  ba: { name: '영국항공', base: '#f7f8fa', belly: '#0a2f7a', bellyY: -0.3, eng: 0x0a2f7a, title: { t: 'BRITISH AIRWAYS', c: '#0a2f7a', s: 0.95, w: 600, serif: true }, finBase: '#f7f8fa', fin: (g) => { const w = (c, y, t) => { g.fillStyle = c; g.beginPath(); g.moveTo(-0.1, y); g.bezierCurveTo(0.3, y - 0.25, 0.6, y + 0.2, 1.1, y - 0.2); g.lineTo(1.1, y - 0.2 + t); g.bezierCurveTo(0.6, y + 0.2 + t, 0.3, y - 0.25 + t, -0.1, y + t); g.fill() }; w('#0a2f7a', -0.05, 0.28); w('#c8102e', 0.3, 0.2); w('#0a2f7a', 0.62, 0.5); fill(g, '#c8102e', [[0.05, 1.05], [0.25, 1.05], [0.75, 0.3], [0.6, 0.28]]) } },
  qf: { name: '콴타스항공', emb: 0.66, flip: true, base: '#f8f8f8', belly: '#d9dcde', bellyY: -0.6, eng: 0xf4f4f4, title: { t: 'QANTAS', c: '#1f1f1f', s: 1.3, w: 700, it: true }, finBase: '#d8121b', sweep: '#d8121b', fin: (g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0.22, 0.36); g.quadraticCurveTo(0.32, 0.3, 0.38, 0.38); g.quadraticCurveTo(0.56, 0.36, 0.72, 0.52); g.quadraticCurveTo(0.84, 0.66, 1.0, 0.68); g.quadraticCurveTo(0.8, 0.74, 0.66, 0.62); g.lineTo(0.5, 0.72); g.lineTo(0.62, 0.8); g.lineTo(0.56, 0.82); g.lineTo(0.42, 0.7); g.lineTo(0.52, 0.58); g.quadraticCurveTo(0.42, 0.52, 0.38, 0.46); g.lineTo(0.28, 0.54); g.lineTo(0.33, 0.43); g.fill() } },
  boeing: { name: '보잉 시범 도장', house: 'boeing', base: '#f4f6f8', belly: '#0d3a86', bellyY: -0.35, swoop: '#2f7fc6', eng: 0xf2f4f6, title: { t: 'BOEING', c: '#0d3a86', s: 1.15, w: 600, it: true }, finBase: '#0d3a86', fin: (g, k) => { fill(g, '#2f7fc6', [[-0.1, 1.05], [0.5, 1.05], [1.1, 0.0], [1.1, -0.4]]) }, over: (g, k) => NUM(g, k.num) },
  airbus: { name: '에어버스 시범 도장', house: 'airbus', base: '#f6f7f8', belly: '#f6f7f8', eng: 0x0f2f5c, title: { t: 'AIRBUS', c: '#0f2f5c', s: 1.2, w: 700 }, finBase: '#0f2f5c', sweep: '#0f2f5c', fin: (g, k) => { for (let i = 0; i < 7; i += 1) { g.strokeStyle = i % 2 ? '#2e6fb4' : '#5fa3d8'; g.lineWidth = 0.012; g.beginPath(); g.moveTo(-0.1, 0.95 - i * 0.05); g.quadraticCurveTo(0.6, 0.9 - i * 0.1, 1.1, 0.4 - i * 0.12); g.stroke() } }, over: (g, k) => NUM(g, k.num) },
}
/** 가상 항공사: 외부 공개 때 쓰는 도장 */
export const FICTION = {
  hb: { name: '한빛항공(가상)', emb: 0.75, base: '#f7f5ef', top: '#f3b63a', topY: 0.35, line: ['#ffffff', 0.27, 0.35], belly: '#e9e4d6', eng: 0xf3b63a, title: { t: 'HANBIT AIR', c: '#4a3208', s: 1.0, w: 800, y: 0.14 }, finBase: '#f3b63a', fin: (g) => { g.strokeStyle = '#fff'; g.lineWidth = 0.05; for (let i = 0; i < 9; i += 1) { const a = i / 9 * TAU; g.beginPath(); g.moveTo(0.52 + Math.cos(a) * 0.16, 0.48 + Math.sin(a) * 0.16); g.lineTo(0.52 + Math.cos(a) * 0.28, 0.48 + Math.sin(a) * 0.28); g.stroke() } g.fillStyle = '#fff'; g.beginPath(); g.arc(0.52, 0.48, 0.11, 0, TAU); g.fill() } },
  gg: { name: '갈매기항공(가상)', base: '#f4f8f8', belly: '#1f8a8a', bellyY: -0.35, eng: 0x1f8a8a, title: { t: 'GULL AIR', c: '#0f5e60', s: 1.25, w: 800 }, finBase: '#1f8a8a', sweep: '#1f8a8a', fin: (g) => { g.strokeStyle = '#fff'; g.lineWidth = 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.22, 0.5); g.quadraticCurveTo(0.38, 0.3, 0.52, 0.52); g.quadraticCurveTo(0.66, 0.3, 0.84, 0.46); g.stroke() } },
  db: { name: '동백에어(가상)', emb: 0.75, base: '#faf7f7', belly: '#faf7f7', eng: 0xb3203c, title: { t: 'DONGBAEK', c: '#8d1530', s: 1.05, w: 800 }, finBase: '#b3203c', sweep: '#b3203c', fin: (g) => { for (let i = 0; i < 6; i += 1) { const a = i / 6 * TAU; g.fillStyle = '#f7dfe2'; g.beginPath(); g.ellipse(0.52 + Math.cos(a) * 0.14, 0.48 + Math.sin(a) * 0.14, 0.13, 0.09, a, 0, TAU); g.fill() } g.fillStyle = '#f0c040'; g.beginPath(); g.arc(0.52, 0.48, 0.08, 0, TAU); g.fill() } },
}
/** 기종마다 처음 보여 줄 도장 */
export const DEFAULT = { b738: '7c', b748: 'ke', b77w: 'ek', b789: 'ke', a223: 'ke', a20n: 'lh', a21n: 'oz', a333: 'tr', a359: 'oz', a388: 'sq' }
/** 기종마다 실제로 여객 운항에 쓰는 항공사(위키백과 영문판 각 항공사 보유 기종 항목, 2026-12-31 확인) */
export const FLEET = {
  b738: ['7c', 'tr', 'tw', 'lj', 'ke', 'ke2', 'jl', 'nh', 'dl', 'ua', 'qf'], b748: ['ke', 'ke2', 'lh'], b77w: ['ek', 'ke', 'ke2', 'tr', 'tw', 'jl', 'nh', 'sq', 'ua', 'af', 'ba'], b789: ['ke', 'ke2', 'jl', 'nh', 'lh', 'ua', 'af', 'ba', 'qf'],
  a223: ['ke', 'ke2', 'dl', 'af'], a20n: ['lh', 'nh', 'ba'], a21n: ['oz', 'ke', 'ke2', 'bx', 'nh', 'lh', 'dl', 'ua', 'ba'], a333: ['ke', 'ke2', 'oz', 'tr', 'tw', 'lh', 'dl', 'qf'], a359: ['oz', 'ke', 'ke2', 'jl', 'sq', 'ek', 'lh', 'dl', 'af'], a388: ['ke', 'ke2', 'oz', 'nh', 'sq', 'ek', 'lh', 'ba', 'qf'],
}
export const listOf = (id, maker, real, any = false) => {
  const L = Object.entries(real ? AIRLINES : FICTION).filter(([, a]) => !a.house || a.house === maker), F = FLEET[id]
  const at = (k) => (F.includes(k) ? F.indexOf(k) : 99)
  return real && !any && F ? L.filter(([k, a]) => a.house || F.includes(k)).sort(([a], [b]) => at(a) - at(b)) : L
}

const MIL = {
  // 해군 P-8A 인수식·포항 도착 영상 썸네일(국방홍보원, 디펜스타임즈)에서 본 자리: 밝은 회색, 뒤쪽 동체에 색 태극 표식과 '해군', 코 옆 세 자리 번호, 꼬리에 부대 마크와 여섯 자리 번호
  p8: { base: '#c0c6c8', belly: '#c0c6c8', title: null, num: '230927', navy: true, noseNum: '927', at: [25.3, -0.08, 0.26], eng: 0xbcc2c4, kr: true },
  // 실기 영상 썸네일(공군 '피스아이 공중급유 훈련')에서 본 자리: 꼬리에 국기는 없고 앞전 아래에 ROKAF와 번호, 표식은 뒤쪽 동체에 작게
  e737: { base: '#b0b8bc', belly: '#b0b8bc', title: { t: '대한민국공군', c: '#4b555c', s: 0.72, w: 600, y: 0.3 }, num: '700', rok: true, noseNum: '700', at: [24.6, -0.08, 0.23], eng: 0xb4bbc0, kr: true },
  kc330: { base: '#a3acb1', belly: '#a3acb1', title: { t: '대한민국공군', c: '#4b555c', s: 0.62, w: 700, y: 0.36 }, title2: ['REPUBLIC OF KOREA AIR FORCE', 15.2, 0.32, 0.62], num: '001', rok: true, noseNum: '001', at: [49.6, 0.04, 0.17], eng: 0x9ba4a9, kr: true },
  c130: { base: '#7a8388', belly: '#7a8388', title: { t: '대한민국공군', c: '#2b3237', s: 0.8, w: 700 }, num: '45-030', eng: 0x757e83, kr: true },
  c17: { base: '#858d91', belly: '#858d91', title: null, num: '0153', eng: 0x80888c },
}
export const liveryOf = (craft, key, real = true) => MIL[craft.id] ?? (real ? AIRLINES : FICTION)[key] ?? (real ? AIRLINES[DEFAULT[craft.id]] : FICTION.hb)

/** 동체 양쪽을 한 장에 그린다. 위 절반 = 오른쪽 면, 아래 절반 = 왼쪽 면. fus: 동체 형상 함수 모음 */
/** M: 앞에서 M미터까지만 크게 그린다(조종석 창을 또렷하게) */
export function paintFuselage(craft, liv, fus, width, M = fus.L) {
  const { L, R } = fus, H = M < L ? width : width / 4 | 0, half = H / 2
  const c = document.createElement('canvas'), e = document.createElement('canvas')
  c.width = width; c.height = H; e.width = width / 2; e.height = H / 2
  const g = c.getContext('2d'), n = e.getContext('2d')
  n.fillStyle = '#000'; n.fillRect(0, 0, e.width, e.height)
  const arc = Math.PI / 2 * R // 중심선에서 등까지 둘레 길이
  for (const side of [1, -1]) {
    const y0 = side > 0 ? 0 : half
    const X = (d) => (side > 0 ? L - d : d)
    for (const [q, k] of [[g, 1], [n, 0.5]]) { q.save(); q.beginPath(); q.rect(0, y0 * k, width * k, half * k); q.clip(); q.setTransform(width / M * k, 0, 0, half / (2 * arc) * k, side > 0 ? -(L - M) * width / M * k : 0, (y0 + half / 2) * k) }
    // 이제 x: 0~L(m), y: -arc(등)~+arc(배)
    const Y = (t) => -t * arc // t: -1 배, 0 옆, 1 등
    g.fillStyle = liv.base; g.fillRect(0, -arc, L, arc * 2)
    if (liv.top) { g.fillStyle = liv.top; g.fillRect(0, -arc, L, arc + Y(liv.topY)) }
    const aft = (y) => { const d = R * 1.6; g.beginPath(); g.moveTo(X(d), Y(-1)); g.lineTo(X(d + R * 3), Y(y)); g.lineTo(X(L), Y(y)); g.lineTo(X(L), Y(-1)); g.fill() } // 코끝에 띠가 모이지 않게 배 색은 코 뒤부터
    g.fillStyle = liv.belly; if (liv.line) g.fillRect(0, Y(liv.bellyY ?? -0.62), L, arc * 2); else aft(liv.bellyY ?? -0.62)
    for (const l of [liv.line, liv.line2]) if (l) { g.fillStyle = l[0]; g.fillRect(0, Y(l[2]), L, Y(l[1]) - Y(l[2])) }
    const poly = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach(([d, t], i) => (i ? g.lineTo(X(d), Y(t)) : g.moveTo(X(d), Y(t)))); g.fill() }
    if (liv.swoop) { g.strokeStyle = liv.swoop; g.lineWidth = arc * 0.12; g.beginPath(); g.moveTo(X(0), Y(-0.55)); g.bezierCurveTo(X(L * 0.4), Y(-0.75), X(L * 0.65), Y(-0.3), X(L), Y(0.75)); g.stroke() }
    if (liv.sweep) { const q = L - fus.finRoot - 1; poly(liv.sweep, [[L - q * 1.0, 1.02], [L - q * 0.62, 0.35], [L - q * 0.3, -0.35], [L - q * 0.18, -1.02], [L + 1, -1.02], [L + 1, 1.02]]) }
    // 이음매
    g.strokeStyle = 'rgba(40,50,60,.13)'; g.lineWidth = 0.025
    for (let d = fus.nose; d < L - 2; d += Math.max(2.4, L / 18)) { g.beginPath(); g.moveTo(X(d), -arc); g.lineTo(X(d), arc); g.stroke() }
    for (const t of [0.42, -0.35]) { g.beginPath(); g.moveTo(X(fus.nose), Y(t)); g.lineTo(X(L * 0.86), Y(t)); g.stroke() }
    // 창문
    const cargo = craft.id === 'c130' || craft.id === 'c17' || craft.id === 'p8' || craft.id === 'e737'
    const rows = craft.id === 'a388' ? [[0.03, fus.nose * 0.9, L * 0.8], [0.4, fus.nose * 1.1, L * 0.78]] : craft.id === 'b748' ? [[0.06, fus.nose * 0.55, L * 0.82], [0.45, fus.nose * 0.95, L * 0.4]] : [[craft.id === 'a359' || craft.id === 'b789' ? 0.12 : 0.13, fus.nose * 0.95, L * 0.83]]
    const doors = craft.L < 48 ? [fus.nose * 0.78, L * 0.835] : [fus.nose * 0.75, L * 0.29, L * 0.56, L * 0.81]
    if (cargo) { for (const d of craft.id === 'e737' ? [15.3, 16, 18, 18.7] : craft.id === 'p8' ? [L * 0.2, L * 0.7] : [L * 0.24, L * 0.5, L * 0.66]) win(d, craft.id === 'e737' ? 0.13 : 0.2, craft.id === 'e737' ? 0.24 : 0.32, 0.36) } else for (const [t, a, b] of rows) {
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
    if (!cargo || craft.id === 'e737') for (const d of craft.id === 'e737' ? [doors[0], 14.4] : doors) for (const [t] of rows) { g.strokeStyle = 'rgba(50,58,66,.75)'; g.lineWidth = 0.045; rr(g, X(d) - 0.52, Y(t) - 0.95, 1.04, 1.9, 0.2); g.stroke(); g.fillStyle = '#1a2229'; rr(g, X(d) - 0.1, Y(t) - 0.3, 0.2, 0.28, 0.08); g.fill() }
    // 화물칸 문(오른쪽)
    if (side > 0 && !cargo) for (const d of [L * 0.24, L * 0.7]) { g.strokeStyle = 'rgba(50,58,66,.5)'; g.lineWidth = 0.04; g.strokeRect(X(d) - 1, Y(-0.35), 2, arc * 0.24) }
    // 글자
    const T = liv.title
    if (T) {
      const s = T.s * R * 0.62, serif = T.serif
      g.save()
      g.fillStyle = T.c; g.font = `${T.it ? 'italic ' : ''}${T.w} ${s}px ${serif ? SERIF : FONT}`; g.textBaseline = 'alphabetic'
      const wd = T.kal ? kalTitle(g, 0, 0, s * 0.72, T.c, false) : g.measureText(T.t).width, d0 = fus.nose * 1.15 + (liv.fore ? s * 1.1 : 0) + (craft.id === 'b748' || craft.id === 'a388' ? 1 : 0)
      const yb = Y(T.y ?? (T.s > 1.2 ? 0.3 : craft.id === 'a388' ? 0.55 : craft.id === 'b748' ? 0.6 : 0.32)) + (craft.id === 'b748' ? arc * 0.38 : 0)
      const x0 = side > 0 ? L - d0 - wd : d0
      if (liv.mark) { const fore = side > 0 ? x0 + wd + s * 0.2 : x0 - s * 1.2, aftX = side > 0 ? x0 - s * 1.2 : x0 + wd + s * 0.35; liv.mark(g, liv.fore ? fore : aftX, yb, s, side) }
      g.textAlign = 'left'; g.fillStyle = T.c
      if (T.kal) kalTitle(g, x0, yb, s * 0.72, T.c); else g.fillText(T.t, x0, yb)
      g.restore()
    }
    if (liv.sub) { g.fillStyle = liv.sub[1]; g.font = `800 ${R * 0.2}px ${FONT}`; g.textAlign = 'center'; g.fillText(liv.sub[0], X(fus.nose * 0.98), Y(-0.2)); g.textAlign = 'left' }
    if (liv.kr) { const [d, y, k] = liv.at ?? [L * 0.66, -0.14, 0.34]; if (liv.navy) { markKrColor(g, X(d), Y(y), R * k); g.fillStyle = '#20262b'; g.font = `800 ${R * 0.46}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('해군', X(d + 3.3), Y(y - 0.02)); g.textAlign = 'left'; g.textBaseline = 'alphabetic' } else markKr(g, X(d), Y(y), R * k, '#59636a', '#a9b2b7') }
    else if (craft.cls === 'mil') star(g, X(L * 0.68), Y(0.05), R * 0.42)
    if (liv.noseNum) { g.fillStyle = liv.navy ? '#20262b' : '#59636a'; g.font = liv.navy ? `700 0.56px ${FONT}` : `600 0.34px ${FONT}`; g.textAlign = 'center'; g.fillText(liv.noseNum, liv.navy ? X(2.2) : X(fus.nose * 0.58), Y(liv.navy ? -0.24 : 0.03)); g.textAlign = 'left' }
    if (liv.title2) { const [t, d, y, k] = liv.title2; g.fillStyle = '#59636a'; g.font = `800 ${R * k * 0.4}px ${FONT}`; const w = g.measureText(t).width; g.fillText(t, side > 0 ? L - d - w : d, Y(y)) }
    // 배기 그을음과 배 쪽 때
    const grd = g.createLinearGradient(0, Y(-0.5), 0, Y(-1)); grd.addColorStop(0, 'rgba(60,60,55,0)'); grd.addColorStop(1, 'rgba(60,60,55,.2)'); g.fillStyle = grd; aft(-0.5)
    g.restore(); n.restore()
    // 조종석 유리: 실제 곡면 위 높이로 판정해 한 점씩 칠한다
    const pxw = Math.min(width, Math.ceil(fus.nose * 1.5 / M * width)), img = g.getImageData(side > 0 ? width - pxw : 0, y0, pxw, half)
    const ck = fus.cockpit, N0 = fus.N, Dm = N0.dome, N1 = Array.from({ length: pxw }, (_, i) => fus.at((side > 0 ? pxw - i - 0.5 : i + 0.5) / width * M))
    for (let j = 0; j < half; j += 1) for (let i = 0; i < pxw; i += 1) {
      const d = (side > 0 ? pxw - i - 0.5 : i + 0.5) / width * M, a = (0.5 - (j + 0.5) / half) * Math.PI
      if (a < -0.5 && !Dm) continue
      const y = N1[i].c + (a > 0 ? N1[i].t - N1[i].c : N1[i].c - N1[i].b) * Math.sin(a), z = N1[i].w * Math.cos(a), q = (j * pxw + i) * 4
      const mix = (r, v, b, k) => { if (k <= 0) return; if (k > 1) k = 1; img.data[q] += (r - img.data[q]) * k; img.data[q + 1] += (v - img.data[q + 1]) * k; img.data[q + 2] += (b - img.data[q + 2]) * k }
      if (N0.black && d < Dm[0] + y * Dm[1]) mix(N0.black >> 16, N0.black >> 8 & 255, N0.black & 255, 1) // 검은 레이돔
      // 레이돔 이음매
      if (Dm) mix(58, 66, 74, (1 - Math.abs(d - Dm[0] - y * Dm[1]) / 0.02) * 0.5)
      const k = d < N0.ax + 3 ? ck(d, y, z) : 9
      if (k > 0.4) continue
      const px1 = Math.max(M / width, 2 * arc / half), cov = (e) => 0.5 - e / px1 / 1.4
      if (N0.mask) mix(9, 10, 11, cov(k - N0.mask)); else mix(66, 72, 78, cov(k - (N0.frame ?? 0.02)))
      const sky = Math.max(0, Math.min(1, (y - N0.win[0][0][1]) / 0.8)); mix(15 + sky * 26, 21 + sky * 34, 27 + sky * 42, cov(k))
    }
    g.putImageData(img, side > 0 ? width - pxw : 0, y0)
  }
  return [c, e]
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r) }
export { markKr as roundelKr, flagKr as flag } from './kr.js'
function star(g, x, y, r) {
  const c = '#5c666d'
  g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); for (const s of [-1, 1]) { g.fillRect(s > 0 ? x : x - r * 2, y - r * 0.28, r * 2, r * 0.56) }
  g.fillStyle = '#939ca2'; g.beginPath(); for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.38 : r * 0.98; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.fill()
}

/** 꼬리날개 양쪽. 왼쪽 절반 = 오른쪽 면(기수가 오른쪽), 오른쪽 절반 = 왼쪽 면 */
export function paintFin(craft, liv, px = 512, S = { asp: 1, cx: () => 0.6, ch: () => 0.6 }) {
  const c = document.createElement('canvas'); c.width = px * 2; c.height = px
  const g = c.getContext('2d')
  for (const side of [1, -1]) {
    g.save(); g.beginPath(); g.rect(side > 0 ? 0 : px, 0, px, px); g.clip(); g.translate(side > 0 ? 0 : px, 0); g.scale(px, px)
    g.fillStyle = liv.finBase ?? liv.base; g.fillRect(0, 0, 1, 1)
    if (liv.fin) { // 글자·상징이 거꾸로 보이지 않도록 방향성 있는 무늬만 뒤집는다
      const num = craft.name.replace(/[^0-9]/g, '').slice(0, 3) || '1'
      const mark = (e) => { const u = 0.5, cx = S.cx(u), k = e * S.ch(u) / 0.54; g.translate(side > 0 ? 1 - cx : cx, 1 - u); g.scale((liv.flip && side > 0 ? -1 : 1) * k / S.asp, k); g.translate(-0.52, -0.47) } // 상징은 꼬리날개 시위 가운데에, 찌그러지지 않게
      if (liv.tip) { const cx = S.cx(0.92); g.save(); g.translate(side > 0 ? 1 - cx : cx, 0.08); g.scale(1 / S.asp, 1); flagKr(g, 0, 0, 0.07); g.restore() } // 꼬리 끝의 작은 태극기
      if (liv.emb) { mark(liv.emb); liv.fin(g, { num }); g.restore(); continue }
      g.save()
      const text = /fillText|kalMark|lh/.test(liv.fin.toString()) || liv === AIRLINES.ke
      if (side > 0 && !text) { g.translate(1, 0); g.scale(-1, 1); g.translate(0.11, 0) } else g.translate(side > 0 ? -0.11 : 0.11, 0)
      liv.fin(g, { num }); g.restore()
      if (liv.over) { mark(0.72); liv.over(g, { num }) }
    } else if (liv.num) { // 국기와 기체 번호: 꼬리 시위 가운데에, 가장자리에 잘리거나 찌그러지지 않는 크기로
      if (liv.rok) { // 앞전 아래쪽에 작은 ROKAF와 번호. 국기는 없다
        const u = 0.17, cx = S.cx(u) * 0.86; g.save(); g.translate(side > 0 ? 1 - cx : cx, 1 - u); g.scale(1 / S.asp, 1); g.fillStyle = '#59636a'; g.textBaseline = 'alphabetic'; g.textAlign = 'right'; g.scale(0.001, 0.001); g.font = `600 34px ${FONT}`; g.fillText('ROKAF', -8, 0); g.textAlign = 'left'; g.font = `600 85px ${FONT}`; g.fillText(liv.num, 4, 0); g.restore()
      } else if (liv.navy) { // 부대 마크는 색과 자리만 살린 단순한 모양으로
        const u = 0.36, k = S.ch(u) * 0.17; g.save(); g.translate(side > 0 ? 1 - S.cx(u) : S.cx(u), 1 - u); g.scale(1 / S.asp, 1)
        g.beginPath(); g.arc(0, 0, k, 0, TAU); g.fillStyle = '#1b1c1e'; g.fill(); g.save(); g.clip(); g.fillStyle = '#9c2a30'; g.fillRect(-k, -k, k * 2, k * 0.95); g.restore()
        g.scale(0.001, 0.001); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eceeee'; g.font = `800 ${k * 1500}px ${FONT}`; g.fillText('1', 0, k * 60); g.fillStyle = '#33393e'; g.font = `700 ${k * 640}px ${FONT}`; g.fillText(liv.num, 0, k * 1480); g.textBaseline = 'alphabetic'; g.restore()
      } else {
        const put = (u, fn) => { g.save(); g.translate(side > 0 ? 1 - S.cx(u) : S.cx(u), 1 - u); g.scale(1 / S.asp, 1); fn(S.ch(u)); g.restore() }
        put(0.3, (ch) => { g.fillStyle = '#33393e'; g.font = `700 ${Math.min(0.13, ch * 0.21)}px ${FONT}`; g.textAlign = 'center'; g.fillText(liv.num, 0, 0.04) })
        if (liv.kr) put(0.55, (ch) => { const w = Math.min(0.3, ch * 0.52); flagKr(g, 0, 0, w / 1.5) })
      }
    }
    g.restore()
  }
  return c
}
