// 함대 작전 시뮬레이터 데이터. 모든 함명은 가상이고, 능력치는 게임용 추상값이다(실제 성능·전술 아님).
// 함형 길이·폭 등 외형 비율만 공개 개요 수준을 참고했다(잠수함은 src/submarine/classes.js 출처 참고).
// 수상함 전무장·기장 선택지는 systems.js(공개 자료 출처 포함).
import { SPECS } from './specs.js'
import { DEFAULT_SYSTEMS, normalizeSystems, systemsCost, systemsMods } from './systems.js'

import { SEA_MISSIONS } from './sea-missions.js'
export const BUDGET = 110
export const MAX_SHIPS = 4

export const STAT_INFO = {
  hp: ['내구', '무력화 판정까지 버티는 피해량'],
  move: ['기동', '한 턴에 움직이는 칸 수'],
  radar: ['레이더', '수상 표적을 찾는 거리(칸)'],
  sonar: ['소나', '잠수함을 찾는 거리(칸). 수상 표적도 이만큼 들려요'],
  stealth: ['정숙', '상대가 나를 찾는 거리를 이만큼 줄여요'],
  atkS: ['대함', '수상 표적에 주는 피해'],
  atkU: ['대잠', '잠수함에 주는 피해'],
  range: ['사거리', '대함 공격이 닿는 거리(칸)'],
  def: ['방어', '수상함이 쏜 대함 공격 피해를 줄여요(어뢰는 못 막음)'],
}

