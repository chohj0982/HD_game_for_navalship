// 함대 작전 규칙(순수 함수). 화면·3D와 분리해 node --test와 밸런스 봇으로 검증한다.
// 규칙은 게임용 추상화다: 탐지 거리, 피해, 사거리는 칸 단위 정수이고 실제 무기 체계를 흉내 내지 않는다.
import { CONVOY_STATS, HULLS, RED_TYPES, shipStats } from './data.js'
import { distance, key, neighbors, same } from './hex.js'

export const other = (side) => (side === 'blue' ? 'red' : 'blue')

function blueUnit(ship, id, pos) {
  const hull = HULLS[ship.hull]
  const stats = shipStats(ship)
  return {
    id, side: 'blue', hull: ship.hull, kind: hull.kind, name: `${ship.name ?? hull.short}`, cls: hull.short,
    design: ship, stats, base: shipStats(ship, false), hp: stats.hp, pos: { ...pos },
    moved: false, acted: false, revealed: 0, disabled: false,
  }
}

function redUnit(typeId, id, n, pos) {
  const type = RED_TYPES[typeId]
  return {
    id, side: 'red', hull: type.hull, kind: HULLS[type.hull].kind, name: `${type.name} ${n}`, cls: type.name,
    stats: { ...type.stats }, base: { ...type.stats }, hp: type.stats.hp, pos: { ...pos },
    moved: false, acted: false, revealed: 0, disabled: false,
  }
}

export function newBattle(mission, fleet) {
  const units = []
  fleet.forEach((ship, i) => units.push(blueUnit(ship, `b${i}`, mission.spawns[i])))
  mission.red.forEach((entry, i) => units.push(redUnit(entry.type, `r${i}`, i + 1, entry.at)))
  for (const [i, ship] of (mission.convoy ?? []).entries()) {
    units.push({
      id: `c${i}`, side: 'blue', convoy: true, hull: 'cargo', kind: 'surface', name: ship.name, cls: '화물선',
      stats: { ...CONVOY_STATS }, base: { ...CONVOY_STATS }, hp: CONVOY_STATS.hp, pos: { ...ship.at },
      moved: true, acted: true, revealed: 0, disabled: false, arrived: false,
    })
  }
  const state = {
    mission, round: 1, phase: 'blue', units, score: { blue: 0, red: 0 }, over: false, result: null,
    owner: Object.fromEntries((mission.buoys ?? []).map((b) => [b.label, null])),
    rescued: {}, storm: null,
    reverts: [], skillsUsed: {},
    tally: { skills: 0, subHits: 0, bonusDamage: 0, blocked: 0, stealthSaves: 0, sensorSpots: 0, hits: 0, kills: 0, losses: 0, firstSpot: {} },
    log: [],
  }
  state.opening = runEvents(state)
  noteSensorSpots(state)
  return state
}

/** 시나리오 이벤트(무전·폭풍·증원·초계기 탐지). 이번 턴 시작에 해당하는 것을 적용하고 연출용 이벤트를 돌려준다. */
export function runEvents(state) {
  const out = []
  if (state.storm && state.round >= state.storm.until) {
    for (const { id, amount } of state.storm.applied) {
      const u = unitById(state, id)
      if (u) u.stats.radar += amount
    }
    state.storm = null
  }
  for (const ev of state.mission.events ?? []) {
    if (ev.round !== state.round) continue
    if (ev.type === 'storm') {
      const applied = []
      for (const u of alive(state)) {
        const cut = Math.min(ev.amount, u.stats.radar)
        if (cut > 0) {
          u.stats.radar -= cut
          applied.push({ id: u.id, amount: cut })
        }
      }
      state.storm = { until: ev.until, applied }
    } else if (ev.type === 'reinforce') {
      const spot = freeNear(state, ev.at)
      if (spot) {
        const n = state.units.length
        const unit = ev.side === 'blue' ? blueUnit(ev.ship, `b${n}`, spot) : redUnit(ev.type2, `r${n}`, n, spot)
        state.units.push(unit)
        out.push({ type: 'spawn', id: unit.id })
      }
    } else if (ev.type === 'reveal') {
      const sub = alive(state, 'red').find((u) => u.kind === 'sub' && !visibleTo(state, 'blue', u))
      if (sub) {
        sub.revealed = Math.max(sub.revealed, 1)
        out.push({ type: 'spot', id: sub.id })
      }
    }
    if (ev.text) {
      out.push({ type: 'story', who: ev.who, text: ev.text, kind: ev.type })
      state.log.push({ round: state.round, side: 'story', text: ev.text })
    }
  }
  return out
}

