// 지상 무기 3D (2차): 보병전투차·자주포·방사포·방공·탄도미사일·상륙장갑차. 치수는 공개 제원, 형태는 공개 사진에서 보이는 겉모습만 단순화.
import { Bag, S, both, hatch, periscopes, smokers, machineGun, sight, antenna, grille, stowage, headlight, barrel } from './kit.js'
import { hull, skirts, finish, wheelsAt, spg, ifv, cab, chassis, podRocket } from './ground.js'

const autocannon = (len, r) => (g) => { g.box(0.12, 0, 0, 0.55, 0.32, 0.4, S.paint, { c: 0.05 }); g.cyl(0.7, 0, 0, r * 1.8, 0.7, 'x', S.paint, { seg: 16 }); g.cyl(0.4 + len / 2, 0, 0, r, len, 'x', S.steel, { seg: 14, r2: r * 0.8 }); g.cyl(0.4 + len, 0, 0, r * 1.5, 0.26, 'x', S.steel, { seg: 14 }) }

// ---- 보병전투차 ----
const bmp3 = (hi) => ifv(hi, {
  L: 7.14, W: 3.2, yd: 1.62, gl: 1.9, sk: 1.06, tpos: [0.1, 1.64, 0], gpos: [1.0, 0.36, 0], muzzle: 3.6, ports: [null, [['g', 3.7, 0, 0]]],
  gear: { wheels: wheelsAt(2.3, -2.4, 6), r: 0.31, y: 0.42, z: 1.3, tw: 0.4, sprocket: [-3.0, 0.72, 0.28], idler: [3.0, 0.74, 0.26], rollers: [1, -1], ry: 0.98 },
  turret(t) {
    // 낮고 둥근 주조형 포탑 + 앞쪽 쐐기판
    t.lathe([[-0.02, 1.16], [0.2, 1.18], [0.5, 1.0], [0.64, 0.72], [0.68, 0]], S.paint, { rot: [0, 0, Math.PI / 2], seg: 38 })
    both((s) => { t.poly([[1.35, 0.28, s * 0.3], [0.8, 0.58, s * 0.3], [0.95, 0.04, s * 0.3], [0.85, 0.28, s * 1.12], [0.4, 0.56, s * 0.9], [0.4, 0.04, s * 1.05]], S.paint, { c: 0.02 }); smokers(t, 0.15, 0.4, s * 1.18, s * 0.9, 3, 1) })
    t.box(0.25, 0.78, 0.42, 0.4, 0.26, 0.34, S.paint, { c: 0.05 }); t.box(0.46, 0.79, 0.42, 0.02, 0.15, 0.22, S.lens, { c: 0 })
    sight(t, -0.1, 0.66, -0.42, 0.42, 0.16); hatch(t, -0.35, 0.66, 0.4, 0.3); hatch(t, -0.35, 0.66, -0.4, 0.3); periscopes(t, -0.35, 0.64, 0.4, 0.42, 5, -1.6, 1.6); machineGun(t, -0.55, 0.68, 0.05, { len: 0.8 }); antenna(t, -0.9, 0.5, 0.6); antenna(t, -0.9, 0.5, -0.6)
  },
  // 100mm 저압포와 30mm 기관포가 나란히 달린 독특한 포가
  gunB(g) { g.box(0.1, 0, 0, 0.6, 0.36, 0.5, S.paint, { c: 0.05 }); g.cyl(1.75, 0, 0, 0.075, 2.8, 'x', S.paint, { seg: 18, r2: 0.065 }); g.cyl(3.18, 0, 0, 0.068, 0.02, 'x', S.black, { seg: 14 }); g.cyl(1.75, 0.03, 0.17, 0.034, 2.9, 'x', S.steel, { seg: 12 }); g.cyl(3.25, 0.03, 0.17, 0.05, 0.22, 'x', S.steel, { seg: 12 }) },
})
const zbd04 = (hi) => ifv(hi, {
  L: 7.2, W: 3.2, yd: 1.68, gl: 1.85, sk: 1.08, tpos: [-0.1, 1.7, 0], gpos: [1.1, 0.36, 0], muzzle: 3.5, ports: [null, [['g', 3.5, 0, 0]]],
  gear: { wheels: wheelsAt(2.3, -2.4, 6), r: 0.32, y: 0.43, z: 1.3, tw: 0.42, sprocket: [3.0, 0.8, 0.28], idler: [-3.05, 0.7, 0.27], rollers: [1, -1], ry: 1.0, pads: true },
  turret(t) {
    t.sym([[1.35, 0.08, 0.4], [1.0, 0.66, 0.42], [0.85, 0.05, 1.08], [0.55, 0.68, 0.92], [-0.9, 0.04, 1.2], [-0.95, 0.68, 1.02], [-1.4, 0.12, 0.95], [-1.35, 0.64, 0.8]], S.paint, { c: 0.02 })
    both((s) => { t.poly([[1.6, 0.3, s * 0.36], [0.95, 0.7, s * 0.4], [1.05, 0.04, s * 0.36], [0.95, 0.3, s * 1.2], [0.45, 0.7, s * 0.98], [0.5, 0.04, s * 1.1]], S.paint, { c: 0.02 }); smokers(t, -0.35, 0.55, s * 1.14, s * 1.0, 3, 1); t.box(-1.1, 0.36, s * 1.12, 0.7, 0.4, 0.2, S.paint, { c: 0.03 }) })
    t.box(0.3, 0.82, 0.45, 0.42, 0.26, 0.36, S.paint, { c: 0.05 }); t.box(0.52, 0.83, 0.45, 0.02, 0.15, 0.24, S.lens, { c: 0 })
    sight(t, -0.05, 0.68, -0.4, 0.5, 0.18); hatch(t, -0.45, 0.68, 0.42, 0.31); hatch(t, -0.45, 0.68, -0.42, 0.31); periscopes(t, -0.45, 0.66, 0.42, 0.43, 5, -1.6, 1.6); antenna(t, -1.2, 0.66, 0.6); antenna(t, -1.2, 0.66, -0.6)
  },
  gunB(g) { g.box(0.1, 0, 0, 0.6, 0.38, 0.52, S.paint, { c: 0.05 }); g.cyl(1.7, 0, 0, 0.075, 2.7, 'x', S.paint, { seg: 18, r2: 0.065 }); g.cyl(3.08, 0, 0, 0.068, 0.02, 'x', S.black, { seg: 14 }); g.cyl(1.6, 0.02, -0.17, 0.034, 2.6, 'x', S.steel, { seg: 12 }); g.cyl(2.95, 0.02, -0.17, 0.05, 0.22, 'x', S.steel, { seg: 12 }) },
})
const puma = (hi) => ifv(hi, {
  L: 7.4, W: 3.7, yd: 1.95, gl: 1.95, sk: 1.12, tpos: [-0.3, 1.97, 0.28], gpos: [0.9, 0.5, 0], muzzle: 3.1, ports: [null, [0.09, -0.09].map((d) => ['t', 0.75, 0.62, -1.14 + d])],
  gear: { wheels: wheelsAt(2.3, -2.35, 6), r: 0.33, y: 0.44, z: 1.46, tw: 0.5, sprocket: [3.1, 0.84, 0.29], idler: [-3.1, 0.7, 0.28], rollers: [1, -1], ry: 1.02, pads: true },
  turret(t) {
    // 사람이 타지 않는 원격 포탑: 좁고 각지고 옆으로 치우쳤다
    t.cyl(0, 0.04, 0, 0.98, 0.14, 'y', S.dark, { seg: 30 })
    t.sym([[1.15, 0.12, 0.34], [0.85, 0.9, 0.34], [0.55, 0.1, 0.72], [0.35, 0.92, 0.58], [-1.0, 0.1, 0.86], [-1.05, 0.9, 0.7], [-1.45, 0.16, 0.7], [-1.4, 0.84, 0.55]], S.paint, { c: 0.03 })
    t.box(-0.05, 0.62, -1.14, 1.55, 0.36, 0.42, S.paint, { c: 0.04 }); t.box(0.73, 0.62, -1.14, 0.02, 0.28, 0.34, S.dark, { c: 0 }); t.box(-0.1, 0.5, -0.86, 0.5, 0.2, 0.3, S.paintDark)
    both((s) => smokers(t, -0.9, 0.7, s * 0.82, s * 1.1, 4, 2)); sight(t, -0.35, 0.92, -0.2, 0.62, 0.2); t.box(0.45, 1.02, 0.32, 0.45, 0.26, 0.34, S.paint, { c: 0.05 }); t.box(0.68, 1.03, 0.32, 0.02, 0.16, 0.24, S.lens, { c: 0 }); antenna(t, -1.2, 0.86, 0.5); antenna(t, -1.2, 0.86, -0.5)
  }, gunB: autocannon(2.7, 0.04),
})
const type89 = (hi) => ifv(hi, {
  L: 6.8, W: 3.2, yd: 1.75, gl: 1.75, sk: 1.02, tpos: [-0.25, 1.77, 0], gpos: [1.0, 0.36, 0], muzzle: 3.6, ports: [null, [1, -1].map((s) => ['t', 0.5, 0.42, s * 1.42])],
  gear: { wheels: wheelsAt(2.15, -2.25, 6), r: 0.32, y: 0.43, z: 1.28, tw: 0.44, sprocket: [2.85, 0.8, 0.28], idler: [-2.9, 0.68, 0.27], rollers: [1, -1], ry: 1.0, pads: true },
  turret(t) {
    t.sym([[1.3, 0.08, 0.42], [1.0, 0.68, 0.42], [0.8, 0.05, 1.05], [0.6, 0.7, 0.92], [-1.0, 0.04, 1.14], [-1.05, 0.7, 0.98], [-1.5, 0.1, 0.9], [-1.45, 0.66, 0.8]], S.paint, { c: 0.02 })
    // 양옆의 중거리 유도탄 발사관
    both((s) => { t.box(-0.2, 0.42, s * 1.42, 1.4, 0.42, 0.36, S.paint, { c: 0.05 }); t.cyl(0.51, 0.42, s * 1.42, 0.13, 0.02, 'x', S.black, { seg: 16 }); smokers(t, 0.55, 0.62, s * 0.98, s * 0.6, 4, 1) })
    t.box(0.35, 0.84, 0.42, 0.42, 0.26, 0.36, S.paint, { c: 0.05 }); t.box(0.57, 0.85, 0.42, 0.02, 0.15, 0.24, S.lens, { c: 0 }); hatch(t, -0.4, 0.7, 0.45, 0.31); hatch(t, -0.4, 0.7, -0.45, 0.31); periscopes(t, -0.4, 0.68, 0.45, 0.43, 5, -1.6, 1.6); periscopes(t, -0.4, 0.68, -0.45, 0.43, 5, -1.6, 1.6); antenna(t, -1.3, 0.66, 0.65); antenna(t, -1.3, 0.66, -0.65)
  }, gunB: autocannon(3.1, 0.045),
})
/** 8×8 보병전투차 */
function vbci(hi) {
  const b = new Bag(hi), W = 2.98, w = W / 2, ax = [2.55, 1.15, -0.85, -2.25], r = 0.6
  b.sym([[3.8, 1.05, 0.95], [3.65, 1.3, 1.05], [2.35, 2.2, 1.12], [-3.75, 2.25, 1.15], [-3.8, 1.0, 1.05], [-3.5, 0.62, 0.85], [3.1, 0.62, 0.8]], S.paint, { c: 0.03 })
  b.sym([[3.2, 1.35, w - 0.02], [2.2, 2.02, w - 0.14], [-3.75, 2.08, w - 0.14], [-3.78, 1.32, w - 0.02]], S.paint, { c: 0.03 })
  // 모듈 장갑판과 흙받이
  both((s) => { for (let i = 0; i < 6; i += 1) { const x = 2.15 - i * 1.12; b.box(x - 0.1, 1.68, s * (w - 0.03), 1.06, 0.62, 0.07, S.paint, { c: 0.02, rot: [-s * 0.1, 0, 0] }); if (hi) for (const u of [-0.4, 0.4]) for (const v of [-0.22, 0.22]) b.cyl(x - 0.1 + u, 1.68 + v, s * (w + 0.02), 0.022, 0.03, 'z', S.paintDark, { seg: 6 }) } headlight(b, 3.42, 1.42, s * 1.0); b.box(-3.82, 1.6, s * 1.2, 0.06, 0.24, 0.3, S.paint); b.box(-3.86, 1.6, s * 1.2, 0.02, 0.09, 0.18, S.red, { c: 0 }) })
  b.box(-3.84, 1.45, 0, 0.12, 1.2, 1.6, S.paint, { c: 0.04 }); hatch(b, 1.95, 2.18, -0.65, 0.31); periscopes(b, 1.95, 2.16, -0.65, 0.43, 3, -0.6, 0.6); grille(b, 1.9, 2.2, 0.62, 1.1, 0.9, 10); hatch(b, -2.6, 2.26, 0.4, 0.4); hatch(b, -2.6, 2.26, -0.45, 0.32)
  for (const x of ax) b.cyl(x, r, 0, 0.1, W - 0.6, 'z', S.dark, { seg: 12 })
  const t = new Bag(hi)
  t.sym([[1.0, 0.08, 0.4], [0.75, 0.66, 0.4], [0.55, 0.05, 0.85], [0.35, 0.68, 0.72], [-0.9, 0.05, 0.95], [-0.95, 0.68, 0.8], [-1.3, 0.12, 0.8], [-1.25, 0.62, 0.65]], S.paint, { c: 0.02 })
  both((s) => smokers(t, 0.3, 0.5, s * 0.9, s * 0.8, 3, 2)); sight(t, 0.15, 0.68, 0.32, 0.48, 0.18); t.box(0.4, 0.82, -0.3, 0.42, 0.26, 0.34, S.paint, { c: 0.05 }); t.box(0.62, 0.83, -0.3, 0.02, 0.15, 0.22, S.lens, { c: 0 }); hatch(t, -0.45, 0.68, 0.25, 0.31); machineGun(t, -0.1, 0.7, -0.05, { len: 0.7 }); antenna(t, -1.1, 0.62, 0.5); antenna(t, -1.1, 0.62, -0.5)
  const g = new Bag(hi); autocannon(2.3, 0.035)(g)
  return finish(hi, b, t, [-0.55, 2.24, 0], g, [0.8, 0.36, 0], 2.8, { axles: ax, r, z: 1.24, w: 0.42 })
}

