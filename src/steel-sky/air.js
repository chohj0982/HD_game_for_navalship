// 공중 무기 3D. 길이·날개폭·높이는 공개 제원, 평면형·꼬리·흡입구는 공개 3면도에서 보이는 겉모습만 단순화했다.
// 기수 +x, 위 +y. 설정에서 d는 기수 끝에서 뒤로 잰 거리(m).
import { fit } from './scale.js'
import * as THREE from 'three'
import { Bag, S, both } from './kit.js'
import { ah64, ka52, md500 } from './attack.js'
import { stealthBody } from './facet.js'
import { HELIS } from './flight/helis.js'

const lerp = (a, b, t) => a + (b - a) * t
const G = {
  gold: [0x6b4a1c, 0.05, 0.85, 0, 0], tint: [0x1a2226, 0.04, 0.55, 0, 0],
}

/** 단면 하나: 위아래 지수가 다른 초타원. 반환 [[x,y,z]...] 닫힌 고리 */
function ring(x, s, n) {
  const p = []
  const f = (v, e) => Math.sign(v) * Math.abs(v) ** (2 / e)
  for (let i = 0; i < n; i += 1) {
    const a = i / n * Math.PI * 2
    const c = Math.cos(a), sn = Math.sin(a)
    const e = sn >= 0 ? s.nt : s.nb
    const k = s.k ?? 0, z = f(c, e) * (1 - k) + c * k, y = f(sn, e) * (1 - k) + Math.sign(sn) * (1 - Math.abs(c) ** (sn >= 0 ? 1.7 : 2.1)) * k // k: 옆 모서리가 날카로운 스텔스 단면
    p.push([x + (s.rake ?? 0) * f(sn, e) - (s.yaw ?? 0) * f(c, e) * Math.sign(s.z || 1), s.c + y * (sn >= 0 ? s.t - s.c : s.c - s.b), (s.z ?? 0) + z * s.w])
  }
  return p
}
const KEYS = ['w', 't', 'c', 'b', 'nt', 'nb', 'z', 'k']
/** 단면 목록을 부드럽게 이어 붙인다. st: [d, w, t, c, b, nt=2, nb=2, z=0] */
function stations(L, st, steps) {
  const a = st.map(([d, w, t, c, b, nt = 2, nb = 2, z = 0, k = 0]) => ({ d, w, t, c, b, nt, nb, z, k }))
  const out = []
  for (let i = 0; i < a.length - 1; i += 1) {
    const k = Math.max(1, Math.round((a[i + 1].d - a[i].d) / (a.at(-1).d - a[0].d) * steps))
    for (let j = 0; j < k + (i === a.length - 2 ? 1 : 0); j += 1) {
      const t = j / k
      const s = {}
      for (const q of KEYS) {
        const slope = (m) => (m <= 0 || m >= a.length - 1 ? (a[Math.min(m + 1, a.length - 1)][q] - a[Math.max(m - 1, 0)][q]) / (a[Math.min(m + 1, a.length - 1)].d - a[Math.max(m - 1, 0)].d) : (() => {
          const l = (a[m][q] - a[m - 1][q]) / (a[m].d - a[m - 1].d), r = (a[m + 1][q] - a[m][q]) / (a[m + 1].d - a[m].d)
          return l * r <= 0 ? 0 : 2 * l * r / (l + r)
        })())
        const h = a[i + 1].d - a[i].d
        const m0 = slope(i) * h, m1 = slope(i + 1) * h
        const t2 = t * t, t3 = t2 * t
        s[q] = (2 * t3 - 3 * t2 + 1) * a[i][q] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * a[i + 1][q] + (t3 - t2) * m1
      }
      out.push([L / 2 - lerp(a[i].d, a[i + 1].d, t), s])
    }
  }
  return out
}
/** 옆 모서리를 살린 껍질: 위판과 아래판을 따로 이어 모서리에서 빛이 꺾이게 한다 */
function shell(b, rings, surf) {
  const n = rings[0].length, h = n / 2
  for (const [a, sg] of [[0, 1], [h, -1]]) {
    const pos = [], idx = []
    for (const r of rings) for (let j = 0; j <= h; j += 1) pos.push(...r[(a + j) % n])
    for (let i = 0; i < rings.length - 1; i += 1) for (let j = 0; j < h; j += 1) { const p = i * (h + 1) + j, q = p + 1, u = p + h + 1, v = u + 1; idx.push(p, q, u, q, v, u) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    const m = (rings.length >> 1) * (h + 1) + (h >> 1); if (g.attributes.normal.getY(m) * sg < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals() }
    b.push(g, surf)
  }
  const r = rings[0], c = r.reduce((q, p) => q.map((v, i) => v + p[i] / n), [0, 0, 0]); b.loft([r.map((p) => [c[0] + 0.03, c[1] + (p[1] - c[1]) * 0.2, c[2] + (p[2] - c[2]) * 0.2]), r], surf)
}
function body(b, L, st, surf = S.skin, n = 36, steps = 46) {
  const sharp = st.some((q) => q[8])
  const m = b.hi ? n : 14
  const rings = stations(L, st, b.hi ? steps : 14).map(([x, s]) => ring(x, s, m))
  if (b.hi && b.radome && st[0][0] < 0.5 && surf === S.skin) {
    // 기수 레이돔은 전파가 통하는 다른 재질이라 색과 이음선이 다르다
    const k = rings.findIndex((r) => r[0][0] < L / 2 - b.radome)
    const skin = (r, f) => (sharp ? shell(b, r, f) : b.loft(r, f))
    skin(rings.slice(0, k + 1), b.noseSurf ?? S.nose)
    const e = rings[k], c = e.reduce((q, v) => [0, q[1] + v[1] / m, q[2] + v[2] / m], [0, 0, 0])
    b.loft([0.008, -0.008].map((dx) => e.map((v) => [v[0] + dx, c[1] + (v[1] - c[1]) * 1.004, c[2] + (v[2] - c[2]) * 1.004])), S.dark, { caps: false })
    return skin(rings.slice(k), surf)
  }
  return sharp && b.hi ? shell(b, rings, surf) : b.loft(rings, surf)
}
/** 흡입구 덕트: 앞 고리에 어두운 입구를 낸다 */
function duct(b, L, st, { rake = 0.25, yaw = 0, surf = S.skin } = {}) {
  if (st[1][7]) b.flank ??= [st[1][0], (st[1][2] + st[1][4]) / 2 + 0.05, Math.abs(st[1][7]) + st[1][1]]
  const m = b.hi ? 44 : 12
  const list = stations(L, st, b.hi ? 18 : 6)
  const rings = list.map(([x, s], i) => ring(x, { ...s, rake: rake * Math.max(0, 1 - i / 7), yaw: yaw * Math.max(0, 1 - i / 7) }, m))
  b.loft(rings, surf, b.hi ? { caps: false } : {})
  const f = rings[0]
  const c = f.reduce((q, p) => [q[0] + p[0] / m, q[1] + p[1] / m, q[2] + p[2] / m], [0, 0, 0])
  const inset = (k, dx) => f.map((p) => [c[0] + (p[0] - c[0]) * k + dx, c[1] + (p[1] - c[1]) * k, c[2] + (p[2] - c[2]) * k])
  if (!b.hi) { b.loft([inset(0.9, 0.03), inset(0.9, -0.03)], S.black); return }
  // 속이 빈 통로: 입구 안벽은 밝고 안으로 갈수록 어둡다. 입술은 얇은 테두리
  const tube = (rs, surf) => { const pos = [], idx = []; for (const r of rs) for (let j = 0; j <= m; j += 1) pos.push(...r[j % m]); for (let i = 0; i < rs.length - 1; i += 1) for (let j = 0; j < m; j += 1) { const a = i * (m + 1) + j, u = a + m + 1; idx.push(a, u, a + 1, a + 1, u, u + 1) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; if (N.getY(m >> 2) * (rs[0][m >> 2][1] - c[1]) > 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals() } b.push(g, surf) }
  const deep = (dx, k) => inset(k, -dx)
  tube([inset(1.0, 0.0), inset(0.985, 0.025), inset(0.95, 0.02), inset(0.93, -0.03)], S.skinDark)
  for (const [d0, d1, col] of [[0.03, 0.2, 0x8c9193], [0.2, 0.4, 0x606567], [0.4, 0.62, 0x3c4042], [0.62, 0.9, 0x202224], [0.9, 1.35, 0x0c0d0e]]) tube([deep(d0, 0.93 - d0 * 0.07), deep(d1, 0.93 - d1 * 0.07)], [col, 0.7, 0.03, 0.2, 0])
  b.loft([deep(1.28, 0.84), deep(1.32, 0.84)], S.black)
}
const FOIL = [[0, 0], [0.012, 0.2], [0.05, 0.42], [0.15, 0.74], [0.35, 1], [0.6, 0.84], [0.82, 0.42], [0.984, 0.07], [1, 0.03]]
/** 날개·꼬리: secs [{p:[x,y,z] 앞전, c 시위, t 두께비}], n 두께 방향 */
function foil(b, secs, nrm, surf = S.skin) {
  const f = b.hi ? FOIL : FOIL.filter((_, i) => i % 2 === 0)
  b.loft(secs.map(({ p, c, t }) => [
    ...f.map(([u, v]) => [p[0] - u * c, p[1] + nrm[1] * v * t * c / 2, p[2] + nrm[2] * v * t * c / 2]),
    ...f.slice(1, -1).reverse().map(([u, v]) => [p[0] - u * c, p[1] - nrm[1] * v * t * c / 2, p[2] - nrm[2] * v * t * c / 2]),
  ]), surf)
  if (b.hi && b.edge) for (const [u0, u1] of [[0, b.edge.w], [1 - b.edge.w * 0.8, 1]]) {
    // 전파를 흡수하는 앞전·뒷전 띠(기체와 색이 다르다)
    const at = (c, u) => { u = u0 ? 1 - (1 - u0) * (1 - u) * b.edge.c / c : u * b.edge.c / c; u = Math.min(1, Math.max(0, u)); let v = 0; for (let k = 0; k < f.length - 1; k += 1) if (u >= f[k][0]) v = lerp(f[k][1], f[k + 1][1], (u - f[k][0]) / (f[k + 1][0] - f[k][0])); return [u, v] }
    const us = u0 ? [0, 0.35, 0.7, 1] : [0, 0.12, 0.4, 0.7, 1].map((q) => q * u1)
    b.loft(secs.map(({ p, c, t }) => { const a = us.map((u) => at(c, u)); const pt = ([u, v], sd) => { const h = v * t * c / 2 + 0.004; return [p[0] - u * c + (u < 1e-6 ? 0.004 : u > 1 - 1e-6 ? -0.004 : 0), p[1] + sd * nrm[1] * h, p[2] + sd * nrm[2] * h] }; return [...a.map((q) => pt(q, 1)), ...a.slice().reverse().map((q) => pt(q, -1))] }), b.edge.s)
  }
}
/** 날개 표면의 점: z 위치, 시위 비율 u, 위(1)·아래(-1) */
function foilAt(pts, L, z, u, side) {
  for (let i = 0; i < pts.length - 1; i += 1) if (z >= pts[i][0] - 1e-6 && z <= pts[i + 1][0] + 1e-6) {
    const t = (z - pts[i][0]) / (pts[i + 1][0] - pts[i][0]), g = (k, d = 0) => lerp(pts[i][k] ?? d, pts[i + 1][k] ?? d, t), c = g(2) - g(1)
    let f = 0; for (let k = 0; k < FOIL.length - 1; k += 1) if (u >= FOIL[k][0]) f = lerp(FOIL[k][1], FOIL[k + 1][1], (u - FOIL[k][0]) / (FOIL[k + 1][0] - FOIL[k][0]))
    return { c, x: L / 2 - (g(1) + c * u), y: g(3) + side * f * g(4, 0.045) * c / 2 }
  }
  return null
}
/** 평면형 날개. pts: [[z, d앞전, d뒷전, y, t]] */
function wing(b, L, pts, surf) {
  (b.wings ??= []).push(pts)
  both((s) => {
    foil(b, pts.map(([z, d0, d1, y = 0, t = 0.045]) => ({ p: [L / 2 - d0, y, s * z], c: Math.max(0.05, d1 - d0), t })), [0, 1, 0], surf)
    // 플랩·에일러론 경계
    if (b.hi && pts.length > 1) {
      const [z0, a0, c0] = pts.at(-2), [z1] = pts.at(-1)
      const seam = (u0, u1, k) => {
        const q = (u, side) => { const z = lerp(z0, z1, u), p = foilAt(pts, L, z, k, side); return [p.x, p.y + side * 0.002, s * z] }
        for (const side of [1, -1]) b.tube([q(u0, side), q((u0 + u1) / 2, side), q(u1, side)], b.small ? 0.003 : 0.009, S.dark, 4)
      }
      seam(0.04, 0.5, 0.78); seam(0.54, 0.9, 0.78); if (c0 - a0 > 2.4) seam(0.05, 0.94, 0.09)
    }
  })
}
/** 수직·경사 꼬리. root/tip: [d0, d1], z0 뿌리 위치, y0, h 높이, cant 기울기(rad) */
function fin(b, L, { r, t, z = 0, y, h, cant = 0, th = 0.045, surf = S.skin, twin = true, cap = true }) {
  const one = (s) => {
    const dy = Math.cos(cant), dz = Math.sin(cant) * s
    const nrm = [0, -dz, dy]
    const sec = (u, k = 1) => { const d0 = lerp(r[0], t[0], u), d1 = lerp(r[1], t[1], u); return { p: [L / 2 - d0, y + dy * h * u, s * z + dz * h * u], c: (d1 - d0) * k, t: th } }
    foil(b, [sec(0), sec(0.5), sec(1)], nrm, surf)
    if (cap && b.hi) foil(b, [sec(0.93, 1.005), sec(1.004)].map((q) => ({ ...q, p: [q.p[0] + 0.01, q.p[1], q.p[2]], t: th * 1.06 })), nrm, S.radome)
    if (b.hi) { const a = sec(0.06), e = sec(0.86); const px = (q) => q.p[0] - q.c * 0.72; const A = [px(a), a.p[1], a.p[2]], B = [px(e), e.p[1], e.p[2]]; b.tube([A, B], b.small ? 0.004 + th * 0.12 : 0.012 + th * 0.55, S.dark, 1) }
  }
  if (twin) both(one)
  else one(0)
}
/** 유리 안쪽: 문턱, 계기판, 전방시현기, 사출좌석, 조종사 */
function cockpit(b, L, d0, d1, w, y, h, bow, peak, crew) {
  const n = 16, rings = []
  const wide = (u) => (u < peak ? Math.sin(Math.min(1, u / peak) * Math.PI / 2) ** 0.55 : Math.cos((u - peak) / (1 - peak) * Math.PI / 2) ** 0.55)
  for (let i = 0; i <= n; i += 1) { const u = 0.02 + i / n * 0.96; rings.push(ring(L / 2 - lerp(d0, d1, u), { w: Math.max(0.02, w * 0.93 * wide(u)), t: y + 0.13 + (u > peak + 0.25 ? h * 0.3 * Math.sin(Math.min(1, (1 - u) / 0.25) * 1.57) : 0), c: y - 0.02, b: y - 0.12, nt: 5, nb: 2 }, 20)) }
  b.loft(rings, S.pit)
  const len = d1 - d0, two = !crew && len > 4.4, x = (d) => L / 2 - d
  const seats = crew ? crew : two ? [d0 + len * 0.31, d0 + len * 0.62] : [d0 + Math.min(len * 0.54, 1.6)]
  seats.forEach((d, i) => {
    const lift = i * 0.05, top = y + Math.min(0.66, h - 0.06), sit = Math.min(0, top - y - 0.64) // 낮은 캐노피에서는 몸을 조종석 속으로 내린다
    // 사출좌석: 등받이, 머리받이, 노란 손잡이
    b.box(x(d + 0.3), y + 0.2 + lift + sit, 0, 0.16, 0.62, 0.5, S.seat, { c: 0.04, rot: [0, 0, 0.2] }); b.box(x(d + 0.37), top - 0.14 + lift, 0, 0.18, 0.26, 0.34, S.dark, { c: 0.05 }); b.tube([[x(d + 0.3), top - 0.02 + lift, -0.12], [x(d + 0.34), top + 0.03 + lift, 0], [x(d + 0.3), top - 0.02 + lift, 0.12]], 0.018, S.yellow, 8)
    // 조종사
    b.sphere(x(d + 0.14), top - 0.16 + lift, 0, 0.145, S.helmet, { seg: 18, scale: [1.05, 1, 0.95] }); b.sphere(x(d + 0.065), top - 0.18 + lift, 0, 0.108, S.lens, { seg: 14 }); b.tube([[x(d + 0.05), top - 0.28 + lift, 0], [x(d - 0.02), top - 0.42 + lift, 0.06], [x(d + 0.08), y + 0.12 + lift, 0.14]], 0.028, S.dark, 8)
    b.box(x(d + 0.13), y + 0.15 + lift + sit, 0, 0.26, 0.38, 0.42, S.suit, { c: 0.1 }); both((s) => b.tube([[x(d + 0.12), y + 0.3 + lift, s * 0.22], [x(d - 0.06), y + 0.13 + lift, s * 0.27], [x(d - 0.26), y + 0.12 + lift, s * 0.2]], 0.055, S.suit, 8))
    // 계기판과 전방시현기
    const p = d - 0.62; b.poly([[x(p), y + 0.1 + lift, 0.3 * w / 0.5], [x(p), y + 0.1 + lift, -0.3 * w / 0.5], [x(p), y + 0.28 + lift, 0.22 * w / 0.5], [x(p), y + 0.28 + lift, -0.22 * w / 0.5], [x(p - 0.42), y + 0.12 + lift, 0.2 * w / 0.5], [x(p - 0.42), y + 0.12 + lift, -0.2 * w / 0.5]], S.pit, { c: 0.02 })
    both((s) => b.box(x(p + 0.012), y + 0.18 + lift, s * 0.1, 0.012, 0.11, 0.13, S.screen, { c: 0 }))
    if (i === 0) { const k = Math.min(1, Math.max(0.35, (p - 0.1 - d0) / 0.75)) * Math.min(1, h / 0.75); b.box(x(p - 0.06), y + 0.3 * k, 0, 0.16, 0.08, 0.14, S.dark, { c: 0.02 }); b.box(x(p - 0.02), y + 0.3 * k + 0.09, 0, 0.01, 0.15 * k, 0.15, S.hud, { c: 0, rot: [0, 0, 0.5] }) }
  })
}
function canopy(b, L, d0, d1, w, y, h, mat = G.tint, { bow = [0.32], peak = 0.42 } = {}) {
  const st = []
  const n = b.hi ? 22 : 8
  const rings = []
  const m = b.hi ? 44 : 12
  for (let i = 0; i <= n; i += 1) {
    const u = i / n
    const prof = u < peak ? Math.sin(u / peak * Math.PI / 2) ** 0.85 : Math.cos((u - peak) / (1 - peak) * Math.PI / 2) ** 0.8
    const s = { w: Math.max(0.01, w * (u < peak ? Math.sin(Math.min(1, u / peak) * Math.PI / 2) ** 0.55 : Math.cos((u - peak) / (1 - peak) * Math.PI / 2) ** 0.55)), t: y + Math.max(0.005, h * prof), c: y, b: y - 0.12, nt: 2.1, nb: 2 }
    rings.push(ring(L / 2 - lerp(d0, d1, u), s, m))
    st.push(s)
  }
  if (b.hi) {
    ;(b.glass ??= new Bag(true)).loft(rings, mat)
    cockpit(b, L, d0, d1, w, y, h, bow, peak)
  } else b.loft(rings, mat)
  if (b.hi) for (const u of bow) {
    const i = Math.round(u * n)
    const r = rings[i].filter((p) => p[1] >= y - 0.02)
    r.sort((p, q) => p[2] - q[2])
    b.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r.map((p) => new THREE.Vector3(...p))), 30, 0.032, 6), S.skinDark)
  }
  return b
}
/**
 * 기종별 캐노피. st: [[d, 반폭, 유리 높이, 문턱 높이]...], frames: 창틀 위치, seat: 좌석 계산용 {peak}
 * flat: 앞유리가 평평한 기종(기둥 두 개를 더 그린다)
 */
