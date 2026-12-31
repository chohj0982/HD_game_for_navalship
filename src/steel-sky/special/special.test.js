import test from 'node:test'
import assert from 'node:assert/strict'
import { UNITS, FOE_DECKS, armyDeck, OPS } from '../data.js'
import { Sim, TICK } from '../sim.js'
const deck = armyDeck('kr', true, true).ids
const run = (s, t, f) => { for (let i = 0; i < t / TICK && !s.over; i += 1) { s.step(); f?.(); } }

test('의전 차량은 길이 비면 끝까지 가서 이기고, 부서지면 진다', () => {
  const s = new Sim({ op: 'escort', deck, foeDeck: FOE_DECKS.east.ids, seed: 2 }); s.units = s.units.filter((u) => !u.side); s.ai.t = Infinity; s.zones.forEach((z) => { z.own = 0; z.prog = 1 })
  assert.ok(s.vipCar.d.vip); run(s, 500); assert.equal(s.over, 'win'); assert.ok(s.t < OPS.escort.time)
  const q = new Sim({ op: 'escort', deck, foeDeck: FOE_DECKS.east.ids, seed: 2 }); q.step(); q.vipCar.alive = false; run(q, 2); assert.equal(q.over, 'lose')
})
test('적이 가까이 보이면 의전 차량이 멈춘다', () => {
  const s = new Sim({ op: 'escort', deck, foeDeck: FOE_DECKS.east.ids, seed: 2 }); s.units = s.units.filter((u) => u.vip); s.ai.t = Infinity; s.zones.forEach((z) => { z.own = 0; z.prog = 1 }); run(s, 16); assert.ok(s.vipCar.v > 3)
  const v = s.vipCar, e = s.spawn(1, 'infru', v.x + 150, v.z, 0); e.d = { ...e.d, weapons: [] }; e.w = []; run(s, 8); assert.ok(v.v < 1 && !v.path.length)
})
test('소형 잠수정은 해변 가까이에서 특수부대를 한 번 내려 준다', () => {
  const s = new Sim({ op: 'war', deck, foeDeck: FOE_DECKS.east.ids, seed: 2 }); s.units = []; s.ai.t = Infinity
  const b = s.beach[Math.floor(s.beach.length / 3)], u = s.spawn(0, 'dolgorae', b.x + b.sx * 200, b.z + b.sz * 200); s.byId = new Map([[u.id, u]]); s.orderMove(u, b.x - b.sx * 60, b.z - b.sz * 60)
  run(s, 60); assert.equal(s.units.filter((q) => q.type === 'udt').length, 1); assert.equal(u.waves, 0)
})
test('특전대는 일반 보병보다 가까이 가야 들킨다', () => assert.ok(UNITS.sfkr.stealth < UNITS.infkr.stealth && UNITS.sfkr.capture > UNITS.infkr.capture))
