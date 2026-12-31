import test from 'node:test'
import assert from 'node:assert/strict'
import { UNITS, IDS, NATIONS, CLASSES, PRESETS, FOE_DECKS, OPS, DECK_MAX, ARMIES, armyDeck } from './data.js'
import { Sim, report, TICK } from './sim.js'
import { armed, canLoad, counts, racks, style, used, STYLES } from './loadout.js'
import { armLook } from './arms.js'

const mk = (op, o = {}) => new Sim({ op, deck: PRESETS.kor.ids, foeDeck: FOE_DECKS.east.ids, seed: 3, ...o })
const run = (sim, secs, each) => { for (let i = 0; i < secs / TICK && !sim.over; i += 1) { sim.step(); each?.(i); sim.events = [] } }

test('무기 자료: 모두 나라·병종·공개 제원·출처가 있다', () => {
  assert.ok(IDS.length >= 80)
  for (const id of IDS) {
    const u = UNITS[id]
    assert.ok(NATIONS[u.nation] && CLASSES[u.cls], id)
    assert.ok(u.spec.length >= 3 && u.note && u.parts.length >= 1, id)
    assert.match(u.src, /^https:\/\/(en\.wikipedia\.org\/wiki|missilethreat\.csis\.org)\//)
    assert.ok((u.weapons.length || ['recon', 'uav', 'support'].includes(u.cls) || u.vip || u.frog) && u.weapons.every((w) => w.range > 0 && w.ammo > 0), id)
  }
  for (const d of [...Object.values(PRESETS), ...Object.values(FOE_DECKS)]) assert.ok(d.ids.length <= DECK_MAX && d.ids.every((id) => UNITS[id]))
})

test('증원은 보급을 쓰고, 다시 부르려면 기다려야 한다', () => {
  const s = mk('first'), p = s.sides[0].points
  assert.ok(s.call(0, 'k2', 0, 0))
  assert.equal(s.sides[0].points, p - UNITS.k2.cost)
  assert.equal(s.canCall(0, 'k2'), 'cool')
  s.sides[0].points = 0
  assert.equal(s.canCall(0, 'k9'), 'points')
})

test('빈 거점에 지상 부대가 들어가면 점령한다', () => {
  const s = mk('first', { foeDeck: [] }), z = s.zones[0]
  s.ai.t = Infinity
  s.spawn(0, 'k21', z.x, z.z)
  run(s, 20)
  assert.equal(z.own, 0)
  assert.ok(s.sides[0].score > 0)
})

test('전차 정면은 측면보다 잘 버틴다', () => {
  const s = mk('first'), t = s.spawn(1, 't90m', 0, 0, 0), q = UNITS.k2.weapons[0]
  const from = (x, z) => s.damage(q, { x, z }, t, true)
  assert.ok(from(100, 0) < from(0, 100))
  assert.ok(from(0, 100) <= from(-100, 0))
})

test('방공은 비행기를 떨어뜨리고, 전차포는 비행기를 못 쏜다', () => {
  const s = mk('first'); s.ai.t = Infinity
  const plane = s.spawn(1, 'f16', 500, 0, Math.PI), k2 = s.spawn(0, 'k2', 0, 0)
  assert.equal(s.canHit(UNITS.k2.weapons[0], plane), false)
  assert.equal(s.canHit(UNITS.msam.weapons[0], plane), true)
  assert.equal(s.canHit(UNITS.msam.weapons[0], k2), false)
})

test('같은 씨앗이면 같은 전투가 된다', () => {
  const go = () => { const s = mk('ridge'); s.call(0, 'k2', 0, 0); run(s, 90); return s.units.map((u) => [u.type, u.x.toFixed(3), u.hp.toFixed(3)]).join() }
  assert.equal(go(), go())
})

const pair = (op) => (OPS[op].nations ? { deck: armyDeck('kr').ids, foeDeck: armyDeck('cn').ids } : {})
for (const op of Object.keys(OPS)) test(`작전 '${OPS[op].name}'은 끝까지 진행되고 값이 깨지지 않는다`, () => {
  const s = mk(op, pair(op))
  run(s, OPS[op].time + 5, (i) => {
    if (i % 60 === 0) { const id = s.sides[0].deck[(i / 60) % 10], z = s.zones[i % s.zones.length]; s.call(0, id, z.x, z.z) }
    if (i % 150 === 0) for (const u of s.units) assert.ok([u.x, u.y, u.z, u.h, u.hp].every(Number.isFinite), `${u.type} ${u.x} ${u.y}`)
  })
  assert.ok(['win', 'lose'].includes(s.over))
  assert.equal(report(s).win, s.over === 'win')
})

test('나라별 편성: 모든 나라가 육해공을 갖추고 실제 있는 장비 번호만 쓴다', () => {
  for (const n of Object.keys(ARMIES)) {
    const { ids } = armyDeck(n)
    assert.ok(ids.every((id) => UNITS[id]), n)
    for (const c of ['tank', 'ifv', 'spg', 'sam', 'heli', 'dd', 'lhd', 'sub']) assert.ok(ids.some((id) => UNITS[id].cls === c), `${n} ${c}`)
    assert.ok(ids.some((id) => ['fighter', 'strike'].includes(UNITS[id].cls)), n)
  }
})

const sea = (o) => { const s = mk('war', { ...pair('war'), ...o }); s.ai.t = Infinity; s.units = []; s.think = () => {}; return s }

test('상륙정이 전차를 해변에 내려놓는다', () => {
  const s = sea()
  const l = s.spawn(0, 'dokdo', -300, 560, 0)
  s.orderMove(l, -400, 420)
  let landed = 0
  for (let i = 0; i < 120 / TICK && !landed; i += 1) { s.step(); landed = s.units.filter((u) => u.landed).length; s.events = [] }
  assert.ok(landed > 0)
  const t = s.units.find((u) => u.landed)
  assert.ok(s.map.height(t.x, t.z) > 0)
})

test('함정은 바다를, 전차는 땅을 벗어나지 않는다', () => {
  const s = sea()
  const d = s.spawn(0, 'sejong', -900, 700, 0), k = s.spawn(0, 'k2', -900, -300, 0)
  s.orderMove(d, 900, 600); s.orderMove(k, 400, 600)
  run(s, 200, (i) => { if (i % 15 === 0) { assert.ok(s.map.height(d.x, d.z) < -1.5, `${d.x} ${d.z}`); assert.ok(s.map.height(k.x, k.z) > -0.6) } })
  assert.ok(d.x > 600)
})

test('도산안창호급은 물속에서 탄도미사일을 쏘고, 요격미사일이 막는다', () => {
  const go = (def) => {
    const s = sea(), b = s.map.bases[1], H = s.hqs[1], hp = H.hp; let shot = 0, stop = 0
    s.spawn(0, 'dosan', -900, 700, 0)
    if (def) for (const k of [-50, 0, 50]) s.spawn(1, 'msam', b.x - 60, b.z + k)
    for (let i = 0; i < 100 / TICK; i += 1) { s.step(); for (const e of s.events) { if (e.k === 'tbm') shot += 1; if (e.k === 'intercept') stop += 1 } s.events = [] }
    return { shot, stop, hurt: hp - H.hp }
  }
  const a = go(false), d = go(true)
  assert.ok(a.shot >= 1 && a.hurt > 0 && a.stop === 0, JSON.stringify(a))
  assert.ok(d.shot >= 1 && d.stop >= 1, JSON.stringify(d))
})

test('탄도미사일은 방공이 있으면 막히고 없으면 맞는다', () => {
  const go = (def) => {
    let hits = 0, stops = 0
    for (let n = 1; n <= 12; n += 1) {
      const s = sea({ seed: n }), b = s.map.bases[0]
      if (def) for (const k of [-40, 40]) s.spawn(0, 'msam', b.x + 60, b.z + k)
      s.spawn(1, 'df21', 1000, -380)
      for (let i = 0; i < 60 / TICK; i += 1) { s.step(); for (const e of s.events) { if (e.k === 'intercept') stops += 1; if (e.k === 'land' && e.kind === 'tbm') hits += 1 } s.events = [] }
    }
    return [hits, stops]
  }
  assert.deepEqual(go(false), [12, 0])
  const [h, k] = go(true)
  assert.ok(k >= 8 && h <= 4, `${h} ${k}`)
})

// 무기가 많아 네 묶음으로 나눈다(--test-name-pattern으로 나란히 돌릴 수 있다)
for (const part of [0, 1, 2, 3]) test(`모든 무기가 실제로 발사되고, 맞으면 피해를 준다 ${part + 1}/4`, () => {
  const dummy = { A: ['f16', 'ah64'], G: ['bradley'], S: ['gren'], U: ['kilo'] }
  const bad = []
  for (const id of [...IDS, 'lcac'].filter((_, i) => i % 4 === part)) UNITS[id].weapons.forEach((w, wi) => {
    if (w.t === 'B') return // 요격 전용은 위 시험에서 확인
    const L = [...w.t].find((c) => dummy[c] && (c !== 'B'))
    let ok = false
    for (let n = 1; n <= 3 && !ok; n += 1) {
      const s = sea({ seed: n }), naval = UNITS[id].dom === 'sea', wet = L === 'S' || L === 'U'
      s.map.height = (x, z) => (wet || (naval && z > 0) ? -30 : naval ? (z > 0 ? -30 : 2) : 2); s.map.slope = () => 0; s.map.forest = () => 0; s.map.coast = () => 999; s.nav = {}; s.visible = () => true
      s.hqs = [null, null]; s.judge = () => {}
      const u = s.spawn(0, id, 0, naval ? 60 : 0, 0), d = Math.max(w.min + 30, Math.min(w.range * 0.7, 900))
      u.w.forEach((q, i) => { if (i !== wi) q.ammo = 0; q.cd = 0 })
      const e = s.spawn(1, w.radarOnly ? 'pantsir' : dummy[L][w.range < 700 && L === 'A' ? 1 : 0], d, naval && !wet ? -40 : naval ? 60 : 0, Math.PI)
      for (const q of e.w) q.ammo = 0
      e.hold = true; e.max = e.hp = 9999; e.fuel = 9999; if (e.air) s.move = (q, dt) => (q === e ? 0 : Sim.prototype.move.call(s, q, dt))
      s.orderAttack(u, e)
      for (let i = 0; i < 90 / TICK && !ok; i += 1) { s.step(); s.events = []; ok = e.hp < 9999 }
    }
    if (!ok) bad.push(`${id}/${w.name}`)
  })
  assert.deepEqual(bad, [])
})

test('무장 편성: 칸을 넘지 않고, 바꾼 무장이 전투에 나온다', () => {
  for (const id of IDS) for (const k of Object.keys(STYLES)) { const s = style(id, k); if (s === undefined) continue; const n = counts(id, s); for (const r of racks(id).racks) assert.ok(used(r, n) <= r.cap + 1e-6, `${id} ${k}`) }
  assert.ok(canLoad('f15k') && canLoad('sejong') && canLoad('k2') && canLoad('dosan'))
  const d = armed('f15k', style('f15k', 'ship'))
  assert.ok(d.weapons.find((q) => q.name.includes('하푼')).ammo > 0)
  assert.equal(armed('f15k', null), UNITS.f15k)
  // 고폭탄만 실은 전차는 전차 정면을 거의 못 뚫지만 계속 싸울 수 있다
  const sim = new Sim({ op: 'first', deck: ['k2'], foeDeck: ['t90m'], seed: 3, arms: [{ k2: armed('k2', { 0: 0, 2: 40 }) }, {}] })
  const u = sim.spawn(0, 'k2', 0, 0, 0)
  assert.equal(u.w[0].ammo, 0); assert.equal(u.w[2].ammo, 40)
  const f = new Sim({ op: 'first', deck: ['k2'], foeDeck: ['t90m'], seed: 3, arms: [{ k2: armed('k2', { 0: 20, 2: 20 }) }, {}] })
  const a = f.spawn(0, 'k2', -60, 0, 0); f.spawn(1, 'bmp3', 200, 0, Math.PI); f.spawn(1, 't90m', 230, 60, Math.PI)
  let n = 0; for (let i = 0; i < 20 / TICK; i += 1) { f.step(); n += f.events.filter((e) => e.k === 'fire' && e.u === a.id && e.kind === 'shell').length; f.events.length = 0 }
  assert.ok(n > 0 && n <= 6, `포신 하나로 20초에 ${n}발`)
})

test('무기 효과: 모든 무기에 발사와 명중 모습이 있다', () => {
  for (const id of IDS) for (const q of racks(id).all) { const a = armLook(q, UNITS[id].nation); assert.ok(a.muzzle && a.hit && a.size > 0, `${id} ${q.name}`); assert.ok(a.trail || ['shell', 'gun', 'arc', 'bomb', 'torp'].includes(q.kind), q.name) }
})

test('수송헬기는 태운 분대를 모두 뭍에 내려놓고 돌아간다', () => {
  for (const [type, n] of [['uh60', 1], ['kuh', 1], ['ch47', 3]]) {
    const s = sea(), z = s.zones.find((q) => !q.sea), u = s.spawn(0, type, -300, 0, 0)
    u.load = s.squads(0, UNITS[type].lift); s.orderMove(u, z.x, z.z, true)
    run(s, 110)
    const men = s.units.filter((q) => q.cls === 'inf')
    assert.equal(men.length, n, type); assert.ok(men.every((q) => q.landed && s.map.height(q.x, q.z) > 0), type)
    assert.ok(u.exit || !u.alive, type)
  }
})

test('보병은 거점을 점령하고, 엎드리면 철갑탄 피해를 덜 받는다', () => {
  const s = sea(), z = s.zones.find((q) => !q.sea), u = s.spawn(0, 'infkr', z.x, z.z, 0), t = s.spawn(1, 't90m', z.x + 900, z.z, Math.PI)
  const still = s.damage(t.d.weapons[0], t, u, true); assert.ok(still < u.max)
  u.moving = true; assert.ok(s.damage(t.d.weapons[0], t, u, true) > still)
  t.alive = false; run(s, 40); assert.equal(z.own === 0 || s.zones.find((q) => q.name === z.name).own === 0, true)
})

const war = (o = {}) => new Sim({ op: 'war', deck: armyDeck('kr', true).ids, foeDeck: armyDeck('ru', true).ids, seed: 3, ...o })
test('병력 규모: 크게 고르면 양쪽이 똑같이 늘고, 휴대폰은 상한이 낮다', () => {
  const n = war(), b = war({ scale: 'big' }), l = war({ scale: 'big', lean: true })
  assert.ok(b.count(0) >= n.count(0) * 5); assert.equal(b.count(0), b.count(1)); assert.ok(b.sides[0].points >= n.sides[0].points * 4)
  assert.ok(l.count(0) < b.count(0)); assert.ok(l.room(0) < b.room(0))
  for (const u of b.units) assert.ok(u.sea || !b.map.wet(u.x, u.z), `${u.type}가 물에 서 있다`)
})
test('한꺼번에 부르기: 시설 단계와 보급 안에서 부르고 한 묶음이 된다', () => {
  const s = war({ scale: 'big' }), p = s.sides[0].points, c = s.count(0), u = s.call(0, 'k2', 0, 0, 10)
  assert.equal(s.count(0) - c, 5); assert.equal(s.sides[0].points, p - UNITS.k2.cost * 5)
  assert.equal(s.units.filter((q) => q.grp === u.grp).length, 5); assert.equal(s.canCall(0, 'k2'), 'cool')
})
test('시설: 키우면 더 많이 부르고, 무너지면 줄고, 다시 지을 수 있다', () => {
  const s = war({ scale: 'big' }); s.judge = () => {}; s.think = () => {}
  assert.equal(s.limit(0, 'k2'), 5); assert.ok(s.build(0, 'plant')); assert.equal(s.canBuild(0, 'plant'), 'busy')
  for (let i = 0; i < 15 * 21; i += 1) s.step()
  assert.equal(s.lv(0, 'plant'), 2); assert.equal(s.limit(0, 'k2'), 8)
  const b = s.bld(0, 'plant'); s.hurt(b, 1e5, { side: 1 }, { kind: 'bomb' })
  assert.equal(s.limit(0, 'k2'), 1); assert.ok(s.events.some((e) => e.k === 'raze')); assert.ok(s.build(0, 'plant'))
})
test('시설: 적 포와 공격 명령으로 부술 수 있다', () => {
  const s = war({ scale: 'normal' }); s.think = () => {}; s.judge = () => {}
  const b = s.bld(1, 'plant'), u = [0, 1, 2].map((i) => s.spawn(0, 'k2', b.x - 220, b.z + i * 25, 0))
  for (const q of u) s.orderAttack(q, b)
  const hp = b.hp; for (let i = 0; i < 15 * 30; i += 1) s.step()
  assert.ok(b.hp < hp || !b.alive)
})
test('시설 단계와 시작 보급을 밖에서 정할 수 있다', () => {
  const s = war({ supply: [500, 40], bld: [{ camp: 3, plant: 0, depot: 2, base: 1 }, {}] })
  assert.equal(s.sides[0].points, 500); assert.equal(s.lv(0, 'camp'), 3); assert.equal(s.lv(0, 'plant'), 0); assert.equal(s.lv(1, 'camp'), 1)
})
