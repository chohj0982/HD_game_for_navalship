// 정찰기·조기경보기·해상초계기·무인정찰기 3D. 치수는 공개 제원(dims.js 방식의 [길이, 폭, 높이]), 안테나와 덮개는 공개 사진에서 보이는 겉모습만 단순화했다.
// 기수 +x, 위 +y. 설정의 d는 기수 끝에서 뒤로 잰 거리(m). 다 지은 뒤 norm()이 공개 치수에 정확히 맞춘다.
import { Bag, S, both } from '../kit.js'
import { ring, stations, body, duct, wing, wingAt, fin, hood, nozzle, pylon, legs, probes, store, stores, lerp } from '../air.js'
import { RECON_DIMS } from './recon-dims.js'
import { MORE_DIMS } from '../more/more-dims.js'

const DIMS = { ...RECON_DIMS, ...MORE_DIMS }

const PI = Math.PI
/** 동체 표면의 점. a: 각도(도) 0=옆, 90=위, -90=아래. off: 표면에서 띄우는 거리 */
function skinAt(st, L, d, a, s = 1, off = 0.012) {
  st.fine ??= stations(L, st, 160)
  const x = L / 2 - d, l = st.fine
  let i = 1; while (i < l.length - 1 && l[i][0] > x) i += 1
  const [xa, p] = l[i - 1], [xb, q] = l[i], t = Math.min(1, Math.max(0, (xa - x) / (xa - xb || 1))), o = {}
  for (const k of ['w', 't', 'c', 'b', 'nt', 'nb', 'z']) o[k] = lerp(p[k], q[k], t)
  const c = Math.cos(a * PI / 180), n = Math.sin(a * PI / 180), e = 2 / (n >= 0 ? o.nt : o.nb), f = (v) => Math.sign(v) * Math.abs(v) ** e
  const h = n >= 0 ? o.t - o.c : o.c - o.b, nl = Math.hypot(c * h, n * o.w) || 1
  return [x, o.c + f(n) * h + off * n * o.w / nl, s * (o.z + f(c) * o.w + off * c * h / nl)]
}
/** 동체에 붙는 유리창이나 안테나판. q: 네 모서리 [d, 각도] 앞아래, 뒤아래, 뒤위, 앞위 */
function patch(b, st, L, q, surf = S.glass, off = 0.014, th = 0.02, n = 4) {
  if (!b.hi) n = 2
  both((s) => {
    const g = (u, v, o) => { const d = lerp(lerp(q[0][0], q[1][0], u), lerp(q[3][0], q[2][0], u), v), a = lerp(lerp(q[0][1], q[1][1], u), lerp(q[3][1], q[2][1], u), v); return skinAt(st, L, d, a, s, o) }
    const rows = []
    for (let i = 0; i <= n; i += 1) { const r = []; for (let j = 0; j <= n; j += 1) r.push(g(i / n, j / n, off)); for (let j = n; j >= 0; j -= 1) r.push(g(i / n, j / n, off - th)); rows.push(r) }
    b.loft(rows, surf, { local: true })
  })
}
/** 조종석 창: 창마다 어두운 테두리를 먼저 깔고 유리를 올린다 */
function windows(b, st, L, list, e = 0.07) {
  const R = Math.max(...st.map((q) => q[1])), k = 0.05 * Math.max(0, Math.min(R, 2.2) - 0.5) // 동체가 굵을수록 겉면 다각형과의 틈이 커서 창을 더 띄운다
  for (const q of list) {
    if (b.hi) { const cd = q.reduce((a, p) => a + p[0] / 4, 0), ca = q.reduce((a, p) => a + p[1] / 4, 0), g = q.map(([d, a]) => [d + Math.sign(d - cd) * e, a + Math.sign(a - ca) * e * 22]); patch(b, st, L, g, S.skinDark, 0.01 + k, 0.02 + k, 8) }
    patch(b, st, L, q, S.glass, 0.022 + k * 1.25, 0.02 + k, 8)
  }
}
/** 여객기형 동체. n 기수 길이, k 꼬리 길이, up 꼬리 끝 높이비, droop 기수 끝 처짐 */
function tubeSt(L, R, { n, k, up = 0.62, droop = 0.34, H = R, B = R, tip = 0.1, blunt = 0.5, d0 = 0, end = L } = {}) {
  const st = []
  for (const u of [0, 0.03, 0.1, 0.22, 0.4, 0.6, 0.8, 1]) {
    const w = (1 - (1 - u) ** 2) ** blunt, t = (1 - (1 - u) ** 1.75) ** (blunt * 1.32), c = -droop * R * (1 - u) ** 1.6
    st.push([d0 + u * n, Math.max(0.03, w * R), c + Math.max(0.03, t * (H - c)), c, c - Math.max(0.03, w * (B + c))])
  }
  for (const u of [0.02, 0.2, 0.42, 0.64, 0.84, 1]) {
    const q = 1 - (1 - tip) * u ** 1.55, bt = lerp(-B, up * H, u ** 1.35), tp = lerp(H, up * H + tip * R * 1.6, u ** 2.2)
    st.push([end - k + u * k, Math.max(0.05, R * q), tp, Math.max((tp + bt) / 2, 0 * u), bt])
  }
  return st
}
/** 터보팬 나셀: 밝은 입술, 팬, 속 빈 입구, 배기 원뿔. (x, y, z)는 입구 가운데 */
function fanPod(b, x, y, z, r, len, { surf = S.skin, core = 0.62 } = {}) {
  const at = { pos: [x, y, z], seg: b.hi ? 36 : 12 }
  b.lathe([[0.02, r * 0.86], [0.05, r * 0.93], [-0.02, r * 0.97], [-len * 0.18, r * 1.06], [-len * 0.45, r * 1.05], [-len * 0.78, r * 0.86], [-len * 0.8, r * core], [-len, r * core * 0.72], [-len, r * core * 0.62], [-len * 0.9, r * core * 0.6]], surf, at)
  b.lathe([[0.055, r * 0.9], [0.04, r * 0.955], [-0.1, r * 1.0]], S.bare, at)
  b.lathe([[-0.02, r * 0.87], [-len * 0.16, r * 0.83], [-len * 0.17, 0.01]], S.dark, at)
  b.lathe([[-len * 0.08, 0], [-len * 0.15, r * 0.24]], S.bare, at)
  if (b.hi) for (let i = 0; i < 18; i += 1) { const a = i / 18 * PI * 2; b.box(x - len * 0.155, y + Math.sin(a) * r * 0.52, z + Math.cos(a) * r * 0.52, 0.03, r * 0.6, r * 0.1, S.steel, { c: 0, rot: [PI / 2 - a, 0.5, 0] }) }
  b.lathe([[-len * 0.9, r * core * 0.5], [-len * 1.0, r * core * 0.36], [-len * 1.12, 0]], S.hot, at)
}
/** 날개 밑 나셀과 받침대 */
function underWing(b, L, z, r, len, fwd, { drop = 1.15, surf } = {}) {
  both((s) => {
    const q = wingAt(b, L, z, 0.05, -1), x = q.x + fwd, y = q.y - r * drop
    fanPod(b, x, y, s * z, r, len, { surf })
    b.poly([[q.x + 0.15, q.y + 0.03, s * z], [q.x - len * 0.55, q.y + 0.05, s * z], [q.x - len * 0.5, y + r * 0.7, s * z], [x - len * 0.18, y + r * 0.95, s * z], [q.x - len * 0.2, q.y - 0.1, s * z + 0.12], [q.x - len * 0.2, q.y - 0.1, s * z - 0.12], [x - len * 0.4, y + r * 0.92, s * z + 0.12], [x - len * 0.4, y + r * 0.92, s * z - 0.12]], S.skinPlain, { c: 0.02 })
  })
}
/** 프로펠러(회전 부품). 반환값을 rotors에 넣는다 */
function prop(b0, pos, R, n, { v = 45, chord = 0.3, sweep = 0, spin = 0.34, surf = S.dark, tip = S.yellow, back = false } = {}) {
  const p = new Bag(b0.hi), f = back ? -1 : 1
  p.lathe([[f * spin * 1.5, 0], [f * spin, spin * 0.6], [0, spin], [-f * spin * 0.35, spin]].sort((a, c) => c[0] - a[0]), S.skinDark, { seg: 20 })
  for (let i = 0; i < n; i += 1) {
    const a = i / n * PI * 2, c = Math.cos(a), k = Math.sin(a)
    for (const [r0, r1, sf] of [[spin * 0.8, R * 0.9, surf], [R * 0.9, R, tip]]) {
      const w0 = chord * (r0 < R * 0.5 ? 0.8 : 1), w1 = r1 >= R ? chord * 0.62 : chord, q = (r, w) => [[0.04, r, w / 2], [0.04, r, -w / 2], [-0.04, r, w / 2], [-0.04, r, -w / 2]].map(([x, y, z]) => { const zz = z - sweep * (r / R) ** 2 * R * 0.25; return [x + z * 0.55, y * k + zz * c, y * c - zz * k] })
      p.poly([...q(r0, w0), ...q(r1, w1)], sf, { c: 0 })
    }
  }
  return { geo: p.build(), pos, axis: 'x', v }
}
/** 원반 레이더. 반지름 R, 두께 H. 검은 원반에 흰 띠(E-3), 단색(E-2·A-50) */
function dome(hi, R, H, pos, { band = true, a = S.skinPlain, v = 0.63 } = {}) {
  const p = new Bag(hi), seg = hi ? 56 : 18, prof = [[R, 0], [R * 0.97, H * 0.2], [R * 0.86, H * 0.36], [R * 0.6, H * 0.47], [0, H * 0.5]]
  const cap = (k) => { const n = seg, rings = prof.map(([r, y]) => Array.from({ length: n }, (_, i) => { const t = i / n * PI * 2; return [Math.cos(t) * Math.max(r, 0.01), k * y, Math.sin(t) * Math.max(r, 0.01)] })); p.loft(rings, band ? [0x23272a, 0.5, 0.1, 0, 0] : a, { caps: false }) }
  cap(1); cap(-1)
  if (band) { // 흰 띠: 원반 면을 그대로 따라가는 얇은 판
    const y = (r) => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] > r) i += 1; const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; return lerp(y0, y1, Math.max(0, Math.min(1, (r0 - r) / (r0 - r1 || 1)))) }, n = hi ? 28 : 8, m = hi ? 8 : 2
    for (const k of [1, -1]) p.loft(Array.from({ length: n + 1 }, (_, i) => { const x = (i / n * 2 - 1) * R * 0.975, e = Math.min(R * 0.2, Math.sqrt(Math.max(0.001, R * R * 0.97 - x * x))), row = []; for (let j = 0; j <= m; j += 1) { const z = (j / m * 2 - 1) * e; row.push([x, k * (y(Math.hypot(x, z)) + 0.035), z]) } for (let j = m; j >= 0; j -= 1) { const z = (j / m * 2 - 1) * e; row.push([x, k * (y(Math.hypot(x, z)) - 0.03), z]) } return row }), [0xc9cdce, 0.45, 0.1, 0, 0])
  }
  return { geo: p.build(), pos, axis: 'y', v }
}
/** 작은 안테나: 칼날 모양과 원통 */
const blade = (b, x, y, z, h, c = 0.35, k = 1) => { if (b.hi && !b.small) b.poly([[x, y, z - 0.03], [x, y, z + 0.03], [x - c, y, z - 0.03], [x - c, y, z + 0.03], [x - c * 0.45, y + k * h, z], [x - c * 0.95, y + k * h, z]], S.skinPlain, { c: 0 }) }
const blister = (b, x, y, z, l, h, w, surf = S.radome) => b.sphere(x, y, z, 1, surf, { scale: [l / 2, h, w], seg: 26 })
/** 광학·적외선 카메라 공 */
function ball(b, x, y, r) { b.cyl(x, y + r * 0.75, 0, r * 0.85, r * 0.6, 'y', S.skinDark, { seg: 24 }); b.sphere(x, y, 0, r, S.dark, { seg: 26 }); b.cyl(x + r * 0.86, y - r * 0.12, r * 0.3, r * 0.3, r * 0.2, 'x', S.lens, { seg: 18 }); b.cyl(x + r * 0.86, y - r * 0.12, -r * 0.32, r * 0.22, r * 0.2, 'x', S.glass, { seg: 16 }) }

