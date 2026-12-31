// 외국 함정 3D: 오션 커맨드의 선체 곡면·부품 키트로 각 함급의 공개 사진에서 보이는 겉모습 특징만 단순화해 세운다.
// 좌표: 함수 +X, 위 +Y, 우현 +Z, 수선 y=0, 단위 m. 치수는 data.js spec의 공개 제원.
import * as THREE from 'three'
import { hullForm, deckMesh, deckEdge } from '../fleet-ops/hullForm.js'
import { M, paint, solid, put, box, cyl, lathe, block, fillet, chamferRect, offsetPoly, navalGun, vls, ciwsGun, ciwsHeavy, ramLauncher, ssmQuad, octArray, flatArray, satDome, eoTracker, whip, decoy, rhib, liferafts, helo, railing, railPoly, yardArm, whiteColors, deckMat } from '../fleet-ops/shipKit.js'
import { baseHull, paneRow, baseFillet, edgePoly, deckBlock, edgeNormal, mountOnWall, windowStrip, wallProps, bowFittings, deckRails, flightDeck, ensign } from '../fleet-ops/warship.js'
import { landingCraft, mastTop, wallTrim, knuckleCrane, vehicle } from '../fleet-ops/shipDetail.js'

const both = (fn) => { fn(1); fn(-1) }

