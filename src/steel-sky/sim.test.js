import test from 'node:test'
import assert from 'node:assert/strict'
import { UNITS, IDS, NATIONS, CLASSES, PRESETS, FOE_DECKS, OPS, DECK_MAX } from './data.js'
import { Sim, report, TICK } from './sim.js'

const mk = (op, o = {}) => new Sim({ op, deck: PRESETS.kor.ids, foeDeck: FOE_DECKS.east.ids, seed: 3, ...o })
const run = (sim, secs, each) => { for (let i = 0; i < secs / TICK && !sim.over; i += 1) { sim.step(); each?.(i); sim.events = [] } }

test('무기 자료: 32종 모두 나라·병종·공개 제원·출처가 있다', () => {
  assert.equal(IDS.length, 32)
  for (const id of IDS) {
    const u = UNITS[id]
    assert.ok(NATIONS[u.nation] && CLASSES[u.cls], id)
    assert.ok(u.spec.length >= 5 && u.note && u.parts.length >= 3, id)
    assert.match(u.src, /^https:\/\/en\.wikipedia\.org\/wiki\//)
    assert.ok(u.weapons.length && u.weapons.every((w) => w.range > 0 && w.ammo > 0), id)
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

for (const op of Object.keys(OPS)) test(`작전 '${OPS[op].name}'은 끝까지 진행되고 값이 깨지지 않는다`, () => {
  const s = mk(op)
  run(s, OPS[op].time + 5, (i) => {
    if (i % 60 === 0) { const id = s.sides[0].deck[(i / 60) % 10], z = s.zones[i % s.zones.length]; s.call(0, id, z.x, z.z) }
    if (i % 150 === 0) for (const u of s.units) assert.ok([u.x, u.y, u.z, u.h, u.hp].every(Number.isFinite), `${u.type} ${u.x} ${u.y}`)
  })
  assert.ok(['win', 'lose'].includes(s.over))
  assert.equal(report(s).win, s.over === 'win')
})
