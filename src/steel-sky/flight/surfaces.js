// 군용기 조종면: 본체 게임의 한 덩어리 기체에서 플랩·에일러론·승강타·방향타 자리를 잘라 따로 움직인다.
// 평면형 숫자는 ../air.js의 wing()·fin()과 같다. 그쪽 모양이 바뀌면 여기도 맞춘다(d는 기수 끝에서 뒤로 잰 거리).
import * as THREE from 'three'
import { FIT } from '../scale.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, RAD = Math.PI / 180
/** 날개 평면형 점 사이를 잇는다 → [앞전 d, 뒷전 d, y] */
const at = (P, z) => { let i = 0; while (i < P.length - 2 && z > P[i + 1][0]) i += 1; const t = Math.max(0, Math.min(1, (z - P[i][0]) / (P[i + 1][0] - P[i][0]))); return [1, 2, 3].map((k) => lerp(P[i][k] ?? 0, P[i + 1][k] ?? 0, t)) }
// w: [종류, z 안쪽, z 바깥쪽, 경첩 위치(뒷전에서 시위 비율)] / tail: 통째로 도는 수평꼬리나 귀날개 / fin: 방향타
const T = {
  kf21: { wing: [[1.0, 4.9, 13.1, 0.12], [1.62, 6.75, 13.0, 0.12], [5.35, 9.95, 12.2, 0.06]], w: [['flap', 1.75, 3.75], ['ail', 3.8, 5.25], ['lef', 1.9, 5.25]], tail: { p: [[1.15, 13.1, 16.0, -0.04], [3.58, 15.25, 16.65, -0.04]], z: 1.42 }, fin: { r: [11.5, 14.7], t: [13.55, 14.95], z: 1.16, y: 0.42, h: 2.6, cant: 0.49 } },
  f35: { wing: [[1.55, 6.8, 12.55, 0.12], [2.3, 8.0, 12.33, 0.1], [5.33, 10.02, 11.55, 0.04]], w: [['flaperon', 2.0, 4.9], ['lef', 2.35, 5.2]], tail: { p: [[0.9, 12.3, 15.67, -0.02], [3.62, 14.13, 15.02, -0.02]], z: 1.45 }, fin: { r: [11.45, 14.05], t: [13.5, 14.95], z: 1.34, y: 0.3, h: 2.42, cant: 0.39 } },
  f22: { wing: [[1.9, 8.4, 15.85, 0.12], [2.2, 8.72, 15.76, 0.12], [5.92, 11.97, 14.6, 0.05], [6.78, 12.72, 13.9, 0.03]], w: [['flaperon', 2.9, 4.3, 0.17], ['ail', 4.35, 5.85, 0.24], ['lef', 2.4, 6.5, 0.12]], tail: { p: [[1.28, 14.4, 17.45, 0.02], [2.8, 15.72, 18.9, 0.02], [4.42, 17.22, 18.42, 0.02]], z: 1.75 }, fin: { r: [13.1, 17.15], t: [14.42, 15.75], z: 1.5, y: 0.34, h: 3.08, cant: 0.5 } },
  f16: { wing: [[0.98, 6.0, 11.17, 0.08], [1.31, 7.48, 11.17, 0.07], [4.6, 10.36, 11.17, 0.05]], w: [['flaperon', 1.3, 3.35, 0.24], ['lef', 1.35, 4.5, 0.16]], tail: { p: [[0.92, 12.05, 14.5, -0.04], [2.45, 13.45, 14.58, -0.3], [2.6, 13.7, 14.5, -0.33]], z: 1.1 }, fin: { r: [11.8, 14.1], t: [13.95, 15.0], z: 0, y: 1.12, h: 2.06, cant: 0, one: true, u: [0.02, 0.78] } },
  f15: { wing: [[1.7, 9.1, 15.15, 0.5], [2.0, 9.45, 15.15, 0.5], [4.08, 11.6, 15.15, 0.45], [5.9, 13.42, 15.6, 0.41]], w: [['flap', 2.05, 4.05, 0.2], ['ail', 4.12, 5.85, 0.22]], tail: { p: [[1.6, 16.05, 18.75, 0], [2.86, 17.15, 19.12, 0], [4.08, 18.35, 19.4, 0], [4.32, 18.72, 19.05, 0]], z: 1.95 }, fin: { r: [15.7, 18.5], t: [18.0, 18.82], z: 1.7, y: 0.32, h: 3.12, cant: 0, u: [0.06, 0.6] } },
  su57: { wing: [[2.15, 7.55, 16.65, 0.12], [2.3, 8.55, 16.6, 0.12], [6.35, 12.95, 15.3, 0.05]], w: [['flaperon', 3.3, 4.7, 0.17], ['ail', 4.75, 6.2, 0.24], ['lef', 2.5, 6.25, 0.12]], tail: { p: [[1.95, 15.3, 18.9, 0.04], [3.7, 17.15, 19.75, 0.04], [5.1, 18.65, 19.35, 0.04]], z: 2.3 }, fin: { r: [14.5, 17.7], t: [16.45, 17.75], z: 1.98, y: 0.28, h: 2.55, cant: 0.45, all: true, u: [0.12, 1] } },
  su35: { wing: [[1.85, 8.7, 15.7, 0.12], [2.3, 9.4, 15.75, 0.1], [7.3, 14.0, 16.35, 0.06]], w: [['flaperon', 2.6, 5.2, 0.2], ['lef', 2.6, 7.1, 0.12]], tail: { p: [[1.9, 16.3, 19.0, -0.12], [2.4, 16.5, 19.4, -0.12], [4.9, 19.0, 20.4, -0.12]], z: 2.25 }, fin: { r: [13.7, 17.6], t: [16.5, 18.2], z: 1.98, y: 0.2, h: 3.35, cant: 0, u: [0.1, 0.72] } },
  j20: { wing: [[1.8, 10.75, 18.5, 0.1], [2.1, 11.0, 18.4, 0.1], [5.95, 15.1, 17.2, 0.02]], w: [['elevon', 2.3, 4.1, 0.16], ['elevon', 4.15, 5.85, 0.24], ['lef', 2.4, 5.8, 0.1]], canard: { p: [[1.5, 7.25, 10.15, 0.4], [3.6, 9.2, 10.5, 0.62], [3.95, 9.6, 10.4, 0.66]], z: 1.75 }, fin: { r: [15.9, 18.9], t: [18.05, 19.35], z: 1.62, y: 0.4, h: 2.45, cant: 0.45, all: true, u: [0.14, 1] } },
  rafale: { wing: [[0.7, 5.8, 12.6, 0.06], [1.3, 7.3, 12.9, 0.06], [5.35, 11.4, 12.9, 0]], w: [['elevon', 1.45, 3.3, 0.14], ['elevon', 3.35, 5.2, 0.24], ['lef', 1.6, 5.2, 0.1]], canard: { p: [[0.95, 4.9, 6.7, 0.42], [2.7, 6.6, 7.4, 0.46]], z: 1.15 }, fin: { r: [9.5, 13.6], t: [12.8, 14.2], z: 0, y: 0.5, h: 2.85, cant: 0, one: true, u: [0.12, 0.72] } },
  typhoon: { wing: [[0.8, 6.4, 13.9, -0.1], [1.2, 7.4, 13.9, -0.1], [5.3, 12.9, 14.4, -0.12]], w: [['elevon', 1.4, 3.2, 0.12], ['elevon', 3.25, 5.1, 0.22], ['lef', 1.5, 5.1, 0.09]], canard: { p: [[0.5, 3.0, 4.5, 0.12], [2.05, 4.35, 5.0, -0.12]], z: 0.85 }, fin: { r: [10.2, 14.4], t: [13.5, 14.9], z: 0, y: 0.52, h: 2.85, cant: 0, one: true, u: [0.1, 0.74] } },
  a10: { wing: [[0.5, 6.5, 9.6, -0.62], [3.2, 6.5, 9.6, -0.62], [8.6, 7.1, 9.2, 0.05]], w: [['flap', 0.95, 2.5, 0.28], ['flap', 3.3, 5.3, 0.28], ['ail', 5.4, 8.3, 0.32]], stab: { p: [[0.2, 13.6, 15.6, 0.2], [2.8, 13.8, 15.5, 0.2]], w: [['elev', 0.35, 2.65, 0.36]] }, fin: { r: [13.5, 15.8], t: [14.1, 15.7], z: 2.85, y: -0.4, h: 2.4, cant: 0, u: [0.05, 0.92] } },
  mq9: { wing: [[0.2, 4.7, 6.2, 0.1], [10, 5.35, 5.95, 0.5]], w: [['flap', 0.6, 4.6, 0.25], ['ail', 4.7, 9.6, 0.27]], fin: { r: [8.5, 9.9], t: [9.4, 10.2], z: 0.2, y: 0.15, h: 2.5, cant: 0.92, vtail: true, u: [0.15, 0.95] } },
  b2: { wing: [[3.4, 2.26, 17.6, 0], [6.6, 4.39, 20.6, 0], [15.2, 10.1, 15.0, 0], [18.4, 12.2, 18.2, 0], [26.2, 17.4, 17.6, 0]], w: [['elevon', 7.4, 11, 0.13], ['elevon', 11.1, 14.6, 0.2], ['split', 18.9, 24.2, 0.27]] },
}
T.f15ex = T.f15k = T.f15j = T.f15; T.f15se = { ...T.f15, fin: { ...T.f15.fin, cant: 0.26 } }
// 전장·날개폭 배율을 표에도 똑같이 건다
for (const [id, [kx, kz]] of Object.entries(FIT)) {
  const D = T[id], pts = (P) => P?.map(([z, a, b, y]) => [z * kz, a * kx, b * kx, y]), side = (Q) => Q && { ...Q, p: pts(Q.p), z: Q.z === undefined ? undefined : Q.z * kz, w: Q.w?.map(([k, a, b, c]) => [k, a * kz, b * kz, c]) }
  T[id] = { ...D, wing: pts(D.wing), w: D.w?.map(([k, a, b, c]) => c === undefined ? [k, a * kz, b * kz] : [k, a * kz, b * kz, c]), tail: side(D.tail), canard: side(D.canard), stab: side(D.stab), fin: D.fin && { ...D.fin, r: D.fin.r.map((v) => v * kx), t: D.fin.t.map((v) => v * kx), z: D.fin.z * kz } }
}