function hood(b, L, st, { mat = G.tint, frames = [], flat = 0, sq = 2.15, seat, peak = 0.4, rail = 0.036, fit, crew } = {}) {
  if (fit) { // 실제 비율에 맞춤: [앞 끝, 뒤 끝, 문턱 위 높이, 반폭]. 문턱은 동체를 따라가므로 원래 자리의 높이를 쓴다
    const [a, e, h1, w1] = fit, A = st[0][0], E = st.at(-1)[0], X = (d) => a + (d - A) * (e - a) / (E - A), kh = h1 / Math.max(...st.map((q) => q[2])), kw = w1 / Math.max(...st.map((q) => q[1])), src = st
    const sill = (d) => { let i = 1; while (i < src.length - 1 && src[i][0] < d) i += 1; const p = src[i - 1], q = src[i]; return lerp(p[3], q[3], Math.min(1.2, Math.max(-0.2, (d - p[0]) / (q[0] - p[0])))) }
    st = st.map(([d, w, h]) => [X(d), w * kw, h * kh, sill(X(d))]); frames = frames.map(X); if (flat) flat = X(flat); if (seat) seat = seat.map(X)
  }
  const P = st.map(([d, w, h, y]) => [d, w, y + h, y, y - 0.1, sq, 2]), list = stations(L, P, b.hi ? 30 : 9), m = b.hi ? 32 : 12
  const rings = list.map(([x, s]) => ring(x, s, m)); if (!b.hi) return b.loft(rings, mat)
  ;(b.glass ??= new Bag(true)).loft(rings, mat)
  const at = (d) => { const x = L / 2 - d; let i = 1; while (i < list.length - 1 && list[i][0] > x) i += 1; const [xa, a] = list[i - 1], [xb, c] = list[i], t = (xa - x) / (xa - xb), o = {}; for (const k of KEYS) o[k] = lerp(a[k], c[k], t); return o }
  const mid = at(lerp(st[0][0], st.at(-1)[0], 0.4)); cockpit(b, L, seat?.[0] ?? st[0][0] + 0.1, seat?.[1] ?? st.at(-1)[0] - 0.1, mid.w, mid.c, mid.t - mid.c, [], peak, crew)
  const arc = (d, r = 0.034) => { const q = at(d), p = []; for (let i = 0; i <= 20; i += 1) { const a = i / 20 * Math.PI, e = 2 / sq, c = Math.cos(a); p.push([L / 2 - d, q.c + Math.sin(a) ** e * (q.t - q.c + 0.006), Math.sign(c) * Math.abs(c) ** e * (q.w + 0.006)]) } b.tube(p, r, S.skinDark, 30) }
  frames.forEach((d) => arc(d, 0.036))
  // 문턱 테두리: 유리와 동체가 만나는 띠
  both((s) => b.tube(list.map(([x, q]) => [x, q.c + 0.01, s * (q.w + 0.008)]), rail, S.skinDark, 40))
  if (flat) both((s) => { const p = []; for (let i = 0; i <= 8; i += 1) { const d = lerp(st[0][0] + 0.04, flat, i / 8), q = at(d), a = 0.95; p.push([L / 2 - d, q.c + Math.sin(a) * (q.t - q.c + 0.008), s * Math.cos(a) * (q.w + 0.01)]) } b.tube(p, 0.026, S.skinDark, 14) })
}
/** 기수 위 적외선 추적기: 받침과 유리 공 */
function irst(b, L, d, y, z, r = 0.14, surf = S.glass) { b.lathe([[r * 1.3, r * 0.55], [0.02, r * 1.12], [-r * 2.4, r * 0.5], [-r * 3, 0]], S.skinDark, { pos: [L / 2 - d - r * 0.5, y - r * 0.35, z], seg: 20 }); b.sphere(L / 2 - d, y, z, r, surf, { seg: 20 }) }
/** 기수 옆 대기자료 감지기(작은 피토관) */
function probes(b, L, list) { if (b.hi) for (const [d, y, z] of list) both((s) => { b.cyl(L / 2 - d, y, s * (z + 0.05), 0.02, 0.12, 'z', S.steel, { seg: 8 }); b.cyl(L / 2 - d + 0.1, y, s * (z + 0.1), 0.014, 0.26, 'x', S.steel, { seg: 8 }) }) }
function nozzle(b, L, d, len, r, z, y = 0, { petals = 15, flat = 1, surf = S.nozzle, bare = false } = {}) {
  const x = L / 2 - d
  b.lathe([[0.25, r * 1.04], [0, r * 1.05], [-len * 0.35, r * 1.0], [-len, r * 0.78], [-len, r * 0.73], [-len * 0.55, r * 0.84], [0.1, r * 0.8], [0.1, 0]], surf, { pos: [x, y, z], seg: 44, scale: [1, flat, 1] })
  if (!b.hi) { b.cyl(x - len * 0.45, y, z, r * 0.72, 0.03, 'x', S.black, { seg: 24 }); return }
  b.torus(x + 0.02, y, z, r * 1.05, 0.022, 'x', S.bare, { seg: 40 })
  // 재연소기 불꽃 안정기와 터빈
  b.cyl(x + 0.02, y, z, r * 0.78, 0.03, 'x', S.black, { seg: 28 }); for (const k of [0.3, 0.52]) b.torus(x - 0.06, y, z, r * k, 0.02, 'x', S.hot, { seg: 24 }); b.lathe([[-0.3, 0], [-0.05, r * 0.16], [0.05, r * 0.2]], S.hot, { pos: [x, y, z], seg: 16 })
  for (let i = 0; i < 12; i += 1) { const a = i / 12 * 6.283; b.box(x - 0.05, y + Math.sin(a) * r * 0.42, z + Math.cos(a) * r * 0.42, 0.03, r * 0.72, 0.018, S.hot, { c: 0, rot: [Math.PI / 2 - a, 0, 0] }) }
  for (let i = 0; i < petals; i += 1) {
    const a = (i + 0.5) / petals * 6.283, w = r * 6.283 / petals
    const seg = (d0, r0, d1, r1, wd, t, sf) => { const A = [-d0, r0], B = [-d1, r1], l = Math.hypot(B[0] - A[0], B[1] - A[1]); const g = new THREE.BoxGeometry(l, t, wd); g.rotateZ(Math.atan2(B[1] - A[1], B[0] - A[0])); g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0); g.rotateX(a); b.push(g, sf, [x, y, z], [0, 0, 0], [1, flat, 1]) }
    seg(len * 0.33, r * 1.012, len * 0.99, r * 0.795, w * 0.74, 0.016, bare ? S.bare : surf); seg(len * 0.02, r * 1.062, len * 0.36, r * 1.012, w * 0.86, 0.014, bare ? S.steel : S.skinDark)
    if (bare) seg(0.02, r * 1.1, len * 0.7, r * 0.96, 0.03, 0.03, S.steel)
  }
}
/** 미사일·폭탄 (겉모습만) */
export function store(b0, x, y, z, len, r, { fins = 0.6, surf = S.white, nose = 0.16, mid = false, band = true } = {}) {
  let b = b0
  if (b0.rails) { b = new Bag(b0.hi); b0.rails.push({ p: [x, y, z], bomb: surf !== S.white, bag: b }) }
  b.lathe([[len / 2, 0], [len / 2 - len * nose * 0.4, r * 0.6], [len / 2 - len * nose, r], [-len / 2 + 0.04, r], [-len / 2, r * 0.8], [-len / 2, 0]], surf, { pos: [x, y, z], seg: 14 })
  const put = (px, c, h) => { for (let i = 0; i < 4; i += 1) { const a = Math.PI / 4 + i * Math.PI / 2; b.box(px, y + Math.sin(a) * (r + h / 2), z + Math.cos(a) * (r + h / 2), c, h, 0.012, surf, { c: 0, rot: [Math.PI / 2 - a, 0, 0] }) } }
  put(x - len / 2 + 0.14, 0.26, r * 2.2 * fins); if (mid) put(x + len * 0.08, 0.34, r * 2.4 * fins)
  if (b.hi) { b.sphere(x + len / 2 - 0.02, y, z, r * 0.28, S.dark, { seg: 8 }); b.torus(x + len * 0.02, y, z, r * 1.005, 0.006, 'x', S.dark, { seg: 16 }); b.cyl(x - len / 2 - 0.01, y, z, r * 0.6, 0.03, 'x', S.black, { seg: 12 }) }
  if (band && b.hi) { b.cyl(x + len * 0.22, y, z, r * 1.02, 0.05, 'x', S.yellow, { seg: 14 }); b.cyl(x - len * 0.1, y, z, r * 1.02, 0.05, 'x', [0x6b4a22, 0.5, 0, 0, 0], { seg: 14 }) }
}
function pylon(b, x, y, z, len, h) { b.poly([[x + len / 2, y, z - 0.05], [x + len / 2, y, z + 0.05], [x - len / 2, y, z - 0.05], [x - len / 2, y, z + 0.05], [x + len / 2 - 0.25, y - h, z - 0.05], [x + len / 2 - 0.25, y - h, z + 0.05], [x - len / 2 + 0.1, y - h, z - 0.05], [x - len / 2 + 0.1, y - h, z + 0.05]], S.skinPlain, { c: 0.012 }) }

