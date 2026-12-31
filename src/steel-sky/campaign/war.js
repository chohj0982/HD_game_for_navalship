// 세계 전면전 규칙(화면과 무관, 씨앗 난수). 지역을 두고 두 진영이 주 단위로 싸운다.
// 나라의 힘은 공개 인구·GDP(Natural Earth)로 어림한 게임용 값이며 실제 군사력이 아니다.
import { NAT, REG, LAND, SEA } from './world-data.js'
import { rng } from '../terrain.js'

export const KINDS = {
  inf: { name: '보병', att: 2, def: 3.7, men: 6, gear: 1, up: 0.2, by: 'camp' },
  arm: { name: '기갑', att: 6, def: 5, men: 2, gear: 6, up: 0.55, by: 'plant' },
  art: { name: '포병·방공', att: 4, def: 5.2, men: 2, gear: 5, up: 0.45, by: 'plant' },
  air: { name: '항공', att: 9, def: 5, men: 1, gear: 9, up: 0.8, by: 'plant' },
  nav: { name: '함대', att: 5, def: 5, men: 2, gear: 11, up: 0.8, by: 'plant' },
}
export const KEYS = Object.keys(KINDS)
export const BLD = {
  camp: { name: '훈련소', gives: '매주 병력, 보병 편성 한도' },
  plant: { name: '군수공장', gives: '매주 장비, 기갑·포병·항공·함대 편성 한도' },
  depot: { name: '보급창', gives: '매주 보급, 포위됐을 때 버티는 거점' },
  base: { name: '군사기지', gives: '방어력, 주둔 한도, 항공·함대 배치' },
}
export const BKEYS = Object.keys(BLD)
export const SCALE = { normal: { name: '보통', k: 1 }, big: { name: '대규모', k: 2.5 }, all: { name: '총동원', k: 5 } }
export const LEVEL = { easy: { name: '쉬움', k: 0.65 }, mid: { name: '보통', k: 0.88 }, hard: { name: '어려움', k: 1.3 } }
/** 인구·GDP만으로는 어림이 크게 빗나가는 나라의 게임용 보정 */
const TUNE = { kp: 2.3, ru: 1.6, il: 1.7, ua: 1.6, kr: 1.35, tw: 1.5, tr: 1.3, ir: 1.3, pk: 1.3, eg: 1.3, us: 1.3 }
export const LIFT_PER_FLEET = 10
/** 이 주가 지나면 휴전하고, 우리 편 땅이 처음보다 넓어졌는지로 승패를 가른다 */
export const WEEKS = 52
export const AIR_RANGE = 2200

export const NATIONS_ALL = NAT.map(([code, name, pop, gdp, cont, sub], i) => ({ i, code, name, pop, gdp, cont, sub, regs: [] }))
export const REGIONS = REG.map(([name, nat, area, pop, lon, lat, cap, city, port, win, coast], id) => ({ id, name, nat, area, pop, lon, lat, cap: !!cap, city, port, win, coast }))
for (const r of REGIONS) NATIONS_ALL[r.nat].regs.push(r.id)
export const byCode = Object.fromEntries(NATIONS_ALL.map((n) => [n.code, n]))
export const power = (n) => (Math.min(3, 0.8 + Math.max(0, n.pop) * 0.4) + Math.max(0, n.gdp) ** 0.42 * 0.9 + Math.max(0, n.pop) ** 0.5 * 1.2) * (TUNE[n.code] ?? 1)
export function km(a, b) { const R = Math.PI / 180, s = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lon - a.lon) * R / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))) }

// ---- 전쟁 무대 ----
export const STAGES = {
  duel: { name: '전국전', text: '두 나라가 온 국토를 두고 싸워요. 상대 수도를 잡고 땅의 절반을 차지하면 항복해요.', time: '5~50주' },
  front: { name: '권역 전쟁', text: '우리 나라가 속한 권역의 모든 나라가 두 편으로 갈려 싸워요.', time: '10~30주' },
  world: { name: '세계 전면전', text: `전 세계 ${NAT.length}개 나라, ${REG.length}개 지역이 전장이에요. 중립국도 차례로 참전해요.`, time: '15~50주' },
}
const ZONE = {
  '동아시아·동남아시아': (n) => ['Eastern Asia', 'South-Eastern Asia'].includes(n.sub) || n.code === 'ru',
  '유럽': (n) => n.cont === 'Europe' || n.code === 'tr' || n.code === 'cyp' || n.code === 'geo',
  '중동·남아시아': (n) => ['Western Asia', 'Southern Asia', 'Central Asia'].includes(n.sub) || ['eg', 'tr'].includes(n.code),
  '아프리카': (n) => n.cont === 'Africa',
  '아메리카': (n) => /America/.test(n.cont),
  '오세아니아·동남아시아': (n) => n.cont === 'Oceania' || n.sub === 'South-Eastern Asia',
}
export const zonesOf = (n) => Object.keys(ZONE).filter((k) => ZONE[k](n))
const inZone = (z, n) => ZONE[z](n)
/** 권역에 우리와 상대가 함께 있는 곳. 없으면 두 권역을 합친다 */
export function stageNations(stage, me, foe) {
  if (stage === 'duel') return new Set([me, foe])
  if (stage === 'world') return new Set(NATIONS_ALL.map((n) => n.i))
  const a = zonesOf(NATIONS_ALL[me]), b = zonesOf(NATIONS_ALL[foe]), both = a.filter((z) => b.includes(z))
  const zs = both.length ? [both[0]] : [a[0], b[0]]
  return new Set([me, foe, ...NATIONS_ALL.filter((n) => zs.some((z) => z && inZone(z, n))).map((n) => n.i)])
}
// 공개된 군사 동맹·협력 관계를 처음 편 가르기의 기본값으로만 쓴다(눌러서 바꿀 수 있다)
const WEST = 'us kr jp gb fr de it pl no fi ro gr tr au ua il can nld bel lux dnk isl prt esp cze svk hun bgr hrv svn alb mne mkd est lva ltu swe nzl twn phl'.split(' ')
const EAST = 'ru cn kp blr irn'.split(' ')
/** 처음 편 가르기: 0 우리 편, 1 상대 편, -1 중립 */
export function sidesFor(me, foe, set) {
  const s = new Map(), g = (i) => (WEST.includes(NATIONS_ALL[i].code) ? 'w' : EAST.includes(NATIONS_ALL[i].code) ? 'e' : null)
  const a = g(me), b = g(foe)
  for (const i of set) s.set(i, i === me ? 0 : i === foe ? 1 : a !== b && a && g(i) === a ? 0 : a !== b && b && g(i) === b ? 1 : -1)
  return s
}

