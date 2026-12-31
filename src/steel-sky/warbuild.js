// 함급별 수상함: 앞·옆·위 모양을 단마다 따로 적은 상부 구조를 쌓고, 면마다 레이더·창·문·사다리·배관을 붙인다.
// 형태 근거: 위키백과 각 함급 문서의 공개 제원과 배치 설명, 사용자가 준 참고 화면의 비례. 다른 게임의 모델·텍스처는 쓰지 않았다.
// 좌표: 함수 +X, 위 +Y, 우현 +Z, 수선 y=0, 단위 m
import * as THREE from 'three'
import { M, paint, solid, put, box, cyl, lathe, frustum, offsetPoly, vls, ciwsGun, ciwsHeavy, ramLauncher, ssmQuad, satDome, eoTracker, whip, decoy, rhib, helo, railing, railPoly, rod, whiteColors, windlass, anchor, bollard, yardArm, edgeClutter } from '../fleet-ops/shipKit.js'
import { baseHull, deckRails, flightDeck, edgePoly, bowFittings } from '../fleet-ops/warship.js'
import { KR_BUILD } from './warbuild-kr.js'
import { W_BUILD } from './warbuild-w.js'
import { OLD_BUILD } from './warbuild-old.js'
import { bridgeWindows, spyPanel, porthole } from './bridge.js'
import { knuckleCrane } from '../fleet-ops/shipDetail.js'

export const both = (fn) => { fn(1); fn(-1) }
export const V = (x, y, z) => new THREE.Vector3(x, y, z)
const X1 = V(1, 0, 0)
const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
/** 우현 절반 윤곽(앞→뒤)을 좌우 대칭 다각형으로 */
const full = (h) => [...h, ...h.slice().reverse().map(([x, z]) => [x, -z])]

export class Ship {
  constructor(o, team) {
    this.o = o; this.rnd = mulberry(Math.round(o.hull.L * 10))
    const c = o.col ?? {}
    this.hull = baseHull({
      stemRake: 0.06, forefoot: 0.13, knuckle: 0.64, knuckleFlare: 0.8, knuckleFwd: 0.2, entryWL: 0.5, entryDeck: 0.34, transomWL: 0.8, transomDeck: 0.9,
      dome: { len: o.hull.L * 0.1, h: o.hull.T * 0.75, w: o.hull.T * 0.72, protrude: 2.2, drop: 0.8 }, shaft: { z: o.hull.B * 0.21, dia: o.hull.T * 0.8, x: -o.hull.L * 0.39 },
      grey: c.grey ?? '#858d92', hullGrey: c.hull ?? '#7c848a', deck: c.deck ?? '#aab0b4', ...o.hull,
    }, team, o.num)
    this.f = this.hull.f; this.g = this.hull.group; this.grey = this.hull.grey; this.P = paint(this.grey); this.tiers = []
    this.dark = new THREE.Color(this.grey).multiplyScalar(0.62).getStyle(); this.roofCol = c.roof ?? '#5b6267'
  }

  D(x) { return this.f.deckY(x) }
  /** x에서 가장 높은 지붕 */
  at(x, z = 0) { let y = this.D(x); for (const t of this.tiers) if (x < t.top[0][0] && x > t.top[t.n - 1][0] && Math.abs(z) < t.wide) y = Math.max(y, t.y1); return y }
  put(geo, mat, x = 0, y = 0, z = 0, c = true) { return put(this.g, geo, mat, x, y, z, c) }
  add(o, x, y, z = 0, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; this.g.add(o); return o }

  /**
   * 상부 구조 한 단. b: 바닥 절반 윤곽 [[x,z]…](앞→뒤), t: 윗면 절반 윤곽(같은 개수) 또는 안쪽으로 들어가는 양,
   * h: 높이, y: 바닥 높이(없으면 갑판), rail: 지붕 난간, props: 문·사다리 등 소품 밀도
   */
  tier({ b, t = 0.6, h, y, rail = 1, props = 1, roof = 1, col, clutter = 1, ao = true, bare = [] }) {
    const B = full(b), T = typeof t === 'number' ? offsetPoly(B, t) : full(t)
    let y0 = y
    if (y0 === undefined) { y0 = Infinity; for (const [x] of b) y0 = Math.min(y0, this.D(x)) }
    const y1 = (y === undefined ? this.D((b[0][0] + b.at(-1)[0]) / 2) : y) + h, sink = y === undefined ? 0.5 : 0
    const k = -sink / (y1 - y0), low = B.map((p, i) => [p[0] + (T[i][0] - p[0]) * k, p[1] + (T[i][1] - p[1]) * k])
    const mat = col ? paint(col) : this.P
    const wall = this.put(frustum(low, T, y0 - sink, y1, { base: false }), mat)
    if (roof) this.put(frustum(offsetPoly(T, 0.28), offsetPoly(T, 0.32), y1, y1 + 0.05, { ao: false, base: false }), solid(this.roofCol, { roughness: 0.92 }), 0, 0, 0, false)
    const q = { b, t: T, y0, y1, n: b.length, bot: B, top: T, h: y1 - y0, wall, low, sink, mat, ao, wide: Math.max(...T.map((p) => p[1])) }
    this.tiers.push(q)
    if (rail) railPoly(this.g, offsetPoly(T, 0.12), y1, 1.0, [])
    if (props) this.dress(q, props, bare)
    if (clutter && q.top[0][0] - q.top[q.n - 1][0] > 7 && rail) edgeClutter(this.g, offsetPoly(T, 0.7), y1, this.grey, { inset: 0.5, every: 3.4, seed: this.tiers.length, minLen: 5 })
    return q
  }

  /** 면. i: 0=앞면, 1..n-1=우현 앞→뒤, n=뒷면. s=-1이면 좌현 */
  face(q, i, s = 1) {
    const n = q.n, N = q.bot.length
    let a, b
    if (i === 0) { a = N - 1; b = 0 } else if (i === n) { a = n - 1; b = n } else { a = i - 1; b = i }
    const p = (poly, k) => [poly[k][0], poly[k][1] * s]
    const b0 = p(q.bot, a), b1 = p(q.bot, b), t0 = p(q.top, a), t1 = p(q.top, b)
    const mid = V((b0[0] + b1[0] + t0[0] + t1[0]) / 4, 0, (b0[1] + b1[1] + t0[1] + t1[1]) / 4)
    const at = (u, v) => { const w = u + 0.5; return V(b0[0] + (b1[0] - b0[0]) * w + (t0[0] + (t1[0] - t0[0]) * w - b0[0] - (b1[0] - b0[0]) * w) * v, q.y0 + q.h * v, b0[1] + (b1[1] - b0[1]) * w + (t0[1] + (t1[1] - t0[1]) * w - b0[1] - (b1[1] - b0[1]) * w) * v) }
    const e = at(0.5, 0.5).sub(at(-0.5, 0.5)), up = at(0, 1).sub(at(0, 0)).normalize(), nrm = e.clone().cross(up).normalize()
    const cx = (q.bot[0][0] + q.bot[n - 1][0]) / 2
    if (nrm.x * (mid.x - cx) + nrm.z * mid.z < 0) nrm.negate()
    const len = (v) => at(0.5, v).distanceTo(at(-0.5, v)), side = up.clone().cross(nrm).normalize().negate()
    return { at, up, n: nrm, side, len, h: at(0, 1).distanceTo(at(0, 0)) }
  }

