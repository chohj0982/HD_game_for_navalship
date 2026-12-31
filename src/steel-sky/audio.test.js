import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { UNITS } from './data.js'
import { pick, fireSound, gunKind, engineOf, loud, airCut, delayOf } from './audio/pick.js'
import { Queue, choose } from './audio/queue.js'
import { Sim } from './sim.js'
import { armyDeck } from './data.js'

const dir = new URL('./assets/snd/', import.meta.url), bank = JSON.parse(readFileSync(new URL('bank.json', dir)))
const all = Object.values(UNITS).flatMap((u) => u.weapons.map((q) => [u, q]))

test('모든 무기에 발사음이 있고, 그 소리 파일이 있다', () => {
  for (const [u, q] of all) {
    if (q.kind === 'bomb') continue
    const s = fireSound(q, { n: (q.salvo ?? 1) - 1, cls: u.cls }); assert.ok(s, `${u.name} ${q.name}`)
    assert.ok(bank[s.id], s.id); if (s.alt) assert.ok(bank[s.alt], s.alt); assert.ok(s.rate > 0.5 && s.rate < 1.6 && s.g > 0)
  }
})
test('총은 종류별로 다른 소리를 낸다', () => {
  const k = (n) => gunKind(all.find(([, q]) => q.name.includes(n))[1])
  assert.equal(k('K2C1 소총'), 'rifle'); assert.equal(k('K15 기관총'), 'lmg'); assert.equal(k('12.7mm'), 'hmg'); assert.equal(k('40mm 기관포'), 'ac'); assert.equal(k('팰렁스'), 'gat'); assert.equal(k('7연장'), 'gau')
})
test('착탄음은 표적과 물에 따라 다르다', () => {
  const f = (o) => pick('boom', { land: { kind: 'shell', ...o } })
  assert.equal(f({ hit: true, tc: 'tank' }).id, 'clang'); assert.equal(f({ hit: true, tc: 'sam' }).id, 'exs'); assert.equal(f({ water: true }).id, 'splash'); assert.equal(f({ hit: false }).id, 'dirt'); assert.equal(pick('boom', { land: { kind: 'torp' } }).id, 'under')
  for (const kind of ['arc', 'rocket', 'bomb', 'tbm', 'cruise', 'asm', 'agm', 'atgm', 'sam', 'aam']) assert.ok(bank[pick('boom', { land: { kind, q: { dmg: 100, name: '' } } }).id])
})
test('엔진 소리: 보병 말고 모든 부대', () => { for (const [id, u] of Object.entries(UNITS)) { const e = engineOf(id, u.cls); if (u.cls === 'inf') assert.equal(e, null); else assert.ok(bank[e.id], id) } })
test('멀수록 작고 둔하고 늦다', () => { assert.ok(loud(50, 200) > loud(500, 200) && loud(500, 200) > loud(2000, 200)); assert.ok(airCut(20) > 9000 && airCut(1000) < 2200); assert.ok(Math.abs(delayOf(680) - 2) < 1e-9) })
test('부대가 아주 많아도 동시에 나는 소리 수를 넘지 않고 큰 소리가 남는다', () => {
  const q = new Queue(14); let peak = 0, big = 0
  for (let t = 0; t < 20; t += 0.016) {
    for (let i = 0; i < 6; i += 1) q.push({ at: t + Math.random(), end: t + 2, v: Math.random() * 0.3, p: 1, fam: ['small', 'ac', 'cannon', 'exp'][i % 4], pan: Math.random() * 2 - 1, id: 'x' })
    if (Math.abs(t % 2 - 1) < 0.008) q.push({ at: t, end: t + 3, v: 0.9, p: 6, fam: 'big', pan: 0, id: 'boss' })
    const { go } = q.pump(t); big += go.filter((e) => e.id === 'boss').length; peak = Math.max(peak, q.live.length); assert.ok(q.wait.length <= 14 * 5 + 1)
  }
  assert.ok(peak <= 14, String(peak)); assert.ok(big >= 9, String(big)); assert.ok(q.heat > 1 && q.dropped > 500)
})
test('엔진 자리: 종류별 상한, 나머지 힘은 합친다', () => {
  const l = Array.from({ length: 200 }, (_, i) => ({ key: i, id: i % 2 ? 'tank_l' : 'heli_l', v: 0.3 / (1 + i / 20) })), o = choose(l, 5, 2)
  assert.equal(o.length, 4); assert.ok(o[0].v > l[0].v && o[0].v < 0.6)
})
test('소리 파일은 작게: 합쳐서 1 MB 아래', () => { const n = readdirSync(dir).filter((f) => f.endsWith('.mp3')); assert.ok(n.reduce((a, f) => a + statSync(new URL(f, dir)).size, 0) < 1e6); assert.equal(n.length, Object.keys(bank).length) })
test('실제 총력전의 사건으로 돌려도 소리가 이어지고 한도를 지킨다', () => {
  const sim = new Sim({ op: 'war', deck: armyDeck('kr', true, false).ids, foeDeck: armyDeck('ru', true, false).ids, seed: 5 }), q = new Queue(14), seen = {}; let t = 0, peak = 0
  sim.auto = true
  for (let i = 0; i < 9000 && !sim.over; i += 1) {
    if (i % 60 === 0) for (const id of sim.sides[0].deck ?? []) sim.call?.(0, id, -600, 0)
    sim.step(); t = sim.t
    for (const e of sim.events.splice(0)) {
      const s = e.k === 'fire' ? sim.shots.find((k) => k.id === e.s) : null, r = s ? pick(s.kind, { fire: s.q, n: e.n, cls: sim.units.find?.((u) => u.id === e.u)?.cls }) : e.k === 'land' ? pick('boom', { land: e }) : null
      if (!r) continue
      assert.ok(bank[r.id], r.id); seen[r.id] = (seen[r.id] ?? 0) + 1; const d = Math.hypot(e.x ?? s.x0, (e.z ?? s.z0) - 200, 300); q.push({ id: r.id, at: t + delayOf(d), end: t + delayOf(d) + 2, v: r.g * loud(d, r.r), p: r.p, fam: r.fam, pan: 0 })
    }
    q.pump(t); q.cool(1 / 30); peak = Math.max(peak, q.live.length)
  }
  assert.ok(Object.keys(seen).length >= 8, JSON.stringify(seen)); assert.ok(peak > 1 && peak <= 14, String(peak))
})
