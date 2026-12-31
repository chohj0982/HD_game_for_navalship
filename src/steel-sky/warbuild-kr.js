// 대한민국 해군 함정. 형태 근거: 위키백과 함급 문서의 공개 제원, 공개 영상의 외관 장면
//  정조대왕급: HD현대중공업 채널 youtube.com/watch?v=OxSCbYDY3os , nNXIjxQQCoc · 울산MBC tSfVDC0UCD4
//  세종대왕급: youtube.com/watch?v=b6BLaSEtYQQ · 충무공이순신급: KFN M8xyylxO2rE · 대구급: bTPzSQaCeQA · 충남급: SK오션플랜트 Jk0jE6u7G1o · 노적봉함: KFN AqkJCLGeQCw · 남포함: LwlbdCwHysc
// 겉모습의 비례만 눈으로 보고 새로 모델링했다. 장면을 텍스처로 쓰지 않았다.
import * as THREE from 'three'
import { Ship, both, V } from './warbuild.js'
import { box, cyl, put, M, solid, ssmQuad, decoy, eoTracker, whip, rod, whiteColors } from '../fleet-ops/shipKit.js'
import { knuckleCrane, twinGun } from '../fleet-ops/shipDetail.js'

const COL = { grey: '#949b9b', hull: '#868e90', deck: '#7f7776', roof: '#5f5857' }, SPY = '#c9c8ba'