/** 국적 표식: 동체 옆(굽은 면을 따라 휜다)과 날개 위 */
/** 표식을 동체 겉면에 그대로 감는 격자점. 가로 14칸, 세로 8칸, 좌우 어느 면에서도 앞면이 보인다 */
function wrap(st, L, d, r, a, s, wide = 2.5, tall = 1.25) {
  const up = (dir) => { const out = [a]; let len = 0, t = a, o = skinAt(st, L, d, t, 1); for (let k = 1; k <= 4; k += 1) { while (len < k / 4 * r * tall && Math.abs(t - a) < 80) { t += dir * 0.5; const q = skinAt(st, L, d, t, 1); len += Math.hypot(q[1] - o[1], q[2] - o[2]); o = q } out.push(t) } return out }
  const hi = up(1), lo = up(-1), angs = [...lo.slice(1).reverse(), ...hi]
  const level = (D, y, t) => { let A = Math.max(-85, t - 40), B = Math.min(85, t + 40); for (let k = 0; k < 18; k += 1) { const m = (A + B) / 2; if (skinAt(st, L, D, m, 1, 0.03)[1] < y) A = m; else B = m } return (A + B) / 2 } // 꼬리로 갈수록 동체가 좁아져도 줄은 수평으로
  return angs.map((t) => { const y = skinAt(st, L, d, t, 1, 0.03)[1]; return Array.from({ length: 15 }, (_, i) => { const D = d - s * (i / 7 - 1) * r * wide; return skinAt(st, L, D, level(D, y, t), s, 0.03) }) })
}
function spots(b, L, st, d, r, a = 4, wr = r) {
  const out = []
  both((s) => { const p = skinAt(st, L, d, a, s, 0.035), q = skinAt(st, L, d, a + 12, s, 0.035), o = skinAt(st, L, d, a - 12, s, 0.035), v = [0, q[1] - o[1], q[2] - o[2]] /* 양쪽 점으로 접선을 잡아 표식 위쪽이 동체에 묻히지 않는다 */, n = Math.hypot(v[1], v[2]); out.push({ p, u: [s, 0, 0], v: [0, v[1] / n, v[2] / n], r, skin: wrap(st, L, d, r, a, s) }) })
  const w = b.wings?.[0]; if (!w) return out
  const zm = w.at(-1)[0] * 0.7, A = wingAt(b, L, zm - 0.5, 0.4), B = wingAt(b, L, zm + 0.5, 0.4), q = wingAt(b, L, zm, 0.4)
  if (A && B && q) both((s) => { const t = Math.atan2(B.y - A.y, 1); out.push({ p: [q.x, q.y + 0.03, s * zm], u: [0, s * Math.sin(t), Math.cos(t)], v: [1, 0, 0], r: Math.min(wr, q.c * 0.24) }) })
  return out
}
/** 공개 치수에 맞춰 늘리고 줄인다. 높이는 바퀴 닿는 땅에서 꼭대기까지. 원반·프로펠러는 자리만 옮긴다 */
function norm(id, m, L, extraW = 0) {
  const [DL, DW, DH] = DIMS[id]; m.hull.computeBoundingBox(); const B = m.hull.boundingBox.clone()
  let lo = B.min.x, hi = B.max.x, top = B.max.y, w = Math.max(B.max.z, -B.min.z)
  for (const r of m.rotors ?? []) if (r.axis === 'x') { r.geo.computeBoundingBox(); lo = Math.min(lo, r.pos[0] + r.geo.boundingBox.min.x); hi = Math.max(hi, r.pos[0] + r.geo.boundingBox.max.x) } else { r.geo.computeBoundingBox(); top = Math.max(top, r.pos[1] + r.geo.boundingBox.max.y) }
  const kx = DL / (hi - lo), kz = DW / (2 * w + extraW), ky = (DH - m.stand) / top
  m.fitK = [kx, ky, kz]
  const X = (x) => (x - (hi + lo) / 2) * kx, Y = (y) => (y > 0 ? y * ky : y), P = (p) => { if (p) { p[0] = X(p[0]); p[1] = Y(p[1]); p[2] *= kz } }
  for (const g of [m.hull, m.glass, m.stores, m.legs]) if (g) { const a = g.attributes.position; for (let i = 0; i < a.count; i += 1) a.setXYZ(i, X(a.getX(i)), Y(a.getY(i)), a.getZ(i) * kz); g.boundingBox = null; g.computeBoundingSphere() }
  for (const q of m.marks ?? []) { P(q.p); q.skin?.flat().forEach(P) } for (const q of m.rails ?? []) P(q); for (const q of m.rotors ?? []) P(q.pos); for (const q of m.nozzles ?? []) P(q)
  return m
}
/** 조립: build(b, L, m)이 부품을 채운다 */
const craft = (id, cfg) => (hi) => {
  const b = new Bag(hi), { L } = cfg; b.rails = []; b.small = cfg.small
  const m = { nozzles: [], rotors: [], stand: cfg.h, muzzle: 3, bay: cfg.bay ?? [0, -1, 0.5] }
  const st = cfg.build(b, L, m), S0 = stores(b)
  m.marks = cfg.mark && st ? spots(b, L, st, ...cfg.mark) : []
  if (hi && b.wings) { const w = b.wings[0], t = w.at(-1); both((s) => b.sphere(L / 2 - t[1] - (b.small ? 0.04 : 0.12), t[3] ?? 0, s * t[0], b.small ? 0.022 : 0.07, s > 0 ? S.green : S.red, { seg: 10, scale: [1.8, 0.7, 0.6] })) }
  Object.assign(m, S0, { hull: b.build(), glass: b.glass?.build() })
  if (!m.rotors.length) delete m.rotors
  if (hi) m.legs = cfg.legs ? cfg.legs(L) : cfg.small ? thinLegs(L, cfg) : legs(L, cfg.h, cfg.nose, cfg.main, cfg.wheel)
  return norm(id, m, L)
}
/** 작은 무인기의 가는 다리와 바퀴 */
function thinLegs(L, { h, nose, main, wheel: { r, nr } }) {
  const b = new Bag(true), one = (x, y, z, wr) => { const wy = wr - h; b.tube([[x + 0.03, y, z * 0.6], [x, wy + 0.05, z]], wr * 0.12, S.steel, 2); b.lathe([[-wr * 0.3, wr * 0.55], [-wr * 0.3, wr * 0.9], [0, wr], [wr * 0.3, wr * 0.9], [wr * 0.3, wr * 0.55]], S.rubber, { pos: [x, wy, z], rot: [0, -PI / 2, 0], seg: 24 }); b.cyl(x, wy, z, wr * 0.56, wr * 0.45, 'z', S.white, { seg: 16 }) }
  one(L / 2 - nose[0], nose[1], 0, nr); both((s) => one(L / 2 - main[0], main[2], s * main[1], r)); return b.build()
}
const big = { r: 0.56, nr: 0.38 }

// ---- 여객기 바탕 ----
/** 737 계열 앞유리와 옆창 */
const W737 = (o = 0) => [[[o + 1.62, 33], [o + 2.12, 24], [o + 2.52, 47], [o + 1.92, 74]], [[o + 2.2, 23], [o + 2.72, 21], [o + 2.98, 45], [o + 2.62, 46]], [[o + 2.8, 21], [o + 3.22, 21], [o + 3.36, 42], [o + 3.06, 45]]]
const W707 = (o = 0) => [[[o + 1.55, 40], [o + 1.9, 30], [o + 2.25, 52], [o + 1.8, 80]], [[o + 1.98, 29], [o + 2.4, 24], [o + 2.65, 46], [o + 2.33, 51]], [[o + 2.48, 23], [o + 2.9, 21], [o + 3.05, 42], [o + 2.73, 45]]]
const portholes = (b, st, L, ds, a = 14, w = 0.24, h = 9) => { if (b.hi) for (const d of ds) patch(b, st, L, [[d, a], [d + w, a], [d + w, a + h], [d, a + h]], S.glass, 0.016, 0.02, 1) }
const door = (b, st, L, d, a0 = -14, a1 = 40, w = 0.85) => { if (!b.hi) return; for (const s of [1, -1]) { const p = [[d, a0], [d, a1], [d + w, a1], [d + w, a0], [d, a0]].flatMap(([x, a], i, l) => (i ? Array.from({ length: 5 }, (_, k) => [lerp(l[i - 1][0], x, (k + 1) / 5), lerp(l[i - 1][1], a, (k + 1) / 5)]) : [[x, a]])); b.tube(p.map(([x, a]) => skinAt(st, L, x, a, s, 0.004)), 0.014, S.dark, 40) } }

