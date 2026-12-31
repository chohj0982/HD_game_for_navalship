// 전장의 생산·지원 시설 모형: 훈련소, 군수공장, 보급창, 군사기지. 모두 흔히 볼 수 있는 건물 모양으로 지어냈고 실제 부대의 배치를 옮기지 않았다
import * as THREE from 'three'
import { Bag, S, both, paintMaterial } from './kit.js'

const M = (c, r = 0.9, m = 0) => [c, r, m, 0, 0]
const CON = M(0x8f8c84), ASP = M(0x4b4c4a, 0.95), CREAM = M(0xb9b19a), OLIVE = M(0x5a5f45), DARK = M(0x3a3d38), ROOF = M(0x56605a, 0.6, 0.3), TIN = M(0x8b9296, 0.45, 0.6), BRICK = M(0x7d4f3e), WHITE = M(0xd6d4c8), PIPE = M(0xa7abab, 0.4, 0.7), WOOD = M(0x7a6242)

function windows(b, x, y, z, w, n, face, rows = 1) { for (let r = 0; r < rows; r += 1) for (let i = 0; i < n; i += 1) { const p = -w / 2 + w * (i + 0.5) / n; if (face === 'z') { b.box(x + p, y + r * 3.1, z, 1.5, 1.4, 0.16, WHITE, { c: 0 }); b.box(x + p, y + r * 3.1, z + Math.sign(z || 1) * 0.05, 1.25, 1.15, 0.16, S.glass, { c: 0 }) } else { b.box(x, y + r * 3.1, z + p, 0.16, 1.4, 1.5, WHITE, { c: 0 }); b.box(x + 0.05 * face, y + r * 3.1, z + p, 0.16, 1.15, 1.25, S.glass, { c: 0 }) } } }
function gable(b, x, y, z, w, d, h, s) { b.poly([[x - w / 2, y, z - d / 2], [x - w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y + h, z], [x + w / 2, y + h, z]], s, { c: 0 }) }
/** 반원 지붕 창고와 격납고. 문은 +x 쪽 */
function arch(b, x, z, len, r, s, door = DARK) {
  const n = 14, ring = (px) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [px, Math.sin(a) * r * 0.86, z + Math.cos(a) * r] })
  for (let i = 0; i < n; i += 1) { const A = ring(x - len / 2), B = ring(x + len / 2); b.poly([A[i], A[i + 1], B[i], B[i + 1], [x - len / 2, 0, z], [x + len / 2, 0, z]], s, { c: 0 }) }
  for (let i = 1; i < 6; i += 1) { const px = x - len / 2 + len * i / 6; for (let k = 0; k < n; k += 1) { const a = Math.PI * (k + 0.5) / n; b.box(px, Math.sin(a) * r * 0.87, z + Math.cos(a) * r * 1.01, 0.3, 0.16, Math.PI * r / n, ROOF, { c: 0, rot: [Math.PI / 2 - a, 0, 0] }) } }
  b.box(x + len / 2 + 0.1, r * 0.33, z, 0.3, r * 0.66, r * 1.35, door, { c: 0 })
  for (let i = -3; i <= 3; i += 1) b.box(x + len / 2 + 0.28, r * 0.33, z + i * r * 0.19, 0.12, r * 0.64, 0.12, TIN, { c: 0 })
}
function crates(b, x, z, n, r) { for (let i = 0; i < n; i += 1) { const y = i % 5 === 4 ? 1.7 : 0; b.box(x + (i % 3) * 1.7 - 1.7, 0.75 + y, z + Math.floor(i / 3) % 3 * 1.7, 1.4, 1.4, 1.4, r % 2 ? WOOD : OLIVE, { c: 0.04 }) } }
function container(b, x, y, z, c, turn = 0) { const w = turn ? 2.45 : 6.1, d = turn ? 6.1 : 2.45; b.box(x, y + 1.3, z, w, 2.6, d, M(c, 0.7, 0.2), { c: 0.04 }); for (let i = 0; i < 9; i += 1) both((s) => (turn ? b.box(x + s * 1.24, y + 1.3, z - 2.7 + i * 0.67, 0.08, 2.3, 0.2, M(c, 0.8, 0.2), { c: 0 }) : b.box(x - 2.7 + i * 0.67, y + 1.3, z + s * 1.24, 0.2, 2.3, 0.08, M(c, 0.8, 0.2), { c: 0 }))) }
function barracks(b, x, z, w) { b.box(x, 3.2, z, w, 6.4, 9, CREAM, { c: 0.05 }); gable(b, x, 6.4, z, w + 1.4, 10.4, 2.7, M(0x5f4a3e)); both((s) => windows(b, x, 2, z + s * 4.55, w - 2, Math.round(w / 3), 'z', 2)); b.box(x, 1.3, z + 4.7, 2, 2.6, 0.3, DARK); b.box(x, 2.9, z + 5.4, 3.4, 0.25, 1.8, CON) }
function tank(b, x, z, r, h) { b.cyl(x, h / 2, z, r, h, 'y', WHITE, { seg: 28 }); b.cyl(x, h + 0.25, z, r, 0.5, 'y', TIN, { seg: 28, r2: r * 0.7 }); for (let i = 0; i < 9; i += 1) b.box(x + r + 0.25, 0.5 + i * h / 9, z, 0.3, 0.07, 0.8, S.steel, { c: 0 }); b.cyl(x, h * 0.62, z, r + 0.05, 0.22, 'y', PIPE, { seg: 28 }) }

