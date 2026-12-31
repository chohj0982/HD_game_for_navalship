// 항공모함: 비대칭 비행갑판(경사갑판·스키점프), 갑판 표식, 사출기, 승강기, 함교탑, 갑판 위 함재기.
// 형태 근거: 위키백과 영문판 각 함급 문서의 공개 제원과 공개 항공 사진의 비례. 갑판 윤곽의 세부 치수와 승강기 자리는 사진 비율로 어림한 추정값이다.
// 좌표: 함수 +X, 위 +Y, 우현 +Z, 수선 y=0, 단위 m
import * as THREE from 'three'
import { M, paint, solid, put, box, cyl, ciwsGun, ramLauncher, helo, satDome, whip, decoy, liferafts } from '../../fleet-ops/shipKit.js'
import { baseHull } from '../../fleet-ops/warship.js'
import { island } from '../warbuild.js'
import { MORE_AIR } from './more-air.js'
import { AIR } from '../air.js'
import { RECON_AIR } from '../recon/recon-air.js'

const both = (fn) => { fn(1); fn(-1) }
const lerp = (a, b, t) => a + (b - a) * t
/** 꺾은선 [[x, z]…](x 오름차순)의 값 */
const poly = (l) => (x) => { if (x <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i += 1) if (x <= l[i][0]) return lerp(l[i - 1][1], l[i][1], (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1)); return l.at(-1)[1] }