/** 전투함 한 척. o.tiers: 갑판에서 위로 쌓는 상부 구조 단, o.mast: 마스트 종류 */
function combatant(o, team) {
  const { f, group, grey } = baseHull({
    stemRake: 0.06, forefoot: 0.13, knuckle: 0.64, knuckleFlare: 0.8, knuckleFwd: 0.2, entryWL: 0.5, entryDeck: 0.34, transomWL: 0.8, transomDeck: 0.9,
    dome: { len: o.hull.L * 0.1, h: o.hull.T * 0.75, w: o.hull.T * 0.72, protrude: 2.2, drop: 0.8 }, shaft: { z: o.hull.B * 0.21, dia: o.hull.T * 0.8, x: -o.hull.L * 0.39 },
    ...o.hull,
  }, team, o.num)
  const P = paint(grey), dark = '#7b858c', D = (x) => f.deckY(x)
  const top = { deck: null }
  bowFittings(group, f, grey, { bulwark: f.L * 0.1, breakwaterAt: 0.15 })
  for (const [x, s] of o.guns) { const g = navalGun(grey, s); g.position.set(x, D(x) + 0.1, 0); group.add(g) }
  let front = f.xBow
  const at = (x) => { let y = D(x); for (const t of tiers) if (x > t.x0 && x < t.x1) y = Math.max(y, t.y1); return y }
  const tiers = []
  for (const t of o.tiers) {
    const y0 = t.on !== undefined ? tiers[t.on].y1 : null
    let poly, base, h
    if (t.full) {
      poly = edgePoly(f, t.x0, t.x1, t.full, 3, D((t.x0 + t.x1) / 2)).map(([x, z]) => (x > t.x1 - 0.1 ? [x, z * (t.nose ?? 0.62)] : x > t.x1 - 3.2 ? [x, z * ((t.nose ?? 0.62) * 0.4 + 0.6)] : [x, z]))
      const y1 = D((t.x0 + t.x1) / 2) + t.h
      const d = deckBlock(f, poly, null, t.s, y1); put(group, d.geo, P); base = d.y0; h = y1 - d.y0
      wallTrim(group, poly, base, h, t.s, grey, { seed: tiers.length + 2 }); baseFillet(group, f, poly, t.s, grey, { r: 0.3 })
      for (let i = 0; i < poly.length; i += 1) if (i % 3 === 1) wallProps(group, poly, i, base, h, t.s, 2.6, dark, i)
      tiers.push({ x0: t.x0, x1: t.x1, y1, poly, h, base, s: t.s })
    } else {
      poly = chamferRect(t.x0, t.x1, t.w, t.cf ?? 1.4, t.ca ?? 0.8); base = y0 ?? D((t.x0 + t.x1) / 2); h = t.h
      const s = Array(8).fill(t.s); if (t.sf !== undefined) s[2] = t.sf
      put(group, block(poly, base - (y0 === null ? 0.5 : 0), h + (y0 === null ? 0.5 : 0), s), P); put(group, fillet(poly, base, s, 0.22), P, 0, 0, 0, false)
      if (t.w > 3) wallTrim(group, poly, base, h, t.s, grey, { seed: tiers.length + 5 })
      tiers.push({ x0: t.x0, x1: t.x1, y1: base + h, poly, h, base, s: t.s, sl: s })
    }
    const q = tiers.at(-1)
    front = Math.min(front, q.x1)
    // 함교 창 띠: 앞면과 비스듬한 면을 두른다
    if (t.win) for (let i = 0; i < poly.length; i += 1) { const e = edgeNormal(poly, i); if (e.mx < q.x1 - (t.winBack ?? 4.5) || (Math.abs(e.nx) < 0.2 && e.len > 12)) continue; const sl = Array.isArray(q.sl) ? q.sl[i] : t.s; if (e.len > 1.2) group.add(mountOnWall(windowStrip(e.len * 0.92, 1.05, { trim: false }), poly, i, q.base, q.h, sl, t.win, 0.04)) }
    // 고정형 위상배열 레이더
    if (t.spy) { const [size, v] = t.spy; for (const i of [1, 3, 5, 7]) if (t.full ? false : edgeNormal(poly, i).len > size * 0.8) group.add(mountOnWall(t.flat ? flatArray(size, size) : octArray(size, grey, { flush: true }), poly, i, q.base, q.h, t.s, v, t.flat ? 0.1 : 0.03)) }
    railPoly(group, offsetPoly(poly, t.s * h), q.y1, 1.0, [])
  }
  for (const [x, c, r, cell = 1] of o.vls) { const v = vls(c, r, cell); v.position.set(x, at(x) - 0.05, 0); group.add(v) }
  // 연돌
  for (const q of o.funnels) {
    const y = at(q.x), poly = chamferRect(q.x - q.l / 2, q.x + q.l / 2, q.w, q.w * 0.35, q.w * 0.35), zs = q.z ? [-q.z, q.z] : [0]
    for (const z of zs) {
      const pz = poly.map(([a, b]) => [a, b + z])
      put(group, block(pz, y - 0.2, q.h, q.s ?? 0.12), P); put(group, block(offsetPoly(pz, (q.s ?? 0.12) * q.h + 0.05), y + q.h - 0.25, 0.7, 0.1), solid('#2b2f33', { roughness: 0.8 }))
      for (const k of [-0.24, 0.24]) put(group, cyl(q.w * 0.22, q.w * 0.25, 1.0, 16), M.black(), q.x + k * q.l, y + q.h + 0.8, z)
      for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(q.l * 0.5, q.h * 0.35), M.grille()); g.position.set(q.x, y + q.h * 0.6, z + s * (q.w - (q.s ?? 0.12) * q.h * 0.6 + 0.04)); g.rotation.y = s > 0 ? 0 : Math.PI; g.rotation.x = -s * (q.s ?? 0.12); group.add(g) }
    }
  }
  for (const m of [o.mast].flat()) mast(group, m, at(m.x), P, grey)
  for (const [x, k, z = 0, up = 0] of o.close) { const c = k === 'ram' ? ramLauncher() : k === 'heavy' ? ciwsHeavy() : ciwsGun(); c.position.set(x, at(x) + up, z); if (up) put(group, cyl(1.5, 1.9, up, 18), P, x, at(x) + up / 2, z); if (x < 0) c.rotation.y = Math.PI; group.add(c) }
  for (const [x, z = 2, len = 5] of o.ssm ?? []) both((s) => { const q = ssmQuad(len); q.position.set(x, at(x), s * z); q.rotation.y = s * Math.PI / 2 * 0.86 + (s > 0 ? 0 : 0); group.add(q) })
  both((s) => {
    const x = o.boat ?? 0, hb = f.halfBreadth(x, D(x))
    const b = rhib(7); b.position.set(x, D(x) + 1.6, s * (hb - 1.5)); group.add(b)
    const l = liferafts(4); l.position.set(x - 9, at(x - 9), s * hb * 0.55); group.add(l)
    const d = decoy(); d.position.set(front - 8, at(front - 8), s * hb * 0.5); group.add(d)
    for (const [sx, r] of o.domes ?? []) { const q = satDome(r); q.position.set(sx, at(sx), s * hb * 0.42); group.add(q) }
    whip(group, front - 6, at(front - 6), s * hb * 0.5, 8, s * 0.08)
  })
  // 격납고 문과 비행갑판
  const hx = o.hangar, dw = f.halfBreadth(hx, D(hx)) * 1.3
  for (const z of o.doors === 2 ? [-dw / 4 - 0.4, dw / 4 + 0.4] : [0]) { const door = new THREE.Mesh(new THREE.PlaneGeometry(o.doors === 2 ? dw / 2 : dw * 0.75, 4.8), M.shutter('#a3abb1')); door.position.set(hx - 0.14, D(hx) + 2.5, z); door.rotation.y = -Math.PI / 2; group.add(door) }
  flightDeck(group, f, f.xAft + (o.aftDeck ?? 0.5), hx - 0.2)
  const h = helo(); h.position.set((f.xAft + (o.aftDeck ?? 0.5) + hx) / 2, D((f.xAft + hx) / 2) + 0.2, 0); group.add(h)
  deckRails(group, f, [[front + 1, f.xBow - f.L * 0.1], [f.xAft + 0.4, hx - 0.4]])
  ensign(group, f)
  group.userData = { length: f.L, beam: f.B, rotor: h.getObjectByName('rotor'), spin: group.getObjectByName('spin') }
  return group
}

