// 연료·승객·화물: 공개 제원을 바탕으로 한 어림값(kg). 이륙 무게와 무게중심, 연료 소모를 계산한다.
const KT = 0.514444, G = 9.80665
/** [빈 무게, 연료 최대, 승객 최대, 화물 최대, 최대이륙중량] */
const T = {
  b738: [41413, 20894, 189, 8000, 79010], b748: [220128, 191565, 467, 28000, 447700], b77w: [167800, 145538, 396, 30000, 351500], b789: [128850, 101456, 290, 22000, 259200],
  a223: [37081, 17200, 149, 5000, 70900], a20n: [44300, 18700, 180, 6000, 79000], a21n: [50100, 18500, 220, 8000, 97000], a333: [129400, 109185, 300, 20000, 242000], a359: [142400, 110500, 325, 22000, 283000], a388: [285000, 254000, 525, 30000, 575000],
  p8: [62730, 34000, 9, 0, 85820], e737: [46606, 20000, 10, 0, 77600], kc330: [125000, 111000, 300, 45000, 233000], c130: [34274, 20000, 92, 19000, 74389], c17: [128100, 102000, 102, 77500, 265352],
  kf21: [11800, 6000, 0, 0, 25600], f35: [13290, 8278, 0, 0, 29900], f22: [19700, 8200, 0, 0, 38000], f16: [8570, 3200, 0, 0, 19187], f15: [15694, 10100, 0, 0, 36741], f15ex: [16100, 10100, 0, 0, 36741], f15se: [15694, 5858, 0, 0, 36741], f15j: [12700, 6100, 0, 0, 30845], su57: [18500, 9700, 0, 0, 34000], su35: [19000, 11500, 0, 0, 34500], j20: [17000, 12000, 0, 0, 37000], rafale: [10300, 4700, 0, 0, 24500], typhoon: [11000, 4500, 0, 0, 23500], a10: [11321, 4990, 0, 0, 20900], b2: [71700, 75750, 0, 0, 170600], mq9: [2223, 1769, 0, 0, 4760],
  ah64: [5165, 1108, 0, 0, 10433], ka52: [7700, 1487, 0, 0, 10800], ch47: [11148, 3128, 33, 10800, 22680], uh60: [5675, 1100, 11, 1200, 9979], kuh: [5137, 1100, 9, 900, 8709],
}
T.f15k = T.f15
const HOUR = { ah64: 400, ka52: 500, uh60: 430, kuh: 420, ch47: 1300 } // 헬기 시간당 소모
export const PAX = 95
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const DEF = new Map()

