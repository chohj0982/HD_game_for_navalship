// 바다와 상륙, 미사일 궤적에 쓰는 순수 계산(시뮬레이션과 화면이 함께 쓴다)
import { HALF } from './terrain.js'

const G = 48, N = 50
const cell = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / G)))
const mid = (i) => -HALF + (i + 0.5) * G

/** 이동 방식별 비용표: land(육상) sea(함정) amph(상륙정·수륙양용). Infinity = 못 감 */
export function costGrid(m, mode) {
  const g = new Float32Array(N * N)
  for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
    const x = mid(i), z = mid(j), h = m.height(x, z)
    let c
    if (mode === 'sea') {
      let top = -99
      for (const [a, b] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) top = Math.max(top, m.height(x + a, z + b))
      c = top > -4 ? Infinity : top > -8 ? 2 : 1
    } else if (m.sea && h < -0.35) c = mode === 'amph' ? 1.1 : Infinity
    else { const s = m.slope(x, z); c = 1 + Math.max(0, s - 0.18) * 16 + m.forest(x, z) * 0.9 - m.roadAt(x, z) * 0.45 }
    g[j * N + i] = c
  }
  return g
}

/** 갈 수 있는 칸 가운데 가장 가까운 곳 */
export function nearest(grid, x, z) {
  const ci = cell(x), cj = cell(z)
  if (grid[cj * N + ci] < 1e8) return [x, z]
  let best = null, bd = 1e9
  for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) if (grid[j * N + i] < 1e8) { const d = (mid(i) - x) ** 2 + (mid(j) - z) ** 2; if (d < bd) { bd = d; best = [mid(i), mid(j)] } }
  return best ?? [x, z]
}

/** 두 점 사이 직선이 모두 갈 수 있는 칸인가(경로 펴기용) */
function open(grid, a, b, lim) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 16)
  for (let i = 0; i <= n; i += 1) { const t = i / n; if (!(grid[cell(a[1] + (b[1] - a[1]) * t) * N + cell(a[0] + (b[0] - a[0]) * t)] <= lim)) return false }
  return true
}

/** 격자 A*. 가파른 비탈과 숲을 피하고 길을 좋아한다. 함정은 바다만 */
export function route(grid, x0, z0, x1, z1, straight = false) {
  ;[x1, z1] = nearest(grid, x1, z1)
  const s = cell(z0) * N + cell(x0), e = cell(z1) * N + cell(x1)
  if (s === e || (Math.hypot(x1 - x0, z1 - z0) < 110 && open(grid, [x0, z0], [x1, z1], 1e8))) return [[x1, z1]]
  const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), q0 = [[0, s]]
  g[s] = 0
  const ex = e % N, ez = Math.floor(e / N), at = (k) => (grid[k] < 1e8 ? grid[k] : 6)
  while (q0.length) {
    let b = 0
    for (let i = 1; i < q0.length; i += 1) if (q0[i][0] < q0[b][0]) b = i
    const [, k] = q0.splice(b, 1)[0]
    if (k === e) break
    const kx = k % N, kz = Math.floor(k / N)
    for (let dz = -1; dz <= 1; dz += 1) for (let dx = -1; dx <= 1; dx += 1) {
      const nx = kx + dx, nz = kz + dz
      if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= N || nz >= N) continue
      const q = nz * N + nx
      if (!(grid[q] < 1e8)) continue
      const cost = g[k] + Math.hypot(dx, dz) * (grid[q] + at(k)) / 2
      if (cost < g[q] - 1e-4) { g[q] = cost; from[q] = k; q0.push([cost + Math.hypot(nx - ex, nz - ez) * 0.6, q]) }
    }
  }
  if (from[e] < 0) return []
  const p = []
  for (let k = e; k !== -1 && k !== s; k = from[k]) p.push([mid(k % N), mid(Math.floor(k / N))])
  p.reverse(); p.pop(); p.push([x1, z1])
  if (!straight) return p
  // 함정은 지그재그 대신 곧게 간다
  const out = []
  let a = [x0, z0], i = 0
  while (i < p.length) { let j = p.length - 1; while (j > i && !open(grid, a, p[j], 1.5)) j -= 1; out.push(p[j]); a = p[j]; i = j + 1 }
  return out
}