/** 상륙돌격장갑차: 배처럼 생긴 높은 차체, 앞 물막이판, 뒤 물분사 추진기 */
function kaav(hi) {
  const b = new Bag(hi), L = 7.94, W = 3.27
  b.sym([[3.95, 1.55, 1.2], [3.6, 2.02, 1.25], [2.2, 2.28, 1.3], [-3.7, 2.28, 1.3], [-3.95, 1.9, 1.3], [-3.85, 0.55, 1.05], [2.6, 0.5, 1.05], [3.5, 0.9, 1.1]], S.paint, { c: 0.04 })
  b.sym([[3.2, 1.35, 1.6], [2.5, 1.95, 1.5], [-3.7, 2.1, 1.5], [-3.85, 1.1, 1.6], [2.9, 1.05, 1.6]], S.paint, { c: 0.04 })
  both((s) => {
    // 옆면 부가장갑: 비스듬한 판 여러 장
    for (let i = 0; i < 7; i += 1) b.box(2.35 - i * 0.92, 1.66, s * 1.61, 0.86, 0.7, 0.09, S.paint, { c: 0.02, rot: [-s * 0.13, 0, 0] })
    if (hi) for (let i = 0; i < 7; i += 1) for (const v of [-0.26, 0.26]) b.cyl(2.35 - i * 0.92, 1.66 + v, s * 1.66, 0.022, 0.03, 'z', S.paintDark, { seg: 6 })
    headlight(b, 3.72, 1.85, s * 0.95); b.cyl(-3.98, 1.0, s * 1.25, 0.3, 0.3, 'x', S.dark, { seg: 24 }); b.box(-4.1, 1.0, s * 1.25, 0.08, 0.66, 0.5, S.paintDark, { c: 0.03 })
    b.box(-3.98, 1.9, s * 1.3, 0.05, 0.1, 0.2, S.red)
  })
  // 접어 둔 물막이판
  b.box(3.72, 1.2, 0, 0.09, 0.85, 2.3, S.paint, { c: 0.02, rot: [0, 0, 0.62] }); if (hi) both((s) => b.tube([[3.65, 1.75, s * 0.7], [3.95, 1.4, s * 0.7]], 0.03, S.steel, 3))
  b.box(-3.97, 1.35, 0, 0.1, 1.35, 1.75, S.paint, { c: 0.04 }); if (hi) b.box(-4.03, 1.35, 0.2, 0.04, 0.95, 0.7, S.paint, { c: 0.02 })
  hatch(b, 2.35, 2.24, -0.8, 0.34); periscopes(b, 2.35, 2.2, -0.8, 0.46, 7, -1.6, 1.6); hatch(b, 1.0, 2.29, -0.8, 0.34); periscopes(b, 1.0, 2.27, -0.8, 0.46, 7, -1.6, 1.6)
  grille(b, 1.75, 2.3, 0.05, 1.6, 0.7, 13); b.box(1.8, 2.42, 0.62, 1.1, 0.18, 0.28, S.paintDark, { c: 0.05 })
  for (const z of [-0.45, 0.45]) b.box(-1.9, 2.31, z, 2.7, 0.07, 0.84, S.paint, { c: 0.02 })
  antenna(b, -0.3, 2.28, 1.1); antenna(b, -3.4, 2.28, -1.1)
  const t = new Bag(hi)
  t.lathe([[-0.02, 0.64], [0.3, 0.66], [0.62, 0.5], [0.7, 0]], S.paint, { rot: [0, 0, Math.PI / 2], seg: 28 }); t.box(0.3, 0.38, 0, 0.75, 0.5, 0.86, S.paint, { c: 0.06 }); t.box(0.2, 0.78, 0.28, 0.32, 0.2, 0.26, S.paint, { c: 0.04 }); t.box(0.37, 0.78, 0.28, 0.02, 0.12, 0.18, S.lens, { c: 0 }); both((s) => smokers(t, 0.35, 0.36, s * 0.62, s * 0.5, 4, 1)); periscopes(t, -0.15, 0.62, 0, 0.36, 7, -2, 2)
  const g = new Bag(hi)
  // 40mm 고속유탄기관총 + 12.7mm 기관총
  g.box(0.1, 0, 0, 0.4, 0.26, 0.5, S.paintDark, { c: 0.04 }); g.cyl(0.55, 0, 0.12, 0.042, 0.6, 'x', S.steel, { seg: 14 }); g.cyl(0.85, 0, -0.13, 0.022, 1.2, 'x', S.steel, { seg: 10 }); g.cyl(1.48, 0, -0.13, 0.034, 0.12, 'x', S.steel, { seg: 10 })
  return finish(hi, b, t, [0.85, 2.28, 0.85], g, [0.62, 0.36, 0], 0.95, { wheels: wheelsAt(2.3, -2.5, 6), r: 0.33, y: 0.44, z: 1.34, tw: 0.53, sprocket: [3.05, 0.86, 0.28], idler: [-3.15, 0.7, 0.28], rollers: [0.8], ry: 1.0, pads: true }, { ports: [[['g', 0.95, 0, 0.12]], [['g', 1.6, 0, -0.13]]], floatY: -1.55 })
}

