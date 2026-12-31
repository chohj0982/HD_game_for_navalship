// 전장 소리: 무기마다 다른 발사·착탄음, 거리만큼 늦고 둔해지는 소리, 부대 엔진, 바다와 바람
import { cfg } from '../settings.js'
import { KIND } from '../device.js'
import { audio, ctx, out, duck, loadAll, shot, soundOn, Loop, lengthOf } from './core.js'
import { pick, loud, airCut, delayOf, engineOf, C } from './pick.js'
import { Queue, LIMIT, choose } from './queue.js'

const SHOTS = ['tank', 'exs', 'exm', 'hmg', 'ac', 'how', 'msl', 'dirt', 'clang', 'far', 'exl', 'rifle', 'lmg', 'gat', 'vls', 'rkt', 'air', 'exm2', 'tank2', 'naval', 'cold', 'torp', 'splash', 'under', 'tbm', 'big', 'gau', 'flare']
const SLOTS = { phone: 5, tablet: 7, pc: 11 }[KIND], PER = KIND === 'phone' ? 2 : 3
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const q = new Queue(LIMIT[KIND])
let warm = null
/** 전장을 여는 동안 소리를 미리 풀어 둔다 */
export function warmBattle() { if (audio()) warm ??= loadAll([...SHOTS, 'tank_l', 'after_l', 'battle_l', 'wind_l', 'wheel_l', 'heli_l']); return warm ?? Promise.resolve() }

const ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0, fx: 0, fz: 1, speed: 1 }
function listen(cam) { const m = cam.matrixWorld.elements; ear.x = cam.position.x; ear.y = cam.position.y; ear.z = cam.position.z; ear.rx = m[0]; ear.ry = m[1]; ear.rz = m[2]; ear.fx = -m[8]; ear.fy = -m[9]; ear.fz = -m[10] }
/** 화면 기준 좌우와 거리. 등 뒤의 소리는 조금 어둡다 */
function where(p) { const dx = p.x - ear.x, dy = p.y - ear.y, dz = p.z - ear.z, d = Math.hypot(dx, dy, dz) || 1; return { d, pan: clamp((dx * ear.rx + dy * ear.ry + dz * ear.rz) / (d + 25), -1, 1) * 0.85, back: (dx * ear.fx + dy * ear.fy + dz * ear.fz) / d < -0.2 } }

/** 전장에서 난 소리 하나. info: { fire: 무기, n, cls, cold } 또는 { land: 착탄 사건 } */
export function hear(name, p, info, cam) {
  if (!soundOn() || !cfg.fight || document.hidden) return
  const s = pick(name, info); if (!s || !audio() || ctx().state !== 'running') return
  if (cam) listen(cam)
  cast(s, p, 0); if (s.sub) cast(s.sub, p, 0.03)
}
function cast(s, p, lag) {
  const w = where(p), v = s.g * loud(w.d, s.r), now = ctx().currentTime
  // 1 km쯤부터 포성과 폭발은 저음만 남아 길게 울린다
  const far = w.d > 950 && s.p >= 4, id = far ? 'far' : s.alt && Math.random() < 0.5 ? s.alt : s.id
  const rate = (far ? 1 : s.rate) * (0.94 + Math.random() * 0.12), at = now + lag + (cfg.lag ? delayOf(w.d) / Math.max(1, ear.speed) : 0)
  q.push({ id, at, end: at + (lengthOf(id) ?? 1) / rate, v: far ? v * 1.25 : v, p: s.p, fam: s.fam, pan: w.pan, cut: airCut(w.d) * (w.back ? 0.7 : 1), rate })
}

