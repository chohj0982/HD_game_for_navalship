// 전무장설계(전투체계·유도탄·근접 방어포)와 기장설계(추진 방식·가스터빈) 선택지.
// 모든 수치는 공개 자료(아래 SOURCES)의 사거리·시험 기록을 참고해 게임용으로 단순화한 가정이다.
// 실제 교전 절차, 비공개 성능, 탑재 수량·배치는 담지 않는다. 사거리는 칸(육각 1칸)으로 줄여 표현한다.

export const SOURCES = [
  ['이지스 구축함 1·2차형(배치-I·II) 공개 제원', 'https://en.wikipedia.org/wiki/Sejong_the_Great-class_destroyer'],
  ['스텔스 구축함(KDX-II) 공개 제원', 'https://en.wikipedia.org/wiki/Chungmugong_Yi_Sun-sin-class_destroyer'],
  ['신형 호위함 3차형(배치-III) 공개 제원', 'https://www.seaforces.org/marint/Republic-Korea-Navy/Frigate/Chungnam-class-FFG.htm'],
  ['신형 호위함 3차형 추진(CODLOG) 소개', 'https://www.bairdmaritime.com/security/naval/naval-ships/vessel-review-roks-chungnam-republic-of-korea-navys-newest-frigate-boasts-improved-air-defence-and-anti-submarine-capabilities'],
  ['SM-6 사거리·역할(CSIS)', 'https://missilethreat.csis.org/defsys/sm-6/'],
  ['SM-2 블록 IV 사거리·종말 요격(CSIS)', 'https://missilethreat.csis.org/defsys/standard-missile-2-block-iv/'],
  ['SM-3 사거리(위키백과)', 'https://en.wikipedia.org/wiki/RIM-161_Standard_Missile_3'],
  ['탄도탄 요격 시험 기록(MDAA)', 'https://missiledefenseadvocacy.org/?p=348'],
  ['해궁(K-SAAM) 사거리(위키백과)', 'https://en.wikipedia.org/wiki/K-SAAM'],
  ['해성(SSM-700K) 사거리(CSIS)', 'https://missilethreat.csis.org/missile/haeseong-i/'],
  ['홍상어(K-ASROC)(위키백과)', 'https://en.wikipedia.org/wiki/K745A1_Red_Shark'],
]

// 실제 함급 이름을 화면에 쓸지. 홍보팀 확인 전까지 false(가상 이름으로 표시).
export const SHOW_REAL_CLASS_NAMES = false

// ── 전투체계 ────────────────────────────────────────────────
export const COMBAT_SYSTEMS = {
  bl7: {
    id: 'bl7', name: '이지스 기준선 7', cost: 4, hulls: ['ddg'], mod: { radar: 1 }, bmd: false, aegis: true, sm: true,
    real: '세종대왕급(KDX-III 배치-I)',
    learn: '다기능 위상배열 레이더로 수많은 공중 표적을 동시에 추적하고 SM-2로 함대를 지켜요. 탄도탄 요격용 SM-3·SM-6은 못 써요.',
  },
  bl9: {
    id: 'bl9', name: '이지스 기준선 9', cost: 9, hulls: ['ddg'], mod: { radar: 1 }, bmd: true, aegis: true, sm: true,
    real: '정조대왕급(KDX-III 배치-II)',
    learn: '공중 방어와 탄도탄 방어를 한 체계에서 함께 해요. SM-3(중간 단계 요격)과 SM-6(종말 단계·대함 겸용)을 쓸 수 있어요.',
  },
  kdcom: {
    id: 'kdcom', name: '한국형 구축함 전투체계', cost: 2, hulls: ['dda'], mod: {}, bmd: false, aegis: false, sm: true,
    real: '충무공이순신급(KDX-II)',
    learn: '회전형 레이더로 주변을 훑고 SM-2를 유도해요. 이지스만큼 많이 동시에 다루진 못해도 값이 싸고 검증된 체계예요.',
  },
  kcms: {
    id: 'kcms', name: '한국형 전투체계', cost: 3, hulls: ['ffg', 'ddg'], mod: { radar: 1 }, bmd: false, aegis: false,
    real: '충남급(FFX 배치-III)',
    learn: '국산 전투관리체계와 4면 고정형 레이더. 해궁·홍상어 같은 국산 유도탄을 묶어 운용해요. SM 계열은 쓰지 않아요.',
  },
}

