import test from 'node:test'
import assert from 'node:assert/strict'
import { UNITS, ARMIES, CLASSES, armyDeck } from '../data.js'
import { MORE_UNITS } from './more-data.js'
import { MORE_DIMS } from './more-dims.js'
import { CARRIERS } from './carrier-data.js'
import { Sim, TICK } from '../sim.js'

const war = () => { const s = new Sim({ op: 'war', deck: armyDeck('kr', true).ids, foeDeck: armyDeck('ru', true).ids, seed: 3 }); s.think = () => {}; s.units = []; return s }
const run = (s, sec) => { for (let i = 0; i < sec / TICK; i += 1) s.step() }
test('2차 자산 자료가 완전하다', () => {
  for (const [id, u] of [...Object.entries(MORE_UNITS), ...Object.entries(CARRIERS)]) {
    assert.ok(UNITS[id] && CLASSES[u.cls], id); assert.ok(u.name && u.note && u.src && u.spec.length >= 5 && u.parts.length >= 3, id)
    if (u.dom === 'air') assert.equal(MORE_DIMS[id].length, 3, id)
    for (const w of u.wing ?? []) assert.equal(UNITS[w].dom, 'air', `${id} ${w}`)
  }
  for (const id of Object.keys(CARRIERS)) assert.ok(Object.values(ARMIES).some((a) => a.ids.includes(id)), id)
})
test('항공모함이 함재기를 띄우고, 돌아온 비행기를 다시 싣는다', () => {
  const s = war(); assert.ok(s.map.sea)
  const p = s.map.ports[0], cv = s.spawn(0, 'nimitz', p.x, p.z, 0), pts = s.sides[0].points
  run(s, 40); const jets = s.units.filter((u) => u.ship === cv.id && u.air)
  assert.ok(jets.length >= 1 && jets.length <= 3, String(jets.length)); assert.ok(cv.waves < cv.d.waves)
  const left = cv.waves; jets[0].exit = true; cv.launch = 1e9; cv.refill = -1e9
  run(s, 45); assert.equal(jets[0].alive, false); assert.ok(cv.waves > left); assert.ok(s.sides[0].points >= pts)
})
test('급유기는 연료를 채우고 수송기는 탄약을 나눠 준다', () => {
  const s = war(), b = s.map.bases[0], f = s.spawn(0, 'kf21', b.x, b.z), k = s.spawn(0, 'k9', b.x + 900, b.z)
  for (const u of [f, s.spawn(0, 'kc330', b.x, b.z + 100), s.spawn(0, 'c130j', b.x + 900, b.z)]) u.order = { k: 'move', x: u.x, z: u.z }
  f.fuel = 30; k.w[0].ammo = 1; k.w[0].cd = 1e9; run(s, 20)
  assert.ok(f.fuel > 40, String(f.fuel)); assert.ok(k.w[0].ammo > 1)
})
test('전자전기 곁에서는 방공 명중률이 떨어진다', () => {
  const s = war(), a = s.spawn(0, 'kf21', 0, 0), sam = s.spawn(1, 's400', 400, 0), q = sam.w[0].q
  s.jams = [[], []]; const base = s.hitChance(sam, q, a, 400); s.jams = [[s.spawn(0, 'ea18g', 50, 0)], []]
  assert.ok(s.hitChance(sam, q, a, 400) < base)
})
