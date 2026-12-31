// 보잉·에어버스와 수송기 3D. 치수는 공개 제원, 곡선은 공개 3면도에서 보이는 겉모습을 단순화했다.
// 단위 m, 기수 +x, 위 +y, 오른쪽 +z. 원점은 동체 길이의 가운데, 동체 중심선 높이.
import * as THREE from 'three'
import { Bag, S, both, paintMaterial } from '../kit.js'
import { texSize } from '../device.js'
import { NOSES, windows } from './noses.js'
import { windowMeshes } from './panes.js'
import { paintFuselage, paintFin, liveryOf } from './liveries.js'

const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const RAD = Math.PI / 180
/** 앞에서 뒤로 적은 윤곽을 바깥이 보이게 돌린다 */
const lathe = (b, prof, surf, opt) => b.lathe([...prof].reverse(), surf, opt)
const curve = (P, u) => { let i = 0; while (i < P.length - 2 && u > P[i + 1][0]) i += 1; const s = (k) => (P[k + 1][1] - P[k][1]) / (P[k + 1][0] - P[k][0]); const m = (k) => (k <= 0 ? s(0) : k >= P.length - 1 ? 0 : 2 * s(k - 1) * s(k) / (s(k - 1) + s(k))); const [a, ya] = P[i], [b, yb] = P[i + 1], h = b - a, t = clamp((u - a) / h, 0, 1); return (2 * t ** 3 - 3 * t * t + 1) * ya + (t ** 3 - 2 * t * t + t) * h * m(i) + (3 * t * t - 2 * t ** 3) * yb + (t ** 3 - t * t) * h * m(i + 1) }

/**
 * r 반폭, t/b 중심에서 등·배까지, nose/tail 앞뒤가 좁아지는 길이.
 * wing: d 뿌리 앞전, sw 앞전 후퇴각, cr/ck/ct 시위, zk 꺾이는 곳, semi 반폭, di 상반각, up 끝이 휘어 오르는 정도, y 높이
 * eng: [[z, r, len, 앞으로 나온 길이]], fin: [높이, 뿌리 시위, 끝 시위, 후퇴각], stab: [반폭, 뿌리, 끝, 후퇴각]
 */
const DEF = {
  b738: { r: 1.88, t: 2.0, b: 2.0, nose: 5.6, tail: 12.5, wing: { d: 13.3, sw: 27.5, cr: 7.9, ck: 4.4, zk: 5.9, ct: 1.6, semi: 16.83, di: 6 }, tip: 'blend', eng: [[4.83, 0.98, 4.0, 3.0]], flat: 0.96, fin: [6.9, 6.2, 1.9, 36], stab: [7.2, 4.3, 1.2, 33], dorsal: 5, bogie: 1 },
  a20n: { r: 1.98, t: 2.07, b: 2.07, nose: 5.4, tail: 12.6, wing: { d: 11.5, sw: 27.5, cr: 7.2, ck: 4.0, zk: 6.4, ct: 1.6, semi: 16.83, di: 5.1 }, tip: 'blend', eng: [[5.75, 1.18, 4.0, 3.2]], fin: [6.2, 6.0, 2.0, 37], stab: [6.2, 3.9, 1.3, 31], bogie: 1 },
  a223: { r: 1.75, t: 1.85, b: 1.85, nose: 5.0, tail: 11.8, wing: { d: 12.9, sw: 28, cr: 6.9, ck: 3.9, zk: 5.6, ct: 1.5, semi: 16.48, di: 5 }, tip: 'blend', eng: [[4.95, 1.1, 3.9, 3.1]], fin: [6.0, 5.6, 2.1, 38], stab: [6.0, 3.6, 1.3, 31], bogie: 1 },
  a333: { r: 2.82, t: 2.82, b: 2.82, nose: 8.2, tail: 20.5, wing: { d: 21, sw: 32, cr: 11.8, ck: 7.4, zk: 9.6, ct: 2.4, semi: 29.17, di: 5 }, tip: 'canted', eng: [[9.37, 1.5, 6.0, 4.9]], fin: [8.6, 8.4, 3.0, 43], stab: [9.7, 6.0, 2.2, 35], bogie: 2 },
  a359: { r: 2.98, t: 3.04, b: 3.04, nose: 7.6, tail: 21, wing: { d: 22.2, sw: 34, cr: 13.0, ck: 8.1, zk: 11, ct: 1.8, semi: 31.2, di: 5, up: 1.8 }, tip: 'curl', eng: [[10.5, 1.75, 6.2, 5.2]], fin: [9.0, 8.6, 3.2, 42], stab: [9.4, 6.4, 2.3, 36], bogie: 2 },
  a388: { r: 3.57, t: 4.3, b: 4.1, nose: 9.5, tail: 24, wing: { d: 20.8, sw: 37, cr: 18.0, ck: 11.6, zk: 14.4, ct: 3.6, semi: 39.7, di: 5.6, up: 0.8, y: -2.2 }, tip: 'fence', eng: [[14.4, 1.72, 6.6, 5.2], [25.7, 1.72, 6.6, 4.8]], fin: [13.6, 13.2, 4.6, 41], stab: [15.2, 10, 3.6, 38], bogie: 3 },
  b748: { r: 3.25, t: 3.3, b: 3.3, nose: 9.0, tail: 24, hump: [1.4, 27], wing: { d: 23.6, sw: 41, cr: 16.0, ck: 9.6, zk: 12.5, ct: 3.2, semi: 33.4, di: 7 }, tip: 'rake', eng: [[11.7, 1.5, 6.2, 4.6], [20.8, 1.5, 6.2, 4.4]], fin: [10.6, 11.6, 4.0, 48], stab: [11.1, 8.2, 2.7, 42], bogie: 2 },
  b77w: { r: 3.1, t: 3.1, b: 3.1, nose: 8.6, tail: 23, wing: { d: 24.2, sw: 34.5, cr: 14.4, ck: 9.0, zk: 10.6, ct: 2.6, semi: 31.6, di: 6 }, tip: 'rake', eng: [[9.8, 1.95, 7.2, 5.6]], fin: [9.6, 9.8, 3.6, 45], stab: [10.8, 7.4, 2.5, 38], bogie: 3 },
  b789: { r: 2.89, t: 2.97, b: 2.97, nose: 8.0, tail: 20, wing: { d: 20.2, sw: 34.5, cr: 12.4, ck: 7.4, zk: 9.7, ct: 1.9, semi: 29.2, di: 5.5, up: 2.3 }, tip: 'rake', eng: [[9.9, 1.72, 5.9, 4.8]], chevron: true, fin: [8.6, 8.4, 3.0, 44], stab: [9.8, 6.4, 1.9, 38], bogie: 2 },
  c130: { r: 2.15, t: 2.25, b: 2.1, nose: 5.6, tail: 14.5, up: 1.5, wing: { d: 11.6, sw: 3, cr: 5.0, ck: 4.7, zk: 9.5, ct: 2.5, semi: 20.2, di: 2, y: 2.0 }, high: true, tip: 'none', prop: [[4.95, 2.05], [10.15, 2.05]], eng: [], fin: [7.0, 6.2, 2.4, 22], stab: [8.0, 4.4, 1.9, 12], bogie: 2, pod: true },
  c17: { r: 3.4, t: 3.4, b: 3.2, nose: 7.8, tail: 21, up: 2.6, wing: { d: 14.6, sw: 28, cr: 11.6, ck: 7.6, zk: 8.6, ct: 2.7, semi: 24.87, di: -3, y: 3.0 }, high: true, tip: 'canted', eng: [[7.2, 1.25, 5.4, 5.2], [14.2, 1.25, 5.4, 4.6]], fin: [7.6, 7.6, 5.2, 38], stab: [9.9, 5.8, 2.6, 28], ttail: true, bogie: 3, pod: true },
}
DEF.a21n = { ...DEF.a20n, wing: { ...DEF.a20n.wing, d: 15.7, cr: 7.3 } }
DEF.p8 = { ...DEF.b738, tip: 'rake', wing: { ...DEF.b738.wing, semi: 18.02 } }
DEF.e737 = { ...DEF.b738, tip: 'pod', wing: { ...DEF.b738.wing, d: 10.4, semi: 17.25 }, tail: 11.5 }
DEF.kc330 = { ...DEF.a333, wing: { ...DEF.a333.wing, d: 18.0 } }