const MAKE = {
  camp(b, lv) {
    barracks(b, -9, -12, 24)
    // 연병장과 장애물 훈련장
    b.box(4, 0.06, 6, 28, 0.1, 16, M(0xa08d68), { c: 0 })
    for (let i = 0; i < 4; i += 1) { b.box(-7 + i * 6, 1.1, 10, 0.35, 2.2, 3.2, WOOD); both((s) => b.box(-7 + i * 6, 0.6, 4 + s * 1.5, 0.2, 1.2, 0.2, S.steel)); b.box(-7 + i * 6, 1.15, 4, 0.14, 0.14, 3.2, S.steel) }
    for (const [x, z] of [[17, 4], [17, 10], [21, 4], [21, 10]]) b.cyl(x, 4, z, 0.22, 8, 'y', WOOD, { seg: 8 })
    b.box(19, 8, 7, 4.8, 0.3, 6.8, WOOD); for (let i = 0; i < 6; i += 1) b.box(17, 1 + i * 1.2, 7, 0.16, 0.16, 6, WOOD)
    if (lv > 1) { barracks(b, 14, -12, 17); for (let i = 0; i < 6; i += 1) b.cyl(-14 + i * 2.4, 0.3, 15.5, 0.75, 0.5, 'y', S.rubber, { seg: 14 }) }
    if (lv > 2) arch(b, -18, 6, 14, 6.5, OLIVE)
  },
  plant(b, lv) {
    const hall = (x, z, w, d, h) => {
      b.box(x, h / 2, z, w, h, d, BRICK, { c: 0.06 }); const n = Math.round(d / 5)
      for (let i = 0; i < n; i += 1) { const q = z - d / 2 + i * d / n, k = d / n; b.prism([[x - w / 2, 0], [x + w / 2, 0]].flatMap(([p]) => [[p, h]]).concat([[x - w / 2, h + 2.8], [x + w / 2, h + 2.8]]), q, q + 0.3, S.glass, { c: 0 }); b.poly([[x - w / 2, h, q], [x + w / 2, h, q], [x - w / 2, h + 2.8, q], [x + w / 2, h + 2.8, q], [x - w / 2, h, q + k], [x + w / 2, h, q + k]], ROOF, { c: 0 }); b.box(x, h + 1.4, q - 0.05, w * 0.94, 2, 0.14, S.glass, { c: 0 }) }
      b.box(x + w / 2 + 0.1, 3, z, 0.3, 6, 7, TIN, { c: 0 }); for (let i = 0; i < 6; i += 1) b.box(x + w / 2 + 0.3, 0.7 + i, z, 0.1, 0.12, 7, DARK, { c: 0 })
      both((s) => windows(b, x, h * 0.6, z + s * (d / 2 + 0.03), w - 3, Math.round(w / 4), 'z'))
    }
    const stack = (x, z, h) => { b.cyl(x, h / 2, z, 1.5, h, 'y', BRICK, { seg: 18, r2: 1.05 }); b.cyl(x, h - 1.2, z, 1.25, 0.9, 'y', WHITE, { seg: 18 }); b.cyl(x, h, z, 1.1, 0.4, 'y', DARK, { seg: 18 }) }
    hall(-7, -4, 24, 20, 8); stack(-21.5, -9, 23)
    // 마당 크레인
    both((s) => { both((k) => b.box(14 + k * 2, 4.5, 4 + s * 7, 0.35, 9, 0.35, S.yellow)); b.box(14, 8.8, 4 + s * 7, 5, 0.5, 0.5, S.yellow) }); b.box(14, 9.3, 4, 1, 0.9, 16, S.yellow); b.box(14, 8.3, 6, 1.4, 0.9, 1.4, DARK); b.cyl(14, 6.2, 6, 0.06, 4, 'y', S.steel, { seg: 6 }); crates(b, 14, 2, 7, 0)
    if (lv > 1) { hall(12, -14, 16, 10, 6.4); stack(-21.5, -2, 19) }
    if (lv > 2) { stack(-21.5, 5, 26); b.cyl(-6, 3.4, 14, 2.6, 13, 'x', TIN, { seg: 22 }); both((s) => b.box(-6 + s * 4.5, 0.9, 14, 0.8, 1.8, 4.4, CON)) }
  },
  depot(b, lv) {
    arch(b, -8, -11, 22, 6.5, OLIVE)
    tank(b, 15, -12, 4.2, 6.5); b.box(15, 0.5, -12, 11, 1, 11, CON, { c: 0.05 }); b.tube([[15, 0.9, -7], [12, 0.9, -5], [6, 0.9, -4]], 0.16, PIPE)
    crates(b, 2, 1, 9, 1); crates(b, 8, 1, 7, 0); container(b, -12, 0, 3, 0x4d5239); container(b, -12, 0, 6.2, 0x7a4a34); container(b, -12, 2.6, 4.6, 0x3f5563)
    if (lv > 1) { arch(b, -8, 13, 22, 6, M(0x6a6d58)); tank(b, 17, 1, 3.6, 5.8) }
    if (lv > 2) { tank(b, 17, 12, 4.2, 7.5); container(b, 6, 0, 8, 0x4d5239, 1); container(b, 9.5, 0, 8, 0x5a5340, 1); container(b, 8, 2.6, 8, 0x7a4a34, 1) }
  },
  base(b, lv) {
    // 관제탑
    b.box(-17, 2.2, -13, 11, 4.4, 9, CREAM); windows(b, -17, 2.3, -8.45, 9, 3, 'z'); b.box(-17, 9, -13, 4.6, 14, 4.6, CREAM, { c: 0.1 })
    b.poly([[-1, 0], [1, 0], [0, -1], [0, 1], [0.72, 0.72], [-0.72, 0.72], [0.72, -0.72], [-0.72, -0.72]].flatMap(([x, z]) => [[-17 + x * 3.4, 16, -13 + z * 3.4], [-17 + x * 4.3, 19, -13 + z * 4.3]]), S.glass, { c: 0 }); b.cyl(-17, 15.8, -13, 4, 0.5, 'y', WHITE, { seg: 8 }); b.cyl(-17, 19.3, -13, 4.7, 0.6, 'y', WHITE, { seg: 8 }); b.cyl(-17, 22, -13, 0.08, 5, 'y', S.red, { seg: 6 })
    arch(b, 4, -12, 20, 8, M(0x7f8a86, 0.55, 0.4), TIN)
    // 헬기장
    b.cyl(6, 0.08, 11, 8, 0.16, 'y', ASP, { seg: 36 }); for (let i = 0; i < 36; i += 1) { const a = i / 36 * 6.283; b.box(6 + Math.cos(a) * 6.8, 0.18, 11 + Math.sin(a) * 6.8, 0.3, 0.04, 1.2, WHITE, { c: 0, rot: [0, -a, 0] }) } both((s) => b.box(6, 0.18, 11 + s * 1.7, 5, 0.04, 0.7, WHITE, { c: 0 })); b.box(6, 0.18, 11, 0.7, 0.04, 3, WHITE, { c: 0 })
    for (const a of [0.8, 2.4, 3.9, 5.5]) b.cyl(6 + Math.cos(a) * 9, 0.3, 11 + Math.sin(a) * 9, 0.2, 0.5, 'y', S.amber, { seg: 8 })
    if (lv > 1) arch(b, -14, 9, 17, 7, M(0x7f8a86, 0.55, 0.4), TIN)
    if (lv > 2) { b.box(19.5, 3, 10, 7, 6, 16, OLIVE, { c: 0.1 }); windows(b, 15.95, 2, 10, 14, 4, -1, 2); b.cyl(19.5, 11, 14, 0.18, 10, 'y', S.steel, { seg: 8 }); both((s) => b.tube([[19.5, 15, 14], [19.5 + s * 3, 6, 14]], 0.04, S.steel)) }
  },
}
/** 부서진 뒤에 남는 것: 무너진 벽과 휜 철골, 그을린 돌무더기 */
function rubble(b, seed) {
  let a = seed * 7 + 3; const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647 }
  const soot = [M(0x2f2c28), M(0x45403a), M(0x5d564c), M(0x3a2e28)]
  for (let i = 0; i < 46; i += 1) { const x = (r() - 0.5) * 34, z = (r() - 0.5) * 30, k = 1 - Math.hypot(x / 20, z / 18) * 0.6; b.box(x, 0.4 + r() * k, z, 0.8 + r() * 3.4, 0.5 + r() * 1.8 * k, 0.8 + r() * 2.8, soot[Math.floor(r() * 4)], { c: 0.05, rot: [r() - 0.5, r() * 3, r() - 0.5] }) }
  for (let i = 0; i < 6; i += 1) { const x = (r() - 0.5) * 28, z = -14 + i * 5, h = 2 + r() * 4.5; b.box(x, h / 2, z, 2.4 + r() * 5, h, 0.4, soot[1 + i % 2], { rot: [(r() - 0.5) * 0.3, r() * 0.5, (r() - 0.5) * 0.25] }) }
  for (let i = 0; i < 9; i += 1) { const x = (r() - 0.5) * 28, z = (r() - 0.5) * 24; b.tube([[x, 0, z], [x + r() * 2, 2.5 + r() * 2, z + r() * 2], [x + 2 + r() * 4, 2 + r() * 4, z + (r() - 0.5) * 6]], 0.12, S.steel, 8) }
}
function scaffold(b) {
  for (const x of [-16, -8, 0, 8]) for (const z of [-15, 15]) b.cyl(x, 5, z, 0.09, 10, 'y', S.yellow, { seg: 6 })
  for (const y of [3, 6, 9]) both((s) => { b.box(-4, y, s * 15, 24, 0.12, 0.9, WOOD); b.box(-4, y + 1, s * 15.4, 24, 0.07, 0.07, S.yellow) })
  // 타워크레인
  b.box(20, 13, 0, 1.1, 26, 1.1, S.yellow); b.box(11, 26, 0, 26, 0.9, 0.9, S.yellow); b.box(26, 25, 0, 3, 2, 1.8, CON); b.cyl(4, 20, 0, 0.05, 12, 'y', S.steel, { seg: 5 }); b.box(4, 13.6, 0, 3.4, 0.7, 1.6, WOOD)
}

