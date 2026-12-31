// 지상 차량 공용 뼈대: 트럭, 궤도 차체, 바퀴 장갑차. 치수는 land-dims.js(공개 제원)에 맞춘다. 앞 +x, 위 +y, 오른쪽 +z(m)
import { Bag, S, both, hatch, periscopes, smokers, machineGun, sight, antenna, grille, headlight, barrel, stowage, towCable } from '../kit.js'
import { hull, skirts, finish, wheelsAt, cab, chassis } from '../ground.js'

export { Bag, S, both, hatch, periscopes, smokers, machineGun, sight, antenna, grille, headlight, barrel, stowage, towCable, hull, skirts, finish, wheelsAt, cab, chassis }

/** 받침다리 */
export const jacks = (b, xs, z) => { for (const x of xs) both((s) => { b.box(x, 1.1, s * (z - 0.12), 0.26, 0.3, 0.44, S.paintDark, { c: 0.03 }); b.cyl(x, 0.62, s * z, 0.08, 0.95, 'y', S.bare, { seg: 12 }); b.cyl(x, 0.08, s * z, 0.25, 0.1, 'y', S.dark, { seg: 18 }) }) }
export const tail = (b, x, z, y = 1.1) => both((s) => b.box(x, y, s * z, 0.05, 0.14, 0.26, S.red))
/** 평평한 배열 레이더 판. 가운데 (x,y), 폭 w, 높이 h, 뒤로 tilt만큼 눕는다. 앞면에 소자 줄무늬 */
export function panel(b, x, y, w, h, tilt = 0.2, { t = 0.22, rows = 7, surf = S.radome } = {}) {
  const c = Math.cos(tilt), s = Math.sin(tilt), rot = [0, 0, tilt]
  b.box(x, y, 0, t, h, w, S.paint, { c: 0.04, rot }); b.box(x + c * (t / 2 + 0.01), y + s * (t / 2 + 0.01), 0, 0.03, h * 0.92, w * 0.94, surf, { c: 0.01, rot })
  if (b.hi) for (let i = 1; i < rows; i += 1) { const v = (i / rows - 0.5) * h * 0.92, d = t / 2 + 0.028; b.box(x + c * d - s * v, y + s * d + c * v, 0, 0.012, 0.025, w * 0.92, S.paintDark, { c: 0, rot }) }
}
/** 짐칸 장비 상자(문·환기구 포함) */
export function shelter(b, x0, x1, y0, y1, W, { vent = true } = {}) {
  const x = (x0 + x1) / 2, h = y1 - y0
  b.box(x, y0 + h / 2, 0, x1 - x0, h, W, S.paint, { c: 0.06 })
  if (!b.hi) return
  both((s) => { for (const u of [0.02, 0.98]) b.box(x0 + (x1 - x0) * u, y0 + h / 2, s * W / 2, 0.08, h * 0.98, 0.06, S.paintDark, { c: 0.01 }); b.box(x, y0 + h * 0.5, s * (W / 2 + 0.005), (x1 - x0) * 0.3, h * 0.8, 0.03, S.paint, { c: 0.01 }); if (vent) { b.box(x + (x1 - x0) * 0.33, y0 + h * 0.7, s * (W / 2 + 0.01), 0.5, 0.36, 0.04, S.dark, { c: 0.01 }); for (let i = 0; i < 5; i += 1) b.box(x + (x1 - x0) * 0.33, y0 + h * 0.7 - 0.13 + i * 0.065, s * (W / 2 + 0.035), 0.5, 0.02, 0.03, S.paintDark, { c: 0 }) } })
  b.box(x0 - 0.02, y0 + h * 0.48, 0, 0.04, h * 0.84, W * 0.42, S.paint, { c: 0.01 }); b.box(x0 - 0.05, y0 + h * 0.5, W * 0.16, 0.04, 0.06, 0.16, S.dark, { c: 0 })
}
/** 덮개천을 씌운 짐칸 */
export function tarp(b, x0, x1, y0, y1, W) {
  const w = W / 2, side = 0.55
  b.box((x0 + x1) / 2, y0 + side / 2, 0, x1 - x0, side, W, S.paint, { c: 0.02 })
  b.sym([[x0 + 0.03, y0 + side - 0.05, w - 0.05], [x0 + 0.03, y1 - 0.42, w - 0.07], [x0 + 0.03, y1 - 0.1, w * 0.72], [x0 + 0.03, y1, w * 0.32], [x1 - 0.03, y0 + side - 0.05, w - 0.05], [x1 - 0.03, y1 - 0.42, w - 0.07], [x1 - 0.03, y1 - 0.1, w * 0.72], [x1 - 0.03, y1, w * 0.32]], S.canvas, { c: 0.03 })
  if (!b.hi) return
  const n = Math.max(3, Math.round((x1 - x0) / 0.8))
  for (let i = 0; i <= n; i += 1) { const x = x0 + 0.08 + (x1 - x0 - 0.16) * i / n; b.tube([[x, y0 + side, w - 0.03], [x, y1 - 0.42, w - 0.05], [x, y1 - 0.08, w * 0.72], [x, y1 + 0.02, 0], [x, y1 - 0.08, -w * 0.72], [x, y1 - 0.42, -w + 0.05], [x, y0 + side, -w + 0.03]], 0.022, S.canvas, 26); both((s) => b.box(x, y0 + side / 2, s * (w + 0.01), 0.06, side, 0.03, S.paintDark, { c: 0 })) }
}
/** 트럭. o: L, W, ax, r, cl(운전실 길이), ch(운전실 지붕 높이), hood(보닛 길이), slope, bed(짐칸 바닥판) */
export function truck(hi, o) {
  const b = new Bag(hi), { L, W, ax } = o, r = o.r ?? 0.6, x1 = L / 2 - 0.26, x0 = -L / 2, h = o.hood ?? 0, y0 = o.y0 ?? 1.12, back = x1 - h - o.cl
  chassis(b, x0, x1 - 0.1, W, y0, ax, r)
  if (h) {
    cab(b, back, x1 - h, W * 0.94, y0, o.ch, { slope: o.slope ?? 0.22 }); const w = W / 2
    b.sym([[x1, y0 - 0.02, w * 0.5], [x1 + 0.04, y0 + 0.62, w * 0.5], [x1 - 0.12, y0 + 0.78, w * 0.46], [x1 - h, y0 + 0.92, w * 0.62], [x1 - h, y0 - 0.02, w * 0.62]], S.paint, { c: 0.04 })
    both((s) => { b.sym([[x1 - 0.05, y0, w * 0.98], [x1 - 0.12, y0 + 0.3, w * 0.98], [x1 - h, y0 + 0.34, w * 0.98], [x1 - h, y0, w * 0.98]], S.paint, { c: 0.05 }); headlight(b, x1 + 0.0, y0 + 0.18, s * w * 0.76) })
    if (hi) for (let i = 0; i < 6; i += 1) b.box(x1 + 0.05, y0 + 0.12 + i * 0.085, 0, 0.03, 0.035, w * 0.86, S.dark, { c: 0 })
    b.box(x1 + 0.14, y0 - 0.1, 0, 0.22, 0.26, W * 0.96, S.paintDark, { c: 0.04 })
  } else cab(b, back, x1, W, y0, o.ch, { slope: o.slope ?? 0.3 })
  if (o.bed !== false) b.box((x0 + back - 0.15) / 2, y0 + 0.26, 0, back - 0.15 - x0, 0.16, W * 0.96, S.paint)
  both((s) => { const m = (Math.max(...ax.filter((x) => x < back)) + back) / 2; b.box(o.tank ?? m, y0 - 0.08, s * (W / 2 - 0.24), o.tl ?? 0.9, 0.52, 0.4, S.paintDark, { c: 0.06 }) }); tail(b, x0 - 0.02, W / 2 - 0.2, y0)
  return { b, back, x0, top: y0 + 0.34, gear: { axles: ax, r, z: W / 2 - 0.23, w: o.tw ?? 0.42 } }
}
/** 궤도 차체. o: L, W, yd(갑판 높이), n(바퀴 수), gl(앞 경사 길이), rear: 뒤 구동, skirt */
export function tracked(hi, o) {
  const b = new Bag(hi), { L, W, yd } = o, tw = o.tw ?? 0.48, r = o.r ?? 0.32
  hull(b, { xf: L / 2, xr: -L / 2, W: W - 0.08, in: W - 2 * tw - 0.24, yd, yn: o.yn ?? 0.98, gl: o.gl ?? 1.5, sf: 0.75, yf: o.yf ?? yd - 0.24, ys: o.ys ?? 1.04, under: 0.75, yb: 0.46 })
  if (o.skirt !== false) skirts(b, W, Math.min(yd - 0.15, 1.45), wheelsAt(-L / 2 + 0.8, L / 2 - 1.4, 5).map((x) => [x - (L - 2.2) / 10, x + (L - 2.2) / 10, 0.05, o.skirt ?? 0.86]))
  both((s) => headlight(b, L / 2 - 0.55, yd - 0.24, s * W * 0.35)); tail(b, -L / 2 - 0.03, W * 0.4, 1.2)
  const far = L / 2 - 0.62, dr = [far, 0.8, 0.28], id = [-far, 0.68, 0.27]
  return { b, gear: { wheels: wheelsAt(o.w0 ?? L / 2 - 1.3, o.w1 ?? -L / 2 + 1.2, o.n ?? 6), r, y: r + 0.11, z: W / 2 - 0.08 - tw / 2, tw, sprocket: o.rear ? [-far, 0.8, 0.28] : dr, idler: o.rear ? [far, 0.76, 0.26] : id, rollers: [1.1, -1.1], ry: 1.0, pads: o.pads } }
}
/** 바퀴 장갑차. o: L, W, H(차체 지붕), ax, nose(앞 경사 길이) */
export function wheeled(hi, o) {
  const b = new Bag(hi), { L, W, H, ax } = o, w = W / 2, r = o.r ?? 0.58, xf = L / 2, n = o.nose ?? 1.6, ys = o.ys ?? 1.3
  b.sym([[xf, ys - 0.1, w * 0.66], [xf - 0.12, ys + 0.12, w * 0.7], [xf - n, H, w * 0.74], [-xf + 0.05, H, w * 0.76], [-xf, ys, w * 0.76], [-xf + 0.25, 0.6, w * 0.6], [xf - 0.75, 0.6, w * 0.58]], S.paint, { c: 0.03 })
  b.sym([[xf - 0.45, ys, w - 0.01], [xf - n - 0.1, H - 0.1, w - (o.in ?? 0.16)], [-xf + 0.04, H - 0.06, w - (o.in ?? 0.16)], [-xf + 0.02, ys, w - 0.01], [-xf + 0.1, ys - 0.12, w - 0.02], [xf - 0.6, ys - 0.12, w - 0.02]], S.paint, { c: 0.03 })
  for (const x of ax) { b.cyl(x, r, 0, 0.1, W - 0.6, 'z', S.dark, { seg: 12 }); if (hi) both((s) => b.box(x, ys - 0.16, s * (w - 0.18), 1.12, 0.05, 0.34, S.paintDark, { c: 0.01 })) }
  both((s) => { headlight(b, xf - 0.3, ys + 0.12, s * w * 0.72); b.box(-xf - 0.01, ys + 0.2, s * w * 0.82, 0.05, 0.1, 0.18, S.red) })
  b.box(-xf - 0.04, (H + 0.75) / 2, 0, 0.12, H - 0.95, W * 0.5, S.paint, { c: 0.04 }); if (hi) b.box(-xf - 0.11, (H + 0.75) / 2, 0.2, 0.04, H * 0.42, W * 0.22, S.paint, { c: 0.02 })
  if (hi) for (let i = 0; i < (o.plates ?? 6); i += 1) { const k = (2 * xf - n - 0.5) / (o.plates ?? 6), x = xf - n - 0.3 - k * (i + 0.5); both((s) => { b.box(x, (H + ys) / 2 - 0.02, s * (w - (o.in ?? 0.16) / 2 + 0.02), k * 0.94, (H - ys) * 0.74, 0.06, S.paint, { c: 0.02, rot: [-s * Math.atan2(o.in ?? 0.16, H - ys), 0, 0] }); for (const u of [-0.4, 0.4]) b.cyl(x + u * k, (H + ys) / 2 + 0.16, s * (w - (o.in ?? 0.16) / 2 + 0.05), 0.02, 0.04, 'z', S.paintDark, { seg: 6 }) }) }
  return { b, w, gear: { axles: ax, r, z: w - 0.24, w: o.tw ?? 0.4 } }
}
/** 기관포 한 문. 0에서 시작해 앞으로 */
export const gun = (g, y, z, len, r, { jacket = 0.35, flash = true } = {}) => { g.cyl(len / 2, y, z, r, len, 'x', S.steel, { seg: 14, r2: r * 0.8 }); g.cyl(len * jacket / 2, y, z, r * 1.9, len * jacket, 'x', S.paint, { seg: 14 }); if (flash) g.cyl(len, y, z, r * 1.7, 0.3, 'x', S.steel, { seg: 12 }) }
/** 미사일 발사관 */
export const tubeAt = (g, x0, len, y, z, r, s = S.paint) => { g.cyl(x0 + len / 2, y, z, r, len, 'x', s, { seg: 18 }); g.cyl(x0 + len + 0.01, y, z, r * 0.9, 0.03, 'x', S.dark, { seg: 16 }); if (g.hi) for (const u of [0.08, 0.5, 0.92]) g.cyl(x0 + len * u, y, z, r * 1.12, 0.06, 'x', S.paintDark, { seg: 16 }) }
/** 날개 달린 미사일(관 없이 보이는 것) */
export const missile = (g, x0, len, y, z, r, s = S.white) => { g.lathe([[x0 + len, 0], [x0 + len * 0.9, r * 0.55], [x0 + len * 0.78, r], [x0, r], [x0 - 0.05, r * 0.7]], s, { pos: [0, y, z], seg: 18 }); for (const a of [0.785, 2.356]) for (const u of [0.05, 0.42]) g.box(x0 + len * u + 0.15, y, z, 0.42, r * 4.2, 0.02, s, { c: 0, rot: [a, 0, 0] }) }
/** 회전하는 안테나: 차체에 붙어 천천히 돈다. 흙먼지는 모형 높이로 칠해지므로 3 m 올려 만들고 그만큼 내려 단다 */
export const rotor = (hi, pos, v, fn) => { const r = new Bag(hi); r.at(0, 3, 0, () => fn(r)); return { geo: r.build(), pos: [pos[0], pos[1] - 3, pos[2]], axis: 'y', v } }
/** 붐·크레인: 점을 잇는 각진 팔 */
export function arm(b, pts, t, surf = S.paint) {
  for (let i = 1; i < pts.length; i += 1) { const [x0, y0, z0] = pts[i - 1], [x1, y1, z1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0); const k = t * (1 - 0.18 * (i - 1)); b.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, L, k, k * 0.8, surf, { c: 0.03, rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)] }); b.cyl(x0, y0, z0, k * 0.62, k * 1.05, 'z', S.paintDark, { seg: 16 }) }
}
/** 불도저 삽날 */
export function blade(b, x, W, y0, h) { b.sym([[x, y0, W / 2], [x + 0.18, y0 + 0.02, W / 2], [x - 0.1, y0 + h * 0.5, W / 2], [x + 0.12, y0 + h, W / 2], [x - 0.02, y0 + h, W / 2], [x - 0.22, y0 + h * 0.5, W / 2]], S.paint, { c: 0.02 }); b.box(x + 0.12, y0 + 0.05, 0, 0.12, 0.14, W, S.steel, { c: 0.01 }); both((s) => b.tube([[x - 0.1, y0 + h * 0.45, s * W * 0.3], [x - 0.6, 0.85, s * W * 0.3]], 0.09, S.paintDark, 3)) }
