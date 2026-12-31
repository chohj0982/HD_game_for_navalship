// 자동항법 자료: 공항 활주로와 비행 경로 만들기(순수 계산)
import AIRPORTS from './airports-data.js'

const FT = 0.3048
export const APT = Object.fromEntries(AIRPORTS.map((a) => [a.id, a]))
export const angle = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI }
export const bearing = (ax, az, bx, bz) => (Math.atan2(bx - ax, -(bz - az)) + Math.PI * 2) % (Math.PI * 2)
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

/** 활주로 한쪽 끝: 착륙 시작점(x,z), 반대 끝(fx,fz), 방위, 길이 */
export function ends(id) {
  const a = APT[id]
  return a.rwy.flatMap((r) => {
    const [x0, z0, x1, z1] = r.p
    const A = { x: a.x + x0, z: a.z + z0 }, B = { x: a.x + x1, z: a.z + z1 }
    const mk = (n, s, e) => ({ apt: id, id: n, x: s.x, z: s.z, fx: e.x, fz: e.z, hdg: bearing(s.x, s.z, e.x, e.z), len: dist(s, e), w: r.w, el: a.el })
    return [mk(r.a, A, B), mk(r.b, B, A)]
  })
}
export const end = (id, name) => ends(id).find((e) => e.id === name) ?? ends(id)[0]
/** 바람과 상관없이 산·도심을 피하기 쉬운 기본 활주로 */
const PREF = { RKPK: ['18L', '36L'], RKSI: ['15R', '33L'], RKSS: ['14R', '32L'], RKPC: ['07', '07'], RJFF: ['34R', '16L'], RKNY: ['15', '33'], RKJY: ['17', '17'] }
export const prefDep = (id) => end(id, PREF[id][0])
export const prefArr = (id) => end(id, PREF[id][1])

/** 출발 활주로 → (경유지) → 접근 → 착륙 활주로. floor(x,z,r): 둘레 땅의 가장 높은 곳(m) */
export function plan(dep, arr, craft, { via = [], floor = () => 0, fl, at = null } = {}) {
  const fast = craft.fbw === 'fighter' && !craft.prop
  const u = { x: Math.sin(arr.hdg), z: -Math.cos(arr.hdg) }, side = { x: -u.z, z: u.x }
  const W = []
  if (dep) {
    const d = { x: Math.sin(dep.hdg), z: -Math.cos(dep.hdg) }
    const go = craft.heli ? 1500 : 9000
    const D = { n: dep.id + ' 출발점', x: dep.fx + d.x * go, z: dep.fz + d.z * go, kind: 'dep' }
    W.push(D)
    const next = via[0] ?? arr
    const turn = angle(bearing(D.x, D.z, next.x, next.z) - dep.hdg)
    if (!craft.heli && Math.abs(turn) > 2.0) { const s = Math.sign(turn); W.push({ n: '선회점', x: D.x - d.z * s * 14000 * -1 * -1, z: D.z + d.x * s * 14000, kind: 'dep' }) }
  }
  via.forEach((v, i) => W.push({ n: v.n ?? `경유 ${i + 1}`, x: v.x, z: v.z, kind: 'via' }))
  const tan3 = Math.tan(3 * Math.PI / 180)
  const P = (back, s = 0) => ({ x: arr.x - u.x * back + side.x * s, z: arr.z - u.z * back + side.z * s })
  if (craft.heli) {
    W.push({ n: '접근점', ...P(2500), kind: 'app', alt: arr.el + 150 })
  } else {
    const F = 17000, I = 29000
    const from = W.at(-1) ?? at ?? { x: dep.fx, z: dep.fz }
    const IF = P(I)
    const inb = bearing(from.x, from.z, IF.x, IF.z), rel = angle(inb - arr.hdg)
    const fafAlt = arr.el + F * tan3
    const s = Math.sign((from.x - arr.x) * side.x + (from.z - arr.z) * side.z) || 1
    if (Math.abs(rel) > 2.3) W.push({ n: '순풍 구간', ...P(I - 20000, s * 16000), kind: 'app', alt: fafAlt + 900 })
    if (Math.abs(rel) > 1.2) W.push({ n: '기본 구간', ...P(I + 3000, s * 15000), kind: 'app', alt: fafAlt + 600 })
    W.push({ n: '초기 접근점', ...IF, kind: 'app', alt: fafAlt + 200 })
    W.push({ n: '최종 접근점', ...P(F), kind: 'faf', alt: fafAlt })
  }
  W.push({ n: `${arr.id} 활주로`, x: arr.x, z: arr.z, kind: 'rwy', alt: arr.el + 15 })
  // 산 위를 지날 때는 고도를 올린다
  for (let i = 1; i < W.length - 1; i += 1) {
    const a = W[i - 1], b = W[i]
    if (b.alt == null || b.kind === 'faf') continue
    let top = 0
    const L = dist(a, b), n = Math.max(2, Math.ceil(Math.min(L, 40000) / 1500))
    for (let k = 0; k <= n; k += 1) { const t = 1 - k / n * Math.min(1, 40000 / L); top = Math.max(top, floor(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) }
    b.alt = Math.max(b.alt, top + (craft.heli ? 120 : 350))
  }
  // 뒤로 갈수록 낮아지게 정리
  for (let i = W.length - 3; i >= 0; i -= 1) if (W[i].alt != null && W[i + 1].alt != null) W[i].alt = Math.max(W[i].alt, W[i + 1].alt)
  let total = 0
  const all = dep ? [{ x: dep.fx, z: dep.fz }, ...W] : at ? [at, ...W] : W
  for (let i = 1; i < all.length; i += 1) total += dist(all[i - 1], all[i])
  let top = 0
  for (let i = 1; i < all.length; i += 1) { const a = all[i - 1], b = all[i], n = Math.ceil(dist(a, b) / 2000); for (let k = 0; k <= n; k += 1) top = Math.max(top, floor(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) }
  const want = (fl ?? craft.fl) * 100 * FT
  const fit = craft.heli ? top + 200 : Math.max(top + 500, arr.el + total * (fast ? 0.034 : 0.024))
  const cruise = Math.round(Math.min(want, Math.max(fit, 1200 * (craft.heli ? 0.2 : 1))) / FT / 500) * 500 * FT
  return { dep, arr, wps: W, cruise, total }
}
export { FT }