/** s·p: 우현·좌현 갑판 가장자리(함미 → 함수), run: 착함 활주 구역 [x0, z0, x1, z1, 폭], cats: 사출기 [x0, z0, x1, z1], lifts: [x, 쪽, 길이, 안쪽 폭], ski: [시작 x, 높이], air: [기종, x, z, 각도(도)] */
const SPEC = {
  nimitz: { num: '68', deckCol: '#43484b', hull: { L: 317, Bwl: 40.8, T: 11.3 }, D: 19.8, L: 332.8,
    s: [[-166, 20], [-158, 27], [-140, 33], [-60, 34.5], [78, 34.5], [98, 26], [112, 20], [160, 17.5], [166.4, 14]], p: [[-166, -20], [-152, -23], [-118, -30], [-86, -42], [28, -42.3], [62, -36], [100, -21], [160, -18], [166.4, -14]],
    run: [-160, -4, 72, -34, 25], cats: [[70, 10, 162, 11], [70, -8, 162, -5], [-14, -27, 78, -31], [-22, -36, 66, -39]], lifts: [[66, 1, 26, 15], [32, 1, 26, 15], [-86, 1, 26, 15], [-104, -1, 26, 14]],
    isle: [{ x0: -44, x1: -8, b0: -24, w: 5.4, h: 17, funnels: [], masts: [{ x: -20 }, { x: -36 }], z: 26 }], arr: [[-32, 26, 45]], close: [[-154, 24, 'ram'], [-150, -24, 'gun'], [108, 22, 'gun']],
    air: [['fa18e', 44, 24, 150], ['fa18e', 58, 24, 150], ['fa18e', 14, 25, 150], ['ea18g', -2, 25, 150], ['fa18e', -62, 25, 60], ['fa18e', -76, 25, 60], ['fa18e', -118, 24, 60], ['e2d', -142, 20, 75], ['fa18e', 76, 10.4, 0], ['fa18e', 96, 21, 200], ['fa18e', 112, 14.5, 200]] },
  ford: { num: '78', deckCol: '#474c4f', hull: { L: 317, Bwl: 40.8, T: 11.9 }, D: 20.2, L: 332.8,
    s: [[-166, 21], [-156, 29], [-140, 35.5], [70, 35.5], [96, 27], [112, 20], [160, 17.5], [166.4, 14]], p: [[-166, -20], [-150, -25], [-116, -33], [-84, -42.5], [30, -42.5], [64, -36], [100, -21], [160, -18], [166.4, -14]],
    run: [-160, -5, 72, -34, 25], cats: [[70, 10, 162, 11], [70, -8, 162, -5], [-14, -27, 78, -31], [-22, -36, 66, -39]], lifts: [[52, 1, 26, 15], [12, 1, 26, 15], [-104, -1, 26, 14]],
    isle: [{ x0: -84, x1: -58, b0: -76, w: 5.6, h: 17, funnels: [], masts: [{ x: -70 }], z: 28, panel: 4.2 }], arr: [], close: [[-154, 26, 'ram'], [-150, -25, 'gun'], [108, 22, 'gun']],
    air: [['fa18e', 34, 26, 150], ['fa18e', 68, 24, 150], ['fa18e', -10, 27, 150], ['fa18e', -24, 27, 150], ['ea18g', -38, 27, 150], ['f35', -104, 26, 60], ['f35', -118, 26, 60], ['e2d', -142, 20, 75], ['f35', 76, 10.4, 0], ['fa18e', 96, 21, 200], ['fa18e', 112, 14.5, 200]] },
  cdg: { num: 'R91', deckCol: '#4a5053', hull: { L: 246, Bwl: 31.5, T: 9.4 }, D: 17.6, L: 261.5,
    s: [[-130, 17], [-122, 24], [-80, 29], [62, 29], [82, 20], [96, 14.5], [126, 12.5], [130.7, 10]], p: [[-130, -16], [-118, -20], [-84, -30], [-56, -35.3], [20, -35.3], [52, -29], [80, -16], [126, -12.5], [130.7, -10]],
    run: [-126, -3, 56, -27, 21], cats: [[52, 5, 127, 6], [-26, -25, 49, -29]], lifts: [[-8, 1, 20, 12.5], [-36, 1, 20, 12.5]],
    isle: [{ x0: 22, x1: 60, b0: 36, w: 5.2, h: 15, funnels: [], masts: [{ x: 46 }, { x: 28 }], z: 21.5 }], arr: [[34, 21.5, 40]], close: [], sadral: true,
    air: [['rafale', 10, 21, 150], ['rafale', -22, 21, 60], ['rafale', -54, 21, 60], ['rafale', -66, 21, 60], ['rafale', -78, 21, 60], ['e2d', -100, 17, 75], ['rafale', 56, 5.2, 0], ['rafale', 72, 16, 200]] },
  queen: { num: 'R08', deckCol: '#474d50', hull: { L: 272, Bwl: 39, T: 11 }, D: 20.5, L: 284,
    s: [[-142, 24], [-134, 33], [-110, 36.5], [84, 36.5], [104, 26], [126, 17], [142, 14]], p: [[-142, -26], [-132, -31], [-110, -36.5], [60, -36.5], [92, -31], [112, -28], [142, -27]], ski: [92, 6.0],
    run: [-138, -17, 142, -17, 18], cats: [], lifts: [[8, 1, 27, 15], [-72, 1, 27, 15]],
    isle: [{ x0: 32, x1: 68, b0: 42, w: 5.8, h: 14, funnels: [[42, 8, 6]], masts: [{ x: 56 }], z: 28.5 }, { x0: -52, x1: -20, b0: -42, w: 5.8, h: 14, funnels: [[-44, 8, 6]], masts: [{ x: -30 }], z: 28.5 }], arr: [], big: [[60, 28.5]], close: [[-138, 22, 'gun'], [136, 12, 'gun']],
    air: [['f35', -92, 25, 60], ['f35', -106, 25, 60], ['f35', -120, 25, 60], ['f35', -8, 24, 60], ['f35', 82, 24, 150], ['f35', -60, -17, 0], ['f35', 24, 24, 60]], helos: [[-90, -26], [-60, -28]] },
  shandong: { num: '17', deckCol: '#4c4f50', hull: { L: 288, Bwl: 38, T: 10.5 }, D: 19.5, L: 305,
    s: [[-152, 19], [-144, 27], [-126, 34], [66, 34], [92, 25], [118, 18], [152.5, 15]], p: [[-152, -20], [-138, -25], [-104, -34], [-76, -41], [20, -41], [56, -33], [90, -19], [152.5, -15]], ski: [92, 6.4],
    run: [-148, -3, 58, -32, 25], cats: [], lifts: [[46, 1, 17, 15], [-60, 1, 17, 15]],
    isle: [{ x0: -34, x1: 16, b0: -6, w: 6.4, h: 15, funnels: [[-26, 9, 7]], masts: [{ x: 4 }, { x: -14 }], z: 25, panel: 4.4 }], arr: [], big: [[-14, 25]], close: [[-146, 23, 'ram'], [-140, -24, 'gun'], [112, 19, 'gun'], [96, -18, 'ram']],
    air: [['j15', 28, 23, 150], ['j15', 62, 22, 150], ['j15', -78, 24, 60], ['j15', -94, 24, 60], ['j15', -110, 24, 60], ['j15', -126, 23, 60], ['j15', 74, 0, 0]], helos: [[-44, 25]] },
  fujian: { num: '18', deckCol: '#4a4e50', hull: { L: 300, Bwl: 40, T: 11 }, D: 20, L: 316,
    s: [[-158, 20], [-148, 28], [-130, 34.5], [70, 34.5], [94, 25], [110, 19], [152, 17], [158, 13]], p: [[-158, -20], [-144, -25], [-110, -34], [-80, -41.5], [26, -41.5], [60, -35], [96, -20], [152, -17], [158, -13]],
    run: [-152, -4, 66, -33, 25], cats: [[62, 9, 154, 10], [62, -8, 154, -5], [-18, -32, 74, -36]], lifts: [[42, 1, 24, 15], [-64, 1, 24, 15]],
    isle: [{ x0: -34, x1: 4, b0: -16, w: 6, h: 16, funnels: [[-27, 8, 6]], masts: [{ x: -8 }], z: 26, panel: 4.8 }], arr: [], close: [[-150, 24, 'ram'], [-146, -24, 'gun'], [104, 21, 'gun']],
    air: [['j15', 26, 25, 150], ['j15', 58, 24, 150], ['j15', 74, 23, 150], ['j15', -84, 25, 60], ['j15', -100, 25, 60], ['j15', -116, 25, 60], ['kj600', -138, 20, 75], ['j15', 70, 9.4, 0], ['j15', 92, 20, 200]] },
  kuznetsov: { num: '063', deckCol: '#54595a', hull: { L: 286, Bwl: 37, T: 10 }, D: 18.5, L: 305, smoke: true,
    s: [[-152, 18], [-142, 27], [-124, 33], [66, 33], [92, 24], [118, 17.5], [152.5, 15]], p: [[-152, -20], [-138, -25], [-104, -33], [-76, -38.8], [20, -38.8], [56, -31], [90, -18], [152.5, -15]], ski: [92, 6.2],
    run: [-148, -3, 58, -30, 25], cats: [], lifts: [[50, 1, 17, 14], [-62, 1, 17, 14]],
    isle: [{ x0: -46, x1: 18, b0: -2, w: 7, h: 15, funnels: [[-34, 12, 8]], masts: [{ x: 6 }, { x: -18 }], z: 23.5, panel: 4.2 }], arr: [], big: [[-18, 23.5]], close: [[-146, 22, 'gun'], [-140, -23, 'gun'], [112, 18.5, 'gun'], [96, -18, 'gun']],
    air: [['su33', 32, 22, 150], ['su33', 66, 21, 150], ['su33', -82, 23, 60], ['su33', -98, 23, 60], ['mig29', -114, 23, 60], ['mig29', -127, 22, 60]], helos: [[-60, 6], [-44, -4]] },
  izumo: { num: '183', deckCol: '#50555a', hull: { L: 240, Bwl: 33, T: 7.5 }, D: 17, L: 248,
    s: [[-124, 16], [-118, 18.8], [88, 18.8], [108, 15.5], [122, 12], [124, 10]], p: [[-124, -16], [-118, -18.8], [88, -18.8], [108, -15.5], [122, -12], [124, -10]],
    run: [-120, -5, 120, -5, 10], cats: [], lifts: [[-62, 1, 15, 7], [56, 0, 20, 13]], spots: [-96, -64, -32, 0, 32],
    isle: [{ x0: -34, x1: 30, b0: 8, w: 4, h: 13, funnels: [[-24, 8, 6], [-4, 8, 6]], masts: [{ x: 14 }, { x: -14 }], z: 13.6 }], arr: [], close: [[114, 0, 'gun'], [-120, 11, 'gun'], [-116, -14, 'ram'], [34, 15, 'ram']],
    air: [['f35', -88, 11, 160], ['f35', -104, 11, 160]], helos: [[-32, -5], [0, -5], [32, -5]] },
}