function freeNear(state, cell) {
  if (!isLand(state.mission, cell) && !unitAt(state, cell)) return cell
  for (const n of neighbors(cell)) if (!isLand(state.mission, n) && !unitAt(state, n)) return n
  return null
}

export const alive = (state, side) => state.units.filter((u) => !u.disabled && !u.arrived && (!side || u.side === side))
export const combatants = (state, side) => alive(state, side).filter((u) => !u.convoy)
export const unitById = (state, id) => state.units.find((u) => u.id === id)

export function isLand(mission, cell) {
  return cell.c < 0 || cell.r < 0 || cell.c >= mission.cols || cell.r >= mission.rows || mission.land.includes(key(cell))
}

// ── 해저지형(실제 해역 작전만). mission.depth = { 'c,r': 수심 m }. 수치 경계는 게임 가정이다. ──
export const SHOAL_DEPTH = 40
export const DEEP_DEPTH = 200
export const depthOf = (mission, cell) => mission.depth?.[key(cell)] ?? null

/** 잠수함이 잠항한 채 들어갈 수 없는 얕은 바다인지. */
export function isShoal(mission, cell) {
  const d = depthOf(mission, cell)
  return d != null && d < SHOAL_DEPTH
}

/** 이 함이 그 칸에 못 들어가는지: 육지, 그리고 잠수함에게는 얕은 바다. */
export function blockedFor(mission, unit, cell) {
  return isLand(mission, cell) || (unit?.kind === 'sub' && isShoal(mission, cell))
}

/** 깊은 바다(변온층 아래)에 숨은 잠수함의 추가 정숙. */
export function depthStealth(mission, target, cell = target.pos) {
  if (target.kind !== 'sub') return 0
  const d = depthOf(mission, cell)
  return d != null && d >= DEEP_DEPTH ? 1 : 0
}

export function unitAt(state, cell) {
  return alive(state).find((u) => same(u.pos, cell)) ?? null
}

/** viewer 함이 target을 찾는 거리. 잠수함은 소나로만, 수상함은 레이더·소나 중 긴 쪽. 상대 정숙만큼 줄고 최소 1. */
export function senseRange(viewerStats, target, targetStats = target.stats, extraStealth = 0) {
  const range = target.kind === 'sub' ? viewerStats.sonar : Math.max(viewerStats.radar, viewerStats.sonar)
  if (range <= 0) return 0
  return Math.max(1, range - targetStats.stealth - extraStealth)
}

export function visibleTo(state, side, target, { baseSensors = false, baseStealth = false } = {}) {
  if (target.side === side) return true
  if (target.revealed > 0) return true
  const targetStats = baseStealth ? target.base : target.stats
  const hide = depthStealth(state.mission, target)
  return alive(state, side).some((v) => distance(v.pos, target.pos) <= senseRange(baseSensors ? v.base : v.stats, target, targetStats, hide))
}

export function canHit(attacker, target, stats = attacker.stats) {
  if (target.kind === 'sub') return stats.atkU > 0 ? stats.rangeU : 0
  return stats.atkS > 0 ? stats.range : 0
}

/** 피해량. 수상함이 쏜 대함 공격만 방어로 줄고, 잠수함 어뢰와 대잠 공격은 그대로 들어간다. */
export function damage(attackerStats, attacker, target, targetStats = target.stats) {
  if (target.kind === 'sub') return Math.max(1, attackerStats.atkU)
  if (attacker.kind === 'sub') return Math.max(1, attackerStats.atkS)
  return Math.max(1, attackerStats.atkS - targetStats.def)
}

export function targetsFrom(state, unit, cell = unit.pos) {
  if (unit.convoy) return []
  return alive(state, other(unit.side)).filter((t) => {
    const reach = canHit(unit, t)
    return reach > 0 && distance(cell, t.pos) <= reach && visibleTo(state, unit.side, t)
  })
}

