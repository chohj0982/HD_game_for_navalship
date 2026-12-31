// 궤도 계산(화면과 무관). 길이 단위는 지구 반지름, 좌표는 three.js식(+y 북극). 경도 λ의 점은 (cosλ, 0, -sinλ).
export const RE = 6371, MU = 398600.4418, D = Math.PI / 180
const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
/** 그리니치 항성시(rad)와 해 방향. ms: 유닉스 시각 */
export function sky(ms) {
  const d = ms / 86400000 + 2440587.5 - 2451545, th = (280.46061837 + 360.98564736629 * d) % 360 * D
  const g = (357.529 + 0.98560028 * d) * D, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D, e = 23.439 * D
  const x = Math.cos(l), y = Math.cos(e) * Math.sin(l), z = Math.sin(e) * Math.sin(l)
  return { th, sun: [x, z, -y], ra: Math.atan2(y, x) }
}
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973 }
/** 위성 묶음 하나를 낱개 궤도로 푼다. t0: 기준 시각(ms). 위상은 가상 */
export function orbitsOf(s, t0) {
  const a = 1 + (s.hp + s.ha) / 2 / RE, e = (s.ha - s.hp) / 2 / RE / a, n = Math.sqrt(MU / (a * RE) ** 3), h = hash(s.id), S = sky(t0), sso = s.inc > 96 && s.inc < 100, out = []
  for (let i = 0; i < s.n; i += 1) {
    const pl = i % (s.planes ?? 1), row = Math.floor(i / (s.planes ?? 1)), per = Math.ceil(s.n / (s.planes ?? 1))
    if (s.geo !== undefined) { const lon = (s.spread?.[i] ?? s.geo) * D; out.push({ a, e: 0, n, i: 0, raan: 0, w: 0, m0: lon + S.th, t0, geo: lon }); continue }
    // 태양동기궤도는 늘 같은 지방시에 지나도록 해를 기준으로 세운다
    const raan = sso ? S.ra + ((s.kind === 'sar' ? 6 : 10.5) + pl * (s.kind === 'sar' ? 1.2 : 1.6) - 12) * 15 * D : h * TAU + pl * TAU / (s.planes ?? 1)
    out.push({ a, e, n, i: s.inc * D, raan, w: (s.argp ?? (s.ha > 20000 && s.hp < 5000 ? 270 : 60)) * D, m0: (h * 3.7 + row / per + pl / (s.planes ?? 1) / per + (sso ? pl * 0.37 : 0)) * TAU, t0 })
  }
  return out
}
/** 시각 ms의 위치 [x, y, z] */
export function at(o, ms, out = []) {
  const M = o.m0 + o.n * (ms - o.t0) / 1000
  let E = M; for (let k = 0; o.e && k < 8; k += 1) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E))
  return place(o, E, out)
}
export function place(o, E, out = []) {
  const px = o.a * (Math.cos(E) - o.e), py = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E), cw = Math.cos(o.w), sw = Math.sin(o.w), ci = Math.cos(o.i), si = Math.sin(o.i), cO = Math.cos(o.raan), sO = Math.sin(o.raan)
  const u = px * cw - py * sw, v = px * sw + py * cw, X = u * cO - v * ci * sO, Y = u * sO + v * ci * cO
  out[0] = X; out[1] = v * si; out[2] = -Y; return out
}
export const period = (o) => TAU / o.n
export const speed = (o, r) => Math.sqrt(MU * (2 / (r * RE) - 1 / (o.a * RE)))
/** 바로 아래 땅 [경도, 위도](도) */
export function below(p, th) { const r = Math.hypot(...p); return [wrap(Math.atan2(-p[2], p[0]) - th) / D, Math.asin(p[1] / r) / D] }
/** 위성이 볼 수 있는 땅의 각반지름(rad). off: 바로 아래에서 옆으로 눕힐 수 있는 각도, 없으면 지평선까지 */
export function reach(r, off) { const lim = Math.asin(1 / r); if (!off || off >= lim) return Math.acos(1 / r); return Math.asin(r * Math.sin(off)) - off }
const OFF = { eo: 35 * D, sar: 45 * D, plane: 35 * D }
export const offOf = (kind) => OFF[kind]
/** lon·lat 위를 다음에 언제 지나는가(초). 하루 안에 없으면 null */
export function nextPass(o, kind, lon, lat, ms, span = 86400) {
  const la = lat * D, p = []; if (o.geo !== undefined) return null
  for (let s = 0; s < span; s += 20) {
    at(o, ms + s * 1000, p); const th = sky(ms + s * 1000).th, r = Math.hypot(...p), g = lon * D + th, c = (Math.cos(la) * Math.cos(g) * p[0] + Math.sin(la) * p[1] - Math.cos(la) * Math.sin(g) * p[2]) / r
    if (Math.acos(Math.min(1, c)) < reach(r, offOf(kind))) return s
  }
  return null
}
/** 지구 그림자 속인가 */
export function shaded(p, sun) { const d = p[0] * sun[0] + p[1] * sun[1] + p[2] * sun[2]; return d < 0 && Math.hypot(p[0] - sun[0] * d, p[1] - sun[1] * d, p[2] - sun[2] * d) < 1 }
