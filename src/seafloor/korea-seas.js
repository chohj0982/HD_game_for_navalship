// 한반도 주변 해저지형(게임용). 공개 저해상도 수심 자료를 0.0625도(약 6~7km) 격자로 단순화한 값이며,
// 항해·작전용 해도가 아니다. 지명은 일반 지리 교과서 수준의 공개 지명만 쓴다.
import { ELEVATION_B64, GRID, REGION_RLE_B64 } from './korea-seas-data.js'

export { GRID }

function decode(b64) {
  if (typeof atob === 'function') return Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))
  return new Uint8Array(Buffer.from(b64, 'base64'))
}

// 1바이트 코드 → 미터(음수 = 수심, 양수 = 육지 고도). 256칸 표로 한 번에 푼다.
const LUT = new Int16Array(256)
for (let code = 0; code < 256; code += 1) {
  LUT[code] = code <= 200
    ? -Math.max(2, Math.round(GRID.seaMax * (code / 200) ** 2))
    : Math.max(5, Math.round(GRID.landMax * ((code - 201) / 54) ** 2))
}
const codes = decode(ELEVATION_B64)
/** 미터. 음수 = 수심, 양수 = 육지 고도. 행 우선, 0행이 북쪽. */
export const ELEVATION = new Int16Array(GRID.cols * GRID.rows)
for (let i = 0; i < ELEVATION.length; i += 1) ELEVATION[i] = LUT[codes[i]]

export const REGION = new Uint8Array(GRID.cols * GRID.rows)
{
  const runs = decode(REGION_RLE_B64)
  let k = 0
  for (let i = 0; i < runs.length; i += 2) { REGION.fill(runs[i], k, k + runs[i + 1]); k += runs[i + 1] }
}

export const BOUNDS = { west: GRID.lon0, east: GRID.lon0 + GRID.cols * GRID.step, north: GRID.lat1, south: GRID.lat1 - GRID.rows * GRID.step }

// 해역(사용자 지정 5개). 특징 문장은 일반 해양 지리 상식 수준.
export const SEAS = [
  { id: 1, key: 'yellow', name: '황해(서해)', short: '황해', color: '#e3c15a',
    trait: '평균 수심 수십 m의 얕은 대륙붕 바다. 조차가 크고 바닥이 평평해요.',
    play: '잠수함이 깊이 숨을 곳이 없어요. 얕은 칸에서는 잠망경 심도로만 다닐 수 있어요.' },
  { id: 2, key: 'ecs', name: '동중국해', short: '동중국해', color: '#e8875a',
    trait: '서쪽은 넓은 대륙붕, 동쪽 끝에서 오키나와 해곡으로 급하게 깊어져요. 이어도가 대륙붕 위에 있어요.',
    play: '대륙붕 끝(사면)을 넘으면 깊은 해곡이라, 은밀 항해 길목이 돼요.' },
  { id: 3, key: 'south', name: '남해(대한해협)', short: '남해', color: '#6cc18a',
    trait: '섬이 많고 수심 100m 안팎의 해협. 동해와 동중국해를 잇는 통로예요.',
    play: '섬 사이 좁은 물길과 대륙붕. 호송·해협 통과 작전의 무대예요.' },
  { id: 4, key: 'east', name: '동해', short: '동해', color: '#5a8ee6',
    trait: '연안에서 바로 깊어져 2,000m가 넘는 울릉분지·일본분지가 있어요. 울릉도·독도가 솟아 있어요.',
    play: '깊은 바다와 변온층 덕분에 잠수함이 숨기 좋아요. 대잠 탐색이 어려운 바다예요.' },
  { id: 5, key: 'pacific', name: '태평양(필리핀해 포함)', short: '태평양', color: '#9a6ad0',
    trait: '류큐 해구·일본 해구처럼 수심 7,000m가 넘는 해구가 이어지는 대양이에요.',
    play: '어디나 깊어 심도 선택이 자유롭지만, 넓어서 축전지 관리가 승부예요.' },
]
export const seaById = (id) => SEAS.find((s) => s.id === id) ?? null

// 대표 지형·섬(공개 지명, 위치는 대략값). island: 격자에 다 안 잡히는 작은 섬은 게임 지도에 강제로 표시한다.
export const FEATURES = [
  { name: '제주도', kind: 'island', lon: 126.55, lat: 33.38 },
  { name: '울릉도', kind: 'island', lon: 130.87, lat: 37.50, force: true },
  { name: '독도', kind: 'island', lon: 131.87, lat: 37.24, force: true, tiny: true },
  { name: '오키나와섬', kind: 'island', lon: 127.95, lat: 26.5, force: true },
  { name: '이어도', kind: 'reef', lon: 125.18, lat: 32.12, note: '수중 암초(해양과학기지)' },
  { name: '대마도', kind: 'island', lon: 129.33, lat: 34.40, force: true },
  { name: '울릉분지', kind: 'basin', lon: 131.0, lat: 36.8 },
  { name: '일본분지', kind: 'basin', lon: 135.5, lat: 41.0 },
  { name: '야마토퇴', kind: 'bank', lon: 134.6, lat: 39.3 },
  { name: '대한해협', kind: 'strait', lon: 129.75, lat: 34.95 },
  { name: '황해 대륙붕', kind: 'shelf', lon: 123.6, lat: 35.6 },
  { name: '발해', kind: 'gulf', lon: 120.6, lat: 39.1 },
  { name: '동중국해 대륙붕', kind: 'shelf', lon: 124.2, lat: 30.3 },
  { name: '오키나와 해곡', kind: 'trough', lon: 127.9, lat: 28.9 },
  { name: '류큐 해구', kind: 'trench', lon: 128.1, lat: 25.0 },
  { name: '난카이 해곡', kind: 'trough', lon: 134.5, lat: 32.4 },
  { name: '일본 해구', kind: 'trench', lon: 144.1, lat: 38.4 },
]