const D0 = () => ({ inf: 0, arm: 0, art: 0, air: 0, nav: 0 })
export const count = (a) => KEYS.reduce((s, k) => s + (a[k] ?? 0), 0)

export class War {
  constructor({ me, foe, stage = 'duel', scale = 'big', level = 'mid', sides, seed = 1 }) {
    this.me = me; this.foe = foe; this.stage = stage; this.scale = scale; this.level = level; this.seed = seed
    this.rand = rng(seed * 6151 + 77); this.week = 1; this.hits = 0; this.over = null; this.log = []; this.fx = []
    const set = stageNations(stage, me, foe); sides ??= sidesFor(me, foe, set)
    this.nat = NATIONS_ALL.map((n) => ({ i: n.i, on: set.has(n.i), side: set.has(n.i) ? sides.get(n.i) ?? -1 : -1, men: 0, gear: 0, sup: 0, out: false, made: { camp: 0, plant: 0 } }))
    this.reg = REGIONS.map((r) => ({ id: r.id, on: set.has(r.nat), own: r.nat, army: D0(), used: D0(), bld: { camp: 0, plant: 0, depot: 0, base: 0 }, job: null, cut: false, v: 0 }))
    this.link(set)
    // 힘이 밀리는 편은 동원 보너스를 받아 전면전이 한쪽으로 기울지 않는다
    const f = [0, 1].map((s) => [...set].reduce((a, i) => a + (this.nat[i].side === s ? power(NATIONS_ALL[i]) : 0), 0) || 1)
    this.bal = f.map((x, s) => Math.max(1, Math.min(1.7, (f[1 - s] / x) ** 0.5)))
    // 큰 전쟁에서는 작은 나라를 골라도 버틸 수 있게 플레이어 나라가 더 많이 동원한다
    this.hero = stage === 'duel' ? 1 : Math.max(1, Math.min(4, (75 / power(NATIONS_ALL[me])) ** 0.8))
    for (const i of set) this.raise(i)
    this.start = [0, 1].map((s) => this.worth(s))
    this.reach()
  }

  get k() { return SCALE[this.scale].k }
  side(r) { return this.nat[this.reg[r].own].side }
  /** 그 지역이 우리에게 적인가 */
  hostile(side, r) { const s = this.side(r); return this.reg[r].on && side >= 0 && s >= 0 && s !== side }

  link(set) {
    this.land = REGIONS.map(() => []); this.sea = REGIONS.map(() => [])
    const on = (i) => this.reg[i].on
    for (let i = 0; i < LAND.length; i += 2) { const [a, b] = [LAND[i], LAND[i + 1]]; if (on(a) && on(b)) { this.land[a].push(b); this.land[b].push(a) } }
    const add = (a, b, d) => { if (!this.sea[a].some((q) => q.to === b)) { this.sea[a].push({ to: b, d }); this.sea[b].push({ to: a, d }) } }
    for (let i = 0; i < SEA.length; i += 3) if (on(SEA[i]) && on(SEA[i + 1])) add(SEA[i], SEA[i + 1], SEA[i + 2])
    // 외딴 덩어리는 가장 가까운 항로로 잇는다(항구가 없으면 공수 통로)
    const ids = REGIONS.filter((r) => on(r.id)).map((r) => r.id)
    for (let guard = 0; guard < 80; guard += 1) {
      const seen = new Set([ids[0]]), st = [ids[0]]
      while (st.length) { const a = st.pop(); for (const b of [...this.land[a], ...this.sea[a].map((q) => q.to)]) if (!seen.has(b)) { seen.add(b); st.push(b) } }
      if (seen.size === ids.length) break
      const out = ids.filter((i) => !seen.has(i)), list = []
      for (const a of seen) for (const b of out) { const A = REGIONS[a], B = REGIONS[b]; list.push([km(A, B) * 1.25 + (A.port && B.port ? 0 : 9000), a, b]) }
      list.sort((x, y) => x[0] - y[0])
      for (const [d, a, b] of list.slice(0, 3)) add(a, b, Math.round(d > 9000 ? d - 9000 : d))
    }
  }

