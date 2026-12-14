// 딥 다이브 작전 시뮬레이터용 한반도 실제 해역(10×7 정사각 격자). 공개 저해상도 수심을 게임용으로 단순화했다.
// 지형만 실제 바다이고, 정찰점·대항 함정·표적은 가상 훈련 설정이다.
import { FEATURES, sampleWindow, seaById } from '../seafloor/korea-seas.js'

const COLS = 10
const ROWS = 7
const KM_PER_LAT = 111

export function squareWindow(center, cellKm) {
  const kmPerLon = KM_PER_LAT * Math.cos((center[1] * Math.PI) / 180)
  const halfW = (COLS * cellKm) / 2
  const halfH = (ROWS * cellKm) / 2
  return { west: center[0] - halfW / kmPerLon, east: center[0] + halfW / kmPerLon, north: center[1] + halfH / KM_PER_LAT, south: center[1] - halfH / KM_PER_LAT }
}

const SPECS = [
  {
    id: 'sea-yellow', sea: 1, title: '서해 얕은 바다 정찰', rank: '황해', turns: 22, center: [125.3, 36.4], cellKm: 22,
    brief: '평균 수심 수십 m. 연안 쪽 얕은 칸(40m 미만)에선 깊이 못 숨고 잠망경 심도로만 다녀요.',
    start: [124.15, 36.0],
    objectives: [[[125.0, 36.95], 'A'], [[125.85, 36.45], 'B'], [[125.3, 35.85], 'C']],
    target: [[126.0, 36.0], [126.0, 35.75], [125.75, 35.75]],
    enemies: [
      { name: '대항 함정 1', sensor: 1, route: [[124.8, 36.6], [125.3, 36.7], [125.6, 36.3], [125.1, 36.2]] },
      { name: '대항 함정 2', sensor: 1, route: [[125.5, 35.75], [125.9, 35.95], [125.6, 36.1], [125.2, 35.95]] },
    ],
  },
  {
    id: 'sea-south', sea: 3, title: '대한해협 잠항 통과', rank: '남해', turns: 22, center: [128.75, 34.45], cellKm: 24,
    brief: '수심 100m 안팎의 해협과 섬. 대마도 양쪽 물길을 지나 정찰점 세 곳을 관측하고 돌아와요.',
    start: [127.6, 33.95],
    objectives: [[[128.6, 34.6], 'A'], [[129.6, 35.05], 'B'], [[129.85, 34.05], 'C']],
    target: [[129.85, 34.5], [129.85, 34.75], [129.6, 34.6]],
    enemies: [
      { name: '대항 함정 1', sensor: 1, route: [[128.3, 34.25], [128.8, 34.35], [129.0, 34.0], [128.5, 33.95]] },
      { name: '대항 함정 2', sensor: 1, route: [[129.05, 34.85], [129.55, 34.75], [129.3, 35.0]] },
      { name: '대항 함정 3', sensor: 2, route: [[129.6, 33.8], [129.9, 33.95], [129.65, 34.3], [129.35, 34.05]] },
    ],
  },
  {
    id: 'sea-east', sea: 4, title: '울릉분지 심해 정찰', rank: '동해', turns: 22, center: [130.75, 37.35], cellKm: 28,
    brief: '연안에서 바로 2,000m 넘게 깊어지는 동해. 깊은 칸(200m 이상)에서 깊게 잠항하면 변온층 아래라 소음이 1 더 줄어요.',
    start: [129.75, 36.85],
    objectives: [[[130.9, 37.85], 'A'], [[130.85, 37.35], 'B'], [[131.85, 37.05], 'C']],
    target: [[132.0, 37.75], [132.0, 37.45], [131.7, 37.7]],
    enemies: [
      { name: '대항 함정 1', sensor: 2, route: [[130.2, 37.5], [130.6, 37.7], [131.0, 37.6], [130.6, 37.2]] },
      { name: '대항 함정 2', sensor: 2, route: [[131.4, 36.9], [131.9, 37.3], [131.5, 37.5], [131.2, 37.2]] },
    ],
  },
  {
    id: 'sea-ecs', sea: 2, title: '대륙붕 끝 이어도 정찰', rank: '동중국해', turns: 22, center: [126.6, 31.55], cellKm: 36,
    brief: '서쪽은 얕은 대륙붕, 남동쪽은 갑자기 깊어지는 대륙사면. 사면 너머로 숨어 다니며 정찰하세요.',
    start: [128.25, 30.6],
    objectives: [[[125.18, 32.12], 'A'], [[126.6, 32.45], 'B'], [[125.6, 30.9], 'C']],
    target: [[124.9, 31.4], [124.9, 31.75], [125.3, 31.6]],
    enemies: [
      { name: '대항 함정 1', sensor: 1, route: [[125.6, 31.9], [126.1, 32.1], [126.4, 31.7], [125.9, 31.4]] },
      { name: '대항 함정 2', sensor: 2, route: [[126.9, 31.0], [127.3, 31.4], [126.9, 31.8], [126.5, 31.3]] },
    ],
  },
  {
    id: 'sea-pacific', sea: 5, title: '류큐 해구 원양 정찰', rank: '태평양', turns: 24, center: [128.75, 26.3], cellKm: 36,
    brief: '섬 사슬 바깥으로 수천 m 해구. 어디서나 깊게 숨을 수 있지만, 넓어서 축전지가 빠듯해요.',
    start: [127.2, 27.2],
    objectives: [[[128.6, 27.15], 'A'], [[129.9, 26.2], 'B'], [[128.4, 25.4], 'C']],
    target: [[130.3, 27.0], [130.3, 26.7], [130.0, 26.85]],
    enemies: [
      { name: '대항 함정 1', sensor: 2, route: [[128.9, 26.6], [129.4, 26.9], [129.6, 26.4], [129.1, 26.1]] },
      { name: '대항 함정 2', sensor: 1, route: [[129.0, 25.5], [129.6, 25.6], [129.3, 25.9]] },
      { name: '대항 함정 3', sensor: 2, route: [[127.9, 25.9], [128.3, 26.1], [128.0, 26.5]] },
    ],
  },
]

