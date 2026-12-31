// 3D 조종석. 눈이 원점이고 앞이 +x, 위가 +y, 오른쪽이 +z(m). 여객기(요크·사이드스틱)와 전투기, 헬리콥터.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { drawPFD, drawND, drawEng } from './instruments.js'

const V = (...a) => new THREE.Vector3(...a)

function grid() { // 스위치판 그림
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'), e = document.createElement('canvas'); e.width = e.height = 512; const q = e.getContext('2d')
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512); q.fillStyle = '#000'; q.fillRect(0, 0, 512, 512)
  let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  for (let j = 0; j < 6; j += 1) for (let i = 0; i < 4; i += 1) {
    const x = i * 128 + 5, y = j * 85 + 5; g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.strokeRect(x, y, 118, 75); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y, 118, 75)
    for (const [a, b] of [[8, 8], [110, 8], [8, 67], [110, 67]]) { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(x + a, y + b, 2.4, 0, 7); g.fill() }
    const k = r()
    for (let m = 0; m < 4; m += 1) for (let n = 0; n < 2; n += 1) {
      const X = x + 19 + m * 27, Y = y + 23 + n * 31
      if (k < 0.45) { g.fillStyle = '#16181a'; g.fillRect(X - 9, Y - 8, 18, 15); if (r() < 0.35) { const col = r() < 0.7 ? '#5dc7ff' : r() < 0.6 ? '#58e07a' : '#ffb638'; q.fillStyle = col; q.fillRect(X - 6, Y - 5, 12, 3) } } else if (k < 0.8) { g.fillStyle = '#26282a'; g.beginPath(); g.arc(X, Y, 9, 0, 7); g.fill(); g.strokeStyle = '#ddd'; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (r() - 0.5) * 12, Y - 8); g.stroke() } else { g.fillStyle = '#b9bcbf'; g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fill(); g.fillStyle = '#7d8084'; g.fillRect(X - 1.6, Y - 9, 3.2, 9) }
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(X - 7, Y + 11, 14, 1.6); q.fillStyle = 'rgba(255,240,210,.5)'; q.fillRect(X - 7, Y + 11, 14, 1.6)
    }
  }
  const t = new THREE.CanvasTexture(c), u = new THREE.CanvasTexture(e); for (const k of [t, u]) { k.wrapS = k.wrapT = THREE.RepeatWrapping; k.colorSpace = THREE.SRGBColorSpace; k.anisotropy = 8 } return [t, u]
}