function mast(group, m, y, P, grey) {
  const g = new THREE.Group(); g.position.set(m.x, y, 0)
  const spin = (o) => { if (!group.getObjectByName('spin')) o.name = 'spin'; return o }
  if (m.k === 'tripod') {
    // 뒤로 크게 누운 삼각 마스트(버크급 계열)
    const lean = m.lean ?? 0.36, H = m.h
    const leg = (x0, z0, x1, z1, r) => { const a = new THREE.Vector3(x0, 0, z0), b = new THREE.Vector3(x1, H, z1), d = b.clone().sub(a); const q = put(g, cyl(r * 0.6, r, d.length(), 14), P); q.position.copy(a.add(b).multiplyScalar(0.5)); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) }
    leg(1.5, 0, 1.5 - lean * H, 0, 0.75); both((s) => leg(-4.2, s * 2.6, 0.6 - lean * H, s * 0.4, 0.42))
    for (const [k, w] of [[0.36, 5.4], [0.6, 7.4], [0.82, 5]]) { put(g, box(2.4, 0.2, w), P, 1.2 - lean * H * k, H * k, 0); both((s) => put(g, cyl(0.35, 0.35, 0.8, 12), M.radome(), 1.4 - lean * H * k, H * k + 0.5, s * w * 0.42)); put(g, box(1.4, 0.9, 1.2), M.white(), 1.8 - lean * H * k, H * k + 0.55, 0) }
    yardArm(g, H * 0.74, 9, M.dark(), M.white()); g.children.at(-1).position.x -= lean * H * 0.72
    spin(put(g, box(0.5, 0.7, 3.8), M.white(), 2.6 - lean * H * 0.36, H * 0.36 + 1.4, 0)); put(g, cyl(0.07, 0.12, 5, 6), M.dark(), 1.3 - lean * H, H + 2.4, 0); put(g, cyl(0.75, 0.75, 0.7, 20), M.radome(), 1.3 - lean * H, H + 0.3, 0)
  } else {
    // 닫힌 피라미드 / 통합 마스트. 단마다 [반길이, 반폭, 높이, 레이더 크기]
    let y0 = 0
    for (const [hx, hz, h, r, kind = 'flat', s = 0.13] of m.tiers) {
      const poly = chamferRect(-hx, hx, hz, Math.min(hx, hz) * (m.ch ?? 0.45), Math.min(hx, hz) * (m.ch ?? 0.45)); put(g, block(poly, y0, h, s), P); put(g, fillet(poly, y0, s, 0.2), P, 0, 0, 0, false)
      if (r) for (const i of m.diag === false ? [0, 2, 4, 6] : [1, 3, 5, 7]) g.add(mountOnWall(kind === 'oct' ? octArray(r, grey, { flush: true }) : flatArray(r, r * 1.05), poly, i, y0, h, s, 0.52, 0.08))
      y0 += h
      const t = offsetPoly(poly, s * h); put(g, block(offsetPoly(t, -0.35), y0 - 0.1, 0.22, 0), M.dark()); railPoly(g, offsetPoly(t, -0.25), y0 + 0.1, 0.8, [])
    }
    if (m.ball) { const b = put(g, whiteColors(new THREE.SphereGeometry(m.ball, 32, 20)), M.radome(), 0, y0 + m.ball * 0.8, 0); b.castShadow = true; y0 += m.ball * 1.8 }
    if (m.bar) { put(g, cyl(0.4, 0.55, 1.2, 14), P, 0, y0 + 0.6, 0); spin(put(g, box(0.9, 1.9, m.bar), M.white(), 0, y0 + 2.1, 0)); y0 += 3.2 } else spin(put(g, box(0.4, 0.6, 3.2), M.white(), m.tiers[0][0] * 0.7, m.tiers[0][2] + 1.0, 0))
    yardArm(g, y0 - 0.4, m.yard ?? 7, M.dark(), M.white()); put(g, cyl(0.07, 0.13, m.pole ?? 5, 6), M.dark(), -0.3, y0 + (m.pole ?? 5) / 2, 0); mastTop(g, -0.3, y0 + (m.pole ?? 5) * 0.7, { span: 1.8 })
    both((s) => { const e = eoTracker(); e.position.set(m.tiers[0][0] * 0.9, m.tiers[0][2] + 0.1, s * m.tiers[0][1] * 0.8); g.add(e) })
  }
  group.add(g)
}