const clip = (poly, n, d, keep) => { // 다각형을 평면으로 자른다. keep: 남길 쪽(1: n·p>d)
  const out = [], cut = []
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = (a[0] * n.x + a[1] * n.y + a[2] * n.z - d) * keep, db = (b[0] * n.x + b[1] * n.y + b[2] * n.z - d) * keep
    if (da >= 0) out.push(a)
    if ((da >= 0) !== (db >= 0)) { const t = da / (da - db), q = a.map((v, k) => v + (b[k] - v) * t); out.push(q); cut.push(q) }
  }
  return [out, cut]
}
const cache = new WeakMap()

/** 기체 한 덩어리를 { rest, parts }로 나눈다. 같은 기종은 한 번만 계산한다 */
export function cutSurfaces(id, L, src) {
  const D = T[id]; if (!D) return null
  if (cache.has(src)) return cache.get(src)
  const X = (d) => L / 2 - d, defs = [], UP = V(0, 1, 0)
  for (const s of [1, -1]) {
    for (const [P, list] of [[D.wing, D.w], [D.stab?.p, D.stab?.w]]) for (const [kind, z0, z1, k = 0.22] of list ?? []) {
      const lef = kind === 'lef', pt = (z) => { const [a, b, y] = at(P, z), c = b - a; return [V(X(lef ? a + c * (k === 0.22 ? 0.14 : k) : b - c * k), y, s * z), c] }
      const [A, c0] = pt(z0), [B, c1] = pt(z1)
      defs.push({ kind, s, A, B, N: UP, span: V(0, 0, s), pf: P, aft: lef ? 1 : -1, reach: Math.max(c0, c1) * Math.max(k, 0.2) + 0.5, band: id === 'a10' ? 0.42 : 0.3 })
    }
    for (const [kind, Q] of [['stab', D.tail], ['canard', D.canard]]) if (Q) {
      const [a, b, y] = at(Q.p, Q.z), zt = Q.p.at(-1)[0], yt = Q.p.at(-1)[3], x = X(lerp(a, b, 0.58)), A = V(x, y, s * Q.z), B = V(x, yt, s * zt)
      defs.push({ kind, s, A, B, N: UP, span: V(0, 0, s), pf: Q.p, all: true, x0: X(Math.max(...Q.p.map((p) => p[2]))) - 0.6, x1: X(Math.min(...Q.p.map((p) => p[1]))) + 0.3, band: 0.36 })
    }
    const F = D.fin
    if (F && !(F.one && s < 0)) {
      const dy = Math.cos(F.cant), dz = Math.sin(F.cant) * s, [u0, u1] = F.u ?? [0.06, 0.9], q = (u) => { const a = lerp(F.r[0], F.t[0], u), b = lerp(F.r[1], F.t[1], u); return V(X(F.all ? lerp(a, b, 0.55) : b - (b - a) * 0.3), F.y + dy * F.h * u, (F.one ? 0 : s * F.z) + dz * F.h * u) }
      const A = q(u0), B = q(u1); if (F.all) B.x = A.x
      defs.push({ kind: F.vtail ? 'vtail' : 'rud', s, A, B, N: V(0, -dz, dy), span: V(0, dy, dz), all: F.all, aft: -1, reach: (F.r[1] - F.r[0]) * 0.32 + 0.4, x0: X(Math.max(F.r[1], F.t[1])) - 0.4, x1: X(Math.min(F.r[0], F.t[0])) + 0.3, band: 0.16, top: !F.one && u1 > 0.89 })
    }
  }
  for (const f of defs) { // 자르는 평면: 경첩, 안쪽 끝, 바깥쪽 끝
    f.P = []
    if (!f.all) { const n = f.B.clone().sub(f.A).cross(f.N).normalize(); if (n.x * f.aft < 0) n.negate(); f.P.push([n, n.dot(f.A)]) }
    f.P.push([f.span, f.span.dot(f.A)]); if (!f.all && !f.top) { const m = f.span.clone().negate(); f.P.push([m, m.dot(f.B)]) }
    f.out = []; f.cap = f.P.map(() => [])
  }
  const names = Object.keys(src.attributes), sz = names.map((k) => src.attributes[k].itemSize), tot = sz.reduce((a, b) => a + b, 0), arr = names.map((k) => src.attributes[k].array), n = src.attributes.position.count
  const order = names.indexOf('position'), off = []; { let o = 3; names.forEach((k, i) => { if (i === order) off[i] = 0; else { off[i] = o; o += sz[i] } }) }
  const vert = (i) => { const v = new Array(tot); names.forEach((_, k) => { for (let m = 0; m < sz[k]; m += 1) v[off[k] + m] = arr[k][i * sz[k] + m] }); return v }
  const iN = off[names.indexOf('normal')], rest = []
  const C = V(0, 0, 0)
  for (let i = 0; i < n; i += 3) {
    let poly = null
    const p = src.attributes.position
    C.set((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)
    let L0 = null
    for (const f of defs) {
      const rel = C.clone().sub(f.A), th = Math.abs(rel.dot(f.N)), sp = rel.dot(f.span)
      const slope = f.B.clone().sub(f.A), lt = slope.dot(f.span) || 1, thA = f.N === UP ? Math.abs(rel.y - slope.y * Math.max(0, Math.min(1, sp / lt))) : th
      if (thA > f.band || sp < -6) continue
      if (f.pf) { const z = C.z * f.s, d = L / 2 - C.x; if (z < f.pf[0][0] - 0.05) continue; const [a, b] = at(f.pf, z); if (d < a - 0.1 || d > b + (f.all ? 0.4 : 0.1)) continue }
      if (f.all) { if (C.x < f.x0 || C.x > f.x1) continue } else { const h = (C.x - lerp(f.A.x, f.B.x, Math.max(0, Math.min(1, sp / lt)))) * f.aft; if (h < -3.5 || h > f.reach) continue }
      L0 = L0 ?? [[vert(i), vert(i + 1), vert(i + 2)]]
      const next = []
      for (poly of L0) {
        let q = poly
        const outs = []
        for (const [k, [m, d]] of f.P.entries()) { if (q.length < 3) break; const [inn, cut] = clip(q, m, d, 1), [ou] = clip(q, m, d, -1); if (ou.length > 2) outs.push(ou); if (cut.length === 2 && inn.length > 2) f.cap[k].push(cut); q = inn }
        if (q.length > 2) { f.out.push(q); next.push(...outs) } else next.push(poly)
      }
      L0 = next
    }
    if (L0) rest.push(...L0); else rest.push([vert(i), vert(i + 1), vert(i + 2)])
  }
  const build = (polys, caps) => {
    const T3 = []; for (const q of polys) for (let k = 1; k < q.length - 1; k += 1) T3.push(q[0], q[k], q[k + 1])
    for (const [segs, m, sg] of caps) {
      if (segs.length < 3) continue
      const c = segs[0][0].slice(); for (let k = 0; k < 3; k += 1) c[k] = segs.reduce((a, s) => a + s[0][k] + s[1][k], 0) / segs.length / 2
      for (const [a, b] of segs) { const nn = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V(c[0] - a[0], c[1] - a[1], c[2] - a[2])), t = nn.dot(m) * sg > 0 ? [a, b, c] : [b, a, c]; for (const v of t) { const w = v.slice(); w[iN] = m.x * sg; w[iN + 1] = m.y * sg; w[iN + 2] = m.z * sg; T3.push(w) } }
    }
    const g = new THREE.BufferGeometry()
    names.forEach((k, i) => { const A = new arr[i].constructor(T3.length * sz[i]); T3.forEach((v, j) => { for (let m = 0; m < sz[i]; m += 1) A[j * sz[i] + m] = v[off[i] + m] }); g.setAttribute(k, new THREE.BufferAttribute(A, sz[i], src.attributes[k].normalized)) }); return g
  }
  const parts = defs.filter((f) => f.out.length).map((f) => { const g = build(f.out, f.P.map(([m], k) => [f.cap[k], m, -1])); const ax = f.B.clone().sub(f.A).normalize(); g.translate(-f.A.x, -f.A.y, -f.A.z); return { geo: g, o: f.A, ax, kind: f.kind, s: f.s } })
  const r = { rest: build(rest, defs.filter((f) => f.out.length).flatMap((f) => f.P.map(([m], k) => [f.cap[k], m, 1]))), parts, index: defs.map((f) => [f.kind, f.s, f.out.length]) }
  cache.set(src, r); return r
}