/** 착륙장치(전시장 전용). nose [d, y], main [d, z, y], 바퀴 반지름 */
function legs(L, h, nose, main, { r = 0.36, nr = 0.27, twin = true } = {}) {
  const b = new Bag(true)
  const leg = (x, y, z, wr, tw) => {
    const wy = wr - h
    b.cyl(x, (y + wy) / 2, z, 0.075, y - wy, 'y', S.white, { seg: 14 }); b.cyl(x, wy + (y - wy) * 0.28, z, 0.05, (y - wy) * 0.55, 'y', S.bare, { seg: 14 })
    b.tube([[x + 0.05, wy + 0.35, z], [x + 0.55, y, z]], 0.035, S.white, 2); b.tube([[x - 0.06, wy + 0.1, z], [x - 0.2, wy + 0.4, z], [x - 0.06, wy + 0.62, z]], 0.02, S.white, 6)
    const zs = tw ? [-0.15, 0.15] : [z > 0 ? 0.18 : z < 0 ? -0.18 : 0]
    for (const o of zs) { b.lathe([[-0.11, wr * 0.55], [-0.11, wr * 0.9], [-0.06, wr], [0.06, wr], [0.11, wr * 0.9], [0.11, wr * 0.55]], S.rubber, { pos: [x, wy, z + o], rot: [0, -Math.PI / 2, 0], seg: 28 }); b.cyl(x, wy, z + o, wr * 0.56, 0.17, 'z', S.white, { seg: 20 }) }
  }
  leg(L / 2 - nose[0], nose[1], 0, nr, twin)
  both((s) => { leg(L / 2 - main[0], main[2], s * main[1], r, false); b.box(L / 2 - main[0] - 0.1, main[2] - 0.35, s * (main[1] + 0.34), 1.1, 0.7, 0.03, S.skinPlain, { rot: [s * 0.12, 0, 0] }) })
  b.box(L / 2 - nose[0] - 0.05, nose[1] - 0.25, 0.32, 1.0, 0.5, 0.03, S.skinPlain)
  return b.build()
}

const wingAt = (b, L, z, u, side = 1) => { let best = null; for (const p of b.wings ?? []) { const q = foilAt(p, L, z, u, side); if (q && !(best && best.c > q.c)) best = q } return best }
/** 국적 표식 자리: 양 날개 위와 동체 옆. 그림은 나라에 따라 insignia.js가 붙인다 */
function markSpots(b, L, cfg) {
  const out = []; if (!cfg.mark || !b.wings?.length) return out
  const main = b.wings.reduce((a, w) => (w.at(-1)[0] * (w.at(-2)[2] - w.at(-2)[1]) > a.at(-1)[0] * (a.at(-2)[2] - a.at(-2)[1]) ? w : a))
  const zm = main.at(-1)[0] * 0.62, q = wingAt(b, L, zm, 0.4), qa = wingAt(b, L, zm - 0.4, 0.4), qb = wingAt(b, L, zm + 0.4, 0.4)
  if (q && qa && qb) both((s) => { const t = Math.atan2(qb.y - qa.y, 0.8); out.push({ p: [q.x, q.y + 0.02, s * zm], u: [0, s * Math.sin(t), Math.cos(t)], v: [1, 0, 0], r: Math.min(0.5, q.c * 0.17) }) })
  const F = cfg.flank ?? (b.flank && [b.flank[0] + 0.9, b.flank[1], b.flank[2] + 0.02, 0.26])
  const [ty, tz] = b.flankTilt ?? [1, 0], tl = Math.hypot(ty, tz)
  if (F) both((s) => out.push({ p: [L / 2 - F[0], F[1], s * F[2]], u: [s, 0, 0], v: [0, ty / tl, s * tz / tl], r: F[3] ?? 0.26 }))
  return out
}
/** 모든 전투기에 공통으로 붙는 세부: 국적 표지, 항법등, 편대등, 정전기 방전침, 플랩 작동기, 기관포 구멍, 무장창 톱니선 */
function dress(b, L, cfg) {
  const { gun, pods, saw } = cfg
  const main = b.wings.reduce((a, w) => (w.at(-1)[0] * (w.at(-2)[2] - w.at(-2)[1]) > a.at(-1)[0] * (a.at(-2)[2] - a.at(-2)[1]) ? w : a))
  const tip = main.at(-1), span = tip[0], root = main.at(-2)[0]
  both((s) => {
    const col = s > 0 ? S.green : S.red
    b.sphere(L / 2 - tip[1] - 0.12, tip[3] ?? 0, s * (span + 0.005), 0.055, col, { seg: 10, scale: [1.8, 0.6, 0.5] })
    // 뒷전 방전침
    for (const pts of b.wings.slice(-2)) { const a = pts.at(-2), c = pts.at(-1); for (const t of [0.45, 0.65, 0.85]) b.cyl(L / 2 - lerp(a[2], c[2], t) - 0.09, lerp(a[3] ?? 0, c[3] ?? 0, t), s * lerp(a[0], c[0], t), 0.006, 0.2, 'x', S.black, { seg: 5 }) }
    if (pods) for (const t of [0.2, 0.52]) { const z = lerp(root, span, t), k = wingAt(b, L, z, 0.78, -1); if (k) b.lathe([[0.45, 0], [0.25, 0.055], [-0.35, 0.05], [-0.6, 0]], S.skinPlain, { pos: [k.x, k.y - 0.01, s * z], seg: 10 }) }
  })
  if (gun) { const [d, y, z] = gun; b.box(L / 2 - d - 0.25, y, z, 0.95, 0.12, 0.09, S.black, { c: 0.03 }); b.box(L / 2 - d - 0.62, y, z, 0.7, 0.17, 0.05, S.steel, { c: 0.02 }) }
  for (const [d0, d1, y, z1] of saw ?? []) {
    // 무장창 문: 앞뒤가 톱니 모양이라 전파를 엉뚱한 곳으로 흩는다
    const pt = (d, z) => [L / 2 - d, -y - 0.004, z]
    both((s) => { b.tube([pt(d0, s * z1), pt(d1, s * z1)], 0.011, S.dark, 1); for (const [d, k] of [[d0, 1], [d1, -1]]) b.tube([pt(d, s * z1), pt(d - k * 0.3, s * z1 * 0.75), pt(d, s * z1 * 0.5), pt(d - k * 0.3, s * z1 * 0.25), pt(d, 0)].map((p) => p), 0.011, S.dark, 10) }); b.tube([pt(d0, 0), pt(d1, 0)], 0.009, S.dark, 1)
  }
}
/** 기체 아래 매단 무장을 한 덩어리로: ends[i]까지 그리면 i+1발 남은 모습 */
export function stores(b) {
  const list = b.rails ?? []; if (!list.length) return {}
  b.rails = null
  const all = new Bag(b.hi), ends = []
  let n = 0
  // 안쪽 폭탄부터 버퍼 앞에, 바깥 미사일이 먼저 사라진다
  const order = [...list].sort((a, c) => (c.bomb ? 1 : 0) - (a.bomb ? 1 : 0) || Math.abs(a.p[2]) - Math.abs(c.p[2]) || a.p[0] - c.p[0])
  for (const r of order) { for (const q of r.bag.list) { all.list.push(q); n += q[0].attributes.position.count } ends.push(n) }
  return { stores: all.build(), ends, rails: order.map((r) => r.p) }
}

function jet(cfg, id) {
  return (hi) => {
    const b = new Bag(hi)
    const { L } = cfg
    b.rails = []; b.radome = cfg.radome; b.noseSurf = cfg.noseSurf; b.edge = cfg.edge
    cfg.build(b, L)
    if (hi) dress(b, L, cfg)
    const m = { ...stores(b), hull: b.build(), glass: b.glass?.build(), marks: cfg.spots?.(L) ?? markSpots(b, L, cfg), decals: cfg.decals?.(L), nozzles: cfg.noz.map(([d, y, z, r]) => [L / 2 - d, y, z, r * 0.8, r * 8]), stand: cfg.h, gunAt: cfg.gun ? [L / 2 - cfg.gun[0] + 0.35, cfg.gun[1], cfg.gun[2]] : null, bay: [0, -0.9, 0.5] }
    if (hi) m.legs = legs(L, cfg.h, cfg.nose, cfg.main, cfg.wheel)
    m.muzzle = 3
    return fit(id, m, L / 2)
  }
}
const aamPair = (b, x, y, z, len = 3.6, r = 0.09) => { both((s) => { pylon(b, x, y, s * z, 1.7, 0.3); store(b, x + 0.2, y - 0.42, s * z, len, r, { mid: true }) }) }

const kf21 = jet({
  // 기수 옆 태극기와 수직꼬리 바깥면의 기종 이름(양산기 인도 영상 썸네일 youtube uXeJ3hPbd8c)
  decals: (L) => [
    { k: 'flag:kr', at: [1, -1].map((s) => ({ p: [L / 2 - 4.0, -0.2, s * 0.9], u: [s, 0, -0.12], v: [0, 0.94, s * 0.34], r: 0.17, a: 1.5, h: 1 })) },
    { k: 'text:KF-21', at: [1, -1].map((s) => ({ p: [L / 2 - 13.45, 1.07, s * 1.605], u: [s, 0, 0], v: [0, 0.882, s * 0.47], r: 0.3, a: 2.4, h: 0.6 })) },
  ],
  mark: 'kr', radome: 1.9, gun: [6.2, 0.72, -1.0], pods: true, L: 16.9, h: 2.05, nose: [4.7, -0.5], main: [10.3, 1.45, -0.4], noz: [[16.7, -0.02, 0.6, 0.46], [16.7, -0.02, -0.6, 0.46]],
  build(b, L) {
    stealthBody(b, L, { end: 15.6, part: 5.0, lip: [5.1, 5.95, 6.25, 5.5], throat: 8.2,
      A: [[0, -0.32], [0.5, -0.06], [1.3, 0.17], [2.4, 0.42], [3.7, 0.64], [5.2, 0.98], [6.4, 1.14], [9, 1.02], [12.5, 0.78], [15.6, 0.5]],
      C: [[0, 0.03, -0.33], [0.5, 0.31, -0.28], [1.3, 0.56, -0.2], [2.4, 0.76, -0.1], [3.7, 0.92, 0], [5, 1.04, 0.08], [5.45, 1.36, 0.1], [6.0, 1.7, 0.12], [8, 1.76, 0.12], [12.5, 1.6, 0.08], [14.6, 1.35, 0.03], [15.6, 1.15, -0.02]],
      F: [[0, 0.03, -0.33], [0.5, 0.31, -0.28], [1.3, 0.56, -0.2], [2.4, 0.76, -0.1], [3.7, 0.92, 0], [5, 1.04, 0.08], [6.2, 0.94, 0.03], [8.4, 0.85, -0.05]],
      K: [[0, 0.02, -0.34], [0.5, 0.2, -0.5], [1.3, 0.36, -0.65], [2.4, 0.48, -0.75], [3.7, 0.56, -0.8], [5.4, 0.64, -0.84], [8, 0.64, -0.86], [12.5, 0.6, -0.72], [15.6, 0.5, -0.46]],
      E: [[0, -0.35], [0.5, -0.53], [1.3, -0.68], [2.4, -0.78], [3.7, -0.82], [6, -0.86], [9.5, -0.88], [12.5, -0.74], [15.6, -0.48]],
      O: [[5.8, 1.3, -0.86], [8, 1.37, -0.89], [10, 1.35, -0.85], [13, 1.16, -0.66], [15.6, 1.0, -0.46]] })
    // 바깥 입술이 앞서는 비스듬한 흡입구(경계층 분리판 포함)
    hood(b, L, [[2.7, 0.1, 0.01, 0.46], [3.0, 0.31, 0.24, 0.5], [3.6, 0.45, 0.6, 0.54], [4.3, 0.5, 0.78, 0.56], [5.2, 0.48, 0.72, 0.58], [6.3, 0.34, 0.44, 0.6]], { frames: [3.55], seat: [2.9, 5.6], fit: [2.8, 5.8, 0.7, 0.49] }); irst(b, L, 2.45, 0.41, 0.16, 0.115, [0x2a1c12, 0.08, 0.6, 0, 0]); probes(b, L, [[1.55, -0.2, 0.47], [1.9, -0.32, 0.53]])
    // 앞전 연장부 → 40도 후퇴 사다리꼴 날개(뒷전은 앞으로 기운다)
    wing(b, L, [[1.0, 4.9, 13.1, 0.12, 0.022], [1.62, 6.75, 13.0, 0.12, 0.036], [5.35, 9.95, 12.2, 0.06, 0.036], [5.5, 10.15, 12.12, 0.06, 0.034]])
    both((s) => b.box(L / 2 - 11.1, 0.06, s * 5.53, 2.5, 0.1, 0.09, S.skinPlain, { c: 0.03 }))
    wing(b, L, [[1.15, 13.1, 16.0, -0.04, 0.04], [3.35, 14.95, 16.75, -0.04, 0.034], [3.58, 15.25, 16.65, -0.04, 0.032]])
    fin(b, L, { r: [11.5, 14.7], t: [13.55, 14.95], z: 1.16, y: 0.42, h: 2.6, cant: 0.49 })
    both((s) => nozzle(b, L, 15.6, 1.05, 0.5, s * 0.6, -0.02))
    aamPair(b, L / 2 - 10.2, 0.02, 3.2, 3.66, 0.09); both((s) => store(b, L / 2 - 11.0, 0.0, s * 5.62, 2.94, 0.064, {}))
    both((s) => { store(b, L / 2 - 8.2, -0.93, s * 0.62, 3.66, 0.09, { mid: true }) })
  },
}, 'kf21')