// 화면 조각 번호: 0 주비행, 1 항법, 2 엔진, 3 계통. 화면 [조각, z, y, 너비, 높이], 가운데(z=C)는 c로 따로 적는다.
const six = (w) => ({ side: [[0, -0.09, -0.41, w, w], [1, 0.17, -0.41, w, w]], mid: [[2, 0, -0.41, w * 0.96, w * 0.96]] })
const pair = (l, r, z, w = 0.198, h = 0.216, y = -0.42) => [[l, z - w / 2, y, w, h, 1], [r, z + w / 2, y, w, h, 1]]
/** 여객기·수송기 조종석. 공개된 조종석 사진의 화면 수와 배치, 조종간 종류, 색을 따른다 */
const DECK = {
  b738: { tone: 0x8f8f88, ...six(0.235), low: 'ped', thr: 2, wheel: 1, post: 0.085, stby: 1 },
  p8: { as: 'b738', hud: 1 }, e737: { as: 'b738' },
  b748: { tone: 0x9a8c74, ...six(0.25), low: 'panel', thr: 4, post: 0.08 },
  b77w: { tone: 0xa08f72, ...six(0.25), low: 'panel', thr: 2, post: 0.08 },
  b789: { tone: 0x85807a, side: [...pair(3, 0, -0.165), ...pair(1, 2, 0.255)], mid: [], low: 'wide', thr: 2, hud: 1, post: 0.06, frame: 0x3a3a3a },
  a20n: { tone: 0x9a9e9c, ...six(0.225), low: 'panel', thr: 2, stick: 'side', post: 0.08 }, a21n: { as: 'a20n' }, a333: { as: 'a20n', tone: 0x979a96 }, kc330: { as: 'a20n', tone: 0x979a96 },
  a388: { tone: 0x999c98, side: [[3, -0.27, -0.41, 0.172, 0.215], [0, -0.075, -0.41, 0.172, 0.215], [1, 0.12, -0.41, 0.172, 0.215]], mid: [[2, 0, -0.41, 0.172, 0.215]], low: 'three', thr: 4, stick: 'side', post: 0.075 },
  a359: { tone: 0x8a8c89, side: [[3, -0.29, -0.42, 0.2, 0.216], ...pair(0, 1, 0.0)], mid: pair(2, 3, 0, 0.17), low: 'wide', thr: 2, stick: 'side', post: 0.065, frame: 0x26282a },
  a223: { tone: 0x6d7377, side: [...pair(3, 0, -0.165), ...pair(1, 2, 0.255)], mid: [], low: 'wide', thr: 2, stick: 'side', post: 0.07, frame: 0x26282a },
  c130: { tone: 0x5f6664, side: [[0, -0.05, -0.41, 0.19, 0.235], [1, 0.2, -0.41, 0.19, 0.235]], mid: [], low: 'ped', thr: 4, hud: 1, post: 0.07, mil: 1, eyebrow: 1, stby: 1 },
  c17: { tone: 0x6c706c, side: [[0, -0.08, -0.41, 0.21, 0.21], [1, 0.17, -0.41, 0.21, 0.21]], mid: [], low: 'ped', thr: 4, hud: 1, stick: 'mid', post: 0.075, mil: 1, eyebrow: 1, stby: 1 },
}
const deckOf = (id) => { const d = DECK[id] ?? DECK.a20n; return d.as ? { ...DECK[d.as], ...d } : d }
const mfd3 = [[0, -0.2, -0.38, 0.17, 0.17], [2, 0.2, -0.38, 0.17, 0.17], [1, 0, -0.5, 0.17, 0.17]]
const lad = (w = 0.17, h = 0.2, y = -0.405) => [3, 0, 1, 2].map((t, i) => [t, (i - 1.5) * w, y, w, h, 1])
/** 전투기 조종석. bow 1은 앞 캐노피 틀, 0은 틀 없는 물방울 캐노피. ufc는 앞유리 계기 아래 숫자판, dial은 바늘 계기 */
const JET = {
  f16: { w: 0.4, stick: 'side', bow: 0, hud: 1, ufc: 1, ped: 1, scr: [[0, -0.19, -0.42, 0.13, 0.13], [1, 0.19, -0.42, 0.13, 0.13]], dial: [[-0.06, -0.47], [0.06, -0.47], [-0.06, -0.59], [0.06, -0.59]] },
  f35: { w: 0.44, stick: 'side', bow: 1, hud: 0, scr: lad(0.17, 0.195) },
  f22: { w: 0.45, stick: 'side', bow: 0, hud: 1, ufc: 1, scr: [[1, 0, -0.42, 0.2, 0.2], [0, -0.215, -0.42, 0.155, 0.155], [2, 0.215, -0.42, 0.155, 0.155], [3, 0, -0.62, 0.155, 0.155]] },
  f15ex: { w: 0.47, stick: 'mid', bow: 1, hud: 1, ufc: 1, scr: lad(0.18, 0.21, -0.43) },
  f15k: { w: 0.47, stick: 'mid', bow: 1, hud: 1, ufc: 1, scr: [[0, -0.23, -0.4, 0.16, 0.16], [2, 0.23, -0.4, 0.16, 0.16], [1, 0, -0.5, 0.14, 0.14]], dial: [[-0.32, -0.56], [0.13, -0.56], [0.24, -0.56]] },
  f15se: { as: 'f15ex' },
  f15j: { w: 0.47, stick: 'mid', bow: 1, hud: 1, ufc: 1, scr: [[1, -0.24, -0.39, 0.13, 0.13]], dial: [[-0.1, -0.43, 0.052], [0.02, -0.43, 0.052, 'att'], [0.14, -0.43, 0.052], [-0.1, -0.56], [0.02, -0.56], [0.14, -0.56], [0.26, -0.4], [0.35, -0.4], [0.26, -0.5], [0.35, -0.5]] },
  f15: { as: 'f15k' }, // 게임의 F-15는 E형: 앞좌석 다기능 화면 3개
  kf21: { w: 0.45, stick: 'mid', bow: 1, hud: 1, ufc: 1, scr: lad(0.17, 0.2, -0.43) },
  su57: { w: 0.48, stick: 'mid', bow: 1, hud: 1, ufc: 1, scr: [[3, 0, -0.61, 0.14, 0.12], ...pair(3, 0, -0.205, 0.17, 0.2, -0.43), ...pair(1, 2, 0.205, 0.17, 0.2, -0.43)] },
  su35: { w: 0.48, stick: 'mid', bow: 1, hud: 1, ufc: 1, tone: 0x4a5a5c, scr: [...pair(3, 0, -0.205, 0.17, 0.2, -0.43), ...pair(1, 2, 0.205, 0.17, 0.2, -0.43)] },
  j20: { w: 0.46, stick: 'mid', bow: 0, hud: 1, ufc: 1, scr: [...pair(0, 1, 0, 0.18, 0.2, -0.47), [3, -0.26, -0.43, 0.115, 0.15], [2, 0.26, -0.43, 0.115, 0.15], [3, 0, -0.645, 0.13, 0.1]] }, // 큰 화면 하나와 작은 보조 화면 셋
  rafale: { w: 0.42, stick: 'side', bow: 1, hud: 1, ufc: 1, scr: [[1, 0, -0.33, 0.15, 0.15], [0, -0.2, -0.44, 0.15, 0.15], [2, 0.2, -0.44, 0.15, 0.15]] },
  typhoon: { w: 0.44, stick: 'mid', bow: 1, hud: 1, ufc: 1, scr: [[0, -0.21, -0.42, 0.16, 0.16], [1, 0, -0.44, 0.16, 0.16], [2, 0.21, -0.42, 0.16, 0.16]] },
  a10: { w: 0.46, stick: 'mid', bow: 1, hud: 1, ufc: 1, tone: 0x565d5c, scr: [[1, -0.24, -0.4, 0.13, 0.13], [0, 0.24, -0.4, 0.13, 0.13]], dial: [[-0.11, -0.45], [0, -0.45, 0.05, 'att'], [0.11, -0.45], [-0.11, -0.57], [0, -0.57], [0.11, -0.57], [0.36, -0.38], [0.36, -0.48], [0.29, -0.56], [0.38, -0.57]] },
  mq9: { w: 0.62, stick: 'side', bow: 0, hud: 0, gcs: 1, scr: lad(0.21, 0.2, -0.43) },
}
const jetOf = (id) => { const d = JET[id]; return d ? d.as ? { ...JET[d.as], ...d } : d : { w: 0.44, stick: 'mid', bow: 1, hud: 1, scr: mfd3 } }
/** 나란히 앉는 군용기와 헬리콥터 */
const DUO = {
  uh60: { side: [[0, -0.13, -0.42, 0.155, 0.2], [1, 0.05, -0.42, 0.155, 0.2]], mid: [], chin: 1, over: 1, post: 0.05, C: 0.42, right: 1 },
  kuh: { side: [[0, -0.12, -0.42, 0.175, 0.21], [1, 0.08, -0.42, 0.175, 0.21]], mid: [], chin: 1, over: 1, post: 0.05, glass: 1, C: 0.42, right: 1 },
  ch47: { side: [[0, -0.12, -0.42, 0.17, 0.19], [1, 0.08, -0.42, 0.17, 0.19]], mid: [[2, 0, -0.42, 0.17, 0.19]], chin: 1, over: 1, post: 0.06, C: 0.5, right: 1 },
  ka52: { side: [[0, -0.1, -0.42, 0.155, 0.19], [1, 0.08, -0.42, 0.155, 0.19]], mid: [], over: 0, post: 0.06, C: 0.4, hud: 1 },
  b2: { side: [[0, -0.12, -0.41, 0.17, 0.17], [1, 0.07, -0.41, 0.17, 0.17]], mid: [[2, 0, -0.41, 0.17, 0.17]], over: 1, post: 0.12, stealth: 1, C: 0.5 },
}
/** 계통 화면: 연료, 무게, 조종면 */
function drawSys(g, w, h, f, st) {
  const u = h / 100, c = f.c, t = (s, x, y, col = WHT, k = 4.6, al = 'left') => { g.fillStyle = col; g.font = `600 ${u * k}px "B612 Mono","Apple SD Gothic Neo","Malgun Gothic",monospace`; g.textAlign = al; g.fillText(s, x, y) }
  g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'
  t('계통', w / 2, u * 6, CYN, 5, 'center'); g.strokeStyle = '#48535c'; g.lineWidth = u * 0.5; g.beginPath(); g.moveTo(w * 0.08, u * 11); g.lineTo(w * 0.92, u * 11); g.stroke()
  const F = Math.round(f.load?.fuel ?? 0), full = f.fuel0 ??= Math.max(1, F)
  t('연료 kg', w * 0.08, u * 18); t(F.toLocaleString(), w * 0.92, u * 18, F < full * 0.1 ? '#ffb02e' : GRN, 5.4, 'right'); g.strokeStyle = '#8b959e'; g.strokeRect(w * 0.08, u * 23, w * 0.84, u * 5); g.fillStyle = GRN; g.fillRect(w * 0.08, u * 23, w * 0.84 * Math.min(1, F / full), u * 5)
  t('무게 t', w * 0.08, u * 36); t(((c.mass ?? 0) / 1000).toFixed(1), w * 0.92, u * 36, GRN, 5.4, 'right')
  t('조종면', w * 0.08, u * 47, CYN); const bar = (x, y, v, n) => { g.strokeStyle = '#8b959e'; g.strokeRect(x - u * 2, y - u * 11, u * 4, u * 22); g.fillStyle = GRN; g.fillRect(x - u * 4, y + v * u * 9 - u * 1.2, u * 8, u * 2.4); t(n, x, y + u * 16, WHT, 3.8, 'center') }
  bar(w * 0.16, u * 66, st.x, '보조익'); bar(w * 0.84, u * 66, -st.x, '보조익'); bar(w * 0.5, u * 66, -st.y, c.heli ? '피치' : '승강타')
  t(c.heli ? '로터' : '스포일러', w * 0.08, u * 93); t(c.heli ? '정상' : f.spoil > 0.05 ? '펼침' : '접힘', w * 0.92, u * 93, f.spoil > 0.05 ? '#ffb02e' : GRN, 4.6, 'right')
}
const WHT = '#f2f5f4', GRN = '#38f07a', CYN = '#4fe3ff'

