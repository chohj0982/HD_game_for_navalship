// 한반도 주변 실제 해저지형 작전(게임용). 공개 저해상도 수심(src/seafloor)을 13×9 육각 격자로 샘플링한다.
// 지형만 실제 바다를 단순화했고, 대항군·부표·사건은 모두 가상 훈련 설정이다.
import { SQRT3, key, neighbors } from './hex.js'
import { FEATURES, sampleWindow, seaById, waterConnected } from '../seafloor/korea-seas.js'

const COLS = 13
const ROWS = 9
const KM_PER_LAT = 111

/** center: [경도, 위도], spacing: 칸 중심 사이 거리(km). */
export function hexWindow(center, spacing) {
  const size = spacing / SQRT3 // 육각형 외접원 반지름(km)
  const widthKm = size * SQRT3 * (COLS + 0.5)
  const heightKm = size * 1.5 * (ROWS - 1) + size * 2
  const kmPerLon = KM_PER_LAT * Math.cos((center[1] * Math.PI) / 180)
  const west = center[0] - widthKm / 2 / kmPerLon
  const east = center[0] + widthKm / 2 / kmPerLon
  const north = center[1] + heightKm / 2 / KM_PER_LAT
  const south = center[1] - heightKm / 2 / KM_PER_LAT
  return { west, east, north, south, size, widthKm, heightKm }
}