const f35 = jet({
  mark: 'us', gun: [5.7, 0.62, -1.3], saw: [[6.4, 10.6, 1.03, 0.95]], edge: { s: [0xc6cccf, 0.55, 0.12, 1, 0], w: 0.055, c: 3.6 }, L: 15.67, h: 1.84, nose: [4.2, -0.6], main: [9.6, 1.4, -0.4], noz: [[14.1, -0.12, 0, 0.5]],
  build(b, L) {
    stealthBody(b, L, { end: 13.5, part: 4.5, lip: [4.7, 5.5, 5.0, 4.8], throat: 7.4,
      A: [[0, -0.28], [0.5, -0.06], [1.2, 0.2], [2, 0.44], [3.4, 0.76], [4.4, 0.98], [5.2, 1.06], [7, 1.02], [10, 0.92], [12.2, 0.76], [13.5, 0.56]],
      C: [[0, 0.03, -0.3], [0.5, 0.36, -0.27], [1.2, 0.64, -0.22], [2.2, 0.87, -0.14], [3.4, 1.03, -0.05], [4.5, 1.16, 0.03], [5.0, 1.36, 0.06], [5.6, 1.66, 0.09], [6.8, 1.8, 0.12], [9, 1.86, 0.12], [11.4, 1.6, 0.08], [12.6, 1.2, 0.02], [13.5, 0.8, -0.06]],
      F: [[0, 0.03, -0.3], [0.5, 0.36, -0.27], [1.2, 0.64, -0.22], [2.2, 0.87, -0.14], [3.4, 1.03, -0.05], [4.5, 1.16, 0.03], [5.6, 1.04, 0.02], [7.5, 0.86, -0.08]],
      K: [[0, 0.02, -0.33], [0.5, 0.22, -0.5], [1.2, 0.38, -0.7], [2.2, 0.52, -0.87], [3.4, 0.62, -0.97], [4.8, 0.68, -1.02], [6, 0.66, -1.04], [9, 0.66, -1.08], [12, 0.6, -0.98], [13.5, 0.4, -0.74]],
      E: [[0, -0.34], [0.5, -0.54], [1.2, -0.74], [2.2, -0.9], [3.4, -1.0], [5, -1.06], [7, -1.1], [10, -1.12], [12, -1.02], [13.5, -0.76]],
      O: [[4.9, 1.24, -1.0], [6, 1.32, -1.07], [9, 1.42, -1.09], [11.4, 1.1, -1.0], [13.5, 0.56, -0.7]] })
    // 분리판 없는 흡입구: 안쪽에 볼록한 혹, 바깥 입술이 앞으로 뾰족
    both((s) => { body(b, L, [[3.9, 0.02, 0.0, -0.2, -0.4, 2, 2, s * 0.84], [4.7, 0.2, 0.2, -0.22, -0.66, 2, 2, s * 0.92], [5.6, 0.12, 0.2, -0.22, -0.6, 2, 2, s * 1.0]], S.skin, 16, 8) })
    hood(b, L, [[1.72, 0.1, 0.01, 0.41], [2.05, 0.36, 0.28, 0.46], [2.7, 0.53, 0.64, 0.52], [3.35, 0.57, 0.8, 0.55], [4.1, 0.54, 0.72, 0.58], [4.95, 0.38, 0.52, 0.6]], { mat: G.gold, frames: [2.72], seat: [1.85, 4.6], rail: 0.045, fit: [1.78, 4.95, 0.69, 0.56] }); probes(b, L, [[1.0, -0.3, 0.5]])
    wing(b, L, [[1.55, 6.8, 12.55, 0.12, 0.04], [2.3, 8.0, 12.33, 0.1, 0.052], [5.33, 10.02, 11.55, 0.04, 0.038]])
    wing(b, L, [[0.9, 12.3, 15.67, -0.02, 0.038], [3.62, 14.13, 15.02, -0.02, 0.036]])
    fin(b, L, { r: [11.45, 14.05], t: [13.5, 14.95], z: 1.34, y: 0.3, h: 2.42, cant: 0.39 })
    nozzle(b, L, 13.25, 0.95, 0.66, 0, -0.12, { petals: 15 })
    if (b.hi) { for (let i = 0; i < 15; i += 1) { const a = (i + 0.5) / 15 * 6.283; b.poly([[L / 2 - 13.2, -0.12 + Math.sin(a - 0.2) * 0.7, Math.cos(a - 0.2) * 0.7], [L / 2 - 13.2, -0.12 + Math.sin(a + 0.2) * 0.7, Math.cos(a + 0.2) * 0.7], [L / 2 - 13.46, -0.12 + Math.sin(a) * 0.68, Math.cos(a) * 0.68], [L / 2 - 13.2, -0.12 + Math.sin(a) * 0.62, Math.cos(a) * 0.62]], S.skin, { c: 0.004 }) } b.poly([[L / 2 - 1.75, -0.72, 0.17], [L / 2 - 1.75, -0.72, -0.17], [L / 2 - 1.2, -0.56, 0.1], [L / 2 - 1.2, -0.56, -0.1], [L / 2 - 2.05, -0.74, 0.1], [L / 2 - 2.05, -0.74, -0.1], [L / 2 - 1.75, -0.86, 0]], G.gold, { c: 0.01 }) }
  },
})

const f22 = jet({
  mark: 'us', gun: [7.9, 0.61, 1.3], saw: [[7.1, 11.2, 0.955, 0.9]], edge: { s: [0xd6dadd, 0.5, 0.15, 1, 0], w: 0.05, c: 4 }, L: 18.92, h: 2.05, nose: [5.7, -0.6], main: [11.8, 1.6, -0.4], noz: [[16.8, 0.02, 0.68, 0.42], [16.8, 0.02, -0.68, 0.42]],
  build(b, L) {
    stealthBody(b, L, { end: 15.5, part: 5.1, lip: [5.25, 6.3, 6.65, 5.75], throat: 8.6,
      A: [[0, -0.15], [0.5, 0.05], [1.2, 0.25], [2.4, 0.52], [4.2, 0.86], [5.6, 1.04], [6.6, 1.07], [8.7, 0.96], [12, 0.8], [14.3, 0.68], [15.5, 0.5]],
      C: [[0, 0.03, -0.17], [0.5, 0.37, -0.13], [1.2, 0.64, -0.08], [2.4, 0.9, 0.0], [4.2, 1.07, 0.08], [5.1, 1.16, 0.11], [5.6, 1.52, 0.13], [6.3, 2.06, 0.14], [8, 2.2, 0.14], [12, 2.15, 0.12], [14.3, 1.95, 0.1], [15.5, 1.5, 0.04]],
      F: [[0, 0.03, -0.17], [0.5, 0.37, -0.13], [1.2, 0.64, -0.08], [2.4, 0.9, 0.0], [4.2, 1.07, 0.08], [5.1, 1.16, 0.11], [6.6, 1.06, 0.06], [8.8, 0.95, 0]],
      K: [[0, 0.02, -0.2], [0.5, 0.2, -0.36], [1.2, 0.36, -0.56], [2.4, 0.52, -0.76], [4.2, 0.62, -0.87], [6, 0.74, -0.92], [8.5, 0.77, -0.95], [12, 0.75, -0.91], [15.5, 0.6, -0.46]],
      E: [[0, -0.21], [0.5, -0.4], [1.2, -0.6], [2.4, -0.8], [4.2, -0.9], [6, -0.93], [9, -0.96], [12, -0.92], [14.3, -0.68], [15.5, -0.47]],
      O: [[6.2, 1.6, -0.92], [8.5, 1.66, -0.96], [12, 1.6, -0.91], [14.3, 1.5, -0.66], [15.5, 1.3, -0.46]] })
    // 캐럿형 흡입구: 안쪽 위가 앞서고 바깥·아래로 비스듬히 물러난다
    hood(b, L, [[2.5, 0.08, 0.01, 0.5], [2.85, 0.3, 0.3, 0.54], [3.5, 0.46, 0.66, 0.58], [4.2, 0.51, 0.82, 0.6], [5.1, 0.46, 0.72, 0.62], [6.2, 0.28, 0.46, 0.64]], { mat: G.gold, seat: [2.7, 5.5], rail: 0.045, fit: [2.6, 6.16, 0.69, 0.57] }); probes(b, L, [[1.7, -0.2, 0.6]])
    wing(b, L, [[1.9, 8.4, 15.85, 0.12, 0.034], [2.2, 8.72, 15.76, 0.12, 0.036], [5.92, 11.97, 14.6, 0.05, 0.034], [6.78, 12.72, 13.9, 0.03, 0.03]])
    wing(b, L, [[1.28, 14.4, 17.45, 0.02, 0.035], [2.8, 15.72, 18.9, 0.02, 0.034], [4.42, 17.22, 18.42, 0.02, 0.03]])
    fin(b, L, { r: [13.1, 17.15], t: [14.42, 15.75], z: 1.5, y: 0.34, h: 3.08, cant: 0.5 })
    // 납작한 2차원 노즐과 톱니 뒷전
    both((s) => { b.poly([[L / 2 - 15.3, 0.5, s * 0.1], [L / 2 - 15.3, 0.5, s * 1.28], [L / 2 - 15.3, -0.46, s * 0.1], [L / 2 - 15.3, -0.46, s * 1.28], [L / 2 - 16.35, 0.24, s * 0.14], [L / 2 - 16.35, 0.24, s * 1.24], [L / 2 - 16.35, -0.2, s * 0.14], [L / 2 - 16.35, -0.2, s * 1.24]], S.nozzle, { c: 0.01 }); for (const [y, k] of [[0.2, 1], [-0.17, -1]]) b.poly([[L / 2 - 16.2, y + k * 0.04, s * 0.14], [L / 2 - 16.2, y + k * 0.04, s * 1.24], [L / 2 - 16.85, y - k * 0.05, s * 0.69], [L / 2 - 16.35, y - k * 0.02, s * 0.14], [L / 2 - 16.35, y - k * 0.02, s * 1.24]], S.nozzle, { c: 0.006 }); b.box(L / 2 - 16.36, 0.02, s * 0.69, 0.02, 0.3, 0.98, S.black, { c: 0 }) })
    b.poly([[L / 2 - 14.6, 0.5, 0.12], [L / 2 - 14.6, 0.5, -0.12], [L / 2 - 14.6, -0.4, 0.12], [L / 2 - 14.6, -0.4, -0.12], [L / 2 - 17.65, 0.05, 0.05], [L / 2 - 17.65, 0.05, -0.05]], S.skin, { c: 0.02 })
  },
})

const f16 = jet({
  mark: 'us', radome: 2.55, gun: [5.6, 0.42, -0.86], pods: true, L: 15.06, h: 1.72, nose: [5.9, -0.95], main: [9.5, 1.05, -0.55], noz: [[14.7, 0.0, 0, 0.5]], wheel: { twin: false },
  build(b, L) {
    const x = (d) => L / 2 - d
    b.cyl(x(0.5), -0.27, 0, 0.022, 1.0, 'x', S.bare, { seg: 8 })
    body(b, L, [[0.87, 0.03, -0.24, -0.27, -0.3], [1.25, 0.18, -0.07, -0.25, -0.42], [1.9, 0.34, 0.1, -0.2, -0.49], [2.8, 0.46, 0.27, -0.13, -0.5], [3.4, 0.5, 0.35, -0.09, -0.49], [4.2, 0.55, 0.42, -0.05, -0.48], [5.5, 0.64, 0.58, 0, -0.5, 1.8, 2], [7.4, 0.9, 0.64, 0.04, -0.62, 1.5, 2], [10, 1.0, 0.64, 0.05, -0.68, 1.6, 2.2], [12.4, 0.86, 0.58, 0.03, -0.66, 1.8, 2.2], [13.8, 0.62, 0.52, 0, -0.56]], S.skin, 40, 54)
    // 턱 아래 매달린 웃는 입 모양 흡입구
    duct(b, L, [[5.0, 0.68, -0.32, -0.42, -0.9, 3.4, 2.4, 0], [6.4, 0.66, -0.26, -0.42, -0.93, 3, 2.4, 0], [9, 0.62, -0.12, -0.4, -0.88, 2.4, 2.2, 0], [12, 0.52, -0.1, -0.3, -0.72, 2, 2, 0]], { rake: 0.18 })
    if (b.hi) b.box(x(5.1), -0.37, 0, 0.7, 0.05, 1.1, S.skinDark, { c: 0.01 })
    hood(b, L, [[3.1, 0.08, 0.01, 0.31], [3.4, 0.27, 0.32, 0.34], [4.0, 0.42, 0.74, 0.36], [4.7, 0.47, 0.94, 0.37], [5.5, 0.45, 0.86, 0.38], [6.2, 0.37, 0.62, 0.4], [6.8, 0.28, 0.42, 0.42]], { mat: G.gold, frames: [5.75], seat: [3.2, 6.2], sq: 2.05, fit: [3.1, 6.45, 0.75, 0.46] }); probes(b, L, [[2.35, -0.2, 0.41]])
    body(b, L, [[5.2, 0.3, 0.7, 0.5, 0.3], [6.1, 0.38, 0.8, 0.5, 0.3], [7.8, 0.36, 0.75, 0.4, 0.2], [11.5, 0.26, 0.68, 0.3, 0.1], [13.8, 0.2, 0.55, 0.3, 0.1]], S.skin, 22, 18)
    // 몸통과 이어지는 앞전 연장부 + 뒤쪽 선반 + 주날개
    wing(b, L, [[0.42, 3.55, 13.9, 0.08, 0.018], [0.78, 4.9, 13.9, 0.08, 0.02], [1.0, 6.05, 13.9, 0.08, 0.022]]); b.wings.pop()
    wing(b, L, [[0.98, 6.0, 11.17, 0.08, 0.03], [1.31, 7.48, 11.17, 0.07, 0.04], [4.6, 10.36, 11.17, 0.05, 0.036]])
    if (b.hi) both((s) => { b.box(x(13.75), 0.14, s * 0.85, 0.6, 0.05, 0.4, S.skinDark, { c: 0.01 }); b.box(x(13.75), 0.0, s * 0.85, 0.6, 0.05, 0.4, S.skinDark, { c: 0.01 }) })
    wing(b, L, [[0.92, 12.05, 14.5, -0.04, 0.045], [2.45, 13.45, 14.58, -0.3, 0.035], [2.6, 13.7, 14.5, -0.33, 0.03]])
    fin(b, L, { r: [9.6, 14.55], t: [11.85, 14.35], y: 0.6, h: 0.56, th: 0.05, twin: false, cap: false })
    fin(b, L, { r: [11.8, 14.1], t: [13.95, 15.0], y: 1.12, h: 2.06, th: 0.05, twin: false }); b.cyl(x(14.6), 1.05, 0, 0.1, 0.9, 'x', S.skinPlain, { seg: 14, r2: 0.07 })
    both((s) => foil(b, [{ p: [x(10.8), -0.5, s * 0.5], c: 1.45, t: 0.04 }, { p: [x(11.25), -1.18, s * 0.74], c: 0.95, t: 0.04 }], [0, s * 0.33, 0.94]))
    nozzle(b, L, 13.75, 1.0, 0.56, 0, 0)
    both((s) => { b.box(x(10.15), 0.05, s * 4.66, 2.5, 0.1, 0.12, S.skinPlain, { c: 0.03 }); store(b, x(10.0), 0.05, s * 4.8, 3.66, 0.085, { mid: true }) })
    aamPair(b, x(10.0), 0.02, 3.86, 2.9, 0.064)
    both((s) => { pylon(b, x(9.6), 0.0, s * 1.85, 2.2, 0.42); body(b, L, [[7.0, 0.02, -0.76, -0.78, -0.8, 2, 2, s * 1.85], [8.2, 0.32, -0.46, -0.78, -1.1, 2, 2, s * 1.85], [10.8, 0.32, -0.46, -0.78, -1.1, 2, 2, s * 1.85], [12.4, 0.04, -0.74, -0.78, -0.82, 2, 2, s * 1.85]], S.skinPlain, 20, 14) })
  },
})