// ── 유도탄(수직발사관·발사통) ─────────────────────────────────
// role: area(구역 방공) · mid(탄도탄 중간 단계) · point(근접 방어 유도탄) · strike(대함) · asw(대잠)
// range: 방공 우산 반경(칸). pkAir: 대함미사일 요격 확률, pkTbm: 탄도탄 요격 확률(모두 게임용 가정).
export const WEAPONS = {
  sm2: {
    id: 'sm2', name: 'SM-2 블록 IIIB', short: 'SM-2', role: 'area', cost: 4, need: 'sm', hulls: ['ddg', 'dda'],
    range: 2, pkAir: 0.65, pkTbm: 0, ammo: 4,
    pub: '중거리 함대공. 공개 자료상 사거리 약 70~170km급.',
    learn: '함대 2칸 안으로 오는 대함미사일을 먼 거리에서 먼저 요격해요. 탄도탄은 못 막아요.',
  },
  sm6: {
    id: 'sm6', name: 'SM-6 블록 I', short: 'SM-6', role: 'area', cost: 7, need: 'bmd', hulls: ['ddg'],
    range: 3, pkAir: 0.75, pkTbm: 0.5, ammo: 4, mod: { atkS: 1 },
    pub: '장거리 함대공·종말 단계 탄도탄 요격·대함 겸용. CSIS 공개 사거리 370km.',
    learn: '가장 넓은 3칸 우산. 떨어지는 탄도탄을 마지막 순간에 노리고, 대함 공격도 +1.',
  },
  sm3: {
    id: 'sm3', name: 'SM-3 블록 IB', short: 'SM-3', role: 'mid', cost: 8, need: 'bmd', hulls: ['ddg'],
    range: 99, pkAir: 0, pkTbm: 0.77, ammo: 2,
    pub: '대기권 밖 중간 단계 탄도탄 요격. 공개 자료상 사거리 900~1,200km급. 이지스 BMD 공개 시험 기록 54회 중 42회 성공(약 77%).',
    learn: '지도 어디로 떨어지든 탄도탄을 하늘 높이에서 먼저 요격해요. 비행기·대함미사일은 못 막아요.',
  },
  ksaam: {
    id: 'ksaam', name: '해궁(K-SAAM)', short: '해궁', role: 'point', cost: 3, hulls: ['ffg', 'ddg', 'dda'],
    range: 1, pkAir: 0.6, pkTbm: 0, ammo: 4,
    pub: '국산 함대공 유도탄. 공개 자료상 사거리 약 20km.',
    learn: '나와 옆 1칸 아군으로 오는 미사일을 가까이서 요격해요.',
  },
  ram: {
    id: 'ram', name: 'RAM 근접 방어 유도탄', short: 'RAM', role: 'point', cost: 2, hulls: ['ddg', 'dda'],
    range: 0, pkAir: 0.6, pkTbm: 0, ammo: 3,
    pub: '21발 발사기형 근접 방어 유도탄. 공개 자료상 수 km급.',
    learn: '내 배로 오는 미사일만 마지막 단계에서 요격해요. 함포 뒤 앞 갑판에 달려요.',
  },
  ssm: {
    id: 'ssm', name: '해성(SSM-700K)', short: '해성', role: 'strike', cost: 3, hulls: ['ddg', 'ffg', 'dda'],
    mod: { atkS: 2 },
    pub: '국산 함대함 유도탄. CSIS 공개 사거리(함상) 150km.',
    learn: '대함 공격 +2. 상대 방공이 일부를 요격할 수 있어요.',
  },
  asroc: {
    id: 'asroc', name: '홍상어(K-ASROC)', short: '홍상어', role: 'asw', cost: 3, hulls: ['ffg', 'ddg', 'dda'],
    mod: { atkU: 1, rangeU: 1 },
    pub: '수직발사 대잠 유도탄: 로켓으로 날아가 경어뢰를 떨어뜨려요.',
    learn: '대잠 공격 +1, 대잠 사거리 +1칸.',
  },
}

// 수직발사관에 담을 수 있는 종류 수(게임용 단순화)
export const WEAPON_SLOTS = { ddg: 4, dda: 3, ffg: 3 }

