// 오토파일럿: 이륙 활주부터 착륙 정지까지. 모드(방위·항법·활주로 유도 / 고도·상승률·경로)와 자동 추력을 따로 켤 수 있다.
import { tasOf } from './physics.js'
import { KT } from './craft.js'
import { angle, bearing, dist, FT } from './nav.js'

const G = 9.80665
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const TAN3 = Math.tan(3 * Math.PI / 180)

export class Autopilot {
  constructor(flight) {
    this.f = flight; this.on = false; this.athr = false
    this.lat = 'hdg'; this.ver = 'alt' // lat: hdg nav loc roll, ver: alt vs vnav gs flare
    this.managed = true // 속도를 항법이 정한다
    this.sel = { hdg: 0, alt: 3000, spd: 250, vs: 0 }
    this.route = null; this.leg = 0; this.from = null
    this.phase = 'manual'; this.copilot = true // 플랩·바퀴를 부기장이 맡는다
    this.done = false; this.note = ''
  }

  setRoute(r, leg = 0) { this.route = r; this.leg = leg; this.from = { x: this.f.p.x, z: this.f.p.z }; this.done = false }
  get wp() { return this.route?.wps[this.leg] ?? null }
  /** 활주로까지 남은 길(m) */
  togo() {
    if (!this.route) return Infinity
    const W = this.route.wps, p = this.f.p
    if (this.leg >= W.length) return 0
    let d = Math.hypot(W[this.leg].x - p.x, W[this.leg].z - p.z)
    for (let i = this.leg + 1; i < W.length; i += 1) d += dist(W[i - 1], W[i])
    return d
  }
  /** 항법 경로가 바라는 고도(m) */
  profile() {
    const W = this.route.wps, p = this.f.p
    let d = Math.hypot(W[this.leg].x - p.x, W[this.leg].z - p.z), i = this.leg
    while (i < W.length && W[i].alt == null) { i += 1; if (i < W.length) d += dist(W[i - 1], W[i]) }
    const w = W[i]
    if (w.kind === 'rwy') { const r = this.route.arr; if (i === this.leg) d = (r.x - p.x) * Math.sin(r.hdg) - (r.z - p.z) * Math.cos(r.hdg); return r.el + this.f.c.h + (d + 300) * TAN3 }
    const free = w.alt + d * (this.f.c.fbw === 'fighter' && !this.f.c.prop ? 0.06 : 0.05)
    const prev = i > 0 ? W[i - 1] : null
    if (i === this.leg && prev?.alt != null) return Math.min(free, w.alt + (prev.alt - w.alt) * clamp(d / dist(prev, w), 0, 1) + 1)
    return free
  }

  engage(v = true) {
    const f = this.f
    if (v && f.wow && this.route && this.phase !== 'land') { this.takeoff(); return }
    this.on = v; if (v) { this.athr = true; if (this.phase === 'manual') this.phase = 'cruise' } else { f.ap = null; this.phase = 'manual' }
    if (v && this.lat === 'hdg') this.sel.hdg = f.track
    if (v && this.ver === 'alt') this.sel.alt = Math.max(1000, Math.round(f.p.y / FT / 100) * 100)
    if (v && !this.managed) this.sel.spd = Math.round(f.ias)
  }
  /** 자동항법: 경로를 따라 끝까지 */
  nav() { if (!this.route) return false; if (this.f.wow) { this.takeoff(); return true } this.engage(true); this.lat = 'nav'; this.ver = 'vnav'; this.managed = true; this.phase = 'nav'; return true }
  takeoff() { this.on = true; this.athr = true; this.lat = 'nav'; this.ver = 'vnav'; this.managed = true; this.phase = 'takeoff'; this.done = false; const f = this.f; f.in.brake = 0; f.in.spoil = 0; f.in.rev = false; if (!f.c.heli) f.in.flap = 1 }