/** F-15 계열. kind: e(밀착형 연료탱크) · ex(깨끗한 동체, 미사일 가득) · se(기울인 꼬리와 밀착형 무장창) */
const eagle = (kind) => jet({
  // F-15K: 조종석 뒤 동체 옆 흰 태극 표식, 수직꼬리 아래쪽 바깥면의 ROKAF와 기체 번호
  ...(kind === 'k' ? {
    spots: (L) => [1, -1].map((s) => ({ p: [L / 2 - 5.42, 0.05, s * 0.732], u: [s, 0, 0], v: [0, 1, 0], r: 0.27, bend: 0.72 })),
    decals: (L) => [{ k: 'text:ROKAF 049', at: [1, -1].map((s) => ({ p: [L / 2 - 17.55, 0.72, s * 1.79], u: [s, 0, 0], v: [0, 1, 0], r: 0.3, a: 2.6, h: 0.65 })) }],
  } : {}),
  mark: 'us', radome: 1.75, noseSurf: [0xb4b7b8, 0.48, 0.05, 1, 0], gun: [9.0, 0.58, 1.86], pods: kind !== 'se',
  L: 19.43, h: 2.25, nose: [5.6, -0.6], main: [11.2, 1.3, -0.6], noz: [[18.05, 0, 0.76, 0.52], [18.05, 0, -0.76, 0.52]],
  build(b, L) {
    const x = (d) => L / 2 - d
    body(b, L, [[0, 0.02, -0.33, -0.35, -0.37], [0.4, 0.2, -0.14, -0.33, -0.51], [1.1, 0.4, 0.09, -0.27, -0.6], [2.2, 0.57, 0.37, -0.16, -0.65], [3.5, 0.67, 0.6, -0.04, -0.66], [5.4, 0.71, 0.74, 0, -0.63], [7.2, 0.74, 0.74, 0, -0.64, 2.2, 2.4], [8.6, 0.76, 0.72, 0, -0.63, 2.4, 2.5], [9.8, 1.25, 0.68, 0, -0.59, 2.8, 2.8], [12, 1.5, 0.64, 0, -0.55, 3, 3], [16.6, 1.36, 0.52, 0, -0.5, 3, 3]], S.skin, 44, 60)
    // 기수 끝 동압관과 받음각 감지기
    both((s) => { b.cyl(x(1.95), -0.1, s * 0.56, 0.012, 0.34, 'x', S.bare, { seg: 8 }); b.box(x(2.2), -0.12, s * 0.52, 0.16, 0.03, 0.05, S.skinDark) })
    // 앞으로 숙은 각진 흡입구(고정 경사판이 앞으로 튀어나온다)
    both((s) => {
      duct(b, L, [[6.85, 0.42, 0.7, 0, -0.66, 12, 12, s * 1.13], [8.4, 0.58, 0.72, 0, -0.68, 10, 10, s * 1.24], [10.2, 0.72, 0.66, 0, -0.68, 7, 7, s * 1.28], [13, 0.72, 0.58, 0, -0.66, 4, 4, s * 1.1], [15.2, 0.66, 0.54, 0, -0.62, 2.6, 2.6, s * 0.88], [17, 0.58, 0.55, 0, -0.55, 2, 2, s * 0.76]], { rake: 1.08 })
      if (b.hi) { b.box(x(7.1), 0.725, s * 1.17, 1.7, 0.02, 0.8, S.skinDark, { c: 0.005 }); b.box(x(6.7), 0.05, s * 0.72, 1.3, 1.2, 0.04, S.skinDark); for (let i = 0; i < 6; i += 1) b.box(x(8.9 + i * 0.13), 0.728, s * 1.3, 0.05, 0.02, 0.5, S.black, { c: 0 }) }
    })
    if (kind === 'j') hood(b, L, [[3.1, 0.1, 0.01, 0.53], [3.45, 0.33, 0.3, 0.57], [4.1, 0.49, 0.72, 0.6], [4.9, 0.54, 0.95, 0.62], [5.8, 0.51, 0.86, 0.64], [6.9, 0.36, 0.58, 0.66]], { frames: [4.08], seat: [3.2, 6.3], fit: [3.5, 6.75, 0.76, 0.5] })
    else hood(b, L, [[3.1, 0.1, 0.01, 0.53], [3.45, 0.33, 0.3, 0.57], [4.15, 0.5, 0.74, 0.6], [5.0, 0.55, 0.96, 0.62], [6.2, 0.55, 1.04, 0.63], [7.3, 0.5, 0.9, 0.64], [8.4, 0.36, 0.6, 0.66]], { frames: [4.12, 6.3], seat: [3.2, 8.1], peak: 0.54, fit: [3.5, 7.65, 0.76, 0.5], crew: [4.9, 6.35] })
    // 등판 감속판과 척추
    body(b, L, [...(kind === 'j' ? [[5.5, 0.3, 0.7, 0.6, 0.3], [6.1, 0.38, 0.92, 0.6, 0.3], [6.8, 0.48, 1.1, 0.6, 0.3]] : [[6.7, 0.32, 0.72, 0.6, 0.3], [7.1, 0.4, 0.94, 0.6, 0.3], [7.7, 0.5, 1.12, 0.6, 0.3]]), [8.7, 0.54, 1.09, 0.6, 0.3], [10, 0.56, 0.98, 0.5, 0.3], [12, 0.5, 0.84, 0.4, 0.2], [14.6, 0.34, 0.7, 0.3, 0.1], [17.4, 0.12, 0.44, 0.2, 0]], S.skin, 26, 24)
    if (b.hi) { b.tube([[x(9.6), 0.92, 0.42], [x(12.1), 0.74, 0.36], [x(12.3), 0.825, 0], [x(12.1), 0.74, -0.36], [x(9.6), 0.92, -0.42], [x(9.4), 1.05, 0], [x(9.6), 0.92, 0.42]], 0.009, S.dark, 40); b.box(x(8.8), 1.12, 0, 0.2, 0.18, 0.02, S.skinDark); b.box(x(6.2), -0.69, 0, 0.2, 0.16, 0.02, S.skinDark) }
    if (kind !== 'ex' && kind !== 'j') both((s) => {
      // 밀착형 연료탱크(E) / 매끈한 밀착형 무장창(SE)
      const k = kind === 'se' ? 1.12 : 1
      body(b, L, [[8.4, 0.06, 0.2, -0.2, -0.5, 3, 3, s * 1.86], [9.7, 0.4 * k, 0.36, -0.22, -0.78, 3, 3, s * 1.98], [12, 0.46 * k, 0.36, -0.22, -0.82, 3, 3, s * 1.98], [14.2, 0.4 * k, 0.3, -0.2, -0.74, 3, 3, s * 1.86], [16, 0.07, 0.12, -0.15, -0.36, 3, 3, s * 1.66]], S.skin, 28, 24)
      if (kind === 'se' && b.hi) { const o = s * 2.49; b.tube([[x(9.4), 0.02, o - s * 0.02], [x(9.6), -0.3, o], [x(9.4), -0.62, o - s * 0.06], [x(13.0), -0.6, o - s * 0.1], [x(12.8), -0.28, o - s * 0.03], [x(13.0), 0.0, o - s * 0.06], [x(9.4), 0.02, o - s * 0.02]], 0.011, S.dark, 48); for (const d of [10.2, 11.2, 12.2]) b.box(x(d), -0.28, o - s * 0.012, 0.16, 0.1, 0.03, S.skinDark, { c: 0.01 }) }
    })
    // 45도 후퇴, 비스듬히 잘린 날개끝
    wing(b, L, [[1.7, 9.1, 15.15, 0.5, 0.045], [2.0, 9.45, 15.15, 0.5, 0.05], [4.08, 11.6, 15.15, 0.45, 0.04], [5.9, 13.42, 15.6, 0.41, 0.034], [6.525, 14.08, 14.56, 0.4, 0.03]])
    // 톱니가 난 수평꼬리와 꼬리 받침대
    wing(b, L, [[1.6, 16.05, 18.75, 0, 0.032], [2.86, 17.15, 19.12, 0, 0.032], [2.9, 16.88, 19.13, 0, 0.032], [4.08, 18.35, 19.4, 0, 0.028], [4.32, 18.72, 19.05, 0, 0.026]])
    both((s) => body(b, L, [[13.6, 0.12, 0.4, 0.1, -0.2, 3, 3, s * 1.75], [15.4, 0.33, 0.42, 0.06, -0.3, 3.4, 3.4, s * 1.72], [17.2, 0.3, 0.3, 0.02, -0.26, 3, 3, s * 1.66], [18.9, 0.12, 0.12, 0, -0.12, 2, 2, s * 1.68]], S.skin, 22, 18))
    const cant = kind === 'se' ? 0.262 : 0
    fin(b, L, { r: [15.7, 18.5], t: [18.0, 18.82], z: 1.7, y: 0.32, h: 3.12, cant, surf: S.skin })
    both((s) => {
      const tz = s * (1.7 + Math.sin(cant) * 3.14), ty = 0.32 + Math.cos(cant) * 3.14
      b.lathe([[0.55, 0], [0.4, 0.055], [-0.4, 0.075], [-0.55, 0.03]], S.skinDark, { pos: [x(18.25), ty, tz], seg: 12 })
            nozzle(b, L, 16.95, 1.15, 0.6, s * 0.76, 0, { petals: kind === 'e' || kind === 'k' ? 15 : 12, bare: kind === 'e' || kind === 'k' })
    })
    if (kind === 'ex') both((s) => {
      // 전자전 장비(EPAWSS) 덮개, 동체 네 귀퉁이 미사일, 안쪽·바깥쪽 날개 파일런의 다중 발사대
      b.box(x(18.9), 0, s * 1.68, 0.4, 0.2, 0.2, S.radome, { c: 0.06 }); b.lathe([[0.2, 0], [0.1, 0.07], [-0.2, 0.08]], S.radome, { pos: [x(13.6), 0.41, s * 6.05], seg: 12 })
      for (const d of [9.7, 13.6]) store(b, x(d), -0.78, s * 1.75, 3.66, 0.089, { mid: true })
      pylon(b, x(11.9), 0.44, s * 3.0, 2.4, 0.5)
      if (b.hi) b.box(x(11.0), 0.12, s * 3.0, 2.2, 0.1, 0.74, S.skinPlain, { c: 0.02 })
      for (const o of [-0.4, 0.4]) store(b, x(10.9), 0.0, s * 3.0 + o, 3.66, 0.089, { mid: true })
      for (const o of [-0.17, 0.17]) store(b, x(10.8), -0.32, s * 3.0 + o, 3.66, 0.089, { mid: true })
      pylon(b, x(12.4), 0.38, s * 5.1, 1.7, 0.34); if (b.hi) b.box(x(12.4), 0.02, s * 5.1, 1.7, 0.08, 0.42, S.skinPlain, { c: 0.02 })
      for (const o of [-0.22, 0.22]) store(b, x(12.2), -0.12, s * 5.1 + o, 3.66, 0.089, { mid: true })
    })
    if (kind === 'j') both((s) => { pylon(b, x(11.9), 0.44, s * 3.0, 2.2, 0.5); for (const o of [-0.36, 0.36]) store(b, x(10.6), 0.06, s * 3.0 + o, 2.95, 0.064, {}); for (const d of [9.4, 13.2]) store(b, x(d), -0.72, s * 1.5, 3.66, 0.1, { mid: true }) })
    if (kind === 'k') irst(b, L, 6.6, -0.86, -1.3, 0.12, [0x6a4a2c, 0.06, 0.7, 0, 0])
    if (kind === 'e' || kind === 'k') both((s) => {
      pylon(b, x(11.9), 0.44, s * 3.0, 2.2, 0.5); store(b, x(10.9), -0.32, s * 3.0, 4.2, 0.2, { surf: S.skinPlain, fins: 0.7 }); store(b, x(10.6), 0.06, s * 3.36, 3.66, 0.089, { mid: true }); store(b, x(10.6), 0.06, s * 2.64, 2.95, 0.064, {})
      for (let i = 0; i < 3; i += 1) for (const o of [-0.2, 0.16]) store(b, x(9.7 + i * 1.75), -1.0 + Math.abs(o - 0.16) * 0.3, s * (2.12 + o), 1.6, 0.1, { surf: S.skinDark, fins: 0.8 })
      // 흡입구 아래 항법·조준 포드
      b.lathe([[1.0, 0], [0.85, 0.14], [0.5, 0.18], [-0.8, 0.18], [-1.0, 0.1]], S.skinDark, { pos: [x(7.6), -1.1, s * 1.3], seg: 18 }); b.sphere(x(6.72), -1.1, s * 1.3, 0.13, S.lens, { seg: 14 }); b.box(x(7.6), -0.92, s * 1.3, 0.9, 0.2, 0.1, S.skinPlain)
    })
  },
})
const f15 = eagle('e'), f15ex = eagle('ex'), f15se = eagle('se'), f15k = eagle('k'), f15j = eagle('j')