export const HULLS = {
  ddg: {
    id: 'ddg', kind: 'surface', name: '구축함 HDX-8200급', short: 'HDX-8200', role: '방공·지휘', cost: 14, systems: true,
    blurb: '전투체계와 함대공 유도탄으로 함대의 우산이 돼요. 탄도탄 요격도 설계하기 나름이에요.',
    base: { hp: 10, move: 2, radar: 4, sonar: 2, stealth: 0, quiet: 0, atkS: 4, atkU: 2, range: 4, rangeU: 2, def: 2 },
    slots: ['radar', 'asw'], tint: '#5fb3ff', group: 'combat',
    look: { length: 15.5, beam: 2.0 },
  },
  dda: {
    id: 'dda', kind: 'surface', name: '스텔스 구축함 HDX-4400급', short: 'HDX-4400', role: '다목적', cost: 11, systems: true,
    blurb: '각지고 매끈한 스텔스 선체의 다목적 구축함. 방공·대함·대잠을 고루 해요.',
    base: { hp: 9, move: 3, radar: 4, sonar: 3, stealth: 0, quiet: 0, atkS: 4, atkU: 3, range: 4, rangeU: 2, def: 1 },
    slots: ['radar', 'asw'], tint: '#9fb8ff', group: 'combat',
    look: { length: 14.0, beam: 1.75 },
  },
  ffg: {
    id: 'ffg', kind: 'surface', name: '호위함 HFF-3500급', short: 'HFF-3500', role: '대잠·호위', cost: 9, systems: true,
    blurb: '소나와 헬기로 숨은 잠수함을 찾아내요. 조용한 추진 방식을 고르면 잠수함이 더 못 찾아요.',
    base: { hp: 8, move: 3, radar: 3, sonar: 4, stealth: 0, quiet: 0, atkS: 3, atkU: 4, range: 3, rangeU: 2, def: 1 },
    slots: ['radar', 'asw'], tint: '#7fe3c7', group: 'combat',
    look: { length: 12.2, beam: 1.6 },
  },
  // 아래 넷은 전무장·기장 선택 없이 함종 고유 장비(kit)를 쓴다. kit.defense는 대함 유도탄 요격 층(게임용 가정).
  fs: {
    id: 'fs', kind: 'surface', name: '초계함 HFC-3200급', short: 'HFC-3200', role: '연안 다목적', cost: 7, group: 'combat',
    blurb: '호위함보다 작고 값싼 연안 전투함. 디젤 4기로 오래 버티고, 함대함·대잠을 조금씩 해요.',
    base: { hp: 7, move: 3, radar: 3, sonar: 3, stealth: 0, quiet: 0, atkS: 3, atkU: 3, range: 3, rangeU: 2, def: 1 },
    slots: ['vls', 'asw', 'ciws'], tint: '#8fd0ff',
    kit: { fuel: 1, dash: 1, defense: { layers: [{ id: 'fsam', name: '단거리 함대공', role: 'point', range: 0, pkAir: 0.5, pkTbm: 0, ammo: 3 }], gun: { name: '근접 방어포', pk: 0.35 } } },
    look: { length: 11.2, beam: 1.45 },
  },
  opv: {
    id: 'opv', kind: 'surface', name: '원해경비함 HOP-2400급', short: 'HOP-2400', role: '감시·경비', cost: 5, group: 'patrol',
    blurb: '유도탄 없이 함포와 헬기·무인기로 넓은 바다를 오래 지켜요. 싸게 많이 띄워 눈을 늘리는 배예요.',
    base: { hp: 6, move: 3, radar: 4, sonar: 2, stealth: 0, quiet: 0, atkS: 2, atkU: 1, range: 2, rangeU: 1, def: 0 },
    slots: ['radar', 'asw', 'engine'], tint: '#b7d77a',
    kit: { fuel: 2, dash: 1, defense: { layers: [], gun: { name: '30mm 원격 무장', pk: 0.25 } } },
    look: { length: 9.4, beam: 1.4 },
  },
  cg: {
    id: 'cg', kind: 'surface', name: '해양경찰 경비함 HCG-3000급', short: 'HCG-3000', role: '구조·단속', cost: 4, group: 'patrol',
    blurb: '군함이 아닌 해양경찰 배예요. 빠르고, 다친 아군을 구조·응급 수리해요. 무장은 경비용뿐이에요.',
    base: { hp: 6, move: 4, radar: 4, sonar: 1, stealth: 0, quiet: 0, atkS: 1, atkU: 0, range: 1, rangeU: 0, def: 0 },
    slots: ['radar', 'engine'], tint: '#ffffff',
    kit: { fuel: 2, dash: 1, defense: { layers: [], gun: null } },
    look: { length: 11.0, beam: 1.45 },
  },
  aor: {
    id: 'aor', kind: 'surface', name: '군수지원함 HAO-26000급', short: 'HAO-26000', role: '해상 보급', cost: 6, group: 'support',
    blurb: '함대의 주유소이자 창고. 싸우진 못하지만 옆에 붙은 아군에게 매 턴 탄약·연료를 다시 채워 줘요.',
    base: { hp: 12, move: 2, radar: 3, sonar: 1, stealth: 0, quiet: 0, atkS: 0, atkU: 0, range: 0, rangeU: 0, def: 0 },
    slots: ['ciws', 'engine'], tint: '#ffb86b',
    kit: { fuel: 0, dash: 0, defense: { layers: [], gun: { name: '원격 무장', pk: 0.2 } } },
    look: { length: 16.5, beam: 2.3 },
  },
  ff1: {
    id: 'ff1', kind: 'surface', name: '호위함 HFF-2200급(1세대)', short: 'HFF-2200', role: '고속 포격', cost: 6, group: 'combat',
    blurb: '첫 국산 호위함을 본뜬 가상 함. 헬기는 없지만 가스터빈으로 아주 빠르고, 앞뒤 함포 2문으로 몰아쳐요.',
    base: { hp: 7, move: 4, radar: 3, sonar: 3, stealth: 0, quiet: 0, atkS: 3, atkU: 3, range: 3, rangeU: 2, def: 0 },
    slots: ['vls', 'asw', 'engine'], tint: '#a9c7e0',
    kit: { fuel: 2, dash: 1, defense: { layers: [], gun: { name: '30mm 쌍열포', pk: 0.3 } } },
    look: { length: 10.2, beam: 1.25 },
  },
  ffe: {
    id: 'ffe', kind: 'surface', name: '수출형 호위함 HDF-2600급', short: 'HDF-2600', role: '대잠·대함', cost: 7, group: 'combat',
    blurb: '해외에 수출한 2,600톤급 호위함을 본뜬 가상 함. 작은 몸집에 헬기·어뢰·함대함을 고루 실었어요.',
    base: { hp: 7, move: 3, radar: 3, sonar: 4, stealth: 0, quiet: 0, atkS: 3, atkU: 3, range: 3, rangeU: 2, def: 1 },
    slots: ['vls', 'asw', 'ciws'], tint: '#86c4e8',
    kit: { fuel: 1, dash: 1, defense: { layers: [{ id: 'mistral', name: '단거리 함대공', role: 'point', range: 0, pkAir: 0.45, pkTbm: 0, ammo: 2 }], gun: { name: '30mm 원격 무장', pk: 0.25 } } },
    look: { length: 10.6, beam: 1.4 },
  },
  ml: {
    id: 'ml', kind: 'surface', name: '기뢰부설함 HML-4000급', short: 'HML-4000', role: '기뢰 봉쇄', cost: 8, group: 'special',
    blurb: '바다 길목에 기뢰를 깔아 적이 못 지나가게 해요. 대잠 장비와 함대공 유도탄도 있어요.',
    base: { hp: 9, move: 3, radar: 3, sonar: 4, stealth: 0, quiet: 0, atkS: 2, atkU: 3, range: 2, rangeU: 2, def: 1 },
    slots: ['asw', 'ciws', 'engine'], tint: '#d6a8ff',
    kit: { fuel: 1, dash: 1, defense: { layers: [{ id: 'mlsam', name: '해궁', role: 'point', range: 1, pkAir: 0.6, pkTbm: 0, ammo: 3 }], gun: null } },
    look: { length: 11.0, beam: 1.65 },
  },
  lst: {
    id: 'lst', kind: 'surface', name: '상륙함 HLS-4900급', short: 'HLS-4900', role: '상륙·거점', cost: 7, group: 'special',
    blurb: '병력 300명과 상륙정을 싣는 배. 튼튼하고, 상륙정·헬기로 근처 아군을 지원해요.',
    base: { hp: 11, move: 3, radar: 3, sonar: 1, stealth: 0, quiet: 0, atkS: 1, atkU: 0, range: 1, rangeU: 0, def: 1 },
    slots: ['ciws', 'engine'], tint: '#e8c27a',
    kit: { fuel: 1, dash: 1, defense: { layers: [{ id: 'lstsam', name: '해궁', role: 'point', range: 0, pkAir: 0.6, pkTbm: 0, ammo: 2 }], gun: { name: '40mm 쌍열포', pk: 0.3 } } },
    look: { length: 12.2, beam: 1.85 },
  },
  ath: {
    id: 'ath', kind: 'surface', name: '훈련함 HTS-4300급', short: 'HTS-4300', role: '훈련·의무', cost: 5, group: 'special',
    blurb: '사관생도를 태우는 훈련함이자 병원선. 수술실이 있어 크게 다친 아군도 살려요.',
    base: { hp: 9, move: 3, radar: 3, sonar: 1, stealth: 0, quiet: 0, atkS: 1, atkU: 0, range: 2, rangeU: 0, def: 0 },
    slots: ['radar', 'engine'], tint: '#9fe0b0',
    kit: { fuel: 1, dash: 1, defense: { layers: [], gun: { name: '40mm 함포', pk: 0.25 } } },
    look: { length: 13.2, beam: 2.3 },
  },
  aoe: {
    id: 'aoe', kind: 'surface', name: '고속전투지원함 HAO-10000급', short: 'HAO-10000', role: '고속 보급', cost: 8, group: 'support',
    blurb: '함대를 따라 빠르게 달리는 보급함. 근접 방어포까지 있어 군수지원함보다 비싸지만 함께 움직이기 좋아요.',
    base: { hp: 12, move: 3, radar: 3, sonar: 1, stealth: 0, quiet: 0, atkS: 0, atkU: 0, range: 0, rangeU: 0, def: 1 },
    slots: ['ciws', 'engine'], tint: '#ffc98a',
    kit: { fuel: 1, dash: 1, defense: { layers: [], gun: { name: '근접 방어포', pk: 0.35 } } },
    look: { length: 17.2, beam: 2.3 },
  },
  ss18: {
    id: 'ss18', kind: 'sub', name: '잠수함 HDS-1800급', short: 'HDS-1800', role: '연안 매복', cost: 18, subClass: 'k1800',
    blurb: '작고 조용한 연안용 잠수함. 공기불요추진(AIP) 개념으로 오래 숨어 있다가 가까이서 어뢰를 쏴요.',
    base: { hp: 5, move: 2, radar: 0, sonar: 3, stealth: 2, atkS: 3, atkU: 3, range: 2, rangeU: 2, def: 0 },
    slots: ['tiles', 'bowSonar', 'torpedo', 'battery'], tint: '#8fe3a8', tails: true, group: 'sub',
  },
  ss: {
    id: 'ss', kind: 'sub', name: '잠수함 HDS-3000급', short: 'HDS-3000', role: '은밀 타격', cost: 26, subClass: 'k3000',
    blurb: '보이지 않는 곳에서 다가가 어뢰로 방어를 무시하고 때려요. 쏘면 위치가 드러나요.',
    base: { hp: 7, move: 2, radar: 0, sonar: 4, stealth: 1, atkS: 4, atkU: 3, range: 2, rangeU: 2, def: 0 },
    slots: ['tiles', 'bowSonar', 'torpedo', 'battery'], tint: '#ffd166', tails: true, group: 'sub',
  },
  ssn: {
    id: 'ssn', kind: 'sub', name: '차세대 원자력 잠수함 HDS-N급', short: 'HDS-N', role: '장거리 은밀', cost: 34, subClass: 'n',
    blurb: '더 큰 선체에 더 좋은 소나와 기동력. 차세대 개념을 가정한 가상 함이에요.',
    base: { hp: 8, move: 3, radar: 0, sonar: 5, stealth: 1, atkS: 5, atkU: 4, range: 2, rangeU: 2, def: 0 },
    slots: ['tiles', 'bowSonar', 'torpedo', 'battery'], tint: '#c59bff', tails: true, group: 'sub',
  },
  ssx: {
    id: 'ssx', kind: 'sub', name: '첨단 잠수함 HDS-X급', short: 'HDS-X', role: '미래 개념', cost: 38, subClass: 'x',
    blurb: '낮은 세일과 각진 선체로 소리와 반사를 줄인 미래 개념 가상 함. 제원은 모두 가정이에요.',
    base: { hp: 8, move: 3, radar: 0, sonar: 5, stealth: 2, atkS: 5, atkU: 4, range: 3, rangeU: 2, def: 0 },
    slots: ['tiles', 'bowSonar', 'torpedo', 'battery'], tint: '#7fd0ff', tails: true, group: 'sub',
  },
}

