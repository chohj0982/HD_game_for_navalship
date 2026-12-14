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

export const dockQuizBank = [
  [
    {
      id: 'range', topic: '항속거리',
      prompt: '보급항이 드문 해역에서 순찰하려면 선주와 먼저 어떤 조건을 정할까요?',
      choices: ['순찰 속력에서 필요한 항속거리', '시험에서 도달할 최고 속력', '입항 때 허용할 선회 공간'],
      answer: 0,
      lesson: '항속거리는 한 번 보급한 뒤 얼마나 멀리 갈 수 있는지를 나타냅니다. 속력에 따라 연료 소모가 달라지므로 순찰 속력과 함께 정합니다.',
    },
    {
      id: 'stability', topic: '복원성',
      prompt: '배의 총중량은 그대로인데 무거운 장비를 높은 갑판으로 옮겼어요. 어떤 성능을 먼저 다시 확인할까요?',
      choices: ['같은 연료를 실었을 때의 흘수', '기울어진 배가 바로 서는 능력', '일정 속력을 내는 데 필요한 추진력'],
      answer: 1,
      lesson: '높은 위치로 무게를 옮기면 배의 무게중심이 올라갑니다. 배가 기울었을 때 원래 자세로 돌아오는 복원성을 다시 확인합니다.',
    },
    {
      id: 'draft', topic: '흘수와 건현',
      prompt: '정박한 배에 연료를 더 실었어요. 잠긴 깊이인 흘수와 물 위 갑판 높이인 건현은 어떻게 변할까요?',
      choices: ['흘수와 건현이 모두 커져요', '흘수는 작아지고 건현은 커져요', '흘수는 커지고 건현은 작아져요'],
      answer: 2,
      lesson: '무게가 늘어나면 배가 더 깊이 잠깁니다. 수면 아래 깊이인 흘수는 커지고 수면에서 갑판까지의 높이인 건현은 작아집니다.',
    },
    {
      id: 'requirements', topic: '요구 조건 합의',
      prompt: '선주가 보낸 문서 두 장에 최대 탑승 인원이 다르게 적혀 있어요. 기본설계에서 어떤 판단을 할까요?',
      choices: ['두 문서를 비교해 적용 인원을 선주와 합의해요', '작성일이 최신인 문서의 인원으로 확정해요', '여유를 위해 인원이 큰 문서의 수치로 확정해요'],
      answer: 0,
      lesson: '탑승 인원은 선실 크기나 피난 공간에 영향을 줍니다. 문서가 충돌하면 적용 조건을 확인하고 합의 기록을 남깁니다.',
    },
    {
      id: 'compartments', topic: '수밀 구획',
      prompt: '한 구획이 침수됐을 때 인접 구획으로 물이 퍼지는 범위를 줄이려면 어떤 배치가 적절할까요?',
      choices: ['배수 장치를 늘리고 구획 사이 개구부를 열어 둬요', '외판을 보강하고 내부는 하나의 공간으로 둬요', '구획을 수밀 격벽으로 나누고 개구부도 수밀을 확보해요'],
      answer: 2,
      lesson: '수밀 격벽과 수밀을 확보한 개구부는 구획 사이로 흐르는 물을 막아 침수 범위를 줄입니다.',
    },
    {
      id: 'clearance', topic: '항구 접근 조건',
      prompt: '같은 함정이 수심이 얕은 항구도 이용하게 됐어요. 기본설계에서 무엇을 함께 대조할까요?',
      choices: ['함교 높이와 입항 시 시야', '적재 상태의 흘수와 항로에서 확보되는 수심', '선체 길이와 부두의 접안 길이'],
      answer: 1,
      lesson: '적재 상태에 따라 흘수가 달라집니다. 항로의 수심과 비교해 선체 아래에 필요한 여유가 있는지 확인합니다.',
    },
  ],
  [
    {
      id: 'service-access', topic: '장비 점검 공간',
      prompt: '장비는 선실에 들어가지만 필터를 길게 뽑아 교체해야 해요. 도면에 어떤 공간을 남겨야 할까요?',
      choices: ['장비를 바닥에 고정하는 볼트 주변', '필터가 빠지는 방향의 점검 공간', '장비 전원을 인입하는 케이블 구역'],
      answer: 1,
      lesson: '설치할 공간과 정비할 공간은 다를 수 있습니다. 필터를 끝까지 빼는 방향과 점검구 위치를 도면에서 함께 검토합니다.',
    },
    {
      id: 'pipe-overlap', topic: '배관 간섭',
      prompt: '평면도에서 배관 두 줄이 교차해요. 실제 배관이 서로 닿는지 판단하려면 무엇을 비교할까요?',
      choices: ['각 계통의 설계 유량과 배관 길이', '각 배관의 재질과 공급 장비의 전력', '같은 기준면에서의 높이와 보온재를 포함한 외곽'],
      answer: 2,
      lesson: '평면에서 겹쳐도 서로 다른 높이를 통과할 수 있습니다. 배관의 높이와 실제 외곽을 비교해야 공간 간섭을 판단할 수 있습니다.',
    },
    {
      id: 'fan-comparison', topic: '같은 조건에서 비교',
      prompt: '팬을 어디에 두면 선실이 덜 시끄러운지 비교하려는데, 두 배치의 환기량이 달라요. 어떤 조건을 맞출까요?',
      choices: ['같은 환기량에서 소음을 비교해요', '같은 회전수에서 소음을 비교해요', '같은 소비전력에서 소음을 비교해요'],
      answer: 0,
      lesson: '같은 양의 공기를 공급한다는 조건을 맞추면 배치가 소음에 미치는 차이를 더 정확히 비교할 수 있습니다.',
    },
    {
      id: 'pump-interface', topic: '장비 연결 조건',
      prompt: '대체 펌프의 크기는 기존과 같지만 흡입구가 반대편에 있어요. 어떤 검토가 우선일까요?',
      choices: ['장비 중량과 받침대의 외곽 치수', '흡입구 방향과 연결 배관의 경로', '펌프 주변의 표찰 위치와 색상'],
      answer: 1,
      lesson: '외형이 같아도 연결 위치가 바뀌면 배관 경로와 여유 공간에 영향을 줍니다. 접속 조건부터 다시 맞춥니다.',
    },
    {
      id: 'cable-route', topic: '케이블 포설도',
      prompt: '두 단자의 접속은 그대로인데 케이블이 다른 통로를 지나게 됐어요. 무엇을 먼저 갱신할까요?',
      choices: ['장비 내부 결선과 단자 식별 번호', '스위치 명칭과 장비 동작 순서', '통과 경로와 길이가 표시된 케이블 포설도'],
      answer: 2,
      lesson: '포설도는 케이블이 실제로 지나는 통로를 보여줍니다. 경로가 바뀌면 필요한 길이와 트레이의 여유도 확인합니다.',
    },
    {
      id: 'drawing-revision', topic: '도면 개정',
      prompt: '점검구 위치를 옮겼어요. 작업도를 넘기기 전에 어떤 부분까지 확인하는 게 좋을까요?',
      choices: ['점검구와 맞물리는 장비 배치·통로 도면의 개정 상태', '점검구 설치에 쓰이는 재질·마감 사양', '원래 위치에 달린 장비의 구매 요청서 발행 상태'],
      answer: 0,
      lesson: '한 도면의 변경이 인접한 장비나 통로에 영향을 줄 수 있습니다. 함께 사용하는 도면이 같은 변경 내용을 반영했는지 확인합니다.',
    },
  ],
  [
    {
      id: 'lifting-balance', topic: '블록의 무게중심',
      prompt: '크기와 총중량이 같은 두 블록 중 하나는 장비가 한쪽에 몰려 있어요. 인양할 때 기울기를 판단하려면 무엇을 확인할까요?',
      choices: ['외곽 치수로 계산한 도면의 중심점', '크레인이 들어 올릴 수 있는 최대 중량', '설치 장비까지 반영한 블록의 무게중심'],
      answer: 2,
      lesson: '같은 중량이라도 장비가 놓인 위치에 따라 무게중심이 달라집니다. 도면의 외곽 중심만으로는 인양 중의 균형을 판단하기 어렵습니다.',
    },
    {
      id: 'pre-outfitting', topic: '선행 의장',
      prompt: '블록을 합친 뒤에는 큰 배관을 안으로 들이기 어려워요. 어떤 조립 순서가 적절할까요?',
      choices: ['합치기 전에 배관을 달고 이음 작업 공간을 남겨요', '블록을 합친 뒤 작업 개구부로 배관 전체를 들여요', '배관 대신 받침을 먼저 달고 선체를 닫은 뒤 설치해요'],
      answer: 0,
      lesson: '선행 의장은 블록이 열려 있을 때 장비와 배관을 미리 달아 접근이 어려운 후속 작업을 줄입니다.',
    },
    {
      id: 'common-datum', topic: '블록 조립 기준',
      prompt: '맞닿을 블록 두 개의 치수를 서로 다른 기준선에서 쟀어요. 조립 전에 먼저 어떤 작업이 필요할까요?',
      choices: ['두 치수의 평균을 새 기준으로 정해요', '같은 기준선으로 두 블록의 접합 위치를 다시 맞춰요', '먼저 제작한 블록의 치수만 기록해요'],
      answer: 1,
      lesson: '같은 기준점과 기준선으로 치수를 비교해야 두 블록이 맞닿는 위치의 실제 차이를 확인할 수 있습니다.',
    },
    {
      id: 'transport-clearance', topic: '블록 운반 동선',
      prompt: '블록 운반 도중 지나갈 통로에 낮은 상부 구조물이 있어요. 출발 전에 무엇을 확인할까요?',
      choices: ['블록의 길이와 작업장 출입구 너비', '블록을 실은 운반차의 높이와 통로의 여유 높이', '블록 총중량과 바닥이 견디는 하중'],
      answer: 1,
      lesson: '장애물의 높이를 지날 수 있는지는 블록만의 치수가 아니라 운반차에 실은 상태의 전체 높이로 판단합니다.',
    },
    {
      id: 'inspection-access', topic: '조립 후 검사',
      prompt: '검사할 접합부를 다음 공정에서 가림판으로 덮게 됐어요. 검사는 언제 배치할까요?',
      choices: ['가림판 설치 후 바깥쪽 완성 치수를 확인할 때', '인계가 끝난 뒤 점검 개구부를 확보할 때', '접합 작업을 마치고 가림판을 설치하기 전'],
      answer: 2,
      lesson: '접합부를 직접 볼 수 있을 때 검사하면 후속 공정을 다시 열어야 하는 일을 줄일 수 있습니다.',
    },
    {
      id: 'as-built', topic: '변경 내용 인계',
      prompt: '조립 중 승인된 변경으로 배관 통과 위치가 옮겨졌어요. 다음 블록 작업팀에 어떤 자료를 넘길까요?',
      choices: ['승인된 변경 도면과 실제 통과 위치 기록', '초기 자재 발주서와 원래의 공정 일정', '완성 외관 사진과 변경 전 작업 시간'],
      answer: 0,
      lesson: '후속 작업팀은 실제 배치된 위치를 기준으로 연결부를 맞춥니다. 승인된 변경 도면과 시공 결과를 함께 넘겨야 합니다.',
    },
  ],
]