function build(spec) {
  const win = squareWindow(spec.center, spec.cellKm)
  const cells = sampleWindow({
    ...win, cols: COLS, rows: ROWS,
    centerOf: (c, r) => ({ u: (c + 0.5) / COLS, v: (r + 0.5) / ROWS }),
    radiusU: 0.42 / COLS, radiusV: 0.42 / ROWS,
  })
  const toCell = ([lon, lat]) => {
    let best = null
    for (const cell of cells) {
      if (cell.land) continue
      const d = ((cell.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2 + (cell.lat - lat) ** 2
      if (!best || d < best.d) best = { cell, d }
    }
    return { c: best.cell.c, r: best.cell.r }
  }
  const sea = seaById(spec.sea)
  return {
    id: spec.id, title: spec.title, rank: spec.rank, turns: spec.turns, brief: spec.brief,
    sea: { id: sea.id, name: sea.name, color: sea.color },
    real: { ...win, cellKm: spec.cellKm },
    start: toCell(spec.start),
    land: cells.filter((x) => x.land).map((x) => `${x.c},${x.r}`),
    seabed: Object.fromEntries(cells.filter((x) => !x.land).map((x) => [`${x.c},${x.r}`, x.depth])),
    islands: cells.filter((x) => x.island).map((x) => ({ c: x.c, r: x.r, name: x.island, tiny: x.tiny, unresolved: x.unresolved })),
    labels: FEATURES.filter((f) => f.lon > win.west && f.lon < win.east && f.lat < win.north && f.lat > win.south).map((f) => ({ name: f.name, kind: f.kind, lon: f.lon, lat: f.lat })),
    objectives: spec.objectives.map(([p, label]) => ({ ...toCell(p), label })),
    target: { route: spec.target.map(toCell) },
    enemies: spec.enemies.map((e, i) => ({ id: `e${i + 1}`, name: e.name, sensor: e.sensor, route: e.route.map(toCell) })),
  }
}

export const seaOpsMissions = SPECS.map(build)
