// 고증 노트: 화면에 띄우는 공정 설명과 공개 출처. 회사·조선소에 관한 사실은 공개 페이지 근거만 쓴다.
export const SOURCES = {
  outfit: { label: 'Marine Insight — Advanced Outfitting in Shipbuilding', url: 'https://www.marineinsight.com/naval-architecture/advanced-outfitting-in-shipbuilding/' },
  goliath: { label: 'Konecranes — Goliath gantry cranes', url: 'https://www.konecranes.com/industries/shipyards/goliath-gantry-cranes' },
  legs: { label: 'Rigid leg and flexible leg design in shipyard gantry cranes', url: 'https://dev.to/aicraneblog/rigid-leg-and-flexible-leg-design-in-shipyard-gantry-cranes-5h8c' },
  hhiYard: { label: 'Ship Technology — Hyundai Heavy Industries, Ulsan', url: 'https://www.ship-technology.com/projects/hyundai-heavy-industries-ulsan-korea/' },
  launch: { label: 'Hellenic Shipping News — From steel to sea', url: 'https://www.hellenicshippingnews.com/?p=1073583' },
  seoul: { label: '서울신문 — 선박건조 현장 탐방(골리앗 크레인)', url: 'https://www.seoul.co.kr/news/2008/07/25/20080725017003' },
}

export const NOTES = {
  pre: {
    title: '선행의장: 블록일 때 미리 넣는다',
    body: [
      '배를 수십 개의 블록으로 나눠 공장에서 만들고, 블록이 열려 있을 때 기관·배관·전선 같은 의장품을 먼저 넣어요. 이것을 선행의장이라고 해요.',
      '단계는 셋으로 나뉘어요. 유닛 의장(장비를 받침대·배관과 함께 한 덩어리로 조립), 블록 의장(완성된 블록 안에 설치), 선내 의장(블록을 다 이은 뒤 배 안에서 설치).',
      '갑판 블록은 뒤집어서 만들기 때문에, 나중에 천장이 될 면의 덕트·트레이를 위에서 내려다보며 쉽게 용접할 수 있어요.',
    ],
    src: ['outfit'],
  },
  erect: {
    title: '도크 탑재: 기준 블록에서 앞뒤로',
    body: [
      '첫 블록(기준 블록)은 보통 기관실 이중저 블록이에요. 의장 물량이 가장 많고, 이후 모든 블록의 위치를 맞추는 기준이 돼요.',
      '이중저 블록을 앞뒤로 이어 붙인 뒤 그 위에 현측·갑판 블록, 다시 그 위에 갑판실을 올려요. 블록 크기는 크레인이 들 수 있는 무게로 정해요.',
      '골리앗 크레인은 상부 트롤리와 하부 트롤리가 서로 지나갈 수 있어서, 두 훅의 높이를 다르게 해 블록을 공중에서 뒤집어요.',
      '골리앗은 한쪽은 단단히 고정된 다리, 반대쪽은 힌지로 조금 움직이는 다리로 서서 레일의 높낮이 차이와 열팽창을 흡수해요.',
    ],
    src: ['goliath', 'legs', 'outfit'],
  },
  manual: {
    title: '마지막 블록: 흔들림을 기다려라',
    body: [
      '크레인에 매단 블록은 움직일 때 진자처럼 흔들려요. 멈춘 뒤 흔들림이 잦아들 때 천천히 내려야 이음부가 맞아요.',
      '블록을 내려놓은 뒤에는 이음부를 맞추고 용접해 한 몸으로 만들어요. 게임에서는 오차 5cm 이내를 완벽으로 봐요(교육용 기준).',
    ],
    src: ['goliath'],
  },
  launch: {
    title: '도장과 진수: 도크에 물을 채운다',
    body: [
      '도크에서 탑재가 끝나면 도크에 바닷물을 채워 배를 띄우고, 도크 문을 열어 예인선으로 안벽까지 옮겨요.',
      '물에 잠기는 아랫부분은 따개비가 붙지 않게 하는 방오 도료(붉은색), 수선 부근은 띠 도장, 윗부분은 회색으로 칠해요.',
    ],
    src: ['launch'],
  },
  quay: {
    title: '안벽의장: 무장과 센서를 단다',
    body: [
      '안벽에 묶인 배에 함포·레이더·단정 같은 큰 장비를 크레인으로 올려 달고, 배선과 시험을 이어 가요.',
      '선행의장에서 못 넣은 장비는 이제 좁은 배 안으로 옮겨 넣어야 해서 시간이 더 걸려요.',
    ],
    src: ['launch', 'outfit'],
  },
  yard: {
    title: '이 장면의 조선소',
    body: [
      '실제 대형 조선소는 여러 개의 건조 도크와 골리앗 크레인을 갖추고, 일부 도크는 함정·특수선 건조에 써요. 골리앗은 지상 100m가 넘는 것도 있어요.',
      '여기 나오는 조선소 배치, 함형(가상 HDF-3500급 호위함), 블록 분할, 일정·점수는 모두 교육용 가정이에요. 실제 함정의 도면·제원·배치를 쓰지 않았어요.',
    ],
    src: ['hhiYard', 'seoul'],
  },
}