// ---- 자주포 ----
const heavySpg = (o) => (hi) => spg(hi, {
  L: o.L, W: o.W, yd: o.yd ?? 1.5, gl: o.gl ?? 1.6, driver: o.driver ?? 0.9, skirt: o.skirt ?? 0, gun: o.gun, evac: o.evac ?? 0, tpos: [o.tx ?? -1.3, (o.yd ?? 1.5) + 0.03, 0], gpos: [o.gx ?? 2.0, 0.66, 0],
  gear: { wheels: wheelsAt(2.4, -2.6, 6), r: 0.35, y: 0.46, z: o.W / 2 - 0.34, tw: 0.55, sprocket: [o.L / 2 - 0.65, 0.78, 0.31], idler: [-o.L / 2 + 0.6, 0.66, 0.3], rollers: [1.2, -0.2, -1.6], ry: 1.0, pads: o.pads },
  turret(t) {
    const h = o.th, w = o.W / 2 - 0.16
    t.sym([[2.1, 0.05, o.nose ?? 0.95], [1.75, h * 0.94, (o.nose ?? 0.95) - 0.05], [1.35, 0.02, w], [1.15, h, w - 0.16], [-2.2, 0.02, w], [-2.2, h, w - 0.16]], S.paint, { c: 0.03 })
    both((s) => {
      t.box(-0.1, h * 0.46, s * (w - 0.04), 0.95, h * 0.66, 0.06, S.paint, { c: 0.02, rot: [-s * 0.13, 0, 0] }); t.box(-1.45, h * 0.42, s * (w + 0.05), 1.15, h * 0.5, 0.24, S.paint, { c: 0.04 })
      if (t.hi) { for (let i = 0; i < 4; i += 1) t.box(-0.75, 0.1 + i * 0.26, s * (w + 0.02), 0.28, 0.025, 0.05, S.steel, { c: 0 }); t.torus(0.9, h * 0.5, s * (w - 0.02), 0.08, 0.018, 'z', S.steel) }
      smokers(t, 1.5, h * 0.72, s * ((o.nose ?? 0.95) + 0.25), s * 0.35, 3, 2)
    })
    t.box(-2.26, h * 0.5, 0, 0.1, h * 0.7, 1.5, S.paint, { c: 0.03 }); stowage(t, -2.48, 0.1, 0.9, 0.36, 0.5, 0.8)
    t.cyl(-0.35, h + 0.07, 0.7, 0.42, 0.16, 'y', S.paint, { seg: 26 }); hatch(t, -0.35, h + 0.15, 0.7, 0.32); periscopes(t, -0.35, h + 0.05, 0.7, 0.42, 8, -2.8, 2.8); machineGun(t, 0.15, h + 0.12, 0.7); hatch(t, -0.35, h, -0.7, 0.32)
    t.box(1.05, h + 0.12, -0.75, 0.45, 0.24, 0.36, S.paint, { c: 0.04 }); t.box(1.28, h + 0.13, -0.75, 0.02, 0.14, 0.24, S.lens, { c: 0 }); antenna(t, -2.0, h, 1.0); antenna(t, -2.0, h, -1.0); o.extra?.(t, h, w)
  },
})
const msta = heavySpg({ L: 7.15, W: 3.38, th: 1.45, gun: 6.5, evac: 0.36, driver: 0, extra(t, h) { t.box(-1.6, h + 0.12, 0, 0.9, 0.22, 1.1, S.paintDark, { c: 0.05 }) } })
const plz05 = heavySpg({ L: 7.5, W: 3.38, th: 1.4, gun: 5.63, evac: 0, driver: 0.9, nose: 1.0, pads: true, extra(t, h, w) { both((s) => t.box(-2.35, h * 0.55, s * w * 0.65, 0.4, 0.75, 0.7, S.paint, { c: 0.04 })) } })
const type99spg = heavySpg({ L: 7.4, W: 3.2, th: 1.6, gun: 5.4, evac: 0, driver: -0.85, nose: 0.85, pads: true, extra(t, h) { t.box(-1.3, h + 0.06, -0.3, 1.0, 0.12, 0.9, S.paintDark, { c: 0.03 }) } })
/** 트럭 자주포: 포가 짐칸에 얹혀 있고 뒤로 쏘지 않고 앞쪽 위로 쏜다 */
function caesar(hi) {
  const b = new Bag(hi), W = 2.55, ax = [3.05, -1.7, -3.05], r = 0.6
  chassis(b, -4.6, 4.2, W, 1.1, ax, r); cab(b, 1.75, 4.35, W, 1.1, 2.7, { slope: 0.45 })
  both((s) => { b.box(0.6, 1.55, s * 0.98, 1.7, 0.7, 0.55, S.paint, { c: 0.04 }); if (hi) for (let i = 0; i < 3; i += 1) b.box(0.05 + i * 0.55, 1.55, s * 1.27, 0.48, 0.56, 0.03, S.paint, { c: 0.01 }); b.box(-4.62, 1.05, s * 1.05, 0.05, 0.14, 0.26, S.red); b.poly([[-4.4, 1.0, s * 0.75], [-4.4, 1.0, s * 1.1], [-3.9, 1.1, s * 0.75], [-3.9, 1.1, s * 1.1], [-5.0, 1.75, s * 0.75], [-5.0, 1.75, s * 1.1], [-4.8, 1.85, s * 0.75], [-4.8, 1.85, s * 1.1]], S.paintDark, { c: 0.02 }) })
  b.box(-1.6, 1.36, 0, 5.2, 0.18, 2.3, S.paint); b.box(-4.95, 1.75, 0, 0.16, 0.7, 2.2, S.paintDark, { c: 0.03 }); both((s) => b.box(-2.6, 1.72, s * 1.0, 1.7, 0.55, 0.36, S.paint, { c: 0.04 }))
  const t = new Bag(hi)
  t.cyl(0, 0.12, 0, 0.72, 0.26, 'y', S.paintDark, { seg: 28 }); both((s) => t.poly([[-0.6, 0.2, s * 0.42], [-0.35, 1.2, s * 0.42], [0.35, 1.2, s * 0.42], [0.7, 0.2, s * 0.42], [-0.6, 0.2, s * 0.56], [-0.35, 1.2, s * 0.56], [0.35, 1.2, s * 0.56], [0.7, 0.2, s * 0.56]], S.paint, { c: 0.03 })); t.box(-0.3, 0.7, 0.85, 0.7, 0.5, 0.4, S.paint, { c: 0.04 }); sight(t, 0.2, 1.05, -0.78, 0.35, 0.13)
  const g = new Bag(hi)
  g.box(-0.4, 0, 0, 1.5, 0.42, 0.56, S.paint, { c: 0.05 }); both((s) => g.cyl(0.8, 0.26, s * 0.14, 0.07, 1.9, 'x', S.bare, { seg: 14 })); g.at(0.35, 0, 0, () => barrel(g, 6.7, 0.1, { evac: 0, sleeve: false, brake: true, mrs: false }))
  return finish(hi, b, t, [-3.0, 1.46, 0], g, [0, 1.08, 0], 7.4, { axles: ax, r, z: 1.05, w: 0.42 }, { rest: 0.02 })
}

