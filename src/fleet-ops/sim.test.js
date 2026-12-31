import assert from 'node:assert/strict'
import test from 'node:test'
import { BUDGET, DEFAULT_FLEET, HULLS, MISSIONS, fleetCost, shipStats } from './data.js'
import { distance, neighbors } from './hex.js'
import * as sim from './sim.js'
import { isLand, attack, autoSide, damage, endTurn, grade, newBattle, reachable, threatCells, unitById, useSkill, visibleTo } from './sim.js'

const mission = (id) => MISSIONS.find((m) => m.id === id)

test('육각 거리와 이웃', () => {
  assert.equal(distance({ c: 0, r: 0 }, { c: 3, r: 0 }), 3)
  for (const n of neighbors({ c: 4, r: 3 })) assert.equal(distance(n, { c: 4, r: 3 }), 1)
})

test('추천 함대는 예산 안이고 업그레이드가 능력치에 반영된다', () => {
  assert.ok(fleetCost(DEFAULT_FLEET) <= BUDGET)
  const ddg = shipStats({ hull: 'ddg', up: { radar: 2 }, sys: { cs: 'bl7', wpn: ['sm2'], gun: 'goalkeeper', prop: 'cogag', gt: 'lm2500' } })
  assert.equal(ddg.radar, 4 + 2 + 1, '기본 4 + 레이더 Lv2 + 이지스')
  assert.equal(ddg.def, 2)
  assert.equal(shipStats({ hull: 'ss', up: {}, tail: 'plus' }).stealth, 2)
  assert.equal(shipStats({ hull: 'ss', up: {}, tail: 'x' }).move, 3)
})

test('어뢰는 방어를 무시하고 수상함 대함 공격은 방어만큼 준다', () => {
  const sub = { kind: 'sub' }
  const ship = { kind: 'surface' }
  const target = { kind: 'surface', stats: { def: 2 } }
  assert.equal(damage({ atkS: 4 }, sub, target), 4)
  assert.equal(damage({ atkS: 5 }, ship, target), 3)
})

test('정숙이 높으면 같은 거리에서 탐지되지 않는다', () => {
  const st = newBattle(mission('hunt'), DEFAULT_FLEET)
  const sub = st.units.find((u) => u.side === 'red' && u.kind === 'sub')
  const ffg = st.units.find((u) => u.hull === 'ffg' && u.side === 'blue')
  ffg.pos = { c: sub.pos.c - 4, r: sub.pos.r }
  assert.equal(visibleTo(st, 'blue', sub), false)
  useSkill(st, ffg.id)
  assert.equal(visibleTo(st, 'blue', sub), true, '헬기 탐색으로 드러남')
})

test('이동은 육지를 지나지 못하고 공격하면 행동이 끝난다', () => {
  const st = newBattle(mission('buoys'), DEFAULT_FLEET)
  const u = st.units[0]
  for (const opt of reachable(st, u).values()) assert.ok(!st.mission.land.includes(`${opt.cell.c},${opt.cell.r}`))
  const foe = st.units.find((x) => x.side === 'red' && x.kind === 'surface')
  u.pos = { c: foe.pos.c - 2, r: foe.pos.r }
  const ev = attack(st, u.id, foe.id)
  assert.ok(ev && ev.dmg >= 0 && ev.salvo.length >= 1, '수상함 대함 공격은 일제 발사(요격 판정 포함)')
  assert.equal(unitById(st, u.id).acted, true)
  assert.ok(threatCells(st).size > 0)
})

test('폭풍 이벤트는 레이더를 줄였다가 되돌린다', () => {
  const st = newBattle(mission('rescue'), DEFAULT_FLEET)
  const ddg = st.units[0]
  const radar = ddg.stats.radar
  for (let i = 0; i < 2; i += 1) endTurn(st)
  assert.equal(st.round, 3)
  assert.equal(ddg.stats.radar, radar - 2)
  for (let i = 0; i < 3 && !st.over; i += 1) endTurn(st)
  if (!st.over) assert.equal(ddg.stats.radar, radar)
})

test('결전은 3턴에 아군 증원이 합류한다', () => {
  const st = newBattle(mission('finale'), DEFAULT_FLEET)
  const before = st.units.filter((u) => u.side === 'blue').length
  endTurn(st)
  const events = endTurn(st)
  assert.ok(events.some((e) => e.type === 'spawn'))
  assert.equal(st.units.filter((u) => u.side === 'blue').length, before + 1)
})