// ---- 부대 엔진과 배경 ----
const slots = new Map(), prev = new Map()
let beds = null, tick = 0, shore = 0, look = 0
/** 매 프레임. world: 화면, dt: 실제 시간, paused */
export function battleSound(world, dt, { paused = false, speed = 1, rain = 0 } = {}) {
  const x = ctx(); if (!x || x.state !== 'running' || !soundOn() || !world?.camera) return
  listen(world.camera); ear.speed = speed
  const now = x.currentTime, { go, stop } = q.pump(now)
  for (const e of stop) e.cut0?.()
  for (const e of go) { e.cut0 = shot(e.id, { at: e.at, v: e.v, cut: e.cut, pan: e.pan, rate: e.rate, to: e.fam === 'small' || e.fam === 'ac' ? out().small : out().fight }); if (e.p >= 4 && e.v > 0.4) duck(e.v) }
  q.cool(dt); tick -= dt; if (tick > 0) return
  const step = 0.12; tick = step
  beds ??= { wind: new Loop('wind_l', out().amb), sea: new Loop('sea_l', out().amb), battle: new Loop('battle_l', out().amb), rain: rain ? new Loop('rain_l', out().amb) : null }
  if (rain && !beds.rain) beds.rain = new Loop('rain_l', out().amb)
  const list = []
  if (!paused) {
    for (const v of world.units.values()) {
      const u = v.u; if (!u.vis && u.side) continue
      const e = engineOf(u.type ?? '', u.cls); if (!e || (u.cls === 'sub' && u.y < -6)) continue
      const X = v.x ?? u.x, Y = v.y ?? u.y, Z = v.z ?? u.z, d = Math.hypot(X - ear.x, Y - ear.y, Z - ear.z); if (d > e.r * 22) { prev.delete(u.id); continue }
      const run = clamp((u.v ?? 0) / (u.d?.speed || 15), 0, 1), k = e.idle + (1 - e.idle) * run
      list.push({ key: u.id, id: e.id, v: e.g * loud(d, e.r) * k * k, d, p: { x: X, y: Y, z: Z }, rate: e.rate * (e.idle < 1 ? e.idle + (e.top - e.idle) * run + 0.1 : 1) })
    }
    let n = 0; for (const w of world.wrecks ?? []) { if (w.t > w.burn || n > 12) continue; n += 1; const d = Math.hypot(w.x - ear.x, w.y - ear.y, w.z - ear.z); if (d < 420) list.push({ key: w, id: 'fire_l', v: 0.3 * loud(d, 35) * (1 - w.t / w.burn * 0.6), d, p: w, rate: 1 }) }
  }
  const on = choose(list, SLOTS, PER, slots), keep = new Set(on.map((e) => e.key))
  for (const [k, l] of slots) if (!keep.has(k)) { l.stop(0.12); slots.delete(k); prev.delete(k) }
  for (const e of on) {
    let l = slots.get(e.key); if (!l) slots.set(e.key, l = new Loop(e.id, out().amb, { pan: true }))
    // 다가오면 높게, 멀어지면 낮게(도플러)
    const was = prev.get(e.key), vr = was == null ? 0 : clamp((e.d - was) / step / Math.max(1, speed), -200, 260); prev.set(e.key, e.d); const w = where(e.p)
    l.set(e.v * 1.5 / (1 + q.heat * 0.07), { rate: clamp(e.rate * C / (C + vr), 0.45, 2.1), cut: airCut(e.d) * (w.back ? 0.75 : 1), pan: w.pan, tau: 0.1 })
  }
  // 바람은 높이 볼수록, 바다는 보고 있는 곳 둘레가 물일수록
  const m = world.sim?.map, h = world.cur?.d ?? 300; look -= step
  if (m?.sea && look <= 0) { look = 0.6; let n = 0; const f = world.focus ?? ear; for (let i = 0; i < 12; i += 1) { const a = i * 0.524, r = 40 + (i % 3) * 90; if (m.wet(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r)) n += 1 } shore = n / 12 }
  beds.wind.set((0.1 + clamp(h / 900, 0, 1) * 0.22) * (world.snow ? 1.5 : 1), { rate: world.snow ? 1.12 : 0.95, cut: world.snow ? 6000 : 2600, tau: 0.6 })
  beds.sea.set(m?.sea ? shore * 0.42 / (1 + h / 420) + 0.02 * shore : 0, { cut: 7000 / (1 + h / 500), tau: 0.5 })
  beds.battle.set(paused ? 0 : clamp((q.heat - 0.8) * 0.045, 0, 0.32), { cut: 700 + q.heat * 90, tau: 0.5 }); beds.rain?.set(rain * 0.4, { tau: 0.5 })
}
export function stopBattle() {
  for (const e of q.clear()) e.cut0?.()
  for (const l of slots.values()) l.stop(); slots.clear(); prev.clear()
  if (beds) for (const l of Object.values(beds)) l?.stop(0.3); beds = null
}
export const stats = () => ({ live: q.live.length, wait: q.wait.length, dropped: q.dropped, heat: q.heat, loops: slots.size, max: q.max })
