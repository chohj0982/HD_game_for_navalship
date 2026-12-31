// 보병: 관절 자세로 사람 몸을 세우고 군장과 소총을 얹는다. 소총 길이·총열은 troops-data.js의 공개 제원에 맞췄고 모양은 직접 만들었다.
// 단위 m, +x 앞, +y 위, +z 오른쪽. 전장에서는 자세마다 InstancedMesh 하나로 모든 병사를 그린다.
import * as THREE from 'three'
import { Bag, S } from './kit.js'
import { UNITS } from './data.js'

const v3 = (a) => new THREE.Vector3(...a)
const CLOTH = [0xffffff, 0.94, 0, 1, 0], CLOTH2 = [0xdedede, 0.94, 0, 1, 0], SKIN = [0xa87a5e, 0.62, 0, 0, 0], SKIN2 = [0x8f634a, 0.66, 0, 0, 0]
const GUN = [0x1d1e1f, 0.5, 0.45, 0, 0], POLY = [0x232425, 0.72, 0.05, 0, 0], TAN = [0x8d7a59, 0.72, 0.05, 0, 0], GLOVE = [0x3b382f, 0.9, 0, 0, 0], WEB = [0x5c5a45, 0.95, 0, 0, 0]
const STEEL = [0x35373a, 0.36, 0.85, 0, 0], GLASS = [0x18202a, 0.08, 0.3, 0, 0], TUBE = [0x4b5138, 0.7, 0.1, 0, 0]

/** 지역 좌표에서 만든 부품을 행렬로 옮겨 붙인다 */
function on(b, m, fn) {
  const t = new Bag(b.hi); fn(t)
  for (const [g, s, f] of t.list) { g.applyMatrix4(m); b.list.push([g, s, f]) }
}
const frame = (o, up, fwd) => { const y = v3(up).normalize(), z = new THREE.Vector3().crossVectors(v3(fwd), y).normalize(), x = new THREE.Vector3().crossVectors(y, z); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...o) }
/** 총구 방향(yaw: +면 왼쪽, pitch: +면 위)과 손잡이 위치로 소총 틀을 잡는다 */
const aimed = (o, yaw, pitch, roll = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll, yaw, pitch, 'YZX')).setPosition(...o)

/** 길 따라 굵기가 변하는 팔다리 */
function limb(b, pts, rad, surf, flat = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map(v3), false, 'centripetal'), n = b.hi ? pts.length * 4 : pts.length * 2 - 1, k = b.hi ? 12 : 6, rings = []
  let side = new THREE.Vector3(0, 0, 1)
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, p = c.getPoint(t), d = c.getTangent(t), q = t * (rad.length - 1), a = Math.floor(Math.min(q, rad.length - 1.001)), r = rad[a] + (rad[a + 1] - rad[a]) * (q - a)
    side = side.clone().addScaledVector(d, -side.dot(d)); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize()
    const u = new THREE.Vector3().crossVectors(d, side)
    // 옷 주름: 관절 가까이에서 살짝 울퉁불퉁하게
    rings.push(Array.from({ length: k }, (_, j) => { const w = j / k * Math.PI * 2, f = b.hi ? 1 + 0.045 * Math.sin(t * 34 + j * 1.7) * (surf === CLOTH ? 1 : 0) : 1; return p.clone().addScaledVector(side, Math.cos(w) * r * f).addScaledVector(u, Math.sin(w) * r * f * flat).toArray() }))
  }
  b.loft(rings, surf)
}
/** 두 마디 관절 풀기: 가운데 관절 위치 */
function bend(a, c, l1, l2, hint) {
  const A = v3(a), C = v3(c), d = C.clone().sub(A), L = Math.min(d.length(), (l1 + l2) * 0.995), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x))
  d.normalize(); const n = v3(hint); n.addScaledVector(d, -n.dot(d)).normalize()
  return A.addScaledVector(d, x).addScaledVector(n, h).toArray()
}
/** 둥근 단면 [y, 앞뒤 반, 좌우 반, 앞뒤 치우침] */
const torso = (b, st, surf, k = b.hi ? 20 : 9, p = 2.6) => b.loft(st.map(([y, rx, rz, x = 0]) => Array.from({ length: k }, (_, j) => { const a = j / k * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [x + Math.sign(c) * Math.abs(c) ** (2 / p) * rx, y, Math.sign(s) * Math.abs(s) ** (2 / p) * rz] })), surf)

