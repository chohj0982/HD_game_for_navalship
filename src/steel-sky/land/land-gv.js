// 공병·보급 차량, 바퀴 장갑차, 자주포·로켓·지대함 발사차
import { Bag, S, both, hatch, periscopes, smokers, machineGun, sight, antenna, grille, barrel, stowage, towCable, finish, jacks, panel, shelter, tarp, truck, tracked, wheeled, wheelsAt, gun, tubeAt, arm, blade } from './land-kit.js'

const eye = (t, x, y, z) => { t.box(x, y, z, 0.42, 0.28, 0.36, S.paint, { c: 0.05 }); t.box(x + 0.215, y + 0.01, z, 0.02, 0.17, 0.24, S.lens, { c: 0 }) }
const mgT = (hi) => { const t = new Bag(hi); t.cyl(0, 0.05, 0, 0.46, 0.14, 'y', S.paint, { seg: 26 }); hatch(t, 0, 0.12, 0, 0.34); periscopes(t, 0, 0.1, 0, 0.44, 8, -2.8, 2.8); machineGun(t, 0.36, 0.1, 0); return t }
/** 총탑만 있는 차량을 마무리 */
const crew = (hi, b, gear, x, y, z = 0) => finish(hi, b, mgT(hi), [x, y, z], null, null, 1.4, gear, { ports: [[['t', 1.85, 0.5, 0]]] })

