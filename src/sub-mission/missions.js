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

// 선주 사연: 모두 가상 설정이다(가상 선주·가상 함명, 실제 사건 아님).
export const owner = { name: '청해 해양방위청(가상)', ship: '가상 HDS-3000급 3번함 「물결」' }
export const stories = {
  hull: { from: '시험 심도 담당 감독관', text: '지난 겨울 깊은 바다 시험에서 1번함 해치 둘레 도장이 실금처럼 갈라졌어요. 구조는 괜찮았지만 승조원들이 걱정이 많았죠. 이번 함은 해치 주변을 확실히 보강해 주세요.' },
  general: { from: '3번함 예비 함장', text: '장거리 작전을 하려고 보급품과 승조원 침구를 더 싣고 싶어요. 그런데 무게가 늘면 물속에서 앞뒤로 기울지 않을까요? 균형은 설계에서 꼭 잡아 주세요.' },
  electric: { from: '조타실 당직 사관', text: '밤에 부상할 때, 표시판 불빛만 보고 해치 상태를 판단해요. 레버를 당겼는데 불이 늦게 들어와 마음 졸인 적이 있어요. 신호가 바로 들어오게 결선해 주세요.' },
  pipe: { from: '기관 부사관', text: '더운 바다에서 오래 잠항하면 장비가 금방 뜨거워져요. 냉각 해수 밸브는 손이 바로 닿는 곳에 있어야 비상시에 빨리 잠글 수 있어요.' },
  noise: { from: '승조원 대표', text: '몇 주씩 물속에 있으면 잠이 제일 소중해요. 침실 옆 환풍기 웅웅 소리 때문에 다들 뒤척인다는 편지를 보냅니다. 조용한 침실을 부탁해요.' },
}

// 시운전 돌발 상황(가상 훈련 시나리오). 잠수함 일반 상식 수준만 다룬다.
export const incidents = [
  {
    id: 'layer', title: '변온층 통과 · 함이 천천히 가라앉아요',
    text: '물 온도가 갑자기 바뀌는 층(변온층)을 지나자 바닷물 밀도가 달라져 함이 무거워진 것처럼 내려가요.',
    choices: [
      { label: '보정 탱크 물을 조금 빼 부력을 맞춘다', ok: true, why: '정답! 물 밀도가 바뀌면 탱크의 물을 넣고 빼서 중성 부력을 다시 맞춰요.' },
      { label: '최대 속력으로 올려 버틴다', ok: false, why: '속력을 높이면 소음이 커져 정숙성이 무너져요. 먼저 부력을 맞추는 게 순서예요.' },
      { label: '그대로 두고 지켜본다', ok: false, why: '계속 내려가면 시험 심도를 넘을 수 있어요. 탱크로 부력을 바로 맞춰야 해요.' },
    ],
  },
  {
    id: 'fishing', title: '어선 소리 접근 · 그물이 걱정돼요',
    text: '소나에 어선 엔진 소리가 점점 커져요. 수면 가까이에 있으면 그물에 걸릴 수 있어요.',
    choices: [
      { label: '심도를 더 내려 어선과 거리를 둔다', ok: true, why: '정답! 수면 가까이를 피하면 어선 그물과 충돌할 위험이 줄어요.' },
      { label: '잠망경을 올리고 그대로 지나간다', ok: false, why: '얕은 심도에 머물면 그물에 걸릴 위험이 커요. 깊이 내려가 피하는 게 안전해요.' },
      { label: '경적을 울려 알린다', ok: false, why: '잠수함은 물속에서 조용히 피하는 게 원칙이에요. 심도를 바꿔 거리를 두세요.' },
    ],
  },
  {
    id: 'leak', title: '모의 침수 경보 · 기관실 바닥에 물방울',
    text: '시운전 훈련 경보가 울렸어요. 해수 배관 이음부에서 물이 새는 상황을 가정한 훈련이에요.',
    choices: [
      { label: '해당 배관의 격리 밸브를 잠그고 보고한다', ok: true, why: '정답! 새는 곳 앞뒤 밸브를 잠가 물길을 끊고, 바로 상황을 보고해요. 그래서 밸브는 손이 닿는 곳에 둬요.' },
      { label: '수건으로 막고 다음 구획을 먼저 본다', ok: false, why: '수압이 높은 해수 배관은 손으로 막을 수 없어요. 격리 밸브로 먼저 물길을 끊어야 해요.' },
      { label: '바로 긴급 부상한다', ok: false, why: '작은 누설은 격리로 해결할 수 있어요. 긴급 부상은 상황이 커졌을 때의 마지막 수단이에요.' },
    ],
  },
  {
    id: 'battery', title: '축전지 잔량 경보 · 생각보다 빨리 줄어요',
    text: '물속에서는 축전지 전기로 움직여요. 시험 항로가 길어져 잔량이 경고선에 가까워졌어요.',
    choices: [
      { label: '속력을 낮추고 쓰지 않는 장비 전원을 줄인다', ok: true, why: '정답! 전력 소비는 속력에 크게 좌우돼요. 저속 항주로 오래 버티는 게 잠수함의 기본이에요.' },
      { label: '빨리 돌아가려고 속력을 올린다', ok: false, why: '속력을 올리면 전기를 훨씬 빨리 써요. 오히려 더 빨리 바닥나요.' },
      { label: '경보를 끄고 시험을 이어 간다', ok: false, why: '잔량 경보는 계획을 바꾸라는 신호예요. 소비를 줄이는 조치를 먼저 해요.' },
    ],
  },
  {
    id: 'air', title: '공기 질 경보 · 이산화탄소가 늘었어요',
    text: '밀폐된 함 안에서 승조원이 숨 쉬면 이산화탄소가 쌓여요. 측정값이 기준에 가까워졌어요.',
    choices: [
      { label: '공기 정화 장치를 점검하고 가동을 늘린다', ok: true, why: '정답! 잠수함은 공기 정화 장치로 이산화탄소를 걸러 내고 산소를 보충해요.' },
      { label: '창문을 열 수 있는 곳을 찾는다', ok: false, why: '물속 잠수함에는 열 창문이 없어요. 정화 장치로 공기를 관리해요.' },
      { label: '승조원에게 숨을 참으라고 한다', ok: false, why: '사람이 해결할 일이 아니에요. 공기 정화 장치를 점검해요.' },
    ],
  },
  {
    id: 'noise', title: '소음 측정값이 튀어요 · 어디서 나는 소리?',
    text: '정숙 시험 중 계측값이 갑자기 올라갔어요. 함 안 어딘가에서 새로운 소리가 나요.',
    choices: [
      { label: '돌아가는 장비를 하나씩 멈추며 원인을 찾는다', ok: true, why: '정답! 장비를 하나씩 끄고 켜며 값이 변하는 순간을 찾으면 소음 원인을 좁힐 수 있어요.' },
      { label: '계측기가 고장 났다고 기록한다', ok: false, why: '먼저 실제 소음인지 확인해야 해요. 장비를 하나씩 멈춰 원인을 찾아요.' },
      { label: '모든 장비를 한꺼번에 끈다', ok: false, why: '한꺼번에 끄면 무엇이 원인이었는지 알 수 없어요. 하나씩 확인해요.' },
    ],
  },
]

