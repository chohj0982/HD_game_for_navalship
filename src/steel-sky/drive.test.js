import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim } from './sim.js'
import { canDrive, sight, ground } from './drive-sim.js'

const make = () => { const s = new Sim({ op: 'first', deck: ['k2', 'k21', 'k9'], seed: 3 }); const u = s.units.find((q) => q.side === 0 && q.cls === 'tank'); u.man = { f: 0, s: 0, x: u.x + 200, y: 0, z: u.z, lock: null, fire: false, w: 0 }; return [s, u] }
test('앞으로 몰면 나아가고, 놓으면 멈추고, 뒤로는 느리게 간다', () => {
  const [s, u] = make(), x = u.x; assert.ok(canDrive(u)); u.man.f = 1; for (let i = 0; i < 60; i += 1) s.step(); const v = u.v; assert.ok(u.x > x + 20 && v > 4)
  u.man.f = 0; for (let i = 0; i < 60; i += 1) s.step(); assert.ok(Math.abs(u.v) < 0.5); u.man.f = -1; for (let i = 0; i < 60; i += 1) s.step(); assert.ok(u.v < -1 && -u.v < v)
})
test('포탑이 돌아간 뒤에만 쏘고, 재장전하며, 겨눈 적을 맞힌다', () => {
  const [s, u] = make(), e = s.spawn(1, 't90m', u.x + 260, u.z + 30, Math.PI); s.byId = new Map(s.units.map((q) => [q.id, q])); s.seen[0].set(e.id, 1e9)
  const o = [u.x, u.y + 5, u.z], l = Math.hypot(e.x - u.x, e.y + 2.5 - o[1], e.z - u.z), d = [(e.x - o[0]) / l, (e.y + 2.5 - o[1]) / l, (e.z - o[2]) / l]
  assert.equal(sight(s, u, u.w[0], o, d)?.id, e.id); assert.equal(sight(s, u, u.w[0], o, [-d[0], d[1], -d[2]]), null)
  u.man.lock = e.id; u.man.fire = true; const a = u.w[0].ammo; for (let i = 0; i < 15 * 25 && e.alive; i += 1) { s.seen[0].set(e.id, 1e9); s.step() }
  assert.ok(u.w[0].ammo < a && a - u.w[0].ammo < 9); assert.ok(e.hp < e.max)
})
test('빈 땅에도 쏠 수 있고 사격이 오류를 내지 않는다', () => {
  const [s, u] = make(); const g = ground(s.map, [u.x, u.y + 6, u.z], [0.98, -0.2, 0]); assert.ok(Math.abs(g[1] - s.map.surf(g[0], g[2])) < 1.5)
  Object.assign(u.man, { x: g[0] + 120, y: g[1], z: g[2], fire: true }); const a = u.w[0].ammo; for (let i = 0; i < 150; i += 1) s.step(); assert.ok(u.w[0].ammo < a)
})
