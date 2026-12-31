// 의전·경호 차량. 공개 판매 차량의 겉모습과 공개 사진의 비율만 참고해 직접 만들었다. 상표 도안은 넣지 않는다. 단위 m, 앞 +X.
import { Bag, S, both } from '../kit.js'
import { finish } from '../ground.js'

const BODY = [0x0c0e11, 0.14, 0.4, 0, 0], CHROME = [0xc9cdd0, 0.12, 0.95, 0, 0], GLASS = [0x07090b, 0.05, 0.4, 0, 0], TRIM = [0x111214, 0.6, 0.1, 0, 0], BLUE = [0x2f6bff, 0.15, 0, 0, 0], LAMP = [0xaeb8bf, 0.06, 0.35, 0, 0], ALLOY = [0x9a9ea2, 0.22, 0.85, 0, 0]
const lerp = (a, b, t) => a + (b - a) * t
/** 옆선 표 [[x, y], …]에서 값 읽기 */
const curve = (p) => (x) => { let i = 0; while (i < p.length - 2 && x < p[i + 1][0]) i += 1; const [a, b] = [p[i], p[i + 1]], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))), s = t * t * (3 - 2 * t); return lerp(a[1], b[1], s) }

/** o: L 길이, W 폭, belt 창 아래 선, hood 보닛·트렁크 높이표, cabin 지붕 [앞유리 밑, 지붕 앞, 지붕 뒤, 뒷유리 밑], H 전체 높이, r 바퀴, ax 축 */
function car(hi, o) {
  const b = new Bag(hi), F = o.L / 2, hw = o.W / 2, top = curve(o.hood), n = hi ? 46 : 14, k = hi ? 26 : 12
  // 아래 차체: 앞뒤가 둥글게 모이고 옆면은 어깨에서 꺾인다
  const plan = (x) => { const e = Math.min(1, (F - Math.abs(x)) / o.nose); return hw * (o.sq + (1 - o.sq) * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2))) }
  const rings = [], R = o.r + 0.075, wy = o.r + 0.02, xs = Array.from({ length: n + 1 }, (_, i) => F - 0.02 - (o.L - 0.04) * i / n)
  for (const c of o.ax) for (let i = 0, q = hi ? 14 : 6; i <= q; i += 1) xs.push(c + Math.cos(i / q * Math.PI) * R * 0.999)
  for (const x of xs.sort((a, b) => b - a)) {
    const w = plan(x), t = top(x), e = Math.min(1, (F - Math.abs(x)) / 0.16), y0 = Math.max(lerp(o.gc + 0.16, o.gc, Math.min(1, e)), ...o.ax.map((c) => (Math.abs(x - c) < R ? wy + Math.sqrt(R * R - (x - c) ** 2) : 0)))
    const half = [[0, y0], [0.86 * w, y0], [0.97 * w, y0 + 0.1], [w, lerp(y0, t, 0.45)], [w * 0.985, lerp(y0, t, 0.72)], [w * 0.955, t - 0.075], [w * 0.88, t - 0.02], [w * 0.5, t + 0.012], [0, t + 0.018]]
    rings.push([...half.map(([z, y]) => [x, y, z]), ...half.slice(1, -1).reverse().map(([z, y]) => [x, y, -z])])
  }
  b.loft(rings, BODY)
  // 지붕과 유리: 유리 통 위에 지붕판과 기둥을 얹는다
  const [a0, a1, c0, c1] = o.cabin, H = o.H, gw = hw * 0.93, rw = hw * o.tuck, y1 = o.belt - 0.05
  b.sym([[a0, y1, gw * 0.9], [a1, H - 0.05, rw * 0.94], [c0, H - 0.05, rw * 0.95], [c1, y1, gw * 0.9], [a1 + 0.3, y1, gw], [c0 - 0.1, y1, gw]], GLASS, { c: 0.02 })
  const roof = [[a1 + 0.1, H - 0.085, rw * 0.9], [a1 - 0.12, H - 0.035, rw * 0.98], [c0 + 0.12, H - 0.035, rw * 0.98], [c0 - 0.12, H - 0.09, rw * 0.9], [a1 - 0.5, H, rw * 0.7], [c0 + 0.6, H, rw * 0.7], [a1 - 0.12, H - 0.085, rw * 1.02], [c0 + 0.12, H - 0.085, rw * 1.02]]
  b.sym(roof, BODY, { c: 0.015 })
  const edge = (y) => lerp(gw, rw, (y - y1) / (H - 0.05 - y1)) + 0.008
  const pillar = (x0, x1, wd, surf = BODY) => both((s) => b.poly([[x0 - wd, y1, s * edge(y1)], [x0 + wd, y1, s * edge(y1)], [x1 - wd * 0.8, H - 0.06, s * edge(H - 0.06)], [x1 + wd * 0.8, H - 0.06, s * edge(H - 0.06)], [x0, y1, s * (edge(y1) - 0.05)], [x1, H - 0.06, s * (edge(H - 0.06) - 0.05)]], surf, { c: 0.006 }))
  pillar(a0 - 0.06, a1 - 0.02, 0.045); pillar(c1 + (o.suv ? 0.14 : 0.2), c0 + 0.02, o.suv ? 0.13 : 0.14)
  for (const x of o.posts) pillar(x, x - 0.03, 0.035, TRIM)
  if (hi) {
    // 창 둘레 크롬, 문 이음매, 손잡이
    both((s) => {
      b.tube([[a0 - 0.12, y1 + 0.055, s * (gw + 0.014)], [0, y1 + 0.05, s * (gw + 0.02)], [c1 + 0.16, y1 + 0.055, s * (gw + 0.012)]], 0.009, CHROME, 20)
      for (const x of o.doors) b.box(x, lerp(o.gc + 0.12, o.belt, 0.52), s * (hw + 0.001), 0.009, o.belt - o.gc - 0.2, 0.012, TRIM, { c: 0 })
      for (const x of o.handles) b.box(x, o.belt - 0.16, s * (hw + 0.004), 0.2, 0.025, 0.02, CHROME, { c: 0.004 })
      b.box((o.ax[0] + o.ax[1]) / 2, o.gc + 0.07, s * (hw - 0.02), o.ax[0] - o.ax[1] - o.r * 2.4, 0.08, 0.05, TRIM, { c: 0.01 })
      b.box((o.ax[0] + o.ax[1]) / 2, o.gc + 0.13, s * (hw + 0.003), o.ax[0] - o.ax[1] - o.r * 2.3, 0.016, 0.012, CHROME, { c: 0 })
      // 뒷거울
      b.sphere(a0 - 0.32, o.belt + 0.07, s * (hw + 0.13), 0.1, BODY, { scale: [0.75, 0.75, 1.1], seg: 14 }); b.box(a0 - 0.3, o.belt + 0.01, s * (hw + 0.03), 0.08, 0.03, 0.16, TRIM, { c: 0.005 })
      // 옆 지시등 줄
      b.box(o.ax[0] - o.r - 0.22, o.belt - 0.24, s * (hw + 0.002), 0.3, 0.02, 0.012, CHROME, { c: 0 })
    })
    b.box(a0 + 0.12, top(a0 + 0.12) + 0.035, 0, 0.05, 0.02, hw * 1.3, TRIM, { c: 0 }) // 와이퍼
  }
  // 바퀴집: 검은 반원과 테두리
  for (const x of o.ax) { b.cyl(x, wy, 0, R + 0.01, o.W - 0.62, 'z', S.black, { seg: 30 }); if (hi) both((s) => b.torus(x, wy, s * (hw - 0.012), R + 0.004, 0.016, 'z', BODY, { seg: 34, arc: Math.PI })) }
  // 알로이 휠: 밝은 원판에 어두운 살 틈
  for (const x of o.ax) both((s) => { b.cyl(x, o.r, s * (hw + 0.002), o.r * 0.64, 0.02, 'z', ALLOY, { seg: 28 }); if (hi) { for (let i = 0; i < 10; i += 1) { const a = i / 10 * Math.PI * 2; b.box(x + Math.cos(a) * o.r * 0.4, o.r + Math.sin(a) * o.r * 0.4, s * (hw + 0.011), o.r * 0.34, o.r * 0.1, 0.006, TRIM, { c: 0, rot: [0, 0, a] }) } b.cyl(x, o.r, s * (hw + 0.012), o.r * 0.13, 0.012, 'z', CHROME, { seg: 14 }) } })
  // 앞면: 그릴, 등, 흡기구, 번호판
  const fy = top(F - 0.1), g = o.grille
  if (g.crest) b.poly([[F - 0.02, g.y + g.h / 2, g.w / 2], [F - 0.02, g.y + g.h / 2, -g.w / 2], [F + 0.015, g.y + 0.03, g.w / 2 * 0.98], [F + 0.015, g.y + 0.03, -g.w / 2 * 0.98], [F + 0.015, g.y - g.h / 2, 0.1], [F + 0.015, g.y - g.h / 2, -0.1], [F - 0.08, g.y, 0]], CHROME, { c: 0.01 })
  else b.box(F - 0.015, g.y, 0, 0.06, g.h, g.w, CHROME, { c: 0.02 })
  const m = hi ? 9 : 3
  for (let i = 0; i < m; i += 1) { const y = g.y + g.h * (0.42 - 0.84 * i / (m - 1)), q = g.crest ? (y > g.y ? 0.95 : lerp(0.24, 0.93, (y - g.y + g.h / 2) / (g.h / 2))) : 0.94; b.box(F + 0.018, y, 0, 0.02, g.h / m * 0.62, g.w * q, TRIM, { c: 0 }) }
  both((s) => {
    // 앞뒤 등: 차체 모서리를 감아 돈다
    const wrapLamp = (dir, y, h, z0, back, surf) => { const P = [[F + 0.004, z0 * hw]]; for (let i = 0; i <= 5; i += 1) { const x = F - 0.02 - back * i / 5; P.push([x, plan(x) * 0.985 + 0.006]) } for (let i = 0; i < P.length - 1; i += 1) { const [p, q] = [P[i], P[i + 1]]; b.poly([p, q].flatMap(([x, z]) => [h / 2, -h / 2].flatMap((d) => [[dir * x, y + d, s * z], [dir * (x - 0.03), y + d, s * (z - 0.03)]])), surf, { c: 0 }) } }
    for (const [y, h] of o.lamps) wrapLamp(1, y, h, o.z0 ?? 0.6, o.back ?? 0.22, LAMP)
    wrapLamp(-1, o.tail[0], o.tail[1], 0.5, 0.2, S.red)
    b.box(F - 0.05, o.gc + 0.16, s * hw * 0.66, 0.1, 0.1, 0.3, TRIM, { c: 0.02 })
    b.box(-F + 0.02, o.gc + 0.09, s * hw * 0.55, 0.06, 0.05, 0.2, CHROME, { c: 0.01 })
    if (hi) b.box(F + 0.02, g.y + (g.crest ? 0.12 : 0), s * g.w * 0.3, 0.02, 0.035, 0.13, BLUE, { c: 0 }) // 그릴 속 경광등
  })
  b.box(F - 0.0, o.gc + 0.13, 0, 0.05, 0.13, hw * 0.9, TRIM, { c: 0.02 }); b.box(-F + 0.01, lerp(o.gc, o.tail[0], 0.55), 0, 0.03, 0.11, 0.5, S.white, { c: 0.004 }); void fy
  if (o.flags) both((s) => { b.cyl(F - 0.62, top(F - 0.62) + 0.17, s * hw * 0.86, 0.008, 0.36, 'y', CHROME, { seg: 8 }); b.sphere(F - 0.62, top(F - 0.62) + 0.36, s * hw * 0.86, 0.018, CHROME, { seg: 10 }) }) // 깃발은 빈 깃대만 둔다
  if (o.extra) o.extra(b, { F, hw, H })
  return finish(hi, b, null, undefined, null, undefined, 0, { axles: o.ax, r: o.r, z: hw - 0.125, w: 0.25 }, { stand: 0 })
}

