// 위성 3D 모형(단위 m). +x 나아가는 쪽, -y 지구 쪽, ±z 태양전지판. 공개된 크기와 개념도에 보이는 큰 덩어리만 나타낸다.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
let kit = null
function mats() {
  if (kit) return kit
  // 태양전지: 짙은 남색 칸과 가는 은색 줄
  const cell = canvasTex(256, 256, (g, w) => { g.fillStyle = '#0a1330'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i += 1) for (let j = 0; j < 8; j += 1) { const v = Math.random() * 10; g.fillStyle = `rgb(${12 + v},${22 + v},${62 + v * 2})`; g.fillRect(i * 64 + 2, j * 32 + 1.5, 60, 29); g.fillStyle = 'rgba(150,170,205,.35)'; for (let k = 1; k < 4; k += 1) g.fillRect(i * 64 + k * 16, j * 32 + 1, 0.8, 30) } g.fillStyle = '#9aa7bd'; for (let i = 0; i < 4; i += 1) g.fillRect(i * 64, 0, 1.6, w) })
  // 금박 단열재: 불규칙하게 구겨진 높낮이
  const crumple = canvasTex(256, 256, (g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 520; i += 1) { const x = Math.random() * w, y = Math.random() * w, r = 6 + Math.random() * 26, a = Math.random() * 6.3, v = Math.random() > 0.5 ? 255 : 0; for (const [ox, oy] of [[0, 0], [w, 0], [0, w], [-w, 0], [0, -w]]) { const q = g.createLinearGradient(x + ox, y + oy, x + ox + Math.cos(a) * r, y + oy + Math.sin(a) * r); q.addColorStop(0, `rgba(${v},${v},${v},.34)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(x + ox, y + oy); for (let k = 0; k < 4; k += 1) g.lineTo(x + ox + Math.cos(a - 0.9 + k * 0.6) * r, y + oy + Math.sin(a - 0.9 + k * 0.6) * r); g.fill() } } }, false)
  const M = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 1, ...o })
  kit = {
    gold: M({ color: 0xd69a3a, metalness: 0.92, roughness: 0.34, bumpMap: crumple, bumpScale: 2.6 }), silver: M({ color: 0xc9ccd0, metalness: 0.9, roughness: 0.32, bumpMap: crumple, bumpScale: 2.4 }), black: M({ color: 0x15171a, metalness: 0.25, roughness: 0.55, bumpMap: crumple, bumpScale: 3 }),
    white: M({ color: 0xe8eaeb, metalness: 0.02, roughness: 0.55 }), panel: M({ map: cell, metalness: 0.35, roughness: 0.24 }), back: M({ color: 0x5c5348, metalness: 0.2, roughness: 0.7 }), metal: M({ color: 0xa6adb4, metalness: 0.95, roughness: 0.28 }), dark: M({ color: 0x090a0c, metalness: 0.1, roughness: 0.4 }),
    lens: M({ color: 0x1b2c58, metalness: 0.7, roughness: 0.06 }), mesh: M({ color: 0xd9b878, metalness: 0.75, roughness: 0.42, transparent: true, opacity: 0.72 }), tile: M({ color: 0x1d1f22, metalness: 0.02, roughness: 0.85 }), array: M({ color: 0xb9b29c, metalness: 0.15, roughness: 0.6 }),
  }
  return kit
}
class Kit {
  constructor() { this.p = {} }
  add(m, g, x = 0, y = 0, z = 0, r = [0, 0, 0]) { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))); g.translate(x, y, z); (this.p[m] ??= []).push(g); return this }
  /** 모서리를 깎은 상자. 무늬가 크기에 맞게 반복되도록 uv를 실제 길이로 바꾼다 */
  box(m, x, y, z, w, h, d, r) { const g = new THREE.BoxGeometry(w, h, d), n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < u.count; i += 1) { const a = Math.abs(n.getX(i)) > 0.5 ? [d, h] : Math.abs(n.getY(i)) > 0.5 ? [w, d] : [w, h]; u.setXY(i, u.getX(i) * a[0] / 1.6, u.getY(i) * a[1] / 1.6) } return this.add(m, g, x, y, z, r) }
  cyl(m, x, y, z, r0, r1, l, ax = 'y', seg = 32, open = false) { const g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, open), u = g.attributes.uv; for (let i = 0; i < u.count; i += 1) u.setXY(i, u.getX(i) * r0 * 4, u.getY(i) * l / 1.6); return this.add(m, g, x, y, z, ax === 'x' ? [0, 0, -Math.PI / 2] : ax === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]) }
  rod(m, a, b, r = 0.025) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.applyQuaternion(q); const c = A.add(B).multiplyScalar(0.5); return this.add(m, g, c.x, c.y, c.z) }
  /** 접시 안테나. 오목한 쪽이 dir을 본다. ribs: 우산살 수 */
  dish(m, x, y, z, R, depth, r = [0, 0, 0], { ribs = 0, feed = true, f = 0.75 } = {}) {
    const M4 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(x, y, z), put = (k, g) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(M4); (this.p[k] ??= []).push(g) }
    const pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(Math.max(0.001, R * i / 12), -depth * (i / 12) ** 2)); put(m, new THREE.LatheGeometry(pts, ribs ? ribs * 2 : 48)); const rim = new THREE.TorusGeometry(R, R * 0.008, 6, 64); rim.rotateX(Math.PI / 2); rim.translate(0, -depth, 0); put('metal', rim)
    for (let i = 0; i < ribs; i += 1) { const a = i / ribs * Math.PI * 2; for (let k = 0; k < 6; k += 1) { const u = k / 6, v = (k + 1) / 6, A = new THREE.Vector3(Math.cos(a) * R * u, -depth * u * u + 0.02, Math.sin(a) * R * u), B = new THREE.Vector3(Math.cos(a) * R * v, -depth * v * v + 0.02, Math.sin(a) * R * v), g = new THREE.CylinderGeometry(R * 0.006, R * 0.006, A.distanceTo(B), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); put('metal', g) } }
    if (feed) { const h = R * f * 1.1; for (let i = 0; i < 3; i += 1) { const a = i / 3 * Math.PI * 2 + 0.4, A = new THREE.Vector3(Math.cos(a) * R * 0.72, -depth * 0.52, Math.sin(a) * R * 0.72), B = new THREE.Vector3(0, -h, 0), g = new THREE.CylinderGeometry(R * 0.008, R * 0.008, A.distanceTo(B), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); put('metal', g) } const g = new THREE.CylinderGeometry(R * 0.09, R * 0.12, R * 0.14, 20); g.translate(0, -h, 0); put('white', g) }
    return this
  }
  /** 태양전지 날개: s 쪽(±1)으로 n장. 해를 보도록 tilt만큼 돌린다. 반환값 없음 */
  wing(s, z0, w, len, n, { y = 0, x = 0, tilt = 0.6, gap = 0.12, ax = 'z' } = {}) {
    const put = (m, g, d) => { g = g.index ? g.toNonIndexed() : g; g.rotateZ(tilt); g.translate(x, y, d); if (ax === 'x') g.rotateY(Math.PI / 2); (this.p[m] ??= []).push(g) }
    for (let i = 0; i < n; i += 1) {
      const c = s * (z0 + gap + len / 2 + i * (len + gap * 0.5)), g = new THREE.BoxGeometry(w, 0.035, len), u = g.attributes.uv, N = g.attributes.normal; for (let k = 0; k < u.count; k += 1) if (Math.abs(N.getY(k)) > 0.5) u.setXY(k, u.getX(k) * Math.max(1, Math.round(w / 0.8)), u.getY(k) * Math.max(1, Math.round(len / 0.8)))
      put('panel', g, c); const b = new THREE.BoxGeometry(w * 0.985, 0.02, len * 0.985); b.translate(0, -0.03, 0); put('back', b, c); for (const e of [-1, 1]) { const q = new THREE.BoxGeometry(w * 1.01, 0.05, 0.03); put('metal', q, c + e * len / 2) }
    }
    const h = new THREE.CylinderGeometry(0.035, 0.035, gap + 0.3, 10); h.rotateX(Math.PI / 2); put('metal', h, s * (z0 + gap / 2)); return this
  }
  star(x, y, z, r = [0.6, 0, 0.4], k = 1) { return this.add('black', new THREE.CylinderGeometry(0.14 * k, 0.1 * k, 0.32 * k, 18, 1, true), x, y, z, r).add('white', new THREE.CylinderGeometry(0.09 * k, 0.09 * k, 0.12 * k, 14), x, y, z, r) }
  done() { const g = new THREE.Group(), M = mats(); for (const [k, l] of Object.entries(this.p)) { const m = new THREE.Mesh(mergeGeometries(l), M[k]); m.castShadow = m.receiveShadow = true; g.add(m); l.forEach((q) => q.dispose()) } return g }
}
/** 정지궤도 통신위성 몸통: 긴 상자, 양옆 긴 날개, 접시들 */
function comsat({ w = 2.4, h = 4.2, d = 2.2, pw = 2.3, pl = 3.1, n = 4, body = 'gold', dishes = 'side', deck = 4 }) {
  const k = new Kit().box(body, 0, 0, 0, w, h, d).box('white', 0, 0, d / 2 + 0.02, w * 0.92, h * 0.86, 0.03).box('white', 0, 0, -d / 2 - 0.02, w * 0.92, h * 0.86, 0.03).box('silver', 0, -h / 2 - 0.12, 0, w * 0.94, 0.24, d * 0.94)
  for (const s of [1, -1]) k.wing(s, d / 2, pw, pl, n, { gap: 0.9, tilt: -0.7 })
  k.cyl('metal', 0, h / 2 + 0.12, 0, 0.55, 0.6, 0.24).cyl('dark', 0, h / 2 + 0.45, 0, 0.16, 0.42, 0.6)
  if (dishes === 'side') for (const s of [1, -1]) { k.dish('white', s * (w / 2 + 1.35), -h * 0.32, 0, 1.25, 0.32, [0, 0, s * 0.35], { feed: false }).rod('metal', [s * w / 2, -h * 0.4, 0], [s * (w / 2 + 1.0), -h * 0.36, 0], 0.05) }
  for (let i = 0; i < deck; i += 1) { const a = i / deck * 6.28 + 0.5; k.cyl('gold', Math.cos(a) * w * 0.27, -h / 2 - 0.5, Math.sin(a) * d * 0.27, 0.2, 0.1, 0.55) }
  k.star(w * 0.36, h / 2 + 0.15, d * 0.3); return k
}
/** 망원경형: 앞뒤로 긴 원통이 땅을 본다 */
function scope({ r, l, hood = 0.3, pw, pl, n = 1, wings = 2, body = 'silver', bus = 1.15, by = 0.32 }) {
  const k = new Kit(), bl = l * by
  k.cyl(body, 0, 0, 0, r, r, l, 'y', 40).cyl('black', 0, -l / 2 - l * hood * 0.5, 0, r * 1.02, r * 1.0, l * hood, 'y', 40, true).cyl('dark', 0, -l * 0.42, 0, r * 0.9, r * 0.9, 0.06, 'y', 40).cyl('lens', 0, -l * 0.44, 0, r * 0.8, r * 0.8, 0.04, 'y', 40).cyl('black', 0, -l / 2 - l * hood * 0.55, 0, r * 0.22, r * 0.22, r * 0.4)
  for (let i = 0; i < 4; i += 1) { const a = i * Math.PI / 2 + 0.5; k.rod('metal', [Math.cos(a) * r * 0.98, -l / 2 - l * hood * 0.55, Math.sin(a) * r * 0.98], [0, -l / 2 - l * hood * 0.55, 0], r * 0.025) }
  k.cyl('gold', 0, l / 2 - bl / 2, 0, r * bus, r * bus, bl, 'y', 8).cyl('metal', 0, l / 2 + 0.08, 0, r * 0.8, r * 0.7, 0.16).cyl('dark', 0, l / 2 + 0.3, 0, r * 0.12, r * 0.4, 0.42)
  if (wings === 2) for (const s of [1, -1]) k.wing(s, r * bus, pw, pl, n, { y: l / 2 - bl / 2, tilt: -0.7, gap: r * 0.5 })
  else for (let i = 0; i < wings; i += 1) { const q = new Kit().wing(1, r * bus, pw, pl, n, { y: l / 2 - bl * 0.7, tilt: Math.PI * 0.02, gap: r * 0.3 }); for (const [m, L] of Object.entries(q.p)) for (const g of L) { g.rotateY(i / wings * Math.PI * 2 + 0.5); (k.p[m] ??= []).push(g) } }
  k.star(r * bus * 0.85, l / 2 - bl * 0.6, r * bus * 0.6, [0.5, 0, 0.9], Math.min(1.4, r)); k.star(-r * bus * 0.85, l / 2 - bl * 0.6, r * bus * 0.6, [0.5, 0, -0.9], Math.min(1.4, r)); return k
}
/** 항법위성: 땅 쪽 판에 나선 안테나가 다닥다닥 */
function navsat({ w, h, d, pw, pl, n, body = 'gold', helix = 12, ring = true, face = 'black', refl = 0 }) {
  const k = new Kit().box(body, 0, 0, 0, w, h, d).box(face, 0, -h / 2 - 0.05, 0, w * 0.98, 0.1, d * 0.98); for (const s of [1, -1]) k.wing(s, d / 2, pw, pl, n, { gap: 0.55, tilt: -0.7 }).box('white', 0, 0, s * (d / 2 + 0.015), w * 0.8, h * 0.75, 0.02)
  const R = Math.min(w, d) * 0.36; for (let i = 0; i < helix; i += 1) { const inner = i < helix / 3, a = i / (inner ? helix / 3 : helix * 2 / 3) * 6.283, r = inner ? R * 0.38 : R; k.cyl(ring ? 'white' : 'gold', Math.cos(a) * r, -h / 2 - 0.42, Math.sin(a) * r, R * 0.13, R * 0.1, 0.68, 'y', 12) }
  if (refl) k.cyl('metal', w * 0.36, -h / 2 - 0.16, d * 0.36, 0.16, 0.16, 0.12); k.cyl('metal', 0, h / 2 + 0.1, 0, 0.3, 0.34, 0.2).cyl('dark', 0, h / 2 + 0.34, 0, 0.1, 0.24, 0.32).star(w * 0.35, h / 2 + 0.1, -d * 0.3, [0.4, 0, 0.3], 0.8); return k
}
/** 접시형 레이더 위성 */
function dishSar({ R, ribs, bw, bh, pw, pl, n, mesh = 'mesh', feedLen = 0.8, body = 'gold', two = true, depth = 0.26 }) {
  const k = new Kit().box(body, 0, bh / 2 + 0.3, 0, bw, bh, bw).cyl('metal', 0, 0.16, 0, bw * 0.4, bw * 0.3, 0.4).dish(mesh, 0, 0, 0, R, R * depth, [0, 0, 0], { ribs, f: feedLen })
  for (const s of two ? [1, -1] : [1]) k.wing(s, bw / 2, pw, pl, n, { y: bh * 0.75, tilt: -0.5, gap: 0.4 }); k.star(bw * 0.4, bh + 0.35, bw * 0.3).box('white', bw / 2 + 0.02, bh / 2 + 0.3, 0, 0.03, bh * 0.7, bw * 0.7); return k
}
/** 판형 레이더 위성: 나아가는 쪽으로 긴 판 */
function plateSar({ len, wide, bw, bh, bl, pw, pl, n, seg = 4, body = 'gold', roll = -0.5 }) {
  const k = new Kit().box(body, 0, bh * 0.5 + 0.2, 0, bl, bh, bw); for (let i = 0; i < seg; i += 1) { const x = (i - (seg - 1) / 2) * len / seg; k.box('array', x, -0.05, 0, len / seg * 0.97, 0.1, wide).box('metal', x, 0.04, 0, len / seg * 0.9, 0.06, wide * 0.8); for (let j = 1; j < 4; j += 1) k.box('back', x, -0.105, (j / 4 - 0.5) * wide, len / seg * 0.95, 0.012, 0.02) }
  for (const s of [1, -1]) { k.rod('metal', [s * bl * 0.45, bh * 0.4, 0], [s * len * 0.42, 0.05, 0], 0.04); k.wing(s, bw / 2, pw, pl, n, { y: bh * 0.8, tilt: roll, gap: 0.5 }) } k.star(bl * 0.3, bh + 0.35, bw * 0.3); return k
}
function x37() {
  // 납작한 배, 둥근 등, 짧은 삼각날개, V자 꼬리. 짐칸을 열고 태양전지판 하나를 편 모습
  const k = new Kit(), L = 8.9, st = [[0, 0.05, 0.05, 0.05], [0.25, 0.42, 0.3, 0.28], [0.9, 0.78, 0.62, 0.45], [1.8, 0.95, 0.92, 0.52], [3, 1.0, 1.05, 0.55], [7.2, 1.0, 1.05, 0.55], [8.4, 0.9, 0.9, 0.5], [8.9, 0.8, 0.78, 0.45]]
  const top = [], bot = [], n = 24, ring = ([d, w, t, b]) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [L / 2 - d, s >= 0 ? s ** 0.9 * t : -((-s) ** 0.45) * b, Math.sign(c) * Math.abs(c) ** (s >= 0 ? 0.75 : 0.5) * w] })
  const R = st.map(ring), quad = (o, a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < R.length - 1; i += 1) for (let j = 0; j < n; j += 1) { const o = j < n / 2 ? top : bot; if (o === top && i >= 4 && i < 5 && j > 3 && j < 8) continue; quad(o, R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]) }
  const G = (a) => { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(a.length / 3 * 2).fill(0), 2)); if (a.length > 400) g = mergeVertices(g, 1e-3); g.computeVertexNormals(); return g }
  k.add('white', G(top)).add('tile', G(bot))
  const slab = (m, p, t, up = [0, 1, 0]) => { const o = [], a = p.map((q) => q.map((v, i) => v + up[i] * t)), b = p.map((q) => q.map((v, i) => v - up[i] * t)); quad(o, ...a); quad(o, ...b); for (let i = 0; i < 4; i += 1) quad(o, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]); k.add(m, G(o)) }
  for (const s of [1, -1]) { slab('tile', [[1.2, -0.38, s * 0.9], [-3.2, -0.38, s * 0.9], [-3.2, -0.3, s * 2.27], [-1.7, -0.3, s * 2.27]], 0.07); slab('white', [[1.0, -0.3, s * 0.9], [-3.1, -0.3, s * 0.9], [-3.1, -0.22, s * 2.24], [-1.7, -0.22, s * 2.24]], 0.03); slab('white', [[-2.9, 0.6, s * 0.62], [-4.3, 0.6, s * 0.62], [-4.7, 1.95, s * 1.75], [-4.0, 1.95, s * 1.75]], 0.05, [0, 0.64, -s * 0.77]); slab('white', [[1.45, 0.98, s * 0.5], [-1.0, 0.98, s * 0.5], [-1.0, 1.3, s * 1.35], [1.45, 1.3, s * 1.35]], 0.02) }
  k.box('gold', 0.2, 0.55, 0, 2.3, 0.7, 0.9).cyl('dark', -L / 2 - 0.2, 0.15, 0, 0.36, 0.2, 0.45, 'x').box('dark', L / 2 - 1.6, 0.86, 0, 0.25, 0.05, 0.5, [0, 0, -0.5]); k.rod('metal', [0.2, 0.9, 0], [0.2, 2.2, 0], 0.04); k.wing(1, 0, 1.6, 1.7, 3, { x: 0.2, y: 2.2, tilt: 0.3, gap: 0.15 }); return k
}
export const BUILD = {
  k425eo: () => scope({ r: 0.62, l: 2.4, hood: 0.34, pw: 1.1, pl: 2.1, wings: 3, body: 'black', bus: 1.35, by: 0.42 }),
  k425sar: () => dishSar({ R: 2.5, ribs: 24, bw: 1.2, bh: 1.5, pw: 1.1, pl: 1.6, n: 2, mesh: 'silver', depth: 0.22 }),
  kompsat3a: () => scope({ r: 0.78, l: 2.6, hood: 0.32, pw: 1.15, pl: 2.6, wings: 3, body: 'gold', bus: 1.24, by: 0.36 }),
  anasis2: () => comsat({ w: 2.4, h: 5.2, d: 2.6, pw: 2.5, pl: 3.6, n: 4 }),
  kh11: () => { const k = scope({ r: 1.55, l: 13, hood: 0.26, pw: 4.2, pl: 5.4, n: 2, body: 'silver', bus: 1.36, by: 0.26 }); k.dish('white', 0, 7.6, 3.1, 0.9, 0.25, [Math.PI * 0.85, 0, 0]).rod('metal', [0, 6.2, 1.9], [0, 7.6, 3.0], 0.06); k.add('silver', new THREE.CylinderGeometry(1.6, 1.6, 0.1, 36), 2.5, -11.2, 0, [0, 0, -1.0]); return k },
  lacrosse: () => { const k = dishSar({ R: 4.6, ribs: 18, bw: 3, bh: 5.5, pw: 4.4, pl: 6.4, n: 3, body: 'gold' }); return k },
  sbirs: () => { const k = comsat({ w: 2.3, h: 3.6, d: 2.3, pw: 2.3, pl: 2.7, n: 3, body: 'black', dishes: 'none', deck: 0 }); k.box('gold', 0, -2.2, 0, 1.9, 0.6, 1.9).cyl('white', 0.5, -3.0, 0.35, 0.5, 0.42, 1.5).cyl('dark', 0.5, -3.76, 0.35, 0.36, 0.36, 0.05).cyl('silver', -0.55, -2.9, -0.4, 0.42, 0.36, 1.2).cyl('lens', -0.55, -3.52, -0.4, 0.3, 0.3, 0.04).box('white', 0, -2.7, 1.5, 2.6, 2.3, 0.06, [0.25, 0, 0]).dish('white', -1.9, -1.4, 0.4, 0.75, 0.2, [0, 0, -0.4]).dish('white', 1.9, -1.2, -0.5, 0.6, 0.16, [0, 0, 0.5]); return k },
  gps3: () => { const k = navsat({ w: 2.46, h: 3.4, d: 1.78, pw: 2.0, pl: 2.9, n: 2, body: 'silver', helix: 12, refl: 1 }); k.rod('metal', [1.1, -1.8, 0.7], [1.1, -3.1, 0.7], 0.03); return k },
  aehf: () => { const k = comsat({ w: 2.4, h: 4.6, d: 2.3, pw: 2.5, pl: 3.1, n: 5, dishes: 'side', deck: 6, body: 'black' }); for (const s of [1, -1]) k.dish('gold', s * 0.95, -3.3, s * 0.8, 0.7, 0.2, [s * 0.3, 0, s * 0.2]).rod('metal', [s * 0.7, -2.4, s * 0.6], [s * 0.95, -3.2, s * 0.8], 0.05); return k },
  x37b: x37,
  kondor: () => dishSar({ R: 3, ribs: 16, bw: 1.0, bh: 1.7, pw: 1.0, pl: 1.7, n: 2, depth: 0.32 }),
  eks: () => { const k = comsat({ w: 2.0, h: 3.0, d: 2.0, pw: 1.8, pl: 2.4, n: 4, body: 'silver', dishes: 'none', deck: 0 }); k.cyl('black', 0, -2.6, 0, 0.75, 0.62, 2.0, 'y', 32, true).cyl('lens', 0, -2.4, 0, 0.6, 0.6, 0.05).cyl('gold', 0, -1.65, 0, 0.9, 0.85, 0.35).dish('white', 1.7, -1.1, 0, 0.7, 0.2, [0, 0, 0.6]).rod('metal', [1.0, -0.9, 0], [1.6, -1.0, 0], 0.05); return k },
  glonass: () => { const k = navsat({ w: 1.5, h: 2.6, d: 1.5, pw: 1.9, pl: 2.2, n: 2, body: 'silver', helix: 15, ring: false, face: 'white', refl: 1 }); k.rod('metal', [-0.6, -1.4, 0], [-0.6, -3.4, 0], 0.03); return k },
  gaofen3: () => plateSar({ len: 15, wide: 1.4, bw: 1.6, bh: 1.7, bl: 2.4, pw: 2.0, pl: 2.6, n: 3 }),
  beidou3: () => navsat({ w: 1.9, h: 2.2, d: 1.6, pw: 1.6, pl: 1.9, n: 3, body: 'gold', helix: 9, face: 'silver', refl: 1 }),
  igs: () => scope({ r: 0.72, l: 3.1, hood: 0.26, pw: 1.8, pl: 1.7, n: 2, body: 'gold', bus: 1.5, by: 0.48 }),
  qzss: () => { const k = comsat({ w: 2.4, h: 4.6, d: 2.4, pw: 2.6, pl: 3.0, n: 3, dishes: 'none', deck: 0, body: 'gold' }); k.cyl('white', 0, -2.85, 0, 0.98, 0.9, 0.75, 'y', 40).dish('white', 1.9, -1.6, 0, 0.55, 0.15, [0, 0, 0.4]); return k },
  cso: () => { const k = scope({ r: 0.95, l: 3.3, hood: 0.34, pw: 1.7, pl: 2.8, wings: 3, body: 'black', bus: 1.35, by: 0.4 }); return k },
  sarlupe: () => { const k = new Kit().box('gold', 0, 0.7, 0, 1.2, 1.3, 1.9).dish('white', 0, 0, 0.35, 1.5, 0.42, [0, 0, 0], { f: 0.7 }).wing(-1, 0.95, 1.9, 1.3, 2, { y: 1.2, tilt: 0.15, gap: 0.2 }).star(0.45, 1.45, 0.4); return k },
  galileo: () => { const k = navsat({ w: 2.5, h: 1.2, d: 1.1, pw: 1.1, pl: 1.55, n: 4, body: 'gold', helix: 0, face: 'white' }); k.cyl('white', -0.35, -0.72, 0, 0.62, 0.62, 0.14, 'y', 40).cyl('black', 0.75, -0.76, 0, 0.32, 0.36, 0.26).box('metal', 1.12, -0.7, 0, 0.22, 0.1, 0.8); return k },
  ofek: () => dishSar({ R: 1.4, ribs: 12, bw: 0.8, bh: 1.3, pw: 0.95, pl: 1.7, n: 1, depth: 0.3 }),
  mrk1: () => { const k = new Kit().cyl('gold', 0, 0, 0, 0.42, 0.42, 1.3, 'y', 6).cyl('black', 0, -0.78, 0, 0.26, 0.24, 0.28, 'y', 28, true).cyl('lens', 0, -0.7, 0, 0.22, 0.22, 0.03); for (let i = 0; i < 4; i += 1) { const q = new Kit().wing(1, 0.38, 0.55, 0.95, 1, { y: 0.55, tilt: 0.02, gap: 0.08 }); for (const [m, L] of Object.entries(q.p)) for (const g of L) { g.rotateY(i * Math.PI / 2 + 0.52); (k.p[m] ??= []).push(g) } } return k },
}
const cache = new Map()
export function satModel(id) {
  if (cache.has(id)) return cache.get(id)
  if (cache.size > 5) { const [k, g] = cache.entries().next().value; g.traverse((o) => o.geometry?.dispose()); cache.delete(k) }
  const g = BUILD[id]().done(), b = new THREE.Box3().setFromObject(g); g.userData = { size: b.getSize(new THREE.Vector3()), c: b.getCenter(new THREE.Vector3()) }; cache.set(id, g); return g
}
