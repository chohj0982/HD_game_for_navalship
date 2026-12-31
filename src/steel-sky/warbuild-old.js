// 퇴역함: 울산급·포항급·동해급·기어링급(대한민국), 페리급·스프루언스급·아이오와급(미국), 그리고 북한 수상함.
// 제원 근거: 위키백과 영문판 Ulsan-class_frigate, Pohang-class_corvette, Donghae-class_corvette, Gearing-class_destroyer, Oliver_Hazard_Perry-class_frigate, Spruance-class_destroyer, Iowa-class_battleship, Choe_Hyon-class_destroyer
// 겉모습은 공개 영상 썸네일(youtube IwZt4R8e79U·RC5NX2WxdmY 울산급 전역, QwEEWYVIXjs·MRgu_XPo_YQ 포항급, zNKbbEQs1Y0 전주함, 78I1Yftq_x4·l2ZH8LWNzSE 최현급)을 눈으로만 보고 비례를 맞춰 새로 만들었다.
import * as THREE from 'three'
import { Ship, both } from './warbuild.js'
import { box, cyl, put, M, solid, ssmQuad, decoy, whip, whiteColors, frustum, rod, railPoly } from '../fleet-ops/shipKit.js'

const KR = { grey: '#858d8f', hull: '#636c70', deck: '#6b6f70', roof: '#565c5e' }, US = { grey: '#8b9295', hull: '#7f878b', deck: '#62696d', roof: '#4c5256' }, KP = { grey: '#8f9799', hull: '#858e91', deck: '#5f7a63', roof: '#58615f' }