const g90 = (hi) => car(hi, { L: 5.465, W: 1.93, H: 1.49, gc: 0.17, belt: 0.94, nose: 0.75, sq: 0.8, tuck: 0.66, r: 0.365, ax: [1.83, -1.54], hood: [[2.73, 0.72], [2.3, 0.86], [1.2, 0.97], [-1.9, 1.0], [-2.73, 0.98]], cabin: [1.32, 0.45, -1.35, -2.2], posts: [0.05, -1.2], doors: [1.05, 0.0, -1.3], handles: [0.22, -1.0],
  grille: { crest: 1, y: 0.58, h: 0.52, w: 0.86 }, lamps: [[0.74, 0.035], [0.66, 0.035]], tail: [0.8, 0.035], flags: 1 })
const beast = (hi) => car(hi, { L: 5.75, W: 2.1, H: 1.78, gc: 0.25, belt: 1.14, nose: 0.5, sq: 0.88, tuck: 0.76, r: 0.45, ax: [1.9, -1.85], hood: [[2.87, 0.98], [2.4, 1.1], [1.25, 1.18], [-1.95, 1.2], [-2.87, 1.16]], cabin: [1.35, 0.72, -1.55, -2.1], posts: [0.12, -0.7], doors: [1.05, 0.08, -1.02], handles: [0.28, -0.8],
  grille: { y: 0.82, h: 0.46, w: 1.05 }, z0: 0.7, back: 0.1, lamps: [[0.99, 0.09], [0.86, 0.09]], tail: [0.9, 0.34], flags: 1, extra(b) { b.cyl(-1.75, 1.86, 0.3, 0.012, 0.2, 'y', S.dark, { seg: 8 }); b.box(-1.5, 1.79, 0, 0.3, 0.06, 0.2, S.dark, { c: 0.02 }) } })