for (const h of Object.values(HULLS)) if (SPECS[h.id]) h.spec = SPECS[h.id]

// 업그레이드: Lv.1 4점, Lv.2 +5점. 효과는 레벨별 누적.
export const UPGRADE_COST = [0, 4, 9]
export const UPGRADES = {
  radar: { name: '다기능 레이더', area: '마스트', lv: [{ radar: 1 }, { radar: 2 }], note: '면 배열 레이더를 키워 더 멀리 봐요' },
  vls: { name: '수직발사관', area: '앞 갑판', lv: [{ atkS: 1 }, { atkS: 2, range: 1 }], note: '발사관 셀을 늘려 대함 화력·사거리 증가' },
  ciws: { name: '근접 방어', area: '상부 구조', lv: [{ def: 1 }, { def: 2 }], note: '근접 방어 체계를 늘려 대함 피해 감소' },
  asw: { name: '소나·헬기', area: '선수·비행갑판', lv: [{ sonar: 1, atkU: 1 }, { sonar: 2, atkU: 2 }], note: '선수 소나와 함재 헬기로 대잠 능력 증가' },
  engine: { name: '추진·발전', area: '기관실', lv: [{ hp: 1 }, { hp: 2, move: 1 }], note: '구획 보강(내구)과 Lv.2에서 기동 +1' },
  tiles: { name: '흡음 타일', area: '선체 외판', lv: [{ stealth: 1 }, { stealth: 2 }], note: '선체를 덮어 상대 소나 탐지 거리 감소' },
  bowSonar: { name: '선수 소나', area: '선수', lv: [{ sonar: 1 }, { sonar: 2 }], note: '더 멀리서 듣고 먼저 찾아요' },
  torpedo: { name: '어뢰 체계', area: '어뢰실', lv: [{ atkS: 1, atkU: 1 }, { atkS: 2, atkU: 1, range: 1 }], note: '피해 증가, Lv.2에서 사거리 +1' },
  battery: { name: '축전지·동력', area: '배터리실', lv: [{ hp: 1 }, { hp: 1, move: 1 }], note: '오래 잠항, Lv.2에서 기동 +1' },
}

// 잠수함 선미 타 형식(설계 선택, 업그레이드 아님): 十자타는 정숙 +1, X타는 기동 +1(딥 다이브와 같은 가정).
export const TAILS = {
  plus: { name: '十자타', mod: { stealth: 1 }, note: '단순한 구조, 조용함 +1' },
  x: { name: 'X타', mod: { move: 1 }, note: '조종면 4개 협조, 기동 +1' },
}

export function shipCost(ship) {
  const hull = HULLS[ship.hull]
  const ups = Object.entries(ship.up ?? {}).filter(([slot]) => hull.slots.includes(slot))
  return hull.cost + ups.reduce((sum, [, lv]) => sum + UPGRADE_COST[lv], 0) + (hull.systems ? systemsCost(ship.hull, sysOf(ship)) : 0)
}

/** 수상함의 전무장·기장 선택(없으면 기본값). */
export function sysOf(ship) {
  return HULLS[ship.hull]?.systems ? normalizeSystems(ship.hull, ship.sys) : undefined
}

export function fleetCost(fleet) {
  return fleet.reduce((sum, ship) => sum + shipCost(ship), 0)
}

function addMods(stats, mod) {
  for (const [k, v] of Object.entries(mod)) stats[k] = (stats[k] ?? 0) + v
}

/** 설계 → 능력치. withUpgrades=false면 선체·타 형식만(업그레이드 효과를 따로 세기 위해). */
export function shipStats(ship, withUpgrades = true) {
  const hull = HULLS[ship.hull]
  const stats = { quiet: 0, ...hull.base }
  if (hull.systems) addMods(stats, systemsMods(ship.hull, sysOf(ship)))
  if (hull.tails) addMods(stats, TAILS[ship.tail ?? (hull.subClass === 'n' ? 'x' : 'plus')].mod)
  if (withUpgrades) {
    for (const [slot, lv] of Object.entries(ship.up ?? {})) if (lv > 0 && hull.slots.includes(slot)) addMods(stats, UPGRADES[slot].lv[lv - 1])
  }
  return stats
}

