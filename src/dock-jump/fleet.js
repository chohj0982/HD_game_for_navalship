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
].map(({ costs, aft, ...ship }) => {
  const parts = assemblyAreas.flatMap((area) => area.stations.map(({ id }) => ({
    id, area: area.id, ...(id === 'aft' ? aft : modules[id]),
  }))).map((part, index) => ({ ...part, cost: costs[index] }))
  return { ...ship, parts, total: costs.reduce((sum, cost) => sum + cost, 0) }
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
  return shipPlans.filter((ship) => fleet[ship.id].length === ship.parts.length).length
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
