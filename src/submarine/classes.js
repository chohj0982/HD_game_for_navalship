// 수중함 편 3D 함형 데이터.
// 화면에는 가상 함명만 쓴다. 수치는 공개 기사·백과 수준만 사용하고, 모르는 값은 `assumed`로 표시한다.
//
// 출처(공개 자료)
// - 3,000톤급 1차 사업 함정 취역 보도(2021-08-13): 길이 83.5m, 폭 9.6m, 수직발사관 6, 승조원 50
//   https://www.koreatimes.co.kr/amp/southkorea/defense/20210815/south-korea-displays-capability-to-develop-nuclear-powered-submarines
//   https://www.yna.co.kr/view/PYH20210813040500013 (연합뉴스 사진, 사용자 제공 링크)
// - 3,000톤급 공개 개요(수상 3,358t / 수중 3,750t, 수중 약 20노트, 533mm 어뢰관 6)
//   https://en.wikipedia.org/wiki/KSS-III_submarine
// - 차세대 대형 잠수함 개념(장보고-N 논의): 선체 지름이 탑재 체계 크기를 좌우하고,
//   기존 AIP 구획 자리에 새 동력 구획을 넣는 식이면 크기 증가가 크지 않을 수 있다는 분석
//   https://www.navalnews.com/naval-news/2021/12/south-koreas-first-nuclear-submarine-looks-closer/
// - 사용자 제공 참고 이미지(2026-12-14): 3,000톤급 단면도·진수식 사진, KSS-N 개념 일러스트, 1·2차 비교도
//   → 공개 제원이 없으므로 차세대 HDS-N급의 길이·지름·발사관 수는 모두 게임 가정이다.

export const SUB_CLASSES = {
  n: {
    id: 'n',
    name: '차세대 대형 HDS-N급',
    short: 'HDS-N급',
    tagline: '3,000톤급 구조(트렁크·세일 수평타)를 키운 차세대 개념(가상)',
    length: 100,
    beam: 10.6,
    assumed: ['길이', '지름', '수직발사관'],
    vls: 10,
    vlsRows: 2,
    tubes: 6,
    tail: 'x',
    // KSS-N 개념 일러스트(Naval News/H I Sutton, 2021): X형 타 + 위쪽 고정 수직안정판, 7날 프로펠러
    fixedFin: true,
    propulsor: 'prop',
    // 선체 형상(비율): 선수 길이, 선미 길이, 갑판 덮개 높이(지름 대비)
    hull: { bow: 0.066, stern: 0.26, casing: 0.065, casingWidth: 0.18, vlsHump: 0.02, casingStart: 0.01, casingEnd: 0.9 },
    sail: { at: 0.27, chord: 0.155, height: 0.48, thick: 0.24, fillet: false, planes: true },
    bowPlanes: false,
    flank: true,
    stats: [
      ['길이', '100 m', true],
      ['지름', '10.6 m', true],
      ['수직발사관', '10', true],
      ['선미', 'X타 + 고정 수직안정판', true],
    ],
    compartments: [
      ['무장·소나', 0.0, 0.17, '#5fb3ff'],
      ['지휘·거주', 0.17, 0.36, '#7ee0c3'],
      ['수직발사', 0.36, 0.47, '#ffcf5a'],
      ['차세대 동력 구획(가정)', 0.47, 0.7, '#ff8a65'],
      ['추진·조타', 0.7, 1.0, '#c59bff'],
    ],
  },
  k3000: {
    id: 'k3000',
    name: '3,000톤급 HDS-3000급',
    short: 'HDS-3000급',
    tagline: '공개 개요(83.5m·9.6m·수직발사관 6)를 따른 가상 함',
    length: 83.5,
    beam: 9.6,
    assumed: ['추진기 모양'],
    vls: 6,
    vlsRows: 2,
    tubes: 6,
    // 1차 사업 함정은 十자형 타(공개 단면도 설명). X타는 선택지로 남긴다.
    tail: 'plus',
    propulsor: 'prop',
    hull: { bow: 0.071, stern: 0.27, casing: 0.065, casingWidth: 0.18, vlsHump: 0.015, casingStart: 0.008, casingEnd: 0.9 },
    sail: { at: 0.265, chord: 0.17, height: 0.52, thick: 0.25, fillet: false, planes: true },
    bowPlanes: false,
    flank: true,
    stats: [
      ['길이', '83.5 m', false],
      ['폭', '9.6 m', false],
      ['배수량', '수상 3,358t · 수중 3,750t', false],
      ['수직발사관', '6', false],
      ['어뢰관', '533mm × 6', false],
      ['승조원', '50명', false],
    ],
    compartments: [
      ['무장·소나', 0.0, 0.18, '#5fb3ff'],
      ['지휘·거주', 0.18, 0.37, '#7ee0c3'],
      ['수직발사', 0.37, 0.47, '#ffcf5a'],
      ['배터리·AIP', 0.47, 0.69, '#ff8a65'],
      ['추진·조타', 0.69, 1.0, '#c59bff'],
    ],
  },
}

// 3,000톤급에서 차세대 개념으로 넘어갈 때 공개 분석이 짚은 점(게임 설명용 요약).
export const LESSONS = [
  ['지름이 먼저다', '선체 지름이 안에 넣을 수 있는 장비 크기를 정한다. 차세대 개념은 지름부터 키운다(가정 10.6m).'],
  ['구획 하나를 바꾼다', '3,000톤급의 AIP 구획 자리에 새 동력 구획을 넣는 식이면 길이 증가가 크지 않을 수 있다.'],
  ['발사관을 늘린다', '수직발사관은 1차 6개에서 공개된 후속 사업 10개로 늘었다. 차세대도 10개로 가정했다.'],
  ['선미를 바꾼다', '3,000톤급은 十자타, 차세대 개념도는 X타에 고정 수직안정판을 단다. 둘 다 7날 스큐 프로펠러로 그렸다.'],
]

/**
 * 선체 반지름 분포. s는 선수 끝에서 잰 거리(m), 반환은 반지름(m).
 * 선수는 초타원, 선미는 끝이 추진축 허브로 좁아지는 곡선.
 */
export function hullRadius(cls, s) {
  const L = cls.length
  const R = cls.beam / 2
  const bow = cls.hull.bow * L
  const stern = cls.hull.stern * L
  const hub = R * 0.085
  if (s <= 0) return 0
  if (s >= L) return hub
  if (s < bow) {
    // 3,000톤급 사진처럼 뭉툭하고 둥근 선수: 지수를 키워 앞면을 꽉 차게 만든다.
    const t = 1 - s / bow
    return R * Math.pow(1 - Math.pow(t, 2.2), 1 / 2.2)
  }
  if (s > L - stern) {
    const t = (s - (L - stern)) / stern
    return hub + (R - hub) * Math.pow(1 - Math.pow(t, 2.05), 0.92)
  }
  return R
}

/** 선수 끝이 축보다 약간 아래로 내려오고 아래쪽이 더 꽉 찬 함수(소나 배열 자리). y 방향 이동량(m). */
export function bowDrop(cls, s) {
  const bow = cls.hull.bow * cls.length * 1.25
  if (s >= bow) return 0
  const t = 1 - Math.max(s, 0) / bow
  return -cls.beam * 0.02 * t * t
}

export function tailAngles(tail) {
  return tail === 'x' ? [45, 135, 225, 315] : [0, 90, 180, 270]
}
