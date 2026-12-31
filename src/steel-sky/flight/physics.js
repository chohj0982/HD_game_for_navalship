// 비행 물리(순수 계산, 화면 없음): 양력·항력·추력·중력, 전기식 비행제어, 착륙장치 스프링, 회전익
import { Quaternion, Vector3 } from 'three'
import { KT } from './craft.js'
import { burn, heliClimb, standard, weigh } from './load.js'

const G = 9.80665
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** 국제표준대기 */
export function air(h) {
  h = Math.max(-200, h)
  let T, p
  if (h < 11000) { T = 288.15 - 0.0065 * h; p = 101325 * (T / 288.15) ** 5.25588 } else { T = 216.65; p = 22632 * Math.exp(-(h - 11000) / 6341.6) }
  return { T, p, rho: p / (287.05 * T), a: Math.sqrt(401.88 * T) }
}
export const casOf = (V, at) => { const M = V / at.a; const qc = at.p * ((1 + 0.2 * M * M) ** 3.5 - 1); return 340.294 * Math.sqrt(5 * ((qc / 101325 + 1) ** (2 / 7) - 1)) }
export const tasOf = (cas, at) => { const qc = 101325 * ((1 + 0.2 * (cas / 340.294) ** 2) ** 3.5 - 1); return at.a * Math.sqrt(5 * ((qc / at.p + 1) ** (2 / 7) - 1)) }

const v1 = new Vector3(), v2 = new Vector3(), qi = new Quaternion(), dq = new Quaternion()

export class Flight {
  /** ground(x, z) → { y, kind: 'pave'|'field'|'land'|'water' } */
  constructor(craft, ground, load) {
    this.base = craft; this.load = { ...(load ?? standard(craft)) }; this.stores = { mass: 0, cd: 0 }
    this.c = weigh(Object.create(craft), craft, this.load); this.ground = ground; this.abl = 0; this.flow = 0; this.wt = 0
    this.p = new Vector3(); this.v = new Vector3(); this.q = new Quaternion(); this.w = new Vector3() // 몸체축 각속도
    this.wind = new Vector3(); this.turb = 0; this.t = 0
    // 조작 입력. pitch>0 기수 올림, roll>0 오른쪽, yaw>0 오른쪽
    this.in = { pitch: 0, roll: 0, yaw: 0, thr: 0, brake: 0, spoil: 0, rev: false, flap: 0, gear: true, ab: false }
    this.ap = null // 자동조종이 덮어쓰는 값 { n, p, yaw, thr }
    this.n1 = 0; this.gear = 1; this.flap = 0; this.spoil = 0
    this.wow = false; this.comp = [0, 0, 0]; this.nz = 1; this.airTime = 0
    this.over = null; this.events = []
    this.at = air(0)
    this.derive()
  }

  /** 연료나 무장이 바뀌면 무게와 기준 속도를 다시 맞춘다 */
  refit() { weigh(this.c, this.base, this.load, this.stores.mass) }

  place({ x, y, z, hdg, V = 0, air: inAir = false, gamma = 0 }) {
    const c = this.c
    const psi = hdg
    // 기수 방향: (sinψ, 0, -cosψ). +x축을 그 방향으로 돌린다
    this.q.setFromAxisAngle(v1.set(0, 1, 0), Math.PI / 2 - psi)
    this.p.set(x, inAir ? y : y + c.h - 0.1, z)
    this.v.set(Math.sin(psi) * V, V * gamma, -Math.cos(psi) * V)
    this.w.set(0, 0, 0)
    this.comp = inAir ? [0, 0, 0] : [0.1, 0.1, 0.1]
    this.wow = !inAir; this.airTime = inAir ? 9 : 0; this.over = null; this.stopped = !inAir
    this.n1 = inAir ? 0.5 : 0.2; this.in.thr = inAir ? 0.5 : 0
    this.in.gear = !inAir; this.gear = inAir ? 0 : 1; this.in.flap = inAir ? 0 : 1; this.flap = this.in.flap; this.in.spoil = 0; this.spoil = 0; this.in.rev = false; this.in.brake = 0
    if (inAir && !c.heli) { // 바로 균형 잡힌 받음각으로 시작
      this.at = air(y)
      const qS = 0.5 * this.at.rho * V * V * c.S
      const a = clamp((c.mass * G / qS - c.cl0[0]) / c.cla, -0.05, 0.25)
      this.q.multiply(dq.setFromAxisAngle(v1.set(0, 0, 1), a + Math.atan(gamma)))
    }
    this.derive()
  }

