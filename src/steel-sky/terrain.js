// 전장 지형(순수 계산): 씨앗이 같으면 항상 같은 높이·숲·길·거점. 시뮬레이션과 3D가 함께 쓴다.
export const SIZE = 2400 // 작전 구역 한 변(m)
export const HALF = SIZE / 2

const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function noise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s)
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export class Terrain {
  constructor(seed, zoneCount) {
    this.seed = seed
    const r = rng(seed * 97 + 5)
    // 거점: 서쪽 아군 사령부와 동쪽 적 사령부 사이
    const spots = zoneCount === 3 ? [[-250, -430], [40, 60], [270, 480]] : [[-420, 380], [-300, -430], [20, 20], [330, 440], [430, -390]]
    this.zones = spots.map(([x, z], i) => ({ x: x + (r() - 0.5) * 120, z: z + (r() - 0.5) * 120, r: 95, name: 'ABCDE'[i] }))
    this.bases = [{ x: -1000, z: 0 }, { x: 1000, z: 0 }]
    // 길: 사령부 → 거점들 → 상대 사령부
    this.roads = []
    const [b0, b1] = this.bases
    const wig = (a, b) => { const n = 9; const p = []; const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); const off = (r() - 0.5) * 0.3 * L; for (let i = 0; i <= n; i += 1) { const t = i / n; const k = Math.sin(t * Math.PI) * off * 0.5 + Math.sin(t * Math.PI * 2) * L * 0.05; p.push([a.x + dx * t - dz / L * k, a.z + dz * t + dx / L * k]) } this.roads.push(p) }
    const mid = this.zones[Math.floor(this.zones.length / 2)]
    for (const z of this.zones) { if (z.x < mid.x) wig(b0, z); if (z.x > mid.x) wig(b1, z); if (z !== mid) wig(z, mid) }
    wig(b0, mid); wig(b1, mid)
    this.flats = [...this.zones.map((z) => [z.x, z.z, 110]), [b0.x, b0.z, 190], [b1.x, b1.z, 190]]
    for (const f of this.flats) f[3] = this.raw(f[0], f[1]) * 0.55 + 6
    // 높이표(격자 4m, 바깥 여유 포함)
    this.step = 4
    this.ext = HALF + 200
    this.n = Math.round(this.ext * 2 / this.step) + 1
    this.h = new Float32Array(this.n * this.n)
    this.road = new Float32Array(this.n * this.n)
    this.stampRoads()
    for (let j = 0; j < this.n; j += 1) for (let i = 0; i < this.n; i += 1) this.h[j * this.n + i] = this.calc(-this.ext + i * this.step, -this.ext + j * this.step)
    // 길 위는 높이를 부드럽게
    this.smoothRoads()
  }

  raw(x, z) {
    const s = this.seed
    const wx = x + (noise(x / 420, z / 420, s + 9) - 0.5) * 260, wz = z + (noise(x / 420, z / 420, s + 21) - 0.5) * 260
    let h = 0
    const ridge = 1 - Math.abs(noise(wx / 620, wz / 620, s) * 2 - 1)
    h += ridge ** 2.4 * 62
    h += (noise(wx / 210, wz / 210, s + 3) - 0.35) * 26
    h += (noise(x / 70, z / 70, s + 4) - 0.5) * 6.5
    // 바깥은 산맥
    const d = Math.max(Math.abs(x), Math.abs(z)) + (noise(x / 500, z / 500, s + 31) - 0.5) * 260
    const m = smooth(HALF * 0.98, HALF * 2.1, d)
    if (m > 0) {
      const a = 1 - Math.abs(noise(x / 1500, z / 1500, s + 41) * 2 - 1), b = 1 - Math.abs(noise(x / 520, z / 520, s + 42) * 2 - 1), c = 1 - Math.abs(noise(x / 190, z / 190, s + 43) * 2 - 1)
      h += m * (a * a * 420 + b * b * 130 * (0.4 + a) + c * c * 34)
    }
    return h
  }

  calc(x, z) {
    let h = this.raw(x, z)
    for (const [fx, fz, r, y] of this.flats) { const d = Math.hypot(x - fx, z - fz); if (d < r * 1.9) h += (y - h) * (1 - smooth(r * 0.75, r * 1.9, d)) }
    return h + (noise(x / 17, z / 17, this.seed + 6) - 0.5) * 1.1
  }

  stampRoads() {
    const w = 8.5
    for (const p of this.roads) {
      const pts = []
      for (let i = 0; i < p.length - 1; i += 1) for (let k = 0; k < 16; k += 1) {
        const t = k / 16
        const g = (q) => p[Math.min(p.length - 1, Math.max(0, i + q))]
        const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
        pts.push([cr(g(-1)[0], g(0)[0], g(1)[0], g(2)[0]), cr(g(-1)[1], g(0)[1], g(1)[1], g(2)[1])])
      }
      for (const [x, z] of pts) {
        const ci = Math.round((x + this.ext) / this.step), cj = Math.round((z + this.ext) / this.step)
        for (let j = cj - 5; j <= cj + 5; j += 1) for (let i = ci - 5; i <= ci + 5; i += 1) {
          if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue
          const d = Math.hypot(-this.ext + i * this.step - x, -this.ext + j * this.step - z)
          const k = j * this.n + i
          this.road[k] = Math.max(this.road[k], 1 - smooth(w * 0.35, w, d))
        }
      }
    }
  }

  smoothRoads() {
    const { n, h, road } = this
    for (let pass = 0; pass < 6; pass += 1) {
      const c = h.slice()
      for (let j = 1; j < n - 1; j += 1) for (let i = 1; i < n - 1; i += 1) {
        const k = j * n + i
        if (road[k] < 0.05) continue
        const avg = (c[k - 1] + c[k + 1] + c[k - n] + c[k + n] + c[k - n - 1] + c[k - n + 1] + c[k + n - 1] + c[k + n + 1]) / 8
        h[k] += (avg - c[k]) * road[k] * 0.8
      }
    }
  }

  sample(arr, x, z) {
    const fx = Math.min(this.n - 1.001, Math.max(0, (x + this.ext) / this.step)), fz = Math.min(this.n - 1.001, Math.max(0, (z + this.ext) / this.step))
    const i = Math.floor(fx), j = Math.floor(fz)
    const u = fx - i, v = fz - j
    const k = j * this.n + i
    // 화면 삼각형과 똑같은 대각선으로 보간
    const a = arr[k], b = arr[k + 1], c = arr[k + this.n], d = arr[k + this.n + 1]
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
  }

  height(x, z) { return Math.abs(x) >= this.ext || Math.abs(z) >= this.ext ? this.calc(x, z) : this.sample(this.h, x, z) }
  roadAt(x, z) { return Math.abs(x) >= this.ext || Math.abs(z) >= this.ext ? 0 : this.sample(this.road, x, z) }
  slope(x, z) { const e = 4; return Math.hypot(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e) }
  normal(x, z, e = 4) { const a = this.height(x - e, z) - this.height(x + e, z), b = this.height(x, z - e) - this.height(x, z + e); const l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l] }

  /** 숲 밀도 0~1. 숲은 몸을 숨겨 주고 속도를 늦춘다. */
  forest(x, z) {
    if (this.roadAt(x, z) > 0.02) return 0
    for (const [fx, fz, r] of this.flats) if (Math.hypot(x - fx, z - fz) < r * 0.95) return 0
    const v = noise(x / 170, z / 170, this.seed + 71) * 0.7 + noise(x / 55, z / 55, this.seed + 72) * 0.3
    return smooth(0.52, 0.6, v)
  }

  /** 두 점 사이 시야가 지형에 막히는가 */
  clear(x0, y0, z0, x1, y1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.max(2, Math.ceil(d / 14))
    for (let i = 1; i < n; i += 1) { const t = i / n; if (this.height(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) > y0 + (y1 - y0) * t) return false }
    return true
  }
}
