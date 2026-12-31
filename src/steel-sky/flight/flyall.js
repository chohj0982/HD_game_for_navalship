// 시험용: 평평한 땅에서 이륙부터 착륙까지 자동으로 날려 보기
import { CRAFT } from './craft.js'
import { Flight } from './physics.js'
import { Autopilot } from './autopilot.js'
import { plan, prefDep, prefArr } from './nav.js'

export const flat = (dep, arr) => (x, z) => {
  for (const r of [dep, arr]) { const u = [Math.sin(r.hdg), -Math.cos(r.hdg)], dx = x - r.x, dz = z - r.z, a = dx * u[0] + dz * u[1], b = dx * -u[1] + dz * u[0]; if (a > -60 && a < r.len + 60 && Math.abs(b) < r.w / 2 + 8) return { y: r.el, kind: 'pave' }; if (Math.hypot(dx, dz) < 6000) return { y: r.el, kind: 'field' } }
  return { y: 0, kind: 'land' }
}
export function flyAll(id, from = 'RKPK', to = 'RKPC', { wind = [0, 0], ground, log, floor } = {}) {
  const c = CRAFT[id], dep = prefDep(from), arr = prefArr(to)
  const f = new Flight(c, ground ?? flat(dep, arr)); f.wind.set(wind[0], 0, wind[1])
  f.place({ x: dep.x + Math.sin(dep.hdg) * 60, z: dep.z - Math.cos(dep.hdg) * 60, y: dep.el, hdg: dep.hdg })
  const ap = new Autopilot(f); ap.setRoute(plan(dep, arr, c, { floor })); ap.nav()
  const dt = 1 / 60; let t = 0, touch = null, maxAlt = 0, minClr = 1e9, last = ''
  while (t < 9000 && !f.over && !ap.done) {
    ap.update(dt); f.step(dt / 2); f.step(dt / 2); t += dt
    maxAlt = Math.max(maxAlt, f.p.y); if (ap.phase !== 'takeoff' && ap.phase !== 'approach' && ap.phase !== 'land') minClr = Math.min(minClr, f.agl)
    for (const e of f.events.splice(0)) if (!touch) { const dx = e.x - arr.x, dz = e.z - arr.z; touch = { sink: e.sink, ias: e.ias, along: dx * Math.sin(arr.hdg) - dz * Math.cos(arr.hdg), off: dx * Math.cos(arr.hdg) + dz * Math.sin(arr.hdg), pitch: e.pitch * 57.3 } }
    if (log && (ap.phase !== last || Math.floor(t / log) !== Math.floor((t - dt) / log))) { console.log(`${t.toFixed(0)}s ${ap.phase}/${ap.ver} leg${ap.leg} ias${f.ias.toFixed(0)}/${ap.spd?.toFixed(0)} M${f.mach.toFixed(2)} alt${(f.p.y / 0.3048).toFixed(0)} agl${f.agl.toFixed(1)} vs${f.v.y.toFixed(1)}/${ap.vsT?.toFixed(1)} pit${(f.pitch * 57.3).toFixed(1)} a${(f.alpha * 57.3).toFixed(1)} bk${(f.bank * 57.3).toFixed(0)} thr${f.n1.toFixed(2)} fl${f.flap.toFixed(1)} g${f.gear.toFixed(0)} xte${ap.xte?.toFixed(0)} togo${(ap.togo() / 1000).toFixed(1)}`); last = ap.phase }
  }
  return { id, t, over: f.over, done: ap.done, touch, maxAlt, minClr, cruise: ap.route.cruise, len: arr.len }
}