export const DEFAULT_FLEET = [
  { hull: 'ddg', up: {}, sys: { ...DEFAULT_SYSTEMS.ddg }, name: '한빛' },
  { hull: 'ffg', up: { asw: 1 }, sys: { ...DEFAULT_SYSTEMS.ffg }, name: '누리' },
  { hull: 'ss', up: { tiles: 1 }, tail: 'plus', name: '해솔' },
]

export const SHIP_NAMES = ['한빛', '누리', '해솔', '가람', '온새', '다솜', '마루', '아라']

// 대항군(훈련용 가상 적). 같은 선체 모델을 붉은 표식으로 쓴다.
const RED = {
  rdd: { hull: 'ddg', name: '대항 구축함', stats: { quiet: 0, hp: 10, move: 3, radar: 5, sonar: 3, stealth: 0, atkS: 5, atkU: 2, range: 4, rangeU: 2, def: 2 } },
  rff: { hull: 'ffg', name: '대항 호위함', stats: { quiet: 0, hp: 8, move: 3, radar: 4, sonar: 5, stealth: 0, atkS: 4, atkU: 3, range: 3, rangeU: 2, def: 1 } },
  rpc: { hull: 'fs', name: '대항 초계함', stats: { quiet: 0, hp: 6, move: 3, radar: 4, sonar: 3, stealth: 0, atkS: 3, atkU: 2, range: 3, rangeU: 2, def: 0 } },
  rss: { hull: 'ss', name: '대항 잠수함', stats: { quiet: 0, hp: 7, move: 2, radar: 0, sonar: 4, stealth: 2, atkS: 4, atkU: 3, range: 2, rangeU: 2, def: 0 } },
}

export const MISSIONS = [
  {
    id: 'buoys', title: '해역 거점 확보 훈련', rank: '기본', rounds: 8, cols: 13, rows: 9,
    brief: '부표 세 곳(A·B·C) 옆 1칸 안에 우리 함만 있으면 턴이 끝날 때 1점. 8턴 뒤 점수가 높거나 대항군을 모두 무력화하면 승리예요.',
    land: ['4,3', '5,3', '4,4', '8,5', '8,6', '7,6', '2,7', '10,1', '3,0', '9,8', '11,4'],
    buoys: [{ c: 6, r: 1, label: 'A' }, { c: 6, r: 4, label: 'B' }, { c: 6, r: 7, label: 'C' }],
    spawns: [{ c: 0, r: 3 }, { c: 1, r: 5 }, { c: 0, r: 1 }, { c: 0, r: 7 }],
    red: [
      { type: 'rdd', at: { c: 12, r: 3 } },
      { type: 'rff', at: { c: 11, r: 6 } },
      { type: 'rss', at: { c: 12, r: 5 } },
    ],
  },
  {
    id: 'escort', title: '해협 호송 훈련', rank: '도전', rounds: 10, cols: 13, rows: 9,
    brief: '화물선 두 척이 해협을 지나 동쪽 항구(★)로 가요. 10턴 안에 한 척 이상 도착시키면 성공, 두 척 다 도착하면 완벽해요.',
    land: ['4,0', '5,0', '4,1', '5,2', '7,5', '7,6', '8,6', '6,7', '7,8', '9,1', '10,1', '2,6', '11,7'],
    buoys: [],
    port: { c: 12, r: 4 },
    convoy: [
      { name: '화물선 1호', at: { c: 0, r: 4 } },
      { name: '화물선 2호', at: { c: 0, r: 3 } },
    ],
    spawns: [{ c: 1, r: 5 }, { c: 1, r: 2 }, { c: 0, r: 6 }, { c: 0, r: 1 }],
    red: [
      { type: 'rff', at: { c: 12, r: 1 } },
      { type: 'rff', at: { c: 11, r: 8 } },
      { type: 'rss', at: { c: 10, r: 3 } },
    ],
  },
]