// ---- 공병·정비·보급 ----
/** K600 장애물개척전차: 앞 지뢰제거쟁기, 오른쪽에 접힌 굴삭 팔 */
const k600 = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.4, W: 3.6, yd: 1.55, n: 6, gl: 1.9, tw: 0.62, rear: true, skirt: 0.8 })
  b.sym([[1.9, 1.5, 1.35], [1.35, 2.35, 1.2], [-2.3, 2.4, 1.2], [-2.4, 1.5, 1.35]], S.paint, { c: 0.05 }); hatch(b, 0.9, 2.38, -0.75, 0.32); periscopes(b, 0.9, 2.36, -0.75, 0.44, 7, -2, 2); grille(b, -2.9, 1.57, 0, 0.9, 2.4, 10); both((s) => smokers(b, 1.1, 2.1, s * 1.25, s * 0.5, 4, 2)); antenna(b, -2.1, 2.4, -0.9)
  // 지뢰제거쟁기: 갈퀴날과 양옆 날개판
  both((s) => { b.poly([[4.75, 0.25, s * 0.15], [4.15, 0.25, s * 1.85], [4.85, 1.05, s * 0.15], [4.25, 1.05, s * 1.85], [4.65, 0.25, s * 0.15], [4.05, 0.25, s * 1.85], [4.7, 1.05, s * 0.15], [4.1, 1.05, s * 1.85]], S.paint, { c: 0.02 }); for (let i = 0; i < 7; i += 1) { const u = i / 6, x = 4.78 - u * 0.6, z = s * (0.2 + u * 1.6); b.poly([[x, 0.35, z - 0.04], [x, 0.35, z + 0.04], [x + 0.42, 0.02, z - 0.03], [x + 0.42, 0.02, z + 0.03], [x - 0.02, 0.1, z - 0.04], [x - 0.02, 0.1, z + 0.04]], S.steel, { c: 0 }) } b.tube([[4.3, 0.75, s * 0.8], [3.2, 1.2, s * 0.8]], 0.12, S.paintDark, 3) })
  // 굴삭 팔
  b.cyl(1.7, 1.95, 1.2, 0.36, 0.8, 'y', S.paintDark, { seg: 22 }); arm(b, [[1.7, 2.35, 1.2], [-1.6, 3.15, 1.2], [0.7, 2.65, 1.2]], 0.42); b.poly([[0.6, 2.2, 0.85], [1.35, 2.25, 0.85], [1.3, 2.75, 0.85], [0.6, 2.8, 0.85], [0.6, 2.2, 1.55], [1.35, 2.25, 1.55], [1.3, 2.75, 1.55], [0.6, 2.8, 1.55]], S.paintDark, { c: 0.03 }); b.cyl(0.2, 2.62, 1.2, 0.07, 1.8, 'x', S.bare, { seg: 12, rot: [0, 0, -0.24] })
  return crew(hi, b, gear, -0.6, 2.4, -0.1)
}
/** M1150: 전폭 지뢰쟁기, 낮은 상부 구조, 뒤쪽 지뢰제거선 상자 두 개 */
const m1150 = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.92, W: 3.66, yd: 1.42, n: 7, gl: 2.2, tw: 0.62, r: 0.33, rear: true, skirt: 0.66 })
  b.sym([[1.7, 1.4, 1.1], [0.9, 2.15, 1.2], [-1.4, 2.2, 1.25], [-1.5, 1.4, 1.35], [1.0, 1.4, 1.35]], S.paint, { c: 0.05 }); hatch(b, 0.1, 2.18, 0.7, 0.32); hatch(b, 2.5, 1.36, 0, 0.32); both((s) => { smokers(b, 0.8, 1.9, s * 1.25, s * 0.5, 4, 2); for (let i = 0; i < 4; i += 1) b.box(0.4 - i * 0.55, 1.82, s * 1.34, 0.5, 0.44, 0.12, S.paint, { c: 0.02, rot: [-s * 0.12, 0, 0] }) })
  both((s) => { b.box(-2.45, 1.98, s * 0.78, 1.7, 0.95, 1.05, S.paint, { c: 0.04 }); if (hi) for (const u of [-0.7, 0, 0.7]) b.box(-2.45 + u, 1.98, s * 0.78, 0.08, 1.0, 1.1, S.paintDark, { c: 0.01 }); b.poly([[4.5, 0.15, s * 0.05], [4.05, 0.15, s * 2.15], [4.7, 1.1, s * 0.05], [4.25, 1.1, s * 2.15], [4.35, 0.15, s * 0.05], [3.9, 0.15, s * 2.15], [4.55, 1.1, s * 0.05], [4.1, 1.1, s * 2.15]], S.paint, { c: 0.02 }); for (let i = 0; i < 9; i += 1) { const u = i / 8, x = 4.45 - u * 0.42; b.poly([[x, 0.3, s * (0.12 + u * 1.95) - 0.035], [x, 0.3, s * (0.12 + u * 1.95) + 0.035], [x + 0.45, 0.02, s * (0.12 + u * 1.95) - 0.025], [x + 0.45, 0.02, s * (0.12 + u * 1.95) + 0.025]].concat([[x - 0.05, 0.08, s * (0.12 + u * 1.95)]]), S.steel, { c: 0 }) } b.tube([[4.2, 0.8, s * 1.0], [3.2, 1.05, s * 1.0]], 0.12, S.paintDark, 3); b.cyl(-3.5, 1.75, s * 1.45, 0.04, 0.75, 'y', S.amber, { seg: 10 }) })
  antenna(b, -1.2, 2.2, 0.9); return crew(hi, b, gear, -0.45, 2.2, -0.55)
}
/** M88: 높은 상자형 상부와 앞으로 눕힌 A자 붐, 앞 삽날 */
const m88 = (hi) => {
  const { b, gear } = tracked(hi, { L: 8.0, W: 3.43, yd: 1.6, n: 6, gl: 1.3, tw: 0.62, r: 0.33, rear: true, skirt: 0.9 })
  b.sym([[2.95, 1.55, 1.5], [2.6, 2.6, 1.42], [-0.9, 2.68, 1.42], [-1.0, 1.55, 1.55]], S.paint, { c: 0.06 }); both((s) => { b.box(-2.4, 1.85, s * 1.25, 2.6, 0.55, 0.6, S.paint, { c: 0.04 }); if (hi) { b.box(1.3, 2.1, s * 1.49, 0.8, 0.75, 0.05, S.paint, { c: 0.02 }); for (let i = 0; i < 3; i += 1) b.box(-1.6 - i * 0.8, 1.85, s * 1.56, 0.7, 0.42, 0.03, S.paint, { c: 0.01 }) } b.box(2.84, 2.2, s * 0.75, 0.05, 0.22, 0.6, S.glass, { c: 0.01, rot: [0, 0, 0.32] }) })
  blade(b, 4.05, 3.1, 0.35, 0.85); grille(b, -2.6, 1.64, 0, 2.2, 1.6, 14)
  both((s) => { b.tube([[2.5, 2.0, s * 1.5], [-0.4, 3.0, s * 1.12]], 0.1, S.paint, 2); b.tube([[-0.4, 3.0, s * 1.12], [-3.4, 2.75, s * 0.3]], 0.1, S.paint, 2); b.sphere(-0.4, 3.0, s * 1.12, 0.13, S.paintDark) }); b.box(-3.4, 2.75, 0, 0.35, 0.3, 0.8, S.paintDark, { c: 0.04 }); for (const z of [-0.12, 0.12]) b.cyl(-3.4, 2.72, z, 0.2, 0.08, 'z', S.steel, { seg: 20 }); b.tube([[-3.3, 2.7, 0], [-1.0, 2.75, 0]], 0.03, S.steel, 4)
  hatch(b, 1.9, 2.66, -0.8, 0.3); hatch(b, 1.9, 2.66, 0.8, 0.3); towCable(b, [[-1.2, 1.7, 1.62], [-2.4, 1.6, 1.66], [-3.6, 1.7, 1.6]]); antenna(b, -0.7, 2.68, 1.1); return crew(hi, b, gear, 0.75, 2.68, 0)
}
/** 뷔펠: 왼쪽 앞에 치우친 승무원실, 오른쪽에 뒤로 눕힌 굵은 크레인 */
const bpz3 = (hi) => {
  const { b, gear } = tracked(hi, { L: 8.6, W: 3.54, yd: 1.5, n: 7, gl: 1.5, tw: 0.63, r: 0.34, rear: true, skirt: 0.75 })
  b.poly([[3.1, 1.5, -1.62], [2.3, 2.45, -1.5], [-1.3, 2.5, -1.5], [-1.5, 1.5, -1.62], [3.1, 1.5, 0.45], [2.3, 2.45, 0.4], [-1.3, 2.5, 0.4], [-1.5, 1.5, 0.45]], S.paint, { c: 0.05 }); for (const z of [-1.1, -0.2]) hatch(b, 1.3, 2.48, z, 0.31); periscopes(b, 1.3, 2.46, -1.1, 0.43, 5, -1.4, 1.4); b.box(2.72, 2.04, -0.6, 0.06, 0.24, 1.2, S.glass, { c: 0.01, rot: [0, 0, 0.7] })
  blade(b, 4.3, 3.4, 0.3, 0.9); b.cyl(2.0, 1.95, 1.1, 0.5, 0.9, 'y', S.paintDark, { seg: 26 }); arm(b, [[2.0, 2.6, 1.1], [-3.6, 2.75, 1.1]], 0.58); arm(b, [[-3.4, 2.75, 1.1], [-3.95, 2.68, 1.1]], 0.42, S.paintDark); b.cyl(0.2, 2.32, 1.1, 0.11, 2.4, 'x', S.bare, { seg: 14 }); b.box(-4.0, 2.4, 1.1, 0.16, 0.36, 0.2, S.steel, { c: 0.03 })
  grille(b, -2.9, 1.52, -0.3, 1.8, 2.0, 12); b.box(-2.7, 1.72, -0.3, 1.8, 0.35, 1.5, S.paintDark, { c: 0.04 }); smokers(b, 2.0, 2.0, -1.62, -0.5, 4, 2); antenna(b, -1.1, 2.5, -1.2); towCable(b, [[2.4, 1.6, -1.72], [0.5, 1.5, -1.76], [-1.5, 1.6, -1.72]]); return crew(hi, b, gear, 0.1, 2.5, -0.5)
}
/** K10 탄약운반장갑차: K9 차체 위의 큰 상자와 앞으로 뻗는 송탄 컨베이어 */
const k10 = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.44, W: 3.4, yd: 1.5, n: 6, gl: 1.55, tw: 0.55, r: 0.35, skirt: false, pads: true })
  b.sym([[1.55, 1.45, 1.35], [1.35, 2.95, 1.2], [-3.5, 2.95, 1.25], [-3.6, 1.45, 1.42]], S.paint, { c: 0.05 }); both((s) => { b.box(-1.0, 2.1, s * 1.42, 2.6, 0.9, 0.12, S.paint, { c: 0.03, rot: [-s * 0.1, 0, 0] }); if (hi) for (let i = 0; i < 4; i += 1) b.box(-1.95 + i * 0.64, 2.1, s * 1.5, 0.56, 0.78, 0.03, S.paint, { c: 0.01, rot: [-s * 0.1, 0, 0] }); smokers(b, 1.4, 2.55, s * 1.1, s * 0.4, 3, 2) })
  b.sym([[1.4, 1.75, 0.38], [1.4, 2.3, 0.38], [3.3, 2.05, 0.3], [3.3, 1.7, 0.3]], S.paint, { c: 0.03 }); b.box(3.32, 1.87, 0, 0.05, 0.28, 0.46, S.dark, { c: 0.01 }); if (hi) for (let i = 0; i < 6; i += 1) b.box(1.65 + i * 0.28, 2.26 - i * 0.036, 0, 0.05, 0.04, 0.7, S.paintDark, { c: 0 })
  hatch(b, 2.0, 1.5, 0.95, 0.3); periscopes(b, 2.0, 1.48, 0.95, 0.42, 3, -0.6, 0.6); grille(b, 1.95, 1.51, -0.95, 1.0, 0.9, 10); hatch(b, -0.6, 2.95, -0.6, 0.31); b.box(-3.68, 2.1, 0, 0.08, 1.2, 1.5, S.paint, { c: 0.03 }); antenna(b, -3.2, 2.95, 1.0); return crew(hi, b, gear, 0.35, 2.96, 0.55)
}
const hemtt = (hi) => { const { b, back, top: y, x0, gear } = truck(hi, { L: 10.39, W: 2.44, ax: [3.9, 2.45, -2.35, -3.85], r: 0.64, cl: 1.75, ch: 2.6, slope: 0.18 }); shelter(b, back - 1.35, back - 0.2, y - 0.1, y + 0.75, 2.2, { vent: false }); b.cyl(back - 0.8, y + 0.95, 0.85, 0.12, 1.1, 'y', S.dark, { seg: 14 }); crates(b, x0 + 0.5, back - 1.6, y, 2.4); b.cyl(x0 + 0.25, y + 0.3, -0.7, 0.24, 0.5, 'y', S.paintDark, { seg: 18 }); arm(b, [[x0 + 0.25, y + 0.55, -0.7], [x0 + 0.35, y + 1.75, -0.7], [x0 + 2.6, y + 1.7, -0.7]], 0.24); return finish(hi, b, null, null, null, null, 0, gear) }
/** 난간 있는 짐칸에 묶어 둔 상자들 */
function crates(b, x0, x1, y, W) {
  b.box((x0 + x1) / 2, y + 0.04, 0, x1 - x0, 0.1, W, S.paint); both((s) => { for (let i = 0; i < 3; i += 1) b.box((x0 + x1) / 2, y + 0.22 + i * 0.2, s * (W / 2 - 0.03), x1 - x0, 0.12, 0.04, S.paint, { c: 0.01 }); const n = 5; for (let i = 0; i <= n; i += 1) b.box(x0 + (x1 - x0) * i / n, y + 0.36, s * (W / 2), 0.07, 0.72, 0.05, S.paintDark, { c: 0 }) })
  const n = Math.floor((x1 - x0) / 1.15); for (let i = 0; i < n; i += 1) both((s) => { const x = x0 + 0.65 + i * (x1 - x0 - 0.2) / n, h = 0.75 + ((i * 7 + (s > 0 ? 3 : 0)) % 4) * 0.12; b.box(x, y + 0.1 + h / 2, s * 0.52, 1.0, h, 0.94, i % 2 ? S.canvas : S.paintDark, { c: 0.03 }); if (b.hi) for (const u of [-0.28, 0.28]) b.box(x + u, y + 0.1 + h / 2, s * 0.52, 0.05, h + 0.03, 0.97, S.dark, { c: 0 }) })
}
const cargo = (o) => (hi) => { const { b, back, top: y, x0, gear } = truck(hi, o); tarp(b, x0 + 0.05, back - (o.gap ?? 0.35), y, o.th, o.W * 0.98); if (hi) b.cyl(back - 0.18, y + 0.3, 0.7, 0.4, 0.26, 'x', S.rubber, { seg: 24 }); return finish(hi, b, null, null, null, null, 0, gear) }
const k711 = cargo({ L: 7.7, W: 2.48, ax: [2.55, -1.45, -2.75], r: 0.55, hood: 1.55, cl: 1.4, ch: 2.55, slope: 0.15, th: 3.0, y0: 1.05, tw: 0.36 })
const ural = cargo({ L: 7.37, W: 2.5, ax: [2.3, -1.25, -2.65], r: 0.6, hood: 1.5, cl: 1.35, ch: 2.68, slope: 0.2, th: 3.1, y0: 1.12 })