const TONE = { fa18e: '#8a9298', ea18g: '#8a9298', rafale: '#7e868b', f35: '#70777c', j15: '#8d959a', j20: '#6a7278', kj600: '#9aa2a6', e2d: '#a3abb0', su33: '#6f8597', mig29: '#7d868b' }
const LOOK = { kj600: 'e2d', su33: 'su35' }
const jets = new Map()
/** 갑판에 세우는 함재기: 먼 거리용 모형의 겉면만 쓴다(재질을 하나로 묶어 가볍게) */
function parked(id) {
  if (!jets.has(id)) {
    const k = LOOK[id] ?? id, m = (MORE_AIR[k] ?? AIR[k] ?? RECON_AIR[k])(false), pick = (g) => { const q = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) q.setAttribute(n, g.attributes[n].clone()); if (g.index) q.setIndex(g.index.clone()); return q }
    const g = [pick(m.hull)]; if (m.glass) g.push(pick(m.glass))
    // 접은 날개를 흉내 내지 않고 폭만 조금 줄인다(갑판 간격)
    for (const q of g) q.translate(0, m.stand, 0).scale(1, 1, 0.86)
    jets.set(id, g)
  }
  const o = new THREE.Group(), mat = solid(TONE[id] ?? '#8a9298', { roughness: 0.75, metalness: 0, emissive: TONE[id] ?? '#8a9298', emissiveIntensity: 0.18 })
  for (const q of jets.get(id)) { const e = new THREE.Mesh(q.clone(), mat); e.castShadow = true; o.add(e) }
  return o
}

