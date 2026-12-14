const slipway = (start, end, height = 0) => ({ start, end, height })
const shortcut = (start, end, height) => ({ start, end, height, fast: true })
const crate = (x, width, height) => ({ x, width, height, bottom: 0, kind: 'crate' })
const cart = (x, swing, period) => ({ x, width: 52, height: 32, bottom: 0, swing, period, kind: 'cart' })
const load = (x, bottom, swing, period) => ({ x, width: 72, height: 35, bottom, swing, period, kind: 'load' })
const beam = (x) => ({ x, width: 58, height: 25, bottom: 25, kind: 'beam' })
const paper = (x, label, overhead = false) => ({
  x, label, width: 56, height: 28, bottom: overhead ? 28 : 7, kind: 'paper', overhead,
})

export const jobs = [
  { id: 'basic', label: '기본설계', goal: '선주 요구서를 전달하세요', cargo: '요구서', delivery: '요구서 인계', lesson: 'POR·POS·BS·계약서 같은 선주 요구 문건을 검토해 기능과 조건을 다음 설계의 기준으로 넘깁니다.' },
  { id: 'detail', label: '상세설계', goal: '요구 조건에 맞는 작업도를 넘기세요', cargo: '작업도', delivery: '작업도 인계', lesson: '장비 사양을 확인하고 배치와 결선을 도면에 반영합니다.' },
  { id: 'production', label: '생산설계', goal: '설비 블록을 조립대로 옮기세요', cargo: '설비 블록', delivery: '설비 블록 인계', lesson: '블록이 어떻게 만들어지고 이동하고 조립될지 작업 순서와 공간을 확인합니다.' },
  { id: 'trial', label: '시운전', goal: '작업등 반응을 확인해 보고하세요', cargo: '관찰 기록', delivery: '시운전 기록 제출', lesson: '시험에서 확인한 장비 반응을 설계에서 기대한 동작과 비교해 보고합니다.' },
]

function trail(x, y, count, spacing, rise = 0, value = 1) {
  return Array.from({ length: count }, (_, index) => ({
    x: x + spacing * index, y: y + Math.sin(index / Math.max(1, count - 1) * Math.PI) * rise, value,
  }))
}

const yard = {
  id: 'yard', title: '신입의 주간 순회', rank: '입문', length: 6900, speed: 267, target: 29.5,
  summary: '요구서에서 시운전 기록까지 네 부서를 달려요.',
  stops: [1465, 2905, 4820, 6900], voltage: 24, lampOn: true,
  ground: [[-240, 1040], [1168, 2645], [2805, 4170], [4325, 5640], [5840, 7200]],
  decks: [
    slipway(1520, 1712, 53), shortcut(1727, 2390, 102), shortcut(2410, 2580, 87),
    slipway(3200, 3360, 55), shortcut(3382, 3890, 101), slipway(3908, 4100, 74),
    slipway(5080, 5265, 51), shortcut(5288, 5510, 94),
  ],
  hazards: [
    paper(410, 'POR'), paper(660, 'POS', true), paper(865, 'BS'), paper(1350, '계약서', true),
    crate(1920, 54, 57), crate(2195, 46, 42), crate(2478, 57, 54),
    cart(3040, 61, 2.65), { ...load(3620, 52, 62, 3.2), lift: 23 }, crate(3975, 46, 40),
    crate(4600, 49, 44), cart(5000, 64, 2.55), crate(5490, 51, 55),
    crate(6115, 56, 44), crate(6430, 49, 57),
  ],
  bolts: [
    ...trail(180, 24, 4, 44), ...trail(365, 49, 5, 25, 43), ...trail(681, 56, 5, 31, 34),
    ...trail(995, 34, 6, 38, 82), ...trail(1260, 28, 3, 47), ...trail(1540, 83, 4, 37, 31),
    ...trail(1780, 135, 7, 87, 0, 2), ...trail(1840, 27, 3, 143),
    ...trail(2585, 53, 7, 43, 100), ...trail(2860, 29, 4, 39),
    ...trail(3210, 88, 4, 42, 40), ...trail(3440, 136, 6, 82, 0, 2), ...trail(3610, 56, 3, 53, 29),
    ...trail(4107, 42, 8, 43, 106), ...trail(4470, 30, 4, 43),
    ...trail(5110, 88, 4, 50, 42), ...trail(5310, 128, 3, 69, 0, 2), ...trail(5570, 49, 8, 44, 105),
    ...trail(6075, 50, 5, 35, 38), ...trail(6550, 26, 4, 41),
  ],
}