export const limits = (c) => { const t = T[c.id] ?? [c.mass * 0.65, c.mass * 0.3, 0, 0, c.mass * 1.5]; return { oew: t[0], fuel: t[1], pax: t[2], cargo: t[3], mtow: t[4] } }
/** 처음 값: 합치면 기종 자료의 기준 무게가 된다 */
export function standard(c) {
  let d = DEF.get(c.id)
  if (!d) {
    const m = limits(c), rem = c.mass - m.oew, pax = Math.max(0, Math.min(Math.round(m.pax * (c.cls === 'airliner' ? 0.75 : 0.1)), Math.floor(rem * 0.6 / PAX))), r = Math.max(0, rem - pax * PAX), cargo = Math.min(m.cargo, Math.round(r * 0.25)), fuel = clamp(r - cargo, m.fuel * 0.2, m.fuel)
    DEF.set(c.id, d = { fuel: Math.round(fuel), pax, cargo, pos: 0 })
  }
  return { ...d }
}
export const total = (c, l, stores = 0) => limits(c).oew + l.fuel + l.pax * PAX + l.cargo + stores
/** 넘치면 방금 바꾼 항목을 최대이륙중량까지만 */
export function fit(c, l, key, stores = 0) {
  const m = limits(c), o = { ...l }
  for (const k of ['fuel', 'pax', 'cargo']) o[k] = clamp(Math.round(+o[k] || 0), 0, m[k])
  o.fuel = Math.max(o.fuel, Math.round(m.fuel * 0.03)); o.pos = clamp(+o.pos || 0, -1, 1)
  let over = total(c, o, stores) - m.mtow, cut = false
  for (const k of [key, 'fuel', 'cargo', 'pax']) { if (over <= 0 || !(k in o) || k === 'pos') continue; cut = true; const u = k === 'pax' ? PAX : 1, n = Math.min(o[k], Math.ceil(over / u)); o[k] -= n; over -= n * u }
  return { load: o, cut }
}
/** 지금 무게에 맞춘 기종 값. 비행 중 연료가 줄면 다시 부른다 */
export function weigh(o, c, l, stores = 0) {
  const m = total(c, l, stores), k = Math.sqrt(m / c.mass)
  o.mass = m
  if (!c.heli) { o.vref = Math.round(c.vref * k); o.vs = c.vs.map((v) => v * k); o.vr = Math.round(c.vr * k); o.v2 = Math.round(c.v2 * k); o.vclean = Math.round(c.vclean * k) }
  // 짐을 앞뒤로 치우쳐 실으면 무게중심이 움직인다
  const d = clamp(l.pos * 0.06 * c.L * (l.pax * PAX + l.cargo) / m, -c.wb * 0.055, c.wb * 0.055)
  o.trim = d / (c.wb * 0.055); o.pts = c.pts.map((p) => [p[0] + d, p[1], p[2]])
  return o
}
/** 초당 연료 소모(kg). F: 추력 N, wet: 에프터버너 열림 0~1 */
export function burn(c, F, M, wet = 0, n = 1) {
  if (c.heli) return (HOUR[c.id] ?? 450) / 3600 * (0.55 + 0.75 * n)
  if (c.prop) return 7.5e-8 * (c.power ?? 1e6) * (0.12 + 0.88 * n ** 1.5)
  const idle = c.thrust * 0.9e-6
  if (c.fbw === 'fighter' && c.id !== 'b2') { const d = c.id === 'a10' ? 1.05e-5 : 2.2e-5; return Math.max(idle * 1.5, F * (d + (5.3e-5 - d) * wet)) }
  return Math.max(idle, F * (0.9 + 0.7 * M) * 1e-5)
}
/** 준비 화면에 보일 어림값 */
export function preview(c, l, stores = 0, ab = false) {
  const o = weigh(Object.create(c), c, l, stores), m = limits(c)
  if (c.heli) return { mass: o.mass, mtow: m.mtow, hours: l.fuel * 0.9 / (burn(c, 0, 0, 0, 0.55) * 3600), climb: heliClimb(c, o.mass, 1) }
  const V = o.v2 * KT * 0.95, F = (ab && c.ab ? c.ab : c.prop ? Math.min(c.thrust, c.power * 0.8 / (V * 0.7)) : c.thrust * 0.85), a = Math.max(0.3, F / o.mass - G * 0.035 - 0.25)
  const LD = c.cls === 'airliner' ? 17 : c.fbw === 'fighter' ? 8 : 15, Vc = c.prop ? c.climb * KT * 1.35 : c.mach * 300, flow = c.prop ? burn(c, 0, 0, 0, 0.7) : burn(c, o.mass * G / LD, c.mach)
  return { mass: o.mass, mtow: m.mtow, vr: o.vr, vref: Math.round(c.vref * Math.sqrt(Math.max(m.oew, o.mass - l.fuel * 0.6) / c.mass)), run: V * V / (2 * a), range: Vc * l.fuel * 0.88 / flow / 1000 }
}
/** 헬기가 낼 수 있는 최대 상승률(m/s): 무겁고 공기가 옅을수록 줄어든다 */
export const heliClimb = (c, mass, s) => 11 * clamp((limits(c).mtow * 1.13 * s ** 0.8 / mass - 1) / 0.35, -0.4, 1)
