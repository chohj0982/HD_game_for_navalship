export const stages = [
  { id: 'requirements', label: '기본설계', task: '요구 협의' },
  { id: 'design', label: '상세설계', task: '배치와 시험' },
  { id: 'assembly', label: '생산설계', task: '작업도와 조립' },
  { id: 'trial', label: '시운전', task: '관찰과 보고' },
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
    mark: '관',
    requirements: [
      { title: '세면실 급수', request: '첫 시운전부터 세면실 수도를 쓰고 싶어요.', fact: '급수는 출항 전 합의한 필수 기능이에요.', answer: 'accept', agreed: '세면실에 물 공급' },
      { title: '밸브 점검', request: '점검구는 위쪽에 고정해 주세요.', fact: '위·아래 두 물길이 가능해요. 점검구는 밸브와 같은 쪽이어야 해요.', answer: 'adjust', agreed: '밸브와 같은 쪽에 점검구 배치' },
      { title: '추가 표찰', request: '세면실 표찰의 문구도 지금 정할까요?', fact: '운영팀이 문구를 정하기로 했으며 답변이 아직 없어요.', answer: 'hold', agreed: '운영팀 답변 후 표찰 확정' },
    ],
    designTitle: '두 조건을 만족하는 물길을 만드세요',
    detail: '꺾인 관 네 개와 밸브 하나로 물길을 잇고, 밸브 쪽에 점검구를 두세요.',
    trialTitle: '세면실 급수와 밸브를 점검하세요',
  },
  noise: {
    role: '소음·진동',
    name: '조용한 선실 만들기',
    help: '팬 자리와 부품을 바꿔 침상 옆을 편안하게 만들어요.',
    accent: 'amber',
    mark: '팬',
    requirements: [
      { title: '공통 환기 조건', request: '두 후보 자리에서 같은 환기량을 확보해 주세요.', fact: '모형에서 두 자리의 환기 조건은 같게 설정했어요.', answer: 'accept', agreed: '같은 환기량에서 비교' },
      { title: '침상 주변 쾌적성', request: '귀로 들리는 소음만 줄이면 되겠죠?', fact: '침상에서는 소음과 진동을 함께 확인해야 해요.', answer: 'adjust', agreed: '침상 옆 소음·진동 각각 2칸 이하' },
      { title: '외관 마감', request: '팬 덮개의 색도 확정해 주세요.', fact: '마감 견본이 아직 도착하지 않았어요.', answer: 'hold', agreed: '견본 도착 후 외관 마감 협의' },
    ],
    designTitle: '침상 옆 소음과 진동을 낮추세요',
    detail: '팬 자리와 부품 하나를 고른 뒤 가동하세요. 두 지표를 모두 2칸 이하로 맞춥니다.',
    trialTitle: '팬을 가동하고 침상 옆을 확인하세요',
  },
  electric: {
    role: '전장',
    name: '전기 장비 연결하기',
    help: '트레이에 케이블을 놓고 선택한 장비를 작동시켜요.',
    accent: 'violet',
    mark: '전',
    requirements: [
      { title: '장비 동작', request: '선택한 장비가 첫 시운전 때 바로 동작했으면 해요.', fact: '작동 시험은 출항 전 합의한 필수 항목이에요.', answer: 'accept', agreed: '선택 장비의 입력과 출력 확인' },
      { title: '케이블 배치', request: '가장 짧은 길로 케이블을 보내 주세요.', fact: '모형 중앙에 통과할 수 없는 구역이 있어 트레이를 따라 돌아가야 해요.', answer: 'adjust', agreed: '트레이를 통과해 지정 단자에 결선' },
      { title: '표시 문구', request: '표시판에 쓸 최종 문구도 정할까요?', fact: '운영팀이 문구를 확인 중이에요.', answer: 'hold', agreed: '운영팀 답변 후 표시 문구 확정' },
    ],
    designTitle: '트레이를 지나 장비까지 결선하세요',
    detail: '케이블 조각을 회전·배치해 트레이를 잇고, 지정 단자를 연결해 장비를 시험하세요.',
    trialTitle: '입력을 준 뒤 장비 반응을 확인하세요',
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