/** 공개된 전체 높이(H)와 길이(L)에 꼬리날개를 맞춘다: 수직꼬리 끝이 H에, 날개 끝 뒷전이 L 안에 오도록 */
const SIZED = new Map()
function sized(craft) {
  let D = SIZED.get(craft.id)
  if (D) return D
  D = { ...DEF[craft.id] }
  const f = fuselage(craft, D), { L } = craft, tan = (a) => Math.tan(a * RAD)
  let [h, r, t, a] = D.fin, d = L - r - (D.ttail ? 1.6 : D.tail * 0.1)
  for (let i = 0; i < 3; i += 1) { h = craft.H ? craft.H - craft.h - f.at(d + r * 0.4).t * 0.82 - (D.ttail ? 0.35 : 0) : h; d = Math.min(d, L - (D.ttail ? 2.5 : 0) - h * tan(a) - t) }
  const [ss, sr, st, sw] = D.stab
  D.fin = [h, r, t, a]; D.finD = d; D.stabD = Math.min(L - sr - D.tail * 0.09, L - ss * tan(sw) - st)
  SIZED.set(craft.id, D)
  return D
}

/** 동체 단면: d에서 반폭 w, 등 t, 중심 c, 배 b */
function fuselage(craft, D) {
  const { L } = craft, ln = NOSES[craft.id].ln, lt = D.tail, up = D.up ?? 0
  const N = NOSES[craft.id], sq = (P, v0) => [[0, v0], ...P.map(([d, v]) => [Math.sqrt(d / N.ln), v])]
  const nt = sq(N.top, N.tip), nb = sq(N.bot, N.tip), nw = sq(N.w, 0)
  const at = (d) => {
    d = clamp(d, 0, L)
    let w = D.r, t = D.t, b = -D.b, c = 0
    if (D.hump) { const [h, l] = D.hump; t += h * (1 - smooth(clamp((d - l + 5) / 10, 0, 1))) }
    if (d < ln) { // 앞부분은 기종마다 적어 둔 윤곽
      const u = Math.sqrt(d / ln)
      t = curve(nt, u); b = curve(nb, u); w = curve(nw, u); c = lerp(N.tip, 0, smooth(Math.min(1, u * 1.1)))
    }
    if (d > L - lt) {
      const u = (d - L + lt) / lt, k = u ** 1.75
      w = D.r * (1 - k * 0.93); b = lerp(-D.b, D.t * 0.42, u ** 1.55); t = lerp(t, D.t * 0.7, u ** 2.2)
      if (up) { w = D.r * (1 - u ** 2.4 * 0.86); b = lerp(-D.b, D.t * 0.5, u ** 1.15); t = lerp(D.t, D.t * 0.82, u ** 2) }
      c = (t + b) / 2 * smooth(u) + 0
    }
    if (t - b < 0.05) t = b + 0.05
    return { w: Math.max(0.02, w), t, b, c: clamp(c, b + 0.01, t - 0.01) }
  }
  return { L, R: (D.r + D.t) / 2, nose: ln, at, cockpit: windows(N), N, finRoot: (D.finD ?? L - D.fin[1] - 3) - (D.ttail ? 2 : 0), eye: [N.ax - 0.35, (N.win[0][0][1] + N.win[0][1][1]) / 2 + 0.12] }
}
const smooth = (t) => t * t * (3 - 2 * t)

