// 러시아·유럽·이스라엘 수상함. 형태 근거: 위키백과 영문판 각 함급의 공개 제원과 배치 설명, 공개 영상의 외관 장면(비례만 눈으로 참고, 장면을 텍스처로 쓰지 않음)
//  Slava-class_cruiser, Kirov-class_battlecruiser, Admiral_Gorshkov-class_frigate, FREMM_multipurpose_frigate, Baden-Württemberg-class_frigate, Sa'ar_6-class_corvette, Foudre-class_landing_platform_dock
import * as THREE from 'three'
import { Ship, both } from './warbuild.js'
import { box, cyl, put, M, solid, ssmQuad, decoy, eoTracker, whip, whiteColors } from '../fleet-ops/shipKit.js'
import { knuckleCrane } from '../fleet-ops/shipDetail.js'

const RU = { grey: '#838f97', hull: '#788790', deck: '#84523f', roof: '#7d4d3c' }, EU = { grey: '#8b9498', hull: '#828b90', deck: '#7a8286', roof: '#50575c' }, IL = { grey: '#8f989b', hull: '#869094', deck: '#6f777a', roof: '#4f565a' }

/** 회전식 발사기의 둥근 덮개 */
const lids = (s, x, z, r = 1.5, n = 8) => { const y = s.at(x, z); s.put(cyl(r + 0.25, r + 0.35, 0.35, 28), s.P, x, y + 0.2, z); s.put(cyl(r, r, 0.12, 28), solid('#8f979b', { roughness: 0.6 }), x, y + 0.42, z); for (let i = 0; i < n; i += 1) { const a = i / n * 6.283; s.put(cyl(r * 0.24, r * 0.24, 0.08, 12), solid('#666e73'), x + Math.cos(a) * r * 0.68, y + 0.5, z + Math.sin(a) * r * 0.68, false) } }
/** 삼차원 레이더: 등을 맞댄 두 판 */
const twinPanel = (s, x, y, w, h) => { const g = new THREE.Group(); put(g, cyl(0.45, 0.6, 1.2, 14), s.P, 0, 0.6, 0); for (const k of [1, -1]) { const p = put(g, box(0.24, h, w), M.white(), k * 0.75, 1.2 + h / 2, 0); p.rotation.z = -k * 0.2; for (let i = -3; i <= 3; i += 1) put(g, box(0.1, h * 0.9, 0.06), M.dark(), k * 0.92, 1.2 + h / 2, i * w / 7.5, false).rotation.z = -k * 0.2 } return s.spin(s.add(g, x, y, 0)) }
/** S-300F 유도 레이더: 받침 위 큰 원통 돔과 작은 돔들 */
const topDome = (s, x, y, back) => { const g = new THREE.Group(); put(g, cyl(1.5, 1.8, 1.4, 22), s.P, 0, 0.7, 0); const d = put(g, whiteColors(new THREE.SphereGeometry(2.1, 28, 18)), solid('#aeb5b7'), 0.4, 2.9, 0); d.scale.set(0.9, 1.05, 1); put(g, cyl(0.6, 0.6, 0.9, 16).rotateZ(Math.PI / 2), M.white(), 2, 1.6, 0); return s.add(g, x, y, 0, back ? Math.PI : 0) }
/** 층마다 좁아지는 피라미드 마스트. 층마다 안테나와 발판 */
function pyramid(s, x, y, l, w, h, n, { lean = 0.4, top = 0.3 } = {}) {
  let q = null
  for (let i = 0; i < n; i += 1) {
    const a = 1 - (1 - top) * i / n, b = 1 - (1 - top) * (i + 1) / n, X = x - lean * h * i / n * 0.3, Y = x - lean * h * (i + 1) / n * 0.3, f = (cx, k) => [[cx + l * k, w * k * 0.55], [cx + l * k * 0.6, w * k], [cx - l * k * 0.6, w * k], [cx - l * k, w * k * 0.55]]
    q = s.tier({ b: f(X, a), t: f(Y, b), y: q ? q.y1 : y, h: h / n, rail: 0, props: i ? 0 : 0.7, clutter: 0 })
    s.deck2(Y - l * b - 0.8, Y + l * b + 0.9, w * b + 0.8, q.y1)
    both((k) => { s.put(cyl(0.45, 0.45, 1.05, 14), M.white(), Y + l * b * 0.7, q.y1 + 0.6, k * (w * b + 0.35)); s.put(box(0.8, 1.1, 0.8), M.dark(), Y - l * b * 0.6, q.y1 - 0.9, k * (w * b + 0.5)); s.dome(Y - l * b * 0.3, q.y1 - 0.1, k * (w * b + 0.3), 0.5) })
  }
  return { q, x: x - lean * h * 0.3, y: q.y1, w: w * top, l: l * top }
}
const pole = (s, x, y, h) => { s.put(cyl(0.16, 0.34, h, 10), s.P, x, y + h / 2, 0); s.put(cyl(0.05, 0.1, h * 0.5, 8), M.dark(), x, y + h * 1.25, 0) }

