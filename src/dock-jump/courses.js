const slipway = (start, end, height = 0) => ({ start, end, height })
const shortcut = (start, end, height) => ({ start, end, height, fast: true })
const crate = (x, width, height) => ({ x, width, height, bottom: 0, kind: 'crate' })
const cart = (x, swing, period) => ({ x, width: 52, height: 32, bottom: 0, swing, period, kind: 'cart' })
const load = (x, bottom, swing, period) => ({ x, width: 72, height: 35, bottom, swing, period, kind: 'load' })

function trail(x, y, count, spacing, rise = 0, value = 1) {
  return Array.from({ length: count }, (_, index) => ({
    x: x + spacing * index, y: y + Math.sin(index / Math.max(1, count - 1) * Math.PI) * rise, value,
  }))
}

const yard = {
  id: 'yard', title: '블록 야적장', rank: '입문', length: 6900, speed: 267, target: 25.5,
  summary: '적재함과 부두 틈을 넘어 갠트리 통로를 달려요.',
  zones: [[0, '자재 반입로'], [1450, '블록 야적장'], [3030, '갠트리 통로'], [4920, '출하 안벽']],
  ground: [[-240, 1040], [1168, 2645], [2805, 4170], [4355, 5640], [5840, 7200]],
  decks: [
    slipway(1520, 1712, 53), shortcut(1727, 2390, 102), shortcut(2410, 2580, 87),
    slipway(3200, 3360, 55), shortcut(3382, 3890, 101), slipway(3908, 4100, 74),
    slipway(5080, 5265, 51), shortcut(5288, 5510, 94),
  ],
  hazards: [
    crate(425, 42, 32), crate(752, 46, 49), crate(1380, 44, 33),
    crate(1920, 54, 57), crate(2195, 46, 42), crate(2478, 57, 54),
    cart(3040, 61, 2.65), crate(3600, 49, 52), crate(3975, 46, 40),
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
  id: 'quay', title: '저녁 의장 부두', rank: '도전', length: 7720, speed: 293, target: 26.1,
  summary: '움직이는 운반차와 높은 연결 통로 사이로 지름길을 노려요.',
  zones: [[0, '의장 창고'], [1570, '연결 데크'], [3460, '도크 수문'], [5380, '등대 안벽']],
  ground: [[-240, 1120], [1295, 2795], [3010, 4200], [4430, 5830], [6055, 7940]],
  decks: [
    slipway(680, 895, 50), shortcut(921, 1104, 107), shortcut(1229, 1455, 101),
    slipway(1730, 1905, 58), shortcut(1932, 2405, 116), shortcut(2480, 2740, 94),
    slipway(3500, 3675, 54), shortcut(3702, 4150, 110), shortcut(4285, 4640, 93),
    slipway(5210, 5396, 62), shortcut(5425, 5732, 120), shortcut(5820, 6150, 105),
  ],
  hazards: [
    cart(431, 48, 2.13), crate(736, 55, 46), crate(985, 45, 54),
    crate(1520, 46, 48), cart(1847, 65, 2.33), load(2230, 72, 43, 2.62), crate(2605, 51, 57),
    cart(3260, 66, 2.25), crate(3555, 61, 58), load(3920, 65, 49, 2.51), crate(4069, 44, 41),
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
}))

export const shipParts = [
  { name: '선체', cost: 22 },
  { name: '조타실', cost: 56 },
  { name: '항해등', cost: 82 },
]
