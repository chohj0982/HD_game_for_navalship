// 여객기·수송기 조종석 창을 입체로: 한 장씩 각이 지는 유리, 도톰한 창틀, 와이퍼, 피토관. 창 모양은 noses.js의 win을 그대로 쓴다.
import * as THREE from 'three'

const RAD = Math.PI / 180, V = (a, b, c) => new THREE.Vector3(a, b, c), lerp = (a, b, t) => a + (b - a) * t
/** 창틀 색과 두께, 와이퍼 놓인 모양(v 세로, h 가로). 공개 사진에서 보이는 대로 */
const LOOK = {
  b738: { rim: 0x8c9296, w: 0.025, wipe: 'v' }, p8: { rim: 0x5e6468, w: 0.025, wipe: 'v' }, e737: { rim: 0x5e6468, w: 0.025, wipe: 'v' },
  b748: { rim: 0xa4a9ac, w: 0.032, wipe: 'v' }, b77w: { rim: 0x979da1, w: 0.032, wipe: 'v' }, b789: { rim: 0x3c4246, w: 0.021, wipe: 'v', flat: 0.35 },
  a223: { rim: 0x4a5054, w: 0.021, wipe: 'h', flat: 0.4 }, a20n: { rim: 0x9aa0a4, w: 0.025, wipe: 'h' }, a21n: { rim: 0x9aa0a4, w: 0.025, wipe: 'h' }, a333: { rim: 0x9aa0a4, w: 0.027, wipe: 'h' }, kc330: { rim: 0x5e6468, w: 0.027, wipe: 'h' },
  a359: { rim: 0x0b0c0d, w: 0.06, wipe: 'h', flat: 0.3 }, a388: { rim: 0x8e9498, w: 0.034, wipe: 'h' },
  c130: { rim: 0x565d60, w: 0.025, wipe: 'v' }, c17: { rim: 0x565d60, w: 0.029, wipe: 'v' },
}

