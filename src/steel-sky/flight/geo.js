// 실제 지형 자료(순수 계산): 높이·물·공항. 좌표는 동경 128.6, 북위 35.65를 원점으로 한 동(+x)·남(+z) 미터.
import AIRPORTS from './airports-data.js'

export const N = 2048
export const BOX = { w: 125.2, e: 132, s: 32.9, n: 38.4 }
const KX = Math.cos(35.65 * Math.PI / 180) * 111320, KY = 110950
export const W = (BOX.e - BOX.w) * KX, H = (BOX.n - BOX.s) * KY
export const toXZ = (lon, lat) => [(lon - 128.6) * KX, -(lat - 35.65) * KY]
export const toLL = (x, z) => [x / KX + 128.6, -z / KY + 35.65]
export const PATCH = 16400, PN = 768
const HMAX = 1960
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export class Geo {
  /** h: 제곱근으로 줄인 높이 8비트, water: 물 비율 8비트, pw: 공항 둘레 물 지도(4×2칸) */
  constructor(h, water, pw) {
    const a = this.h = new Float32Array(N * N)
    for (let i = 0; i < a.length; i += 1) { const v = h[i] / 255; a[i] = v * v * HMAX }
    this.water = water; this.pw = pw
    this.airports = AIRPORTS
    const sx = W / N, sz = H / N
    this.sx = sx; this.sz = sz
    for (const p of AIRPORTS) {
      const [r0, r1] = { RKSI: [1900, 3600], RKNY: [450, 1300], RKPC: [800, 1900], RKSS: [1500, 2900] }[p.id] ?? [1000, 2300]
      const R = r1 + 2600, ci = (p.x + W / 2) / sx, cj = (p.z + H / 2) / sz
      for (let j = Math.floor(cj - R / sz); j <= cj + R / sz; j += 1) for (let i = Math.floor(ci - R / sx); i <= ci + R / sx; i += 1) {
        const x = (i + 0.5) * sx - W / 2 - p.x, z = (j + 0.5) * sz - H / 2 - p.z
        const k = smooth(r1, r0, this.toRwy(p, x, z)), q = j * N + i
        a[q] += (p.el - a[q]) * k
      }
    }
  }

  toRwy(p, x, z) {
    let d = 1e9
    for (const { p: [x0, z0, x1, z1] } of p.rwy) { const dx = x1 - x0, dz = z1 - z0; const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - x0 - dx * t, z - z0 - dz * t)) }
    return d
  }

  /** 3차 B스플라인 보간(그래픽카드의 계산과 같다) */
  height(x, z) {
    const u = (x + W / 2) / this.sx - 0.5, v = (z + H / 2) / this.sz - 0.5
    const i = Math.floor(u), j = Math.floor(v)
    if (i < 1 || j < 1 || i > N - 3 || j > N - 3) return 0
    const f = u - i, g = v - j
    const w = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
    const wx = w(f), wz = w(g)
    let s = 0
    for (let b = 0; b < 4; b += 1) { const o = (j - 1 + b) * N + i - 1; s += wz[b] * (wx[0] * this.h[o] + wx[1] * this.h[o + 1] + wx[2] * this.h[o + 2] + wx[3] * this.h[o + 3]) }
    return s
  }

  near(x, z, r = 9000) { for (const p of AIRPORTS) if (Math.abs(x - p.x) < r && Math.abs(z - p.z) < r) return p; return null }
  wet(x, z) {
    const k = AIRPORTS.findIndex((p) => Math.abs(x - p.x) < PATCH / 2 && Math.abs(z - p.z) < PATCH / 2)
    if (k >= 0 && this.pw) { const p = AIRPORTS[k]; const i = Math.floor((x - p.x + PATCH / 2) / PATCH * PN), j = Math.floor((z - p.z + PATCH / 2) / PATCH * PN); return this.pw[((k >> 2) * PN + j) * PN * 4 + (k % 4) * PN + i] > 128 }
    const i = Math.floor((x + W / 2) / this.sx), j = Math.floor((z + H / 2) / this.sz)
    if (i < 0 || j < 0 || i >= N || j >= N) return true
    return this.water[j * N + i] > 128
  }

  /** 비행 물리가 쓰는 땅 */
  ground(x, z) {
    const p = this.near(x, z, 7000)
    if (p) {
      const lx = x - p.x, lz = z - p.z
      for (const r of p.rwy) { const [x0, z0, x1, z1] = r.p, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, a = (lx - x0) * ux + (lz - z0) * uz, b = -(lx - x0) * uz + (lz - z0) * ux; if (a > -60 && a < L + 60 && Math.abs(b) < r.w / 2 + 7) return { y: p.el, kind: 'pave', rwy: r } }
      const d = this.toRwy(p, lx, lz)
      if (d < 3000) { if (inside(p, lx, lz)) return { y: this.height(x, z), kind: 'pave' }; if (d < 260) return { y: this.height(x, z), kind: 'field' } }
    }
    const y = Math.max(0, this.height(x, z))
    return { y, kind: this.wet(x, z) ? 'water' : 'land' }
  }

  /** 둘레에서 가장 높은 땅 */
  floor(x, z) { let m = 0; for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) m = Math.max(m, this.height(x + a * 1500, z + b * 1500)); return m }
}
const poly = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c }
function inside(p, x, z) {
  for (const a of p.apron) if (poly(a, x, z)) return true
  for (const t of p.taxi) if (poly(t[0], x, z) && !t.slice(1).some((h) => poly(h, x, z))) return true
  return false
}