/** 움직일 수 있는 칸 → 거리. 육지는 못 지나고, 상대 함은 막고, 아군은 지나가되 멈추지 못한다. */
export function reachable(state, unit) {
  const out = new Map([[key(unit.pos), { cell: unit.pos, steps: 0, path: [unit.pos] }]])
  if (unit.moved || unit.acted) return out
  const seen = new Map([[key(unit.pos), [unit.pos]]])
  let frontier = [unit.pos]
  for (let step = 1; step <= unit.stats.move; step += 1) {
    const next = []
    for (const cell of frontier) {
      for (const n of neighbors(cell)) {
        const k = key(n)
        if (seen.has(k) || blockedFor(state.mission, unit, n)) continue
        const occupant = unitAt(state, n)
        if (occupant && occupant.side !== unit.side) continue
        const path = [...seen.get(key(cell)), n]
        seen.set(k, path)
        next.push(n)
        if (!occupant) out.set(k, { cell: n, steps: step, path })
      }
    }
    frontier = next
  }
  return out
}

export function moveUnit(state, unitId, cell) {
  const unit = unitById(state, unitId)
  const option = reachable(state, unit).get(key(cell))
  if (!option || state.over) return null
  unit.pos = { ...cell }
  unit.moved = true
  return { type: 'move', id: unit.id, path: option.path }
}

export function attack(state, unitId, targetId) {
  const unit = unitById(state, unitId)
  const target = unitById(state, targetId)
  if (!unit || !target || unit.acted || state.over) return null
  if (!targetsFrom(state, unit).includes(target)) return null
  const dmg = damage(unit.stats, unit, target)
  target.hp = Math.max(0, target.hp - dmg)
  unit.acted = true
  unit.moved = true
  if (unit.kind === 'sub') unit.revealed = 2
  const event = { type: 'attack', id: unit.id, target: target.id, dmg, weapon: weaponOf(unit, target), killed: false }
  if (unit.side === 'blue') {
    state.tally.hits += 1
    if (unit.kind === 'sub') state.tally.subHits += 1
    state.tally.bonusDamage += Math.max(0, dmg - damage(unit.base, unit, target))
  } else if (!target.convoy) {
    state.tally.blocked += Math.max(0, damage(unit.stats, unit, target, target.base) - dmg)
  }
  if (target.hp <= 0) {
    target.disabled = true
    event.killed = true
    if (unit.side === 'blue') state.tally.kills += 1
    else state.tally.losses += 1
  }
  state.log.push({ round: state.round, side: unit.side, text: `${unit.name} → ${target.name} ${dmg} 피해${event.killed ? ' · 무력화 판정' : ''}` })
  checkEnd(state)
  return event
}

export function weaponOf(unit, target) {
  if (unit.kind === 'sub') return 'torpedo'
  if (target.kind === 'sub') return 'asw'
  return 'missile'
}

export function waitUnit(state, unitId) {
  const unit = unitById(state, unitId)
  if (unit) {
    unit.moved = true
    unit.acted = true
  }
}

function noteSensorSpots(state) {
  for (const target of alive(state, 'red')) {
    const now = visibleTo(state, 'blue', target)
    if (now && !state.tally.firstSpot[target.id]) state.tally.firstSpot[target.id] = state.round
    if (now && target.revealed <= 0 && !visibleTo(state, 'blue', target, { baseSensors: true })) state.tally.sensorSpots += 1
  }
}

function checkEnd(state) {
  if (state.over) return
  if (combatants(state, 'red').length === 0) return finish(state, 'annihilate')
  if (combatants(state, 'blue').length === 0) return finish(state, 'wiped')
  if (state.mission.convoy && state.units.filter((u) => u.convoy && !u.disabled).length === 0) return finish(state, 'convoyLost')
}

function finish(state, reason) {
  state.over = true
  const convoy = state.units.filter((u) => u.convoy)
  const arrived = convoy.filter((u) => u.arrived).length
  let win
  if (reason === 'annihilate') win = !state.mission.convoy || convoy.some((u) => !u.disabled)
  else if (reason === 'wiped' || reason === 'convoyLost') win = false
  else if (reason === 'rescued') win = true
  else if (state.mission.rescue) win = Object.keys(state.rescued).length >= 2
  else if (state.mission.id === 'hunt') win = false
  else if (state.mission.convoy) win = arrived > 0
  else win = state.score.blue > state.score.red || (state.score.blue === state.score.red && state.tally.kills > state.tally.losses)
  state.result = { win, reason, arrived, convoy: convoy.length, rescued: Object.keys(state.rescued).length }
}

