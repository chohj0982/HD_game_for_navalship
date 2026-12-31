// 함교 창: 지붕 처마 바로 아래에 낱장 유리를 한 장씩 끼운다. 창 사이에는 벽과 같은 색 창틀이 있고, 앞창은 아래가 들어가고 위가 나온다(눈부심·빗물 방지).
// 형태 근거: 세종대왕함·버크급 공개 영상의 공개 썸네일에서 창 개수와 위치, 기울기를 눈으로 비교했다.
import * as THREE from 'three'
import { paint, solid, put, box, frustum, offsetPoly } from '../fleet-ops/shipKit.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
let glassMat = null
const glass = () => (glassMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.16, metalness: 0.35, envMapIntensity: 0.9 }))
const GLASS = [0x0f1a1f, 0x132026, 0x0c1519, 0x1a2a30, 0x111d22].map((c) => new THREE.Color(c))

class Quads {
  constructor() { this.p = []; this.u = []; this.c = [] }
  /** a b c d: 바깥에서 볼 때 반시계 방향 */
  add(a, b, c, d, col = null) {
    for (const q of [a, b, c, a, c, d]) this.p.push(q.x, q.y, q.z)
    const w = a.distanceTo(b) / 4, h = a.distanceTo(d) / 4, u = (a.x + a.z) / 4
    for (const [s, t] of [[0, 0], [w, 0], [w, h], [0, 0], [w, h], [0, h]]) this.u.push(u + s, a.y / 4 + t)
    for (let i = 0; i < 6; i += 1) this.c.push(...(col ? [col.r, col.g, col.b] : [1, 1, 1]))
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g }
}

/**
 * 단 q의 윗부분을 창 띠로 바꾼다.
 * faces: 창을 낼 면(0=앞, 1..=우현 앞→뒤, 좌현은 대칭). h: 유리 높이, pane: 창 하나 폭, rake: 앞창 아래쪽이 들어가는 깊이, side: 옆면에서 창이 이어지는 길이, lip: 처마가 나온 길이
 */
export function bridgeWindows(s, q, faces, { h = 0.86, pane = 1.02, rake = 0.34, side = 6, lip = 0.24, wiper = true } = {}) {
  const N = q.bot.length, top = 0.24, sill = 0.13, y1 = q.y1, ys = y1 - top - h - sill, at = (y) => (y - q.y0) / q.h
  const ring = (y) => q.bot.map((p, i) => mix(p, q.top[i], at(y)))
  const lo = ring(ys), inn = offsetPoly(lo, rake)
  if (q.wall) { s.g.remove(q.wall); q.wall.geometry.dispose() }
  q.wall = s.put(frustum(mix2(q.low, q.top, 0), lo, q.y0 - q.sink, ys, { ao: q.ao }), q.mat)
  const wall = new Quads(), pane3 = new Quads(), gas = new Quads(), win = (i) => { const f = i === N - 1 ? 0 : i < q.n - 1 ? i + 1 : i === q.n - 1 ? q.n : N - 1 - i; return faces.includes(f) ? f : -1 }
  const c = V(q.bot.reduce((a, p) => a + p[0], 0) / N, 0, 0), P = (p, y) => V(p[0], y, p[1])
  const quad = (Q, a, b, cc, d, col) => { const n = b.clone().sub(a).cross(d.clone().sub(a)), m = a.clone().add(cc).multiplyScalar(0.5).sub(c); m.y = 0; if (n.dot(m) < 0) Q.add(b, a, d, cc, col); else Q.add(a, b, cc, d, col) }
  let seed = 1
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  /** 벽 한 구간: 아래 두 점과 위 두 점 */
  const seg = (b0, b1, t0, t1, on, front) => {
    const A = P(b0, ys), B = P(b1, ys), C = P(t1, y1), D = P(t0, y1), L = A.distanceTo(B)
    if (!on) { quad(wall, A, B, C, D); return }
    const nrm = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), mid = A.clone().add(C).multiplyScalar(0.5).sub(c); mid.y = 0; if (nrm.dot(mid) < 0) nrm.negate()
    const pt = (u, v, o = 0) => A.clone().lerp(B, u).lerp(D.clone().lerp(C, u), v).addScaledVector(nrm, o), H = A.distanceTo(D), n = Math.max(1, Math.round(L / pane)), e = 0.1 / L, m = 0.085 / L, v0 = sill / (y1 - ys), v1 = 1 - top / (y1 - ys)
    quad(wall, A, B, C, D)
    for (let i = 0; i < n; i += 1) {
      const u0 = e + (1 - 2 * e) * i / n + m, u1 = e + (1 - 2 * e) * (i + 1) / n - m, r = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], ix = 0.055 / L, iy = 0.055 / H, inner = [[u0 + ix, v0 + iy], [u1 - ix, v0 + iy], [u1 - ix, v1 - iy], [u0 + ix, v1 - iy]]
      // 밖으로 살짝 나온 창틀 → 안으로 꺾여 들어간 고무 패킹 → 유리
      for (let k = 0; k < 4; k += 1) {
        const j = (k + 1) % 4, om = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], o0 = pt(...r[k]), o1 = pt(...r[j]), m0 = om(r[k], inner[k], 0.45), m1 = om(r[j], inner[j], 0.45)
        quad(wall, o0, o1, pt(...m1, 0.045), pt(...m0, 0.045)); quad(gas, pt(...m0, 0.045), pt(...m1, 0.045), pt(...inner[j], 0.012), pt(...inner[k], 0.012))
      }
      quad(pane3, ...inner.map((a) => pt(...a, 0.012)), GLASS[Math.floor(rnd() * GLASS.length)])
      if (wiper && front && i % 2 === 0) { const w0 = pt(u0 + (u1 - u0) * 0.5, v1 - iy, 0.03), w1 = pt(u0 + (u1 - u0) * 0.22, v0 + (v1 - v0) * 0.3, 0.03), d = B.clone().sub(A).normalize().multiplyScalar(0.018); quad(gas, w0.clone().sub(d), w0.clone().add(d), w1.clone().add(d), w1.clone().sub(d)) }
    }
  }
  for (let i = 0; i < N; i += 1) {
    const j = (i + 1) % N, f = win(i)
    const [b0, b1, t0, t1] = [lo[i], lo[j], q.top[i], q.top[j]]
    if (f < 0) { seg(b0, b1, t0, t1, false); continue }
    const L = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]), long = f > 0 && f < q.n && L > side * 1.25
    if (!long) { seg(inn[i], inn[j], t0, t1, true, f <= 1); if (win((i + N - 1) % N) < 0) cheek(b0, inn[i], t0); if (win(j) < 0) cheek(b1, inn[j], t1); continue }
    // 긴 옆벽은 앞쪽만 창
    const fwd = b0[0] > b1[0], k = fwd ? side / L : 1 - side / L, bm = mix(b0, b1, k), tm = mix(t0, t1, k), im = mix(inn[i], inn[j], k)
    if (fwd) { seg(inn[i], im, t0, tm, true); seg(bm, b1, tm, t1, false); if (win((i + N - 1) % N) < 0) cheek(b0, inn[i], t0) } else { seg(b0, bm, t0, tm, false); seg(im, inn[j], tm, t1, true); if (win(j) < 0) cheek(b1, inn[j], t1) }
    cheek(bm, im, tm)
  }
  function cheek(b, a, t) { const g = P(b, ys), h2 = P(a, ys), k = P(t, y1); wall.add(g, h2, k, k); wall.add(h2, g, k, k) }
  s.put(wall.geo(), q.mat); s.put(pane3.geo(), glass(), 0, 0, 0, false); s.put(gas.geo(), solid('#14181b', { roughness: 0.8, side: THREE.DoubleSide }), 0, 0, 0, false)
  // 처마: 창 위로 살짝 나온 지붕 끝
  if (lip) s.put(frustum(offsetPoly(q.top, -lip * 0.82), offsetPoly(q.top, -lip), y1 - 0.17, y1 + 0.03, { ao: false }), q.mat)
  q.sill = ys
}
const mix2 = (a, b, t) => a.map((p, i) => mix(p, b[i], t))

