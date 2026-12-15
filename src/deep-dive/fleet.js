// 나의 잠수함 디자인: 가상 함급 4척 × 모듈 9개.
// 함명은 모두 가상이다. 대형 두 척은 src/submarine/classes.js의 공개 수준 함형을 그대로 쓰고,
// 중형 HDS-1800급은 게임용 가정(길이 65m·지름 6.3m, 수직발사관 없음)이다.
import { SUB_CLASSES } from '../submarine/classes.js'

export const planWidth = 640
export const planHeight = 230

const medium = {
  ...SUB_CLASSES.k3000,
  id: 'm1800',
  name: '중형 HDS-1800급',
  short: 'HDS-1800급',
  tagline: '연안 작전용 중형 잠수함(가상, 제원은 게임 가정)',
  length: 65,
  beam: 6.3,
  vls: 0,
  tubes: 8,
  tail: 'x',
  fixedFin: false,
  bowPlanes: true,
  hull: { ...SUB_CLASSES.k3000.hull, bow: 0.085, stern: 0.29, casing: 0.07, casingWidth: 0.2 },
  sail: { at: 0.27, chord: 0.17, height: 0.62, thick: 0.27, fillet: false, planes: false },
  compartments: [
    ['무장·소나', 0.0, 0.2, '#5fb3ff'],
    ['지휘·거주', 0.2, 0.42, '#7ee0c3'],
    ['배터리·AIP', 0.42, 0.68, '#ff8a65'],
    ['추진·조타', 0.68, 1.0, '#c59bff'],
  ],
}

export const hullClasses = { m1800: medium, k3000: SUB_CLASSES.k3000, n: SUB_CLASSES.n, x: SUB_CLASSES.x }

// 모듈 자리(s: 선수에서 잰 길이 비율, h: 축 기준 높이 비율(지름 단위, 위가 +)).
export const assemblyAreas = [
  { id: 'hull', name: '선체', stations: [
    { id: 'pressure', label: '선체 가운데', s: 0.46, h: 0 },
    { id: 'battery', label: '선체 아래쪽 구획', s: 0.58, h: -0.28 },
    { id: 'propulsor', label: '선미 끝', s: 0.995, h: 0 },
  ] },
  { id: 'sail', name: '세일', stations: [
    { id: 'sail', label: '선체 위 앞쪽', s: 0.33, h: 0.78 },
    { id: 'planes', label: '세일 옆면', s: 0.3, h: 0.95 },
    { id: 'mast', label: '세일 꼭대기', s: 0.31, h: 1.35 },
  ] },
  { id: 'systems', name: '체계', stations: [
    { id: 'sonar', label: '선수 끝', s: 0.02, h: -0.05 },
    { id: 'tiles', label: '선체 바깥 면', s: 0.18, h: 0.38 },
    { id: 'rudder', label: '선미 날개', s: 0.9, h: 0.55 },
  ] },
]

// stat: 작전 시뮬레이터에 더해지는 능력치. quiet 정숙, sonar 청음 거리, battery 축전지, agility 기동
const modules = {
  pressure: { name: '압력선체', role: '깊은 바다의 수압을 견디는 원통형 몸통이에요. 다른 모든 장비가 이 안에 들어가요.', clue: '잠수함의 가장 큰 몸통, 한가운데부터 채워요.', stat: { depth: 1 } },
  battery: { name: '축전지 구획', role: '물속에서 전기로 조용히 움직이게 해 주는 큰 배터리 묶음이에요.', clue: '무거운 장비는 선체 아래쪽에 두어 무게중심을 낮춰요.', stat: { battery: 20 } },
  propulsor: { name: '추진기', role: '천천히 크게 도는 날개로 물을 밀어요. 날개 모양이 조용함을 좌우해요.', clue: '배를 앞으로 미는 장치는 맨 뒤 끝에 달아요.', stat: { quiet: 1 } },
  sail: { name: '세일', role: '선체 위로 솟은 구조물이에요. 수면 가까이에서 마스트를 받치고 함교 역할을 해요.', clue: '선체 위, 앞쪽 3분의 1 지점에 솟아 있어요.', stat: {} },
  planes: { name: '세일 수평타', role: '세일 양옆의 작은 날개로, 깊이를 조금씩 정밀하게 바꿔요.', clue: '세일 옆면 가운데 높이를 찾으세요.', stat: { agility: 1 } },
  mast: { name: '잠망경·통신 마스트', role: '물속에서 수면 위로 살짝 올려 바깥을 보고 통신해요.', clue: '수면 위로 가장 먼저 나가는 세일 꼭대기예요.', stat: { periscope: 1 } },
  sonar: { name: '선수 소나', role: '물속 소리를 들어 주변 함정을 찾아요. 잠수함의 귀예요.', clue: '앞으로 가는 소리를 가장 먼저 듣는 선수 끝이에요.', stat: { sonar: 1 } },
  tiles: { name: '흡음 타일', role: '선체 겉면을 덮어 상대 소나의 소리를 흡수하고 내 소음을 줄여요.', clue: '선체 바깥 면 전체를 덮는 마감이에요.', stat: { quiet: 1 } },
  rudder: { name: '선미 타', role: '방향과 깊이를 바꾸는 꼬리 날개예요. 十자형과 X형 중에서 골라요.', clue: '추진기 바로 앞, 선미의 날개 자리예요.', stat: {} },
}