// ---- 소총 ---- 원점은 손잡이 위(방아쇠 뒤), 총열 축은 y = 0.07
const RIFLES = {
  m4: { L: 0.838, bar: 0.368, st: 0.29, hg: [0.2, 0.052, 0.05], mag: 'stanag', stock: 'm4', sight: 'dot', rail: 1, front: 1, c: GUN },
  m27: { L: 0.94, bar: 0.419, st: 0.31, hg: [0.3, 0.056, 0.05], mag: 'stanag', stock: 'm4', sight: 'scope', rail: 1, can: 1, c: GUN, pod: 1 },
  hk416: { L: 0.9, bar: 0.368, st: 0.31, hg: [0.26, 0.056, 0.05], mag: 'stanag', stock: 'm4', sight: 'dot', rail: 1, c: TAN },
  k2c1: { L: 1.014, bar: 0.465, st: 0.33, hg: [0.27, 0.058, 0.054], mag: 'stanag', stock: 'm4', sight: 'dot', rail: 1, front: 1, c: GUN, grip: 1 },
  k2: { L: 0.98, bar: 0.465, st: 0.32, hg: [0.25, 0.062, 0.056], mag: 'stanag', stock: 'k2', sight: 'iron', front: 1, c: GUN },
  g36: { L: 0.999, bar: 0.48, st: 0.34, hg: [0.29, 0.07, 0.056], mag: 'clear', stock: 'skel', sight: 'carry', c: POLY },
  h20: { L: 0.85, bar: 0.33, st: 0.31, hg: [0.24, 0.058, 0.05], mag: 'stanag', stock: 'm4', sight: 'scope', rail: 1, c: GUN, grip: 1 },
  ak12: { L: 0.922, bar: 0.415, st: 0.3, hg: [0.22, 0.056, 0.052], mag: 'ak', stock: 'm4', sight: 'dot', rail: 1, gas: 1, c: GUN },
  t88: { L: 0.943, bar: 0.415, st: 0.3, hg: [0.2, 0.054, 0.05], mag: 'ak', stock: 'k2', sight: 'iron', gas: 1, c: GUN },
  q191: { L: 0.84, bar: 0.368, st: 0.3, hg: [0.22, 0.056, 0.05], mag: 'curve', stock: 'm4', sight: 'scope', rail: 1, c: GUN },
  k13: { L: 0.83, bar: 0.292, st: 0.31, hg: [0.23, 0.056, 0.05], mag: 'stanag', stock: 'm4', sight: 'dot', rail: 1, can: 1, c: GUN, grip: 1 },
  mk18: { L: 0.76, bar: 0.262, st: 0.29, hg: [0.2, 0.054, 0.05], mag: 'stanag', stock: 'm4', sight: 'dot', rail: 1, can: 1, c: GUN, grip: 1 },
  x95: { L: 0.66, bar: 0.38, st: 0.36, hg: [0.15, 0.075, 0.056], bull: 1, mag: 'stanag', sight: 'dot', rail: 1, c: POLY },
}
export function rifle(b, id) {
  const r = RIFLES[id], A = 0.07, end = r.L - r.st, c = r.c, hg = r.hg, P = c === TAN ? TAN : POLY
  const side = (pts, w, s, k = 0.004) => b.prism(pts, -w / 2, w / 2, s, { c: b.hi ? k : 0 })
  // 손잡이와 방아쇠
  side([[0.012, 0.02], [-0.03, 0.02], [-0.062, -0.082], [-0.02, -0.092]], 0.028, P)
  if (b.hi) { b.tube([[0.012, -0.002, 0], [0.03, -0.024, 0], [0.066, -0.022, 0], [0.075, 0.004, 0]], 0.0035, c, 12); b.box(0.034, 0.0, 0, 0.006, 0.03, 0.006, STEEL, { c: 0 }) }
  const mag = (x) => {
    const m = r.mag, sx = m === 'ak' || m === 'curve' ? 1 : 0.55, s = m === 'clear' ? [0x3a3833, 0.2, 0.05, 0, 0] : m === 'ak' ? [0x2b2420, 0.6, 0.05, 0, 0] : [0x2a2b2c, 0.6, 0.35, 0, 0], n = b.hi ? 5 : 2, rings = []
    for (let i = 0; i <= n; i += 1) { const t = i / n, y = 0.03 - t * 0.19, dx = t * t * 0.055 * sx + t * 0.012; rings.push([[x - 0.031 + dx, y - 0.004, -0.0125], [x + 0.031 + dx, y + 0.012 * t, -0.0125], [x + 0.031 + dx, y + 0.012 * t, 0.0125], [x - 0.031 + dx, y - 0.004, 0.0125]]) }
    b.loft(rings, s, { flat: true })
  }
  if (r.bull) { // 불펍: 몸통이 개머리판까지 이어진다
    side([[-r.st, 0.1], [-r.st, -0.03], [-r.st + 0.05, -0.045], [-0.12, -0.012], [-0.1, 0.03], [-0.1, 0.112], [-0.28, 0.115]], 0.052, P, 0.01); side([[-0.12, 0.022], [-0.12, 0.112], [0.1, 0.105], [0.1, 0.03]], 0.046, P, 0.008)
    side([[0.05, 0.03], [0.08, -0.04], [0.16, -0.035], [0.2, 0.03], [0.2, 0.1], [0.05, 0.1]], 0.05, P, 0.008)
    b.box(-r.st - 0.006, 0.035, 0, 0.014, 0.125, 0.045, S.rubber, { c: 0.004 }); mag(-0.17)
    b.box(-0.02, 0.118, 0, 0.32, 0.012, 0.022, c, { c: 0.002 })
  } else {
    side([[-0.06, 0.056], [-0.06, 0.098], [0.15, 0.098], [0.15, 0.045], [0.14, 0.04], [-0.05, 0.04]], 0.042, c) // 윗몸통과 아랫몸통
    side([[-0.055, 0.018], [-0.055, 0.056], [0.122, 0.056], [0.122, 0.018]], 0.034, c)
    side([[0.05, 0.03], [0.052, -0.028], [0.118, -0.02], [0.122, 0.03]], 0.034, c) // 탄창 물림
    mag(0.085)
    const x0 = 0.15, x1 = x0 + hg[0]
    side([[x0, A - hg[1] / 2], [x0, A + hg[1] / 2], [x1, A + hg[1] / 2 - 0.002], [x1, A - hg[1] / 2 + 0.008]], hg[2], r.rail ? c : P, 0.008)
    if (r.rail) { b.box((x1 - 0.06) / 2, 0.104, 0, x1 + 0.06, 0.012, 0.021, c, { c: 0.002 }); if (b.hi) for (let x = -0.05; x < x1 - 0.005; x += 0.0105) b.box(x, 0.1115, 0, 0.0055, 0.005, 0.021, GUN, { c: 0 }) }
    if (b.hi) for (const s of [-1, 1]) for (let i = 0; i < Math.floor(hg[0] / 0.042); i += 1) b.box(x0 + 0.03 + i * 0.042, A, s * hg[2] / 2, 0.026, 0.009, 0.002, S.black, { c: 0 })
    if (r.stock === 'm4') {
      b.cyl(-0.06 - (r.st - 0.13) / 2, A, 0, 0.0145, r.st - 0.1, 'x', GUN, { seg: 12 })
      side([[-r.st, A + 0.03], [-r.st, A - 0.095], [-r.st + 0.026, A - 0.095], [-r.st + 0.1, A - 0.03], [-r.st + 0.165, A - 0.022], [-r.st + 0.165, A + 0.024]], 0.034, P)
    } else if (r.stock === 'k2') side([[-0.06, A + 0.018], [-0.06, A - 0.035], [-0.12, A - 0.04], [-r.st, A - 0.1], [-r.st, A + 0.016]], 0.034, P)
    else for (const [p, w] of [[[[-0.06, A + 0.026], [-0.06, A - 0.0], [-r.st, A - 0.005], [-r.st, A + 0.026]], 0.036], [[[-r.st, A + 0.02], [-r.st, A - 0.09], [-r.st + 0.026, A - 0.09], [-r.st + 0.03, A + 0.02]], 0.036], [[[-0.06, A - 0.02], [-0.06, A - 0.045], [-r.st + 0.01, A - 0.09], [-r.st + 0.02, A - 0.066]], 0.026]]) side(p, w, P)
    b.box(-r.st - 0.005, A - 0.034, 0, 0.012, 0.125, 0.034, S.rubber, { c: 0.003 })
    if (b.hi) { b.box(0.045, 0.074, 0.021, 0.07, 0.022, 0.002, S.black, { c: 0 }); b.box(-0.04, 0.09, 0, 0.03, 0.008, 0.05, STEEL, { c: 0.002 }) }
  }
  // 총열·가스 조절부·소염기
  const f = r.bull ? 0.2 : 0.15 + hg[0]
  b.cyl((f + end) / 2, A, 0, 0.0085, end - f, 'x', STEEL, { seg: 10 })
  if (r.can) b.cyl(end + 0.05, A, 0, 0.019, 0.17, 'x', GUN, { seg: 14 }); else b.cyl(end - 0.022, A, 0, 0.0115, 0.044, 'x', GUN, { seg: 12 })
  if (r.front) { side([[f + 0.03, A], [f + 0.075, A], [f + 0.062, A + 0.058], [f + 0.046, A + 0.058]], 0.014, GUN); if (b.hi) b.cyl(f + 0.02, A + 0.02, 0, 0.005, 0.07, 'x', GUN, { seg: 8 }) }
  if (r.gas) { b.cyl(0.15 + hg[0] + 0.03, A + 0.026, 0, 0.009, 0.08, 'x', GUN, { seg: 8 }); side([[end - 0.09, A], [end - 0.05, A], [end - 0.06, A + 0.06], [end - 0.075, A + 0.06]], 0.014, GUN) }
  // 조준 장치
  const y = 0.112
  if (r.sight === 'dot') { b.box(0.03, y + 0.008, 0, 0.055, 0.014, 0.026, GUN, { c: 0.002 }); b.cyl(0.03, y + 0.034, 0, 0.0215, 0.07, 'x', GUN, { seg: 16 }); b.cyl(0.067, y + 0.034, 0, 0.0175, 0.003, 'x', GLASS, { seg: 14 }); b.cyl(-0.007, y + 0.034, 0, 0.0175, 0.003, 'x', GLASS, { seg: 14 }) }
  if (r.sight === 'scope') { b.box(0.03, y + 0.008, 0, 0.09, 0.016, 0.024, GUN, { c: 0.002 }); b.lathe([[-0.075, 0.0], [-0.075, 0.02], [-0.03, 0.019], [-0.02, 0.0145], [0.05, 0.0145], [0.075, 0.023], [0.115, 0.0235], [0.115, 0]].map(([x, q]) => [x + (x === 0.115 && q === 0 ? 1e-4 : 0) + 0.02, q]), GUN, { pos: [0, y + 0.038, 0], seg: 16 }); b.cyl(0.136, y + 0.038, 0, 0.02, 0.003, 'x', GLASS, { seg: 14 }); b.cyl(0.03, y + 0.058, 0, 0.009, 0.014, 'y', GUN, { seg: 10 }) }
  if (r.sight === 'carry') { side([[-0.055, 0.095], [-0.05, 0.142], [-0.005, 0.165], [0.02, 0.165], [0.0, 0.095]], 0.034, POLY); side([[-0.01, 0.142], [-0.01, 0.165], [0.17, 0.165], [0.17, 0.146]], 0.026, POLY); side([[0.15, 0.1], [0.15, 0.165], [0.18, 0.165], [0.2, 0.14], [0.2, 0.1]], 0.026, POLY); b.cyl(-0.03, 0.15, 0, 0.017, 0.05, 'x', GLASS, { seg: 12 }) }
  if (r.sight === 'iron') { side([[-0.055, 0.098], [-0.055, 0.128], [-0.01, 0.128], [0.0, 0.098]], 0.026, GUN); side([[0.02, 0.098], [0.02, 0.104], [0.14, 0.104], [0.14, 0.098]], 0.026, GUN) }
  if (r.grip) side([[0.3, A - 0.02], [0.33, A - 0.02], [0.325, A - 0.1], [0.3, A - 0.1]], 0.026, POLY)
  if (r.pod && b.hi) for (const s of [-1, 1]) b.cyl(0.36, A - 0.035, s * 0.016, 0.006, 0.17, 'x', GUN, { seg: 8 })
  if (b.hi && r.rail) b.box(0.32, A + 0.01, hg[2] / 2 + 0.014, 0.075, 0.022, 0.024, GUN, { c: 0.004 }) // 표적 지시기
  return end + (r.can ? 0.13 : 0)
}
/** 분대 기관총: 탄띠와 양각대 */
function machine(b) {
  const A = 0.07, side = (p, w, s) => b.prism(p, -w / 2, w / 2, s, { c: b.hi ? 0.004 : 0 })
  side([[0.012, 0.02], [-0.03, 0.02], [-0.062, -0.082], [-0.02, -0.092]], 0.03, POLY)
  side([[-0.08, 0.02], [-0.08, 0.11], [0.24, 0.115], [0.24, 0.01], [0.04, 0.0]], 0.058, GUN)
  side([[-0.36, 0.1], [-0.36, -0.03], [-0.3, -0.03], [-0.08, 0.03], [-0.08, 0.1]], 0.04, POLY); b.box(-0.366, 0.035, 0, 0.012, 0.13, 0.04, S.rubber, { c: 0.003 })
  b.cyl(0.46, A, 0, 0.012, 0.5, 'x', STEEL, { seg: 12 }); b.cyl(0.7, A, 0, 0.016, 0.06, 'x', GUN, { seg: 12 }); b.cyl(0.38, A - 0.028, 0, 0.012, 0.3, 'x', GUN, { seg: 10 }); side([[0.24, A - 0.05], [0.24, A + 0.03], [0.4, A + 0.026], [0.4, A - 0.045]], 0.05, POLY)
  b.box(0.12, -0.055, -0.03, 0.13, 0.12, 0.09, WEB, { c: 0.012 }) // 탄통 주머니
  if (b.hi) { for (let i = 0; i < 7; i += 1) b.cyl(0.12, -0.0 + i * 0.013, -0.05 + i * 0.004, 0.0045, 0.05, 'x', [0xa07a35, 0.35, 0.8, 0, 0], { seg: 6 }); b.tube([[0.1, 0.13, 0], [0.12, 0.165, 0], [0.22, 0.165, 0], [0.25, 0.12, 0]], 0.007, GUN) }
  b.box(0.0, 0.135, 0, 0.1, 0.04, 0.036, GUN, { c: 0.006 })
  for (const s of [-1, 1]) b.cyl(0.52, A - 0.13, s * 0.05, 0.006, 0.25, 'y', GUN, { seg: 6, rot: [s * -0.4, 0, 0] })
  return 0.73
}
/** 어깨에 메는 대전차미사일(재블린·01식·훙젠-12 꼴): 굵은 발사관, 양 끝 마개, 조준 장치 */
function launcher(b) {
  const y = 0.12
  b.cyl(0.05, y, 0, 0.071, 1.0, 'x', TUBE, { seg: 22 }); for (const x of [-0.5, 0.6]) b.cyl(x, y, 0, 0.098, 0.09, 'x', [0x26281f, 0.9, 0, 0, 0], { seg: 22 })
  b.box(0.12, y - 0.02, -0.16, 0.3, 0.19, 0.15, TUBE, { c: 0.02 }); b.cyl(0.29, y + 0.0, -0.17, 0.05, 0.05, 'x', GLASS, { seg: 16 }); b.cyl(-0.07, y + 0.0, -0.16, 0.03, 0.09, 'x', S.rubber, { seg: 12 })
  b.box(0.16, y - 0.16, -0.16, 0.04, 0.11, 0.035, POLY, { c: 0.008 }); b.tube([[-0.3, y - 0.07, 0], [-0.1, y - 0.18, 0.03], [0.2, y - 0.16, 0.03], [0.35, y - 0.07, 0]], 0.012, WEB)
  return 0.65
}
/** 세 발 받침대 위 대전차미사일 */
export function tripod(b) {
  for (const [x, z] of [[0.55, 0], [-0.42, 0.42], [-0.42, -0.42]]) { b.tube([[0, 0.34, 0], [x * 0.6, 0.22, z * 0.6], [x, 0.02, z]], 0.018, S.dark, 8); b.box(x, 0.012, z, 0.09, 0.02, 0.07, S.dark, { c: 0.004 }) }
  b.cyl(0, 0.38, 0, 0.055, 0.12, 'y', TUBE, { seg: 16 }); b.box(0.02, 0.5, -0.03, 0.3, 0.14, 0.12, TUBE, { c: 0.02 }); b.cyl(0.18, 0.51, -0.06, 0.04, 0.04, 'x', GLASS, { seg: 14 }); b.cyl(-0.18, 0.53, -0.06, 0.026, 0.1, 'x', S.rubber, { seg: 10 })
  b.cyl(0.05, 0.66, 0.02, 0.078, 1.18, 'x', TUBE, { seg: 22 }); for (const x of [-0.5, 0.0, 0.6]) b.cyl(x, 0.66, 0.02, 0.088, 0.05, 'x', S.dark, { seg: 22 })
  b.cyl(0.645, 0.66, 0.02, 0.07, 0.006, 'x', [0x6e6a4c, 0.8, 0, 0, 0], { seg: 18 }); b.box(-0.05, 0.36, 0.12, 0.05, 0.03, 0.12, S.dark, { c: 0.004 })
}

