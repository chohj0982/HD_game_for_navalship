import test from 'node:test'
import assert from 'node:assert/strict'
import { UNITS, ARMIES, CLASSES, armyDeck } from '../data.js'
import { LAND_UNITS } from './land-data.js'
import { LAND_DIMS } from './land-dims.js'
import { LAND_MODELS } from './land-models.js'
import { Sim, TICK } from '../sim.js'

const war = () => { const s = new Sim({ op: 'war', deck: armyDeck('kr', true).ids, foeDeck: armyDeck('ru', true).ids, seed: 3 }); s.think = () => {}; s.units = []; return s }
const run = (s, sec) => { for (let i = 0; i < sec / TICK; i += 1) s.step() }
const hold = (u) => { u.order = { k: 'move', x: u.x, z: u.z }; return u }
test('지상 무기 자료와 모델이 완전하다', () => {
  assert.deepEqual(Object.keys(LAND_UNITS).sort(), Object.keys(LAND_MODELS).sort())
  for (const [id, u] of Object.entries(LAND_UNITS)) {
    assert.ok(UNITS[id] && CLASSES[u.cls] && LAND_DIMS[id].length === 4, id); assert.ok(u.name && u.note && u.src && u.spec.length >= 5 && u.parts.length >= 1, id)
    assert.ok(Object.values(ARMIES).some((a) => a.ids.includes(id)), id)
  }
})
test('차체 크기가 제원과 맞는다', () => {
  for (const [id, f] of Object.entries(LAND_MODELS)) {
    const g = f(false).hull; g.computeBoundingBox(); const b = g.boundingBox, [L, W] = LAND_DIMS[id]
    assert.ok(b.max.x - b.min.x < L * 1.12 + 0.3 && b.max.z - b.min.z < W * 1.2 + 0.3 && b.max.z - b.min.z > W * 0.8, `${id} ${(b.max.x - b.min.x).toFixed(1)}/${L} ${(b.max.z - b.min.z).toFixed(1)}/${W}`)
  }
})
test('구난전차는 고치고 탄약차는 탄약을 채운다', () => {
  const s = war(), b = s.map.bases[0], x = b.x + 1100, k = hold(s.spawn(0, 'k9', x, b.z)); hold(s.spawn(0, 'm88', x + 60, b.z)); hold(s.spawn(0, 'k10', x - 60, b.z))
  k.hp = k.max * 0.4; k.hit = -99; k.w[0].ammo = 1; k.w[0].cd = 1e9; run(s, 20)
  assert.ok(k.hp > k.max * 0.6, String(k.hp / k.max)); assert.ok(k.w[0].ammo > 1)
})
test('방공 레이더는 명중률을 올리고 크라수하는 유도무기를 흐트러뜨린다', () => {
  const s = war(), sam = s.spawn(0, 'chunma', 0, 0), jet = s.spawn(1, 'su35', 400, 0), q = sam.w[0].q
  s.jams = [[], []]; s.cues = [[], []]; s.shades = [[], []]; const base = s.hitChance(sam, q, jet, 400); s.cues[0] = [s.spawn(0, 'mfr', 60, 0)]
  assert.ok(s.hitChance(sam, q, jet, 400) > base)
  const f = s.spawn(0, 'kf21', 0, 300), a = Object.values(UNITS).flatMap((u) => u.weapons).find((w) => w.kind === 'agm'), t = s.spawn(1, 't90m', 300, 300), b1 = s.hitChance(f, a, t, 300); s.shades[1] = [s.spawn(1, 'krasukha', 340, 300)]
  assert.ok(s.hitChance(f, a, t, 300) < b1)
})
test('대포병레이더는 방금 쏜 적 포병을 찾아낸다', () => {
  const s = war(), r = hold(s.spawn(0, 'tpq53', 0, 0)), e = hold(s.spawn(1, 'koalitsiya', 1700, 0)); run(s, 2); assert.ok(!s.visible(0, e))
  e.fired = s.t; run(s, 1.5); assert.ok(r.alive && s.visible(0, e))
})