const COMBAT = {
  // 알레이버크급 플라이트 IIA: 낮고 넓은 함교 네 모서리에 팔각 레이더, 뒤로 누운 마스트, 굵은 연돌 두 쌍
  burke: { num: '128', hull: { L: 155.3, B: 20.1, Bwl: 18.6, T: 6.3, Dmid: 7.4, Dbow: 11.4, Dstern: 6.6, stemRake: 0.075 }, guns: [[46, 1]], vls: [[35, 4, 8], [-30, 8, 8]],
    tiers: [{ x0: -52, x1: 27, full: 1.6, h: 3.2, s: 0.1 }, { x0: 3, x1: 26, w: 7.6, h: 8.6, s: 0.16, cf: 5, ca: 4.4, on: 0, spy: [3.9, 0.42] }, { x0: 8, x1: 24.5, w: 6.2, h: 2.9, s: 0.05, cf: 3.6, ca: 1, on: 1, win: 0.55 }, { x0: -51, x1: -37, w: 7.6, h: 3.4, s: 0.06, on: 0, cf: 0.6 }],
    funnels: [{ x: -4, l: 10, w: 3.6, h: 9.5, s: 0.12 }, { x: -22, l: 10, w: 3.6, h: 8, s: 0.12 }], mast: { k: 'tripod', x: 12, h: 17 }, close: [[-40, 'gun']], domes: [[4, 0.9]], boat: -6, hangar: -52, doors: 2 },
  // 055형: 매끈한 대형 선체, 4면 레이더를 품은 통합 마스트, 앞 64셀·뒤 48셀
  t055: { num: '101', hull: { L: 180, B: 20, Bwl: 18.6, T: 6.6, Dmid: 8.4, Dbow: 12, Dstern: 7.4, stemRake: 0.06 }, guns: [[59, 1.05]], vls: [[45, 8, 8], [-37, 6, 8]],
    tiers: [{ x0: -57, x1: 35, full: 0.7, h: 3.6, s: 0.13 }, { x0: 6, x1: 33, w: 8, h: 7.6, s: 0.15, cf: 5.2, ca: 4, on: 0, spy: [4.2, 0.46], flat: true }, { x0: 11, x1: 31.5, w: 6.7, h: 2.8, s: 0.05, cf: 4, ca: 1, on: 1, win: 0.55 }, { x0: -56, x1: -43, w: 8, h: 4, s: 0.1, on: 0 }],
    funnels: [{ x: -8, l: 17, w: 5, h: 8.4, s: 0.2 }], mast: { k: 'int', x: 17, tiers: [[4.6, 4.4, 7, 2], [3, 2.9, 4.6, 1.3], [1.7, 1.6, 3]], pole: 6 }, close: [[33, 'heavy', 0], [-47, 'ram']], domes: [[0, 1.2]], boat: -20, hangar: -57, doors: 2 },
  // 마야급: 버크급을 닮은 큰 함교, 곧은 격자형 마스트, 높은 격납고
  maya: { num: '179', hull: { L: 170, B: 21, Bwl: 19.4, T: 6.4, Dmid: 7.8, Dbow: 11.6, Dstern: 7, stemRake: 0.07 }, guns: [[53, 1]], vls: [[41, 8, 8], [-39, 4, 8]],
    tiers: [{ x0: -56, x1: 31, full: 1.4, h: 3.4, s: 0.1 }, { x0: 4, x1: 30, w: 8.2, h: 10.8, s: 0.15, cf: 5.4, ca: 4.8, on: 0, spy: [4, 0.42] }, { x0: 9, x1: 28, w: 6.8, h: 3, s: 0.05, cf: 3.8, ca: 1, on: 1, win: 0.55 }, { x0: -55, x1: -44, w: 7.8, h: 4.4, s: 0.08, on: 0 }],
    funnels: [{ x: -4, l: 11, w: 4, h: 10, s: 0.13 }, { x: -24, l: 10, w: 4, h: 8, s: 0.13 }], mast: { k: 'int', x: 13, tiers: [[2.6, 2.4, 9, 0], [1.6, 1.5, 7, 0]], pole: 7, yard: 11 }, close: [[27.5, 'gun', 0, 0], [-49, 'gun']], ssm: [[-14, 1.6]], domes: [[2, 1]], boat: -8, hangar: -56, doors: 1 },
  // 고르시코프급: 앞에 130mm 포, 네 면 레이더의 육중한 피라미드 마스트
  gorshkov: { num: '454', hull: { L: 135, B: 16, Bwl: 14.6, T: 4.8, Dmid: 6.8, Dbow: 10.4, Dstern: 5.6, stemRake: 0.075 }, guns: [[45, 0.95]], vls: [[35.5, 4, 8], [28.5, 4, 4, 1.35]],
    tiers: [{ x0: -43, x1: 22, full: 0.7, h: 4.4, s: 0.13 }, { x0: 3, x1: 21, w: 6.2, h: 5.6, s: 0.14, cf: 3, ca: 1.6, on: 0, win: 0.72 }, { x0: -42, x1: -28, w: 6, h: 2.6, s: 0.1, on: 0 }],
    funnels: [{ x: -13, l: 10, w: 3.4, h: 6.4, s: 0.16 }], mast: [{ k: 'int', x: 10.5, tiers: [[4.2, 4, 6.6, 2.9], [2.5, 2.4, 4, 1.2]], bar: 5, pole: 5 }, { k: 'int', x: -24, tiers: [[1.8, 1.7, 5, 0]], bar: 6, pole: 2 }], close: [[-34, 'heavy', 3.4], [-34, 'heavy', -3.4]], boat: -8, hangar: -43 },
  // 아키텐급(FREMM): 뾰족한 외탑 마스트 위 회전 레이더, 뒤쪽 낮은 굴뚝
  fremm: { num: '650', hull: { L: 142, B: 20, Bwl: 17.4, T: 5, Dmid: 8, Dbow: 11, Dstern: 6.4, stemRake: 0.07, knuckle: 0.55 }, guns: [[46, 0.72]], vls: [[35, 4, 8]],
    tiers: [{ x0: -45, x1: 27, full: 0.5, h: 4.4, s: 0.15 }, { x0: 6, x1: 26, w: 7.2, h: 4.8, s: 0.15, cf: 3.4, ca: 2, on: 0, win: 0.68 }, { x0: -44, x1: -30, w: 7, h: 1.8, s: 0.14, on: 0 }],
    funnels: [{ x: -12, l: 9, w: 3.4, h: 5.4, s: 0.18 }], mast: [{ k: 'int', x: 13, tiers: [[3.4, 3.2, 8, 0], [2.3, 2.2, 5, 0]], ch: 0.3, bar: 4.4, pole: 6 }, { k: 'int', x: -20, tiers: [[1.8, 1.7, 6, 0]], pole: 5 }], close: [], ssm: [[-4, 2.2, 5.4]], domes: [[2, 1]], boat: -22, hangar: -45, doors: 2 },
  // F125: 앞뒤로 갈라진 큰 피라미드 마스트 두 개
  f125: { num: '222', hull: { L: 149.5, B: 18.8, Bwl: 17, T: 5, Dmid: 8.2, Dbow: 11.4, Dstern: 6.6, stemRake: 0.06 }, guns: [[51, 1]], vls: [],
    tiers: [{ x0: -48, x1: 38, full: 0.5, h: 4.8, s: 0.14 }, { x0: 12, x1: 36, w: 6.8, h: 5, s: 0.15, cf: 3, ca: 1.8, on: 0, win: 0.7 }, { x0: -38, x1: -16, w: 6.2, h: 3.4, s: 0.14, on: 0 }],
    funnels: [{ x: -8, l: 7, w: 2.6, h: 4.6, s: 0.15 }], mast: [{ k: 'int', x: 21, tiers: [[4.6, 4.2, 8.4, 2.4], [2.2, 2, 4, 0]], pole: 6 }, { k: 'int', x: -27, tiers: [[4.2, 3.8, 6.4, 2.4], [2, 1.8, 3, 0]], pole: 5 }], close: [[33.5, 'ram', 0], [-42, 'ram']], ssm: [[3, 2]], domes: [[-14, 1]], boat: 2, hangar: -48, doors: 2 },
  // 사르 6: 짧은 선체 가운데 네 면 대형 레이더가 박힌 마스트
  saar6: { num: '101', hull: { L: 90, B: 13, Bwl: 12, T: 3.6, Dmid: 5.8, Dbow: 8.6, Dstern: 5, stemRake: 0.07 }, guns: [[30, 0.62]], vls: [[23, 4, 4], [-13, 4, 5]],
    tiers: [{ x0: -26, x1: 17, full: 0.4, h: 4, s: 0.14 }, { x0: -2, x1: 16, w: 4.8, h: 3.8, s: 0.15, cf: 2.4, ca: 1.6, on: 0, win: 0.66 }],
    funnels: [{ x: -7, l: 4, w: 2, h: 3.6, s: 0.15 }], mast: { k: 'int', x: 6, tiers: [[3.8, 3.6, 6.8, 3], [1.8, 1.7, 3, 0]], pole: 5 }, close: [[-22, 'ram']], ssm: [[-18, 1.6, 4.4]], boat: -4, hangar: -26 },
}