const e737 = craft('e737', { L: 33.6, h: 2.55, nose: [3.9, -1.4], main: [17.3, 2.86, -1.5], wheel: big, mark: [22.7, 0.62, 2, 0.9],
  build(b, L, m) {
    const st = tubeSt(L, 1.88, { n: 5.2, k: 11.5, H: 2.0, B: 2.0, up: 0.72 }); body(b, L, st); windows(b, st, L, W737()); door(b, st, L, 4.6); door(b, st, L, 24.8); portholes(b, st, L, [6.6, 7.6, 18.5, 19.5])
    wing(b, L, [[1.4, 11.2, 19.0, -1.35, 0.13], [5.6, 13.7, 18.3, -0.85, 0.11], [16.6, 19.4, 21.0, 0.35, 0.09], [17.9, 20.7, 21.4, 2.2, 0.08]]); underWing(b, L, 4.83, 1.05, 4.6, 2.9, { drop: 0.98 })
    wing(b, L, [[0.5, 28.0, 31.6, 0.75, 0.09], [7.17, 31.6, 33.2, 1.4, 0.08]]); fin(b, L, { r: [24.8, 31.4], t: [30.3, 32.8], y: 1.6, h: 7.1, th: 0.09, twin: false, cap: false }); fin(b, L, { r: [21.0, 27.5], t: [25.6, 27.6], y: 1.9, h: 1.0, th: 0.05, twin: false, cap: false })
    // 등 위 다기능 전자주사 레이더: 두꺼운 받침 위에 앞뒤로 긴 넓은 판
    b.sym([[5.2, 1.7, 0.28], [-4.6, 1.7, 0.28], [4.4, 4.5, 0.2], [-4.9, 4.5, 0.2]], S.skinPlain, { c: 0.08 }); b.sym([[4.9, 4.3, 0.16], [-5.3, 4.3, 0.16], [4.5, 4.95, 0.12], [-5.6, 4.95, 0.12]], S.radome, { c: 0.06 })
    b.sym([[5.6, 4.86, 0.5], [6.1, 4.98, 0.15], [-5.4, 4.86, 1.1], [5.0, 4.9, 1.1], [5.4, 5.1, 0.4], [-5.9, 5.0, 0.7], [-5.2, 5.12, 0.9], [4.8, 5.12, 0.9]], S.radome, { c: 0.05 })
    // 꼬리 아래 두 장의 안정판
    fin(b, L, { r: [27.0, 30.6], t: [29.2, 31.0], z: 0.75, y: 0.1, h: -1.9, cant: -0.42, th: 0.06, cap: false })
    for (const [d, k] of [[8.2, 1], [21.5, 1], [6.9, -1], [9.5, -1], [21, -1]]) blade(b, L / 2 - d, k * 1.97, 0, 0.5, 0.5, k); blister(b, L / 2 - 23.5, 2.05, 0, 2.6, 0.42, 0.55)
    return st
  } })
const p8 = craft('p8', { L: 39.47, h: 2.62, nose: [3.9, -1.5], main: [19.4, 2.86, -1.5], wheel: big, mark: [27, 0.6, 4, 0.9], bay: [-2, -2, 0.4],
  build(b, L, m) {
    const st = tubeSt(L, 1.88, { n: 5.2, k: 13, H: 2.0, B: 2.0, up: 0.72 }); body(b, L, st); windows(b, st, L, W737()); door(b, st, L, 4.6); portholes(b, st, L, [6.8, 10.5], 10, 0.55, 14)
    wing(b, L, [[1.4, 13.6, 21.6, -1.35, 0.13], [5.6, 16.1, 20.9, -0.9, 0.11], [16.6, 21.7, 23.5, 0.45, 0.09], [18.8, 24.0, 24.5, 0.75, 0.07]]); underWing(b, L, 4.83, 1.05, 4.6, 2.9, { drop: 0.98 })
    wing(b, L, [[0.5, 33.4, 37.0, 0.75, 0.09], [7.17, 37.0, 38.6, 1.4, 0.08]]); fin(b, L, { r: [30.2, 36.8], t: [35.8, 38.3], y: 1.6, h: 7.1, th: 0.09, twin: false, cap: false }); fin(b, L, { r: [26.4, 32.9], t: [31.0, 33.0], y: 1.9, h: 1.0, th: 0.05, twin: false, cap: false })
    // 뒤쪽 배 밑 무장창과 앞 배 밑 레이더 덮개, 넣고 빼는 카메라
    if (b.hi) for (const [d0, d1] of [[21.8, 26.0]]) both((s) => b.tube([[L / 2 - d0, -1.95, s * 0.05], [L / 2 - d0, -1.8, s * 0.75], [L / 2 - d1, -1.72, s * 0.75], [L / 2 - d1, -1.86, s * 0.05]], 0.022, S.dark, 30))
    blister(b, L / 2 - 8.6, -1.85, 0, 5.2, 0.55, 0.85); b.cyl(L / 2 - 6.4, -2.15, 0, 0.28, 0.6, 'y', S.skinDark, { seg: 18 }); b.sphere(L / 2 - 6.4, -2.5, 0, 0.27, S.dark); blister(b, L / 2 - 12.2, 2.05, 0, 2.4, 0.4, 0.55)
    for (const [d, k] of [[7, 1], [9.4, 1], [17, 1], [28, 1], [13, -1], [28, -1]]) blade(b, L / 2 - d, k * 1.97, 0, 0.45, 0.45, k)
    both((s) => { for (const z of [8.6, 10.4]) { const q = wingAt(b, L, z, 0.4, -1); pylon(b, q.x, q.y, s * z, 1.8, 0.35) } })
    return st
  } })
const e3 = craft('e3', { L: 46.61, h: 2.9, nose: [6.2, -1.4], main: [23.6, 3.35, -1.6], wheel: big, mark: [15.5, 0.85, 4, 1.3],
  build(b, L, m) {
    const st = tubeSt(L, 1.88, { n: 6.2, k: 15.5, H: 2.1, B: 2.2, up: 0.6, droop: 0.28, end: 44.4 }); body(b, L, st); windows(b, st, L, W707()); door(b, st, L, 6.0); door(b, st, L, 33); portholes(b, st, L, [17.2, 25.2])
    wing(b, L, [[1.5, 14.6, 25.4, -1.45, 0.13], [6.0, 18.7, 24.8, -0.9, 0.11], [21.4, 29.8, 32.3, 0.95, 0.09], [22.2, 30.5, 32.2, 1.05, 0.07]]); underWing(b, L, 8.3, 0.78, 4.7, 3.1, { drop: 1.35 }); underWing(b, L, 14.2, 0.78, 4.7, 2.9, { drop: 1.35 })
    wing(b, L, [[0.5, 37.6, 42.8, 0.75, 0.09], [6.6, 41.8, 44.2, 1.35, 0.08]]); fin(b, L, { r: [35.2, 42.2], t: [41.4, 44.4], y: 1.5, h: 7.4, th: 0.09, twin: false, cap: false }); b.cyl(L / 2 - 41.6, 9.2, 0, 0.07, 1.6, 'x', S.skinPlain, { seg: 12 })
    // 두 다리 위에서 도는 원반 레이더(지름 9.1 m)
    both((s) => b.poly([[L / 2 - 29.2, 1.8, s * 1.15], [L / 2 - 31.8, 1.8, s * 1.15], [L / 2 - 30.0, 5.1, s * 0.62], [L / 2 - 31.6, 5.1, s * 0.62], [L / 2 - 29.2, 1.8, s * 0.95], [L / 2 - 31.8, 1.8, s * 0.95], [L / 2 - 30.0, 5.1, s * 0.46], [L / 2 - 31.6, 5.1, s * 0.46]], S.skin, { c: 0.05 }))
    m.rotors.push(dome(b.hi, 4.57, 1.83, [L / 2 - 30.8, 5.75, 0]))
    for (const [d, k] of [[9, 1], [12.5, 1], [22, 1], [11, -1], [30, -1], [34, -1]]) blade(b, L / 2 - d, k * 2.1, 0, 0.5, 0.5, k); both((s) => blister(b, L / 2 - 11.5, -0.4, s * 1.88, 5.2, 0.55, 0.2))
    return st
  } })
const rc135 = craft('rc135', { L: 41.53, h: 2.8, nose: [6.6, -1.3], main: [21.6, 3.35, -1.5], wheel: big, mark: [27.4, 0.75, 6, 1.2],
  build(b, L, m) {
    // 길게 늘인 '돼지코' 기수와 앞 동체 양옆의 긴 뺨
    const st = [[0, 0.1, -0.55, -0.72, -0.92], [0.25, 0.52, -0.12, -0.7, -1.28], [0.9, 0.8, 0.12, -0.64, -1.5], [2.2, 0.98, 0.42, -0.55, -1.66], [3.4, 1.18, 0.75, -0.4, -1.82], [4.6, 1.48, 1.35, -0.2, -1.95], [5.7, 1.68, 1.86, -0.05, -2.04], [7.4, 1.83, 2.08, 0, -2.12], [9, 1.83, 2.1, 0, -2.14], ...tubeSt(L, 1.83, { n: 5, k: 14.5, H: 2.1, B: 2.14, up: 0.6, end: 40 }).slice(8)]
    body(b, L, st); windows(b, st, L, [[[4.0, 46], [4.25, 34], [4.85, 50], [4.45, 80]], [[4.35, 33], [4.85, 28], [5.2, 46], [4.95, 50]], [[4.95, 27], [5.4, 25], [5.55, 41], [5.3, 45]]])
    if (b.hi) b.torus(L / 2 - 2.6, -0.62, 0, 1.06, 0.015, 'x', S.dark, { seg: 40 })
    both((s) => { body(b, L, [[6.6, 0.05, -0.2, -0.45, -0.75, 2.6, 2.6, s * 1.78], [7.4, 0.42, 0.35, -0.4, -1.12, 2.8, 2.8, s * 1.72], [9, 0.52, 0.42, -0.4, -1.2, 2.8, 2.8, s * 1.72], [13.2, 0.52, 0.42, -0.4, -1.2, 2.8, 2.8, s * 1.72], [14.8, 0.3, 0.2, -0.4, -1.0, 2.6, 2.6, s * 1.72], [15.6, 0.05, -0.2, -0.45, -0.75, 2.6, 2.6, s * 1.74]], S.skin, 22, 18) })
    wing(b, L, [[1.5, 14.6, 23.6, -1.45, 0.13], [6.0, 18.2, 23.4, -0.9, 0.11], [19.94, 28.4, 30.6, 0.85, 0.09]]); underWing(b, L, 8.2, 0.98, 4.2, 2.7, { drop: 1.2 }); underWing(b, L, 13.8, 0.98, 4.2, 2.6, { drop: 1.2 })
    wing(b, L, [[0.5, 33.6, 38.6, 0.75, 0.09], [6.4, 37.6, 39.8, 1.3, 0.08]]); fin(b, L, { r: [31.2, 38.0], t: [36.8, 39.8], y: 1.5, h: 7.7, th: 0.09, twin: false, cap: false }); b.lathe([[0, 0.12], [-1.4, 0.05], [-1.6, 0]], S.skinPlain, { pos: [L / 2 - 39.9, 1.35, 0] })
    for (const [d, h] of [[10, 0.7], [12, 0.5], [16, 0.7], [18, 0.5], [21, 0.7], [24, 0.5], [27, 0.6]]) { blade(b, L / 2 - d, -2.08, 0, h, 0.6, -1); if (d < 20) both((s) => blade(b, L / 2 - d - 0.7, -1.95, s * 0.7, h * 0.7, 0.4, -1)) } for (const d of [11, 14, 19]) blade(b, L / 2 - d, 2.07, 0, 0.5, 0.5, 1); blister(b, L / 2 - 17, 2.12, 0, 2.6, 0.4, 0.6)
    return st
  } })
