// 수송헬기 3종: CH-47F 치누크, UH-60 블랙호크, KUH-1 수리온. 겉모습은 공개 사진과 공개 제원(길이·높이·회전날개 지름)만 보고 직접 만들었다.
// 본체의 air.js와 같은 꼴({ hull, rotors, marks, stand … })을 돌려주므로 AIR 목록에 그대로 넣을 수 있다. 기수 +x, 위 +y, 오른쪽 +z(m).
import { HELI_CAMO } from './heli-camo.js'
import * as THREE from 'three'
import { Bag, S, both, paintMaterial } from '../kit.js'
import { markGeometry, markMaterial } from '../insignia.js'

const lerp = (a, b, t) => a + (b - a) * t
export const PANE = [0x151d22, 0.05, 0.5, 0, 0], RIM = [0x24272a, 0.6, 0.2, 0, 0], BLADE = [0x202224, 0.62, 0.1, 0, 0]
export { HELI_CAMO }

/** 단면 목록 [d, 반폭, 위, 폭이 가장 넓은 높이, 아래, 위 지수, 아래 지수, z] → 단면을 돌려주는 함수 */
export function hullOf(L, st) {
  const at = (d) => {
    let i = 0; while (i < st.length - 2 && d > st[i + 1][0]) i += 1
    const a = st[i], b = st[i + 1], h = b[0] - a[0], t = Math.max(0, Math.min(1, (d - a[0]) / h)), v = (r, k) => r[k] ?? (k > 6 ? 0 : 2.2)
    const o = []
    for (let k = 1; k < 8; k += 1) {
      const sl = (m) => { if (m <= 0 || m >= st.length - 1) return 0; const l = (v(st[m], k) - v(st[m - 1], k)) / (st[m][0] - st[m - 1][0]), r = (v(st[m + 1], k) - v(st[m], k)) / (st[m + 1][0] - st[m][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r) }
      const m0 = i === 0 ? (v(b, k) - v(a, k)) / h * (st[0][0] === 0 ? 2.6 : 1.4) : sl(i), m1 = sl(i + 1), t2 = t * t, t3 = t2 * t
      o[k] = (2 * t3 - 3 * t2 + 1) * v(a, k) + (t3 - 2 * t2 + t) * m0 * h + (3 * t2 - 2 * t3) * v(b, k) + (t3 - t2) * m1 * h
    }
    return { w: Math.max(0.03, o[1]), t: o[2], c: o[3], b: o[4], nt: o[5], nb: o[6], z: o[7] }
  }
  const point = (d, a) => { const s = at(d), c = Math.cos(a), n = Math.sin(a), e = n >= 0 ? s.nt : s.nb, f = (v) => Math.sign(v) * Math.abs(v) ** (2 / e); return [L / 2 - d, s.c + f(n) * (n >= 0 ? s.t - s.c : s.c - s.b), s.z + f(c) * s.w] }
  /** 옆면에서 높이 y인 곳의 바깥 z */
  const side = (d, y) => { const s = at(d), u = Math.min(1, Math.abs(y - s.c) / (y >= s.c ? s.t - s.c : s.c - s.b)); return s.w * (1 - u ** (y >= s.c ? s.nt : s.nb)) ** (1 / (y >= s.c ? s.nt : s.nb)) }
  /** 윗면에서 옆 z인 곳의 높이 */
  const top = (d, z) => { const s = at(d); return s.c + (s.t - s.c) * (1 - Math.min(1, Math.abs(z) / s.w) ** s.nt) ** (1 / s.nt) }
  return { L, at, point, side, top, st }
}
export function skin(b, H, d0, d1, surf, n = 36, m = 48, caps = true) { const N = b.hi ? n : 14, K = b.hi ? m : 16, R = []; for (let i = 0; i <= N; i += 1) { const d = lerp(d0, d1, (i / N) ** (d0 < 0.02 ? 1.45 : 1)), r = []; for (let j = 0; j < K; j += 1) r.push(H.point(d, j / K * Math.PI * 2)); R.push(r) } b.loft(R, surf, { caps }) }
/** 동체 표면에 붙는 네모 판. q: 네 점 [d, y](옆면) 또는 [d, z](윗면), 표면에서 off만큼 띄운다 */
function patch(b, H, L, q, surf, { s = 1, up = false, off = 0.012, n = 6, m = 5, round = 0.12 } = {}) {
  if (!b.hi) { n = 2; m = 2 }
  const at = (u, v) => { const r = (1 - round * (1 - (2 * u - 1) ** 2 < 0.4 ? 1 : 1)), k = (i) => lerp(lerp(q[0][i], q[1][i], u), lerp(q[3][i], q[2][i], u), v); void r; const d = k(0), y = k(1); return up ? [L / 2 - d, H.top(d, y) + off, y * s] : [L / 2 - d, y, s * (H.side(d, y) + off)] }
  const P = [], C = (i, j) => { let u = i / n, v = j / m; const cu = Math.min(u, 1 - u), cv = Math.min(v, 1 - v); if (cu < round && cv < round) { const k = round; const du = k - cu, dv = k - cv, l = Math.hypot(du, dv); if (l > k) { const g = k / l; const nu = k - du * g, nv = k - dv * g; u = u < 0.5 ? nu : 1 - nu; v = v < 0.5 ? nv : 1 - nv } } return at(u, v) }
  for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) { const a = C(i, j), e = C(i + 1, j), c = C(i + 1, j + 1), d = C(i, j + 1); P.push(...a, ...e, ...c, ...a, ...c, ...d) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals()
  // 바깥을 보게 뒤집기
  const N = g.attributes.normal, want = up ? 1 : s; let sum = 0; for (let i = 0; i < N.count; i += 1) sum += up ? N.getY(i) : N.getZ(i)
  if (sum * want < 0) { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k += 1) { const t = p.array[(i + 1) * 3 + k]; p.array[(i + 1) * 3 + k] = p.array[(i + 2) * 3 + k]; p.array[(i + 2) * 3 + k] = t } g.computeVertexNormals() }
  b.push(g, surf)
}
const grow = (q, e) => { const c = [0, 1].map((k) => q.reduce((a, p) => a + p[k], 0) / 4); return q.map((p) => p.map((v, k) => v + Math.sign(v - c[k]) * e)) }
export const pane = (b, H, L, q, o = {}) => { patch(b, H, L, grow(q, 0.045), RIM, { ...o, off: (o.off ?? 0.012) - 0.006 }); patch(b, H, L, q, PANE, o) }
/** 앞유리 한 장. q 네 점 [d, u]: u 0 등 가운데, 1 가장 넓은 옆, 2 배 가운데. 유리는 평평한 쪽으로 당기고 둘레에 도톰한 틀을 두른다 */
export function glazing(b, H, q, { s = 1, flat = 0.75, rim = S.skin, w = 0.017, off = 0.012, surf = PANE, round = 0.14 } = {}) {
  { const m = [0, 1].map((k) => q.reduce((t, p) => t + p[k], 0) / 4); q = q.map((p) => [m[0] + (p[0] - m[0]) * 0.86, m[1] + (p[1] - m[1]) * 0.9]) } // 유리 크기를 실제 비율로
  const n = b.hi ? 8 : 2, pt = (d, u) => { const g = u < 0 ? -1 : 1; u *= g; const c = H.at(d), up = u <= 1, k = Math.max(0, up ? u : 2 - u), a = Math.acos(Math.min(1, k ** ((up ? c.nt : c.nb) / 2))) * (up ? 1 : -1), p = H.point(d, a); return new THREE.Vector3(p[0], p[1], p[2] * s * g) }
  const uv = (u, v) => { const cu = Math.min(u, 1 - u), cv = Math.min(v, 1 - v); if (cu < round && cv < round) { const du = round - cu, dv = round - cv, l = Math.hypot(du, dv); if (l > round) { const g = round / l; u = u < 0.5 ? round - du * g : 1 - round + du * g; v = v < 0.5 ? round - dv * g : 1 - round + dv * g } } return [lerp(lerp(q[0][0], q[1][0], u), lerp(q[3][0], q[2][0], u), v), lerp(lerp(q[0][1], q[1][1], u), lerp(q[3][1], q[2][1], u), v)] }
  const G = []; for (let i = 0; i <= n; i += 1) { const r = []; for (let j = 0; j <= n; j += 1) r.push(pt(...uv(i / n, j / n))); G.push(r) }
  const ce = new THREE.Vector3(); let m = 0; for (const r of G) for (const p of r) { ce.add(p); m += 1 } ce.multiplyScalar(1 / m)
  const no = G[n][n].clone().sub(G[0][0]).cross(G[0][n].clone().sub(G[n][0])).normalize(); if (no.dot(ce.clone().sub(new THREE.Vector3(ce.x - 1.2, H.at(q[0][0]).c - 0.1, 0))) < 0) no.negate()
  let top = -9; for (const r of G) for (const p of r) top = Math.max(top, p.clone().sub(ce).dot(no))
  const E = []; if (!flat) for (const r of G) for (const p of r) { const c = H.at(H.L / 2 - p.x).c, l = Math.hypot(p.y - c, p.z) || 1; p.x += off; p.y += (p.y - c) / l * off; p.z += p.z / l * off }
  else for (const r of G) for (const p of r) p.addScaledVector(no, (top - p.clone().sub(ce).dot(no)) * flat + off)
  const P = [], add = (A, a, c, d) => { const k = c.clone().sub(a).cross(d.clone().sub(a)).dot(no) >= 0; for (const v of k ? [a, c, d] : [a, d, c]) A.push(v.x, v.y, v.z) }
  for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) { add(P, G[i][j], G[i + 1][j], G[i + 1][j + 1]); add(P, G[i][j], G[i + 1][j + 1], G[i][j + 1]) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); b.push(g, surf)
  for (let i = 0; i <= n; i += 1) E.push(G[i][0]); for (let j = 1; j <= n; j += 1) E.push(G[n][j]); for (let i = n - 1; i >= 0; i -= 1) E.push(G[i][n]); for (let j = n - 1; j > 0; j -= 1) E.push(G[0][j]); E.push(G[0][0])
  b.tube(E.map((p) => [p.x, p.y, p.z]), w, rim, b.hi ? 48 : 8)
}
const wiper = (b, p, q) => { if (b.hi) b.tube([p, p.map((v, i) => lerp(v, q[i], 0.5) + (i === 2 ? 0 : 0.05)), q], 0.013, S.black, 6) }
export const rect = (d0, d1, y0, y1) => [[d0, y0], [d1, y0], [d1, y1], [d0, y1]]
/** 문틈·점검창 선 */
export const seam = (b, H, L, d0, d1, y0, y1, s) => { if (!b.hi) return; for (const [p, q] of [[[d0, y0], [d1, y0]], [[d1, y0], [d1, y1]], [[d1, y1], [d0, y1]], [[d0, y1], [d0, y0]]]) { const P = []; for (let i = 0; i <= 5; i += 1) { const d = lerp(p[0], q[0], i / 5), y = lerp(p[1], q[1], i / 5); P.push([L / 2 - d, y, s * (H.side(d, y) + 0.004)]) } b.tube(P, 0.012, RIM, 8) } }

