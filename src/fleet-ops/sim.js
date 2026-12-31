// 함대 작전 규칙(순수 함수). 화면·3D와 분리해 node --test와 밸런스 봇으로 검증한다.
// 규칙은 게임용 추상화다: 탐지 거리, 피해, 사거리는 칸 단위 정수이고 실제 무기 체계를 흉내 내지 않는다.
import { BASE_STATS, CONVOY_STATS, FACTIONS, HARBOR_REPAIR, HULLS, factionRed, MPA_TYPES, RED_TYPES, shipStats, sysOf } from './data.js'
import { distance, fromAxial, key, neighbors, same, toAxial } from './hex.js'
import { RED_DEFENSE, defenseProfile } from './systems.js'

// 요격 확률 굴림용 난수(판마다 같은 씨앗 → 같은 결과. 테스트·밸런스 봇 재현용)
export function rand(state) {
  state.seed = (state.seed + 0x6d2b79f5) | 0
  let t = state.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function seedOf(text) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h | 0
}

function copyDefense(d) {
  return { layers: (d?.layers ?? []).map((l) => ({ ...l })), gun: d?.gun ? { ...d.gun } : null }
}

export const other = (side) => (side === 'blue' ? 'red' : 'blue')

function blueUnit(ship, id, pos) {
  const hull = HULLS[ship.hull]
  const stats = shipStats(ship)
  return {
    id, side: 'blue', hull: ship.hull, kind: hull.kind, name: `${ship.name ?? hull.short}`, cls: hull.short,
    design: ship, stats, base: shipStats(ship, false), hp: stats.hp, pos: { ...pos },
    moved: false, acted: false, revealed: 0, disabled: false,
    ...surfaceKit(ship),
  }
}

function surfaceKit(ship) {
  const kit = HULLS[ship.hull].kit
  if (kit) return { defense: copyDefense(kit.defense), fuel: kit.fuel + ((ship.up?.engine ?? 0) >= 1 ? 1 : 0), dashMove: kit.dash }
  if (!HULLS[ship.hull].systems) return { defense: copyDefense(null), fuel: 0, dashMove: 0 }
  const prof = defenseProfile(ship.hull, sysOf(ship))
  return { defense: copyDefense(prof), fuel: prof.fuel, dashMove: prof.dash }
}

function redUnit(typeId, id, n, pos, faction = null) {
  const type = RED_TYPES[typeId]
  const f = faction && faction !== 'black' ? FACTIONS[faction] : null
  const cls = f ? type.name.replace('대항', f.short) : type.name
  return {
    id, type: typeId, side: 'red', hull: type.hull, kind: HULLS[type.hull].kind, name: `${cls} ${n}`, cls, lookLen: type.lookLen, faction: faction ?? 'black',
    stats: { ...type.stats }, base: { ...type.stats }, hp: type.stats.hp, pos: { ...pos },
    moved: false, acted: false, revealed: 0, disabled: false,
    defense: copyDefense(RED_DEFENSE[typeId]), fuel: 0, dashMove: 0,
  }
}