  /** 목표 진대기속도(m/s) */
  target() {
    const f = this.f, c = f.c, at = f.at
    let kt
    if (!this.managed) kt = this.sel.spd
    else {
      const low = f.p.y < 10000 * FT, d = this.wp?.kind === 'rwy' ? 0.1 : this.togo()
      kt = c.climb
      if (low) kt = Math.min(kt, c.fbw === 'fighter' && !c.prop && c.bankAP > 40 ? 320 : 250)
      if (this.phase === 'takeoff' || (f.agl < 450 && this.phase === 'climb')) kt = c.v2 + 12
      if (d < 36000) kt = Math.min(kt, Math.max(c.vclean, 210 * (c.climb < 200 ? 0.7 : 1)))
      if (d < 23000) kt = Math.min(kt, c.vref * 1.3)
      if (d < 14500) kt = Math.min(kt, c.vref + 5)
    }
    const F = f.flap, vs = F <= 1 ? c.vs[0] + (c.vs[1] - c.vs[0]) * F : c.vs[1] + (c.vs[2] - c.vs[1]) * (F - 1)
    this.floor = vs * (this.phase === 'takeoff' ? 1.13 : 1.2)
    kt = clamp(kt, this.floor, c.vmo - 5)
    this.spd = kt
    return Math.min(tasOf(kt * KT, at), (this.managed ? c.mach : c.mmo - 0.02) * at.a)
  }