const rc800 = craft('rc800', { L: 15.6, h: 1.62, nose: [2.6, -0.7], main: [8.7, 1.4, -0.75], wheel: { r: 0.3, nr: 0.2 }, mark: [5.55, 0.24, 4, 0.4],
  build(b, L, m) {
    const st = tubeSt(L, 0.96, { n: 3.6, k: 5.4, H: 0.98, B: 0.95, up: 0.5, droop: 0.36, tip: 0.16, blunt: 0.56 }); body(b, L, st); windows(b, st, L, [[[1.3, 36], [1.62, 26], [1.98, 52], [1.62, 78]], [[1.72, 25], [2.12, 22], [2.35, 46], [2.05, 52]]], 0.05); portholes(b, st, L, [4.4, 6.6, 7.6], 16, 0.34, 22); door(b, st, L, 3.3, -30, 48, 0.72)
    wing(b, L, [[0.4, 5.9, 9.3, -0.82, 0.14], [3.4, 7.35, 9.3, -0.65, 0.12], [8.2, 9.2, 10.3, -0.38, 0.1]])
    both((s) => { fanPod(b, L / 2 - 9.1, 0.42, s * 1.5, 0.48, 2.7, { core: 0.7 }); b.box(L / 2 - 10.5, 0.42, s * 1.0, 1.7, 0.16, 0.5, S.skinPlain, { c: 0.05 }) })
    fin(b, L, { r: [10.6, 14.4], t: [13.6, 15.2], y: 0.7, h: 3.1, th: 0.1, twin: false, cap: false }); wing(b, L, [[0.05, 13.0, 14.7, 2.55, 0.09], [3.05, 14.2, 15.2, 2.62, 0.09]]); fin(b, L, { r: [12.4, 14.4], t: [13.7, 14.5], y: -0.1, h: -0.8, th: 0.07, twin: false, cap: false })
    // 배 밑 카누형 레이더 덮개와 줄지어 선 신호 수집 안테나
    body(b, L, [[3.6, 0.05, -0.8, -0.95, -1.05], [4.3, 0.38, -0.7, -0.95, -1.3, 2.4, 2.4], [6.4, 0.42, -0.7, -0.95, -1.36, 2.4, 2.4], [8.0, 0.3, -0.7, -0.95, -1.24, 2.4, 2.4], [8.7, 0.05, -0.8, -0.95, -1.05]], S.radome, 24, 16)
    for (const d of [9.6, 10.2, 10.8]) both((s) => blade(b, L / 2 - d, -0.72, s * 0.35, 0.42, 0.26, -1)); for (const d of [4.6, 6.2, 8.0]) blade(b, L / 2 - d, 0.95, 0, 0.32, 0.3); blister(b, L / 2 - 5.4, 1.0, 0, 1.1, 0.2, 0.26)
    return st
  } })
const eitam = craft('eitam', { L: 29.4, h: 2.0, nose: [3.4, -1.0], main: [15.6, 2.1, -1.0], wheel: { r: 0.45, nr: 0.27 }, mark: [21.2, 0.42, 12, 0.6],
  build(b, L, m) {
    const st = [[0, 0.1, -0.1, -0.4, -0.7], [0.15, 0.6, 0.2, -0.38, -0.98], [0.8, 0.86, 0.42, -0.3, -1.12], [2.0, 0.98, 0.66, -0.2, -1.14], [3.3, 1.08, 1.12, -0.08, -1.12], [4.6, 1.19, 1.28, 0, -1.12], ...tubeSt(L, 1.2, { n: 4, k: 10, H: 1.3, B: 1.12, up: 0.45, tip: 0.3, end: 28.6 }).slice(8)]
    body(b, L, st); windows(b, st, L, [[[2.35, 40], [2.7, 28], [3.2, 50], [2.8, 80]], [[2.8, 27], [3.35, 23], [3.65, 44], [3.3, 49]], [[3.45, 23], [3.85, 22], [4.0, 42], [3.75, 44]]], 0.05)
    // 앞 동체 양옆에 붙인 두툼한 L밴드 레이더와 기수·꼬리의 둥근 S밴드 덮개
    both((s) => body(b, L, [[5.6, 0.05, 0.2, 0, -0.3, 3, 3, s * 1.1], [6.2, 0.42, 0.85, 0, -0.78, 3.2, 3.2, s * 1.02], [7.2, 0.46, 0.92, 0, -0.84, 3.2, 3.2, s * 1.02], [14.2, 0.46, 0.92, 0, -0.84, 3.2, 3.2, s * 1.02], [15.2, 0.38, 0.8, 0, -0.72, 3, 3, s * 1.02], [15.9, 0.05, 0.2, 0, -0.3, 3, 3, s * 1.1]], S.radome, 24, 20)); blister(b, L / 2 - 28.5, 0.66, 0, 2.3, 0.62, 0.62)
    wing(b, L, [[0.7, 11.4, 17.0, -0.95, 0.12], [4.6, 14.6, 17.8, -0.6, 0.1], [13.6, 20.6, 22.0, 0.25, 0.09], [14.1, 21.5, 22.5, 1.5, 0.08]])
    both((s) => { fanPod(b, L / 2 - 18.2, 0.75, s * 2.05, 0.82, 4.4, { core: 0.72 }); b.box(L / 2 - 20.4, 0.72, s * 1.2, 2.4, 0.24, 0.8, S.skinPlain, { c: 0.06 }) })
    fin(b, L, { r: [22.0, 26.8], t: [25.8, 28.2], y: 1.0, h: 4.4, th: 0.1, twin: false, cap: false }); wing(b, L, [[0.05, 25.6, 28.3, 5.35, 0.09], [5.35, 28.2, 29.3, 5.25, 0.08]]); for (const d of [8, 12, 17]) { blade(b, L / 2 - d, 1.27, 0, 0.4, 0.4); blade(b, L / 2 - d, -1.1, 0, 0.4, 0.4, -1) } blister(b, L / 2 - 10, 1.32, 0, 1.8, 0.35, 0.45)
    return st
  } })
const p1 = craft('p1', { L: 38, h: 2.6, nose: [4.3, -1.4], main: [18.6, 3.2, -1.5], wheel: big, mark: [25.6, 0.7, 4, 1], bay: [2, -2, 0.4],
  build(b, L, m) {
    const st = tubeSt(L, 1.95, { n: 5.6, k: 12, H: 2.05, B: 2.05, up: 0.66, end: 34.6 }); body(b, L, st); windows(b, st, L, W737(0.1)); door(b, st, L, 5.2); portholes(b, st, L, [6.9, 24.2], 6, 0.6, 16)
    b.lathe([[0.6, 0.36], [-0.8, 0.2], [-3.3, 0.14], [-3.6, 0]], S.skinPlain, { pos: [L / 2 - 34.3, 1.42, 0] })
    wing(b, L, [[1.5, 12.8, 20.0, -1.3, 0.13], [5.6, 14.9, 19.4, -0.9, 0.11], [17.7, 20.4, 22.2, 0.45, 0.09]]); underWing(b, L, 5.4, 0.78, 3.4, 2.2, { drop: 1.05 }); underWing(b, L, 9.6, 0.78, 3.4, 2.1, { drop: 1.05 })
    wing(b, L, [[0.5, 29.4, 33.4, 0.9, 0.09], [6.6, 32.4, 34.2, 1.35, 0.08]]); fin(b, L, { r: [26.6, 33.0], t: [32.0, 34.6], y: 1.6, h: 7.2, th: 0.09, twin: false, cap: false }); blister(b, L / 2 - 3.6, -1.75, 0, 3.4, 0.75, 1.0); blister(b, L / 2 - 8.4, 2.1, 0, 2.6, 0.4, 0.6)
    if (b.hi) both((s) => b.tube([[L / 2 - 8, -2.02, s * 0.05], [L / 2 - 8, -1.85, s * 0.8], [L / 2 - 12.2, -1.85, s * 0.8], [L / 2 - 12.2, -2.02, s * 0.05]], 0.022, S.dark, 30)); for (const [d, k] of [[7, 1], [15, 1], [22, 1], [15, -1], [24, -1]]) blade(b, L / 2 - d, k * 2.02, 0, 0.45, 0.45, k)
    both((s) => { for (const z of [12.2, 14.2]) { const q = wingAt(b, L, z, 0.4, -1); pylon(b, q.x, q.y, s * z, 1.6, 0.32) } })
    return st
  } })