// ---- 바퀴 장갑차·중장갑차 ----
/** 원격사격대 */
const rws = (hi, b, gear, p, w = 'mg') => { const t = new Bag(hi); t.cyl(0, 0.08, 0, 0.3, 0.18, 'y', S.paintDark, { seg: 20 }); both((s) => t.box(-0.02, 0.4, s * 0.22, 0.34, 0.5, 0.06, S.paint, { c: 0.02 })); eye(t, 0.05, 0.58, 0.42); t.box(-0.05, 0.42, -0.4, 0.42, 0.3, 0.22, S.paintDark, { c: 0.02 }); const g = new Bag(hi); g.box(0.1, 0, 0, 0.6, 0.18, 0.16, S.steel); if (w === 'agl') { g.cyl(0.62, 0, 0, 0.045, 0.5, 'x', S.steel, { seg: 12 }) } else { g.cyl(0.95, 0, 0, 0.026, 1.15, 'x', S.steel, { seg: 10 }); g.cyl(1.5, 0, 0, 0.04, 0.16, 'x', S.steel, { seg: 10 }) } return finish(hi, b, t, p, g, [0, 0.5, 0], w === 'agl' ? 0.9 : 1.6, gear) }
const k808 = (hi) => { const { b, gear } = wheeled(hi, { L: 7.2, W: 2.7, H: 2.05, ax: [2.6, 1.2, -0.95, -2.35], nose: 1.9, ys: 1.25 }); hatch(b, 1.45, 2.05, -0.55, 0.3); periscopes(b, 1.45, 2.03, -0.55, 0.42, 3, -0.6, 0.6); grille(b, 1.35, 2.06, 0.55, 1.0, 0.8, 9); hatch(b, -2.1, 2.06, 0.4, 0.38); hatch(b, -2.1, 2.06, -0.4, 0.38); both((s) => smokers(b, 0.9, 1.95, s * 1.02, s * 0.6, 3, 2)); antenna(b, -3.0, 2.05, 0.8); return rws(hi, b, gear, [0.2, 2.05, 0.15]) }
/** 스트라이커: 둘레에 붙인 철망형 부가장갑은 생략한 기본형 */
const stryker = (hi) => { const { b, gear } = wheeled(hi, { L: 6.95, W: 2.72, H: 2.08, ax: [2.35, 1.1, -0.85, -2.1], nose: 2.3, ys: 1.3, r: 0.54, plates: 7, in: 0.22 }); hatch(b, 1.25, 2.02, -0.6, 0.3); periscopes(b, 1.25, 2.0, -0.6, 0.42, 3, -0.6, 0.6); grille(b, 1.0, 2.07, 0.6, 1.1, 0.8, 9); hatch(b, -0.6, 2.09, -0.55, 0.3); hatch(b, -2.3, 2.09, 0.42, 0.42); hatch(b, -2.3, 2.09, -0.42, 0.42); both((s) => { stowage(b, -2.4, 1.55, s * 1.38, 1.5, 0.4, 0.24); smokers(b, 0.6, 2.0, s * 1.0, s * 0.7, 4, 1) }); antenna(b, -3.0, 2.08, -0.8); return rws(hi, b, gear, [0.15, 2.08, 0.1]) }
/** 복서: 뒤쪽 임무 모듈이 상자처럼 얹힌 큰 차체 */
const boxer = (hi) => {
  const { b, gear } = wheeled(hi, { L: 7.88, W: 2.99, H: 2.1, ax: [2.85, 1.4, -1.1, -2.55], nose: 1.8, ys: 1.35, r: 0.64, plates: 0, in: 0.12, tw: 0.44 }); b.sym([[0.95, 1.5, 1.49], [0.8, 2.34, 1.32], [-3.75, 2.36, 1.32], [-3.86, 1.45, 1.49]], S.paint, { c: 0.04 }); if (hi) both((s) => { for (let i = 0; i < 5; i += 1) b.box(0.35 - i * 0.92, 1.92, s * 1.43, 0.86, 0.7, 0.07, S.paint, { c: 0.02, rot: [-s * 0.2, 0, 0] }); b.box(0.98, 1.92, s * 1.3, 0.05, 0.85, 0.1, S.dark, { c: 0 }) })
  hatch(b, 1.75, 2.1, 0.65, 0.31); periscopes(b, 1.75, 2.08, 0.65, 0.43, 3, -0.6, 0.6); grille(b, 1.7, 2.11, -0.6, 1.1, 0.95, 10); hatch(b, -2.6, 2.37, 0, 0.45); hatch(b, -0.5, 2.36, -0.7, 0.31); both((s) => smokers(b, 0.75, 2.2, s * 1.25, s * 0.6, 4, 2)); antenna(b, -3.4, 2.36, 1.0); antenna(b, -3.4, 2.36, -1.0); return rws(hi, b, gear, [0.1, 2.36, 0.25], 'agl')
}
/** 105mm 바퀴 전차: 뒤쪽 포탑에 긴 포신 */
const gunCar = (hi, o) => {
  const { b, gear } = wheeled(hi, o), x = o.L / 2 - (o.nose ?? 1.6) - 0.4; hatch(b, x, o.H, o.dz, 0.3); periscopes(b, x, o.H - 0.02, o.dz, 0.42, 3, -0.6, 0.6); grille(b, x, o.H + 0.01, -o.dz, 1.0, 0.85, 9)
  const t = new Bag(hi); t.cyl(0, 0.03, 0, 1.0, 0.1, 'y', S.dark, { seg: 28 }); t.sym([[1.35, 0.1, 0.36], [1.1, 0.72, 0.4], [0.75, 0.06, 1.0], [0.5, 0.78, 0.86], [-1.3, 0.06, 1.08], [-1.35, 0.78, 0.92], [-1.8, 0.14, 0.85], [-1.75, 0.72, 0.75]], S.paint, { c: 0.03 })
  both((s) => { t.poly([[1.5, 0.35, s * 0.36], [0.95, 0.74, s * 0.4], [1.05, 0.08, s * 0.36], [0.9, 0.34, s * 1.12], [0.45, 0.76, s * 0.92], [0.5, 0.06, s * 1.02]], S.paint, { c: 0.02 }); smokers(t, -0.3, 0.55, s * 1.05, s * 0.9, 4, 1); stowage(t, -1.95, 0.15, s * 0.5, 0.4, 0.4, 0.6) }); eye(t, 0.35, 0.9, 0.42); sight(t, -0.1, 0.78, -0.42, 0.48, 0.18); hatch(t, -0.6, 0.78, 0.42, 0.31); hatch(t, -0.6, 0.78, -0.42, 0.31); periscopes(t, -0.6, 0.76, 0.42, 0.42, 6, -2, 2); machineGun(t, -0.2, 0.8, 0.45); antenna(t, -1.6, 0.72, 0.6); antenna(t, -1.6, 0.72, -0.6)
  const g = new Bag(hi); g.box(0.1, 0, 0, 0.7, 0.42, 0.56, S.paint, { c: 0.06 }); g.at(0.4, 0, 0, () => barrel(g, o.gun, 0.066, { evac: 0.55, sleeve: true, brake: !!o.brake, mrs: false })); return finish(hi, b, t, [o.tx, o.H + 0.02, 0], g, [1.05, 0.4, 0], o.gun + 0.6, gear)
}
const type16 = (hi) => gunCar(hi, { L: 7.6, W: 2.98, H: 1.72, ax: [2.65, 1.25, -1.1, -2.5], nose: 2.1, ys: 1.2, r: 0.58, dz: 0.6, tx: -0.9, gun: 5.0, brake: true })
const ztl11 = (hi) => gunCar(hi, { L: 7.9, W: 3.0, H: 1.88, ax: [2.85, 1.4, -1.1, -2.55], nose: 2.0, ys: 1.3, r: 0.6, dz: -0.6, tx: -0.85, gun: 4.9 })
/** 나메르: 메르카바 차체의 포탑 없는 중장갑차 */
const namer = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.6, W: 3.72, yd: 1.75, n: 6, gl: 2.3, tw: 0.62, r: 0.38, skirt: 0.72 }); b.sym([[1.3, 1.7, 1.45], [0.75, 2.28, 1.3], [-3.4, 2.32, 1.3], [-3.7, 1.7, 1.55]], S.paint, { c: 0.06 }); both((s) => { for (let i = 0; i < 5; i += 1) b.box(0.55 - i * 0.92, 2.0, s * 1.5, 0.88, 0.5, 0.12, S.paint, { c: 0.03, rot: [-s * 0.32, 0, 0] }); smokers(b, 0.6, 2.2, s * 1.2, s * 0.6, 4, 2); stowage(b, -3.95, 1.2, s * 1.0, 0.4, 0.6, 0.7) })
  hatch(b, 0.0, 2.32, -0.8, 0.33); periscopes(b, 0, 2.3, -0.8, 0.45, 7, -2, 2); hatch(b, -1.6, 2.33, 0.7, 0.33); hatch(b, -2.7, 2.33, 0, 0.42); grille(b, 1.7, 1.72, 0.8, 1.1, 0.95, 10); antenna(b, -3.2, 2.3, 1.1); antenna(b, -3.2, 2.3, -1.1); return rws(hi, b, gear, [-0.2, 2.32, 0.4])
}
/** BMPT 터미네이터: 전차 차체 위에 쌍열 30mm와 양옆 유도탄 발사관 */
const bmpt = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.0, W: 3.46, yd: 1.42, n: 6, gl: 2.0, tw: 0.58, r: 0.37, rear: true, skirt: 0.72 }); hatch(b, 1.55, 1.44, 0, 0.32); grille(b, -2.75, 1.44, 0, 1.1, 2.0, 11); both((s) => b.cyl(-3.2, 1.62, s * 1.1, 0.24, 1.1, 'z', S.paintDark, { seg: 20 })); for (let i = 0; i < 5; i += 1) both((s) => b.box(2.55 - (i % 2) * 0.35, 1.2 + (i % 2) * 0.12, s * (0.25 + i * 0.22), 0.32, 0.16, 0.2, S.paint, { c: 0.02, rot: [0, 0, -0.36] }))
  const t = new Bag(hi); t.cyl(0, 0.05, 0, 1.15, 0.14, 'y', S.dark, { seg: 32 }); t.sym([[1.05, 0.1, 0.62], [0.8, 0.62, 0.62], [0.55, 0.08, 1.18], [0.3, 0.66, 1.0], [-1.25, 0.08, 1.18], [-1.3, 0.66, 1.0]], S.paint, { c: 0.04 }); both((s) => { t.box(-0.35, 0.95, s * 0.62, 1.3, 0.6, 0.3, S.paint, { c: 0.04 }); smokers(t, 0.55, 0.5, s * 1.05, s * 0.7, 3, 2) }); t.box(-0.75, 1.3, 0, 0.9, 0.36, 1.0, S.paint, { c: 0.05 }); eye(t, 0.55, 0.88, -0.75); sight(t, -0.6, 1.48, 0.28, 0.42, 0.18); antenna(t, -1.2, 0.7, 0.8)
  const g = new Bag(hi), at = []; both((s) => { g.box(0, 0, s * 0.16, 0.9, 0.3, 0.26, S.paintDark, { c: 0.03 }); g.at(0.4, 0, s * 0.16, () => gun(g, 0, 0, 2.75, 0.034)); for (const y of [-0.02, 0.24]) { tubeAt(g, -0.75, 1.75, y, s * 1.12, 0.1); at.push(['g', 1.05, y, s * 1.12]) } g.box(0, 0.11, s * 0.94, 0.6, 0.46, 0.14, S.paintDark, { c: 0.02 }) }); return finish(hi, b, t, [-0.15, 1.46, 0], g, [0.2, 0.96, 0], 3.3, gear, { ports: [[1, -1].map((s) => ['g', 3.3, 0, s * 0.16]), at] })
}