export function incidentFor(theme, voyage) {
  const preferred = { hull: 'layer', general: 'layer', electric: 'battery', pipe: 'leak', noise: 'noise' }
  const first = incidents.findIndex(({ id }) => id === preferred[theme])
  // 첫 판은 분야와 맞는 상황, 다시 하면 다른 상황이 돌아가며 나온다.
  return incidents[(Math.max(0, first) + Math.max(0, voyage - 1)) % incidents.length]
}

// 한국 잠수함 개발 연표: 공개 보도만 요약했다(함명은 넣지 않는다). 출처는 README '첫 잠항까지' 절.
export const history = [
  { year: '1974', text: '해군이 잠수함 구매 계획을 처음 추진했어요.' },
  { year: '1990년대', text: '독일 설계 1,200톤급 잠수함을 들여오고, 이어서 국내 조선소가 같은 설계로 건조하며 기술을 익혔어요.' },
  { year: '2000년대', text: '1,800톤급 잠수함에 공기불요추진(AIP)이 들어가, 물 위로 덜 올라와도 오래 잠항하게 됐어요.' },
  { year: '2008', text: '3,000톤급 잠수함을 우리 손으로 설계하는 사업이 시작됐어요.' },
  { year: '2018', text: '착수 10년 만에 첫 3,000톤급이 진수됐어요. 국산화율은 76%로, 이전 잠수함의 30%대보다 크게 올랐어요.' },
  { year: '2020년대', text: '다음 묶음은 길이 약 89m로 커지고, 리튬이온 전지를 실어 더 오래 잠항해요.' },
]

// 사수 찬스(차징 궁극기): 별 3개를 모으면 한 단계에서 사수의 힌트를 받고, 그 단계 보완 2회까지 감점이 없다.
export const chanceCapacity = 3
export const chanceShield = 2
export const chanceHints = {
  requirements: '출항에 꼭 필요한 조건은 수락, 위치·방법을 더 맞춰야 하면 조정, 견본·자료를 기다리면 보류야.',
  design: {
    hull: '해치 바로 양옆 두 칸에 늑골부터 놓고, 남은 늑골로 격벽까지 간격이 2칸을 넘지 않게 채워 봐.',
    general: '선수 쪽 소나 무게를 생각해. 무거운 축전지는 선미 끝 아래층, 가벼운 보정 탱크는 가운데면 균형이 맞아.',
    electric: '입력 단자에서 표시판까지, 차단 구역은 꺾인 케이블로 돌아가. 직선 케이블은 곧은 구간에만.',
    pipe: '흡입구에서 열교환기까지 물길을 먼저 잇고, 밸브는 해치에서 손이 닿는 칸에 둬.',
    noise: '환풍기를 침상에서 먼 자리에 두고 진동을 잡는 받침을 써 봐. 소음과 진동 둘 다 2칸 이하여야 해.',
  },
  assembly: '블록을 조립대 한가운데로 옮긴 뒤 아래 화살표로 천천히 내려. 맨 위 블록은 홈 방향을 해치 쪽에 맞춰.',
  trial: '두 구획을 모두 관찰하고, 하나라도 범위를 벗어난 값이 있으면 이상으로 보고해.',
}
