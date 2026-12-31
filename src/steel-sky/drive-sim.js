// 직접 조종의 규칙(순수 계산): 움직임, 시선에 걸린 표적, 사격. 화면은 drive.js
import { HALF } from './terrain.js'
import { INDIRECT } from './naval.js'

export const wrap = (a) => { while (a > Math.PI) a -= 6.283185307; while (a < -Math.PI) a += 6.283185307; return a }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const turnTo = (a, b, m) => { const d = wrap(b - a); return wrap(a + clamp(d, -m, m)) }
export const DRIVABLE = new Set(['tank', 'ifv', 'spg', 'mlrs', 'inf', 'guard'])
export const canDrive = (u) => Boolean(u && u.alive && u.side === 0 && !u.exit && u.w.length && (u.sea ? !u.sub && u.cls !== 'craft' : !u.swim && DRIVABLE.has(u.cls)))

// ---- 시뮬레이션 쪽: u.man = { f, s, x, z, y, lock, fire, w } ----
/** 사람이 모는 차량의 움직임. f 앞뒤(-1~1), s 좌우(-1~1) */
export function driveMove(sim, u, dt, push) {
  const m = sim.map, d = u.d, n = u.man
  const sl = m.slope(u.x, u.z), terr = (1 + 0.3 * m.roadAt(u.x, u.z)) * (1 - 0.42 * m.forest(u.x, u.z)) * Math.max(0.35, 1 - Math.max(0, sl - 0.12) * 1.5)
  if (u.cls === 'inf') { // 분대: 보는 쪽을 기준으로 앞뒤좌우로 뛴다
    const l = Math.hypot(n.f, n.s), k = l > 1 ? 1 / l : 1, c = Math.cos(n.yaw ?? u.h), s = Math.sin(n.yaw ?? u.h), go = d.speed * 1.35 * terr * (n.f < 0 ? 0.7 : 1)
    let vx = (c * n.f - s * n.s) * k * go, vz = (s * n.f + c * n.s) * k * go
    if (Math.abs(u.x + vx) > HALF - 12 || Math.abs(u.z + vz) > HALF - 12 || m.wet(u.x + vx * 0.6, u.z + vz * 0.6)) vx = vz = 0
    u.x += (vx + push[0] * 4) * dt; u.z += (vz + push[1] * 4) * dt; u.v = Math.hypot(vx, vz)
    u.h = turnTo(u.h, n.yaw ?? u.h, 4 * dt); u.swim = false; u.y = sim.level(u); u.moving = u.v > 0.5; u.deploy = u.moving ? 0 : u.deploy + dt; u.path = []; u.order = null; return
  }
  let want = d.speed * terr * (n.f > 0 ? n.f : n.f * 0.4) * (1 - 0.25 * Math.abs(n.s))
  u.h = wrap(u.h + n.s * (u.v < -0.5 ? -1 : 1) * (0.55 + 0.5 * (1 - Math.min(1, Math.abs(u.v) / d.speed))) * dt)
  // 물가와 작전 구역 밖으로는 나가지 않는다
  const ax = u.x + Math.cos(u.h) * Math.sign(want) * 9, az = u.z + Math.sin(u.h) * Math.sign(want) * 9
  if (Math.abs(ax) > HALF - 12 || Math.abs(az) > HALF - 12 || (want && m.wet(ax, az) && !d.swim)) want = 0
  u.v += clamp(want - u.v, -(want * u.v < 0 || !want ? 11 : 6) * dt, (want * u.v < 0 || !want ? 11 : 5.2) * dt)
  u.x += (Math.cos(u.h) * u.v + push[0] * 7) * dt; u.z += (Math.sin(u.h) * u.v + push[1] * 7) * dt
  u.swim = m.wet(u.x, u.z); u.y = sim.level(u)
  u.moving = Math.abs(u.v) > 0.8; u.deploy = u.moving ? 0 : u.deploy + dt; u.path = []; u.order = null
}