// ---- 포병·로켓·지대함 ----
/** M109A7: 브래들리 계열 차체, 뒤로 물린 각진 포탑 */
const m109 = (hi) => {
  const { b, gear } = tracked(hi, { L: 6.9, W: 3.4, yd: 1.6, n: 7, gl: 1.5, tw: 0.5, r: 0.31, skirt: 1.0, pads: true }); hatch(b, 1.8, 1.6, -0.85, 0.3); periscopes(b, 1.8, 1.58, -0.85, 0.42, 3, -0.6, 0.6); grille(b, 1.75, 1.61, 0.75, 1.1, 0.95, 11); both((s) => b.tube([[2.9, 1.4, s * 0.34], [3.0, 2.1, s * 0.1]], 0.035, S.paint, 4)); b.torus(3.0, 2.2, 0, 0.15, 0.035, 'x', S.paint)
  const t = new Bag(hi); t.sym([[1.55, 0.05, 1.1], [1.25, 1.05, 0.9], [0.95, 0.03, 1.55], [0.7, 1.32, 1.22], [-2.35, 0.03, 1.55], [-2.35, 1.32, 1.25]], S.paint, { c: 0.05 }); t.box(-2.7, 0.55, 0, 0.75, 0.85, 2.3, S.paint, { c: 0.05 }); both((s) => { t.box(-0.6, 0.6, s * 1.46, 1.3, 0.7, 0.1, S.paint, { c: 0.02, rot: [-s * 0.25, 0, 0] }); smokers(t, 1.15, 0.7, s * 1.2, s * 0.5, 4, 1); stowage(t, -1.7, 0.2, s * 1.62, 1.0, 0.5, 0.26) }); hatch(t, -0.5, 1.4, 0.65, 0.33); periscopes(t, -0.5, 1.34, 0.65, 0.42, 6, -2, 2); hatch(t, -0.5, 1.33, -0.65, 0.31); machineGun(t, -0.05, 1.36, 0.65); antenna(t, -2.1, 1.32, 1.0); antenna(t, -2.1, 1.32, -1.0)
  const g = new Bag(hi); g.box(0.1, 0, 0, 0.9, 0.62, 0.72, S.paint, { c: 0.1 }); g.cyl(0.75, 0, 0, 0.2, 0.8, 'x', S.paint, { seg: 24 }); g.at(0.8, 0, 0, () => barrel(g, 5.0, 0.095, { evac: 0.42, sleeve: false, brake: true, mrs: false, evacR: 1.6 })); return finish(hi, b, t, [-1.0, 1.63, 0], g, [1.3, 0.6, 0], 6.4, gear, { rest: 0.05 })
}
/** 2S35: 사람이 타지 않는 큰 포탑과 아주 긴 포신 */
const koalitsiya = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.0, W: 3.5, yd: 1.4, n: 6, gl: 1.9, tw: 0.58, r: 0.37, rear: true, skirt: 0.8 }); for (const z of [-0.7, 0, 0.7]) hatch(b, 2.0, 1.42, z, 0.29); grille(b, -2.95, 1.42, 0, 0.9, 2.2, 9)
  const t = new Bag(hi); t.sym([[2.0, 0.05, 0.75], [1.5, 1.35, 0.6], [1.3, 0.03, 1.5], [0.9, 1.5, 1.2], [-2.6, 0.03, 1.55], [-2.55, 1.5, 1.25]], S.paint, { c: 0.05 }); both((s) => { t.box(-0.9, 0.7, s * 1.5, 2.4, 0.8, 0.12, S.paint, { c: 0.03, rot: [-s * 0.2, 0, 0] }); smokers(t, 1.2, 0.9, s * 1.15, s * 0.5, 4, 2) }); t.box(-2.64, 0.75, 0, 0.12, 0.9, 1.5, S.paint, { c: 0.03 }); eye(t, 0.7, 1.64, 0.7); t.box(-0.7, 1.62, -0.45, 0.8, 0.26, 0.8, S.paintDark, { c: 0.05 }); machineGun(t, -0.4, 1.52, 0.55, { rws: true }); antenna(t, -2.3, 1.5, 0.9); antenna(t, -2.3, 1.5, -0.9)
  const g = new Bag(hi); g.box(0.1, 0, 0, 1.0, 0.66, 0.7, S.paint, { c: 0.1 }); g.cyl(0.9, 0, 0, 0.2, 1.0, 'x', S.paint, { seg: 24 }); both((s) => g.cyl(0.8, 0.26, s * 0.17, 0.06, 1.2, 'x', S.bare, { seg: 14 })); g.at(1.0, 0, 0, () => barrel(g, 6.9, 0.1, { evac: 0, sleeve: false, brake: true, mrs: false })); return finish(hi, b, t, [-0.9, 1.44, 0], g, [1.7, 0.72, 0], 8.5, gear, { rest: 0.05 })
}
/** K105A1 풍익: 5톤 트럭 짐칸에 얹은 105mm 곡사포 */
const evo105 = (hi) => {
  const { b, back, top: y, x0, gear } = truck(hi, { L: 7.7, W: 2.5, ax: [2.55, -1.45, -2.75], r: 0.55, hood: 1.55, cl: 1.4, ch: 2.55, slope: 0.15, y0: 1.05, tw: 0.36 }); jacks(b, [back - 0.6, x0 + 0.35], 1.32); shelter(b, back - 1.05, back - 0.25, y, y + 0.85, 2.2, { vent: false }); both((s) => b.box(-2.0, y + 0.16, s * 1.18, 3.2, 0.3, 0.05, S.paint, { c: 0.01 }))
  const t = new Bag(hi); t.cyl(0, 0.1, 0, 0.75, 0.22, 'y', S.paintDark, { seg: 28 }); both((s) => t.poly([[-0.5, 0.18, s * 0.34], [-0.3, 0.95, s * 0.34], [0.3, 0.95, s * 0.34], [0.6, 0.18, s * 0.34], [-0.5, 0.18, s * 0.46], [-0.3, 0.95, s * 0.46], [0.3, 0.95, s * 0.46], [0.6, 0.18, s * 0.46]], S.paint, { c: 0.02 })); t.box(-0.4, 0.55, 0.75, 0.45, 0.6, 0.4, S.paintDark, { c: 0.04 }); both((s) => t.box(0.42, 0.95, s * 0.75, 0.05, 1.1, 0.7, S.paint, { c: 0.02, rot: [0, s * 0.22, 0.12] }))
  const g = new Bag(hi); g.box(-0.3, 0, 0, 1.2, 0.32, 0.42, S.paint, { c: 0.04 }); g.cyl(0.4, -0.2, 0, 0.1, 2.0, 'x', S.paintDark, { seg: 14 }); g.at(0.2, 0, 0, () => barrel(g, 2.35, 0.072, { evac: 0, sleeve: false, brake: false, mrs: false })); return finish(hi, b, t, [-2.35, y, 0], g, [0, 0.85, 0], 2.6, gear, { rest: 0.08 })
}
/** 여러 줄 발사관 묶음 */
const rack = (g, cols, rows, dz, dy, r, len, skip = () => false) => { const at = []; for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) { if (skip(i, j)) continue; const z = (i - (cols - 1) / 2) * dz, y = r + j * dy; g.cyl(len / 2, y, z, r, len, 'x', S.paint, { seg: 16 }); g.cyl(len + 0.005, y, z, r * 0.86, 0.02, 'x', S.black, { seg: 16 }); g.cyl(-0.005, y, z, r * 0.8, 0.02, 'x', S.dark, { seg: 12 }); at.push(['g', len + 0.1, y, z]) } return at }
/** TOS-1A: T-72 차체 위 24발들이 굵은 발사관 상자 */
const tos1 = (hi) => {
  const { b, gear } = tracked(hi, { L: 6.86, W: 3.46, yd: 1.42, n: 6, gl: 2.0, tw: 0.58, r: 0.37, rear: true, skirt: 0.75 }); hatch(b, 1.55, 1.44, 0, 0.32); grille(b, -2.75, 1.44, 0, 1.1, 2.0, 11); both((s) => { b.cyl(-3.42, 0.7, s * 1.1, 0.08, 0.9, 'y', S.bare, { seg: 12 }); b.box(-3.5, 0.28, s * 1.1, 0.4, 0.1, 0.4, S.dark) })
  const t = new Bag(hi); t.cyl(0, 0.08, 0, 1.1, 0.2, 'y', S.dark, { seg: 32 }); t.box(-0.2, 0.3, 0, 2.6, 0.3, 2.4, S.paint, { c: 0.05 }); both((s) => { t.box(-1.35, 0.62, s * 1.47, 1.3, 0.95, 0.14, S.paint, { c: 0.05 }); t.cyl(-1.7, 0.55, s * 1.5, 0.16, 0.22, 'z', S.dark, { seg: 18 }); t.tube([[0.5, 0.4, s * 0.9], [-0.55, 1.34, s * 0.9]], 0.09, S.bare, 2); smokers(t, 0.8, 0.4, s * 1.25, s * 0.6, 3, 2) }); eye(t, 1.05, 0.62, -1.15); machineGun(t, 0.7, 0.45, 1.05)
  const g = new Bag(hi), at = rack(g, 8, 3, 0.33, 0.35, 0.145, 3.6); both((s) => g.box(1.8, 0.5, s * 1.36, 3.66, 1.1, 0.08, S.paint, { c: 0.02 })); g.box(1.8, 1.05, 0, 3.66, 0.06, 2.78, S.paint, { c: 0.02 }); g.box(1.8, -0.04, 0, 3.66, 0.06, 2.78, S.paint, { c: 0.02 }); return finish(hi, b, t, [-0.3, 1.46, 0], g, [-1.7, 0.55, 0], 3.7, gear, { pod: true, rest: 0, elev: 0.6, ports: [at] })
}
/** K136 구룡: 군용 트럭 위 36연장 130mm 발사관 */
const kooryong = (hi) => {
  const { b, back, top: y, x0, gear } = truck(hi, { L: 7.8, W: 2.5, ax: [2.6, -1.45, -2.75], r: 0.55, hood: 1.55, cl: 1.4, ch: 2.55, slope: 0.15, y0: 1.05, tw: 0.36 }); jacks(b, [x0 + 0.35], 1.2); shelter(b, back - 0.75, back - 0.2, y, y + 0.7, 2.2, { vent: false })
  const t = new Bag(hi); t.cyl(0, 0.1, 0, 0.75, 0.22, 'y', S.paintDark, { seg: 28 }); both((s) => { t.box(-0.7, 0.4, s * 0.68, 0.7, 0.62, 0.1, S.paint, { c: 0.03 }); t.cyl(-0.9, 0.5, s * 0.68, 0.11, 0.2, 'z', S.dark, { seg: 16 }); t.tube([[0.55, 0.2, s * 0.35], [0.05, 1.25, s * 0.35]], 0.07, S.bare, 2) })
  const g = new Bag(hi), at = rack(g, 6, 6, 0.185, 0.185, 0.078, 3.0); g.box(0.9, 0.02, 0, 2.2, 0.1, 1.1, S.paint, { c: 0.02 }); g.box(0.4, 0.55, 0, 0.1, 1.2, 1.2, S.paint, { c: 0.02 }); g.box(2.4, 0.55, 0, 0.1, 1.2, 1.2, S.paint, { c: 0.02 }); return finish(hi, b, t, [-2.35, y, 0], g, [-0.9, 0.5, 0], 3.1, gear, { pod: true, rest: 0, elev: 0.75, ports: [at] })
}
/** 바스티온-P: 큰 발사관 두 개를 뒤에서 수직으로 세운다 */
const bastion = (hi) => {
  const { b, top: y, x0, back, gear } = truck(hi, { L: 12.4, W: 3.05, ax: [4.9, 3.2, -2.9, -4.6], r: 0.68, cl: 1.7, ch: 2.7, slope: 0.4, y0: 1.2, tw: 0.5 }); shelter(b, back - 1.7, back - 0.2, y, y + 1.2, 2.85); jacks(b, [back - 2.2, x0 + 0.5], 1.62)
  const t = new Bag(hi); both((s) => t.box(0.1, 0.35, s * 1.05, 0.9, 0.7, 0.16, S.paintDark, { c: 0.04 })); const g = new Bag(hi); both((s) => { tubeAt(g, 0, 7.6, 0.5, s * 0.5, 0.42); g.lathe([[7.85, 0], [7.8, 0.3], [7.6, 0.42]], S.paintDark, { pos: [0, 0.5, s * 0.5], seg: 26 }) }); for (const u of [0.8, 3.2, 5.6]) g.box(u, 0.32, 0, 0.2, 0.4, 1.95, S.paintDark, { c: 0.03 }); return finish(hi, b, t, [x0 + 0.7, y, 0], g, [0, 0.3, 0], 7.8, gear, { vertical: true, rest: Math.PI / 2, noTraverse: true, ports: [[1, -1].map((s) => ['g', 7.9, 0.5, s * 0.5])] })
}
/** NMESIS: 운전실 없는 무인 JLTV 차대 위의 대함미사일 두 발 */
const nmesis = (hi) => {
  const b = new Bag(hi), ax = [1.85, -1.75], r = 0.56, L = 6.2; for (const x of ax) b.cyl(x, r, 0, 0.1, 1.8, 'z', S.dark, { seg: 12 }); both((s) => { b.box(0, 0.86, s * 0.42, L - 0.5, 0.24, 0.12, S.paintDark); for (const x of ax) b.sym([[x + 0.8, 1.1, 1.24], [x + 0.55, 1.36, 1.24], [x - 0.55, 1.36, 1.24], [x - 0.8, 1.1, 1.24], [x + 0.55, 1.3, 0.8], [x - 0.55, 1.3, 0.8]], S.paint, { c: 0.02 }); b.cyl(L / 2 + 0.02, 1.02, s * 0.9, 0.09, 0.05, 'x', S.lamp, { seg: 14 }) })
  b.sym([[3.05, 0.8, 1.0], [3.1, 1.25, 1.0], [2.6, 1.55, 0.95], [1.0, 1.62, 1.0], [1.0, 0.8, 1.0]], S.paint, { c: 0.05 }); if (hi) for (let i = 0; i < 6; i += 1) b.box(3.1, 0.92 + i * 0.06, 0, 0.03, 0.03, 1.2, S.dark, { c: 0 }); b.box(-1.1, 1.3, 0, 4.0, 0.22, 2.2, S.paint, { c: 0.03 }); both((s) => { b.cyl(2.1, 1.85, s * 0.7, 0.05, 0.5, 'y', S.paintDark, { seg: 10 }); b.sphere(2.1, 2.14, s * 0.7, 0.13, S.dark) }); b.cyl(1.4, 1.78, 0, 0.14, 0.26, 'y', S.dark, { seg: 18 }); antenna(b, 1.1, 1.62, 0.8); tailL(b, -L / 2)
  const t = new Bag(hi); both((s) => t.box(-0.6, 0.3, s * 0.75, 0.8, 0.6, 0.14, S.paintDark, { c: 0.03 })); const g = new Bag(hi); both((s) => { g.box(1.95, 0.42, s * 0.5, 3.95, 0.82, 0.86, S.paint, { c: 0.05 }); g.box(3.94, 0.42, s * 0.5, 0.05, 0.7, 0.74, S.paintDark, { c: 0.03 }); if (hi) for (const u of [0.1, 1.0, 1.95, 2.9, 3.8]) g.box(u, 0.42, s * 0.5, 0.08, 0.88, 0.92, S.paint, { c: 0.015 }) }); return finish(hi, b, t, [-1.6, 1.42, 0], g, [-1.1, 0.3, 0], 4.0, { axles: ax, r, z: 1.03, w: 0.38 }, { pod: true, rest: 0.1, elev: 0.6, ports: [[1, -1].map((s) => ['g', 4.05, 0.42, s * 0.5])] })
}
const tailL = (b, x) => both((s) => b.box(x, 1.2, s * 0.95, 0.05, 0.12, 0.2, S.red))

export const LAND_GV = { k600, m1150, m88, bpz3, k10, hemtt, k711, ural, k808, stryker, boxer, type16, ztl11, namer, bmpt, m109, koalitsiya, evo105, tos1, kooryong, bastion, nmesis }