/** 날개깃 n개짜리 회전날개. 축은 y */
export function rotor(hi, R, n, chord, { sweep = 0, hub = 0.35, droop = 0.02, tipBand, cap } = {}) {
  const b = new Bag(hi)
  b.cyl(0, 0, 0, hub * 0.75, 0.2, 'y', S.dark, { seg: 20 }); b.cyl(0, 0.16, 0, hub * 0.42, 0.18, 'y', S.steel, { seg: 16 }); b.cyl(0, -0.2, 0, hub * 0.5, 0.12, 'y', S.steel, { seg: 16 })
  if (cap) b.lathe([[0.37, 0], [0.34, cap * 0.55], [0.26, cap], [0.23, cap * 0.96], [0.2, 0]].reverse(), S.skinDark, { rot: [0, 0, Math.PI / 2], seg: 28 })
  for (let i = 0; i < n; i += 1) {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), pt = (r, w, y) => [c * r - s * w, y, s * r + c * w]
    const sec = (r, k = 1, off = 0) => { const y = droop * r, tw = 0.05 * (1 - r / R); return [pt(r, chord * 0.5 * k - off, y + tw), pt(r, chord * 0.28 * k - off, y + 0.036 * k + tw * 0.6), pt(r, -chord * 0.5 * k - off, y - 0.01 - tw), pt(r, chord * 0.28 * k - off, y - 0.024 * k + tw * 0.6)] }
    b.loft([sec(R * 0.13, 0.4), sec(R * 0.19, 0.9), sec(R * 0.24), sec(R * 0.6), sec(R * 0.93)], BLADE, { caps: false })
    b.loft([sec(R * 0.93), sec(R, sweep ? 0.62 : 0.97, sweep ? chord * 0.42 : 0)], tipBand ?? BLADE)
    b.cyl(c * R * 0.09, 0.0, s * R * 0.09, 0.075, R * 0.13, 'x', S.steel, { seg: 12, rot: [0, -a, 0] })
    if (hi) { const q = a + 0.32; b.tube([[Math.cos(q) * hub * 0.8, -0.18, Math.sin(q) * hub * 0.8], pt(R * 0.115, chord * 0.42, 0.01)], 0.022, S.steel, 3); b.cyl(c * hub * 0.9, 0.12, s * hub * 0.9, 0.07, 0.34, 'x', S.dark, { seg: 10, rot: [0, -a + 0.5, 0] }) }
  }
  return b.build()
}
function tailRotor(hi, R, n, chord) { const b = new Bag(hi); for (let i = 0; i < n; i += 1) { const a = i / n * Math.PI * 2; b.box(Math.cos(a) * R * 0.56, Math.sin(a) * R * 0.56, 0, R * 0.88, chord, 0.035, BLADE, { c: 0.01, rot: [0.16, 0, a] }); b.box(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95, 0, R * 0.09, chord, 0.037, S.white, { c: 0, rot: [0.16, 0, a] }) } b.cyl(0, 0, 0, 0.14, 0.24, 'z', S.steel, { seg: 16 }); b.cyl(0, 0, 0.12, 0.08, 0.14, 'z', S.dark, { seg: 12 }); return b.build() }
export const wheel = (b, x, y, z, r, w) => { b.cyl(x, y, z, r, w, 'z', S.rubber, { seg: 28 }); b.torus(x, y, z, r * 0.86, r * 0.16, 'z', S.rubber); b.cyl(x, y, z, r * 0.52, w * 1.06, 'z', S.paintDark, { seg: 20 }); b.cyl(x, y, z, r * 0.16, w * 1.2, 'z', S.steel, { seg: 12 }) }
/** 판 모양 꼬리날개: 뿌리와 끝의 네 점 */
export const slab = (b, r0, r1, t0, t1, th, surf = S.skin) => { const P = []; for (const [a, c, k] of [[r0, r1, 1], [t0, t1, 0.7]]) for (const f of [0, 0.3, 1]) for (const s of [-1, 1]) P.push([lerp(a[0], c[0], f), lerp(a[1], c[1], f), lerp(a[2], c[2], f)].map((v, i) => v + (Math.abs(r0[2] - t0[2]) > 0.5 ? [0, 1, 0] : [0, 0, 1])[i] * s * th * k * [0.35, 1, 0.12][[0, 0.3, 1].indexOf(f)])); b.poly(P, surf, { c: 0.008 }) }
export const lamp = (b, x, y, z, c) => b.sphere(x, y, z, 0.05, [c, 0.2, 0, 0, 0], { seg: 10 })