export function newBattle(mission, fleet, { faction = 'black' } = {}) {
  const units = []
  fleet.forEach((ship, i) => units.push(blueUnit(ship, `b${i}`, mission.spawns[i])))
  for (const u of units) if (u.kind === 'sub') {
    u.depth = 'shallow'
    if (usesBattery(u) && u.side === 'blue') u.battery = 100
  }
  const isFree = (c) => !isLand(mission, c) && !units.some((u) => u.pos.c === c.c && u.pos.r === c.r)
  factionRed(mission, faction).forEach((entry, i) => {
    let at = entry.at
    if (!isFree(at)) at = [...neighbors(at), ...neighbors(at).flatMap((n) => neighbors(n))].find(isFree) ?? null
    if (at) units.push(redUnit(entry.type, `r${i}`, i + 1, at, faction))
  })
  for (const [i, ship] of (mission.convoy ?? []).entries()) {
    units.push({
      id: `c${i}`, side: 'blue', convoy: true, hull: 'cargo', kind: 'surface', name: ship.name, cls: '화물선',
      stats: { ...CONVOY_STATS }, base: { ...CONVOY_STATS }, hp: CONVOY_STATS.hp, pos: { ...ship.at },
      moved: true, acted: true, revealed: 0, disabled: false, arrived: false, defense: copyDefense(null), fuel: 0,
    })
  }
  if (mission.base) {
    units.push({
      id: 'base', side: 'blue', convoy: true, static: true, hull: 'base', kind: 'surface', name: mission.base.name, cls: '해상 기지',
      stats: { ...BASE_STATS }, base: { ...BASE_STATS }, hp: BASE_STATS.hp, pos: { ...mission.base.at },
      moved: true, acted: true, revealed: 0, disabled: false, arrived: false, defense: copyDefense({ gun: { name: '기지 근접 방어', pk: 0.3 } }), fuel: 0,
    })
  }
  const state = {
    mission, faction, round: 1, phase: 'blue', units, score: { blue: 0, red: 0 }, over: false, result: null,
    owner: Object.fromEntries((mission.buoys ?? []).map((b) => [b.label, null])),
    rescued: {}, storm: null,
    reverts: [], skillsUsed: {}, ult: ULT_START, sonobuoys: [],
    seed: seedOf(mission.id),
    tally: { intercepts: 0, redIntercepts: 0, leaks: 0, byWeapon: {}, byWeaponTbm: {}, bmdShots: 0, bmdKills: 0, bmdLeaks: 0, dashes: 0, quietSaves: 0, skills: 0, subHits: 0, bonusDamage: 0, blocked: 0, stealthSaves: 0, sensorSpots: 0, hits: 0, kills: 0, losses: 0, firstSpot: {} },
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
        const t2 = ev.side === 'blue' ? null : (FACTIONS[state.faction]?.map[ev.type2] ?? ev.type2)
        const unit = ev.side === 'blue' ? blueUnit(ev.ship, `b${n}`, spot) : redUnit(t2, `r${n}`, n, spot, state.faction)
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
  // 수상 표적을 소나로 들을 때는 추진 방식의 소음(quiet)이 거리를 바꾼다
  // 부상한 잠수함은 수상함처럼 레이더에도 잡힌다
  // 잠망경 심도의 잠수함은 마스트가 물 위로 나와 가까운 레이더(절반 거리)에도 잡힌다
  if (target.kind === 'sub' && target.depth === 'periscope') return Math.max(1, Math.max(viewerStats.sonar, Math.floor(viewerStats.radar / 2)) - targetStats.stealth)
  const range = target.kind === 'sub' && !target.surfaced ? viewerStats.sonar : Math.max(viewerStats.radar, viewerStats.sonar - (targetStats.quiet ?? 0))
  if (range <= 0) return 0
  return Math.max(1, range - targetStats.stealth - extraStealth)
}

export function visibleTo(state, side, target, { baseSensors = false, baseStealth = false, noQuiet = false } = {}) {
  if (target.side === side) return true
  if (target.revealed > 0) return true
  let targetStats = baseStealth ? target.base : target.stats
  if (noQuiet) targetStats = { ...targetStats, quiet: 0 }
  const hide = depthStealth(state.mission, target)
  return alive(state, side).some((v) => distance(v.pos, target.pos) <= senseRange(baseSensors ? v.base : v.stats, target, targetStats, hide))
}

export function canHit(attacker, target, stats = attacker.stats) {
  if (attacker.kind === 'sub' && attacker.depth === 'deep' && target.kind !== 'sub') return 0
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
  let path = option.path
  let mine = null
  const from = { ...unit.pos }
  const seenBefore = unit.side === 'blue' ? new Set(combatants(state, 'red').filter((u) => visibleTo(state, 'blue', u)).map((u) => u.id)) : null
  if (unit.kind === 'surface' && state.mines?.length) {
    for (let i = 1; i < path.length; i += 1) {
      const idx = state.mines.findIndex((m) => m.side !== unit.side && m.c === path[i].c && m.r === path[i].r)
      if (idx < 0) continue
      state.mines.splice(idx, 1)
      path = path.slice(0, i + 1)
      mine = { cell: { ...path[i] }, dmg: 3 }
      break
    }
  }
  unit.pos = { ...path[path.length - 1] }
  unit.moved = true
  if (mine) {
    unit.hp = Math.max(0, unit.hp - mine.dmg)
    if (unit.side === 'red') state.tally.mineHits = (state.tally.mineHits ?? 0) + 1
    if (unit.hp <= 0) {
      unit.disabled = true
      if (unit.side === 'red') state.tally.kills += 1
      else state.tally.losses += 1
    }
    state.log.push({ round: state.round, side: unit.side, text: `${unit.name} 기뢰 접촉 · ${mine.dmg} 피해${unit.disabled ? ' · 무력화 판정' : ''}` })
    checkEnd(state)
  }
  // 되돌리기: 기뢰를 밟지 않았고 이동으로 새 적을 찾지 않았을 때만(정보만 보고 무르기 방지)
  unit.undo = null
  if (seenBefore && !mine) {
    const spotted = combatants(state, 'red').some((u) => visibleTo(state, 'blue', u) && !seenBefore.has(u.id))
    if (!spotted) unit.undo = { pos: from }
  }
  return { type: 'move', id: unit.id, path, mine }
}

export function attack(state, unitId, targetId) {
  const unit = unitById(state, unitId)
  const target = unitById(state, targetId)
  if (!unit || !target || unit.acted || state.over) return null
  if (!targetsFrom(state, unit).includes(target)) return null
  const weapon = weaponOf(unit, target)
  const raw = damage(unit.stats, unit, target) + (weapon === 'depth' ? DEPTH_BONUS : 0)
  const salvo = weapon === 'missile' ? interceptSalvo(state, unit, target, raw) : null
  const dmg = salvo ? salvo.dmg : raw
  target.hp = Math.max(0, target.hp - dmg)
  unit.acted = true
  unit.moved = true
  if (unit.kind === 'sub') unit.revealed = 2
  const event = { type: 'attack', id: unit.id, target: target.id, dmg, weapon, killed: false, salvo: salvo?.missiles ?? null }
  if (unit.side === 'blue') {
    state.tally.hits += 1
    chargeUlt(state, ULT_PER_HIT)
    if (unit.kind === 'sub') state.tally.subHits += 1
    if (weapon === 'depth') state.tally.depthHits = (state.tally.depthHits ?? 0) + 1
    state.tally.bonusDamage += Math.max(0, dmg - damage(unit.base, unit, target))
  } else if (!target.convoy || target.static) {
    state.tally.blocked += Math.max(0, damage(unit.stats, unit, target, target.base) - dmg)
  }
  if (target.hp <= 0) {
    target.disabled = true
    event.killed = true
    if (unit.side === 'blue') {
      state.tally.kills += 1
      chargeUlt(state, ULT_PER_KILL)
    }
    else state.tally.losses += 1
  }
  const stopped = salvo ? salvo.missiles.filter((m) => !m.leaked).length : 0
  state.log.push({ round: state.round, side: unit.side, text: `${unit.name} → ${target.name} ${salvo ? `미사일 ${salvo.missiles.length}발 중 ${stopped}발 요격 · ` : ''}${dmg} 피해${event.killed ? ' · 무력화 판정' : ''}` })
  checkEnd(state)
  return event
}

/** 날아오는 대함미사일(또는 탄도탄)을 층층이 요격한다. 층마다 한 발씩, 확률은 공개 자료를 참고한 게임용 가정. */
function bestLayer(state, target, role, pkKey) {
  let best = null
  for (const ally of alive(state, target.side)) {
    for (const layer of ally.defense?.layers ?? []) {
      if (layer.role !== role || layer.ammo <= 0 || !(layer[pkKey] > 0)) continue
      if (role !== 'mid' && distance(ally.pos, target.pos) > layer.range) continue
      // 대함미사일에는 탄도탄 요격탄(SM-6)을 아껴 두고 다른 방공탄을 먼저 쓴다
      const score = layer[pkKey] - (pkKey === 'pkAir' && layer.pkTbm > 0 ? 0.5 : 0)
      if (!best || score > best.score) best = { unit: ally, layer, score }
    }
  }
  return best
}

function fireLayer(state, pick, pkKey, defendingSide, ballistic) {
  pick.layer.ammo -= 1
  const pk = pick.layer[pkKey]
  const hit = rand(state) < pk
  if (defendingSide === 'blue') {
    if (ballistic) state.tally.bmdShots += 1
    if (hit) {
      const k = pick.layer.name
      const bag = ballistic ? state.tally.byWeaponTbm : state.tally.byWeapon
      bag[k] = (bag[k] ?? 0) + 1
    }
  }
  return { by: pick.unit.id, name: pick.layer.name, role: pick.layer.role, pk, hit }
}

export function interceptSalvo(state, attacker, target, dmg) {
  const parts = dmg >= 2 ? [Math.ceil(dmg / 2), Math.floor(dmg / 2)] : [dmg]
  const missiles = []
  let total = 0
  for (const part of parts) {
    const shots = []
    let stopped = false
    for (const role of ['area', 'point']) {
      const pick = bestLayer(state, target, role, 'pkAir')
      if (!pick) continue
      const shot = fireLayer(state, pick, 'pkAir', target.side, false)
      shots.push(shot)
      if (shot.hit) { stopped = true; break }
    }
    if (!stopped && target.defense?.gun) {
      const hit = rand(state) < target.defense.gun.pk
      shots.push({ by: target.id, name: target.defense.gun.name, role: 'gun', pk: target.defense.gun.pk, hit })
      if (hit) {
        stopped = true
        if (target.side === 'blue') state.tally.byWeapon['근접 방어포'] = (state.tally.byWeapon['근접 방어포'] ?? 0) + 1
      }
    }
    if (stopped) {
      if (target.side === 'blue') state.tally.intercepts += 1
      else state.tally.redIntercepts += 1
    } else {
      total += part
      if (target.side === 'blue') state.tally.leaks += 1
    }
    missiles.push({ dmg: part, shots, leaked: !stopped })
  }
  return { dmg: total, missiles }
}

/** 탄도탄 표적 일제 발사: 중간 단계(SM-3) → 종말 단계(SM-6) 순서로 요격. 뚫리면 4 피해. */
export const BALLISTIC_DMG = 4
export function resolveBallistic(state, ev) {
  const out = []
  for (let i = 0; i < ev.count; i += 1) {
    let target
    if (ev.aim === 'base') target = state.units.find((u) => u.static && !u.disabled)
    if (!target) {
      const ships = combatants(state, 'blue').filter((u) => u.kind === 'surface')
      if (!ships.length) break
      target = ships[Math.floor(rand(state) * ships.length)]
    }
    const shots = []
    let stopped = false
    for (const role of ['mid', 'area']) {
      const pick = bestLayer(state, target, role, 'pkTbm')
      if (!pick) continue
      const shot = fireLayer(state, pick, 'pkTbm', 'blue', true)
      shots.push(shot)
      if (shot.hit) { stopped = true; break }
    }
    let killed = false
    if (stopped) state.tally.bmdKills += 1
    else {
      state.tally.bmdLeaks += 1
      target.hp = Math.max(0, target.hp - BALLISTIC_DMG)
      if (target.hp <= 0) {
        target.disabled = true
        killed = true
        if (!target.static) state.tally.losses += 1
      }
    }
    state.log.push({ round: state.round, side: 'red', text: `탄도탄 표적 → ${target.name}: ${stopped ? `${shots.find((s) => s.hit).name} 요격 성공` : `${shots.length ? '요격 실패' : '요격 수단 없음'} · ${BALLISTIC_DMG} 피해`}` })
    out.push({ type: 'ballistic', target: target.id, shots, leaked: !stopped, dmg: stopped ? 0 : BALLISTIC_DMG, killed })
  }
  checkEnd(state)
  return out
}

/** 전속: 연료(추진 방식의 연비)를 1 써서 이번 턴 기동을 늘린다. */
export function canDash(state, unit) {
  return Boolean(unit) && !unit.convoy && unit.fuel > 0 && !unit.moved && !unit.acted && !unit.disabled && !state.over && state.phase === unit.side && !unit.dashed
}

export function dashUnit(state, unitId) {
  const unit = unitById(state, unitId)
  if (!canDash(state, unit)) return null
  unit.fuel -= 1
  unit.dashed = true
  unit.stats.move += unit.dashMove
  state.reverts.push({ id: unit.id, stat: 'move', amount: unit.dashMove })
  if (unit.side === 'blue') state.tally.dashes += 1
  state.log.push({ round: state.round, side: unit.side, text: `${unit.name} 전속 항주(기동 +${unit.dashMove}, 남은 연료 ${unit.fuel})` })
  return { type: 'dash', id: unit.id, amount: unit.dashMove }
}

export function weaponOf(unit, target) {
  if (unit.kind === 'sub') return 'torpedo'
  if (target.kind === 'sub') return distance(unit.pos, target.pos) <= 1 ? 'depth' : 'asw'
  return 'missile'
}

/** 대잠헬기 경어뢰 피해: 모함 대잠 능력에서 1 뺀 값, 최소 2. */
export function heloDamage(unit) {
  return Math.max(2, unit.stats.atkU - 1)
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
  if (state.mission.base && state.units.some((u) => u.static && u.disabled)) return finish(state, 'baseLost')
}

function finish(state, reason) {
  state.over = true
  const convoy = state.units.filter((u) => u.convoy && !u.static)
  const arrived = convoy.filter((u) => u.arrived).length
  let win
  if (reason === 'annihilate') win = !state.mission.convoy || convoy.some((u) => !u.disabled)
  else if (reason === 'wiped' || reason === 'convoyLost' || reason === 'baseLost') win = false
  else if (state.mission.base) win = state.units.some((u) => u.static && !u.disabled)
  else if (reason === 'rescued') win = true
  else if (state.mission.rescue) win = Object.keys(state.rescued).length >= 2
  else if (state.mission.id === 'hunt') win = false
  else if (state.mission.convoy) win = arrived > 0
  else win = state.score.blue > state.score.red || (state.score.blue === state.score.red && state.tally.kills > state.tally.losses)
  const base = state.units.find((u) => u.static)
  state.result = { win, reason, arrived, convoy: convoy.filter((u) => !u.static).length, rescued: Object.keys(state.rescued).length, baseHp: base ? base.hp : null }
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
  if (state.mission.base) {
    const base = state.units.find((u) => u.static && !u.disabled)
    if (base) score -= side === 'red' ? distance(cell, base.pos) * 1.6 : Math.max(0, distance(cell, base.pos) - 2) * 1.8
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
  if (!bestTarget && !buoys.length && !state.mission.convoy && !state.mission.base) score -= cell.c * (side === 'blue' ? -0.3 : 0.3)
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
  // 조용한 추진 방식 덕에 대항군 소나에 안 들린 수상함
  for (const ship of combatants(state, 'blue').filter((u) => u.kind === 'surface')) {
    if (!visibleTo(state, 'red', ship) && visibleTo(state, 'red', ship, { noQuiet: true })) state.tally.quietSaves += 1
  }
  state.phase = 'red'
  events.push({ type: 'phase', side: 'red' })
  if (!state.over) events.push(...autoSide(state, 'red'))
  for (const ev of state.mission.events ?? []) {
    if (ev.type === 'ballistic' && ev.round === state.round && !state.over) events.push(...resolveBallistic(state, ev))
  }
  for (const u of state.units) if (u.revealed > 0) u.revealed -= 1
  // 소노부이 장벽: 남아 있는 동안 둘레 잠수함은 계속 드러난다
  state.sonobuoys = (state.sonobuoys ?? []).filter((f) => f.until > state.round)
  for (const f of state.sonobuoys) for (const foe of alive(state, other(f.side))) {
    if (foe.kind === 'sub' && distance(foe.pos, f.cell) <= (f.radius ?? ULT_RADIUS)) foe.revealed = Math.max(foe.revealed, 1)
  }
  for (const { id, stat, amount } of state.reverts) unitById(state, id).stats[stat] -= amount
  state.reverts = []
  if (!state.over) events.push(...scoreBuoys(state))
  if (!state.over) events.push(...scoreRescue(state))
  if (!state.over) events.push(...harborRepair(state))
  if (!state.over) events.push(...batteryTick(state))
  state.round += 1
  chargeUlt(state, ULT_PER_ROUND)
  for (const u of alive(state)) {
    if (u.convoy) continue
    u.moved = false
    u.acted = false
    u.dashed = false
    u.dived = false
    u.undo = null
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
  else if (mission.base) points += (state.result.baseHp ?? 0) * 3 + tally.bmdKills * 8
  else points += (score.blue - score.red) * 6
  if (result.win) points += 30
  const letter = !result.win ? 'C' : points >= 115 ? 'S' : points >= 85 ? 'A' : 'B'
  return { points: Math.max(0, Math.round(points)), letter, blueAlive, blueTotal }
}

// ── 함장 지휘(함마다 한 판에 한 번, 행동을 쓰지 않음) ───────────────
/** 대잠헬기: 디핑 소나로 4칸 안 잠수함을 2턴 드러내고, 가장 가까운 한 척에 경어뢰를 떨어뜨린다. */
export const HELO_RANGE = 4
const HELO_TEXT = '대잠헬기가 날아가 4칸 안 잠수함을 디핑 소나로 찾아 2턴 드러내고, 가장 가까운 한 척에 경어뢰를 떨어뜨려요'
/** 폭뢰: 바로 옆(1칸) 잠수함에게만, 대잠 피해 +2. */
export const DEPTH_BONUS = 2

export const SKILLS = {
  ddg: { id: 'aegis', name: '방공 우산', text: '이번 턴 동안 2칸 안 아군의 방어 +2' },
  dda: { id: 'helo', name: '대잠헬기 출격', text: HELO_TEXT },
  ffg: { id: 'helo', name: '대잠헬기 출격', text: HELO_TEXT },
  ss: { id: 'silent', name: '무음 항주', text: '이번 턴 정숙 +2, 아직 안 움직였다면 기동 +1' },
  fs: { id: 'helo', name: '대잠헬기 출격', text: HELO_TEXT },
  opv: { id: 'drone', name: '무인기 감시', text: '이번 턴 레이더 +3, 4칸 안 숨은 잠수함도 드러내요' },
  cg: { id: 'rescue', name: '구조·응급 수리', text: '2칸 안 아군의 내구를 2씩 회복(최대치까지)', repeat: true },
  aor: { id: 'ras', name: '해상 보급', text: '바로 옆 아군의 유도탄·연료를 가득 채우고 내구 +1', repeat: true },
  ff1: { id: 'guns', name: '쌍함포 사격', text: '이번 턴 대함 +2(앞뒤 함포 2문 일제 사격)' },
  ffe: { id: 'helo', name: '대잠헬기 출격', text: HELO_TEXT },
  ml: { id: 'mines', name: '기뢰 부설', text: '둘레 칸에 기뢰를 깔아요. 적 수상함이 지나가면 3 피해를 입고 멈춰요' },
  lst: { id: 'landing', name: '상륙정·헬기 지원', text: '2칸 안 아군 방어 +1(이번 턴)·내구 +1' },
  ath: { id: 'medical', name: '병원선 모드', text: '3칸 안 아군 내구 +3(최대치까지)' },
  aoe: { id: 'ras', name: '해상 보급', text: '바로 옆 아군의 유도탄·연료를 가득 채우고 내구 +1', repeat: true },
  ssn: { id: 'silent', name: '무음 항주', text: '이번 턴 정숙 +2, 아직 안 움직였다면 기동 +1' },
  ss18: { id: 'silent', name: '무음 항주', text: '이번 턴 정숙 +2, 아직 안 움직였다면 기동 +1' },
  ssx: { id: 'silent', name: '무음 항주', text: '이번 턴 정숙 +2, 아직 안 움직였다면 기동 +1' },
}

export function skillOf(unit) {
  return unit.convoy ? null : SKILLS[unit.hull] ?? null
}

export function canUseSkill(state, unit) {
  const skill = skillOf(unit)
  const used = state.skillsUsed[unit.id]
  const spent = skill?.repeat ? used === state.round : Boolean(used)
  return Boolean(skill) && !spent && !unit.disabled && !state.over && state.phase === unit.side && !(skill.id === 'silent' && unit.surfaced)
}

function buff(state, unit, stat, amount) {
  unit.stats[stat] += amount
  state.reverts.push({ id: unit.id, stat, amount })
}

export function useSkill(state, unitId) {
  const unit = unitById(state, unitId)
  if (!unit || !canUseSkill(state, unit)) return null
  const skill = skillOf(unit)
  state.skillsUsed[unit.id] = skill.repeat ? state.round : true
  if (unit.side === 'blue') state.tally.skills += 1
  const affected = []
  let strike = null
  if (skill.id === 'aegis') {
    for (const ally of alive(state, unit.side)) if (distance(ally.pos, unit.pos) <= 2) {
      buff(state, ally, 'def', 2)
      affected.push(ally.id)
    }
  } else if (skill.id === 'helo') {
    const found = alive(state, other(unit.side)).filter((foe) => foe.kind === 'sub' && distance(foe.pos, unit.pos) <= HELO_RANGE)
    for (const foe of found) {
      foe.revealed = Math.max(foe.revealed, 2)
      affected.push(foe.id)
    }
    const prey = found.sort((a, b) => distance(a.pos, unit.pos) - distance(b.pos, unit.pos) || a.hp - b.hp)[0]
    if (prey) {
      const dmg = heloDamage(unit)
      prey.hp = Math.max(0, prey.hp - dmg)
      strike = { target: prey.id, dmg, killed: false }
      if (unit.side === 'blue') {
        state.tally.heloHits = (state.tally.heloHits ?? 0) + 1
        state.tally.hits += 1
      }
      if (prey.hp <= 0) {
        prey.disabled = true
        strike.killed = true
        if (unit.side === 'blue') state.tally.kills += 1
        else state.tally.losses += 1
      }
    }
  } else if (skill.id === 'drone') {
    buff(state, unit, 'radar', 3)
    for (const foe of alive(state, other(unit.side))) if (foe.kind === 'sub' && distance(foe.pos, unit.pos) <= 4) {
      foe.revealed = Math.max(foe.revealed, 1)
      affected.push(foe.id)
    }
  } else if (skill.id === 'rescue') {
    for (const ally of alive(state, unit.side)) if (ally.id !== unit.id && !ally.static && distance(ally.pos, unit.pos) <= 2 && ally.hp < ally.stats.hp) {
      const before = ally.hp
      ally.hp = Math.min(ally.stats.hp, ally.hp + 2)
      if (unit.side === 'blue') state.tally.repaired = (state.tally.repaired ?? 0) + ally.hp - before
      affected.push(ally.id)
    }
  } else if (skill.id === 'ras') {
    for (const ally of alive(state, unit.side)) if (ally.id !== unit.id && !ally.convoy && distance(ally.pos, unit.pos) <= 1) {
      const full = ally.design ? surfaceKit(ally.design) : null
      if (full) {
        ally.defense.layers.forEach((l, i) => { if (full.defense.layers[i]) l.ammo = full.defense.layers[i].ammo })
        ally.fuel = Math.max(ally.fuel, full.fuel)
      }
      ally.hp = Math.min(ally.stats.hp, ally.hp + 1)
      if (unit.side === 'blue') state.tally.resupplied = (state.tally.resupplied ?? 0) + 1
      affected.push(ally.id)
    }
  } else if (skill.id === 'guns') {
    buff(state, unit, 'atkS', 2)
    affected.push(unit.id)
  } else if (skill.id === 'mines') {
    state.mines ??= []
    for (const n of neighbors(unit.pos)) {
      if (n.c < 0 || n.r < 0 || n.c >= state.mission.cols || n.r >= state.mission.rows || isLand(state.mission, n)) continue
      if (state.mines.some((m) => m.c === n.c && m.r === n.r)) continue
      state.mines.push({ c: n.c, r: n.r, side: unit.side })
      affected.push(`${n.c},${n.r}`)
    }
  } else if (skill.id === 'landing' || skill.id === 'medical') {
    const reach = skill.id === 'landing' ? 2 : 3
    for (const ally of alive(state, unit.side)) if (!ally.static && distance(ally.pos, unit.pos) <= reach) {
      const before = ally.hp
      ally.hp = Math.min(ally.stats.hp, ally.hp + (skill.id === 'landing' ? 1 : 3))
      if (skill.id === 'landing') buff(state, ally, 'def', 1)
      if (unit.side === 'blue') state.tally.repaired = (state.tally.repaired ?? 0) + ally.hp - before
      affected.push(ally.id)
    }
  } else if (skill.id === 'silent') {
    buff(state, unit, 'stealth', 2)
    if (!unit.moved) buff(state, unit, 'move', 1)
    affected.push(unit.id)
  }
  const heloNote = skill.id === 'helo' ? ` (잠수함 ${affected.length}척 발견${strike ? ` · 경어뢰 ${strike.dmg} 피해${strike.killed ? ' · 무력화 판정' : ''}` : ''})` : ''
  state.log.push({ round: state.round, side: unit.side, text: `${unit.name} 지휘: ${skill.name}${heloNote}` })
  if (strike) checkEnd(state)
  return { type: 'skill', id: unit.id, skill: skill.id, affected, strike }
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

export function previewAttack(state, unit, target, cell = unit.pos) {
  const depth = unit.kind !== 'sub' && target.kind === 'sub' && distance(cell, target.pos) <= 1
  const dmg = damage(unit.stats, unit, target) + (depth ? DEPTH_BONUS : 0)
  return { dmg, kill: dmg >= target.hp, reveal: unit.kind === 'sub', depth }
}

// ── 함대 지휘: 여러 척을 한 번에 움직이고 쏘기 ─────────────────
export const FORMATIONS = {
  keep: { name: '대형 유지', key: '1', note: '지금 배치 그대로 함께 움직여요' },
  column: { name: '종진', key: '2', note: '기함 뒤로 한 줄. 좁은 수로·호송에 좋아요' },
  abreast: { name: '횡진', key: '3', note: '옆으로 나란히. 넓게 찾고 일제히 쏘기 좋아요' },
  ring: { name: '원형진', key: '4', note: '기함을 가운데 두고 둘러싸요. 방공·호위용' },
}

const AX = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
const axAdd = (a, [dq, dr], k = 1) => ({ q: a.q + dq * k, r: a.r + dr * k })

/** 기함 위치에서 목표 칸 쪽으로 가장 가까운 육각 방향(0~5). 제자리면 가장 가까운 보이는 적 쪽, 없으면 동쪽. */
function headingTo(state, from, to) {
  let target = to
  if (same(from, to)) {
    const foes = combatants(state, 'red').filter((u) => visibleTo(state, 'blue', u))
    foes.sort((a, b) => distance(a.pos, from) - distance(b.pos, from))
    if (!foes.length) return 0
    target = foes[0].pos
  }
  const A = toAxial(from)
  const B = toAxial(target)
  const dq = B.q - A.q
  const dr = B.r - A.r
  // 축 좌표 → 평면 벡터로 바꿔 각도가 가장 가까운 방향
  const vx = dq + dr / 2
  const vy = dr * 0.866
  let best = 0
  let bestDot = -Infinity
  AX.forEach(([q, r], i) => {
    const dot = (q + r / 2) * vx + r * 0.866 * vy
    if (dot > bestDot) {
      bestDot = dot
      best = i
    }
  })
  return best
}

/** 진형 자리: ids[0]이 기함. 칸(오프셋 좌표) 목록을 ids 순서대로 돌려준다(지도 밖일 수도 있음). */
export function formationSlots(state, ids, anchor, shape = 'keep') {
  const units = ids.map((id) => unitById(state, id))
  const flag = units[0]
  const A = toAxial(anchor)
  const d = headingTo(state, flag.pos, anchor)
  const back = AX[(d + 3) % 6]
  const left = AX[(d + 2) % 6]
  const right = AX[(d + 5) % 6]
  return units.map((u, k) => {
    if (k === 0) return { ...anchor }
    if (shape === 'column') return fromAxial(axAdd(A, back, k))
    if (shape === 'abreast') return fromAxial(axAdd(A, k % 2 ? left : right, Math.ceil(k / 2)))
    if (shape === 'ring') return fromAxial(axAdd(A, AX[(d + [0, 3, 1, 4, 2, 5][(k - 1) % 6]) % 6], 1 + Math.floor((k - 1) / 6)))
    const F = toAxial(flag.pos)
    const U = toAxial(u.pos)
    return fromAxial({ q: A.q + U.q - F.q, r: A.r + U.r - F.r })
  })
}

/** 한 척을 목표 칸에 가장 가깝게(닿으면 그 칸) 움직일 칸. 지금 자리보다 나아지지 않으면 null. */
function bestCellToward(state, unit, slot) {
  let best = null
  let bestD = distance(unit.pos, slot)
  for (const opt of reachable(state, unit).values()) {
    if (opt.steps === 0) continue
    const dd = distance(opt.cell, slot)
    if (dd < bestD || (dd === bestD && best && opt.steps < best.steps)) {
      bestD = dd
      best = opt
    }
  }
  return best
}

/** 함대 이동: 선택한 함들을 진형에 맞춰 차례로 움직인다(목표에 가까운 함부터, 막히면 가장 가까운 칸까지). */
export function fleetMove(state, ids, anchor, shape = 'keep') {
  const live = ids.map((id) => unitById(state, id)).filter((u) => u && !u.disabled && !u.moved && !u.acted && u.side === state.phase && !u.convoy)
  if (!live.length || state.over) return []
  const order = [live[0].id, ...live.slice(1).map((u) => u.id)]
  const slots = formationSlots(state, order, anchor, shape)
  const slotOf = new Map(order.map((id, i) => [id, slots[i]]))
  const queue = [...live].sort((a, b) => distance(a.pos, slotOf.get(a.id)) - distance(b.pos, slotOf.get(b.id)))
  const events = []
  // 두 번 돌려 앞 함이 비켜 준 자리로 뒤 함이 들어갈 수 있게
  for (let pass = 0; pass < 2 && queue.length; pass += 1) {
    for (const u of [...queue]) {
      if (state.over) break
      const opt = bestCellToward(state, u, slotOf.get(u.id))
      if (!opt) continue
      const ev = moveUnit(state, u.id, opt.cell)
      if (ev) {
        events.push(ev)
        queue.splice(queue.indexOf(u), 1)
      }
    }
  }
  return events
}

/** 함대 이동을 미리 계산(상태는 바꾸지 않음): 함마다 도착할 칸. */
export function planFleetMove(state, ids, anchor, shape = 'keep') {
  const copy = structuredClone(state)
  fleetMove(copy, ids, anchor, shape)
  return ids.map((id) => ({ id, from: unitById(state, id)?.pos, to: unitById(copy, id)?.pos })).filter((p) => p.from && p.to)
}

/** 집중 사격: 고른 함 가운데 표적을 쏠 수 있는 함이 모두 차례로 쏜다(표적이 무력화되면 멈춤). */
export function fleetFire(state, ids, targetId) {
  const events = []
  for (const id of ids) {
    const u = unitById(state, id)
    const t = unitById(state, targetId)
    if (!u || !t || t.disabled || state.over) break
    if (u.acted || u.disabled || !targetsFrom(state, u).includes(t)) continue
    const ev = attack(state, id, targetId)
    if (ev) events.push(ev)
  }
  return events
}

export function canUndo(state, unit) {
  return Boolean(unit?.undo) && unit.moved && !unit.acted && !unit.disabled && !state.over && state.phase === unit.side
}

/** 이동 되돌리기(공격·대기 전, 새로 찾은 적이 없을 때만) */
export function undoMove(state, unitId) {
  const unit = unitById(state, unitId)
  if (!canUndo(state, unit)) return null
  const from = { ...unit.pos }
  unit.pos = { ...unit.undo.pos }
  unit.moved = false
  unit.undo = null
  return { type: 'move', id: unit.id, path: [from, unit.pos], undo: true }
}

// ── RTS식 명령: 다가가서 쏘기(공격 이동)와 표적 지정 ─────────────
/** 표적을 쏠 수 있는 칸 가운데 가장 적게 움직이는 칸(지금 자리 포함). 없으면 null. */
export function firingCell(state, unit, target) {
  if (!unit || !target || unit.acted) return null
  const reach = canHit(unit, target)
  if (reach <= 0 || !visibleTo(state, unit.side, target)) return null
  let best = null
  for (const opt of reachable(state, unit).values()) {
    if (distance(opt.cell, target.pos) > reach) continue
    if (!best || opt.steps < best.steps) best = opt
  }
  return best
}

/**
 * 우클릭 공격: 사거리 안이면 바로 쏘고, 밖이면 쏠 수 있는 칸까지 가서 쏜다.
 * 이번 턴에 못 닿으면 표적 쪽으로 최대한 다가가고 표적을 지정해 둔다(다음 턴 끝에 자동 사격).
 */
export function attackMove(state, unitId, targetId) {
  const unit = unitById(state, unitId)
  const target = unitById(state, targetId)
  if (!unit || !target || unit.acted || unit.disabled || state.over || state.phase !== unit.side) return []
  const events = []
  const spot = firingCell(state, unit, target)
  if (spot) {
    if (spot.steps > 0) events.push(moveUnit(state, unit.id, spot.cell))
    if (!state.over && !unit.disabled && targetsFrom(state, unit).includes(target)) {
      const ev = attack(state, unit.id, target.id)
      if (ev) events.push(ev)
      unit.designated = null
    }
    return events.filter(Boolean)
  }
  if (!unit.moved && canHit(unit, target) > 0) {
    const opt = bestCellToward(state, unit, target.pos)
    if (opt) events.push(moveUnit(state, unit.id, opt.cell))
  }
  unit.designated = target.id
  return events.filter(Boolean)
}

/** 지정해 둔 표적을 사거리 안에서 아직 안 쏜 함이 자동으로 쏜다(턴 종료 직전). */
export function fireDesignated(state, side = 'blue') {
  const events = []
  for (const u of combatants(state, side)) {
    if (!u.designated || u.acted) continue
    const t = unitById(state, u.designated)
    if (!t || t.disabled) {
      u.designated = null
      continue
    }
    if (targetsFrom(state, u).includes(t)) {
      const ev = attack(state, u.id, t.id)
      if (ev) events.push(ev)
      u.designated = null
      if (state.over) break
    }
  }
  return events
}

/** 함이 가진 무장 목록(화면 표시용): 공격 무장 + 요격 층 + 근접 방어. */
export function weaponList(unit) {
  const s = unit.stats
  const out = []
  if (s.atkS > 0) out.push({ id: 'S', kind: unit.kind === 'sub' ? '어뢰(대함)' : '대함', dmg: s.atkS, range: s.range, aim: 'surface' })
  if (s.atkU > 0) out.push({ id: 'U', kind: unit.kind === 'sub' ? '어뢰(대잠)' : '대잠(어뢰·로켓)', dmg: s.atkU, range: s.rangeU, aim: 'sub' })
  if (s.atkU > 0 && unit.kind !== 'sub') out.push({ id: 'D', kind: '폭뢰 투하', dmg: s.atkU + DEPTH_BONUS, range: 1, aim: 'sub', note: '바로 옆 잠수함에게 자동' })
  if (SKILLS[unit.hull]?.id === 'helo') out.push({ id: 'H', kind: '대잠헬기 경어뢰', dmg: heloDamage(unit), range: HELO_RANGE, note: '지휘(Q)로 출격, 한 판 1회' })
  for (const l of unit.defense?.layers ?? []) {
    out.push({ id: `L:${l.id}`, kind: l.role === 'mid' ? '탄도탄 요격(중간)' : l.role === 'area' ? '함대공(구역)' : '함대공(근접)', name: l.name, range: l.role === 'mid' ? '지도 전체' : l.range, ammo: l.ammo, pk: l.pkTbm > 0 && l.role === 'mid' ? l.pkTbm : l.pkAir })
  }
  if (unit.defense?.gun) out.push({ id: 'G', kind: '근접 방어포', name: unit.defense.gun.name, range: 0, pk: unit.defense.gun.pk })
  return out
}

// ── 궁극기: 대잠초계기 호출 ─────────────────────────────
// 육상 기지 해상초계기를 부르는 함대 지원. 게이지(턴마다·명중·격침으로 충전)가 차면 한 번.
// 지도 아무 칸이나 골라 소노부이 장벽을 깔고(반경 3칸 잠수함을 3턴 드러냄), 반경 안 수상함도 레이더로 드러내며,
// 가장 가까운 잠수함 최대 2척에 경어뢰를 떨어뜨린다. 수치는 모두 게임용 가정.
export const ULT_MAX = 100
export const ULT_START = 40
export const ULT_PER_ROUND = 20
export const ULT_PER_HIT = 10
export const ULT_PER_KILL = 15
export const ULT_RADIUS = 3
export const ULT_TORPEDOES = 2
export const ULT_DMG = 4

function chargeUlt(state, amount) {
  state.ult = Math.min(ULT_MAX, (state.ult ?? 0) + amount)
}

/** 이번 판 궁극기 기체(설계실에서 고름). */
export function mpaOf(state) {
  return MPA_TYPES[state.mpa] ?? MPA_TYPES.p3
}

export function canUseUlt(state, side = 'blue') {
  return side === 'blue' && state.phase === 'blue' && !state.over && (state.ult ?? 0) >= ULT_MAX
}

/** 초계기가 지나갈 칸: 고른 칸과 둘레 6칸 중 바다만(소노부이 투하 지점). */
export function ultBuoyCells(state, cell) {
  return [cell, ...neighbors(cell)].filter((n) => n.c >= 0 && n.r >= 0 && n.c < state.mission.cols && n.r < state.mission.rows && !isLand(state.mission, n))
}

export function usePatrolPlane(state, cell, side = 'blue') {
  if (!canUseUlt(state, side) || !cell) return null
  if (cell.c < 0 || cell.r < 0 || cell.c >= state.mission.cols || cell.r >= state.mission.rows) return null
  state.ult = 0
  const buoys = ultBuoyCells(state, cell)
  const mpa = mpaOf(state)
  state.sonobuoys = [...(state.sonobuoys ?? []), { cell: { ...cell }, side, until: state.round + 3, radius: mpa.radius }]
  const revealed = []
  for (const foe of alive(state, other(side))) {
    if (distance(foe.pos, cell) > mpa.radius) continue
    foe.revealed = Math.max(foe.revealed, foe.kind === 'sub' ? 3 : 2)
    revealed.push(foe.id)
  }
  const subs = alive(state, other(side)).filter((u) => u.kind === 'sub' && distance(u.pos, cell) <= mpa.radius)
    .sort((a, b) => distance(a.pos, cell) - distance(b.pos, cell) || a.hp - b.hp).slice(0, mpa.torpedoes)
  const strikes = subs.map((sub) => {
    const dmg = mpa.dmg
    sub.hp = Math.max(0, sub.hp - dmg)
    const hit = { target: sub.id, dmg, killed: false }
    state.tally.hits += 1
    if (sub.hp <= 0) {
      sub.disabled = true
      hit.killed = true
      state.tally.kills += 1
    }
    return hit
  })
  state.tally.ultUses = (state.tally.ultUses ?? 0) + 1
  state.tally.ultHits = (state.tally.ultHits ?? 0) + strikes.length
  state.log.push({ round: state.round, side, text: `${mpa.name} 출동: 소노부이 ${buoys.length}개 · 발견 ${revealed.length}척${strikes.length ? ` · 경어뢰 ${strikes.length}발 명중${strikes.some((x) => x.killed) ? ' · 무력화 판정' : ''}` : ''}` })
  checkEnd(state)
  return { type: 'ult', side, mpa: mpa.id, cell: { ...cell }, buoys, revealed, strikes }
}

// ── 잠수함 잠항·부상 ───────────────────────────────────
// 부상: 디젤로 빨리 달림(기동 +1), 대신 정숙이 0이 되고 레이더에도 잡힌다. 잠항: 원래 은밀성으로.
// 한 턴에 한 번, 행동을 쓰지 않는다. 게임용 단순화.
// ── 잠수함 심도와 배터리 ───────────────────────────────
// 게임용 단순화: 부상(수상 항해·충전 빠름) / 잠망경 심도(스노클 충전) / 얕은 심도(기본) / 깊은 심도(변온층 아래).
// 디젤-전기 잠수함은 잠항 중 배터리를 쓰고, 부상·스노클로 충전한다. 원자력 잠수함은 배터리 걱정이 없다.
export const DEPTHS = {
  surface: { name: '부상', short: '수면', mod: { move: 1 }, stealth0: true, charge: 50, note: '기동 +1 · 레이더에 노출 · 빠른 충전' },
  periscope: { name: '잠망경 심도', short: '잠망경', mod: { stealth: -1, radar: 3 }, charge: 30, note: '스노클 충전 · 잠망경 레이더 3 · 은밀 -1' },
  shallow: { name: '얕은 심도', short: '얕은', mod: {}, charge: -15, note: '기본 잠항 · 배터리 -15/턴' },
  deep: { name: '깊은 심도', short: '깊은', mod: { stealth: 1, sonar: 1 }, charge: -25, noSurfaceFire: true, note: '변온층 아래 은밀 +1 · 소나 +1 · 수상함 공격 불가 · 배터리 -25/턴' },
}
export const DEPTH_ORDER = ['surface', 'periscope', 'shallow', 'deep']
export const usesBattery = (unit) => unit.kind === 'sub' && HULLS[unit.hull]?.subClass !== 'n' && unit.hull !== 'ssn'

function applyDepthMod(unit, sign) {
  const mod = unit.depthMod ?? {}
  for (const [k, v] of Object.entries(mod)) unit.stats[k] += sign * v
  if (sign < 0) unit.depthMod = null
}

/** 심도를 바꿀 수 있는지(한 턴 한 번) */
export function canDive(state, unit, depth = null) {
  if (!unit || unit.kind !== 'sub' || unit.disabled || unit.dived || state.over || state.phase !== unit.side) return false
  if (depth && (!DEPTHS[depth] || depth === (unit.depth ?? 'shallow'))) return false
  // 무음 항주 중에는 부상·잠망경 심도로 올라가지 않는다
  const silent = state.reverts.some((r) => r.id === unit.id && r.stat === 'stealth')
  if (silent && depth && DEPTH_ORDER.indexOf(depth) < 2) return false
  if (silent && !depth && !unit.surfaced) return false
  return true
}

export function setDepth(state, unitId, depth) {
  const unit = unitById(state, unitId)
  if (!canDive(state, unit, depth)) return null
  if (unit.battery !== undefined && unit.battery <= 0 && DEPTH_ORDER.indexOf(depth) > 1) return null
  applyDepthMod(unit, -1)
  const d = DEPTHS[depth]
  const mod = { ...d.mod }
  if (d.stealth0) mod.stealth = -unit.stats.stealth
  unit.depthMod = mod
  applyDepthMod(unit, 1)
  unit.depth = depth
  unit.surfaced = depth === 'surface'
  unit.dived = true
  state.log.push({ round: state.round, side: unit.side, text: `${unit.name} ${d.name}(${d.note})` })
  return { type: 'dive', id: unit.id, surfaced: unit.surfaced, depth }
}

/** 예전 조작(D키): 부상 ↔ 얕은 심도 */
export function toggleDive(state, unitId) {
  const unit = unitById(state, unitId)
  if (!unit) return null
  return setDepth(state, unitId, unit.surfaced ? 'shallow' : 'surface')
}

/** 턴 끝: 배터리 충전·소모. 방전되면 잠망경 심도로 강제 상승 */
function batteryTick(state) {
  const events = []
  for (const u of alive(state)) {
    if (u.battery === undefined || u.disabled) continue
    const d = DEPTHS[u.depth ?? 'shallow']
    const before = u.battery
    u.battery = Math.max(0, Math.min(100, u.battery + d.charge - (u.dashed && d.charge < 0 ? 10 : 0)))
    if (u.battery <= 0 && DEPTH_ORDER.indexOf(u.depth ?? 'shallow') > 1) {
      u.dived = false
      const ev = setDepth({ ...state, phase: u.side, over: false }, u.id, 'periscope')
      u.dived = false
      if (ev) events.push({ ...ev, forced: true })
      if (u.side === 'blue') state.log.push({ round: state.round, side: 'blue', text: `${u.name} 배터리 방전! 잠망경 심도로 올라와 스노클 충전` })
    }
    if (u.side === 'blue' && before > 25 && u.battery <= 25 && u.battery > 0) state.log.push({ round: state.round, side: 'blue', text: `${u.name} 배터리 ${u.battery}% · 충전이 필요해요` })
  }
  return events
}

// ── 실시간 모드: 시간이 다 되면 손 안 댄 함은 사거리 안 적을 스스로 공격 ─────
export function autoEngage(state, side = 'blue') {
  const events = []
  for (const unit of combatants(state, side)) {
    if (unit.acted || unit.disabled || unit.convoy || state.over) continue
    const targets = targetsFrom(state, unit)
    if (!targets.length) continue
    // 격침할 수 있는 적 → 가장 약한 적 순
    const pick = targets.map((t) => ({ t, dmg: damage(unit.stats, unit, t) }))
      .sort((a, b) => (b.dmg >= b.t.hp) - (a.dmg >= a.t.hp) || a.t.hp - b.t.hp)[0].t
    const ev = attack(state, unit.id, pick.id)
    if (ev) events.push({ ...ev, auto: true })
  }
  return events
}

// ── 해군기지: 정박지에서 턴을 마친 우리 함은 기지 정비로 내구 회복 ─────
export function inHarbor(state, cell) {
  return Boolean(state.mission.harbor?.berths.some((b) => same(b, cell)))
}

function harborRepair(state) {
  const events = []
  for (const u of alive(state, 'blue')) {
    if (u.convoy || u.static || !inHarbor(state, u.pos) || u.hp >= u.stats.hp) continue
    const heal = Math.min(HARBOR_REPAIR, u.stats.hp - u.hp)
    u.hp += heal
    state.log.push({ round: state.round, side: 'blue', text: `${u.name} 기지 정비 +${heal}` })
    events.push({ type: 'repair', id: u.id, heal, harbor: true })
  }
  return events
}
