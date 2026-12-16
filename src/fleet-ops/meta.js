// 지휘관 성장·훈장·부스 순위(이 기기 localStorage에만 저장).
import { BUDGET, fleetCost } from './data.js'

const KEY = 'fleet-ops-save-v1'

export const RANKS = [
  [0, '훈련 함장'], [120, '소령 함장'], [320, '중령 전대장'], [650, '대령 전단장'], [1100, '제독'],
]

export const MEDALS = [
  { id: 'first', name: '첫 승리', text: '훈련에서 처음 이기기' },
  { id: 'flawless', name: '무손실', text: '한 척도 잃지 않고 승리' },
  { id: 'blitz', name: '전격전', text: '5턴 안에 승리' },
  { id: 'silent', name: '침묵의 사냥꾼', text: '잠수함 어뢰 3회 명중' },
  { id: 'frugal', name: '알뜰 설계', text: '예산 15점 이상 남기고 승리' },
  { id: 'convoy', name: '완벽 호송', text: '화물선 두 척 모두 입항' },
  { id: 'designer', name: '설계의 힘', text: '업그레이드로 더 준 피해·막은 피해 합계 8 이상' },
  { id: 'sgrade', name: 'S 등급', text: 'S 등급 받기' },
  { id: 'rescuer', name: '폭풍의 구조자', text: '조난 신호 세 곳 모두 구조' },
  { id: 'admiral', name: '청해의 별', text: '캠페인 6장 모두 승리' },
  { id: 'shield', name: '하늘의 방패', text: '한 판에 탄도탄 3발 요격' },
]

export function loadMeta() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (raw && typeof raw === 'object') return { xp: 0, wins: 0, plays: 0, medals: {}, unlocked: {}, board: [], campaign: {}, ...raw }
  } catch { /* 저장 없음 */ }
  return { xp: 0, wins: 0, plays: 0, medals: {}, unlocked: {}, board: [], campaign: {}, fleet: null }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(KEY, JSON.stringify(meta))
  } catch { /* 사생활 보호 모드 등 */ }
}

export function rankOf(xp) {
  let current = RANKS[0]
  let next = null
  for (const r of RANKS) {
    if (xp >= r[0]) current = r
    else if (!next) next = r
  }
  return { name: current[1], at: current[0], next }
}

/** 한 판 결과를 반영. 새로 받은 훈장·해금·경험치를 돌려준다. */
export function recordBattle(meta, state, gradeInfo, fleet, campaignIndex = null) {
  const { result, tally, mission, round } = state
  const earned = []
  const award = (id, cond) => {
    if (cond && !meta.medals[id]) {
      meta.medals[id] = new Date().toISOString().slice(0, 10)
      earned.push(MEDALS.find((m) => m.id === id))
    }
  }
  award('first', result.win)
  award('flawless', result.win && tally.losses === 0)
  award('blitz', result.win && round - 1 <= 5)
  award('silent', tally.subHits >= 3)
  award('frugal', result.win && BUDGET - fleetCost(fleet) >= 15)
  award('convoy', mission.convoy && result.arrived === result.convoy)
  award('designer', tally.bonusDamage + tally.blocked >= 8)
  award('sgrade', gradeInfo.letter === 'S')
  award('rescuer', mission.rescue && result.rescued === mission.rescue.length)
  if (result.win && campaignIndex != null) {
    const prev = meta.campaign[mission.id]
    if (!prev || 'SABC'.indexOf(gradeInfo.letter) < 'SABC'.indexOf(prev)) meta.campaign[mission.id] = gradeInfo.letter
  }
  award('admiral', Object.keys(meta.campaign).length >= 6)
  award('shield', (tally.bmdKills ?? 0) >= 3)
  const xp = gradeInfo.points + (result.win ? 40 : 10)
  const before = rankOf(meta.xp)
  meta.xp += xp
  meta.plays += 1
  if (result.win) meta.wins += 1
  const unlocks = []
  if (result.win && !meta.unlocked.ssn) {
    meta.unlocked.ssn = true
    unlocks.push('ssn')
  }
  const after = rankOf(meta.xp)
  saveMeta(meta)
  return { earned, xp, promoted: after.name !== before.name ? after.name : null, unlocks }
}

export function addToBoard(meta, entry) {
  meta.board.push({ ...entry, at: Date.now() })
  meta.board.sort((a, b) => b.points - a.points || a.at - b.at)
  meta.board = meta.board.slice(0, 10)
  saveMeta(meta)
  return meta.board.findIndex((e) => e.at === meta.board.find((x) => x.name === entry.name && x.points === entry.points)?.at)
}

export function boardRankFor(meta, points) {
  const better = meta.board.filter((e) => e.points > points).length
  return better < 10 ? better + 1 : null
}
