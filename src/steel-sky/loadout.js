// 무장 편성: 기체·함정·전차마다 무엇을 몇 발 실을지. 자리 수(칸)는 게임용이며 실제 탑재 규정이 아니다.
// 추가 무장은 각 기종의 공개 항목(data.js의 src, 위키백과 영문판)에 운용·통합이 적힌 것만 넣었다.
import { UNITS } from './data.js'

const w = (name, kind, t, range, dmg, ap, reload, o = {}) => ({ name, kind, t, range, dmg, ap, reload, acc: 0.8, salvo: 1, gap: 0.2, splash: 0, ammo: 0, speed: 420, min: 0, ...o })
const aam = (name, range, dmg, o = {}) => w(name, 'aam', 'A', range, dmg, 50, range > 600 ? 6 : 4, { acc: range > 600 ? 0.8 : 0.86, speed: range > 600 ? 410 : 380, ...o })
const bomb = (name, o = {}) => w(name, 'bomb', 'G', 280, 165, 95, 4, { acc: 0.88, splash: 30, ...o })
/** 비행기에서 쏘는 공대함·장거리 공대지 미사일. slot = 차지하는 칸 */
const ash = (name, o = {}) => w(name, 'agm', 'GS', 1100, 260, 110, 9, { acc: 0.86, speed: 260, splash: 16, slot: 2, min: 160, ...o })
const slam = (name, o = {}) => w(name, 'agm', 'G', 1300, 250, 120, 10, { acc: 0.9, speed: 230, splash: 22, slot: 3, min: 200, ...o })
const pod = (name, o = {}) => w(name, 'agm', 'G', 420, 34, 40, 5, { salvo: 7, gap: 0.09, acc: 0.6, speed: 330, splash: 9, slot: 0.2, step: 7, ...o })

const HE = (q) => ({ ...q, name: q.name.replace('활강포', '활강포 고폭탄'), dmg: q.dmg * 0.95, ap: 42, splash: 13, ammo: 0, barrel: 'main' })
const FAR = (q) => ({ ...q, name: q.name.replace('곡사포', '곡사포 사거리연장탄'), range: Math.round(q.range * 1.28), dmg: q.dmg * 0.82, acc: q.acc - 0.08, ammo: 0, barrel: 'main' })
const ATACMS = w('ATACMS 전술미사일', 'tbm', 'G', 2600, 300, 120, 40, { acc: 0.84, splash: 44, min: 600, speed: 230, slot: 6 })

export const EXTRA = {
  kf21: [], f35: [aam('AIM-9X 공대공미사일', 430, 96)], f22: [bomb('GBU-32 JDAM 유도폭탄', { dmg: 150 })],
  f16: [aam('AIM-9 공대공미사일', 420, 95), ash('하푼 대함미사일')],
  f15: [aam('AIM-9 공대공미사일', 420, 95), slam('SLAM-ER 공대지미사일')],
  f15k: [aam('AIM-9X 공대공미사일', 430, 96), ash('하푼 대함미사일'), slam('SLAM-ER 공대지미사일'), slam('타우러스 KEPD 350', { dmg: 300, ap: 150, range: 1500, slot: 3 })],
  f15ex: [aam('AIM-9X 공대공미사일', 430, 96), bomb('JDAM 유도폭탄'), slam('JASSM 순항미사일', { range: 1500 })],
  f15j: [aam('AAM-5 공대공미사일', 430, 96)],
  typhoon: [bomb('페이브웨이 IV 유도폭탄', { dmg: 130 }), slam('스톰 섀도 순항미사일', { dmg: 290, range: 1500 })],
  rafale: [slam('SCALP 순항미사일', { dmg: 290, range: 1500 }), ash('엑조세 AM39 대함미사일')],
  su35: [w('Kh-31P 대레이더미사일', 'agm', 'G', 980, 140, 90, 8, { acc: 0.84, speed: 390, radarOnly: true, splash: 12 }), bomb('KAB-500 유도폭탄', { dmg: 155 })],
  su57: [slam('Kh-59MK2 공대지미사일', { dmg: 230, slot: 2 })],
  b2: [slam('JASSM 순항미사일', { range: 1500, slot: 1 })],
  a10: [bomb('JDAM 유도폭탄'), aam('AIM-9 공대공미사일', 420, 95)],
  mq9: [bomb('GBU-12 유도폭탄', { dmg: 120 })],
  ah64: [pod('히드라 70 로켓'), aam('스팅어 공대공미사일', 330, 70, { slot: 0.5 })],
  ka52: [pod('S-8 로켓'), aam('이글라-V 공대공미사일', 330, 70, { slot: 0.5 })],
  himars: [ATACMS], m270: [ATACMS],
}

const slot = (q) => q.slot ?? 1
const cache = new Map()