test('모든 작전이 자동 진행으로 끝까지 돈다', () => {
  for (const m of MISSIONS) {
    const st = newBattle(m, DEFAULT_FLEET)
    let guard = 0
    while (!st.over && guard < 20) {
      autoSide(st, 'blue')
      endTurn(st)
      guard += 1
    }
    assert.ok(st.over, m.id)
    assert.ok(['S', 'A', 'B', 'C'].includes(grade(st).letter))
  }
})

test('전무장: 기준선 7은 SM-3를 못 싣고, 기준선 9는 싣는다', async () => {
  const { normalizeSystems } = await import('./systems.js')
  assert.deepEqual(normalizeSystems('ddg', { cs: 'bl7', wpn: ['sm3', 'sm2'] }).wpn, ['sm2'])
  assert.deepEqual(normalizeSystems('ddg', { cs: 'bl9', wpn: ['sm3', 'sm6'] }).wpn, ['sm3', 'sm6'])
  assert.deepEqual(normalizeSystems('ffg', { cs: 'kcms', wpn: ['sm2', 'ksaam'] }).wpn, ['ksaam'])
})

test('기장: COGAG는 빠르지만 시끄럽고, CODLOG는 조용하다', async () => {
  const { powerOf, powerMove } = await import('./systems.js')
  assert.equal(powerOf('ddg', 'cogag', 'lm2500'), 100)
  assert.equal(powerMove('ddg', 'cogag', 'g4'), 1)
  assert.equal(powerMove('ddg', 'codog', 'lm2500'), -1)
  const loud = shipStats({ hull: 'ffg', up: {}, sys: { cs: 'kcms', wpn: [], gun: 'ciws2', prop: 'cogag', gt: 'lm2500' } })
  const quiet = shipStats({ hull: 'ffg', up: {}, sys: { cs: 'kcms', wpn: [], gun: 'ciws2', prop: 'codlog', gt: 'lm2500' } })
  assert.equal(loud.quiet, -1)
  assert.equal(quiet.quiet, 1)
})

test('탄도탄은 SM-3·SM-6가 없으면 막지 못하고, 있으면 요격을 시도한다', () => {
  const plain = newBattle(mission('shield'), DEFAULT_FLEET)
  const base = plain.units.find((u) => u.static)
  const hp = base.hp
  const { resolveBallistic, BALLISTIC_DMG } = sim
  const out = resolveBallistic(plain, { count: 1, aim: 'base' })
  assert.equal(out[0].shots.length, 0)
  assert.equal(base.hp, hp - BALLISTIC_DMG)
  const bmdFleet = [{ hull: 'ddg', up: {}, sys: { cs: 'bl9', wpn: ['sm3', 'sm6'], gun: 'phalanx', prop: 'cogag', gt: 'lm2500' }, name: 'A' }]
  const st = newBattle(mission('shield'), bmdFleet)
  const ev = resolveBallistic(st, { count: 2, aim: 'base' })
  assert.ok(ev.every((e) => e.shots.length >= 1 && e.shots[0].name === 'SM-3'))
})

test('함종 확대: 경비·지원함은 예산 안에서 건조되고 제원이 붙어 있다', async () => {
  const { HULLS } = await import('./data.js')
  for (const id of ['fs', 'opv', 'cg', 'aor']) {
    assert.ok(HULLS[id].spec?.length > 0, `${id} 제원`)
    assert.ok(HULLS[id].cost < HULLS.ffg.cost)
  }
  assert.equal(shipStats({ hull: 'aor', up: {} }).atkS, 0, '군수지원함은 공격하지 않는다')
})

test('군수지원함은 매 턴 옆 아군 유도탄을 다시 채우고, 해경 경비함은 내구를 회복시킨다', () => {
  const fleet = [DEFAULT_FLEET[0], { hull: 'aor', up: {}, name: '보급' }, { hull: 'cg', up: {}, name: '해경' }]
  const st = newBattle(mission('escort'), fleet)
  const [ddg, aor, cg] = ['b0', 'b1', 'b2'].map((id) => unitById(st, id))
  aor.pos = { ...ddg.pos, c: ddg.pos.c + 1 }
  cg.pos = { ...ddg.pos, c: ddg.pos.c + 2 }
  const full = ddg.defense.layers[0].ammo
  ddg.defense.layers[0].ammo = 0
  ddg.hp -= 4
  assert.ok(useSkill(st, aor.id))
  assert.equal(ddg.defense.layers[0].ammo, full)
  assert.equal(useSkill(st, aor.id), null, '같은 턴엔 한 번')
  const hp = ddg.hp
  useSkill(st, cg.id)
  assert.equal(ddg.hp, hp + 2)
})

