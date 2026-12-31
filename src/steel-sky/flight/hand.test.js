// 사람이 조종간으로만 뜨고 내리는 시험: 0.25초마다 판단하는 서툰 조종사를 흉내 낸다
import test from 'node:test'
import assert from 'node:assert/strict'
import { CRAFT, KT } from './craft.js'
import { Flight } from './physics.js'
import { prefDep, prefArr, angle } from './nav.js'
import { flat } from './flyall.js'
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), D = 180 / Math.PI
for (const id of ['b738', 'a20n', 'b748', 'a388', 'c130', 'f16', 'kf21', 'f22', 'a10']) {
  const c = CRAFT[id], dep = prefDep('RKPK'), arr = prefArr('RKPC')
  test(`${id}: 손으로 이륙`, () => {
    const f = new Flight(c, flat(dep, arr)); f.place({ x: dep.x + Math.sin(dep.hdg) * 60, z: dep.z - Math.cos(dep.hdg) * 60, y: dep.el, hdg: dep.hdg })
    let t = 0, off = 0, s = { x: 0, y: 0 }, tg = { x: 0, y: 0 }
    f.in.thr = 1
    while (t < 90 && !f.over && f.agl < 400) { if (Math.floor(t * 4) !== Math.floor((t - 1 / 120) * 4)) { const e = ((f.p.x - dep.x) * Math.cos(dep.hdg) + (f.p.z - dep.z) * Math.sin(dep.hdg)); tg = { x: f.wow ? cl(angle(dep.hdg - f.hdg) * 6 - e * 0.03, -0.5, 0.5) : cl(-f.bank * 1.5, -0.5, 0.5), y: f.ias > c.vr ? cl((11 / D - f.pitch) * 5, -0.3, 0.7) : 0 } } for (const k of 'xy') s[k] += cl(tg[k] - s[k], -1 / 45, 1 / 45); f.in.roll = s.x; f.in.pitch = s.y; f.step(1 / 120); t += 1 / 120; if (f.wow) off = Math.max(off, Math.abs((f.p.x - dep.x) * Math.cos(dep.hdg) + (f.p.z - dep.z) * Math.sin(dep.hdg))) }
    assert.equal(f.over, null, JSON.stringify(f.over)); assert.ok(f.agl >= 400, `agl ${f.agl} ias ${f.ias}`); assert.ok(off < 15, `off ${off}`)
  })
  test(`${id}: 손으로 착륙`, () => {
    const d = 9000, u = { x: Math.sin(arr.hdg), z: -Math.cos(arr.hdg) }, f = new Flight(c, flat(dep, arr))
    f.place({ x: arr.x - u.x * d + 60, z: arr.z - u.z * d, y: arr.el + c.h + (d + 300) * 0.0524, hdg: arr.hdg, V: (c.vref + 12) * KT, air: true, gamma: -0.052 }); f.in.gear = true; f.gear = 1; f.in.flap = f.flap = 2; f.in.thr = 0.4
    let t = 0, s = { x: 0, y: 0 }, tg = { x: 0, y: 0 }, T = null
    while (t < 300 && !f.over && !(f.wow && f.gs < 3)) {
      if (Math.floor(t * 4) !== Math.floor((t - 1 / 120) * 4)) { const al = -((f.p.x - arr.x) * u.x + (f.p.z - arr.z) * u.z), e = (f.p.x - arr.x) * Math.cos(arr.hdg) + (f.p.z - arr.z) * Math.sin(arr.hdg), path = arr.el + c.h + (al + 300) * 0.0524
        const vs = f.agl < 12 ? -0.8 : cl(-f.gs * 0.0524 + (path - f.p.y) * 0.12, -7, 2), bk = cl(angle(arr.hdg - cl(e * 0.0012, -0.2, 0.2) - f.track) * 1.6, -0.35, 0.35)
        if (!f.wow) { tg = { x: cl((bk - f.bank) * 1.6, -0.6, 0.6), y: cl((vs - f.v.y) * 0.09, -0.4, 0.4) }; f.in.thr = f.agl < 9 ? 0 : cl(f.in.thr + cl((c.vref + 4 - f.ias) * 0.006, -0.03, 0.03), 0.05, 0.9) } else { tg = { x: cl(angle(arr.hdg - f.hdg) * 6 - e * 0.02, -0.5, 0.5), y: 0 }; f.in.brake = 0.7; f.in.thr = 0 } }
      for (const k of 'xy') s[k] += cl(tg[k] - s[k], -1 / 45, 1 / 45); f.in.roll = s.x; f.in.pitch = s.y; f.step(1 / 120); t += 1 / 120; for (const q of f.events.splice(0)) T ??= q
    }
    assert.equal(f.over, null, JSON.stringify(f.over)); assert.ok(T && T.sink < 3.5, `sink ${T?.sink}`); assert.ok(f.wow && f.gs < 3, 'not stopped')
  })
}