function hullGeo(f, hi, A0 = 0, A1 = f.L) {
  const seg = hi ? 26 : 12, n = hi ? 96 : 40, { L } = f
  const pos = [], nor = [], uv = [], idx = []
  const ds = []
  for (let i = 0; i <= n; i += 1) { const u = i / n; ds.push(u < 0.4 ? f.nose * 1.05 * (u / 0.4) ** 1.8 : f.nose * 1.05 + (L - f.nose * 1.05) * ((u - 0.4) / 0.6)) }
  if (A1 < L) { ds.length = 0; for (let i = 0; i <= n; i += 1) ds.push(A1 * (i / n) ** 1.6) } else if (A0 > 0) { ds.length = 0; for (let i = 0; i <= n; i += 1) ds.push(A0 + (L - A0) * i / n) }
  const P = (d, a) => { const s = f.at(d), sn = Math.sin(a); return [L / 2 - d, s.c + (sn >= 0 ? s.t - s.c : s.c - s.b) * sn, s.w * Math.cos(a)] }
  const A = new THREE.Vector3(), B = new THREE.Vector3()
  for (const side of [1, -1]) {
    const o = pos.length / 3
    ds.forEach((d) => {
      for (let j = 0; j <= seg; j += 1) {
        const a = (j / seg - 0.5) * Math.PI
        const p = P(d, a); const e = 0.03, q0 = P(Math.max(0, d - e), a), q1 = P(Math.min(L, d + e), a), r0 = P(d, a - 0.02), r1 = P(d, a + 0.02)
        A.set(q0[0] - q1[0], q0[1] - q1[1], q0[2] - q1[2]); B.set(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]); B.cross(A).normalize().negate()
        if (B.lengthSq() < 0.5) B.set(1, 0, 0)
        pos.push(p[0], p[1], p[2] * side); nor.push(B.x, B.y, B.z * side)
        const v = j / seg // 배 0 → 등 1
        uv.push(side > 0 ? 1 - d / A1 : d / A1, side > 0 ? 0.5 + v * 0.5 : v * 0.5)
      }
    })
    for (let i = 0; i < n; i += 1) for (let j = 0; j < seg; j += 1) { const a = o + i * (seg + 1) + j, b = a + seg + 1; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  return g
}

const FOIL = [[0, 0], [0.008, 0.2], [0.03, 0.4], [0.08, 0.64], [0.16, 0.85], [0.3, 1], [0.45, 0.96], [0.6, 0.78], [0.74, 0.52]]
/** 뒷전을 자른 날개판. secs: [{ p, c, t }], n 두께 방향, cut 자르는 시위 비율 */
function panel(b, secs, n, surf, cut = 0.74) {
  const f = [...FOIL.filter(([u]) => u < cut - 0.01), [cut, lerp(0.52, 0.03, (cut - 0.74) / 0.26)]]
  if (cut > 0.9) f.splice(-1, 0, [0.74, 0.52])
  b.loft(secs.map(({ p, c, t }) => [
    ...f.map(([u, v]) => [p[0] - u * c, p[1] + n[1] * v * t * c * 0.62, p[2] + n[2] * v * t * c * 0.62]),
    ...f.slice(1).reverse().map(([u, v]) => [p[0] - u * c, p[1] - n[1] * v * t * c * 0.38, p[2] - n[2] * v * t * c * 0.38]),
  ]), surf)
}

const bitM = (trash) => { const m = new THREE.MeshStandardMaterial({ color: 0x1a1d1f, roughness: 0.5, metalness: 0.4 }); trash.push(m); return m }
export function buildLiner(craft, key, { hi = true, real = true } = {}) {
  const D = sized(craft), { L } = craft, X = (d) => L / 2 - d
  const liv = liveryOf(craft, key, real), mil = craft.cls === 'mil'
  const f = fuselage(craft, D)
  const root = new THREE.Group()
  const px = texSize(hi ? 4096 : 2048)
  const [cv, ev] = paintFuselage(craft, liv, f, px)
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
  const mapT = tex(cv), litT = tex(ev), FIN = (() => { const [h, r, t, a] = D.fin, tn = Math.tan(a * RAD), W = Math.max(r, h * tn + t); return { asp: W / h, cx: (u) => (u * h * tn + lerp(r, t, u) / 2) / W, ch: (u) => lerp(r, t, u) / h } })(), finT = tex(paintFin(craft, liv, hi ? 1024 : 256, FIN))
  const skin = new THREE.MeshPhysicalMaterial({ map: mapT, emissiveMap: litT, emissive: 0xffffff, emissiveIntensity: 0, roughness: mil ? 0.55 : 0.34, metalness: 0.05, clearcoat: mil ? 0.1 : 0.7, clearcoatRoughness: 0.18, envMapIntensity: 1 })
  const metal = paintMaterial({ mode: 'plain', c: [mil ? parseInt(liv.base.slice(1), 16) : 0xc9ced2], dust: 0, panel: 0.45 }, { quality: 1 })
  const finM = new THREE.MeshPhysicalMaterial({ map: finT, roughness: mil ? 0.55 : 0.36, metalness: 0.05, clearcoat: mil ? 0.1 : 0.6, clearcoatRoughness: 0.2 })
  const trash = [mapT, litT, finT, skin, metal, finM]
  const add = (geo, mat, parent = root) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); trash.push(geo); return m }
  if (hi) { // 앞부분은 따로 크게 그려 조종석 창을 또렷하게
    const M = f.N.ax + 3.2, [a, e] = paintFuselage(craft, liv, f, texSize(2048), M), nose = skin.clone(); nose.map = tex(a); nose.emissiveMap = tex(e); trash.push(nose, nose.map, nose.emissiveMap)
    add(hullGeo(f, hi, 0, M), nose); add(hullGeo(f, hi, M), skin); skin.userData.twin = nose
  } else add(hullGeo(f, hi), skin)
  // 입체 조종석 창
  const wm = windowMeshes(craft.id, f, L, hi), glassM = new THREE.MeshPhysicalMaterial({ color: 0x0c1319, roughness: 0.06, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5, emissive: 0xffc98a, emissiveIntensity: 0 }), rimM = new THREE.MeshStandardMaterial({ color: wm.rimColor, roughness: 0.42, metalness: 0.35 })
  trash.push(glassM, rimM); add(wm.glass, glassM); add(wm.rim, rimM); if (wm.bits) add(wm.bits, bitM(trash))
  const b = new Bag(hi)
  const EN = [liv.eng, 0.35, 0.1, 0, 0.25], WHITE = [mil ? liv.eng : 0xdfe3e6, 0.45, 0.1, 0, 0.3]

  // ---- 날개 ----
  const w = D.wing, yw = w.y ?? -D.b * 0.52, tan = Math.tan(w.sw * RAD)
  const secAt = (z) => {
    const c = z < w.zk ? lerp(w.cr, w.ck, z / w.zk) : lerp(w.ck, w.ct, (z - w.zk) / (w.semi - w.zk))
    const u = z / w.semi
    return { p: [X(w.d + z * tan), yw + z * Math.tan(w.di * RAD) + (w.up ?? 0) * u ** 3, z], c, t: lerp(0.135, 0.095, u) }
  }
  const zs = hi ? [0, D.r * 0.9, w.zk * 0.7, w.zk, lerp(w.zk, w.semi, 0.25), lerp(w.zk, w.semi, 0.5), lerp(w.zk, w.semi, 0.75), w.semi] : [0, w.zk, w.semi]
  const mirror = (s) => ({ ...s, p: [s.p[0], s.p[1], -s.p[2]] })
  both((s) => panel(b, zs.map((z) => (s > 0 ? secAt(z) : mirror(secAt(z)))), [0, 1, 0], S.skin, 0.74))
  // 뒷전 조종면: 안쪽 플랩, 바깥 플랩, 보조날개
  const moving = []
  const flapSpan = [[D.r * 1.02, w.zk * 0.98, 'flap'], [w.zk * 1.01, lerp(w.zk, w.semi, 0.6), 'flap'], [lerp(w.zk, w.semi, 0.62), lerp(w.zk, w.semi, 0.9), 'ail'], [lerp(w.zk, w.semi, 0.91), w.semi, 'fix']]
  const wedge = (A, B, cut) => { // 조종면 하나를 볼록체로
    const pt = (q, u, k) => [q.p[0] - u * q.c, q.p[1] + k * q.t * q.c, q.p[2]]
    return [pt(A, cut, 0.32), pt(A, cut, -0.2), pt(A, 1, 0.012), pt(B, cut, 0.32), pt(B, cut, -0.2), pt(B, 1, 0.012), pt(A, 1, -0.008), pt(B, 1, -0.008)]
  }
  const hinge = (geo, A, B, kind, s, mat = metal) => {
    const o = new THREE.Vector3(...A), ax = new THREE.Vector3(...B).sub(o).normalize()
    geo.translate(-o.x, -o.y, -o.z)
    const m = add(geo, mat); m.position.copy(o); m.userData.o = o
    moving.push({ m, ax, kind, s, o })
  }
  both((s) => {
    for (const [z0, z1, kind] of flapSpan) {
      const A = s > 0 ? secAt(z0) : mirror(secAt(z0)), B = s > 0 ? secAt(z1) : mirror(secAt(z1))
      const q = kind === 'fix' ? b : new Bag(hi)
      q.poly(wedge(A, B, 0.742), kind === 'flap' ? S.skinPlain : S.skin, { c: 0 })
      if (kind !== 'fix') { const h = (e) => [e.p[0] - 0.745 * e.c, e.p[1] + 0.05 * e.t * e.c, e.p[2]]; hinge(q.build(), h(A), h(B), kind, s) }
    }
    // 스포일러
    for (const [z0, z1] of [[w.zk * 1.05, lerp(w.zk, w.semi, 0.3)], [lerp(w.zk, w.semi, 0.31), lerp(w.zk, w.semi, 0.55)]]) {
      const A = s > 0 ? secAt(z0) : mirror(secAt(z0)), B = s > 0 ? secAt(z1) : mirror(secAt(z1))
      const q = new Bag(hi), t = (e, u, k) => [e.p[0] - u * e.c, e.p[1] + k * e.t * e.c, e.p[2]]
      q.poly([t(A, 0.6, 0.5), t(B, 0.6, 0.5), t(A, 0.735, 0.345), t(B, 0.735, 0.345), t(A, 0.6, 0.47), t(B, 0.6, 0.47), t(A, 0.735, 0.325), t(B, 0.735, 0.325)], S.skinPlain, { c: 0 })
      hinge(q.build(), t(A, 0.6, 0.48), t(B, 0.6, 0.48), 'spoil', s)
    }
    // 플랩 레일 덮개
    if (hi && !D.high) for (const u of [0.55, 0.95, 1.35, 1.75]) { const z = w.zk * u; if (z > w.semi * 0.75) continue; const q = secAt(z), k = Math.min(1, D.r / 2.2); lathe(b, [[0, 0], [-0.5, 0.16 * k], [-1.8, 0.24 * k], [-3.2, 0.14 * k], [-3.8, 0]], S.skinPlain, { pos: [q.p[0] - q.c * 0.5, q.p[1] - q.t * q.c * 0.32, s * z], scale: [1.15 * k + 0.1, 1.5, 1], seg: 12 }) }
    // 날개 끝
    const T = secAt(w.semi), tp = T.p, up = (dx, dy, dz, c, t = 0.09) => ({ p: [tp[0] - dx, tp[1] + dy, s * (tp[2] + dz)], c, t })
    const e0 = { p: [tp[0], tp[1], s * tp[2]], c: T.c, t: T.t }
    const WL = [mil ? liv.eng : parseInt((liv.finBase ?? '#ffffff').slice(1), 16), 0.4, 0.1, 0, 0]
    if (D.tip === 'blend') { panel(b, [e0, up(0.35, 0.25, 0.45, T.c * 0.86), up(0.75, 0.8, 0.72, T.c * 0.72), up(1.65, 2.35, 1.05, T.c * 0.38)], [0, 0.45, -s * 0.9], WL, 0.99) } else if (D.tip === 'canted') panel(b, [e0, up(0.35, 0.1, 0.15, T.c * 0.8), up(1.7, 1.9, 0.95, T.c * 0.4)], [0, 0.4, -s * 0.9], WL, 0.99)
    else if (D.tip === 'curl') panel(b, [e0, up(0.5, 0.3, 0.5, T.c * 0.95), up(1.3, 1.0, 0.95, T.c * 0.8), up(2.7, 2.6, 1.15, T.c * 0.35)], [0, 0.5, -s * 0.85], WL, 0.99)
    else if (D.tip === 'rake') panel(b, [e0, up(1.0, 0.12, 0.8, T.c * 0.75), up(2.9, 0.4, craft.span / 2 - w.semi, T.c * 0.22)], [0, 1, 0], S.skin, 0.99)
    else if (D.tip === 'pod') { lathe(b, [[1.15, 0], [0.95, 0.13], [0.5, 0.21], [0, 0.23], [-1.2, 0.2], [-1.75, 0.1], [-1.85, 0]], WL, { pos: [tp[0] - T.c * 0.45, tp[1] + 0.02, s * (tp[2] + 0.36)], seg: 18 }); lathe(b, [[1.17, 0], [0.97, 0.135], [0.7, 0.19]], S.dark, { pos: [tp[0] - T.c * 0.45, tp[1] + 0.02, s * (tp[2] + 0.36)], seg: 18 }) } // 전자전 안테나 덮개
    else if (D.tip === 'fence') { panel(b, [up(1.5, 1.35, 0.05, 0.7), up(0.4, 0.1, 0.05, 2.4), up(1.6, -1.2, 0.05, 0.6)], [0, 0, 1], WL, 0.99) }
  })
  // 배 쪽 덮개
  if (!D.high) { const rr = [], n = hi ? 18 : 8, m = hi ? 24 : 12, l0 = w.d - w.cr * 0.22, l1 = w.d + w.cr * 1.25; for (let i = 0; i <= n; i += 1) { const u = i / n, k = Math.max(0.02, Math.sin(Math.min(1, u * 1.5) * Math.PI / 2) ** 0.6 * Math.sin(Math.min(1, (1 - u) * 1.9) * Math.PI / 2) ** 0.7); rr.push(Array.from({ length: m }, (_, j) => { const a = j / m * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [X(lerp(l0, l1, u)), -D.b * 0.66 + Math.sign(q) * Math.abs(q) ** 0.8 * D.b * 0.5 * (0.35 + 0.65 * k), Math.sign(c) * Math.abs(c) ** 0.75 * D.r * 1.12 * (0.55 + 0.45 * k) * (k > 0.03 ? 1 : 0.4)] })) } b.loft(rr, [parseInt((liv.belly ?? '#eeeeee').slice(1), 16), 0.4, 0.1, 0, 0.3]) }

  // ---- 엔진 ----
  const fans = []
  for (const [z, r, len, fwd] of D.eng) both((s) => {
    const q = secAt(z), ex = q.p[0] + fwd, ey = D.high ? q.p[1] - r * 1.25 : q.p[1] - r * (D.flat ? 0.92 : 1.12) - 0.15, ez = s * z
    const sc = [1, D.flat ?? 1, 1]
    lathe(b, [[-0.9, r * 0.86], [-0.35, r * 0.84], [-0.06, r * 0.88], [0.0, r * 0.94]], S.bare, { pos: [ex, ey, ez], seg: 40, scale: sc })
    lathe(b, [[0.0, r * 0.94], [-0.05, r * 0.985], [-0.22, r * 1.02]], S.bare, { pos: [ex, ey, ez], seg: 40, scale: sc })
    lathe(b, [[-0.2, r * 1.018], [-0.5, r * 1.05], [-len * 0.35, r * 1.08], [-len * 0.62, r * 0.98], [-len * 0.78, r * 0.86], [-len * 0.78, r * 0.8], [-len * 0.6, r * 0.8]], EN, { pos: [ex, ey, ez], seg: 40, scale: sc })
    if (D.chevron && hi) for (let i = 0; i < 16; i += 1) { const a = i / 16 * Math.PI * 2; b.poly([[ex - len * 0.775, ey + Math.sin(a - 0.17) * r * 0.86, ez + Math.cos(a - 0.17) * r * 0.86], [ex - len * 0.775, ey + Math.sin(a + 0.17) * r * 0.86, ez + Math.cos(a + 0.17) * r * 0.86], [ex - len * 0.84, ey + Math.sin(a) * r * 0.82, ez + Math.cos(a) * r * 0.82], [ex - len * 0.775, ey + Math.sin(a) * r * 0.82, ez + Math.cos(a) * r * 0.82]], EN, { c: 0 }) }
    lathe(b, [[-len * 0.5, r * 0.62], [-len * 0.85, r * 0.55], [-len, r * 0.42], [-len, r * 0.36], [-len * 0.8, r * 0.3]], S.nozzle, { pos: [ex, ey, ez], seg: 28 })
    lathe(b, [[-len * 0.86, r * 0.3], [-len * 1.0, r * 0.24], [-len * 1.16, 0]], S.hot, { pos: [ex, ey, ez], seg: 20 })
    b.cyl(ex - 0.95, ey, ez, r * 0.86, 0.04, 'x', S.black, { seg: 30 })
    // 파일론
    const top = D.high ? q.p[1] : q.p[1] + 0.05
    b.poly([[ex - len * 0.14, ey + r * 0.94, ez - 0.12], [ex - len * 0.14, ey + r * 0.94, ez + 0.12], [ex - len * 0.3, top + r * 0.1, ez - 0.16], [ex - len * 0.3, top + r * 0.1, ez + 0.16], [q.p[0] - q.c * 0.5, top - 0.1, ez - 0.14], [q.p[0] - q.c * 0.5, top - 0.1, ez + 0.14], [ex - len * 0.95, ey + r * 0.5, ez - 0.1], [ex - len * 0.95, ey + r * 0.5, ez + 0.1]], WHITE, { c: 0.02 })
    const fan = new Bag(hi), nb = hi ? 20 : 10
    for (let i = 0; i < nb; i += 1) { const a = i / nb * Math.PI * 2; fan.box(0, Math.sin(a) * r * 0.55, Math.cos(a) * r * 0.55, 0.03, r * 0.62, r * 0.17, [0x2b3036, 0.3, 0.8, 0, 0], { c: 0, rot: [Math.PI / 2 - a, 0.55, 0] }) }
    lathe(fan, [[0.42, 0], [0.34, r * 0.1], [0.1, r * 0.22], [-0.1, r * 0.26]], S.dark, { seg: 20 }); fan.tube([[0.41, 0.01, 0], [0.3, r * 0.08, r * 0.06], [0.2, -r * 0.05, r * 0.15], [0.1, -r * 0.2, 0]], 0.02, S.white, 12)
    const m = add(fan.build(), metal); m.position.set(ex - 0.72, ey, ez); if (D.flat) m.scale.y = D.flat; fans.push({ m, axis: 'x', k: 1 })
  })
  for (const [z, r] of D.prop ?? []) both((s) => {
    const q = secAt(z), ex = q.p[0] + 2.6, ey = q.p[1] - 0.12, ez = s * z
    lathe(b, [[0, 0.42], [-0.3, 0.56], [-1.4, 0.66], [-3.2, 0.62], [-5.0, 0.4], [-5.6, 0.12]], EN, { pos: [ex, ey, ez], seg: 24, scale: [1, 1.25, 1] })
    b.box(ex - 0.55, ey - 0.68, ez, 0.7, 0.4, 0.6, EN, { c: 0.1 }); b.box(ex - 0.2, ey - 0.68, ez, 0.04, 0.28, 0.48, S.black, { c: 0 })
    const p = new Bag(hi)
    lathe(p, [[0.62, 0], [0.5, 0.16], [0.2, 0.32], [-0.1, 0.38]], S.dark, { seg: 20 })
    for (let i = 0; i < 6; i += 1) { const a = i / 6 * Math.PI * 2; p.box(0.05, Math.sin(a) * r * 0.56, Math.cos(a) * r * 0.56, 0.05, r * 0.9, 0.3, S.dark, { c: 0.01, rot: [Math.PI / 2 - a, 0.6, 0] }); p.box(0.05, Math.sin(a) * r * 0.97, Math.cos(a) * r * 0.97, 0.052, r * 0.08, 0.3, S.white, { c: 0, rot: [Math.PI / 2 - a, 0.6, 0] }) }
    const m = add(p.build(), metal); m.position.set(ex, ey, ez); fans.push({ m, axis: 'x', k: 0.7, prop: r })
  })

  // ---- 꼬리 ----
  const [fh, fr, ft, fs] = D.fin, fd = D.finD, fy = f.at(fd + fr * 0.4).t * 0.82
  const finGeo = (c0, c1) => {
    const pos = [], uv = [], idx = [], n = hi ? 10 : 4, m = hi ? 12 : 6
    const span = fr + fh * Math.tan(fs * RAD) * 0 + ft * 0
    const D0 = fd, W1 = Math.max(fr, fh * Math.tan(fs * RAD) + ft)
    void span
    for (const side of [1, -1]) {
      const o = pos.length / 3
      for (let i = 0; i <= n; i += 1) for (let j = 0; j <= m; j += 1) {
        const u = i / n, c = lerp(fr, ft, u), d = D0 + fh * u * Math.tan(fs * RAD), k = lerp(c0, c1, j / m)
        let v = 0; for (let q = 0; q < FOIL.length - 1; q += 1) if (k >= FOIL[q][0]) v = lerp(FOIL[q][1], FOIL[q + 1][1], clamp((k - FOIL[q][0]) / (FOIL[q + 1][0] - FOIL[q][0]), 0, 1))
        if (k > 0.74) v = lerp(0.52, 0.02, (k - 0.74) / 0.26)
        pos.push(X(d + k * c), fy + fh * u, side * v * c * 0.055)
        const uu = (d + k * c - D0) / W1
        uv.push(side > 0 ? 0.5 - uu * 0.5 : 0.5 + uu * 0.5, u * 0.98 + 0.01)
      }
      for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) { const a = o + i * (m + 1) + j, e = a + m + 1; if (side > 0) idx.push(a, a + 1, e, a + 1, e + 1, e); else idx.push(a, e, a + 1, a + 1, e, e + 1) }
      if (side < 0) { const h = o / 1; for (let j = 0; j < m; j += 1) { const a = n * (m + 1) + j; idx.push(a, a + 1, h + a, a + 1, h + a + 1, h + a) } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
  }
  finM.side = THREE.DoubleSide
  add(finGeo(0, 0.7), finM)
  { const h = (u) => { const c = lerp(fr, ft, u); return [X(fd + fh * u * Math.tan(fs * RAD) + 0.7 * c), fy + fh * u, 0] }; hinge(finGeo(0.705, 1), h(0), h(1), 'rud', 1, finM) }
  if (D.dorsal) b.poly([[X(fd - D.dorsal), f.at(fd - D.dorsal).t - 0.1, 0.05], [X(fd - D.dorsal), f.at(fd - D.dorsal).t - 0.1, -0.05], [X(fd + 1.4), fy + 1.7, 0.09], [X(fd + 1.4), fy + 1.7, -0.09], [X(fd + 1.4), fy, 0.18], [X(fd + 1.4), fy, -0.18]], [parseInt((liv.finBase ?? liv.base).slice(1), 16), 0.4, 0.1, 0, 0], { c: 0.02 })
  const [ss, sr, st, sw] = D.stab, sd = D.ttail ? fd + fh * Math.tan(fs * RAD) * 0.96 + 0.2 : D.stabD, sy = D.ttail ? fy + fh : lerp(f.at(sd + sr * 0.4).b, f.at(sd + sr * 0.4).t, 0.62)
  const stab = (z) => ({ p: [X(sd + z * Math.tan(sw * RAD)), sy + z * Math.tan((D.ttail ? -3 : 6) * RAD), z], c: lerp(sr, st, z / ss), t: 0.09 })
  both((s) => {
    const zz = [0, ss * 0.5, ss].map((z) => (s > 0 ? stab(z) : mirror(stab(z))))
    panel(b, zz, [0, 1, 0], S.skin, 0.72)
    const A = s > 0 ? stab(D.ttail ? 0.3 : D.r * 0.42) : mirror(stab(D.ttail ? 0.3 : D.r * 0.42)), B = zz[2], q = new Bag(hi)
    q.poly(wedge(A, B, 0.725), S.skin, { c: 0 }); const h = (e) => [e.p[0] - 0.725 * e.c, e.p[1] + 0.03 * e.c * 0.1, e.p[2]]
    hinge(q.build(), h(A), h(B), 'elev', s)
  })
  // 꼬리 끝 보조동력장치 배기구
  { const e = f.at(L); b.cyl(X(L) + 0.02, (e.t + e.b) / 2, 0, Math.max(0.12, D.r * 0.08), 0.1, 'x', S.black, { seg: 14 }) }
  if (hi) { for (const [d, h] of [[L * 0.2, 0.42], [L * 0.45, 0.42]]) b.poly([[X(d), f.at(d).t - 0.03, 0.03], [X(d), f.at(d).t - 0.03, -0.03], [X(d + 0.5), f.at(d).t - 0.03, 0], [X(d + 0.35), f.at(d).t + h, 0.015], [X(d + 0.55), f.at(d).t + h, -0.015]], WHITE, { c: 0 }); lathe(b, [[1.2, 0], [0.8, 0.2], [0, 0.34], [-1, 0.24], [-1.6, 0]], WHITE, { pos: [X(L * 0.34), f.at(L * 0.34).t + 0.02, 0], scale: [1.1, 0.9, 1], seg: 14 }) }
  if (craft.id === 'e737') peaceEye(b, f, X, WHITE, hi)
  if (craft.id === 'p8') { b.box(X(8.5), -D.b - 0.12, 0, 2.6, 0.3, 0.6, S.radome, { c: 0.1 }); b.sphere(X(5.2), -D.b * 0.92, 0, 0.36, S.dark) } // 미 해군·우리 해군의 P-8A에는 꼬리의 자기 탐지 막대가 없다(인도 해군 P-8I만 있음)
  if (craft.id === 'kc330') both((s) => { const q = secAt(w.semi * 0.74); lathe(b, [[2.0, 0], [1.6, 0.26], [0.4, 0.36], [-1.2, 0.34], [-2.2, 0.2], [-2.3, 0]], WHITE, { pos: [q.p[0] - q.c * 0.35, q.p[1] - 0.75, s * w.semi * 0.74], seg: 20 }) })
  if (craft.id === 'kc330') b.tube([[X(L - 13), -D.b * 0.62, 0], [X(L - 6), 0.1, 0], [X(L - 1.5), 0.85, 0]], 0.18, WHITE, 8)
  if (D.pod) both((s) => lathe(b, [[craft.L * 0.13, 0], [craft.L * 0.1, D.r * 0.24], [0, D.r * 0.33], [-craft.L * 0.1, D.r * 0.28], [-craft.L * 0.15, 0]], [parseInt(liv.base.slice(1), 16), 0.55, 0.1, 0, 0.4], { pos: [X(craft.main + 0.3), -D.b * 0.72, s * D.r * 0.92], seg: 20, scale: [1, 1.2, 0.8] }))
  const all = b.build()
  if (D.flat) { // 737: 땅에 닿지 않게 아래가 납작한 엔진 덮개
    const [z, r, len, fwd] = D.eng[0], q = secAt(z), ex = q.p[0] + fwd, ey = q.p[1] - r * 0.92 - 0.15, a = all.attributes.position
    for (let i = 0; i < a.count; i += 1) { const y = a.getY(i) - ey, dz = Math.abs(a.getZ(i)) - z, dx = ex - a.getX(i); if (y < 0 && y > -r * 1.2 && Math.abs(dz) < r * 1.2 && dx > -0.5 && dx < len) { const k = 1 - 0.27 * (1 - smooth(Math.max(0, dx / len - 0.35) / 0.65)); a.setY(i, ey + y * k); a.setZ(i, a.getZ(i) + Math.sign(a.getZ(i)) * dz * 0.07 * Math.min(1, -y / r * 2)) } }
  }
  add(all, metal)

  // ---- 착륙장치 ----
  const legs = []
  const leg = (x, y, z, n, wr, axle, twin, kind, s) => {
    const q = new Bag(hi), wy = -craft.h + wr - y
    q.cyl(0, (wy + 0) / 2, 0, wr * 0.2, -wy, 'y', S.white, { seg: 14 }); q.cyl(0, wy * 0.72, 0, wr * 0.14, -wy * 0.5, 'y', S.bare, { seg: 12 })
    q.tube([[0, wy * 0.55, 0], [kind === 'nose' ? 1.1 : 0, -0.05, kind === 'nose' ? 0 : -s * 1.2]], wr * 0.1, S.white, 2)
    for (let i = 0; i < n; i += 1) {
      const ax = (i - (n - 1) / 2) * wr * 2.35
      q.cyl(ax, wy, 0, wr * 0.13, twin * 2, 'z', S.steel, { seg: 8 })
      both((k) => { q.lathe([[-wr * 0.32, wr * 0.55], [-wr * 0.32, wr * 0.9], [-wr * 0.2, wr], [wr * 0.2, wr], [wr * 0.32, wr * 0.9], [wr * 0.32, wr * 0.55]], S.rubber, { pos: [ax, wy, k * twin], rot: [0, -Math.PI / 2, 0], seg: 28 }); q.cyl(ax, wy, k * twin, wr * 0.56, wr * 0.52, 'z', S.white, { seg: 18 }) })
    }
    if (n > 1) q.box(0, wy, 0, (n - 1) * wr * 2.35, wr * 0.26, wr * 0.26, S.steel)
    const g = new THREE.Group(); g.position.set(x, y, z); add(q.build(), metal, g); root.add(g); legs.push({ g, kind, s })
  }
  const big = L > 48 ? 0.66 : 0.55
  leg(X(craft.nose), -D.b * 0.55, 0, 1, big * 0.78, 0, big * 0.42, 'nose', 0)
  if (D.high) both((s) => leg(X(craft.main), -D.b * 0.6, s * craft.track / 2, D.bogie, big, 0, big * 0.4, 'body', s))
  else {
    both((s) => leg(X(craft.main), yw + 0.1, s * craft.track / 2, D.bogie === 3 && craft.id === 'a388' ? 2 : D.bogie, big, 0, big * 0.62, 'main', s))
    if (craft.id === 'a388' || craft.id === 'b748') both((s) => leg(X(craft.main + 2.6), -D.b * 0.7, s * craft.track * 0.24, D.bogie, big, 0, big * 0.62, 'body', s))
  }
  const tipS = secAt(w.semi)
  const q = new THREE.Quaternion()
  let spin = 0
  return {
    root, craft, livery: liv, nr: D.r,
    /** 공기 흐름 효과가 쓰는 자리: 날개, 플랩 바깥 끝, 배기구 */
    air: { r: D.r, wing: { x: X(w.d), cr: w.cr, ct: w.ct, tan, y: yw + 0.15, di: Math.tan(w.di * RAD) }, edges: [-1, 1].map((s) => { const e = secAt(w.semi * 0.68); return [e.p[0] - e.c * 0.95, e.p[1], s * e.p[2]] }), jets: [...D.eng].flatMap(([z, r, len, fwd]) => [-1, 1].map((s) => { const e = secAt(z); return [e.p[0] + fwd - len, D.high ? e.p[1] - r * 1.25 : e.p[1] - r * (D.flat ? 0.92 : 1.12) - 0.15, s * z, r * 0.8] })) },
    lights: { nav: [[tipS.p[0] - 0.4, tipS.p[1] + 0.15, -(tipS.p[2] + 0.3), 0xff2a1a], [tipS.p[0] - 0.4, tipS.p[1] + 0.15, tipS.p[2] + 0.3, 0x22ff55], [X(L), D.t * 0.55, 0, 0xffffff]], beacon: [[X(L * 0.45), D.t + 0.15, 0], [X(L * 0.45), -D.b - 0.25, 0]], land: [[X(w.d + D.r * tan), yw + 0.1, -D.r * 1.15], [X(w.d + D.r * tan), yw + 0.1, D.r * 1.15], [X(craft.nose) + 0.2, -craft.h * 0.62, 0]] },
    eye: [X(f.eye[0]) - 0.9, f.eye[1] + 0.12, D.r * -0.32], radius: Math.max(L, craft.span) / 2, top: fy + fh,
    /** 조종면·바퀴·팬을 비행 상태에 맞춘다 */
    pose({ flap = 0, ail = 0, elev = 0, rud = 0, spoil = 0, gear = 1, n1 = 0.3, dt = 0.016, night = 0 }) {
      for (const m of moving) {
        let a = 0
        if (m.kind === 'flap') { a = m.s * flap * 17 * RAD; m.m.position.set(m.o.x - flap * w.ck * 0.055, m.o.y - flap * w.ck * 0.02, m.o.z) } else if (m.kind === 'ail') a = (-ail * 20 * RAD) + m.s * flap * 4 * RAD
        else if (m.kind === 'spoil') a = -m.s * (Math.max(spoil * 45, Math.max(0, ail * m.s) * 14) * RAD)
        else if (m.kind === 'elev') a = -m.s * elev * 20 * RAD
        else if (m.kind === 'rud') a = rud * 22 * RAD
        m.m.quaternion.copy(q.setFromAxisAngle(m.ax, a))
      }
      for (const l of legs) { l.g.visible = gear > 0.02; const k = (1 - gear) * Math.PI / 2; if (l.kind === 'nose') l.g.rotation.z = k * 1.05; else if (l.kind === 'main') l.g.rotation.x = l.s * k; else l.g.rotation.z = k }
      spin += dt * (4 + n1 * 34)
      for (const p of fans) p.m.rotation.x = spin * p.k
      glassM.emissiveIntensity = night * 0.16; skin.emissiveIntensity = night * 1.4; if (skin.userData.twin) skin.userData.twin.emissiveIntensity = night * 1.4
    },
    dispose() { for (const t of trash) t.dispose?.() },
  }
}