const flanker = (b, L, o) => {
  body(b, L, o.body)
  // 엔진 나셀 사이가 벌어진 통로형 동체
  both((s) => {
    duct(b, L, o.duct(s), { rake: o.rake })
    body(b, L, o.nac(s), S.skin, 26, 24)
  })
}
const su57 = jet({
  mark: 'ru', radome: 1.7, edge: { s: [0xb4bec4, 0.5, 0.1, 1, 0], w: 0.05, c: 4 }, gun: [4.7, 0.42, 0.86], saw: [[7.0, 11.8, 0.62, 0.44]], L: 20.1, h: 2.1, nose: [5.2, -0.4], main: [11.8, 1.9, -0.4], noz: [[19.2, 0, 1.3, 0.52], [19.2, 0, -1.3, 0.52]],
  build(b, L) {
    stealthBody(b, L, { end: 17.8, part: 6.6, lip: [6.9, 7.5, 8.0, 7.5], throat: 10.4, mark: 10.6, zig: [9.2, 12.4],
      A: [[0, -0.34], [0.5, -0.1], [1.4, 0.15], [3, 0.52], [5, 0.86], [6.4, 1.0], [8, 0.98], [10.5, 0.82], [14, 0.6], [17.8, 0.4]],
      C: [[0, 0.03, -0.36], [0.5, 0.32, -0.3], [1.4, 0.58, -0.22], [3, 0.84, -0.06], [4.6, 0.98, 0.05], [5.3, 1.12, 0.08], [6.4, 1.6, 0.1], [7.5, 2.08, 0.11], [9, 2.26, 0.12], [13, 2.28, 0.1], [16, 2.1, 0.07], [17.8, 1.95, 0.04]],
      F: [[0, 0.03, -0.36], [0.5, 0.32, -0.3], [1.4, 0.58, -0.22], [3, 0.84, -0.06], [4.6, 0.98, 0.05], [6.6, 0.98, 0.04], [8, 0.92, 0], [18, 0.86, -0.02]],
      K: [[0, 0.02, -0.4], [0.5, 0.2, -0.54], [1.4, 0.36, -0.67], [3, 0.5, -0.74], [5, 0.56, -0.72], [7.2, 0.62, -0.62], [9, 0.76, -0.42], [12, 0.82, -0.34], [17.8, 0.78, -0.24]],
      E: [[0, -0.41], [0.5, -0.57], [1.4, -0.7], [3, -0.77], [5, -0.75], [7.2, -0.65], [9, -0.45], [12, -0.37], [17.8, -0.26]],
      O: [[7.4, 1.72, -0.86], [9, 1.84, -0.92], [12, 1.86, -0.84], [15, 1.84, -0.68], [17.8, 1.82, -0.54]],
      N: [[7.4, 0.96, -0.86], [9, 0.94, -0.92], [12, 0.9, -0.84], [15, 0.86, -0.68], [17.8, 0.84, -0.54]] })
    hood(b, L, [[3.1, 0.1, 0.01, 0.5], [3.45, 0.34, 0.3, 0.54], [4.05, 0.48, 0.66, 0.57], [4.7, 0.51, 0.78, 0.58], [5.5, 0.47, 0.66, 0.6], [6.5, 0.32, 0.42, 0.62]], { mat: G.gold, frames: [4.05, 5.5], seat: [3.2, 6.1], fit: [3.15, 6.2, 0.68, 0.49] }); probes(b, L, [[2.0, -0.2, 0.66]])
    body(b, L, [[12, 0.3, 0.62, 0.3, 0.1], [16, 0.26, 0.42, 0.14, -0.1], [18.9, 0.2, 0.24, 0.04, -0.16], [20.1, 0.08, 0.12, 0.02, -0.08]], S.skin, 18, 12)
    // 앞전 연장부(움직이는 조각)와 큰 마름모 날개
    wing(b, L, [[0.85, 5.1, 15.0, 0.12, 0.02], [1.45, 6.0, 16.5, 0.12, 0.024], [2.15, 7.55, 16.65, 0.12, 0.028], [2.3, 8.55, 16.6, 0.12, 0.03], [6.35, 12.95, 15.3, 0.05, 0.032], [7.05, 13.75, 14.75, 0.04, 0.03]])
    wing(b, L, [[1.95, 15.3, 18.9, 0.04, 0.034], [3.7, 17.15, 19.75, 0.04, 0.034], [5.1, 18.65, 19.35, 0.04, 0.03]])
    fin(b, L, { r: [14.5, 17.7], t: [16.45, 17.75], z: 1.98, y: 0.28, h: 2.55, cant: 0.45 })
    both((s) => nozzle(b, L, 18.0, 1.2, 0.58, s * 1.3, 0))
    irst(b, L, 2.95, 0.51, 0.2, 0.14)
  },
})
const su35 = jet({
  mark: 'ru', radome: 2.35, noseSurf: [0x858a88, 0.48, 0.05, 0, 0], gun: [6.6, 0.45, 0.98], pods: true, L: 21.9, h: 2.35, nose: [6.2, -0.5], main: [12.2, 2.1, -0.4], noz: [[19.9, -0.25, 1.28, 0.52], [19.9, -0.25, -1.28, 0.52]],
  build(b, L) {
    b.cyl(L / 2 + 0.2, -0.77, 0, 0.02, 0.8, 'x', S.bare, { seg: 8 })
    flanker(b, L, {
      body: [[0, 0.03, -0.74, -0.77, -0.8], [0.7, 0.31, -0.36, -0.7, -1.0], [1.7, 0.55, 0.0, -0.57, -1.1], [2.9, 0.71, 0.32, -0.4, -1.1], [4.2, 0.8, 0.6, -0.2, -1.02], [5.6, 0.84, 0.82, -0.06, -0.86, 1.9, 2], [7.4, 1.15, 0.96, 0.08, -0.62, 1.6, 2.1], [9.4, 1.75, 0.84, 0.12, -0.42, 1.5, 2.4], [12.5, 2.05, 0.6, 0.12, -0.3, 1.8, 2.6], [16, 1.2, 0.4, 0.08, -0.2], [19.6, 0.42, 0.3, 0.06, -0.2], [21.9, 0.14, 0.18, 0.06, -0.06]], rake: 0.6,
      duct: (s) => [[8.4, 0.48, -0.12, -0.6, -1.2, 9, 9, s * 1.3], [10.2, 0.5, 0.0, -0.55, -1.18, 6, 6, s * 1.3], [13, 0.56, 0.3, -0.35, -0.98, 2.6, 2.6, s * 1.28], [15, 0.58, 0.32, -0.25, -0.82, 2, 2, s * 1.28]],
      nac: (s) => [[12, 0.56, 0.36, -0.3, -0.92, 2, 2.2, s * 1.28], [16, 0.62, 0.36, -0.25, -0.86, 2, 2, s * 1.28], [18.6, 0.56, 0.3, -0.25, -0.8, 2, 2, s * 1.28]],
    })
    hood(b, L, [[4.15, 0.1, 0.01, 0.6], [4.5, 0.32, 0.32, 0.65], [5.15, 0.46, 0.72, 0.7], [5.8, 0.51, 0.92, 0.72], [6.7, 0.48, 0.84, 0.75], [7.7, 0.36, 0.56, 0.78]], { frames: [5.12], seat: [4.3, 7.2], fit: [4.2, 7.4, 0.78, 0.49] }); probes(b, L, [[2.7, -0.3, 0.7], [3.3, 0.1, 0.72]])
    irst(b, L, 4.0, 0.63, 0.17, 0.155)
    body(b, L, [[6.6, 0.42, 1.16, 0.7, 0.3], [7.6, 0.54, 1.2, 0.6, 0.3], [9, 0.6, 1.1, 0.6, 0.3], [10.5, 0.56, 0.96, 0.5, 0.3], [13.4, 0.42, 0.7, 0.4, 0.2], [17, 0.2, 0.4, 0.2, 0.1]], S.skin, 18, 12)
    wing(b, L, [[0.75, 5.9, 14.8, 0.14, 0.018], [1.3, 7.3, 15.6, 0.13, 0.024], [1.85, 8.7, 15.7, 0.12, 0.03], [2.3, 9.4, 15.75, 0.1, 0.036], [7.3, 14.0, 16.35, 0.06, 0.034]])
    both((s) => { b.cyl(L / 2 - 14.9, 0.06, s * 7.45, 0.13, 3.0, 'x', S.radome, { seg: 14, r2: 0.06 }) })
    wing(b, L, [[1.9, 16.3, 19.0, -0.12, 0.035], [2.4, 16.5, 19.4, -0.12, 0.035], [4.9, 19.0, 20.4, -0.12, 0.03]])
    fin(b, L, { r: [13.7, 17.6], t: [16.5, 18.2], z: 1.98, y: 0.2, h: 3.35, cant: 0 })
    both((s) => nozzle(b, L, 18.5, 1.4, 0.6, s * 1.28, -0.25))
    aamPair(b, L / 2 - 13.4, 0.0, 4.6, 4.0, 0.11); aamPair(b, L / 2 - 13.9, 0.0, 6.1, 2.95, 0.085); both((s) => store(b, L / 2 - 11.6, -1.42, s * 1.28, 4.0, 0.11, { mid: true }))
  },
}, 'su35')
const j20 = jet({
  mark: 'cn', radome: 2.1, edge: { s: [0xaeb4b4, 0.6, 0, 1, 0], w: 0.045, c: 4 }, saw: [[7.6, 12.6, 0.9, 0.9]], L: 21.2, h: 2.15, nose: [5.6, -0.55], main: [13.0, 1.7, -0.5], noz: [[20.2, 0, 0.72, 0.52], [20.2, 0, -0.72, 0.52]],
  build(b, L) {
    stealthBody(b, L, { end: 18.9, part: 5.9, lip: [6.1, 6.95, 6.6, 6.2], throat: 9.4,
      A: [[0, -0.32], [0.4, -0.12], [1.3, 0.16], [2.8, 0.48], [4.5, 0.78], [6.2, 1.08], [7.6, 1.14], [10.5, 1.0], [15, 0.8], [18.9, 0.52]],
      C: [[0, 0.03, -0.34], [0.4, 0.32, -0.3], [1.3, 0.62, -0.24], [2.8, 0.88, -0.13], [4.5, 1.03, -0.02], [5.9, 1.14, 0.06], [6.4, 1.42, 0.09], [7.0, 1.78, 0.11], [9, 1.92, 0.12], [13, 1.96, 0.1], [16, 1.78, 0.06], [18.9, 1.3, 0]],
      F: [[0, 0.03, -0.34], [0.4, 0.32, -0.3], [1.3, 0.62, -0.24], [2.8, 0.88, -0.13], [4.5, 1.03, -0.02], [5.9, 1.14, 0.06], [7.2, 1.02, 0.03], [9.6, 0.9, -0.05]],
      K: [[0, 0.02, -0.36], [0.4, 0.2, -0.53], [1.3, 0.38, -0.7], [2.8, 0.54, -0.83], [4.5, 0.62, -0.89], [6.2, 0.68, -0.92], [9, 0.72, -0.94], [15, 0.7, -0.78], [18.9, 0.6, -0.5]],
      E: [[0, -0.38], [0.4, -0.56], [1.3, -0.73], [2.8, -0.86], [4.5, -0.91], [6.2, -0.94], [10, -0.96], [15, -0.8], [18.9, -0.52]],
      O: [[6.4, 1.32, -0.9], [8.2, 1.5, -0.94], [12, 1.55, -0.88], [15.5, 1.42, -0.7], [18.9, 1.1, -0.5]] })
    both((s) => { body(b, L, [[5.4, 0.02, 0, -0.24, -0.45, 2, 2, s * 0.9], [6.2, 0.2, 0.2, -0.24, -0.7, 2, 2, s * 0.98], [7.2, 0.12, 0.2, -0.24, -0.6, 2, 2, s * 1.04]], S.skin, 16, 8) })
    hood(b, L, [[3.35, 0.08, 0.01, 0.55], [3.7, 0.31, 0.27, 0.59], [4.4, 0.47, 0.62, 0.63], [5.1, 0.52, 0.78, 0.65], [6.0, 0.48, 0.7, 0.67], [7.2, 0.3, 0.46, 0.7]], { mat: [0x3a2c18, 0.05, 0.8, 0, 0], frames: [4.6], seat: [3.5, 6.6], rail: 0.045, fit: [3.4, 6.85, 0.69, 0.5] }); if (b.hi) b.poly([[L / 2 - 1.5, -0.72, 0], [L / 2 - 1.9, -0.76, 0.2], [L / 2 - 1.9, -0.76, -0.2], [L / 2 - 2.4, -0.8, 0.12], [L / 2 - 2.4, -0.8, -0.12], [L / 2 - 1.95, -1.0, 0.1], [L / 2 - 1.95, -1.0, -0.1]], G.gold, { c: 0.01 }); probes(b, L, [[2.2, -0.3, 0.68]])
    // 카나드 + 뒤로 물러난 삼각날개
    wing(b, L, [[1.5, 7.25, 10.15, 0.4, 0.034], [3.6, 9.2, 10.5, 0.62, 0.03], [3.95, 9.6, 10.4, 0.66, 0.028]]); b.wings.pop()
    wing(b, L, [[1.8, 10.75, 18.5, 0.1, 0.03], [2.1, 11.0, 18.4, 0.1, 0.032], [5.95, 15.1, 17.2, 0.02, 0.03], [6.5, 15.75, 16.75, 0, 0.028]])
    fin(b, L, { r: [15.9, 18.9], t: [18.05, 19.35], z: 1.62, y: 0.4, h: 2.45, cant: 0.45 })
    fin(b, L, { r: [16.8, 19.2], t: [18.4, 19.4], z: 1.5, y: -0.35, h: -1.0, cant: -0.5, cap: false })
    both((s) => nozzle(b, L, 18.8, 1.4, 0.58, s * 0.72, 0))
  },
}, 'j20')
const rafale = jet({
  mark: 'fr', radome: 1.7, gun: [5.4, -0.2, 1.16], pods: true, L: 15.27, h: 2.0, nose: [4.6, -0.55], main: [8.8, 1.35, -0.5], noz: [[14.6, 0, 0.5, 0.4], [14.6, 0, -0.5, 0.4]],
  build(b, L) {
    body(b, L, [[0, 0.02, -0.24, -0.26, -0.28], [0.6, 0.22, -0.02, -0.23, -0.44], [1.5, 0.41, 0.2, -0.16, -0.54], [2.5, 0.54, 0.4, -0.08, -0.6], [4.0, 0.66, 0.58, -0.02, -0.66, 2, 2.2], [6.5, 1.15, 0.66, 0.02, -0.74, 2, 2.6], [10, 1.2, 0.62, 0.04, -0.66, 2, 2.6], [13.4, 0.96, 0.48, 0.02, -0.46, 2.2, 2.4]])
    both((s) => duct(b, L, [[4.6, 0.34, -0.06, -0.46, -0.9, 2.4, 2.4, s * 0.82], [6.0, 0.42, 0.05, -0.4, -0.88, 2.4, 2.4, s * 0.86], [9.5, 0.4, 0.2, -0.2, -0.68, 2, 2, s * 0.75]], { rake: 0.3 }))
    hood(b, L, [[2.55, 0.1, 0.01, 0.4], [2.85, 0.28, 0.26, 0.43], [3.4, 0.41, 0.56, 0.46], [4.0, 0.45, 0.7, 0.47], [4.8, 0.42, 0.62, 0.48], [5.7, 0.3, 0.38, 0.5]], { mat: [0x33281a, 0.05, 0.75, 0, 0], frames: [3.38], seat: [2.6, 5.3], fit: [2.6, 5.5, 0.64, 0.43] }); irst(b, L, 2.3, 0.39, 0.15, 0.11); irst(b, L, 2.3, 0.38, -0.15, 0.095, S.dark); probes(b, L, [[1.7, -0.25, 0.42]])
    b.tube([[L / 2 - 1.9, 0.2, 0.3], [L / 2 - 1.75, 0.46, 0.4], [L / 2 - 1.5, 0.58, 0.44], [L / 2 - 0.55, 0.66, 0.46]], 0.042, S.skin, 18); b.cyl(L / 2 - 0.42, 0.67, 0.46, 0.05, 0.22, 'x', S.steel, { seg: 12 })
    body(b, L, [[5.2, 0.28, 0.72, 0.5, 0.3], [6.6, 0.42, 0.9, 0.5, 0.3], [10, 0.36, 0.76, 0.4, 0.2], [13.4, 0.2, 0.5, 0.3, 0.1]], S.skin, 18, 12)
    wing(b, L, [[0.95, 4.9, 6.7, 0.42, 0.035], [2.7, 6.6, 7.4, 0.46, 0.03]])
    wing(b, L, [[0.7, 5.8, 12.6, 0.06, 0.022], [1.3, 7.3, 12.9, 0.06, 0.034], [5.35, 11.4, 12.9, 0.0, 0.03]])
    fin(b, L, { r: [9.5, 13.6], t: [12.8, 14.2], y: 0.5, h: 2.85, th: 0.05, twin: false })
    both((s) => { nozzle(b, L, 13.4, 1.05, 0.46, s * 0.5, 0); b.box(L / 2 - 12.0, 0, s * 5.42, 2.2, 0.08, 0.08, S.skinPlain); store(b, L / 2 - 11.8, 0, s * 5.5, 3.1, 0.08, { mid: true }) })
    both((s) => { pylon(b, L / 2 - 10.0, 0.0, s * 3.0, 1.9, 0.35); store(b, L / 2 - 9.8, -0.5, s * 3.0, 3.1, 0.15, { surf: S.skinDark, mid: true, fins: 0.7 }) })
  },
}, 'rafale')
const typhoon = jet({
  mark: 'eu', radome: 1.8, gun: [5.2, 0.0, 0.72], pods: true, L: 15.96, h: 2.05, nose: [4.8, -0.95], main: [9.6, 1.9, -0.2], noz: [[15.6, 0, 0.5, 0.42], [15.6, 0, -0.5, 0.42]],
  build(b, L) {
    body(b, L, [[0, 0.02, -0.18, -0.2, -0.22], [0.6, 0.21, 0.04, -0.17, -0.38], [1.6, 0.41, 0.26, -0.1, -0.52], [3.0, 0.57, 0.48, -0.02, -0.62], [4.6, 0.66, 0.66, 0.02, -0.66], [7, 0.95, 0.7, 0.05, -0.7, 2.2, 2.8], [11, 1.05, 0.62, 0.05, -0.62, 2.2, 2.8], [14.4, 0.94, 0.46, 0.02, -0.46, 2.2, 2.4]])
    // 턱 밑 사각 흡입구
    duct(b, L, [[4.9, 0.9, -0.56, -0.74, -1.24, 14, 5, 0], [6.4, 0.9, -0.42, -0.76, -1.22, 9, 5, 0], [9.5, 0.82, -0.2, -0.5, -0.92, 3, 3, 0], [12, 0.7, -0.1, -0.3, -0.6, 2, 2, 0]], { rake: 0.35 })
    b.box(L / 2 - 6.1, -0.88, 0, 1.5, 0.6, 0.05, S.skinPlain); if (b.hi) b.box(L / 2 - 5.2, -0.6, 0, 1.6, 0.04, 1.6, S.skinDark, { c: 0.01 })
    hood(b, L, [[2.7, 0.1, 0.01, 0.42], [3.0, 0.29, 0.3, 0.45], [3.6, 0.43, 0.66, 0.48], [4.3, 0.48, 0.84, 0.5], [5.2, 0.46, 0.76, 0.52], [6.2, 0.34, 0.5, 0.54]], { frames: [3.55], seat: [2.8, 5.8], fit: [2.75, 5.95, 0.72, 0.46] }); irst(b, L, 2.65, 0.39, -0.27, 0.13, S.dark); probes(b, L, [[1.9, -0.35, 0.42], [2.2, -0.42, 0.44]])
    body(b, L, [[5.4, 0.32, 0.82, 0.5, 0.3], [6.6, 0.46, 0.94, 0.5, 0.3], [10.5, 0.4, 0.84, 0.4, 0.2], [14.3, 0.2, 0.48, 0.3, 0.1]], S.skin, 18, 12)
    wing(b, L, [[0.5, 3.0, 4.5, 0.12, 0.04], [2.05, 4.35, 5.0, -0.12, 0.03]])
    wing(b, L, [[0.8, 6.4, 13.9, -0.1, 0.03], [1.2, 7.4, 13.9, -0.1, 0.034], [5.3, 12.9, 14.4, -0.12, 0.028]])
    both((s) => b.cyl(L / 2 - 13.6, -0.1, s * 5.4, 0.13, 3.0, 'x', S.radome, { seg: 14, r2: 0.05 }))
    fin(b, L, { r: [10.2, 14.4], t: [13.5, 14.9], y: 0.52, h: 2.85, th: 0.05, twin: false })
    both((s) => nozzle(b, L, 14.4, 1.05, 0.48, s * 0.5, 0))
    aamPair(b, L / 2 - 11.4, -0.12, 3.9, 2.95, 0.07); both((s) => { store(b, L / 2 - 8.4, -1.1, s * 0.75, 3.7, 0.09, { mid: true }); pylon(b, L / 2 - 11.0, -0.12, s * 2.7, 2.0, 0.35); store(b, L / 2 - 10.8, -0.62, s * 2.7, 3.7, 0.09, { mid: true }) })
  },
}, 'typhoon')