/** 평갑판 상륙함(헬기 항모형): 우현 함교탑, 비행갑판 표식, 함미 도크 문 */
function flatTop(o, team) {
  const { L, B, Bwl, T, D } = o.hull
  const { f, group, grey } = baseHull({ L, B: Bwl + 1.2, Bwl, T, Dmid: D - 1.4, Dbow: D - 1.4, Dstern: D - 1.4, stemRake: 0.055, forefoot: 0.1, knuckle: 0.6, knuckleFlare: 0.9, knuckleFwd: 0.4, entryWL: 0.42, entryDeck: 0.24, transomWL: 0.9, transomDeck: 0.98, dome: { len: L * 0.07, h: T * 0.6, w: T * 0.5, protrude: 2, drop: 0.6 }, shaft: { z: B * 0.2, dia: T * 0.7, x: -L * 0.42 } }, team, o.num)
  const P = paint(grey)
  const b = B / 2, nb = o.nose ?? 0.62, sh = o.shape ?? 0
  // 비행갑판 외곽: 앞은 좁아지고 왼쪽(좌현)이 살짝 넓다
  const deck = [[-L / 2, b * 0.98], [L * 0.2, b], [L * 0.36, b * (nb + 0.28)], [L * 0.492, b * nb], [L * 0.492, -b * nb], [L * 0.36, -b * (nb + 0.28)], [L * 0.2, -b], [-L / 2, -b * 0.98]]
  void sh
  const S = new THREE.Shape(deck.map(([x, z]) => new THREE.Vector2(x, -z)))
  const slab = new THREE.ExtrudeGeometry(S, { depth: 1.3, bevelEnabled: false }); slab.rotateX(-Math.PI / 2); put(group, slab, P, 0, D - 1.3, 0)
  // 갑판 아래 현측(선체와 비행갑판 사이): 살짝 안으로 들어간 띠 + 어두운 개구부
  const inner = deck.map(([x, z]) => [Math.min(x * 0.995, L * 0.47), z * 0.9])
  put(group, block(inner, D - 4.2, 3, -0.1), P)
  const tex = deckTexture(o, L, B), top = new THREE.ShapeGeometry(S); top.rotateX(-Math.PI / 2)
  const uv = top.attributes.uv, ps = top.attributes.position; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ps.getX(i) / L + 0.5, 0.5 - ps.getZ(i) / B)
  const tm = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, metalness: 0.02 })); tm.position.y = D + 0.03; tm.receiveShadow = true; group.add(tm)
  for (const s of [-1, 1]) {
    const y = D - 6.6
    for (let i = 0; i < o.ports; i += 1) { const w = 7, x = -L * 0.38 + i / Math.max(1, o.ports - 1) * L * 0.62, z = f.halfBreadth(x, y); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.8), M.black()); m.position.set(x, y, s * (z + 0.06)); m.rotation.y = s > 0 ? 0 : Math.PI; group.add(m); put(group, box(w + 0.4, 0.2, 0.5), P, x, y - 1.5, s * (z + 0.1)) }
    const net = put(group, box(L * 0.62, 0.08, 1.6), solid('#3b4146', { roughness: 0.8 }), -L * 0.12, D - 0.5, s * (b + 0.75), false); net.rotation.x = s * -0.22
  }
  // 엘리베이터 자리(현측 돌출)와 함미 도크 문
  for (const [x, s, w] of o.lifts) { put(group, box(w, 0.9, 5), P, x, D - 0.46, s * (b + 2.3)); put(group, box(w - 1, 0.1, 4.6), solid('#474c50', { roughness: 0.9 }), x, D + 0.03, s * (b + 2.3)) }
  if (o.dock) { put(group, box(0.5, D - 5.5, o.dock), solid('#5c656b'), -L / 2 - 0.1, (D - 5.5) / 2 + 0.6, 0); for (let i = 0; i < 5; i += 1) put(group, box(0.7, 0.18, o.dock * 0.96), solid('#454c51'), -L / 2 - 0.15, 1.6 + i * (D - 7) / 5, 0) }
  // 함교탑
  const I = o.island, z0 = b - I.w - 0.6
  const shift = (poly, z) => poly.map(([x, y]) => [x, y + z])
  const p1 = shift(chamferRect(I.x0, I.x1, I.w, 1.2, 1.2), z0); put(group, block(p1, D, I.h, 0.05), P); wallTrim(group, p1, D, I.h, 0.05, grey, { seed: 7 })
  const p2 = shift(chamferRect(I.b0, I.x1 - 0.6, I.w + 0.3, 1.6, 0.8), z0); put(group, block(p2, D + I.h, 3.2, -0.05), P)
  for (const i of [0, 1, 2, 3, 4]) { const e = edgeNormal(p2, i); group.add(mountOnWall(windowStrip(e.len * 0.92, 1.05, { trim: false }), p2, i, D + I.h, 3.2, -0.05, 0.6, 0.05)) }
  for (let k = 1; k < Math.floor(I.h / 2.8); k += 1) for (const i of [0, 4]) { const e = edgeNormal(p1, i); if (k % 2) group.add(mountOnWall(paneRow(e.len * 0.7, Math.round(e.len / 4), 0.5, 0.6), p1, i, D, I.h, 0.05, k * 2.8 / I.h, 0.02)) }
  railPoly(group, p1, D + I.h, 1, []); railPoly(group, p2, D + I.h + 3.2, 1, [])
  for (const [x, l, h] of I.funnels) { const q = shift(chamferRect(x - l / 2, x + l / 2, I.w * 0.7, 1, 1), z0); put(group, block(q, D + I.h, h, 0.09), P); put(group, block(offsetPoly(q, 0.09 * h), D + I.h + h, 0.8, 0.05), solid('#2b2f33')); for (const k of [-0.25, 0.25]) put(group, cyl(0.6, 0.7, 1.4, 14), M.black(), x + k * l, D + I.h + h + 1.1, z0) }
  const sub = new THREE.Group(); sub.position.z = z0; group.add(sub)
  for (const m of I.masts) mast(sub, m, D + I.h + (m.x > I.b0 ? 3.2 : 0), P, grey)
  for (const [x, z, k] of o.close) { const c = k === 'ram' ? ramLauncher() : ciwsGun(); const sp = Math.abs(z) > b - 1; if (sp) put(group, cyl(2.4, 1.6, 2.4, 16), P, x, D - 1.7, z); c.position.set(x, sp ? D - 0.5 : D + (Math.abs(z - z0) < 1 ? I.h : 0), z); if (x < 0) c.rotation.y = Math.PI; group.add(c) }
  if (o.vls) { const v = vls(o.vls[1], o.vls[2]); v.position.set(o.vls[0], D - 0.1, 0); group.add(v) }
  // 갑판 위 헬기
  let rotor = null
  for (const [x, z] of o.helos) { const h = helo(); h.position.set(x, D + 0.1, z); h.rotation.y = 0; group.add(h); rotor ??= h.getObjectByName('rotor') }
  const pts = (s) => deck.filter(([, z]) => z * s > 0).map(([x, z]) => new THREE.Vector3(x, D - 1.3, z + s * 1.4))
  void pts
  whip(group, -L / 2 + 1, D, 0, 5, 0.12)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin'), deckY: D }
  return group
}
function deckTexture(o, L, B) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 320
  const g = c.getContext('2d'), kx = c.width / L, ky = c.height / B
  g.fillStyle = o.deckCol ?? '#4a5054'; g.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 1500; i += 1) { const v = Math.random(); g.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 20 + Math.random() * 90, 2 + Math.random() * 7) }
  for (let x = 0; x < c.width; x += 62) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(x, 0, 1.4, c.height) }
  const X = (x) => (x + L / 2) * kx, Z = (z) => (z + B / 2) * ky
  g.strokeStyle = '#e8e8e0'; g.lineWidth = 3; g.setLineDash([26, 16]); const zl = -B * 0.12; g.beginPath(); g.moveTo(X(-L * 0.48), Z(zl)); g.lineTo(X(L * 0.46), Z(zl)); g.stroke(); g.setLineDash([])
  g.beginPath(); g.moveTo(X(-L * 0.48), Z(B * 0.2)); g.lineTo(X(L * 0.44), Z(B * 0.2)); g.stroke()
  o.spots.forEach((x, i) => { g.strokeStyle = '#ece9dc'; g.lineWidth = 3.4; g.beginPath(); g.ellipse(X(x), Z(zl), 4.6 * kx, 4.6 * ky, 0, 0, 7); g.stroke(); g.fillStyle = '#f1efe4'; g.save(); g.translate(X(x), Z(zl)); g.rotate(Math.PI / 2); g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(o.spots.length - i), 0, 0); g.restore() })
  g.save(); g.translate(X(L * 0.42), Z(zl)); g.rotate(-Math.PI / 2); g.fillStyle = '#f1efe4'; g.font = 'bold 62px "Arial Narrow",Arial'; g.textAlign = 'center'; g.fillText(o.num, 0, 0); g.restore()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
