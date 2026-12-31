// 합동작전 시뮬레이션(화면과 무관, 고정 간격·씨앗 난수). side 0 = 아군(서), 1 = 대항군(동)
import { driveMove, driveFight } from './drive-sim.js'
import { UNITS, CLASSES, OPS, SCALES, BUILDS, BUILD_COST } from './data.js'
import { Terrain, HALF, SIZE, rng } from './terrain.js'
import { costGrid, route, nearest, beaches, flightTime, shotAt, BALLISTIC, INDIRECT, GUIDED } from './naval.js'

export const TICK = 1 / 15
const ROTOR = (d) => d.cls === 'heli' || d.cls === 'thel'
const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
const turnTo = (a, b, m) => { const d = wrap(b - a); return a + Math.max(-m, Math.min(m, d)) }

export class Sim {
  /** scale: 병력 규모(SCALES), lean: 휴대폰용 부대 상한, supply: 진영별 시작 보급을 직접 정할 때, bld: 진영별 시설 단계({camp,plant,depot,base} 0~3) */
  constructor({ op, deck, foeDeck, seed = 1, easy = false, arms = [{}, {}], scale = 'normal', lean = false, supply = null, bld = null, space = null }) {
    this.op = typeof op === 'string' ? { ...OPS[op], id: op } : { ...op }
    const K = this.K = SCALES[scale] ?? SCALES.normal
    this.scale = scale; this.lean = lean
    this.op.income *= K.income
    this.map = new Terrain(this.op.seed, this.op.zones, this.op.sea ?? null, this.op.relief)
    this.nav = {}
    this.beach = beaches(this.map)
    this.hqs = [null, null]
    this.rand = rng(seed * 7919 + this.op.seed)
    this.t = 0
    this.nextId = 1
    this.units = []
    this.shots = []
    this.events = []
    this.easy = easy
    /** 진영별 무장 편성(loadout.armed 결과). 없으면 기본 무장 */
    this.arms = arms
    this.sides = [
      { deck, points: supply?.[0] ?? this.op.start * K.start, score: 0, lost: 0, kills: 0, used: {}, cool: {} },
      { deck: foeDeck, points: supply?.[1] ?? (this.op.kind === 'strike' ? 20 : this.op.start * this.op.foe) * K.start, score: 0, lost: 0, kills: 0, used: {}, cool: {} },
    ]
    this.zones = this.map.zones.map((z) => ({ ...z, own: -1, prog: 0, contested: false }))
    this.over = null
    this.seen = [new Map(), new Map()]
    /** 정찰위성: 진영별 { opt, sar, ew } 위성 이름. ready: 다음에 부를 수 있는 때, pass: 지금 지나가는 위성, shot: 위성이 찍은 부대 → 보이는 끝 시각 */
    this.space = [0, 1].map((i) => ({ opt: null, sar: null, ew: null, ...space?.[i], ready: 25, pass: null, shot: new Map() })); this.awacs = [[], []]
    this.ai = { t: 0, plan: 0, wave: 0, build: 12 }
    /** 함께 부른 부대 묶음: 번호 → { id, side, cls, no } */
    this.grps = new Map(); this.blds = []
    this.setup()
    if (this.op.id !== 'first') this.raiseAll(bld)
    this.forts = [...this.hqs.filter(Boolean), ...this.blds]
    if (K.army) this.muster()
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
        u.hold = true; u.site = true; u.hp = u.max = u.max * 1.5 * this.K.guard
        this.sites.push(u.id)
        for (let n = 0; n < this.K.guard; n += 1) for (const k of [-1, 1]) { const g = this.spawn(1, this.pick(1, ['tank', 'ifv']), x - 70 - n * 32, z + k * (55 - n * 14), Math.PI); g.hold = true }
      }
      for (const z of this.zones) z.own = 1
    }
    if (op.id === 'first') { // 배우는 작전: 바로 움직일 수 있는 전차대와 장갑차대를 쥐여 준다
      const B = map.bases[0]
      for (const [c, n, dx] of [['tank', 3, 170], ['ifv', 2, 135]]) { const g = this.group(0, c); for (let i = 0; i < n; i += 1) this.spawn(0, this.pick(0, [c]), B.x + dx, B.z + (i - (n - 1) / 2) * 30, 0).grp = g.id }
    }
    if (op.kind === 'defend') {
      this.zones.forEach((z) => { z.own = 0; z.prog = 1 })
      this.hqs[0] = this.spawnHQ(0, 1500 * (this.K.army ? 1.6 : 1))
    }
    if (op.kind === 'war') {
      for (const s of [0, 1]) {
        this.hqs[s] = this.spawnHQ(s, 3200 * (this.K.army ? 1.5 : 1))
        const p = map.ports[s], dir = s ? Math.PI : 0, x = s ? -1 : 1
        if (this.K.army) continue // 큰 규모에서는 muster()가 부대를 묶어 세운다
        this.spawn(s, this.pick(s, ['dd']), p.x + x * 90, p.z - 40, dir)
        this.spawn(s, this.pick(s, ['lhd']), p.x + x * 10, p.z + 170, dir)
        this.spawn(s, this.pick(s, ['sam']), map.bases[s].x + x * 40, map.bases[s].z + 90, dir)
        this.spawn(s, this.pick(s, ['tank']), map.bases[s].x + x * 110, map.bases[s].z - 30, dir)
        this.spawn(s, this.pick(s, ['inf']), map.bases[s].x + x * 150, map.bases[s].z + 25, dir)
      }
    }
    if (op.kind === 'escort') {
      const B = map.bases[0], deck = this.sides[0].deck, has = (f, d) => deck.find((id) => f(UNITS[id])) ?? d, car = has((d) => d.vip, 'g90'), suv = has((d) => d.cls === 'guard' && !d.vip, 'suvkr'), sf = has((d) => d.cls === 'inf' && d.stealth < 0.6, 'sfkr')
      const way = this.zones.filter((z) => !z.sea).sort((a, b) => a.x - b.x); this.way = way.filter((z, i) => !i || z.x - way[i - 1].x > 60); this.wayAt = 0
      const v = this.spawn(0, car, B.x + 90, B.z, 0); v.vip = true; this.vip = v.id; this.vipFrom = Math.hypot(way.at(-1).x - v.x, way.at(-1).z - v.z)
      const g = this.group(0, 'guard'); for (const dx of [130, 50]) this.spawn(0, suv, B.x + dx, B.z, 0).grp = g.id
      const q = this.group(0, 'inf'); for (const dz of [-60, 60]) this.spawn(0, sf, B.x + 150, B.z + dz, 0).grp = q.id
      if (!this.K.army) this.spawn(0, this.pick(0, ['tank']), B.x + 175, B.z + 20, 0)
      this.zones.forEach((z) => { z.own = 1; z.prog = 1 })
      // 길목마다 숨어 있는 상대
      this.way.forEach((z, i) => { for (let n = 0; n < this.K.guard; n += 1) for (const [c, dx, dz] of [['inf', 20, -40], [i ? 'ifv' : 'inf', 60, 45], ...(i > 1 ? [['tank', 90, 0]] : [])]) { const [x, y] = this.freeSpot(z.x + dx + n * 26, z.z + dz + n * 30); const e = this.spawn(1, this.pick(1, [c]), x, y, Math.PI); e.guard = z.name } })
    }
    if (op.kind === 'landing') {
      const p = map.ports[0]
      for (const [c, dx, dz] of [['dd', 170, -190], ['dd', 170, 230], ['lhd', 40, 20], ['sub', 330, 40]]) this.spawn(0, this.pick(0, [c]), p.x + dx, p.z + dz, 0)
      this.zones.forEach((z) => { z.own = z.sea ? -1 : 1; z.prog = z.sea ? 0 : 1 })
      this.zones.filter((z) => !z.sea).forEach((z, i) => {
        for (const [c, dx, dz] of [['inf', -25, -10], ['tank', -60, 30], [i % 2 ? 'ifv' : 'tank', -50, -45], [i === 0 ? 'sam' : i === 1 ? 'spg' : 'ifv', 60, 10]]) for (let n = 0; n < this.K.guard; n += 1) { const [x, y] = this.freeSpot(z.x + dx + n * 24, z.z + dz + n * 30 * Math.sign(dz)); this.spawn(1, this.pick(1, [c]), x, y, Math.PI).guard = z.name }
      })
      const q = map.ports[1]; this.spawn(1, this.pick(1, ['dd']), q.x, q.z, 1.2)
    }
  }

  /** 한 병종을 한 묶음으로 세운다 */
  group(side, cls) {
    const S = this.sides[side], n = (S.nos ??= {})[cls] = (S.nos[cls] ?? 0) + 1
    const g = { id: this.nextId++, side, cls, no: n }
    this.grps.set(g.id, g)
    return g
  }

  /** 큰 규모의 처음 병력: 병종별로 줄을 맞춰 기지 앞에 선다. 양쪽이 같은 규칙을 쓴다 */
  muster() {
    const { op, map, K } = this, N = this.lean ? K.lean : K.cap
    for (const s of [0, 1]) {
      if (s && (op.kind === 'strike' || op.kind === 'defend' || op.kind === 'landing' || op.kind === 'escort')) continue
      const f = s ? -1 : 1, dir = s ? Math.PI : 0, B = map.bases[s], total = Math.round(N * K.army * (s && op.foe < 1 ? op.foe : 1) * (op.kind === 'strike' || op.kind === 'escort' ? 0.5 : 1))
      let land = total
      if (map.ports) {
        const P = map.ports[s], sea = Math.min(K.sea[this.lean ? 1 : 0] - 2, Math.max(4, Math.round(total * (B.sea ? 0.3 : 0.18)))), sub = sea > 5 ? 2 : 1, lhd = B.sea ? Math.max(2, Math.round(sea * 0.35)) : sea > 6 ? 2 : 1
        const list = [...Array(sea - sub - lhd).fill('dd'), ...Array(lhd).fill('lhd'), ...Array(sub).fill('sub')], G = {}
        if (sea >= 7 && this.sides[s].deck.some((id) => UNITS[id].cls === 'cv')) list[1] = 'cv' // 큰 함대에는 항공모함 한 척
        list.forEach((c, i) => { const r = Math.floor(i / 3), u = this.spawn(s, this.pick(s, [c]), P.x + f * (60 + r * 190), P.z + (i % 3 - 1) * 170 + r * 25, s && op.sea === 'west' ? 1.2 : dir); u.grp = (G[c === 'sub' ? c : 'dd'] ??= this.group(s, c === 'sub' ? c : 'dd')).id })
        land -= sea
      }
      if (B.sea) continue // 상륙전은 함대에서 출발하므로 땅 위 병력이 없다
      const mix = [['tank', 0.3], ['ifv', 0.16], ['inf', 0.22], ['sam', 0.12], ['spg', 0.13], ['mlrs', 0.07]].map(([c, k]) => [c, Math.max(1, Math.round(land * k))])
      const line = [235, 205, 265, 135, 295, 325, 355], per = 11
      let at = 0
      for (const [c, n] of mix) {
        const type = this.pick(s, [c]), alt = this.pick(s, [c]), size = c === 'tank' || c === 'inf' ? 8 : 6
        let g = null
        for (let i = 0; i < n; i += 1, at += 1) {
          if (i % size === 0) g = this.group(s, c)
          let x = B.x + f * line[Math.min(6, Math.floor(at / per))], z = B.z + (at % per - (per - 1) / 2) * 28
          if (map.wet(x, z)) [x, z] = [B.x + f * 60, B.z + (at % per - 5) * 20]
          this.spawn(s, i >= n / 2 ? alt : type, x, z, dir).grp = g.id
        }
      }
    }
  }

  // ---- 시설 ----
  /** 기지마다 훈련소·군수공장·보급창·군사기지를 세운다. 배치는 게임용으로 지어낸 것이다 */
  raiseAll(bld) {
    const at = { camp: [15, -142], plant: [15, 142], depot: [-168, -62], base: [-168, 66] }
    for (const side of [0, 1]) {
      const B = this.map.bases[side]
      if (B.sea) continue
      const f = side ? -1 : 1
      for (const [k, [dx, dz]] of Object.entries(at)) {
        const x = B.x + dx * f, z = B.z + dz, lv = Math.max(0, Math.min(3, bld?.[side]?.[k] ?? 1)), hp = this.bldHp(k, lv)
        this.blds.push({ id: this.nextId++, hq: true, bld: k, side, x, z, y: this.map.height(x, z), lv, hp: lv ? hp : 0, max: hp, alive: lv > 0, work: null })
      }
    }
  }
  bldHp(k, lv) { return Math.round(BUILDS[k].hp * (0.7 + 0.3 * Math.max(1, lv)) * (this.K.army ? 1.4 : 1)) }
  bld(side, k) { return this.blds.find((b) => b.side === side && b.bld === k) ?? null }
  /** 시설 단계. 시설이 없는 작전(첫 출동, 함대에서 출발하는 상륙전)은 1단계로 친다 */
  lv(side, k) { const b = this.bld(side, k); return b ? (b.alive ? b.lv : 0) : 1 }
  buildCost(b) { return Math.round(BUILD_COST[Math.min(2, b.lv)] * this.K.build) }
  canBuild(side, k) {
    const b = this.bld(side, k)
    if (!b) return 'none'
    if (b.work) return 'busy'
    if (b.alive && b.lv >= 3) return 'max'
    return this.sides[side].points < this.buildCost(b) ? 'points' : null
  }
  build(side, k) {
    if (this.canBuild(side, k)) return false
    const b = this.bld(side, k)
    this.sides[side].points -= this.buildCost(b)
    b.work = { t0: this.t, T: 14 + b.lv * 6 }
    this.events.push({ k: 'build', side, b: b.id, bld: k })
    return true
  }
  works() {
    for (const b of this.blds) {
      if (b.work && this.t - b.work.t0 >= b.work.T) { b.lv = Math.min(3, b.lv + 1); b.work = null; b.alive = true; b.hp = b.max = this.bldHp(b.bld, b.lv); this.events.push({ k: 'built', side: b.side, b: b.id, bld: b.bld, lv: b.lv }) } else if (b.alive && b.hp < b.max && this.t - (b.hit ?? -99) > 20) b.hp = Math.min(b.max, b.hp + b.max * 0.004)
    }
  }
  /** 병종을 만드는 시설 */
  maker(d) { return d.dom === 'land' ? (d.cls === 'inf' ? 'camp' : 'plant') : 'base' }
  /** 한 번에 부를 수 있는 수 */
  limit(side, type) { const d = UNITS[type], k = this.maker(d), q = BUILDS[k], l = this.lv(side, k); return d.cls === 'tbm' ? Math.max(1, l) : d.dom === 'sea' ? q.sea[l] : q.limit[l] }
  room(side) { return Math.round((this.lean ? this.K.lean : this.K.cap) * BUILDS.base.room[this.lv(side, 'base')]) }
  count(side, sea = false) { let n = 0; for (const u of this.units) if (u.alive && u.side === side && u.cls !== 'craft' && (!sea || u.sea)) n += 1; return n }

  get hq() { return this.hqs[0] }
  /** 부대나 사령부를 번호로 찾는다 */
  obj(id) { return this.byId?.get(id) ?? this.units.find((u) => u.id === id) ?? this.forts?.find((h) => h.id === id) ?? null }
  gridOf(u) { const k = u.sea && u.cls !== 'craft' ? 'sea' : u.d.swim ? 'amph' : 'land'; return this.nav[k] ??= costGrid(this.map, k) }
  path(u, x, z) { return route(this.gridOf(u), u.x, u.z, x, z, u.sea) }

  spawnHQ(side, hp = 1500) {
    const b = this.map.bases[side]
    const h = { id: this.nextId++, hq: true, side, x: b.x, z: b.z, y: this.map.height(b.x, b.z), hp, max: hp, alive: true }
    return h
  }

  freeSpot(x, z) {
    let best = [x, z], s = 9
    for (let i = 0; i < 24; i += 1) { const a = i * 2.4, r = i * 9; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; const q = this.map.slope(px, pz) + this.map.forest(px, pz) * 0.5; if (q < s) { s = q; best = [px, pz] } }
    return best
  }

  pick(side, classes) {
    const ids = this.sides[side].deck.filter((id) => classes.includes(UNITS[id].cls) && (this.map.sea || !UNITS[id].sonar))
    return ids.length ? ids[Math.floor(this.rand() * ids.length)] : { tank: 't90m', ifv: 'bradley', sam: 'pantsir', spg: 'k9', mlrs: 'himars', dd: side ? 'gorshkov' : 'burke', lhd: side ? 'gren' : 'wasp', sub: side ? 'kilo' : 't212', fighter: 'su35', strike: 'f16', heli: 'ka52', uav: 'mq9', inf: side ? 'infru' : 'infkr' }[classes[0]]
  }

  spawn(side, type, x, z, h) {
    const d = this.arms[side][type] ?? UNITS[type]
    const u = {
      id: this.nextId++, side, type, d, cls: d.cls, air: d.dom === 'air', jet: d.dom === 'air' && !ROTOR(d), heli: ROTOR(d), sea: d.dom === 'sea', sub: d.cls === 'sub',
      x, z, y: 0, h: h ?? (side ? Math.PI : 0), hp: d.hp, max: d.hp, v: 0, tur: 0, elev: 0, roll: 0, pitch: 0,
      path: [], order: null, target: null, forced: false, hold: false, alive: true, moving: false,
      w: d.weapons.map((q) => ({ q, ammo: q.ammo, cd: this.rand() * 1.5, burst: 0, gap: 0 })), waves: d.waves ?? 0, launch: 6, fuel: d.dom === 'air' ? (d.fuel ?? (ROTOR(d) ? 240 : 110)) * (this.blds?.length ? BUILDS.depot.fuel[this.lv(side, 'depot')] : 1) : Infinity,
      fired: 0, hit: 0, kills: 0, vis: side === 0, flare: 3, deploy: 0, exit: false, far: d.weapons.reduce((a, q) => Math.max(a, q.range), 0),
    }
    u.full = u.fuel
    if (u.sea && u.cls !== 'craft') [u.x, u.z] = nearest(this.gridOf(u), x, z)
    u.y = this.level(u) + (u.air ? d.alt : 0)
    this.units.push(u)
    return u
  }

  /** 부대가 놓이는 높이: 함정은 수면, 잠수함은 물속, 수륙양용은 물에 반쯤 잠긴다 */
  level(u) {
    if (u.sub) return -(u.d.len * 0.028 + 4.2)
    if (u.sea && u.cls !== 'craft') return 0
    const h = this.map.height(u.x, u.z)
    return this.map.sea && h < 0 && !u.air ? Math.max(h, u.cls === 'craft' ? 0.2 : -1.9) : u.air ? Math.max(h, 0) : h
  }

  // ---- 명령 ----
  canCall(side, type) {
    const s = this.sides[side], d = UNITS[type]
    if (s.points < d.cost) return 'points'
    if ((s.cool[type] ?? 0) > this.t) return 'cool'
    if (d.dom === 'sea' && !this.map.sea) return 'sea'
    if (this.count(side) >= this.room(side)) return 'cap'
    if (d.dom === 'sea' && this.count(side, true) >= this.K.sea[this.lean ? 1 : 0]) return 'cap'
    return null
  }

  /** 부대를 n개까지 한꺼번에 부른다(시설 단계, 보급, 상한 안에서). 함께 부른 부대는 한 묶음이 된다 */
  call(side, type, x, z, n = 1) {
    if (this.canCall(side, type)) return null
    const s = this.sides[side], d = UNITS[type]
    n = Math.max(1, Math.min(n, this.limit(side, type), Math.floor(s.points / d.cost), this.room(side) - this.count(side), d.dom === 'sea' ? this.K.sea[this.lean ? 1 : 0] - this.count(side, true) : 99))
    const wait = (d.dom === 'air' ? 22 : d.dom === 'sea' ? 30 : d.cls === 'tbm' ? 40 : 7) * (this.K.army || this.blds.length ? this.K.cool * BUILDS[this.maker(d)].pace[this.lv(side, this.maker(d))] : 1) * (1 + (n - 1) * 0.12)
    s.cool[type] = this.t + wait; (s.wait ??= {})[type] = wait
    s.used[type] = (s.used[type] ?? 0) + n
    s.points -= d.cost * n
    const g = n > 1 ? this.group(side, d.cls) : null, b = this.map.bases[side], a = x === undefined ? 0 : Math.atan2(z - b.z, x - b.x), gap = d.dom === 'sea' ? 150 : d.dom === 'air' ? 60 : 28
    let first = null
    for (let i = 0; i < n; i += 1) {
      const c = i % 5 - (Math.min(5, n - Math.floor(i / 5) * 5) - 1) / 2, r = Math.floor(i / 5) * 30
      const u = this.bring(side, type, x === undefined ? x : x - Math.sin(a) * c * gap - Math.cos(a) * r, x === undefined ? z : z + Math.cos(a) * c * gap - Math.sin(a) * r)
      if (g) u.grp = g.id
      first ??= u
    }
    return first
  }

  /** 부대 하나를 출발지에 세우고 보낸다 */
  bring(side, type, x, z) {
    const s = this.sides[side], d = UNITS[type]
    const b = this.map.bases[side]
    const n = s.count = (s.count ?? 0) + 1
    if (d.dom === 'sea') {
      const p = this.map.ports[side], k = (n * 5) % 7 - 3
      const u = this.spawn(side, type, p.x + (side ? 60 : -60), p.z + k * 75, side && this.op.sea === 'west' ? 1.2 : side ? Math.PI : 0)
      if (x !== undefined) this.orderMove(u, x, z, true)
      this.events.push({ k: 'call', u: u.id, side })
      return u
    }
    if (d.dom === 'land' && b.sea) {
      // 함대에서 출발하는 상륙전: 수륙양용은 스스로 헤엄치고, 나머지는 상륙정이 실어 나른다
      const p = this.map.ports[side], dz = ((n * 53) % 300) - 150
      const u = d.swim ? this.spawn(side, type, p.x + 150, p.z + dz, 0) : this.boat(side, type, p.x + 60, p.z + dz, 0)
      this.orderMove(u, x ?? 0, z ?? 0, true)
      this.events.push({ k: 'call', u: u.id, side })
      return u
    }
    const u = d.dom === 'air' && !ROTOR(d)
      ? this.spawn(side, type, (side ? 1 : -1) * (HALF + 900), Math.max(-900, Math.min(900, z ?? 0)) * 0.6, side ? Math.PI : 0)
      : this.spawn(side, type, b.x + (side ? 60 : -60) + ((n * 37) % 90) * (side ? 1 : -1) * 0.8, b.z + ((n * 53) % 220) - 110)
    if (d.lift) u.load = this.squads(side, d.lift)
    if (x !== undefined) this.orderMove(u, x, z, true)
    this.events.push({ k: 'call', u: u.id, side })
    return u
  }

  /** 수송헬기에 태울 분대들. 상륙전이면 해병대를 먼저 태운다 */
  squads(side, n) {
    const own = this.sides[side].deck.filter((id) => UNITS[id].cls === 'inf').sort((a, b) => (this.op.sea ? b.startsWith('mar') - a.startsWith('mar') : 0))
    return Array.from({ length: n }, (_, i) => own[i % own.length] ?? this.pick(side, ['inf']))
  }

  /** 헬기가 내려앉을 만한 마른 평지 */
  pad(x, z) {
    let best = [x, z], s = 1e9
    for (let i = 0; i < 40; i += 1) { const a = i * 2.4, r = i * 9, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, q = this.map.slope(px, pz) * 2 + this.map.forest(px, pz) + (this.map.wet(px, pz) ? 50 : 0) + r * 0.002; if (q < s) { s = q; best = [px, pz] } }
    return best
  }

  /** 상륙정: 부대 하나를 싣고 목표에서 가장 가까운 해변으로 간다 */
  boat(side, type, x, z, h, home = null) {
    const u = this.spawn(side, 'lcac', x, z, h)
    u.cargo = type; u.home = null; u.ship = home
    return u
  }

  /** 상륙할 해변 고르기 */
  shore(x, z, from) {
    let b = null, s = 1e9
    for (const q of this.beach) { const v = Math.hypot(q.x - x, q.z - z) + Math.hypot(q.x - from.x, q.z - from.z) * 0.35; if (v < s) { s = v; b = q } }
    return b
  }

  orderMove(u, x, z, attack = false) {
    if (u.back) return
    if (u.exit) return
    x = Math.max(-HALF + 30, Math.min(HALF - 30, x)); z = Math.max(-HALF + 30, Math.min(HALF - 30, z))
    u.order = { k: attack ? 'attack' : 'move', x, z }
    u.target = null; u.forced = false
    if (u.cargo) {
      const b = this.shore(x, z, u)
      if (!b) { this.leave(u); return }
      u.drop = { x, z }; u.order = { k: 'move', x: b.x, z: b.z }; u.path = this.path(u, b.x + b.sx * 40, b.z + b.sz * 40); u.path.push([b.x, b.z]); return
    }
    if (u.sea) { u.land = this.map.height(x, z) > 0 ? { x, z } : null; const g = nearest(this.gridOf(u), x, z); u.order.x = g[0]; u.order.z = g[1] }
    if (u.load?.length) { [x, z] = this.pad(x, z); u.order = { k: 'move', x, z }; u.lz = { x, z } }
    u.path = u.air ? [[x, z]] : this.path(u, x, z)
  }

  orderAttack(u, t) { if (u.exit) return; if (!u.w.length) return this.orderMove(u, t.x, t.z); u.target = t.id; u.forced = true; u.order = { k: 'target', x: t.x, z: t.z }; u.path = [] }
  orderStop(u) { u.path = []; u.order = null; u.target = null; u.forced = false }
  orderReturn(u) { if (u.air) { u.exit = true; u.target = null } }

  // ---- 진행 ----
  step() {
    const dt = TICK
    this.t += dt
    this.byId = new Map(this.units.map((u) => [u.id, u]))
    if (Math.round(this.t / dt) % 5 === 0) this.detect()
    for (const u of this.units) if (u.alive) this.move(u, dt)
    for (const u of this.units) if (u.alive) this.fight(u, dt)
    if (Math.round(this.t / dt) % 4 === 0) this.defend()
    this.flyShots(dt)
    this.zonesStep(dt)
    if (this.vip && Math.round(this.t / dt) % 15 === 0) this.convoy()
    if (Math.round(this.t / dt) % 15 === 0) { this.works(); this.think(); this.economy() }
    this.units = this.units.filter((u) => u.alive || this.t - u.dead < 0.2)
    this.judge()
  }

  /** 정찰위성 부르기. kind: 'opt' 광학(숲은 못 봄) | 'sar' 레이더(숲도 봄). 못 부르면 이유를 돌려준다 */
  satCost(kind) { return Math.round((kind === 'sar' ? 8 : 5) * Math.max(1, this.K.income * 0.8)) }
  canSat(side, kind) { const q = this.space[side]; return !q[kind] ? 'none' : q.pass || this.t < q.ready ? 'wait' : this.sides[side].points < this.satCost(kind) ? 'points' : null }
  callSat(side, kind) {
    if (this.over || this.canSat(side, kind)) return false
    const q = this.space[side]
    this.sides[side].points -= this.satCost(kind); q.pass = { kind, id: q[kind], t0: this.t + 5, T: 9, x: -HALF - 200 }; q.ready = this.t + 5 + 9 + 75; q.n = 0
    this.events.push({ k: 'sat', side, kind, id: q[kind] }); return true
  }
  /** 위성이 지나가며 띠 모양으로 땅을 찍는다 */
  orbit() {
    for (const side of [0, 1]) {
      const q = this.space[side], p = q.pass; if (!p || this.t < p.t0) continue
      const k = (this.t - p.t0) / p.T; p.x = -HALF - 200 + k * (SIZE + 400)
      for (const e of this.units) if (e.alive && e.side !== side && !e.air && !e.sub && Math.abs(e.x - p.x) < 230 && !(p.kind === 'opt' && !e.sea && this.map.forest(e.x, e.z) > 0.45)) { if (!q.shot.has(e.id) || q.shot.get(e.id) < this.t) q.n += 1; q.shot.set(e.id, this.t + (p.kind === 'sar' ? 20 : 16)) }
      if (k >= 1) { q.pass = null; this.events.push({ k: 'satdone', side, n: q.n, id: p.id }) }
    }
  }

  detect() {
    this.orbit(); this.support()
    this.awacs = [0, 1].map((s) => this.units.filter((u) => u.alive && !u.exit && u.side === s && u.d.aew))
    // 누가 누구를 보는가: 거리 × 은밀성, 지형 가림, 숲
    for (const side of [0, 1]) {
      const eyes = this.units.filter((u) => u.alive && u.side === side)
      for (const e of this.units) {
        if (!e.alive || e.side === side) continue
        let see = false
        const wood = e.air ? 1 : 1 - 0.5 * this.map.forest(e.x, e.z), emits = !e.air && !e.sub && (e.cls === 'sam' || e.cls === 'dd' || e.cls === 'cv') // 레이더를 켜고 있는 부대
        const loud = this.t - e.fired < 4 ? 1.7 : 1
        for (const s of eyes) {
          const d = D2(s, e), cover = s.d.sar ? 1 : wood
          if (emits && s.d.elint && d < s.d.elint) { see = true; break }
          if (e.sub) { // 잠수함은 소나로만 찾는다. 쏘거나 빨리 움직이면 더 멀리서 들린다
            if (d < (s.d.sonar ?? 0) * e.d.quiet * (this.t - e.fired < 6 ? 2.3 : 1) * (e.moving ? 1.15 : 0.85)) { see = true; break }
            continue
          }
          if (s.sub && !e.sea) continue
          if (e.sea && e.cls !== 'craft') { // 배는 크고 바다는 트여 있다
            const r = Math.max(s.d.view * 1.35, (s.d.radar ?? 0) * 0.62, s.d.sonar ?? 0) * (e.d.stealth ?? 1) * loud ** 0.4
            if (d < r && (s.sea || this.map.clear(s.x, s.y + (s.air ? 0 : 5), s.z, e.x, 18, e.z))) { see = true; break }
            continue
          }
          let r = e.air ? Math.max((s.d.radar ?? 0) * (e.d.stealth ?? 1), s.d.view * 0.75) : (s.d.scout && s.deploy > 6 ? s.d.scout : 1) * s.d.view * cover * loud * (e.moving ? 1.1 : 0.9)
          if (e.air && e.jet === false) r = Math.min(r, s.d.view * 1.15)
          if (e.cls === 'spg' || e.cls === 'mlrs') r *= loud > 1 ? 1.35 : 1
          if (d > r) continue
          if (!e.jet && !this.map.clear(s.x, s.y + (s.air ? 0 : 5), s.z, e.x, e.y + 4, e.z)) continue
          see = true
          break
        }
        // 기지 관측
        const b = this.map.bases[side]
        if (!b.sea && !e.sub && Math.hypot(e.x - b.x, e.z - b.z) < 330) see = true
        if (see) this.seen[side].set(e.id, this.t)
      }
    }
    for (const u of this.units) u.vis = u.side === 0 || this.visible(0, u)
  }

  visible(side, u) { return u.side === side || (this.seen[side].get(u.id) ?? -99) > this.t - 2.2 || (this.space[side].shot.get(u.id) ?? -1) > this.t }

  move(u, dt) {
    const m = this.map, d = u.d
    if (u.jet) return this.fly(u, dt)
    if (u.sea) return this.sail(u, dt)
    let goal = u.path[0]
    const tgt = u.target ? this.obj(u.target) : null
    if (u.forced && tgt?.alive && (tgt.hq || this.visible(u.side, tgt))) {
      const best = this.bestWeapon(u, tgt)
      const dd = D2(u, tgt)
      const r = best ? best.q.range * 0.86 : 0
      const los = best && (INDIRECT.has(best.q.kind) || this.los(u, tgt))
      if (dd > r || !los) { if (!u.path.length || this.t > (u.repath ?? 0)) { u.path = u.air ? [[tgt.x, tgt.z]] : this.path(u, tgt.x, tgt.z); u.repath = this.t + 3 } goal = u.path[0] } else { goal = null; u.path = [] }
    } else if (u.order?.k === 'attack' && tgt && u.cls !== 'sam') {
      // 공격 이동: 쏠 수 있으면 멈춰서 싸운다
      const best = this.bestWeapon(u, tgt)
      if (best && (best.q.kind !== 'gun' || u.cls === 'inf') && D2(u, tgt) < best.q.range * 0.92 && (INDIRECT.has(best.q.kind) || this.los(u, tgt))) goal = null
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
      if (o === u || !o.alive || o.air !== u.air || o.jet || o.sea !== u.sea) continue
      const dx = u.x - o.x; if (dx > 34 || dx < -34) continue
      const dz = u.z - o.z, q = dx * dx + dz * dz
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
      const turn = wrap(u.h - h0) / dt, low = u.lz && !u.exit && Math.hypot(u.lz.x - u.x, u.lz.z - u.z) < 60
      if (low) this.unload(u, dt)
      const mv = want > 2 ? dir : u.h
      u.x += (Math.cos(mv) * u.v * (Math.abs(wrap(dir - u.h)) > 1.2 ? 0.5 : 1) + px * 14) * dt; u.z += (Math.sin(mv) * u.v * (Math.abs(wrap(dir - u.h)) > 1.2 ? 0.5 : 1) + pz * 14) * dt
      let gy = m.surf(u.x, u.z); const lx = u.x + Math.cos(mv) * 60, lz = u.z + Math.sin(mv) * 60; gy = Math.max(gy, m.surf(lx, lz))
      u.y += Math.max(-9 * dt, Math.min(14 * dt, (low ? m.surf(u.x, u.z) + d.sit : gy + d.alt) - u.y))
      u.pitch += (-u.v / d.speed * 0.2 - u.pitch) * dt * 2; u.roll += (turn * 0.28 - u.roll) * dt * 3
      u.moving = u.v > 2
      return
    }
    if (u.man) { driveMove(this, u, dt, [px, pz]); return this.rest(u, dt) }
    const near = Math.abs(wrap(dir - u.h))
    if (want > 0) u.h = turnTo(u.h, dir, (0.9 + 0.5 * (1 - u.v / d.speed)) * dt)
    const sl = m.slope(u.x, u.z)
    const terr = (1 + 0.3 * m.roadAt(u.x, u.z)) * (1 - 0.42 * m.forest(u.x, u.z)) * Math.max(0.35, 1 - Math.max(0, sl - 0.12) * 1.5)
    want *= terr * (near > 0.7 ? 0.15 : 1)
    if (u.reversing) want = 0
    const wet = m.wet(u.x, u.z)
    if (wet) { if (!u.d.swim) { const g = this.beach.length ? this.shore(u.x, u.z, u) : null; if (g) { u.x += (g.x - u.x) * 0.04; u.z += (g.z - u.z) * 0.04 } } else want = Math.min(want, u.d.swim) }
    u.swim = wet
    u.v += Math.max(-9 * dt, Math.min(4.2 * dt, want - u.v))
    u.x += (Math.cos(u.h) * u.v + px * 7) * dt; u.z += (Math.sin(u.h) * u.v + pz * 7) * dt
    u.y = this.level(u)
    u.moving = u.v > 0.8
    u.deploy = u.moving ? 0 : u.deploy + dt
    this.rest(u, dt)
  }

  /** 사령부·점령 거점 근처에 멈추면 탄약과 내구를 채운다 */
  rest(u, dt) {
    const m = this.map
    if (!u.moving && this.t - u.hit > 8) {
      const b = m.bases[u.side]
      if (Math.hypot(u.x - b.x, u.z - b.z) < 210 || this.zones.some((z) => z.own === u.side && D2(u, z) < z.r)) {
        const k = BUILDS.depot.fill[this.lv(u.side, 'depot')]
        u.hp = Math.min(u.max, u.hp + u.max * 0.012 * dt * k)
        this.rearm(u, dt, 0.02 * k)
      }
    }
  }

  rearm(u, dt, k = 0.02) { for (const q of u.w) if (q.ammo < q.q.ammo) { q.fill = (q.fill ?? 0) + q.q.ammo * k * dt; if (q.fill >= 1) { q.ammo = Math.min(q.q.ammo, q.ammo + Math.floor(q.fill)); q.fill %= 1 } } }

  /** 땅에 닿으면 분대를 차례로 내려놓고 돌아간다 */
  unload(u, dt) {
    if (u.y > this.map.surf(u.x, u.z) + u.d.sit + 0.8 || u.v > 4) return
    u.ramp = (u.ramp ?? 0.8) - dt
    if (u.ramp > 0) return
    const type = u.load.shift()
    if (!type) { u.lz = null; u.exit = true; u.target = null; return }
    u.ramp = 1.5
    const a = u.h + (u.load.length % 2 ? 1.9 : -1.9), c = this.spawn(u.side, type, u.x + Math.cos(a) * 11, u.z + Math.sin(a) * 11, a)
    const zn = this.zones.filter((q) => !q.sea).sort((p, q) => D2(p, u) - D2(q, u))[0], g = zn && D2(zn, u) < 260 ? zn : { x: u.x + Math.cos(u.h) * 25, z: u.z + Math.sin(u.h) * 25 }
    c.landed = true
    this.orderMove(c, g.x + (this.rand() - 0.5) * 30, g.z + (this.rand() - 0.5) * 30, true)
    this.events.push({ k: 'drop', u: c.id, by: u.id, side: u.side })
  }

  /** 함정·잠수함·상륙정의 항해. 관성이 크고 천천히 돈다 */
  sail(u, dt) {
    const m = this.map, d = u.d, craft = u.cls === 'craft'
    const tgt = u.target ? this.obj(u.target) : null
    let goal = u.path[0]
    if (!craft && tgt?.alive && (u.forced || u.order?.k === 'attack') && (tgt.hq || this.visible(u.side, tgt))) {
      const best = this.bestWeapon(u, tgt), dd = D2(u, tgt), r = best ? best.q.range * (u.sub ? 0.8 : 0.9) : 0
      const ok = best && dd < r && (INDIRECT.has(best.q.kind) || this.los(u, tgt))
      if (ok && (u.forced || u.cls !== 'lhd')) goal = null
      else if (u.forced && (!u.path.length || this.t > (u.repath ?? 0))) { u.path = this.path(u, tgt.x, tgt.z); u.repath = this.t + 5; goal = u.path[0] }
    }
    let want = 0, dir = u.h
    if (goal) {
      const dx = goal[0] - u.x, dz = goal[1] - u.z, dist = Math.hypot(dx, dz), last = u.path.length === 1
      if (dist < (craft ? (last ? 9 : 34) : last ? 42 : 75)) {
        u.path.shift()
        if (!u.path.length) { if (u.order?.k !== 'target') u.order = null; if (craft) return this.ashore(u) }
      } else { dir = Math.atan2(dz, dx); want = d.speed * (last && !craft ? Math.min(1, dist / 130 + 0.12) : 1) }
    }
    if (u.man) { want = d.speed * (u.man.f > 0 ? u.man.f : u.man.f * 0.3); dir = u.h + u.man.s * 0.6; goal = null; u.path = []; u.order = null }
    const off = Math.abs(wrap(dir - u.h))
    if (off > 0.6 && !craft) want *= 0.55
    let px = 0, pz = 0
    for (const o of this.units) {
      if (o === u || !o.alive || !o.sea || (craft !== (o.cls === 'craft')) || o.sub !== u.sub) continue
      const dx = u.x - o.x, dz = u.z - o.z, q = dx * dx + dz * dz, R = craft ? 34 : (d.len + o.d.len) * 0.42
      if (q < R * R && q > 0.01) { const l = Math.sqrt(q); px += dx / l * (R - l) / R; pz += dz / l * (R - l) / R }
    }
    const h0 = u.h
    u.h = turnTo(u.h, dir, d.turn * dt * (craft ? 1 : 0.35 + 0.65 * Math.min(1, u.v / d.speed * 1.6)))
    u.v += Math.max(-(craft ? 9 : 1.6) * dt, Math.min((craft ? 5 : 1.5) * dt, want - u.v))
    if (goal && !craft && off > 0.5) u.v = Math.max(u.v, 2.2)
    const nx = u.x + (Math.cos(u.h) * u.v + px * 9) * dt, nz = u.z + (Math.sin(u.h) * u.v + pz * 9) * dt
    const bow = craft ? 0 : d.len * 0.4
    if (craft || m.height(nx + Math.cos(u.h) * bow, nz + Math.sin(u.h) * bow) < -2.6 || m.height(nx, nz) < m.height(u.x, u.z) - 0.001) { u.x = Math.max(-HALF - 60, Math.min(HALF + 60, nx)); u.z = Math.max(-HALF - 60, Math.min(HALF + 60, nz)) } else { u.v *= 0.9; u.x -= Math.cos(u.h) * 1.2 * dt; u.z -= Math.sin(u.h) * 1.2 * dt }
    u.roll += (wrap(u.h - h0) / dt * (craft ? 0.25 : 0.32) - u.roll) * Math.min(1, dt * 1.4)
    u.y = this.level(u)
    u.moving = u.v > 0.8
    u.deploy = 9
    // 자기 항구 앞에서 수리와 탄약 보급
    const p = m.ports?.[u.side]
    if (p && !craft) { const near = Math.hypot(u.x - p.x, u.z - p.z) < 330; if (this.t - u.hit > 8) u.hp = Math.min(u.max, u.hp + u.max * (near ? 0.01 : 0.0012) * dt); this.rearm(u, dt, near ? 0.02 : 0.0022) }
    if (u.cls === 'lhd') this.waves(u, dt)
    if (d.frog && u.waves > 0 && u.land && u.v < 1.2) this.frogs(u)
    if (u.cls === 'cv') this.wing(u, dt)
  }

  /** 항공모함: 갑판에서 함재기를 차례로 띄운다. 돌아온 비행기는 갑판에서 다시 준비한다 */
  wing(u, dt) {
    const d = u.d
    if (u.waves < d.waves) { u.refill = (u.refill ?? 0) + dt; if (u.refill > 60) { u.refill = 0; u.waves += 1 } }
    u.launch -= dt
    if (u.waves <= 0 || u.launch > 0 || this.t < 12 || this.count(u.side) >= this.room(u.side)) return
    u.launch = 13
    if (this.units.filter((q) => q.alive && q.ship === u.id).length >= Math.ceil(d.waves / 2)) return
    const type = d.wing[(u.sent = (u.sent ?? -1) + 1) % d.wing.length], c = this.spawn(u.side, type, u.x + Math.cos(u.h) * d.len * 0.46, u.z + Math.sin(u.h) * d.len * 0.46, u.h)
    c.y = 26; c.v = c.d.speed * 0.6; c.ship = u.id; u.waves -= 1
    const g = this.zones.filter((z) => z.own !== u.side).sort((a, b) => D2(a, u) - D2(b, u))[0] ?? { x: 0, z: 0 }
    const k = Math.min(0.35, 450 / Math.max(1, Math.hypot(g.x - u.x, g.z - u.z))) // 처음에는 함대 가까이서 돈다
    c.order = { k: 'move', x: u.x + (g.x - u.x) * k, z: u.z + (g.z - u.z) * k }
    this.events.push({ k: 'sortie', u: c.id, ship: u.id, side: u.side, first: u.sent === 0 })
  }

  /** 1초에 한 번: 급유기는 연료를, 수송기는 탄약을 나눠 준다 */
  support() {
    if (this.t < (this.supT ?? 0)) return
    this.supT = this.t + 1; this.jams = [[], []]
    for (const a of this.units) {
      if (!a.alive || a.exit || !a.air) continue
      if (a.d.jam) this.jams[a.side].push(a)
      if (a.d.tanker) for (const q of this.units) if (q.jet && q.alive && !q.exit && q.side === a.side && q !== a && !q.d.tanker && D2(q, a) < a.d.tanker) q.fuel = Math.min(q.full, q.fuel + 2.4)
      if (a.d.supply) for (const q of this.units) if (q.alive && !q.air && !q.sea && q.side === a.side && D2(q, a) < a.d.supply) this.rearm(q, 1, 0.012)
    }
  }

  /** 상륙함: 해변 가까이 멈추면 상륙정을 내보낸다 */
  waves(u, dt) {
    const d = u.d
    if (u.waves < d.waves) { u.refill = (u.refill ?? 0) + dt; if (u.refill > 55) { u.refill = 0; u.waves += 1 } }
    u.launch -= dt
    if (u.waves <= 0 || u.launch > 0 || u.v > 4) return
    let g = u.land
    if (!g) { let s = 1e9; for (const z of this.zones) if (!z.sea && z.own !== u.side) { const q = D2(u, z); if (q < s) { s = q; g = z } } if (s > 1150) return }
    if (!g) return
    const b = this.shore(g.x, g.z, u)
    if (!b || D2(u, b) > 820) { u.far = true; return }
    u.far = false
    u.waves -= 1; u.launch = 17
    const own = this.sides[u.side].deck.filter((id) => ['tank', 'ifv', 'inf'].includes(UNITS[id].cls)), list = [d.cargo[0], d.cargo[1]]
    list.forEach((id, i) => {
      const type = own.includes(id) || !own.length ? id : own[Math.floor(this.rand() * own.length)], a = u.h + Math.PI + (i ? 0.45 : -0.45)
      const c = UNITS[type].swim ? this.spawn(u.side, type, u.x + Math.cos(a) * d.len * 0.6, u.z + Math.sin(a) * d.len * 0.6, a) : this.boat(u.side, type, u.x + Math.cos(a) * d.len * 0.6, u.z + Math.sin(a) * d.len * 0.6, a, u.id)
      this.orderMove(c, g.x, g.z, true)
    })
    this.events.push({ k: 'wave', u: u.id, side: u.side })
  }

  /** 상륙정이 해변에 닿았다 */
  ashore(u) {
    if (u.back) return this.leave(u)
    if (!u.cargo) return
    const c = this.spawn(u.side, u.cargo, u.x + Math.cos(u.h) * 16, u.z + Math.sin(u.h) * 16, u.h)
    c.landed = true
    this.orderMove(c, u.drop.x, u.drop.z, true)
    this.events.push({ k: 'land-unit', u: c.id, side: u.side })
    c.grp = u.grp; u.cargo = null; u.v = 0
    const s = u.ship && this.obj(u.ship), p = s?.alive ? s : this.map.ports[u.side]
    u.path = this.path(u, p.x, p.z); u.back = true
  }

  fly(u, dt) {
    const m = this.map, d = u.d
    u.fuel -= dt
    const dry = u.w.length > 0 && u.w.every((q) => q.ammo <= 0)
    if ((u.fuel < 0 || dry) && !u.exit) { u.exit = true; u.target = null; if (u.side === 0) this.events.push({ k: 'rtb', u: u.id }) }
    const tgt = u.target ? this.obj(u.target) : null
    let gx, gz, alt = d.alt
    const deck = u.exit && u.ship ? this.obj(u.ship) : null
    if (deck?.alive) { gx = deck.x; gz = deck.z; alt = Math.max(40, Math.min(d.alt, D2(u, deck) * 0.22)); if (D2(u, deck) < 95) { deck.waves = Math.min(deck.d.waves, deck.waves + 1); return this.leave(u) } } else if (u.exit) { gx = (u.side ? 1 : -1) * (HALF + 1100); gz = u.z * 0.8; if (Math.abs(u.x) > HALF + 850) return this.leave(u) } else if (tgt?.alive) {
      if (tgt.air) { gx = tgt.x + Math.cos(tgt.h) * tgt.v * 1.2; gz = tgt.z + Math.sin(tgt.h) * tgt.v * 1.2; alt = tgt.jet ? tgt.y - m.surf(u.x, u.z) : d.alt * 0.8 } else {
        // 지나친 뒤에는 멀리 돌아 다시 들어온다
        const dd = D2(u, tgt)
        if (u.pass) { gx = u.pass[0]; gz = u.pass[1]; if (Math.hypot(gx - u.x, gz - u.z) < 160 || this.t > u.passT) u.pass = null } else {
          gx = tgt.x; gz = tgt.z
          const off = Math.abs(wrap(Math.atan2(gz - u.z, gx - u.x) - u.h))
          if (dd < 260 && off > 0.9) { const a = u.h + (u.id % 2 ? 0.35 : -0.35); u.pass = [u.x + Math.cos(a) * 520, u.z + Math.sin(a) * 520]; u.passT = this.t + 6 }
          if (u.w[0]?.q.strafe && u.w[0].ammo > 0 && dd < 650) alt = Math.max(42, d.alt * Math.min(1, dd / 560))
        }
      }
    } else {
      // 지시한 지점 둘레를 선회
      const o = u.order ?? { x: 0, z: 0 }
      const R = d.cls === 'uav' ? Math.max(190, d.speed / d.turn * 1.2) : d.cls === 'recon' || d.cls === 'support' ? Math.max(330, d.speed / d.turn * 1.2) : 330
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
    const gy = Math.max(m.surf(u.x, u.z), m.surf(ax, az))
    const vy = Math.max(-42, Math.min(46, (gy + Math.max(34, alt) - u.y) * 0.7))
    u.vy = (u.vy ?? 0) + (vy - (u.vy ?? 0)) * Math.min(1, dt * 1.6)
    u.y += u.vy * dt
    u.pitch = Math.atan2(u.vy, u.v)
    u.moving = true
  }

  leave(u) {
    // 귀환: 남은 상태에 따라 비용 일부를 돌려받는다
    u.alive = false; u.dead = this.t; u.home = true
    if (u.cls === 'craft') return
    if (u.ship) return // 함재기는 보급을 쓰지 않았으니 돌려받지도 않는다
    this.sides[u.side].points += u.d.cost * 0.55 * (u.hp / u.max)
    this.events.push({ k: 'home', u: u.id, side: u.side })
  }

  los(u, t) { return u.jet || t.jet || this.map.clear(u.x, u.y + (u.air ? 0 : 5), u.z, t.x, t.y + (t.sea ? 12 : 4), t.z) }
  canHit(q, t) { return (t.air ? q.t.includes('A') : t.sub ? q.t.includes('U') : t.sea ? q.t.includes('S') || (q.t.includes('G') && ['shell', 'gun', 'atgm', 'agm', 'bomb'].includes(q.kind)) : q.t.includes('G')) && (!q.radarOnly || t.cls === 'sam') }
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
      if (t.sea) f = u.air ? a[2] : a[1]
      else if (BALLISTIC.has(q.kind) || u.air) f = a[2] // 윗면
      else { const ang = Math.abs(wrap(Math.atan2(u.z - t.z, u.x - t.x) - t.h)); f = ang < 0.95 ? a[0] : ang < 2.2 ? a[1] : a[2] }
    }
    // 흩어져 엎드린 사람에게는 철갑탄·대전차미사일이 덜 듣고 파편과 기관총이 무섭다
    const soft = t.cls === 'inf' ? (q.kind === 'gun' ? 0.85 : q.splash > 9 ? 0.75 : 0.3) * (t.moving ? 1 : 0.62) * (1 - 0.35 * this.map.forest(t.x, t.z)) : 1
    const k = Math.min(1.35, (q.ap / f) ** 1.7) * soft
    return q.dmg * (k < 0.03 ? 0.01 : k) * (avg ? 1 : 0.85 + this.rand() * 0.3)
  }

  fight(u, dt) {
    if (u.man) return driveFight(this, u, dt)
    let t = u.target ? this.obj(u.target) : null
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
        const bt = this.obj(w.bt)
        if (!bt || !bt.alive) { w.burst = 0; continue }
        while (w.burst > 0 && w.gap <= 0) { w.burst -= 1; w.gap += w.q.gap; if (w.ammo > 0) this.shoot(u, w, bt) }
        continue
      }
      if (w.cd > 0 || w.ammo <= 0 || u.exit) continue
      if (w.q.barrel && main?.q.barrel === w.q.barrel && w !== main) continue
      // 주무기는 표적에, 부무기는 가까운 다른 표적에도
      let q = t && this.canHit(w.q, t) ? t : null
      if ((!q || (u.sea && D2(u, q) > w.q.range)) && (w.q.kind === 'gun' || u.sea)) q = this.nearest(u, w.q)
      if (!q || (w.q.min && D2(u, q) < w.q.min) || D2(u, q) > w.q.range) continue
      if (w !== main && w.q.kind !== 'gun' && u.jet === false && main && main.cd <= 0) continue
      const ang = Math.abs(wrap(Math.atan2(q.z - u.z, q.x - u.x) - u.h))
      if (u.jet && ang > (w.q.kind === 'bomb' ? 0.5 : w.q.kind === 'gun' ? 0.16 : d2r(u))) continue
      if (u.heli && ang > 0.35) continue
      if (!u.air && u.cls !== 'sam' && (!u.sea || w.q.kind === 'shell') && Math.abs(wrap(aim - u.tur)) > 0.09 && q === t) continue
      if (INDIRECT.has(w.q.kind) && !u.air ? u.deploy < (w.q.kind === 'tbm' ? 5 : 1.6) : !this.los(u, q)) continue
      if (w.q.kind === 'torp' && !this.deep(u, q)) continue
      if (u.cls === 'sam' && w.q.kind === 'sam' && u.deploy < 1) continue
      // 이미 충분히 날아가는 중이면 아낀다
      if (GUIDED.has(w.q.kind) || w.q.kind === 'cruise') { const n = this.shots.reduce((a, s) => a + (s.tid === q.id && s.side === u.side && (s.guided || s.kind === 'cruise') ? 1 : 0), 0); if (n >= (q.sea ? (w.q.kind === 'asm' ? 4 : 3) : q.cls === 'tank' ? 2 : q.hq ? 4 : 1)) continue }
      w.cd = w.q.reload * (0.92 + this.rand() * 0.16); if (w.q.barrel) for (const o of u.w) if (o !== w && o.q.barrel === w.q.barrel) o.cd = Math.max(o.cd, w.cd) // 포신 하나를 나눠 쓴다
      w.burst = w.q.salvo; w.gap = 0; w.bt = q.id
    }
  }

  nearest(u, q) { let b = null, s = q.range; for (const e of this.units) if (e.alive && e.side !== u.side && Math.abs(e.x - u.x) < s && Math.abs(e.z - u.z) < s && this.canHit(q, e) && this.visible(u.side, e)) { const d = D2(u, e); if (d < s && d > (q.min ?? 0) && q.ap > (e.d.armor?.[2] ?? 6) * 0.5 && !((q.kind === 'cruise' || q.kind === 'tbm') && e.moving) && (INDIRECT.has(q.kind) || this.los(u, e))) { s = d; b = e } } return b }

  /** 어뢰가 지나갈 만큼 물이 이어지는가 */
  deep(u, t) { if (u.air) return this.map.height(t.x, t.z) < -2; const d = D2(u, t), n = Math.ceil(d / 40); for (let i = 1; i < n; i += 1) if (this.map.height(u.x + (t.x - u.x) * i / n, u.z + (t.z - u.z) * i / n) > -2) return false; return true }

  acquire(u) {
    let best = null, bs = 0
    for (const e of this.units) {
      if (!e.alive || e.side === u.side) continue
      const dx = e.x - u.x, dz = e.z - u.z, far = u.jet ? 1500 : u.far
      if (dx * dx + dz * dz > far * far || !this.visible(u.side, e)) continue
      const w = this.bestWeapon(u, e)
      if (!w) continue
      const d = D2(u, e)
      const reach = u.jet ? 1500 : w.q.range * (u.order || u.hold ? 1 : 1.0)
      if (d > reach) continue
      const ind = INDIRECT.has(w.q.kind)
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
    // 사령부와 시설은 위치가 알려진 고정 표적
    const L = this.forts, n = L.length
    for (let i = 0; i < n; i += 1) {
      const H = L[u.cls === 'tbm' ? (i + u.id) % n : i]
      if (!H.alive || H.side === u.side) continue
      if (u.air) { // 공격기만 마땅한 표적이 없을 때 시설을 때린다
        if (best || u.cls !== 'strike' || !H.bld || D2(u, H) > 1500 || !u.w.some((w) => w.ammo > 0 && ['bomb', 'agm', 'cruise'].includes(w.q.kind) && w.q.t.includes('G') && !w.q.radarOnly)) continue
        return H
      }
      const d = D2(u, H)
      if (d > u.far) continue
      for (const w of u.w) if (w.ammo > 0 && w.q.t.includes('G') && w.q.ap > 20 && d < w.q.range * (w.q.kind === 'tbm' || w.q.kind === 'cruise' ? 1 : 0.85) && d > w.q.min && (!best || w.q.kind === 'tbm') && (INDIRECT.has(w.q.kind) || this.los(u, H))) return H
    }
    return best
  }

  shoot(u, w, t) {
    const q = w.q
    w.ammo -= 1
    u.fired = this.t
    if (q.kind === 'bomb' && D2(u, t) > q.range * 1.3) return
    const d = Math.hypot(t.x - u.x, t.y - u.y, t.z - u.z)
    let hit = this.rand() < this.hitChance(u, q, t, d)
    const guided = GUIDED.has(q.kind)
    const arc = BALLISTIC.has(q.kind)
    let tx = t.x, tz = t.z
    if (arc) {
      const time = flightTime(q, d)
      const spread = (1 - q.acc) * (q.kind === 'bomb' || q.kind === 'cruise' ? 45 : 95) + (this.visible(u.side, t) ? 0 : 40)
      const a = this.rand() * 6.283, r = Math.sqrt(this.rand()) * spread
      // 움직이는 표적은 예측이 빗나가기 쉽다
      const lead = t.moving && !t.hq ? time * 0.55 : 0
      tx += Math.cos(a) * r + Math.cos(t.h ?? 0) * (t.v ?? 0) * lead; tz += Math.sin(a) * r + Math.sin(t.h ?? 0) * (t.v ?? 0) * lead
    } else if (!hit && !guided) { const a = this.rand() * 6.283, r = 5 + this.rand() * 9; tx += Math.cos(a) * r; tz += Math.sin(a) * r }
    const T = flightTime(q, d)
    const s = { id: this.nextId++, side: u.side, uid: u.id, tid: t.id, q, kind: q.kind, x0: u.x, y0: u.y, z0: u.z, x: u.x, y: u.y, z: u.z, tx, tz, ty: arc || !hit ? this.map.surf(tx, tz) + (t.air ? t.y - this.map.surf(t.x, t.z) : 0) : t.y, t0: this.t, T, hit, guided, arc }
    this.shots.push(s)
    this.events.push({ k: 'fire', u: u.id, s: s.id, kind: q.kind, w: u.w.indexOf(w), n: w.burst })
    if (q.kind === 'tbm') { this.events.push({ k: 'tbm', side: u.side, T, x: tx, z: tz }); s.evade = q.evade ?? 0.8 }
    if (guided && t.air && !t.hq) t.evade = this.t + Math.min(2.6, T)
  }

  /** 날아오는 탄도·순항·대함미사일을 막는다. 요격률은 공개 시험·실전 기록(q.pkB)이나 게임용 추정치(est) */
  defend() {
    for (const s of this.shots) {
      if (!['tbm', 'cruise', 'asm'].includes(s.kind) || s.dead) continue
      const k = (this.t - s.t0) / s.T, left = s.T * (1 - k)
      if (k < (s.kind === 'tbm' ? (this.space[1 - s.side].ew ? 0.2 : 0.3) : 0.12) || left < 0.5) continue
      let busy = this.shots.reduce((a, q) => a + (q.iid === s.id ? 1 : 0), 0)
      if (busy >= 2 || (s.tries ?? 0) >= 5) continue
      for (const u of this.units) {
        if (!u.alive || u.side === s.side || busy >= 2) continue
        for (const w of u.w) {
          const q = w.q, tb = s.kind === 'tbm'
          if (w.ammo <= 0 || (w.icd ?? 0) > this.t || (tb ? !q.t.includes('B') : !(q.pkC || (q.kind === 'sam' && q.t.includes('A'))))) continue
          if (!u.sea && u.deploy < 1) continue
          const d = Math.hypot(s.x - u.x, s.z - u.z), gun = q.kind === 'gun'
          if (d > (tb ? q.range : gun ? 280 : Math.min(q.range, 1000)) || (!gun && !tb && d < q.min * 0.6)) continue
          const T = gun ? 0.25 : Math.max(0.7, Math.min(left * 0.92, Math.hypot(d, s.y - u.y) / q.speed + 0.5))
          if (T > left) continue
          const pk = (tb ? (q.pkB ?? q.acc) * s.evade : (q.pkC ?? q.acc) * (s.kind === 'cruise' ? 0.95 : 0.85)) * (this.easy ? (u.side ? 0.8 : 1.05) : 1)
          const at = shotAt(s, Math.min(1, k + T / s.T), this.map)
          w.icd = this.t + (gun ? 1.6 : tb ? 1.4 : 1.9); w.ammo -= gun ? 40 : 1; u.fired = this.t
          s.tries = (s.tries ?? 0) + 1; busy += 1
          const i = { id: this.nextId++, side: u.side, uid: u.id, tid: -1, iid: s.id, q, kind: gun ? 'gun' : 'sam', x0: u.x, y0: u.y, z0: u.z, x: u.x, y: u.y, z: u.z, tx: at[0], ty: at[1], tz: at[2], t0: this.t, T, hit: this.rand() < pk, guided: !gun, arc: false }
          this.shots.push(i)
          this.events.push({ k: 'fire', u: u.id, s: i.id, kind: i.kind, w: u.w.indexOf(w), n: w.ammo, int: true })
          const st = this.sides[u.side].def ??= { shot: 0, hit: 0 }; st.shot += 1; if (i.hit) st.hit += 1
          break
        }
      }
    }
  }

  hitChance(u, q, t, d) {
    let c = q.acc * (1.12 - 0.42 * d / q.range)
    if (q.kind === 'aam' && this.awacs[u.side].some((a) => D2(a, u) < a.d.aew)) c *= 1.14 // 조기경보기가 표적을 짚어 준다
    if (q.kind === 'sam' && t.air && this.jams?.[t.side].some((a) => D2(a, t) < a.d.jam)) c *= 0.7 // 전자전기의 전파방해
    if (u.moving && !u.air && q.kind === 'shell') c *= 0.82
    if (t.moving && !t.air && q.kind === 'shell' && !t.sea) c *= 0.9
    if (t.sea) return Math.max(0.1, Math.min(0.97, c * (q.kind === 'shell' ? 1.15 : 1) * (this.easy && u.side === 1 ? 0.75 : 1)))
    if (!t.air && !t.hq) c *= 1 - 0.28 * this.map.forest(t.x, t.z)
    if (t.air && t.jet) c *= 1 - 0.16 * (1 - (t.d.stealth ?? 1)) - 0.12 * (t.flare > 0 ? 1 : 0)
    if (this.easy && u.side === 1) c *= 0.75
    return Math.max(0.08, Math.min(0.96, c))
  }

  flyShots(dt) {
    const keep = []
    for (const s of this.shots) {
      if (s.dead) continue
      const t = this.obj(s.tid)
      const k = (this.t - s.t0) / s.T
      if (s.guided && t?.alive) { s.tx = t.x; s.tz = t.z; s.ty = t.sub ? t.y : t.y + (t.air ? 0 : t.sea ? 4 : 2) }
      if (k < 1) {
        ;[s.x, s.y, s.z] = shotAt(s, k, this.map)
        keep.push(s); continue
      }
      this.land(s, t)
    }
    this.shots = keep.filter((s) => !s.dead)
  }

  land(s, t) {
    const { q } = s
    if (s.iid) { // 요격
      const m = this.shots.find((o) => o.id === s.iid && !o.dead)
      if (s.hit && m) { m.dead = true; this.sides[s.side].stopped = (this.sides[s.side].stopped ?? 0) + 1; this.events.push({ k: 'intercept', s: m.id, by: s.id, kind: m.kind, q, side: s.side, x: m.x, y: m.y, z: m.z, gun: s.kind === 'gun' }) } else this.events.push({ k: 'land', s: s.id, x: s.tx, z: s.tz, y: s.ty, kind: s.kind, hit: false, air: true, splash: 0, tid: -1, int: true, q })
      return
    }
    const src = this.byId.get(s.uid) ?? { x: s.x0, z: s.z0, air: s.y0 > 60 + this.map.height(s.x0, s.z0), side: s.side }
    let struck = false
    if (s.arc) {
      for (const e of [...this.units, ...this.forts]) {
        if (!e.alive || e.air || e.sub || e.side === s.side) continue
        const d = Math.hypot(e.x - s.tx, e.z - s.tz)
        if (d < q.splash + (e.hq ? 25 : 4)) { this.hurt(e, this.damage(q, src, e) * (d < 9 ? 1 : Math.max(0.15, 1 - 0.75 * d / (q.splash + 4))), src, q); struck = true }
      }
    } else if (s.hit && t?.alive) { this.hurt(t, this.damage(q, src, t), src, q); struck = true } else if (t?.air && t.flare > 0 && s.guided) { t.flare -= 1; this.events.push({ k: 'flare', u: t.id }) }
    this.events.push({ k: 'land', s: s.id, x: s.tx, z: s.tz, y: s.ty, kind: s.kind, hit: struck, air: !!t?.air, sea: !!t?.sea && struck, water: this.map.wet(s.tx, s.tz), splash: q.splash, tid: s.tid, q, uid: s.uid, tc: t?.cls ?? null })
  }

  hurt(e, dmg, src, q) {
    e.hp -= e.man ? dmg * 0.6 : dmg; e.hit = this.t // 직접 모는 차량은 조금 더 버틴다
    if (e.site || e.hold) { if (src.id && e.d && !this.visible(e.side, src)) this.seen[e.side].set(src.id, this.t) }
    // 뜻밖의 공격을 받으면 쏜 쪽이 드러난다
    if (src.id && !src.air && this.rand() < 0.5) this.seen[e.side].set(src.id, this.t)
    if (e.hp > 0) return
    e.hp = 0; e.alive = false; e.dead = this.t
    if (e.bld) { e.lv = 0; e.work = null; const f = this.sides[s2(src, e)]; f.razed = (f.razed ?? 0) + 1; if (this.scored) f.score += 25; this.events.push({ k: 'raze', b: e.id, bld: e.bld, side: e.side, x: e.x, y: e.y, z: e.z }); return }
    if (!e.hq) { this.sides[e.side].lost += 1; this.sides[s2(src, e)].kills += 1; if (src.kills !== undefined) src.kills += 1; if (src.cls) { const a = this.sides[1 - e.side], b = this.sides[e.side]; (a.by ??= {})[src.cls] = (a.by[src.cls] ?? 0) + 1; (b.to ??= {})[src.cls] = (b.to[src.cls] ?? 0) + 1 } if (this.scored) this.sides[1 - e.side].score += this.K.kill === 1 ? Math.round(e.d.cost * 0.7) : e.d.cost * 0.7 * this.K.kill }
    this.events.push({ k: 'kill', u: e.id, by: src.id, side: e.side, hq: e.hq, kind: q.kind })
  }

  get scored() { return this.op.kind === 'conquest' || this.op.kind === 'war' }

  zonesStep(dt) {
    for (const z of this.zones) {
      const n = [0, 0]
      for (const u of this.units) if (u.alive && !u.air && !u.sub && u.cls !== 'craft' && u.sea === !!z.sea && D2(u, z) < z.r) n[u.side] += u.d.capture ?? 1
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
      const l = this.lv(s, 'depot'), hold = 200 * this.K.start * BUILDS.depot.hold[l]
      this.sides[s].points = Math.max(Math.min(this.sides[s].points, 200 * this.K.start), Math.min(hold, this.sides[s].points + op.income * BUILDS.depot.gain[l] * (0.42 + own * 0.16) * (s ? op.foe * (this.K.army ? 0.85 : 1) * (this.easy ? 0.7 : 1) : 1)))
      if (this.scored) this.sides[s].score += own * 0.5
    }
  }

  judge() {
    if (this.over) return
    const { op, sides } = this
    let r = null
    if (this.scored) {
      const [a, b] = [sides[0].score, sides[1].score]
      if (op.kind === 'war' && !this.hqs[1].alive) r = 'win'
      else if (op.kind === 'war' && !this.hqs[0].alive) r = 'lose'
      else if (a >= op.goal || b >= op.goal) r = a >= b ? 'win' : 'lose'
      else if (this.t >= op.time) r = a > b ? 'win' : 'lose'
    } else if (op.kind === 'strike') {
      const left = this.sites.filter((id) => this.byId.get(id)?.alive).length
      this.sitesLeft = left
      if (!left) r = 'win'
      else if (this.t >= op.time) r = 'lose'
    } else if (op.kind === 'escort') {
      if (!this.vipCar?.alive) r = 'lose'
      else if (this.vipLeft < 75) r = 'win'
      else if (this.t >= op.time) r = 'lose'
    } else if (op.kind === 'landing') {
      const land = this.zones.filter((z) => !z.sea)
      this.sitesLeft = land.filter((z) => z.own !== 0).length
      if (!this.sitesLeft) r = 'win'
      else if (this.t >= op.time) r = 'lose'
    } else if (!this.hq.alive) r = 'lose'
    else if (this.t >= op.time) r = 'win'
    if (r) { this.over = r; this.events.push({ k: 'over', r }) }
  }

  // ---- 대항군 지휘 ----
  think() {
    const S = this.sides[1], op = this.op, ai = this.ai
    if (op.id === 'first' && this.t < 40) return // 배우는 동안 기다려 준다
    const mine = this.units.filter((u) => u.alive && u.side === 1)
    const foes = this.units.filter((u) => u.alive && u.side === 0 && this.visible(1, u))
    ai.t -= 1
    // 증원: 상대가 가진 것에 맞춰 고른다
    const F = this.K.army ? (this.lean ? this.K.lean : this.K.cap) / 30 : 1 // 규모가 커지면 병종별 목표 수도 함께 늘린다
    const n = (c) => mine.filter((u) => u.cls === c).length / F
    const cap = (op.kind === 'strike' ? 16 : 22) * F
    ai.build -= 1
    if (ai.build <= 0 && this.blds.length) {
      ai.build = 6
      const l = this.blds.filter((b) => b.side === 1 && !this.canBuild(1, b.bld)).sort((a, b) => a.lv - b.lv)[0]
      if (l && (S.points > this.buildCost(l) * (l.lv ? 2.6 : 1.3)) && this.build(1, l.bld)) ai.build = l.lv ? 40 : 14
    }
    if (mine.length < cap && ai.t <= 0) {
      const airFoe = foes.filter((u) => u.air).length
      const want = []
      if (n('ifv') < 2 && op.kind !== 'defend') want.push(['ifv', 3])
      if (n('inf') < 3) want.push(['inf', 2.4 - n('inf') * 0.6])
      if (this.t > 80 && n('thel') < 1 && op.kind !== 'defend' && S.deck.some((id) => UNITS[id].cls === 'thel')) want.push(['thel', 1.1])
      want.push(['tank', 5 - n('tank') * 0.45])
      if (n('sam') < 1 + (airFoe > 1 ? 1 : 0)) want.push(['sam', 2 + airFoe * 2])
      if (this.t > 60 && n('spg') < 2) want.push(['spg', 1.6])
      if (this.t > 120 && n('mlrs') < 1) want.push(['mlrs', 1.3])
      if (this.t > 75 && n('fighter') < 1 + airFoe / 2) want.push(['fighter', 1 + airFoe * 2.2])
      if (this.t > 100 && n('heli') < 1) want.push(['heli', 1.4])
      if (this.t > 150 && n('strike') < 1) want.push(['strike', 1.2])
      if (this.t > 95 && n('uav') < 1) want.push(['uav', 1.1])
      if (this.t > 110 && n('recon') < 1 && S.deck.some((id) => UNITS[id].cls === 'recon')) want.push(['recon', 1.1])
      if (this.t > 140 && n('support') < 1 && S.deck.some((id) => UNITS[id].cls === 'support')) want.push(['support', 0.7])
      if (this.map.sea) {
        const nav = foes.filter((u) => u.sea).length
        if (this.t > 30 && n('dd') < (op.kind === 'war' ? 2 : 1)) want.push(['dd', 2 + nav])
        if (op.kind === 'war' && this.t > 60 && n('lhd') < 1) want.push(['lhd', 1.6])
        if (this.t > 120 && n('cv') < 1 && S.deck.some((id) => UNITS[id].cls === 'cv')) want.push(['cv', 0.9])
        if (this.t > 70 && n('sub') < 1) want.push(['sub', 1.4])
        if (this.t > 90 && n('tbm') < 1 && S.deck.some((id) => UNITS[id].cls === 'tbm')) want.push(['tbm', 1.6])
      }
      const total = want.reduce((s, w) => s + Math.max(0.05, w[1]), 0)
      let r = this.rand() * total, cls = want[0][0]
      for (const [c, w] of want) { r -= Math.max(0.05, w); if (r <= 0) { cls = c; break } }
      const type = this.pick(1, [cls])
      if (type && S.points >= UNITS[type].cost) { const goal = this.aiGoal(UNITS[type]), c = UNITS[type]; if (this.call(1, type, goal[0], goal[1], this.K.army ? Math.ceil((c.dom === 'land' ? 3 : 1) * F * (0.6 + this.rand() * 0.6)) : 1)) ai.t = op.kind === 'defend' ? 2 : this.K.army ? 7 : 4 } else ai.t = 2
    }
    if (this.t > 70 && S.points > 14 * this.K.income && this.rand() < 0.012) this.callSat(1, this.space[1].sar && this.rand() < 0.5 ? 'sar' : 'opt')
    // 부대 운용. 큰 규모에서는 처음에 대형을 갖출 시간을 준다
    if (this.t < this.K.prep) return
    for (const u of mine) {
      if (u.hold || u.exit || u.cls === 'craft' || u.cls === 'tbm') continue
      if (u.load) continue
      if (u.jet) { if (!u.target && this.rand() < 0.1) { const g = this.aiGoal(u.d); this.orderMove(u, g[0], g[1], true) } continue }
      if (u.sea) { if (!u.path.length && (u.cls !== 'lhd' || u.waves < 1 || u.far !== false) && this.rand() < 0.12) { const g = this.seaGoal(u); this.orderMove(u, g[0], g[1], true) } continue }
      if (u.guard && !u.target) { const z = this.zones.find((q) => q.name === u.guard); if (z.own === 1 && D2(u, z) < z.r * 1.3) continue; u.guard = null }
      if (u.cls !== 'sam' && u.hp < u.max * 0.28 && !u.target && !u.air) { const b = this.map.bases[1]; if (!u.path.length) this.orderMove(u, b.x - 60, b.z + (u.id % 7 - 3) * 25); continue }
      if (u.path.length || (u.target && u.cls !== 'tank')) continue
      if (this.rand() < 0.22) { const g = this.aiGoal(u.d); if (Math.hypot(g[0] - u.x, g[1] - u.z) > 80) this.orderMove(u, g[0], g[1], true) }
    }
  }

  /** 대항군 함정이 갈 곳 */
  seaGoal(u) {
    const j = () => (this.rand() - 0.5) * 260
    const E = this.zones.find((z) => z.sea)
    if (u.cls === 'lhd') { const z = this.zones.filter((q) => !q.sea && q.own !== 1).sort((a, b) => D2(a, u) - D2(b, u))[0]; if (z) { const b = this.shore(z.x, z.z, u); return [b.x + b.sx * 430, b.z + b.sz * 430] } }
    if (u.cls === 'cv') { const p = this.map.ports[1]; return [(p.x * 2 + E.x) / 3 + j(), (p.z * 2 + E.z) / 3 + j()] } // 항공모함은 함대 뒤에 머문다
    const foe = this.units.filter((q) => q.alive && q.side === 0 && q.sea && q.cls !== 'craft' && this.visible(1, q))[0]
    if (foe && this.rand() < 0.6) return [foe.x + j(), foe.z + j()]
    return [E.x + j(), E.z + j()]
  }

  get vipCar() { return this.vip ? this.obj(this.vip) : null }
  /** 의전 차량: 우리가 차지한 길목까지만 스스로 가고, 적이 가까우면 멈추고, 맞으면 뒤로 물러난다. 사람이 따로 보낸 동안에는 그 명령을 따른다 */
  convoy() {
    const v = this.vipCar; if (!v?.alive) return
    const end = this.way.at(-1), dist = (o) => Math.hypot(o.x - v.x, o.z - v.z)
    this.vipWay = Math.max(this.vipWay ?? 0, Math.min(1, 1 - (dist(end) - 70) / (this.vipFrom - 70))); this.vipLeft = dist(end)
    while (this.wayAt < this.way.length - 1 && dist(this.way[this.wayAt]) < 110) this.wayAt += 1
    if (v.path.length && !v.auto) return
    const near = this.units.reduce((s, e) => (e.alive && e.side === 1 && !e.air && this.visible(0, e) ? Math.min(s, D2(e, v)) : s), 1e9), z = this.way[this.wayAt]
    if (this.t - v.hit < 4 && near < 620 && !v.back1) { // 급히 물러나기
      const o = this.wayAt ? this.way[this.wayAt - 1] : this.map.bases[0]; v.back1 = this.t; if (dist(o) > 60) { this.orderMove(v, o.x, o.z); v.auto = true; this.events.push({ k: 'vip', go: false }) } return
    }
    if (v.back1 && this.t - v.back1 > 9) v.back1 = 0
    if (v.back1) return
    const open = z.own === 0 && near > 330
    if (!open) { if (v.auto && v.path.length) { this.orderStop(v); v.auto = false; this.events.push({ k: 'vip', go: false }) } v.stop ||= this.t; return }
    if (v.auto && v.path.length) return
    this.orderMove(v, z.x, z.z); if (v.stop) this.events.push({ k: 'vip', go: true }); v.stop = 0; v.auto = true
  }

  /** 잠수정이 해변 가까이 멈추면 특수부대 한 팀이 뭍으로 올라간다 */
  frogs(u) {
    const b = this.shore(u.land.x, u.land.z, u); if (!b || Math.hypot(b.x - u.x, b.z - u.z) > 260) return
    u.waves -= 1; const v = this.spawn(u.side, u.d.frog, b.x, b.z, u.h); this.orderMove(v, u.land.x, u.land.z); u.land = null; this.events.push({ k: 'frog', side: u.side, u: v.id })
  }

  aiGoal(d) {
    if (this.op.kind === 'escort' && d.dom === 'land') { const v = this.vipCar, z = this.way[this.wayAt]; if (this.rand() < 0.7) return [z.x + (d.cls === 'spg' || d.cls === 'mlrs' ? 620 : d.cls === 'sam' ? 380 : 60), z.z + (this.rand() - 0.5) * 160]; if (v?.alive) return [v.x + (d.cls === 'spg' || d.cls === 'mlrs' ? 700 : d.cls === 'sam' ? 420 : 150) + (this.rand() - 0.5) * 90, v.z + (this.rand() - 0.5) * 160] }
    if (d.cls === 'recon' && !(d.sonar && this.map.sea)) return [this.map.bases[1].x * (d.aew ? 0.7 : 0.35), (this.rand() - 0.5) * 700]
    if (d.cls === 'support') return [this.map.bases[1].x * 0.55, (this.rand() - 0.5) * 500]
    if (d.dom === 'sea' || d.sonar) return this.seaGoal({ cls: d.cls, x: this.map.ports[1].x, z: this.map.ports[1].z })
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
    if (d.cls === 'tbm') return [HALF - 130, base.z + j()]
    const zs = this.zones.filter((z) => !z.sea).sort((a, b) => (a.own === 1 ? 700 : 0) - (b.own === 1 ? 700 : 0) - a.x + b.x)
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
  return { win, stars, kills: s.kills, lost: s.lost, time: sim.t, best: best?.[0], razed: s.razed ?? 0, stopped: s.stopped ?? 0, by: s.by ?? {}, to: s.to ?? {}, held: sim.zones.filter((z) => z.own === 0).length, bld: [0, 1].map((k) => Object.fromEntries(sim.blds.filter((b) => b.side === k).map((b) => [b.bld, b.alive ? b.lv : 0]))), classes: Object.keys(CLASSES).filter((c) => Object.keys(s.used).some((id) => UNITS[id].cls === c)).length }
}