/** 옆 벽의 둥근 현창: 놋쇠빛 테 대신 도장된 테두리와 어두운 유리, 위쪽 물받이 */
export function porthole(col, r = 0.2) {
  const o = new THREE.Group(), g = new THREE.TorusGeometry(r, 0.045, 6, 16).rotateY(Math.PI / 2); put(o, g, solid(col, { roughness: 0.6 }), 0.02, 0, 0, false)
  const d = new THREE.CircleGeometry(r, 16).rotateY(Math.PI / 2); put(o, d, solid('#10191d', { roughness: 0.15, metalness: 0.3 }), 0.012, 0, 0, false)
  put(o, box(0.07, 0.03, r * 2.3), paint(col), 0.04, r + 0.07, 0, false); return o
}

/** 여덟모 위상배열 레이더 판: 벽과 한 면, 얇은 테두리와 볼트 */
export function spyPanel(w, h, col, rim) {
  const o = new THREE.Group(), oct = (a, b) => { const c = Math.min(a, b) * 0.29, s = new THREE.Shape(); [[a / 2 - c, -b / 2], [a / 2, -b / 2 + c], [a / 2, b / 2 - c], [a / 2 - c, b / 2], [-a / 2 + c, b / 2], [-a / 2, b / 2 - c], [-a / 2, -b / 2 + c], [-a / 2 + c, -b / 2]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s }
  const ex = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).rotateY(Math.PI / 2)
  put(o, ex(oct(w + 0.34, h + 0.34), 0.05), solid(rim, { roughness: 0.6 }), -0.02, 0, 0, false); put(o, ex(oct(w, h), 0.05), solid(col, { roughness: 0.72, metalness: 0 }), 0.05, 0, 0, false)
  const bolts = new THREE.Group(); oct(w + 0.17, h + 0.17).getPoints().forEach((p, i, l) => { const q = l[(i + 1) % l.length], n = Math.round(p.distanceTo(q) / 0.42); for (let k = 0; k < n; k += 1) put(bolts, box(0.03, 0.05, 0.05), solid(rim, { roughness: 0.4 }), 0.075, p.y + (q.y - p.y) * k / n, -(p.x + (q.x - p.x) * k / n), false) }); o.add(bolts)
  return o
}