// 캠페인 전용 작전(가상 해역 '청해'). 실제 국가·분쟁과 무관한 연합 훈련 설정이다.
MISSIONS.push(
  {
    id: 'rescue', title: '폭풍 속 구조 작전', rank: '도전', rounds: 8, cols: 13, rows: 9,
    brief: '조난 신호 세 곳(1·2·3)에 우리 함이 붙어 턴을 마치면 구조 완료. 두 곳 이상 구조하면 성공이에요. 3턴부터 폭풍으로 레이더가 약해져요.',
    land: ['3,2', '4,2', '3,6', '6,4', '7,4', '9,1', '9,7', '10,6', '1,4'],
    buoys: [],
    rescue: [{ c: 5, r: 0, label: '1' }, { c: 11, r: 4, label: '2' }, { c: 6, r: 8, label: '3' }],
    spawns: [{ c: 0, r: 3 }, { c: 0, r: 5 }, { c: 1, r: 2 }, { c: 1, r: 6 }],
    red: [
      { type: 'rff', at: { c: 12, r: 2 } },
      { type: 'rpc', at: { c: 11, r: 7 } },
      { type: 'rdd', at: { c: 8, r: 0 } },
    ],
    events: [
      { round: 1, type: 'radio', who: 'ctrl', text: '청해 관제: 연합 훈련 중단! 폭풍 전선에서 조난 신호 세 건. 가장 가까운 함대가 구조를 맡는다.' },
      { round: 3, type: 'storm', amount: 2, until: 6, who: 'xo', text: '폭풍 진입. 파도에 레이더가 묻혀요. 3턴간 모든 함의 레이더 -2!' },
      { round: 6, type: 'radio', who: 'xo', text: '폭풍이 걷혔습니다. 레이더 정상화.' },
    ],
  },
  {
    id: 'hunt', title: '그림자 사냥', rank: '도전', rounds: 9, cols: 13, rows: 9,
    brief: '해협 어딘가에 대항군 잠수함 세 척이 숨어 있어요. 소나와 헬기로 찾아 9턴 안에 모두 무력화하세요.',
    land: ['3,0', '3,1', '6,3', '6,4', '7,5', '2,7', '10,2', '10,3', '11,8', '9,8'],
    buoys: [],
    spawns: [{ c: 0, r: 4 }, { c: 1, r: 3 }, { c: 1, r: 5 }, { c: 0, r: 2 }],
    red: [
      { type: 'rss', at: { c: 8, r: 1 } },
      { type: 'rss', at: { c: 9, r: 5 } },
      { type: 'rss', at: { c: 12, r: 6 } },
      { type: 'rpc', at: { c: 12, r: 1 } },
    ],
    events: [
      { round: 1, type: 'radio', who: 'yoon', text: '윤 팀장: 이번엔 눈이 아니라 귀로 싸우는 판이에요. 호위함 소나와 헬기를 믿어요.' },
      { round: 2, type: 'reveal', who: 'ctrl', text: '청해 관제: 해상초계기가 잠수함 한 척의 위치를 잠깐 잡았습니다!' },
    ],
  },
  {
    id: 'shield', title: '청해 방패', rank: '도전', rounds: 8, cols: 13, rows: 9,
    brief: '흑조 함대가 훈련용 탄도탄 표적을 청해 기지(◆)로 쏴요. 8턴 동안 기지 내구를 지키면 성공. 탄도탄은 SM-3(하늘 높이)·SM-6(떨어질 때)만 요격할 수 있어요.',
    land: ['0,0', '1,0', '0,1', '0,7', '0,8', '1,8', '4,2', '5,6', '8,3', '8,4', '10,7', '11,1'],
    buoys: [],
    base: { name: '청해 기지', at: { c: 1, r: 4 } },
    spawns: [{ c: 2, r: 3 }, { c: 2, r: 5 }, { c: 3, r: 4 }, { c: 1, r: 2 }],
    red: [
      { type: 'rff', at: { c: 12, r: 3 } },
      { type: 'rpc', at: { c: 12, r: 6 } },
      { type: 'rss', at: { c: 11, r: 5 } },
    ],
    events: [
      { round: 1, type: 'radio', who: 'ctrl', text: '청해 관제: 탄도탄 방어 훈련 개시. 표적탄이 기지로 날아온다. 대잠·대함 위협도 함께 막아라.' },
      { round: 2, type: 'radio', who: 'xo', text: '부함장: 발사 징후! 이번 턴이 끝나면 탄도탄 1발이 기지로 옵니다.' },
      { round: 2, type: 'ballistic', count: 1, aim: 'base' },
      { round: 4, type: 'radio', who: 'xo', text: '부함장: 2발 연속 발사 징후! SM-6 함은 기지 3칸 안에 두세요.' },
      { round: 4, type: 'ballistic', count: 2, aim: 'base' },
      { round: 6, type: 'reinforce', side: 'red', type2: 'rdd', at: { c: 12, r: 8 }, who: 'ctrl', text: '청해 관제: 흑조 구축함 증원. 대함미사일도 조심하라.' },
      { round: 7, type: 'radio', who: 'xo', text: '부함장: 마지막 일제 발사 징후! 3발입니다!' },
      { round: 7, type: 'ballistic', count: 3, aim: 'base' },
    ],
  },
  {
    id: 'finale', title: '청해 결전', rank: '최종', rounds: 10, cols: 13, rows: 9,
    brief: '흑조 함대 주력이 거점 세 곳을 노려요. 10턴 뒤 점수가 높거나 전원 무력화하면 승리. 3턴에 연합 호위함이 합류해요.',
    land: ['4,2', '4,3', '8,5', '8,6', '6,0', '2,7', '10,1', '11,4', '5,7'],
    buoys: [{ c: 6, r: 1, label: 'A' }, { c: 6, r: 4, label: 'B' }, { c: 7, r: 7, label: 'C' }],
    spawns: [{ c: 0, r: 3 }, { c: 1, r: 5 }, { c: 0, r: 1 }, { c: 0, r: 7 }],
    red: [
      { type: 'rdd', at: { c: 12, r: 3 } },
      { type: 'rdd', at: { c: 12, r: 6 } },
      { type: 'rff', at: { c: 11, r: 1 } },
      { type: 'rss', at: { c: 10, r: 5 } },
    ],
    events: [
      { round: 1, type: 'radio', who: 'xo', text: '부함장: 흑조 함대 주력 확인. 이번 훈련의 마지막 판입니다, 함장님.' },
      { round: 3, type: 'reinforce', side: 'blue', ship: { hull: 'ffg', up: { asw: 1 }, name: '연합 호위함' }, at: { c: 0, r: 4 }, who: 'ctrl', text: '청해 관제: 연합 호위함 1척 합류. 지휘권을 넘깁니다.' },
      { round: 5, type: 'reinforce', side: 'red', type2: 'rff', at: { c: 12, r: 8 }, who: 'xo', text: '부함장: 남동쪽에 흑조 증원 호위함! 거점 C를 조심하세요.' },
      { round: 6, type: 'radio', who: 'ctrl', text: '청해 관제: 흑조 탄도탄 표적 1발 발사 징후. 함대가 노려진다!' },
      { round: 6, type: 'ballistic', count: 1, aim: 'fleet' },
    ],
  },
)

// ── 지도 확장 + 가상 해군기지 ─────────────────────────────
// 원래 13×9 작전 구역을 서쪽 모항 해역 4열·동쪽 외해 8열·위아래 4행씩 넓혀 25×17로 만든다.
// 서쪽 끝에는 가상의 '청해 해군기지'(부두·방파제·등대)가 있고, 우리 함대는 기지 안 정박지에서 출항한다.
// 실제 기지의 배치와 무관한 게임용 가상 시설이다. 행은 짝수만큼 밀어야 육각 격자 모양이 그대로 유지된다.
export const MAP_SHIFT = { c: 4, r: 4 }
const EAST = 8 // 동쪽 외해(대항군 출발 해역)
const RED_PUSH = 6 // 대항군은 원래 자리보다 동쪽으로 더 멀리서 출발
const ROWS = 9 + MAP_SHIFT.r * 2
const H = 2 // 기지 칸을 지도 가운데로 내리는 행 이동(짝수)
const hk = (list) => list.map((k) => {
  const [c, r] = k.split(',').map(Number)
  return `${c},${r + H}`
})
const hc = (list) => list.map((x) => ({ ...x, r: x.r + H }))
const QUAY = hk(['0,4', '0,5', '0,6', '0,7', '0,8'])
export const HARBOR = {
  name: '청해 해군기지',
  quay: QUAY,
  coast: [
    ...Array.from({ length: ROWS }, (_, r) => `0,${r}`).filter((k) => !QUAY.includes(k)),
    '1,0', '1,1', '2,0', `1,${ROWS - 1}`, `1,${ROWS - 2}`, `2,${ROWS - 1}`,
  ],
  north: hk(['1,4', '2,4', '3,4', '3,5']),
  south: hk(['1,8', '2,8', '3,8', '3,7']),
  // 정박지(출항 위치). 이 칸에서 턴을 마치면 기지 정비로 내구 +1
  berths: hc([{ c: 2, r: 6 }, { c: 2, r: 5 }, { c: 2, r: 7 }, { c: 1, r: 6 }, { c: 1, r: 5 }, { c: 1, r: 7 }]),
  mouth: hc([{ c: 3, r: 6 }]),
}
HARBOR.breakwater = [...HARBOR.north, ...HARBOR.south]
export const HARBOR_REPAIR = 1
const ROUND_BONUS = 4