// ── 근접 방어포(마지막 방어층) ─────────────────────────────────
export const GUNS = {
  goalkeeper: { id: 'goalkeeper', name: '30mm 근접 방어포(7열 포신)', cost: 1, pk: 0.4, real: '세종대왕급 공개 구성', learn: '포신 7개가 돌며 마지막 순간에 미사일을 쏴 떨어뜨려요.' },
  phalanx: { id: 'phalanx', name: '20mm 근접 방어포(6열 포신)', cost: 1, pk: 0.35, real: '정조대왕급 공개 구성', learn: '레이더 돔과 포가 한 몸인 자동 방어포. 가볍고 설치가 쉬워요.' },
  ciws2: { id: 'ciws2', name: '국산 30mm 근접 방어포', cost: 1, pk: 0.4, real: '충남급 공개 구성', learn: '국산 레이더·전자광학 추적기와 묶인 근접 방어포예요.' },
}

// ── 기장설계: 추진 방식 ────────────────────────────────────────
// gt: 가스터빈 대수(구축함/호위함), dieselMW: 함께 돌릴 때 더하는 디젤(또는 전동기) 출력.
// fuel: 한 판에 쓸 수 있는 '전속' 횟수(연비), dash: 전속 때 더하는 기동, quiet: 잠수함 소나에 덜 들리는 정도.
export const PROPULSION = {
  codog: {
    id: 'codog', name: 'CODOG', full: '디젤 또는 가스터빈', cost: 2, gt: { ddg: 2, dda: 2, ffg: 1 }, together: false, dieselMW: 0, fuel: 3, dash: 1, quiet: 0,
    learn: '평소엔 연비 좋은 디젤, 빨리 갈 땐 가스터빈으로 "바꿔" 써요. 둘을 같이 못 돌려 최고 출력은 가스터빈만큼.',
    real: '스텔스 구축함(4천 톤급): 가스터빈 2기 + 디젤 2기 CODOG(공개 제원). 초계·호위함에도 널리 쓰여요',
  },
  codag: {
    id: 'codag', name: 'CODAG', full: '디젤 그리고 가스터빈', cost: 4, gt: { ddg: 2, dda: 2, ffg: 1 }, together: true, dieselMW: 12, fuel: 3, dash: 2, quiet: 0,
    learn: '전속 때 디젤과 가스터빈을 "함께" 돌려 출력을 더해요. 대신 기어가 복잡하고 비싸요.',
    real: '여러 나라 호위함에 쓰이는 방식(일반 지식)',
  },
  cogog: {
    id: 'cogog', name: 'COGOG', full: '가스터빈 또는 가스터빈', cost: 3, gt: { ddg: 2, dda: 2, ffg: 1 }, together: false, dieselMW: 0, fuel: 2, dash: 1, quiet: 0,
    learn: '작은 순항용 가스터빈과 큰 전속용 가스터빈을 바꿔 써요. 디젤보다 반응이 빠르지만 연료를 더 먹어요.',
    real: '1980~90년대 구축함에 많던 방식(일반 지식)',
  },
  cogag: {
    id: 'cogag', name: 'COGAG', full: '가스터빈 그리고 가스터빈', cost: 5, gt: { ddg: 4, dda: 4, ffg: 2 }, together: true, dieselMW: 0, fuel: 1, dash: 2, quiet: -1,
    learn: '가스터빈 여러 대를 "함께" 돌려 가장 빨라요. 연비가 나쁘고 소음이 커서 잠수함 소나에 잘 들려요.',
    real: '이지스 구축함: 가스터빈 4기 COGAG(공개 제원)',
  },
  codlag: {
    id: 'codlag', name: 'CODLAG', full: '디젤 전기 그리고 가스터빈', cost: 5, gt: { ddg: 1, dda: 1, ffg: 1 }, together: true, dieselMW: 8, fuel: 3, dash: 2, quiet: 1,
    learn: '느릴 땐 디젤 발전기로 만든 전기로 전동기를 조용히 돌리고, 빠를 땐 가스터빈을 더해요. 대잠 호위함이 좋아해요.',
    real: '대잠 호위함에 많이 쓰는 방식(일반 지식)',
  },
  codlog: {
    id: 'codlog', name: 'CODLOG', full: '디젤 전기 또는 가스터빈', cost: 4, gt: { ddg: 2, dda: 2, ffg: 2 }, together: false, dieselMW: 0, fuel: 3, dash: 1, quiet: 1,
    learn: '저속은 전동기로 조용히(하이브리드), 고속은 가스터빈으로 바꿔요. 수중 소음이 적어 잠수함이 찾기 어려워요.',
    real: '신형 호위함 3차형: 가스터빈 + 디젤 발전기 + 전동기 CODLOG(공개 제원)',
  },
  iep: {
    id: 'iep', name: 'IEP', full: '통합 전기 추진', cost: 7, gt: { ddg: 2, dda: 2, ffg: 1 }, together: true, dieselMW: 10, fuel: 2, dash: 1, quiet: 1, mod: { radar: 1 },
    learn: '모든 엔진이 발전기가 되어 전기로 추진과 무장·센서를 함께 돌려요. 전력이 남아 레이더 +1(미래 함정 개념, 가정).',
    real: '차세대 함정 개념(가정)',
  },
}