// ---- 자세 ---- hip 골반 중심, up 등뼈 방향, look 머리 앞 방향, gun [손잡이 위치, yaw, pitch, roll], L/R 발목과 발끝 방향, 무릎 힌트
const run = (f) => { const a = f * Math.PI * 2, leg = (p, z) => ({ a: [0.36 * Math.cos(p) - 0.04, 0.095 + 0.24 * Math.max(0, -Math.sin(p)) ** 1.2, z], k: [1, 0.15, z > 0 ? 0.1 : -0.1], t: [1, Math.sin(p) < 0 ? -0.55 : 0.05, 0] }); return { hip: [0, 0.9 + 0.028 * Math.cos(a * 2), 0], up: [0.2, 1, 0], look: [1, -0.05, 0], gun: [[0.2, 1.1, 0.13], 0.42, -0.42], R: leg(a, 0.1), L: leg(a + Math.PI, -0.1), sway: Math.sin(a) * 0.05 } }
export const POSES = {
  stand: { hip: [-0.04, 0.93, 0], up: [0.13, 1, 0.02], look: [1, -0.03, 0], gun: [[0.3, 1.385, 0.105], 0, 0.0], R: { a: [-0.24, 0.095, 0.17], k: [1, 0, 0.25], t: [1, 0, 0.45] }, L: { a: [0.2, 0.095, -0.13], k: [1, 0, -0.1], t: [1, 0, 0] } },
  ready: { hip: [0, 0.94, 0], up: [0.05, 1, 0], look: [1, 0, -0.25], gun: [[0.2, 1.1, 0.13], 0.5, -0.6], R: { a: [-0.08, 0.095, 0.17], k: [1, 0, 0.2], t: [1, 0, 0.35] }, L: { a: [0.1, 0.095, -0.15], k: [1, 0, -0.1], t: [1, 0, -0.15] } },
  kneel: { hip: [-0.12, 0.53, 0.02], up: [0.16, 1, 0.02], look: [1, -0.02, 0], gun: [[0.25, 0.985, 0.115], 0, 0.0], R: { a: [-0.44, 0.1, 0.13], k: [0.6, -1, 0.2], t: [0.25, -1, 0], knee: [-0.02, 0.075, 0.17] }, L: { a: [0.3, 0.095, -0.12], k: [1, 1, -0.1], t: [1, 0, 0] } },
  prone: { hip: [-0.78, 0.15, 0], up: [1, 0.27, 0.0], look: [1, 0.02, 0], gun: [[-0.0, 0.28, 0.115], 0, 0.02], R: { a: [-1.56, 0.1, 0.3], k: [0, -0.2, 1], t: [-0.6, -0.4, 0.7] }, L: { a: [-1.6, 0.1, -0.24], k: [0, -0.2, -1], t: [-0.7, -0.4, -0.6] }, flat: true },
  gunner: { base: 'prone', arm: 'machine' },
  rocket: { base: 'kneel', arm: 'launcher', gun: [[0.1, 0.99, 0.2], 0, 0.06] },
  tow: { base: 'kneel', arm: 'tripod' },
  run0: run(0), run1: run(1 / 6), run2: run(2 / 6), run3: run(3 / 6), run4: run(4 / 6), run5: run(5 / 6),
  mg0: { base: 'run0', arm: 'machine' }, mg1: { base: 'run1', arm: 'machine' }, mg2: { base: 'run2', arm: 'machine' }, mg3: { base: 'run3', arm: 'machine' }, mg4: { base: 'run4', arm: 'machine' }, mg5: { base: 'run5', arm: 'machine' },
}