function seeded(a, b, seed) {
  const x = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453
  return x - Math.floor(x)
}
const nbrs = ({ c, r }) => {
  const q = c - (r - (r & 1)) / 2
  return [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([dq, dr]) => {
    const rr = r + dr
    return { c: q + dq + (rr - (rr & 1)) / 2, r: rr }
  })
}

/** 넓어진 바다에 섬을 흩뿌린다. 목표·출발 칸 둘레는 비우고, 모든 목표에 갈 수 있을 때만 섬을 둔다. */
function scatterIslands(m, keep, seed) {
  const land = new Set(m.land)
  const ok = (c) => c.c >= 0 && c.r >= 0 && c.c < m.cols && c.r < m.rows && !land.has(`${c.c},${c.r}`)
  const reachAll = () => {
    const seen = new Set([`${keep[0].c},${keep[0].r}`])
    const q = [keep[0]]
    while (q.length) {
      const c = q.pop()
      for (const n of nbrs(c)) if (ok(n) && !seen.has(`${n.c},${n.r}`)) { seen.add(`${n.c},${n.r}`); q.push(n) }
    }
    return keep.every((k) => seen.has(`${k.c},${k.r}`))
  }
  const near = new Set()
  for (const k of keep) for (const n of [k, ...nbrs(k)]) near.add(`${n.c},${n.r}`)
  const oldC0 = MAP_SHIFT.c
  const oldC1 = MAP_SHIFT.c + 13
  for (let r = 0; r < m.rows; r += 1) for (let c = 4; c < m.cols; c += 1) {
    const inside = c >= oldC0 && c < oldC1 && r >= MAP_SHIFT.r && r < MAP_SHIFT.r + 9
    const k = `${c},${r}`
    if (inside || land.has(k) || near.has(k)) continue
    // 작은 섬 무리: 씨앗 칸에 이웃 하나를 붙여 두 칸짜리 섬도 생긴다
    if (seeded(c, r, seed) > 0.085) continue
    const group = [{ c, r }]
    if (seeded(r, c, seed) < 0.5) group.push(nbrs({ c, r })[Math.floor(seeded(c + 9, r, seed) * 6)])
    const add = group.filter((g) => ok(g) && !near.has(`${g.c},${g.r}`))
    for (const g of add) land.add(`${g.c},${g.r}`)
    if (!reachAll()) for (const g of add) land.delete(`${g.c},${g.r}`)
  }
  m.land = [...land]
}

function expandMission(m, idx) {
  const sh = (v, dc = 0) => ({ ...v, c: v.c + MAP_SHIFT.c + dc, r: v.r + MAP_SHIFT.r })
  const shKey = (k) => {
    const [c, r] = k.split(',').map(Number)
    return `${c + MAP_SHIFT.c},${r + MAP_SHIFT.r}`
  }
  const oldRounds = m.rounds
  m.cols += MAP_SHIFT.c + EAST
  m.rows += MAP_SHIFT.r * 2
  m.rounds += ROUND_BONUS
  m.brief = m.brief.replaceAll(`${oldRounds}턴`, `${m.rounds}턴`) + ' 함대는 서쪽 해군기지에서 출항해요(정박지에서 턴을 마치면 내구 +1).'
  m.land = [...m.land.map(shKey), ...HARBOR.quay, ...HARBOR.coast, ...HARBOR.breakwater]
  m.harbor = HARBOR
  m.buoys = (m.buoys ?? []).map((v) => sh(v))
  // 호송 목적지 항구는 넓어진 지도의 동쪽 끝으로
  if (m.port) m.port = sh(m.port, EAST)
  // 화물선은 기지 어귀를 막지 않게 한 칸 더 바깥에서 출발
  if (m.convoy) m.convoy = m.convoy.map((x) => ({ ...x, at: sh(x.at, 1) }))
  if (m.rescue) m.rescue = m.rescue.map((v) => sh(v, v.c > 8 ? 4 : 0))
  if (m.base) m.base = { ...m.base, at: sh(m.base.at) }
  m.spawns = HARBOR.berths.slice(0, 4)
  m.red = m.red.map((x) => ({ ...x, at: sh(x.at, x.at.c >= 7 ? RED_PUSH : 2) }))
  m.events = (m.events ?? []).map((e) => {
    if (e.type !== 'reinforce') return e
    return { ...e, at: e.side === 'blue' ? { ...HARBOR.berths[4] } : sh(e.at, RED_PUSH) }
  })
  const keep = [HARBOR.berths[0], ...m.red.map((x) => x.at), ...m.buoys, ...(m.convoy ?? []).map((x) => x.at), ...(m.rescue ?? []), ...(m.port ? [m.port] : []), ...(m.base ? [m.base.at] : []),
    ...m.events.filter((e) => e.at).map((e) => e.at)]
  // 겹치는 출발 칸은 비우고(섬과 같은 칸이면 섬을 치움)
  m.land = m.land.filter((k) => !keep.some((x) => `${x.c},${x.r}` === k))
  scatterIslands(m, keep, idx + 1)
  return m
}
MISSIONS.forEach(expandMission)
// 한반도 주변 실제 해저지형 작전 5개(황해·남해·동해·동중국해·태평양). 자유 작전에서 고른다.
MISSIONS.push(...SEA_MISSIONS)