const cache = new Map()
export function fortGeo(kind, lv, work) {
  const k = `${kind}:${lv}:${work}`
  if (!cache.has(k)) {
    const b = new Bag(false)
    b.box(0, -3, 0, 52, 6.05, 40, M(0x716f67), { c: 0 })
    if (lv) MAKE[kind](b, lv); else if (!work) rubble(b, kind.length + kind.charCodeAt(0))
    if (work) scaffold(b)
    cache.set(k, b.build())
  }
  return cache.get(k)
}

/** 시뮬레이션의 시설을 화면에 세우고, 단계와 피해에 맞춰 바꾼다 */
export class Forts {
  constructor(world) {
    const { sim, scene, scenery } = world
    this.w = world; this.mat = paintMaterial({ mode: 'plain', c: [0x4d5239], dust: 0.12 }, { quality: world.high ? 1 : 0 })
    this.mat.envMap = scene.environment; this.mat.envMapIntensity = scenery.sky.env * 1.4
    this.list = sim.blds.map((b) => {
      const o = new THREE.Mesh(undefined, this.mat), top = Math.max(...[[-24, -18], [24, -18], [-24, 18], [24, 18], [0, 0]].map(([x, z]) => sim.map.height(b.x + x, b.z + z)))
      o.position.set(b.x, top + 0.1, b.z); o.rotation.y = b.side ? Math.PI : 0; o.castShadow = o.receiveShadow = true
      scene.add(o)
      return { b, o, key: '' }
    })
    this.frame(0)
  }