// ── 기장설계: 가스터빈 형식(출력은 공개 자료의 대략적인 급) ──────────
export const TURBINES = {
  lm2500: { id: 'lm2500', name: 'LM2500급', mw: 25, cost: 0, learn: '약 25MW급. 세계 함정에 가장 널리 쓰인 가스터빈.' },
  g4: { id: 'g4', name: 'LM2500+G4급', mw: 35, cost: 2, learn: '약 35MW급. 같은 크기에 출력을 키운 개량형.' },
  mt30: { id: 'mt30', name: 'MT30급', mw: 38, cost: 3, learn: '약 36~40MW급. 대형 수상함용 고출력 가스터빈.' },
}

// 선체별 필요 출력(MW, 게임용 가정): 이만큼 있으면 제 속력, 15% 넘치면 기동 +1, 70% 못 되면 -1
export const POWER_NEED = { ddg: 90, dda: 60, ffg: 50 }

export function powerOf(hull, prop, gt) {
  const p = PROPULSION[prop]
  const t = TURBINES[gt] ?? TURBINES.lm2500
  return p.gt[hull] * t.mw + (p.together ? p.dieselMW : 0)
}

export function powerMove(hull, prop, gt) {
  const ratio = powerOf(hull, prop, gt) / POWER_NEED[hull]
  return ratio >= 1.15 ? 1 : ratio < 0.7 ? -1 : 0
}

// ── 공개 구성을 참고한 프리셋(함명은 가상) ──────────────────────
export const PRESETS = {
  ddg: [
    { id: 'aegis1', name: '이지스 구축함 1차형', real: '세종대왕급(배치-I)', cs: 'bl7', wpn: ['sm2', 'ssm', 'asroc', 'ram'], gun: 'goalkeeper', prop: 'cogag', gt: 'lm2500' },
    { id: 'aegis2', name: '이지스 구축함 2차형', real: '정조대왕급(배치-II)', cs: 'bl9', wpn: ['sm2', 'sm6', 'sm3', 'ssm'], gun: 'phalanx', prop: 'cogag', gt: 'lm2500' },
  ],
  dda: [
    { id: 'kdx2', name: '스텔스 구축함', real: '충무공이순신급(KDX-II)', cs: 'kdcom', wpn: ['sm2', 'ssm', 'ram'], gun: 'goalkeeper', prop: 'codog', gt: 'lm2500' },
  ],
  ffg: [
    { id: 'ffx3', name: '신형 호위함 3차형', real: '충남급(배치-III)', cs: 'kcms', wpn: ['ksaam', 'asroc', 'ssm'], gun: 'ciws2', prop: 'codlog', gt: 'mt30' },
  ],
}

export const DEFAULT_SYSTEMS = {
  ddg: { cs: 'bl7', wpn: ['sm2', 'ssm'], gun: 'goalkeeper', prop: 'cogag', gt: 'lm2500' },
  dda: { cs: 'kdcom', wpn: ['sm2', 'ram'], gun: 'goalkeeper', prop: 'codog', gt: 'lm2500' },
  ffg: { cs: 'kcms', wpn: ['ksaam', 'asroc'], gun: 'ciws2', prop: 'codlog', gt: 'lm2500' },
}

export function presetLabel(p) {
  return SHOW_REAL_CLASS_NAMES ? `${p.name} · ${p.real}` : p.name
}