  /** 자세·속도에서 계기 값을 뽑는다 */
  derive() {
    const f = v1.set(1, 0, 0).applyQuaternion(this.q)
    this.pitch = Math.asin(clamp(f.y, -1, 1))
    this.hdg = (Math.atan2(f.x, -f.z) + Math.PI * 2) % (Math.PI * 2)
    const r = v2.set(0, 0, 1).applyQuaternion(this.q), uy = Math.cos(this.pitch)
    const u = v1.set(0, 1, 0).applyQuaternion(this.q)
    this.bank = uy < 1e-3 ? 0 : Math.atan2(-r.y, u.y)
    this.at = air(this.p.y)
    const ax = this.v.x - this.wind.x, ay = this.v.y - this.wind.y, az = this.v.z - this.wind.z
    this.V = Math.hypot(ax, ay, az); this.mach = this.V / this.at.a
    this.ias = casOf(this.V, this.at) / KT
    this.gs = Math.hypot(this.v.x, this.v.z)
    this.track = this.gs > 1 ? (Math.atan2(this.v.x, -this.v.z) + Math.PI * 2) % (Math.PI * 2) : this.hdg
    const g = this.ground(this.p.x, this.p.z)
    this.gnd = g; this.agl = this.p.y - g.y - this.c.h // 바퀴 기준 높이
  }

  /** 지금 낼 수 있는 추력 범위 */
  thrustAt(n) {
    const c = this.c, s = this.at.rho / 1.225, M = this.mach
    if (c.prop) return Math.min(c.thrust * s ** 0.7, c.power * 0.84 * s ** 0.6 / Math.max(35, this.V)) * n ** 1.3
    if (c.ab) {
      const dry = c.thrust * s ** 0.72 * (1 - 0.12 * M), wet = c.ab * s ** 0.72 * (1 + 0.28 * M)
      return lerp(dry * n ** 1.8, wet, this.abl * smooth(0.82, 0.97, n))
    }
    return c.thrust * s ** 0.78 * (1 - 0.42 * Math.min(M, 1) + 0.12 * M * M) * n ** 1.8
  }
  thrForForce(F) { let a = 0, b = 1; for (let i = 0; i < 12; i += 1) { const m = (a + b) / 2; if (this.thrustAt(m) < F) a = m; else b = m } return (a + b) / 2 }

  coef() {
    const c = this.c, f = this.flap
    const t = (a) => (f <= 1 ? lerp(a[0], a[1], f) : lerp(a[1], a[2], f - 1))
    return { max: t(c.clMax), zero: t(c.cl0) }
  }
  dragOf(CL) {
    const c = this.c, M = this.mach
    let cd = c.cd0 + c.k * CL * CL + this.gear * (c.fbw === 'fighter' ? 0.022 : 0.016) + 0.028 * this.flap ** 1.4 * (c.fbw === 'fighter' ? 0.5 : 1) + this.spoil * 0.055
    cd = cd * (1 - 0.02 * (c.trim ?? 0)) + this.stores.cd
    if (c.ab) cd += (c.id === 'f22' ? 0.4 : 1) * 0.021 * smooth(0.9, 1.12, M) - 0.006 * smooth(1.2, 2, M)
    else if (M > c.mcr) cd += 22 * (M - c.mcr) ** 3 * 4
    return cd
  }