function deckTexture(o, L, z0, z1) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512
  const g = c.getContext('2d'), kx = c.width / L, kz = c.height / (z1 - z0), X = (x) => (x + L / 2) * kx, Z = (z) => (z - z0) * kz, rnd = (() => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647 } })()
  g.fillStyle = o.deckCol; g.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 1800; i += 1) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.05})`; g.fillRect(rnd() * c.width, rnd() * c.height, 20 + rnd() * 110, 2 + rnd() * 9) }
  for (let x = 0; x < c.width; x += 58) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 1.4, c.height) }
  const line = (pts, w, col, dash = []) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.stroke(); g.setLineDash([]) }
  const W = '#e6e6de', [ax, az, bx, bz, w] = o.run, n = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / n, nz = (bx - ax) / n, off = (k) => [[ax + nx * k, az + nz * k], [bx + nx * k, bz + nz * k]]
  // 착함 구역: 바퀴 자국, 양옆 실선, 가운데 점선, 제동삭
  for (let i = 0; i < 26; i += 1) { const t0 = 0.08 + rnd() * 0.2, t1 = t0 + 0.2 + rnd() * 0.45, k = (rnd() - 0.5) * 7; g.globalAlpha = 0.1; line([[lerp(ax, bx, t0) + nx * k, lerp(az, bz, t0) + nz * k], [lerp(ax, bx, t1) + nx * k, lerp(az, bz, t1) + nz * k]], 3, '#111') } g.globalAlpha = 1
  if (o.spots) { line(off(0), 3, W, [22, 14]); line(off(w), 3, W); for (const x of o.spots) { g.strokeStyle = W; g.lineWidth = 3.4; g.beginPath(); g.ellipse(X(x), Z(az), 5 * kx, 5 * kz, 0, 0, 7); g.stroke() } } else {
    line(off(w / 2), 5, W); line(off(-w / 2), 5, W); line(off(0), 4, '#e2c04a', [26, 16]); line([[ax + nx * w / 2, az + nz * w / 2], [ax - nx * w / 2, az - nz * w / 2]], 5, W)
    if (!o.ski || o.num !== 'R08') for (let i = 0; i < 4; i += 1) { const t = 0.2 + i * 0.055, x = lerp(ax, bx, t), z = lerp(az, bz, t); line([[x + nx * w * 0.62, z + nz * w * 0.62], [x - nx * w * 0.62, z - nz * w * 0.62]], 2.4, '#17191a') }
  }
  for (const [x0, za, x1, zb] of o.cats) { line([[x0, za], [x1, zb]], 9, '#2b2e30'); line([[x0, za], [x1, zb]], 2, '#8d9294'); for (const k of [-1.6, 1.6]) line([[x0, za + k], [x1, zb + k]], 1.6, W); const m = X(x0 - 16), q = Z(za - 5.5); g.fillStyle = '#363a3c'; g.fillRect(m, q, 4.5 * kx, 11 * kz); g.strokeStyle = '#c9a23c'; g.lineWidth = 2; g.strokeRect(m, q, 4.5 * kx, 11 * kz) }
  if (o.ski) { line([[o.ski[0], o.num === 'R08' ? -17 : 0], [L / 2 - 2, o.num === 'R08' ? -17 : 0]], 4, '#e2c04a'); for (const k of [-8, 8]) line([[-20, k + (o.num === 'R08' ? -17 : 6)], [o.ski[0], k + (o.num === 'R08' ? -17 : 0)]], 2, W, [14, 12]) }
  const es = poly(o.s), ep = poly(o.p)
  for (const [x, s, len, d] of o.lifts) { const e = s > 0 ? es(x) : s < 0 ? ep(x) : 3, a = s > 0 ? e - d : s < 0 ? e : 3 - d / 2; g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X(x - len / 2), Z(a), len * kx, d * kz); g.strokeStyle = '#d9b445'; g.lineWidth = 3; g.setLineDash([12, 8]); g.strokeRect(X(x - len / 2), Z(a), len * kx, d * kz); g.setLineDash([]) }
  // 가장자리 안전선과 뱃머리 번호
  for (const f of [es, ep]) { const pts = []; for (let i = 0; i <= 80; i += 1) { const x = lerp(-L / 2 + 1, L / 2 - 1, i / 80); pts.push([x, f(x) - Math.sign(f(x)) * 1.1]) } line(pts, 2.4, W) }
  g.save(); g.translate(X(L * 0.435), Z(o.num === 'R08' ? 4 : 0)); g.rotate(-Math.PI / 2); g.scale(kz / kx, 1); g.fillStyle = '#f0efe6'; g.font = `bold ${Math.round(15 * kx)}px "Arial Narrow",Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.num.replace('0', o.num === '063' ? '0' : '0'), 0, 0); g.restore()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