export const CAMPAIGN = [
  {
    mission: 'buoys', chapter: '1장', name: '첫 출항', budget: 90,
    intro: [
      ['yoon', '함장님, 우리 조선소에서 막 인도한 신조 함대입니다. 설계부터 시운전까지 저희 팀이 같이 만들었어요.'],
      ['xo', '첫 임무는 청해 연합 훈련. 흑조 함대(대항군)와 부표 세 곳을 두고 겨룹니다.'],
      ['yoon', '예산은 90점. 무엇을 키울지가 곧 함대의 성격이 돼요.'],
    ],
    win: [['xo', '첫 판 승리! 승조원들 사기가 하늘을 찌릅니다.']],
    lose: [['yoon', '괜찮아요. 시운전에서 고칠 점을 찾는 것도 설계의 일이에요. 다시 해 봐요.']],
  },
  {
    mission: 'escort', chapter: '2장', name: '바닷길', budget: 100,
    intro: [
      ['ctrl', '청해 관제: 훈련 시나리오 2단계. 화물선 두 척을 동쪽 항구까지 호위하라.'],
      ['xo', '흑조 잠수함이 해협 중간에 숨어 있을 겁니다. 대잠 능력을 챙기세요.'],
    ],
    win: [['ctrl', '청해 관제: 화물선 입항 확인. 바닷길이 열렸다.']],
    lose: [['xo', '화물선을 잃었습니다. 호위함을 화물선 가까이 붙여 보죠.']],
  },
  {
    mission: 'rescue', chapter: '3장', name: '폭풍의 밤', budget: 100,
    intro: [
      ['ctrl', '청해 관제: 긴급! 폭풍 전선에서 조난 신호. 훈련 대항군도 해역에 남아 있다.'],
      ['yoon', '폭풍이 오면 레이더가 약해져요. 소나나 기동력이 빛날 때예요.'],
    ],
    win: [['xo', '조난자 전원 무사합니다. 오늘 밤은 진짜 바다 사나이들이네요.']],
    lose: [['ctrl', '청해 관제: 구조가 늦었다. 다른 경로로 다시 시도하라.']],
  },
  {
    mission: 'hunt', chapter: '4장', name: '그림자 사냥', budget: 105,
    intro: [
      ['xo', '흑조 잠수함 세 척이 해협에 잠입했습니다. 보이지 않는 적이에요.'],
      ['yoon', '호위함 소나·헬기 업그레이드, 그리고 지휘 스킬 \'헬기 탐색\'을 아끼지 마세요.'],
    ],
    win: [['yoon', '소리로 싸워 이겼네요. 흡음 타일 하나, 소나 하나가 이렇게 커요.']],
    lose: [['xo', '그림자를 놓쳤습니다. 탐지 거리부터 다시 설계하죠.']],
  },
  {
    mission: 'shield', chapter: '5장', name: '청해 방패', budget: 110,
    intro: [
      ['ctrl', '청해 관제: 이번엔 하늘에서 온다. 훈련용 탄도탄 표적이 청해 기지를 노린다.'],
      ['yoon', '탄도탄은 아주 높이, 아주 빠르게 와요. 이지스 기준선 9 전투체계에 SM-3·SM-6를 실어야 막을 수 있어요.'],
      ['xo', 'SM-3는 하늘 높이에서 먼저, SM-6는 떨어지는 마지막 순간에. 두 번 기회가 있는 셈이죠.'],
    ],
    win: [['ctrl', '청해 관제: 기지 무사. 하늘의 방패가 증명됐다.'], ['yoon', '전투체계 하나, 유도탄 하나를 고르는 게 이렇게 커요.']],
    lose: [['xo', '기지가 뚫렸습니다. 기준선 9와 SM-3를 실은 구축함부터 설계하죠.']],
  },
  {
    mission: 'finale', chapter: '6장', name: '청해 결전', budget: 115,
    intro: [
      ['ctrl', '청해 관제: 최종 단계. 흑조 함대 주력이 거점을 노린다.'],
      ['xo', '함장님, 지금까지 배운 걸 전부 쏟아부을 시간입니다.'],
      ['yoon', '설계실에서 만든 함대가 바다에서 답을 할 거예요.'],
    ],
    win: [['ctrl', '청해 관제: 연합 훈련 종료. 최우수 함대로 선정되었다.'], ['yoon', '설계 → 생산 → 시운전 → 운용. 이 모든 걸 함께할 동료를 기다려요!']],
    lose: [['xo', '아쉽습니다. 함대 구성을 바꿔 다시 도전하죠.']],
  },
]

export const SPEAKERS = {
  xo: { name: '한 소령', role: '부함장', color: '#5fc3ff', mark: '한' },
  yoon: { name: '윤 팀장', role: '조선소 설계팀', color: '#7fe3c7', mark: '윤' },
  ctrl: { name: '청해 관제', role: '연합 훈련 통제', color: '#ffd166', mark: '관' },
}

export const RED_TYPES = RED

// 대항군 함종 추가(게임용 능력치, 실제 성능과 무관)
Object.assign(RED_TYPES, {
  rcg: { hull: 'dda', name: '대항 대형 구축함', stats: { quiet: 0, hp: 12, move: 2, radar: 6, sonar: 3, stealth: 0, atkS: 7, atkU: 3, range: 5, rangeU: 2, def: 2 } },
  rddh: { hull: 'lst', name: '대항 헬기 탑재함', stats: { quiet: 0, hp: 13, move: 2, radar: 5, sonar: 4, stealth: 0, atkS: 2, atkU: 5, range: 3, rangeU: 4, def: 2 } },
  rcl: { hull: 'ffe', name: '대항 미사일 호위함', stats: { quiet: 0, hp: 8, move: 3, radar: 4, sonar: 3, stealth: 0, atkS: 6, atkU: 2, range: 4, rangeU: 2, def: 1 } },
  rfac: { hull: 'opv', name: '대항 미사일 고속정', lookLen: 5.2, stats: { quiet: 0, hp: 4, move: 4, radar: 3, sonar: 0, stealth: 1, atkS: 3, atkU: 0, range: 3, rangeU: 0, def: 0 } },
  rssn: { hull: 'ssn', name: '대항 원자력 잠수함', stats: { quiet: 0, hp: 9, move: 3, radar: 0, sonar: 5, stealth: 2, atkS: 5, atkU: 4, range: 3, rangeU: 3, def: 0 } },
  raip: { hull: 'ss', name: '대항 AIP 잠수함', stats: { quiet: 0, hp: 7, move: 2, radar: 0, sonar: 5, stealth: 3, atkS: 4, atkU: 4, range: 2, rangeU: 2, def: 0 } },
  rssk: { hull: 'ss18', name: '대항 소형 잠수함', stats: { quiet: 0, hp: 5, move: 2, radar: 0, sonar: 3, stealth: 3, atkS: 3, atkU: 2, range: 2, rangeU: 2, def: 0 } },
})