  step(dt) {
    if (this.over) return
    this.t += dt
    const c = this.c, I = this.in, A = this.ap
    // 작동부
    this.gear = clamp(this.gear + (I.gear ? dt : -dt) / 6, 0, 1)
    this.flap += clamp(I.flap - this.flap, -dt / 7, dt / 7)
    const spoil = this.wow && !c.heli && I.spoil >= 0 && this.airTimeMax > 8 && I.thr < 0.15 ? 1 : Math.max(0, I.spoil)
    this.spoil += clamp(spoil - this.spoil, -dt * 1.2, dt * 1.2)
    const thr = A?.thr ?? I.thr
    const dead = this.dead = this.load.fuel <= 0
    this.n1 += ((dead ? 0 : Math.max(c.heli ? 0 : 0.18, thr)) - this.n1) * Math.min(1, dt / (c.spool ?? 1) * 2)
    // 에프터버너: 추력 레버가 끝까지 가 있을 때만 붙고, 단계적으로 커진다
    if (c.ab) { const go = I.ab && !dead && !I.rev && thr > 0.9 && this.n1 > 0.86 ? 1 : 0; this.abl = clamp(this.abl + clamp(go - this.abl, -dt / 0.5, dt / 1.2), 0, 1) }
    this.flow = dead ? 0 : burn(c, Math.max(0, c.heli ? 0 : this.T ?? 0), this.mach, this.abl, c.heli ? thr : this.n1)
    this.load.fuel = Math.max(0, this.load.fuel - this.flow * dt)
    if ((this.wt += dt) > 1) { this.wt = 0; this.refit() }
    if (c.heli) this.heli(dt); else this.wing(dt)
    this.derive()
    if (!Number.isFinite(this.p.x + this.v.x + this.q.x)) this.over = { kind: 'crash', why: '계산을 이어 갈 수 없는 자세가 됐어요.' }
  }