// ---- 프로펠러 조기경보기·초계기 ----
/** 터보프롭 나셀 */
const turbo = (b, x, y, z, len, r, H = r * 1.25, chin = 0.6) => { body(b, 0, [[0, r * 0.62, r * 0.7, 0, -r * 0.75, 2.2, 2.2], [len * 0.08, r * 0.86, r, 0, -H * 0.95, 2.3, 2.3], [len * 0.35, r, r * 1.1, 0, -H, 2.4, 2.4], [len * 0.7, r * 0.85, r, 0, -H * 0.8, 2.3, 2.3], [len, r * 0.2, r * 0.35, 0.1, -r * 0.1]].map(([d, w, t, c, bt, nt, nb]) => [d - x, w, y + t, y + c, y + bt, nt, nb, z]), S.skin, 22, 16); b.box(x + 0.01, y - r * chin * 1.05, z, 0.12, r * 0.42, r * 0.8, S.black, { c: 0.05 }); b.cyl(x - len * 0.62, y - H * 0.55, z + Math.sign(z) * r * 0.86, r * 0.24, len * 0.18, 'x', S.hot, { seg: 14 }) }
const p3c = craft('p3c', { L: 35.61, h: 2.35, nose: [4.5, -1.1], main: [13.2, 4.75, -1.3], wheel: big, mark: [22.4, 0.62, 4, 0.9], bay: [5, -1.8, 0.4],
  build(b, L, m) {
    const st = tubeSt(L, 1.73, { n: 4.6, k: 12, H: 1.8, B: 1.8, up: 0.45, droop: 0.2, end: 31.4, blunt: 0.46 }); body(b, L, st); windows(b, st, L, [[[1.35, 48], [1.55, 36], [1.95, 52], [1.65, 80]], [[1.65, 35], [2.1, 27], [2.35, 46], [2.05, 51]], [[2.2, 26], [2.7, 24], [2.85, 42], [2.45, 45]]]); portholes(b, st, L, [6.2, 20.4], 8, 0.55, 18); door(b, st, L, 19)
    b.lathe([[0.9, 0.42], [-0.6, 0.24], [-4.0, 0.17], [-4.25, 0]], S.skinPlain, { pos: [L / 2 - 31.2, 0.9, 0] })
    wing(b, L, [[1.4, 10.6, 16.0, -1.15, 0.14], [15.19, 12.7, 14.8, 0.35, 0.11]])
    both((s) => { for (const z of [4.75, 9.9]) { const q = wingAt(b, L, z, 0, 1), x = q.x + 2.6; turbo(b, x, q.y + 0.35, s * z, 6.6, 0.62); m.rotors.push(prop(b, [x + 0.15, q.y + 0.35, s * z], 2.06, 4, { chord: 0.46, spin: 0.36 })) } for (const z of [11.6, 13.2]) { const q = wingAt(b, L, z, 0.4, -1); pylon(b, q.x, q.y, s * z, 1.5, 0.3) } })
    wing(b, L, [[0.4, 25.8, 30.2, 0.8, 0.1], [6.55, 27.9, 30.0, 1.45, 0.09]]); fin(b, L, { r: [22.6, 30.4], t: [27.4, 30.4], y: 1.1, h: 6.9, th: 0.1, twin: false, cap: false }); fin(b, L, { r: [18.6, 24.6], t: [23.2, 24.8], y: 1.7, h: 0.9, th: 0.05, twin: false, cap: false })
    ball(b, L / 2 - 1.5, -1.75, 0.32); if (b.hi) { both((s) => b.tube([[L / 2 - 7.2, -1.8, s * 0.05], [L / 2 - 7.2, -1.62, s * 0.75], [L / 2 - 11.2, -1.62, s * 0.75], [L / 2 - 11.2, -1.8, s * 0.05]], 0.022, S.dark, 30)); for (let i = 0; i < 12; i += 1) for (let k = 0; k < 4; k += 1) b.cyl(L / 2 - 17.6 - i * 0.24, -1.74, (k - 1.5) * 0.26, 0.075, 0.12, 'y', S.black, { seg: 10 }) }
    for (const [d, k] of [[6, 1], [9, 1], [16, 1], [13, -1], [24, -1]]) blade(b, L / 2 - d, k * 1.78, 0, 0.42, 0.42, k)
    return st
  } })
const e2d = craft('e2d', { L: 17.6, h: 1.95, nose: [2.7, -0.7], main: [8.2, 2.95, -0.5], wheel: { r: 0.42, nr: 0.26 }, mark: [11.2, 0.4, 0, 0.6],
  build(b, L, m) {
    const st = [[0, 0.1, 0.0, -0.15, -0.32], [0.12, 0.36, 0.2, -0.14, -0.55], [0.7, 0.66, 0.44, -0.1, -0.82], [1.6, 0.88, 0.72, -0.05, -0.98], [2.5, 1.0, 1.28, 0, -1.04], [3.3, 1.06, 1.48, 0.05, -1.06], [5, 1.08, 1.42, 0.05, -1.06], [9, 1.06, 1.3, 0.05, -1.0], [12, 0.8, 1.1, 0.1, -0.62], [14.6, 0.44, 0.84, 0.25, -0.1], [16.6, 0.16, 0.6, 0.38, 0.18]]
    body(b, L, st); windows(b, st, L, [[[1.72, 46], [1.9, 34], [2.42, 50], [2.1, 82]], [[1.98, 32], [2.6, 24], [2.9, 46], [2.5, 50]], [[2.72, 23], [3.3, 20], [3.35, 42], [3.0, 46]]], 0.05); portholes(b, st, L, [6.4, 9.2], 12, 0.36, 22)
    wing(b, L, [[1.0, 5.9, 9.5, 0.98, 0.14], [3.0, 6.0, 9.35, 1.0, 0.13], [12.28, 7.1, 8.8, 1.38, 0.11]])
    both((s) => { const z = 3.0; turbo(b, L / 2 - 3.3, 0.62, s * z, 6.4, 0.56, 0.85); m.rotors.push(prop(b, [L / 2 - 3.2, 0.62, s * z], 2.05, 8, { chord: 0.34, sweep: 1, spin: 0.38, tip: S.dark })) })
    // 상반각이 큰 수평꼬리와 네 장의 수직꼬리
    wing(b, L, [[0.2, 14.2, 16.6, 0.42, 0.08], [3.95, 14.9, 16.6, 1.1, 0.08]]); both((s) => { fin(b, L, { r: [14.4, 16.9], t: [15.4, 17.3], z: 3.95, y: 1.1, h: 1.75, th: 0.07, cap: false }); fin(b, L, { r: [14.6, 16.8], t: [15.2, 16.7], z: 3.95, y: 1.05, h: -1.1, th: 0.07, cap: false }) }); fin(b, L, { r: [14.6, 16.7], t: [15.4, 17.0], z: 1.7, y: 0.7, h: 1.75, th: 0.07, cap: false })
    // 원반 레이더 받침(지름 7.3 m)
    b.sym([[1.1, 1.3, 0.5], [-1.9, 1.2, 0.5], [0.3, 2.6, 0.22], [-1.3, 2.6, 0.22]].map(([x, y, z]) => [x + 0.3, y, z]), S.skin, { c: 0.06 }); m.rotors.push(dome(b.hi, 3.66, 0.79, [-0.2, 2.92, 0], { band: false, a: [0xc3c8ca, 0.5, 0.08, 0, 0] }))
    b.cyl(L / 2 - 14.9, -0.05, 0, 0.05, 2.0, 'x', S.steel, { rot: [0, 0, 0.22] }); for (const d of [4.6, 10.6]) blade(b, L / 2 - d, 1.32, 0, 0.3, 0.3); if (b.hi) b.cyl(L / 2 + 0.15, 0.32, 0.25, 0.05, 1.4, 'x', S.skinPlain, { seg: 12, rot: [0, 0, 0.12] })
    return st
  } })
const kj500 = craft('kj500', { L: 36, h: 2.5, nose: [5.4, -1.6], main: [15.6, 1.9, -1.4], wheel: big, mark: [8.6, 0.62, 6, 1],
  build(b, L, m) {
    const st = [[0, 0.1, -0.7, -0.9, -1.1], [0.2, 0.66, -0.25, -0.85, -1.52], [1.2, 1.28, 0.55, -0.55, -1.86], [2.6, 1.72, 1.28, -0.2, -2.0], [3.8, 1.92, 1.95, 0, -2.05], [5.6, 2.05, 2.1, 0, -2.05], [8, 2.05, 2.1, 0, -2.05], [22, 2.05, 2.1, 0, -2.0], [26, 1.85, 2.08, 0.4, -1.1], [30, 1.3, 2.0, 0.9, 0.0], [34, 0.6, 1.75, 1.2, 0.8], [35.6, 0.14, 1.5, 1.35, 1.2]]
    body(b, L, st); windows(b, st, L, [[[2.2, 42], [2.5, 32], [3.05, 48], [2.65, 82]], [[2.6, 31], [3.2, 25], [3.5, 43], [3.15, 48]], [[3.35, 24], [3.9, 22], [4.0, 39], [3.65, 42]]]); door(b, st, L, 5.4); both((s) => blister(b, L / 2 - 15.6, -1.5, s * 1.7, 9, 0.9, 0.9, S.skin))
    wing(b, L, [[1.6, 11.8, 16.6, 1.95, 0.15], [9.6, 12.4, 15.9, 1.9, 0.13], [19, 13.4, 15.4, 1.75, 0.11]])
    both((s) => { for (const z of [4.9, 9.9]) { const q = wingAt(b, L, z, 0, 1), x = q.x + 2.5; turbo(b, x, q.y - 0.15, s * z, 6.2, 0.6); m.rotors.push(prop(b, [x + 0.15, q.y - 0.15, s * z], 2.05, 6, { chord: 0.42, sweep: 0.8, spin: 0.38 })) } })
    wing(b, L, [[0.5, 30.0, 34.0, 1.75, 0.1], [6.2, 31.6, 34.0, 1.8, 0.09]]); both((s) => fin(b, L, { r: [31.4, 34.2], t: [31.9, 33.8], z: 6.0, y: 0.9, h: 2.1, th: 0.07, cap: false })); fin(b, L, { r: [27.4, 34.4], t: [32.2, 35.2], y: 1.8, h: 5.9, th: 0.1, twin: false, cap: false })
    // 돌지 않는 원반: 속에 전자주사 레이더 세 장이 삼각형으로 들어 있다
    b.sym([[L / 2 - 17.6, 2.0, 0.55], [L / 2 - 20.8, 2.0, 0.55], [L / 2 - 18.3, 3.7, 0.35], [L / 2 - 20.4, 3.7, 0.35]], S.skin, { c: 0.06 }); { const g = dome(b.hi, 4.0, 1.5, [L / 2 - 19.3, 4.3, 0], { band: false, a: S.radome, v: 0 }); m.rotors.push(g) } b.lathe([[0.3, 0.5], [-0.3, 0.6], [-0.7, 0.4], [-0.9, 0]], S.radome, { pos: [L / 2 - 19.3, 5.2, 0], rot: [0, 0, PI / 2], seg: 20 })
    both((s) => blister(b, L / 2 - 23.4, 0.4, s * 1.95, 5.2, 0.75, 0.25)); for (const [d, k] of [[8, 1], [11, 1], [9.5, -1], [25, 1]]) blade(b, L / 2 - d, k * 2.05, 0, 0.45, 0.45, k); blister(b, L / 2 - 9.6, 2.1, 0, 1.6, 0.35, 0.5)
    return st
  } })