  /** 면 위에 붙이기: 물체의 +x가 바깥, +y가 벽을 따라 위 */
  stick(F, o, u, v, out = 0.04) {
    const z = X1.clone().cross(V(0, 1, 0)); void z
    const m = new THREE.Matrix4().makeBasis(F.n, F.up, F.n.clone().cross(F.up)); o.quaternion.setFromRotationMatrix(m); o.position.copy(F.at(u, v)).addScaledVector(F.n, out); this.g.add(o); return o
  }

  /** 함교 창. faces: 면 번호 목록 */
  windows(q, faces, o) { bridgeWindows(this, q, faces, o) }
  /** 고정형 위상배열 레이더 판 */
  radar(q, faces, size, { v = 0.5, kind = 'oct', white = false, w = size, u = 0 } = {}) {
    for (const i of faces) for (const s of i === 0 || i === q.n ? [1] : [1, -1]) {
      let o
      if (kind === 'oct') o = spyPanel(w, size, typeof white === 'string' ? white : white ? '#c9cdcb' : '#969c9d', this.dark)
      else { o = new THREE.Group(); put(o, box(0.28, size + 0.5, w + 0.5), this.P, 0.06); put(o, box(0.12, size, w), solid(white ? '#cfd3d1' : '#a9aeae', { roughness: 0.42 }), 0.18); for (const k of [-1, 1]) { put(o, box(0.05, size, 0.05), solid('#7b8184'), 0.25, 0, k * w * 0.167, false) } }
      this.stick(this.face(q, i, s), o, u, v, 0.05)
    }
  }

  /** 벽 소품: 수밀문, 사다리, 소화전함, 환기구, 배관, 등, 작은 창 */
  dress(q, k = 1, bare = []) {
    const { rnd } = this, D = solid(this.dark, { roughness: 0.55 }), G = solid(this.grey, { roughness: 0.6 }), R = solid('#8b2a22', { roughness: 0.6 })
    for (let i = 0; i <= q.n; i += 1) for (const s of i === 0 || i === q.n ? [1] : [1, -1]) {
      const F = this.face(q, i, s), L = F.len(0.4); if (L < 2.4 || F.h < 1.8 || bare.includes(i)) continue
      const add = (o, x, y, out) => this.stick(F, o, x / L, y / F.h, out)
      const n = Math.max(1, Math.round(L / 4.6 * k))
      for (let j = 0; j < n; j += 1) {
        const x = -L / 2 + L * (j + 0.3 + rnd() * 0.4) / n, r = rnd(), o = new THREE.Group()
        if (r < 0.3) { put(o, box(0.1, 1.95, 1), D); put(o, box(0.14, 1.75, 0.8), G, 0.02); put(o, box(0.08, 0.1, 0.34), M.dark(), 0.12, 0, 0.2); put(o, box(0.3, 0.05, 1.3), G, 0.14, 1.12, 0); add(o, x, 1.25, 0.03) } else if (r < 0.48) {
          const H = Math.min(F.h - 0.2, 5.4); for (const z of [-0.23, 0.23]) put(o, box(0.05, H, 0.05), G, 0.14, 0, z, false); for (let y = -H / 2 + 0.2; y < H / 2; y += 0.38) put(o, box(0.04, 0.04, 0.46), G, 0.14, y, 0, false); add(o, x, H / 2 + 0.1, 0.02)
        } else if (r < 0.62) { put(o, box(0.24, 0.7, 0.55), R); add(o, x, 1.2, 0.1) } else if (r < 0.78) { put(o, box(0.16, 1.2, 1.7), D); for (let y = -0.45; y < 0.5; y += 0.22) put(o, box(0.1, 0.07, 1.55), M.black(), 0.08, y, 0, false); add(o, x, Math.min(F.h * 0.72, 3.6), 0.05) } else { put(o, box(0.55, 0.9, 0.7 + rnd() * 0.8), G); put(o, box(0.05, 0.5, 0.3), D, 0.29); add(o, x, 0.6, 0.26) }
      }
      if (L > 5 && F.h > 3) { const o = new THREE.Group(); put(o, box(0.13, 0.13, L * 0.86), G, 0.1, 0, 0); put(o, box(0.09, 0.09, L * 0.7), D, 0.08, -0.32, 0.4); add(o, 0, Math.min(F.h * 0.86, 2.9), 0.03); for (let x = -L * 0.36; x <= L * 0.37; x += L * 0.24) { const l = new THREE.Group(); put(l, box(0.3, 0.16, 0.22), M.white()); add(l, x, Math.min(F.h * 0.93, 3.2), 0.14) } }
    }
  }

  /** 함포. kind: mk45, pj45(130mm), ak130(쌍열), oto(둥근 포탑), m76 */
  gun(x, kind = 'mk45', { back = false, y } = {}) {
    const g = new THREE.Group(); g.name = 'gun'
    const K = {
      mk45: { b: [[2.9, 1.0], [1.5, 2.0], [-2.8, 2.0], [-3.2, 1.5]], t: [[0.5, 0.85], [-0.1, 1.35], [-2.5, 1.35], [-2.8, 1.0]], h: 3.1, r: 2.6, cal: 0.15, len: 7.4, by: 1.75, bx: 1.9 },
      pj45: { b: [[3.9, 1.2], [2.0, 2.5], [-3.4, 2.5], [-3.9, 1.8]], t: [[0.9, 0.9], [0.1, 1.6], [-2.8, 1.6], [-3.2, 1.2]], h: 3.2, r: 3.0, cal: 0.17, len: 8.4, by: 1.75, bx: 2.7 },
      ak130: { b: [[3.6, 1.9], [2.6, 2.7], [-3.6, 2.7], [-4.2, 2.0]], t: [[1.6, 1.5], [0.9, 2.1], [-3.0, 2.1], [-3.5, 1.6]], h: 3.7, r: 3.1, cal: 0.16, len: 6.6, by: 2.0, bx: 2.9, twin: 0.62 },
      a192: { b: [[3.3, 0.9], [1.7, 2.1], [-3.0, 2.1], [-3.5, 1.4]], t: [[0.2, 0.7], [-0.4, 1.2], [-2.6, 1.2], [-2.9, 0.9]], h: 3.0, r: 2.6, cal: 0.16, len: 8.0, by: 1.65, bx: 2.2 },
      m76: { b: [[2.0, 0.7], [1.0, 1.5], [-1.8, 1.5], [-2.2, 1.0]], t: [[0.4, 0.5], [0, 0.9], [-1.4, 0.9], [-1.7, 0.6]], h: 2.2, r: 1.8, cal: 0.1, len: 4.6, by: 1.2, bx: 1.3 },
      oto: { b: [[2.6, 1.1], [1.5, 1.9], [-2.4, 1.9], [-2.9, 1.3]], t: [[0.7, 0.9], [0.1, 1.4], [-2.0, 1.4], [-2.4, 1.0]], h: 3.5, r: 2.4, cal: 0.15, len: 6.6, by: 2.0, bx: 1.9 },
    }[kind]
    put(g, cyl(K.r, K.r * 1.06, 0.5, 30), this.P, 0, 0.25, 0); put(g, cyl(K.r * 1.02, K.r * 1.02, 0.08, 30), M.dark(), 0, 0.54, 0)
    const B = full(K.b), T = full(K.t), mid = B.map((p, i) => [p[0] + (T[i][0] - p[0]) * 0.18, p[1] + (T[i][1] - p[1]) * 0.12])
    put(g, frustum(B, mid, 0.58, 0.58 + K.h * 0.42, { ao: false }), this.P); put(g, frustum(mid, T, 0.58 + K.h * 0.42, 0.58 + K.h, { ao: false }), this.P)
    put(g, box(0.9, 0.12, 0.8), M.dark(), -K.r * 0.55, 0.64 + K.h, 0.35); put(g, box(0.08, 1.2, 0.75), M.dark(), K.b.at(-1)[0] + 0.12, 1.5, 0); both((s) => put(g, box(0.7, 0.5, 0.06), M.dark(), -K.r * 0.4, 1.6, s * (K.b[1][1] * 0.93)))
    const bar = new THREE.Group(); bar.name = 'barrel'; bar.position.set(K.bx, 0.58 + K.by, 0); bar.rotation.z = -Math.PI / 2 + 0.07; bar.userData.len = K.len
    g.scale.setScalar(kind === 'mk45' ? 0.9 : 1)
    for (const z of K.twin ? [-K.twin, K.twin] : [0]) { put(bar, cyl(K.cal * 1.9, K.cal * 2.6, 1.7, 18), M.rubber(), 0, 0.4, z); put(bar, cyl(K.cal * 0.95, K.cal * 1.35, K.len, 18), M.steel(), 0, K.len / 2, z); put(bar, cyl(K.cal * 1.2, K.cal * 1.05, 0.6, 18), M.steel(), 0, K.len - 0.3, z); put(bar, cyl(K.cal * 0.62, K.cal * 0.62, 0.04, 14), M.black(), 0, K.len + 0.01, z) }
    g.add(bar)
    // 갑판 조준 원호
    const ring = this.put(new THREE.RingGeometry(K.r * 1.5, K.r * 1.56, 48).rotateX(-Math.PI / 2), solid('#c9ccc6', { roughness: 0.9 }), x, (y ?? this.at(x)) + 0.26, 0, false); void ring
    return this.add(g, x, (y ?? this.at(x)) + 0.1, 0, back ? Math.PI : 0)
  }