  /** 처음 병력·시설. 도시 인구와 넓이가 큰 곳, 수도, 다른 나라와 맞닿은 곳에 나눠 놓는다 */
  raise(i) {
    const n = NATIONS_ALL[i], P = power(n), st = this.nat[i], area = n.regs.reduce((a, r) => a + REGIONS[r].area, 0) || 1, pop = n.regs.reduce((a, r) => a + REGIONS[r].pop, 0) || 1
    const rs = n.regs.map((r) => { const q = REGIONS[r], v = (q.pop / pop * 0.7 + q.area / area * 0.3) * P; this.reg[r].v = v; return { q, v, w: v / P + (q.cap ? 0.25 : 0) + (this.land[r].some((b) => REGIONS[b].nat !== i) ? 0.12 : 0) } })
    const boost = (i === this.me ? this.hero : 1) * (this.bal[st.side] ?? 1) * (i !== this.me && st.side === 1 ? 0.8 + LEVEL[this.level].k * 0.2 : 1)
    const total = P * 0.95 * this.k * boost, sum = rs.reduce((a, r) => a + r.w, 0)
    for (const { q, v, w } of rs) {
      const m = total * w / sum, a = this.reg[q.id], port = !!q.port
      a.army = { inf: Math.round(m * 0.52), arm: Math.round(m * 0.18), art: Math.round(m * 0.17), air: 0, nav: 0 }
      const lv = (x) => Math.max(0, Math.min(3, Math.round(x)))
      a.bld = { camp: lv(v / 5 + (q.cap ? 0.6 : 0)), plant: lv(v / 5.5 + (q.cap ? 0.4 : 0)), depot: lv(v / 7 + (q.cap ? 0.8 : 0)), base: lv(v / 8 + (q.cap ? 0.8 : 0) + (port ? 0.2 : 0)) }
      if (q.cap) { a.bld.camp ||= 1; a.bld.plant ||= 1; a.bld.depot ||= 1; a.bld.base ||= 1; a.army.inf += 1 }
      if (a.bld.base) a.army.air = Math.round(m * 0.1)
      if (port && a.bld.base) a.army.nav = Math.max(q.cap ? 1 : 0, Math.round(m * 0.09))
    }
    if (rs.some(({ q }) => q.port) && !rs.some(({ q }) => this.reg[q.id].army.nav)) { const p = rs.filter(({ q }) => q.port).sort((a, b) => b.w - a.w)[0].q.id; this.reg[p].army.nav = Math.max(1, Math.round(total * 0.07)); this.reg[p].bld.base ||= 1 }
    st.men = P * 4 * this.k; st.gear = P * 5 * this.k; st.sup = P * 4 * this.k
  }

  regs(i) { return this.reg.filter((r) => r.on && r.own === i) }
  worth(side) { return this.reg.reduce((a, r) => a + (r.on && this.nat[r.own].side === side ? r.v : 0), 0) }

  // ---- 생산과 보급 ----
  /** 한 주 수입과 편성 한도. 점령지는 절반만 나온다 */
  income(i) {
    const o = { men: 0, gear: 0, sup: 0, camp: 0, plant: 0, use: 0 }, k = this.k
    for (const r of this.regs(i)) {
      const f = (REGIONS[r.id].nat === i ? 1 : 0.5) * (r.cut ? 0.4 : 1), b = r.bld
      o.men += (r.v * 0.35 + b.camp * 3.2) * f; o.gear += (r.v * 0.35 + b.plant * 3.4) * f; o.sup += (r.v * 0.25 + b.depot * 3) * f
      o.camp += b.camp * 2 * f; o.plant += b.plant * 1.3 * f
      for (const q of KEYS) o.use += r.army[q] * KINDS[q].up
    }
    const lv = i !== this.me && this.nat[i].side === 1 ? LEVEL[this.level].k : 1
    for (const q of ['men', 'gear', 'sup']) o[q] *= k * lv * (i === this.me ? this.hero : 1) * (this.bal[this.nat[i].side] ?? 1)
    const h = i === this.me ? this.hero : 1; o.camp = Math.max(2, Math.round(o.camp * k * h)); o.plant = Math.max(1, Math.round(o.plant * k * h))
    return o
  }
  cap(r) { return Math.round((14 + this.reg[r].bld.base * 14) * this.k) }
  /** 이번 주에 더 만들 수 있는 수 */
  canMake(i, kind, inc = this.income(i)) {
    const n = this.nat[i], q = KINDS[kind]
    const place = this.regs(i).some((r) => this.fits(r.id, kind))
    return place ? Math.max(0, Math.floor(Math.min(n.men / q.men, n.gear / q.gear, inc[q.by] - n.made[q.by]))) : 0
  }
  fits(r, kind) { const b = this.reg[r].bld.base; return kind === 'air' ? b > 0 : kind === 'nav' ? b > 0 && !!REGIONS[r].port : true }
  /** 한꺼번에 편성한다. where: 지역 번호 또는 'front'(전선에 나눠 배치). 만든 수를 돌려준다 */
  make(i, order, where = 'front') {
    const n = this.nat[i], inc = this.income(i); let made = 0
    for (const kind of KEYS) {
      const c = Math.min(Math.max(0, Math.floor(order[kind] ?? 0)), this.canMake(i, kind, inc)); if (!c) continue
      const q = KINDS[kind]; n.men -= c * q.men; n.gear -= c * q.gear; n.made[q.by] += c; made += c
      let at = where === 'front' ? null : this.fits(where, kind) ? [where] : null
      at ??= this.rally(i, kind)
      for (let j = 0; j < c; j += 1) { const r = this.reg[at[j % at.length]]; r.army[kind] += 1; r.used[kind] += 1 }
    }
    return made
  }
  /** 새 부대를 보낼 곳: 적과 가장 가깝고 주둔 한도가 남은 지역들 */
  rally(i, kind) {
    const d = this.front(this.nat[i].side), l = this.regs(i).filter((r) => this.fits(r.id, kind) && !r.cut)
    const pool = l.length ? l : this.regs(i).filter((r) => this.fits(r.id, kind))
    return pool.map((r) => [r.id, (d[r.id] ?? 9) * 2 + count(r.army) / this.cap(r.id) * 3]).sort((a, b) => a[1] - b[1]).slice(0, 5).map((q) => q[0])
  }
  bldCost(r, b) { return Math.round((9 + this.reg[r].bld[b] * 9) * this.k) }
  canBuild(i, r, b) {
    const q = this.reg[r]
    return q.own !== i ? '우리 지역이 아니에요' : q.job ? '이미 짓고 있어요' : q.bld[b] >= 3 ? '최고 단계예요' : this.nat[i].gear < this.bldCost(r, b) ? '장비가 모자라요' : null
  }
  build(i, r, b) { if (this.canBuild(i, r, b)) return false; this.nat[i].gear -= this.bldCost(r, b); this.reg[r].job = b; return true }