test('기뢰부설함이 깐 기뢰를 지나는 적 수상함은 3 피해를 입고 그 칸에서 멈춘다', () => {
  const st = newBattle(mission('escort'), [{ hull: 'ml', up: {}, name: '기뢰' }])
  const ml = unitById(st, 'b0')
  assert.ok(useSkill(st, ml.id))
  assert.ok(st.mines.length >= 3)
  const foe = st.units.find((u) => u.side === 'red' && u.kind === 'surface')
  const mine = st.mines[0]
  // 기뢰 칸 바로 옆에서 기뢰를 지나 이동
  st.phase = 'red'
  const from = sim.reachable(st, { ...foe, pos: mine, moved: false })
  const target = [...from.values()].find((o) => o.steps === 1 && !(o.cell.c === mine.c && o.cell.r === mine.r))
  foe.pos = { ...target.cell }
  foe.moved = false
  const hp = foe.hp
  const ev = sim.moveUnit(st, foe.id, mine)
  assert.ok(ev?.mine, '기뢰 접촉')
  assert.equal(foe.hp, hp - 3)
  assert.equal(st.mines.some((m) => m.c === mine.c && m.r === mine.r), false, '터진 기뢰는 사라짐')
})

test('함대 이동: 여러 척이 진형을 맞춰 함께 움직이고, 미리 보기는 상태를 바꾸지 않는다', () => {
  const st = newBattle(mission('escort'), DEFAULT_FLEET)
  const ids = sim.combatants(st, 'blue').map((u) => u.id)
  const flag = unitById(st, ids[0])
  const anchor = [...sim.reachable(st, flag).values()].sort((a, b) => b.steps - a.steps)[0].cell
  const before = ids.map((id) => ({ ...unitById(st, id).pos }))
  const plan = sim.planFleetMove(st, ids, anchor, 'column')
  assert.deepEqual(ids.map((id) => unitById(st, id).pos), before, '미리 보기는 그대로')
  assert.equal(plan.length, ids.length)
  const evs = sim.fleetMove(st, ids, anchor, 'column')
  assert.ok(evs.length >= 2, '두 척 이상 움직임')
  assert.deepEqual(unitById(st, ids[0]).pos, anchor, '기함은 목표 칸에')
  const cells = new Set(ids.map((id) => `${unitById(st, id).pos.c},${unitById(st, id).pos.r}`))
  assert.equal(cells.size, ids.length, '같은 칸에 겹치지 않음')
})

test('진형 자리: 원형진은 기함 둘레 1칸, 횡진은 양옆으로 번갈아', () => {
  const st = newBattle(mission('escort'), DEFAULT_FLEET)
  const ids = sim.combatants(st, 'blue').map((u) => u.id)
  const anchor = { c: 6, r: 4 }
  for (const slot of sim.formationSlots(st, ids, anchor, 'ring').slice(1)) assert.equal(distance(slot, anchor), 1)
  const ab = sim.formationSlots(st, ids, anchor, 'abreast')
  assert.equal(distance(ab[1], anchor), 1)
  assert.equal(distance(ab[2], anchor), 1)
  assert.equal(distance(ab[1], ab[2]), 2, '양옆')
})

test('이동 되돌리기는 공격 전에만, 새 적을 찾았으면 안 된다', () => {
  const st = newBattle(mission('escort'), DEFAULT_FLEET)
  const u = sim.combatants(st, 'blue')[0]
  const start = { ...u.pos }
  const opt = [...sim.reachable(st, u).values()].find((o) => o.steps === 1)
  sim.moveUnit(st, u.id, opt.cell)
  if (u.undo) {
    assert.ok(sim.undoMove(st, u.id))
    assert.deepEqual(u.pos, start)
    assert.equal(u.moved, false)
  }
  sim.moveUnit(st, u.id, opt.cell)
  sim.waitUnit(st, u.id)
  assert.equal(sim.undoMove(st, u.id), null, '대기 뒤엔 못 무름')
})