/** 병사 한 명. 반환 { geo, muzzle } */
export function soldier(b, kit, name) {
  let p = POSES[name]; if (p.base) p = { ...POSES[p.base], ...p }
  const boot = [kit.boot, 0.85, 0, 0, 0], vest = [kit.vest, 0.95, 0, 1, 0], hi = b.hi, spine = v3(p.up).normalize(), F = p.flat ? [0, -1, 0] : [1, 0, 0]
  const T = frame(p.hip, p.up, F), at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(T).toArray(), pack = kit.pack ?? 1
  if (p.sway) T.multiply(new THREE.Matrix4().makeRotationY(p.sway))
  // 다리와 군화
  for (const [q, s] of [[p.R, 1], [p.L, -1]]) {
    const h = at(0, 0.0, s * 0.092), k = q.knee ?? bend(h, q.a, 0.43, 0.42, q.k), m = (a, c, t) => a.map((e, i) => e + (c[i] - e) * t)
    limb(b, [h, m(h, k, 0.5), k, m(k, q.a, 0.45), m(k, q.a, 0.82)], [0.104, 0.096, 0.076, 0.073, 0.069], CLOTH)
    const kd = v3(k).sub(v3(m(h, q.a, 0.5))); if (kd.lengthSq() < 1e-4) kd.set(1, 0, 0); kd.normalize()
    if (hi) on(b, frame(k, v3(h).sub(v3(q.a)).toArray(), kd.toArray()), (t) => { t.sphere(0.052, 0, 0, 0.058, WEB, { scale: [0.55, 1.15, 0.95], seg: 14 }); t.box(-0.01, 0.055, 0, 0.135, 0.016, 0.142, WEB, { c: 0.004 }) })
    on(b, frame(q.a, v3(k).sub(v3(q.a)).toArray(), q.t), (t) => { t.cyl(0, 0.07, 0, 0.055, 0.19, 'y', boot, { seg: 14, r2: 0.058 }) })
    const toe = v3(q.t).normalize(), up = Math.abs(toe.y) > 0.8 ? [-1, 0, 0] : [0, 1, 0]
    on(b, frame(q.a, up, q.t), (t) => { // 발
      torso(t, [[-0.095, 0.142, 0.05, 0.055], [-0.07, 0.146, 0.053, 0.055], [-0.045, 0.138, 0.05, 0.05], [-0.01, 0.098, 0.047, 0.015], [0.03, 0.062, 0.047, -0.003]], boot, hi ? 18 : 8, 2.6)
      t.box(0.052, -0.09, 0, 0.29, 0.02, 0.104, S.rubber, { c: 0.008 }); if (hi) for (let i = 0; i < 4; i += 1) t.box(0.105 - i * 0.022, -0.028 + i * 0.018, 0, 0.012, 0.008, 0.05, WEB, { c: 0.002, rot: [0, 0, -0.7] })
    })
    if (hi && s > 0) on(b, frame(m(h, k, 0.45), v3(h).sub(v3(k)).toArray(), F), (t) => { t.box(0, 0, 0.1, 0.13, 0.17, 0.04, vest, { c: 0.012 }); t.box(0.0, 0.06, 0.125, 0.12, 0.03, 0.012, WEB, { c: 0.004 }) })
  }
  // 몸통, 방탄조끼, 주머니, 배낭
  on(b, T, (t) => {
    torso(t, [[-0.09, 0.1, 0.13], [-0.03, 0.125, 0.172], [0.06, 0.118, 0.165], [0.16, 0.112, 0.155], [0.3, 0.122, 0.178, 0.004], [0.42, 0.115, 0.192, 0.0], [0.49, 0.092, 0.165, -0.008], [0.54, 0.06, 0.085, -0.006], [0.58, 0.052, 0.058, 0]], CLOTH)
    torso(t, [[0.12, 0.128, 0.176], [0.16, 0.146, 0.188], [0.3, 0.156, 0.198, 0.004], [0.4, 0.148, 0.172, 0.004], [0.475, 0.118, 0.135, 0], [0.505, 0.09, 0.115, -0.004]], vest, hi ? 24 : 9, 3.2)
    t.box(0.0, 0.03, 0, 0.27, 0.05, 0.365, WEB, { c: 0.02 })
    for (const z of [-0.088, 0, 0.088]) { t.box(0.172, 0.215, z, 0.04, 0.15, 0.078, vest, { c: 0.01 }); if (hi) { t.box(0.194, 0.262, z, 0.008, 0.055, 0.07, WEB, { c: 0.002 }); t.box(0.176, 0.297, z, 0.024, 0.022, 0.06, S.dark, { c: 0.003 }) } }
    if (hi) {
      for (let i = 0; i < 3; i += 1) t.box(0.158, 0.335 + i * 0.034, 0, 0.008, 0.014, 0.21, WEB, { c: 0.002 })
      t.box(0.165, 0.375, -0.055, 0.012, 0.04, 0.085, vest, { c: 0.003 })
      for (const z of [-1, 1]) { t.box(0.03, 0.04, z * 0.2, 0.12, 0.13, 0.06, vest, { c: 0.014 }); t.box(-0.01, 0.485, z * 0.1, 0.2, 0.022, 0.056, vest, { c: 0.006 }); t.box(0.0, 0.24, z * 0.192, 0.14, 0.15, 0.026, vest, { c: 0.008 }) }
      t.box(0.13, 0.4, 0.11, 0.045, 0.12, 0.05, S.dark, { c: 0.006 }); t.tube([[0.13, 0.46, 0.12], [0.1, 0.56, 0.14], [0.02, 0.68, 0.15]], 0.004, S.black, 10) // 무전기
    }
    t.box(-0.225 * (0.5 + pack * 0.5), 0.29, 0, 0.17 * pack, 0.4 * pack, 0.3, CLOTH2, { c: 0.05 })
    if (hi) { t.box(-0.32 * (0.5 + pack * 0.5), 0.22, 0, 0.05, 0.2, 0.22, CLOTH2, { c: 0.02 }); for (const z of [-0.08, 0.08]) t.box(-0.228 * (0.5 + pack * 0.5), 0.29, z, 0.182 * pack + 0.01, 0.408 * pack, 0.022, WEB, { c: 0.004 }); t.cyl(-0.23, 0.53 * (0.6 + pack * 0.4), 0, 0.055, 0.32, 'z', TUBE, { seg: 14 }) }
  })
  // 머리: 조준할 때는 볼을 개머리판에 붙인다
  const aim = name === 'stand' || name === 'kneel' || p.flat, nk = at(0.0, 0.57, 0), look = v3(p.look).normalize(), hu = p.flat ? [-0.12, 1, 0] : aim ? [0.22, 1, 0.16] : [0.05, 1, 0]
  const hc = v3(nk).add(v3(p.flat ? [0.12, 0.135, 0.02] : aim ? [0.075, 0.115, 0.03] : [0.028, 0.13, 0])).toArray()
  limb(b, [at(0, 0.5, 0), v3(nk).lerp(v3(hc), 0.2).toArray(), v3(nk).lerp(v3(hc), 0.7).toArray()], [0.066, 0.06, 0.056], SKIN2)
  on(b, frame(hc, hu, look.toArray()), (t) => {
    // 얼굴: 이마에서 턱까지
    torso(t, [[-0.118, 0.03, 0.026, 0.062], [-0.108, 0.05, 0.042, 0.045], [-0.08, 0.075, 0.058, 0.024], [-0.045, 0.09, 0.068, 0.008], [0.0, 0.096, 0.074, 0.0], [0.05, 0.096, 0.075, -0.004], [0.09, 0.08, 0.064, -0.006]], SKIN, hi ? 22 : 9, 2.3)
    if (hi) {
      t.poly([[0.088, 0.012, -0.007], [0.088, 0.012, 0.007], [0.116, -0.034, -0.012], [0.116, -0.034, 0.012], [0.09, -0.044, -0.015], [0.09, -0.044, 0.015]], SKIN, { c: 0.004 })
      t.box(0.09, -0.071, 0, 0.012, 0.009, 0.04, SKIN2, { c: 0.003 }); for (const z of [-1, 1]) t.sphere(0.0, -0.015, z * 0.076, 0.024, SKIN2, { scale: [0.8, 1.2, 0.35], seg: 10 })
      t.tube([[0.02, 0.03, 0.083], [0.035, -0.06, 0.07], [0.055, -0.118, 0.02], [0.055, -0.118, -0.02], [0.035, -0.06, -0.07], [0.02, 0.03, -0.083]], 0.006, WEB, 24)
    }
    // 보안경
    torso(t, [[-0.006, 0.096, 0.074, 0.004], [0.004, 0.103, 0.078, 0.004], [0.022, 0.103, 0.078, 0.003], [0.032, 0.097, 0.075, 0.002]], [0x3a2f26, 0.1, 0.25, 0, 0], hi ? 22 : 8, 2.4)
    // 방탄모: 앞 챙과 귀를 덮는 옆면
    const k = hi ? 26 : 10, n = hi ? 9 : 3, net = kit.helmet === 'net', rings = []
    for (let i = 0; i <= n; i += 1) { const a = i / n * Math.PI / 2; rings.push(Array.from({ length: k }, (_, j) => { const u = j / k * Math.PI * 2, c = Math.cos(u), s = Math.sin(u), low = c > 0.45 ? 0.048 : 0.0 - 0.018 * (1 - Math.abs(c)), g = net ? 1.05 + 0.05 * Math.sin(u * 5 + i) : 1, fl = i === 0 ? 1.05 : 1; return [-0.004 + c * Math.cos(a) * 0.128 * g * fl, low * (1 - i / n) + (net ? 0.15 : 0.137) * Math.sin(a), s * Math.cos(a) * 0.112 * g * fl] })) }
    t.loft(rings, net ? [0xb9b48e, 0.98, 0, 0.6, 0] : CLOTH2, { caps: false })
    if (kit.nvg) for (const z of hi ? [-0.032, 0.032] : [0]) { t.cyl(0.165, 0.112, z, 0.021, 0.085, 'x', S.black, { seg: 12 }); t.box(0.128, 0.115, z, 0.03, 0.03, 0.02, S.dark, { c: 0.004 }) } // 이마 위로 올린 야간투시경
    if (hi) { t.box(0.118, 0.085, 0, 0.022, 0.036, 0.032, S.dark, { c: 0.004 }); for (const z of [-1, 1]) t.box(0.0, 0.034, z * 0.115, 0.09, 0.022, 0.014, S.dark, { c: 0.004 }); t.torus(-0.002, 0.052, 0, 0.122, 0.0045, 'y', WEB) }
  })
  // 무기와 팔
  const arm = p.arm, G = aimed(...p.gun); let end = 0.6, right = [-0.022, -0.035, 0.0], left = [0.27, 0.035, -0.004]
  if (arm === 'tripod') { on(b, new THREE.Matrix4().makeTranslation(0.62, 0, 0.0), tripod); G.identity().setPosition(0.62, 0, 0); end = 0.7; right = [-0.18, 0.44, 0.13]; left = [-0.2, 0.48, -0.12] } else if (arm === 'launcher') { on(b, G, (t) => { end = launcher(t) }); right = [0.0, 0.02, 0.03]; left = [0.16, -0.05, -0.17] } else on(b, G, (t) => { end = arm === 'machine' ? machine(t) : rifle(t, kit.gun) })
  if (arm === 'machine') left = [0.3, 0.02, -0.01]; else if (!arm && kit.gun === 'x95') left = [0.14, 0.0, -0.004]
  for (const [s, h] of [[1, right], [-1, left]]) {
    const sh = at(-0.004, 0.455, s * 0.192), hand = v3(h).applyMatrix4(G).toArray(), e = bend(sh, hand, 0.29, 0.27, p.flat ? [0, -1, s * 0.6] : [-0.25, -1, s * (aim ? 0.75 : 0.45)]), m = (a, c, t) => a.map((q, i) => q + (c[i] - q) * t)
    b.sphere(...sh, 0.074, CLOTH, { seg: 14 })
    limb(b, [sh, m(sh, e, 0.5), e, m(e, hand, 0.5), m(e, hand, 0.84)], [0.07, 0.06, 0.052, 0.05, 0.039], CLOTH)
    if (hi) on(b, frame(m(sh, e, 0.42), v3(sh).sub(v3(e)).toArray(), F), (t) => t.box(0, 0, s * 0.058, 0.075, 0.075, 0.012, vest, { c: 0.003 }))
    on(b, frame(hand, v3(e).sub(v3(hand)).toArray(), [1, 0, 0]), (t) => { t.sphere(0, 0.022, 0, 0.044, GLOVE, { scale: [0.95, 1.25, 0.72], seg: 12 }); if (hi) for (let i = 0; i < 4; i += 1) t.tube([[0.03 - i * 0.019, -0.012, s * 0.012], [0.03 - i * 0.019, -0.038, 0], [0.028 - i * 0.019, -0.026, -s * 0.024]], 0.0095, GLOVE, 8) })
  }
  return new THREE.Vector3(end, arm === 'launcher' ? 0.12 : arm === 'tripod' ? 0.66 : 0.07, 0).applyMatrix4(G).toArray()
}