  /** 보급이 닿는 곳: 자기 진영 수도와 보급창에서 우군 땅과 우군 항구를 따라간다 */
  reach() {
    for (const side of [0, 1]) {
      const seen = new Set(), st = []
      for (const r of this.reg) if (r.on && this.nat[r.own].side === side && REGIONS[r.id].cap && REGIONS[r.id].nat === r.own) { seen.add(r.id); st.push(r.id) }
      while (st.length) { const a = st.pop(); for (const b of [...this.land[a], ...this.sea[a].map((q) => q.to)]) if (!seen.has(b) && this.reg[b].on && this.side(b) === side) { seen.add(b); st.push(b) } }
      for (const r of this.reg) if (r.on && this.nat[r.own].side === side) r.cut = !seen.has(r.id)
    }
  }
  fed(i, r) { const g = this.reg[r]; return (this.nat[i].sup > 0 ? 1 : 0.65) * (g.cut ? (g.bld.depot ? 0.85 : 0.6) : 1) }

  // ---- 이동 ----
  free(r) { const q = this.reg[r]; return Object.fromEntries(KEYS.map((k) => [k, Math.max(0, q.army[k] - q.used[k])])) }
  /** 한 주에 갈 수 있는 우리 편 지역들 */
  route(i, from) {
    const side = this.nat[i].side, seen = new Set([from]), st = [from]
    while (st.length) { const a = st.pop(); for (const b of [...this.land[a], ...this.sea[a].map((q) => q.to)]) if (!seen.has(b) && this.side(b) === side && this.reg[b].on) { seen.add(b); st.push(b) } }
    seen.delete(from); return seen
  }
  move(i, from, to, take) {
    const A = this.reg[from], B = this.reg[to], f = this.free(from)
    if (A.own !== i || B.own !== i || from === to) return 0
    let n = 0
    for (const k of KEYS) { const c = Math.min(take[k] ?? 0, f[k]); if (!c || (k === 'nav' && !REGIONS[to].port)) continue; A.army[k] -= c; B.army[k] += c; B.used[k] += c; n += c }
    if (n) this.fx.push({ k: 'move', from, to, side: this.nat[i].side })
    return n
  }

