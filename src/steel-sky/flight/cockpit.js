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

export function buildCockpit(craft, { high = true } = {}) {
  const root = new THREE.Group(), trash = [], fighter = craft.ext && !craft.heli, heli = !!craft.heli, airbus = craft.maker === 'airbus'
  const M = (o) => { const m = new THREE.MeshStandardMaterial({ envMapIntensity: 0.5, ...o }); trash.push(m); return m }
  const [sw, swe] = grid(); trash.push(sw, swe)
  const tone = fighter || heli ? 0x3a3f42 : airbus ? 0x5a6f80 : craft.id === 'b789' || craft.id === 'b77w' || craft.id === 'b748' ? 0x8a8473 : 0x7d8078
  const mat = {
    trim: M({ color: tone, roughness: 0.82 }), dark: M({ color: 0x17191b, roughness: 0.9 }), black: M({ color: 0x090a0b, roughness: 0.55 }), metal: M({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 }),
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
  for (const k of ['trim', 'dark', 'panel']) mat[k].side = THREE.DoubleSide

  // ---- 화면 ----
  const S = high ? 512 : 384
  const cv = document.createElement('canvas'); cv.width = S * 3; cv.height = S; const g2 = cv.getContext('2d')
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter
  const scr = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); const glare = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.12, transparent: true, opacity: 0.1, envMapIntensity: 1.2, depthWrite: false }); trash.push(tex, scr, glare)
  const screens = new THREE.Group(); root.add(screens)
  const screen = (i, x, y, z, w, h, tilt, yaw = 0) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < uv.count; k += 1) uv.setX(k, (i + uv.getX(k)) / 3)
    const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(0, -Math.PI / 2 + yaw, 0); const q = new THREE.Mesh(g, scr); q.rotation.x = -tilt; o.add(q); const l = new THREE.Mesh(g, glare); l.rotation.x = -tilt; l.position.z = 0.002; o.add(l); screens.add(o); trash.push(g)
    const e = new THREE.Mesh(new RoundedBoxGeometry(w + 0.024, h + 0.024, 0.02, 2, 0.006), mat.black); e.rotation.x = -tilt; e.position.set(0, -Math.sin(tilt) * 0.012, -0.012); o.add(e); trash.push(e.geometry)
  }
  const out = { root, moving: {} }
  const mv = (parent, p) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); return g }

  if (!fighter && !heli) {
    const C = 0.52 // 기체 가운데
    // 창틀: 앞 유리 두 장과 옆 창. 왼쪽을 만들고 가운데를 기준으로 뒤집는다
    const F = (p) => [p[0], p[1], 2 * C - p[2]]
    const cb = [1.2, -0.2, C], ct = [0.78, 0.5, C], lb = [0.93, -0.2, -0.42], lt = [0.58, 0.46, -0.32], sb = [0.12, -0.2, -0.78], st = [0.05, 0.42, -0.6], rb = [-0.45, -0.2, -0.84], rt = [-0.45, 0.4, -0.64]
    bar(cb, ct, 0.075, 0.05)
    for (const f of [(p) => p, F]) {
      bar(f(lb), f(lt), 0.075, 0.05); bar(f(sb), f(st), 0.07, 0.05); bar(f(cb), f(lb), 0.09, 0.06); bar(f(ct), f(lt), 0.1, 0.07); bar(f(lb), f(sb), 0.08, 0.06); bar(f(lt), f(st), 0.1, 0.07); bar(f(sb), f(rb), 0.08, 0.06); bar(f(st), f(rt), 0.1, 0.07); bar(f(rb), f(rt), 0.25, 0.05)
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
    rbox(0.755, -0.185, C, 0.1, 0.088, 0.66, 'trim', [0, 0, 0.1], 0.012)
    const mcp = mv(root, [0.7, -0.183, C]); for (let i = 0; i < 6; i += 1) { cyl(0.697, -0.2, C - 0.25 + i * 0.1, 0.0125, 0.0145, 0.026, 'black', [0, 0, Math.PI / 2]); box(0.7025, -0.168, C - 0.25 + i * 0.1, 0.004, 0.022, 0.058, 'black') } void mcp
    out.mcpAt = [0.7, C]
    // 주 계기판
    const t = 0.2
    box(0.86, -0.47, C, 0.04, 0.46, 1.86, 'trim', [0, 0, -t]); quad([0.84, -0.7, C - 0.93], [0.84, -0.7, C + 0.93], [0.95, -1.25, C + 0.93], [0.95, -1.25, C - 0.93], 'dark')
    const X = 0.832, w = airbus ? 0.235 : 0.25, big = craft.id === 'b789' || craft.id === 'a359'
    if (big) { screen(0, X, -0.42, -0.1, 0.27, 0.27, t); screen(1, X, -0.42, 0.185, 0.27, 0.27, t); screen(2, X, -0.42, C, 0.27, 0.27, t); screen(1, X, -0.42, 2 * C - 0.185, 0.27, 0.27, t); screen(0, X, -0.42, 2 * C + 0.1, 0.27, 0.27, t) } else { screen(0, X, -0.41, -0.09, w, w, t); screen(1, X, -0.41, 0.17, w, w, t); screen(2, X, -0.41, C, w * 0.96, w * 0.96, t); screen(1, X, -0.41, 2 * C - 0.17, w, w, t); screen(0, X, -0.41, 2 * C + 0.09, w, w, t) }
    // 바퀴 손잡이
    out.moving.gear = mv(root, [0.82, -0.42, C + 0.17]); { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 24), mat.white); o.rotation.x = Math.PI / 2; o.position.set(-0.07, 0, 0); const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.008), mat.metal); s.position.x = -0.035; out.moving.gear.add(o, s); trash.push(o.geometry, s.geometry) }
    // 가운데 받침대
    rbox(0.42, -0.79, C, 0.95, 0.34, 0.4, 'trim', [0, 0, 0.12], 0.02); { const g = new THREE.PlaneGeometry(0.88, 0.36); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 0.9); g.rotateX(-Math.PI / 2); put(g, 'panel', [0.4, -0.612, C], [0, 0, 0.12]) }
    screen(2, 0.63, -0.565, C - 0.1, 0.13, 0.1, 1.2); screen(1, 0.63, -0.565, C + 0.1, 0.13, 0.1, 1.2)
    const n = craft.id === 'a388' || craft.id === 'b748' || craft.id === 'c17' || craft.id === 'c130' ? 4 : 2
    out.moving.thr = mv(root, [0.38, -0.66, C]); for (let i = 0; i < n; i += 1) { const z = (i - (n - 1) / 2) * (n > 2 ? 0.035 : 0.05); const s = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.012), mat.metal), k = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.045, n > 2 ? 0.031 : 0.045, 2, 0.01), airbus ? mat.white : mat.black); s.position.set(0, 0.08, z); k.position.set(0, 0.17, z); out.moving.thr.add(s, k); trash.push(s.geometry, k.geometry) }
    out.moving.flap = mv(root, [0.3, -0.655, C + 0.14]); { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.01), mat.metal), k = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.02, 0.05, 2, 0.006), mat.white); s.position.y = 0.055; k.position.y = 0.115; out.moving.flap.add(s, k); trash.push(s.geometry, k.geometry) }
    out.moving.spoil = mv(root, [0.3, -0.655, C - 0.14]); { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.01), mat.metal), k = new THREE.Mesh(new RoundedBoxGeometry(0.028, 0.03, 0.03, 2, 0.006), mat.black); s.position.y = 0.05; k.position.y = 0.105; out.moving.spoil.add(s, k); trash.push(s.geometry, k.geometry) }
    // 머리 위 판
    { const g = new THREE.PlaneGeometry(0.95, 0.62); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 1.5); g.rotateX(Math.PI / 2); put(g, 'panel', [0.02, 0.665, C], [0, 0, -0.18]) }
    box(-0.2, -1.32, C, 2.9, 0.04, 2.6, 'dark')
    // 의자
    for (const z of [0, 2 * C]) { rbox(-0.32, -0.42, z, 0.14, 0.86, 0.48, 'seat', [0, 0, 0.1], 0.05); rbox(-0.08, -0.82, z, 0.5, 0.13, 0.5, 'seat', undefined, 0.05); if (z) rbox(-0.36, 0.12, z, 0.1, 0.2, 0.28, 'seat', [0, 0, 0.1], 0.04) }
    flush(root)
    // 요크 또는 사이드스틱
    if (airbus) { for (const z of [-0.5, 2 * C + 0.5]) { put(new RoundedBoxGeometry(0.42, 0.12, 0.2, 2, 0.03), 'trim', [0.28, -0.56, z]) } const s = out.moving.stick = mv(root, [0.33, -0.5, -0.5]); flush(root); put(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 18), 'black', [0, 0.02, 0]); put(new RoundedBoxGeometry(0.045, 0.15, 0.042, 3, 0.02), 'black', [0.004, 0.11, 0], [0, 0, -0.12]); put(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10), 'red', [-0.022, 0.165, 0], [0, 0, 1.4]); flush(s) } else for (const [i, z] of [0, 2 * C].entries()) {
      const b = mv(root, [0.62, -1.0, z]); put(new THREE.CylinderGeometry(0.03, 0.035, 0.5, 14), 'black', [0, 0.25, 0]); flush(b); const y = mv(b, [-0.05, 0.52, 0])
      put(new RoundedBoxGeometry(0.05, 0.075, 0.13, 3, 0.02), 'black', [0, 0, 0]); for (const k of [-1, 1]) { put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.01, k * 0.05), V(-0.005, -0.02, k * 0.11), V(-0.01, 0.015, k * 0.15), V(-0.018, 0.085, k * 0.152), V(-0.025, 0.12, k * 0.135)]), 18, 0.0145, 10), 'black') } put(new THREE.PlaneGeometry(0.05, 0.03), 'white', [-0.0265, 0.005, 0], [0, -Math.PI / 2, 0]); flush(y); out.moving[i ? 'yoke2' : 'yoke'] = { col: b, wheel: y }
    }
  } else {
    // ---- 전투기·헬리콥터 ----
    const w = heli ? 0.62 : craft.id === 'b2' ? 0.7 : 0.44
    const arc = (x, y0, h, wd, r, m = 'dark') => { const pts = []; for (let i = 0; i <= 14; i += 1) { const a = Math.PI * i / 14; pts.push(V(x - Math.sin(a) * 0.08, y0 + Math.sin(a) ** 0.8 * h, -Math.cos(a) * wd)) } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 34, r, 8), m) }
    if (!heli) { if (!['f22', 'f16'].includes(craft.id)) arc(0.62, -0.2, 0.55, w * 1.12, 0.021); arc(-0.32, -0.2, 0.62, w * 1.15, 0.03) } else { for (const k of [-1, 1]) { bar([1.0, -0.3, k * 0.42], [0.35, 0.62, k * 0.36], 0.05, 0.04, 'dark'); bar([0.35, 0.62, k * 0.36], [-0.7, 0.62, k * 0.4], 0.06, 0.04, 'dark'); bar([0.1, -0.35, k * 0.66], [0.02, 0.6, k * 0.44], 0.045, 0.04, 'dark'); bar([1.0, -0.3, k * 0.42], [-0.7, -0.36, k * 0.7], 0.06, 0.05, 'dark') } bar([0.35, 0.62, -0.36], [0.35, 0.62, 0.36], 0.06, 0.04, 'dark'); quad([0.33, 0.64, -0.4], [0.33, 0.64, 0.4], [-0.8, 0.64, 0.44], [-0.8, 0.64, -0.44], 'dark') }
    // 창턱과 옆 콘솔
    for (const k of [-1, 1]) { rbox(0.1, -0.23, k * w * 1.12, 1.5, 0.05, 0.05, 'dark', undefined, 0.02); quad([0.85, -0.23, k * w * 1.1], [-0.6, -0.23, k * w * 1.14], [-0.6, -0.95, k * w * 1.05], [0.85, -0.95, k * w * 0.95], 'trim'); const g = new THREE.PlaneGeometry(1.1, 0.2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 0.45); g.rotateX(-Math.PI / 2); put(g, 'panel', [0.14, -0.49, k * (w - 0.07)]); rbox(0.14, -0.6, k * (w - 0.07), 1.1, 0.21, 0.2, 'trim', undefined, 0.01) }
    // 계기판
    rbox(0.74, -0.235, 0, 0.34, 0.055, w * 1.9, 'dark', [0, 0, 0.04], 0.025); box(0.72, -0.46, 0, 0.04, 0.42, w * 1.9, 'dark', [0, 0, -0.16])
    const X = 0.692
    if (craft.id === 'f35' || craft.id === 'f15ex' || craft.id === 'kf21') { screen(0, X, -0.405, -0.2, 0.2, 0.24, 0.16); screen(1, X, -0.405, 0.005, 0.2, 0.24, 0.16); screen(2, X, -0.405, 0.21, 0.2, 0.24, 0.16) } else { screen(0, X, -0.38, -0.215, 0.18, 0.18, 0.16); screen(2, X, -0.38, 0.215, 0.18, 0.18, 0.16); screen(1, X, -0.44, 0, 0.2, 0.2, 0.16); rbox(0.69, -0.285, 0, 0.05, 0.075, 0.2, 'black', undefined, 0.01) }
    // 앞유리 계기 받침
    if (!heli && craft.id !== 'f35' && craft.id !== 'b2') { rbox(0.6, -0.2, 0, 0.16, 0.07, 0.15, 'black', undefined, 0.02); for (const k of [-1, 1]) bar([0.56, -0.19, k * 0.085], [0.62, -0.03, k * 0.085], 0.007, 0.008, 'black'); const g = new THREE.PlaneGeometry(0.17, 0.21); const m = new THREE.MeshStandardMaterial({ color: 0x9fd8c0, transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }); const o = new THREE.Mesh(g, m); o.position.set(0.59, -0.085, 0); o.rotation.set(0, -Math.PI / 2, 0); o.rotateX(-0.28); root.add(o); trash.push(g, m) }
    rbox(0.2, -0.98, 0, 2, 0.05, 1.5, 'dark'); rbox(-0.34, -0.4, 0, 0.12, 0.9, 0.44, 'seat', [0, 0, 0.14], 0.05)
    flush(root)
    const side = ['f16', 'f35', 'f22'].includes(craft.id), s = out.moving.stick = mv(root, side ? [0.34, -0.47, w - 0.08] : [0.38, -0.82, 0]), l = side ? 0.03 : 0.3
    put(new THREE.CylinderGeometry(0.014, 0.02, l, 12), 'metal', [0, l / 2, 0]); put(new RoundedBoxGeometry(0.044, 0.13, 0.042, 3, 0.02), 'black', [0, l + 0.055, 0], [0, 0, -0.14]); put(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), 'red', [-0.012, l + 0.125, 0.01]); flush(s)
    out.moving.thr = mv(root, [0.3, -0.56, -(w - 0.08)]); put(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 10), 'metal', [0, 0.065, 0]); put(new RoundedBoxGeometry(0.1, 0.06, 0.055, 3, 0.022), 'black', [0.01, 0.14, 0]); flush(out.moving.thr)
    out.moving.gear = mv(root, [0.68, -0.4, -w * 0.86]); { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.014, 20), mat.red); o.rotation.x = Math.PI / 2; o.position.x = -0.06; const q = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.007, 0.007), mat.metal); q.position.x = -0.03; out.moving.gear.add(o, q); trash.push(o.geometry, q.geometry) }
  }
  // 조종석 불빛
  const dome = new THREE.PointLight(fighter || heli ? 0x9fd0b0 : 0xffd9a8, 0, 3); dome.position.set(0.1, 0.5, 0.4); root.add(dome)
  let tick = 0
  out.frame = (f, ap, R, st, dt) => {
    const m = out.moving, ease = Math.min(1, dt * 12), A = f.ap, y = A?.n != null ? THREE.MathUtils.clamp(A.n * 0.8, -1, 1) : st.y, x = A?.p != null ? THREE.MathUtils.clamp(A.p * 4, -1, 1) : st.x
    out.sx = (out.sx ?? 0) + (x - (out.sx ?? 0)) * ease; out.sy = (out.sy ?? 0) + (y - (out.sy ?? 0)) * ease
    for (const k of ['yoke', 'yoke2']) if (m[k]) { m[k].col.rotation.z = out.sy * 0.12; m[k].wheel.rotation.x = out.sx * 1.2 }
    if (m.stick) { m.stick.rotation.z = out.sy * 0.22; m.stick.rotation.x = out.sx * 0.22 }
    if (m.thr) m.thr.rotation.z = 0.5 - (f.ap?.thr ?? f.in.thr) * 0.95
    if (m.flap) m.flap.rotation.z = 0.45 - -f.in.flap * 0.4 - 0.4
    if (m.spoil) m.spoil.rotation.z = -0.35 + f.spoil * 0.8
    if (m.gear) m.gear.rotation.z = f.in.gear ? 0.5 : -0.5
    tick += 1
    const k = tick % (high ? 3 : 5) // 화면 하나씩 돌아가며 그린다
    if (k < 3 || tick < 4) { const list = tick < 4 ? [0, 1, 2] : [k]; for (const i of list) { g2.save(); g2.beginPath(); g2.rect(i * S, 0, S, S); g2.clip(); g2.translate(i * S, 0); (i === 0 ? drawPFD : i === 1 ? drawND : drawEng)(g2, S, S, f, ap, R, i === 1 ? st.range : undefined); g2.restore() } tex.needsUpdate = true }
  }
  out.setNight = (n) => { dome.intensity = n * 0.35; mat.panel.emissiveIntensity = 0.25 + n * 0.9; scr.color.setScalar(n > 0.7 ? 0.8 : 1.25) }
  out.dispose = () => trash.forEach((t) => t.dispose?.())
  return out
}