/** CH-47F: 앞뒤로 나란한 회전날개, 옆구리 연료 볼, 뒤 경사문 */
function ch47(hi) {
  const b = new Bag(hi), L = 15.46, x = (d) => L / 2 - d
  const H = hullOf(L, [[0, 0.03, -0.55, -0.58, -0.61, 2.2, 2.2], [0.05, 0.4, -0.32, -0.57, -0.84, 2.2, 2.2], [0.22, 0.78, -0.1, -0.52, -1.02, 2.3, 2.4], [0.6, 1.02, 0.1, -0.44, -1.14, 2.6, 2.7], [0.98, 1.14, 0.26, -0.34, -1.19, 3, 3], [1.36, 1.2, 0.78, -0.22, -1.21, 3.2, 3.6], [1.78, 1.24, 1.16, -0.08, -1.22, 3.6, 4.4], [2.4, 1.27, 1.25, 0, -1.22, 4.4, 5], [4, 1.27, 1.26, 0, -1.22, 5, 5.5], [10.6, 1.27, 1.26, 0, -1.22, 5, 5.5], [12.4, 1.27, 1.26, 0.25, -0.85, 5, 5], [14.6, 1.2, 1.24, 0.62, 0.22, 4.5, 4], [15.44, 0.95, 1.16, 0.75, 0.42, 4, 4]])
  skin(b, H, 0.0008, 15.44, S.skin, 56, 56)
  // 옆구리 연료 탱크 볼
  both((s) => { const T = hullOf(L, [[3.7, 0.1, -0.55, -0.75, -0.95, 3, 3, s * 1.2], [4.5, 0.55, -0.2, -0.68, -1.2, 3.4, 3.6, s * 1.32], [5.4, 0.58, -0.12, -0.66, -1.24, 4, 4, s * 1.32], [11.4, 0.58, -0.12, -0.66, -1.24, 4, 4, s * 1.32], [12.8, 0.5, -0.12, -0.55, -0.95, 3.4, 3.4, s * 1.3], [13.6, 0.12, -0.3, -0.42, -0.55, 3, 3, s * 1.2]]); skin(b, T, 3.7, 13.6, S.skin, 30, 26) })
  // 앞 유리: 가운데 기둥을 둔 큰 창 두 장, 옆창, 턱창
  both((s) => {
    glazing(b, H, [[1.03, 0.27], [1.72, 0.27], [1.74, 0.9], [1.1, 0.93]], { s }); if (s > 0) glazing(b, H, [[1.02, -0.2], [1.02, 0.2], [1.72, 0.2], [1.72, -0.2]])
    pane(b, H, L, [[1.36, -0.06], [1.98, 0], [1.98, 0.78], [1.66, 0.72]], { s }); pane(b, H, L, [[2.12, 0.02], [2.95, 0.02], [2.95, 0.8], [2.12, 0.8]], { s })
    glazing(b, H, [[0.13, 0.98], [1.0, 0.94], [1.14, 1.4], [0.16, 1.55]], { s, flat: 0, off: 0.045, round: 0.36 }); pane(b, H, L, [[1.3, -0.92], [1.95, -0.95], [1.95, -0.22], [1.3, -0.26]], { s }); glazing(b, H, [[1.9, 0.3], [2.3, 0.3], [2.3, 0.72], [1.9, 0.72]], { s, w: 0.02 }); wiper(b, [x(0.95), 0.33, s * 0.42], [x(1.5), 1.02, s * 0.5])
    // 둥근 창
    for (const d of [4.75, 6.2, 7.65, 9.1, 10.55]) { const z = H.side(d, 0.36); b.cyl(x(d), 0.36, s * z, 0.27, 0.05, 'z', RIM, { seg: 28 }); b.cyl(x(d), 0.36, s * (z + 0.022), 0.215, 0.03, 'z', PANE, { seg: 28 }) }
    b.tube([[x(3.2), 1.0, s * 1.3], [x(5.2), 1.12, s * 1.36], [x(8.6), 1.1, s * 1.36]], 0.018, S.dark, 14)
    if (hi) for (const d of [3.2, 5.2, 7, 8.6]) b.cyl(x(d), 1.06, s * 1.3, 0.016, 0.14, 'z', S.dark, { seg: 6 })
    // 엔진: 뒤 파일런 양옆에 매달린 통. 앞은 이물질 거름망, 뒤는 배기구
    b.lathe([[1.62, 0], [1.55, 0.2], [1.3, 0.4], [0.95, 0.46], [0.9, 0.44]].reverse(), [0x3a3d38, 0.9, 0.2, 0.2, 0], { pos: [x(12.5), 1.62, s * 1.3], seg: 28 })
    b.lathe([[0.92, 0.42], [0.7, 0.44], [-0.4, 0.44], [-0.9, 0.38]].reverse(), S.skin, { pos: [x(12.5), 1.62, s * 1.3], seg: 28 }); b.lathe([[-0.88, 0.37], [-1.25, 0.33], [-1.25, 0.29], [-0.9, 0.28], [-0.88, 0]].reverse(), S.hot, { pos: [x(12.5), 1.62, s * 1.3], seg: 24 })
    if (hi) for (let i = 0; i < 4; i += 1) b.torus(x(11.35 + i * 0.12), 1.62, s * 1.3, 0.445 - i * 0.004, 0.012, 'x', S.dark)
    b.box(x(12.7), 1.62, s * 0.86, 1.1, 0.3, 0.5, S.skin, { c: 0.05 })
    // 바퀴: 앞은 두 짝, 뒤는 한 짝
    b.tube([[x(5.3), -1.0, s * 1.35], [x(5.3), -1.4, s * 1.42]], 0.09, S.paintDark, 3); for (const o of [-0.17, 0.17]) wheel(b, x(5.3), -1.47, s * (1.42 + o), 0.33, 0.2)
    b.tube([[x(12.2), -0.7, s * 1.4], [x(12.35), -1.4, s * 1.5]], 0.09, S.paintDark, 3); wheel(b, x(12.35), -1.47, s * 1.52, 0.33, 0.24)
    lamp(b, x(6.1), -0.15, s * 1.92, s > 0 ? 0x1fae4b : 0xd22a1c)
  })
  seam(b, H, L, 3.35, 4.2, -0.9, 0.95, 1); seam(b, H, L, 3.4, 4.0, -0.2, 0.85, -1)
  // 앞 파일런
  const F = hullOf(L, [[1.72, 0.42, 1.12, 1.0, 0.7, 2.6, 2], [1.92, 0.62, 1.72, 1.2, 0.8, 3, 2], [2.2, 0.72, 2.14, 1.3, 0.8, 3.2, 2], [2.9, 0.76, 2.24, 1.3, 0.8, 3.2, 2], [3.7, 0.7, 2.2, 1.3, 0.8, 3, 2], [4.7, 0.56, 1.7, 1.2, 0.8, 2.4, 2], [6.2, 0.36, 1.36, 1.1, 0.8, 2.4, 2], [13, 0.34, 1.34, 1.1, 0.8, 2.4, 2]])
  skin(b, F, 1.73, 12.9, S.skin, 34, 24); b.cyl(x(2.75), 2.3, 0, 0.36, 0.42, 'y', S.paintDark, { r2: 0.2, seg: 22 })
  // 뒤 파일런: 높고 넓은 판
  const rr = (d0, d1, y, w) => [[x(d0), y, 0], [x(d0 + 0.5), y, w * 0.8], [x(lerp(d0, d1, 0.45)), y, w], [x(d1 - 0.35), y, w * 0.62], [x(d1), y, w * 0.2], [x(d1), y, -w * 0.2], [x(d1 - 0.35), y, -w * 0.62], [x(lerp(d0, d1, 0.45)), y, -w], [x(d0 + 0.5), y, -w * 0.8]]
  b.loft([rr(11.2, 15.5, 1.0, 0.78), rr(11.7, 15.56, 1.7, 0.74), rr(12.5, 15.52, 2.45, 0.62), rr(12.95, 15.4, 2.98, 0.54), rr(13.3, 15.2, 3.2, 0.36)], S.skin); b.cyl(x(14.35), 3.34, 0, 0.32, 0.42, 'y', S.paintDark, { r2: 0.19, seg: 22 })
  if (hi) { both((s) => { b.box(x(14.2), 2.3, s * 0.66, 0.9, 0.5, 0.03, S.pit, { c: 0.02 }); for (let i = 0; i < 6; i += 1) b.box(x(14.2), 2.1 + i * 0.08, s * 0.68, 0.86, 0.022, 0.03, S.dark, { c: 0 }) }); b.box(x(12.35), 2.18, 0, 0.12, 0.34, 0.5, S.pit, { c: 0.04 }) }
  // 뒤 경사문, 견인 고리, 안테나, 피토관
  if (hi) { b.box(x(13.0), -0.42, 0, 4.4, 0.03, 2.1, S.skinDark, { c: 0.01, rot: [0, 0, -0.36] }); both((s) => b.tube([[x(15.3), 0.4, s * 0.98], [x(10.9), -1.2, s * 1.08]], 0.02, RIM, 6)); b.tube([[x(8.6), -1.22, 0], [x(8.6), -1.36, 0]], 0.06, S.steel, 2); both((s) => b.tube([[x(0.55), -0.12, s * 0.56], [x(-0.1), -0.05, s * 0.6]], 0.016, S.steel, 2)); b.box(x(7.4), F.top(7.4, 0) + 0.11, 0, 0.5, 0.26, 0.03, S.dark, { c: 0.01 }); b.box(x(9.6), -1.32, 0.3, 0.4, 0.24, 0.03, S.dark, { c: 0.01 }); b.sphere(x(0.75), -1.12, 0, 0.13, S.lamp, { seg: 14 }) }
  return { hull: b.build(), rotors: [{ geo: rotor(hi, 9.14, 3, 0.81, { hub: 0.5, tipBand: S.dark }), pos: [x(2.75), 2.64, 0], axis: 'y', v: 23.5 }, { geo: rotor(hi, 9.14, 3, 0.81, { hub: 0.5 }), pos: [x(14.35), 3.63, 0], axis: 'y', v: -23.5 }], marks: [1, -1].map((s) => ({ p: [x(8.375), 0.1, s * 1.285], u: [s, 0, 0], v: [0, 1, 0], r: 0.2 })), stand: 1.8, heli: true, eye: [x(1.75), 0.42, 0.5], hot: [[x(13.8), 1.62, 1.3], [x(13.8), 1.62, -1.3]] }
}

