// 방공 차량과 레이더·전자전 차량. 겉모습은 공개 사진에서 보이는 특징만 단순화했다.
import { Bag, S, both, hatch, periscopes, smokers, machineGun, sight, antenna, grille, finish, jacks, tail, panel, shelter, truck, tracked, wheeled, gun, tubeAt, missile, rotor } from './land-kit.js'

const top = (b, L, yd, z = -0.75) => { hatch(b, L / 2 - 1.7, yd, z, 0.3); periscopes(b, L / 2 - 1.7, yd - 0.02, z, 0.42, 3, -0.6, 0.6); grille(b, L / 2 - 1.7, yd + 0.01, -z, 1.0, 0.9, 10) }

/** K30 비호 복합: 양옆 30mm, 그 위 신궁 2발들이 상자, 지붕 뒤 탐색 레이더 */
const biho = (hi) => {
  const { b, gear } = tracked(hi, { L: 6.77, W: 3.3, yd: 1.75, n: 6, gl: 1.7, pads: true }); top(b, 6.77, 1.75)
  const t = new Bag(hi)
  t.cyl(0, 0.05, 0, 1.05, 0.14, 'y', S.dark, { seg: 30 }); t.sym([[1.1, 0.1, 0.62], [0.85, 1.12, 0.55], [0.5, 0.1, 0.95], [0.3, 1.16, 0.85], [-1.35, 0.1, 0.95], [-1.3, 1.16, 0.85]], S.paint, { c: 0.03 })
  t.box(0.75, 1.36, 0.1, 0.5, 0.42, 0.5, S.paint, { c: 0.05 }); t.box(1.01, 1.38, 0.1, 0.02, 0.28, 0.36, S.lens, { c: 0 }); hatch(t, -0.2, 1.16, 0.42, 0.3); periscopes(t, -0.2, 1.14, 0.42, 0.42, 6, -2, 2)
  // 탐색 레이더: 낮은 받침 위 가로로 긴 판
  t.cyl(-0.95, 1.3, 0, 0.26, 0.3, 'y', S.paintDark, { seg: 20 }); t.box(-0.95, 1.72, 0, 0.34, 0.56, 1.7, S.radome, { c: 0.08, rot: [0, 0, 0.14] }); t.box(-1.13, 1.7, 0, 0.12, 0.5, 1.4, S.paintDark, { rot: [0, 0, 0.14] })
  both((s) => smokers(t, 0.85, 0.75, s * 0.86, s * 0.6, 3, 2)); antenna(t, -1.2, 1.16, 0.7); antenna(t, -1.2, 1.16, -0.7)
  const g = new Bag(hi)
  both((s) => { g.box(0.05, 0, s * 1.3, 1.5, 0.52, 0.42, S.paint, { c: 0.06 }); g.cyl(0, 0, s * 1.05, 0.16, 0.24, 'z', S.dark, { seg: 16 }); g.at(0.75, 0, s * 1.3, () => gun(g, 0, 0, 2.35, 0.036)); g.box(0.1, 0.46, s * 1.36, 1.75, 0.32, 0.4, S.paint, { c: 0.04 }); both((k) => g.cyl(0.99, 0.46, s * 1.36 + k * 0.095, 0.075, 0.03, 'x', S.black, { seg: 14 })) })
  return finish(hi, b, t, [-0.6, 1.78, 0], g, [0.15, 0.6, 0], 3.1, gear, { ports: [[1, -1].map((s) => ['g', 3.2, 0, s * 1.3]), [1, -1].map((s) => ['g', 1.05, 0.46, s * 1.36])] })
}
/** 천마: 포탑 양옆 4발씩, 가운데 추적 레이더, 뒤쪽 탐색 레이더 */
const chunma = (hi) => {
  const { b, gear } = tracked(hi, { L: 6.88, W: 3.49, yd: 1.75, n: 6, gl: 1.7, pads: true }); top(b, 6.88, 1.75)
  const t = new Bag(hi)
  t.cyl(0, 0.06, 0, 1.1, 0.16, 'y', S.dark, { seg: 30 }); t.sym([[0.95, 0.12, 0.6], [0.7, 1.35, 0.52], [-1.3, 0.12, 0.72], [-1.25, 1.35, 0.6]], S.paint, { c: 0.04 })
  t.cyl(0.92, 0.86, 0, 0.46, 0.2, 'x', S.radome, { seg: 32, rot: [0, 0, 0.1] }); t.cyl(0.86, 0.86, 0, 0.51, 0.12, 'x', S.paintDark, { seg: 32, rot: [0, 0, 0.1] }); t.box(0.75, 0.32, 0.3, 0.36, 0.28, 0.3, S.paint, { c: 0.04 }); t.box(0.94, 0.33, 0.3, 0.02, 0.17, 0.2, S.lens, { c: 0 })
  t.cyl(-0.8, 1.5, 0, 0.24, 0.34, 'y', S.paintDark, { seg: 20 }); t.sym([[-0.55, 1.68, 0.95], [-0.7, 2.22, 0.95], [-0.98, 2.22, 0.95], [-0.88, 1.66, 0.95]], S.radome, { c: 0.06 }); t.box(-1.02, 1.95, 0, 0.14, 0.4, 1.4, S.paintDark, { rot: [0, 0, 0.16] }); antenna(t, -1.2, 1.35, 0.5); antenna(t, -1.2, 1.35, -0.5)
  const g = new Bag(hi), at = []
  both((s) => { g.cyl(0, 0.0, s * 0.72, 0.15, 0.3, 'z', S.dark, { seg: 16 }); for (const y of [-0.19, 0.19]) for (const z of [0.98, 1.34]) { tubeAt(g, -1.15, 2.6, y, s * z, 0.165); at.push(['g', 1.5, y, s * z]) } g.box(0, 0, s * 1.16, 0.9, 0.84, 0.1, S.paintDark, { c: 0.03 }) })
  return finish(hi, b, t, [-0.5, 1.8, 0], g, [-0.1, 0.72, 0], 1.6, gear, { rest: 0.12, ports: [at] })
}
/** 35mm 쌍열 자주대공포(게파르트·87식·PGZ-09): 포탑 양옆에 붙은 긴 기관포, 앞 추적 레이더와 뒤 탐색 레이더 */
const flak = (hi, o) => {
  const { b, gear } = tracked(hi, o); top(b, o.L, o.yd, o.dz ?? -0.8)
  const t = new Bag(hi), h = o.th, w = o.tw2
  t.cyl(0, 0.04, 0, w + 0.05, 0.12, 'y', S.dark, { seg: 32 }); t.sym([[1.45, 0.08, w * 0.55], [1.2, h * 0.86, w * 0.5], [0.7, 0.06, w * 0.95], [0.6, h, w * 0.8], [-1.55, 0.08, w * 0.95], [-1.5, h, w * 0.8]], S.paint, { c: 0.04 })
  // 앞 추적 레이더
  if (o.dish) { t.cyl(1.5, h * 0.62, 0, 0.44, 0.24, 'x', S.radome, { seg: 32 }); t.lathe([[1.62, 0.44], [1.8, 0.3], [1.86, 0]], S.radome, { pos: [0, h * 0.62, 0], seg: 30 }) } else { t.box(0.75, h + 0.36, 0.3, 0.3, 0.6, 0.6, S.paint, { c: 0.05 }); t.box(0.92, h + 0.36, 0.3, 0.03, 0.5, 0.5, S.radome, { c: 0.02 }); t.cyl(0.6, h + 0.06, 0.3, 0.2, 0.18, 'y', S.dark, { seg: 16 }) }
  // 뒤 탐색 레이더
  const sx = -1.35, sy = h + (o.mast ?? 0.55); t.box(sx, h + 0.2, 0, 0.36, 0.42, 0.5, S.paintDark, { c: 0.04 }); if (o.mast > 0.7) t.box(sx, h + o.mast / 2, 0, 0.2, o.mast, 0.24, S.paintDark, { c: 0.03 })
  t.box(sx + 0.05, sy + 0.18, 0, 0.26, o.sh ?? 0.5, o.sw ?? 1.9, S.radome, { c: 0.08, rot: [0, 0, 0.1] }); t.box(sx - 0.14, sy + 0.18, 0, 0.14, (o.sh ?? 0.5) * 0.8, (o.sw ?? 1.9) * 0.8, S.paintDark, { rot: [0, 0, 0.1] })
  hatch(t, -0.4, h, 0.42, 0.31); hatch(t, -0.4, h, -0.42, 0.31); periscopes(t, -0.4, h - 0.02, 0.42, 0.42, 6, -2, 2); sight(t, 0.3, h, -0.42, 0.42, 0.17); both((s) => smokers(t, 0.9, 0.35, s * w * 0.8, s * 0.7, o.smoke ?? 4, 2)); antenna(t, -1.4, h, 0.65)
  const g = new Bag(hi), z = w + 0.24
  both((s) => { g.box(0, 0, s * z, 1.9, 0.56, 0.44, S.paint, { c: 0.08 }); g.cyl(-0.2, 0, s * (w - 0.02), 0.24, 0.4, 'z', S.paintDark, { seg: 20 }); g.at(0.95, 0, s * z, () => gun(g, 0, 0, o.gl2 ?? 2.6, 0.045, { jacket: 0.45 })); g.cyl(0.95 + (o.gl2 ?? 2.6) + 0.14, 0, s * z, 0.085, 0.2, 'x', S.steel, { seg: 14 }) })
  return finish(hi, b, t, [o.tx ?? -0.5, o.yd + 0.02, 0], g, [0.25, h * 0.52, 0], 3.7, gear, { ports: [[1, -1].map((s) => ['g', 3.8, 0, s * z]), null] })
}
const gepard = (hi) => flak(hi, { L: 6.85, W: 3.71, yd: 1.5, n: 7, gl: 1.75, tw: 0.55, r: 0.33, rear: true, pads: true, th: 1.12, tw2: 1.12, dish: true, mast: 0.62, sw: 1.9, sh: 0.62, gl2: 3.1, tx: 0.1 })
const type87 = (hi) => flak(hi, { L: 6.7, W: 3.18, yd: 1.5, n: 5, gl: 1.7, tw: 0.52, r: 0.36, rear: true, pads: true, th: 1.12, tw2: 1.0, mast: 1.15, sw: 1.5, sh: 0.55, gl2: 3.0, tx: 0.0, smoke: 3 })
const pgz09 = (hi) => flak(hi, { L: 6.7, W: 3.2, yd: 1.62, n: 6, gl: 1.6, tw: 0.5, th: 1.15, tw2: 1.02, mast: 1.35, sw: 1.75, sh: 0.5, gl2: 2.7, tx: -0.5, smoke: 3 })
/** 퉁구스카: 쌍열 30mm 두 벌, 바깥쪽 아래 미사일 4발씩, 앞 둥근 추적 레이더, 뒤 접시형 탐색 레이더 */
const tunguska = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.9, W: 3.25, yd: 1.62, n: 6, gl: 1.9, tw: 0.48, r: 0.33, rear: true, skirt: false }); top(b, 7.9, 1.62)
  const t = new Bag(hi)
  t.cyl(0, 0.06, 0, 1.15, 0.16, 'y', S.dark, { seg: 32 }); t.sym([[1.3, 0.1, 0.55], [1.15, 1.1, 0.5], [0.75, 0.1, 0.95], [0.6, 1.2, 0.82], [-1.75, 0.1, 0.95], [-1.7, 1.2, 0.82]], S.paint, { c: 0.04 })
  t.cyl(1.36, 0.72, 0, 0.44, 0.26, 'x', S.radome, { seg: 32 }); t.lathe([[1.48, 0.44], [1.66, 0.34], [1.74, 0]], S.radome, { pos: [0, 0.72, 0], seg: 28 })
  t.box(-1.45, 1.36, 0, 0.4, 0.36, 0.6, S.paintDark, { c: 0.04 }); t.sym([[-1.2, 1.6, 0.98], [-1.05, 2.1, 0.85], [-1.28, 2.14, 0.85], [-1.45, 1.6, 0.98]], S.radome, { c: 0.05 }); t.box(-1.5, 1.86, 0, 0.12, 0.38, 1.3, S.paintDark)
  t.box(0.3, 1.42, 0.35, 0.4, 0.42, 0.42, S.paint, { c: 0.05 }); t.box(0.51, 1.44, 0.35, 0.02, 0.26, 0.3, S.lens, { c: 0 }); hatch(t, -0.5, 1.2, -0.4, 0.32); antenna(t, -1.6, 1.2, 0.7)
  const g = new Bag(hi), mg = []
  both((s) => { g.box(0, 0.12, s * 1.3, 1.5, 0.5, 0.5, S.paint, { c: 0.07 }); g.cyl(-0.1, 0.05, s * 1.02, 0.2, 0.24, 'z', S.dark, { seg: 18 }); both((k) => gun(g, 0.14 + k * 0.1, s * 1.3, 3.15, 0.034)); for (const [y, z] of [[-0.24, 1.3], [-0.24, 1.58], [-0.52, 1.3], [-0.52, 1.58]]) { tubeAt(g, -1.05, 2.55, y, s * z, 0.115); mg.push(['g', 1.55, y, s * z]) } })
  return finish(hi, b, t, [-0.5, 1.66, 0], g, [0.2, 0.72, 0], 3.2, gear, { rest: 0.06, ports: [mg, [1, -1].map((s) => ['g', 3.3, 0.14, s * 1.3])] })
}
/** 토르: 통째로 도는 높은 포탑, 앞면 위상배열 판, 위의 탐색 레이더. 미사일은 포탑 안에서 위로 솟는다 */
const tor = (hi) => {
  const { b, gear } = tracked(hi, { L: 7.5, W: 3.3, yd: 1.45, n: 6, gl: 1.6, tw: 0.48, r: 0.33, rear: true, skirt: false }); b.box(2.55, 1.62, 0, 1.1, 0.42, 2.4, S.paint, { c: 0.08 }); b.box(3.06, 1.66, 0, 0.05, 0.2, 1.7, S.glass, { c: 0.01, rot: [0, 0, 0.3] }); hatch(b, 2.4, 1.83, -0.7, 0.3); grille(b, -2.9, 1.46, 0, 0.9, 2.2, 9)
  const t = new Bag(hi)
  t.cyl(0, 0.05, 0, 1.3, 0.14, 'y', S.dark, { seg: 34 }); t.sym([[1.35, 0.1, 0.62], [1.25, 1.75, 0.6], [0.95, 0.1, 1.38], [0.85, 1.8, 1.3], [-1.75, 0.1, 1.38], [-1.75, 1.8, 1.3]], S.paint, { c: 0.05 })
  t.cyl(1.36, 0.98, 0, 0.62, 0.16, 'x', S.paintDark, { seg: 8, rot: [0.39, 0, 0.06] }); t.cyl(1.46, 0.985, 0, 0.55, 0.05, 'x', S.radome, { seg: 34, rot: [0, 0, 0.06] })
  if (hi) for (let i = 0; i < 4; i += 1) for (const s of [1, -1]) t.box(-0.75 + i * 0.36, 1.83, s * 0.36, 0.32, 0.05, 0.62, S.paintDark, { c: 0.02 })
  t.box(-1.35, 2.0, 0, 0.4, 0.42, 0.7, S.paintDark, { c: 0.05 }); t.box(-1.2, 2.72, 0, 0.3, 0.95, 2.1, S.radome, { c: 0.08, rot: [0, 0, 0.2] }); t.box(-1.4, 2.68, 0, 0.14, 0.78, 1.7, S.paintDark, { rot: [0, 0, 0.2] }); t.box(1.2, 1.98, 0.85, 0.4, 0.34, 0.34, S.paint, { c: 0.04 }); t.box(1.41, 1.99, 0.85, 0.02, 0.2, 0.22, S.lens, { c: 0 }); antenna(t, -1.6, 1.8, 1.1)
  const g = new Bag(hi); g.box(0, 0, 0, 0.1, 0.1, 0.1, S.dark)
  return finish(hi, b, t, [-0.55, 1.5, 0], g, [-0.3, 1.7, 0], 0.4, gear, { vertical: true, ports: [[0, 1, 2, 3].flatMap((i) => [1, -1].map((s) => ['t', -0.75 + i * 0.36, 1.95, s * 0.36]))] })
}
/** 부크: 관 없이 그대로 보이는 미사일 네 발과 앞쪽 둥근 레이더 덮개 */
const buk = (hi) => {
  const { b, gear } = tracked(hi, { L: 9.3, W: 3.25, yd: 1.55, n: 6, gl: 1.9, w0: 3.0, w1: -3.2, tw: 0.48, r: 0.35, rear: true, skirt: false }); b.box(3.05, 1.7, 0, 1.3, 0.4, 2.5, S.paint, { c: 0.08 }); b.box(3.66, 1.74, 0, 0.05, 0.2, 1.8, S.glass, { c: 0.01, rot: [0, 0, 0.3] }); hatch(b, 2.9, 1.9, -0.7, 0.3); grille(b, -3.7, 1.56, 0, 1.0, 2.2, 9)
  const t = new Bag(hi)
  t.cyl(0, 0.05, 0, 1.25, 0.14, 'y', S.dark, { seg: 34 }); t.sym([[1.7, 0.12, 0.85], [1.5, 1.05, 0.72], [-2.1, 0.12, 1.05], [-2.1, 0.95, 0.9]], S.paint, { c: 0.05 })
  t.lathe([[1.4, 0.72], [1.9, 0.72], [2.25, 0.6], [2.5, 0.36], [2.58, 0]], S.radome, { pos: [0, 0.92, 0], seg: 34 }); t.box(0.9, 1.2, 0.95, 0.5, 0.36, 0.3, S.paint, { c: 0.04 }); t.box(1.16, 1.22, 0.95, 0.02, 0.2, 0.2, S.lens, { c: 0 }); hatch(t, 0.4, 1.02, -0.3, 0.3); antenna(t, -0.2, 1.0, 1.0)
  const g = new Bag(hi), at = []
  g.box(1.5, 0.02, 0, 4.4, 0.2, 2.5, S.paintDark, { c: 0.04 }); for (const z of [-1.08, -0.36, 0.36, 1.08]) { g.box(1.7, 0.17, z, 4.6, 0.12, 0.16, S.paint); missile(g, -0.5, 5.4, 0.45, z, 0.2); at.push(['g', 5.0, 0.45, z]) }
  return finish(hi, b, t, [-0.1, 1.6, 0], g, [-2.0, 1.15, 0], 5.0, gear, { rest: 0.05, ports: [at] })
}
/** 아이언 돔 발사대: 트럭에 실은 20발들이 상자 */
const irondome = (hi) => {
  const { b, top: y, gear } = truck(hi, { L: 9.4, W: 2.5, ax: [3.3, -1.9, -3.3], cl: 1.75, ch: 2.85, slope: 0.25 }); shelter(b, 1.1, 2.35, y, y + 1.1, 2.2); jacks(b, [0.6, -4.3], 1.36)
  const t = new Bag(hi); t.cyl(0, 0.1, 0, 0.9, 0.24, 'y', S.paintDark, { seg: 28 }); both((s) => t.poly([[-0.9, 0.2, s * 1.05], [-0.7, 0.95, s * 1.05], [-0.3, 0.95, s * 1.05], [0.6, 0.2, s * 1.05], [-0.9, 0.2, s * 1.17], [-0.7, 0.95, s * 1.17], [-0.3, 0.95, s * 1.17], [0.6, 0.2, s * 1.17]], S.paint, { c: 0.02 }))
  const g = new Bag(hi), at = []
  g.box(1.6, 0.86, 0, 3.4, 1.72, 2.0, S.paint, { c: 0.03 }); for (let i = 0; i < 5; i += 1) for (let j = 0; j < 4; j += 1) { const z = (i - 2) * 0.385, yy = 0.24 + j * 0.415; g.box(3.31, yy, z, 0.04, 0.36, 0.33, S.canvas, { c: 0.02 }); at.push(['g', 3.4, yy, z]) } if (hi) for (const u of [0.05, 0.85, 1.65, 2.45, 3.2]) g.box(u, 0.86, 0, 0.07, 1.8, 2.08, S.paint, { c: 0.015 })
  return finish(hi, b, t, [-2.7, y, 0], g, [-0.6, 0.45, 0], 3.4, gear, { rest: 1.15, ports: [at] })
}
/** 어벤저: 험비 짐칸의 조종탑과 양옆 스팅어 4발들이 상자 */
const avenger = (hi) => {
  const b = new Bag(hi), ax = [1.62, -1.68], r = 0.46, w = 1.09
  for (const x of ax) { b.cyl(x, r, 0, 0.08, 1.6, 'z', S.dark, { seg: 10 }) } both((s) => b.box(0, 0.62, s * 0.4, 4.4, 0.2, 0.12, S.paintDark))
  b.sym([[2.42, 0.62, w * 0.94], [2.42, 0.98, w * 0.94], [2.2, 1.1, w * 0.92], [0.75, 1.22, w], [0.75, 0.6, w]], S.paint, { c: 0.04 }); b.sym([[0.75, 0.6, w], [0.75, 1.22, w], [0.4, 1.78, w * 0.86], [-0.6, 1.78, w * 0.86], [-0.62, 0.6, w]], S.paint, { c: 0.04 })
  both((s) => { b.poly([0, 0.07].flatMap((k) => [[0.71 + k, 1.28, s * 0.05], [0.71 + k, 1.28, s * w * 0.9], [0.43 + k, 1.7, s * 0.05], [0.43 + k, 1.7, s * w * 0.78]]), S.glass, { c: 0.008 }); b.poly([0.05, 0].flatMap((k) => [[0.55, 1.28, s * (w * 0.97 + k)], [0.3, 1.68, s * (w * 0.88 + k)], [-0.5, 1.68, s * (w * 0.88 + k)], [-0.5, 1.28, s * (w * 0.97 + k)]]), S.glass, { c: 0.008 }); headlight2(b, 2.44, 0.88, s * 0.82); b.box(-2.42, 0.85, s * 0.9, 0.05, 0.12, 0.16, S.red) })
  b.box(-1.52, 0.86, 0, 1.82, 0.5, 2.14, S.paint, { c: 0.04 }); b.box(2.5, 0.62, 0, 0.12, 0.2, 2.0, S.paintDark, { c: 0.03 }); if (hi) for (let i = 0; i < 7; i += 1) b.box(2.44, 0.86, -0.42 + i * 0.14, 0.03, 0.26, 0.05, S.dark, { c: 0 })
  const t = new Bag(hi); t.cyl(0, 0.06, 0, 0.72, 0.16, 'y', S.dark, { seg: 28 }); t.sym([[0.62, 0.12, 0.36], [0.7, 0.55, 0.38], [0.35, 1.2, 0.32], [-0.6, 1.24, 0.36], [-0.72, 0.12, 0.42]], S.paint, { c: 0.04 }); t.poly([[0.71, 0.6, -0.34], [0.71, 0.6, 0.34], [0.38, 1.17, -0.28], [0.38, 1.17, 0.28]], S.glass, { c: 0.01 })
  const g = new Bag(hi), at = []
  both((s) => { g.cyl(0, 0, s * 0.5, 0.1, 0.3, 'z', S.dark, { seg: 14 }); g.box(0.05, 0.1, s * 0.82, 1.55, 0.6, 0.4, S.paint, { c: 0.04 }); for (const y of [-0.05, 0.25]) for (const k of [-0.095, 0.095]) { g.cyl(0.84, y, s * 0.82 + k, 0.07, 0.03, 'x', S.black, { seg: 14 }); at.push(['g', 0.9, y, s * 0.82 + k]) } }); g.box(0.1, -0.32, 0.82, 0.8, 0.18, 0.2, S.paintDark, { c: 0.02 }); g.cyl(1.0, -0.32, 0.82, 0.025, 1.2, 'x', S.steel, { seg: 10 }); g.cyl(0.62, -0.02, -0.52, 0.12, 0.3, 'x', S.paintDark, { seg: 16 }); g.cyl(0.78, -0.02, -0.52, 0.1, 0.02, 'x', S.lens, { seg: 16 })
  return finish(hi, b, t, [-1.4, 1.12, 0], g, [0, 0.72, 0], 0.9, { axles: ax, r, z: 0.92, w: 0.32 }, { rest: 0.15, ports: [at, [['g', 1.65, -0.32, 0.82]]] })
}
const headlight2 = (b, x, y, z) => { b.cyl(x, y, z, 0.1, 0.05, 'x', S.lamp, { seg: 16 }); b.cyl(x - 0.02, y, z, 0.13, 0.05, 'x', S.paintDark, { seg: 16 }) }