// ---- 방사포 ----
function smerch(hi) {
  const b = new Bag(hi), ax = [4.4, 2.75, -2.3, -3.95], r = 0.66, W = 3.05
  chassis(b, -5.9, 5.6, W, 1.18, ax, r)
  // 앞에 앉는 유리 많은 운전실 + 승무원실
  cab(b, 4.35, 6.0, W * 0.94, 1.2, 2.75, { slope: 0.42 }); b.box(3.4, 1.95, 0, 1.8, 1.45, W * 0.92, S.paint, { c: 0.05 }); grille(b, 3.4, 2.7, 0, 1.4, 2.2, 11)
  b.box(-1.8, 1.42, 0, 7.6, 0.18, W * 0.94, S.paint); both((s) => { b.box(0.8, 1.15, s * 1.25, 1.9, 0.6, 0.42, S.paintDark, { c: 0.05 }); for (const x of [0.05, -5.2]) { b.cyl(x, 0.65, s * 1.42, 0.09, 1.0, 'y', S.bare, { seg: 12 }); b.cyl(x, 0.1, s * 1.42, 0.26, 0.1, 'y', S.dark, { seg: 18 }) } b.box(-5.92, 1.15, s * 1.2, 0.05, 0.14, 0.26, S.red) }); b.box(1.8, 1.9, 0, 0.9, 0.9, W * 0.85, S.paint, { c: 0.05 })
  const t = new Bag(hi); t.cyl(0, 0.12, 0, 1.0, 0.28, 'y', S.paintDark, { seg: 30 }); both((s) => t.box(0, 0.55, s * 0.95, 1.0, 0.8, 0.14, S.paintDark, { c: 0.04 }))
  const g = new Bag(hi), at = []
  // 4+4 아래위, 가운데 2+2로 비운 12개 발사관
  for (const [y, zs] of [[0.2, [-0.98, -0.6, -0.2, 0.2, 0.6, 0.98]], [0.6, [-0.98, -0.6, 0.6, 0.98]], [1.0, [-0.98, 0.98]]]) for (const z of zs) { at.push(['g', 7.75, y, z]); g.cyl(3.9, y, z, 0.18, 7.6, 'x', S.paint, { seg: 20 }); g.cyl(7.71, y, z, 0.16, 0.03, 'x', S.black, { seg: 18 }); if (hi) for (const u of [0.3, 2.6, 5.2, 7.5]) g.cyl(u, y, z, 0.2, 0.09, 'x', S.paintDark, { seg: 18 }) }
  for (const u of [0.6, 3.6]) g.box(u, 0.1, 0, 0.2, 0.3, 2.3, S.paintDark)
  return finish(hi, b, t, [-4.6, 1.52, 0], g, [-0.6, 0.6, 0], 7.7, { axles: ax, r, z: 1.27, w: 0.5 }, { pod: true, rest: 0, elev: 0.75, ports: [at] })
}