/** UH-60: 낮고 납작한 동체, 뒤로 꺾인 날개깃 끝, 기울어진 꼬리 회전날개 */
function uh60(hi) {
  const b = new Bag(hi), L = 15.26, x = (d) => L / 2 - d
  const H = hullOf(L, [[0, 0.03, -0.5, -0.53, -0.56, 2.1, 2.1], [0.3, 0.34, -0.22, -0.5, -0.76, 2.1, 2.3], [0.9, 0.7, -0.02, -0.4, -0.86, 2.2, 2.6], [1.5, 0.93, 0.16, -0.28, -0.88, 2.4, 3], [1.78, 1.0, 0.36, -0.22, -0.89, 2.6, 3.2], [2.2, 1.07, 0.72, -0.14, -0.9, 3, 3.4], [2.7, 1.13, 1.0, -0.06, -0.9, 3.4, 3.8], [3.4, 1.17, 1.0, 0, -0.9, 4, 4], [7.3, 1.17, 1.0, 0, -0.86, 4, 4], [8.6, 0.84, 0.94, 0.12, -0.55, 3.2, 3.2], [9.8, 0.46, 0.78, 0.2, -0.22, 2.8, 2.8], [12.8, 0.27, 0.6, 0.25, -0.02, 2.6, 2.6], [14.2, 0.12, 0.62, 0.36, 0.16, 2.4, 2.4]])
  skin(b, H, 0.0008, 14.2, S.skin, 56, 48)
  both((s) => {
    glazing(b, H, [[1.66, 0.25], [2.6, 0.25], [2.62, 0.84], [1.82, 0.92]], { s }); if (s > 0) glazing(b, H, [[1.62, -0.17], [1.62, 0.17], [2.6, 0.17], [2.6, -0.17]]); wiper(b, [x(1.6), 0.3, s * 0.5], [x(2.3), 0.86, s * 0.42])
    pane(b, H, L, [[1.95, -0.14], [2.62, -0.14], [2.7, 0.66], [2.48, 0.6]], { s }); pane(b, H, L, [[2.78, -0.14], [3.16, -0.14], [3.16, 0.66], [2.84, 0.66]], { s })
    glazing(b, H, [[0.82, 0.92], [1.62, 0.9], [1.62, 1.5], [0.92, 1.45]], { s, flat: 0, off: 0.045, round: 0.36 })
    pane(b, H, L, rect(3.3, 3.95, -0.14, 0.58), { s }) // 사수 창
    pane(b, H, L, rect(4.45, 5.3, -0.12, 0.56), { s }); pane(b, H, L, rect(5.45, 6.3, -0.12, 0.56), { s }) // 미닫이문 창 두 장
    seam(b, H, L, 1.7, 3.2, -0.72, 0.68, s); seam(b, H, L, 4.2, 6.6, -0.72, 0.72, s); b.tube([[x(4.2), 0.8, s * 1.14], [x(8.2), 0.8, s * 0.98]], 0.022, RIM, 10)
    // 엔진 통과 배기 억제기
    const N = hullOf(L, [[4.7, 0.28, 1.56, 1.3, 1.02, 2.4, 2.4, s * 0.72], [5.3, 0.38, 1.7, 1.3, 0.92, 2.6, 2.6, s * 0.74], [7.0, 0.38, 1.66, 1.3, 0.92, 2.6, 2.6, s * 0.76], [8.1, 0.3, 1.5, 1.24, 0.98, 2.6, 2.6, s * 0.82]]); skin(b, N, 4.7, 8.1, S.skin, 18, 22)
    b.cyl(x(4.69), 1.3, s * 0.72, 0.22, 0.05, 'x', S.black, { seg: 24 }); b.torus(x(4.69), 1.3, s * 0.72, 0.235, 0.035, 'x', S.bare)
    b.poly([[x(7.5), 1.52, s * 0.8], [x(7.5), 1.0, s * 0.8], [x(8.7), 1.4, s * 1.0], [x(8.7), 1.02, s * 1.0], [x(7.6), 1.46, s * 1.24], [x(7.6), 1.04, s * 1.24], [x(8.55), 1.36, s * 1.32], [x(8.55), 1.06, s * 1.32]], S.skinDark, { c: 0.03 }); b.box(x(8.58), 1.21, s * 1.18, 0.1, 0.24, 0.3, S.hot, { c: 0.02, rot: [0, s * -0.3, 0] })
    // 바퀴다리: 앞쪽 큰 바퀴 두 개
    b.tube([[x(3.5), 0.0, s * 1.1], [x(3.72), -0.98, s * 1.36]], 0.075, S.paintDark, 3); b.tube([[x(3.0), -0.7, s * 1.02], [x(3.72), -0.98, s * 1.34]], 0.06, S.paintDark, 3); wheel(b, x(3.75), -0.99, s * 1.45, 0.33, 0.24)
    lamp(b, x(3.35), 0.2, s * 1.2, s > 0 ? 0x1fae4b : 0xd22a1c)
    if (hi) { b.cyl(x(0.42), -0.42, s * 0.42, 0.07, 0.1, 'x', S.steel, { seg: 14 }); b.tube([[x(1.5), 0.1, s * 0.45], [x(1.3), 0.2, s * 0.6], [x(1.08), 0.2, s * 0.6]], 0.02, S.steel, 6); b.box(x(9.4), 0.5, s * 0.52, 0.5, 0.26, 0.06, S.skinDark, { c: 0.02 }) }
  })
  // 지붕 덮개와 기둥
  const D = hullOf(L, [[2.9, 0.3, 1.05, 0.98, 0.8, 2.4, 2], [3.6, 0.72, 1.4, 1.1, 0.8, 2.6, 2], [4.2, 0.66, 1.72, 1.2, 0.8, 2.6, 2], [5.2, 0.62, 1.84, 1.2, 0.8, 2.6, 2], [7.4, 0.6, 1.62, 1.1, 0.8, 2.6, 2], [9.2, 0.34, 1.0, 0.8, 0.5, 2.4, 2]]); skin(b, D, 2.92, 9.2, S.skin, 26, 26)
  b.cyl(x(4.75), 1.9, 0, 0.24, 0.5, 'y', S.paintDark, { r2: 0.15, seg: 20 })
  // 꼬리 기둥(위로 꺾임), 스태빌레이터, 꼬리바퀴
  slab(b, [x(12.7), 0.3, 0], [x(14.5), 0.2, 0], [x(14.35), 2.36, 0], [x(15.15), 2.31, 0], 0.17); both((s) => slab(b, [x(13.55), 0.12, 0], [x(14.6), 0.12, 0], [x(13.7), 0.12, s * 2.19], [x(14.6), 0.12, s * 2.19], 0.06))
  b.tube([[x(12.2), 0.1, 0], [x(12.75), -0.85, 0]], 0.06, S.paintDark, 3); wheel(b, x(12.85), -1.08, 0, 0.2, 0.16); b.box(x(14.65), 2.09, 0.18, 0.3, 0.3, 0.3, S.paintDark, { c: 0.06 }); lamp(b, x(15.2), 1.9, 0, 0xe8e8e8)
  if (hi) { for (const d of [9.6, 10.6, 11.6]) b.box(x(d), H.top(d, 0) + 0.06, 0, 0.3, 0.2, 0.03, S.dark, { c: 0.01 }); b.sphere(x(1.15), -0.88, 0.2, 0.09, S.lamp, { seg: 12 }); b.poly([[x(1.5), 0.18, 0.02], [x(1.5), 0.18, -0.02], [x(1.15), 0.1, 0.02], [x(1.15), 0.1, -0.02], [x(1.2), 0.42, 0.02], [x(1.2), 0.42, -0.02]], S.dark, { c: 0.005 }) }
  return { hull: b.build(), rotors: [{ geo: rotor(hi, 8.18, 4, 0.53, { sweep: 1, hub: 0.42 }), pos: [x(4.75), 2.2, 0], axis: 'y', v: 27 }, { geo: tailRotor(hi, 1.68, 4, 0.25), pos: [x(14.68), 2.13, 0.42], axis: 'z', v: 80, tilt: [0.35, 0, 0] }], marks: [1, -1].map((s) => ({ p: [x(10.2), 0.28, s * (H.side(10.2, 0.28) + 0.02)], u: [s * 0.995, 0, 0.1], v: [0, 1, 0], r: 0.24 })), stand: 1.32, heli: true, eye: [x(2.45), 0.38, 0.42], hot: [[x(8.7), 1.21, 1.2], [x(8.7), 1.21, -1.2]] }
}