export function windowMeshes(id, f, L, hi = true) {
  const N = f.N, K = LOOK[id] ?? LOOK.a20n, flat = K.flat ?? 0.7
  const zAt = (d, y) => { const s = f.at(d), k = (y - s.c) / (y >= s.c ? s.t - s.c : s.c - s.b); return Math.abs(k) >= 1 ? 0 : s.w * Math.sqrt(1 - k * k) }
  /** 조종실 축에서 본 방위 a(도), 높이 y → 동체 겉면 */
  const on = (a, y, s) => {
    let lo = 0, hiD = N.ax + 9; a *= RAD
    for (let i = 0; i < 26; i += 1) { const m = (lo + hiD) / 2; if (Math.atan2(zAt(m, y), N.ax - m) < a) lo = m; else hiD = m }
    const d = (lo + hiD) / 2, z = zAt(d, y); return V(L / 2 - d, y, s * Math.max(z, 0.02))
  }
  const G = [], F = [], B = [], tri = (A, a, b, c, s) => (s > 0 ? A.push(a, b, c) : A.push(a, c, b))
  const smooth = []
  for (const W of N.win) for (const s of [1, -1]) {
    // 모서리를 둥글린 윤곽
    let ar = 0; W.forEach((p, i) => { const q = W[(i + 1) % W.length]; ar += p[0] * q[1] - q[0] * p[1] }); const P = ar > 0 ? W : [...W].reverse(), R = N.ax * 0.62, rr = N.r * 1.9, out = [], cs = hi ? 4 : 1, es = hi ? 5 : 1
    P.forEach((p, i) => {
      const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], w = (q) => [q[0] * RAD * R, q[1]], [x, y] = w(p), dir = (q) => { const [X, Y] = w(q), l = Math.hypot(X - x, Y - y); return [(X - x) / l, (Y - y) / l, l] }
      const u = dir(a), v = dir(c), k = Math.min(rr, u[2] * 0.4, v[2] * 0.4), A = [x + u[0] * k, y + u[1] * k], C = [x + v[0] * k, y + v[1] * k]
      for (let j = 0; j <= cs; j += 1) { const t = j / cs; out.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * x + t * t * C[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * y + t * t * C[1]]) }
      const [nx, ny] = w(c), v2 = Math.min(rr, v[2] * 0.4), E = [nx - v[0] * v2, ny - v[1] * v2]; for (let j = 1; j < es; j += 1) out.push([lerp(C[0], E[0], j / es), lerp(C[1], E[1], j / es)])
    })
    const n = out.length, cx = out.reduce((t, p) => t + p[0], 0) / n, cy = out.reduce((t, p) => t + p[1], 0) / n, S = (p) => on(Math.max(0.3, p[0] / R / RAD), p[1], s)
    const nrm = out.map((p, i) => { const a = out[(i + n - 1) % n], c = out[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l] })
    const edge = out.map(S), ce = edge.reduce((t, p) => t.add(p), V(0, 0, 0)).multiplyScalar(1 / n), no = V(0, 0, 0); edge.forEach((p, i) => { const q = edge[(i + 1) % n]; no.x += (p.y - q.y) * (p.z + q.z); no.y += (p.z - q.z) * (p.x + q.x); no.z += (p.x - q.x) * (p.y + q.y) }); no.normalize(); if (no.x * 1 + no.z * s < 0) no.negate()
    const rings = hi ? [1, 0.75, 0.5, 0.25, 0] : [1, 0], surf = rings.map((k) => out.map((p) => S([lerp(cx, p[0], k), lerp(cy, p[1], k)])))
    let top = -9; for (const r of surf) for (const p of r) top = Math.max(top, p.clone().sub(ce).dot(no))
    const lift = (p, h) => { const e = p.clone().sub(ce).dot(no); return p.clone().addScaledVector(no, (top - e) * flat + h) } // 유리는 평평한 쪽으로 당긴다
    const g = surf.map((r) => r.map((p) => lift(p, 0.006))), base = smooth.length / 3, idx = []
    g.forEach((r) => r.forEach((p) => smooth.push(p.x, p.y, p.z)))
    for (let a = 0; a < rings.length - 1; a += 1) for (let i = 0; i < n; i += 1) { const j = (i + 1) % n, q = base + a * n; idx.push([q + i, q + n + i, q + j], [q + j, q + n + i, q + n + j]) }
    G.push(...idx.map((t) => { const p = t.map((i) => V(smooth[i * 3], smooth[i * 3 + 1], smooth[i * 3 + 2])); return p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(no) >= 0 ? t : [t[0], t[2], t[1]] }).flat())
    // 창틀: 겉면에서 올라와 유리 가장자리를 덮는다
    const o0 = out.map((p, i) => S([p[0] + nrm[i][0] * K.w, p[1] + nrm[i][1] * K.w]).addScaledVector(no, 0.002)), o1 = out.map((p, i) => lift(S([p[0] + nrm[i][0] * K.w * 0.6, p[1] + nrm[i][1] * K.w * 0.6]), 0.012)), o2 = edge.map((p) => lift(p, 0.012)), o3 = g[0].map((p, i) => p.clone().lerp(g[1][i], 0.07).addScaledVector(no, -0.002))
    for (const [a, b] of [[o0, o1], [o1, o2], [o2, o3]]) for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; for (const t of [[a[i], b[i], a[j]], [a[j], b[i], b[j]]]) { const m = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])), out2 = no.clone().multiplyScalar(0.6).add(a === o2 ? V(0, 0, 0) : t[0].clone().sub(ce).normalize().multiplyScalar(0.8)); tri(F, t[0], t[1], t[2], m.dot(out2)) } }
  }
  const geo = (l) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((p) => [p.x, p.y, p.z]), 3)); q.computeVertexNormals(); return q }
  const glass = new THREE.BufferGeometry(); glass.setAttribute('position', new THREE.Float32BufferAttribute(smooth, 3)); glass.setIndex(G); glass.computeVertexNormals()
  // 와이퍼와 피토관은 가는 관으로
  const tubes = [], w0 = N.win[0], y0 = Math.min(...w0.map((p) => p[1])), y1 = Math.max(...w0.map((p) => p[1])), am = Math.max(...w0.map((p) => p[0]))
  const out3 = (a, y, s, h) => { const p = on(a, y, s), n = V(1, 0.75, s * Math.tan(Math.min(60, a) * RAD) * 0.9).normalize(); return p.addScaledVector(n, h) }
  if (hi) for (const s of [1, -1]) {
    tubes.push(K.wipe === 'v' ? [[out3(am * 0.3, y0 - 0.05, s, 0.05), out3(am * 0.2, lerp(y0, y1, 0.45), s, 0.12), out3(am * 0.13, lerp(y0, y1, 0.86), s, 0.1)], 0.014] : [[out3(am * 0.12, y0 - 0.03, s, 0.05), out3(am * 0.5, y0 + 0.08, s, 0.11), out3(am * 0.9, y0 + 0.1, s, 0.1)], 0.014])
    const yb = y0 - (N.black ? 1.15 : (y1 - y0) * 1.0); for (const [a, dy] of [[70, 0], [70, -0.28], [92, -0.1]]) { const p = on(a, yb + dy, s); tubes.push([[p, p.clone().add(V(0, 0, s * 0.1)), p.clone().add(V(0.05, 0, s * 0.13)), p.clone().add(V(0.26, 0, s * 0.13))], 0.016]) }
  }
  for (const [p, r] of tubes) { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 10, r, 6).toNonIndexed(), a = t.attributes.position; for (let i = 0; i < a.count; i += 1) B.push(V(a.getX(i), a.getY(i), a.getZ(i))); t.dispose() }
  return { glass, rim: geo(F), bits: B.length ? geo(B) : null, rimColor: K.rim }
}
