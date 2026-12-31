// 합동작전 시뮬레이션(화면과 무관, 고정 간격·씨앗 난수). side 0 = 아군(서), 1 = 대항군(동)
import { UNITS, CLASSES, OPS } from './data.js'
import { Terrain, HALF, rng } from './terrain.js'

export const TICK = 1 / 15
const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
const turnTo = (a, b, m) => { const d = wrap(b - a); return a + Math.max(-m, Math.min(m, d)) }

export class Sim {
  constructor({ op, deck, foeDeck, seed = 1, easy = false }) {
    this.op = { ...OPS[op], id: op }
    this.map = new Terrain(this.op.seed, this.op.zones)
    this.rand = rng(seed * 7919 + this.op.seed)
    this.t = 0
    this.nextId = 1
    this.units = []
    this.shots = []
    this.events = []
    this.easy = easy
    this.sides = [
      { deck, points: this.op.start, score: 0, lost: 0, kills: 0, used: {}, cool: {} },
      { deck: foeDeck, points: this.op.kind === 'strike' ? 20 : this.op.start * this.op.foe, score: 0, lost: 0, kills: 0, used: {}, cool: {} },
    ]
    this.zones = this.map.zones.map((z) => ({ ...z, own: -1, prog: 0, contested: false }))
    this.over = null
    this.seen = [new Map(), new Map()]
    this.ai = { t: 0, plan: 0, wave: 0 }
    this.setup()
  }

  setup() {
    const { op, map } = this
    if (op.kind === 'strike') {
      // 적 방공 진지: 동쪽 언덕에 나눠 배치
      const at = [[420, -520], [560, 420], [240, 60], [820, -60]]
      this.sites = []
      for (let i = 0; i < op.sites; i += 1) {
        const [x, z] = this.freeSpot(at[i][0], at[i][1])
        const u = this.spawn(1, i % 2 ? 'pantsir' : 'patriot', x, z, Math.PI)
        u.hold = true; u.site = true; u.hp = u.max = u.max * 1.5
        this.sites.push(u.id)
        for (const k of [-1, 1]) { const g = this.spawn(1, this.pick(1, ['tank', 'ifv']), x - 70, z + k * 55, Math.PI); g.hold = true }
      }
      for (const z of this.zones) z.own = 1
    }
    if (op.kind === 'defend') {
      this.zones.forEach((z) => { z.own = 0; z.prog = 1 })
      this.hq = this.spawnHQ(0)
    }
  }

  spawnHQ(side) {
    const b = this.map.bases[side]
    const h = { id: this.nextId++, hq: true, side, x: b.x, z: b.z, y: this.map.height(b.x, b.z), hp: 1500, max: 1500, alive: true }
    return h
  }

  freeSpot(x, z) {
    let best = [x, z], s = 9
    for (let i = 0; i < 24; i += 1) { const a = i * 2.4, r = i * 9; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; const q = this.map.slope(px, pz) + this.map.forest(px, pz) * 0.5; if (q < s) { s = q; best = [px, pz] } }
    return best
  }

  pick(side, classes) {
    const ids = this.sides[side].deck.filter((id) => classes.includes(UNITS[id].cls))
    return ids.length ? ids[Math.floor(this.rand() * ids.length)] : { tank: 't90m', ifv: 'bradley', sam: 'pantsir', spg: 'k9', mlrs: 'himars', fighter: 'su35', strike: 'f16', heli: 'ka52', uav: 'mq9' }[classes[0]]
  }

  spawn(side, type, x, z, h) {
    const d = UNITS[type]
    const u = {
      id: this.nextId++, side, type, d, cls: d.cls, air: d.dom === 'air', jet: d.dom === 'air' && d.cls !== 'heli', heli: d.cls === 'heli',
      x, z, y: 0, h: h ?? (side ? Math.PI : 0), hp: d.hp, max: d.hp, v: 0, tur: 0, elev: 0, roll: 0, pitch: 0,
      path: [], order: null, target: null, forced: false, hold: false, alive: true, moving: false,
      w: d.weapons.map((q) => ({ q, ammo: q.ammo, cd: this.rand() * 1.5, burst: 0, gap: 0 })), fuel: d.dom === 'air' ? (d.fuel ?? (d.cls === 'heli' ? 240 : 110)) : Infinity,
      fired: 0, hit: 0, kills: 0, vis: side === 0, flare: 3, deploy: 0, exit: false,
    }
    u.y = this.map.height(x, z) + (u.air ? d.alt : 0)
    this.units.push(u)
    return u
  }

  // ---- 명령 ----
  canCall(side, type) {
    const s = this.sides[side], d = UNITS[type]
    if (s.points < d.cost) return 'points'
    if ((s.cool[type] ?? 0) > this.t) return 'cool'
    if (this.units.filter((u) => u.alive && u.side === side).length >= 28) return 'cap'
    return null
  }

