// 번개 인턴십: 직무·전공·사업부 소개 데이터와 결과 계산(순수 함수, 테스트 대상)
// 직무 설명은 일반적인 조선·함정 설계/생산/시운전 업무를 게임용으로 요약한 것이다.

export const MAJORS = [
  { id: 'naval', name: '조선해양공학' },
  { id: 'mech', name: '기계공학' },
  { id: 'elec', name: '전기·전자공학' },
  { id: 'ie', name: '산업공학' },
  { id: 'cs', name: '컴퓨터·소프트웨어' },
  { id: 'etc', name: '아직 고민 중' },
]

export const JOBS = {
  basic: {
    name: '기본설계', persona: '요구 해석가', color: '#ffd166',
    line: '선주(해군)의 요구를 읽고 어떤 크기·속력·구성의 배를 만들지 처음 그림을 그려요.',
    detail: '배의 주요 치수, 배치, 성능 목표를 정하고 이후 모든 설계의 출발점이 되는 기준을 세웁니다.',
    majors: ['naval', 'mech'],
  },
  hull: {
    name: '선체설계', persona: '강철 조각가', color: '#9ec5ff',
    line: '배의 뼈대와 철판, 보강재, 용접 이음을 설계해 파도와 충격을 견디게 해요.',
    detail: '구조 강도를 계산해 철판 두께와 보강재 배치를 정하고, 블록 단위 구조 도면을 만듭니다.',
    majors: ['naval', 'mech'],
  },
  general: {
    name: '종합설계', persona: '균형의 지휘자', color: '#7fe3c7',
    line: '무게중심·복원성·부력·소음 같은 배 전체의 기본 성능을 맞춰요.',
    detail: '모든 장비가 들어간 뒤에도 배가 똑바로 뜨고, 빠르고, 조용하도록 성능을 계산하고 조율합니다.',
    majors: ['naval', 'mech'],
  },
  machinery: {
    name: '기장설계', persona: '물길 설계자', color: '#5ec8f2',
    line: '엔진·발전기·펌프와 그 사이를 잇는 배관을 설계해 배의 심장과 혈관을 만들어요.',
    detail: '추진·보조 기계를 고르고 기관실을 배치하며, 연료·청수·소화 배관 계통을 설계합니다.',
    majors: ['mech', 'naval'],
  },
  electric: {
    name: '전장설계', persona: '전력 연결자', color: '#ffb35c',
    line: '발전기에서 레이더·조명·통신까지 전기가 흐르는 길을 설계해요.',
    detail: '전력 계통과 배전반, 케이블 경로, 조명·통신 설비를 설계해 모든 장비에 안정적인 전기를 보냅니다.',
    majors: ['elec', 'cs'],
  },
  combat: {
    name: '전무장설계', persona: '눈과 귀의 설계자', color: '#ff7a8a',
    line: '레이더·소나 같은 센서와 무장 장비를 배에 앉히고 서로 잘 보이게 배치해요.',
    detail: '센서의 탐지 범위와 장비 간 간섭을 검토해 마스트와 갑판 배치를 정하고 체계를 통합합니다.',
    majors: ['elec', 'cs', 'mech'],
  },
  deck: {
    name: '선장설계', persona: '갑판의 해결사', color: '#c9a7ff',
    line: '닻·계류·구명정·크레인처럼 배가 항구와 바다에서 쓰는 갑판 장비를 설계해요.',
    detail: '정박·계류·보급·탈출에 필요한 의장품을 배치하고 승조원이 안전하게 일할 동선을 만듭니다.',
    majors: ['naval', 'mech'],
  },
  production: {
    name: '생산설계', persona: '조립 전략가', color: '#f4a261',
    line: '설계 도면을 블록 단위 작업도로 바꾸고 어떤 순서로 쌓을지 계획해요.',
    detail: '블록 분할, 선행 의장, 탑재 순서를 정해 현장이 빠르고 안전하게 배를 지을 수 있게 합니다.',
    majors: ['naval', 'ie', 'mech'],
  },
  trial: {
    name: '시운전', persona: '바다 위 검증자', color: '#8ee07a',
    line: '완성된 배를 바다로 몰고 나가 속력·조종·소음·장비를 시험하고 인도해요.',
    detail: '항해 시험과 장비 시험 결과를 기록해 문제를 찾아내고, 고쳐진 배를 선주에게 넘깁니다.',
    majors: ['naval', 'mech', 'elec'],
  },
}