/**
 * E-737(E-7) 등 위 위상배열 레이더와 배 밑 안정판.
 * 비율 근거: 실기 옆·앞 비스듬한 영상 썸네일(youtube 검색 'E-7 Wedgetail taxi', 'E-737 피스아이')에서 동체 길이 33.6 m를 기준으로 잰 값.
 * 몸통 7.5 m, 위 덮개 10.8 m, 등에서 덮개 위까지 3.4 m, 덮개 폭은 몸통 두께의 2.6배. 덮개는 앞이 조금 숙었다.
 */
function peaceEye(b, f, X, WHITE, hi) {
  const SIDE = [0xc3c9cb, 0.6, 0.02, 0, 0.12], SEAM = [0x7d868b, 0.7, 0.05, 0, 0], T = f.at(20).t
  const cy = (d) => T + 3.0 + (d - 21.7) * 0.045 // 덮개 중심선
  // 위 덮개: 앞은 둥글고 뒤는 뾰족하게 빠지는 납작한 유선형
  const d0 = 16.3, d1 = 27.1, n = hi ? 40 : 14, m = hi ? 28 : 12, pw = (v, k) => Math.sign(v) * Math.abs(v) ** k
  const ring = (d) => {
    const u = d - d0, v = d1 - d, e = Math.min(1, Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / 1.7)) ** 2)), Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, v / 2.6)) ** 1.7)))
    const w = Math.max(0.02, 0.98 * e), h = Math.max(0.015, 0.34 * e ** 0.8)
    return Array.from({ length: m }, (_, i) => { const a = i / m * Math.PI * 2, y = Math.sin(a); return [X(d), cy(d) + (y > 0 ? h : h * 0.72) * pw(y, 0.85), w * pw(Math.cos(a), 0.72)] })
  }
  const span = (a, c, k) => Array.from({ length: k + 1 }, (_, i) => ring(a + (c - a) * i / k)), ease = Array.from({ length: n + 1 }, (_, i) => ring(d0 + 1.25 + (d1 - d0 - 1.25) * (1 - Math.cos(i / n * Math.PI)) / 2))
  b.loft(Array.from({ length: 13 }, (_, i) => ring(d0 + 1.25 * (i / 12) ** 2)), [0x2a2f33, 0.45, 0.1, 0, 0], { caps: false }); b.loft(ease, WHITE, { caps: false }); void span
  // 몸통: 양쪽 안테나 면은 평평하고 앞뒤 모서리만 둥글다. 아래는 동체로 퍼지며 이어진다
  const plan = (y, a, c, t) => { const o = [], q = hi ? 8 : 4; for (let i = 0; i <= q; i += 1) { const r = -Math.PI / 2 + i / q * Math.PI; o.push([X(a + t) + Math.cos(r) * t, y(a + t), Math.sin(r) * t]) } for (let i = 0; i <= q; i += 1) { const r = Math.PI / 2 + i / q * Math.PI; o.push([X(c - t) + Math.cos(r) * t * 1.6, y(c - t), Math.sin(r) * t]) } return o }
  const top = (k) => (d) => cy(d) - k, base = (k) => (d) => f.at(d).t + k
  b.loft([plan(base(-0.25), 17.75, 26.0, 0.62), plan(base(0.03), 17.9, 25.85, 0.5), plan(base(0.16), 18.02, 25.7, 0.4), plan(base(0.3), 18.05, 25.65, 0.375)], WHITE)
  b.loft([plan(base(0.3), 18.05, 25.65, 0.37), plan(top(0.42), 18.05, 25.65, 0.37)], SIDE)
  b.loft([plan(top(0.42), 18.05, 25.65, 0.375), plan(top(0.3), 18.0, 25.75, 0.42), plan(top(0.02), 17.85, 25.95, 0.6)], WHITE)
  // 이음선: 앞쪽 검은 틈, 앞뒤 세로선, 안테나 면을 나누는 가는 선
  both((s) => {
    const line = (d, y0, y1, w, surf) => b.poly([[X(d), y0, s * 0.36], [X(d + w), y0, s * 0.36], [X(d), y1, s * 0.36], [X(d + w), y1, s * 0.36], [X(d), y0, s * 0.379], [X(d + w), y0, s * 0.379], [X(d), y1, s * 0.379], [X(d + w), y1, s * 0.379]], surf, { c: 0 })
    line(18.46, f.at(18.5).t + 0.42, cy(18.5) - 0.5, 0.1, S.black)
    if (!hi) return
    for (const d of [18.75, 25.15]) line(d, f.at(d).t + 0.32, cy(d) - 0.44, 0.025, SEAM)
    for (const k of [0.52]) b.poly([18.78, 25.14].flatMap((d) => [0, 0.016].flatMap((e) => [0.36, 0.378].map((z) => [X(d), f.at(18.6).t + k + e, s * z]))), SEAM, { c: 0 })
    // 배 밑 안정판: 바깥 아래로 벌어진 넓은 판
    const root = (d) => { const q = f.at(d); return [X(d), q.c + (q.b - q.c) * 0.74, s * q.w * 0.67] }, out = (d, k) => { const [x, y, z] = root(d); return [x, y - 0.72 * k, z + s * 0.7 * k] }
    const R0 = root(25.9), R1 = root(29.0), P0 = out(27.3, 1.9), P1 = out(29.9, 1.75), tk = (p, e) => [p[0], p[1] + e * 0.7, p[2] + s * e * 0.7]
    P0[1] = Math.max(P0[1], R0[1] - 1.3); P1[1] = P0[1] + 0.32; P0[2] = R0[2] + s * 0.95; P1[2] = P0[2] - s * 0.12
    b.poly([tk(R0, 0.01), tk(R0, -0.01), tk(R1, 0.05), tk(R1, -0.05), tk(P0, 0.01), tk(P0, -0.01), tk(P1, 0.03), tk(P1, -0.03)], WHITE, { c: 0.01 })
  })
  // 턱 밑과 꼬리 밑의 검은 안테나 덮개, 배 밑 긴 덮개
  { const q = f.at(1.9); b.sphere(X(1.95), q.b + 0.1, 0, 0.5, [0x23282b, 0.5, 0.08, 0, 0], { scale: [1.15, 0.86, 0.95] }) }
  { const q = f.at(f.L - 1.6); lathe(b, [[1.1, 0], [0.8, 0.2], [0.1, 0.32], [-0.7, 0.3], [-1.0, 0.16], [-1.05, 0]], WHITE, { pos: [X(f.L - 1.7), q.b - 0.12, 0], seg: 18 }) }
  lathe(b, [[1.7, 0], [1.3, 0.2], [0.4, 0.33], [-1, 0.33], [-1.6, 0.18], [-1.8, 0]], WHITE, { pos: [X(9.4), f.at(9.4).b - 0.02, 0], seg: 18, scale: [1, 0.8, 1.4] })
  if (hi) {
    const blade = (d, h, up) => { const q = f.at(d), y = up ? q.t - 0.03 : q.b + 0.03, e = up ? 1 : -1; b.poly([[X(d), y, 0.03], [X(d), y, -0.03], [X(d + 0.42), y, 0], [X(d + 0.3), y + e * h, 0.012], [X(d + 0.3), y + e * h, -0.012], [X(d + 0.48), y + e * h, 0]], WHITE, { c: 0 }) }
    for (const [d, h] of [[8.2, 0.3], [9.6, 0.42], [11, 0.3], [13.4, 0.42], [14.8, 0.36], [16, 0.3]]) blade(d, h, true)
    for (const [d, h] of [[6.6, 0.3], [12, 0.42], [20.4, 0.45], [21.8, 0.34], [23.2, 0.45], [24.6, 0.3]]) blade(d, h, false)
  }
}