  update(dt) {
    const f = this.f, c = f.c
    if (!this.on) {
      if (this.athr && !f.wow && !c.heli) { const a = (this.target() - f.V) * 0.12; f.ap = { thr: f.thrForForce(f.D + c.mass * (clamp(a, -0.8, 0.8) + G * f.v.y / Math.max(30, f.V))) }; f.in.thr = f.ap.thr } else f.ap = null
      return
    }
    if (c.heli) return this.heli(dt)
    const A = f.ap ??= {}
    A.rot = 0; A.q = 0; A.yaw = 0; A.steer = undefined
    const m = c.mass, V = Math.max(40, f.V), fast = c.fbw === 'fighter' && c.bankAP > 40
    if (this.phase === 'takeoff' && f.wow) return this.roll(A)
    if (this.phase === 'land' || (f.wow && this.phase !== 'takeoff')) return this.rollout(A)
    // ---- 경로 넘기기 ----
    const lim = c.bankAP * Math.PI / 180
    let W = this.wp
    if (this.lat === 'nav' && W && W.kind !== 'rwy') {
      const next = this.route.wps[this.leg + 1]
      const d = Math.hypot(W.x - f.p.x, W.z - f.p.z)
      const legB = bearing(this.from.x, this.from.z, W.x, W.z)
      const turn = next ? Math.abs(angle(bearing(W.x, W.z, next.x, next.z) - legB)) : 0
      const R = V * V / (G * Math.tan(lim * 0.85))
      const lead = Math.min(R * Math.tan(Math.min(turn, 2.3) / 2), 14000) + V * 2.5
      const past = (f.p.x - W.x) * Math.sin(legB) - (f.p.z - W.z) * Math.cos(legB) > 0
      if (d < lead || past) { this.from = { x: W.x, z: W.z }; this.leg += 1; W = this.wp }
    }
    // ---- 가로 ----
    let chi, tau = fast ? 7 : 11
    if ((this.lat === 'nav' || this.lat === 'loc') && W) {
      const b = bearing(this.from.x, this.from.z, W.x, W.z), dx = f.p.x - this.from.x, dz = f.p.z - this.from.z
      const xte = dx * Math.cos(b) + dz * Math.sin(b) // 오른쪽으로 벗어난 거리
      this.xte = xte
      if (W.kind === 'rwy') tau = fast ? 5 : 8
      chi = b - clamp(Math.atan(xte / (V * tau)), -0.8, 0.8)
    } else chi = this.sel.hdg
    let hold = f.agl < 30 && this.phase === 'takeoff'
    const err = angle(chi - f.track), kx = fast ? 0.4 : 0.22
    let bank = clamp(Math.atan(V * err * kx / G), -lim, lim)
    if (hold) bank = clamp(bank, -0.08, 0.08)
    if (this.ver === 'flare') bank = clamp(bank, -0.06, 0.06)
    A.p = clamp((bank - f.bank) * (fast ? 2.2 : 1), fast ? -1.2 : -0.12, fast ? 1.2 : 0.12)
    // ---- 세로 ----
    const Vt = this.target()
    const aDes = clamp((Vt - f.V) * 0.12, -0.9, fast ? 2 : 0.8)
    const Tmax = f.thrustAt(this.phase === 'takeoff' ? (c.ab ? 0.88 : 1) : (c.ab ? 0.86 : 0.94)), Tmin = f.thrustAt(0.18)
    const climbVs = clamp(V * ((Tmax - f.D) / (m * G) - Math.max(0, aDes) * 0.6 / G), -2, c.vsMax * (this.phase === 'takeoff' ? 1.2 : 1))
    const sinkVs = Math.min(-2, Math.max(V * ((Tmin - f.D) / (m * G) - Math.min(0, aDes) / G), -c.vsMax * 1.4))
    const cap = (alt) => { const e = alt - f.p.y; const k = fast ? 0.12 : 0.09; return clamp(e * k, sinkVs, climbVs) }
    let vs
    if (this.lat === 'nav' && W?.kind === 'rwy' && this.ver === 'vnav') this.ver = 'gs'
    if (this.ver === 'vnav' && this.route) {
      const path = this.profile()
      if (path < this.route.cruise && f.p.y > path - 60 && this.phase !== 'takeoff') { vs = clamp((this.path0 != null ? (path - this.path0) / dt : 0) + (path - f.p.y) * 0.1, sinkVs * 1.15, climbVs); this.phase = 'descent' } else { vs = cap(Math.min(this.route.cruise, path)); if (this.phase !== 'takeoff') this.phase = Math.abs(this.route.cruise - f.p.y) < 60 ? 'cruise' : 'climb' }
      this.path0 = path
    } else if (this.ver === 'gs' || this.ver === 'flare') {
      const path = this.profile(); this.phase = 'approach'
      vs = clamp((this.path0 != null ? (path - this.path0) / dt : -f.gs * TAN3) + (path - f.p.y + 0) * 0.35, -c.vsMax, 5)
      this.path0 = path
      const hf = clamp((Math.abs(f.v.y) - 0.9) / 0.24, 5, 22)
      if (f.agl < hf || this.ver === 'flare') { this.ver = 'flare'; vs = Math.max(Math.min(vs, -0.5), -(0.9 + 0.24 * Math.max(0, f.agl))) }
    } else if (this.ver === 'vs') {
      vs = clamp(this.sel.vs * FT / 60, -c.vsMax * 1.6, climbVs)
      const e = this.sel.alt * FT - f.p.y
      if (Math.sign(e) === Math.sign(vs) && Math.abs(e) < Math.abs(vs) * 11) this.ver = 'alt'
    } else vs = cap(this.sel.alt * FT)
    // 이륙 끝내기
    if (this.phase === 'takeoff') { if (f.agl > 450) this.phase = 'climb' }
    // 땅 피하기
    const kv = this.ver === 'flare' ? 1.1 : fast ? 0.8 : 0.5
    A.n = clamp((vs - f.v.y) * kv / G, fast ? -1 : -0.35, fast ? 2.5 : this.ver === 'flare' ? 0.5 : 0.35)
    if (f.airTime < 2.5 && this.phase === 'takeoff') { A.q = f.pitch < 0.2 ? 0.045 : 0; A.n = Math.max(A.n, 0.1) }
    this.vsT = vs
    // ---- 추력 ----
    if (this.athr) {
      const need = f.D + m * (aDes + G * (this.ver === 'flare' ? f.v.y : vs) / V)
      let thr = clamp(f.thrForForce(need), 0.05, this.phase === 'takeoff' ? (c.ab ? 0.88 : 1) : c.ab ? 0.9 : 0.96)
      if (this.phase === 'takeoff') thr = Math.max(thr, c.ab ? 0.6 : 0.95)
      if (this.ver === 'flare' && f.agl < 13) thr = Math.max(0, (this.thr0 ?? thr) - dt * 0.3)
      this.thr0 = thr
      // 너무 오래 최대로 두지 않도록 천천히 움직인다
      A.thr = clamp(thr, (A.thr ?? f.in.thr) - dt * 0.35, (A.thr ?? f.in.thr) + dt * 0.35); f.in.thr = A.thr
    } else A.thr = undefined
    // ---- 착지 직전 기수 맞추기 ----
    if (this.ver === 'flare' && f.agl < 8) A.yaw = clamp((angle(this.route.arr.hdg - f.hdg) - f.beta) / 0.16, -1, 1)
    if (this.copilot) this.config()
  }