function buildMap(spec) {
  const win = hexWindow(spec.center, spec.spacing)
  const centerOf = (c, r) => ({
    u: (win.size * SQRT3 * (c + 0.5 * (r & 1)) + (win.size * SQRT3) / 2) / win.widthKm,
    v: (win.size * 1.5 * r + win.size) / win.heightKm,
  })
  const cells = sampleWindow({ ...win, cols: COLS, rows: ROWS, centerOf, radiusU: (win.size * 0.85) / win.widthKm, radiusV: (win.size * 0.85) / win.heightKm })
  for (const k of spec.water ?? []) { const x = cells.find((cell) => key(cell) === k); if (x) { x.land = false; x.depth = Math.max(x.depth, 30) } }
  for (const k of spec.dry ?? []) { const x = cells.find((cell) => key(cell) === k); if (x) x.land = true }
  const toCell = ([lon, lat]) => {
    let best = null
    for (const cell of cells) {
      if (cell.land) continue
      const d = ((cell.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2 + (cell.lat - lat) ** 2
      if (!best || d < best.d) best = { cell, d }
    }
    return { c: best.cell.c, r: best.cell.r }
  }
  return { win, cells, toCell }
}

const SPECS = [
  {
    id: 'sea-yellow', sea: 1, kind: 'buoys', title: '서해 대륙붕 거점 훈련', rank: '실전 해역', rounds: 8,
    center: [125.35, 36.35], spacing: 20,
    brief: '평균 수심 수십 m의 얕은 황해. 연안 쪽 얕은 바다(수심 40m 미만)는 잠수함이 들어갈 수 없어요. 부표 A·B·C를 지키세요.',
    buoys: [[[125.2, 37.05], 'A'], [[125.55, 36.45], 'B'], [[125.3, 35.75], 'C']],
    spawns: [[124.1, 36.6], [124.15, 36.1], [124.1, 37.0], [124.2, 35.7]],
    red: [['rdd', [126.15, 36.9]], ['rff', [126.05, 35.9]], ['rpc', [126.2, 36.4]]],
  },
  {
    id: 'sea-south', sea: 3, kind: 'escort', title: '대한해협 호송 작전', rank: '실전 해역', rounds: 10,
    center: [128.15, 34.25], spacing: 25,
    brief: '섬이 많은 남해와 대한해협. 화물선 두 척을 서쪽 바다에서 동쪽 항구(★)까지 지키세요. 수심 100m 안팎이라 잠수함도 다닐 수 있어요.',
    port: [129.15, 35.0],
    convoy: [['화물선 1호', [126.55, 33.95]], ['화물선 2호', [126.6, 34.2]]],
    spawns: [[126.9, 34.0], [126.95, 33.75], [126.75, 33.75], [127.15, 33.85]],
    red: [['rff', [129.6, 34.0]], ['rff', [128.9, 33.4]], ['rss', [128.5, 34.15]]],
  },
  {
    id: 'sea-east', sea: 4, kind: 'hunt', title: '울릉분지 그림자 사냥', rank: '실전 해역', rounds: 10,
    center: [130.75, 37.4], spacing: 22,
    brief: '연안에서 곧바로 2,000m 넘게 깊어지는 동해. 깊은 바다(200m 이상)의 잠수함은 정숙 +1로 더 숨어요. 숨은 대항군 잠수함 두 척과 초계함을 찾아 무력화하세요.',
    spawns: [[129.75, 37.75], [129.7, 37.35], [129.8, 37.0], [129.75, 38.05]],
    red: [['rss', [131.2, 37.9]], ['rss', [131.6, 37.0]], ['rpc', [131.9, 38.1]]],
    events: [
      { round: 1, type: 'radio', who: 'yoon', text: '윤 팀장: 동해는 깊고 차가워요. 깊은 칸의 잠수함은 소나 탐지 거리가 1칸 더 줄어요.' },
      { round: 3, type: 'reveal', who: 'ctrl', text: '관제: 해상초계기가 울릉도 근처에서 잠수함 한 척을 잠깐 잡았습니다!' },
    ],
  },
  {
    id: 'sea-ecs', sea: 2, kind: 'rescue', title: '이어도 해역 폭풍 구조', rank: '실전 해역', rounds: 8,
    center: [125.75, 32.75], spacing: 22,
    brief: '제주 남쪽 동중국해 대륙붕. 태풍 속 조난 신호 세 곳에 붙어 턴을 마치면 구조 완료. 3턴부터 폭풍으로 레이더가 약해져요.',
    rescue: [[[125.18, 32.12], '1'], [[126.45, 33.05], '2'], [[124.55, 33.2], '3']],
    spawns: [[126.6, 32.3], [126.95, 32.45], [126.3, 32.15], [126.95, 32.1]],
    red: [['rff', [124.3, 32.1]], ['rpc', [124.3, 33.4]], ['rss', [125.2, 31.95]]],
    events: [
      { round: 1, type: 'radio', who: 'ctrl', text: '관제: 이어도 해역에 태풍 전선이 접근 중. 조난 신호 세 건, 가장 가까운 함대가 구조를 맡는다.' },
      { round: 3, type: 'storm', amount: 2, until: 6, who: 'xo', text: '태풍권 진입. 3턴간 모든 함의 레이더 -2!' },
      { round: 6, type: 'radio', who: 'xo', text: '바람이 잦아들었습니다. 레이더 정상화.' },
    ],
  },
  {
    id: 'sea-pacific', sea: 5, kind: 'buoys', title: '류큐 해구 원양 결전', rank: '실전 해역', rounds: 10,
    center: [128.45, 26.6], spacing: 30,
    brief: '섬 사슬 바깥은 수천 m 해구가 이어지는 태평양. 어디나 깊어 잠수함이 숨기 좋아요. 넓은 바다에서 부표 세 곳을 지키세요.',
    buoys: [[[128.4, 27.45], 'A'], [[128.6, 26.6], 'B'], [[128.5, 25.75], 'C']],
    spawns: [[126.55, 26.9], [126.6, 26.3], [126.55, 27.4], [126.65, 25.8]],
    red: [['rdd', [130.2, 26.9]], ['rff', [130.1, 27.6]], ['rss', [129.6, 26.4]]],
    events: [
      { round: 1, type: 'radio', who: 'xo', text: '부함장: 수심 5,000m 넘는 원양입니다. 대항군 잠수함도 깊은 곳에선 잘 안 보입니다.' },
      { round: 4, type: 'reinforce', side: 'red', type2: 'rss', at: [129.9, 25.5], who: 'xo', text: '부함장: 남동쪽 해구 쪽에서 잠수함 소음! 증원으로 보입니다.' },
    ],
  },
]

function makeMission(spec) {
  const { cells, toCell, win } = buildMap(spec)
  const land = cells.filter((cell) => cell.land).map(key)
  const depth = Object.fromEntries(cells.filter((cell) => !cell.land).map((cell) => [key(cell), cell.depth]))
  const islands = cells.filter((cell) => cell.island).map((cell) => ({ c: cell.c, r: cell.r, name: cell.island, tiny: cell.tiny, unresolved: cell.unresolved }))
  const labels = FEATURES.filter((f) => f.lon > win.west && f.lon < win.east && f.lat < win.north && f.lat > win.south).map((f) => ({ name: f.name, kind: f.kind, at: toCell([f.lon, f.lat]), lon: f.lon, lat: f.lat }))
  const sea = seaById(spec.sea)
  const m = {
    id: spec.id, title: spec.title, rank: spec.rank, rounds: spec.rounds, cols: COLS, rows: ROWS,
    brief: spec.brief, land, depth, islands, labels, sea: { id: sea.id, name: sea.name, color: sea.color },
    real: { west: win.west, east: win.east, north: win.north, south: win.south, spacing: spec.spacing },
    buoys: (spec.buoys ?? []).map(([p, label]) => ({ ...toCell(p), label })),
    spawns: spec.spawns.map(toCell),
    red: spec.red.map(([type, p]) => ({ type, at: toCell(p) })),
  }
  if (spec.port) m.port = toCell(spec.port)
  if (spec.convoy) m.convoy = spec.convoy.map(([name, p]) => ({ name, at: toCell(p) }))
  if (spec.rescue) m.rescue = spec.rescue.map(([p, label]) => ({ ...toCell(p), label }))
  if (spec.events) m.events = spec.events.map((ev) => (Array.isArray(ev.at) ? { ...ev, at: toCell(ev.at) } : ev))
  return m
}

export const SEA_MISSIONS = SPECS.map(makeMission)

/** 지도 검사(테스트·개발용): 바다가 하나로 이어지는지. */
export const seaMapConnected = (m) => waterConnected(
  Array.from({ length: m.rows * m.cols }, (_, i) => ({ c: i % m.cols, r: Math.floor(i / m.cols), land: m.land.includes(`${i % m.cols},${Math.floor(i / m.cols)}`) })),
  neighbors,
)