// ── 대항군 함대 5종 ────────────────────────────────────
// 각 함대는 공개 보도·백과사전 수준으로 알려진 주변 해군의 '편성 특성'(방공 중심, 대형함·물량, 대함미사일·재래식 잠수함,
// 고속정 물량·연안 잠수함)을 게임용으로 본뜬 가상 함대다. 화면 이름은 가상이며,
// 실제 국가·함급 이름은 홍보팀 확인 전까지 SHOW_REAL_FORCES=false로 감춘다.
export const SHOW_REAL_FORCES = true
export const FACTIONS = {
  black: { name: '흑조 함대', short: '흑조', note: '균형 잡힌 기본 대항군', map: {}, extra: [] },
  cloud: {
    name: '백운 함대', short: '백운', note: '방공이 강한 구축함 + 아주 조용한 AIP 잠수함 + 헬기 탑재함(대잠)',
    map: { rdd: 'rdd', rff: 'rddh', rpc: 'rff', rss: 'raip' }, extra: [], airDefense: 1,
    real: '일본 해상자위대', realClasses: { rdd: '이지스 구축함(공고·아타고·마야급 계열)', rddh: '헬기 탑재 호위함(이즈모급 계열)', raip: '잠수함(소류·다이게이급 계열)' },
  },
  dragon: {
    name: '황룡 함대', short: '황룡', note: '대형 구축함과 많은 호위함·초계함, 원자력 잠수함',
    map: { rdd: 'rcg', rff: 'rff', rpc: 'rpc', rss: 'rssn' }, extra: ['rpc'],
    real: '중국 인민해방군 해군', realClasses: { rcg: '대형 구축함(055형 계열)', rff: '호위함(054A형 계열)', rpc: '초계함(056형 계열)', rssn: '원자력 잠수함(093형 계열)' },
  },
  polar: {
    name: '북극성 함대', short: '북극성', note: '강한 대함미사일을 단 호위함 + 조용한 재래식 잠수함',
    map: { rdd: 'rdd', rff: 'rcl', rpc: 'rcl', rss: 'raip' }, extra: [],
    real: '러시아 해군 태평양함대', realClasses: { rdd: '대잠 구축함(우달로이급 계열)', rcl: '호위함·초계함(고르시코프·스테레구시치급 계열)', raip: '잠수함(636.3 킬로급 계열)' },
  },
  storm: {
    name: '흑풍 함대', short: '흑풍', note: '미사일 고속정 물량 + 연안 소형 잠수함 + 신형 구축함 1척',
    map: { rdd: 'rcl', rff: 'rfac', rpc: 'rfac', rss: 'rssk' }, extra: ['rfac', 'rfac', 'rssk'],
    real: '북한 조선인민군 해군', realClasses: { rcl: '구축함(최현급 계열, 2025년 진수)', rfac: '미사일 고속정', rssk: '소형 잠수함(상어급 계열)' },
  },
}
// 공개 출처(국가명 표시 시 참고): https://en.wikipedia.org/wiki/Type_055_destroyer ,
// https://www.navalnews.com/naval-news/2025/04/heavily-armed-missile-destroyer-joins-north-korean-navy/
export const factionName = (id) => {
  const f = FACTIONS[id] ?? FACTIONS.black
  return SHOW_REAL_FORCES && f.real ? `${f.name}(${f.real})` : f.name
}

/** 작전의 대항군 편성을 함대 특성대로 바꾼다(추가 함은 원래 대항군 근처 빈 바다에). */
export function factionRed(mission, id) {
  const f = FACTIONS[id] ?? FACTIONS.black
  const list = mission.red.map((x) => ({ ...x, type: f.map[x.type] ?? x.type }))
  f.extra.forEach((type, i) => {
    const anchor = mission.red[i % mission.red.length].at
    list.push({ type, at: { c: anchor.c - 1 - Math.floor(i / mission.red.length), r: anchor.r + (i % 2 ? 2 : -2) }, extra: true })
  })
  return list
}

export const BASE_STATS = { quiet: 0, hp: 12, move: 0, radar: 4, sonar: 2, stealth: 0, atkS: 0, atkU: 0, range: 0, rangeU: 0, def: 1 }

export const CONVOY_STATS = { quiet: 0, hp: 9, move: 1, radar: 3, sonar: 0, stealth: 0, atkS: 0, atkU: 0, range: 0, rangeU: 0, def: 1 }

// 궁극기 지원기(대잠초계기) 2종. 외형·치수는 공개 자료 기준, 게임 능력치는 가정.
// 출처: 미 해군 Fact File P-3C Orion https://www.navy.mil/Resources/Fact-Files/Display-FactFiles/Article/2166367/p-3c-orion-and-ep-3-aries/
//       미 해군 Fact File P-8A Poseidon https://www.navy.mil/Resources/Fact-Files/Display-FactFiles/Article/2166300/p-8a-poseidon-multi-mission-maritime-aircraft-mma/
export const MPA_TYPES = {
  p3: {
    id: 'p3', name: '4발 터보프롭 초계기', real: 'P-3C 계열', radius: 4, torpedoes: 2, dmg: 4,
    blurb: '프로펠러 4개로 낮고 느리게 오래 떠 있어요. 넓은 구역(반경 4칸)을 소노부이로 훑어요. 꼬리 끝 막대는 잠수함 쇳덩이를 느끼는 자기탐지기(MAD)예요.',
    spec: { length: 35.6, span: 30.4, engine: '터보프롭 4발', speed: '최대 약 760km/h' },
  },
  p8: {
    id: 'p8', name: '쌍발 제트 초계기', real: 'P-8A 계열', radius: 3, torpedoes: 3, dmg: 4,
    blurb: '여객기를 바탕으로 한 제트기라 빨리 도착하고 무장을 많이 실어요(경어뢰 3발). 높은 고도에서 일하도록 MAD 막대 없이 레이더·소노부이에 기대요.',
    spec: { length: 39.5, span: 37.6, engine: '터보팬 2발', speed: '최대 약 900km/h' },
  },
}
