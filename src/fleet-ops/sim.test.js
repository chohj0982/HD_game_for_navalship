import assert from 'node:assert/strict'
import test from 'node:test'
import { BUDGET, DEFAULT_FLEET, MISSIONS, fleetCost, shipStats } from './data.js'
import { distance, neighbors } from './hex.js'
import * as sim from './sim.js'
import { attack, autoSide, damage, endTurn, grade, newBattle, reachable, threatCells, unitById, useSkill, visibleTo } from './sim.js'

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