/** 갑판 판·옆면·처마 밑 경사면을 x를 따라 훑어 만든다 */
function deckMeshes(o, hb, D) {
  const N = 110, L = o.L, es = poly(o.s), ep = poly(o.p), X = [...new Set([...Array.from({ length: N + 1 }, (_, i) => lerp(-L / 2, L / 2, i / N)), ...o.s.map((q) => q[0]), ...o.p.map((q) => q[0])].map((x) => +Math.max(-L / 2, Math.min(L / 2, x)).toFixed(3)))].sort((a, b) => a - b)
  const up = (x) => D + (o.ski && x > o.ski[0] ? o.ski[1] * ((x - o.ski[0]) / (L / 2 - o.ski[0])) ** 1.9 : 0), z0 = Math.min(...o.p.map((q) => q[1])), z1 = Math.max(...o.s.map((q) => q[1]))
  const quad = (list, [a, b, c, d], uv) => { for (const k of [a, b, c, a, c, d]) { list.p.push(...k); if (uv) list.t.push((k[0] + L / 2) / L, 1 - (k[2] - z0) / (z1 - z0)) } }
  const top = { p: [], t: [] }, side = { p: [], t: [] }, low = -8.4
  const inner = (x, e) => Math.sign(e) * Math.min(Math.abs(e) * 0.97, hb(Math.max(-L * 0.47, Math.min(L * 0.455, x))) * 1.0), xin = (x) => Math.max(-L * 0.475, Math.min(L * 0.462, x))
  for (let i = 0; i < X.length - 1; i += 1) {
    const a = X[i], b = X[i + 1], ya = up(a), yb = up(b)
    quad(top, [[a, ya, ep(a)], [a, ya, es(a)], [b, yb, es(b)], [b, yb, ep(b)]], true)
    for (const [f, s] of [[es, 1], [ep, -1]]) {
      const w = (l, q) => quad(l, s > 0 ? q : [q[1], q[0], q[3], q[2]])
      w(side, [[a, ya - 2.2, f(a)], [b, yb - 2.2, f(b)], [b, yb, f(b)], [a, ya, f(a)]]) // 갑판 두께
      w(side, [[xin(a), D + low, inner(a, f(a))], [xin(b), D + low, inner(b, f(b))], [b, yb - 2.2, f(b)], [a, ya - 2.2, f(a)]]) // 처마 밑 경사면
    }
  }
  for (const [x, s] of [[-L / 2, -1], [L / 2, 1]]) { const y = up(x), a = es(x), b = ep(x), q = [[x, y, a], [x, y, b], [xin(x), D + low, inner(x, b)], [xin(x), D + low, inner(x, a)]]; quad(side, s > 0 ? q.reverse() : q) }
  const geo = (l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(l.t.length ? l.t : new Array(l.p.length / 3 * 2).fill(0), 2)); g.computeVertexNormals(); return g }
  return { top: geo(top), side: geo(side), up, es, ep, z0, z1 }
}