const a50 = craft('a50', { L: 46.59, h: 3.3, nose: [6.4, -1.9], main: [22.4, 2.9, -1.9], wheel: { r: 0.62, nr: 0.52 }, mark: [11.6, 0.9, 8, 1.4],
  build(b, L, m) {
    const st = [[0, 0.1, -0.3, -0.7, -1.0], [0.25, 0.8, 0.15, -0.65, -1.5], [1.4, 1.5, 0.95, -0.4, -2.05], [2.8, 1.98, 1.6, -0.1, -2.3], [4.2, 2.25, 2.3, 0, -2.38], [6, 2.4, 2.45, 0, -2.4], [9, 2.4, 2.45, 0, -2.4], [30, 2.4, 2.45, 0, -2.35], [35, 2.1, 2.45, 0.5, -1.2], [40, 1.4, 2.3, 1.2, 0.2], [44.5, 0.55, 2.0, 1.55, 1.1], [45.4, 0.14, 1.8, 1.62, 1.45]]
    body(b, L, st); windows(b, st, L, [[[2.45, 44], [2.75, 33], [3.4, 49], [2.95, 82]], [[2.85, 32], [3.45, 26], [3.8, 44], [3.5, 49]], [[3.6, 25], [4.2, 22], [4.3, 39], [3.95, 43]]]); door(b, st, L, 6.4); blister(b, L / 2 - 2.2, -1.75, 0, 3.8, 0.8, 1.2)
    both((s) => blister(b, L / 2 - 21.4, -1.9, s * 2.1, 13, 1.0, 1.1, S.skin))
    wing(b, L, [[1.8, 14.0, 23.2, 2.35, 0.13], [9.4, 18.6, 24.2, 1.95, 0.11], [25.2, 27.3, 30.0, 1.1, 0.1]]); underWing(b, L, 6.4, 0.95, 5.2, 3.3, { drop: 1.5 }); underWing(b, L, 10.7, 0.95, 5.2, 3.2, { drop: 1.5 })
    fin(b, L, { r: [34.4, 43.0], t: [40.2, 45.2], y: 2.0, h: 7.6, th: 0.1, twin: false, cap: false }); wing(b, L, [[0.1, 39.4, 45.2, 9.55, 0.1], [8.7, 44.2, 46.5, 9.2, 0.09]])
    both((s) => b.poly([[L / 2 - 29.4, 2.2, s * 1.4], [L / 2 - 32.4, 2.2, s * 1.4], [L / 2 - 30.4, 5.5, s * 0.75], [L / 2 - 32.2, 5.5, s * 0.75], [L / 2 - 29.4, 2.2, s * 1.1], [L / 2 - 32.4, 2.2, s * 1.1], [L / 2 - 30.4, 5.5, s * 0.55], [L / 2 - 32.2, 5.5, s * 0.55]], S.skin, { c: 0.05 })); m.rotors.push(dome(b.hi, 5.1, 2.0, [L / 2 - 31.2, 6.2, 0], { band: true, v: 0.6 }))
    wing(b, L, [[1.6, 33.6, 38.6, -0.2, 0.05], [3.9, 35.6, 38.9, -0.45, 0.05]]); blister(b, L / 2 - 9, 2.6, 0, 3.6, 0.6, 0.8); for (const [d, k] of [[13, 1], [16, -1], [26, -1]]) blade(b, L / 2 - d, k * 2.4, 0, 0.55, 0.55, k)
    return st
  } })

// ---- 고고도 유인 정찰기 ----
const u2 = craft('u2', { L: 19.2, h: 1.65, mark: [11.9, 0.32, 6, 0.6],
  legs(L) { // 동체 밑에 앞뒤로 놓인 두 다리, 날개 밑 보조 바퀴
    const b = new Bag(true), wheel = (x, z, r, top, w) => { b.cyl(x, (top - 1.65 + r) / 2, z, 0.06, top + 1.65 - r, 'y', S.white, { seg: 12 }); both((k) => b.lathe([[-w, r * 0.5], [-w, r * 0.9], [-w * 0.5, r], [w * 0.5, r], [w, r * 0.9], [w, r * 0.5]], S.rubber, { pos: [x, r - 1.65, z + k * w * 1.3], rot: [0, -PI / 2, 0], seg: 24 })) }
    wheel(L / 2 - 8.2, 0, 0.36, -0.7, 0.12); wheel(L / 2 - 15.2, 0, 0.18, -0.4, 0.07); both((s) => { b.cyl(L / 2 - 9.6, -0.55, s * 9.2, 0.03, 1.8, 'y', S.steel, { seg: 8 }); b.cyl(L / 2 - 9.6, -1.47, s * 9.2, 0.17, 0.08, 'z', S.rubber, { seg: 18 }) }); return b.build()
  },
  build(b, L, m) {
    const st = [[0, 0.05, 0.02, -0.05, -0.12], [0.5, 0.26, 0.22, -0.05, -0.34], [1.6, 0.46, 0.48, -0.02, -0.58], [3, 0.6, 0.66, 0, -0.72], [4.6, 0.7, 0.74, 0, -0.78], [6.5, 0.74, 0.76, 0, -0.78], [11, 0.76, 0.78, 0, -0.78], [14.5, 0.68, 0.74, 0, -0.68], [17.6, 0.56, 0.6, 0.02, -0.54], [19.0, 0.48, 0.5, 0.02, -0.46]]
    body(b, L, st); hood(b, L, [[2.6, 0.12, 0.02, 0.5], [3.0, 0.38, 0.32, 0.52], [3.7, 0.5, 0.62, 0.56], [4.6, 0.5, 0.62, 0.6], [5.4, 0.34, 0.3, 0.64]], { frames: [3.45], flat: 3.4, seat: [2.8, 5.2], rail: 0.05 })
    both((s) => duct(b, L, [[5.4, 0.3, 0.46, -0.02, -0.5, 2.3, 2.3, s * 0.88], [6.6, 0.34, 0.5, -0.02, -0.54, 2.3, 2.3, s * 0.82], [9.5, 0.3, 0.5, -0.02, -0.5, 2.2, 2.2, s * 0.62], [11.5, 0.1, 0.3, 0, -0.3, 2, 2, s * 0.62]], { rake: 0.1, yaw: 0.12 }))
    wing(b, L, [[0.6, 7.6, 11.4, 0.02, 0.1], [15.7, 9.0, 10.3, 0.42, 0.09]]); wing(b, L, [[0.2, 16.6, 18.3, 0.32, 0.08], [3.0, 17.1, 18.2, 0.4, 0.08]]); fin(b, L, { r: [14.6, 18.7], t: [17.0, 19.1], y: 0.5, h: 2.7, th: 0.08, twin: false, cap: false }); nozzle(b, L, 18.7, 0.5, 0.42, 0, 0.02, { petals: 0, surf: S.hot })
    // 날개 밑 큰 통(슈퍼포드)과 등 위 위성통신 덮개
    both((s) => { const q = wingAt(b, L, 3.35, 0.35); b.lathe([[4.0, 0], [3.5, 0.2], [2.4, 0.4], [0.4, 0.44], [-1.8, 0.36], [-3.4, 0.12], [-3.7, 0]], S.skin, { pos: [q.x + 0.4, q.y - 0.12, s * 3.35], seg: 28 }) }); body(b, L, [[8.2, 0.05, 0.8, 0.7, 0.5], [8.8, 0.42, 1.22, 0.75, 0.5], [10.4, 0.5, 1.42, 0.75, 0.5], [12.2, 0.4, 1.16, 0.75, 0.5], [13.4, 0.05, 0.8, 0.7, 0.5]], S.skinPlain, 22, 14)
    m.nozzles.push([L / 2 - 19.1, 0.02, 0, 0.3, 2.2]); for (const d of [7.2, 9, 10.6, 12]) blade(b, L / 2 - d, -0.76, 0, 0.3, 0.3, -1); if (b.hi) b.cyl(L / 2 + 0.15, -0.05, 0, 0.02, 0.6, 'x', S.steel, { seg: 8 })
    return st
  } })