  vls(x, c, r, cell = 1.02, z = 0, up = 0.35) {
    const y = this.at(x, z), w = c * cell + 1, d = r * cell + 1
    this.put(box(w, up + 0.35, d), this.P, x, y + up / 2, z); const v = vls(c, r, cell); this.add(v, x, y + up + 0.1, z)
    railPoly(this.g, [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], y + 0.1, 0.9, [])
  }

  close(x, k, z = 0, up = 0, back = x < 0) {
    const y = this.at(x, z), c = k === 'ram' ? ramLauncher() : k === 'heavy' ? ciwsHeavy() : ciwsGun()
    if (up) this.put(cyl(1.7, 2.1, up, 20), this.P, x, y + up / 2, z)
    return this.add(c, x, y + up, z, back ? Math.PI : 0)
  }

  /** 연돌: 네모꼴 통풍 외피 + 검은 윗단 + 배기관 */
  funnel({ x0, x1, w, t = [0.8, 1.4], h, y, pipes = 3, z = 0, grille = 1, cap = 1.1, ch = 0.35, slope = 0.5, louvre }) {
    const c = Math.min(w, x1 - x0) * ch, shift = (p) => p.map(([a, b]) => [a, b + z]), B = [[x1, w - c], [x1 - c, w], [x0 + c, w], [x0, w - c]], T = [[x1 - t[0] - slope, w - c - t[1] * 0.7], [x1 - c - t[0] - slope, w - t[1]], [x0 + c + t[0], w - t[1]], [x0 + t[0], w - c - t[1] * 0.7]]
    const y0 = y ?? this.at((x0 + x1) / 2, z), q = { b: B, n: 4, bot: shift(full(B)), top: shift(full(T)), y0, y1: y0 + h, h }
    this.put(frustum(q.bot, q.top, y0 - 0.3, y0 + h), this.P); const top = offsetPoly(q.top, 0.02), cx = (T[0][0] + T[3][0]) / 2, lt = T[0][0] - T[3][0]
    this.put(frustum(top.map(([a, b]) => [cx + (a - cx) * 1.05, z + (b - z) * 1.06]), offsetPoly(top, 0.25), y0 + h - 0.35, y0 + h + cap * 0.6), solid('#25282b', { roughness: 0.85 }))
    for (let i = 0; i < pipes; i += 1) { const px = cx + (pipes > 1 ? (i / (pipes - 1) - 0.5) * lt * 0.62 : 0); const p = this.put(cyl(T[1][1] * 0.42, T[1][1] * 0.46, 1.5, 18), solid('#3a3431', { roughness: 0.75, metalness: 0.3 }), px, y0 + h + cap * 0.6 + 0.4, z); p.rotation.z = 0.12; this.put(cyl(T[1][1] * 0.35, T[1][1] * 0.35, 0.06, 18), M.black(), px - 0.09, y0 + h + cap * 0.6 + 1.14, z) }
    if (z === 0) for (const s of [1, -1]) { const F = this.face(q, 2, s), L = F.len(0.5); if (louvre) this.louvre(q, 2, s, ...louvre); else if (grille) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.62, h * 0.34).rotateY(Math.PI / 2), M.grille()); this.stick(F, m, 0, 0.66, 0.05); const o = new THREE.Group(); put(o, box(0.14, h * 0.36, 0.1), this.P, 0, 0, L * 0.32); put(o, box(0.14, h * 0.36, 0.1), this.P, 0, 0, -L * 0.32); this.stick(F, o, 0, 0.66, 0.06) } const o = new THREE.Group(); for (const a of [-0.22, 0.22]) put(o, box(0.05, h * 0.9, 0.05), M.dark(), 0.14, 0, a, false); for (let i = -h * 0.42; i < h * 0.44; i += 0.4) put(o, box(0.04, 0.04, 0.44), M.dark(), 0.14, i, 0, false); this.stick(F, o, 0.42, 0.5, 0.02) }
    return q
  }

  spin(o) { if (!this.g.getObjectByName('spin')) o.name = 'spin'; return o }
  /** 안테나 가로대와 장대, 고정 줄 */
  yards(x, y, list, stays) { for (const [dy, w, dx = 0] of list) { const h = new THREE.Group(); h.position.set(x + dx, 0, 0); yardArm(h, y + dy, w, M.dark(), M.white()); this.g.add(h); if (stays) both((s) => { rod(this.g, V(x + dx, y + dy, s * w * 0.46), V(x - 3.5, stays, s * w * 0.62), 0.03, M.dark(), 4); rod(this.g, V(x + dx, y + dy, s * w * 0.32), V(x + 1.5, stays, s * w * 0.5), 0.03, M.dark(), 4) }) } }
  /** 격자 마스트: 네 다리와 가새 */
  lattice(x, y, h, w0, w1, lean = 0, col = M.dark()) {
    const c = (k, a, b) => V(x - lean * h * k + a * (w0 + (w1 - w0) * k), y + h * k, b * (w0 + (w1 - w0) * k)), Q = [[1, 1], [1, -1], [-1, -1], [-1, 1]], n = Math.round(h / (w0 * 1.3))
    for (const [a, b] of Q) rod(this.g, c(0, a, b), c(1, a, b), 0.14, col, 7)
    for (let i = 0; i < n; i += 1) for (let j = 0; j < 4; j += 1) { const [a, b] = Q[j], [d, e] = Q[(j + 1) % 4], k = i / n, l = (i + 1) / n; rod(this.g, c(k, a, b), c(l, d, e), 0.07, col, 5); rod(this.g, c(l, a, b), c(l, d, e), 0.07, col, 5); rod(this.g, c(k, d, e), c(l, a, b), 0.07, col, 5) }
    return V(x - lean * h, y + h, 0)
  }
  /** 옆벽에 뚫린 단정 칸: 어두운 안쪽과 문틀, 반쯤 드러난 단정 */
  bay(q, i, sd, u, v, w, h, boat = 1) {
    const F = this.face(q, i, sd), L = F.len(v), a = (o, dx, dy, out) => this.stick(F, o, u + dx / L, v + dy / F.h, out)
    const o = new THREE.Group(); put(o, box(0.05, h, w), solid('#15181a', { roughness: 1 })); a(o, 0, 0, 0.02)
    const f = new THREE.Group(); for (const k of [-1, 1]) { put(f, box(0.34, 0.24, w + 0.5), this.P, 0, k * (h / 2 + 0.1)); put(f, box(0.34, h + 0.4, 0.24), this.P, 0, 0, k * (w / 2 + 0.1)) } put(f, box(0.2, 0.08, w), M.white(), 0.05, -h / 2 + 1, 0, false); a(f, 0, 0, 0.1)
    if (boat) { const p = F.at(u, v).addScaledVector(F.n, -0.15), b = rhib(Math.min(7, w * 0.82)); this.add(b, p.x, p.y - h * 0.2, p.z); for (const k of [-0.3, 0.3]) this.put(box(0.2, h * 0.5, 0.2), M.dark(), p.x + k * w, p.y + h * 0.2, p.z) }
  }
  /** 큰 미늘창 판을 줄지어 붙이기 */
  louvre(q, i, sd, cols, rows, { u = 0, v = 0.6, w = 7, h = 4 } = {}) { const F = this.face(q, i, sd), L = F.len(v), cw = w / cols, ch = h / rows; for (let a = 0; a < cols; a += 1) for (let b = 0; b < rows; b += 1) { const o = new THREE.Group(); put(o, box(0.16, ch * 0.9, cw * 0.9), this.P); const m = put(o, new THREE.PlaneGeometry(cw * 0.76, ch * 0.76).rotateY(Math.PI / 2), M.grille(), 0.09, 0, 0, false); void m; this.stick(F, o, u + (a - (cols - 1) / 2) * cw / L, v + (b - (rows - 1) / 2) * ch / F.h, 0.05) } }
  /** 난간 두른 발판 */
  deck2(x0, x1, w, y, z = 0) { this.put(box(x1 - x0, 0.2, w * 2), this.P, (x0 + x1) / 2, y, z); railPoly(this.g, [[x0, z - w], [x1, z - w], [x1, z + w], [x0, z + w]], y + 0.1, 0.95, []) }
  /** 벽에 그린 둥근 문양 */
  badge(q, i, sd, u, v, r, tex) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, transparent: true })); this.stick(this.face(q, i, sd), m, u, v, 0.06) }
  director(x, y, z = 0, ry = 0) { const g = new THREE.Group(); put(g, cyl(0.55, 0.75, 1.1, 16), this.P, 0, 0.55, 0); put(g, box(0.9, 1.1, 1.5), M.white(), -0.1, 1.6, 0); const d = put(g, whiteColors(new THREE.SphereGeometry(1.15, 24, 10, 0, Math.PI * 2, 0, 0.95)), M.white(), 0.1, 1.7, 0); d.rotation.z = Math.PI / 2; d.scale.set(1, 0.55, 1); d.rotation.z = -Math.PI / 2; d.position.x = -0.05; put(g, cyl(0.07, 0.07, 1.1, 8), M.dark(), 0.9, 1.7, 0).rotation.z = Math.PI / 2; return this.add(g, x, y, z, ry) }
  dome(x, y, z, r) { const g = satDome(r); return this.add(g, x, y, z) }

  /** 갑판 소품: 앞 갑판(양묘기·닻·볼라드·방파판), 난간, 단정, 구명뗏목 통, 해치 */
  outfit({ boats = [], rafts = [], rails, bulwark = 0, breakwater = 0.17, chains = true, anchors = true } = {}) {
    const { f, g } = this, L = f.L
    if (bulwark) bowFittings(g, f, this.grey, { bulwark, breakwaterAt: breakwater })
    else {
      const bx = f.xBow - L * breakwater, y = this.D(bx), hb = f.halfBreadth(bx, y) * 0.86
      both((s) => { const w = this.put(box(Math.hypot(hb, 5), 1.0, 0.14), this.P, bx - 2.5, y + 0.6, s * hb * 0.5); w.rotation.y = s * Math.atan2(5, hb) + s * Math.PI / 2 * 0; w.rotation.y = s * (Math.PI / 2 - Math.atan2(5, hb)); for (let i = 0; i < 4; i += 1) { const b = this.put(box(0.6, 0.7, 0.08), this.P, bx - 5 + i * 1.2 - 0.4, y + 0.5, s * hb * (0.9 - i * 0.24)); b.rotation.y = s * 0.4 } })
      const wx = f.xBow - L * 0.09, wy = this.D(wx); both((s) => { this.add(windlass(), wx, wy + 0.1, s * 1.7); if (chains) rod(g, V(wx + 1, wy + 0.35, s * 1.7), V(f.xBow - L * 0.045, this.D(f.xBow - L * 0.045) + 0.3, s * 0.8), 0.13, M.dark(), 6) })
      if (anchors) both((s) => { const ax = f.xBow - L * 0.052, ay = this.D(ax) * 0.72, a = anchor(); a.position.set(ax, ay, s * (f.halfBreadth(ax, ay) + 0.25)); a.rotation.y = s > 0 ? -0.35 : Math.PI + 0.35; g.add(a) })
      for (const k of [0.06, 0.12, 0.2]) both((s) => { const x = f.xBow - L * k, y = this.D(x); this.add(bollard(), x, y + 0.1, s * Math.max(0.6, f.halfBreadth(x, y) - 0.9)) })
      whip(g, f.xBow - 1.2, this.D(f.xBow - 1.2), 0, 5, 0)
      deckRails(g, f, [[f.xBow - L * 0.28, f.xBow - 0.6]])
    }
    if (rails) deckRails(g, f, rails)
    for (const k of [0.35, 0.65, 0.92]) both((s) => { const x = f.xBow - L * k, y = this.D(x); this.add(bollard(), x, y + 0.1, s * (f.halfBreadth(x, y) - 0.55)) })
    for (const [x, z, s = 0, crane = 1] of boats) for (const k of s ? [s] : [1, -1]) { const y = this.at(x, z); const b = rhib(7.4); this.add(b, x, y + 1.35, k * z); for (const a of [-2, 2]) this.put(box(0.3, 1.2, 2.2), solid(this.dark), x + a, y + 0.6, k * z); if (crane) { const c = knuckleCrane(this.grey, { reach: 7, yaw: k * 0.5 }); c.scale.setScalar(0.62); this.add(c, x - 5.2, y, k * (z - 0.6)) } }
    // 구명뗏목 통 줄
    for (const [x, z, n = 5] of rafts) both((s) => { const y = this.at(x, z); for (let i = 0; i < n; i += 1) { const c = this.put(cyl(0.42, 0.42, 1.5, 16), M.white(), x - i * 1.75, y + 0.95, s * z); c.rotation.z = Math.PI / 2; this.put(box(0.12, 0.9, 1), solid(this.dark), x - i * 1.75, y + 0.45, s * z) } })
  }

  hangar(x, { doors = 2, w, h = 5, aft = 0.5, heli = 1, deckTo } = {}) {
    const { f, g } = this, y = this.D(x - 1), hw = w ?? f.halfBreadth(x, y) * 1.4, d = doors === 2 ? hw / 2 - 0.9 : hw * 0.8
    for (const z of doors === 2 ? [-hw / 4, hw / 4] : [0]) { this.put(box(0.3, h + 0.4, d + 0.5), solid(this.dark), x - 0.05, y + h / 2, z); const m = new THREE.Mesh(new THREE.PlaneGeometry(d, h), M.shutter('#d6dcde')); m.position.set(x - 0.22, y + h / 2, z); m.rotation.y = -Math.PI / 2; m.name = 'door'; g.add(m) }
    const x0 = deckTo ?? f.xAft + aft; flightDeck(g, f, x0, x - 0.4)
    if (heli) { const o = helo(this.o.helo); this.add(o, (x0 + x) / 2 - 1, this.D((x0 + x) / 2) + 0.24); this.rotor = o.getObjectByName('rotor') }
    if (deckTo === undefined) { const e = f.xAft + 0.8; whip(g, e, this.D(e), 0, 4.5, 0.12) }
  }

  done() { const a = this.f.xAft + 0.8, m = this.tiers.reduce((p, q) => (q.y1 > p.y1 ? q : p)); this.g.userData.flags = [[a, this.D(a) + 3.5, 2.8], [m.top[m.n - 1][0] - 1.2, m.y1 - 1.6, 4.2]]; rod(this.g, V(m.top[m.n - 1][0], m.y1 - 0.4, 0), V(m.top[m.n - 1][0] - 1.3, m.y1 - 0.1, 0), 0.05, M.dark(), 5); rod(this.g, V(m.top[m.n - 1][0] - 1.2, m.y1 - 0.1, 0), V(m.top[m.n - 1][0] - 1.2, m.y1 - 6, 0), 0.02, M.dark(), 4); this.g.userData = { ...this.g.userData, length: this.f.L, beam: this.f.B, rotor: this.rotor, spin: this.g.getObjectByName('spin') }; return this.g }
}

