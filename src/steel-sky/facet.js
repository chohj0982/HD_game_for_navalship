// 스텔스 전투기 동체: 옆 모서리(차인)와 아래 모서리를 진짜로 꺾인 선으로 두고, 그 사이 면을 따로 이어 각을 살린다.
// 흡입구는 속이 빈 통로이고 입술이 비스듬히 물러난다. 형태는 F-35·F-22·KF-21·J-20·Su-57 공개 영상의 썸네일을 눈으로 비교해 직접 좌표를 잡았다.
import * as THREE from 'three'
import { S, both } from './kit.js'

/** [d, z, y] 점들을 단조 곡선으로 잇는 선 */
export function line(pts) {
  const P = pts.map((p) => (p.length === 2 ? [p[0], 0, p[1]] : p)), n = P.length
  const sl = (i, k) => { if (i <= 0 || i >= n - 1) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; return (b[k] - a[k]) / (b[0] - a[0]) } const l = (P[i][k] - P[i - 1][k]) / (P[i][0] - P[i - 1][0]), r = (P[i + 1][k] - P[i][k]) / (P[i + 1][0] - P[i][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r) }
  const f = (d) => { let i = 0; while (i < n - 2 && d > P[i + 1][0]) i += 1; const a = P[i], b = P[i + 1], h = b[0] - a[0], t = Math.max(0, Math.min(1, (d - a[0]) / h)), t2 = t * t, t3 = t2 * t; return [1, 2].map((k) => (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * sl(i, k) + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * sl(i + 1, k)) }
  f.end = P.at(-1)[0]; f.knots = P.map((p) => p[0]); return f
}
const lerp = (a, b, t) => a + (b - a) * t

/**
 * 두 선 사이의 면. ra/rb: [시작 d, 끝 d](선마다 달라 비스듬한 입술을 만든다). cv(p, q, v)는 단면 곡선, m은 가로 칸 수
 */
export function strip(b, L, la, lb, ra, rb, surf, { m = 1, cv, inset = 0, up = 0, inward = false } = {}) {
  const n = Math.max(2, Math.round((ra[1] - ra[0]) * (b.hi ? 4.2 : 1.2)))
  both((s) => {
    const pos = [], idx = []
    for (let i = 0; i <= n; i += 1) {
      const u = i / n, da = lerp(ra[0], ra[1], u), db = lerp(rb[0], rb[1], u), p = la(da), q = lb(db)
      for (let j = 0; j <= m; j += 1) { const v = j / m, [z, y] = cv ? cv(p, q, v) : [lerp(p[0], q[0], v), lerp(p[1], q[1], v)]; pos.push(L / 2 - lerp(da, db, v), y + up, s * (z - inset)) }
    }
    for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) { const a = i * (m + 1) + j, c = a + m + 1; idx.push(a, a + 1, c, a + 1, c + 1, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    // 바깥(기체 축에서 멀어지는 쪽)을 보게 한다
    let w = 0; const N = g.attributes.normal; for (let i = 0; i < N.count; i += 1) w += N.getY(i) * (pos[i * 3 + 1] - up - out.y) + N.getZ(i) * (pos[i * 3 + 2] - s * out.z)
    if ((w < 0) !== inward) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals() }
    b.push(g, surf)
  })
}
const out = { y: 0, z: 0 }, SEAM = [0x555c61, 0.7, 0.05, 0.3, 0]

/** 위쪽 단면: 등에서 둥글게 내려와 옆 모서리로 뻗는다. fl: 모서리 가까이 눕는 정도 */
const dome = (k1, k2, fl) => (a, c, v) => { const w = 1 - v, B = [k1 * c[0], a[1]], D = [k2 * c[0], c[1] + fl * (a[1] - c[1])]; return [0, 1].map((k) => w * w * w * a[k] + 3 * w * w * v * B[k] + 3 * w * v * v * D[k] + v * v * v * c[k]) }

/**
 * o: { A 등, C 옆 모서리, F 앞동체 모서리(흡입구 안쪽 벽까지), K 앞동체 아래 모서리, E 배, O 바깥 아래 모서리, N 안쪽 아래 모서리(없으면 K),
 *      lip: [위 안, 위 밖, 아래 밖, 아래 안] 입술 위치, part: 앞동체 모서리가 갈라지는 d, end, throat }
 */
export function stealthBody(b, L, o, { k1 = 0.42, k2 = 0.7, fl = 0.22, lipSurf = S.skin } = {}) {
  const [A, C, F, K, E, O] = ['A', 'C', 'F', 'K', 'E', 'O'].map((k) => line(o[k])), N = o.N ? line(o.N) : K, end = o.end, [ti, to, bo, bi] = o.lip, th = o.throat ?? to + 2.2, r = b.radome
  const T = b.hi ? 10 : 4, top = dome(k1, k2, fl), body = (la, lb, d0, d1, opt) => { if (r && b.hi && d0 === 0) { strip(b, L, la, lb, [0, r], [0, r], b.noseSurf ?? S.nose, opt); strip(b, L, la, lb, [r + 0.012, d1], [r + 0.012, d1], S.skin, opt); strip(b, L, la, lb, [r, r + 0.012], [r, r + 0.012], S.dark, opt) } else strip(b, L, la, lb, [d0, d1], [d0, d1], S.skin, opt) }
  out.y = -0.1; out.z = 0
  body(A, C, 0, end, { m: T, cv: top })
  // 앞동체 옆면(살짝 부푼 면)과 배
  const side = (a, c, v) => { const h = 0.05 * Math.sin(Math.PI * v) * Math.min(1, a[0] * 2); return [lerp(a[0], c[0], v) + h, lerp(a[1], c[1], v) - h * 0.3] }
  body(F, K, 0, ti, { m: b.hi ? 5 : 2, cv: side }); strip(b, L, F, K, [ti, th], [ti, th], S.skin, { m: b.hi ? 5 : 2, cv: side })
  body(K, E, 0, end, { m: b.hi ? 4 : 1, cv: (a, c, v) => [lerp(a[0], c[0], v), lerp(a[1], c[1], 1 - (1 - v) ** 1.8)] })
  // 바깥벽과 아랫면
  out.z = 0.6; out.y = -0.35
  strip(b, L, C, O, [to, end], [bo, end], S.skin, { m: b.hi ? 4 : 1, cv: (a, c, v) => { const h = 0.05 * Math.sin(Math.PI * v); return [lerp(a[0], c[0], v) + h, lerp(a[1], c[1], v) - h * 0.4] } })
  out.y = 0.3
  strip(b, L, O, N, [bo, end], [bi, end], S.skin, { m: 1 })
  if (o.N) { out.z = 1.4; strip(b, L, F, N, [ti, end], [bi, end], S.skin, { m: 1 }) }
  // 통로 안쪽: 천장, 바깥벽, 바닥. 안으로 갈수록 어둡다
  const t = 0.05, IN = [0x6a6f72, 0.6, 0.05, 0.35, 0], DEEP = [0x141617, 0.9, 0, 0, 0]; out.y = -0.4; out.z = 1.35
  strip(b, L, F, C, [o.part, to], [o.part, to], S.skin, { up: -0.012, inward: true })
  for (const [k0, k1x, sf] of [[0, 0.3, IN], [0.3, 1, DEEP]]) {
    const R = (d) => [lerp(d, th, k0), lerp(d, th, k1x)], e = 0.012
    strip(b, L, F, C, R(ti), R(to), sf, { up: -t, inset: e, inward: true })
    strip(b, L, C, O, R(to), R(bo), sf, { inset: t, up: -t * 0.2, inward: true })
    strip(b, L, O, N, R(bo), R(bi), sf, { up: t, inward: true })
    if (k0) strip(b, L, F, K, R(ti), R(bi), DEEP, { inset: -0.02, inward: false })
  }
  // 입술: 얇지만 두께가 보이는 테두리
  const X = (d, p, dy = 0, dz = 0) => [L / 2 - d, p[1] + dy, p[0] + dz]
  if (b.hi) both((s) => { const q = (a) => [a[0], a[1], s * a[2]], P = [q(X(to, C(to), -0.02, -0.02)), q(X(bo, O(bo), 0.02, -0.02)), q(X(bi, N(bi), 0.02, 0.0))]; b.tube([P[0], P[0].map((v, i) => (v + P[1][i]) / 2), P[1]], 0.03, lipSurf, 2); b.tube([P[1], P[1].map((v, i) => (v + P[2][i]) / 2), P[2]], 0.026, lipSurf, 2); b.tube([q(X(ti, F(ti), -0.02)), q(X((ti + to) / 2, F(ti).map((v, i) => (v + C(to)[i]) / 2), -0.02)), P[0]], 0.026, lipSurf, 2) })
  // 통로 끝과 꼬리 막음
  const quad = (d, ps, sf) => both((s) => b.poly(ps.flatMap(([z, y]) => [[L / 2 - d, y, s * z], [L / 2 - d - 0.02, y, s * z]]), sf, { c: 0 }))
  quad(th, [F(th), C(th), O(th), N(th)], S.black)
  const cap = [[0, A(end)[1]], [C(end)[0] * 0.55, lerp(A(end)[1], C(end)[1], 0.3)], C(end)]
  if (o.N) { quad(end, [...cap, K(end), [0, E(end)[1]]], S.skinDark); quad(end, [F(end), C(end), O(end), N(end)], S.skinDark) } else quad(end, [...cap, O(end), K(end), [0, E(end)[1]]], S.skinDark)
  // 정비창과 도료 구획의 톱니 이음선
  for (const d of o.zig ?? [to + 0.75, to + 3.6]) { zig(b, L, C, O, d, { v0: 0.06, v1: 0.94, n: 3, amp: 0.13, up: 0, dz: 0.053 }); zig(b, L, A, C, d + 0.4, { v0: 0.3, v1: 0.93, n: 6, amp: 0.13, cv: top }) }
  for (const d of o.zigF ?? [2.6]) zig(b, L, F, K, d, { v0: 0.08, v1: 0.92, n: 3, amp: 0.1, up: 0, cv: side, dz: 0.004 })
  { const d = o.mark ?? to + 2, c = C(d), l = O(d); b.flank = [d - 0.9, lerp(l[1], c[1], 0.52), lerp(l[0], c[0], 0.52) + 0.045]; b.flankTilt = [c[1] - l[1], c[0] - l[0]] }
  return { A, C, F, K, E, O, N }
}

/** 동체 표면을 따라가는 톱니 이음선 */
export function zig(b, L, la, lb, d, { v0 = 0.05, v1 = 0.95, amp = 0.16, n = 4, up = 0.004, cv, dz = 0 } = {}) {
  if (!b.hi) return
  both((s) => { const p = []; for (let i = 0; i <= n * 2; i += 1) { const v = lerp(v0, v1, i / (n * 2)), dd = d + (i % 2 ? amp : 0), a = la(dd), c = lb(dd), [z, y] = cv ? cv(a, c, v) : [lerp(a[0], c[0], v), lerp(a[1], c[1], v)]; p.push(new THREE.Vector3(L / 2 - dd, y + up, s * (z + dz))) } for (let i = 0; i < p.length - 1; i += 1) { const e = new THREE.LineCurve3(p[i], p[i + 1]); b.push(new THREE.TubeGeometry(e, 1, 0.0055, 4), SEAM) } })
}