/** 부표 점령: 1칸 안에 한쪽 전투함만 있으면 그 편 점수 +1. */
function scoreBuoys(state) {
  const events = []
  for (const buoy of state.mission.buoys ?? []) {
    const near = (side) => combatants(state, side).some((u) => distance(u.pos, buoy) <= 1)
    const b = near('blue')
    const r = near('red')
    const owner = b && !r ? 'blue' : r && !b ? 'red' : null
    state.owner[buoy.label] = owner
    if (owner) {
      state.score[owner] += 1
      events.push({ type: 'score', side: owner, label: buoy.label })
    }
  }
  return events
}

function scoreRescue(state) {
  const events = []
  for (const point of state.mission.rescue ?? []) {
    if (state.rescued[point.label]) continue
    const near = (side) => combatants(state, side).some((u) => distance(u.pos, point) <= 1)
    if (near('blue') && !near('red')) {
      state.rescued[point.label] = state.round
      state.score.blue += 1
      events.push({ type: 'rescue', label: point.label })
      state.log.push({ round: state.round, side: 'blue', text: `조난 신호 ${point.label} 구조 완료` })
    }
  }
  if (state.mission.rescue && Object.keys(state.rescued).length === state.mission.rescue.length) finish(state, 'rescued')
  return events
}

function shortestStep(state, unit, goal) {
  const start = key(unit.pos)
  const prev = new Map([[start, null]])
  const queue = [unit.pos]
  while (queue.length) {
    const cell = queue.shift()
    if (same(cell, goal)) break
    for (const n of neighbors(cell)) {
      const k = key(n)
      if (prev.has(k) || blockedFor(state.mission, unit, n)) continue
      prev.set(k, cell)
      queue.push(n)
    }
  }
  if (!prev.has(key(goal))) return null
  let cell = goal
  while (prev.get(key(cell)) && !same(prev.get(key(cell)), unit.pos)) cell = prev.get(key(cell))
  return cell
}

function moveConvoy(state) {
  const events = []
  const port = state.mission.port
  for (const ship of state.units.filter((u) => u.convoy && !u.disabled && !u.arrived)) {
    const step = shortestStep(state, ship, port)
    if (!step) continue
    if (same(step, port)) {
      events.push({ type: 'move', id: ship.id, path: [ship.pos, step] })
      ship.pos = { ...step }
      ship.arrived = true
      events.push({ type: 'arrive', id: ship.id })
      state.log.push({ round: state.round, side: 'blue', text: `${ship.name} 항구 도착` })
      continue
    }
    if (unitAt(state, step)) continue
    events.push({ type: 'move', id: ship.id, path: [ship.pos, step] })
    ship.pos = { ...step }
  }
  return events
}

// ── 인공지능(대항군, 그리고 밸런스 봇) ──────────────────────────────