/** 둥근 덮개를 쓴 76mm 속사포 */
function dome76(s, x, { back = false, y, k = 1 } = {}) {
  const g = new THREE.Group(); g.name = 'gun'
  put(g, cyl(1.75, 1.9, 0.5, 30), s.P, 0, 0.25, 0); put(g, cyl(1.8, 1.8, 0.07, 30), M.dark(), 0, 0.54, 0)
  const p = [[1.72, 0.55], [1.78, 1.1], [1.7, 1.8], [1.42, 2.4], [0.95, 2.8], [0.4, 2.98], [0, 3.02]].map(([r, h]) => new THREE.Vector2(r, h)), d = put(g, whiteColors(new THREE.LatheGeometry(p, 34)), s.P, 0, 0, 0); d.scale.set(1.12, 1, 0.94)
  put(g, box(0.9, 1.5, 0.62), M.dark(), 1.62, 1.55, 0); put(g, box(0.5, 0.1, 0.5), M.dark(), -0.5, 2.92, 0.5); both((q) => put(g, box(0.8, 0.9, 0.06), solid(s.dark), -0.3, 1.3, q * 1.66)); put(g, box(0.06, 1.1, 0.7), solid(s.dark), -1.98, 1.3, 0)
  const b = new THREE.Group(); b.name = 'barrel'; b.position.set(1.5, 1.75, 0); b.rotation.z = -Math.PI / 2 + 0.07; b.userData.len = 4.7
  put(b, cyl(0.2, 0.3, 1.2, 16), M.rubber(), 0, 0.5, 0); put(b, cyl(0.09, 0.14, 4.6, 16), M.steel(), 0, 2.4, 0); put(b, cyl(0.17, 0.15, 0.7, 16), M.steel(), 0, 4.4, 0); put(b, cyl(0.06, 0.06, 0.04, 12), M.black(), 0, 4.76, 0); g.add(b)
  g.scale.setScalar(k); return s.add(g, x, (y ?? s.at(x)) + 0.05, 0, back ? Math.PI : 0)
}
/** 40mm 쌍열 근접방어포: 낮고 둥근 돔에 굵은 포신 두 개 */
function twin40(s, x, { back = false, z = 0, y, up = 0, k = 1, name = 'ciws' } = {}) {
  const g = new THREE.Group(); g.name = name; const Y = y ?? s.at(x, z)
  if (up) s.put(cyl(1.7, 1.9, up, 26), s.P, x, Y + up / 2, z)
  put(g, cyl(1.5, 1.6, 0.35, 28), s.P, 0, 0.18, 0); const d = put(g, whiteColors(new THREE.SphereGeometry(1.5, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2)), s.P, -0.1, 0.35, 0); d.scale.set(1.15, 1.05, 1); put(g, box(1.0, 0.95, 1.05), solid(s.dark), 1.1, 1.0, 0)
  const b = new THREE.Group(); b.name = 'barrel'; b.position.set(1.2, 1.1, 0); b.rotation.z = -Math.PI / 2 + 0.1; b.userData.len = 3.2
  for (const q of [-0.2, 0.2]) { put(b, cyl(0.09, 0.13, 0.9, 12), M.rubber(), 0, 0.5, q); put(b, cyl(0.055, 0.075, 2.9, 12), M.steel(), 0, 1.7, q); put(b, cyl(0.11, 0.07, 0.4, 12), M.steel(), 0, 3.1, q) } g.add(b)
  g.scale.setScalar(k); return s.add(g, x, Y + up, z, back ? Math.PI : 0)
}
/** 옛 5인치 쌍열 포탑 / 전함 주포 3연장 포탑 */
function turret(s, x, { n = 2, r = 2.4, h = 2.7, l = 4.6, w = 2.4, cal = 0.09, len = 4.6, gap = 1.0, back = false, y, z = 0, ry = 0, up = 0.4, name = 'gun' } = {}) {
  const g = new THREE.Group(); g.name = name; const Y = y ?? s.at(x, z)
  s.put(cyl(r, r * 1.03, up + 0.2, 34), s.P, x, Y + up / 2, z)
  const B = [[l * 0.52, -w * 0.72], [l * 0.52, w * 0.72], [l * 0.2, w], [-l * 0.44, w], [-l * 0.52, w * 0.8], [-l * 0.52, -w * 0.8], [-l * 0.44, -w], [l * 0.2, -w]], T = B.map(([a, b]) => [a * 0.9 - (a > 0 ? l * 0.09 : 0), b * 0.93])
  put(g, frustum(B, T, 0.1, h, { ao: false }), s.P); put(g, box(l * 0.16, 0.4, w * 2.25), s.P, -l * 0.3, h * 0.62, 0); both((q) => put(g, box(0.5, 0.5, 0.12), M.dark(), -l * 0.1, h * 0.5, q * w))
  const b = new THREE.Group(); b.name = 'barrel'; b.position.set(l * 0.42, h * 0.55, 0); b.rotation.z = -Math.PI / 2 + 0.05; b.userData.len = len
  for (let i = 0; i < n; i += 1) { const q = (i - (n - 1) / 2) * gap; put(b, cyl(cal * 2.2, cal * 3, len * 0.16, 18), M.rubber(), 0, len * 0.08, q); put(b, cyl(cal * 1.05, cal * 1.9, len, 20), s.P, 0, len / 2, q); put(b, cyl(cal * 0.7, cal * 0.7, 0.05, 14), M.black(), 0, len + 0.01, q) } g.add(b)
  return s.add(g, x, Y + up, z, back ? Math.PI : ry)
}
/** 달걀 모양 사격통제 레이더 돔 */
const egg = (s, x, y, r) => { s.put(cyl(r * 0.62, r * 0.75, 0.7, 22), s.P, x, y + 0.35, 0); const d = s.put(whiteColors(new THREE.SphereGeometry(r, 30, 22)), solid('#b9c0c0', { roughness: 0.5 }), x, y + 0.6 + r, 0); d.scale.set(1, 1.08, 1) }
/** 그물 접시 탐색 레이더 */
function net(s, x, y, w, h) { const g = new THREE.Group(); put(g, cyl(0.35, 0.45, 0.9, 14), s.P, 0, 0.45, 0); const f = M.dark(), n = 11, c = (i) => [Math.cos((i / (n - 1) - 0.5) * 1.1) * w * 0.34 - w * 0.3, (i / (n - 1) - 0.5) * w]; for (let i = 0; i < n; i += 1) { const [a, z] = c(i); put(g, box(0.07, h * (1 - Math.abs(i / (n - 1) - 0.5) * 0.7), 0.07), f, a, 1 + h / 2, z, false) } for (let j = 0; j < 5; j += 1) for (let i = 0; i < n - 1; i += 1) { const [a, z] = c(i), [b, q] = c(i + 1), Y = 1 + h * (0.12 + j * 0.19); rod(g, new THREE.Vector3(a, Y, z), new THREE.Vector3(b, Y, q), 0.045, f, 5) } rod(g, new THREE.Vector3(0, 1, 0), new THREE.Vector3(w * 0.34, 1.1 + h * 0.3, 0), 0.06, f, 5); return s.spin(s.add(g, x, y, 0)) }
const bar = (s, x, y, w = 3) => { s.put(cyl(0.32, 0.42, 1, 12), s.P, x, y + 0.5, 0); s.spin(s.put(box(0.4, 0.6, w), M.white(), x, y + 1.25, 0)) }
const tubes3 = (s, x, z, k) => { const g = new THREE.Group(); put(g, cyl(0.7, 0.8, 0.5, 18), s.P, 0, 0.25, 0); for (const [a, b] of [[0, 0.75], [-0.36, 1.25], [0.36, 1.25]]) { put(g, cyl(0.25, 0.25, 3.2, 16).rotateZ(Math.PI / 2), M.white(), 0, b, a); put(g, cyl(0.27, 0.27, 0.2, 16).rotateZ(Math.PI / 2), M.dark(), 1.55, b, a) } s.add(g, x, s.at(x, z), k * z, -k * 0.5) }
/** 깔때기 모양 탑 마스트: 층마다 발판과 안테나 */
function tower(s, x, y, h, w, { n = 3, top = 0.5 } = {}) {
  let q = null
  for (let i = 0; i < n; i += 1) { const a = 1 - (1 - top) * i / n, b = 1 - (1 - top) * (i + 1) / n, f = (k) => [[x + w * k, w * k * 0.5], [x + w * k * 0.6, w * k * 0.86], [x - w * k * 0.6, w * k * 0.86], [x - w * k, w * k * 0.5]]; q = s.tier({ b: f(a), t: f(b), y: q ? q.y1 : y, h: h / n, rail: 0, props: 0.4, clutter: 0 }); s.deck2(x - w * b - 0.9, x + w * b + 0.9, w * b + 0.8, q.y1); both((k) => { s.put(cyl(0.34, 0.34, 0.8, 14), M.white(), x + w * b * 0.6, q.y1 + 0.5, k * (w * b + 0.3)); s.put(box(0.7, 0.8, 0.7), M.dark(), x - w * b * 0.7, q.y1 - 0.7, k * (w * b + 0.35)) }) }
  return q.y1
}