/** 시선(o에서 d 방향)에 걸린 표적. 보이는 적만 고른다 */
export function sight(sim, u, w, o, d) {
  let best = null, s = 1e9
  for (const e of [...sim.units, ...sim.forts]) {
    if (!e.alive || e.side === u.side || (e.d && !sim.visible(u.side, e)) || !sim.canHit(w.q, e)) continue
    const dx = e.x - o[0], dy = (e.sub ? 0 : e.y) + (e.air ? 0 : e.sea ? 6 : 2.5) - o[1], dz = e.z - o[2], t = dx * d[0] + dy * d[1] + dz * d[2]
    if (t < 6) continue
    const r = Math.hypot(dx - d[0] * t, dy - d[1] * t, dz - d[2] * t), R = (e.d ? (e.air ? 8 : e.sea ? 6 + (e.d.len ?? 20) * 0.22 : 5.5) : 16) + t * 0.011
    if (r < R && r / R * 400 + t < s) { s = r / R * 400 + t; best = e }
  }
  return best
}

/** 시선이 땅에 닿는 곳 */
export function ground(map, o, d, far = 1500) {
  let t = 4, st = 4
  for (let i = 0; i < 220 && t < far; i += 1) { const y = o[1] + d[1] * t; if (map.surf(o[0] + d[0] * t, o[2] + d[2] * t) > y) { let a = t - st, b = t; for (let k = 0; k < 8; k += 1) { const c = (a + b) / 2; if (map.surf(o[0] + d[0] * c, o[2] + d[2] * c) > o[1] + d[1] * c) b = c; else a = c } t = b; break } st = Math.max(3, t * 0.03); t += st }
  t = Math.min(t, far); return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]
}

/** 사람이 쏘는 주무기. 기관총은 가까운 적을 스스로 쏜다 */
export function driveFight(sim, u, dt) {
  const n = u.man, W = u.w[n.w] ?? u.w[0], q = W.q
  let t = n.lock ? sim.obj(n.lock) : null
  if (t && (!t.alive || (t.d && !sim.visible(u.side, t)))) t = null
  const p = t ?? { x: n.x, y: n.y, z: n.z }
  u.target = null; u.forced = false; n.at = p
  u.aim = { id: t?.id ?? -1, k: q.kind }
  const aim = wrap(Math.atan2(p.z - u.z, p.x - u.x) - u.h); u.tur = turnTo(u.tur, aim, (u.cls === 'inf' ? 9 : u.sea ? 0.7 : 1.05) * dt)
  n.off = Math.abs(wrap(aim - u.tur))
  const dist = Math.hypot(p.x - u.x, p.z - u.z)
  const seek = u.sea && !['shell', 'gun'].includes(q.kind) // 함정의 미사일과 어뢰는 겨눈 표적이 있어야 나간다
  n.why = W.ammo <= 0 ? 'ammo' : seek && !t ? 'lock' : dist > q.range ? 'far' : q.min && dist < q.min ? 'near' : INDIRECT.has(q.kind) && u.deploy < 1.6 ? 'stop' : !seek && n.off > 0.07 ? 'turn' : q.kind === 'torp' && !sim.deep(u, t) ? 'shoal' : !q.t.includes('G') && !t ? 'none' : null
  for (const w of u.w) {
    w.cd -= dt
    if (w.burst > 0) { w.gap -= dt; const bt = w.bt === -1 ? w.pt : sim.obj(w.bt); if (!bt || (bt.alive === false)) { w.burst = 0; continue } while (w.burst > 0 && w.gap <= 0) { w.burst -= 1; w.gap += w.q.gap; if (w.ammo > 0) sim.shoot(u, w, bt) } continue }
    if (w.cd > 0 || w.ammo <= 0) continue
    let e = null
    if (w === W) { if (!n.fire || n.why) continue; e = t ?? { id: -1, x: p.x, z: p.z, y: p.y, h: 0, v: 0, d: { armor: [6, 6, 6] } } } else {
      if ((w.q.kind !== 'gun' && !(u.sea && w.q.kind === 'sam')) || (w.q.barrel && w.q.barrel === q.barrel)) continue
      e = sim.nearest(u, w.q); if (!e || (w.q.kind === 'sam' && sim.shots.some((s) => s.tid === e.id && s.side === u.side && s.guided))) continue
    }
    w.cd = w.q.reload * (0.95 + sim.rand() * 0.1); if (w.q.barrel) for (const o of u.w) if (o !== w && o.q.barrel === w.q.barrel) o.cd = Math.max(o.cd, w.cd)
    w.full = w.cd; w.burst = w.q.salvo; w.gap = 0; w.bt = e.id; w.pt = e
  }
}
