import { ultimates } from './ultimates.js'

export const planWidth = 560
export const planHeight = 250

export const assemblyAreas = [
  { id: 'hull', name: '선체', stations: [
    { id: 'shell', label: '선수 쪽 외곽', x: 132, y: 167 },
    { id: 'bulkheads', label: '선체 내부', x: 288, y: 187 },
    { id: 'drive', label: '선미 아래', x: 454, y: 212 },
  ] },
  { id: 'deck', name: '갑판', stations: [
    { id: 'bridge', label: '앞쪽 상부', x: 190, y: 109 },
    { id: 'exhaust', label: '가운데 상부', x: 313, y: 126 },
    { id: 'aft', label: '뒤쪽 작업 갑판', x: 442, y: 146 },
  ] },
  { id: 'navigation', name: '항해', stations: [
    { id: 'radar', label: '마스트 상단', x: 266, y: 48 },
    { id: 'radio', label: '뒤쪽 안테나대', x: 420, y: 69 },
    { id: 'lights', label: '함교 옆', x: 134, y: 94 },
  ] },
]

const modules = {
  shell: { name: '선체 골격', role: '배의 외곽 형태를 잡고, 나머지 구조와 설비를 받쳐요.', clue: '선수에서 시작해 배의 바깥 형태를 만드는 자리예요.' },
  bulkheads: { name: '수밀 격벽', role: '선체를 여러 칸으로 나눠 물이 다른 구역으로 퍼지는 것을 줄여요.', clue: '배 안에서 구역과 구역 사이를 나누는 자리예요.' },
  drive: { name: '추진기', role: '물을 뒤로 밀어 배를 앞으로 움직이게 해요.', clue: '배의 뒤쪽에서 물에 잠기는 자리를 찾으세요.' },
  bridge: { name: '함교', role: '전방을 살피고 항해와 조종을 지휘하는 공간이에요.', clue: '앞쪽을 내다볼 수 있는 높은 자리를 찾으세요.' },
  exhaust: { name: '배기구', role: '동력 장치에서 나온 배기가스를 배 밖으로 내보내요.', clue: '가운데에 있고 위쪽이 트인 자리에 달아요.' },
  radar: { name: '항해 레이더', role: '주변 선박과 장애물을 찾아 항해를 도와요.', clue: '주변을 넓게 볼 수 있도록 마스트 위에 올려요.' },
  radio: { name: '통신 안테나', role: '다른 배나 육상과 항해 정보를 주고받아요.', clue: '배 뒤쪽에 따로 솟은 안테나 받침을 찾으세요.' },
  lights: { name: '항해등', role: '다른 배가 어두울 때 우리 배의 방향을 알아보게 해요.', clue: '배의 옆에서 불빛이 보이는 함교 측면을 찾으세요.' },
}

const submarineAreas = [
  { id: 'hull', name: '선체', stations: [
    { id: 'shell', label: '선수 외피', x: 128, y: 166 },
    { id: 'bulkheads', label: '선체 내부', x: 287, y: 176 },
    { id: 'drive', label: '선미 추진부', x: 471, y: 167 },
  ] },
  { id: 'deck', name: '상부', stations: [
    { id: 'bridge', label: '상부탑', x: 239, y: 116 },
    { id: 'exhaust', label: '흡기 마스트대', x: 318, y: 79 },
    { id: 'aft', label: '선미 조종부', x: 437, y: 126 },
  ] },
  { id: 'navigation', name: '항해', stations: [
    { id: 'radar', label: '선수 감지부', x: 125, y: 143 },
    { id: 'radio', label: '통신대', x: 327, y: 92 },
    { id: 'lights', label: '관측대', x: 225, y: 81 },
  ] },
]

const submarineModules = {
  ...modules,
  shell: { name: '압력선체', role: '물속에서 사람과 장비가 있는 내부 공간을 보호해요.', clue: '선수에서 선미까지 이어지는 바깥 골격입니다.' },
  drive: { name: '수중 추진기', role: '물을 뒤로 밀어 잠수함을 움직여요.', clue: '선미의 추진부를 확인하세요.' },
  bridge: { name: '상부탑', role: '선체 윗부분에서 관측과 통신에 쓰이는 마스트를 받쳐요.', clue: '선체 위쪽으로 솟은 부분입니다.' },
  exhaust: { name: '흡기 마스트', role: '수면 위 공기가 들어오는 통로예요.', clue: '상부탑에서 공기 통로가 올라가는 자리예요.' },
  aft: { name: '조종타', role: '물속에서 잠수함이 움직이는 방향을 바꿔요.', clue: '선미에서 물의 흐름에 닿는 자리입니다.' },
  radar: { name: '항해 소나', role: '소리를 이용해 주변 수중 환경을 파악해요.', clue: '선수 쪽 감지부에 배치하세요.' },
  radio: { name: '통신 마스트', role: '통신에 쓰는 신호를 주고받아요.', clue: '뒤쪽 마스트대에 달아요.' },
  lights: { name: '관측 마스트', role: '수면 위 주변을 살필 때 쓰는 장치예요.', clue: '앞쪽 마스트대에 달아요.' },
}