/** 울산급·포항급·동해급 공통 배치 */
function patrol(o, team) {
  const { L, B } = o.hull, s = new Ship({ num: o.num, col: KR, hull: { stemRake: 0.085, knuckleFlare: 0.75, entryDeck: 0.3, ...o.hull }, helo: '#6a737a' }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)), k = L / 103.7, X = (v) => v * k, w = B * 0.36
  // 앞에서 뒤까지 이어진 낮은 갑판실, 그 위 함교 두 단
  const A = s.tier({ b: [[X(29), w * 0.55], [X(25), w * 0.98], [X(4), w * 1.12], [X(-34), w]], t: 0.25, h: 2.6, props: 1.1 }), C = s.tier({ b: [[X(19.5), w * 0.62], [X(17.5), w * 1.02], [X(6), w * 1.02], [X(3), w * 0.8]], t: 0.2, y: A.y1, h: 2.5, props: 0.9 })
  const D = s.tier({ b: [[X(18.4), w * 0.6], [X(16.4), w * 0.94], [X(9), w * 0.94]], t: 0.12, y: C.y1, h: 2.5, props: 0, ao: false }); s.windows(D, [0, 1, 2], { side: 4 }); both((q) => { s.deck2(X(12.4), X(16.2), 0.9, C.y1 + 0.1, q * (w * 1.08)); s.put(cyl(0.3, 0.3, 0.7, 12), M.white(), X(14.5), C.y1 + 0.6, q * (w * 1.12)) })
  const my = tower(s, X(10.4), D.y1, o.mast, 1.7 * k ** 0.5); egg(s, X(10.4), my, o.egg); s.yards(X(8.6), my, [[-1.4, 9.6 * k], [0.6, 6]], C.y1); s.put(cyl(0.05, 0.12, 3.4, 8), M.dark(), X(8.4), my + 2.6 + o.egg * 1.6, 0); bar(s, X(13.8), D.y1, 2.6); s.director(X(16.2), D.y1, 0)
  // 뒤 마스트와 그물 레이더
  if (o.net) { const p = s.lattice(X(1.2), A.y1, 8.6, 1.5, 0.75, 0, s.P); s.deck2(p.x - 1.4, p.x + 1.4, 1.4, p.y); net(s, p.x, p.y, 6.4, 1.9) }
  // 네모난 큰 연돌, 옆에 미늘창
  s.funnel({ x0: X(-14), x1: X(-4), w: w * 0.72, t: [0.5, 0.5], h: o.fun, y: A.y1, pipes: 3, cap: 0.6, ch: 0.12, slope: 0.3, louvre: [4, 2, { v: 0.6, w: 7 * k, h: 2.6 }] })
  // 함미 쪽: 하푼, 사격통제 장치, 40mm, 76mm
  for (let i = 0; i < o.ssm; i += 1) both((q) => s.add(ssmQuad(4.6), X(-18.4) - i * 3, A.y1, q * 1.2, q * 1.35)); s.director(X(-25), A.y1, 0, Math.PI)
  both((q) => { tubes3(s, X(-20), hb(X(-20)) - 1.1, q); s.add(decoy(), X(4), A.y1, q * w * 0.9); whip(s.g, X(-16), A.y1, q * w * 0.8, 8, 0.05); s.put(cyl(0.12, 0.12, 2.6, 8), solid('#8b2a22'), X(-28), s.D(X(-28)) + 1.6, q * (hb(X(-28)) - 0.4)) })
  o.arms(s, X, w, A)
  s.outfit({ boats: o.boat ? [[X(-8), hb(X(-8)) - 1.2, 0, 0]] : [], rafts: [[X(2), w * 1.24, 3], [X(-22), w * 1.1, 2]], rails: [[-L / 2 + 0.5, L * 0.27]] })
  { const e = s.f.xAft + 1; for (let i = 0; i < 6; i += 1) both((q) => s.put(cyl(0.24, 0.24, 0.8, 12).rotateX(Math.PI / 2), solid('#4b4f45'), e + 0.7 + i * 0.62, s.D(e) + 0.55, q * (hb(e) * 0.7))) }
  return s.done()
}