test('집중 사격: 사거리 안의 고른 함들이 한 표적을 차례로 쏜다', () => {
  const st = newBattle(mission('escort'), DEFAULT_FLEET)
  const foe = st.units.find((u) => u.side === 'red' && u.kind === 'surface')
  const shooters = sim.combatants(st, 'blue').filter((u) => u.kind === 'surface')
  const free = [...sim.reachable(st, { ...foe, side: 'blue', moved: false, acted: false, stats: { ...foe.stats, move: 2 } }).values()].filter((o) => o.steps >= 1).map((o) => o.cell)
  shooters.forEach((u, i) => { u.pos = { ...free[i] } })
  for (const u of shooters) foe.revealed = 2
  const hp = foe.hp
  const evs = sim.fleetFire(st, shooters.map((u) => u.id), foe.id)
  assert.ok(evs.length >= 1)
  assert.ok(foe.hp < hp || evs.every((e) => e.dmg === 0))
  assert.ok(shooters.filter((u) => evs.some((e) => e.id === u.id)).every((u) => u.acted))
})

test('우클릭 공격: 사거리 밖이면 다가가서 쏘고, 못 닿으면 표적만 지정한다', () => {
  const st = newBattle(mission('escort'), DEFAULT_FLEET)
  const u = sim.combatants(st, 'blue').find((x) => x.kind === 'surface')
  const foe = st.units.find((x) => x.side === 'red' && x.kind === 'surface')
  foe.revealed = 3
  const evs = sim.attackMove(st, u.id, foe.id)
  const fired = evs.some((e) => e.type === 'attack')
  if (fired) assert.ok(u.acted)
  else {
    assert.equal(u.designated, foe.id, '표적 지정')
    // 사거리에 들어오면 턴 끝 자동 사격
    const cell = [...sim.reachable(st, { ...foe, side: 'blue', moved: false, acted: false, stats: { ...foe.stats, move: 3 } }).values()].find((o) => o.steps >= 1 && distance(o.cell, foe.pos) <= u.stats.range)?.cell
    if (cell) {
      u.pos = { ...cell }
      const ev = sim.fireDesignated(st, 'blue')
      assert.equal(ev.length, 1)
      assert.equal(u.designated, null)
    }
  }
  assert.ok(sim.weaponList(u).some((w) => w.id === 'S'), '무장 목록에 대함 공격')
})

test('잠수함 4종이 모두 설계실에 있고 3D 함급과 이어진다', () => {
  for (const hull of ['ss18', 'ss', 'ssn', 'ssx']) {
    const s = shipStats({ hull, up: {}, tail: 'plus' })
    assert.ok(s.hp > 0 && s.sonar > 0, hull)
    assert.equal(HULLS[hull].kind, 'sub')
  }
  assert.deepEqual(['ss18', 'ss', 'ssn', 'ssx'].map((h) => HULLS[h].subClass), ['k1800', 'k3000', 'n', 'x'])
})

test('바로 옆 잠수함에는 폭뢰(대잠 +2), 멀면 대잠 어뢰', () => {
  const st = newBattle(mission('hunt'), DEFAULT_FLEET)
  const ship = st.units.find((u) => u.side === 'blue' && u.kind === 'surface' && u.stats.atkU > 0)
  const sub = st.units.find((u) => u.side === 'red' && u.kind === 'sub')
  const near = neighbors(sub.pos).find((n) => !st.units.some((u) => u.pos.c === n.c && u.pos.r === n.r) && n.c >= 0 && n.r >= 0)
  ship.pos = { ...near }
  sub.revealed = 2
  assert.equal(sim.weaponOf(ship, sub), 'depth')
  assert.equal(sim.previewAttack(st, ship, sub).depth, true)
  const hp = sub.hp
  const ev = attack(st, ship.id, sub.id)
  assert.equal(ev.weapon, 'depth')
  assert.equal(hp - sub.hp, Math.min(hp, ship.stats.atkU + sim.DEPTH_BONUS))
  assert.equal(st.tally.depthHits, 1)
  assert.equal(sim.weaponOf({ ...ship, pos: { c: sub.pos.c + 3, r: sub.pos.r } }, sub), 'asw')
  assert.ok(sim.weaponList(ship).some((w) => w.id === 'D'))
})