const US = { grey: '#868d90', hull: '#7d8488', deck: '#8b9195', roof: '#50565a' }, CN = { grey: '#949b9e', hull: '#8b9296', deck: '#8f9699', roof: '#5a6165' }, JP = { grey: '#777e82', hull: '#6f767a', deck: '#7d8387', roof: '#494f53' }, RU = { grey: '#747d82', hull: '#6c757a', deck: '#8c5c50', roof: '#6e4a42' }, EU = { grey: '#8b9498', hull: '#828b90', deck: '#7f878b', roof: '#535a5f' }

const BUILD = {
  /** 055형: 현측과 한 면으로 이어진 상부 구조, 네 모서리 대형 레이더, 피라미드 통합 마스트, 앞 64셀·뒤 48셀 */
  t055(team) {
    const s = new Ship({ num: '101', col: CN, hull: { L: 180, B: 21, Bwl: 19.4, T: 6.6, Dmid: 8.6, Dbow: 13, Dstern: 7.6, stemRake: 0.066, knuckleFlare: 0.86 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    const A = s.tier({ b: [[36, 4.6], [30, hb(30)], [10, hb(10)], [-14, hb(-14)], [-40, hb(-40)], [-58, hb(-58)]], t: [[34.5, 4.2], [28.6, hb(30) - 1.2], [10, hb(10) - 1.3], [-14, hb(-14) - 1.3], [-40, hb(-40) - 1.3], [-57.4, hb(-58) - 1.3]], h: 5.6 })
    const B = s.tier({ bare: [2, 4], b: [[29.5, 3.4], [20.5, 9], [7, 9], [-1, 5]], t: [[25.4, 3], [18, 7.2], [8, 7.2], [1.4, 4]], y: A.y1, h: 8.2, props: 0.5, rail: 0 }); s.radar(B, [2, 4], 4.9, { kind: 'flat', white: true, w: 4.7, v: 0.52 }); void 0
    const C = s.tier({ b: [[25.4, 3], [18, 7.2], [8, 7.2], [1.4, 4]], t: [[24.2, 2.9], [17.2, 6.7], [8.2, 6.7], [2.1, 3.8]], y: B.y1, h: 2.5, props: 0, ao: false }); s.windows(C, [0, 1, 2], { rake: 0.1, h: 0.95 })
    const E = s.tier({ b: [[21, 2.4], [18, 5], [9, 5], [5.4, 2.6]], t: [[15.8, 1.1], [14.9, 1.9], [12.2, 1.9], [11.2, 1.1]], y: C.y1, h: 12.5, rail: 0, props: 0.25 }); s.radar(E, [1, 2, 3], 1.9, { kind: 'flat', white: true, v: 0.42 }); s.radar(E, [0], 2.2, { kind: 'flat', white: true, v: 0.28 })
    s.put(cyl(1.1, 1.3, 2.4, 20), s.P, 13.5, E.y1 + 1.2, 0); s.put(cyl(1.5, 1.5, 0.5, 24), M.white(), 13.5, E.y1 + 2.6, 0); s.put(cyl(0.22, 0.5, 5.5, 12), s.P, 13.5, E.y1 + 5.4, 0); s.put(cyl(0.75, 0.75, 0.9, 20), M.white(), 13.5, E.y1 + 8.3, 0); s.yards(13.5, E.y1, [[1.6, 7], [4.4, 4.4]]); both((k) => { s.dome(17.5, C.y1, k * 5.6, 0.8); s.dome(8, C.y1, k * 5.6, 0.8) })
    s.funnel({ x0: -25, x1: -5, w: 7.4, t: [2.4, 2.9], h: 8.4, y: A.y1, pipes: 3, slope: 1.6 }); both((k) => { s.dome(-2, A.y1, k * 6.6, 1.35); s.add(decoy(), -28, A.y1, k * 6.6) })
    s.vls(47, 8, 8, 1.15); s.vls(-33.5, 6, 8, 1.15); s.gun(62, 'pj45')
    s.tier({ b: [[33.8, 2.6], [31.4, 3.6], [29.4, 3.6]], t: 0.2, y: A.y1, h: 1.3, rail: 0, props: 0, clutter: 0 }); s.close(32, 'heavy', 0, 0)
    const H = s.tier({ b: [[-40, 7.4], [-57.4, 7.4]], t: [[-41.6, 6.6], [-57, 6.6]], y: A.y1, h: 3.4 }); s.close(-50, 'ram'); s.director(-43.5, H.y1, 3.4); s.dome(-43.5, H.y1, -3.4, 1.1)
    for (const k of [1, -1]) { const F = s.face(A, 4, k), o = new THREE.Group(); put(o, box(0.12, 3.4, 9.6), solid(s.dark)); for (let i = -4; i <= 4; i += 1) put(o, box(0.1, 3.1, 0.9), s.P, 0.06, 0, i * 1.02); s.stick(F, o, 0.1, 0.42, 0.02); const G = s.face(A, 3, k), l = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8).rotateY(Math.PI / 2), M.grille()); s.stick(G, l, 0, 0.55, 0.05) }
    s.outfit({ rafts: [[4, 7.7, 5]], rails: [[-89.5, -58.5]] }); s.hangar(-58, { doors: 2, w: 16, h: 5.2 })
    return s.done()
  },

  /** 알레이버크급 플라이트 IIA: 네 모서리 팔각 레이더, 뒤로 누운 마스트와 고정 줄, 굵은 연돌 두 개, 뒤 수직발사관 양옆 격납고 */
  burke(team) {
    const s = new Ship({ num: '128', col: US, hull: { L: 155.3, B: 20.1, Bwl: 18.6, T: 6.3, Dmid: 7.4, Dbow: 12, Dstern: 6.6, stemRake: 0.075 } }, team)
    const A = s.tier({ b: [[31, 3.6], [25, 9], [6, 9.5], [1, 8.4]], t: [[30, 3.2], [24.3, 8.2], [6, 8.5], [1.4, 7.4]], h: 5 })
    const B = s.tier({ bare: [1, 3], b: [[27.6, 2.8], [20.6, 8.1], [9.4, 8.1], [2.6, 3.4]], t: [[25.6, 2.5], [19.4, 7], [10, 7], [4, 2.9]], y: A.y1, h: 6.8, props: 0.7, rail: 0 }); s.radar(B, [1, 3], 4.5, { w: 4.1, v: 0.56, white: '#a2977b' })
    const C = s.tier({ b: [[25.6, 2.5], [19.4, 7], [11.4, 7], [9, 4.8]], t: [[24.8, 2.4], [18.9, 6.6], [11.6, 6.6], [9.3, 4.6]], y: B.y1, h: 2.6, props: 0, ao: false }); s.windows(C, [0, 1, 2]); both((k) => { s.put(box(3.2, 0.25, 3.2), s.P, 18.4, B.y1, k * 8.2); railPoly(s.g, [[16.8, k * 6.7], [20, k * 6.7], [20, k * 9.8], [16.8, k * 9.8]], B.y1 + 0.1, 1.15, []) })
    s.tier({ b: [[14, 3.4], [6, 3.4]], t: 0.4, y: B.y1, h: 2.4, props: 0.4 })
    // 마스트: 굵은 앞다리가 뒤로 눕고 뒷다리 둘이 받친다
    const mx = 11, my = B.y1 + 2.4, H = 19, lean = 0.32, P = (k, z = 0, dx = 0) => V(mx - lean * H * k + dx, my + H * k, z)
    const leg = (a, b, r0, r1) => { const d = b.clone().sub(a), m = s.put(cyl(r1, r0, d.length(), 16), s.P); m.position.copy(a.add(b).multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()) }
    leg(P(0, 0, 0.8), P(1), 1.0, 0.42); both((k) => leg(P(0, k * 2.4, -7), P(0.62, k * 0.3), 0.5, 0.32))
    for (const [k, w, d] of [[0.24, 5, 3], [0.44, 7, 2.6], [0.62, 5, 2.4], [0.82, 3.6, 2]]) { const p = P(k); s.put(box(d, 0.18, w), s.P, p.x + 0.6, p.y, 0); railPoly(s.g, [[p.x + 0.6 - d / 2, -w / 2], [p.x + 0.6 + d / 2, -w / 2], [p.x + 0.6 + d / 2, w / 2], [p.x + 0.6 - d / 2, w / 2]], p.y + 0.1, 0.8, []); both((q) => { s.put(cyl(0.34, 0.34, 0.9, 14), M.white(), p.x + 0.9, p.y + 0.55, q * w * 0.42); s.put(box(0.7, 0.8, 0.6), M.dark(), p.x + 1.1, p.y - 0.45, q * w * 0.3) }) }
    s.yards(P(0.44).x, P(0.44).y, [[0.9, 11.5]], B.y1); s.yards(P(0.66).x, P(0.66).y, [[0.5, 9]], B.y1); s.spin(s.put(box(0.5, 0.8, 4), M.white(), P(0.24).x + 1.6, P(0.24).y + 1.3, 0)); s.put(cyl(0.95, 0.95, 0.8, 24), M.white(), P(1).x, P(1).y + 0.4, 0); s.put(cyl(0.07, 0.16, 5, 8), M.dark(), P(1).x, P(1).y + 3.2, 0)
    s.director(22.5, C.y1, 0); both((k) => { s.dome(16, C.y1, k * 5, 0.95); s.add(eoTracker(), 24, C.y1, k * 2) })
    // 가운데 낮은 갑판실과 연돌
    const E = s.tier({ b: [[2, 6.2], [-27, 6.2]], t: 0.5, h: 3.1 }); s.funnel({ x0: -9.4, x1: 1.6, w: 4.4, t: [1, 1.5], h: 10.4, y: E.y1 }); s.funnel({ x0: -25.4, x1: -14.6, w: 4.4, t: [1, 1.5], h: 9, y: E.y1 })
    const G = s.tier({ b: [[-27, 5], [-33, 5]], t: 0.5, h: 7.4 }); both((k) => s.director(-30, G.y1, k * 2.4, Math.PI))
    const H2 = s.tier({ b: [[-32, 9], [-51, 8.8]], t: [[-32.4, 8.2], [-50.6, 8]], h: 5.6 }); s.vls(-40.6, 8, 8, 1.08); s.close(-48, 'gun', 0, 0.6); s.radar(H2, [2], 0.01, { v: 0.5 })
    s.vls(41, 4, 8, 1.08); s.gun(53, 'mk45'); s.close(28.4, 'gun', 0, 0.5, false); both((k) => { s.add(decoy(), 9, A.y1, k * 7.6); s.add(decoy(), 6, A.y1, k * 7.6) })
    s.outfit({ boats: [[-11, 8, 1], [-19, 8, 1]], rafts: [[22, 8.0, 3], [-3, 7.8, 3]], rails: [[-32, 49], [-77, -51.5]] }); s.hangar(-51, { doors: 2, w: 17, h: 4.8 })
    return s.done()
  },

  /** 마야급: 버크급을 키운 높은 함교, 매끈한 기둥 마스트, 함대함 미사일은 연돌 사이 */
  maya(team) {
    const s = new Ship({ num: '179', col: JP, hull: { L: 170, B: 22.2, Bwl: 20.2, T: 6.4, Dmid: 7.8, Dbow: 12.4, Dstern: 7, stemRake: 0.07 } }, team)
    const A = s.tier({ b: [[33, 3.8], [27, 9.6], [4, 10.3], [-1, 9]], t: [[32, 3.4], [26.4, 8.7], [4, 9.2], [-0.4, 8]], h: 5.4 })
    const B = s.tier({ bare: [1, 3], b: [[29.4, 3], [21.8, 8.8], [8, 8.8], [0.6, 3.8]], t: [[26.6, 2.6], [20, 7.2], [9, 7.2], [2.4, 3]], y: A.y1, h: 10, props: 0.8, rail: 0 }); s.radar(B, [1, 3], 4.7, { w: 4.2, v: 0.6 })
    const C = s.tier({ b: [[26.6, 2.6], [20, 7.2], [11.6, 7.2], [9, 5]], t: [[25.9, 2.5], [19.5, 6.8], [11.8, 6.8], [9.4, 4.7]], y: B.y1, h: 2.6, props: 0, ao: false }); s.windows(C, [0, 1, 2]); both((k) => { s.put(box(3.4, 0.25, 2.8), s.P, 18, B.y1, k * 8.2); railPoly(s.g, [[16.3, k * 6.9], [19.7, k * 6.9], [19.7, k * 9.6], [16.3, k * 9.6]], B.y1 + 0.1, 1.15, []) })
    const E = s.tier({ b: [[17.4, 1.8], [16, 2.8], [10, 2.8], [8.6, 1.8]], t: [[11.4, 0.7], [11, 1.1], [8.6, 1.1], [8, 0.7]], y: C.y1, h: 14, rail: 0, props: 0.2 })
    for (const [k, w] of [[0.3, 7.6], [0.52, 6.4], [0.74, 5]]) { const x = 13 - 3.4 * k, y = E.y0 + 14 * k; s.put(box(3.2, 0.18, w), s.P, x + 0.6, y, 0); railPoly(s.g, [[x - 1, -w / 2], [x + 2.2, -w / 2], [x + 2.2, w / 2], [x - 1, w / 2]], y + 0.1, 0.8, []); both((q) => s.put(cyl(0.36, 0.36, 0.9, 14), M.white(), x + 1, y + 0.55, q * w * 0.42)) }
    s.yards(10, E.y1 - 3, [[0, 11], [2.6, 8]], C.y1); s.spin(s.put(box(0.5, 0.8, 3.8), M.white(), 14, E.y0 + 5.6, 0)); s.put(cyl(0.9, 0.9, 0.9, 22), M.white(), 9.7, E.y1 + 0.5, 0); s.put(cyl(0.07, 0.16, 5, 8), M.dark(), 9.7, E.y1 + 3.4, 0)
    s.director(23, C.y1, 0); both((k) => { s.dome(14, C.y1, k * 5.4, 0.95); s.dome(6, B.y1, k * 5, 1.1) })
    const F = s.tier({ b: [[-1, 6.6], [-33, 6.6]], t: 0.5, h: 3.2 }); s.funnel({ x0: -13, x1: -1, w: 4.8, t: [1.1, 1.6], h: 11, y: F.y1 }); s.funnel({ x0: -31, x1: -20.4, w: 4.6, t: [1, 1.5], h: 9, y: F.y1 }); both((k) => { const q = ssmQuad(5); s.add(q, -16.6, F.y1, k * 1.8, k * 1.4) })
    const G = s.tier({ b: [[-33, 9.4], [-57, 9.2]], t: [[-33.6, 8.5], [-56.6, 8.3]], h: 5.8 }); s.tier({ b: [[-46, 5], [-55, 5]], t: 0.4, y: G.y1, h: 2.4 }); s.vls(-39.6, 4, 8, 1.1); s.close(-52, 'gun'); both((k) => s.director(-46.8, G.y1 + 2.4, k * 2.6, Math.PI))
    s.vls(43.5, 8, 8, 1.1); s.gun(56.5, 'mk45'); s.close(30.6, 'gun', 0, 0.6, false); both((k) => s.add(decoy(), 6, A.y1, k * 8))
    s.outfit({ boats: [[-9, 8.6, 1], [-9, 8.6, -1]], rafts: [[24, 8.5, 3], [-22, 8.4, 4]], rails: [[-33, 52], [-84.5, -57.5]] }); s.hangar(-57, { doors: 1, w: 15, h: 5 })
    return s.done()
  },

  /** 타이콘데로가급: 각진 상자 갑판실 앞뒤 두 채, 격자 마스트 두 개, 앞뒤 함포와 61셀 발사관 */
  tico(team) {
    const s = new Ship({ num: '72', col: US, hull: { L: 173, B: 16.8, Bwl: 16.2, T: 6.6, Dmid: 7.6, Dbow: 13.4, Dstern: 6.4, stemRake: 0.06, entryDeck: 0.4 } }, team)
    const A = s.tier({ b: [[38, 6.2], [36.6, 7.7], [9, 7.9]], t: [[36.6, 5.9], [35.2, 7.2], [9.4, 7.4]], h: 6.4 })
    const B = s.tier({ bare: [0], b: [[36.6, 5.9], [35.2, 7.2], [12, 7.3]], t: [[34.6, 4.6], [31.6, 7], [12.4, 7.1]], y: A.y1, h: 5.6, props: 0.8, rail: 0 }); s.radar(B, [0], 3.8, { v: 0.46 }); s.stick(s.face(B, 2, 1), spyPanel(4.1, 4.5, '#a2977b', s.dark), -0.28, 0.46, 0.05)
    const C = s.tier({ b: [[34, 4.6], [31, 6.8], [17, 6.8]], t: [[33.6, 4.5], [30.7, 6.6], [17.2, 6.6]], y: B.y1, h: 2.9, props: 0 }); s.windows(C, [0, 1, 2]); both((k) => { s.put(box(3, 0.25, 2.2), s.P, 27, B.y1, k * 7.7); railPoly(s.g, [[25.5, k * 6.8], [28.5, k * 6.8], [28.5, k * 8.8], [25.5, k * 8.8]], B.y1 + 0.1, 1.1, []) })
    s.dome(28, C.y1 + 1.2, -2, 1.5); s.put(cyl(1, 1.3, 1.4, 18), s.P, 28, C.y1 + 0.6, -2); both((k) => s.director(23.4, C.y1, k * 3.4)); s.dome(21, C.y1, 3, 0.9)
    const a = s.lattice(13.4, B.y1, 17, 2.2, 0.8, 0.05); s.put(box(4.4, 0.2, 6), s.P, a.x, a.y, 0); railPoly(s.g, [[a.x - 2.2, -3], [a.x + 2.2, -3], [a.x + 2.2, 3], [a.x - 2.2, 3]], a.y + 0.1, 0.9, []); s.spin(s.put(box(0.6, 1.4, 6.2), M.white(), a.x + 0.6, a.y + 2, 0)); s.put(cyl(0.4, 0.5, 1.4, 12), s.P, a.x + 0.6, a.y + 0.8, 0); s.yards(a.x - 1, a.y, [[-4, 12], [-1, 8]], B.y1); s.put(cyl(0.1, 0.2, 8, 8), M.dark(), a.x - 1.4, a.y + 4, 0); s.put(cyl(0.8, 0.8, 0.8, 20), M.white(), a.x - 1.4, a.y + 6, 0)
    const E = s.tier({ b: [[9, 5.6], [-14, 5.6]], t: 0.4, h: 3.4 }); for (const [x0, x1, h, z] of [[0, 7.6, 12, 1], [-19, -11, 11, -1]]) { const q = s.funnel({ x0, x1, w: 3.8, t: [0.7, 0.9], h: h - 3.4, y: E.y1, pipes: 3, cap: 0.4, slope: 0.2 }); void q; void z }
    const F = s.tier({ b: [[-13, 7.6], [-35, 7.6]], t: [[-13.6, 7.1], [-34.4, 7.1]], h: 6 }), G = s.tier({ b: [[-20, 6.8], [-33.6, 6.8]], t: [[-20.6, 6.2], [-32.4, 6]], y: F.y1, h: 5.4, props: 0.7 }); s.radar(G, [2], 3.8, { v: 0.5 }); s.stick(s.face(G, 1, -1), spyPanel(4.1, 4.5, '#a2977b', s.dark), 0.2, 0.5, 0.05)
    const b = s.lattice(-16.6, F.y1, 17, 1.9, 0.7, 0.04); s.yards(b.x, b.y, [[-3, 9]], F.y1); s.put(cyl(0.1, 0.18, 6, 8), M.dark(), b.x, b.y + 3, 0); s.put(box(2.4, 0.2, 3.4), s.P, b.x, b.y, 0); s.put(box(0.5, 1.6, 4.4), M.white(), b.x + 0.4, b.y + 1.4, 0); both((k) => s.director(-28, G.y1, k * 2.8, Math.PI)); s.dome(-23.4, G.y1, 0, 1.1)
    both((k) => { s.put(cyl(2, 1.6, 2.2, 20), s.P, -4, E.y1 - 1.1, k * 6.4); s.add(ciwsGun(), -4, E.y1, k * 6.4, -k * Math.PI / 2) })
    s.vls(48, 8, 8, 1.05); s.vls(-57.6, 8, 8, 1.05); s.gun(60, 'mk45'); s.gun(-70.4, 'mk45', { back: true })
    for (const z of [-3.4, 3.4]) s.add(ssmQuad(4.8), -80.5, s.D(-80), z * 0.8, z > 0 ? -2.4 : 2.4)
    s.outfit({ bulwark: 38, breakwater: 0.19, boats: [[-10.5, 6.9, 1], [2, 7.0, -1]], rafts: [[14, 0.01, 0], [30, 0.01, 0], [6, 7.4, 4]], rails: [[-86, 40]] }); s.hangar(-35, { doors: 2, w: 13, h: 4.8, deckTo: -51.6 })
    whip(s.g, -85.6, s.D(-85.6), 0, 4.5, 0.12)
    return s.done()
  },
}
void [lathe, edgePoly, railing]
/** 평갑판 상륙함의 함교탑: 층마다 물러나는 블록, 두 층 함교 창, 미늘창 연돌, 발판 두른 마스트, 회전 레이더 */
export function island(group, I, { z0, D, grey, num }) {
  const s = Object.create(Ship.prototype), g = new THREE.Group(); g.position.z = z0; group.add(g)
  Object.assign(s, { g, grey, P: paint(grey), tiers: [], rnd: mulberry(Math.round(D * 91 + I.x1)), dark: new THREE.Color(grey).multiplyScalar(0.62).getStyle(), roofCol: I.roof ?? '#565c60', f: { deckY: () => D, halfBreadth: () => I.w, L: 200, xBow: 100, xAft: -100 }, o: {} })
  const w = I.w, h1 = Math.min(5.6, I.h * 0.56), h2 = I.h - h1
  const A = s.tier({ b: [[I.x1, w - 1.1], [I.x1 - 1.3, w], [I.x0 + 1, w], [I.x0, w - 0.9]], t: 0.18, h: h1, props: 1.3, rail: 0, roof: 0 })
  const B = s.tier({ b: [[I.x1 - 0.6, w - 1.2], [I.x1 - 1.8, w - 0.15], [I.x0 + 1.4, w - 0.15], [I.x0 + 0.6, w - 0.9]], t: 0.2, y: A.y1, h: h2, props: 1 }); s.windows(B, [0, 1])
  both((k) => { s.deck2(I.b0 - 2, I.x1 + 0.4, 0.75, A.y1, k * (w + 0.35)); for (const v of [0.35, 0.78]) { const F = s.face(A, 2, k), L = F.len(v); for (let i = 0; i < Math.floor(L / 3.4); i += 1) { const o = new THREE.Group(); put(o, cyl(0.24, 0.24, 0.1, 14).rotateZ(Math.PI / 2), M.dark()); put(o, cyl(0.17, 0.17, 0.12, 12).rotateZ(Math.PI / 2), M.window()); s.stick(F, o, (i + 0.7) / Math.floor(L / 3.4) - 0.52, v, 0.03) } } })
  const C = s.tier({ b: [[I.x1 - 1.4, w - 0.9], [I.x1 - 2.6, w + 0.25], [I.b0, w + 0.25], [I.b0 - 1, w - 1]], t: [[I.x1 - 0.9, w - 0.8], [I.x1 - 2.2, w + 0.4], [I.b0, w + 0.35], [I.b0 - 1, w - 0.9]], y: B.y1, h: 3, props: 0 }); s.windows(C, [0, 1, 2])
  for (const [x, l, h] of I.funnels) s.funnel({ x0: x - l / 2, x1: x + l / 2, w: w * 0.82, t: [0.6, 0.6], h, y: B.y1, pipes: 3, cap: 0.7, ch: 0.2, louvre: [3, 1, { v: 0.55, w: l * 0.72, h: h * 0.42 }] })
  I.masts.forEach((m, i) => {
    const y = m.x > I.b0 - 1 ? C.y1 : B.y1, H = i ? 5.4 : 8.4, r = i ? 1.5 : 2.1, a = s.tier({ b: [[m.x + r, r * 0.6], [m.x + r * 0.5, r], [m.x - r * 0.7, r], [m.x - r * 1.2, r * 0.6]], t: [[m.x + r * 0.5, r * 0.36], [m.x + r * 0.2, r * 0.6], [m.x - r * 0.5, r * 0.6], [m.x - r * 0.8, r * 0.36]], y, h: H, rail: 0, props: 0.4, clutter: 0 })
    s.deck2(m.x - 2.6, m.x + 2.6, 2.3, a.y1); if (!i) { s.deck2(m.x - 2.8, m.x + 3.2, 2.7, a.y1 - 3.8); s.yards(m.x, a.y1, [[-1.4, 10.4], [1.4, 7]], y); s.put(cyl(0.18, 0.36, 7, 12), s.P, m.x - 1, a.y1 + 3.5, 0); s.put(cyl(0.7, 0.7, 0.7, 18), M.white(), m.x - 1, a.y1 + 7.2, 0); both((k) => s.put(cyl(0.42, 0.42, 1, 16), M.white(), m.x + 2, a.y1 - 3.2, k * 2)); s.spin(s.put(box(0.5, 0.9, 4), M.white(), m.x + 1.2, a.y1 + 1.5, 0)); s.put(cyl(0.35, 0.45, 1.2, 12), s.P, m.x + 1.2, a.y1 + 0.6, 0) } else { const q = s.put(box(0.6, 2.7, 7), solid('#2f3437', { roughness: 0.6 }), m.x, a.y1 + 2.3, 0); q.rotation.z = -0.16; q.name = 'spin2'; s.put(cyl(0.5, 0.6, 1.1, 14), s.P, m.x, a.y1 + 0.5, 0) }
  })
  both((k) => { s.dome(I.x1 - 4, C.y1, k * (w - 1.4), 0.9) }); s.dome(I.x0 + 3, B.y1, 0, 1.2); s.director(I.x1 - 6.4, C.y1, 0); both((k) => whip(g, I.x0 + 1.5, B.y1, k * (w - 0.8), 8, 0.05))
  if (num) both((k) => { const c = document.createElement('canvas'); c.width = 512; c.height = 192; const q = c.getContext('2d'); q.font = 'bold 170px "Arial Narrow",Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = 'rgba(40,44,48,.8)'; q.fillText(num, 261, 104); q.fillStyle = '#e9e9e2'; q.fillText(num, 254, 98); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 3).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); s.stick(s.face(B, 2, k), m, -0.05, 0.5, 0.08) })
  return { y: C.y1, x: I.masts[0].x, z0 }
}
export const WAR_IDS = () => [...Object.keys(BUILD), ...Object.keys(KR_BUILD), ...Object.keys(W_BUILD), ...Object.keys(OLD_BUILD)]
export const buildWar = (id, team) => (BUILD[id] ?? KR_BUILD[id] ?? W_BUILD[id] ?? OLD_BUILD[id])?.(team) ?? null
