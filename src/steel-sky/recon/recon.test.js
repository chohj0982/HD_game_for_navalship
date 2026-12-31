import test from 'node:test'
import assert from 'node:assert/strict'
import { UNITS, ARMIES } from '../data.js'
import { Sim, TICK } from '../sim.js'
import { RECON_UNITS, RECON_ARMIES } from './recon-data.js'
import { RECON_AIR } from './recon-air.js'
import { RECON_DIMS } from './recon-dims.js'
import { SATS, KIND, SPACE, spaceOf } from './sat-data.js'
import { orbitsOf, at, period, below, reach, sky, nextPass, shaded, RE, D } from './orbit.js'

const mk = (space) => new Sim({ op: 'first', deck: ['infkr', 'k2'], foeDeck: ['t90m'], seed: 3, space })
const run = (s, sec) => { for (let i = 0; i < sec / TICK; i += 1) s.step() }

test('정찰 자산은 자료, 모형, 치수가 모두 짝이 맞는다', () => {
  assert.deepEqual(Object.keys(RECON_UNITS).sort(), Object.keys(RECON_AIR).sort()); assert.deepEqual(Object.keys(RECON_UNITS).sort(), Object.keys(RECON_DIMS).sort())
  for (const [n, ids] of Object.entries(RECON_ARMIES)) for (const id of ids) assert.ok(UNITS[id] && ARMIES[n].ids.includes(id), n + id)
})

test('모형 크기가 공개 치수와 맞는다', () => {
  for (const [id, f] of Object.entries(RECON_AIR)) {
    const m = f(false), a = m.hull.attributes.position, [L, W, H] = RECON_DIMS[id]; let x0 = 1e9, x1 = -1e9, z = 0, y = -1e9
    for (let i = 0; i < a.count; i += 1) { x0 = Math.min(x0, a.getX(i)); x1 = Math.max(x1, a.getX(i)); z = Math.max(z, Math.abs(a.getZ(i))); y = Math.max(y, a.getY(i)); assert.ok(Number.isFinite(a.getX(i) + a.getY(i) + a.getZ(i)), id) }
    for (const r of m.rotors ?? []) { r.geo.computeBoundingBox(); const b = r.geo.boundingBox; if (r.axis === 'x') { x0 = Math.min(x0, r.pos[0] + b.min.x); x1 = Math.max(x1, r.pos[0] + b.max.x) } else y = Math.max(y, r.pos[1] + b.max.y) }
    assert.ok(Math.abs(x1 - x0 - L) < L * 0.02, `${id} 길이 ${x1 - x0}`); assert.ok(Math.abs(z * 2 - W) < W * 0.02, `${id} 폭 ${z * 2}`); assert.ok(Math.abs(y + m.stand - H) < H * 0.04, `${id} 높이 ${y + m.stand}`)
  }
})

test('무장 없는 정찰기는 바로 돌아가지 않고 떠 있으며, 공격 명령은 이동이 된다', () => {
  const s = mk(), u = s.spawn(0, 'e737', -600, 0, 0), e = s.spawn(1, 't90m', 500, 0, 0); run(s, 20)
  assert.ok(u.alive && !u.exit); s.orderAttack(u, e); assert.equal(u.target, null)
})

test('레이더 위성은 숲에 숨은 적도, 광학 위성은 트인 곳의 적만 찍는다', () => {
  const s = mk([spaceOf('kr'), spaceOf('ru')]); let f = null, o = null
  for (let x = -900; x < 1100 && !(f && o); x += 40) for (let z = -900; z < 900; z += 40) { const k = s.map.forest(x, z); if (k > 0.7) f ??= [x, z]; if (k < 0.05 && x > 300) o ??= [x, z] }
  const a = s.spawn(1, 't90m', ...f, 0), b = s.spawn(1, 't90m', ...o, 0); a.hold = b.hold = true; s.sides[0].points = 100; s.t = 30
  const shots = (kind) => { s.space[0].ready = 0; assert.notEqual(s.callSat(0, kind), false); assert.equal(s.canSat(0, kind), 'wait'); s.space[0].shot.clear(); let k = 0; while (s.space[0].pass && k++ < 400) { s.t += TICK; s.orbit() } return [s.space[0].shot.has(a.id), s.space[0].shot.has(b.id)] }
  assert.deepEqual(shots('opt'), [false, true]); assert.deepEqual(shots('sar'), [true, true]); assert.ok(s.visible(0, a)); s.t += 60; assert.equal(s.space[0].shot.get(a.id) > s.t, false)
  assert.equal(mk().callSat(0, 'opt'), false)
})