  call(side, type, x, z) {
    if (this.canCall(side, type)) return null
    const s = this.sides[side], d = UNITS[type]
    s.points -= d.cost
    s.cool[type] = this.t + (d.dom === 'air' ? 22 : 7)
    s.used[type] = (s.used[type] ?? 0) + 1
    const b = this.map.bases[side]
    const n = s.count = (s.count ?? 0) + 1
    const u = d.dom === 'air' && d.cls !== 'heli'
      ? this.spawn(side, type, (side ? 1 : -1) * (HALF + 900), Math.max(-900, Math.min(900, z ?? 0)) * 0.6, side ? Math.PI : 0)
      : this.spawn(side, type, b.x + (side ? 60 : -60) + ((n * 37) % 90) * (side ? 1 : -1) * 0.8, b.z + ((n * 53) % 220) - 110)
    if (x !== undefined) this.orderMove(u, x, z, true)
    this.events.push({ k: 'call', u: u.id, side })
    return u
  }

  orderMove(u, x, z, attack = false) {
    if (u.exit) return
    x = Math.max(-HALF + 30, Math.min(HALF - 30, x)); z = Math.max(-HALF + 30, Math.min(HALF - 30, z))
    u.order = { k: attack ? 'attack' : 'move', x, z }
    u.target = null; u.forced = false
    u.path = u.air ? [[x, z]] : this.route(u.x, u.z, x, z)
  }

  orderAttack(u, t) { if (u.exit) return; u.target = t.id; u.forced = true; u.order = { k: 'target', x: t.x, z: t.z }; u.path = [] }
  orderStop(u) { u.path = []; u.order = null; u.target = null; u.forced = false }
  orderReturn(u) { if (u.air) { u.exit = true; u.target = null } }