function planScore(state, unit, cell) {
  const side = unit.side
  const foes = alive(state, other(side))
  let best = 0
  let bestTarget = null
  for (const t of foes) {
    const reach = canHit(unit, t)
    if (!reach || distance(cell, t.pos) > reach || !visibleTo(state, side, t)) continue
    const dmg = damage(unit.stats, unit, t)
    let value = dmg * 10 + (dmg >= t.hp ? 30 : 0) + (t.convoy ? 18 : 0) + (t.kind === 'sub' ? 4 : 0)
    if (value > best) {
      best = value
      bestTarget = t
    }
  }
  let score = best
  const buoys = [...(state.mission.buoys ?? []), ...(state.mission.rescue ?? []).filter((p) => !state.rescued[p.label])]
  if (buoys.length) {
    const near = buoys.map((b) => distance(cell, b))
    const onAny = near.some((d) => d <= 1)
    score += onAny ? 14 : -Math.min(...near) * 2.2
  }
  if (state.mission.convoy) {
    if (side === 'red') {
      const ships = alive(state).filter((u) => u.convoy)
      if (ships.length) score -= Math.min(...ships.map((s) => distance(cell, s.pos))) * 2.6
    } else {
      const ships = alive(state).filter((u) => u.convoy)
      if (ships.length) score -= Math.max(0, Math.min(...ships.map((s) => distance(cell, s.pos))) - 1) * 2.4
    }
  }
  // 노출: 보이는 상대가 다음 턴에 때릴 수 있으면 감점(잠수함은 들키는 것 자체를 피한다)
  const fakeStats = unit.stats
  for (const f of foes) {
    if (f.convoy || !visibleTo(state, side, f)) continue
    const d = distance(cell, f.pos)
    if (unit.kind === 'sub') {
      if (d <= senseRange(f.stats, unit, fakeStats, depthStealth(state.mission, unit, cell))) score -= 9
    } else if (canHit(f, unit) && d <= canHit(f, unit) + f.stats.move) score -= 2.5
  }
  // 아직 아무도 안 보이면 상대 쪽으로 천천히
  if (!bestTarget && !buoys.length && !state.mission.convoy) score -= cell.c * (side === 'blue' ? -0.3 : 0.3)
  return { score, target: bestTarget }
}

/** 한 편의 모든 함을 자동으로 움직이고 쏜다. 이벤트 목록을 돌려준다. */
export function autoSide(state, side) {
  const events = []
  const order = combatants(state, side).sort((a, b) => (a.kind === 'sub') - (b.kind === 'sub'))
  for (const unit of order) {
    if (state.over || unit.disabled) continue
    let best = null
    for (const option of reachable(state, unit).values()) {
      const plan = planScore(state, unit, option.cell)
      const tie = option.steps * 0.01
      if (!best || plan.score - tie > best.score) best = { ...plan, score: plan.score - tie, option }
    }
    if (best && best.option.steps > 0) {
      const ev = moveUnit(state, unit.id, best.option.cell)
      if (ev) events.push(ev)
    }
    const targets = targetsFrom(state, unit)
    if (targets.length) {
      targets.sort((a, b) => planValue(unit, b) - planValue(unit, a))
      const ev = attack(state, unit.id, targets[0].id)
      if (ev) events.push(ev)
    }
    unit.moved = true
    unit.acted = true
  }
  return events
}

function planValue(unit, t) {
  const dmg = damage(unit.stats, unit, t)
  return dmg * 10 + (dmg >= t.hp ? 30 : 0) + (t.convoy ? 18 : 0)
}

/** 우리 턴 종료 → 호송 이동 → 대항군 턴 → 점수 → 다음 턴. 연출용 이벤트를 차례로 돌려준다. */
export function endTurn(state) {
  if (state.over) return []
  const events = []
  if (state.mission.convoy) events.push(...moveConvoy(state))
  checkEnd(state)
  // 대항군이 볼 수 있는 우리 잠수함 중, 흡음 타일 등 업그레이드 덕에 숨은 함을 센다.
  for (const sub of combatants(state, 'blue').filter((u) => u.kind === 'sub')) {
    if (!visibleTo(state, 'red', sub) && visibleTo(state, 'red', sub, { baseStealth: true })) state.tally.stealthSaves += 1
  }
  state.phase = 'red'
  events.push({ type: 'phase', side: 'red' })
  if (!state.over) events.push(...autoSide(state, 'red'))
  for (const u of state.units) if (u.revealed > 0) u.revealed -= 1
  for (const { id, stat, amount } of state.reverts) unitById(state, id).stats[stat] -= amount
  state.reverts = []
  if (!state.over) events.push(...scoreBuoys(state))
  if (!state.over) events.push(...scoreRescue(state))
  state.round += 1
  for (const u of alive(state)) {
    if (u.convoy) continue
    u.moved = false
    u.acted = false
  }
  if (!state.over && state.round > state.mission.rounds) finish(state, 'time')
  state.phase = 'blue'
  if (!state.over) {
    events.push(...runEvents(state))
    noteSensorSpots(state)
    events.push({ type: 'phase', side: 'blue' })
  }
  return events
}

