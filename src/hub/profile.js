// 게임 센터 통합 기록: 각 게임이 이미 쓰는 저장값을 읽기만 한다(다른 게임의 저장 형식은 바꾸지 않는다).
import { courses as dockCourses } from '../dock-jump/courses.js'
import { shipPlans } from '../dock-jump/fleet.js'
import { courses as diveCourses } from '../deep-dive/courses.js'
import { subPlans } from '../deep-dive/fleet.js'
import { themes } from '../sub-mission/missions.js'

export const saveKeys = {
  dock: 'dock-jump-save-v3',
  dive: 'deep-dive-save-v1',
  team: 'sub-mission-badges-v1',
}

function parse(storage, key) {
  try { return JSON.parse(storage.getItem(key)) ?? null } catch { return null }
}

function complete(plans, fleet) {
  return plans.filter((plan) => Array.isArray(fleet?.[plan.id]) && plan.parts.every((part) => fleet[plan.id].includes(part.id)))
}

function bestTimes(list, records) {
  return list.map(({ id, title, target }) => ({ id, title, target, time: Number.isFinite(records?.[id]?.time) ? records[id].time : null }))
}

export const ranks = [
  [0, '견학생'],
  [3, '설계 인턴'],
  [7, '설계 엔지니어'],
  [12, '책임 설계자'],
  [17, '함정 수석 설계자'],
]

/** storage: localStorage와 같은 getItem을 가진 객체 */
export function readProfile(storage) {
  const dock = parse(storage, saveKeys.dock)
  const dive = parse(storage, saveKeys.dive)
  const team = parse(storage, saveKeys.team) ?? {}
  const surface = complete(shipPlans, dock?.fleet)
  const subs = complete(subPlans, dive?.fleet)
  const fields = Object.keys(themes).filter((key) => team[key])
  const calm = fields.filter((key) => team[key].calm).length
  const stars = fields.reduce((sum, key) => sum + (Number(team[key].stars) || 0), 0)
  const dockTimes = bestTimes(dockCourses, dock?.records)
  const diveTimes = bestTimes(diveCourses, dive?.records)
  const cleared = [...dockTimes, ...diveTimes].filter(({ time }) => time !== null)
  const beatTarget = cleared.filter(({ time, target }) => time <= target).length
  // 점수: 컬렉션 1척 2점, 설계 분야 1개 2점, 코스 완주 1점, 목표 기록 1점, 침착한 대응 메달 1점
  const points = surface.length * 2 + subs.length * 2 + fields.length * 2 + cleared.length + beatTarget + calm
  const rank = [...ranks].reverse().find(([min]) => points >= min)[1]
  const next = ranks.find(([min]) => min > points)
  return {
    surface: { have: surface.map(({ name }) => name), total: shipPlans.length },
    subs: { have: subs.map(({ short }) => short), total: subPlans.length },
    team: { have: fields.map((key) => `${themes[key].role}설계`), total: Object.keys(themes).length, stars, calm },
    dockTimes, diveTimes,
    points, rank, nextRank: next ? { at: next[0], name: next[1] } : null,
    maxPoints: (shipPlans.length + subPlans.length + Object.keys(themes).length) * 2 + (dockCourses.length + diveCourses.length) * 2 + Object.keys(themes).length,
  }
}
