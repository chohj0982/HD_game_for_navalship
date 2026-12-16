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
// - 1,800톤급(214급) 공개 개요: 길이 65m, 폭 6.3m, 흘수 6m, 수상 1,690t / 수중 1,860t,
//   533mm 어뢰관 8(4문 유도탄 겸용), 수상 12 / 수중 20노트, 승조원 27, PEM 연료전지 AIP 2×120kW.
//   9척 중 6척을 HD현대중공업(당시 현대중공업)이 건조.
//   https://www.seaforces.org/marint/Republic-Korea-Navy/Submarine/Son-Won-il-class.htm
// - 첨단(미래) 잠수함 개념 그림(사용자 제공, 2026-12-14): https://cdn.gibnews.kr/news/photo/202505/57622_47238_4122.jpg
//   그림에서 읽은 일반 형태만 따른다: 낮고 길게 선체에 녹아든 세일, 각진 쐐기형 함수와 옆구리 차인선,
//   함수 아래쪽 작은 수평타, X타와 그 앞 등지느러미, 덮개형 추진기(펌프제트). 제원은 전부 게임 가정이다.

export const SUB_CLASSES = {
  x: {
    id: 'x',
    name: '첨단 HDS-X급',
    short: 'HDS-X급',
    tagline: '미래 개념 그림을 따른 첨단 잠수함(가상) · 낮은 세일 · 각진 함수 · 펌프제트',
    length: 96,
    beam: 10.2,
    assumed: ['길이', '지름', '수직발사관', '형상'],
    vls: 10,
    vlsRows: 2,
    tubes: 6,
    tail: 'x',
    // 개념 그림: X타 앞, 선체 위쪽에 따로 선 등지느러미
    fixedFin: true,
    dorsalAhead: 0.035,
    tailAt: 0.93,
    propulsor: 'pumpjet',
    // form 'stealth': 트렁크 없이 매끈한 선체, 팔각 면이 함수에서 강하고 몸통에서는 차인선 정도로 약해진다.
    hull: { form: 'stealth', bow: 0.12, stern: 0.22, nose: 0.4, facetMid: 0.22 },
    // 블렌디드 세일: 높이는 지름의 약 1/3, 뒤쪽은 길게 선체로 흘러내린다.
    sail: { at: 0.2, chord: 0.19, height: 0.3, thick: 0.21, blended: true, planes: false },
    bowPlanes: { at: 0.2, phi: 112 },
    flank: true,
    stats: [
      ['길이', '96 m', true],
      ['지름', '10.2 m', true],
      ['수직발사관', '10', true],
      ['세일', '낮은 블렌디드형', true],
      ['선미', 'X타 + 등지느러미 · 펌프제트', true],
    ],
    compartments: [
      ['무장·소나', 0.0, 0.17, '#5fb3ff'],
      ['지휘·거주', 0.17, 0.36, '#7ee0c3'],
      ['수직발사', 0.36, 0.47, '#ffcf5a'],
      ['첨단 동력 구획(가정)', 0.47, 0.72, '#ff8a65'],
      ['추진·조타', 0.72, 1.0, '#c59bff'],
    ],
  },
  n: {
    id: 'n',
    name: '차세대 원자력 HDS-N급',
    short: 'HDS-N급',
    // 사용자 확인(2026-12-16): HDS-N급은 원자력 추진 잠수함 개념. 원자로 제원은 공개 자료가 없어 구획 위치만 가정으로 표시한다.
    tagline: '원자력 추진 차세대 잠수함 개념(가상) · 3,000톤급 구조를 키운 대형 선체',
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
      ['추진', '원자력(개념)', true],
      ['선미', 'X타 + 고정 수직안정판', true],
    ],
    compartments: [
      ['무장·소나', 0.0, 0.17, '#5fb3ff'],
      ['지휘·거주', 0.17, 0.36, '#7ee0c3'],
      ['수직발사', 0.36, 0.47, '#ffcf5a'],
      ['원자로 구획(가정)', 0.47, 0.7, '#ff8a65'],
      ['추진·조타', 0.7, 1.0, '#c59bff'],
    ],
  },
  k1800: {
    id: 'k1800',
    name: '1,800톤급 HDS-1800급',
    short: 'HDS-1800급',
    tagline: '1,800톤급 공개 개요(65m·6.3m·어뢰관 8)를 따른 가상 함 · 연료전지 AIP',
    length: 65,
    beam: 6.3,
    assumed: ['세부 형상'],
    vls: 0,
    vlsRows: 2,
    tubes: 8,
    // 1,800톤급: 十자타 + 7날 스큐 프로펠러, 수평타는 세일이 아니라 선수 위쪽(접이식)
    tail: 'plus',
    propulsor: 'prop',
    // 참고 사진(모형·3D 렌더): 선체 폭 대부분을 덮는 넓고 평평한 상부 트렁크가 함수 끝부터 선미까지 이어지고,
    // 트렁크 옆면과 선체가 만나는 곳에 가로 모서리선이 생긴다. 함수는 앞면이 거의 서 있는 뭉툭한 둥근 꼴.
    hull: { bow: 0.07, stern: 0.24, casing: 0.075, casingWidth: 0.4, casingCap: 0.86, vlsHump: 0, casingStart: 0, casingEnd: 0.88 },
    // 세일: 앞면이 뒤로 눕고 밑동 앞쪽 필릿이 크며, 윗면은 평평, 뒷면은 거의 수직. 세일 수평타 없음
    // 높이: 214급 원형 공개 제원 '세일 포함 높이 약 13 m'(https://thyssenkrupp-marinesystems.com/en/hdw-class-214.html)에
    // 맞춰 용골~세일 윗면이 약 12.6 m가 되도록 세일 높이를 지름의 0.86배로 둔다.
    sail: { at: 0.355, chord: 0.2, height: 0.86, thick: 0.27, fillet: false, planes: false, shape: { frontRake: 0.17, frontCurve: 'concave', topRound: 0.12, topRoundFrom: 0.78, fillet: 0.05, rearRake: 0.035, rearFillet: 0.015, topStart: 0.27 }, bridgeCowl: true },
    // 수평타는 함수 쪽 트렁크 옆면에 붙어 있다(사용자 확인)
    bowPlanes: true,
    bowPlaneAt: 0.2,
    flankFairing: true,
    flank: false,
    stats: [
      ['길이', '65 m', false],
      ['폭', '6.3 m', false],
      ['배수량', '수상 1,690t · 수중 1,860t', false],
      ['어뢰관', '533mm × 8', false],
      ['AIP', 'PEM 연료전지 2 × 120kW', false],
      ['승조원', '27명', false],
    ],
    compartments: [
      ['무장·소나', 0.0, 0.2, '#5fb3ff'],
      ['지휘·거주', 0.2, 0.42, '#7ee0c3'],
      ['배터리', 0.42, 0.56, '#ffcf5a'],
      ['연료전지 AIP', 0.56, 0.7, '#ff8a65'],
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
  ['1,800톤급에서 3,000톤급으로', '1,800톤급(65m·어뢰관 8)은 수평타를 선수에 두었고, 3,000톤급은 세일로 옮기고 수직발사관을 더했다.'],
  ['지름이 먼저다', '선체 지름이 안에 넣을 수 있는 장비 크기를 정한다. 차세대 개념은 지름부터 키운다(가정 10.6m).'],
  ['구획 하나를 바꾼다', '3,000톤급의 AIP 구획 자리에 새 동력 구획을 넣는 식이면 길이 증가가 크지 않을 수 있다.'],
  ['발사관을 늘린다', '수직발사관은 1차 6개에서 공개된 후속 사업 10개로 늘었다. 차세대도 10개로 가정했다.'],
  ['미래형은 모양부터 숨는다', '첨단 개념 그림은 세일을 낮게 녹이고, 함수를 각지게, 추진기를 덮개형으로 그렸다. 소음과 반사를 줄이려는 방향이다(게임 가정).'],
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
  const stealth = cls.hull.form === 'stealth'
  if (s <= 0) return stealth ? R * cls.hull.nose : 0
  if (s >= L) return hub
  if (stealth && s < bow) {
    // 쐐기형 함수: 끝이 평평한 면(nose)으로 잘리고, 위쪽이 비스듬히 내려온다.
    const t = 1 - s / bow
    return R * (cls.hull.nose + (1 - cls.hull.nose) * Math.pow(1 - Math.pow(t, 1.7), 0.7))
  }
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
  if (cls.hull.form === 'stealth') {
    // 용골선은 거의 곧게 두고 윗면만 내려오게 중심을 낮춘다.
    if (s >= cls.hull.bow * cls.length) return 0
    return -(cls.beam / 2 - hullRadius(cls, Math.max(s, 0))) * 0.78
  }
  const bow = cls.hull.bow * cls.length * 1.25
  if (s >= bow) return 0
  const t = 1 - Math.max(s, 0) / bow
  return -cls.beam * 0.02 * t * t
}

export function tailAngles(tail) {
  return tail === 'x' ? [45, 135, 225, 315] : [0, 90, 180, 270]
}

const OCT = Math.PI / 4
/** 팔각 단면 비율(면 가운데 cos22.5°, 모서리 1). φ는 정상부에서 잰 각. */
export function octagon(phi) {
  const local = ((((phi + OCT / 2) % OCT) + OCT) % OCT) - OCT / 2
  return Math.cos(OCT / 2) / Math.cos(local)
}

/** 스텔스 선체에서 팔각 면이 얼마나 드러나는지(0 둥근 단면 ~ 1 완전 팔각). */
export function facetAmount(cls, s) {
  if (cls.hull.form !== 'stealth') return 0
  const L = cls.length
  const bow = cls.hull.bow * L
  const mid = cls.hull.facetMid
  if (s < bow) return 1
  if (s < bow * 2) {
    const t = (s - bow) / bow
    return 1 + (mid - 1) * (t * t * (3 - 2 * t))
  }
  const fade0 = L * (1 - cls.hull.stern)
  const fade1 = L * (1 - cls.hull.stern * 0.35)
  if (s < fade0) return mid
  if (s > fade1) return 0
  const t = (s - fade0) / (fade1 - fade0)
  return mid * (1 - t * t * (3 - 2 * t))
}

/** 실제 단면 반지름(φ 방향). 회전체 함형은 hullRadius와 같다. */
export function sectionRadius(cls, s, phi) {
  const f = facetAmount(cls, s)
  return hullRadius(cls, s) * (1 - f + f * octagon(phi))
}