test('대잠헬기는 4칸 안 잠수함을 2턴 드러내고 가장 가까운 한 척에 경어뢰를 떨어뜨린다', () => {
  const st = newBattle(mission('hunt'), [{ hull: 'ffg', up: {}, name: '헬기함' }])
  const ffg = unitById(st, 'b0')
  const sub = st.units.find((u) => u.side === 'red' && u.kind === 'sub')
  const near = neighbors(sub.pos).map((n) => neighbors(n)).flat().find((n) => distance(n, sub.pos) === 2 && n.c >= 0 && n.r >= 0 && !st.units.some((u) => u.pos.c === n.c && u.pos.r === n.r))
  ffg.pos = { ...near }
  const hp = sub.hp
  const ev = useSkill(st, ffg.id)
  assert.ok(ev.strike)
  assert.equal(ev.strike.target, sub.id)
  assert.equal(sub.revealed, 2)
  assert.equal(hp - sub.hp, Math.min(hp, sim.heloDamage(ffg)))
  assert.ok(sim.weaponList(ffg).some((w) => w.id === 'H'))
  // 4칸 밖이면 아무것도 못 찾는다
  const st2 = newBattle(mission('hunt'), [{ hull: 'ffg', up: {}, name: '헬기함' }])
  const far = unitById(st2, 'b0')
  far.pos = { c: 0, r: 0 }
  for (const u of st2.units) if (u.side === 'red' && u.kind === 'sub' && distance(u.pos, far.pos) <= 4) u.pos = { c: 12, r: 8 }
  assert.equal(useSkill(st2, far.id).strike, null)
})

test('궁극기 대잠초계기: 게이지가 차야 쓰고, 소노부이로 3턴 드러내며 잠수함 최대 2척에 경어뢰', () => {
  const st = newBattle(mission('hunt'), DEFAULT_FLEET)
  assert.equal(st.ult, sim.ULT_START)
  assert.equal(sim.canUseUlt(st), false)
  const sub = st.units.find((u) => u.side === 'red' && u.kind === 'sub')
  assert.equal(sim.usePatrolPlane(st, sub.pos), null, '게이지 부족')
  st.ult = sim.ULT_MAX
  const hp = sub.hp
  const ev = sim.usePatrolPlane(st, sub.pos)
  assert.ok(ev)
  assert.equal(st.ult, 0)
  assert.ok(ev.buoys.length >= 1 && ev.buoys.length <= 7)
  assert.ok(ev.revealed.includes(sub.id))
  assert.ok(ev.strikes.length >= 1 && ev.strikes.length <= sim.ULT_TORPEDOES)
  assert.equal(hp - sub.hp, Math.min(hp, sim.ULT_DMG))
  assert.equal(sub.revealed, 3)
  // 턴이 지나면 게이지가 다시 찬다, 부이 장벽은 남은 동안 드러냄 유지
  endTurn(st)
  if (!st.over) {
    assert.ok(st.ult >= sim.ULT_PER_ROUND)
    if (!sub.disabled && distance(sub.pos, ev.cell) <= sim.ULT_RADIUS) assert.ok(sub.revealed >= 1)
  }
})

test('초계기 기종마다 탐색 반경·경어뢰 수가 다르다(터보프롭 4칸·2발, 제트 3칸·3발)', () => {
  for (const [kind, radius, torps] of [['p3', 4, 2], ['p8', 3, 3]]) {
    const st = newBattle(mission('hunt'), DEFAULT_FLEET)
    st.mpa = kind
    assert.equal(sim.mpaOf(st).radius, radius)
    st.ult = sim.ULT_MAX
    const sub = st.units.find((u) => u.side === 'red' && u.kind === 'sub')
    const ev = sim.usePatrolPlane(st, sub.pos)
    assert.equal(ev.mpa, kind)
    assert.ok(ev.strikes.length <= torps)
    assert.equal(st.sonobuoys.at(-1).radius, radius)
  }
})

test('잠수함은 부상(기동 +1·정숙 0)과 잠항을 오갈 수 있고 한 턴에 한 번만', () => {
  const st = newBattle(mission('hunt'), [{ hull: 'ss', up: {}, name: '잠수함' }])
  const sub = unitById(st, 'b0')
  const { move, stealth } = sub.stats
  const up = sim.toggleDive(st, sub.id)
  assert.equal(up.surfaced, true)
  assert.equal(sub.stats.move, move + 1)
  assert.equal(sub.stats.stealth, 0)
  assert.equal(sim.toggleDive(st, sub.id), null)
  sub.dived = false
  sim.toggleDive(st, sub.id)
  assert.equal(sub.surfaced, false)
  assert.equal(sub.stats.move, move)
  assert.equal(sub.stats.stealth, stealth)
  const ship = newBattle(mission('hunt'), DEFAULT_FLEET).units.find((u) => u.side === 'blue' && u.kind === 'surface')
  assert.equal(sim.canDive(st, ship), false)
})