export const starterShip = {
  id: 'ulsan', name: '울산함', tint: '#a3efad', hullColor: '#497984',
  ultimate: ultimates.ulsan,
  parts: assemblyAreas.flatMap((area) => area.stations.map(({ id }) => ({ id, ...modules[id] }))),
}

export const shipPlans = [
  {
    id: 'opv', name: '원해경비함', designation: 'OPV', tint: '#81e4d1', hullColor: '#42767e',
    summary: '먼바다를 순찰하고 구조 활동을 지원하는 함정이에요.',
    aft: { name: '구조정 운용대', role: '작은 구조정을 안전하게 내리고 다시 올리는 작업 공간이에요.', clue: '구조정을 물 가까이 내릴 수 있는 뒤쪽 갑판으로 가요.' },
    costs: [32, 46, 54, 58, 51, 65, 55, 60, 59],
  },
  {
    id: 'frigate', name: '호위함', designation: '', tint: '#8abfff', hullColor: '#4c6890',
    summary: '다른 함정과 함께 움직이며 호위 임무를 수행하는 함정이에요.',
    aft: { name: '헬기 비행갑판', role: '헬기가 함정에서 이륙하고 착함하는 공간이에요.', clue: '헬기가 접근할 수 있는 뒤쪽의 넓고 평평한 자리를 찾으세요.' },
    costs: [38, 52, 64, 67, 58, 75, 63, 68, 75],
  },
  {
    id: 'destroyer', name: '구축함', designation: '', tint: '#ffd08a', hullColor: '#59677f',
    summary: '넓은 해역에서 함대와 함께 여러 임무를 수행하는 함정이에요.',
    aft: { name: '헬기 격납고', role: '헬기를 날씨와 해풍으로부터 보호하고 점검하는 공간이에요.', clue: '뒤쪽 비행갑판과 이어지는 실내 작업 자리를 찾으세요.' },
    costs: [50, 65, 78, 86, 77, 96, 83, 87, 98],
  },
  {
    id: 'hds1500', name: 'HDS-1500', designation: '잠수함', submarine: true, tint: '#b69bff', hullColor: '#4e5d8e',
    summary: '잠수함의 선체, 상부탑, 항해 장비를 조립해요.',
    costs: [44, 57, 62, 63, 42, 63, 78, 61, 70],
  },
  {
    id: 'hds3000', name: 'HDS-3000', designation: '잠수함', submarine: true, tint: '#71d8ff', hullColor: '#3e657d',
    summary: '긴 선체와 상부 마스트를 갖춘 게임용 잠수함 모형이에요.',
    costs: [54, 73, 80, 74, 63, 72, 96, 80, 98],
  },
].map(({ costs, aft, ...ship }) => {
  const areas = ship.submarine ? submarineAreas : assemblyAreas
  const parts = areas.flatMap((area) => area.stations.map(({ id }) => ({
    id, area: area.id, ...(ship.submarine ? submarineModules[id] : id === 'aft' ? aft : modules[id]),
  }))).map((part, index) => ({ ...part, cost: costs[index] / 2 }))
  return { ...ship, areas, parts, ultimate: ultimates[ship.id], total: parts.reduce((sum, part) => sum + part.cost, 0) }
})

export function findShip(id) {
  return shipPlans.find((ship) => ship.id === id) ?? shipPlans[0]
}

export function restoreFleet(saved, previousLevel = 0) {
  return Object.fromEntries(shipPlans.map((ship) => {
    const oldParts = ship.id === 'frigate' ? ['shell', 'bridge', 'lights'].slice(0, previousLevel) : []
    const installed = Array.isArray(saved?.[ship.id]) ? saved[ship.id] : oldParts
    return [ship.id, ship.parts.filter((part) => installed.includes(part.id)).map((part) => part.id)]
  }))
}

export function collectedShips(fleet) {
  return readyShips(fleet).length - 1
}

export function readyShips(fleet) {
  return [starterShip, ...shipPlans.filter((ship) => ship.parts.every(({ id }) => fleet[ship.id]?.includes(id)))]
}

export function equippedShip(fleet, id) {
  return readyShips(fleet).find((ship) => ship.id === id) ?? starterShip
}

export function equipShip(save, id) {
  const ship = equippedShip(save.fleet, id)
  if (ship.id !== id) return false
  save.equippedShip = id
  return true
}

export function installPart(save, shipId, partId, stationId) {
  const ship = shipPlans.find((candidate) => candidate.id === shipId)
  const part = ship?.parts.find((candidate) => candidate.id === partId)
  if (!part || part.id !== stationId || save.bolts < part.cost) return false
  const installed = save.fleet[ship.id]
  if (installed.includes(part.id) || part.id !== 'shell' && !installed.includes('shell')) return false
  save.fleet[ship.id] = [...installed, part.id]
  save.bolts -= part.cost
  return true
}
