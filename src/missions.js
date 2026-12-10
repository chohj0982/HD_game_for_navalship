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

export const equipment = {
  lamp: {
    name: '선실 조명',
    terminal: 'left',
    command: '왼쪽 스위치 누름',
    expected: '왼쪽 조명 점등',
    anomaly: '오른쪽 조명 점등',
    commandOptions: ['왼쪽 스위치 누름', '오른쪽 스위치 누름'],
    rooms: ['스위치 앞', '선실 조명'],
    operate: '왼쪽 스위치 누르기',
    inspect: '어느 조명이 켜졌는지 확인',
  },
  indicator: {
    name: '문 열림 표시등',
    terminal: 'right',
    command: '출입문 열림',
    expected: '표시등에 열림',
    anomaly: '표시등에 닫힘',
    commandOptions: ['출입문 열림', '출입문 닫힘'],
    rooms: ['출입문', '문 열림 표시등'],
    operate: '출입문 열기',
    inspect: '표시등 상태 확인',
  },
}

export const themes = {
  pipe: {
    role: '배관',
    name: '물길 만들기',
    help: '세면실에 물을 보내고 밸브까지 손이 닿게 설계해요.',
    accent: 'water',
    requirements: [
      { title: '세면실 급수', condition: '출항 필수', mark: '💧', answer: 'accept', agreed: '세면실에 물 공급' },
      { title: '밸브 점검', condition: '점검구 위치 협의', mark: '↔', answer: 'adjust', agreed: '밸브와 같은 쪽에 점검구 배치' },
      { title: '추가 표찰', condition: '회신 대기', mark: '…', answer: 'hold', agreed: '운영팀 답변 후 표찰 확정' },
    ],
    designTitle: '물길을 잇고 점검구를 맞추세요',
    lesson: '관이 연결되는 경로와 밸브를 점검할 공간을 함께 설계합니다.',
  },
  noise: {
    role: '소음·진동',
    name: '조용한 선실 만들기',
    help: '팬 자리와 부품을 바꿔 침상 옆을 편안하게 만들어요.',
    accent: 'amber',
    requirements: [
      { title: '공통 환기 조건', condition: '두 자리 동일', mark: '≋', answer: 'accept', agreed: '같은 환기량에서 비교' },
      { title: '침상 주변 쾌적성', condition: '진동 기준 추가', mark: '↔', answer: 'adjust', agreed: '침상 옆 소음·진동 각각 2칸 이하' },
      { title: '외관 마감', condition: '견본 대기', mark: '…', answer: 'hold', agreed: '견본 도착 후 외관 마감 협의' },
    ],
    designTitle: '소음·진동을 2칸 이하로 맞추세요',
    lesson: '팬 위치와 부품을 고르고, 소음과 진동을 측정해 설계안을 비교합니다.',
  },
  electric: {
    role: '전장',
    name: '전기 장비 연결하기',
    help: '트레이에 케이블을 놓고 선택한 장비를 작동시켜요.',
    accent: 'violet',
    requirements: [
      { title: '장비 동작', condition: '출항 필수', mark: '↯', answer: 'accept', agreed: '선택 장비의 입력과 출력 확인' },
      { title: '케이블 배치', condition: '차단 구역 회피', mark: '↔', answer: 'adjust', agreed: '트레이를 통과해 지정 단자에 결선' },
      { title: '표시 문구', condition: '운영팀 확인 중', mark: '…', answer: 'hold', agreed: '운영팀 답변 후 표시 문구 확정' },
    ],
    designTitle: '케이블을 이어 장비를 작동시키세요',
    lesson: '케이블 경로와 연결할 단자를 정해 스위치나 문의 움직임이 장비에 전달되게 합니다.',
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