export const W_BUILD = {
  /** 슬라바급: 양옆에 비스듬히 줄지은 큰 발사관 16개, 앞쪽 높은 피라미드 마스트, 나란한 연돌 두 개, 뒤 둥근 발사기 8개 */
  slava(team) {
    const s = new Ship({ num: '011', col: RU, hull: { L: 186, B: 20.8, Bwl: 19, T: 7.4, Dmid: 8, Dbow: 13.6, Dstern: 6.6, stemRake: 0.1, entryDeck: 0.36, knuckleFlare: 0.7 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x))
    const A = s.tier({ b: [[43, 3.4], [39, 6], [12, 6.2], [-34, 6.2]], t: 0.3, h: 3.6, props: 1.1 })
    const B = s.tier({ b: [[37, 3.6], [33.4, 6], [14, 6]], t: [[36, 3.4], [32.6, 5.5], [14.4, 5.5]], y: A.y1, h: 5.2, props: 1.2 })
    const C = s.tier({ b: [[34.4, 3.6], [31.6, 6.6], [21, 6.6]], t: [[34.2, 3.5], [31.4, 6.5], [21.2, 6.5]], y: B.y1, h: 2.9, props: 0 }); s.windows(C, [0, 1, 2], { v: 0.58, h: 1.1 })
    both((k) => { s.deck2(27, 31, 1.4, B.y1, k * 7.6); s.dome(24, C.y1, k * 4.6, 1.15); s.director(30, C.y1, k * 3.4) })
    const m = pyramid(s, 21, C.y1, 6.2, 4.4, 15, 4); twinPanel(s, m.x, m.y, 5.4, 3.4); s.yards(m.x - 1.2, m.y - 2, [[0.4, 10], [-4, 13]], C.y1); pole(s, m.x - 2.2, m.y, 5)
    // 앞을 향해 들린 발사관: 네 쌍씩 양옆
    const tube = new THREE.Group(); { const c = solid('#8c9498', { roughness: 0.55 }); put(tube, cyl(1.12, 1.12, 12.6, 26).rotateZ(Math.PI / 2), c); for (const x of [-5.8, -2.4, 1, 4.4]) put(tube, cyl(1.24, 1.24, 0.34, 26).rotateZ(Math.PI / 2), s.P, x); put(tube, whiteColors(new THREE.SphereGeometry(1.14, 26, 10, 0, 6.283, 0, 1.571)).rotateZ(-Math.PI / 2).scale(0.45, 1, 1), c, 6.3); put(tube, cyl(1.18, 1.18, 0.2, 26).rotateZ(Math.PI / 2), M.dark(), 6.2) }
    both((k) => { for (let i = 0; i < 4; i += 1) for (const o of [0, 1]) { const x = 33 - i * 12.3 - o * 0.2, z = k * (7.6 + o * 2.05) * (i === 0 && o ? 0.985 : 1), y = s.D(x) + 3 + o * 0.12, t = tube.clone(); t.rotation.z = 0.2; t.position.set(x, y, z); s.g.add(t); s.put(box(1, 2, 2), s.P, x - 4.4, y - 1.7, z); s.put(box(1, 3.8, 2), s.P, x + 3.8, y - 1.3, z) } })
    // 가운데 뒤 마스트와 나란한 연돌, 사이로 접힌 크레인
    const E = s.tier({ b: [[2, 5.4], [-12, 5.4]], t: 0.5, y: A.y1, h: 4.4 }), n = pyramid(s, -4, E.y1, 3.6, 3, 10, 3); { const r = s.put(box(0.6, 3.2, 7.4), M.white(), n.x + 0.6, n.y + 2.4, 0); r.rotation.z = 0.2; s.put(cyl(0.4, 0.6, 1.4, 14), s.P, n.x, n.y + 0.6, 0) } pole(s, n.x - 1.5, n.y, 5)
    for (const k of [1, -1]) s.funnel({ x0: -31, x1: -19, w: 2.5, t: [0.6, 0.35], h: 8.6, y: A.y1, z: k * 3.7, pipes: 2, cap: 0.7, ch: 0.2 })
    { const c = knuckleCrane(s.grey, { reach: 12, yaw: Math.PI }); s.add(c, -17, A.y1, 0) }
    for (let i = 0; i < 4; i += 1) both((k) => lids(s, -39.5 - i * 4.3, k * 2.5, 1.7)); s.vls(-39.5, 1, 1, 0.8, 0, 0)
    const H = s.tier({ b: [[-57, 6.4], [-68, 6.4]], t: 0.5, h: 5.2 }); topDome(s, -61, H.y1, true); both((k) => s.dome(-66, H.y1, k * 4.4, 0.9))
    both((k) => { s.close(40, 'gun', k * 4.4, 0.2, false); s.close(-36, 'gun', k * 7.8, 0.4); whip(s.g, 14, B.y1, k * 5, 9, 0.05); s.add(decoy(), 38, A.y1, k * 2.4) })
    s.gun(58, 'ak130'); s.outfit({ breakwater: 0.24, boats: [[-30, 7.6, 1, 0], [-30, 7.6, -1, 0]], rafts: [[-12, 6.6, 4]], rails: [[-92.4, 40]] }); s.hangar(-68, { doors: 1, w: 9, h: 4.4 })
    return s.done()
  },

  /** 키로프급: 긴 앞갑판에 둥근 발사기와 큰 덮개, 산처럼 겹친 상부 구조, 거대한 중앙 마스트 겸 연돌, 뒤 함포 */
  kirov(team) {
    const s = new Ship({ num: '099', col: RU, hull: { L: 252, B: 28.5, Bwl: 25, T: 9.1, Dmid: 10.4, Dbow: 17, Dstern: 8.4, stemRake: 0.09, entryDeck: 0.38, knuckleFlare: 0.9 } }, team)
    const A = s.tier({ b: [[34, 5], [28, 10], [-20, 11], [-62, 9.6]], t: 0.5, h: 4.6, props: 1.2 }), B = s.tier({ b: [[29, 4.6], [24, 8.6], [-16, 9], [-40, 8]], t: 0.6, y: A.y1, h: 4.4, props: 1.2 })
    const C = s.tier({ b: [[25.6, 4.4], [21.4, 7.8], [2, 8]], t: [[24.6, 4.2], [20.8, 7.3], [2.4, 7.5]], y: B.y1, h: 4.6, props: 1 }), D = s.tier({ b: [[23.6, 4.4], [20, 8.4], [9, 8.4]], t: [[23.4, 4.3], [19.8, 8.3], [9.2, 8.3]], y: C.y1, h: 3, props: 0 }); s.windows(D, [0, 1, 2], { v: 0.58, h: 1.1 })
    topDome(s, 29.6, A.y1 + 0.1); both((k) => { s.deck2(13, 18, 1.6, C.y1, k * 9.4); s.dome(10, D.y1, k * 6, 1.5); s.director(20, D.y1, k * 4); s.dome(4, C.y1, k * 6, 1.1) })
    const m = pyramid(s, 9, D.y1, 6.6, 5, 17, 4); twinPanel(s, m.x, m.y, 7.4, 4.6); s.yards(m.x - 1.4, m.y - 2, [[0.4, 12], [-4.6, 16]], D.y1); pole(s, m.x - 3, m.y, 7)
    // 연돌과 하나로 묶인 뒤쪽 큰 마스트
    const F = s.tier({ b: [[-6, 5.4], [-8.4, 7.2], [-24, 7.2], [-27, 5.4]], t: [[-9, 3.6], [-10.6, 5], [-22, 5], [-24.4, 3.6]], y: B.y1, h: 11, rail: 0, props: 1 }); s.louvre(F, 2, 1, 4, 2, { v: 0.62, w: 9, h: 4 }); s.louvre(F, 2, -1, 4, 2, { v: 0.62, w: 9, h: 4 })
    for (const x of [-14.6, -18.6]) for (const z of [-2.2, 2.2]) { s.put(cyl(1.25, 1.35, 2.2, 20), solid('#26292b', { roughness: 0.85 }), x, F.y1 + 0.9, z); s.put(cyl(1.02, 1.02, 0.08, 20), M.black(), x, F.y1 + 2.02, z) }
    const n = pyramid(s, -10.8, F.y1, 1.9, 2.4, 8, 2); s.spin(s.put(box(0.7, 3.4, 6.6), M.white(), n.x + 0.4, n.y + 2.4, 0)); s.put(cyl(0.4, 0.6, 1.2, 12), s.P, n.x, n.y + 0.5, 0); pole(s, n.x - 1.4, n.y, 6); s.yards(n.x, n.y, [[-1.5, 9]], F.y1)
    const G = s.tier({ b: [[-34, 5.6], [-50, 5.6]], t: 0.8, y: A.y1, h: 6, props: 1 }), p = pyramid(s, -39, G.y1, 3.2, 2.8, 8, 2); twinPanel(s, p.x, p.y, 4.6, 2.6); pole(s, p.x - 2, p.y, 4); topDome(s, -57, A.y1, true); both((k) => { s.director(-47, G.y1, k * 3, Math.PI); s.dome(-31, A.y1, k * 7, 1.2) })
    // 앞갑판: 둥근 회전 발사기 12개, 비스듬히 묻힌 대함미사일 덮개 20개
    for (let i = 0; i < 6; i += 1) both((k) => lids(s, 86 - i * 4.7, k * 2.6, 1.75)); { const y = s.D(48); s.put(box(23, 0.5, 13.4), s.P, 48, y + 0.2, 0); for (let i = 0; i < 5; i += 1) for (let j = 0; j < 4; j += 1) { s.put(box(3.7, 0.24, 2.6), solid('#8d959a', { roughness: 0.6 }), 57 - i * 4.4, y + 0.55, (j - 1.5) * 3.1); s.put(box(0.2, 0.3, 2.4), M.dark(), 55.2 - i * 4.4, y + 0.6, (j - 1.5) * 3.1) } } s.vls(38.4, 2, 8, 1.1)
    both((k) => { s.close(26, 'heavy', k * 9.2, 0.4, false); s.close(-57, 'heavy', k * 8.2, 0.4); s.close(-24, 'heavy', k * 10, 0.3); s.add(decoy(), 31, A.y1, k * 6); whip(s.g, 0, C.y1, k * 6.6, 11, 0.06); whip(s.g, -30, B.y1, k * 7, 11, 0.06) })
    s.gun(-72, 'ak130', { back: true }); s.outfit({ breakwater: 0.13, boats: [[-29, 9.2, 0, 1]], rafts: [[-4, 10.2, 5], [14, 10, 4]], rails: [[-125, 34]] }); s.hangar(-84, { doors: 1, w: 0.1, h: 0.1 })
    return s.done()
  },

  /** 고르시코프급: 매끈한 피라미드 탑 마스트에 네 면 레이더, 앞 계단식 발사기, 뒤 낮은 연돌 블록 */
  gorshkov(team) {
    const s = new Ship({ num: '454', col: { ...RU, deck: '#7b5a4e', roof: '#6b5148' }, hull: { L: 135, B: 16.4, Bwl: 15, T: 4.8, Dmid: 7.2, Dbow: 11.4, Dstern: 5.8, stemRake: 0.1, knuckleFlare: 0.9 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.14
    s.tier({ b: [[36.4, 4.8], [28, 5.6]], t: 0.3, h: 2.2, props: 0.4, clutter: 0 }); s.vls(32.2, 4, 8, 1.1); s.vls(40.6, 4, 8, 0.86)
    const A = s.tier({ b: [[27, 4.6], [23, hb(23)], [2, hb(2)], [-24, hb(-24)], [-41, hb(-41)]], t: [[25.4, 4.2], [21.8, hb(23) - 1], [2, hb(2) - 1], [-24, hb(-24) - 1], [-40.4, hb(-41) - 1]], h: 5.8, props: 0.8 })
    const B = s.tier({ b: [[25.4, 4.2], [21.8, hb(23) - 1], [8, hb(8) - 1.2]], t: [[23.6, 3.8], [20.4, hb(23) - 1.9], [8.6, hb(8) - 2]], y: A.y1, h: 3.2, props: 0.5, rail: 0 }), C = s.tier({ b: [[23.6, 3.8], [20.4, hb(23) - 1.9], [11, hb(8) - 1.9]], t: [[23.2, 3.7], [20.1, hb(23) - 2.1], [11.3, hb(8) - 2.1]], y: B.y1, h: 2.8, props: 0 }); s.windows(C, [0, 1, 2], { v: 0.58, h: 1.05 })
    const m = s.tier({ b: [[17.4, 2.8], [15.4, 4.4], [8.4, 4.4], [6, 2.8]], t: [[13.6, 1.5], [12.6, 2.4], [9.2, 2.4], [8.2, 1.5]], y: C.y1, h: 10.6, rail: 0, props: 0.4, clutter: 0 }); s.radar(m, [1, 3], 2.7, { kind: 'flat', v: 0.52, white: 1, w: 2.4 }); s.radar(m, [0], 2, { kind: 'flat', v: 0.3, white: 1 })
    s.deck2(7.6, 14.2, 2.9, m.y1); twinPanel(s, 11.2, m.y1, 3.6, 2.2); s.yards(9, m.y1, [[-1, 9], [1.4, 6]], C.y1); pole(s, 8.6, m.y1, 5.4)
    { const g = s.put(whiteColors(new THREE.SphereGeometry(2.25, 30, 20)), solid('#b4bdc1'), 18.9, C.y1 + 2.7, 0); g.scale.y = 1.1; s.put(cyl(1.5, 1.8, 1.4, 20), s.P, 18.9, C.y1 + 0.6, 0) } both((k) => { s.dome(9.6, C.y1, k * 4.4, 0.7); s.deck2(17, 20, 1, B.y1, k * (hb(18) - 1.4)) })
    s.funnel({ x0: -21, x1: -8, w: 5, t: [0.9, 0.9], h: 4.2, y: A.y1, pipes: 3, cap: 0.6, ch: 0.2, louvre: [4, 1, { v: 0.55, w: 9, h: 2.4 }] }); { const q = pyramid(s, -5.4, A.y1, 2, 1.8, 7, 2); s.spin(s.put(box(0.4, 0.9, 4), M.white(), q.x, q.y + 1, 0)); pole(s, q.x - 0.8, q.y, 3.6) }
    both((k) => { s.bay(A, 3, k, 0.1, 0.5, 9, 3); s.close(-31, 'heavy', k * 5.4, 0.4); s.add(decoy(), 4, A.y1, k * 5.4); whip(s.g, -24, A.y1, k * 5.6, 8, 0.05) }); s.dome(-26, A.y1, 0, 0.9)
    s.gun(49, 'a192'); s.outfit({ rafts: [[3, 5.9, 3]], rails: [[27, 37], [-67, -41.5]] }); s.hangar(-41, { doors: 1, w: 9.6, h: 4.8 })
    return s.done()
  },

  /** 아키텐급(FREMM): 현측과 한 면인 높은 옆벽, 넓은 함교, 회전 레이더를 이고 선 원뿔 마스트, 뒤로 떨어진 연돌 블록 */
  fremm(team) {
    const s = new Ship({ num: 'D650', col: { ...EU, deck: '#7d6660', roof: '#5d5452' }, hull: { L: 142, B: 20, Bwl: 17.6, T: 5.4, Dmid: 8, Dbow: 11.6, Dstern: 6.6, stemRake: 0.09, knuckleFlare: 1 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    s.tier({ b: [[44, 3], [41, 5], [28, 6]], t: 0.4, h: 2.4, props: 0.4, clutter: 0 }); s.vls(39, 4, 4, 1.2); s.vls(33.4, 4, 4, 1.2)
    const A = s.tier({ b: [[29, 4.8], [24, hb(24)], [2, hb(2)], [-8, hb(-8)]], t: [[27, 4.4], [22.6, hb(24) - 1.1], [2, hb(2) - 1.3], [-7.4, hb(-8) - 1.3]], h: 7.2, props: 0.8 })
    const B = s.tier({ b: [[27, 4.4], [22.6, hb(24) - 1.1], [8, hb(8) - 1.3]], t: [[26, 4.2], [21.9, hb(24) - 1.6], [8.4, hb(8) - 1.8]], y: A.y1, h: 3.2, props: 0 }); s.windows(B, [0, 1, 2], { v: 0.58, h: 1.25 })
    const m = s.tier({ b: [[19.4, 2.7], [17.4, 4.6], [10.4, 4.6], [8, 2.7]], t: [[16, 1.7], [15, 2.7], [11.4, 2.7], [10.4, 1.7]], y: B.y1, h: 8, rail: 0, props: 0.5, clutter: 0 }); s.deck2(9.8, 16.6, 3, m.y1)
    { const g = new THREE.Group(); put(g, cyl(1.5, 1.9, 1, 24), M.white(), 0, 0.5, 0); put(g, cyl(1.05, 1.75, 3.6, 24), M.white(), 0, 2.7, 0); const p = put(g, box(0.4, 3, 2.7), solid('#b9bfc0'), 1.35, 2.7, 0); p.rotation.z = 0.2; s.spin(s.add(g, 13.6, m.y1, 0)) } s.yards(10.6, m.y1, [[-1, 9.4], [1.6, 6]], B.y1); pole(s, 10, m.y1, 9)
    both((k) => { s.dome(5.6, A.y1, k * 5.4, 1.15); s.add(eoTracker(), 24, B.y1, k * 2.6); s.deck2(17.4, 21, 1.2, A.y1, k * (hb(20) - 0.7)); s.add(decoy(), 0, A.y1, k * 6) })
    // 갈라진 틈에 대함미사일, 뒤 블록에 연돌과 뒤 마스트
    both((k) => s.add(ssmQuad(5), -11.4, s.D(-11), k * 1.8, k * 1.5))
    const E = s.tier({ b: [[-15, hb(-15)], [-32, hb(-32)], [-48, hb(-48)]], t: [[-15.6, hb(-15) - 1.2], [-32, hb(-32) - 1.2], [-47.4, hb(-48) - 1.2]], h: 6.6, props: 0.8 }); s.funnel({ x0: -30, x1: -18, w: 5.4, t: [1, 1], h: 6, y: E.y1, pipes: 3, cap: 0.6, ch: 0.18, louvre: [3, 1, { v: 0.6, w: 8, h: 2.8 }] })
    { const q = pyramid(s, -33.6, E.y1, 1.8, 1.8, 6, 2); s.dome(q.x, q.y, 0, 0.9) } both((k) => { s.bay(E, 1, k, 0.1, 0.46, 10, 3.6); s.dome(-40, E.y1, k * 5, 1); whip(s.g, -45, E.y1, k * 6, 8, 0.05) }); s.close(-43, 'gun', 0, 0.4)
    s.gun(53, 'm76'); s.outfit({ rafts: [[1, 6.8, 4], [-34, 6.6, 4]], rails: [[29, 40], [-70.4, -48.6]] }); s.hangar(-48, { doors: 1, w: 12, h: 5 })
    return s.done()
  },

  /** 바덴뷔르템베르크급(F125): 떨어져 선 두 피라미드 마스트에 레이더 면을 둘씩, 사이에 단정 네 척 칸 */
  f125(team) {
    const s = new Ship({ num: 'F222', col: EU, hull: { L: 149.5, B: 18.8, Bwl: 17, T: 5.2, Dmid: 8.2, Dbow: 11.6, Dstern: 7, stemRake: 0.08, knuckleFlare: 1 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    const A = s.tier({ b: [[38, 4.6], [32, hb(32)], [6, hb(6)], [-6, hb(-6)]], t: [[36.4, 4.2], [30.8, hb(32) - 1], [6, hb(6) - 1.1], [-5.6, hb(-6) - 1.1]], h: 5.8, props: 0.8 }), B = s.tier({ b: [[32, 4.4], [28, 7.2], [10, 7.4]], t: [[30.8, 4], [27, 6.4], [10.6, 6.6]], y: A.y1, h: 3, props: 0.6 }); s.close(34, 'ram', 0, 0.3, false)
    const C = s.tier({ b: [[29.8, 3.9], [26.4, 6.6], [16, 6.8]], t: [[29.6, 3.8], [26.2, 6.5], [16.2, 6.7]], y: B.y1, h: 2.9, props: 0 }); s.windows(C, [0, 1, 2], { v: 0.58, h: 1.15 })
    for (const [x, y, back] of [[18, C.y1, 0], [-27, 0, 1]]) {
      let Y = y; if (back) { const E = s.tier({ b: [[-16, hb(-16)], [-34, hb(-34)], [-50, hb(-50)]], t: [[-16.6, hb(-16) - 1.1], [-34, hb(-34) - 1.1], [-49.4, hb(-50) - 1.1]], h: 5.8, props: 0.8 }), F = s.tier({ b: [[-19, 6.4], [-38, 6.4]], t: 0.8, y: E.y1, h: 3 }); Y = F.y1; s.close(-45, 'ram', 0, 0.3); both((k) => { s.bay(E, 1, k, 0, 0.5, 11, 3.6); s.dome(-41, E.y1, k * 5, 1.1); whip(s.g, -36, F.y1, k * 5, 8, 0.05) }); s.funnel({ x0: -37, x1: -31.4, w: 4.4, t: [0.6, 0.7], h: 3.4, y: Y, pipes: 2, cap: 0.5, ch: 0.2 }) }
      const m = s.tier({ b: [[x + 5, 2.6], [x + 3, 4.6], [x - 3, 4.6], [x - 5, 2.6]], t: [[x + 3.4, 1.9], [x + 2, 3.3], [x - 2, 3.3], [x - 3.4, 1.9]], y: Y, h: 5, rail: 0, props: 0.5, clutter: 0 }), n = m; void n
      const m2 = s.tier({ b: m.t.slice(0, 4), t: [[x + 4.1, 2.2], [x + 2.3, 4], [x - 2.3, 4], [x - 4.1, 2.2]], y: m.y1, h: 4, rail: 1, props: 0, clutter: 0 }); s.radar(m2, back ? [3] : [1], 2.7, { kind: 'flat', v: 0.5, white: 1, w: 2.3 }); m.y1 = m2.y1; s.yards(x, m.y1, [[1, 8]], Y); if (back) { s.dome(x, m.y1, 0, 1.2) } else { s.put(cyl(1.1, 1.3, 2.6, 22), s.P, x, m.y1 + 1.3, 0); s.dome(x, m.y1 + 2.4, 0, 1); pole(s, x - 1.6, m.y1, 5.4) }
    }
    s.tier({ b: [[-6, 4.4], [-16, 4.4]], t: 0.3, h: 3.4, props: 0.4 }); both((k) => { s.bay(A, 2, k, -0.3, 0.5, 10, 3.4); s.add(ssmQuad(5), -8.6 - (k > 0 ? 0 : 3.4), s.D(-10) + 3.5, k * 0.9, k * 1.5); s.add(decoy(), 8, A.y1, k * 6.6); s.dome(12, B.y1, k * 5, 0.8) }); { const c = knuckleCrane(s.grey, { reach: 10, yaw: 2.6 }); s.add(c, -13.6, s.D(-13) + 3.4, 1.4) }
    s.gun(52, 'mk45'); s.outfit({ rafts: [[4, 7.4, 4]], rails: [[38, 41], [-74.2, -50.6]] }); s.hangar(-50, { doors: 2, w: 13.6, h: 5 })
    return s.done()
  },

  /** 사르 6급: 짧은 선체에 유난히 높은 앞 탑 마스트(네 면 레이더), 그 뒤 낮은 구조 */
  saar6(team) {
    const s = new Ship({ num: '501', col: IL, hull: { L: 90, B: 13.4, Bwl: 12, T: 3.8, Dmid: 6, Dbow: 8.6, Dstern: 4.8, stemRake: 0.09, knuckleFlare: 0.8 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    const A = s.tier({ b: [[21, 3.6], [17.6, hb(17)], [-6, hb(-6)], [-22, hb(-22)]], t: [[19.8, 3.2], [16.6, hb(17) - 0.9], [-6, hb(-6) - 0.9], [-21.6, hb(-22) - 0.9]], h: 4.8, props: 0.8 }), B = s.tier({ b: [[19.4, 3.1], [16.4, 4.9], [6, 5]], t: [[18.6, 3], [15.9, 4.6], [6.4, 4.7]], y: A.y1, h: 2.9, props: 0 }); s.windows(B, [0, 1, 2], { v: 0.6, h: 1.05 })
    const m = s.tier({ b: [[17.4, 2.5], [14.4, 4.7], [6.6, 4.7], [4.4, 2.6]], t: [[12.4, 1.6], [11, 2.7], [8.4, 2.7], [7, 1.6]], y: B.y1, h: 7.4, rail: 0, props: 0.4, clutter: 0 }); s.radar(m, [1, 3], 2.5, { v: 0.72 }); s.radar(m, [0, 4], 2.3, { v: 0.74 })
    { let y = m.y1; const c = (r, h) => { s.put(cyl(r * 0.62, r, h, 18), s.P, 9.6, y + h / 2, 0); y += h; s.put(cyl(r * 1.9, r * 1.6, 0.35, 24), s.P, 9.6, y, 0); for (let i = 0; i < 6; i += 1) s.put(box(0.5, 0.7, 0.5), M.white(), 9.6 + Math.cos(i * 1.047) * r * 1.5, y + 0.5, Math.sin(i * 1.047) * r * 1.5) }; c(1.5, 2.2); c(1.15, 2); c(0.85, 1.8); s.dome(9.6, y, 0, 0.6); pole(s, 9, y, 3.4) } s.yards(8.6, m.y1, [[1.4, 8]], B.y1); both((k) => s.add(eoTracker(), 17.6, B.y1, k * 2.7))
    s.funnel({ x0: -9.6, x1: -2.6, w: 3.8, t: [0.7, 0.7], h: 3, y: A.y1, pipes: 2, cap: 0.5, ch: 0.2, louvre: [2, 1, { v: 0.55, w: 5, h: 1.7 }] }); both((k) => { s.add(ssmQuad(4.4), 1.6, A.y1, k * 1.5, k * 1.45); s.close(-14.6, 'gun', k * 4.2, 0.3); s.add(decoy(), -1, A.y1, k * 4.4); whip(s.g, -20, A.y1, k * 4.4, 7, 0.05) }); s.vls(-18.4, 4, 5, 0.95); { const f = (k) => [[-12.4 + k, k * 0.5], [-12.4 + k * 0.5, k], [-12.4 - k * 0.5, k], [-12.4 - k, k * 0.5]], a = s.tier({ b: f(1.9), t: f(1.5), y: A.y1, h: 2.8, rail: 0, props: 0, clutter: 0 }), c = s.tier({ b: f(1.5), t: f(3), y: a.y1, h: 1.9, props: 0, clutter: 0 }); s.dome(-12.4, c.y1, 0, 0.8); s.spin(s.put(box(0.3, 0.6, 2.6), M.white(), -11, c.y1 + 0.9, 0)) }
    s.vls(25.4, 4, 8, 0.86); s.gun(33, 'm76'); s.outfit({ breakwater: 0.13, rafts: [[3, 5.1, 2]], rails: [[21, 26], [-44.6, -22.4]] }); s.hangar(-22, { doors: 1, w: 8.4, h: 4.3 })
    return s.done()
  },

  /** 바이아(옛 시로코, 푸드르급): 앞쪽에 현측까지 꽉 찬 높은 함교, 높은 기둥 마스트, 뒤로 길게 뻗은 헬기 갑판과 열린 도크 */
  bahia(team) {
    const s = new Ship({ num: 'G40', col: { grey: '#a3abae', hull: '#979fa3', deck: '#5c6468', roof: '#666e72' }, hull: { L: 168, B: 23.5, Bwl: 21.6, T: 5.2, Dmid: 9.6, Dbow: 13.4, Dstern: 9, stemRake: 0.08, entryDeck: 0.24, knuckleFlare: 0.6, transomDeck: 0.98 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.14
    const A = s.tier({ b: [[52, 6.4], [47, hb(47)], [30, hb(30)], [10, hb(10)]], t: [[51.4, 6.2], [46.6, hb(47) - 0.4], [30, hb(30) - 0.4], [10.3, hb(10) - 0.4]], h: 6.4, props: 1.3 })
    const B = s.tier({ b: [[49.4, 6], [45.4, 10.4], [18, 10.6]], t: [[49, 5.9], [45, 10.1], [18.4, 10.3]], y: A.y1, h: 5.6, props: 1.3 }), C = s.tier({ b: [[47.6, 6.6], [44.4, 11.6], [33, 11.6]], t: [[47.4, 6.5], [44.2, 11.5], [33.2, 11.5]], y: B.y1, h: 3, props: 0 }); s.windows(C, [0, 1, 2], { v: 0.58, h: 1.15 })
    for (const v of [0.3, 0.72]) for (const k of [1, -1]) { const F = s.face(A, 3, k), L = F.len(v); for (let i = 0; i < 7; i += 1) { const o = new THREE.Group(); put(o, cyl(0.24, 0.24, 0.08, 14).rotateZ(Math.PI / 2), M.dark()); put(o, cyl(0.17, 0.17, 0.1, 14).rotateZ(Math.PI / 2), M.black(), 0.02); s.stick(F, o, (i - 3) * 2.6 / L, v, 0.04) } }
    both((k) => { s.deck2(35, 43, 1, B.y1, k * 11.2); s.dome(29, B.y1, k * 7, 1.5); s.add(eoTracker(), 45, C.y1, k * 4); for (const z of [5.4, 8.4]) s.close(24 - z, 'gun', k * z * 0 + k * 8.6, 0.3, false); s.add(decoy(), 21, B.y1, k * 5) })
    const m = s.tier({ b: [[41, 1.8], [39.8, 3], [35, 3], [33.6, 1.8]], t: [[39.4, 1.1], [38.6, 1.9], [36, 1.9], [35, 1.1]], y: C.y1, h: 6.4, rail: 0, props: 0.4, clutter: 0 }); s.deck2(34, 40.6, 2.8, m.y1); s.yards(37, m.y1, [[1.6, 9], [4.6, 7]], C.y1); pole(s, 36.4, m.y1, 9); s.spin(s.put(box(0.5, 1.5, 5), M.white(), 38.8, m.y1 + 1.6, 0)); s.put(cyl(0.35, 0.5, 1, 14), s.P, 38.8, m.y1 + 0.5, 0)
    for (const k of [1, -1]) s.funnel({ x0: 11.4, x1: 17, w: 1.8, t: [0.4, 0.3], h: 6.6, y: A.y1, z: k * 8.6, pipes: 2, cap: 0.6, ch: 0.25 })
    { const c = knuckleCrane(s.grey, { reach: 13, yaw: Math.PI }); s.add(c, 6, s.D(6), 8.2) } both((k) => s.bay(A, 3, k, 0.2, 0.42, 10, 3.2))
    // 뒤쪽 도크: 뜬 갑판과 함미의 큰 문
    { const x = s.f.xAft, y = s.D(x); s.put(box(0.4, 6.4, 15), s.P, x - 0.1, y - 4.2, 0); for (const z of [-5, 0, 5]) s.put(box(0.3, 6, 0.4), solid(s.dark), x - 0.4, y - 4.2, z); both((k) => s.put(box(0.6, 7.4, 1), s.P, x, y - 3.8, k * 8.2)) }
    s.outfit({ breakwater: 0.1, rafts: [[42, 10.2, 5], [2, 10.2, 5]], rails: [[-83.6, 9]] }); s.hangar(8, { doors: 1, w: 9, h: 5.4 })
    return s.done()
  },
}
