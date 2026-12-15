// 딥 다이브 코스. 깊이(depth)는 수면 0에서 아래로 커진다. 화면 단위이며 실제 수심이 아니다.
export const surfaceDepth = 0
export const viewDepth = 330

const pile = (x, bottom, width = 26) => ({ kind: 'pile', x, width, top: -40, bottom })
const hook = (x, bottom, bob, period) => ({ kind: 'hook', x, width: 54, top: -40, bottom, bob, period })
const net = (x, bottom, width = 70) => ({ kind: 'net', x, width, top: -10, bottom })
const keel = (x, width = 210) => ({ kind: 'keel', x, width, top: -30, bottom: 46 })
const rock = (x, top, width = 90) => ({ kind: 'rock', x, width, top, bottom: 999 })

export const jobs = [
  { id: 'basic', label: '기본설계', zone: '출항', goal: '선주 요구 부표를 모아 항만을 빠져나가요', delivery: '요구 부표 회수',
    lesson: '선주가 바라는 작전 해역과 잠항 시간을 정리해 잠수함의 크기와 동력을 정합니다.' },
  { id: 'detail', label: '상세설계', zone: '조타 회랑', goal: '어망과 암초 사이로 조타 성능을 확인해요', delivery: '선미 타 작업도 인계',
    lesson: '세일 수평타와 선미 타의 형식과 크기를 정하고 구동 장치 배치를 도면에 담습니다.' },
  { id: 'production', label: '생산설계', zone: '심도 시험', goal: '심도 링을 통과하며 압력선체를 시험해요', delivery: '압력선체 시험 통과',
    lesson: '원통 링 블록을 어떤 순서로 용접하고 탑재할지 정하고, 의장품을 먼저 넣을 자리를 계획합니다.' },
  { id: 'trial', label: '시운전', zone: '정숙 시험', goal: '탐지음을 피해 소음을 측정하고 보고해요', delivery: '정숙 시험 기록 제출',
    lesson: '잠항 상태에서 소음과 조종 성능을 계측해 설계 목표와 비교하고 보고합니다.' },
]

function trail(x, depth, count, spacing, dip = 0, value = 1) {
  return Array.from({ length: count }, (_, index) => ({
    x: x + spacing * index, depth: depth + Math.sin(index / Math.max(1, count - 1) * Math.PI) * dip, value,
  }))
}

function cap(x, depth, stage) {
  return { x, depth, stage }
}

const morning = {
  id: 'harbor', title: '첫 잠항 시운전', rank: '입문', length: 7200, speed: 250, target: 33,
  summary: '항만을 나와 네 가지 검증 구역을 지나요.',
  stops: [1500, 3250, 5150, 7200], tail: 'plus', thermo: [150, 196],
  seabed: [[-300, 170], [400, 185], [1000, 200], [1500, 240], [2200, 268], [3200, 280], [3600, 300], [5100, 310], [5600, 290], [7400, 300]],
  hazards: [
    pile(420, 62), pile(560, 74), hook(830, 96, 22, 2.6), pile(1120, 70), hook(1340, 82, 26, 2.2),
    net(1780, 118), rock(1980, 196), net(2240, 132), rock(2500, 182, 110), net(2760, 104), rock(3020, 200),
    rock(3700, 236), rock(4250, 220, 120), rock(4800, 244),
    keel(5450), keel(6150, 240), rock(6500, 240), keel(6850),
  ],
  rings: [
    { x: 3550, depth: 120 }, { x: 3950, depth: 170 }, { x: 4500, depth: 205 }, { x: 4980, depth: 150 },
  ],
  pings: [
    { x: 2600, period: 4.4, phase: 1.6, range: 420 },
    { x: 5700, period: 3.2, phase: .6, range: 520 }, { x: 6600, period: 3.0, phase: 1.9, range: 520 },
  ],
  buoys: [{ x: 300, depth: 32 }, { x: 700, depth: 40 }, { x: 990, depth: 26 }, { x: 1240, depth: 44 }],
  capsules: [
    cap(480, 120, 0), cap(900, 140, 0), cap(1360, 120, 0),
    cap(1650, 90, 1), cap(2400, 140, 1), cap(3100, 110, 1),
    cap(3800, 200, 2), cap(4350, 150, 2), cap(4850, 190, 2),
    cap(5500, 170, 3), cap(6250, 200, 3), cap(6950, 180, 3),
  ],
  bolts: [
    ...trail(200, 60, 5, 40, 20), ...trail(620, 100, 4, 40, -30), ...trail(950, 70, 5, 34, 25),
    ...trail(1560, 80, 6, 40, 60), ...trail(1880, 150, 5, 38, -40, 1), ...trail(2340, 80, 6, 30, 40),
    ...trail(2860, 160, 5, 35, -30), ...trail(3300, 90, 6, 42, 70),
    ...trail(3600, 140, 5, 60, 0, 2), ...trail(4100, 200, 6, 55, 0, 2), ...trail(4620, 180, 6, 50, -30),
    ...trail(5250, 220, 8, 45, 0), ...trail(5900, 120, 6, 40, 60), ...trail(6650, 230, 6, 45, -20, 2),
  ],
}