const quay = {
  id: 'quay', title: '저녁 시운전', rank: '도전', length: 7720, speed: 293, target: 30.2,
  summary: '다른 장비 조건과 시운전 결과를 맞춰요.',
  stops: [1480, 3405, 5215, 7720], voltage: 12, lampOn: false,
  ground: [[-240, 1120], [1295, 2795], [3010, 4200], [4430, 5830], [6055, 7940]],
  decks: [
    slipway(680, 895, 50), shortcut(921, 1104, 107), shortcut(1229, 1455, 101),
    slipway(1730, 1905, 58), shortcut(1932, 2405, 116), shortcut(2480, 2740, 94),
    slipway(3500, 3675, 54), shortcut(3702, 4150, 110), shortcut(4285, 4640, 93),
    slipway(5210, 5396, 62), shortcut(5425, 5732, 120), shortcut(5820, 6150, 105),
  ],
  hazards: [
    paper(397, 'POR', true), paper(671, 'POS'), beam(883), paper(1015, 'BS'), paper(1372, '계약서', true),
    crate(1520, 46, 48), cart(1847, 65, 2.33), crate(2230, 44, 46), crate(2605, 51, 57),
    cart(3260, 66, 2.25), crate(3555, 61, 58), { ...load(3920, 51, 49, 2.51), lift: 24 }, crate(4069, 44, 41),
    crate(4685, 52, 46), cart(4970, 68, 2.6), crate(5460, 54, 55), crate(5680, 52, 43),
    load(6245, 61, 37, 2.2), cart(6510, 76, 2.65), crate(6820, 54, 56), crate(7110, 57, 42),
  ],
  bolts: [
    ...trail(210, 31, 4, 50), ...trail(390, 53, 5, 36, 41), ...trail(700, 89, 4, 45, 38),
    ...trail(953, 141, 3, 56, 0, 2), ...trail(1092, 144, 6, 40, 53, 2), ...trail(1100, 49, 7, 38, 95),
    ...trail(1500, 53, 3, 38, 24), ...trail(1740, 95, 5, 48, 45), ...trail(2030, 151, 6, 71, 0, 2),
    ...trail(2700, 60, 8, 45, 111), ...trail(3080, 24, 5, 49), ...trail(3500, 92, 4, 53, 47),
    ...trail(3705, 148, 5, 82, 0, 2), ...trail(4101, 144, 8, 47, 67, 2), ...trail(4160, 47, 8, 45, 110),
    ...trail(4650, 51, 5, 39, 42), ...trail(5180, 81, 5, 49, 46), ...trail(5440, 153, 8, 74, 0, 2),
    ...trail(5770, 49, 8, 46, 113), ...trail(6350, 28, 5, 56), ...trail(6800, 59, 5, 43, 44),
    ...trail(7280, 28, 6, 45),
  ],
}

export const courses = [yard, quay].map((course) => ({
  ...course,
  surfaces: [...course.ground.map(([start, end]) => slipway(start, end)), ...course.decks],
  hazards: course.hazards.map((obstacle, index) => {
    if (obstacle.kind === 'beam' || obstacle.kind === 'paper') return obstacle
    const stage = course.stops.findIndex((end) => obstacle.x < end)
    if (stage === 1) return { ...obstacle, look: index % 2 ? 'reel' : 'spec', label: `${index % 3 ? course.voltage : 36 - course.voltage} V` }
    if (stage === 3) return { ...obstacle, look: index % 2 ? 'test' : 'cable', label: index % 2 ? '판독' : '' }
    return obstacle
  }),
}))
