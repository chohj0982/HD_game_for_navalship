export const chargeCapacity = 3
export const boardingTime = .58
export const boardingKick = .32
export const dashDuration = 5
export const dashPace = 1.42

export const ultimates = {
  ulsan: { id: 'guard', name: '호위 돌파', guard: 2, description: '내린 뒤 2초 안에 첫 충돌을 막아요.' },
  opv: { id: 'rescue', name: '구조 보급', restore: 24, description: '탑승할 때 체력을 최대 24%p 회복해요.' },
  frigate: { id: 'leap', name: '갑판 도약', jump: 1.22, description: '탑승 중 점프가 높아 공중 부품을 모으기 쉬워요.' },
  destroyer: { id: 'sprint', name: '함대 질주', pace: 1.58, description: '지상 대시가 빨라 기록을 줄이기 좋아요.' },
  hds1500: { id: 'phase', name: '잠항 회피', evade: 1.2, description: '탑승 직후 1.2초간 짧게 잠항하며, 회피할 때마다 부품 2개를 얻어요.' },
  hds3000: { id: 'dive', name: '잠항 가속', pace: 1.5, waterPace: 1.76, description: '잠항하며 달리고 물길에 들어가면 한 번 더 가속해요.' },
}

export const potionThemes = [
  { name: '기본설계', light: '#dbffb2', fill: '#87d954', shade: '#38724a', icon: 'brief' },
  { name: '상세설계', light: '#c1f2ff', fill: '#65c6f8', shade: '#365f9a', icon: 'blueprint' },
  { name: '생산설계', light: '#ffeaaa', fill: '#f4bc64', shade: '#925e40', icon: 'block' },
  { name: '시운전', light: '#eae0ff', fill: '#b7a4ee', shade: '#60569a', icon: 'gauge' },
]

export function potionHeight(potion, time) {
  return potion.y + Math.sin(time * 4.9 + potion.x / 51) * 4.5
}