const FLAT = {
  dokdo: { num: '6111', hull: { L: 199, B: 31, Bwl: 29, T: 6.8, D: 17 }, ports: 6, dock: 16, lifts: [[-34, 1, 11]], spots: [-78, -48, -18, 14, 46], helos: [[-48, -3.7], [14, -3.7]], close: [[84, 6, 'gun'], [-2, 11.6, 'ram']], island: { x0: -30, x1: 26, b0: 6, w: 3.4, h: 9.5, funnels: [[-20, 9, 5], [-2, 7, 5]], masts: [{ k: 'int', x: 12, tiers: [[2.4, 2.2, 7, 0], [1.5, 1.4, 4, 0]], bar: 5, pole: 5 }, { k: 'int', x: -10, tiers: [[1.6, 1.5, 6, 0]], bar: 6, pole: 4 }] } },
  wasp: { num: '1', deckCol: '#454a4d', hull: { L: 257, B: 31.8, Bwl: 32, T: 8.1, D: 20 }, nose: 0.78, ports: 7, dock: 17, lifts: [[-10, -1, 14], [-70, 1, 14]], spots: [-108, -78, -48, -18, 12, 42, 72, 100], helos: [[-78, -3.8], [-18, -3.8], [42, -3.8]], close: [[118, 8, 'ram'], [-124, 0, 'ram'], [-120, 15.4, 'gun']], island: { x0: -40, x1: 32, b0: 12, w: 4.2, h: 12, funnels: [[-26, 10, 5.5], [4, 9, 5.5]], masts: [{ k: 'int', x: 20, tiers: [[2, 1.9, 9, 0]], bar: 6, pole: 7, yard: 11 }, { k: 'int', x: -12, tiers: [[1.8, 1.7, 9, 0]], bar: 5, pole: 6 }] } },
  mistral: { num: 'L9013', hull: { L: 199, B: 32, Bwl: 30, T: 6.3, D: 19.5 }, nose: 0.7, ports: 5, dock: 15.4, lifts: [[-92, 1, 9]], spots: [-80, -50, -20, 10, 42, 74], helos: [[-50, -3.8], [42, -3.8]], close: [], island: { x0: -30, x1: 30, b0: 12, w: 4.6, h: 9, funnels: [[-20, 8, 6]], masts: [{ k: 'int', x: 18, tiers: [[2.4, 2.3, 7, 0], [1.4, 1.3, 4, 0]], bar: 4.4, pole: 6 }, { k: 'int', x: -4, tiers: [[1.5, 1.4, 7, 0]], pole: 6 }] } },
  type075: { num: '31', hull: { L: 232, B: 36.8, Bwl: 32, T: 7.9, D: 20 }, nose: 0.74, ports: 7, dock: 17, lifts: [[-112, -1, 9], [-14, 1, 12]], spots: [-94, -62, -30, 2, 34, 66, 94], helos: [[-62, -4.4], [34, -4.4]], close: [[106, 11, 'gun'], [-110, 10, 'gun'], [108, -11, 'ram'], [-32, 13.8, 'ram']], island: { x0: -40, x1: 28, b0: 10, w: 4.2, h: 11, funnels: [[-24, 9, 5.5], [0, 8, 5.5]], masts: [{ k: 'int', x: 18, tiers: [[3, 2.8, 7, 2.2], [1.8, 1.7, 4, 0]], bar: 4, pole: 6 }, { k: 'int', x: -12, tiers: [[1.8, 1.7, 7, 0]], bar: 6, pole: 4 }] } },
  osumi: { num: '4001', hull: { L: 178, B: 25.8, Bwl: 25, T: 6, D: 15.5 }, nose: 0.7, ports: 4, dock: 15, lifts: [], spots: [-74, -44], helos: [[-62, -3]], close: [[82, 0, 'gun'], [-20, 8.6, 'gun']], island: { x0: -24, x1: 26, b0: 6, w: 3.8, h: 11, funnels: [[-14, 9, 5]], masts: [{ k: 'int', x: 12, tiers: [[2, 1.9, 8, 0]], bar: 4.6, pole: 6, yard: 9 }] } },
}

