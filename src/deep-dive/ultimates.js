// 차징 궁극기: 공동개발자 도크 점프의 '포션 3개 → 궁극기' 흐름을 잠수함 전술 기동으로 옮겼다.
// 효과는 게임용 가정이며, 이름은 잠수함 일반 개념(정숙 항주·AIP·스텔스)에서 가져왔다.
export const chargeCapacity = 3
export const ultimateDuration = 5

export const ultimates = {
  m1800: { name: '무음 잠항', silent: true, evadeBonus: 2, pace: 1.1, icon: '≋',
    description: '5초간 소음이 거의 사라져 탐지음을 모두 피하고, 피할 때마다 부품 +2개.' },
  k3000: { name: 'AIP 순항', pace: 1.35, noDrain: true, restore: 15, icon: '⚡',
    description: '공기 없이 도는 동력으로 5초간 축전지를 쓰지 않고 빠르게 달리며, 축전지 +15.' },
  n: { name: '고속 돌파', pace: 1.6, guard: true, icon: '➤',
    description: '5초간 가장 빠르게 달리고, 장애물을 아슬아슬하게 스쳐도 피해가 없어요(스칠 때마다 부품 +1).' },
  x: { name: '스텔스 돌파', pace: 1.3, silent: true, guard: true, evadeBonus: 1, icon: '◆',
    description: '5초간 각진 선체와 펌프제트로 소나와 장애물을 모두 흘려보내요.' },
}

// 설계 캡슐: 구간마다 그 단계의 상징을 담은 캡슐 3개. 3개를 모으면 궁극기가 차요.
export const capsuleThemes = [
  { name: '요구서 캡슐', glow: '#9df0c0', core: '#3fae7a', mark: '요' },
  { name: '도면 캡슐', glow: '#9fdcff', core: '#3e8fd0', mark: '도' },
  { name: '링 블록 캡슐', glow: '#ffe0a0', core: '#d9963c', mark: '링' },
  { name: '계측 캡슐', glow: '#e3d4ff', core: '#8f74e0', mark: '계' },
]

export function ultimateFor(sub) {
  return ultimates[sub?.id] ?? ultimates.k3000
}

/** 출렁이는 캡슐 깊이 */
export function capsuleDepth(capsule, time) {
  return capsule.depth + Math.sin(time * 3.6 + capsule.x / 60) * 6
}
