// 잠수함 직무 탐험 콘텐츠. 공동개발자의 네 단계 게임(src/missions.js) 구조를 따르고,
// 소재를 잠수함 설계 다섯 분야(선체 · 종합설계 · 전무장 · 기장 · 선장)로 바꿨다.
// 수치와 배치는 모두 게임용 가상값이며 실제 잠수함 설계값이 아니다.
export const stages = [
  { id: 'requirements', label: '기본설계' },
  { id: 'design', label: '상세설계' },
  { id: 'assembly', label: '생산설계' },
  { id: 'trial', label: '시운전' },
]

export const decisions = [
  { id: 'accept', label: '수락' },
  { id: 'adjust', label: '조정' },
  { id: 'hold', label: '보류' },
]

// 전무장 분야의 장비. 키(lamp/indicator)는 공동개발자 화면 스타일을 그대로 쓰기 위해 유지한다.
export const equipment = {
  lamp: {
    name: '해치 닫힘 표시등',
    terminal: 'left',
    command: '상부 해치 닫음',
    expected: '표시판에 닫힘',
    anomaly: '표시판에 열림',
    commandOptions: ['상부 해치 닫음', '상부 해치 엶'],
    rooms: ['상부 해치', '조종실 표시판'],
    operate: '상부 해치 닫기',
    inspect: '표시판에 무엇이 켜졌는지 확인',
    input: '상부 해치',
    pilots: ['닫힘', '열림'],
  },
  indicator: {
    name: '잠망경 마스트 표시등',
    terminal: 'right',
    command: '마스트 올림 레버',
    expected: '표시등에 올림',
    anomaly: '표시등에 내림',
    commandOptions: ['마스트 올림 레버', '마스트 내림 레버'],
    rooms: ['마스트 조작반', '조종실 표시판'],
    operate: '올림 레버 당기기',
    inspect: '표시등 상태 확인',
    input: '올림 레버',
    pilots: ['올림', '내림'],
  },
}