const rails = (y, w, x0, x1) => (b, { hw }) => {
  both((s) => { b.box((x0 + x1) / 2, y, s * hw * w, x0 - x1, 0.03, 0.035, S.dark, { c: 0.01 }); b.box(x0 + 0.35, y - 0.12, s * 0.3, 0.03, 0.03, 0.22, BLUE, { c: 0 }) })
  for (const [x, h] of [[x1 + 0.35, 0.4], [x1 + 0.7, 0.28]]) b.cyl(x, y + h / 2, 0, 0.007, h, 'y', S.dark, { seg: 6 }); b.box(x1 + 0.95, y + 0.03, 0, 0.32, 0.07, 0.26, S.dark, { c: 0.03 })
}
const suvkr = (hi) => car(hi, { L: 4.95, W: 1.975, H: 1.74, gc: 0.22, belt: 1.12, nose: 0.6, sq: 0.84, tuck: 0.75, r: 0.4, suv: 1, ax: [1.55, -1.41], hood: [[2.47, 0.92], [2.05, 1.06], [1.2, 1.14], [-2.2, 1.16], [-2.47, 1.12]], cabin: [1.25, 0.5, -1.95, -2.36], posts: [0.0, -1.05, -1.75], doors: [0.95, -0.02, -1.1], handles: [0.16, -0.86],
  grille: { crest: 1, y: 0.74, h: 0.58, w: 0.9 }, lamps: [[0.93, 0.035], [0.84, 0.035]], tail: [0.98, 0.1], extra: rails(1.75, 0.66, 0.35, -1.8) })
const suvus = (hi) => car(hi, { L: 5.73, W: 2.06, H: 1.92, gc: 0.26, belt: 1.22, nose: 0.4, sq: 0.9, tuck: 0.79, r: 0.43, suv: 1, ax: [1.83, -1.57], hood: [[2.86, 1.08], [2.5, 1.2], [1.4, 1.26], [-2.6, 1.27], [-2.86, 1.24]], cabin: [1.42, 0.78, -2.48, -2.8], posts: [0.22, -0.9, -1.75], doors: [1.12, 0.18, -0.96], handles: [0.38, -0.72],
  grille: { y: 0.92, h: 0.44, w: 1.24 }, z0: 0.72, back: 0.1, lamps: [[1.05, 0.09], [0.86, 0.03]], tail: [1.05, 0.42], extra: rails(1.94, 0.7, 0.55, -2.35) })
export const SPECIAL_CARS = { g90, beast, suvkr, suvus }