const plans = [
  {
    id: 'm1800', tint: '#7fe7d3',
    summary: '연안에서 조용히 움직이는 작은 잠수함(가상)이에요. 몸집이 작아 숨기 쉬워요.',
    base: { quiet: 3, sonar: 2, battery: 80, agility: 3 },
    skill: '정숙 항주', strength: '정숙 항주 때 소음이 가장 작아요. 몸이 가벼워 빨리 떠올라요.', tradeoff: '평소 속력이 조금 느려요.',
    tuning: { quietNoise: .36, pace: .97, rise: 1.1 },
    costs: [34, 44, 40, 36, 30, 34, 38, 42, 36],
  },
  {
    id: 'k3000', tint: '#8abfff',
    summary: '먼바다까지 나가는 3,000톤급 공개 개요를 따른 가상 잠수함이에요.',
    base: { quiet: 2, sonar: 3, battery: 100, agility: 2 },
    skill: '균형 잡힌 함', strength: '속력·정숙·축전지가 고르게 좋아요.', tradeoff: '특별히 뛰어난 점은 없어요.',
    tuning: {},
    costs: [46, 58, 52, 44, 40, 46, 52, 56, 48],
  },
  {
    id: 'n', tint: '#ffd08a',
    summary: '차세대 동력 구획을 가정한 대형 개념 잠수함이에요. 오래 잠항해요.',
    base: { quiet: 2, sonar: 4, battery: 130, agility: 2 },
    skill: '장시간 잠항', strength: '축전지가 오래가고 속력이 빨라요.', tradeoff: '몸이 무거워 천천히 떠올라요.',
    tuning: { drain: .72, pace: 1.04, rise: .88 },
    costs: [60, 74, 66, 56, 50, 58, 66, 72, 62],
  },
  {
    id: 'x', tint: '#c9a8ff',
    summary: '미래 개념 그림을 따른 첨단 잠수함(가상)이에요. 각진 선체와 펌프제트로 소리를 줄였어요.',
    base: { quiet: 3, sonar: 4, battery: 110, agility: 2 },
    skill: '스텔스 선체', strength: '정숙 항주 소음이 작고 귀가 밝아요.', tradeoff: '부품이 가장 비싸요.',
    tuning: { quietNoise: .4, pace: 1.02, rise: .95 },
    costs: [66, 80, 72, 60, 56, 62, 70, 78, 68],
    // 3D 함형(classes.js x)에 맞춰 수평타는 선수(bowPlanes), 추진기는 펌프제트다(개념 형상 가정).
    spots: {
      sail: { h: .62 },
      planes: { s: .2, h: .3, label: '선수 양옆' },
      mast: { h: .95 },
    },
    partText: {
      planes: { name: '선수 수평타', role: '세일 대신 선수 양옆에 다는 날개로, 깊이를 정밀하게 바꿔요.', clue: '이 함은 세일이 낮아요. 선수 양옆을 찾으세요.' },
      propulsor: { name: '펌프제트', role: '덮개(덕트) 안에서 날개가 돌아 물을 밀어요. 날개 끝 소음이 줄어 더 조용해요.', clue: '배를 앞으로 미는 장치는 맨 뒤 끝에 달아요.' },
    },
  },
]

/** 함마다 다른 모듈 자리(높이·이름)를 반영한 장착 위치. */
export function spotFor(sub, spot) {
  return { ...spot, ...(sub.spots?.[spot.id] ?? {}) }
}

export const subPlans = plans.map((plan) => {
  const cls = hullClasses[plan.id]
  const parts = assemblyAreas.flatMap((area) => area.stations.map(({ id }) => ({ id, area: area.id, ...modules[id] })))
    .map((part, index) => ({ ...part, ...(plan.partText?.[part.id] ?? {}), cost: plan.costs[index] }))
  return { ...plan, cls, name: cls.name, short: cls.short, parts, total: plan.costs.reduce((a, b) => a + b, 0) }
})

export function findSub(id) {
  return subPlans.find((sub) => sub.id === id) ?? subPlans[0]
}

export function restoreFleet(saved) {
  return Object.fromEntries(subPlans.map((sub) => {
    const installed = Array.isArray(saved?.[sub.id]) ? saved[sub.id] : []
    return [sub.id, sub.parts.filter((part) => installed.includes(part.id)).map((part) => part.id)]
  }))
}

export function collectedSubs(fleet) {
  return subPlans.filter((sub) => fleet[sub.id].length === sub.parts.length).length
}

export function installPart(save, subId, partId, stationId) {
  const sub = subPlans.find((candidate) => candidate.id === subId)
  const part = sub?.parts.find((candidate) => candidate.id === partId)
  if (!part || part.id !== stationId || save.bolts < part.cost) return false
  const installed = save.fleet[sub.id]
  if (installed.includes(part.id) || part.id !== 'pressure' && !installed.includes('pressure')) return false
  save.fleet[sub.id] = [...installed, part.id]
  save.bolts -= part.cost
  return true
}

/** 장착한 모듈과 선미 타 형식으로 작전 능력치를 계산한다. X타는 기동 +1, 十자타는 정숙 +1(게임 가정). */
export function subStats(sub, installed, tail = sub.cls.tail) {
  const stats = { quiet: sub.base.quiet, sonar: sub.base.sonar, battery: sub.base.battery, agility: sub.base.agility, periscope: 0, depth: 0 }
  for (const id of installed) {
    const part = sub.parts.find((candidate) => candidate.id === id)
    for (const [key, value] of Object.entries(part?.stat ?? {})) stats[key] += value
  }
  if (installed.includes('rudder')) {
    if (tail === 'x') stats.agility += 1
    else stats.quiet += 1
  }
  stats.move = Math.min(3, 1 + Math.floor(stats.agility / 2))
  return stats
}