  wing(dt) {
    const c = this.c, I = this.in, A = this.ap, at = this.at
    qi.copy(this.q).invert()
    // 공기에 대한 속도(몸체축)
    const gust = this.turb ? this.gust() : null
    const vb = v1.set(this.v.x - this.wind.x - (gust?.x ?? 0), this.v.y - this.wind.y - (gust?.y ?? 0), this.v.z - this.wind.z - (gust?.z ?? 0)).applyQuaternion(qi)
    const V = Math.max(0.1, vb.length()), vx = vb.x, vy = vb.y, vz = vb.z
    const alpha = Math.atan2(-vy, vx), beta = Math.asin(clamp(vz / V, -1, 1))
    const qS = 0.5 * at.rho * V * V * c.S
    const { max, zero } = this.coef()
    const aMax = (max - zero) / c.cla, aMin = -0.6 * aMax - zero / c.cla
    let CL = zero + c.cla * alpha
    this.stall = alpha > aMax * 1.0 && V > 15
    if (alpha > aMax) CL = Math.max(0.55 * max * Math.max(0, Math.cos(alpha)), max - 2.4 * (alpha - aMax))
    if (alpha < aMin) CL = Math.min(-0.3 * max, zero + c.cla * aMin - 2 * (alpha - aMin))
    if (Math.abs(alpha) > 1.2) CL *= 0.3
    CL *= 1 - 0.3 * this.spoil * (this.wow ? 2.2 : 1)
    // 지면 효과
    const ge = clamp(1 - (this.agl + 2) / c.span, 0, 1)
    const CD = this.dragOf(CL * (1 - 0.25 * ge)) + (alpha > aMax ? 1.1 * (alpha - aMax) : 0) + 0.6 * beta * beta
    this.alpha = alpha; this.beta = beta; this.aMax = aMax; this.CL = CL
    const L = qS * CL, D = qS * CD
    const h = Math.hypot(vx, vy) || 1
    let T = this.dead ? 0 : this.thrustAt(this.n1)
    const rev = I.rev && this.wow
    if (rev) T = -0.38 * c.thrust * Math.max(0, this.n1 - 0.2) * smooth(12, 40, V)
    this.T = T; this.D = D
    // 비력(중력 제외, 몸체축)
    let ax = (-D * vx / V + L * -vy / h + T) / c.mass
    let ay = (-D * vy / V + L * vx / h) / c.mass
    let az = (-D * vz / V - qS * 1.1 * beta) / c.mass
    const g = v2.set(0, -G, 0).applyQuaternion(qi)
    const gx = g.x, gy = g.y, gz = g.z
    // 착륙장치
    const gr = this.contacts(dt)
    ax += gr.ax; ay += gr.ay; az += gr.az
    this.nz += (ay / G - this.nz) * Math.min(1, dt * 8)
    const tx = ax + gx, ty = ay + gy, tz = az + gz
    // 비행제어: 조종간은 하중배수, 중립이면 지금 경로를 지킨다
    const eff = clamp((this.V / (c.vs[2] * KT)) ** 2 * 0.9, 0, 1) * (this.stall ? 0.75 : 1)
    const pathZ = (vx * ty - vy * tx) / (V * V), pathY = (vz * tx - vx * tz) / (V * V)
    const w = this.w
    const wq = V > 12 ? 1 : 0
    const stick = A?.n == null ? I.pitch : 0
    const air1 = smooth(0.2, 1.4, this.airTime)
    if (this.airTime > 0.05) {
      const cosg = Math.cos(Math.asin(clamp(this.v.y / Math.max(1, this.v.length()), -1, 1)))
      const cb = Math.cos(this.bank), lim = c.fbw === 'fighter' ? 0.34 : 0.8
      let base = cb > lim ? cosg / cb : cb > 0 ? cosg / lim * cb / lim : cosg * cb
      const nMax = this.flap > 0.5 && c.fbw !== 'fighter' ? 2 : c.nMax
      if (c.fbw === 'airbus' && A?.n == null && cb < 0.84) base = Math.min(base, 1.19) // 33도를 넘으면 직접 당겨야 고도를 지킨다
      const n = A?.n != null ? base + A.n : clamp(base + (stick > 0 ? stick * (nMax - 1) : stick * (1 - c.nMin)), c.nMin, nMax)
      const CLc = clamp((n * c.mass * G) / Math.max(qS, 1), -3, 9)
      const guard = c.fbw === 'boeing' && c.id !== 'b789' && c.id !== 'b77w' ? 1.12 : 0.97
      const ac = clamp((CLc - zero) / c.cla, aMin * 0.95, aMax * guard)
      this.protect = ac >= aMax * 0.96
      let qd = wq * pathZ + c.kAlpha * (1 + 0.25 * (c.trim ?? 0)) * (ac - alpha)
      if (this.airTime < 1.4) { const qg = stick * 0.07 + (A?.q ?? 0); qd = lerp(qg, qd, air1) }
      const qlim = c.fbw === 'fighter' ? 0.55 : 0.16
      w.z += (clamp(qd, -qlim, qlim) - w.z) * Math.min(1, dt * c.rate * eff)
    } else {
      const want = stick + (A?.rot ?? 0)
      const tail = c.fbw === 'fighter' ? 0.24 : 0.17
      let qd = want > 0.05 ? want * (c.fbw === 'fighter' ? 0.12 : 0.065) * (1 + 0.3 * (c.trim ?? 0)) * clamp((tail - this.pitch) * 14, -1, 1) : -0.035
      if (!(this.comp[0] > 0 && want <= 0.05)) w.z += (qd - w.z) * Math.min(1, dt * c.rate * eff * 0.7)
    }
    // 옆놀이
    const roll = clamp(I.roll, -1, 1), pm = c.pMax * Math.PI / 180
    let pd = A?.p != null ? A.p : roll * pm * (c.fbw === 'fighter' ? Math.abs(roll) ** 0.5 : 1)
    if (A?.p == null) {
      if (c.fbw === 'airbus') { const lim = Math.abs(roll) > 0.05 ? 67 : 33; const over = Math.abs(this.bank) - lim * Math.PI / 180; if (over > 0) pd = -Math.sign(this.bank) * Math.min(pm, over * 1.6) } else if (c.fbw === 'boeing' && Math.abs(this.bank) > 1.05 && Math.sign(pd) === Math.sign(this.bank)) pd *= 0.35
    }
    if (this.wow) pd *= 0.3
    w.x += (pd - w.x) * Math.min(1, dt * (c.fbw === 'fighter' ? 9 : 3) * eff)
    // 빗놀이: 옆미끄럼을 없애고 방향타만큼 튼다
    const yaw = clamp(A?.yaw ?? I.yaw, -1, 1)
    if (this.airTime > 0.05) { const rd = wq * pathY - (c.fbw === 'fighter' ? 2.4 : 1) * (beta + yaw * 0.16); w.y += (rd - w.y) * Math.min(1, dt * 3 * eff) } else w.y += (-yaw * 0.12 - w.y) * Math.min(1, dt * 1.2 * eff * smooth(20, 45, V))
    w.x += gr.wx; w.y += gr.wy; w.z += gr.wz
    // 적분
    const aw = v2.set(tx, ty, tz).applyQuaternion(this.q)
    this.v.addScaledVector(aw, dt)
    this.p.addScaledVector(this.v, dt)
    this.spin(dt)
    this.checks()
  }

  spin(dt) {
    const w = this.w, m = w.length()
    if (m > 1e-7) this.q.multiply(dq.setFromAxisAngle(v1.copy(w).multiplyScalar(1 / m), m * dt)).normalize()
  }