// ---- 수직 발사 방공·탄도미사일 차량 ----
/** o: L0,L1(뒤·앞), W, ax, cab[뒤,앞], tubes[[y,z]], len, r(관 반지름) 또는 sq(상자), px(축 위치), py */
function tel(o) {
  return (hi) => {
    const b = new Bag(hi), { W, ax } = o, r = o.wr ?? 0.66, w = W / 2
    chassis(b, o.L0, o.L1, W, 1.16, ax, r)
    if (o.low) {
      // 앞바퀴보다 앞으로 튀어나온 낮고 납작한 운전실
      const [x0, x1] = o.cab; b.sym([[x1, 0.95, w * 0.95], [x1 + 0.08, 1.55, w * 0.95], [x1 - 0.45, 2.35, w * 0.86], [x0, 2.4, w * 0.86], [x0, 0.95, w * 0.95]], S.paint, { c: 0.05 })
      both((s) => { b.poly([[x1 + 0.09, 1.62, s * 0.06], [x1 + 0.09, 1.62, s * w * 0.86], [x1 - 0.36, 2.28, s * 0.06], [x1 - 0.36, 2.28, s * w * 0.78]], S.glass, { c: 0.01 }); b.poly([[x1 - 0.35, 1.62, s * w * 0.96], [x1 - 0.65, 2.22, s * w * 0.9], [x0 + 0.35, 2.22, s * w * 0.9], [x0 + 0.35, 1.62, s * w * 0.96]], S.glass, { c: 0.01 }); headlight(b, x1 + 0.1, 1.2, s * w * 0.7); if (hi) b.tube([[x1 - 0.2, 1.7, s * w], [x1 + 0.2, 1.8, s * (w + 0.25)], [x1 + 0.2, 2.1, s * (w + 0.25)]], 0.02, S.dark, 8) }); b.box(x1 + 0.12, 0.95, 0, 0.2, 0.3, W * 0.95, S.paintDark, { c: 0.04 })
    } else if (o.cabin) o.cabin(b, W); else cab(b, ...o.cab, W, 1.16, 2.85, { slope: o.slope ?? 0.35 })
    const eb = o.cab[0] - 0.65
    b.box(eb, 1.75, 0, 1.15, 1.1, W * 0.92, S.paint, { c: 0.05 }); grille(b, eb, 2.32, 0, 0.9, W * 0.72, 9)
    const deck = (o.L0 + eb - 0.6) / 2; b.box(deck, 1.4, 0, eb - 0.6 - o.L0, 0.18, W * 0.96, S.paint)
    both((s) => {
      b.box(deck + 0.6, 1.05, s * (w - 0.24), 1.7, 0.6, 0.38, S.paintDark, { c: 0.05 }); if (hi) { b.box(deck - 1.4, 1.08, s * (w - 0.2), 1.1, 0.5, 0.34, S.paint, { c: 0.04 }); for (const k of [0.12, 0.5]) b.box(deck + k, 1.08, s * (w - 0.04), 0.3, 0.4, 0.03, S.paint, { c: 0.01 }) }
      for (const x of [eb - 1.1, o.L0 + 0.35]) { b.box(x, 1.12, s * (w - 0.02), 0.28, 0.34, 0.42, S.paintDark, { c: 0.03 }); b.cyl(x, 0.62, s * (w + 0.1), 0.09, 0.98, 'y', S.bare, { seg: 12 }); b.cyl(x, 0.09, s * (w + 0.1), 0.27, 0.1, 'y', S.dark, { seg: 20 }) }
      b.box(o.L0 - 0.02, 1.12, s * (w - 0.2), 0.05, 0.14, 0.26, S.red)
      if (o.box) b.box(deck - 0.2, 2.15, s * (w - 0.1), (eb - 0.6 - o.L0) * 0.96, 1.4, 0.12, S.paint, { c: 0.03 })
    })
    antenna(b, o.cab[0] + 0.2, 2.8, w * 0.7)
    const t = new Bag(hi); both((s) => t.box(0.05, 0.3, s * (o.tubes.reduce((a, q) => Math.max(a, Math.abs(q[1])), 0) + 0.32), 0.8, 0.62, 0.16, S.paintDark, { c: 0.04 }))
    const g = new Bag(hi), { len } = o
    for (const [y, z] of o.tubes) {
      if (o.sq) { g.box(len / 2, y, z, len, o.sq[0], o.sq[1], S.paint, { c: 0.05 }); g.box(len + 0.02, y, z, 0.06, o.sq[0] * 0.86, o.sq[1] * 0.86, S.paintDark, { c: 0.04 }); if (hi) for (const u of [0.08, 0.3, 0.52, 0.74, 0.95]) g.box(len * u, y, z, 0.08, o.sq[0] + 0.04, o.sq[1] + 0.04, S.paint, { c: 0.02 }) } else if (o.bare) {
        // 관 없이 미사일이 그대로 보이는 형식
        const q = o.r; g.lathe([[len, 0], [len * 0.93, q * 0.35], [len * 0.72, q * 0.92], [len * 0.62, q], [0.2, q], [0, q * 0.86]], S.paint, { pos: [0, y, z], seg: 30 }); g.cyl(len * 0.62, y, z, q * 1.01, 0.06, 'x', S.paintDark, { seg: 28 }); g.cyl(-0.05, y, z, q * 0.7, 0.2, 'x', S.dark, { seg: 24 }); both((s) => { for (const a of [0.785, 2.356]) g.box(0.35, y + Math.sin(a) * s * q * 1.25, z + Math.cos(a) * s * q * 1.25, 0.6, 0.03, q * 0.7, S.paintDark, { c: 0.01, rot: [-a, 0, 0] }) }); g.box(len * 0.45, y - q - 0.1, z, len * 0.8, 0.16, 0.4, S.paintDark, { c: 0.03 }); for (const u of [0.2, 0.5]) g.torus(len * u, y, z, q * 1.06, 0.05, 'x', S.paintDark)
      } else { const q = o.r; g.cyl(len / 2, y, z, q, len, 'x', S.paint, { seg: 28 }); g.lathe([[len + 0.16, 0], [len + 0.12, q * 0.7], [len, q * 1.02]], S.paintDark, { pos: [0, y, z], seg: 26 }); g.cyl(-0.05, y, z, q * 0.92, 0.12, 'x', S.dark, { seg: 24 }); if (hi) for (const u of [0.06, 0.28, 0.5, 0.72, 0.94]) g.cyl(len * u, y, z, q * 1.07, 0.09, 'x', S.paintDark, { seg: 28 }) }
    }
    for (const u of [0.22, 0.6]) g.box(len * u, (o.tubes[0][0]) - (o.r ?? o.sq?.[0] / 2 ?? 0.3) - 0.06, 0, 0.3, 0.16, o.tubes.length > 1 ? W * 0.7 : 0.9, S.paintDark, { c: 0.03 })
    if (!o.quiet && hi) both((s) => g.cyl(len * 0.25, 0.02, s * 0.35, 0.09, len * 0.42, 'x', S.bare, { seg: 12 }))
    return finish(hi, b, t, [o.px, 1.5, 0], g, [0, 0.3, 0], len, { axles: ax, r, z: w - 0.25, w: o.ww ?? 0.48 }, { vertical: true, rest: Math.PI / 2, noTraverse: true, ports: [o.tubes.map(([y, z]) => ['g', len + 0.2, y, z])] })
  }
}
const grid2 = (r) => [[r, -r - 0.03], [r, r + 0.03], [r * 3 + 0.06, -r - 0.03], [r * 3 + 0.06, r + 0.03]]
const s400 = tel({ L0: -6.4, L1: 5.4, W: 3.05, ax: [4.7, 3.0, -2.6, -4.3], cab: [4.3, 6.3], low: true, tubes: grid2(0.5), r: 0.5, len: 8.4, px: -6.1 })
const hq9 = tel({ L0: -5.9, L1: 5.0, W: 3.05, ax: [4.2, 2.6, -2.4, -4.0], cab: [3.8, 5.7], low: true, tubes: grid2(0.46), r: 0.46, len: 7.4, px: -5.6 })
const sampt = tel({ L0: -4.6, L1: 4.1, W: 2.6, ax: [3.35, 1.85, -1.95, -3.3], cab: [2.6, 4.4], tubes: [0, 1].flatMap((j) => [-0.87, -0.29, 0.29, 0.87].map((z) => [0.3 + j * 0.6, z])), sq: [0.52, 0.52], len: 5.3, px: -4.3, wr: 0.62 })
const thaad = (hi) => {
  // 비스듬히 세우는 8연장 발사관 묶음 + 뒤쪽 크레인 있는 미제 중형 트럭
  const m = tel({ L0: -6.0, L1: 5.3, W: 2.6, ax: [4.4, 2.9, -2.2, -3.6, -5.0], cab: [3.9, 5.6], slope: 0.25, tubes: [0, 1].flatMap((j) => [-0.93, -0.31, 0.31, 0.93].map((z) => [0.32 + j * 0.62, z])), sq: [0.56, 0.56], len: 6.5, px: -5.0, wr: 0.62 })(hi)
  return { ...m, vertical: false, tilt: 1.05, rest: 1.05 }
}
const arrow3 = tel({ L0: -6.0, L1: 5.2, W: 2.6, ax: [4.3, 2.8, -2.8, -4.2, -5.4], cab: [3.8, 5.5], slope: 0.3, tubes: [0, 1].flatMap((j) => [-0.78, 0, 0.78].map((z) => [0.4 + j * 0.8, z])), sq: [0.72, 0.72], len: 7.0, px: -5.7, wr: 0.6 })
const hyunmoo = tel({ L0: -6.9, L1: 5.6, W: 2.9, ax: [4.7, 3.1, -2.6, -4.2, -5.8], cab: [4.2, 6.1], slope: 0.4, tubes: [[0.6, 0]], sq: [1.15, 1.2], len: 11.2, px: -6.6 })
const iskander = tel({ L0: -6.5, L1: 5.6, W: 3.07, ax: [4.8, 3.0, -2.4, -4.3], cab: [4.4, 6.5], low: true, tubes: [[0.55, -0.55], [0.55, 0.55]], r: 0.47, bare: true, len: 7.3, px: -5.9, box: true })
const df21 = tel({ L0: -7.4, L1: 6.6, W: 3.1, ax: [5.7, 4.1, -2.4, -4.2, -6.0], cab: [5.2, 7.2], low: true, tubes: [[0.85, 0]], r: 0.8, len: 11.6, px: -7.1 })
const lora = tel({ L0: -5.0, L1: 4.4, W: 2.6, ax: [3.6, 2.1, -2.1, -3.6], cab: [2.9, 4.7], slope: 0.35, tubes: grid2(0.42), sq: [0.82, 0.84], len: 5.6, px: -4.7, wr: 0.62 })
/** 에이태큼스를 싣는 궤도형 M270 */
function m270(hi) {
  const b = new Bag(hi), W = 2.97
  hull(b, { xf: 3.45, xr: -3.45, W: W - 0.06, in: W - 1.1, yd: 1.3, yn: 0.95, gl: 0.9, sf: 0.7, yf: 1.15, ys: 1.0, under: 0.6 })
  b.sym([[3.35, 1.25, 1.3], [3.42, 1.75, 1.3], [2.95, 2.5, 1.2], [1.75, 2.55, 1.2], [1.7, 1.25, 1.3]], S.paint, { c: 0.04 })
  both((s) => { for (const [z0, z1] of [[0.06, 0.42], [0.5, 0.98]]) b.poly([[3.44, 1.8, s * z0], [3.44, 1.8, s * z1], [3.02, 2.42, s * z0], [3.02, 2.42, s * z1]], S.glass, { c: 0.01 }); b.poly([[3.0, 1.82, s * 1.3], [2.75, 2.36, s * 1.23], [2.15, 2.36, s * 1.23], [2.15, 1.82, s * 1.3]], S.glass, { c: 0.01 }); headlight(b, 3.48, 1.45, s * 0.95); b.box(-3.5, 1.1, s * 1.2, 0.05, 0.12, 0.2, S.red) })
  for (const z of [-0.7, 0, 0.7]) hatch(b, 2.3, 2.55, z, 0.28); grille(b, 1.2, 1.34, 0, 0.7, 2.0, 7); antenna(b, 1.8, 2.5, 1.0)
  const t = new Bag(hi); t.cyl(0, 0.1, 0, 0.95, 0.26, 'y', S.paintDark, { seg: 30 }); t.box(-0.2, 0.32, 0, 2.3, 0.24, 2.0, S.paint, { c: 0.04 })
  const g = new Bag(hi)
  // 발사관 상자 겉모습은 로켓 포드와 같고, 한쪽 포드가 큰 미사일 한 발짜리
  podRocket(g, 0, 4.1, 2, 3, 2, 0.155, 1.12, 0.88); g.box(2.0, 0.93, 0, 4.0, 0.1, 2.5, S.paint, { c: 0.02 }); both((s) => g.box(2.0, 0.42, s * 1.28, 4.0, 0.9, 0.1, S.paint, { c: 0.02 }))
  return finish(hi, b, t, [-1.6, 1.34, 0], g, [-1.35, 0.6, 0], 4.2, { wheels: wheelsAt(2.1, -2.2, 6), r: 0.31, y: 0.42, z: 1.22, tw: 0.53, sprocket: [2.85, 0.78, 0.27], idler: [-2.85, 0.66, 0.27], rollers: [1, -1], ry: 0.96, pads: true }, { pod: true, rest: 0, elev: 0.75, ports: [[['g', 4.2, 0.44, 0.56], ['g', 4.2, 0.44, -0.56]], [0, 1, 2, 3, 4, 5].map((i) => ['g', 4.2, 0.22 + (i > 2 ? 0.44 : 0), -0.9 + (i % 3) * 0.37])] })
}

export { tel }
export const GROUND2 = { bmp3, zbd04, puma, type89, vbci, kaav, msta, plz05, type99spg, caesar, smerch, phl03: smerch, s400, hq9, sampt, thaad, arrow3, hyunmoo, iskander, df21, lora, m270 }