const sr71 = craft('sr71', { L: 32.74, h: 1.85, nose: [9.8, -0.7], main: [19.6, 2.6, -0.4], wheel: { r: 0.38, nr: 0.3 }, mark: null,
  build(b, L, m) {
    // 옆 모서리가 날카로운 납작한 동체(차인)가 기수부터 날개까지 이어진다
    const st = [[1.6, 0.04, 0.06, 0, -0.05, 2, 2, 0, 0.9], [2.6, 0.38, 0.28, 0, -0.24, 2, 2, 0, 0.9], [4.6, 0.92, 0.6, 0, -0.46, 2, 2, 0, 0.9], [7, 1.28, 0.86, 0, -0.62, 2, 2, 0, 0.9], [10, 1.6, 1.0, 0, -0.74, 2, 2, 0, 0.88], [14, 1.9, 0.95, 0, -0.78, 2, 2, 0, 0.86], [19, 1.6, 0.88, 0, -0.74, 2, 2, 0, 0.7], [25, 0.95, 0.72, 0, -0.55, 2, 2, 0, 0.4], [30, 0.4, 0.36, 0, -0.24, 2, 2, 0, 0], [32.5, 0.05, 0.05, 0, -0.05]]
    b.cyl(L / 2 - 0.9, 0, 0, 0.035, 1.8, 'x', S.skinDark, { seg: 10 }); body(b, L, st, S.skin, 44, 60)
    hood(b, L, [[5.6, 0.08, 0.02, 0.66], [6.1, 0.34, 0.26, 0.7], [6.9, 0.44, 0.42, 0.76], [7.8, 0.42, 0.38, 0.82], [9.0, 0.44, 0.4, 0.88], [10.4, 0.3, 0.16, 0.92]], { frames: [6.55, 8.1, 8.4], flat: 6.5, seat: [5.9, 9.8], rail: 0.05 })
    wing(b, L, [[1.3, 13.6, 29.6, 0, 0.026], [4.0, 18.4, 29.4, 0, 0.03], [6.2, 22.4, 28.9, -0.02, 0.03], [8.1, 25.6, 28.4, -0.12, 0.03], [8.47, 26.6, 28.0, -0.16, 0.03]])
    both((s) => {
      const z = s * 4.55, X = (d) => L / 2 - d
      b.lathe([[X(16.6), 0.74], [X(16.75), 0.8], [X(18.4), 0.94], [X(23), 0.98], [X(27.6), 0.92], [X(29.2), 0.82], [X(29.25), 0.74], [X(28.0), 0.72]], S.skin, { pos: [0, 0, z], seg: 40 }); b.lathe([[X(16.65), 0.73], [X(18.0), 0.68], [X(18.05), 0.01]], S.black, { pos: [0, 0, z], seg: 30 })
      b.lathe([[X(15.0), 0], [X(16.6), 0.46], [X(17.6), 0.6], [X(18.0), 0.6]], S.skinDark, { pos: [0, 0, z], seg: 30 }); b.lathe([[X(29.1), 0.8], [X(30.1), 0.66], [X(30.1), 0.6], [X(29.2), 0.62], [X(29.1), 0.01]], S.hot, { pos: [0, 0, z], seg: 30 }); m.nozzles.push([X(29.7), 0, z, 0.58, 8])
      foilFin(b, L, z, s)
    })
    if (b.hi) probes(b, L, [[4.0, -0.1, 0.7]])
    return null
  } })
/** SR-71의 안쪽으로 기운 전체 가동 수직꼬리 */
function foilFin(b, L, z, s) { b.at(0, 0, 0, () => { const q = new Bag(b.hi); q.wings = null; const r = [24.6, 28.8], t = [27.0, 29.0], y0 = 0.85, h = 2.85, k = -0.26 * s; const sec = (u) => { const d0 = lerp(r[0], t[0], u), d1 = lerp(r[1], t[1], u), y = y0 + h * u, zz = z + k * h * u; return [[L / 2 - d0, y, zz], [L / 2 - lerp(d0, d1, 0.45), y, zz + 0.09 * (1 - u * 0.5)], [L / 2 - d1, y, zz], [L / 2 - lerp(d0, d1, 0.45), y, zz - 0.09 * (1 - u * 0.5)]] }; b.loft([sec(0), sec(0.5), sec(1)], S.skin, { flat: true }) }) }

// ---- 무인정찰기 ----
/** 글로벌호크 꼴: 고래 머리, 등 위 엔진, V 꼬리, 아주 긴 날개 */
const hawk = (id, o = {}) => craft(id, { L: 14.5, h: 1.75, nose: [3.2, -0.6], main: [7.9, 1.6, -0.5], wheel: { r: 0.34, nr: 0.26 }, mark: [6.6, 0.32, -4, 0.45],
  build(b, L, m) {
    const f = o.fat ?? 1, st = [[0, 0.08, 0.1, -0.05, -0.2], [0.25, 0.46 * f, 0.62, 0, -0.52], [1.2, 0.72 * f, 1.12 * f, 0.05, -0.76], [2.4, 0.76 * f, 1.18 * f, 0.05, -0.84], [4.2, 0.74, 0.86, 0, -0.84], [6, 0.72, 0.72, 0, -0.8], [9, 0.68, 0.68, 0, -0.68], [12, 0.44, 0.5, 0.06, -0.36], [13.6, 0.24, 0.34, 0.1, -0.1]]
    b.radome = 0; body(b, L, st)
    wing(b, L, [[0.5, 5.9, 7.9, -0.35, 0.15], [4.8, 6.4, 7.8, -0.2, 0.13], [19.95, 7.65, 8.35, 0.22, 0.11]])
    // 등 위 엔진: 앞은 둥근 입구, 뒤는 짧은 배기관
    duct(b, L, [[7.2, 0.5, 1.5, 1.02, 0.6, 2.2, 2.4], [8.4, 0.62, 1.62, 1.0, 0.4, 2.1, 2.2], [10.6, 0.56, 1.46, 0.92, 0.3, 2, 2], [12.4, 0.4, 1.16, 0.8, 0.3, 2, 2]], { rake: 0.1 }); b.cyl(L / 2 - 12.5, 0.78, 0, 0.36, 0.3, 'x', S.hot, { seg: 24 }); b.cyl(L / 2 - 12.67, 0.78, 0, 0.3, 0.02, 'x', S.black, { seg: 24 }); m.nozzles.push([L / 2 - 12.7, 0.78, 0, 0.2, 1.2])
    fin(b, L, { r: [11.6, 13.3], t: [13.0, 14.1], z: 0.32, y: 0.32, h: 3.1, cant: 0.66, th: 0.09, cap: false })
    ball(b, L / 2 - 1.0, -0.8, 0.27); blister(b, L / 2 - 4.7, -0.86, 0, 3.4, 0.3, 0.48); if (!o.plain) { both((s) => blister(b, L / 2 - 5.0, -0.45, s * 0.72, 1.8, 0.2, 0.12)); blade(b, L / 2 - 9.2, -0.66, 0, 0.35, 0.3, -1) }
    return st
  } })
const rq4 = hawk('rq4'), saet4 = hawk('saet4', { fat: 0.94, plain: true })
/** 전익기 RQ-170: 등 위 혹과 배 밑 덮개 */
const rq170 = craft('rq170', { small: true, L: 4.6, h: 1.0, nose: [0.9, -0.3], main: [2.6, 1.1, -0.1], wheel: { r: 0.24, nr: 0.2 },
  build(b, L, m) {
    const X = (d) => L / 2 - d, zs = b.hi ? [0, 0.3, 0.7, 1.15, 1.7, 2.6, 3.6, 4.8, 5.6, 5.8] : [0, 0.7, 1.7, 3.6, 5.8]
    both((s) => b.loft(zs.map((z) => {
      const d0 = z * 0.56, d1 = z < 1.7 ? lerp(4.6, 3.0, z / 1.7) : lerp(3.0, 4.15, (z - 1.7) / 4.1), c = Math.max(0.35, d1 - d0), up = 0.52 * Math.exp(-((z / 1.0) ** 2)) + 0.05 * c, dn = 0.4 * Math.exp(-((z / 1.1) ** 2)) + 0.03 * c, n = b.hi ? 14 : 6, a = [], u2 = []
      for (let i = 0; i <= n; i += 1) { const u = i / n, v = Math.sin(PI * u ** 0.6) ** 0.85; a.push([X(d0 + c * u), v * up, s * z]); if (i > 0 && i < n) u2.push([X(d0 + c * u), -v * dn, s * z]) }
      return [...a, ...u2.reverse()]
    }), S.skin))
    body(b, L, [[0.75, 0.05, 0.42, 0.3, 0.1], [1.2, 0.42, 0.72, 0.4, 0.1], [2.2, 0.44, 0.76, 0.4, 0.1], [3.6, 0.3, 0.42, 0.25, 0.1]], S.skin, 24, 12); b.box(X(0.92), 0.5, 0, 0.12, 0.22, 0.6, S.black, { c: 0.05 }); both((s) => { blister(b, X(1.75), 0.24, s * 1.0, 1.4, 0.3, 0.32, S.skin); blister(b, X(2.0), -0.12, s * 1.05, 1.5, 0.24, 0.3, S.skin) }); b.box(X(4.3), 0.06, 0, 0.3, 0.05, 0.6, S.hot, { c: 0 }); ball(b, X(0.72), -0.36, 0.13)
    return null
  } })
/** 리퍼 꼴 무인기 공통 뼈대 */
const pusher = (id, o) => craft(id, { small: true, L: o.L, h: o.h, nose: [o.L * 0.17, -o.r * 0.6], main: [o.L * 0.53, o.r * 2.4, -o.r * 0.4], wheel: { r: 0.24, nr: 0.2, twin: false }, mark: [o.md ?? o.L * 0.62, o.mr ?? 0.2, 2, 0.3],
  build(b, L, m) {
    const r = o.r, bh = o.bulb ?? 1.25, st = [[0, r * 0.03, r * 0.02, -r * 0.05, -r * 0.1], [L * 0.004, r * 0.32, r * 0.36, -r * 0.05, -r * 0.4], [L * 0.013, r * 0.52, r * 0.62 * bh, 0, -r * 0.6], [L * 0.03, r * 0.7, r * 0.85 * bh, 0, -r * 0.75], [L * 0.13, r * 1.05, r * 1.15 * bh, 0, -r], [L * 0.26, r, r * 1.05, 0, -r], [L * 0.55, r * 0.92, r * 0.95, 0, -r * 0.92], [L * 0.8, r * 0.95, r, 0.02, -r * 0.8], [L * 0.94, r * 0.62, r * 0.7, 0, -r * 0.55], [L * 0.965, r * 0.4, r * 0.45, 0, -r * 0.4]]
    body(b, L, st, S.skin, 26, 30); ball(b, L / 2 - L * 0.1, -r * 1.15, o.eye ?? r * 0.55)
    wing(b, L, o.wing); if (o.vee) fin(b, L, { cap: false, th: 0.09, ...o.vee }); if (o.vent) fin(b, L, { cap: false, th: 0.08, twin: false, ...o.vent }); o.more?.(b, L, m, st)
    if (o.scoop) { body(b, L, [[L * 0.64, r * 0.2, r * 1.1, r * 0.9, r * 0.6], [L * 0.69, r * 0.6, r * 1.55, r, r * 0.6], [L * 0.86, r * 0.45, r * 1.1, r * 0.8, r * 0.4]], S.skin, 18, 8); b.box(L / 2 - L * 0.655, r * 1.2, 0, 0.05, r * 0.42, r * 0.7, S.black, { c: 0.02 }) }
    m.rotors.push(prop(b, [L / 2 - L * 0.97, 0, 0], o.pr, o.blades ?? 3, { chord: o.pr * 0.17, spin: r * 0.42, back: true, v: 60 }))
    for (const [z, len, rr] of o.arms ?? []) both((s) => { const q = wingAt(b, L, z, 0.4, -1); pylon(b, q.x, q.y, s * z, len * 0.5, 0.16); store(b, q.x + 0.05, q.y - 0.16 - rr * 1.4, s * z, len, rr, { surf: S.dark, fins: 0.8 }) })
    return st
  } })