/** 세종대왕급(1차)·정조대왕급(2차). 함교는 아래 블록에서 턱 없이 이어지고 앞창만 위로 갈수록 튀어나온다 */
function aegis(team, two) {
  const L = two ? 170 : 165.9
  const s = new Ship({ num: two ? '995' : '991', col: COL, hull: { L, B: 21.4, Bwl: 19.6, T: 6.3, Dmid: 7.8, Dbow: 12.2, Dstern: 7.2, stemRake: 0.085, knuckleFlare: 0.7 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x))
  const A = s.tier({ b: [[29, 4.6], [24, hb(24) - 1.9], [6, hb(6) - 1.6], [2, hb(2) - 0.3], [-31, hb(-31) - 0.3]], t: [[28.2, 4.4], [23.6, hb(24) - 2.4], [6, hb(6) - 2.1], [2, hb(2) - 0.9], [-31, hb(-31) - 0.9]], h: 3.6 })
  // 앞 받침(RAM 또는 팰렁스)
  const R = s.tier({ b: [[37, 2.6], [34.6, 4.8], [27, 5.2]], t: 0.3, h: 3.4, props: 0.6, clutter: 0 }); void R; s.close(32.6, two ? 'gun' : 'ram', 0, 0.3, false)
  const B = s.tier({ b: [[27.6, 3.6], [20.6, 9.0], [6.4, 9.0], [0.4, 5]], t: [[24.6, 3.2], [18.8, 7.9], [7.2, 7.9], [1.6, 4.2]], y: A.y1, h: 8.2, props: 0.8, rail: 0 }); s.radar(B, [1, 3], 4.1, { v: 0.5, white: SPY })
  const C = s.tier({ b: [[24.6, 3.2], [18.8, 7.9], [7.2, 7.9], [1.6, 4.2]], t: [[25.5, 3.4], [19.3, 8.3], [7.2, 8.0], [1.6, 4.3]], y: B.y1, h: 2.9, props: 0 }); s.windows(C, [0, 1], { v: 0.6, h: 1.2 }); { const F = s.face(C, 2, 1); void F }
  both((k) => { s.deck2(13.2, 17.4, 1.2, B.y1 + 0.1, k * 8.9); s.dome(9.6, C.y1, k * 5.9, 1.05); s.add(eoTracker(), 22.6, C.y1, k * 2.2) })
  s.deck2(16.6, 24.4, 3.2, C.y1 + 0.35); s.director(21, C.y1 + 0.5, 0); both((k) => s.director(5.6, C.y1, k * 3.2, Math.PI))
  // 뒤로 기운 기둥 마스트: 발판 세 층과 긴 가로대, 꼭대기 전술항법 안테나
  const m = s.tier({ b: [[17, 1.5], [15.6, 2.5], [10.4, 2.5], [9, 1.5]], t: [[13.4, 0.7], [12.8, 1.15], [9.8, 1.15], [9.2, 0.7]], y: C.y1, h: 9, rail: 0, props: 0.5, clutter: 0 }), y = m.y1
  const top = V(8.6, y + 9.6, 0), foot = V(11.2, y - 0.2, 0), d = top.clone().sub(foot), q = s.put(cyl(0.42, 0.95, d.length(), 16), s.P); q.position.copy(foot).add(top).multiplyScalar(0.5); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
  for (const [yy, w, x] of [[y - 4.4, 3, 13.4], [y, 3.6, 12], [y + 3.4, 2.8, 11], [y + 6.6, 2.2, 10]]) { s.deck2(x - 1.7, x + 2.1, w, yy); both((k) => { s.put(cyl(0.4, 0.4, 0.95, 14), M.white(), x + 1.3, yy + 0.6, k * w * 0.78); s.put(box(0.8, 0.9, 0.7), M.dark(), x - 1.1, yy - 0.5, k * w * 0.66); s.put(cyl(0.3, 0.3, 0.7, 12), s.P, x - 1.2, yy + 0.5, k * w * 0.8) }) }
  s.yards(11.4, y, [[1.3, 12.6], [4.6, 10], [7.4, 6.6]], C.y1); s.spin(s.put(box(0.5, 0.85, 4.2), M.white(), 14.4, y - 2.7, 0)); s.put(cyl(0.95, 0.95, 0.85, 24), M.white(), 8.5, y + 10, 0); s.put(cyl(0.06, 0.14, 4.4, 8), M.dark(), 8.5, y + 12.6, 0)
  // 우현·좌현 단정 칸, 넓은 연돌 두 개(큰 미늘창 판), 그 사이 해성 발사대
  both((k) => s.bay(A, 4, k, 0.22, 0.5, two ? 8.6 : 7.4, 2.7))
  const f1 = s.funnel({ x0: -13.4, x1: -2.6, w: 6.2, t: [0.9, 0.9], h: 7.4, y: A.y1, pipes: 3, cap: 0.7, ch: 0.16, slope: 0.3, louvre: [3, 2, { v: 0.6, w: 8, h: 4.6 }] }), f2 = s.funnel({ x0: -30.6, x1: -20.4, w: 6.2, t: [0.9, 0.9], h: 6.8, y: A.y1, pipes: 3, cap: 0.7, ch: 0.16, slope: 0.3, louvre: [3, 2, { v: 0.6, w: 7.6, h: 4.2 }] }); void [f1, f2]
  for (const i of two ? [0] : [0, 1]) both((k) => s.add(ssmQuad(5), -15.6 - i * 2.6, A.y1, k * 1.7, k * 1.45))
  // 뒤쪽 낮고 긴 격납고 블록: 옆면이 현측과 이어지고 지붕에 뒤 수직발사관
  const H = s.tier({ b: [[-31, hb(-31) - 0.3], [-58, hb(-58) - 0.3]], t: [[-31, hb(-31) - 1.1], [-57.6, hb(-58) - 1.1]], h: 5.4 })
  if (two) { s.vls(-37.4, 6, 8, 1.1); s.vls(-46.4, 4, 4, 1.7) } else { s.vls(-37, 4, 8, 1.1); s.vls(-45.4, 6, 8, 1.1) }
  s.close(-53.6, two ? 'gun' : 'heavy', 0, 0.5); both((k) => { s.add(decoy(), -33, H.y1, k * 7.6); s.dome(-50.6, H.y1, k * 6.4, 0.8) })
  s.vls(44.4, 6, 8, 1.1); s.gun(two ? 58 : 56.5, 'mk45')
  for (const k of [1, -1]) { s.add(decoy(), 25, A.y1, k * 6.6); s.add(decoy(), 27, A.y1, k * 4.4) }
  s.outfit({ rafts: [[19, 9.0, 3], [-32, 9.4, 6]], rails: [[24, L * 0.27], [-L / 2 + 0.6, -58.4]] }); s.hangar(-58, { doors: 2, w: 16.5, h: 4.8 })
  return s.done()
}

/** 앞뒤로 이어진 옆판 상부 구조를 가진 호위함(대구급·충남급) */
function frigate(team, three) {
  const L = three ? 129 : 122, s = new Ship({ num: three ? '828' : '818', col: { ...COL, hull: three ? '#838c8e' : '#7d8688' }, hull: { L, B: three ? 14.8 : 14.2, Bwl: three ? 13.8 : 13.2, T: 4.2, Dmid: 6.4, Dbow: 9.6, Dstern: 6, stemRake: 0.085, knuckleFlare: 0.9 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
  // 선체 옆면과 한 면으로 이어진 긴 옆판
  const A = s.tier({ b: [[25.4, 4.6], [22, hb(22)], [4, hb(4)], [-26, hb(-26)], [-41, hb(-41)]], t: [[23.6, 4.2], [20.6, hb(22) - 0.8], [4, hb(4) - 0.9], [-26, hb(-26) - 0.9], [-40.4, hb(-41) - 0.9]], h: 6.2, props: 0.7 })
  const B = s.tier({ b: [[23.6, 4.2], [20.6, hb(22) - 0.8], [6, hb(6) - 0.9], [4, 4.4]], t: [[23, 4.1], [20.1, hb(22) - 1.0], [6.2, hb(6) - 1.1], [4.4, 4.2]], y: A.y1, h: 3.0, props: 0 }); s.windows(B, [0, 1], { v: 0.6, h: 1.05 }); { const o = s.face(B, 2, 1); void o }
  both((k) => { s.deck2(15.4, 18.4, 1.1, A.y1 + 0.15, k * (hb(17) - 0.2)); s.dome(7, B.y1, k * 4, 0.85) })
  const y = B.y1
  if (three) {
    // 네 면 고정 레이더를 품은 높은 통합 마스트
    const a = s.tier({ b: [[18.4, 2.4], [16.4, 4.2], [9.2, 4.2], [7.4, 2.4]], t: [[16.4, 2.1], [15, 3.3], [10.2, 3.3], [8.8, 2.1]], y, h: 5.4, rail: 0, props: 0.5, clutter: 0 })
    s.deck2(7.4, 18, 4.2, a.y1); s.yards(12.6, a.y1, [[-0.5, 15.6]], y); both((k) => { s.put(cyl(0.45, 0.45, 1, 16), M.white(), 14.6, a.y1 + 0.7, k * 3.6); s.dome(9.2, a.y1, k * 3.2, 0.62) })
    const c = s.tier({ b: [[16.2, 1.7], [14.6, 3], [10.4, 3], [8.8, 1.7]], t: [[14.6, 1.3], [13.6, 2.1], [11, 2.1], [10, 1.3]], y: a.y1, h: 6.6, rail: 0, props: 0, clutter: 0 }); s.radar(c, [1, 3], 2.3, { kind: 'flat', v: 0.42, white: 1, w: 2 }); s.radar(c, [0, 4], 1.4, { kind: 'flat', v: 0.7, white: 1 })
    s.deck2(9.6, 15, 2.5, c.y1); s.yards(12.4, c.y1, [[0.9, 8]], a.y1); s.put(cyl(0.55, 0.95, 3.4, 16), s.P, 12.4, c.y1 + 1.7, 0); s.put(cyl(0.8, 0.8, 0.8, 20), M.white(), 12.4, c.y1 + 3.8, 0); s.put(cyl(0.06, 0.14, 4.6, 8), M.dark(), 12.4, c.y1 + 6.4, 0)
    s.spin(s.put(box(0.4, 0.7, 3), M.white(), 18.2, y + 2.2, 0)); s.put(cyl(0.4, 0.55, 1.8, 14), s.P, 18.2, y + 0.9, 0); s.director(20.4, y, 0)
  } else {
    // 굵은 팔각 기둥 마스트와 회전 레이더
    const oct = (r) => [[r, r * 0.42], [r * 0.42, r], [-r * 0.42, r], [-r, r * 0.42]], at = (r) => oct(r).map(([x, z]) => [11.6 + x, z])
    const a = s.tier({ b: at(3.7), t: at(2.7), y, h: 4.6, rail: 0, props: 0.5, clutter: 0 }), c = s.tier({ b: at(2.7), t: at(1.9), y: a.y1, h: 5.6, rail: 0, props: 0.3, clutter: 0 })
    for (const [yy, r] of [[a.y1 - 0.6, 3.9], [a.y1 + 2.6, 3.4], [c.y1, 2.9]]) s.deck2(11.6 - r, 11.6 + r, r, yy)
    s.yards(11.6, a.y1, [[3.4, 11.4], [5, 8]], y); both((k) => { s.put(cyl(0.42, 0.42, 1, 16), M.white(), 13.6, a.y1 + 0.1, k * 3); s.dome(9.6, a.y1 - 0.5, k * 3, 0.55) })
    const r = new THREE.Group(); put(r, cyl(0.7, 0.8, 1, 18), M.white(), 0, 0.5, 0); put(r, box(0.9, 2.1, 3.3), M.white(), 0.3, 1.9, 0).rotation.z = 0.22; s.spin(r); s.add(r, 12.6, c.y1 + 0.1, 0); s.put(cyl(0.3, 0.5, 5, 12), s.P, 10, c.y1 + 2.5, 0); s.put(cyl(0.6, 0.6, 0.7, 18), M.white(), 10, c.y1 + 5.3, 0); s.put(cyl(0.05, 0.12, 4, 8), M.dark(), 10, c.y1 + 7.6, 0)
    s.director(19.6, y, 0)
  }
  // 연돌 하나, 그 옆 단정 칸, 뒤로 이어진 격납고 지붕의 팰렁스·해성
  s.funnel({ x0: -9.6, x1: 0.6, w: 4.4, t: [0.9, 0.9], h: 3.6, y: A.y1, pipes: 2, cap: 0.6, ch: 0.2, louvre: [3, 1, { v: 0.55, w: 7.4, h: 2 }] }); both((k) => s.bay(A, 3, k, 0.12, 0.66, 9, 3))
  both((k) => { s.add(ssmQuad(5), -14, A.y1, k * 1.7, k * 1.4); s.add(decoy(), -19, A.y1, k * 4.6); whip(s.g, -21, A.y1, k * 5.4, 9, 0.05) }); s.close(-35.5, three ? 'heavy' : 'gun', 0, 0.9); s.dome(-27, A.y1, 3, 0.95); s.dome(-27, A.y1, -3, 0.6)
  s.vls(33.4, 4, 4, 1.15); s.gun(three ? 45 : 42.6, 'mk45')
  s.outfit({ rafts: [[1.5, 5.4, 3]], rails: [[25, L * 0.27], [-L / 2 + 0.5, -41.5]] }); s.hangar(-41, { doors: 1, w: 11.6, h: 5 })
  return s.done()
}

/** 태극 문양 깃발은 insignia에서 단다 */
export const KR_BUILD = {
  sejong: (team) => aegis(team, false), jeongjo: (team) => aegis(team, true), daegu: (team) => frigate(team, false), chungnam: (team) => frigate(team, true),

  /** 충무공이순신급: 폭 전체를 쓰는 직사각형 함교 블록 두 단, 함교 앞 단차에 수직발사관, 함교 위 RAM, 앞뒤 마스트 */
  chungmugong(team) {
    const s = new Ship({ num: '975', col: { ...COL, hull: '#7e8789' }, hull: { L: 150, B: 17.4, Bwl: 16.2, T: 5, Dmid: 7.2, Dbow: 11, Dstern: 6.6, stemRake: 0.08, knuckleFlare: 0.8 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    s.tier({ b: [[39, 5.4], [30, 6.4]], t: 0.25, h: 2.3, props: 0.4, clutter: 0 }); s.vls(34.8, 4, 8, 1.1, 0, 0.2)
    const A = s.tier({ b: [[30, hb(30)], [8, hb(8)], [-6, hb(-6)]], t: [[28.6, hb(30) - 1.3], [8, hb(8) - 1.2], [-6, hb(-6) - 1.2]], h: 6 })
    const B = s.tier({ b: [[28, 6.6], [8, 6.8]], t: [[27.4, 6.3], [8.6, 6.5]], y: A.y1, h: 3.1, props: 0 }); s.windows(B, [0, 1], { v: 0.62, h: 1.1, fill: 0.92 }); both((k) => { s.deck2(22.6, 26, 0.9, A.y1 + 0.2, k * 7.4) })
    s.close(23.6, 'ram', 0, 0.6, false); both((k) => { s.dome(18, B.y1, k * 4.4, 1); s.dome(10.2, B.y1, k * 4.6, 0.8) }); s.director(19, B.y1 + 0.2, 0)
    // 앞 마스트: 가는 기둥 + 넓은 발판 + 삼차원 레이더
    const m = s.tier({ b: [[16, 1.6], [14.8, 2.4], [11.4, 2.4], [10.2, 1.6]], t: [[14, 1], [13.4, 1.4], [11.6, 1.4], [11, 1]], y: B.y1, h: 9.4, rail: 0, props: 0.4, clutter: 0 }); s.deck2(9.6, 15.8, 3.4, m.y1); s.deck2(10, 15.4, 2.7, m.y1 - 4.4); s.yards(12.4, m.y1, [[-2.2, 11], [0.8, 8.4]], B.y1)
    both((k) => { s.put(cyl(0.42, 0.42, 1, 16), M.white(), 14, m.y1 - 3.8, k * 2.1); s.put(cyl(0.36, 0.36, 0.8, 14), M.white(), 10.6, m.y1 + 0.5, k * 2.6) }); const r = new THREE.Group(); put(r, cyl(0.6, 0.7, 0.9, 18), M.white(), 0, 0.45, 0); put(r, box(0.7, 1.9, 3.6), M.white(), 0.2, 1.8, 0).rotation.z = 0.2; s.spin(r); s.add(r, 13.8, m.y1 + 0.1, 0); s.put(cyl(0.2, 0.36, 6, 12), s.P, 11, m.y1 + 3, 0); s.put(cyl(0.7, 0.7, 0.7, 18), M.white(), 11, m.y1 + 6.2, 0)
    // 가운데 낮은 갑판: 해성, 단정, 네모난 연돌
    const E = s.tier({ b: [[-6, 6.6], [-24, 6.6]], t: 0.3, h: 3 }); s.funnel({ x0: -19.6, x1: -8, w: 5.6, t: [0.7, 0.8], h: 6.2, y: E.y1, pipes: 3, cap: 0.7, ch: 0.14, louvre: [4, 1, { v: 0.62, w: 9, h: 2.8 }] }); both((k) => { s.add(ssmQuad(4.8), -3.2, A.y1, k * 1.7, k * 1.4); s.add(decoy(), -5, A.y1, k * 5.4) })
    // 뒤 블록: 격납고와 뒤 마스트(대공 레이더), 골키퍼
    const G = s.tier({ b: [[-24, hb(-24)], [-46, hb(-46)]], t: [[-25.2, hb(-24) - 1.2], [-45.6, hb(-46) - 1.2]], h: 6.2 }); const n = s.tier({ b: [[-25.6, 2.2], [-31, 2.2]], t: [[-27, 1.2], [-30, 1.2]], y: G.y1, h: 5.2, rail: 0, props: 0.4, clutter: 0 }); s.deck2(-31, -26, 2.4, n.y1); s.put(box(0.4, 3, 7.2), solid('#3b4144'), -28.4, n.y1 + 2.6, 0); s.put(cyl(0.4, 0.5, 1.4, 14), s.P, -28.4, n.y1 + 0.7, 0)
    s.director(-33.6, G.y1, 0, Math.PI); s.close(-41, 'heavy', 0, 0.4); both((k) => { s.dome(-37, G.y1, k * 4.6, 0.8); whip(s.g, -24.8, G.y1, k * 5.6, 9, 0.05) })
    s.gun(50, 'mk45'); s.outfit({ boats: [[-15.5, 7.4, 1], [-15.5, 7.4, -1]], rafts: [[4, 7.0, 4]], rails: [[-24, -6], [31, 41], [-74.5, -46.6]] }); s.hangar(-46, { doors: 2, w: 13.6, h: 5 })
    return s.done()
  },

  /** 남포급 기뢰부설함 */
  nampo(team) {
    const s = new Ship({ num: '570', col: { ...COL, hull: '#7d8688' }, hull: { L: 114, B: 17, Bwl: 16, T: 3.8, Dmid: 7, Dbow: 9.6, Dstern: 6.4, stemRake: 0.08, knuckleFlare: 0.8 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    const A = s.tier({ b: [[24, 5.4], [21, hb(21)], [-8, hb(-8)], [-32, hb(-32)]], t: [[22.4, 5], [19.8, hb(21) - 0.9], [-8, hb(-8) - 1], [-31.6, hb(-32) - 1]], h: 5.8 }), B = s.tier({ b: [[22, 4.8], [19.4, hb(21) - 1.1], [2, hb(2) - 1.2]], t: [[21.6, 4.7], [19, hb(21) - 1.3], [2.4, hb(2) - 1.4]], y: A.y1, h: 3, props: 0 }); s.windows(B, [0, 1, 2], { v: 0.6, h: 1.05, fill: 0.94 })
    const y = B.y1, a = s.tier({ b: [[14, 1.8], [12.6, 3], [7, 3], [5.4, 1.8]], t: [[12, 1.1], [11.2, 1.8], [8.2, 1.8], [7.4, 1.1]], y, h: 7.4, rail: 0, props: 0.5, clutter: 0 }); s.deck2(5.8, 13.4, 3, a.y1); s.deck2(6, 14, 3.4, a.y1 - 3.4); s.yards(9.6, a.y1, [[-1.6, 11], [1.2, 7]], y); both((k) => { s.put(cyl(0.42, 0.42, 1, 16), M.white(), 12.4, a.y1 - 2.8, k * 2.7); s.dome(4, y, k * 4.4, 0.85) }); const r = new THREE.Group(); put(r, cyl(0.6, 0.7, 0.9, 18), M.white(), 0, 0.45, 0); put(r, box(0.8, 1.8, 3), M.white(), 0.2, 1.7, 0).rotation.z = 0.2; s.spin(r); s.add(r, 11, a.y1 + 0.1, 0); s.put(cyl(0.2, 0.36, 6, 12), s.P, 7.6, a.y1 + 3, 0); s.put(cyl(0.05, 0.12, 4, 8), M.dark(), 7.6, a.y1 + 8, 0)
    s.funnel({ x0: -14, x1: -5, w: 4.4, t: [0.7, 0.8], h: 3.8, y: A.y1, pipes: 2, cap: 0.6, ch: 0.16, louvre: [3, 1, { v: 0.6, w: 6.6, h: 1.9 }] }); both((k) => { s.bay(A, 2, k, 0.24, 0.62, 8, 2.9); s.add(decoy(), -18, A.y1, k * 5); whip(s.g, -20, A.y1, k * 6, 9, 0.05) }); s.director(17, y, 0); s.dome(-24, A.y1, 0, 1.1)
    s.vls(-28.6, 1, 4, 1.2); s.gun(37, 'oto'); for (const z of [-5, 5]) for (const w of [0, 1]) s.put(box(1.6, 1.7, 2.4), solid('#1d2123'), -56.2, 2.2 + w * 2.1, z)
    s.outfit({ rafts: [[14, 6.7, 3]], rails: [[24, 34], [-56.4, -32.6]] }); s.hangar(-32, { doors: 1, w: 13, h: 5 })
    return s.done()
  },

  /** 천왕봉급 상륙함: 앞 화물창(덮개 레일·상륙정·크레인), 가운데 큰 거주구, 뒤 넓은 비행갑판 두 자리 */
  cheonwangbong(team) {
    const s = new Ship({ num: '686', col: { ...COL, grey: '#8f9896', hull: '#848e8d', deck: '#6c6e6b' }, hull: { L: 126.9, B: 19.4, Bwl: 18.2, T: 5.4, Dmid: 10, Dbow: 13, Dstern: 10, stemRake: 0.06, entryDeck: 0.24, knuckleFlare: 0.6 } }, team), hb = (x) => s.f.halfBreadth(x, s.D(x)) - 0.12
    // 화물창: 높은 현측 벽과 어두운 바닥, 안에 상륙정 두 척
    const y = s.D(24); both((k) => { for (let i = 0; i < 11; i += 1) { const x0 = 9 + i * 3, x1 = x0 + 3.02, z0 = hb(x0) - 0.35, z1 = hb(x1) - 0.35, a = Math.atan2(z1 - z0, x1 - x0) * -k, L = Math.hypot(x1 - x0, z1 - z0); const w = s.put(box(L, 2.2, 0.3), s.P, (x0 + x1) / 2, y + 1.1, k * (z0 + z1) / 2); w.rotation.y = a; const t = s.put(box(L, 0.16, 0.7), s.P, (x0 + x1) / 2, y + 2.26, k * ((z0 + z1) / 2 - 0.1)); t.rotation.y = a; s.put(box(0.2, 2.1, 0.5), s.P, x0, y + 1.05, k * (z0 - 0.35)) } })
    s.put(box(32, 0.12, 11.5), solid('#3c4043', { roughness: 0.95 }), 25.5, y + 0.14, 0); for (let i = 0; i < 4; i += 1) s.put(box(0.18, 0.14, 11.2), solid('#777d7f'), 12.6 + i * 8.4, y + 0.24, 0)
    for (const x of [19, 33.4]) { const g = new THREE.Group(); put(g, box(12.4, 1.4, 4.2), s.P, 0, 0.9, 0); both((k) => put(g, box(12.4, 1.2, 0.3), s.P, 0, 2.1, k * 1.95)); put(g, box(10.4, 0.1, 3.4), solid('#474c4f'), 0.4, 1.66, 0); put(g, box(0.25, 2, 3.6), s.P, 6.3, 2.1, 0); put(g, box(2.2, 2.1, 1.8), s.P, -4.6, 2.7, 0.8); put(g, box(0.08, 0.6, 1.5), M.window(), -3.46, 3.1, 0.8, false); s.add(g, x, y + 0.2, x < 25 ? 1.8 : -1.4) }
    const cr = knuckleCrane('#8f9896', { reach: 14, yaw: 0.02 }); s.add(cr, 10.4, y, -(hb(12) - 2.2))
    const A = s.tier({ b: [[7, 6.8], [5.2, hb(5)], [-20, hb(-20)]], t: [[6.2, 6.4], [4.6, hb(5) - 0.7], [-19.6, hb(-20) - 0.8]], h: 6.4, props: 1.1 }), B = s.tier({ b: [[5.6, 6.2], [4, hb(4) - 1], [-14, hb(-14) - 1.4]], t: [[5.2, 6.1], [3.7, hb(4) - 1.2], [-13.6, hb(-14) - 1.7]], y: A.y1, h: 3, props: 0 }); s.windows(B, [0, 1], { v: 0.62, h: 1.1, fill: 0.94 }); both((k) => { s.deck2(-0.4, 3, 1, A.y1 + 0.2, k * (hb(2) - 0.2)); s.louvre(A, 2, k, 7, 2, { u: 0.05, v: 0.42, w: 9, h: 2.6 }) })
    const m = s.tier({ b: [[0, 1.7], [-1.4, 2.6], [-6, 2.6], [-7.4, 1.7]], t: [[-2, 0.9], [-2.6, 1.4], [-5, 1.4], [-5.6, 0.9]], y: B.y1, h: 6.6, rail: 0, props: 0.5, clutter: 0 }); s.deck2(-7, -1, 2.5, m.y1); s.yards(-4, m.y1, [[-1.4, 9.6], [1, 6]], B.y1); s.spin(s.put(box(0.4, 0.7, 3.4), M.white(), -2.4, m.y1 + 1.4, 0)); s.put(cyl(0.3, 0.4, 1.2, 12), s.P, -2.4, m.y1 + 0.6, 0); s.put(cyl(0.18, 0.34, 6, 10), s.P, -5.2, m.y1 + 3, 0); both((k) => { s.dome(-10.6, B.y1, k * 4.6, 0.9); whip(s.g, -13, B.y1, k * 6, 8, 0.05) })
    both((k) => s.funnel({ x0: -19, x1: -13.4, w: 1.7, t: [0.5, 0.3], h: 5, y: A.y1, pipes: 2, z: k * 6, cap: 0.5, ch: 0.2 })); s.vls(-17, 1, 4, 1.1)
    s.outfit({ boats: [], rafts: [[2, 8.0, 5]], rails: [[-63, -20.4]] }); const g = twinGun(s.grey, 1); g.name = 'gun'; s.add(g, 46.4, s.D(46.4) + 0.1, 0); s.hangar(-20, { doors: 1, w: 12, h: 5.2, heli: 1 })
    return s.done()
  },
}
void [rod, whiteColors]