  // ---- 싸움 ----
  /** 목표를 칠 수 있는 우리 지역들. 육지로 닿거나, 함대가 있는 항구에서 바다로 닿는다 */
  sources(i, to) {
    const out = []
    for (const a of this.land[to]) if (this.reg[a].own === i) out.push({ from: a, sea: false, d: 0 })
    for (const { to: a, d } of this.sea[to]) if (this.reg[a].own === i && !out.some((q) => q.from === a) && (this.free(a).nav > 0 || !REGIONS[a].port || !REGIONS[to].port)) out.push({ from: a, sea: true, d })
    return out
  }
  /** 공격 계획. part: 투입 비율(0~1). 바다로 가는 부대는 함대가 실을 수 있는 만큼만 */
  plan(i, to, part = 1, from = null) {
    const list = []
    for (const s of this.sources(i, to)) {
      if (from !== null && s.from !== from) continue
      const f = this.free(s.from), t = {}
      for (const k of KEYS) t[k] = part >= 1 ? f[k] : Math.round(f[k] * part)
      if (!s.sea) t.nav = REGIONS[to].port && REGIONS[s.from].port ? t.nav : 0
      if (s.sea && REGIONS[s.from].port && REGIONS[to].port) {
        t.nav = Math.max(t.nav, Math.min(1, f.nav)); let room = t.nav * LIFT_PER_FLEET
        for (const k of ['arm', 'art', 'inf']) { const c = Math.min(t[k], k === 'inf' ? room : Math.floor(room / 3)); t[k] = c; room -= c }
        if (s.d > AIR_RANGE) t.air = Math.floor(t.air * 0.5)
      }
      if (t.inf + t.arm + t.art > 0) list.push({ ...s, take: t })
    }
    if (!list.length) return null
    const B = this.reg[to], own = B.own, sum = D0(); let A = 0
    for (const s of list) { const f = this.fed(i, s.from) * (s.sea ? (s.d > 2500 ? 0.62 : 0.76) : 1); for (const k of KEYS) { sum[k] += s.take[k]; A += s.take[k] * KINDS[k].att * f } }
    const mix = KEYS.filter((k) => sum[k] > 0).length; A *= 1 + 0.06 * (mix - 1)
    const sea = list.every((s) => s.sea), rough = Math.min(0.35, (REGIONS[to].win[2] - REGIONS[to].win[1]) / 5000)
    // 맞붙은 우리 편 지역의 공군도 하늘에서 돕는다
    // 주둔 한도를 넘은 부대는 자리가 없어 제 몫을 못 한다
    let D = 2.5 * Math.sqrt(this.k) + B.v * this.k * (REGIONS[to].nat === own ? 1.6 : 0.4); // 향토 방위
    for (const k of KEYS) D += B.army[k] * KINDS[k].def
    const cap = this.cap(to), all = count(B.army); if (all > cap) D *= (cap + (all - cap) * 0.3) / all
    D *= this.fed(own, to) * (1 + rough) * (1 + 0.1 * B.bld.base)
    return { i, to, own, list, sum, sea, A, D, ratio: A / D, odds: this.odds(A / D) }
  }
  odds(r) { return 1 / (1 + Math.exp(-7.5 * Math.log(Math.max(0.05, r)))) }
  /** 결과를 정하고 적용한다. res: 직접 지휘한 전투의 결과 { win, stars } (win은 공격 쪽 승리) */
  fight(p, res = null) {
    const { i, to, list } = p, B = this.reg[to], own = B.own, before = { ...B.army }
    const win = res ? res.win : this.rand() < p.odds
    const r = res ? (win ? Math.max(p.ratio, 1.05) : Math.min(p.ratio, 0.95)) : p.ratio
    const skill = res ? (res.by === 'def' ? 1 + (win ? 0 : 0.12 * (res.stars ?? 1)) : 1 - (win ? 0.17 * (res.stars ?? 1) : 0)) : 1
    const la = Math.min(1, win ? 0.42 * Math.min(1.2, 1 / r) ** 1.25 * skill : Math.min(0.85, 0.42 + 0.2 / Math.max(0.3, r)) * skill), ld = win ? 1 : Math.min(0.75, 0.38 * r ** 1.2)
    const cut = (n, f) => { const x = n * f, q = Math.floor(x); return Math.min(n, q + (this.rand() < x - q ? 1 : 0)) }
    const lossA = D0(), lossD = D0()
    this.nat[i].sup -= count(p.sum) * 0.35
    const side = this.nat[i].side; if (this.nat[own].side < 0) this.join(own, 1 - side)
    for (const s of list) {
      const S = this.reg[s.from]; let first = null
      for (const k of KEYS) {
        const c = s.take[k]; if (!c) continue
        const l = cut(c, k === 'air' || k === 'nav' ? la * 0.6 : la), left = c - l; lossA[k] += l; S.army[k] -= c
        // 이기면 땅으로 들어가고, 하늘과 바다 부대는 떠난 곳으로 돌아온다
        if (win && k !== 'air' && k !== 'nav') { first ??= k; s.in = { ...(s.in ?? {}), [k]: left } } else { S.army[k] += left; S.used[k] += left }
      }
    }
    if (win) {
      // 지킨 쪽 일부는 이웃 우군 땅으로 물러난다
      const back = this.land[to].filter((q) => this.reg[q].own === own), esc = back.length ? 0.35 : 0
      for (const k of KEYS) { const e = Math.floor(B.army[k] * (k === 'nav' || k === 'air' ? 0 : esc)); lossD[k] = B.army[k] - e; if (e) { const t = this.reg[back.sort((x, y) => count(this.reg[y].army) - count(this.reg[x].army))[0]]; t.army[k] += e; t.used[k] += e } }
      B.army = D0(); B.used = D0(); B.job = null; B.own = i
      for (const b of BKEYS) if (B.bld[b] && this.rand() < 0.45) B.bld[b] -= 1
      for (const s of list) for (const [k, c] of Object.entries(s.in ?? {})) { B.army[k] += c; B.used[k] += c }
      if (!count(B.army)) { B.army.inf = 1; B.used.inf = 1; lossA.inf = Math.max(0, lossA.inf - 1) }
    } else for (const k of KEYS) { const l = cut(B.army[k], ld); lossD[k] = l; B.army[k] -= l; B.used[k] = Math.min(B.used[k], B.army[k]) }
    const out = { win, to, i, own, lossA, lossD, before, sea: p.sea, direct: !!res }
    this.fx.push({ k: 'hit', from: list[0].from, to, side, win, sea: p.sea })
    if (i === this.me || own === this.me) this.say(i === this.me ? (win ? `${REGIONS[to].name} 점령. 우리 ${count(lossA)}개 부대 손실` : `${REGIONS[to].name} 공격 실패. ${count(lossA)}개 부대 손실`) : win ? `${NATIONS_ALL[i].name}에 빼앗긴 땅: ${REGIONS[to].name}` : `${REGIONS[to].name} 방어 성공. 적 ${count(lossA)}개 부대 격퇴`, i === this.me ? (win ? 'good' : 'bad') : win ? 'bad' : 'good', to)
    if (win) { this.reach(); this.fall(own, i, to) }
    this.judge()
    return out
  }
  /** 공습: 항공 부대가 닿는 적 지역의 부대와 시설을 때린다 */
  airTargets(i, from) { const R = REGIONS[from]; return this.free(from).air ? this.reg.filter((r) => this.hostile(this.nat[i].side, r.id) && km(R, REGIONS[r.id]) < AIR_RANGE).map((r) => r.id) : [] }
  strike(i, from, to) {
    const n = this.free(from).air; if (!n || !this.airTargets(i, from).includes(to)) return null
    const S = this.reg[from], B = this.reg[to], shield = B.army.art * 0.5 + B.army.air * 0.8, hitk = n / (n + shield * 0.7 + 1)
    const lost = Math.min(n, Math.round(n * 0.3 * (1 - hitk) + this.rand() * 0.6)); let kill = n * 0.75 * hitk
    const l = D0(); for (const k of ['arm', 'art', 'inf', 'nav', 'air']) { const c = Math.min(B.army[k], Math.round(kill * 0.45)); B.army[k] -= c; B.used[k] = Math.min(B.used[k], B.army[k]); l[k] = c; kill -= c; if (kill < 0.5) break }
    let hit = null; const bl = BKEYS.filter((b) => B.bld[b]); if (bl.length && this.rand() < 0.25 + hitk * 0.5) { hit = bl[Math.floor(this.rand() * bl.length)]; B.bld[hit] -= 1 }
    S.army.air -= lost; S.used.air = S.army.air; this.nat[i].sup -= n * 0.8
    this.fx.push({ k: 'air', from, to, side: this.nat[i].side }); this.reach()
    return { kill: count(l), lost, hit }
  }

