export const runners = [
  {
    id: 'gu', name: '구 인턴', feature: '큰 키', skill: '높이뛰기',
    strength: '첫 점프가 높아 윗길로 오르기 쉬워요.', tradeoff: '두 번째 점프는 낮아요.',
    tint: '#ffbf77', suit: '#168e82', shade: '#105651', helmet: '#f7a144', visor: '#cc642c',
    legLength: 1.28, build: 1.03, hair: 'part', skin: '#f2b985',
    tuning: { groundJump: 1.11, airJump: .93 },
  },
  {
    id: 'kim', name: '김 인턴', feature: '마른 체형', skill: '질주 슬라이드',
    strength: '슬라이드가 길고 빨라요.', tradeoff: '슬라이드에 체력이 더 들어요.',
    tint: '#9addff', suit: '#4379bd', shade: '#284a84', helmet: '#6cbeef', visor: '#448cc8',
    legLength: 1.07, build: .78, hair: 'crop', skin: '#f6cc9f',
    tuning: { slideTime: .63, slidePace: 1.18, slideCost: 3.5 },
  },
  {
    id: 'jo', name: '조 인턴', feature: '뿔테 안경', skill: '부품 회수',
    strength: '멀리 있는 부품도 주울 수 있어요.', tradeoff: '달리는 속도가 조금 느려요.',
    tint: '#b8ead2', suit: '#7958a7', shade: '#503974', helmet: '#87d8b1', visor: '#4e9d83',
    legLength: .86, build: 1.08, hair: 'frames', skin: '#e5a980',
    tuning: { reachX: 35, reachY: 41, pace: .982 },
  },
  {
    id: 'gi', name: '기 인턴', feature: '올림 머리', skill: '빠른 페이스',
    strength: '평소 달리는 속도가 빨라요.', tradeoff: '달릴 때 체력이 더 빨리 줄어요.',
    tint: '#ffaf92', suit: '#b94f48', shade: '#783d48', helmet: '#eccd81', visor: '#bf8742',
    legLength: 1, build: .97, hair: 'sweep', skin: '#efb990',
    tuning: { pace: 1.055, drain: 1.28 },
  },
  {
    id: 'hin', name: '힌 인턴', feature: '중단발', skill: '체력 절약',
    strength: '달릴 때 체력을 아껴요.', tradeoff: '달리는 속도가 조금 느려요.',
    tint: '#f5bbde', suit: '#b84b88', shade: '#73355d', helmet: '#b0a4e9', visor: '#8271bd',
    legLength: .94, build: .87, hair: 'bob', skin: '#f6c4a0',
    tuning: { pace: .97, drain: .74 },
  },
]

export function findRunner(id) {
  return runners.find((runner) => runner.id === id) ?? runners[0]
}