const cache = new Map()
/** 자세 하나의 형상 */
export function troopGeo(id, pose, hi) {
  const key = `${id}:${pose}:${hi}`
  if (!cache.has(key)) { const b = new Bag(hi), m = soldier(b, UNITS[id].kit, pose); const geo = b.build(); geo.computeBoundingBox(); cache.set(key, { geo, muzzle: m }) }
  return cache.get(key)
}
/** 무기고·작은 그림용 분대: 앞줄 한 명 가까이, 뒤로 저마다 다른 자세 */
export function squadModel(id) {
  return (hi) => {
    const b = new Bag(hi), kit = UNITS[id].kit
    const men = [['stand', 0.25, 0, 0], ['ready', -0.75, -1.25, 0.5], ['kneel', 0.35, 1.25, -0.12], ['run1', -1.5, 1.0, 0.1], ['gunner', 1.0, -1.35, 0], [kit.at === 'tripod' ? 'tow' : 'rocket', 0.0, 2.4, -0.05]]
    for (const [p, x, z, r] of hi ? men : men.slice(0, 3)) on(b, new THREE.Matrix4().makeRotationY(r).setPosition(x, 0, z), (t) => soldier(t, kit, p))
    return { hull: b.build(), stand: 0 }
  }
}

// ---- 전장 ----
const RUN = ['run0', 'run1', 'run2', 'run3', 'run4', 'run5'], MAX = 420
/** 살아 있는 모든 보병을 자세별로 모아 그린다 */
export class TroopField {
  constructor(scene, matOf, hi) { this.scene = scene; this.matOf = matOf; this.hi = hi; this.sets = new Map(); this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ' }

  set(type, pose, near) {
    const k = `${type}:${pose}:${near}`
    if (!this.sets.has(k)) { const m = new THREE.InstancedMesh(troopGeo(type, pose, near).geo, this.matOf(type), MAX); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; this.scene.add(m); this.sets.set(k, m) }
    return this.sets.get(k)
  }

  begin(now) { this.now = now; for (const m of this.sets.values()) m.count = 0 }
  /** 분대 하나: 병사마다 제자리로 걸어가고, 멈추면 엎드리거나 무릎을 꿇고 쏜다 */
  place(v, x, z, h, dt, map, scale, cam, foe) {
    const u = v.u, n = Math.max(1, Math.ceil(u.d.men * u.hp / u.max)), men = v.men ??= []
    while (men.length < u.d.men) { const i = men.length, a = i * 2.399 + u.id, r = 2 + 2.35 * Math.sqrt(i + 0.4) * 1.5; men.push({ ox: Math.cos(a) * r, oz: Math.sin(a) * r * 1.15, x: x + Math.cos(a) * 3, z: z + Math.sin(a) * 3, h, d: Math.random(), v: 0, turn: Math.random(), job: i === 1 ? 'mg' : i === 2 ? 'at' : i === 3 ? 'sam' : 'rifle' }) }
    v.alive = n
    const c = Math.cos(h), s = Math.sin(h), aim = u.aim && foe, hurt = this.now - u.hit < 6, face = aim ? Math.atan2(foe.z - z, foe.x - x) : h
    for (let i = 0; i < n; i += 1) {
      const m = men[i], gx = x + m.ox * c - m.oz * s, gz = z + m.ox * s + m.oz * c, dx = gx - m.x, dz = gz - m.z, d = Math.hypot(dx, dz)
      if (d > 45) { m.x = gx; m.z = gz }
      const go = m.v > 0.4 ? d > 0.5 : d > 2.2, want = go ? Math.min(u.d.speed * 1.5, 2.5 + d * 1.5) : 0
      m.v += (want - m.v) * Math.min(1, dt * 6)
      if (d > 0.01 && m.v > 0.1) { const k = Math.min(d, m.v * dt); m.x += dx / d * k; m.z += dz / d * k; m.d += k / (scale * 1.55) }
      const run = m.v > 0.8, th = run ? Math.atan2(dz, dx) : face + (aim ? 0 : (m.turn - 0.5) * 2.6)
      let q = th - m.h; q = Math.atan2(Math.sin(q), Math.cos(q)); m.h += q * Math.min(1, dt * 7)
      const kneeler = m.turn < 0.55, rest = u.deploy < 2.5 ? 'ready' : kneeler ? 'kneel' : 'ready', f = Math.floor(m.d * 6) % 6
      m.pose = run ? (m.job === 'mg' ? `mg${f}` : RUN[f]) : aim || hurt ? (m.job === 'mg' ? 'gunner' : m.job === 'at' ? (u.d.kit.at === 'tripod' ? 'tow' : 'rocket') : m.turn < 0.3 ? 'stand' : m.turn < 0.7 ? 'kneel' : 'prone') : m.job === 'mg' ? 'gunner' : rest
      m.y = Math.max(map.height(m.x, m.z), map.sea ? -0.9 : -99)
      const near = this.hi && Math.hypot(cam.x - m.x, cam.y - m.y, cam.z - m.z) < 75, set = this.set(u.type, m.pose, near)
      if (set.count >= MAX) continue
      const o = this.o; o.position.set(m.x, m.y, m.z); o.rotation.set(0, -m.h, 0); o.scale.setScalar(scale)
      if (m.pose === 'prone' || m.pose === 'gunner') { const g = 1.6; o.rotation.z = Math.atan2(map.height(m.x + Math.cos(m.h) * g, m.z + Math.sin(m.h) * g) - map.height(m.x - Math.cos(m.h) * g, m.z - Math.sin(m.h) * g), 2 * g) }
      o.updateMatrix(); set.setMatrixAt(set.count++, o.matrix)
    }
  }

  end() { for (const m of this.sets.values()) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = true } }

  /** w: 0 소총 1 기관총 2 대전차 3 대공. 쏘는 병사의 총구 */
  muzzle(v, w, n, scale) {
    const men = v.men; if (!men) return null
    const live = men.slice(0, v.alive), m = live.find((q) => q.job === ['', 'mg', 'at', 'sam'][w]) ?? live[(n * 5 + v.u.id) % live.length], g = troopGeo(v.u.type, m.pose ?? 'stand', false).muzzle
    const c = Math.cos(m.h), s = Math.sin(m.h), k = scale
    return { p: new THREE.Vector3(m.x + (g[0] * c - g[2] * s) * k, m.y + g[1] * k, m.z + (g[0] * s + g[2] * c) * k), d: new THREE.Vector3(c, w === 3 ? 0.7 : 0.03, s).normalize() }
  }

  dispose() { for (const m of this.sets.values()) { this.scene.remove(m); m.dispose() } this.sets.clear() }
}