  /** 가파른 비탈을 피하고 길을 좋아하는 격자 A* */
  route(x0, z0, x1, z1) {
    const G = 48, N = 50
    const m = this.map
    this.grid ??= (() => { const g = new Float32Array(N * N); for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const x = -HALF + (i + 0.5) * G, z = -HALF + (j + 0.5) * G; const s = m.slope(x, z); g[j * N + i] = 1 + Math.max(0, s - 0.18) * 16 + m.forest(x, z) * 0.9 - m.roadAt(x, z) * 0.45 } return g })()
    const c = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / G)))
    const s = c(z0) * N + c(x0), e = c(z1) * N + c(x1)
    if (s === e || Math.hypot(x1 - x0, z1 - z0) < 110) return [[x1, z1]]
    const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), open = [[0, s]]
    g[s] = 0
    const ex = e % N, ez = Math.floor(e / N)
    while (open.length) {
      let b = 0
      for (let i = 1; i < open.length; i += 1) if (open[i][0] < open[b][0]) b = i
      const [, k] = open.splice(b, 1)[0]
      if (k === e) break
      const kx = k % N, kz = Math.floor(k / N)
      for (let dz = -1; dz <= 1; dz += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const nx = kx + dx, nz = kz + dz
        if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= N || nz >= N) continue
        const q = nz * N + nx, cost = g[k] + Math.hypot(dx, dz) * (this.grid[q] + this.grid[k]) / 2
        if (cost < g[q] - 1e-4) { g[q] = cost; from[q] = k; open.push([cost + Math.hypot(nx - ex, nz - ez) * 0.6, q]) }
      }
    }
    const p = []
    for (let k = e; k !== -1 && k !== s; k = from[k]) p.push([-HALF + (k % N + 0.5) * G, -HALF + (Math.floor(k / N) + 0.5) * G])
    p.reverse(); p.pop(); p.push([x1, z1])
    return p
  }

  // ---- 진행 ----
  step() {
    const dt = TICK
    this.t += dt
    this.byId = new Map(this.units.map((u) => [u.id, u]))
    if (Math.round(this.t / dt) % 5 === 0) this.detect()
    for (const u of this.units) if (u.alive) this.move(u, dt)
    for (const u of this.units) if (u.alive) this.fight(u, dt)
    this.flyShots(dt)
    this.zonesStep(dt)
    if (Math.round(this.t / dt) % 15 === 0) { this.think(); this.economy() }
    this.units = this.units.filter((u) => u.alive || this.t - u.dead < 0.2)
    this.judge()
  }

  detect() {
    // 누가 누구를 보는가: 거리 × 은밀성, 지형 가림, 숲
    for (const side of [0, 1]) {
      const eyes = this.units.filter((u) => u.alive && u.side === side)
      for (const e of this.units) {
        if (!e.alive || e.side === side) continue
        let see = false
        const cover = e.air ? 1 : 1 - 0.5 * this.map.forest(e.x, e.z)
        const loud = this.t - e.fired < 4 ? 1.7 : 1
        for (const s of eyes) {
          const d = D2(s, e)
          let r = e.air ? Math.max((s.d.radar ?? 0) * (e.d.stealth ?? 1), s.d.view * 0.75) : s.d.view * cover * loud * (e.moving ? 1.1 : 0.9)
          if (e.air && e.jet === false) r = Math.min(r, s.d.view * 1.15)
          if (e.cls === 'spg' || e.cls === 'mlrs') r *= loud > 1 ? 1.35 : 1
          if (d > r) continue
          if (!e.jet && !this.map.clear(s.x, s.y + (s.air ? 0 : 5), s.z, e.x, e.y + 4, e.z)) continue
          see = true
          break
        }
        // 기지 관측
        const b = this.map.bases[side]
        if (Math.hypot(e.x - b.x, e.z - b.z) < 330) see = true
        if (see) this.seen[side].set(e.id, this.t)
      }
    }
    for (const u of this.units) u.vis = u.side === 0 || this.visible(0, u)
  }

  visible(side, u) { return u.side === side || (this.seen[side].get(u.id) ?? -99) > this.t - 2.2 }

  move(u, dt) {
    const m = this.map, d = u.d
    if (u.jet) return this.fly(u, dt)
    let goal = u.path[0]
    const tgt = u.target ? this.byId.get(u.target) : null
    if (u.forced && tgt && this.visible(u.side, tgt)) {
      const best = this.bestWeapon(u, tgt)
      const dd = D2(u, tgt)
      const r = best ? best.q.range * 0.86 : 0
      const los = best && (best.q.kind === 'arc' || best.q.kind === 'rocket' || this.los(u, tgt))
      if (dd > r || !los) { if (!u.path.length || this.t > (u.repath ?? 0)) { u.path = u.air ? [[tgt.x, tgt.z]] : this.route(u.x, u.z, tgt.x, tgt.z); u.repath = this.t + 3 } goal = u.path[0] } else { goal = null; u.path = [] }
    } else if (u.order?.k === 'attack' && tgt && u.cls !== 'sam') {
      // 공격 이동: 쏠 수 있으면 멈춰서 싸운다
      const best = this.bestWeapon(u, tgt)
      if (best && best.q.kind !== 'gun' && D2(u, tgt) < best.q.range * 0.92 && (best.q.kind === 'arc' || best.q.kind === 'rocket' || this.los(u, tgt))) goal = null
    }
    let want = 0, dir = u.h
    if (goal) {
      const dx = goal[0] - u.x, dz = goal[1] - u.z, dist = Math.hypot(dx, dz)
      if (dist < (u.path.length > 1 ? 26 : 7)) { u.path.shift(); if (!u.path.length && u.order?.k !== 'target') { u.order = null } } else {
        dir = Math.atan2(dz, dx)
        want = d.speed * (u.path.length === 1 ? Math.min(1, dist / 35 + 0.15) : 1)
      }
    }
    // 서로 겹치지 않게
    let px = 0, pz = 0
    for (const o of this.units) {
      if (o === u || !o.alive || o.air !== u.air || o.jet) continue
      const dx = u.x - o.x, dz = u.z - o.z, q = dx * dx + dz * dz
      const R = u.air ? 34 : 21
      if (q < R * R && q > 0.01) { const l = Math.sqrt(q); px += dx / l * (R - l) / R; pz += dz / l * (R - l) / R }
    }
    if (u.air) {
      if (u.exit || u.fuel < 0) { const b = m.bases[u.side]; if (!u.exit) u.exit = true; dir = Math.atan2(b.z - u.z, b.x - u.x); want = d.speed; if (Math.hypot(b.x - u.x, b.z - u.z) < 70) return this.leave(u) }
      u.fuel -= dt
      u.v += Math.max(-14 * dt, Math.min(12 * dt, want - u.v))
      const face = want < 2 && tgt ? Math.atan2(tgt.z - u.z, tgt.x - u.x) : dir
      const h0 = u.h
      if (want > 2 || tgt) u.h = turnTo(u.h, face, d.turn * dt)
      const turn = wrap(u.h - h0) / dt
      const mv = want > 2 ? dir : u.h
      u.x += (Math.cos(mv) * u.v * (Math.abs(wrap(dir - u.h)) > 1.2 ? 0.5 : 1) + px * 14) * dt; u.z += (Math.sin(mv) * u.v * (Math.abs(wrap(dir - u.h)) > 1.2 ? 0.5 : 1) + pz * 14) * dt
      let gy = m.height(u.x, u.z); const lx = u.x + Math.cos(mv) * 60, lz = u.z + Math.sin(mv) * 60; gy = Math.max(gy, m.height(lx, lz))
      u.y += Math.max(-9 * dt, Math.min(14 * dt, gy + d.alt - u.y))
      u.pitch += (-u.v / d.speed * 0.2 - u.pitch) * dt * 2; u.roll += (turn * 0.28 - u.roll) * dt * 3
      u.moving = u.v > 2
      return
    }
    const near = Math.abs(wrap(dir - u.h))
    if (want > 0) u.h = turnTo(u.h, dir, (0.9 + 0.5 * (1 - u.v / d.speed)) * dt)
    const sl = m.slope(u.x, u.z)
    const terr = (1 + 0.3 * m.roadAt(u.x, u.z)) * (1 - 0.42 * m.forest(u.x, u.z)) * Math.max(0.35, 1 - Math.max(0, sl - 0.12) * 1.5)
    want *= terr * (near > 0.7 ? 0.15 : 1)
    if (u.reversing) want = 0
    u.v += Math.max(-9 * dt, Math.min(4.2 * dt, want - u.v))
    u.x += (Math.cos(u.h) * u.v + px * 7) * dt; u.z += (Math.sin(u.h) * u.v + pz * 7) * dt
    u.y = m.height(u.x, u.z)
    u.moving = u.v > 0.8
    u.deploy = u.moving ? 0 : u.deploy + dt
    // 사령부·점령 거점 근처에서 탄약과 내구 회복
    if (!u.moving && this.t - u.hit > 8) {
      const b = m.bases[u.side]
      if (Math.hypot(u.x - b.x, u.z - b.z) < 210 || this.zones.some((z) => z.own === u.side && D2(u, z) < z.r)) {
        u.hp = Math.min(u.max, u.hp + u.max * 0.012 * dt)
        for (const q of u.w) if (q.ammo < q.q.ammo) { q.fill = (q.fill ?? 0) + q.q.ammo * 0.02 * dt; if (q.fill >= 1) { q.ammo = Math.min(q.q.ammo, q.ammo + Math.floor(q.fill)); q.fill %= 1 } }
      }
    }
  }

  fly(u, dt) {
    const m = this.map, d = u.d
    u.fuel -= dt
    const dry = u.w.every((q) => q.ammo <= 0)
    if ((u.fuel < 0 || dry) && !u.exit) { u.exit = true; u.target = null; if (u.side === 0) this.events.push({ k: 'rtb', u: u.id }) }
    const tgt = u.target ? this.byId.get(u.target) : null
    let gx, gz, alt = d.alt
    if (u.exit) { gx = (u.side ? 1 : -1) * (HALF + 1100); gz = u.z * 0.8; if (Math.abs(u.x) > HALF + 850) return this.leave(u) } else if (tgt?.alive) {
      if (tgt.air) { gx = tgt.x + Math.cos(tgt.h) * tgt.v * 1.2; gz = tgt.z + Math.sin(tgt.h) * tgt.v * 1.2; alt = tgt.jet ? tgt.y - m.height(u.x, u.z) : d.alt * 0.8 } else {
        // 지나친 뒤에는 멀리 돌아 다시 들어온다
        const dd = D2(u, tgt)
        if (u.pass) { gx = u.pass[0]; gz = u.pass[1]; if (Math.hypot(gx - u.x, gz - u.z) < 160 || this.t > u.passT) u.pass = null } else {
          gx = tgt.x; gz = tgt.z
          const off = Math.abs(wrap(Math.atan2(gz - u.z, gx - u.x) - u.h))
          if (dd < 260 && off > 0.9) { const a = u.h + (u.id % 2 ? 0.35 : -0.35); u.pass = [u.x + Math.cos(a) * 520, u.z + Math.sin(a) * 520]; u.passT = this.t + 6 }
          if (u.w[0].q.strafe && u.w[0].ammo > 0 && dd < 650) alt = Math.max(42, d.alt * Math.min(1, dd / 560))
        }
      }
    } else {
      // 지시한 지점 둘레를 선회
      const o = u.order ?? { x: 0, z: 0 }
      const R = d.cls === 'uav' ? 190 : 330
      const a = Math.atan2(u.z - o.z, u.x - o.x), dd = Math.hypot(u.x - o.x, u.z - o.z)
      if (dd > R * 1.6) { gx = o.x; gz = o.z } else { const s = a + 0.75; gx = o.x + Math.cos(s) * R; gz = o.z + Math.sin(s) * R }
    }
    // 미사일 회피
    if (u.evade > this.t) { const a = u.h + (u.id % 2 ? 1.4 : -1.4); gx = u.x + Math.cos(a) * 300; gz = u.z + Math.sin(a) * 300 }
    const want = Math.atan2(gz - u.z, gx - u.x)
    const h0 = u.h
    u.h = turnTo(u.h, want, d.turn * dt * (u.exit ? 0.9 : 1))
    const rate = wrap(u.h - h0) / dt
    u.roll += (Math.max(-1.25, Math.min(1.25, rate * 2.3)) - u.roll) * Math.min(1, dt * 2.6)
    u.v = d.speed * (u.exit ? 1.15 : 1)
    u.x += Math.cos(u.h) * u.v * dt; u.z += Math.sin(u.h) * u.v * dt
    const ax = u.x + Math.cos(u.h) * 180, az = u.z + Math.sin(u.h) * 180
    const gy = Math.max(m.height(u.x, u.z), m.height(ax, az))
    const vy = Math.max(-42, Math.min(46, (gy + Math.max(34, alt) - u.y) * 0.7))
    u.vy = (u.vy ?? 0) + (vy - (u.vy ?? 0)) * Math.min(1, dt * 1.6)
    u.y += u.vy * dt
    u.pitch = Math.atan2(u.vy, u.v)
    u.moving = true
  }

  leave(u) {
    // 귀환: 남은 상태에 따라 비용 일부를 돌려받는다
    u.alive = false; u.dead = this.t; u.home = true
    this.sides[u.side].points += u.d.cost * 0.55 * (u.hp / u.max)
    this.events.push({ k: 'home', u: u.id, side: u.side })
  }

  los(u, t) { return u.jet || t.jet || this.map.clear(u.x, u.y + (u.air ? 0 : 5), u.z, t.x, t.y + 4, t.z) }
  canHit(q, t) { return q.t.includes(t.air ? 'A' : 'G') && (!q.radarOnly || t.cls === 'sam') }
  bestWeapon(u, t) {
    let b = null, s = 0
    const dd = D2(u, t)
    for (const w of u.w) {
      if (w.ammo <= 0 || !this.canHit(w.q, t) || (w.q.min && dd < w.q.min)) continue
      const v = this.damage(w.q, u, t, true) * w.q.salvo * w.q.acc / (w.q.reload + 1) * (dd <= w.q.range ? 1 : 0.15) + (w.q.range > 450 ? 0.01 : 0)
      if (v > s) { s = v; b = w }
    }
    return b
  }

  damage(q, u, t, avg = false) {
    const a = t.d?.armor ?? (t.hq ? [30, 30, 30] : [6, 6, 6])
    let f = a[0]
    if (!t.air && !t.hq) {
      if (q.kind === 'arc' || q.kind === 'rocket' || q.kind === 'bomb' || u.air) f = a[2] // 윗면
      else { const ang = Math.abs(wrap(Math.atan2(u.z - t.z, u.x - t.x) - t.h)); f = ang < 0.95 ? a[0] : ang < 2.2 ? a[1] : a[2] }
    }
    const k = Math.min(1.35, (q.ap / f) ** 1.7)
    return q.dmg * (k < 0.03 ? 0.01 : k) * (avg ? 1 : 0.85 + this.rand() * 0.3)
  }

  fight(u, dt) {
    let t = u.target ? this.byId.get(u.target) ?? (this.hq?.id === u.target ? this.hq : null) : null
    if (t && (!t.alive || (!t.hq && !this.visible(u.side, t)))) { t = null; u.target = null; u.forced = false }
    if (!u.exit && (!t || (!u.forced && this.t > (u.scan ?? 0)))) { u.scan = this.t + 0.8 + (u.id % 5) * 0.1; const n = this.acquire(u); if (n) { t = n; u.target = n.id } else if (!u.forced) { t = null; u.target = null } }
    // 포탑 회전
    const aim = t ? wrap(Math.atan2(t.z - u.z, t.x - u.x) - u.h) : 0
    if (!u.air) u.tur = turnTo(u.tur, u.cls === 'sam' && !t ? 0 : aim, 0.85 * dt)
    let main = null
    if (t) main = this.bestWeapon(u, t)
    u.aim = t ? { id: t.id, k: main?.q.kind } : null
    for (const w of u.w) {
      w.cd -= dt
      if (w.burst > 0) {
        w.gap -= dt
        const bt = this.byId.get(w.bt) ?? (this.hq?.id === w.bt ? this.hq : null)
        if (!bt || !bt.alive) { w.burst = 0; continue }
        while (w.burst > 0 && w.gap <= 0) { w.burst -= 1; w.gap += w.q.gap; if (w.ammo > 0) this.shoot(u, w, bt) }
        continue
      }
      if (w.cd > 0 || w.ammo <= 0 || u.exit) continue
      // 주무기는 표적에, 부무기는 가까운 다른 표적에도
      let q = t && this.canHit(w.q, t) ? t : null
      if (!q && w.q.kind === 'gun') q = this.nearest(u, w.q)
      if (!q || (w.q.min && D2(u, q) < w.q.min) || D2(u, q) > w.q.range) continue
      if (w !== main && w.q.kind !== 'gun' && u.jet === false && main && main.cd <= 0) continue
      const ang = Math.abs(wrap(Math.atan2(q.z - u.z, q.x - u.x) - u.h))
      if (u.jet && ang > (w.q.kind === 'bomb' ? 0.5 : w.q.kind === 'gun' ? 0.16 : d2r(u))) continue
      if (u.heli && ang > 0.35) continue
      if (!u.air && u.cls !== 'sam' && Math.abs(wrap(aim - u.tur)) > 0.09 && q === t) continue
      if ((w.q.kind === 'arc' || w.q.kind === 'rocket') ? u.deploy < 1.6 : !this.los(u, q)) continue
      if (u.cls === 'sam' && w.q.kind === 'sam' && u.deploy < 1) continue
      // 이미 충분히 날아가는 중이면 아낀다
      if (['sam', 'aam', 'atgm', 'agm'].includes(w.q.kind) && this.shots.filter((s) => s.tid === q.id && s.side === u.side && s.guided).length >= (q.cls === 'tank' ? 2 : 1)) continue
      w.cd = w.q.reload * (0.92 + this.rand() * 0.16); w.burst = w.q.salvo; w.gap = 0; w.bt = q.id
    }
  }

  nearest(u, q) { let b = null, s = q.range; for (const e of this.units) if (e.alive && e.side !== u.side && this.canHit(q, e) && this.visible(u.side, e)) { const d = D2(u, e); if (d < s && q.ap > (e.d.armor?.[2] ?? 6) * 0.5 && this.los(u, e)) { s = d; b = e } } return b }

  acquire(u) {
    let best = null, bs = 0
    for (const e of this.units) {
      if (!e.alive || e.side === u.side || !this.visible(u.side, e)) continue
      const w = this.bestWeapon(u, e)
      if (!w) continue
      const d = D2(u, e)
      const reach = u.jet ? 1500 : w.q.range * (u.order || u.hold ? 1 : 1.0)
      if (d > reach) continue
      const ind = w.q.kind === 'arc' || w.q.kind === 'rocket'
      if (!u.jet && !ind && !this.los(u, e)) continue
      let s = this.damage(w.q, u, e, true) * w.q.acc / Math.max(40, e.hp) + 0.12
      s *= 1.5 - d / (reach * 1.2)
      if (u.d.sead && e.cls === 'sam') s *= 3
      if (u.cls === 'fighter' && e.air) s *= e.cls === 'fighter' ? 2.2 : 2
      if (u.cls === 'strike' && e.air) s *= 0.4
      if (ind && e.moving) s *= 0.45
      if (u.target === e.id) s *= 1.25
      if (s > bs) { bs = s; best = e }
    }
    if (!best && this.hq?.alive && u.side === 1 && !u.air) { const d = D2(u, this.hq); if (u.w[0].q.t.includes('G') && d < u.w[0].q.range * 0.8) return this.hq }
    return best
  }

  shoot(u, w, t) {
    const q = w.q
    w.ammo -= 1
    u.fired = this.t
    if (q.kind === 'bomb' && D2(u, t) > q.range * 1.3) return
    const d = Math.hypot(t.x - u.x, t.y - u.y, t.z - u.z)
    let hit = this.rand() < this.hitChance(u, q, t, d)
    const guided = ['sam', 'aam', 'atgm', 'agm'].includes(q.kind)
    const arc = q.kind === 'arc' || q.kind === 'rocket' || q.kind === 'bomb'
    let tx = t.x, tz = t.z
    if (arc) {
      const time = this.flight(q, d)
      const spread = (1 - q.acc) * (q.kind === 'bomb' ? 45 : 95) + (this.visible(u.side, t) ? 0 : 40)
      const a = this.rand() * 6.283, r = Math.sqrt(this.rand()) * spread
      // 움직이는 표적은 예측이 빗나가기 쉽다
      const lead = t.moving && !t.hq ? time * 0.55 : 0
      tx += Math.cos(a) * r + Math.cos(t.h ?? 0) * (t.v ?? 0) * lead; tz += Math.sin(a) * r + Math.sin(t.h ?? 0) * (t.v ?? 0) * lead
    } else if (!hit && !guided) { const a = this.rand() * 6.283, r = 5 + this.rand() * 9; tx += Math.cos(a) * r; tz += Math.sin(a) * r }
    const T = arc ? this.flight(q, d) : d / q.speed
    const s = { id: this.nextId++, side: u.side, uid: u.id, tid: t.id, q, kind: q.kind, x0: u.x, y0: u.y, z0: u.z, x: u.x, y: u.y, z: u.z, tx, tz, ty: arc || !hit ? this.map.height(tx, tz) + (t.air ? t.y - this.map.height(t.x, t.z) : 0) : t.y, t0: this.t, T, hit, guided, arc }
    this.shots.push(s)
    this.events.push({ k: 'fire', u: u.id, s: s.id, kind: q.kind, w: u.w.indexOf(w), n: w.burst })
    if (guided && t.air && !t.hq) t.evade = this.t + Math.min(2.6, T)
  }

  flight(q, d) { return q.kind === 'arc' ? 3.2 + d / 260 : q.kind === 'rocket' ? 2.6 + d / 300 : 2.6 }

  hitChance(u, q, t, d) {
    let c = q.acc * (1.12 - 0.42 * d / q.range)
    if (u.moving && !u.air && q.kind === 'shell') c *= 0.82
    if (t.moving && !t.air && q.kind === 'shell') c *= 0.9
    if (!t.air && !t.hq) c *= 1 - 0.28 * this.map.forest(t.x, t.z)
    if (t.air && t.jet) c *= 1 - 0.16 * (1 - (t.d.stealth ?? 1)) - 0.12 * (t.flare > 0 ? 1 : 0)
    if (this.easy && u.side === 1) c *= 0.75
    return Math.max(0.08, Math.min(0.96, c))
  }

  flyShots(dt) {
    const keep = []
    for (const s of this.shots) {
      const t = this.byId.get(s.tid) ?? (this.hq?.id === s.tid ? this.hq : null)
      const k = (this.t - s.t0) / s.T
      if (s.guided && t?.alive) { s.tx = t.x; s.tz = t.z; s.ty = t.y + (t.air ? 0 : 2) }
      if (k < 1) {
        s.x = s.x0 + (s.tx - s.x0) * k; s.z = s.z0 + (s.tz - s.z0) * k; s.y = s.y0 + (s.ty - s.y0) * k
        keep.push(s); continue
      }
      this.land(s, t)
    }
    this.shots = keep
  }

  land(s, t) {
    const { q } = s
    const src = this.byId.get(s.uid) ?? { x: s.x0, z: s.z0, air: s.y0 > 60 + this.map.height(s.x0, s.z0), side: s.side }
    let struck = false
    if (s.arc) {
      for (const e of [...this.units, ...(this.hq ? [this.hq] : [])]) {
        if (!e.alive || e.air || e.side === s.side) continue
        const d = Math.hypot(e.x - s.tx, e.z - s.tz)
        if (d < q.splash + (e.hq ? 25 : 4)) { this.hurt(e, this.damage(q, src, e) * (d < 9 ? 1 : Math.max(0.15, 1 - 0.75 * d / (q.splash + 4))), src, q); struck = true }
      }
    } else if (s.hit && t?.alive) { this.hurt(t, this.damage(q, src, t), src, q); struck = true } else if (t?.air && t.flare > 0 && s.guided) { t.flare -= 1; this.events.push({ k: 'flare', u: t.id }) }
    this.events.push({ k: 'land', s: s.id, x: s.tx, z: s.tz, y: s.ty, kind: s.kind, hit: struck, air: !!t?.air, splash: q.splash, tid: s.tid })
  }

  hurt(e, dmg, src, q) {
    e.hp -= dmg; e.hit = this.t
    if (e.site || e.hold) { if (src.id && e.d && !this.visible(e.side, src)) this.seen[e.side].set(src.id, this.t) }
    // 뜻밖의 공격을 받으면 쏜 쪽이 드러난다
    if (src.id && !src.air && this.rand() < 0.5) this.seen[e.side].set(src.id, this.t)
    if (e.hp > 0) return
    e.hp = 0; e.alive = false; e.dead = this.t
    if (!e.hq) { this.sides[e.side].lost += 1; this.sides[s2(src, e)].kills += 1; if (src.kills !== undefined) src.kills += 1; if (this.op.kind === 'conquest') this.sides[1 - e.side].score += Math.round(e.d.cost * 0.7) }
    this.events.push({ k: 'kill', u: e.id, by: src.id, side: e.side, hq: e.hq, kind: q.kind })
  }

  zonesStep(dt) {
    for (const z of this.zones) {
      const n = [0, 0]
      for (const u of this.units) if (u.alive && !u.air && D2(u, z) < z.r) n[u.side] += u.d.capture ?? 1
      z.contested = n[0] > 0 && n[1] > 0
      if (z.contested || n[0] === n[1]) continue
      const s = n[0] > n[1] ? 0 : 1
      if (z.own === s) { z.prog = Math.min(1, z.prog + 0.12 * dt); z.cap = -1; continue }
      const rate = 0.075 * Math.min(3, n[s]) * dt
      if (z.own === -1) { if (z.cap !== s) { z.prog -= rate * 1.5; if (z.prog <= 0) { z.prog = 0; z.cap = s } } else { z.prog += rate; if (z.prog >= 1) { z.prog = 1; z.own = s; this.events.push({ k: 'cap', z: z.name, side: s }) } } } else { z.cap = s; z.prog -= rate; if (z.prog <= 0) { z.prog = 0; z.own = -1; this.events.push({ k: 'neutral', z: z.name, side: s }) } }
    }
  }

  economy() {
    const { op } = this
    for (const s of [0, 1]) {
      const own = this.zones.filter((z) => z.own === s).length
      this.sides[s].points = Math.min(200, this.sides[s].points + op.income * (0.42 + own * 0.16) * (s ? op.foe * (this.easy ? 0.7 : 1) : 1))
      if (op.kind === 'conquest') this.sides[s].score += own * 0.5
    }
  }

  judge() {
    if (this.over) return
    const { op, sides } = this
    let r = null
    if (op.kind === 'conquest') {
      const [a, b] = [sides[0].score, sides[1].score]
      if (a >= op.goal || b >= op.goal) r = a >= b ? 'win' : 'lose'
      else if (this.t >= op.time) r = a > b ? 'win' : 'lose'
    } else if (op.kind === 'strike') {
      const left = this.sites.filter((id) => this.byId.get(id)?.alive).length
      this.sitesLeft = left
      if (!left) r = 'win'
      else if (this.t >= op.time) r = 'lose'
    } else if (!this.hq.alive) r = 'lose'
    else if (this.t >= op.time) r = 'win'
    if (r) { this.over = r; this.events.push({ k: 'over', r }) }
  }

  // ---- 대항군 지휘 ----
  think() {
    const S = this.sides[1], op = this.op, ai = this.ai
    const mine = this.units.filter((u) => u.alive && u.side === 1)
    const foes = this.units.filter((u) => u.alive && u.side === 0 && this.visible(1, u))
    ai.t -= 1
    // 증원: 상대가 가진 것에 맞춰 고른다
    const n = (c) => mine.filter((u) => u.cls === c).length
    const cap = op.kind === 'strike' ? 16 : 22
    if (mine.length < cap && ai.t <= 0) {
      const airFoe = foes.filter((u) => u.air).length
      const want = []
      if (n('ifv') < 2 && op.kind !== 'defend') want.push(['ifv', 3])
      want.push(['tank', 5 - n('tank') * 0.45])
      if (n('sam') < 1 + (airFoe > 1 ? 1 : 0)) want.push(['sam', 2 + airFoe * 2])
      if (this.t > 60 && n('spg') < 2) want.push(['spg', 1.6])
      if (this.t > 120 && n('mlrs') < 1) want.push(['mlrs', 1.3])
      if (this.t > 75 && n('fighter') < 1 + airFoe / 2) want.push(['fighter', 1 + airFoe * 2.2])
      if (this.t > 100 && n('heli') < 1) want.push(['heli', 1.4])
      if (this.t > 150 && n('strike') < 1) want.push(['strike', 1.2])
      const total = want.reduce((s, w) => s + Math.max(0.05, w[1]), 0)
      let r = this.rand() * total, cls = want[0][0]
      for (const [c, w] of want) { r -= Math.max(0.05, w); if (r <= 0) { cls = c; break } }
      const type = this.pick(1, [cls])
      if (S.points >= UNITS[type].cost) { const goal = this.aiGoal(UNITS[type]); if (this.call(1, type, goal[0], goal[1])) ai.t = op.kind === 'defend' ? 2 : 4 } else ai.t = 2
    }
    // 부대 운용
    for (const u of mine) {
      if (u.hold || u.exit) continue
      if (u.jet) { if (!u.target && this.rand() < 0.1) { const g = this.aiGoal(u.d); this.orderMove(u, g[0], g[1], true) } continue }
      if (u.cls !== 'sam' && u.hp < u.max * 0.28 && !u.target && !u.air) { const b = this.map.bases[1]; if (!u.path.length) this.orderMove(u, b.x - 60, b.z + (u.id % 7 - 3) * 25); continue }
      if (u.path.length || (u.target && u.cls !== 'tank')) continue
      if (this.rand() < 0.22) { const g = this.aiGoal(u.d); if (Math.hypot(g[0] - u.x, g[1] - u.z) > 80) this.orderMove(u, g[0], g[1], true) }
    }
  }

  aiGoal(d) {
    const j = () => (this.rand() - 0.5) * 110
    const base = this.map.bases[0]
    if (this.op.kind === 'defend') {
      const own = this.zones.filter((z) => z.own === 0)
      const direct = d.dom === 'air' || this.rand() < 0.55 || !own.length
      const back = d.cls === 'spg' || d.cls === 'mlrs' ? 850 : d.cls === 'sam' ? 480 : 160
      if (direct) return [base.x + back, base.z + j() * 2.5]
      const z = own[Math.floor(this.rand() * own.length)]
      return [z.x + (back > 400 ? back * 0.6 : 0) + j(), z.z + j()]
    }
    const zs = [...this.zones].sort((a, b) => (a.own === 1 ? 700 : 0) - (b.own === 1 ? 700 : 0) - a.x + b.x)
    const z = zs[Math.min(zs.length - 1, Math.floor(this.rand() ** 1.6 * zs.length))]
    if (d.cls === 'spg' || d.cls === 'mlrs') return [Math.min(HALF - 120, z.x + 620), z.z * 0.6 + j()]
    if (d.cls === 'sam') return [Math.min(HALF - 150, z.x + 210), z.z + j()]
    return [z.x + j() * 0.7, z.z + j() * 0.7]
  }
}
const d2r = () => 0.75
const s2 = (src, e) => src.side ?? 1 - e.side

/** 결과 요약과 별점 */
export function report(sim) {
  const s = sim.sides[0]
  const win = sim.over === 'win'
  const ratio = s.kills / Math.max(1, s.lost)
  const stars = !win ? 0 : 1 + (ratio >= 1.3 ? 1 : 0) + (ratio >= 2.2 || sim.t < sim.op.time * 0.6 ? 1 : 0)
  const best = Object.entries(s.used).sort((a, b) => b[1] - a[1])[0]
  return { win, stars, kills: s.kills, lost: s.lost, time: sim.t, best: best?.[0], classes: Object.keys(CLASSES).filter((c) => Object.keys(s.used).some((id) => UNITS[id].cls === c)).length }
}