  /** 나라의 항복: 수도를 잃고 본토 값어치의 절반 이상을 빼앗기면 */
  fall(own, by) {
    const n = this.nat[own]; if (n.out) return
    const home = NATIONS_ALL[own].regs.map((r) => this.reg[r]), all = home.reduce((a, r) => a + r.v, 0), held = home.filter((r) => r.own === own), cap = home.find((r) => REGIONS[r.id].cap)
    const left = this.regs(own)
    if (left.length && !(cap.own !== own && this.nat[cap.own].side !== n.side && held.reduce((a, r) => a + r.v, 0) < all * 0.5)) return
    n.out = true
    for (const r of left) { const near = this.land[r.id].map((q) => this.reg[q].own).find((o) => this.nat[o].side === this.nat[by].side && !this.nat[o].out && o !== own); r.own = near ?? by; r.army = D0(); r.used = D0(); r.army.inf = 1; r.job = null }
    this.say(`${NATIONS_ALL[own].name} 항복`, n.side === this.nat[this.me].side ? 'bad' : 'good', cap.id, true)
    this.reach()
  }
  join(i, side) { const n = this.nat[i]; if (!n.on || n.side >= 0 || n.out) return; n.side = side; this.say(`${NATIONS_ALL[i].name}, ${side === this.nat[this.me].side ? '우리 편으로' : '상대 편으로'} 참전`, side === this.nat[this.me].side ? 'good' : 'bad', NATIONS_ALL[i].regs[0], true) }
  say(text, tone = '', at = null, big = false) { this.log.push({ week: this.week, text, tone, at, big }) }

  judge() {
    if (this.over) return
    const m = this.nat[this.me], [a, b] = [this.worth(m.side), this.worth(1 - m.side)]
    if (m.out) this.over = 'lose'
    else if (this.nat[this.foe].out && (this.stage === 'duel' || b < (this.peak = Math.max(this.peak ?? this.start[1], b)) * 0.5 || a > b * 6)) this.over = 'win'
    else if (b <= 0) this.over = 'win'
    else if (this.week > WEEKS) this.over = this.share() >= this.fair() ? 'win' : 'lose'
  }
  /** 휴전 때 넘어야 할 몫: 시작할 때의 몫(커도 절반) */
  fair() { const s = this.nat[this.me].side; return Math.min(0.5, this.start[s] / (this.start[0] + this.start[1] || 1)) }
  share() { const s = this.nat[this.me].side, a = this.worth(s), b = this.worth(1 - s); return a / (a + b || 1) }