export const JOB_IDS = Object.keys(JOBS)

// 공식 공개 자료 기준 사업부 소개 (출처는 SOURCES)
export const DIVISION_FACTS = [
  { big: '1975', text: '국내 최초로 해양방산업체로 지정된 이래 50년 넘게 함정을 만들어 왔어요.' },
  { big: '1980', text: '국산 1호 호위함을 건조하며 우리 손으로 함정을 짓는 길을 열었어요.' },
  { big: '9개 함종', text: '구축함·호위함·초계함·경비함·군수지원함·상륙함·기뢰부설함·훈련함·잠수함까지 제품군을 갖췄어요.' },
  { big: '물 위 + 물속', text: '수상함과 잠수함을 모두 설계하고 건조해요.' },
]

export const SOURCES = [
  { label: 'HD현대중공업 함정·중형선사업부 인사말', href: 'https://naval-special.hhi.co.kr/ko/overview01' },
  { label: 'HD현대중공업 함정·중형선사업부 제품목록', href: 'https://naval-special.hhi.co.kr/ko/product01' },
]

/**
 * 결과 계산.
 * stats: [{ job, win, left }] (left: 남은 시간 비율 0~1)
 * major: MAJORS의 id
 */
export function computeResult(stats, major) {
  const byJob = Object.fromEntries(JOB_IDS.map((id) => [id, { played: 0, won: 0, score: 0 }]))
  let score = 0
  for (const { job, win, left } of stats) {
    const row = byJob[job]
    if (!row) continue
    const points = win ? 100 + Math.round(Math.max(0, Math.min(1, left)) * 50) : 0
    row.played += 1
    row.won += win ? 1 : 0
    row.score += points
    score += points
  }
  const affinity = Object.fromEntries(JOB_IDS.map((id) => {
    const row = byJob[id]
    return [id, row.played ? row.score / (row.played * 150) : 0]
  }))
  // 동점이면 전공과 맞는 직무를 먼저, 그다음 JOBS 순서
  const majorBonus = (id) => (JOBS[id].majors.includes(major) ? 0.001 : 0) + (byJob[id].played ? 0.01 : 0)
  const ranked = [...JOB_IDS].sort((a, b) => (affinity[b] + majorBonus(b)) - (affinity[a] + majorBonus(a)))
  const top = ranked.slice(0, 3)
  const cleared = stats.filter((s) => s.win).length
  return {
    score,
    cleared,
    played: stats.length,
    affinity,
    top,
    type: JOBS[top[0]],
    typeId: top[0],
    majorMatch: top.filter((id) => JOBS[id].majors.includes(major)),
  }
}

export const STORE_KEY = 'flash-intern-v1'

export function readSave(storage) {
  try {
    const data = JSON.parse(storage.getItem(STORE_KEY)) ?? {}
    return { best: Number(data.best) || 0, plays: Number(data.plays) || 0, unlocked: Array.isArray(data.unlocked) ? data.unlocked.filter((id) => JOBS[id]) : [] }
  } catch {
    return { best: 0, plays: 0, unlocked: [] }
  }
}

export function writeSave(storage, prev, result, stats) {
  const unlocked = new Set(prev.unlocked)
  stats.filter((s) => s.win).forEach((s) => unlocked.add(s.job))
  const next = { best: Math.max(prev.best, result.score), plays: prev.plays + 1, unlocked: [...unlocked] }
  try { storage.setItem(STORE_KEY, JSON.stringify(next)) } catch { /* 저장 불가 환경 */ }
  return next
}