/** 상륙할 수 있는 해변(완만하고 바로 앞이 바다) */
export function beaches(m) {
  const list = []
  if (!m.sea) return list
  for (let z = -HALF + 60; z < HALF - 60; z += 24) for (let x = -HALF + 60; x < HALF - 60; x += 24) {
    const h = m.height(x, z)
    if (h < 0.5 || h > 2.6 || m.slope(x, z) > 0.2) continue
    const n = m.normal(x, z, 14)
    const l = Math.hypot(n[0], n[2]) || 1, sx = n[0] / l, sz = n[2] / l // 바다 쪽
    if (m.height(x + sx * 45, z + sz * 45) < -0.8) list.push({ x, z, sx, sz })
  }
  return list
}

export const BALLISTIC = new Set(['arc', 'rocket', 'bomb', 'tbm', 'cruise'])
export const INDIRECT = new Set(['arc', 'rocket', 'tbm', 'cruise', 'asm', 'torp'])
export const GUIDED = new Set(['sam', 'aam', 'atgm', 'agm', 'asm', 'torp'])

/** 날아가는 시간 */
export function flightTime(q, d) {
  switch (q.kind) {
    case 'arc': return 3.2 + d / 260
    case 'rocket': return 2.6 + d / 300
    case 'bomb': return 2.6
    case 'tbm': return 9 + d / 260
    case 'asm': case 'cruise': return 2.5 + d / q.speed
    default: return d / q.speed
  }
}

/** 잠수함 탄도탄: 점화까지 걸리는 비행 구간과 점화 높이(m) */
export const COLD = 0.11
export const COLD_Y = 32
const ease = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
/** 발사 뒤 k(0~1) 때의 위치. x0… 는 발사 지점 */
export function shotAt(s, k, m, x0 = s.x0, y0 = s.y0, z0 = s.z0) {
  const D = Math.hypot(s.tx - x0, s.tz - z0), mix = (a, b, t) => a + (b - a) * t
  switch (s.kind) {
    case 'tbm': { // 수직으로 떠올라 높이 솟았다가 거의 수직으로 떨어진다
      if (s.q?.cold) { // 물속 발사: 가스로 밀려 올라와 수면 위에서 점화한다
        if (k < COLD) return [x0, mix(y0, COLD_Y, (k / COLD) ** 0.8), z0]
        k = (k - COLD) / (1 - COLD); y0 = COLD_Y
      }
      const e = k * k * (1.6 - 0.6 * k)
      return [mix(x0, s.tx, e), mix(y0, s.ty, k) + 4 * k * (1 - k) * (520 + D * 0.3) * (k < 0.5 ? 1 : 0.9 + 0.2 * (1 - k)), mix(z0, s.tz, e)]
    }
    case 'cruise': { // 떠오른 뒤 땅을 따라 낮게 난다
      const x = mix(x0, s.tx, k), z = mix(z0, s.tz, k)
      const low = Math.max(m.surf(x, z), m.surf(mix(x0, s.tx, Math.min(1, k + 0.03)), mix(z0, s.tz, Math.min(1, k + 0.03)))) + 34
      return [x, mix(mix(y0 + 60 * ease(0, 0.06, k), low, ease(0.05, 0.16, k)), s.ty, ease(0.94, 1, k)), z]
    }
    case 'asm': { // 바다 위를 스치듯
      const x = mix(x0, s.tx, k), z = mix(z0, s.tz, k), low = m.surf(x, z) + 7
      return [x, mix(mix(y0 + 26 * ease(0, 0.07, k), low, ease(0.06, 0.18, k)), s.ty + 3, ease(0.97, 1, k)), z]
    }
    case 'torp': { const d = ease(0, 0.06, k); return [mix(x0, s.tx, k), mix(y0, -4.5, d), mix(z0, s.tz, k)] }
    default: return [mix(x0, s.tx, k), mix(y0, s.ty, k), mix(z0, s.tz, k)]
  }
}