export const themes = {
  hull: {
    role: '선체',
    name: '압력선체 늑골 배치',
    help: '원통 압력선체에 늑골을 둘러 깊은 바다의 수압을 견디게 해요.',
    accent: 'water',
    requirements: [
      { title: '시험 심도 수압', condition: '출항 필수', mark: '⇊', answer: 'accept', agreed: '늑골 사이 간격 2칸 이하' },
      { title: '해치 개구부', condition: '보강 위치 협의', mark: '↔', answer: 'adjust', agreed: '해치 양옆에 보강 늑골' },
      { title: '외판 마감 색', condition: '견본 대기', mark: '…', answer: 'hold', agreed: '견본 도착 후 마감 색 확정' },
    ],
    designTitle: '늑골을 놓고 수압 시험을 통과하세요',
    lesson: '압력선체의 원통 지름, 두께, 늑골 간격을 정하고 해치 같은 구멍 주변을 보강합니다.',
  },
  general: {
    role: '종합',
    name: '균형 잡힌 잠수함',
    help: '무거운 장비 자리를 정해 앞뒤 기울기(트림)와 복원성을 맞춰요.',
    accent: 'amber',
    requirements: [
      { title: '수중 균형', condition: '출항 필수', mark: '⚖', answer: 'accept', agreed: '잠항 중 트림 0' },
      { title: '추가 축전지', condition: '배치 협의', mark: '↔', answer: 'adjust', agreed: '축전지는 아래층에 두어 무게중심을 낮춤' },
      { title: '식량 적재량', condition: '운영팀 확인 중', mark: '…', answer: 'hold', agreed: '운영팀 답변 후 적재량 확정' },
    ],
    designTitle: '트림을 0으로 맞추고 무게중심을 낮추세요',
    lesson: '무게와 부력의 위치를 계산해 잠수함이 물속에서 수평을 유지하고 다시 바로 서게(복원성) 만듭니다.',
  },
  electric: {
    role: '전무장',
    name: '잠항 전 표시판 결선',
    help: '케이블을 이어 해치나 마스트 상태가 조종실 표시판에 뜨게 해요.',
    accent: 'violet',
    requirements: [
      { title: '상태 표시', condition: '출항 필수', mark: '↯', answer: 'accept', agreed: '선택 장비의 입력과 표시 확인' },
      { title: '케이블 경로', condition: '차단 구역 회피', mark: '↔', answer: 'adjust', agreed: '트레이를 지나 지정 단자에 결선' },
      { title: '표시 문구', condition: '운영팀 확인 중', mark: '…', answer: 'hold', agreed: '운영팀 답변 후 표시 문구 확정' },
    ],
    designTitle: '케이블을 이어 표시판을 켜세요',
    lesson: '전기 계통과 탑재 장비의 배선을 정하고, 조종실에서 상태를 한눈에 확인하도록 표시판에 연결합니다.',
  },
  pipe: {
    role: '기장',
    name: '해수 냉각 배관',
    help: '바닷물로 장비를 식히는 관을 잇고 선체 밸브에 손이 닿게 해요.',
    accent: 'water',
    requirements: [
      { title: '장비 냉각', condition: '출항 필수', mark: '❄', answer: 'accept', agreed: '열교환기에 해수 공급' },
      { title: '선체 밸브 점검', condition: '점검구 위치 협의', mark: '↔', answer: 'adjust', agreed: '밸브와 같은 쪽에 점검구 배치' },
      { title: '배관 색 표시', condition: '회신 대기', mark: '…', answer: 'hold', agreed: '운영팀 답변 후 색 표시 확정' },
    ],
    designTitle: '해수 관을 잇고 점검구를 맞추세요',
    lesson: '펌프와 열교환기 같은 기관 장비에 바닷물과 기름이 흐를 길을 내고, 밸브를 점검할 공간을 함께 설계합니다.',
  },
  noise: {
    role: '선장',
    name: '조용한 승조원 침실',
    help: '좁은 침실에서 환기팬 자리와 부품을 골라 잠자리를 편하게 해요.',
    accent: 'amber',
    requirements: [
      { title: '침실 환기', condition: '두 자리 동일', mark: '≋', answer: 'accept', agreed: '같은 환기량에서 비교' },
      { title: '침상 주변 쾌적성', condition: '진동 기준 추가', mark: '↔', answer: 'adjust', agreed: '침상 옆 소음·진동 각각 2칸 이하' },
      { title: '커튼 색', condition: '견본 대기', mark: '…', answer: 'hold', agreed: '견본 도착 후 커튼 색 협의' },
    ],
    designTitle: '침상 옆 소음·진동을 2칸 이하로 맞추세요',
    lesson: '침실·식당·통로 같은 거주구와 사다리·해치 같은 의장품을 배치하고, 오랜 잠항에도 쉴 수 있게 환기와 소음을 맞춥니다.',
  },
}

export const conduitLevels = {
  pipe: { width: 5, height: 3, start: 5, goal: 9, obstacles: [7], stock: { corner: 4, valve: 1 } },
  lamp: { width: 5, height: 3, start: 5, goal: 4, obstacles: [7, 8, 12], stock: { corner: 2, straight: 2 } },
  indicator: { width: 5, height: 3, start: 5, goal: 14, obstacles: [7, 8, 2], stock: { corner: 2, straight: 2 } },
}

export const fanParts = { plain: '기본', cover: '덮개', mount: '탄성 받침' }
export const fanReadings = {
  A: { plain: [4, 2], cover: [2, 2], mount: [4, 1] },
  B: { plain: [2, 4], cover: [1, 4], mount: [2, 2] },
}

// 선체: 늑골 자리 1~7(0과 8은 격벽), 해치는 앞(3) 또는 뒤(5)
export const frameLevel = { slots: 7, stock: 4, maxGap: 2, hatches: { upper: 3, lower: 5 } }

// 종합설계: 구획 x = -2(선미) ~ 2(선수), 층 = upper/lower. 원래 선수 쪽이 무거워 모멘트 +4.
export const trimLevel = {
  baseMoment: 4,
  columns: [-2, -1, 0, 1, 2],
  items: {
    battery: { name: '축전지 묶음', weight: 2, mark: '▮▮' },
    tank: { name: '보정 탱크 물', weight: 1, mark: '◒' },
  },
}