  frame(dt) {
    const { fx, high } = this.w
    for (const f of this.list) {
      const { b, o } = f, lv = b.alive ? b.lv : 0, key = `${lv}:${b.work ? 1 : 0}`
      if (key !== f.key) { f.key = key; o.geometry = fortGeo(b.bld, lv, b.work ? 1 : 0) }
      if (!dt) continue
      const y = o.position.y, k = b.alive ? 1 - b.hp / b.max : b.work ? 0 : Math.max(0, 1 - (this.w.sim.t - b.dead) / 60)
      if (k > 0.35 && Math.random() < dt * (high ? 12 : 5) * k) fx.burn(b.x + (Math.random() - 0.5) * 22, y + (b.alive ? 6 : 1.5), b.z + (Math.random() - 0.5) * 20, 1.5 * k, Math.random())
      if (b.alive && b.bld === 'plant' && Math.random() < dt * 4) fx.add(b.x - 21.5 * (b.side ? -1 : 1), y + 24, b.z - 9 * (b.side ? -1 : 1), { vx: 1.6, vy: 2.6, drag: 0.15, s0: 1.6, s1: 10, life: 5, c: [0.72, 0.73, 0.74], a: 0.22, tile: 1 })
    }
  }

  /** 무너질 때: 폭발이 잇달아 번진다 */
  raze(e, hear) {
    const { fx, ruin, scenery, snow } = this.w, f = this.list.find((q) => q.b.id === e.b), y = f.o.position.y
    fx.explode(e.x, y + 4, e.z, 3, { snow }); this.w.bump({ x: e.x, y, z: e.z }, 5); hear?.('kill', e); scenery.scorch(e.x, e.z, 34, 0.9)
    let n = 0
    ruin.job((t) => { if (t > 0.35 + n * 0.45) { n += 1; const a = n * 2.4; fx.explode(e.x + Math.cos(a) * 13, y + 2 + n % 3 * 2, e.z + Math.sin(a) * 11, e.bld === 'depot' ? 2.6 : 1.7, { snow }); hear?.('boom', e) } return n > (e.bld === 'depot' ? 7 : 4) })
  }

  dispose() { for (const f of this.list) this.w.scene.remove(f.o); this.mat.dispose() }
}