export const OLD_BUILD = {
  /** 울산급: 앞뒤 76mm 둥근 포탑, 함교 앞뒤 40mm 쌍열포 세 문, 돔을 얹은 탑 마스트 */
  ulsan: (team) => patrol({ num: '958', hull: { L: 103.7, B: 12.5, Bwl: 11.6, T: 3.8, Dmid: 5.6, Dbow: 8.6, Dstern: 4.6 }, mast: 9.6, egg: 1.9, net: true, fun: 5, ssm: 2, boat: false, arms(s, X, w, A) { dome76(s, X(37)); twin40(s, X(25), { up: 0.5, name: 'gun' }); twin40(s, X(-30.6), { back: true, up: 0.7 }); twin40(s, X(-7), { back: true, y: A.y1 + 5.4, up: 0.2, k: 0.9 }); dome76(s, X(-41), { back: true }) } }, team),
  /** 포항급: 울산급을 줄인 모양. 앞뒤 76mm와 40mm 쌍열포 두 문 */
  pohang: (team) => patrol({ num: '756', hull: { L: 88.3, B: 10, Bwl: 9.3, T: 2.9, Dmid: 4.7, Dbow: 7.4, Dstern: 4 }, mast: 7.6, egg: 1.5, net: false, fun: 4.4, ssm: 1, boat: true, arms(s, X, w, A) { dome76(s, X(37.4), { k: 0.95 }); twin40(s, X(26), { up: 0.4, name: 'gun', k: 0.95 }); twin40(s, X(-30), { back: true, up: 0.6, k: 0.95 }); dome76(s, X(-41), { back: true, k: 0.95 }) } }, team),
  /** 동해급: 앞에만 76mm, 함교 옆 30mm 쌍열포 두 문, 뒤에 40mm 쌍열포 */
  donghae: (team) => patrol({ num: '751', hull: { L: 78.5, B: 10, Bwl: 9.2, T: 2.9, Dmid: 4.6, Dbow: 7, Dstern: 3.9 }, mast: 6.6, egg: 1.4, net: false, fun: 4, ssm: 0, boat: true, arms(s, X, w, A) { dome76(s, X(36), { k: 0.95 }); twin40(s, X(-19.6), { back: true, up: 1.6, k: 0.7 }); twin40(s, X(25), { up: 0.4, k: 0.7 }); twin40(s, X(-32), { back: true, up: 0.4, k: 1.05, name: 'gun' }); void A } }, team),

  /** 기어링급(개조형): 5인치 쌍열 포탑 앞뒤, 연돌 두 개, 가운데 대잠로켓 상자, 뒤 작은 격납고 */
  gearing(team) {
    const s = new Ship({ num: '916', col: { ...KR, deck: '#565c5f' }, hull: { L: 119, B: 12.5, Bwl: 11.8, T: 4.4, Dmid: 5.2, Dbow: 7.8, Dstern: 4.2, stemRake: 0.05, knuckleFlare: 0.35, entryDeck: 0.34 } }, team)
    turret(s, 38, { up: 0.5 }); const A = s.tier({ b: [[31, 2.6], [28, 4.2], [-34, 4.0]], t: 0.12, h: 2.5, props: 1.3 }), B = s.tier({ b: [[25.6, 2.6], [23.6, 4.0], [11, 4.0]], t: 0.12, y: A.y1, h: 2.4, props: 1 }), C = s.tier({ b: [[24.4, 2.3], [22.4, 3.6], [15.4, 3.6]], t: 0.1, y: B.y1, h: 2.4, props: 0, ao: false }); s.windows(C, [0, 1, 2], { side: 3, rake: 0.14, h: 0.7 })
    both((q) => { s.deck2(16.6, 21.6, 0.8, B.y1 + 0.1, q * 4.3); s.add(decoy(), 27, A.y1, q * 2.6) }); { const g = new THREE.Group(); put(g, cyl(1.2, 1.4, 1.4, 22), s.P, 0, 0.7, 0); put(g, box(3, 1.9, 3.2), s.P, 0, 2.3, 0); put(g, box(0.5, 0.6, 5), s.P, 0.3, 2.5, 0); const d = put(g, whiteColors(new THREE.SphereGeometry(1.2, 22, 10, 0, 6.29, 0, 1)), M.white(), 0.6, 3.1, 0); d.rotation.z = -1.2; s.add(g, 20.4, C.y1, 0) }
    // 세 다리 앞 마스트와 그물 레이더
    const p = s.lattice(12.4, B.y1, 13, 1.7, 0.6, 0.06, s.P); s.deck2(p.x - 1.8, p.x + 2, 1.7, p.y); s.deck2(p.x - 1.2, p.x + 3, 1.5, p.y - 4.4); net(s, p.x + 0.4, p.y, 5, 1.7); bar(s, p.x + 2, p.y - 4.4, 2.4); s.yards(p.x, p.y, [[-2, 9], [3.4, 5]], A.y1); s.put(cyl(0.06, 0.16, 6, 8), M.dark(), p.x - 1.2, p.y + 3, 0)
    s.funnel({ x0: 1.6, x1: 7.2, w: 2.1, t: [0.2, 0.15], h: 6.4, y: A.y1, pipes: 2, cap: 0.7, ch: 0.45, slope: 0.4, grille: 0 }); s.funnel({ x0: -17.4, x1: -11.8, w: 2.1, t: [0.2, 0.15], h: 5.8, y: A.y1, pipes: 2, cap: 0.7, ch: 0.45, slope: 0.4, grille: 0 })
    { const g = new THREE.Group(); put(g, cyl(1.5, 1.6, 0.6, 24), s.P, 0, 0.3, 0); for (let i = 0; i < 4; i += 1) for (const v of [0, 1]) put(g, box(4.4, 0.8, 0.72), M.white(), 0.2, 1.2 + v * 0.84, (i - 1.5) * 0.76).rotation.z = 0.08; s.add(g, -5.2, A.y1, 0) }
    const H = s.tier({ b: [[-19.4, 3.8], [-33, 3.8]], t: 0.15, y: A.y1, h: 4.2, props: 1 }), m = s.lattice(-20.6, H.y1, 5, 1.1, 0.55, 0, s.P); s.deck2(m.x - 1.3, m.x + 1.3, 1.3, m.y); s.dome(m.x, m.y, 0, 0.8); s.yards(m.x, m.y, [[2, 4]], H.y1); s.put(cyl(0.05, 0.1, 4, 8), M.dark(), m.x, m.y + 3, 0); twin40(s, -30, { back: true, k: 0.75 })
    both((q) => { tubes3(s, 27.5, 5.0, q); whip(s.g, -8, A.y1, q * 3.6, 9, 0.05) }); turret(s, -46, { back: true, up: 0.5, name: 'gun' })
    s.outfit({ boats: [[9.4, 5.3, -1, 0]], rafts: [[-1, 4.8, 3], [-22, 4.8, 3]], rails: [[-59, 32]] }); return s.done()
  },

  /** 올리버 해저드 페리급: 뱃머리 외팔 발사기, 상자 같은 긴 상부 구조, 지붕 한가운데 76mm, 뒤 격납고 두 칸 위 팰렁스 */
  perry(team) {
    const s = new Ship({ num: '36', col: US, hull: { L: 138, B: 14, Bwl: 13, T: 5, Dmid: 6.4, Dbow: 9.8, Dstern: 5.6, stemRake: 0.09, knuckleFlare: 0.7 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    { const g = new THREE.Group(); g.name = 'ram'; put(g, cyl(1.9, 2.1, 0.7, 28), s.P, 0, 0.35, 0); put(g, cyl(1, 1.3, 1.5, 20), M.white(), 0, 1.4, 0); put(g, box(1.2, 1.2, 0.9), M.white(), 0, 2.4, 0); const b = new THREE.Group(); b.name = 'barrel'; b.position.set(0, 2.4, 0.9); b.rotation.z = -Math.PI / 2 + 0.3; b.userData.len = 4; put(b, box(0.4, 5, 0.35), M.white(), 0, 1, 0); put(b, cyl(0.17, 0.17, 4.6, 14), solid('#d9dcd8'), -0.36, 1.2, 0); g.add(b); s.add(g, 46, s.D(46), 0) }
    const A = s.tier({ b: [[33, 4.4], [31, hb(31)], [0, hb(0)], [-41, hb(-41)]], t: [[32.6, 4.3], [30.7, hb(31) - 0.3], [0, hb(0) - 0.3], [-40.8, hb(-41) - 0.3]], h: 5.4, props: 1.2 }), B = s.tier({ b: [[31.6, 4.2], [29.8, 5.9], [12, 5.9]], t: 0.15, y: A.y1, h: 2.7, props: 0 }); s.windows(B, [0, 1, 2], { side: 4 }); both((q) => s.deck2(24.4, 28.4, 0.6, A.y1 + 0.1, q * 6.5))
    egg(s, 27.6, B.y1, 1.7); const p = s.lattice(16.4, B.y1, 11, 1.7, 0.7, 0.03, s.P); s.deck2(p.x - 1.6, p.x + 1.6, 1.6, p.y); net(s, 21.8, B.y1 + 1.4, 7, 2.1); s.yards(p.x, p.y, [[-3, 10], [0.8, 7]], A.y1); s.put(cyl(0.6, 0.6, 0.7, 18), M.white(), p.x, p.y + 0.5, 0); s.put(cyl(0.05, 0.13, 5, 8), M.dark(), p.x, p.y + 3.3, 0); both((q) => { s.put(box(1.4, 2, 1.8), M.white(), 13, B.y1 + 1.2, q * 5); s.dome(-14, A.y1, q * 4.2, 1.1) })
    s.put(cyl(2, 2.2, 1.2, 28), s.P, 4, A.y1 + 0.6, 0); dome76(s, 4, { y: A.y1 + 1.2 }); s.put(cyl(0.7, 0.9, 1.6, 16), s.P, -4.6, A.y1 + 0.8, 0); s.director(-4.6, A.y1 + 1.4, 0)
    s.funnel({ x0: -23, x1: -16, w: 3.6, t: [0.4, 0.4], h: 3, y: A.y1, pipes: 2, cap: 0.5, ch: 0.15, slope: 0.2, louvre: [3, 1, { v: 0.5, w: 5.4, h: 1.6 }] }); s.close(-37, 'gun', 0, 0.8); both((q) => { s.add(decoy(), -28, A.y1, q * 5); tubes3(s, -12, hb(-12) - 0.4, q) })
    s.outfit({ rafts: [[8, 6.5, 4]], rails: [[-68.4, -41.4], [33, L0(138)]] }); s.hangar(-41, { doors: 2, w: 12.6, h: 4.8 }); return s.done()
  },

  /** 스프루언스급: 앞뒤 5인치 단장포, 네모난 큰 상자 상부 구조, 엇갈린 연돌 두 개, 격자 마스트 두 개 */
  spruance(team) {
    const s = new Ship({ num: '963', col: US, hull: { L: 171.6, B: 16.8, Bwl: 15.8, T: 6, Dmid: 7.8, Dbow: 12.4, Dstern: 6.2, stemRake: 0.08, knuckleFlare: 0.7 } }, team)
    s.gun(62); s.vls(50, 8, 8, 1.05); const A = s.tier({ b: [[40, 5.6], [38, 7.2], [-50, 7.2]], t: 0.2, h: 3.2, props: 1.2 }), B = s.tier({ b: [[36, 5.2], [34, 6.9], [8, 6.9]], t: 0.2, y: A.y1, h: 5.6, props: 1.1 }), C = s.tier({ b: [[35.2, 5.0], [33.4, 6.6], [22, 6.6]], t: 0.14, y: B.y1, h: 2.7, props: 0, ao: false }); s.windows(C, [0, 1, 2], { side: 5 }); both((q) => { s.deck2(27, 32, 0.8, B.y1 + 0.1, q * 7.2); s.dome(20, B.y1, q * 5, 0.9) }); s.director(28.4, C.y1, 0); s.close(24, 'gun', 4.6, 0.6, false)
    const mast = (x, y, h, big) => { const p = s.lattice(x, y, h, 2, 0.8, 0, s.P); s.deck2(p.x - 1.9, p.x + 1.9, 1.9, p.y); if (big) { s.spin(s.put(box(0.4, 3, 4.8), M.dark(), p.x, p.y + 2.4, 0)); s.put(cyl(0.4, 0.5, 1, 14), s.P, p.x, p.y + 0.5, 0) } else bar(s, p.x, p.y, 3.6); s.yards(p.x, p.y, [[-4, 11], [-1.4, 8]], y) }
    mast(16, B.y1, 12, false); s.funnel({ x0: 1, x1: 9.4, w: 2.9, t: [0.3, 0.3], h: 7.6, y: B.y1 - 0.1 - 5.4, pipes: 2, cap: 0.7, ch: 0.12, slope: 0.2, z: -2.6 }); const E = s.tier({ b: [[-2, 6], [-40, 6]], t: 0.2, y: A.y1, h: 3.4, props: 1 }); s.funnel({ x0: -25, x1: -16.6, w: 2.9, t: [0.3, 0.3], h: 7, y: E.y1, pipes: 2, cap: 0.7, ch: 0.12, slope: 0.2, z: 2.6 }); mast(-10, E.y1, 9.5, true)
    for (let i = 0; i < 2; i += 1) both((q) => s.add(ssmQuad(4.8), 4 - 0.4, A.y1, q * 4.6, q * 1.4)); s.director(-29, E.y1, 0, Math.PI); s.close(-30.5, 'gun', -4.4, 0.4); { const y = s.D(-66); put(s.g, box(3, 2.4, 3), M.white(), -66, y + 2.2, 0); s.put(cyl(1, 1.2, 1, 18), s.P, -66, y + 0.5, 0) }
    s.gun(-73, 'mk45', { back: true }); both((q) => { s.add(decoy(), 12, B.y1, q * 5.4); tubes3(s, -36, 7.6, q) })
    s.outfit({ boats: [[-6, 7.4, 1]], rafts: [[14, 7.5, 5]], rails: [[-85.4, 44]] }); s.hangar(-40, { doors: 1, w: 9, h: 3.3, deckTo: -61 }); return s.done()
  },

  /** 아이오와급(1980년대 개장): 16인치 3연장 주포탑 세 개, 높은 탑 함교, 굵은 연돌 두 개, 가운데 순항미사일 상자 */
  iowa(team) {
    const s = new Ship({ num: '63', col: { ...US, deck: '#a58d6b' }, hull: { L: 270.4, B: 33, Bwl: 31.6, T: 11, Dmid: 8.6, Dbow: 13.6, Dstern: 8, stemRake: 0.05, knuckleFlare: 0.3, entryDeck: 0.52, entryWL: 0.62 } }, team), T = { n: 3, r: 6, h: 4.2, l: 15.5, w: 6.4, cal: 0.34, len: 16.6, gap: 3 }
    turret(s, 74, { ...T, up: 1 }); turret(s, 51, { ...T, up: 4.2 }); turret(s, -74, { ...T, back: true, up: 1 })
    const A = s.tier({ b: [[41, 6], [36, 11.4], [-42, 11.4], [-54, 6.4]], t: 0.3, h: 3.4, props: 1.1 }), B = s.tier({ b: [[37, 4.4], [33, 8.2], [-36, 8.2], [-46, 4.6]], t: 0.3, y: A.y1, h: 3.4, props: 1 }), C = s.tier({ b: [[33.6, 3.4], [31, 5.6], [18, 5.6]], t: 0.2, y: B.y1, h: 5.4, props: 1 }), D = s.tier({ b: [[33, 3.2], [30.6, 5.2], [21, 5.2]], t: 0.12, y: C.y1, h: 2.7, props: 0, ao: false }); s.windows(D, [0, 1, 2], { side: 4, rake: 0.16 }); both((q) => s.deck2(23, 30, 1, C.y1 + 0.1, q * 6))
    let y = D.y1; for (const [r, h] of [[3.6, 5], [3, 4.6], [2.4, 4]]) { s.put(cyl(r * 0.94, r, h, 26), s.P, 25.6, y + h / 2, 0); y += h; s.deck2(25.6 - r - 1.2, 25.6 + r + 1.2, r + 1, y) } s.put(box(3, 2, 9.6), s.P, 25.6, y + 1.2, 0); s.put(cyl(2, 2.2, 1.8, 24), s.P, 25.6, y + 1.2, 0); bar(s, 25.6, y + 2.4, 4.4); const p = s.lattice(20, C.y1, 21, 1.8, 0.6, 0, s.P); s.spin(s.put(box(0.4, 3, 5), M.dark(), p.x, p.y + 2, 0)); s.yards(p.x, p.y, [[-3, 12], [-7, 9]], B.y1); s.put(cyl(0.06, 0.16, 6, 8), M.dark(), p.x - 1, p.y + 3, 0)
    s.funnel({ x0: 4, x1: 14, w: 4.2, t: [0.3, 0.3], h: 12, y: B.y1, pipes: 3, cap: 1.2, ch: 0.42, slope: 0.6, grille: 0 }); s.funnel({ x0: -26, x1: -16, w: 4.2, t: [0.3, 0.3], h: 11, y: B.y1, pipes: 3, cap: 1.2, ch: 0.42, slope: 0.6, grille: 0 }); { const q = s.lattice(-29.6, B.y1, 12, 1.5, 0.6, 0, s.P); s.deck2(q.x - 1.4, q.x + 1.4, 1.4, q.y); s.yards(q.x, q.y, [[1.4, 7]], B.y1) }
    both((q) => { for (const x of [28, 12, -4]) turret(s, x, { z: 13.2, y: s.D(x), l: 4.8, w: 2.3, h: 2.8, up: 0.6, ry: -q * 0, name: 'side', ...{ z: q * 13.2 } }); for (const x of [-4, -9.4]) for (const z of [2.6, 6]) { s.put(box(5.6, 1.7, 2.8), s.P, x, B.y1 + 1.5, q * z); s.put(box(5.7, 0.3, 2.9), solid(s.dark), x, B.y1 + 0.5, q * z) } s.add(ssmQuad(4.8), -13.4, B.y1, q * 6.4, q * 1.4); s.close(17.6, 'gun', q * 6.6, 1.4, false); s.close(-31, 'gun', q * 6.4, 1.2) })
    s.director(-38, B.y1, 0, Math.PI); { const m = new THREE.Mesh(new THREE.CircleGeometry(8.4, 44).rotateX(-Math.PI / 2), solid('#4d5458', { roughness: 0.95 })); m.position.set(-112, s.D(-112) + 0.26, 0); s.g.add(m); const r = new THREE.Mesh(new THREE.RingGeometry(6, 6.3, 44).rotateX(-Math.PI / 2), solid('#d5d8d2')); r.position.set(-112, s.D(-112) + 0.3, 0); s.g.add(r) }
    s.outfit({ boats: [[-34, 12.6, 0, 0]], rafts: [[2, 12, 5]], rails: [[-134, L0(270)]] }); return s.done()
  },

  /** 최현급: 높은 피라미드 함교와 네 면 레이더, 앞뒤 수직발사관, 떨어진 뒤 상부 구조 */
  choehyon(team) {
    const s = new Ship({ num: '51', col: KP, hull: { L: 145, B: 16, Bwl: 15, T: 4.8, Dmid: 7.2, Dbow: 10.4, Dstern: 6.4, stemRake: 0.08, knuckleFlare: 0.7 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    s.gun(52, 'a192'); s.vls(42.6, 4, 8, 1.1); s.vls(36.8, 3, 4, 1.5)
    const A = s.tier({ b: [[31, 4.2], [27, hb(27)], [4, hb(4)]], t: [[30, 3.9], [26.2, hb(27) - 0.9], [4.4, hb(4) - 1]], h: 5.4, props: 0.8 }), B = s.tier({ b: [[28.6, 3.2], [23, 6.6], [10, 6.6], [6, 3.6]], t: [[25.4, 2.8], [21, 5.2], [11, 5.2], [8, 3]], y: A.y1, h: 6.4, rail: 0, props: 0.4, bare: [1, 3] }); s.radar(B, [1, 3], 3.2, { kind: 'flat', white: 1, w: 3 })
    const C = s.tier({ b: [[25.4, 2.8], [21, 5.2], [11, 5.2], [8, 3]], t: [[24.9, 2.7], [20.6, 5], [11.2, 5], [8.3, 2.9]], y: B.y1, h: 2.5, props: 0, ao: false }); s.windows(C, [0, 1, 2], { side: 4 }); both((q) => s.deck2(14, 19, 0.9, B.y1 + 0.1, q * 5.6))
    const y = tower(s, 15, C.y1, 9.4, 2.7, { n: 2, top: 0.5 }); s.spin(s.put(box(0.6, 2.6, 4), M.white(), 15, y + 2.2, 0)); s.put(cyl(0.5, 0.6, 0.9, 14), s.P, 15, y + 0.5, 0); s.yards(13, y, [[-1, 10], [-3.6, 8]], C.y1); s.put(cyl(0.06, 0.16, 6, 8), M.dark(), 12.6, y + 3, 0); s.director(22, C.y1, 0)
    // 가운데 낮은 갑판: 비스듬한 대함미사일 발사대
    const m = s.tier({ b: [[4, 5.4], [-14, 5.4]], t: 0.2, h: 2.6 }); for (const x of [0.4, -4.6]) both((q) => s.add(ssmQuad(5.4), x, m.y1, q * 1.5, q * 1.4))
    const E = s.tier({ b: [[-12, hb(-12)], [-42, hb(-42)]], t: [[-13, hb(-12) - 0.9], [-41.6, hb(-42) - 0.9]], h: 5.2, props: 0.9 }); s.funnel({ x0: -24, x1: -14.6, w: 4, t: [0.8, 0.9], h: 5, y: E.y1, pipes: 2, cap: 0.6, ch: 0.2, slope: 0.6 }); const yy = tower(s, -27.4, E.y1, 6, 2, { n: 2 }); bar(s, -27.4, yy, 3); s.vls(-34.4, 4, 6, 1.2); s.close(-39.4, 'heavy', 0, 0.3); both((q) => { s.close(-20, 'gun', q * 5.6, 0.2); s.add(decoy(), 6, A.y1, q * 5.4); tubes3(s, -8, hb(-8) - 0.8, q) })
    s.outfit({ rafts: [[-15, 6.7, 3]], rails: [[-72, -42.4], [-12, 4], [31, L0(145)]] }); s.hangar(-42, { doors: 1, w: 8, h: 4.4, heli: 0 }); return s.done()
  },
}
function L0(l) { return l * 0.24 }
void railPoly