/** 선택이 규칙에 맞는지 고쳐서 돌려준다(전투체계가 못 쓰는 유도탄 빼기, 칸 수 제한). */
export function normalizeSystems(hull, sys) {
  const d = DEFAULT_SYSTEMS[hull]
  if (!d) return undefined
  const out = { ...d, ...(sys ?? {}) }
  if (!COMBAT_SYSTEMS[out.cs]?.hulls.includes(hull)) out.cs = d.cs
  if (!GUNS[out.gun]) out.gun = d.gun
  if (!PROPULSION[out.prop]) out.prop = d.prop
  if (!TURBINES[out.gt]) out.gt = d.gt
  out.wpn = [...new Set(out.wpn ?? [])].filter((w) => weaponAllowed(hull, out.cs, w)).slice(0, WEAPON_SLOTS[hull])
  return out
}

export function weaponAllowed(hull, cs, w) {
  const weapon = WEAPONS[w]
  if (!weapon || !weapon.hulls.includes(hull)) return false
  const system = COMBAT_SYSTEMS[cs]
  if (weapon.need === 'sm' && !system.sm) return false
  if (weapon.need === 'bmd' && !system.bmd) return false
  return true
}

export function systemsCost(hull, sys) {
  if (!sys) return 0
  return COMBAT_SYSTEMS[sys.cs].cost + sys.wpn.reduce((s, w) => s + WEAPONS[w].cost, 0) + GUNS[sys.gun].cost + PROPULSION[sys.prop].cost + TURBINES[sys.gt].cost
}

/** 능력치 보정(정수 능력치)과 기동 보정. */
export function systemsMods(hull, sys) {
  const mods = {}
  const add = (m) => { for (const [k, v] of Object.entries(m ?? {})) mods[k] = (mods[k] ?? 0) + v }
  if (!sys) return mods
  add(COMBAT_SYSTEMS[sys.cs].mod)
  for (const w of sys.wpn) add(WEAPONS[w].mod)
  add(PROPULSION[sys.prop].mod)
  add({ move: powerMove(hull, sys.prop, sys.gt), quiet: PROPULSION[sys.prop].quiet })
  return mods
}

/** 전투에서 쓰는 방어층·연료 묶음. */
export function defenseProfile(hull, sys) {
  if (!sys) return { layers: [], gun: null, fuel: 0, dash: 0 }
  const layers = sys.wpn.map((w) => WEAPONS[w]).filter((w) => ['area', 'mid', 'point'].includes(w.role))
    .map((w) => ({ id: w.id, name: w.short, role: w.role, range: w.range, pkAir: w.pkAir, pkTbm: w.pkTbm, ammo: w.ammo }))
  const p = PROPULSION[sys.prop]
  return { layers, gun: { name: '근접 방어포', pk: GUNS[sys.gun].pk }, fuel: p.fuel, dash: p.dash }
}

// 대항군 방어(게임용 가정, 실제 체계 아님)
export const RED_DEFENSE = {
  rdd: { layers: [{ id: 'rarea', name: '함대공', role: 'area', range: 2, pkAir: 0.5, pkTbm: 0, ammo: 3 }], gun: { name: '근접 방어포', pk: 0.35 } },
  rff: { layers: [{ id: 'rpoint', name: '단거리 대공', role: 'point', range: 0, pkAir: 0.5, pkTbm: 0, ammo: 3 }], gun: { name: '근접 방어포', pk: 0.35 } },
  rpc: { layers: [], gun: { name: '근접 방어포', pk: 0.3 } },
  rss: { layers: [], gun: null },
  rcg: { layers: [{ id: 'rarea', name: '장거리 함대공', role: 'area', range: 3, pkAir: 0.55, pkTbm: 0, ammo: 4 }, { id: 'rpoint', name: '단거리 대공', role: 'point', range: 0, pkAir: 0.45, pkTbm: 0, ammo: 3 }], gun: { name: '근접 방어포', pk: 0.35 } },
  rddh: { layers: [{ id: 'rpoint', name: '단거리 대공', role: 'point', range: 0, pkAir: 0.45, pkTbm: 0, ammo: 3 }], gun: { name: '근접 방어포', pk: 0.35 } },
  rcl: { layers: [{ id: 'rpoint', name: '단거리 대공', role: 'point', range: 0, pkAir: 0.45, pkTbm: 0, ammo: 2 }], gun: { name: '근접 방어포', pk: 0.3 } },
  rfac: { layers: [], gun: { name: '기관포', pk: 0.15 } },
  rssn: { layers: [], gun: null },
  raip: { layers: [], gun: null },
  rssk: { layers: [], gun: null },
}