/** 고를 수 있는 무장 묶음들. 한 묶음 안에서 칸을 나눠 쓴다 */
export function racks(id) {
  if (cache.has(id)) return cache.get(id)
  const d = UNITS[id], all = [...d.weapons], out = []
  const extra = d.cls === 'tank' ? [HE(d.weapons[0])] : d.cls === 'spg' ? [FAR(d.weapons[0])] : EXTRA[id] ?? []
  // 덧붙인 무장은 뒤에 넣어 기존 무기 번호(포구 위치)를 지킨다
  for (const q of extra) all.push({ ...q, like: all.findIndex((k) => k.kind === q.kind || (d.dom === 'land' && k.kind !== 'gun')) })
  const row = (i) => ({ i, q: all[i], def: all[i].ammo, slot: slot(all[i]), step: all[i].step ?? 1 })
  const add = (label, idx) => { const items = idx.map(row); if (items.length > 1) out.push({ label, items, cap: Math.round(items.reduce((a, r) => a + r.def * r.slot, 0)) }) }
  const pick = (f) => all.map((q, i) => i).filter((i) => f(all[i]))
  if (d.dom === 'air') add('무장 장착대', pick((q) => q.kind !== 'gun'))
  else if (['tank', 'spg'].includes(d.cls)) add('포탄 적재', pick((q) => ['shell', 'arc'].includes(q.kind)))
  else if (d.cls === 'mlrs') add('발사대', pick((q) => q.kind !== 'gun'))
  else if (d.cls === 'sub') add('어뢰실과 발사관', pick((q) => ['bow'].includes(q.mount)))
  else if (d.dom === 'sea') { add('수직발사대', pick((q) => q.mount === 'vls')) }
  const r = { all, racks: out }
  cache.set(id, r)
  return r
}

export const canLoad = (id) => racks(id).racks.length > 0
/** 저장된 수량(무기 번호 → 발)을 칸 안에 맞춘다 */
export function counts(id, sel) {
  const r = racks(id), n = r.all.map((q) => q.ammo)
  if (!sel) return n
  for (const k of r.racks) { let left = k.cap; for (const it of k.items) { const v = Math.max(0, Math.min(Math.floor(((sel[it.i] ?? it.def) || 0) / it.step) * it.step, Math.floor(left / it.slot + 1e-6))); n[it.i] = v; left -= v * it.slot } }
  return n
}
export const used = (rack, n) => rack.items.reduce((a, r) => a + n[r.i] * r.slot, 0)

/** 편성을 적용한 부대 자료. 기본 편성이면 원래 자료를 그대로 쓴다 */
export function armed(id, sel) {
  const d = UNITS[id]
  if (!sel || !canLoad(id)) return d
  const { all, racks: rk } = racks(id), n = counts(id, sel)
  const cap = rk.reduce((a, k) => a + k.cap, 0), full = rk.reduce((a, k) => a + used(k, n), 0) / cap
  return { ...d, weapons: all.map((q, i) => (n[i] === q.ammo && i < d.weapons.length && !['shell', 'arc'].includes(q.kind) ? q : { ...q, ammo: n[i], ...(['shell', 'arc'].includes(q.kind) ? { barrel: 'main' } : {}) })), ...(d.dom === 'air' && full < 1 ? { fuel: Math.round((d.fuel ?? (d.cls === 'heli' ? 240 : 110)) * (1 + 0.35 * (1 - full))) } : {}) }
}

/** 빠른 편성. 칸을 목적에 맞는 무기로 채운다 */
export const STYLES = { base: '기본', air: '공중 우위', strike: '지상 타격', ship: '대함' }
export function style(id, k) {
  if (k === 'base') return null
  const fit = { air: (q) => q.t.includes('A') || q.t.includes('B'), strike: (q) => q.t.includes('G'), ship: (q) => q.t.includes('S') }[k], sel = {}
  let ok = false
  for (const r of racks(id).racks) {
    const good = r.items.filter((it) => fit(it.q)); if (!good.length) continue
    ok = true
    for (const it of r.items) sel[it.i] = 0
    // 자기방어용으로 다른 종류도 조금 남긴다
    let left = r.cap; const rest = r.items.filter((it) => !good.includes(it) && it.def)[0]
    if (rest && r.cap >= 6) { sel[rest.i] = Math.min(rest.def, Math.ceil(r.cap * 0.2)); left -= sel[rest.i] * rest.slot }
    let i = 0, miss = 0
    while (miss < good.length) { const it = good[i % good.length]; if (it.slot * it.step <= left + 1e-6) { sel[it.i] += it.step; left -= it.slot * it.step; miss = 0 } else miss += 1; i += 1 }
  }
  return ok ? sel : undefined
}