const muav = pusher('muav', { L: 13, h: 1.35, r: 0.62, bulb: 1.4, wing: [[0.5, 5.4, 7.3, -0.32, 0.15], [12.5, 6.3, 7.1, 0.12, 0.12]], vee: { r: [10.3, 11.9], t: [11.5, 12.5], z: 0.35, y: 0.2, h: 2.4, cant: 0.75 }, vent: null, scoop: true, pr: 1.25, blades: 5, mr: 0.24, more: (b, L) => blister(b, L / 2 - 4.3, -0.68, 0, 2.4, 0.26, 0.4) })
const wl2 = pusher('wl2', { L: 11, h: 1.5, r: 0.55, bulb: 1.3, wing: [[0.4, 4.6, 6.2, -0.2, 0.15], [10.1, 5.5, 6.1, 0.35, 0.12], [10.25, 5.75, 6.15, 0.85, 0.09]], vee: { r: [8.6, 10.0], t: [9.6, 10.4], z: 0.3, y: 0.2, h: 3.1, cant: 0.72 }, vent: { r: [8.7, 10.0], t: [9.4, 10.1], y: -0.3, h: -0.75 }, scoop: true, pr: 1.2, blades: 3, arms: [[1.9, 1.8, 0.09], [3.1, 1.8, 0.09]] })
const orion = pusher('orion', { L: 8, h: 1.15, r: 0.42, bulb: 1.3, eye: 0.26, wing: [[0.35, 3.3, 4.5, -0.1, 0.15], [8, 3.9, 4.4, 0.18, 0.12]], vee: { r: [6.3, 7.3], t: [6.9, 7.6], z: 0.2, y: 0.15, h: 2.2, cant: 0.7 }, pr: 0.95, blades: 2, arms: [[1.5, 1.1, 0.08]], mr: 0.17 })
/** 쌍동체형: 꼬리 붐 두 개 */
const twin = (id, o) => craft(id, { small: true, L: o.L, h: o.h, nose: [o.pod * 0.2, -o.r * 0.5], main: [o.mainD ?? o.pod * 0.75, o.r * 2, -o.r * 0.2], wheel: { r: o.wr ?? 0.2, nr: (o.wr ?? 0.2) * 0.8, twin: false }, mark: [o.pod * 0.52, o.mr ?? 0.15, 4, 0.3],
  build(b, L, m) {
    const r = o.r, P = o.pod, st = [[0, r * 0.03, r * 0.03, 0, -r * 0.03], [P * 0.006, r * 0.27, r * 0.3, 0, -r * 0.28], [P * 0.022, r * 0.47, r * 0.53, 0, -r * 0.5], [P * 0.05, r * 0.66, r * 0.76, 0, -r * 0.7], [P * 0.11, r * 0.84, r * 0.98, 0, -r * 0.89], [P * 0.2, r * 0.95, r * 1.08 * (o.bulb ?? 1), 0, -r], [P * 0.5, r, r * 1.02, 0, -r], [P * 0.82, r * 0.9, r * 0.95, 0, -r * 0.85], [P, r * 0.5, r * 0.6, 0.02, -r * 0.45]]
    body(b, L, st, S.skin, 26, 26); if (o.eye) ball(b, L / 2 - P * 0.24, -r * 1.1, o.eye); wing(b, L, o.wing)
    both((s) => { const [d0, d1, z, y] = o.boom; b.lathe([[0.3, 0], [0.15, o.br * 0.7], [-0.1, o.br], [-(d1 - d0), o.br * 0.7], [-(d1 - d0) - 0.05, 0]], S.skin, { pos: [L / 2 - d0, y, s * z], seg: 16 }) }); o.tail(b, L); o.more?.(b, L, m)
    if (b.hi) for (const d of [P * 0.4, P * 0.62]) blade(b, L / 2 - d, r, 0, 0.18, 0.14)
    m.rotors.push(prop(b, [L / 2 - P - 0.12, 0.02, 0], o.pr, o.blades ?? 2, { chord: o.pr * 0.17, spin: r * 0.3, back: true, v: 60 })); for (const [z, len, rr] of o.arms ?? []) both((s) => { const q = wingAt(b, L, z, 0.35, -1); pylon(b, q.x, q.y, s * z, len * 0.5, 0.1); store(b, q.x + 0.05, q.y - 0.1 - rr * 1.5, s * z, len, rr, { surf: S.dark, fins: 0.8 }) })
    return st
  } })
const tb2 = twin('tb2', { L: 6.5, pod: 4.6, h: 0.98, r: 0.36, wing: [[0.3, 2.5, 3.6, 0.02, 0.15], [1.6, 2.55, 3.55, 0.05, 0.14], [6, 2.95, 3.35, 0.35, 0.11]], boom: [2.6, 6.2, 1.45, 0.05], br: 0.09, eye: 0.23, pr: 0.8, arms: [[1.0, 1.0, 0.08], [2.2, 1.0, 0.08]],
  tail(b, L) { both((s) => { const z = 1.45, q = (u) => { const zz = lerp(z, 0.02, u), y = lerp(0.05, 1.05, u), d0 = lerp(5.6, 5.8, u), c = lerp(0.72, 0.62, u), k = 0.045; return [[L / 2 - d0, y, s * zz], [L / 2 - d0 - c * 0.35, y + k * 0.7, s * (zz + k * 0.7)], [L / 2 - d0 - c, y, s * zz], [L / 2 - d0 - c * 0.35, y - k * 0.7, s * (zz - k * 0.7)]] }; b.loft([q(0), q(0.5), q(1)], S.skin) }) } })
const boxTail = (z, y, d0, d1, h, c = 0.8) => (b, L) => { wing(b, L, [[0.02, d0 + 0.15, d1, y, 0.09], [z, d0 + 0.15, d1, y, 0.09]]); fin(b, L, { r: [d0 - c * 0.25, d1], t: [d0 + c * 0.3, d1 + 0.05], z, y, h, th: 0.08, cap: false }); fin(b, L, { r: [d0, d1], t: [d0 + c * 0.25, d1], z, y, h: -h * 0.4, th: 0.08, cap: false }) }
const heron = twin('heron', { L: 8.5, pod: 5.6, h: 1.05, r: 0.44, bulb: 1.15, wing: [[0.3, 3.0, 4.2, 0.36, 0.15], [1.7, 3.05, 4.15, 0.38, 0.14], [8.3, 3.55, 4.1, 0.5, 0.12]], boom: [3.2, 8.2, 1.6, 0.3], br: 0.11, eye: 0.3, pr: 0.9, tail: boxTail(1.6, 0.32, 7.4, 8.4, 1.15), more: (b, L) => blister(b, L / 2 - 2.9, -0.5, 0, 1.5, 0.2, 0.34) })
const rq101 = twin('rq101', { L: 4.7, pod: 3.2, h: 0.62, r: 0.27, wr: 0.13, wing: [[0.2, 1.55, 2.25, 0.24, 0.14], [3.2, 1.62, 2.2, 0.34, 0.12]], boom: [1.8, 4.5, 0.66, 0.2], br: 0.045, eye: 0.17, pr: 0.42, mr: 0.1, tail: boxTail(0.66, 0.2, 4.05, 4.65, 0.56, 0.5) })
/** 샹룽: 앞날개와 뒷날개 끝이 이어진 마름모꼴 날개 */
const wz7 = craft('wz7', { L: 14.33, h: 1.6, nose: [2.6, -0.6], main: [7.4, 1.5, -0.5], wheel: { r: 0.34, nr: 0.24 }, mark: [5.0, 0.32, 0, 0.45],
  build(b, L, m) {
    const st = [[0, 0.06, 0.0, -0.1, -0.24], [0.25, 0.38, 0.44, -0.05, -0.5], [1.4, 0.64, 0.86, 0, -0.72], [3, 0.7, 0.9, 0, -0.78], [6, 0.72, 0.8, 0, -0.78], [9.5, 0.7, 0.76, 0, -0.7], [12.4, 0.52, 0.62, 0.08, -0.38], [13.7, 0.34, 0.46, 0.1, -0.2]]
    body(b, L, st); wing(b, L, [[0.5, 4.9, 7.0, -0.45, 0.12], [8.0, 9.0, 10.3, 0.1, 0.1], [12.43, 11.4, 12.2, 0.42, 0.09]])
    fin(b, L, { r: [10.6, 13.6], t: [12.6, 14.2], y: 0.5, h: 3.3, th: 0.09, twin: false, cap: false })
    // 꼬리 위에서 앞으로 뻗어 앞날개와 만나는 뒷날개
    wing(b, L, [[0.05, 12.7, 14.1, 3.5, 0.09], [4.2, 11.7, 12.8, 2.6, 0.09], [8.0, 10.75, 11.6, 1.3, 0.09], [9.3, 10.4, 11.2, 0.4, 0.08]])
    duct(b, L, [[7.0, 0.42, 1.3, 0.95, 0.6, 2.2, 2.4], [8.4, 0.52, 1.42, 0.92, 0.4], [11, 0.44, 1.16, 0.75, 0.3], [13.2, 0.32, 0.8, 0.5, 0.2]], { rake: 0.1 }); nozzle(b, L, 13.5, 0.4, 0.32, 0, 0.14, { petals: 0, surf: S.hot }); m.nozzles.push([L / 2 - 13.9, 0.14, 0, 0.22, 1.4]); ball(b, L / 2 - 1.5, -0.78, 0.24); blister(b, L / 2 - 4.3, -0.8, 0, 2.6, 0.24, 0.42)
    return st
  } })

export const RECON_AIR = { e737, p8, e3, rc135, rc800, eitam, p1, p3c, e2d, kj500, a50, u2, sr71, rq4, saet4, rq170, muav, wl2, orion, tb2, heron, rq101, wz7 }

/** 폭격기·급유기 모음(more/more-air.js)이 같은 부품으로 짓도록 내보낸다 */
export { craft, norm, tubeSt, skinAt, patch, windows, portholes, door, fanPod, underWing, prop, turbo, blade, blister, ball, W737, W707, big }