const idx = (i, j) => j * GRID.cols + i
const clampI = (i) => Math.max(0, Math.min(GRID.cols - 1, i))
const clampJ = (j) => Math.max(0, Math.min(GRID.rows - 1, j))

/** 경위도 → 격자 실수 좌표(셀 중심이 정수). */
export function toGrid(lon, lat) {
  return { x: (lon - GRID.lon0) / GRID.step - 0.5, y: (GRID.lat1 - lat) / GRID.step - 0.5 }
}

export function cellElevation(i, j) {
  return ELEVATION[idx(clampI(i), clampJ(j))]
}

/** 쌍선형 보간 고도(m). 음수면 바다. */
export function elevationAt(lon, lat) {
  const { x, y } = toGrid(lon, lat)
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const a = cellElevation(i, j)
  const b = cellElevation(i + 1, j)
  const c = cellElevation(i, j + 1)
  const d = cellElevation(i + 1, j + 1)
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
}

/** 수심(m, 양수). 육지면 0. */
export const depthAt = (lon, lat) => Math.max(0, -elevationAt(lon, lat))

export function regionAt(lon, lat) {
  const { x, y } = toGrid(lon, lat)
  return REGION[idx(clampI(Math.round(x)), clampJ(Math.round(y)))]
}

// 게임 수심대. 경계값은 게임 가정(실제 작전 기준이 아님).
export const BANDS = [
  { id: 'land', name: '육지', max: 0 },
  { id: 'shoal', name: '얕은 바다', max: 40, note: '잠항 여유가 없어 잠망경 심도로만 항해' },
  { id: 'shelf', name: '대륙붕', max: 200, note: '보통 잠항' },
  { id: 'slope', name: '대륙사면', max: 1000, note: '변온층 아래로 숨기 쉬움' },
  { id: 'deep', name: '심해', max: Infinity, note: '변온층 아래로 숨기 쉬움' },
]
export function bandOf(depth) {
  if (depth <= 0) return BANDS[0]
  return BANDS.find((b) => b.max !== 0 && depth < b.max) ?? BANDS[BANDS.length - 1]
}

/** 해역별 통계(바다 칸 기준). */
export function seaStats() {
  const out = Object.fromEntries(SEAS.map((s) => [s.id, { cells: 0, sum: 0, max: 0, shoal: 0 }]))
  for (let k = 0; k < ELEVATION.length; k += 1) {
    const r = REGION[k]
    if (!r) continue
    const d = -ELEVATION[k]
    const s = out[r]
    s.cells += 1
    s.sum += d
    s.max = Math.max(s.max, d)
    if (d < 40) s.shoal += 1
  }
  return SEAS.map((sea) => {
    const s = out[sea.id]
    return { ...sea, avg: Math.round(s.sum / s.cells), max: s.max, shoalRatio: s.shoal / s.cells }
  })
}

/**
 * 직사각 창(경위도)을 게임 격자로 샘플링한다. 칸마다 여러 점을 찍어 다수결로 육지를 정하고, 바다 점의 평균 수심을 쓴다.
 * centerOf(c, r) → 칸 중심을 0~1 정규 좌표 {u, v}(u: 서→동, v: 북→남)로, radius: 칸 반지름(정규 u 단위).
 */
export function sampleWindow({ west, east, north, south, cols, rows, centerOf, radiusU, radiusV, forceIslands = true }) {
  const cells = []
  const lonOf = (u) => west + (east - west) * u
  const latOf = (v) => north - (north - south) * v
  const ring = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
    const { u, v } = centerOf(c, r)
    let land = 0
    let sea = 0
    let sum = 0
    for (const [du, dv] of ring) {
      const e = elevationAt(lonOf(u + du * radiusU), latOf(v + dv * radiusV))
      if (e >= 0) land += 1
      else { sea += 1; sum += -e }
    }
    const lon = lonOf(u)
    const lat = latOf(v)
    cells.push({ c, r, lon, lat, land: land > sea, depth: sea ? Math.round(sum / sea) : 0, region: regionAt(lon, lat) })
  }
  if (forceIslands) {
    for (const f of FEATURES) {
      if (!f.force) continue
      if (f.lon < west || f.lon > east || f.lat > north || f.lat < south) continue
      let best = null
      for (const cell of cells) {
        const d = (cell.lon - f.lon) ** 2 + (cell.lat - f.lat) ** 2
        if (!best || d < best.d) best = { cell, d }
      }
      if (best) {
        best.cell.land = true
        best.cell.island = f.name
        best.cell.tiny = Boolean(f.tiny)
        best.cell.unresolved = elevationAt(f.lon, f.lat) < 0 // 격자 자료에 안 잡히는 작은 섬
      }
    }
  }
  return cells
}

/** 육지 제외 칸들이 하나로 이어졌는지(이웃 함수 주입). */
export function waterConnected(cells, neighborsOf) {
  const water = cells.filter((x) => !x.land)
  if (!water.length) return false
  const keyOf = (x) => `${x.c},${x.r}`
  const set = new Set(water.map(keyOf))
  const seen = new Set([keyOf(water[0])])
  const stack = [water[0]]
  while (stack.length) {
    const cur = stack.pop()
    for (const n of neighborsOf(cur)) {
      const k = keyOf(n)
      if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push(n) }
    }
  }
  return seen.size === set.size
}