  config() {
    const f = this.f, c = f.c, I = f.in, d = this.togo()
    if (!f.wow && f.agl > 25 && f.v.y > 1 && d > 20000) I.gear = false
    if (this.phase === 'takeoff') return
    const app = this.route && d < 34000 && f.p.y < this.route.arr.el + 2600
    if (!app) { if (f.agl > 450 && f.ias > c.v2 + 14) I.flap = 0 } else {
      if (f.ias < c.vclean * 1.12 && I.flap < 1) I.flap = 1
      if (d < 15500) { I.gear = true; if (f.ias < c.vref * 1.38) I.flap = 2 }
    }
    // 빠르고 높으면 에어브레이크
    I.spoil = this.managed && this.phase === 'descent' && f.ias > this.spd + 18 ? 0.7 : I.spoil > 0 && f.ias > this.spd + 6 && this.phase === 'descent' ? 0.7 : 0
  }

  roll(A) {
    const f = this.f, c = f.c, r = this.route.dep
    A.thr = Math.min((A.thr ?? 0.2) + 0.008, c.ab ? 0.88 : 1); f.in.thr = A.thr; f.in.brake = 0; f.in.flap = 1
    const xte = (f.p.x - r.x) * Math.cos(r.hdg) + (f.p.z - r.z) * Math.sin(r.hdg)
    const e = angle(r.hdg - f.hdg) - clamp(xte * 0.02, -0.15, 0.15)
    A.steer = clamp(e * (f.gs < 30 ? 3 : 7), -1, 1); A.yaw = clamp(e * 5, -1, 1); A.n = null; A.p = -f.bank * 0.5
    A.rot = f.ias > c.vr ? 0.85 : 0
    this.leg = 0; this.from = { x: r.x, z: r.z }; this.path0 = null
  }

  rollout(A) {
    const f = this.f, r = this.route?.arr
    if (this.phase !== 'land') { this.phase = 'land'; f.in.rev = !f.c.prop || f.c.L > 15 }
    A.thr = f.in.rev && f.gs > 32 ? 0.75 : 0; f.in.thr = 0
    if (f.gs < 32) f.in.rev = false
    A.n = null; A.p = -f.bank * 0.5; A.rot = 0
    if (r) {
      const xte = (f.p.x - r.x) * Math.cos(r.hdg) + (f.p.z - r.z) * Math.sin(r.hdg)
      const e = angle(r.hdg - f.hdg) - clamp(xte * 0.012, -0.08, 0.08)
      A.steer = clamp(e * (f.gs < 30 ? 3 : 7), -1, 1); A.yaw = clamp(e * 6, -1, 1)
    }
    f.in.brake = f.comp[0] > 0 ? (f.gs > 5 ? 0.65 : 1) : 0.1
    if (f.gs < 0.6) { this.done = true; this.on = false; f.ap = null; f.in.brake = 1; f.in.rev = false }
  }