  gust() {
    const t = this.t, k = this.turb, s = (a, b) => Math.sin(t * a + b)
    return { x: k * (s(0.7, 1) + s(1.9, 4) * 0.6) * 0.6, y: k * (s(1.1, 2) + s(2.7, 0.5) * 0.7 + s(5.1, 3) * 0.25) * 0.5, z: k * (s(0.8, 5) + s(2.2, 1.5) * 0.6) * 0.6 }
  }

  /** 바퀴 세 점의 스프링·마찰 */
  contacts(dt) {
    const c = this.c, out = { ax: 0, ay: 0, az: 0, wx: 0, wy: 0, wz: 0 }
    const was = this.wow
    this.wow = false
    if (this.agl > 30) { this.airTime += dt; this.airTimeMax = Math.max(this.airTimeMax ?? 0, this.airTime); this.comp = [0, 0, 0]; return out }
    const I = this.in, belly = this.gear < 0.95
    const steer = clamp(this.ap?.steer ?? (I.yaw + (this.v.length() < 45 ? I.roll : 0)), -1, 1)
    const Vg = this.gs
    const dMax = Math.min(1.1, Math.atan(0.22 * G * c.wb / Math.max(1, Vg * Vg)))
    const sink = -this.v.y
    let any = 0
    for (let i = 0; i < 3; i += 1) {
      const p = c.pts[i]
      const py = belly ? -c.h * 0.55 : p[1]
      const r = v1.set(p[0], py, p[2]).applyQuaternion(this.q)
      const wx = this.p.x + r.x, wz = this.p.z + r.z
      const g = this.agl < 30 ? this.ground(wx, wz) : this.gnd
      const comp = g.y - (this.p.y + r.y)
      const prev = this.comp[i]
      this.comp[i] = Math.max(0, comp)
      if (comp <= 0) continue
      any += 1
      if (g.kind === 'water') { this.over = { kind: 'crash', why: '물 위에 내렸어요. 활주로까지 고도를 더 남겨 두세요.' }; return out }
      if (i > 0 || c.heli) this.wow = true
      const kc = G / 0.12 * c.share[i], kd = 2 * 0.55 * Math.sqrt(kc * c.share[i])
      const N = clamp(kc * comp + kd * clamp((comp - prev) / dt, -6, 6), 0, 6 * G)
      // 접지점 속도(몸체 평면)
      const w = this.w
      const vel = v2.copy(this.v).applyQuaternion(qi)
      const cy = vel.y + w.z * p[0] - w.x * p[2], cx = vel.x + w.y * p[2] - w.z * py, cz = vel.z + w.x * py - w.y * p[0]
      void cy
      const st = i === 0 && !c.heli ? steer * dMax : 0
      const cs = Math.cos(st), sn = Math.sin(st)
      const vf = cx * cs + cz * sn, vs = -cx * sn + cz * cs
      const soft = g.kind === 'pave' ? 1 : 4
      const roll = belly ? 0.45 : 0.014 * soft + (i > 0 ? I.brake * 0.5 : 0) + (c.heli && !I.move ? 0.3 : 0)
      const ff = -N * roll * Math.tanh(vf / 0.4), fs = -clamp(vs * 9 * c.share[i] * 2.2, -0.85 * N, 0.85 * N)
      const fx = ff * cs - fs * sn, fz = ff * sn + fs * cs
      // 수직항력은 세계 위쪽 → 몸체축
      const up = v2.set(0, N, 0).applyQuaternion(qi)
      const ax = up.x + fx, ay = up.y, az = up.z + fz
      out.ax += ax; out.ay += ay; out.az += az
      out.wx += (py * az - p[2] * ay) / c.kx2 * dt
      out.wy += (p[2] * ax - p[0] * az) / c.kz2 * dt
      out.wz += (p[0] * ay - py * ax) / c.ky2 * dt
      if (belly) this.belly = true
    }
    if (any && !was && this.wow && this.airTime > 1) {
      const e = { type: 'touch', sink, ias: this.ias, x: this.p.x, z: this.p.z, bank: this.bank, pitch: this.pitch, kind: this.gnd.kind, belly, crab: this.beta }
      this.events.push(e)
      const lim = c.heli ? 5 : c.cls === 'airliner' ? 5.2 : 6.5
      if (sink > lim) this.over = { kind: 'crash', why: `너무 세게 내렸어요(초당 ${sink.toFixed(1)}m). 활주로 바로 위에서 기수를 살짝 들어 내려가는 속도를 줄이세요.` }
      else if (belly && (sink > 3 || this.gnd.kind !== 'pave')) this.over = { kind: 'crash', why: '바퀴를 내리지 않고 땅에 닿았어요.' }
    }
    if (this.wow) this.airTime = 0; else this.airTime += dt
    this.airTimeMax = this.wow && this.gs < 5 ? 0 : Math.max(this.airTimeMax ?? 0, this.airTime)
    return out
  }