  // ---- 참모(인공지능) ----
  /** 각 지역에서 가장 가까운 적까지의 칸 수 */
  front(side) {
    const d = {}, q = []
    for (const r of this.reg) if (this.hostile(side, r.id)) { d[r.id] = 0; q.push(r.id) }
    for (let h = 0; h < q.length; h += 1) { const a = q[h]; for (const b of this.land[a]) if (d[b] === undefined && this.reg[b].on) { d[b] = d[a] + 1; q.push(b) } if (REGIONS[a].port) for (const s of this.sea[a]) if (d[s.to] === undefined) { d[s.to] = d[a] + 1.6; q.push(s.to) } }
    return d
  }
  threat(side, r) { let t = 0; for (const b of this.land[r]) if (this.hostile(side, b)) { const a = this.reg[b].army; t += a.inf * 2 + a.arm * 6 + a.art * 4 + a.air * 6 } for (const s of this.sea[r]) if (this.hostile(side, s.to)) t += Math.min(this.reg[s.to].army.nav * 12, 30 * this.k) * 0.4; return t }
  /** 한 나라의 한 주. 사람이 지키는 곳을 치면 싸움을 밖으로 내보낸다(yield) */
  * act(i, { attack = true, produce = true } = {}) {
    const n = this.nat[i], side = n.side; if (!n.on || n.out || side < 0) return
    if (produce) this.stock(i)
    const d = this.front(side)
    this.shuttle(i, d)
    if (!attack || n.sup < 0) return
    // 오래 대치하면 점점 과감해진다
    const tried = new Set(), bold = Math.max(0.5, 0.74 - (n.idle ?? 0) * 0.03); n.idle = (n.idle ?? 0) + 1
    for (let g = 0; g < 8 && !this.over && !n.out; g += 1) {
      let best = null
      for (const r of this.regs(i)) for (const t of [...this.land[r.id], ...(this.free(r.id).nav ? this.sea[r.id].filter((s) => s.d < 2600 || this.stage === 'duel').map((s) => s.to) : [])]) {
        if (tried.has(t) || !this.hostile(side, t)) continue
        tried.add(t)
        const p = this.plan(i, t, 0.85); if (!p || (p.own === this.me && (this.week === 1 || (this.stage !== 'duel' && this.hits >= 2 + this.week / 2)))) continue
        const v = this.reg[t].v, goal = (REGIONS[t].cap ? 1.7 : 1) * (REGIONS[t].nat === i ? 1.5 : 1) * (1 + v / 12)
        const s = (p.odds - bold + 0.1) * goal * (p.sea ? 0.7 : 1); if (p.odds > bold && (!best || s > best.s)) best = { s, p }
      }
      if (!best) break
      const p = best.p; n.idle = 0
      if (p.own === this.me && i !== this.me) { this.hits += 1; const res = yield p; this.fight(p, res ?? null) } else this.fight(p)
      if (n.sup < 0) break
      for (const t of [...tried]) if (this.reg[t].own !== i) tried.delete(t)
      tried.add(p.to)
    }
    // 남은 공군은 가까운 적을 때린다
    for (const r of this.regs(i)) if (this.free(r.id).air >= 3 * this.k && this.rand() < 0.35) { const l = this.airTargets(i, r.id).sort((a, b) => km(REGIONS[r.id], REGIONS[a]) - km(REGIONS[r.id], REGIONS[b])).slice(0, 4); if (l.length) this.strike(i, r.id, l[Math.floor(this.rand() * l.length)]) }
  }
  /** 뒤쪽 부대를 위협이 큰 전선으로 보낸다 */
  shuttle(i, d = this.front(this.nat[i].side)) {
    const side = this.nat[i].side, mine = this.regs(i); let moved = 0
    const need = mine.filter((r) => (d[r.id] ?? 99) <= 1.6).map((r) => ({ r, t: this.threat(side, r.id) + (REGIONS[r.id].cap ? 6 * this.k : 0) + 1 }))
    if (!need.length) { const m = Math.min(...mine.map((r) => d[r.id] ?? 99)); for (const r of mine) if ((d[r.id] ?? 99) === m) need.push({ r, t: 1 }) }
    const mass = (r) => r.army.inf * 3 + r.army.arm * 5 + r.army.art * 4 + r.army.air * 5
    for (const r of mine) {
      if (need.some((q) => q.r === r)) continue
      // 수도에는 셋 중 하나를 남긴다
      const f = this.free(r.id); f.nav = 0; if (REGIONS[r.id].cap) for (const k of KEYS) f[k] = Math.floor(f[k] * 0.65); else f.inf = Math.max(0, f.inf - 1)
      if (!count(f)) continue
      const ok = this.route(i, r.id), to = need.filter((q) => ok.has(q.r.id)).sort((a, b) => mass(a.r) / a.t - mass(b.r) / b.t)[0]
      if (to) { const fits = { ...f, air: this.fits(to.r.id, 'air') ? f.air : 0 }; moved += this.move(i, r.id, to.r.id, fits) }
    }
    // 함대는 바다 건너 적과 가장 가까운 항구로 모은다
    const port = mine.filter((r) => REGIONS[r.id].port && this.sea[r.id].some((s) => this.hostile(side, s.to))).sort((a, b) => Math.min(...this.sea[a.id].filter((s) => this.hostile(side, s.to)).map((s) => s.d)) - Math.min(...this.sea[b.id].filter((s) => this.hostile(side, s.to)).map((s) => s.d)))[0]
    if (port) for (const r of mine) if (r !== port && this.free(r.id).nav && !this.sea[r.id].some((s) => this.hostile(side, s.to)) && this.route(i, r.id).has(port.id)) moved += this.move(i, r.id, port.id, { nav: this.free(r.id).nav })
    return moved
  }
  /** 자원에 맞춰 짓고 편성한다 */
  stock(i) {
    const n = this.nat[i], inc = this.income(i), rs = this.regs(i).filter((r) => !r.job && !r.cut).sort((a, b) => b.v - a.v)
    const sup = inc.sup - inc.use, want = sup < 0 || n.sup < inc.use * 2 ? 'depot' : inc.men < inc.gear * 0.7 ? 'camp' : 'plant'
    const s = rs.find((r) => r.bld[want] < 3); if (s && n.gear > this.bldCost(s.id, want) * 1.6) this.build(i, s.id, want)
    if (n.sup < 0 && sup < 0) return 0
    return this.make(i, this.even(i, inc))
  }
  /** 자원을 고르게 다 쓰는 편성 */
  even(i, inc = this.income(i)) {
    const n = this.nat[i], left = { men: n.men, gear: n.gear, camp: inc.camp - n.made.camp, plant: inc.plant - n.made.plant }, o = D0(), rs = this.regs(i), pos = {}
    for (const k of KEYS) pos[k] = rs.some((r) => this.fits(r.id, k))
    const seq = ['arm', 'inf', 'art', 'inf', 'arm', 'air', 'inf', 'art', 'arm', 'nav']
    for (let g = 0, miss = 0; miss < seq.length && g < 4000; g += 1) { const k = seq[g % seq.length], q = KINDS[k]; if (!pos[k] || left.men < q.men || left.gear < q.gear || left[q.by] < 1) { miss += 1; continue } miss = 0; left.men -= q.men; left.gear -= q.gear; left[q.by] -= 1; o[k] += 1 }
    return o
  }