/** KUH-1: 짧고 둥근 코, 앞 유리 바로 뒤로 솟은 엔진 덮개와 나란한 흡입구, 뒤로 꺾여 올라가는 꼬리.
 * 자리와 높이는 제작사 KAI가 공개한 옆모습 사진에서 비율을 재서 맞췄다(koreaaero.com/KO/Business/KUH1.aspx). */
function kuh(hi) {
  const b = new Bag(hi), L = 15.09, x = (d) => L / 2 - d
  const H = hullOf(L, [[0, 0.03, -0.41, -0.44, -0.47, 2.2, 2.2], [0.04, 0.26, -0.24, -0.44, -0.64, 2.2, 2.2], [0.2, 0.54, -0.07, -0.42, -0.84, 2.3, 2.3], [0.5, 0.79, 0.02, -0.38, -0.96, 2.4, 2.6], [0.8, 0.92, 0.12, -0.32, -1.03, 2.6, 3], [1.12, 0.99, 0.54, -0.24, -1.07, 3, 3.4], [1.5, 1.03, 0.92, -0.14, -1.09, 3.6, 3.8], [2.0, 1.06, 0.98, -0.06, -1.09, 4, 4.2], [6.5, 1.06, 1.0, 0, -1.07, 4, 4.4], [7.6, 0.92, 1.3, 0.2, -0.7, 3.4, 3.2], [8.6, 0.68, 1.42, 0.44, -0.22, 3, 2.8], [10.0, 0.47, 1.39, 0.66, 0.08, 2.8, 2.7], [12.0, 0.31, 1.34, 0.82, 0.33, 2.6, 2.6], [13.6, 0.17, 1.28, 0.95, 0.58, 2.5, 2.5], [14.1, 0.06, 1.15, 0.98, 0.78, 2.4, 2.4]])
  skin(b, H, 0.0008, 14.1, S.skin, 60, 48)
  both((s) => {
    glazing(b, H, [[0.83, 0.05], [1.5, 0.05], [1.52, 0.8], [0.9, 0.86]], { s, flat: 0.6 }); wiper(b, [x(0.8), 0.17, s * 0.16], [x(1.28), 0.75, s * 0.42])
    glazing(b, H, [[1.62, 0.1], [2.0, 0.1], [2.0, 0.68], [1.62, 0.72]], { s, w: 0.02 }) // 지붕 창
    pane(b, H, L, [[1.0, -0.04], [2.0, -0.04], [2.0, 0.72], [1.44, 0.72]], { s, round: 0.1 }); b.box(x(1.36), 0.33, s * (H.side(1.36, 0.33) + 0.02), 0.045, 0.72, 0.03, S.skin, { c: 0.01, rot: [0, 0, -0.32] })
    pane(b, H, L, [[0.42, -0.72], [0.9, -0.84], [0.88, -0.3], [0.4, -0.28]], { s, round: 0.2 }) // 코 옆 아래 창
    // 옆 창: 앞 승무원 창 두 장, 미닫이문 창 두 장, 뒤 창 한 장
    for (const [a, c, y0, y1] of [[2.66, 2.92, -0.08, 0.68], [3.03, 3.28, -0.08, 0.68], [3.66, 4.17, 0, 0.68], [4.3, 4.82, 0, 0.68], [5.68, 6.16, 0.09, 0.77]]) pane(b, H, L, rect(a, c, y0, y1), { s, round: 0.24 })
    seam(b, H, L, 0.98, 2.1, -0.9, 0.8, s); seam(b, H, L, 2.5, 3.42, -0.86, 0.78, s); seam(b, H, L, 3.5, 5.0, -1.0, 0.8, s); b.tube([[x(3.4), 0.86, s * 1.05], [x(6.5), 0.86, s * 1.05]], 0.022, RIM, 10)
    // 주 바퀴다리: 동체 옆에 드러난 긴 완충 기둥과 뒤로 뻗은 팔, 바퀴는 한 짝씩
    b.tube([[x(6.55), 0.28, s * 1.08], [x(6.42), -0.42, s * 1.2]], 0.085, S.skin, 3); b.tube([[x(6.42), -0.42, s * 1.2], [x(6.3), -1.12, s * 1.26]], 0.05, S.bare, 3); b.tube([[x(5.75), -1.0, s * 0.95], [x(6.28), -1.2, s * 1.24]], 0.07, S.paintDark, 3); wheel(b, x(6.27), -1.25, s * 1.4, 0.32, 0.24)
    // 앞을 보는 둥근 흡입구 두 개
    b.cyl(x(2.42), 1.44, s * 0.4, 0.31, 0.5, 'x', S.skin, { seg: 28 }); b.torus(x(2.17), 1.44, s * 0.4, 0.28, 0.045, 'x', S.skinDark); b.cyl(x(2.175), 1.44, s * 0.4, 0.265, 0.03, 'x', S.black, { seg: 26 }); b.sphere(x(2.17), 1.44, s * 0.4, 0.1, S.steel, { seg: 14 })
    // 배기 덮개: 옆에 붙은 검은 통, 뒤 위쪽으로 비스듬히 열린 배기구
    const N = hullOf(L, [[3.72, 0.1, 1.55, 1.42, 1.28, 2.6, 2.6, s * 0.86], [3.95, 0.24, 1.72, 1.42, 1.1, 3, 3, s * 0.9], [4.6, 0.32, 1.78, 1.42, 1.04, 3.4, 3.4, s * 0.94], [5.6, 0.33, 1.8, 1.44, 1.08, 3.4, 3.4, s * 0.96], [6.35, 0.3, 1.84, 1.6, 1.36, 3.2, 3.2, s * 1.0]]); skin(b, N, 3.72, 6.35, [0x26282a, 0.72, 0.1, 0.1, 0], 20, 24)
    b.box(x(6.37), 1.6, s * 1.0, 0.03, 0.34, 0.44, S.hot, { c: 0.02, rot: [0, 0, 0.3] })
    lamp(b, x(5.6), -0.9, s * 1.09, s > 0 ? 0x1fae4b : 0xd22a1c)
    if (hi) { for (let i = 0; i < 3; i += 1) b.box(x(7.62 + i * 0.1), -0.18, s * (H.side(7.62, -0.18) + 0.0), 0.07, 0.13, 0.04, [0xa8322a, 0.6, 0.1, 0, 0], { c: 0.01 }) }
  })
  // 엔진 덮개, 그 위 회전축 덮개
  const D = hullOf(L, [[2.02, 0.5, 1.0, 0.95, 0.8, 3, 2], [2.16, 0.8, 1.5, 1.2, 0.85, 3.2, 2], [2.42, 0.86, 1.78, 1.3, 0.85, 3.4, 2], [3.2, 0.88, 1.9, 1.3, 0.85, 3.4, 2], [5.6, 0.84, 1.88, 1.3, 0.85, 3.2, 2], [6.7, 0.7, 1.82, 1.3, 0.85, 2.8, 2], [7.7, 0.42, 1.48, 1.2, 0.9, 2.6, 2]]); skin(b, D, 2.04, 7.7, S.skin, 34, 30)
  const F = hullOf(L, [[3.72, 0.3, 1.86, 1.8, 1.6, 2.8, 2], [3.95, 0.46, 2.2, 1.85, 1.6, 3, 2], [4.5, 0.52, 2.25, 1.85, 1.6, 3, 2], [5.6, 0.46, 2.18, 1.8, 1.6, 2.8, 2], [6.8, 0.24, 1.86, 1.7, 1.5, 2.6, 2]]); skin(b, F, 3.72, 6.8, S.skin, 20, 24)
  b.cyl(x(4.52), 2.3, 0, 0.2, 0.42, 'y', S.steel, { r2: 0.13, seg: 20 })
  // 꼬리: 뒤로 꺾여 올라간 판, 꼭대기 회전축 덮개, 왼쪽으로만 뻗은 수평꼬리날개, 꼬리 받침
  slab(b, [x(12.6), 1.3, 0], [x(13.95), 0.68, 0], [x(13.95), 2.3, 0], [x(14.95), 1.98, 0], 0.2); slab(b, [x(13.95), 2.22, 0], [x(14.85), 2.16, 0], [x(14.15), 2.3, -1.95], [x(14.8), 2.27, -1.95], 0.05)
  b.lathe([[0.62, 0], [0.5, 0.16], [0.1, 0.24], [-0.35, 0.18], [-0.56, 0]].reverse(), S.skin, { pos: [x(14.5), 2.3, 0.04], seg: 20 }); b.tube([[x(14.15), 2.36, 0.1], [x(14.15), 2.36, 0.42]], 0.1, S.paintDark, 3)
  b.tube([[x(13.75), 0.66, 0], [x(14.15), 0.24, 0], [x(14.42), 0.06, 0]], 0.03, S.paintDark, 6)
  // 앞바퀴 두 짝, 코 밑 감시 장치
  b.tube([[x(1.86), -1.0, 0], [x(1.93), -1.34, 0]], 0.065, S.paintDark, 3); both((s) => wheel(b, x(1.93), -1.37, s * 0.15, 0.2, 0.13)); b.cyl(x(0.42), -0.9, 0, 0.15, 0.16, 'y', S.paintDark, { seg: 18 }); b.sphere(x(0.4), -1.0, 0, 0.19, S.paintDark, { seg: 20 }); b.cyl(x(0.22), -1.0, 0.03, 0.08, 0.05, 'x', S.lens, { seg: 16 })
  if (hi) {
    b.poly([[x(1.52), 0.94, 0.02], [x(1.52), 0.94, -0.02], [x(1.68), 0.97, 0.02], [x(1.68), 0.97, -0.02], [x(0.95), 1.3, 0.012], [x(0.95), 1.3, -0.012], [x(1.02), 1.32, 0.012], [x(1.02), 1.32, -0.012]], S.skin, { c: 0.004 }) // 전선 절단기
    b.cyl(x(9.9), 1.6, 0, 0.1, 0.4, 'y', S.skin, { seg: 14 }); b.cyl(x(9.9), 1.81, 0, 0.13, 0.03, 'y', S.skinDark, { seg: 14 }); b.box(x(10.85), 0.02, 0, 0.2, 0.36, 0.05, S.skin, { c: 0.02 }); b.box(x(7.75), -0.72, 0, 0.18, 0.3, 0.05, S.skin, { c: 0.02, rot: [0, 0, 0.3] })
    b.tube([[x(14.95), 2.32, 0], [x(15.55), 2.85, 0]], 0.014, S.dark, 4); both((s) => b.tube([[x(0.55), -0.05, s * 0.6], [x(0.2), -0.02, s * 0.66]], 0.018, S.steel, 3))
  }
  lamp(b, x(15.08), 2.3, 0, 0xe8e8e8)
  const R = rotor(hi, 7.9, 4, 0.55, { sweep: 0.6, hub: 0.44, cap: 0.4 })
  return { hull: b.build(), rotors: [{ geo: R, pos: [x(4.52), 2.55, 0], axis: 'y', v: 28 }, { geo: tailRotor(hi, 1.6, 4, 0.26), pos: [x(14.15), 2.36, 0.5], axis: 'z', v: 78 }], marks: [1, -1].map((s) => ({ p: [x(9.1), 0.6, s * (H.side(9.1, 0.6) + 0.02)], u: [s * 0.99, 0, 0.14], v: [0, 1, 0], r: 0.26 })), stand: 1.57, heli: true, eye: [x(1.62), 0.5, 0.42], hot: [[x(6.4), 1.6, 1.0], [x(6.4), 1.6, -1.0]] }
}
export const HELIS = { ch47, uh60, kuh }