test('실시간 모드 자동 교전: 손 안 댄 함은 사거리 안 적 중 격침 가능한 적부터 쏜다', () => {
  const m = MISSIONS.find((x) => newBattle(x, DEFAULT_FLEET).units.some((u) => u.side === 'red' && u.kind === 'surface'))
  const st = newBattle(m, DEFAULT_FLEET)
  const ship = st.units.find((u) => u.side === 'blue' && u.kind === 'surface' && u.stats.atkS > 0)
  const foe = st.units.find((u) => u.side === 'red' && u.kind === 'surface')
  for (const u of st.units) if (u.side === 'blue' && u !== ship) u.acted = true
  const near = neighbors(foe.pos).concat(neighbors(foe.pos).flatMap((n) => neighbors(n)))
    .find((n) => n.c >= 0 && n.r >= 0 && distance(n, foe.pos) === 2 && !st.units.some((u) => u.pos.c === n.c && u.pos.r === n.r))
  ship.pos = { ...near }
  foe.revealed = 2
  const evs = sim.autoEngage(st, 'blue')
  assert.equal(evs.length, 1)
  assert.equal(evs[0].auto, true)
  assert.equal(ship.acted, true)
  assert.equal(sim.autoEngage(st, 'blue').length, 0)
})

test('잠수함 심도 4단계와 배터리: 깊은 심도는 은밀 +1·수상함 공격 불가, 잠항하면 배터리가 줄고 잠망경 심도에서 충전', () => {
  const st = newBattle(mission('hunt'), [{ hull: 'ss', up: {}, name: '잠수함' }])
  const sub = unitById(st, 'b0')
  assert.equal(sub.depth, 'shallow')
  assert.equal(sub.battery, 100)
  const stealth = sub.stats.stealth
  assert.ok(sim.setDepth(st, sub.id, 'deep'))
  assert.equal(sub.stats.stealth, stealth + 1)
  assert.equal(sim.canHit(sub, { kind: 'surface' }), 0)
  endTurn(st)
  assert.equal(sub.battery, 75)
  for (let i = 0; i < 6 && !st.over; i += 1) { if (st.phase !== 'blue') break; endTurn(st) }
  assert.ok(sub.battery >= 0)
  const st2 = newBattle(mission('hunt'), [{ hull: 'ss', up: {}, name: '잠수함' }])
  const s2 = unitById(st2, 'b0')
  s2.battery = 10
  sim.setDepth(st2, s2.id, 'periscope')
  endTurn(st2)
  assert.equal(s2.battery, 40)
  const n = newBattle(mission('hunt'), [{ hull: 'ssn', up: {}, tail: 'x', name: '원자력' }])
  assert.equal(unitById(n, 'b0').battery, undefined)
})

test('모든 작전은 넓은 25×17 바다', () => {
  for (const m of MISSIONS.filter((q) => !q.real)) { assert.equal(m.cols, 25); assert.equal(m.rows, 17) }
})

test('대항군 진영: 함종이 바뀌고 모든 적함이 바다 칸에 겹치지 않게 선다', async () => {
  const { FACTIONS } = await import('./data.js')
  for (const id of Object.keys(FACTIONS)) {
    for (const m of MISSIONS) {
      const st = newBattle(m, structuredClone(DEFAULT_FLEET), { faction: id })
      assert.equal(st.faction, id)
      const seen = new Set()
      for (const u of st.units) {
        const k = `${u.pos.c},${u.pos.r}`
        assert.ok(!seen.has(k), `${id}/${m.id} 겹침 ${k}`)
        seen.add(k)
        assert.ok(u.pos.c >= 0 && u.pos.c < m.cols && u.pos.r >= 0 && u.pos.r < m.rows)
        assert.ok(!isLand(m, u.pos), `${id}/${m.id} 섬 위 ${k}`)
      }
    }
  }
  const storm = newBattle(MISSIONS[0], structuredClone(DEFAULT_FLEET), { faction: 'storm' })
  assert.ok(storm.units.filter((u) => u.type === 'rfac').length >= 2)
  const dragon = newBattle(MISSIONS[3], structuredClone(DEFAULT_FLEET), { faction: 'dragon' })
  assert.ok(dragon.units.some((u) => u.type === 'rssn'))
})