/** 전차상륙함(이반 그렌급): 앞 갑판과 뱃머리 문, 뒤쪽 두 덩이 함교 */
function gren(team) {
  const o = { num: '135', hull: { L: 135, B: 16.5, Bwl: 15.6, T: 3.8, Dmid: 8.6, Dbow: 11.4, Dstern: 7.6, stemRake: 0.05, entryWL: 0.34, entryDeck: 0.24, dome: null }, guns: [], vls: [], tiers: [{ x0: -44, x1: -2, full: 0.5, h: 4.6, s: 0.08 }, { x0: -22, x1: -3, w: 6.6, h: 5.6, s: 0.08, cf: 1.4, on: 0, win: 0.75 }, { x0: -43, x1: -28, w: 6.2, h: 3, s: 0.08, on: 0 }], funnels: [{ x: -25, l: 5, w: 2.4, h: 6, s: 0.12 }], mast: [{ k: 'int', x: -11, tiers: [[2.4, 2.2, 6, 0], [1.4, 1.3, 4, 0]], bar: 4, pole: 6 }], close: [[-37, 'heavy', 3.6], [-37, 'heavy', -3.6], [-0.5, 'heavy', 0, 2]], boat: -14, hangar: -44 }
  const g = combatant(o, team), D = 8.7
  const c = knuckleCrane('#8c959b', { reach: 11, yaw: 0.4 }); c.position.set(12, D, 4.6); g.add(c)
  put(g, box(18, 0.5, 9), solid('#565d62', { roughness: 0.9 }), 26, D + 0.35, 0); for (let i = 0; i < 4; i += 1) put(g, box(0.2, 0.1, 8.6), M.dark(), 19.5 + i * 4.4, D + 0.65, 0)
  return g
}