const cache = new Map(), mats = new Map()
/** 비행 시뮬레이션용 조립. 본체 assemble()과 같은 꼴 */
export function assembleHeli(id, { hi = true, quality = 1, nation = 'kr' } = {}) {
  const key = `${id}:${hi}`; if (!cache.has(key)) cache.set(key, HELIS[id](hi))
  const m = cache.get(key), mk = `${id}:${quality}`; if (!mats.has(mk)) mats.set(mk, paintMaterial(HELI_CAMO[id], { quality: Math.floor(quality) }))
  const mat = mats.get(mk), root = new THREE.Group(), body = new THREE.Group(); root.add(body)
  const mesh = (g) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; body.add(o); return o }
  mesh(m.hull); m.markGeo ??= markGeometry(m.marks); const q = new THREE.Mesh(m.markGeo, markMaterial(nation === 'kr' ? 'krheli' : nation)); q.renderOrder = 1; body.add(q)
  const spin = m.rotors.map((r) => { const h = new THREE.Group(); h.position.set(...r.pos); if (r.tilt) h.rotation.set(...r.tilt); const o = mesh(r.geo); h.add(o); body.add(h); return { o, axis: r.axis, v: r.v } })
  return { root, body, model: m, mat, spin, flames: [], flame() {}, tick(dt) { for (const s of spin) s.o.rotation[s.axis] += s.v * dt }, dispose() {} }
}