/** 등급과 점수 요약. */
export function grade(state) {
  const { result, tally, score, mission } = state
  const blueAlive = combatants(state, 'blue').length
  const blueTotal = state.units.filter((u) => u.side === 'blue' && !u.convoy).length
  let points = tally.kills * 15 + blueAlive * 10 - tally.losses * 5
  if (mission.convoy) points += result.arrived * 25
  else if (mission.rescue) points += result.rescued * 22
  else if (mission.id === 'hunt') points += 10
  else points += (score.blue - score.red) * 6
  if (result.win) points += 30
  const letter = !result.win ? 'C' : points >= 115 ? 'S' : points >= 85 ? 'A' : 'B'
  return { points: Math.max(0, Math.round(points)), letter, blueAlive, blueTotal }
}

// ── 함장 지휘(함마다 한 판에 한 번, 행동을 쓰지 않음) ───────────────
export const SKILLS = {
  ddg: { id: 'aegis', name: '방공 우산', text: '이번 턴 동안 2칸 안 아군의 방어 +2' },
  ffg: { id: 'helo', name: '헬기 탐색', text: '4칸 안에 숨은 잠수함을 이번 턴 동안 드러내요' },
  ss: { id: 'silent', name: '무음 항주', text: '이번 턴 정숙 +2, 아직 안 움직였다면 기동 +1' },
  ssn: { id: 'silent', name: '무음 항주', text: '이번 턴 정숙 +2, 아직 안 움직였다면 기동 +1' },
}

export function skillOf(unit) {
  return unit.convoy ? null : SKILLS[unit.hull] ?? null
}

export function canUseSkill(state, unit) {
  return Boolean(skillOf(unit)) && !state.skillsUsed[unit.id] && !unit.disabled && !state.over && state.phase === unit.side
}

function buff(state, unit, stat, amount) {
  unit.stats[stat] += amount
  state.reverts.push({ id: unit.id, stat, amount })
}

export function useSkill(state, unitId) {
  const unit = unitById(state, unitId)
  if (!unit || !canUseSkill(state, unit)) return null
  const skill = skillOf(unit)
  state.skillsUsed[unit.id] = true
  if (unit.side === 'blue') state.tally.skills += 1
  const affected = []
  if (skill.id === 'aegis') {
    for (const ally of alive(state, unit.side)) if (distance(ally.pos, unit.pos) <= 2) {
      buff(state, ally, 'def', 2)
      affected.push(ally.id)
    }
  } else if (skill.id === 'helo') {
    for (const foe of alive(state, other(unit.side))) if (foe.kind === 'sub' && distance(foe.pos, unit.pos) <= 4) {
      foe.revealed = Math.max(foe.revealed, 1)
      affected.push(foe.id)
    }
  } else if (skill.id === 'silent') {
    buff(state, unit, 'stealth', 2)
    if (!unit.moved) buff(state, unit, 'move', 1)
    affected.push(unit.id)
  }
  state.log.push({ round: state.round, side: unit.side, text: `${unit.name} 지휘: ${skill.name}${skill.id === 'helo' ? ` (잠수함 ${affected.length}척 발견)` : ''}` })
  return { type: 'skill', id: unit.id, skill: skill.id, affected }
}

/** 다음 대항군 턴에 공격받을 수 있는 칸(보이는 적 기준). 위협 예고 표시용. */
export function threatCells(state, side = 'blue', onlyId = null) {
  const out = new Map()
  for (const foe of combatants(state, other(side))) {
    if (!visibleTo(state, side, foe) || (onlyId && foe.id !== onlyId)) continue
    const reachRange = Math.max(foe.stats.atkS > 0 ? foe.stats.range : 0, foe.stats.atkU > 0 ? foe.stats.rangeU : 0)
    const span = foe.stats.move + reachRange
    for (let r = 0; r < state.mission.rows; r += 1) for (let c = 0; c < state.mission.cols; c += 1) {
      const cell = { c, r }
      if (isLand(state.mission, cell) || distance(cell, foe.pos) > span) continue
      const k = key(cell)
      out.set(k, (out.get(k) ?? 0) + 1)
    }
  }
  return out
}

export function previewAttack(state, unit, target) {
  const dmg = damage(unit.stats, unit, target)
  return { dmg, kill: dmg >= target.hp, reveal: unit.kind === 'sub' }
}