const a10 = jet({
  mark: 'us', flank: [9.6, 0.05, 0.7, 0.3], gun: [-0.6, -0.4, 0.08], pods: true, L: 16.26, h: 2.3, nose: [3.4, -0.7], main: [7.9, 2.65, -0.7], noz: [],
  build(b, L) {
    body(b, L, [[0.32, 0.06, -0.02, -0.12, -0.22], [0.38, 0.24, 0.09, -0.12, -0.36, 2.2, 2.2], [0.62, 0.42, 0.26, -0.12, -0.56, 2.2, 2.3], [1.2, 0.56, 0.42, -0.1, -0.74, 2.2, 2.4], [2.4, 0.66, 0.55, -0.08, -0.84, 2.2, 2.6], [5, 0.7, 0.72, -0.05, -0.86, 2, 2.6], [9, 0.68, 0.7, -0.05, -0.76, 2, 2.6], [13, 0.44, 0.52, 0.05, -0.4], [16.1, 0.16, 0.36, 0.2, 0.02]])
    // 기수의 7연장 기관포
    b.lathe([[0.42, 0.13], [0.42, 0.18], [0.1, 0.19], [-0.5, 0.26], [-0.6, 0.2]], S.dark, { pos: [L / 2 - 0.35, -0.4, 0.08], seg: 24 }); if (b.hi) for (let i = 0; i < 7; i += 1) { const a = i / 7 * Math.PI * 2; b.cyl(L / 2 + 0.24, -0.4 + Math.sin(a) * 0.1, 0.08 + Math.cos(a) * 0.1, 0.028, 0.6, 'x', S.steel, { seg: 10 }) }
    hood(b, L, [[1.75, 0.2, 0.01, 0.46], [1.85, 0.3, 0.16, 0.47], [2.35, 0.44, 0.62, 0.5], [2.95, 0.5, 0.86, 0.52], [3.7, 0.49, 0.84, 0.54], [4.6, 0.4, 0.52, 0.58], [5.2, 0.28, 0.24, 0.62]], { frames: [2.4, 4.3], flat: 2.38, seat: [1.8, 4.7], rail: 0.045, fit: [1.75, 5.0, 0.75, 0.48] }); probes(b, L, [[1.0, 0.1, 0.5]])
    wing(b, L, [[0.5, 6.5, 9.6, -0.62, 0.13], [3.2, 6.5, 9.6, -0.62, 0.13], [8.6, 7.1, 9.2, 0.05, 0.12]])
    both((s) => { foil(b, [{ p: [L / 2 - 7.1, 0.05, s * 8.6], c: 2.1, t: 0.1 }, { p: [L / 2 - 7.8, -0.35, s * 8.8], c: 1.2, t: 0.06 }], [0, 0.4, s * 0.9]) })
    // 뒤 동체 위 쌍발 터보팬
    both((s) => {
      b.lathe([[1.55, 0.62], [1.6, 0.7], [1.35, 0.8], [0.4, 0.82], [-0.9, 0.7], [-1.5, 0.5], [-1.5, 0.42], [-1.0, 0.4]], S.skin, { pos: [L / 2 - 11.3, 1.05, s * 1.35], seg: 36 })
      b.cyl(L / 2 - 9.95, 1.05, s * 1.35, 0.62, 0.04, 'x', S.black, { seg: 30 }); b.lathe([[1.5, 0], [1.3, 0.14], [1.1, 0.2]], S.bare, { pos: [L / 2 - 11.3, 1.05, s * 1.35], seg: 18 })
      if (b.hi) for (let i = 0; i < 20; i += 1) { const a = i / 20 * Math.PI * 2; b.box(L / 2 - 9.92, 1.05 + Math.sin(a) * 0.4, s * 1.35 + Math.cos(a) * 0.4, 0.05, 0.42, 0.04, S.steel, { c: 0, rot: [Math.PI / 2 - a, 0.4, 0] }) }
      b.cyl(L / 2 - 12.75, 1.05, s * 1.35, 0.42, 0.05, 'x', S.black, { seg: 24 })
      foil(b, [{ p: [L / 2 - 10.4, 0.5, s * 0.3], c: 2.0, t: 0.16 }, { p: [L / 2 - 10.4, 0.95, s * 0.75], c: 2.0, t: 0.16 }], [0, 0.7, -s * 0.7])
      // 주륜 덮개
      body(b, L, [[5.6, 0.1, -0.5, -0.7, -0.9, 2, 2, s * 2.65], [6.6, 0.3, -0.42, -0.75, -1.1, 2, 2, s * 2.65], [8.8, 0.3, -0.42, -0.75, -1.08, 2, 2, s * 2.65], [10.2, 0.08, -0.5, -0.65, -0.8, 2, 2, s * 2.65]], S.skin, 18, 10)
    })
    wing(b, L, [[0.2, 13.6, 15.6, 0.2, 0.09], [2.8, 13.8, 15.5, 0.2, 0.09]])
    fin(b, L, { r: [13.5, 15.8], t: [14.1, 15.7], z: 2.85, y: -0.4, h: 2.4, cant: 0, th: 0.08 })
    both((s) => { for (const [z, kind] of [[1.5, 0], [3.8, 1], [5.2, 2], [6.6, 0]]) { const y = z < 3.2 ? -0.75 : -0.62 + (z - 3.2) / 5.4 * 0.67 - 0.1; pylon(b, L / 2 - 7.9, y, s * z, 1.5, 0.26); if (kind === 0) store(b, L / 2 - 7.7, y - 0.45, s * z, 2.2, 0.15, { surf: S.skinDark, fins: 0.7 }); else if (kind === 1) { for (const [oy, oz] of [[-0.46, 0], [-0.32, 0.24], [-0.32, -0.24]]) store(b, L / 2 - 7.6, y + oy, s * z + oz, 2.5, 0.12, { fins: 0.9 }) } else b.cyl(L / 2 - 7.8, y - 0.44, s * z, 0.2, 1.6, 'x', S.paintDark, { seg: 18 }) } })
  },
}, 'a10')

