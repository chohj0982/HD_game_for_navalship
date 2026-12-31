import test from 'node:test'
import assert from 'node:assert/strict'
import { War, REGIONS, NATIONS_ALL, KEYS, byCode, count, stageNations, sidesFor } from './war.js'
import { Terrain } from '../terrain.js'

const mk = (o = {}) => new War({ me: byCode.kr.i, foe: byCode.kp.i, seed: 5, ...o })
const week = (w, act = true) => { if (act) for (const _ of w.act(w.me)); for (const _ of w.endWeek()); }
const sound = (w) => { for (const r of w.reg) for (const k of KEYS) assert.ok(Number.isInteger(r.army[k]) && r.army[k] >= 0 && r.used[k] >= 0 && r.used[k] <= r.army[k], `${REGIONS[r.id].name} ${k} ${r.army[k]}/${r.used[k]}`); for (const n of w.nat) assert.ok(Number.isFinite(n.men + n.gear + n.sup)) }

test('지도 자료: 나라마다 수도가 하나, 이름과 좌표가 온전하다', () => {
  assert.ok(NATIONS_ALL.length >= 190 && REGIONS.length >= 600)
  for (const n of NATIONS_ALL) assert.equal(n.regs.filter((r) => REGIONS[r].cap).length, 1, n.name)
  for (const r of REGIONS) assert.ok(r.name && Math.abs(r.lat) <= 85 && r.lon >= -180 && r.lon <= 195, r.name)
  assert.deepEqual(byCode.kr.regs.map((r) => REGIONS[r].name).sort(), ['강원', '경기', '경남', '경북', '서울', '전남', '전북', '제주', '충남', '충북'])
})

test('국경은 우리나라 공식 입장을 따른다: 크림은 우크라이나 땅', () => {
  const near = REGIONS.filter((r) => NATIONS_ALL[r.nat].code === 'ua').some((r) => Math.hypot(r.lon - 34, r.lat - 45) < 6)
  assert.ok(near)
  assert.ok(!byCode.ru.regs.some((r) => /크림|세바스토폴/.test(REGIONS[r].name)))
})

test('어느 무대든 모든 지역이 땅이나 바다로 이어진다', () => {
  for (const [a, b, stage] of [['kr', 'kp', 'duel'], ['us', 'cn', 'duel'], ['mng', 'bol', 'duel'], ['de', 'ru', 'front'], ['kr', 'bra', 'front'], ['kr', 'ru', 'world']]) {
    const w = mk({ me: byCode[a].i, foe: byCode[b].i, stage }), on = w.reg.filter((r) => r.on).map((r) => r.id), seen = new Set([on[0]]), st = [on[0]]
    while (st.length) { const q = st.pop(); for (const n of [...w.land[q], ...w.sea[q].map((s) => s.to)]) if (!seen.has(n)) { seen.add(n); st.push(n) } }
    assert.equal(seen.size, on.length, `${a} ${b} ${stage}`)
  }
})

test('대량 편성은 자원과 한도 안에서만 되고 다음 주에 움직인다', () => {
  const w = mk(), n = w.nat[w.me], inc = w.income(w.me), before = w.regs(w.me).reduce((a, r) => a + count(r.army), 0), men = n.men
  const made = w.make(w.me, { inf: 9999, arm: 9999 })
  assert.ok(made > 20 && made <= inc.camp + inc.plant)
  assert.ok(n.men >= 0 && n.gear >= 0 && n.men < men)
  assert.equal(w.regs(w.me).reduce((a, r) => a + count(r.army), 0), before + made)
  assert.equal(w.canMake(w.me, 'inf'), 0)
  sound(w)
})

test('훈련소를 키우면 다음 주에 편성 한도와 병력 수입이 늘어난다', () => {
  const w = mk({ foe: byCode.fr.i }), r = w.regs(w.me).find((q) => q.bld.camp < 3), a = w.income(w.me)
  assert.ok(w.build(w.me, r.id, 'camp')); assert.equal(w.build(w.me, r.id, 'plant'), false)
  week(w, false)
  const b = w.income(w.me); assert.ok(b.camp > a.camp && b.men > a.men)
})

test('땅을 빼앗으면 주인과 생산이 바뀌고 부대 수가 맞는다', () => {
  const w = mk(), t = byCode.kp.regs.find((r) => w.plan(w.me, r)), p = w.plan(w.me, t), foe = w.income(w.foe).men
  const all = () => w.reg.reduce((a, r) => a + (r.on ? count(r.army) : 0), 0), n0 = all(), o = w.fight(p, { win: true, stars: 3, by: 'att' })
  assert.equal(w.reg[t].own, w.me); assert.ok(w.income(w.foe).men < foe)
  assert.ok(Math.abs(all() - (n0 - count(o.lossA) - count(o.lossD))) <= 1)
  assert.ok(count(w.reg[t].army) >= 1); sound(w)
})

test('수도와 연결이 끊긴 땅은 포위되어 보급이 줄어든다', () => {
  const w = mk({ foe: byCode.cn.i }), id = byCode.kr.regs.find((r) => REGIONS[r].name === '강원')
  for (const b of [...w.land[id], ...w.sea[id].map((s) => s.to)]) w.reg[b].own = w.foe
  w.reach(); assert.equal(w.reg[id].cut, true); assert.ok(w.fed(w.me, id) < 1)
})

test('전국전은 끝나고, 저장했다가 이어도 상태가 같다', () => {
  const w = mk(); week(w); week(w)
  const s = JSON.parse(JSON.stringify(w.dump())), v = War.load(s)
  assert.deepEqual(v.reg.map((r) => [r.own, r.army, r.bld]), w.reg.map((r) => [r.own, r.army, r.bld]))
  for (let i = 0; i < 60 && !w.over; i += 1) { week(w); sound(w) }
  assert.ok(w.over)
  assert.equal(War.load({ v: 0 }), null)
})

test('세계 전면전: 중립국이 참전하고, 값이 깨지지 않는다', () => {
  const w = mk({ foe: byCode.ru.i, stage: 'world' }), n0 = w.nat.filter((n) => n.side < 0).length
  for (let i = 0; i < 6 && !w.over; i += 1) { week(w); sound(w) }
  assert.ok(w.nat.filter((n) => n.side < 0).length < n0)
  assert.ok(w.share() > 0 && w.share() <= 1)
})

test('편 가르기: 고른 두 나라는 늘 맞선다', () => {
  for (const [a, b] of [['kr', 'jp'], ['kr', 'cn'], ['bra', 'arg']]) { const i = byCode[a].i, j = byCode[b].i, s = sidesFor(i, j, stageNations('world', i, j)); assert.equal(s.get(i), 0); assert.equal(s.get(j), 1) }
})

test('실제 지형: 고도 격자와 해안선을 따르고, 거점은 뭍에 놓인다', () => {
  const n = 32, h = Float32Array.from({ length: n * n }, (_, i) => (i % n) / n * 80), t = new Terrain(7, 3, null, { n, h, rough: 0.2 })
  assert.ok(t.height(900, 300) > t.height(-900, 300) + 25)
  for (const sea of ['west', 'south']) for (const c of [-150, 0, 150]) {
    const m = new Terrain(9, 4, sea, { n, h, rough: 0.2, coast: new Float32Array(n).fill(c) })
    for (const z of m.zones) assert.equal(m.wet(z.x, z.z), !!z.sea, `${sea} ${c} ${z.name}`)
    for (const b of m.bases) assert.equal(m.wet(b.x, b.z), !!b.sea)
    for (const p of m.ports) assert.ok(m.wet(p.x, p.z))
  }
})