  checks() {
    if (this.over || this.agl > 40) return
    const c = this.c, k = this.gnd.kind
    if (this.agl < -c.h * 0.7) { this.over = { kind: 'crash', why: k === 'water' ? '바다에 부딪혔어요. 고도계와 상승 속도를 함께 보세요.' : '땅에 부딪혔어요. 고도계와 상승 속도를 함께 보세요.' }; return }
    if (c.heli) { if (this.wow && Math.abs(this.bank) > 0.6) this.over = { kind: 'crash', why: '기울어진 채로 땅에 닿았어요.' }; return }
    const half = c.span / 2
    const tip = this.p.y - Math.abs(Math.sin(this.bank)) * half + (c.id === 'c130' || c.id === 'c17' ? 2 : -0.3) - this.gnd.y
    if (tip < 0 && this.V > 12) this.over = { kind: 'crash', why: '날개 끝이 땅에 닿았어요. 땅 가까이에서는 날개를 수평으로 두세요.' }
    else if (this.wow && k === 'land' && this.V > 25) this.over = { kind: 'crash', why: '활주로가 아닌 곳에 내렸어요.' }
  }

  /** 회전익: 출력 레버는 오르내림, 조종간은 기울기 */
  heli(dt) {
    const c = this.c, I = this.in, A = this.ap
    qi.copy(this.q).invert()
    const thr = A?.thr ?? I.thr
    const g = this.contacts(dt)
    const idle = this.wow && thr < 0.45
    const top = heliClimb(c, c.mass, this.at.rho / 1.225), vsT = this.dead ? -8 : Math.min(top, A?.vs ?? (thr - 0.5) * 2 * (thr > 0.5 ? 11 : 9))
    const ct = Math.max(0.5, Math.cos(this.bank) * Math.cos(this.pitch))
    const wake = clamp(1 - (this.agl) / 12, 0, 1) * 0.6
    const lift = idle ? 0 : clamp(G + (vsT - this.v.y + wake * Math.max(0, -vsT) * 0.3) * 1.6, 0, 1.7 * G) / ct * smooth(0.1, 0.4, Math.max(this.n1, idle ? 0 : 0.5))
    const vb = v1.set(this.v.x - this.wind.x, this.v.y, this.v.z - this.wind.z).applyQuaternion(qi)
    const V = vb.length()
    const cd = 4.55 / (c.vne ** 2)
    const ax = -vb.x * Math.abs(vb.x) * cd - vb.x * 0.02 + g.ax, ay = lift - vb.y * Math.abs(vb.y) * 0.006 + g.ay, az = -vb.z * Math.abs(vb.z) * cd * 2 - vb.z * 0.05 + g.az
    this.alpha = 0; this.beta = 0; this.stall = false
    this.nz += (ay / G - this.nz) * Math.min(1, dt * 8)
    const w = this.w, on = idle ? 0 : 1
    const pd = A?.pitch ?? I.pitch * 0.45, bd = A?.bank ?? I.roll * 0.75
    w.z += (clamp((pd - this.pitch) * 2.6, -0.7, 0.7) - w.z) * Math.min(1, dt * 6) * on
    w.x += (clamp((bd - this.bank) * 3, -1.1, 1.1) - w.x) * Math.min(1, dt * 7) * on
    const yaw = A?.yaw ?? I.yaw
    const turn = V > 12 ? G * Math.tan(clamp(this.bank, -1, 1)) / Math.max(18, V) : 0
    w.y += (-(yaw * 0.9 * (1 - smooth(20, 60, V) * 0.7) + turn) * Math.cos(this.bank) - w.y) * Math.min(1, dt * 4) * on
    w.x += g.wx; w.y += g.wy; w.z += g.wz
    const a = v2.set(ax, ay, az).applyQuaternion(this.q); a.y -= G
    this.v.addScaledVector(a, dt); this.p.addScaledVector(this.v, dt)
    this.spin(dt); this.checks()
  }
}