/** 도는 배열 레이더를 실은 트럭. panel: [폭, 높이, 뒤로 눕는 각], my: 판 아래 끝 높이 */
const radarTruck = (o) => (hi) => {
  const { b, back, top: y, x0, gear } = truck(hi, o), px = o.px ?? (x0 + back) / 2 - 0.9, [w, h, a] = o.panel
  if (o.box) shelter(b, ...o.box, y, y + o.bh, o.W * 0.94); jacks(b, o.jk ?? [back - 0.7, x0 + 0.4], o.W / 2 + 0.12)
  b.cyl(px, y + 0.12, 0, 0.85, 0.26, 'y', S.paintDark, { seg: 30 }); if (o.mast) { b.box(px, y + o.mast / 2 + 0.15, 0, 0.5, o.mast + 0.3, 0.6, S.paint, { c: 0.05 }); both((s) => b.tube([[px - 0.9, y + 0.1, s * 0.5], [px - 0.1, y + o.mast * 0.8, s * 0.3]], 0.07, S.bare, 3)) } antenna(b, back - 0.3, y + (o.box ? o.bh : 0.6), o.W * 0.38); o.extra?.(b, y, back, x0)
  const m = y + 0.25 + (o.mast ?? 0)
  return finish(hi, b, null, null, null, null, 0, gear, { rotors: [rotor(hi, [px, m, 0], 1.3, (r) => { r.box(0, 0.16, 0, 0.8, 0.34, Math.min(1.6, w * 0.6), S.paintDark, { c: 0.05 }); both((s) => r.box(-0.12, 0.45, s * w * 0.24, 0.5, 0.6, 0.16, S.paint, { c: 0.03 })); panel(r, 0, 0.32 + h / 2, w, h, a, { t: o.t ?? 0.36, rows: o.rows ?? 9 }); r.box(-0.32, 0.32 + h * 0.4, 0, 0.3, h * 0.55, w * 0.55, S.paintDark, { c: 0.04 }); o.on?.(r, w, h) })] })
}
const mfr = radarTruck({ L: 8.9, W: 2.5, ax: [3.2, 1.75, -1.85, -3.25], cl: 1.75, ch: 2.9, box: [1.0, 2.2], bh: 1.25, panel: [2.35, 2.5, 0.35], px: -2.5 })
const tpq53 = radarTruck({ L: 7.8, W: 2.44, ax: [2.7, -1.35, -2.75], cl: 1.7, ch: 2.7, slope: 0.2, box: [0.5, 1.6], bh: 0.9, panel: [2.2, 1.55, 0.3], px: -1.9, rows: 7 })
const gm200 = radarTruck({ L: 8.6, W: 2.5, ax: [3.05, 1.6, -1.75, -3.1], cl: 1.75, ch: 2.85, box: [0.2, 2.1], bh: 1.35, mast: 1.5, panel: [2.3, 1.35, 0.15], px: -2.4, rows: 8 })
/** 네보-M의 미터파 레이더: 가로로 길게 펼친 판과 앞으로 튀어나온 짧은 소자들 */
const nebo = radarTruck({ L: 11.4, W: 3.05, ax: [4.4, 2.9, -2.2, -3.9], r: 0.66, cl: 1.9, ch: 2.75, slope: 0.35, box: [0.8, 2.9], bh: 1.2, mast: 1.0, panel: [9.0, 2.6, 0.08], px: -2.6, t: 0.16, rows: 5, on(r, w, h) { for (let i = 0; i < (r.hi ? 14 : 7); i += 1) for (let j = 0; j < 4; j += 1) { const z = ((i + 0.5) / (r.hi ? 14 : 7) - 0.5) * w * 0.95, y = 0.55 + j * h * 0.27; r.cyl(0.32, y, z, 0.025, 0.55, 'x', S.white, { seg: 8 }); r.cyl(0.58, y, z, 0.02, 0.5, 'y', S.white, { seg: 8 }) } both((s) => r.tube([[-0.3, 0.3, s * 0.5], [-0.15, 0.32 + h * 0.8, s * w * 0.38]], 0.05, S.paintDark, 3)) } })
/** 크라수하-4: 상자형 차체 위의 큰 접시 안테나 세 개 */
const krasukha = (hi) => {
  const { b, back, top: y, x0, gear } = truck(hi, { L: 9.9, W: 2.55, ax: [3.7, 2.2, -1.7, -3.2], r: 0.64, cl: 2.0, ch: 2.95, slope: 0.3 }); shelter(b, -1.6, back - 0.25, y, y + 1.5, 2.5); jacks(b, [back - 0.6, x0 + 0.4], 1.38); antenna(b, 1.2, y + 1.5, 0.9)
  b.box(-3.2, y + 0.2, 0, 2.6, 0.3, 2.2, S.paint, { c: 0.04 })
  const dish = (r, x, yy, z, q) => { r.lathe([[0, 0.05], [0.12, q * 0.45], [0.36, q * 0.86], [0.55, q], [0.5, q], [0.3, q * 0.84], [0.05, q * 0.42], [-0.06, 0.05]], S.white, { pos: [x, yy, z], seg: 36 }); r.cyl(x + 0.45, yy, z, 0.045, 0.85, 'x', S.paintDark, { seg: 10 }); r.cyl(x + 0.88, yy, z, 0.12, 0.14, 'x', S.dark, { seg: 16 }); r.box(x - 0.2, yy, z, 0.35, q * 0.7, q * 0.7, S.paintDark, { c: 0.05 }) }
  return finish(hi, b, null, null, null, null, 0, gear, { rotors: [rotor(hi, [-3.2, y + 0.35, 0], 0.5, (r) => { r.cyl(0, 0.2, 0, 0.6, 0.4, 'y', S.paintDark, { seg: 26 }); r.box(-0.1, 1.15, 0, 0.5, 1.6, 0.6, S.paint, { c: 0.05 }); dish(r, 0.2, 1.5, 0.72, 0.68); dish(r, 0.2, 1.5, -0.72, 0.68); dish(r, 0.2, 2.75, 0, 0.52); r.box(-0.1, 2.2, 0, 0.3, 1.0, 0.4, S.paintDark, { c: 0.04 }) })] })
}
export const LAND_AD = { biho, chunma, gepard, tunguska, tor, buk, pgz09, type87, irondome, avenger, mfr, tpq53, nebo, gm200, krasukha }