export function buildCockpit(craft, { high = true } = {}) {
  const root = new THREE.Group(), trash = [], fighter = craft.ext && !craft.heli, heli = !!craft.heli, airbus = craft.maker === 'airbus'
  const M = (o) => { const m = new THREE.MeshStandardMaterial({ envMapIntensity: 0.5, ...o }); trash.push(m); return m }
  const [sw, swe] = grid(); trash.push(sw, swe)
  const duo = DUO[craft.id], deck = !fighter && !heli ? deckOf(craft.id) : null, jet = !deck && !duo ? jetOf(craft.id) : null, tone = deck ? deck.tone : jet?.tone ?? 0x3a3f42
  const mat = {
    trim: M({ color: tone, roughness: 0.82 }), dark: M({ color: 0x17191b, roughness: 0.9 }), frame: M({ color: deck?.frame ?? tone, roughness: 0.8 }), rubber: M({ color: 0x121314, roughness: 0.98 }), black: M({ color: 0x090a0b, roughness: 0.55 }), metal: M({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 }),
    panel: M({ color: fighter || heli ? 0x2f3437 : tone, roughness: 0.75, map: sw, emissive: 0xffffff, emissiveMap: swe, emissiveIntensity: 0.8 }), white: M({ color: 0xd8dade, roughness: 0.5 }), seat: M({ color: 0x23272b, roughness: 0.95 }), red: M({ color: 0xb02318, roughness: 0.5 }), line: M({ color: 0xb9b19c, roughness: 0.85 }),
  }
  const bag = new Map()
  const put = (geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(1, 1, 1))); if (!bag.has(m)) bag.set(m, []); bag.get(m).push(g) }
  const flush = (parent) => { for (const [m, l] of bag) { const g = mergeGeometries(l); l.forEach((q) => q.dispose()); trash.push(g); const o = new THREE.Mesh(g, mat[m]); parent.add(o) } bag.clear() }
  const box = (x, y, z, w, h, d, m, r) => put(new THREE.BoxGeometry(w, h, d), m, [x, y, z], r)
  const rbox = (x, y, z, w, h, d, m, r, k = 0.02) => put(new RoundedBoxGeometry(w, h, d, 2, Math.min(k, w / 2, h / 2, d / 2) * 0.98), m, [x, y, z], r)
  const cyl = (x, y, z, r0, r1, h, m, r) => put(new THREE.CylinderGeometry(r0, r1, h, 20), m, [x, y, z], r)
  /** 두 점을 잇는 창틀 */
  const bar = (a, b, w, t, m = 'trim') => { const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length(); const g = new RoundedBoxGeometry(t, L + w * 0.6, w, 2, Math.min(t, w) * 0.4); const c = A.clone().add(B).multiplyScalar(0.5), y = d.normalize(), x = c.clone().normalize().multiplyScalar(-1), z = new THREE.Vector3().crossVectors(x, y).normalize(); x.crossVectors(y, z); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(c)); if (!bag.has(m)) bag.set(m, []); bag.get(m).push(g) }
  const quad = (a, b, c, d, m = 'trim') => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); if (!bag.has(m)) bag.set(m, []); bag.get(m).push(g) }
  for (const k of ['trim', 'dark', 'panel', 'frame']) mat[k].side = THREE.DoubleSide

  // ---- 화면 ----
  const S = high ? 512 : 384
  const cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 1.125; const g2 = cv.getContext('2d')
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter
  const scr = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); const glare = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.12, transparent: true, opacity: 0.1, envMapIntensity: 1.2, depthWrite: false }); trash.push(tex, scr, glare)
  const screens = new THREE.Group(); root.add(screens)
  const screen = (i, x, y, z, w, h, tilt, yaw = 0, thin = 0, strip = 0) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setXY(k, (i + uv.getX(k)) / 4, strip ? uv.getY(k) / 9 : (1 + uv.getY(k) * 8) / 9)
    const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(0, -Math.PI / 2 + yaw, 0); const q = new THREE.Mesh(g, scr); q.rotation.x = -tilt; o.add(q); const l = new THREE.Mesh(g, glare); l.rotation.x = -tilt; l.position.z = 0.002; o.add(l); screens.add(o); trash.push(g)
    const e = new THREE.Mesh(new RoundedBoxGeometry(w + (thin ? 0.012 : 0.026), h + 0.026, 0.02, 2, 0.005), mat.black); e.rotation.x = -tilt; e.position.set(0, -Math.sin(tilt) * 0.012, -0.012); o.add(e); trash.push(e.geometry)
  }
  const lay = (X, l, tilt, C = 0, f = 1) => { for (const [i, z, y, w, h, thin] of l) screen(i, X, y, C + f * z, w, h, tilt, 0, thin) }
  const out = { root, moving: {} }
  const mv = (parent, p) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); return g }

  const dials = []
  const dial = (x, y, z, r = 0.042, kind) => {
    const o = mv(root, [x, y, z]); o.rotation.y = -Math.PI / 2; const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.005, 8, 28), mat.black), face = new THREE.Mesh(new THREE.CircleGeometry(r, 28), kind === 'att' ? attMat() : dialMat()); face.position.z = 0.001; rim.position.z = 0.003; o.add(rim, face); trash.push(rim.geometry, face.geometry)
    if (kind === 'att') { dials.push({ face, att: 1 }); return }
    const nd = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.09, r * 0.95), needle()); nd.geometry.translate(0, r * 0.3, 0); nd.position.z = 0.003; o.add(nd); trash.push(nd.geometry); dials.push({ nd, i: dials.length })
  }
  const face = (fn) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); fn(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, color: 0xcfcfcf }); trash.push(t, m); return m }
  let dm, am, nm; const needle = () => nm ??= (() => { const m = new THREE.MeshBasicMaterial({ color: 0xf4f4ee }); trash.push(m); return m })()
  const dialMat = () => dm ??= face((g) => { g.fillStyle = '#0a0b0c'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#e8e8e2'; g.fillStyle = '#e8e8e2'; g.font = '600 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 40; i += 1) { const a = i / 40 * 6.2832 - 1.5708, b = i % 4 === 0; g.lineWidth = b ? 3 : 1.4; g.beginPath(); g.moveTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.lineTo(64 + Math.cos(a) * (b ? 48 : 53), 64 + Math.sin(a) * (b ? 48 : 53)); g.stroke(); if (b) g.fillText(i / 4, 64 + Math.cos(a) * 37, 64 + Math.sin(a) * 37) } })
  const attMat = () => am ??= face((g) => { g.fillStyle = '#3f8fd0'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#4a3521'; g.fillRect(0, 64, 128, 64); g.fillStyle = '#fff'; g.fillRect(0, 63, 128, 2); for (const y of [44, 54, 74, 84]) g.fillRect(52, y, 24, 1.6) })
  /** 앞유리 계기 유리판 */
  const glassHud = (x, y, z, w, h, up) => { const m = new THREE.MeshStandardMaterial({ color: 0x9fd8c0, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }), g = new THREE.PlaneGeometry(w, h), o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(0, -Math.PI / 2, 0); o.rotateX(up ? 0.25 : -0.28); root.add(o); trash.push(g, m) }
  const wheelGeo = (z) => { put(new THREE.CylinderGeometry(0.115, 0.115, 0.022, 40), 'rubber', [0.5, -0.66, z], [Math.PI / 2, 0, 0]); put(new THREE.TorusGeometry(0.114, 0.011, 8, 40), 'rubber', [0.5, -0.66, z]); box(0.5, -0.547, z, 0.03, 0.006, 0.02, 'white') }

  if (deck) {
    const C = 0.52 // 기체 가운데
    // 창틀: 앞 유리 두 장과 옆 창. 왼쪽을 만들고 가운데를 기준으로 뒤집는다
    const F = (p) => [p[0], p[1], 2 * C - p[2]]
    const cb = [1.2, -0.2, C], ct = [0.78, 0.5, C], lb = [0.93, -0.2, -0.42], lt = [0.58, 0.46, -0.32], sb = [0.12, -0.2, -0.78], st = [0.05, 0.42, -0.6], rb = [-0.45, -0.2, -0.84], rt = [-0.45, 0.4, -0.64]
    const pw = deck.post; bar(cb, ct, pw, 0.05, 'frame')
    for (const f of [(p) => p, F]) {
      bar(f(lb), f(lt), pw, 0.05, 'frame'); bar(f(sb), f(st), pw * 0.9, 0.05, 'frame'); bar(f(cb), f(lb), 0.09, 0.06, 'frame'); bar(f(ct), f(lt), 0.1, 0.07, 'frame'); bar(f(lb), f(sb), 0.08, 0.06, 'frame'); bar(f(lt), f(st), 0.1, 0.07, 'frame'); bar(f(sb), f(rb), 0.08, 0.06, 'frame'); bar(f(st), f(rt), 0.1, 0.07, 'frame'); bar(f(rb), f(rt), 0.25, 0.05, 'frame')
      // 옆벽과 천장
      const dn = (p, y = -1.3, k = 1.06) => f([p[0] * (p[0] > 0 ? k : 1), y, C + (p[2] - C) * k])
      quad(f(lb), f(sb), dn(sb), dn(lb)); quad(f(sb), f(rb), dn(rb), dn(sb)); quad(f(cb), f(lb), dn(lb), dn(cb), 'dark')
      const up = (p) => f([p[0] - 0.42, 0.74, C + (p[2] - C) * 0.55])
      quad(f(ct), f(lt), up(lt), up(ct)); quad(f(lt), f(st), up(st), up(lt)); quad(f(st), f(rt), f([-0.9, 0.74, C + (rt[2] - C) * 0.5]), up(st)); quad(f(rb), f(rt), f([-1.6, 0.5, rt[2]]), f([-1.6, -0.3, rb[2]])); quad(f(rb), f([-1.6, -0.3, rb[2]]), f([-1.6, -1.3, rb[2]]), dn(rb))
    }
    quad([0.4, 0.745, -0.2], [0.4, 0.745, 1.24], [-1.4, 0.76, 1.24], [-1.4, 0.76, -0.2])
    // 햇빛 가리개
    rbox(0.93, -0.215, C, 0.36, 0.05, 1.85, 'dark', [0, 0, 0.05], 0.022); rbox(0.75, -0.232, C, 0.05, 0.07, 1.8, 'dark', undefined, 0.02)
    // 조종 지시판
    const fcu = airbus ? 0.42 : 0.74
    rbox(0.755, -0.185, C, 0.1, 0.088, fcu, airbus ? 'black' : 'trim', [0, 0, 0.1], 0.012)
    for (let i = 0; i < 4; i += 1) { const z = C + (i - 1.5) * fcu * 0.235; screen(i, 0.7, -0.166, z, 0.062, 0.02, 0.1, 0, 1, 1); cyl(0.697, -0.203, z, 0.0125, 0.0145, 0.026, airbus ? 'metal' : 'black', [0, 0, Math.PI / 2]); if (i < 3) for (const k of [-1, 1]) box(0.7, -0.19 + k * 0.017, z + fcu * 0.117, 0.006, 0.013, 0.02, 'white') }
    for (const k of [-1, 1]) { const z = C + k * (fcu / 2 + 0.085); if (airbus) { rbox(0.755, -0.185, z, 0.1, 0.08, 0.14, 'black', [0, 0, 0.1], 0.01); for (const q of [-0.03, 0.03]) cyl(0.697, -0.198, z + q, 0.012, 0.014, 0.024, 'metal', [0, 0, Math.PI / 2]) } else { for (const q of [-0.025, 0.025]) box(0.725, -0.232, z + q, 0.01, 0.022, 0.035, 'black') } }
    out.mcpAt = [0.7, C]
    // 주 계기판
    const t = 0.2
    box(0.86, -0.47, C, 0.04, 0.46, 1.86, deck.mil ? 'dark' : 'trim', [0, 0, -t]); quad([0.84, -0.7, C - 0.93], [0.84, -0.7, C + 0.93], [0.95, -1.25, C + 0.93], [0.95, -1.25, C - 0.93], 'dark')
    const X = 0.832
    lay(X, deck.side, t); lay(X, deck.side, t, 2 * C, -1); lay(X, deck.mid, t, C)
    if (deck.stby) for (const [y, z] of [[-0.35, -0.045], [-0.35, 0.05], [-0.46, -0.045], [-0.46, 0.05]]) if (!deck.mid.length) dial(0.834 + (y + 0.47) * 0.2, y, C + z, 0.038)
    if (!deck.mid.length && !deck.stby) screen(0, X, -0.4, C, 0.075, 0.075, t)
    if (deck.low === 'panel') screen(3, 0.79, -0.655, C, 0.21, 0.19, 0.55); else if (deck.low === 'wide') lay(0.78, pair(1, 3, 0, 0.17, 0.18, -0.655), 0.6, C); else if (deck.low === 'three') lay(0.79, [[3, 0, -0.655, 0.16, 0.18], [1, -0.18, -0.655, 0.16, 0.18], [3, 0.18, -0.655, 0.16, 0.18]], 0.55, C); else screen(3, 0.77, -0.655, C, deck.mil ? 0.16 : 0.2, deck.mil ? 0.13 : 0.185, 0.6)
    if (deck.wheel) for (const k of [-1, 1]) wheelGeo(C + k * 0.225)
    if (deck.hud) for (const z of [0, 2 * C]) { glassHud(0.42, 0.06, z, 0.24, 0.17, 1); for (const k of [-1, 1]) bar([0.42, 0.13, z + k * 0.125], [0.3, 0.42, z + k * 0.1], 0.012, 0.012, 'black'); bar([0.42, 0.145, z - 0.125], [0.42, 0.145, z + 0.125], 0.012, 0.012, 'black'); rbox(0.02, 0.4, z, 0.26, 0.09, 0.2, 'black', [0, 0, -0.1], 0.03) }
    if (deck.eyebrow) for (const f of [(p) => p, F]) bar(f([0.62, 0.2, -0.33]), f([0.985, 0.2, C]), 0.02, 0.03, 'frame')
    // 바퀴 손잡이
    out.moving.gear = mv(root, [0.82, -0.42, C + 0.17]); { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 24), mat.white); o.rotation.x = Math.PI / 2; o.position.set(-0.07, 0, 0); const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.008), mat.metal); s.position.x = -0.035; out.moving.gear.add(o, s); trash.push(o.geometry, s.geometry) }
    // 가운데 받침대
    rbox(0.42, -0.79, C, 0.95, 0.34, 0.4, 'trim', [0, 0, 0.12], 0.02); { const g = new THREE.PlaneGeometry(0.88, 0.36); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 0.9); g.rotateX(-Math.PI / 2); put(g, 'panel', [0.4, -0.612, C], [0, 0, 0.12]) }
    for (const k of [-1, 1]) screen(k < 0 ? 1 : 3, 0.6, -0.582, C + k * 0.1, 0.12, 0.085, 1.3)
    const n = deck.thr
    out.moving.thr = mv(root, [0.38, -0.66, C]); for (let i = 0; i < n; i += 1) { const z = (i - (n - 1) / 2) * (n > 2 ? 0.035 : 0.05); const s = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.012), mat.metal), k = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.045, n > 2 ? 0.031 : 0.045, 2, 0.01), airbus ? mat.white : mat.black); s.position.set(0, 0.08, z); k.position.set(0, 0.17, z); out.moving.thr.add(s, k); trash.push(s.geometry, k.geometry) }
    out.moving.flap = mv(root, [0.3, -0.655, C + 0.14]); { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.01), mat.metal), k = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.02, 0.05, 2, 0.006), mat.white); s.position.y = 0.055; k.position.y = 0.115; out.moving.flap.add(s, k); trash.push(s.geometry, k.geometry) }
    out.moving.spoil = mv(root, [0.3, -0.655, C - 0.14]); { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.01), mat.metal), k = new THREE.Mesh(new RoundedBoxGeometry(0.028, 0.03, 0.03, 2, 0.006), mat.black); s.position.y = 0.05; k.position.y = 0.105; out.moving.spoil.add(s, k); trash.push(s.geometry, k.geometry) }
    // 머리 위 판
    { const g = new THREE.PlaneGeometry(0.95, 0.62); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 1.5); g.rotateX(Math.PI / 2); put(g, 'panel', [0.02, 0.665, C], [0, 0, -0.18]) }
    box(-0.2, -1.32, C, 2.9, 0.04, 2.6, 'dark')
    // 의자
    for (const z of [0, 2 * C]) { rbox(-0.32, -0.42, z, 0.14, 0.86, 0.48, 'seat', [0, 0, 0.1], 0.05); rbox(-0.08, -0.82, z, 0.5, 0.13, 0.5, 'seat', undefined, 0.05); if (z) rbox(-0.36, 0.12, z, 0.1, 0.2, 0.28, 'seat', [0, 0, 0.1], 0.04) }
    flush(root)
    // 요크, 사이드스틱, C-17의 가운데 조종간
    if (deck.stick === 'mid') { for (const [i, z] of [0, 2 * C].entries()) { const s = mv(root, [0.42, -0.95, z]); out.moving[i ? 'stick2' : 'stick'] = s; put(new THREE.CylinderGeometry(0.016, 0.024, 0.36, 12), 'black', [0, 0.18, 0]); put(new RoundedBoxGeometry(0.048, 0.14, 0.045, 3, 0.02), 'black', [0, 0.42, 0], [0, 0, -0.14]); flush(s) } } else if (airbus) { for (const z of [0, 2 * C]) { rbox(0.7, -0.6, z, 0.26, 0.016, 0.4, 'trim', [0, 0, 0.06], 0.007); box(0.69, -0.588, z, 0.2, 0.003, 0.3, 'white', [0, 0, 0.06]) }
      for (const z of [-0.5, 2 * C + 0.5]) { put(new RoundedBoxGeometry(0.42, 0.12, 0.2, 2, 0.03), 'trim', [0.4, -0.5, z]) } const s = out.moving.stick = mv(root, [0.47, -0.44, -0.5]); flush(root); put(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 18), 'black', [0, 0.02, 0]); put(new RoundedBoxGeometry(0.045, 0.15, 0.042, 3, 0.02), 'black', [0.004, 0.11, 0], [0, 0, -0.12]); put(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10), 'red', [-0.022, 0.165, 0], [0, 0, 1.4]); flush(s) } else for (const [i, z] of [0, 2 * C].entries()) {
      const b = mv(root, [0.62, -1.0, z]); put(new THREE.CylinderGeometry(0.03, 0.035, 0.5, 14), 'black', [0, 0.25, 0]); flush(b); const y = mv(b, [-0.05, 0.52, 0])
      put(new RoundedBoxGeometry(0.05, 0.075, 0.13, 3, 0.02), 'black', [0, 0, 0]); for (const k of [-1, 1]) { put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.01, k * 0.05), V(-0.005, -0.02, k * 0.11), V(-0.01, 0.015, k * 0.15), V(-0.018, 0.085, k * 0.152), V(-0.025, 0.12, k * 0.135)]), 18, 0.0145, 10), 'black') } put(new THREE.PlaneGeometry(0.05, 0.03), 'white', [-0.0265, 0.005, 0], [0, -Math.PI / 2, 0]); flush(y); out.moving[i ? 'yoke2' : 'yoke'] = { col: b, wheel: y }
    }
  } else if (duo) {
    // ---- 나란히 앉는 헬리콥터와 B-2. 기장석이 원점, 기체 가운데가 C ----
    const C = duo.C ?? 0.52, F = (p) => [p[0], p[1], 2 * C - p[2]], pw = duo.post, B = !!duo.stealth, top = B ? 0.34 : 0.5
    bar([1.12, -0.24, C], [0.62, top, C], pw, 0.05, 'dark')
    for (const f of [(p) => p, F]) {
      const lb = [0.86, -0.24, -0.42], lt = [0.45, top, -0.34], db = [0.12, -0.3, -0.62], dt = [0.05, top, -0.46], rb = [-0.7, -0.3, -0.64], rt = [-0.7, top, -0.48]
      bar(f(lb), f(lt), pw, 0.045, 'dark'); bar(f([1.12, -0.24, C]), f(lb), 0.06, 0.05, 'dark'); bar(f([0.62, top, C]), f(lt), 0.07, 0.05, 'dark'); bar(f(lt), f(dt), 0.07, 0.05, 'dark'); bar(f(dt), f(rt), 0.07, 0.05, 'dark'); bar(f(db), f(dt), pw, 0.045, 'dark'); bar(f(lb), f(db), 0.05, 0.05, 'dark'); bar(f(db), f(rb), 0.06, 0.05, 'dark'); bar(f(rb), f(rt), 0.2, 0.05, 'dark')
      quad(f(db), f(rb), f([-0.7, -1.2, -0.6]), f([0.12, -1.2, -0.58])); if (!duo.chin) quad(f(lb), f(db), f([0.12, -1.2, -0.58]), f([0.86, -1.2, -0.4])); else { bar(f([0.86, -0.72, -0.4]), f([0.12, -0.8, -0.58]), 0.05, 0.05, 'dark'); quad(f([0.86, -0.72, -0.4]), f([0.12, -0.8, -0.58]), f([0.12, -1.2, -0.56]), f([0.6, -1.2, -0.38])) }
      quad(f([0.62, top, C]), f(lt), f([-0.7, top + 0.14, -0.3]), f([-0.7, top + 0.14, C]), 'dark')
      // 의자와 바닥
      const z0 = f([0, 0, 0])[2]; rbox(-0.34, -0.4, z0, 0.13, 0.86, 0.46, 'seat', [0, 0, 0.12], 0.05); rbox(-0.08, -0.8, z0, 0.5, 0.12, 0.46, 'seat', undefined, 0.05); for (const k of [-1, 1]) rbox(0.74, -0.96, z0 + k * 0.1, 0.03, 0.13, 0.09, 'metal', [0, 0, -0.4], 0.01)
    }
    box(duo.chin ? -0.13 : 0.1, -1.18, C, duo.chin ? 1.3 : 2, 0.04, 2.2, 'dark'); if (!duo.chin) quad([0.77, -0.55, C - 0.8], [0.77, -0.55, C + 0.8], [0.95, -1.2, C + 0.8], [0.95, -1.2, C - 0.8], 'dark')
    const t = 0.16, X = 0.752, half = C + 0.29
    rbox(0.86, -0.255, C, 0.34, 0.05, half * 2, 'dark', [0, 0, 0.04], 0.022); box(0.782, -0.43, C, 0.04, 0.34, half * 2 - 0.04, 'dark', [0, 0, -t])
    lay(X, duo.side, t); lay(X, duo.side, t, 2 * C, -1); lay(X, duo.mid, t, C)
    if (!duo.mid.length) for (const [y, z] of [[-0.36, -0.05], [-0.36, 0.05], [-0.47, -0.05], [-0.47, 0.05]]) if (duo.glass) { if (z < 0) screen(y > -0.4 ? 2 : 3, X, y + 0.005, C, 0.1, 0.1, t) } else dial(X - 0.002 + (y + 0.43) * 0.16, y, C + z, 0.04, y > -0.4 && z < 0 ? 'att' : undefined)
    // 가운데 받침대와 머리 위 판
    rbox(0.42, -0.82, C, 0.72, 0.42, 0.3, 'trim', [0, 0, 0.1], 0.02); { const g = new THREE.PlaneGeometry(0.68, 0.27), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 0.7); g.rotateX(-Math.PI / 2); put(g, 'panel', [0.41, -0.606, C], [0, 0, 0.1]) }
    if (duo.over) { rbox(0.02, top - 0.0, C, 0.76, 0.07, 0.42, 'trim', [0, 0, -0.16], 0.02); const g = new THREE.PlaneGeometry(0.72, 0.38), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 0.85); g.rotateX(Math.PI / 2); put(g, 'panel', [0.012, top - 0.04, C], [0, 0, -0.16]); if (heli) for (const k of [-1, 1]) { bar([0.3, top - 0.1, C + k * 0.06], [0.36, top - 0.17, C + k * 0.06], 0.016, 0.016, 'metal'); rbox(0.37, top - 0.18, C + k * 0.06, 0.035, 0.03, 0.035, 'black', undefined, 0.01) } }
    if (duo.hud) { glassHud(0.56, -0.09, 0, 0.17, 0.2); rbox(0.62, -0.215, 0, 0.16, 0.06, 0.15, 'black', undefined, 0.02) }
    flush(root)
    for (const [i, z] of [0, 2 * C].entries()) { // 사이클릭(조종간)
      const s = mv(root, [0.38, -0.98, z]); out.moving[i ? 'stick2' : 'stick'] = s; put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.12, -0.15, 0), V(0.1, 0.1, 0), V(0.02, 0.24, 0), V(0, 0.38, 0)]), 16, 0.014, 8), 'metal'); put(new RoundedBoxGeometry(0.044, 0.13, 0.042, 3, 0.02), 'black', [0, 0.42, 0], [0, 0, -0.14]); put(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 10), 'red', [-0.014, 0.488, 0.01]); flush(s)
    }
    if (heli) for (const [i, z] of [-0.31, 2 * C - 0.31].entries()) { // 콜렉티브(왼쪽 레버)
      const s = mv(root, [-0.2, -0.92, z]); out.moving[i ? 'coll2' : 'coll'] = s; put(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 10), 'metal', [0.28, 0, 0], [0, 0, Math.PI / 2]); put(new THREE.CylinderGeometry(0.022, 0.022, 0.15, 14), 'rubber', [0.5, 0, 0], [0, 0, Math.PI / 2]); put(new RoundedBoxGeometry(0.075, 0.055, 0.06, 2, 0.012), 'black', [0.6, 0.012, 0]); flush(s)
    } else { out.moving.thr = mv(root, [0.4, -0.6, C]); for (let i = 0; i < 4; i += 1) { put(new THREE.BoxGeometry(0.014, 0.12, 0.01), 'metal', [0, 0.06, (i - 1.5) * 0.035]); put(new RoundedBoxGeometry(0.035, 0.04, 0.03, 2, 0.01), 'black', [0, 0.13, (i - 1.5) * 0.035]) } flush(out.moving.thr) }
    if (duo.right) for (const o of root.children) o.position.z -= 2 * C // 헬리콥터 기장은 오른쪽 자리
  } else {
    // ---- 한 사람이 앉는 전투기, 공격헬기 앞자리, 무인기 지상 조종석 ----
    const w = heli ? 0.44 : jet.w
    const arc = (x, y0, h, wd, r, m = 'dark', lean = 0.08) => { const pts = []; for (let i = 0; i <= 14; i += 1) { const a = Math.PI * i / 14; pts.push(V(x - Math.sin(a) * lean, y0 + Math.sin(a) ** 0.8 * h, -Math.cos(a) * wd)) } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 34, r, 8), m) }
    if (jet.gcs) { // 지상 조종석: 어두운 방, 큰 화면 속 바깥 영상
      for (const k of [-1, 1]) { rbox(0.9, 0.12, k * 0.8, 0.06, 0.86, 0.09, 'black', undefined, 0.02); quad([0.9, 0.9, k * 0.84], [0.9, -0.9, k * 0.84], [-1.2, -0.9, k * 1.3], [-1.2, 0.9, k * 1.3], 'dark') } rbox(0.9, 0.52, 0, 0.06, 0.09, 1.68, 'black', undefined, 0.02); quad([0.9, 0.54, -0.86], [0.9, 0.54, 0.86], [-1.2, 1, 1.3], [-1.2, 1, -1.3], 'dark'); quad([0.92, -0.24, -0.9], [0.92, -0.24, 0.9], [0.92, -1, 0.9], [0.92, -1, -0.9], 'dark')
    } else if (heli) { // 앞뒤로 앉는 공격헬기: 평평한 유리와 곧은 틀
      for (const k of [-1, 1]) { bar([0.95, -0.22, k * 0.36], [0.42, 0.5, k * 0.33], 0.045, 0.04, 'dark'); bar([0.42, 0.5, k * 0.33], [-0.7, 0.56, k * 0.35], 0.05, 0.04, 'dark'); bar([-0.05, -0.26, k * 0.5], [-0.12, 0.54, k * 0.35], 0.045, 0.04, 'dark'); bar([0.95, -0.22, k * 0.36], [-0.7, -0.24, k * 0.52], 0.06, 0.05, 'dark') } bar([0.42, 0.5, -0.33], [0.42, 0.5, 0.33], 0.05, 0.04, 'dark')
    } else {
      if (jet.bow) { arc(0.6, -0.2, 0.55, w * 1.12, 0.021, 'dark', craft.id === 'f35' ? -0.05 : 0.08); if (jet.bow === 1 && craft.id !== 'f35') for (const [z, y] of [[-0.2, 0.26], [0.2, 0.26]]) rbox(0.55, y + 0.02, z * 1.12, 0.012, 0.05, 0.07, 'black', [z * 1.6, 0, -0.1], 0.006) } // 거울
      if (jet.bow || craft.id === 'f16') arc(-0.42, -0.2, 0.62, w * 1.15, 0.03)
    }
    // 창턱과 옆 콘솔
    for (const k of [-1, 1]) { if (!jet.gcs) rbox(0.1, -0.23, k * w * 1.12, 1.5, 0.05, 0.05, 'dark', undefined, 0.02); quad([0.85, -0.23, k * w * 1.1], [-0.6, -0.23, k * w * 1.14], [-0.6, -0.95, k * w * 1.05], [0.85, -0.95, k * w * 0.95], 'trim'); const g = new THREE.PlaneGeometry(1.1, 0.2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 0.45); g.rotateX(-Math.PI / 2); put(g, 'panel', [0.14, -0.49, k * (w - 0.07)]); rbox(0.14, -0.6, k * (w - 0.07), 1.1, 0.21, 0.2, 'trim', undefined, 0.01) }
    // 계기판
    rbox(0.74, -0.235, 0, 0.34, 0.055, w * 1.9, 'dark', [0, 0, 0.04], 0.025); box(0.72, -0.48, 0, 0.04, 0.48, w * 1.9, 'dark', [0, 0, -0.16])
    const X = 0.692, at = (y) => X + (y + 0.48) * 0.16 // 기울어진 판 위의 앞뒤 위치
    for (const [i, z, y, a, b, thin] of heli ? [[1, -0.2, -0.4, 0.19, 0.19], [0, 0.2, -0.4, 0.19, 0.19]] : jet.scr) screen(i, at(y) - 0.004, y, z, a, b, 0.16, 0, thin)
    for (const [z, y, r, kind] of jet.dial ?? []) dial(at(y) - 0.008, y, z, r, kind)
    if (jet.ped) { rbox(0.64, -0.66, 0, 0.2, 0.44, 0.27, 'dark', [0, 0, -0.1], 0.02) }
    if (jet.ufc || heli) { rbox(0.665, -0.3, 0, 0.06, 0.095, 0.17, 'black', [0, 0, -0.1], 0.01); for (let i = 0; i < 12; i += 1) box(0.634, -0.275 - Math.floor(i / 4) * 0.024, -0.05 + (i % 4) * 0.033, 0.006, 0.016, 0.022, 'trim', [0, 0, -0.1]) }
    if (jet.hud && !heli) { rbox(0.6, -0.2, 0, 0.16, 0.07, 0.15, 'black', undefined, 0.02); for (const k of [-1, 1]) bar([0.56, -0.19, k * 0.085], [0.62, -0.03, k * 0.085], 0.007, 0.008, 'black'); glassHud(0.59, -0.085, 0, 0.17, 0.21) }
    rbox(0.2, -0.98, 0, 2, 0.05, 1.5, 'dark'); rbox(-0.34, -0.4, 0, 0.12, 0.9, 0.44, 'seat', [0, 0, 0.14], 0.05)
    flush(root)
    const side = jet.stick === 'side', s = out.moving.stick = mv(root, side ? [0.34, -0.47, w - 0.08] : [0.38, -0.82, 0]), l = side ? 0.03 : 0.26
    put(new THREE.CylinderGeometry(0.014, 0.02, l, 12), 'metal', [0, l / 2, 0]); put(new RoundedBoxGeometry(0.044, 0.13, 0.042, 3, 0.02), 'black', [0, l + 0.055, 0], [0, 0, -0.14]); put(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), 'red', [-0.012, l + 0.125, 0.01]); flush(s)
    out.moving.thr = mv(root, [0.3, -0.56, -(w - 0.08)]); put(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 10), 'metal', [0, 0.065, 0]); put(new RoundedBoxGeometry(0.1, 0.06, 0.055, 3, 0.022), 'black', [0.01, 0.14, 0]); flush(out.moving.thr)
    if (!heli) { out.moving.gear = mv(root, [0.68, -0.52, -w * 0.86]); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.014, 20), mat.red); o.rotation.x = Math.PI / 2; o.position.x = -0.06; const q = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.007, 0.007), mat.metal); q.position.x = -0.03; out.moving.gear.add(o, q); trash.push(o.geometry, q.geometry) }
  }
  // 조종석 불빛
  const dome = new THREE.PointLight(fighter || heli ? 0x9fd0b0 : 0xffd9a8, 0, 3); dome.position.set(0.1, 0.5, 0.4); root.add(dome)
  let tick = 0
  out.frame = (f, ap, R, st, dt) => {
    const m = out.moving, ease = Math.min(1, dt * 12), A = f.ap, y = A?.n != null ? THREE.MathUtils.clamp(A.n * 0.8, -1, 1) : st.y, x = A?.p != null ? THREE.MathUtils.clamp(A.p * 4, -1, 1) : st.x
    out.sx = (out.sx ?? 0) + (x - (out.sx ?? 0)) * ease; out.sy = (out.sy ?? 0) + (y - (out.sy ?? 0)) * ease
    for (const k of ['yoke', 'yoke2']) if (m[k]) { m[k].col.rotation.z = out.sy * 0.12; m[k].wheel.rotation.x = out.sx * 1.2 }
    for (const k of ['stick', 'stick2']) if (m[k]) { m[k].rotation.z = out.sy * 0.22; m[k].rotation.x = out.sx * 0.22 }
    for (const k of ['coll', 'coll2']) if (m[k]) m[k].rotation.z = 0.06 + (f.ap?.thr ?? f.in.thr) * 0.4
    for (const d of dials) if (d.att) { d.face.rotation.z = R.bank; const t = d.face.material.map; t.offset.y = THREE.MathUtils.clamp(R.pitch * 0.45, -0.3, 0.3) } else { const v = [R.ias / 1000, (R.alt % 1000) / 1000, 0.75 + THREE.MathUtils.clamp(R.vs / 12000, -0.45, 0.45), f.n1 * 0.8, f.n1 * 0.62 + 0.1, R.alt / 100000, f.nz / 12 + 0.2, R.hdg / 360][d.i % 8]; d.nd.rotation.z = -v * 6.2832 }
    if (m.thr) m.thr.rotation.z = 0.5 - (f.ap?.thr ?? f.in.thr) * 0.95
    if (m.flap) m.flap.rotation.z = 0.45 - -f.in.flap * 0.4 - 0.4
    if (m.spoil) m.spoil.rotation.z = -0.35 + f.spoil * 0.8
    if (m.gear) m.gear.rotation.z = f.in.gear ? 0.5 : -0.5
    tick += 1
    const k = tick % (high ? 4 : 6) // 화면 하나씩 돌아가며 그린다
    if (k < 4 || tick < 4) {
      for (const i of tick < 4 ? [0, 1, 2, 3] : [k]) { g2.save(); g2.beginPath(); g2.rect(i * S, 0, S, S); g2.clip(); g2.translate(i * S, 0); if (i === 3) drawSys(g2, S, S, f, { x: out.sx, y: out.sy }); else (i === 0 ? drawPFD : i === 1 ? drawND : drawEng)(g2, S, S, f, ap, R, i === 1 ? st.range : undefined); g2.restore() }
      if (deck) { // 오토파일럿 조작판의 숫자 창: 속도, 방위, 상승률, 고도
        const H = S / 8, vals = [R.spd == null ? '---' : R.spd, R.hdgSel == null ? '---' : (Math.round(R.hdgSel) + 360) % 360, Math.round(R.vs / 100) * 100, R.altSel == null ? '-----' : R.altSel]
        g2.fillStyle = '#050607'; g2.fillRect(0, S, S * 4, H); g2.fillStyle = airbus ? '#ffb45a' : '#f3efe2'; g2.font = `600 ${H * 0.86}px "B612 Mono",Menlo,Consolas,monospace`; g2.textAlign = 'center'; g2.textBaseline = 'middle'; vals.forEach((v, i) => { g2.setTransform(2.5, 0, 0, 1, (i + 0.5) * S, S + H * 0.54); g2.fillText(typeof v === 'number' ? i === 1 ? String(Math.round(v)).padStart(3, '0') : Math.round(v) : v, 0, 0, S * 0.38) }); g2.setTransform(1, 0, 0, 1, 0, 0)
      }
      tex.needsUpdate = true
    }
  }
  out.setNight = (n) => { dome.intensity = n * 0.35; mat.panel.emissiveIntensity = 0.25 + n * 0.9; scr.color.setScalar(n > 0.7 ? 0.8 : 1.25) }
  out.dispose = () => trash.forEach((t) => t.dispose?.())
  return out
}