  heli() {
    const f = this.f, c = f.c, A = f.ap ??= {}
    const R = this.route
    let W = this.wp
    const kmh = c.cruise
    if (this.phase === 'takeoff') { A.vs = 4; A.pitch = 0; A.bank = 0; A.yaw = R ? clamp(angle(R.dep.hdg - f.hdg), -0.4, 0.4) : 0; A.thr = 0.8; f.in.thr = 0.7; f.in.brake = 0; if (f.agl > 35) { this.phase = 'nav'; this.from = { x: f.p.x, z: f.p.z } } return }
    if (this.phase === 'land') { A.vs = -1.2; A.pitch = 0; A.bank = 0; A.yaw = 0; A.thr = f.wow ? 0 : 0.4; if (f.wow) { f.in.thr = 0; f.in.brake = 1; if (f.gs < 0.4 && f.n1 < 0.4) { this.done = true; this.on = false; f.ap = null } } return }
    let Vt, chi, alt
    const fw = { x: Math.sin(f.hdg), z: -Math.cos(f.hdg) }
    const vf = f.v.x * fw.x + f.v.z * fw.z, vr = f.v.x * -fw.z + f.v.z * fw.x
    if (this.lat === 'nav' && W) {
      const d = Math.hypot(W.x - f.p.x, W.z - f.p.z)
      if (W.kind !== 'rwy' && d < Math.max(120, f.gs * 7)) { this.from = { x: W.x, z: W.z }; this.leg += 1; W = this.wp }
      const T = W.kind === 'rwy' ? { x: R.arr.x + Math.sin(R.arr.hdg) * 320, z: R.arr.z - Math.cos(R.arr.hdg) * 320 } : W
      const D = Math.hypot(T.x - f.p.x, T.z - f.p.z)
      chi = D > 12 ? bearing(f.p.x, f.p.z, T.x, T.z) : f.hdg
      Vt = this.managed ? kmh : this.sel.spd * KT
      if (W.kind === 'rwy') { Vt = Math.min(Vt, Math.sqrt(2 * 0.7 * D) * 0.9, D * 0.25 + 0.5); alt = R.arr.el + c.h + clamp(D * 0.07, 6, 150); if (D < 10 && f.gs < 1.5) this.phase = 'land' } else { alt = this.ver === 'alt' ? this.sel.alt * FT : R.cruise; this.phase = 'cruise' }
      if (W.kind === 'rwy') this.phase = this.phase === 'land' ? 'land' : 'approach'
      if (D < 60 && W.kind === 'rwy') { // 제자리 옮기기
        const ex = (T.x - f.p.x), ez = (T.z - f.p.z), ef = ex * fw.x + ez * fw.z, er = ex * -fw.z + ez * fw.x
        A.pitch = -clamp((clamp(ef * 0.25, -8, 8) - vf) * 0.045, -0.2, 0.2); A.bank = clamp((clamp(er * 0.25, -4, 4) - vr) * 0.05, -0.18, 0.18); A.yaw = 0
        A.vs = clamp((alt - f.p.y) * 0.5, -3, 3); A.thr = 0.5; f.in.thr = 0.5; return
      }
    } else { chi = this.sel.hdg; Vt = this.managed ? kmh : this.sel.spd * KT; alt = this.sel.alt * FT }
    const e = angle(chi - (f.gs > 12 ? f.track : f.hdg))
    A.pitch = -clamp(Math.asin(clamp(4.55 * (vf / c.vne) ** 2 / 9.8, 0, 0.6)) + (Vt - vf) * 0.03, -0.3, 0.5)
    A.bank = f.gs > 12 ? clamp(Math.atan(f.gs * e * 0.35 / G), -0.45, 0.45) : -clamp(vr * 0.05, -0.2, 0.2)
    A.yaw = f.gs > 12 ? 0 : clamp(e * 1.2, -0.6, 0.6)
    A.vs = this.ver === 'vs' ? clamp(this.sel.vs * FT / 60, -8, 8) : clamp((alt - f.p.y) * 0.25, -7, 9)
    if (f.agl < 60 && A.vs < 0 && this.phase !== 'approach') A.vs = Math.max(A.vs, (60 - f.agl) * 0.2)
    A.thr = 0.5; f.in.thr = clamp(0.5 + A.vs / 22, 0, 1)
    this.spd = Vt / KT; this.vsT = A.vs
  }
}