export function buildCarrier(id, team) {
  const o = SPEC[id]; if (!o) return null
  const D = o.D, L = o.L, low = D - 8.2
  const { f, group, grey } = baseHull({ L: o.hull.L, B: o.hull.Bwl + 3, Bwl: o.hull.Bwl, T: o.hull.T, Dmid: low, Dbow: low + 1.5, Dstern: low, stemRake: 0.055, forefoot: 0.1, knuckle: 0.6, knuckleFlare: 0.9, knuckleFwd: 0.4, entryWL: 0.4, entryDeck: 0.24, transomWL: 0.86, transomDeck: 0.96, dome: { len: L * 0.05, h: o.hull.T * 0.5, w: o.hull.T * 0.5, protrude: 1.6, drop: 0.5 }, shaft: { z: o.hull.Bwl * 0.22, dia: o.hull.T * 0.6, x: -L * 0.41 } }, team, o.num)
  const P = paint(grey), m = deckMeshes(o, (x) => f.halfBreadth(x, low), D)
  const skin = P.clone(); skin.side = THREE.DoubleSide; skin.emissive = new THREE.Color(grey); skin.emissiveIntensity = 0.3; put(group, m.side, skin)
  const deck = new THREE.Mesh(m.top, new THREE.MeshStandardMaterial({ map: deckTexture(o, L, m.z0, m.z1), roughness: 0.93, metalness: 0.02 })); deck.receiveShadow = true; group.add(deck)
  // 승강기: 현측에 튀어나온 판과 그 아래 격납고 출입구
  for (const [x, s, len, d] of o.lifts) if (s) { const e = s > 0 ? m.es(x) : m.ep(x); put(group, box(len, 0.9, 3), P, x, D - 0.5, e + s * 1.2); const h = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.94, 5.4), M.black()), zz = lerp(f.halfBreadth(x, low), Math.abs(e), 0.45); h.position.set(x, D - 5.2, s * (zz + 0.75)); h.rotation.set(s > 0 ? 0.0 : 0, s > 0 ? 0 : Math.PI, 0); group.add(h); for (const k of [-1, 1]) put(group, box(0.6, 6.4, 0.6), P, x + k * len * 0.49, D - 4.6, s * (zz + 1.1)); void d }
  // 가장자리 안전망과 구명정 자리
  both((s) => { const e = s > 0 ? m.es : m.ep; for (let i = 0; i < 26; i += 1) { const x = lerp(-L * 0.46, o.ski ? o.ski[0] : L * 0.44, i / 25); if (o.lifts.some(([lx, ls, len]) => ls === s && Math.abs(lx - x) < len * 0.62)) continue; const a = e(x - 3), b = e(x + 3), n = put(group, box(6, 0.07, 1.5), solid('#3b4146', { roughness: 0.8 }), x, D - 0.5, e(x) + s * 0.8, false); n.rotation.y = -Math.atan2(b - a, 6) } for (const x of [-L * 0.3, L * 0.02, L * 0.24]) { const q = liferafts(6); q.position.set(x, D - 3.4, e(x) + s * 0.2); group.add(q) } })
  // 함교탑
  let first = null
  for (const I of o.isle) {
    const t = island(group, { ...I }, { z0: I.z, D, grey, num: I === o.isle[0] ? o.num : null }); first ??= { ...t, x: I.masts[0].x }
    if (I.panel) { const y = D + I.h - 1.5; for (const [dx, dz, ry] of [[I.x1 - 0.2, 0, Math.PI / 2], [(I.b0 + I.x1) / 2, I.w + 0.5, 0], [(I.b0 + I.x1) / 2, -I.w - 0.5, Math.PI]]) { const q = new THREE.Group(); put(q, box(I.panel + 0.6, I.panel + 0.6, 0.3), P); put(q, box(I.panel, I.panel, 0.2), solid('#a7a290', { roughness: 0.6 }), 0, 0, 0.14); q.position.set(dx, y, I.z + dz); q.rotation.y = ry; group.add(q) } }
  }
  // 회전 대형 레이더와 뒤쪽 외탑 마스트, 통신 돔
  for (const [x, z, h] of o.arr) { put(group, cyl(0.7, 1.1, h * 0.72, 12), P, x, D + h * 0.36, z); for (const k of [0.4, 0.62]) put(group, box(5, 0.2, 7), P, x, D + h * k, z); const a = put(group, box(0.8, 3.6, 7.2), solid('#8d9498', { roughness: 0.7 }), x, D + h * 0.72 + 1.9, z); if (!group.getObjectByName('spin')) a.name = 'spin' }
  for (const [x, z] of o.big ?? []) { const y = D + (o.isle[0].h + 13); put(group, cyl(0.8, 1.2, 6, 14), P, x, y - 3, z); const a = put(group, box(1.6, 3.2, 8.6), solid('#a9b0b3', { roughness: 0.6 }), x, y + 1.7, z); if (!group.getObjectByName('spin')) a.name = 'spin' }
  for (const [x, z, k] of o.close) { const e = z > 0 ? m.es(x) : m.ep(x), zz = Math.abs(z) < 1 ? 0 : e + Math.sign(z) * 1.6, y = Math.abs(z) < 1 ? m.up(x) : D - 2.4, c = k === 'ram' ? ramLauncher() : ciwsGun(); if (z) { put(group, cyl(3, 2, 2.6, 18), P, x, y - 1.3, zz) } c.position.set(x, y, zz); if (x < 0) c.rotation.y = Math.PI; group.add(c) }
  both((s) => { const e = s > 0 ? m.es : m.ep; for (const x of [-L * 0.38, L * 0.3]) { const d = decoy(); d.position.set(x, D - 1.6, e(x) + s * 0.9); group.add(d) } const q = satDome(1.5); q.position.set(L * 0.2, D - 1.6, e(L * 0.2) + s * 1.6); group.add(q) })
  // 함재기와 헬기
  const lean = o.air.length
  o.air.forEach(([k, x, z, a], i) => { const q = parked(k); q.position.set(x, m.up(x) + 0.05, z); q.rotation.y = a * Math.PI / 180; group.add(q); void i; void lean })
  let rotor = null; for (const [x, z] of o.helos ?? []) { const h = helo(); h.position.set(x, D + 0.1, z); group.add(h); rotor ??= h.getObjectByName('rotor') }
  whip(group, -L / 2 + 1.5, D, 0, 5, 0.12)
  group.userData = { length: L, beam: m.z1 - m.z0, rotor, spin: group.getObjectByName('spin'), deckY: D, flags: [[-L / 2 + 1.5, D + 4, 3.4], [first.x - 3, first.y + 7, 6]] }
  return group
}
export const CARRIER_IDS = Object.keys(SPEC)