  /** 한 주를 끝낸다. 우리 지역이 공격받으면 싸움을 yield하고, 결과(없으면 자동)를 받는다 */
  * endWeek() {
    this.fx = []; this.hits = 0
    const order = this.nat.filter((n) => n.on && n.side >= 0 && !n.out && n.i !== this.me).map((n) => n.i)
    for (let k = order.length - 1; k > 0; k -= 1) { const j = Math.floor(this.rand() * (k + 1)); [order[k], order[j]] = [order[j], order[k]] }
    for (const i of order) { if (this.over) return; yield* this.act(i) }
    // 중립국 참전: 힘이 밀리는 쪽으로 붙는다
    if (this.stage !== 'duel' && this.week >= 2) {
      const f = [0, 1].map((s) => this.worth(s)), near = this.nat.filter((n) => n.on && n.side < 0 && !n.out && this.regs(n.i).some((r) => this.land[r.id].some((b) => this.side(b) >= 0) || this.sea[r.id].some((s) => this.side(s.to) >= 0)))
      for (let j = 0; j < (this.stage === 'world' ? 3 : 1) && near.length; j += 1) { const n = near.splice(Math.floor(this.rand() * near.length), 1)[0]; const s = f[0] <= f[1] ? 0 : 1; this.join(n.i, s); f[s] += this.regs(n.i).reduce((a, r) => a + r.v, 0) }
    }
    this.reach()
    for (const n of this.nat) {
      if (!n.on || n.out) continue
      const o = this.income(n.i), lim = 60 * this.k + power(NATIONS_ALL[n.i]) * 14 * this.k
      n.men = Math.min(lim, n.men + o.men); n.gear = Math.min(lim, n.gear + o.gear); n.sup = Math.max(-1, Math.min(lim, n.sup + o.sup - (n.side < 0 ? o.sup : o.use))); n.made = { camp: 0, plant: 0 }
      if (n.side < 0) { n.men = Math.min(n.men, lim * 0.4); n.gear = Math.min(n.gear, lim * 0.4) }
    }
    for (const r of this.reg) {
      if (!r.on) continue
      if (r.job) { r.bld[r.job] += 1; if (r.own === this.me) this.say(`${REGIONS[r.id].name} ${BLD[r.job].name} ${r.bld[r.job]}단계 완공`, 'good', r.id); r.job = null }
      // 포위되면 줄어든다. 주둔 한도를 넘으면 보급이 못 따라간다
      const over = count(r.army) > this.cap(r.id)
      if (r.cut && !r.bld.depot) for (const k of KEYS) r.army[k] = Math.max(k === 'inf' ? Math.min(1, r.army.inf) : 0, r.army[k] - Math.ceil(r.army[k] * 0.12))
      if (over) this.nat[r.own].sup -= (count(r.army) - this.cap(r.id)) * 0.3
      r.used = D0()
    }
    this.week += 1; this.judge()
  }

  // ---- 저장 ----
  dump() { const { me, foe, stage, scale, level, seed, week, over, start, peak } = this; return { v: 1, me, foe, stage, scale, level, seed, week, over, start, peak, log: this.log.slice(-40), nat: this.nat.map((n) => (n.on ? [n.side, Math.round(n.men), Math.round(n.gear), Math.round(n.sup), n.out ? 1 : 0, n.made.camp, n.made.plant] : 0)), reg: this.reg.map((r) => (r.on ? [r.own, KEYS.map((k) => r.army[k]), KEYS.map((k) => r.used[k]), BKEYS.map((b) => r.bld[b]), r.job ?? 0] : 0)) } }
  static load(s) {
    if (s?.v !== 1 || s.reg?.length !== REG.length || s.nat?.length !== NAT.length) return null
    const w = new War({ me: s.me, foe: s.foe, stage: s.stage, scale: s.scale, level: s.level, seed: s.seed }); w.rand = rng(s.seed * 6151 + s.week * 911)
    w.week = s.week; w.over = s.over; w.log = s.log ?? []; w.start = s.start; w.peak = s.peak ?? undefined
    s.nat.forEach((q, i) => { if (q) Object.assign(w.nat[i], { side: q[0], men: q[1], gear: q[2], sup: q[3], out: !!q[4], made: { camp: q[5], plant: q[6] } }) })
    s.reg.forEach((q, i) => { if (q) { const r = w.reg[i]; r.own = q[0]; KEYS.forEach((k, j) => { r.army[k] = q[1][j]; r.used[k] = q[2][j] }); BKEYS.forEach((b, j) => { r.bld[b] = q[3][j] }); r.job = q[4] || null } })
    w.reach(); return w
  }
}
