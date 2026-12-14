export const chargeCapacity = 3

export const ultimates = {
  ulsan: { id: 'guard', name: '호위 방패', duration: 4, description: '4초 안에 첫 장애물 충돌을 한 번 막아요.' },
  opv: { id: 'rescue', name: '구조 보급', duration: 1, restore: 24, description: '달리면서 체력을 최대 24%p 회복해요.' },
  frigate: { id: 'leap', name: '갑판 도약', duration: 1, impulse: 690, description: '크게 도약하고 공중 점프 기회를 한 번 얻어요.' },
  destroyer: { id: 'sprint', name: '함대 질주', duration: 3.4, pace: 1.26, description: '3.4초 동안 달리기 속도가 26% 빨라져요.' },
  hds1500: { id: 'phase', name: '잠항 회피', duration: 2.4, description: '2.4초 동안 장애물과 충돌하지 않아요.' },
  hds3000: { id: 'dive', name: '잠항 가속', duration: 2.2, pace: 1.32, description: '2.2초 동안 32% 빨라지고 물길을 가로질러요.' },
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