test('조기경보기 곁의 전투기가 더 잘 맞히고, 전자정찰기는 방공을 찾는다', () => {
  const s = mk(), f = s.spawn(0, 'f16', -500, 0, 0), e = s.spawn(1, 'su35', 0, 0, 0), q = UNITS.f16.weapons.find((w) => w.kind === 'aam'); s.detect(); const c = s.hitChance(f, q, e, 300)
  s.spawn(0, 'e737', -800, 0, 0); s.detect(); assert.ok(s.hitChance(f, q, e, 300) > c)
  const t = mk(), p = t.spawn(1, 'pantsir', 600, 300, 0); t.detect(); assert.equal(t.visible(0, p), false); t.spawn(0, 'rc135', -900, 0, 0); t.detect(); assert.ok(t.visible(0, p))
})

test('초계기는 잠수함을 찾아 어뢰로 공격한다', () => {
  const s = new Sim({ op: 'war', deck: ['k2'], foeDeck: ['t90m'], seed: 3 }), sub = s.spawn(1, 'kilo', s.map.ports[0].x + 200, s.map.ports[0].z, 0), p = s.spawn(0, 'p8', sub.x - 300, sub.z, 0); s.orderMove(p, sub.x, sub.z)
  for (let i = 0; i < 60 / TICK && sub.hp === sub.max && sub.alive; i += 1) s.step(); assert.ok(sub.hp < sub.max)
})

test('위성 자료와 궤도 계산', () => {
  const t0 = Date.UTC(2026, 11, 31), p = []
  for (const s of Object.values(SATS)) {
    assert.ok(KIND[s.kind] && s.spec.length >= 4 && s.note && s.src.startsWith('https://en.wikipedia.org/wiki/'), s.id)
    const l = orbitsOf(s, t0); assert.equal(l.length, s.n)
    for (const o of l) for (const h of [0, 3, 11]) { at(o, t0 + h * 3.6e6, p); const a = (Math.hypot(...p) - 1) * RE; assert.ok(a > s.hp - 5 && a < s.ha + 5, `${s.id} ${a}`) }
  }
  for (const q of Object.values(SPACE)) for (const id of Object.values(q)) assert.ok(id === null || SATS[id])
  const o = orbitsOf(SATS.anasis2, t0)[0]; for (const h of [0, 7, 20]) { at(o, t0 + h * 3.6e6, p); const [lo, la] = below(p, sky(t0 + h * 3.6e6).th); assert.ok(Math.abs(lo - 116.2) < 0.6 && Math.abs(la) < 0.01, String(lo)) }
  assert.ok(Math.abs(period(orbitsOf(SATS.gps3, t0)[0]) / 3600 - 11.97) < 0.1); assert.ok(Math.abs(period(orbitsOf(SATS.mrk1, t0)[0]) / 60 - 94.6) < 0.4)
  assert.ok(sky(Date.UTC(2026, 5, 21, 12)).sun[1] > 0.39 && sky(t0).sun[1] < -0.38); { const n = sky(Date.UTC(2026, 2, 20, 12)), [lo] = below(n.sun, n.th); assert.ok(Math.abs(lo) < 4) }
  const e = orbitsOf(SATS.k425sar, t0)[0], s = nextPass(e, 'sar', 127, 37.5, t0); if (s !== null) { at(e, t0 + s * 1000, p); const [lo, la] = below(p, sky(t0 + s * 1000).th); assert.ok(Math.hypot((lo - 127) * Math.cos(37.5 * D), la - 37.5) * D < reach(Math.hypot(...p), 45 * D) * 1.1) }
  assert.ok(shaded([-1.05, 0.1, 0], [1, 0, 0]) && !shaded([1.05, 0, 0], [1, 0, 0]))
})