/** 공기부양 상륙정(LCAC): 검은 고무 치마, 앞뒤 경사문, 뒤쪽 추진 프로펠러 두 개. 바닥 y=0 */
export function lcac(team = 'blue') {
  const g = new THREE.Group(), grey = team === 'red' ? '#73787c' : '#8c959b', P = paint(grey)
  const L = 26.8, W = 14
  put(g, block(chamferRect(-L / 2, L / 2, W / 2, 3, 2), 0, 1.7, -0.02), solid('#1d1f21', { roughness: 0.95 })); put(g, block(chamferRect(-L / 2 - 0.3, L / 2 + 0.3, W / 2 + 0.3, 3, 2), 0.7, 0.55, 0), solid('#26292b', { roughness: 0.95 }))
  put(g, block(chamferRect(-L / 2 + 0.6, L / 2 - 0.6, W / 2 - 0.5, 2.6, 1.6), 1.7, 0.6, 0.1), P); put(g, box(L - 4, 0.12, 8.2), solid('#4d5458', { roughness: 0.9 }), 0, 2.33, 0)
  both((s) => {
    put(g, block(chamferRect(-9, 8, 1.35, 1, 0.6).map(([x, z]) => [x, z + s * 5.4]), 2.2, 2.1, 0.08), P)
    put(g, block(chamferRect(5, 8, 1.2, 0.8, 0.4).map(([x, z]) => [x, z + s * 5.4]), 4.3, 1.5, 0.08), P); for (const a of [-0.6, 0.6]) put(g, box(0.05, 0.8, 0.9), M.window(), 7.86, 5.1, s * 5.4 + a, false)
    const d = put(g, new THREE.TorusGeometry(1.9, 0.28, 12, 32), P, -10.6, 4.4, s * 4.6); d.rotation.y = Math.PI / 2; put(g, cyl(0.45, 0.35, 2, 14), M.dark(), -10.4, 4.4, s * 4.6).rotation.z = Math.PI / 2; put(g, box(0.3, 2.6, 0.5), P, -10.6, 2.9, s * 4.6)
    for (const k of [-0.7, 0.7]) put(g, box(1.2, 3.2, 0.12), P, -12, 4.3, s * 4.6 + k)
    const fan = new THREE.Group(); fan.name = 'fan'; for (let i = 0; i < 4; i += 1) { const b = put(fan, box(0.08, 1.7, 0.3), M.black(), 0, 0, 0); b.geometry = b.geometry.clone().translate(0, 0.9, 0); b.rotation.x = i * Math.PI / 2 } fan.position.set(-10.5, 4.4, s * 4.6); g.add(fan)
  })
  put(g, box(0.3, 1.6, 8), P, L / 2 - 1.6, 3, 0).rotation.z = 0.5; put(g, box(0.3, 1.2, 6), P, -L / 2 + 1, 2.9, 0).rotation.z = -0.5
  g.userData = { length: L, beam: W }
  return g
}

export function buildNavy(id, team) { return COMBAT[id] ? combatant(COMBAT[id], team) : FLAT[id] ? flatTop(FLAT[id], team) : id === 'gren' ? gren(team) : null }
export const NAVY_IDS = [...Object.keys(COMBAT), ...Object.keys(FLAT), 'gren']
void [hullForm, deckMesh, deckEdge, lathe, landingCraft, vehicle, railing, deckMat]