// ---- 미그·수호이 구형기 ----
/** MiG-29: 떨어진 두 엔진, 쐐기로 자른 흡입구, 둥근 어깨 연장부 */
const mig29 = jet({
  mark: 'ru', radome: 1.75, gun: [5.2, 0.32, -0.86], pods: true, L: 17.32, h: 1.95, nose: [5.0, -0.5], main: [9.8, 1.55, -0.4], noz: [[15.3, -0.18, 0.98, 0.44], [15.3, -0.18, -0.98, 0.44]],
  build(b, L) {
    b.cyl(L / 2 + 0.25, -0.5, 0, 0.022, 1.0, 'x', S.bare, { seg: 8 })
    flanker(b, L, {
      body: [[0, 0.03, -0.47, -0.5, -0.53], [0.6, 0.25, -0.2, -0.46, -0.72], [1.5, 0.43, 0.08, -0.36, -0.82], [2.5, 0.54, 0.32, -0.26, -0.84], [3.6, 0.62, 0.54, -0.14, -0.78], [4.8, 0.72, 0.68, -0.04, -0.64, 1.9, 2], [6.2, 1.05, 0.72, 0.06, -0.44, 1.6, 2.2], [8, 1.5, 0.62, 0.1, -0.34, 1.5, 2.5], [10.5, 1.55, 0.48, 0.1, -0.24, 1.8, 2.6], [13, 0.95, 0.34, 0.06, -0.16], [15, 0.4, 0.24, 0.04, -0.12], [16.2, 0.16, 0.14, 0.02, -0.06]], rake: 0.62,
      duct: (s) => [[6.1, 0.4, -0.08, -0.5, -0.98, 9, 7, s * 0.98], [7.6, 0.42, 0.0, -0.46, -0.98, 6, 6, s * 0.98], [10, 0.47, 0.26, -0.28, -0.8, 2.6, 2.6, s * 0.98], [12, 0.48, 0.28, -0.2, -0.68, 2, 2, s * 0.98]],
      nac: (s) => [[9.4, 0.46, 0.28, -0.24, -0.76, 2, 2.2, s * 0.98], [12.6, 0.52, 0.32, -0.19, -0.7, 2, 2, s * 0.98], [14.6, 0.46, 0.28, -0.18, -0.64, 2, 2, s * 0.98]],
    })
    hood(b, L, [[3.15, 0.1, 0.01, 0.42], [3.45, 0.28, 0.3, 0.46], [4.0, 0.42, 0.62, 0.52], [4.6, 0.46, 0.76, 0.55], [5.4, 0.42, 0.64, 0.58], [6.2, 0.3, 0.4, 0.6]], { frames: [3.98], seat: [3.25, 5.8], fit: [3.15, 6.0, 0.68, 0.44] }); irst(b, L, 3.0, 0.42, 0.16, 0.13); probes(b, L, [[2.2, -0.3, 0.52]])
    body(b, L, [[5.4, 0.34, 0.85, 0.5, 0.2], [6.5, 0.44, 0.91, 0.4, 0.2], [10, 0.4, 0.76, 0.3, 0.1], [13, 0.26, 0.5, 0.2, 0.1], [15, 0.12, 0.3, 0.1, 0]], S.skin, 18, 12)
    wing(b, L, [[0.7, 4.7, 11.6, 0.1, 0.018], [1.1, 5.6, 12.1, 0.1, 0.026], [1.5, 6.9, 12.2, 0.09, 0.034], [1.85, 7.9, 12.2, 0.08, 0.04], [5.68, 11.0, 12.45, 0.0, 0.036]])
    wing(b, L, [[1.45, 13.0, 15.6, -0.12, 0.035], [1.85, 13.3, 15.9, -0.12, 0.035], [3.85, 15.9, 17.2, -0.14, 0.03]])
    fin(b, L, { r: [10.3, 14.3], t: [13.8, 15.6], z: 1.42, y: 0.18, h: 2.55, cant: 0.1 }); if (b.hi) both((s) => { for (let i = 0; i < 4; i += 1) b.box(L / 2 - 6.6 - i * 0.22, 0.42, s * 0.92, 0.14, 0.03, 0.42, S.dark, { c: 0, rot: [s * 0.35, 0, 0] }) })
    both((s) => nozzle(b, L, 14.5, 1.0, 0.48, s * 0.98, -0.18))
    aamPair(b, L / 2 - 10.0, 0.0, 2.9, 4.0, 0.11); aamPair(b, L / 2 - 10.9, 0.0, 3.8, 2.9, 0.085); aamPair(b, L / 2 - 11.5, 0.0, 4.7, 2.9, 0.085)
  },
})
/** MiG-21bis: 기수 흡입구와 뾰족한 원뿔, 삼각날개, 굵은 등줄기 */
const mig21 = jet({
  mark: 'ru', gun: [4.7, -0.52, 0.42], L: 14.7, h: 1.62, nose: [3.4, -0.55], main: [7.7, 1.35, -0.4], noz: [[14.4, 0, 0, 0.42]],
  build(b, L) {
    body(b, L, [[0, 0.41, 0.41, 0, -0.41], [0.12, 0.45, 0.45, 0, -0.45], [0.7, 0.5, 0.5, 0, -0.5], [2.2, 0.58, 0.58, 0, -0.6], [4.5, 0.62, 0.62, 0, -0.64], [8, 0.63, 0.62, 0, -0.62], [11, 0.61, 0.6, 0, -0.58], [13.2, 0.54, 0.53, 0, -0.52], [14.2, 0.5, 0.49, 0, -0.48]])
    // 흡입구와 충격파 원뿔
    b.lathe([[0.03, 0.4], [0.05, 0.42], [0.0, 0.455], [-0.1, 0.455]], S.bare, { pos: [L / 2, 0, 0], seg: 44 }); b.cyl(L / 2 + 0.012, 0, 0, 0.405, 0.012, 'x', S.black, { seg: 40 }); b.lathe([[0.62, 0], [0.4, 0.09], [0.1, 0.24], [0.0, 0.29]], [0x5c7a62, 0.45, 0.05, 0, 0], { pos: [L / 2 + 0.01, 0, 0], seg: 34 })
    b.cyl(L / 2 + 0.55, 0.42, 0.14, 0.022, 2.6, 'x', S.bare, { seg: 8 }); if (b.hi) for (const k of [0, 1.571]) b.box(L / 2 + 1.2, 0.42, 0.14, 0.2, 0.16, 0.008, S.bare, { c: 0, rot: [k, 0, 0] })
    hood(b, L, [[2.35, 0.14, 0.01, 0.42], [2.6, 0.3, 0.26, 0.44], [3.0, 0.4, 0.52, 0.46], [3.6, 0.42, 0.62, 0.48], [4.2, 0.4, 0.58, 0.5], [4.7, 0.36, 0.5, 0.52]], { frames: [3.0, 4.35], flat: 3.0, seat: [2.45, 4.4], fit: [2.35, 4.65, 0.56, 0.4] })
    body(b, L, [[4.2, 0.34, 0.93, 0.4, 0.2, 2.4, 2], [5.4, 0.38, 0.96, 0.4, 0.2, 2.4, 2], [8, 0.36, 0.95, 0.4, 0.2, 2.4, 2], [10.4, 0.24, 0.84, 0.4, 0.2], [12.6, 0.1, 0.62, 0.3, 0.1]], S.skin, 20, 16)
    wing(b, L, [[0.52, 5.6, 10.7, -0.04, 0.042], [0.8, 6.05, 10.85, -0.04, 0.045], [3.42, 10.1, 11.05, -0.14, 0.045], [3.577, 10.45, 11.0, -0.145, 0.04]])
    wing(b, L, [[0.45, 11.5, 13.3, 0, 0.045], [1.87, 13.55, 14.35, 0, 0.04]]); fin(b, L, { r: [9.4, 13.7], t: [12.7, 14.5], y: 0.5, h: 2.0, th: 0.045, twin: false }); fin(b, L, { r: [10.6, 13.0], t: [11.6, 13.1], y: -0.45, h: -0.62, twin: false, cap: false })
    if (b.hi) { both((s) => { b.box(L / 2 - 2.0, 0.05, s * 0.575, 0.3, 0.3, 0.02, S.skinDark, { c: 0.01 }); for (const z of [1.5, 2.4]) { const q = wingAt(b, L, z, 0.2); if (q) b.box(q.x - 0.6, q.y + 0.08, s * z, 1.5, 0.16, 0.02, S.skin, { c: 0 }) } }) }
    nozzle(b, L, 14.0, 0.75, 0.47, 0, 0, { petals: 18 })
    aamPair(b, L / 2 - 8.8, -0.08, 1.65, 2.85, 0.07); aamPair(b, L / 2 - 9.6, -0.1, 2.55, 2.85, 0.07); pylon(b, L / 2 - 6.6, -0.6, 0, 1.6, 0.3); b.lathe([[2.2, 0], [1.5, 0.2], [0.6, 0.27], [-0.8, 0.27], [-1.8, 0.14], [-2.2, 0]], S.skinPlain, { pos: [L / 2 - 6.6, -1.14, 0], seg: 26 })
  },
})
/** Su-25: 끌 모양 기수, 곧은 어깨 날개와 끝 통, 동체에 붙은 쌍발 */
const su25 = jet({
  mark: 'ru', gun: [2.6, -0.78, -0.22], pods: true, L: 15.0, h: 1.85, nose: [3.5, -0.7], main: [8.1, 1.25, -0.5], noz: [[11.6, -0.2, 0.86, 0.38], [11.6, -0.2, -0.86, 0.38]],
  build(b, L) {
    both((s) => b.cyl(L / 2 + 0.2, -0.02 - (s > 0 ? 0 : 0.06), s * 0.2, 0.02, s > 0 ? 1.5 : 1.0, 'x', S.bare, { seg: 8 }))
    body(b, L, [[0, 0.22, -0.16, -0.34, -0.56, 3.4, 3.4], [0.1, 0.3, -0.1, -0.32, -0.64, 3.4, 3.4], [0.8, 0.46, 0.13, -0.22, -0.8, 3, 3.6], [2.0, 0.58, 0.42, -0.1, -0.88, 3, 3.6], [3.4, 0.64, 0.6, -0.06, -0.92, 2.8, 3.8], [6, 0.68, 0.68, 0, -0.9, 2.8, 3.6], [9, 0.64, 0.66, 0, -0.78, 2.6, 3], [12, 0.44, 0.58, 0.1, -0.38, 2.4, 2.6], [14.4, 0.2, 0.46, 0.24, 0.02], [14.9, 0.1, 0.38, 0.26, 0.14]])
    b.box(L / 2 - 0.03, -0.34, 0, 0.1, 0.2, 0.28, S.lens, { c: 0.03 })
    hood(b, L, [[2.0, 0.18, 0.01, 0.42], [2.2, 0.34, 0.2, 0.43], [2.6, 0.42, 0.52, 0.46], [3.2, 0.44, 0.62, 0.48], [3.9, 0.4, 0.5, 0.52]], { frames: [2.62, 3.7], flat: 2.62, seat: [2.05, 3.8], rail: 0.05, fit: [2.0, 3.85, 0.57, 0.43] })
    body(b, L, [[3.5, 0.36, 0.93, 0.5, 0.3], [5, 0.44, 0.95, 0.5, 0.3], [8, 0.42, 0.9, 0.5, 0.3], [11, 0.3, 0.72, 0.4, 0.2]], S.skin, 18, 10)
    both((s) => { duct(b, L, [[4.4, 0.36, 0.28, -0.16, -0.6, 2.4, 2.4, s * 0.94], [5.6, 0.42, 0.34, -0.16, -0.68, 2.4, 2.4, s * 0.94], [9, 0.44, 0.34, -0.18, -0.7, 2.2, 2.2, s * 0.9], [11.4, 0.4, 0.22, -0.2, -0.62, 2, 2, s * 0.86]], { rake: 0.12, yaw: 0.12 }); nozzle(b, L, 11.2, 0.55, 0.4, s * 0.86, -0.2, { bare: true })
      b.lathe([[1.6, 0], [1.2, 0.13], [0.4, 0.21], [-1.1, 0.21], [-1.9, 0.1], [-2.1, 0]], S.skin, { pos: [L / 2 - 7.7, 0.16, s * 7.05], seg: 24 }); if (b.hi) b.cyl(L / 2 - 6.6, 0.0, s * 7.05, 0.1, 0.1, 'y', S.lamp, { seg: 14 }) })
    wing(b, L, [[0.7, 5.1, 9.0, 0.5, 0.09], [1.2, 5.25, 8.95, 0.48, 0.09], [3.6, 5.95, 8.75, 0.35, 0.085], [6.95, 6.9, 8.4, 0.16, 0.08]])
    wing(b, L, [[0.2, 12.0, 14.1, 0.36, 0.06], [2.3, 12.9, 14.0, 0.44, 0.06]]); fin(b, L, { r: [10.2, 14.0], t: [12.9, 14.6], y: 0.5, h: 2.4, th: 0.06, twin: false })
    both((s) => { for (const [z, kind] of [[1.9, 1], [2.9, 0], [3.9, 2], [4.9, 2], [5.8, 1]]) { const q = wingAt(b, L, z, 0.4, -1), y = q ? q.y : 0.3; pylon(b, L / 2 - 7.2, y, s * z, 1.5, 0.3); if (kind === 0) store(b, L / 2 - 7.0, y - 0.52, s * z, 2.3, 0.17, { surf: S.skinDark, fins: 0.7 }); else if (kind === 1) store(b, L / 2 - 7.0, y - 0.42, s * z, 2.85, 0.07, { mid: true }); else { b.cyl(L / 2 - 7.1, y - 0.5, s * z, 0.22, 1.7, 'x', S.paintDark, { seg: 20 }); b.cyl(L / 2 - 6.24, y - 0.5, s * z, 0.2, 0.02, 'x', S.black, { seg: 20 }) } } })
  },
})

function b2(hi) {
  const b = new Bag(hi)
  const L = 21, x = (d) => L / 2 - d
  // 전익기: 앞전은 일직선, 뒷전은 톱니(W) 모양
  const te = [[0, 21.0], [3.4, 17.6], [6.6, 20.6], [15.2, 15.0], [18.4, 18.2], [26.2, 17.6]]
  const teAt = (z) => { for (let i = 0; i < te.length - 1; i += 1) if (z <= te[i + 1][0]) return lerp(te[i][1], te[i + 1][1], (z - te[i][0]) / (te[i + 1][0] - te[i][0])); return te.at(-1)[1] }
  const zs = hi ? [0, 0.8, 1.7, 2.6, 3.4, 4.6, 5.6, 6.6, 8.8, 11, 13, 15.2, 16.8, 18.4, 22, 25.2, 26.2] : [0, 3.4, 6.6, 15.2, 18.4, 26.2]
  const le = (z) => z * 0.665
  both((s) => {
    const rings = zs.map((z) => {
      const d0 = Math.max(0, le(z)), d1 = z > 25.5 ? le(z) + 0.6 : teAt(z), c = d1 - d0
      const up = 0.85 * Math.exp(-((z / 6.5) ** 2)) + 0.045 * c * 0.5, dn = 0.95 * Math.exp(-((z / 7) ** 2)) + 0.03 * c * 0.5
      const n = hi ? 12 : 6
      const top = [], bot = []
      for (let i = 0; i <= n; i += 1) { const u = i / n; const v = Math.sin(Math.PI * u ** 0.62) ** 0.9; top.push([x(d0 + c * u), v * up, s * z]); if (i > 0 && i < n) bot.push([x(d0 + c * u), -v * dn, s * z]) }
      return [...top, ...bot.reverse()]
    })
    b.loft(rings, S.skin)
    // 등 위 엔진 덮개와 톱니 흡입구
    body(b, L, [[5.6, 1.35, 1.0, 0.7, 0.4, 2.4, 2, s * 3.6], [7.4, 1.55, 1.72, 0.9, 0.4, 2.2, 2, s * 3.6], [11, 1.5, 1.72, 0.9, 0.3, 2.2, 2, s * 3.6], [15.4, 1.2, 0.8, 0.5, 0.2, 2.4, 2, s * 3.6]], S.skin, 26, 18)
    b.poly([[x(5.7), 1.02, s * 2.4], [x(5.35), 1.0, s * 3.0], [x(5.8), 1.05, s * 3.6], [x(5.35), 1.0, s * 4.2], [x(5.75), 0.95, s * 4.8], [x(6.4), 1.42, s * 2.7], [x(6.4), 1.42, s * 4.5], [x(6.4), 0.95, s * 2.4], [x(6.4), 0.95, s * 4.8]], S.black, { c: 0.02 })
    b.box(x(15.6), 0.75, s * 3.6, 1.6, 0.05, 1.9, S.hot, { rot: [0, 0, -0.1] })
  })
  // 조종석 돌출부
  body(b, L, [[1.0, 0.5, 0.5, 0.4, 0], [3, 1.35, 1.5, 0.7, 0, 2, 2], [6, 1.7, 2.02, 0.8, 0], [11, 1.4, 1.75, 0.7, 0], [17, 0.5, 0.7, 0.4, 0]], S.skin, 30, 24)
  both((s) => { b.poly([[x(3.05), 1.25, s * 0.06], [x(3.05), 1.2, s * 0.72], [x(4.0), 1.76, s * 0.06], [x(4.0), 1.62, s * 0.72], [x(3.1), 1.2, s * 0.06], [x(4.0), 1.7, s * 0.06]], G.tint, { c: 0.03 }); b.poly([[x(3.2), 1.15, s * 0.84], [x(4.1), 1.0, s * 1.36], [x(4.1), 1.58, s * 0.84], [x(4.6), 1.4, s * 1.3], [x(4.7), 1.1, s * 1.45]], G.tint, { c: 0.03 }) })
  const m = { hull: b.build(), nozzles: [], stand: 2.9, muzzle: 3, bay: [0, -1.0, 0.9] }
  if (hi) m.legs = legs(L, 2.9, [4.4, -0.8], [11, 3.6, -0.5], { r: 0.52, nr: 0.42 })
  return fit('b2', m, L / 2)
}

function mq9(hi, { L = 11, span = 10 } = {}) {
  const b = new Bag(hi); b.rails = []
  body(b, L, [[0, 0.1, 0.18, 0, -0.16], [0.5, 0.42, 0.52, 0.05, -0.36], [1.6, 0.5, 0.62, 0.05, -0.42], [3.0, 0.42, 0.48, 0, -0.42, 2, 2], [6, 0.38, 0.4, 0, -0.4], [8.6, 0.42, 0.44, 0.02, -0.38], [10.3, 0.3, 0.3, 0, -0.28], [10.5, 0.2, 0.2, 0, -0.2]], S.skin, 26, 30)
  b.sphere(L / 2 - 1.1, -0.55, 0, 0.27, S.dark, { seg: 22 }); b.cyl(L / 2 - 0.87, -0.56, 0.06, 0.1, 0.06, 'x', S.lens, { seg: 16 })
  body(b, L, [[7.0, 0.12, 0.7, 0.55, 0.4], [7.6, 0.26, 0.78, 0.5, 0.3], [9.4, 0.22, 0.55, 0.4, 0.2]], S.skin, 18, 8)
  b.box(L / 2 - 7.05, 0.6, 0, 0.05, 0.2, 0.3, S.black)
  wing(b, L, [[0.2, 4.7, 6.2, 0.1, 0.15], [span, 5.35, 5.95, 0.5, 0.12]])
  // V자 꼬리 + 아래 수직꼬리
  fin(b, L, { r: [8.5, 9.9], t: [9.4, 10.2], z: 0.2, y: 0.15, h: 2.5, cant: 0.92, th: 0.08, cap: false })
  fin(b, L, { r: [8.6, 9.9], t: [9.3, 10.0], y: -0.25, h: -0.95, twin: false, th: 0.08, cap: false })
  both((s) => { pylon(b, L / 2 - 5.4, 0.1, s * 1.7, 1.0, 0.22); store(b, L / 2 - 5.2, -0.42, s * 1.7, 3.2, 0.14, { surf: S.skinDark, fins: 0.9 }); pylon(b, L / 2 - 5.4, 0.16, s * 3.2, 0.8, 0.18); both((k) => store(b, L / 2 - 5.4, -0.18, s * 3.2 + k * 0.14, 1.63, 0.089, { surf: S.dark, fins: 0.7 })) })
  const p = new Bag(hi)
  p.lathe([[0.1, 0.2], [-0.25, 0.14], [-0.5, 0]], S.skinDark, { seg: 20 }); for (let i = 0; i < 4; i += 1) { const a = i / 4 * Math.PI * 2; p.box(-0.05, Math.sin(a) * 0.75, Math.cos(a) * 0.75, 0.05, 1.35, 0.16, S.dark, { c: 0.01, rot: [Math.PI / 2 - a, 0.5, 0] }) }
  const m = { ...stores(b), hull: b.build(), rotors: [{ geo: p.build(), pos: [L / 2 - 10.6, 0, 0], axis: 'x', v: 60 }], stand: 1.9, muzzle: 1 }
  if (hi) m.legs = legs(L, 1.9, [2.0, -0.3], [5.9, 1.1, -0.2], { r: 0.25, nr: 0.22, twin: false })
  return L === 11 ? fit('mq9', m, L / 2) : m
}

export const AIR = { f15k, f15j, kf21, f35, f22, f16, f15, f15ex, f15se, su57, su35, j20, rafale, typhoon, a10, mig29, mig21, su25, b2, mq9, saet9: (hi) => mq9(hi, { L: 9.6, span: 10.5 }), md500, ah64, ka52, ...HELIS }
/** 다른 기체 모음(recon/recon-air.js)이 같은 부품으로 짓도록 내보낸다 */
export { jet, flanker, irst, aamPair, ring, stations, body, duct, foil, wing, wingAt, fin, hood, nozzle, pylon, legs, probes, G as TINT, lerp }