const night = {
  id: 'strait', title: '야간 해협 통과', rank: '도전', length: 8000, speed: 272, target: 37,
  summary: '좁은 해협, 촘촘한 탐지음과 X타 요구.',
  stops: [1500, 3500, 5600, 8000], tail: 'x', thermo: [128, 168],
  seabed: [[-300, 160], [600, 175], [1500, 210], [2000, 230], [2600, 205], [3200, 250], [3800, 290], [4500, 300], [5600, 280], [6300, 250], [7000, 270], [8200, 260]],
  hazards: [
    pile(380, 70), hook(600, 92, 26, 2.1), pile(820, 84), hook(1060, 100, 30, 1.9), pile(1300, 76),
    net(1700, 120), rock(1880, 150), net(2120, 128), rock(2350, 160, 100), net(2560, 110), rock(2800, 170), net(3050, 140), rock(3300, 190),
    rock(3900, 236), rock(4400, 220, 110), rock(4950, 230), rock(5350, 226),
    keel(5900), rock(6150, 200), keel(6500, 240), rock(6820, 210), keel(7200), keel(7650, 200),
  ],
  rings: [
    { x: 3750, depth: 110 }, { x: 4150, depth: 190 }, { x: 4700, depth: 140 }, { x: 5150, depth: 210 }, { x: 5450, depth: 160 },
  ],
  pings: [
    { x: 2200, period: 3.6, phase: 1.1, range: 440 }, { x: 4400, period: 4.2, phase: .5, range: 420 },
    { x: 6000, period: 2.8, phase: .4, range: 520 }, { x: 6900, period: 2.6, phase: 1.5, range: 520 }, { x: 7600, period: 2.9, phase: .9, range: 480 },
  ],
  buoys: [{ x: 250, depth: 38 }, { x: 710, depth: 30 }, { x: 940, depth: 48 }, { x: 1180, depth: 30 }],
  capsules: [
    cap(500, 140, 0), cap(930, 60, 0), cap(1380, 130, 0),
    cap(1820, 90, 1), cap(2680, 100, 1), cap(3200, 120, 1),
    cap(3850, 170, 2), cap(4600, 200, 2), cap(5250, 150, 2),
    cap(6100, 140, 3), cap(7000, 180, 3), cap(7750, 150, 3),
  ],
  bolts: [
    ...trail(200, 60, 4, 40, 20), ...trail(480, 110, 4, 32, -20), ...trail(900, 120, 4, 40, 0),
    ...trail(1580, 70, 5, 30, 40), ...trail(1960, 80, 4, 40, 20, 2), ...trail(2420, 70, 4, 36, 20, 2), ...trail(2880, 90, 5, 40, 30),
    ...trail(3600, 120, 6, 50, 60), ...trail(4250, 160, 6, 45, -30, 2), ...trail(5000, 150, 6, 50, 40),
    ...trail(5700, 210, 6, 40, 0), ...trail(6250, 110, 5, 40, 50, 2), ...trail(6950, 220, 6, 40, -20), ...trail(7400, 200, 6, 40, 0, 2),
  ],
}

export const courses = [morning, night]

export function seabedAt(course, x) {
  const points = course.seabed
  if (x <= points[0][0]) return points[0][1]
  for (let index = 1; index < points.length; index += 1) {
    const [x1, d1] = points[index]
    const [x0, d0] = points[index - 1]
    if (x <= x1) return d0 + (d1 - d0) * (x - x0) / (x1 - x0)
  }
  return points.at(-1)[1]
}