const Q = new THREE.Quaternion(), clamp = (v, a, b) => Math.max(a, Math.min(b, v))
/** 조종면 각도. ail>0 오른쪽으로 기움, elev>0 기수 올림, rud>0 오른쪽, spoil 감속판 */
export function poseSurfaces(list, { flap = 0, ail = 0, elev = 0, rud = 0, spoil = 0, alpha = 0 }) {
  for (const m of list) {
    const s = m.s; let a = 0
    // 뒷전이 내려가는 쪽이 +
    const F = Math.min(flap, 2) * 14, R = -s * ail // 오른쪽으로 기울면 오른쪽 날개 뒷전은 올라간다
    if (m.kind === 'flap') a = s * F * 1.15
    else if (m.kind === 'ail') a = s * (R * 22 + F * 0.35 - spoil * 18)
    else if (m.kind === 'flaperon') a = s * (F + R * 18)
    else if (m.kind === 'elevon') a = s * clamp(F * 0.45 + R * 16 - elev * 20, -30, 28)
    else if (m.kind === 'split') a = s * (Math.max(spoil * 40, 5) + Math.max(0, s * rud) * 32)
    else if (m.kind === 'elev') a = -s * elev * 24
    else if (m.kind === 'stab') a = s * (-elev * 18 + R * 6)
    else if (m.kind === 'canard') a = s * (elev * 18 - spoil * 30)
    else if (m.kind === 'lef') a = -s * clamp(F * 0.75 + alpha * 57.3 * 0.9, 0, 28)
    else if (m.kind === 'rud') a = rud * 26 + (spoil ? s * spoil * 18 : 0)
    else if (m.kind === 'vtail') a = rud * 20 + s * elev * 18
    m.m.quaternion.copy(Q.setFromAxisAngle(m.ax, a * RAD))
  }
}
