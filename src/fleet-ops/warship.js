// 수상 전투함 절차적 3D 모델(가상 함형·가상 선체 번호). 공개 사진으로 널리 알려진 국내 건조 함정의 '일반적인 배치'와
// 전체 비례만 따른다. 실제 함의 도면·상세 제원·상용 3D 모델(Hum3D 등)을 쓰거나 본뜨지 않았다.
//  - 구축함형(ddg): 대형 이지스 구축함의 일반 배치 — 함포 → 전방 수직발사관 → 근접 방어 → 4면 팔각 레이더 함교
//    → 뒤로 기운 주 마스트 → 연돌 2개(사이 함대함 발사통·단정) → 후방 수직발사관 → 격납고(근접 방어) → 비행갑판.
//  - 스텔스 구축함형(dda): 4천 톤급 다목적 구축함의 일반 배치 — 각진 함교·닫힌 주 마스트·넓은 연돌·후방 마스트·격납고.
//  - 호위함형(ffg): 신형 호위함의 일반 배치 — 함교와 이어진 통합 마스트(4면 평판 레이더)·낮은 연돌·격납고.
// 공개 개요 치수 비례: 구축함 약 166m×21m, 스텔스 구축함 약 154m×17m, 호위함 약 129m×15m. 단위 m, 선수 +X, 위 +Y.
import * as THREE from 'three'
import { deckEdge, deckMesh, hullForm, hullMeshes, sonarDome, transomMesh, waterline } from './hullForm.js'
import {
  M, anchor, block, bollard, box, chamferRect, ciwsGun, ciwsHeavy, cyl, decoy, deckMat, eoTracker, flatArray, flightDeckTexture, frustum,
  helo, hullMaps, lathe, liferafts, navalGun, octArray, offsetPoly, paint, propeller, put, railPoly, railing, ramLauncher, rhib, rod, rudder,
  satDome, solid, ssmQuad, vls, weathered, whip, whiteColors, windlass, yardArm, edgeClutter, ladder, fillet,
} from './shipKit.js'
import { mastTop, wallTrim } from './shipDetail.js'

const V_MIN = -8
const V_MAX = 16

export function buildWarship({ type = 'ddg', up = {}, team = 'blue' }) {
  if (type === 'dda') return stealthDestroyer(up, team)
  if (type === 'ffg') return frigate(up, team)
  return destroyer(up, team)
}

// ── 공통: 선체·갑판·부가물 ───────────────────────────
function baseHull(spec, team, number) {
  const f = hullForm(spec)
  const group = new THREE.Group()
  const grey = spec.grey ?? (team === 'red' ? '#73787c' : '#8c959b')
  const hullGrey = spec.hullGrey ?? (team === 'red' ? '#6e7377' : '#858e94')
  const maps = hullMaps({ L: f.L, vMin: V_MIN, vMax: V_MAX, grey: hullGrey, red: '#7a2a24' })
  const hullMat = weathered(new THREE.MeshStandardMaterial({ map: maps.map, normalMap: maps.normal, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.6, metalness: 0.03 }), { strength: 0.9, hull: true })
  const hm = hullMeshes(f, { vMin: V_MIN, vMax: V_MAX })
  put(group, hm.lower, hullMat)
  put(group, hm.upper, hullMat)
  put(group, transomMesh(f, { vMin: V_MIN, vMax: V_MAX }), hullMat)
  put(group, deckMesh(f), deckMat(spec.deck ?? '#d4d8dc'))
  // 구상 소나 돔(붉은 방오도료)
  if (spec.dome) put(group, sonarDome(f, spec.dome, { vMin: V_MIN, vMax: V_MAX }), hullMat)
  appendages(group, f, spec)
  if (number) hullNumber(group, f, number, spec.numberAt ?? 0.15)
  draftMarks(group, f)
  return { f, group, grey }
}

/** 빌지킬·축·축 브래킷·프로펠러·타 */
function appendages(group, f, spec) {
  const T = f.T
  const red = solid('#7a2a24', { roughness: 0.65 })
  // 빌지킬(빌지 바깥으로 비스듬히 뻗은 연속 판)
  for (const side of [-1, 1]) {
    const pos = []
    const x0 = -f.L * 0.2
    const x1 = f.L * 0.16
    const n = 24
    const ring = []
    for (let i = 0; i <= n; i += 1) {
      const x = x0 + ((x1 - x0) * i) / n
      const y = -T * 0.8
      const z = f.halfBreadth(x, y)
      const taper = Math.min(1, i / 3, (n - i) / 3)
      const w = 0.9 * taper
      // 빌지 법선(바깥 아래 45°)
      ring.push([x, y, z, w])
    }
    for (let i = 0; i < n; i += 1) {
      const [xa, ya, za, wa] = ring[i]
      const [xb, yb, zb, wb] = ring[i + 1]
      const A0 = [xa, ya, za * side]
      const A1 = [xa, ya - wa * 0.7, (za + wa * 0.7) * side]
      const B0 = [xb, yb, zb * side]
      const B1 = [xb, yb - wb * 0.7, (zb + wb * 0.7) * side]
      pos.push(...A0, ...B0, ...B1, ...A0, ...B1, ...A1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    put(group, g, solid('#7a2a24', { roughness: 0.65, side: THREE.DoubleSide }))
  }
  // 축·프로펠러·타(2축)
  const sp = spec.shaft ?? { z: f.B * 0.2, dia: 5.0, x: -f.L * 0.39 }
  const propX = sp.x
  const propY = -T + sp.dia / 2 + 0.25
  for (const s of [-1, 1]) {
    const z = s * sp.z
    // 축(선체에서 나와 뒤로 약간 내려감)
    const from = new THREE.Vector3(propX + f.L * 0.17, f.keelY(propX + f.L * 0.17) + 0.6, z * 0.6)
    const to = new THREE.Vector3(propX + 0.8, propY, z)
    rod(group, from, to, 0.32, M.steel(), 10)
    // V형 축 브래킷
    const sx = propX + 3.2
    const hub = new THREE.Vector3(sx, propY + 0.05 * 3.2, z)
    rod(group, hub, new THREE.Vector3(sx, f.keelY(sx) + 0.4, z * 0.45), 0.16, red)
    rod(group, hub, new THREE.Vector3(sx, f.keelY(sx) + 1.4, z * 1.25), 0.16, red)
    const p = propeller(sp.dia)
    p.position.set(propX, propY, z)
    p.name = 'prop'
    group.add(p)
    // 타(NACA 대칭 익형)
    const rx = propX - 3.6
    const ry = f.keelY(rx)
    put(group, rudder(3.4, Math.max(2.4, ry + T - 0.3)), red, rx, ry + 0.3, z)
  }
}

/** 선체 번호(가상) 데칼 — 선수 양현 */
function hullNumber(group, f, text, at) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#f2f2ec'
  g.font = 'bold 190px "Arial Narrow", Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // 그림자 테두리(입체 도색)
  g.fillStyle = 'rgba(40,44,48,0.85)'
  g.fillText(text, c.width / 2 + 7, c.height / 2 + 9)
  g.fillStyle = '#f2f2ec'
  g.fillText(text, c.width / 2, c.height / 2 + 4)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const material = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  const x = f.xBow - f.L * at
  const y = f.deckY(x) * 0.5
  const w = f.L * 0.07
  for (const s of [-1, 1]) {
    const geo = conformPlane(f, x, y, w, w * 0.5, s)
    put(group, geo, material, 0, 0, 0, false)
  }
}

/** 외판 곡면에 붙는 평면(데칼) */
function conformPlane(f, xc, yc, w, h, side, nx = 12, ny = 4) {
  const pos = []
  const uv = []
  const idx = []
  for (let j = 0; j <= ny; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const u = i / nx
      const v = j / ny
      const x = xc - w / 2 + w * u
      const y = yc - h / 2 + h * v
      const z = (f.halfBreadth(x, y) + 0.04) * side
      pos.push(x, y, z)
      uv.push(side > 0 ? u : 1 - u, v)
    }
  }
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i
      const b = a + nx + 1
      if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b)
      else idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 흘수 표시(선수·선미 흰 눈금) */
function draftMarks(group, f) {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#eeeeea'
  for (let i = 0; i < 8; i += 1) g.fillRect(10, 8 + i * 31, i % 2 ? 24 : 40, 8)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.6 })
  for (const x of [f.xStemWL - 6, f.xAft + 4]) {
    for (const s of [-1, 1]) put(group, conformPlane(f, x, -1.6, 0.8, 4.2, s, 2, 6), material, 0, 0, 0, false)
  }
}

/** 갑판 가장자리를 따라 만든 볼록 다각형(위에서 봄) — 선체 옆면과 한 면으로 이어지는 상부 구조용 */
function edgePoly(f, x0, x1, inset = 0.2, step = 3, yAt = null) {
  const right = []
  const n = Math.max(2, Math.ceil((x1 - x0) / step))
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / n
    const y = yAt ?? f.deckY(x)
    right.push([x, Math.max(0.5, f.halfBreadth(x, y) - inset)])
  }
  const left = right.slice().reverse().map(([x, z]) => [x, -z])
  return [...right, ...left]
}

/** 갑판 현호를 따르는 상부 구조 밑동 — 아래를 갑판 아래로 0.5m 묻는다 */
function deckBlock(f, poly, top, slope, yTop) {
  // 밑동 높이는 가장 낮은 갑판 높이보다 아래(선체 안에 묻힘)
  let yb = Infinity
  for (const [x] of poly) yb = Math.min(yb, f.deckY(x))
  const h = yTop - (yb - 0.4)
  return { geo: block(poly, yb - 0.4, h, slope.map ? slope.map((s) => (s * (yTop - yb)) / h) : (slope * (yTop - yb)) / h), y0: yb }
}

/** 갑판 윗면 높이(현호 + 가로 캠버, deckMesh와 같은 식) */
function deckSurf(f) {
  return (x, z) => {
    const dy = f.deckY(x)
    const hb = f.halfBreadth(x, dy)
    const s = Math.min(1, Math.abs(z) / Math.max(0.5, hb))
    return dy + 0.22 * (1 - s * s) * Math.min(1, hb / 4) - 0.02
  }
}

/** 구조물 밑동 필릿: y가 숫자면 그 높이(지붕 위), 없으면 갑판 곡면을 따라 */
function baseFillet(group, f, poly, slope, color, { y = null, r = 0.35 } = {}) {
  put(group, fillet(poly, y ?? deckSurf(f), slope, r), paint(color), 0, 0, 0, false)
}

/** 다각형 변 i의 바깥 법선(위에서 봄) */
function edgeNormal(poly, i) {
  const n = poly.length
  const [x0, z0] = poly[i]
  const [x1, z1] = poly[(i + 1) % n]
  let nx = z1 - z0
  let nz = -(x1 - x0)
  const len = Math.hypot(nx, nz) || 1
  nx /= len
  nz /= len
  const cx = poly.reduce((s, p) => s + p[0], 0) / n
  const cz = poly.reduce((s, p) => s + p[1], 0) / n
  if ((x0 - cx) * nx + (z0 - cz) * nz < 0) {
    nx = -nx
    nz = -nz
  }
  return { nx, nz, mx: (x0 + x1) / 2, mz: (z0 + z1) / 2, len: Math.hypot(x1 - x0, z1 - z0) }
}

/** 경사 벽 위에 판(레이더·창)을 붙인다: 변 i, 블록 밑동 y0·높이 h·기울기 slope, 높이 비율 t */
function mountOnWall(obj, poly, i, y0, h, slope, t, out = 0.15, along = 0) {
  const { nx, nz, mx, mz } = edgeNormal(poly, i)
  const back = slope * h * t
  const tx = -nz
  const tz = nx
  obj.position.set(mx - nx * back + nx * out + tx * along, y0 + h * t, mz - nz * back + nz * out + tz * along)
  obj.rotation.order = 'YZX'
  obj.rotation.y = Math.atan2(-nz, nx)
  obj.rotation.z = Math.atan(slope)
  return obj
}

/** 창 띠(경사면에 붙는 짙은 유리 + 창틀) */
function windowStrip(w, h, { trim = true } = {}) {
  const g = new THREE.Group()
  // 낱장 창: 창마다 어두운 유리와 살짝 나온 창틀, 사이에는 벽이 보인다
  const n = Math.max(1, Math.round(w / 1.05)), p = w / n, gw = p - 0.2, gh = h * 0.84, glass = solid('#101b20', { roughness: 0.14, metalness: 0.35 }), rim = solid('#50585c', { roughness: 0.6 })
  for (let i = 0; i < n; i += 1) {
    const z = -w / 2 + p * (i + 0.5), pane = new THREE.PlaneGeometry(gw, gh)
    pane.rotateY(Math.PI / 2); put(g, pane, glass, 0.012, 0, z, false)
    for (const s of [-1, 1]) { put(g, box(0.05, 0.05, gw + 0.1), rim, 0.02, s * (gh / 2 + 0.02), z, false); put(g, box(0.05, gh, 0.05), rim, 0.02, 0, z + s * (gw / 2 + 0.02), false) }
  }
  // 창 위 차양(빗물·햇빛 가림) + 아래 창턱: 벽에서 살짝 나온 얇은 띠로 창이 벽에 묻혀 보이게
  if (trim) {
    put(g, box(0.32, 0.06, w + 0.2), M.trim(), 0.12, h / 2 + 0.08, 0, false)
    put(g, box(0.12, 0.05, w + 0.1), M.trim(), 0.04, -h / 2 - 0.04, 0, false)
  }
  return g
}

/** 수밀문·환기구·사다리 같은 벽면 소품 */
function wallProps(group, poly, i, y0, h, slope, every, color, seed = 1) {
  const { len } = edgeNormal(poly, i)
  const n = Math.floor(len / every)
  for (let k = 0; k < n; k += 1) {
    const along = -len / 2 + every * (k + 0.5)
    const kind = (k * 7 + seed) % 5
    if (kind === 0) {
      const door = new THREE.Group()
      put(door, box(0.08, 1.9, 0.95), solid(color, { roughness: 0.5 }), 0, 0, 0)
      put(door, box(0.1, 0.12, 0.12), M.dark(), 0.05, 0.1, 0.32)
      group.add(mountOnWall(door, poly, i, y0, h, slope, Math.min(0.5, 1.05 / h), 0.04, along))
    } else if (kind === 2) {
      const vent = new THREE.Group()
      const v = new THREE.PlaneGeometry(1.2, 0.6)
      v.rotateY(Math.PI / 2)
      put(vent, v, M.louver(), 0, 0, 0, false)
      group.add(mountOnWall(vent, poly, i, y0, h, slope, Math.min(0.78, 2.1 / h), 0.03, along))
    } else if (kind === 4) {
      const box1 = new THREE.Group()
      put(box1, box(0.3, 0.6, 0.5), solid(color), 0, 0, 0)
      group.add(mountOnWall(box1, poly, i, y0, h, slope, Math.min(0.6, 1.4 / h), 0.15, along))
    }
  }
}

function bowFittings(group, f, grey, { bulwark = 16, breakwaterAt = 0.15 } = {}) {
  // 선수 방파벽(현측 연장, 안쪽으로 살짝 기운 판)
  const x0 = f.xBow - bulwark
  const pts = deckEdge(f, x0, f.xBow - 0.6, 1.2, 0.05)
  const bmat = paint(grey)
  for (const s of [-1, 1]) {
    const pos = []
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i]
      const b = pts[i + 1]
      const h0 = 1.25 * Math.min(1, (i + 1) / 3)
      const h1 = 1.25 * Math.min(1, (i + 2) / 3)
      const q = [[a.x, a.y, a.z * s], [b.x, b.y, b.z * s], [b.x, b.y + h1, (b.z + 0.12) * s], [a.x, a.y + h0, (a.z + 0.12) * s]]
      for (const k of [0, 1, 2, 0, 2, 3]) pos.push(...q[k])
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    const uv = new Float32Array((pos.length / 3) * 2)
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.computeVertexNormals()
    whiteColors(g)
    const m = put(group, g, bmat)
    m.material = paint(grey, { side: THREE.DoubleSide })
  }
  // V형 방파판
  const bx = f.xBow - f.L * breakwaterAt
  const by = f.deckY(bx)
  const hb = f.halfBreadth(bx, by) * 0.82
  for (const s of [-1, 1]) {
    const len = Math.hypot(hb, 4)
    const w = put(group, box(len, 1.1, 0.15), paint(grey), bx - 2, by + 0.5, s * hb * 0.5)
    w.rotation.y = s * Math.atan2(hb, 4)
  }
  // 양묘기·비트·닻
  const wx = f.xBow - f.L * 0.075
  for (const s of [-1, 1]) {
    const w = windlass()
    w.position.set(wx, f.deckY(wx), s * 1.6)
    group.add(w)
    // 체인(갑판 위 → 닻 구멍)
    const hx = f.xBow - f.L * 0.05
    rod(group, new THREE.Vector3(wx, f.deckY(wx) + 0.1, s * 1.6), new THREE.Vector3(hx, f.deckY(hx) + 0.05, s * (f.halfBreadth(hx, f.deckY(hx)) - 0.6)), 0.09, M.dark(), 5)
    const a = anchor()
    const ax = f.xBow - f.L * 0.05
    const ay = f.deckY(ax) - 2.4
    a.position.set(ax, ay, s * (f.halfBreadth(ax, ay) + 0.2))
    a.rotation.y = s > 0 ? 0 : Math.PI
    a.rotation.x = s * -0.25
    group.add(a)
    // 닻 구멍(검은 원)
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), M.black())
    hole.position.set(ax, ay + 1.0, s * (f.halfBreadth(ax, ay + 1.0) + 0.05))
    hole.rotation.y = s > 0 ? 0 : Math.PI
    group.add(hole)
    for (const bxx of [f.xBow - f.L * 0.11, f.xBow - f.L * 0.2, f.xAft + 6, f.xAft + f.L * 0.2]) {
      const by2 = f.deckY(bxx)
      const b = bollard()
      b.position.set(bxx, by2, s * (f.halfBreadth(bxx, by2) - 1.2))
      group.add(b)
    }
  }
  // 함수 깃대
  whip(group, f.xBow - 1.2, f.deckY(f.xBow - 1.2) + 0.2, 0, 3.2, 0.25)
  hullEdgeOutfit(group, f, grey)
}

/** 갑판 끝 둥근 덮개띠(갑판-외판 이음을 부드럽게) + 계류용 파나마 초크·페어리더 + 갑판 배수구.
 *  상선·군함 공통의 일반 의장(공개 사진에서 흔한 형태)을 단순화했다. */
function hullEdgeOutfit(group, f, grey) {
  const m = paint(grey)
  for (const s of [-1, 1]) {
    const pts = deckEdge(f, f.xAft + 0.25, f.xBow - 1.0, 2.0, 0.04).map((p) => new THREE.Vector3(p.x, p.y + 0.02, s * p.z))
    const curve = new THREE.CatmullRomCurve3(pts)
    put(group, whiteColors(new THREE.TubeGeometry(curve, Math.max(24, pts.length * 2), 0.1, 6, false)), m, 0, 0, 0, false)
    // 파나마 초크(타원 고리 + 검은 구멍): 선수·중앙·선미 계류 위치
    for (const t of [0.9, 0.78, 0.5, 0.12, 0.03]) {
      const x = f.xAft + f.L * t
      const y = f.deckY(x) - 0.55
      const z = f.halfBreadth(x, y)
      const c = new THREE.Group()
      const ring = put(c, whiteColors(new THREE.TorusGeometry(0.3, 0.08, 6, 16)), m, 0, 0, 0, false)
      ring.scale.set(1.5, 1, 1)
      const hole = put(c, new THREE.CircleGeometry(0.3, 14), M.black(), 0, 0, -0.04, false)
      hole.scale.set(1.5, 1, 1)
      c.position.set(x, y, s * (z + 0.03))
      c.rotation.y = s > 0 ? 0 : Math.PI
      group.add(c)
      // 안쪽 갑판 위 롤러 페어리더
      const yd = f.deckY(x)
      for (const dx of [-0.45, 0.45]) put(group, cyl(0.16, 0.16, 0.5, 10), M.dark(), x + dx, yd + 0.25, s * (f.halfBreadth(x, yd) - 0.7), false)
    }
    // 갑판 배수구(외판 위쪽 작은 검은 구멍 + 흘러내린 자국은 외판 텍스처)
    for (let x = f.xAft + 5; x < f.xBow - f.L * 0.2; x += 7.5) {
      const y = f.deckY(x) - 0.25
      const d = put(group, box(0.32, 0.14, 0.06), M.black(), x, y, s * (f.halfBreadth(x, y) + 0.01), false)
      d.rotation.y = 0
    }
  }
}

/** 선수에서 x0까지 / x1부터 선미까지 갑판 난간 */
function deckRails(group, f, ranges) {
  for (const [a, b] of ranges) {
    const pts = deckEdge(f, a, b, 1.2, 0.12)
    for (const s of [-1, 1]) railing(group, pts.map((p) => new THREE.Vector3(p.x, p.y, p.z * s)))
  }
}

/** 갑판 위 구조물 지붕 테두리 난간 */
function roofRail(group, poly, y, skip) {
  railPoly(group, poly, y, 1.0, skip)
}

// ── 구축함형 ─────────────────────────────────────────
function destroyer(up, team) {
  // up.batch 2 = 2차형(배치-II, 정조대왕급 공개 개요): 길이 170m, 함포 → Mk41 48셀 → 함교 앞 단의 팰렁스형 근접방어포,
  // 함대함 8발(1차형 16발), 연돌 뒤·비행갑판 앞에 큰 셀(KVLS-II형 24셀)+K-VLS 16셀, MASS형 회전 기만기, RAM·골키퍼 없음.
  // 근거: navalnews 2022-07 'HHI Launches South Korea's First KDX III Batch II Destroyer', twz 'South Korea's new destroyer…'.
  // 1차형: 함대함 16발(4연장 2조×양현), 함교 앞 RAM, 격납고 위 근접방어.
  const b2 = up.batch === 2
  const spec = {
    L: b2 ? 170 : 166, B: 21.4, Bwl: 20.0, T: 6.3, Dmid: 7.6, Dbow: 10.8, Dstern: 8.6,
    stemRake: 0.032, forefoot: 0.1, forefootPow: 1.3, knuckle: 0.74, knuckleFlare: 0.86, knuckleFwd: 0.14,
    entryWL: 0.52, entryDeck: 0.34, transomWL: 0.8, transomDeck: 0.9,
    dome: { len: 22, h: 5.4, w: 4.8, protrude: 2.5, drop: 1.5 },
    shaft: { z: 4.6, dia: 5.2, x: -64 },
  }
  const { f, group, grey } = baseHull(spec, team, team === 'blue' ? (b2 ? '925' : '919') : '')
  const dark = team === 'red' ? '#61666a' : '#7b858c'
  const P = paint(grey)
  const Pd = paint(dark)
  const D = (x) => f.deckY(x)
  const vlsLv = up.vls ?? 0
  const radarLv = up.radar ?? 0
  const ciwsLv = up.ciws ?? 0
  const aswLv = up.asw ?? 0

  // 함포
  const gx = f.xBow - 30
  const gun = navalGun(grey, 1.0)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 17, breakwaterAt: 0.15 })

  // 전방 수직발사관(갑판에 묻힘)
  // 공개 제원: 1차형 앞 Mk41 48셀(뒤 Mk41 32 + K-VLS 48), 2차형 앞 Mk41 48셀
  const fvCols = 6 + vlsLv * 2
  const fvx = gx - 9.5 - fvCols * 0.5
  const fv = vls(fvCols, 8, 1.0)
  fv.position.set(fvx, D(fvx) - 0.05, 0)
  group.add(fv)

  // 01갑판 상부 구조(현측과 한 면): 앞 x 27 → 뒤 -63
  const s0 = fvx - fvCols * 0.5 - 2.5
  const s1 = -60
  const lvl1 = 3.2
  const y01 = D(-10) + lvl1
  const poly1 = edgePoly(f, s1, s0, 0.25, 3, D(-10))
  // 앞쪽 모서리를 깎는다(앞쪽 두 점을 안쪽으로)
  const p1 = poly1.map(([x, z]) => (x > s0 - 0.1 ? [x, z * 0.62] : [x, z]))
  const d1 = deckBlock(f, p1, null, 0.1, y01)
  put(group, d1.geo, P)
  for (let i = 0; i < p1.length; i += 1) if (i % 3 === 1) wallProps(group, p1, i, d1.y0, y01 - d1.y0, 0.1, 2.2, dark, i)
  wallTrim(group, p1, d1.y0, y01 - d1.y0, 0.1, grey, { seed: 2 })
  baseFillet(group, f, p1, 0.1, grey, { r: 0.22 })

  // 01갑판 지붕 가장자리 소품
  const roof1 = offsetPoly(p1, 0.1 * (y01 - d1.y0))
  edgeClutter(group, roof1, y01, grey, { inset: 1.2, every: 3.2, seed: 3 })
  // 비행갑판→01갑판 사다리
  for (const s of [-1, 1]) {
    const l = ladder(lvl1 + 0.3)
    l.position.set(s1 - 0.2, D(s1), s * (f.halfBreadth(s1, D(s1)) - 1.0))
    l.rotation.y = Math.PI
    group.add(l)
  }
  // 근접 방어(RAM 기본) — 함교 앞 단
  const rx = s0 - 3
  if (b2) {
    // 2차형: 함교 앞 한 단 높은 받침 위 팰렁스형 근접방어포
    const ped = chamferRect(rx - 2.4, rx + 2.0, 2.4, 0.8, 0.6)
    put(group, block(ped, y01, 2.2, 0.12), P)
    put(group, fillet(ped, y01, 0.12, 0.2), P, 0, 0, 0, false)
    railPoly(group, offsetPoly(ped, 0.12 * 2.2), y01 + 2.2, 0.9)
    const c = ciwsGun()
    c.position.set(rx - 0.2, y01 + 2.2, 0)
    group.add(c)
  } else if (up.ram || up.ram === undefined) {
    const r = ramLauncher()
    r.position.set(rx, y01, 0)
    group.add(r)
  } else {
    const c = ciwsGun()
    c.position.set(rx, y01, 0)
    group.add(c)
  }

  // 함교·레이더 블록(2층) — 8각 평면, 앞이 크게 기움
  const bx0 = 0
  const bx1 = s0 - 5
  const bhz = 7.9
  const bPoly = chamferRect(bx0, bx1, bhz, 4.4, 3.0)
  const bH = 7.8
  const bSlope = [0.12, 0.3, 0.42, 0.3, 0.12, 0.22, 0.1, 0.22]
  put(group, block(bPoly, y01, bH, bSlope), P)
  put(group, fillet(bPoly, y01, bSlope, 0.3), P, 0, 0, 0, false)
  const y02 = y01 + bH
  const top2 = offsetPoly(bPoly, bSlope.map((s) => s * bH))
  // 팔각 레이더 4면(앞 경사 2, 뒤 경사 2)
  const rs = 4.2 * (1 + radarLv * 0.08)
  for (const i of [1, 3, 5, 7]) {
    // 레이더 면은 경사벽과 한 면(튀어나오지 않게), 면 폭에 맞춘 크기
    const { len } = edgeNormal(bPoly, i)
    const a = octArray(Math.min(rs, len * 0.98, bH * 0.62), dark, { flush: true })
    group.add(mountOnWall(a, bPoly, i, y01, bH, bSlope[i], 0.5, 0.0))
  }
  // 함교(조타실): 윗층, 창 띠
  // 조타실은 아래 블록 윗면과 같은 둘레에서 바로 이어 올린다(턱 없음): 옆·뒤는 같은 기울기, 앞 창 면만 위가 앞으로 나온 역경사
  const pPoly = top2
  const pH = 3.2
  // 조타실 앞면은 위가 앞으로 나온 역경사 창(눈부심·빗물 방지, 공개 사진의 일반형) — 아래가 들어가고 위가 튀어나온다
  const pSlope = [bSlope[0], -0.2, -0.24, -0.2, bSlope[4], bSlope[5], bSlope[6], bSlope[7]]
  // 아래층 윗면에 맞춘다
  put(group, block(pPoly, y02, pH, pSlope), P)
  for (const i of [1, 2, 3]) {
    const { len } = edgeNormal(pPoly, i)
    group.add(mountOnWall(windowStrip(len * 0.9, 1.3, { trim: false }), pPoly, i, y02, pH, pSlope[i], 0.62, 0.02))
  }
  for (const i of [0, 4]) {
    group.add(mountOnWall(windowStrip(4.2, 0.9, { trim: false }), pPoly, i, y02, pH, pSlope[i], 0.6, 0.02, 4.5))
  }
  const y03 = y02 + pH
  // 함교 지붕: 전자광학 추적기·위성 돔·마스트
  const roofPoly = offsetPoly(pPoly, pSlope.map((s) => s * pH))
  for (const s of [-1, 1]) {
    const eo = eoTracker()
    eo.position.set(bx1 - 5.5, y02 + pH, s * 3.4)
    group.add(eo)
    const sd = satDome(0.95)
    sd.position.set(bx0 + 2.4, y02 + pH, s * 4.4)
    group.add(sd)
  }
  roofRail(group, roofPoly, y03, [])
  const mx = (bx0 + bx1) / 2 - 1.5
  const mast = ddgMast(grey, dark, 21.5, radarLv)
  mast.position.set(mx, y03, 0)
  group.add(mast)

  // 연돌 2개
  funnelBurke(group, -7, y01, 10.0, 9.4, 6.6, grey, dark)
  funnelBurke(group, -28, y01, 10.0, 9.4, 7.0, grey, dark)
  // 연돌 사이: 함대함 발사통(교차 배치)·구명정
  if (up.ssm !== false) {
    // 1차형 16발(양현 4연장 2조), 2차형 8발(양현 1조)
    for (const s of [-1, 1]) {
      for (let k = 0; k < (b2 ? 1 : 2); k += 1) {
        const q = ssmQuad(5.4)
        q.position.set(-17 - k * 0.2, y01 + k * 1.15, s * (2.3 - k * 0.1))
        q.rotation.y = s * 0.28 + Math.PI
        group.add(q)
      }
    }
  }
  // 단정(상부 구조 옆 보트 베이)과 데빗
  for (const s of [-1, 1]) {
    const bxx = -17
    const zz = f.halfBreadth(bxx, y01) - 1.6
    const b = rhib(7.6)
    b.position.set(bxx + 3.8, y01 + 0.15, s * zz)
    group.add(b)
    const dav = new THREE.Group()
    put(dav, box(0.35, 3.2, 0.35), M.dark(), 0, 1.6, 0)
    put(dav, box(0.35, 0.35, 2.2), M.dark(), 0, 3.1, -s * 0.9)
    for (const dx of [-2.6, 2.6]) {
      const d = dav.clone()
      d.position.set(bxx + dx, y01, s * (zz + 1.2))
      group.add(d)
    }
    const lr = liferafts(5)
    lr.position.set(-37, y01, s * (f.halfBreadth(-37, y01) - 1.0))
    group.add(lr)
    const lr2 = liferafts(4)
    lr2.position.set(7, y01, s * (f.halfBreadth(7, y01) - 1.0))
    group.add(lr2)
  }
  // 02갑판 짧은 데크하우스(연돌 사이 연결)
  put(group, block(chamferRect(-24, -10, 3.4, 0.6, 0.6), y01, 2.4, 0.08), P)
  for (const s of [-1, 1]) {
    const d = b2 ? massDecoy() : decoy()
    d.position.set(5, y01, s * 5.6)
    if (b2) d.rotation.y = s * 0.6
    group.add(d)
    if (b2) {
      const d2 = massDecoy()
      d2.position.set(-46.5, y01, s * 6.2)
      d2.rotation.y = Math.PI - s * 0.6
      group.add(d2)
    }
  }

  // 후방 수직발사관(01갑판 위 낮은 단)
  if (b2) {
    // 2차형: 큰 셀 24(4셀 모듈 6개, 셀 폭 약 1.3m) + K-VLS 16 — 연돌 뒤·격납고 앞
    const bigX = -40.5
    put(group, block(chamferRect(bigX - 7.4, bigX + 3.4, 5.0, 0.6, 0.6), y01, 0.7, 0.2), P)
    const big = vls(4, 6, 1.32)
    big.position.set(bigX - 0.8, y01 + 0.5, 0)
    group.add(big)
    const kv = vls(2 + vlsLv, 8, 1.0)
    kv.position.set(bigX - 5.6, y01 + 0.5, 0)
    group.add(kv)
  } else {
    // 1차형 뒤: Mk41 32셀 + K-VLS 48셀(공개 제원 80셀)
    const avx = -41
    const c1 = 4 + vlsLv
    const c2 = 6 + vlsLv
    const wAll = (c1 + c2) * 1.0 + 0.8
    put(group, block(chamferRect(avx - wAll / 2 - 0.8, avx + wAll / 2 + 0.8, 4.6, 0.6, 0.6), y01, 0.5, 0.2), P)
    const av1 = vls(c1, 8, 1.0)
    av1.position.set(avx + wAll / 2 - c1 / 2, y01 + 0.3, 0)
    group.add(av1)
    const av2 = vls(c2, 8, 1.0)
    av2.position.set(avx - wAll / 2 + c2 / 2, y01 + 0.3, 0)
    group.add(av2)
  }

  // 격납고(01갑판 안) 위 근접 방어
  // 뒤 근접방어: 1차형 골키퍼(공개 제원 1문), 2차형 팰렁스(공개 제원 2문 중 1문)
  {
    const ch = b2 ? ciwsGun() : ciwsHeavy()
    ch.position.set(-53, y01, 0)
    group.add(ch)
  }
  if (ciwsLv >= 2) {
    for (const s of [-1, 1]) {
      const c = ciwsGun()
      c.position.set(1, y01, s * 6.0)
      group.add(c)
    }
  }
  // 격납고 문 2개(셔터)
  for (const s of [-1, 1]) {
    const w = f.halfBreadth(s1, D(s1)) * 0.78
    const dh = lvl1 + 0.4
    const door = new THREE.Mesh(new THREE.PlaneGeometry(w, dh), M.shutter('#a3abb1'))
    door.position.set(s1 - 0.06, D(s1) + dh / 2, s * (w / 2 + 0.3))
    door.rotation.y = -Math.PI / 2
    group.add(door)
    // 문틀
    for (const dz of [-w / 2, w / 2]) put(group, box(0.25, dh, 0.3), paint(dark), s1 - 0.12, D(s1) + dh / 2, s * (w / 2 + 0.3) + dz)
    put(group, box(0.25, 0.35, w + 0.3), paint(dark), s1 - 0.12, D(s1) + dh, s * (w / 2 + 0.3))
  }
  whip(group, -33, y01, 5.8, 9, 0.06)
  whip(group, -33, y01, -5.8, 9, -0.06)
  whip(group, 5, y01, 7.0, 10, 0.08)
  whip(group, 5, y01, -7.0, 10, -0.08)

  // 비행갑판
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  let rotor = null
  if (aswLv >= 1) {
    const h = helo()
    h.position.set((f.xAft + s1) / 2 + 1, D((f.xAft + s1) / 2) + 0.1, 0)
    group.add(h)
    rotor = h.getObjectByName('rotor')
  }
  if (aswLv >= 2) towedArray(group, f)
  deckRails(group, f, [[s0 + 1, f.xBow - 16], [f.xAft + 0.4, s1 - 0.4]])
  // 01갑판 난간(현측 위)
  const railPts = []
  for (let x = s1 + 0.5; x <= s0 - 0.5; x += 2) railPts.push(new THREE.Vector3(x, y01, f.halfBreadth(x, D(-10)) - 0.3 - 0.1 * lvl1))
  for (const s of [-1, 1]) railing(group, railPts.map((p) => new THREE.Vector3(p.x, p.y, p.z * s)))
  ensign(group, f)
  group.userData = { length: f.L, beam: f.B, rotor, spin: group.getObjectByName('spin'), waterline: waterline(f) }
  return group
}


/** MASS형 회전 기만기: 받침 위에서 도는 상자에 발사관 여러 줄(공개 사진의 일반 형태) */
function massDecoy() {
  const g = new THREE.Group()
  put(g, cyl(0.55, 0.7, 0.9, 14), M.dark(), 0, 0.45, 0)
  const head = new THREE.Group()
  put(head, box(1.5, 1.3, 1.9), M.dark(), 0, 0, 0)
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) {
    const t = put(head, cyl(0.16, 0.16, 0.2, 8), M.black(), 0.76, -0.4 + r * 0.4, -0.66 + c * 0.44)
    t.rotation.z = Math.PI / 2
  }
  head.position.set(0, 1.5, 0)
  head.rotation.z = 0.35
  g.add(head)
  return g
}

/** 이지스 구축함형 주 마스트: 뒤로 기운 삼각 기둥(앞 1·뒤 2) + 플랫폼 3단 + 가로 활대 + 꼭대기 안테나 */
/** 창: 낱개 사각 유리(검은 유리 + 짙은 창틀) 가로 한 줄 — 벽 앞(+X)을 본다 */
function paneRow(w, n, ph = 0.95, pw = 0.95) {
  const g = new THREE.Group()
  const gap = w / n
  for (let k = 0; k < n; k += 1) {
    const z = -w / 2 + gap * (k + 0.5)
    put(g, box(0.06, ph + 0.14, pw + 0.12), M.trim(), 0, 0, z, false)
    put(g, box(0.08, ph, pw), M.pane(), 0.02, 0, z, false)
  }
  return g
}

function ddgMast(grey, dark, h, radarLv) {
  // 공개 사진(옆모습) 기준 일반형: 함교 지붕 위 낮은 받침 → 뒤로 기운 닫힌 사각 기둥(위로 가늘어짐) →
  // 기둥에 붙은 넓은 격자 발판 3단(아래 사선 받침대·난간·안테나) → 꼭대기 항해 레이더·장대
  const g = new THREE.Group()
  const m = paint(grey)
  const dk = M.dark()
  const wt = M.white()
  const yb = h * 0.16
  put(g, block(chamferRect(-3.4, 2.6, 2.6, 0.9, 0.9), 0, yb, 0.2), m)
  // 받침 위 돔·위성 안테나 접시
  for (const s of [-1, 1]) {
    put(g, whiteColors(new THREE.SphereGeometry(0.8, 16, 10)), M.radome(), -2.8, yb + 0.55, s * 1.6)
    put(g, box(1.0, 1.0, 0.8), wt, 1.6, yb + 0.5, s * 1.8)
  }
  const dish = new THREE.Group()
  put(dish, cyl(0.15, 0.2, 1.4, 8), dk, 0, 0.7, 0)
  const pd = put(dish, lathe([[0, 0], [0.5, 0.06], [0.95, 0.3], [1.05, 0.42]], 18), wt, 0.1, 1.6, 0)
  pd.rotation.z = -1.0
  dish.position.set(2.4, yb, -1.2)
  g.add(dish)
  // 닫힌 기둥(사각 뿔대): 바닥 2.0×1.8 → 꼭대기 0.9×0.8
  const colH = h * 0.7
  const bot = chamferRect(-1.1, 0.9, 0.9, 0.3, 0.3)
  const topP = chamferRect(-0.5, 0.4, 0.42, 0.12, 0.12)
  put(g, frustum(bot, topP, yb, yb + colH), m)
  put(g, fillet(bot, yb, 0.12, 0.25), m, 0, 0, 0, false)
  const colX = (t) => -0.1 + (-0.05 + 0.1) * t
  void colX
  // 앞 사선 받침(받침 앞에서 기둥 중간으로)
  rod(g, new THREE.Vector3(2.0, yb, 0), new THREE.Vector3(0.6, yb + colH * 0.42, 0), 0.22, m, 6)
  // 격자 발판 3단: [높이 비, 앞뒤 폭, 좌우 폭]
  const plats = [[0.34, 6.2, 5.6], [0.56, 7.0, 6.6], [0.76, 5.0, 5.2]]
  plats.forEach(([t, w, d], k) => {
    const y = yb + colH * t
    const x = 0.2 - t * 0.3
    put(g, box(w, 0.14, d), M.grille(), x, y, 0)
    put(g, box(w, 0.22, 0.18), m, x, y - 0.1, d / 2)
    put(g, box(w, 0.22, 0.18), m, x, y - 0.1, -d / 2)
    railPoly(g, chamferRect(x - w / 2, x + w / 2, d / 2, 0, 0), y + 0.07, 0.75)
    // 아래 사선 받침대(기둥 → 발판 끝)
    for (const s of [-1, 1]) {
      rod(g, new THREE.Vector3(x, y - 1.6, 0), new THREE.Vector3(x, y - 0.1, s * d * 0.46), 0.08, m, 4)
      rod(g, new THREE.Vector3(x - 0.3, y - 1.3, 0), new THREE.Vector3(x + s * w * 0.45, y - 0.1, 0), 0.07, m, 4)
    }
    // 발판 위 장비(작은 안테나·상자·돔)
    for (const s of [-1, 1]) {
      put(g, cyl(0.04, 0.06, 1.6 + k * 0.3, 5), dk, x + w * 0.3, y + 0.8, s * d * 0.42)
      put(g, box(0.5, 0.5, 0.4), wt, x - w * 0.3, y + 0.32, s * d * 0.3)
      if (k === 1) put(g, whiteColors(new THREE.SphereGeometry(0.42, 12, 8)), M.radome(), x + w * 0.35, y + 0.5, s * d * 0.2)
    }
  })
  yardArm(g, yb + colH * 0.66, 12, dk, wt)
  // 꼭대기: 항해 레이더(회전) + 발판 + 원통 안테나 + 장대
  const yt = yb + colH
  put(g, box(2.0, 0.16, 1.8), M.grille(), 0, yt, 0)
  const nav = put(g, box(0.4, 0.5, 4.0 + radarLv * 0.5), wt, 0.5, yt + 0.6, 0)
  nav.name = 'spin'
  put(g, cyl(0.45, 0.5, 0.9, 16), wt, -0.3, yt + 1.3, 0)
  put(g, cyl(0.1, 0.16, h * 0.14, 6), dk, -0.3, yt + 1.8 + h * 0.07, 0)
  put(g, cyl(0.03, 0.06, h * 0.1, 5), dk, -0.3, yt + 1.8 + h * 0.19, 0)
  for (const dy of [0.35, 0.6]) {
    const r = put(g, box(0.06, 0.06, 2.4), dk, -0.3, yt + 1.8 + h * 0.14 * dy, 0)
    void r
  }
  g.rotation.z = 0.1
  return g
}

/** 각진 연돌: 아래 넓고 위로 좁아지는 8각 블록 + 꼭대기 검은 배기구 3개 + 그릴 + 옆 루버 */
function funnelBurke(group, x, y, len, w, h, grey, dark) {
  const poly = chamferRect(x - len / 2, x + len / 2, w / 2, 1.2, 1.2)
  const slope = [0.1, 0.18, 0.06, 0.18, 0.1, 0.18, 0.06, 0.18]
  put(group, block(poly, y, h, slope), paint(dark))
  const top = offsetPoly(poly, slope.map((s) => s * h))
  // 위 테두리 띠
  put(group, frustum(top, offsetPoly(top, 0.05), y + h, y + h + 0.5, { ao: false }), paint(dark))
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.8, w * 0.8), M.grille())
  gr.rotation.x = -Math.PI / 2
  gr.position.set(x, y + h + 0.3, 0)
  group.add(gr)
  // 배기구(검은 둥근 사각 통)
  const ex = [[x + len * 0.18, 0, 1.5], [x - len * 0.2, w * 0.2, 1.1], [x - len * 0.2, -w * 0.2, 1.1]]
  for (const [ex0, ez, eh] of ex) {
    const c = put(group, cyl(1.05, 1.15, eh, 18), M.black(), ex0, y + h + 0.25 + eh / 2, ez)
    c.scale.set(1.1, 1, 0.9)
    const lip = put(group, cyl(1.12, 1.12, 0.18, 18), M.dark(), ex0, y + h + 0.25 + eh, ez)
    lip.scale.set(1.1, 1, 0.9)
  }
  // 옆 루버
  for (const i of [0, 4]) {
    const l = new THREE.Group()
    const p = new THREE.PlaneGeometry(len * 0.5, h * 0.25)
    p.rotateY(Math.PI / 2)
    put(l, p, M.louver(), 0, 0, 0, false)
    group.add(mountOnWall(l, poly, i, y, h, slope[i], 0.62, 0.03))
  }
}

function flightDeck(group, f, x0, x1) {
  const len = x1 - x0
  const xm = (x0 + x1) / 2
  const y = f.deckY(xm)
  const wid = f.halfBreadth(xm, y) * 2 - 0.8
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), new THREE.MeshStandardMaterial({ map: flightDeckTexture(Math.round(len), Math.round(wid)), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }))
  pad.rotation.x = -Math.PI / 2
  pad.position.set(xm, Math.max(f.deckY(x0), f.deckY(x1)) + 0.27, 0)
  pad.receiveShadow = true
  group.add(pad)
  // 안전망 받침(갑판 가장자리 바깥으로 기운 띠)
  for (const s of [-1, 1]) {
    const net = put(group, box(len, 0.08, 1.4), solid('#3d4247', { roughness: 0.8 }), xm, y + 0.1, s * (wid / 2 + 0.9), false)
    net.rotation.x = s * -0.25
  }
}

function towedArray(group, f) {
  const x = f.xAft
  rod(group, new THREE.Vector3(x - 0.2, f.deckY(x) - 3.0, 2.2), new THREE.Vector3(x - 50, -0.05, 2.6), 0.09, M.orange(), 5)
}

function ensign(group, f) {
  const x = f.xAft + 0.8
  whip(group, x, f.deckY(x), 0, 4.5, 0.12)
}

// ── 스텔스 구축함형 ───────────────────────────────────
function stealthDestroyer(up, team) {
  const spec = {
    L: 154, B: 17.2, Bwl: 16.2, T: 5.2, Dmid: 7.6, Dbow: 11.2, Dstern: 7.4,
    stemRake: 0.07, forefoot: 0.13, knuckle: 0.62, knuckleFlare: 0.78, knuckleFwd: 0.22,
    entryWL: 0.5, entryDeck: 0.33, transomWL: 0.78, transomDeck: 0.88,
    dome: { len: 13, h: 3.4, w: 3.3, protrude: 2.6, drop: 0.7 },
    shaft: { z: 3.8, dia: 4.4, x: -60 },
  }
  const { f, group, grey } = baseHull(spec, team, team === 'blue' ? '947' : '')
  const dark = team === 'red' ? '#61666a' : '#7b858c'
  const P = paint(grey)
  const D = (x) => f.deckY(x)
  const vlsLv = up.vls ?? 0
  const radarLv = up.radar ?? 0
  const ciwsLv = up.ciws ?? 0
  const aswLv = up.asw ?? 0

  const gx = f.xBow - 28
  const gun = navalGun(grey, 0.92)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 15, breakwaterAt: 0.14 })
  const vc = 4 + vlsLv * 2

  // ── 배치: 사용자 제공 4,400톤급 구축함 사진의 비례(선수 함포 → 수직발사관 → 근접 방어 단 → 높은 함교 블록·트러스 마스트
  //    → 앞 연돌 → 함대함 → 뒤 연돌·대형 대공 레이더 마스트 → 격납고(근접 방어 유도탄) → 비행갑판)만 따랐다. 세부는 가상.
  // 01 갑판(선체 옆면과 한 면으로 이어지는 긴 상부 구조, 앞쪽은 좁은 단)
  // 사용자 지적: 함교 아래 앞으로 튀어나온 단에는 수직발사관이 들어간다(근접 방어포 아님)
  const s0 = gx - 7
  const s1 = -56
  const y01 = D(-10) + 3.0
  const poly1 = edgePoly(f, s1, s0, 0.3, 3, D(-10)).map(([x, z]) => (x > s0 - 0.1 ? [x, z * 0.55] : [x, z]))
  const d1 = deckBlock(f, poly1, null, 0.08, y01)
  put(group, d1.geo, P)
  for (let i = 0; i < poly1.length; i += 1) if (i % 3 === 1) wallProps(group, poly1, i, d1.y0, y01 - d1.y0, 0.08, 2.4, dark, i)
  wallTrim(group, poly1, d1.y0, y01 - d1.y0, 0.08, grey, { seed: 3 })
  baseFillet(group, f, poly1, 0.08, grey, { r: 0.2 })

  // 함교 앞 단(01층) 지붕에 수직발사관
  const vx = s0 - 1.6 - (vc * 0.95) / 2
  const v = vls(vc, 6, 0.95)
  v.position.set(vx, y01 - 0.05, 0)
  group.add(v)
  railPoly(group, chamferRect(s0 - vc * 0.95 - 3.2, s0 - 0.6, 3.6, 0, 0), y01, 0.9)

  // 함교 구조(사진 학습): 이지스함 같은 육각 함교가 아니라 직사각형 상자 두 단.
  //  02층 = 선체 폭 가득한 평평한 앞벽 상자, 03층 = 약간 뒤로 물린 함교(앞벽 가로 창 한 줄), 그 위 마스트 받침과 닫힌 탑 마스트.
  const bx1 = s0 - vc * 0.95 - 3.4
  const bx0 = -7.5
  const bhz = f.halfBreadth((bx0 + bx1) / 2, y01) - 0.5
  const bPoly = chamferRect(bx0, bx1, bhz, 0.25, 0.25)
  const bS = [0.07, 0.05, 0.05, 0.05, 0.07, 0.05, 0.05, 0.05]
  const bH = 5.8
  put(group, block(bPoly, y01, bH, bS), P)
  put(group, fillet(bPoly, y01, bS, 0.3), P, 0, 0, 0, false)
  const y02 = y01 + bH
  // 02층 앞벽: 문·작은 창·환기구, 옆벽 소품
  for (const i of [2, 0, 4]) wallProps(group, bPoly, i, y01, bH, bS[i], 2.6, grey, 3 + i)
  const roof = offsetPoly(bPoly, bS.map((x) => x * bH))
  roofRail(group, roof, y02, [])
  // 03층 함교(앞으로 1m 물림, 폭 조금 좁게) + 앞벽 가로 창
  const qx1 = bx1 - 1.2
  const qx0 = qx1 - 11
  const hhz = bhz - 0.9
  const hPolyB = chamferRect(qx0, qx1, hhz, 0.25, 0.25)
  const hS = [0.06, 0.06, 0.1, 0.06, 0.06, 0.05, 0.05, 0.05]
  const hHt = 3.1
  put(group, block(hPolyB, y02, hHt, hS), P)
  put(group, fillet(hPolyB, y02, hS, 0.3), P, 0, 0, 0, false)
  const y02b = y02 + hHt
  {
    const { len } = edgeNormal(hPolyB, 2)
    group.add(mountOnWall(paneRow(len * 0.9, Math.round((len * 0.9) / 1.25)), hPolyB, 2, y02, hHt, hS[2], 0.6, 0.02))
  }
  for (const i of [0, 4]) {
    const { len } = edgeNormal(hPolyB, i)
    group.add(mountOnWall(paneRow(4.2, 3), hPolyB, i, y02, hHt, hS[i], 0.6, 0.02, len * 0.3))
  }
  const hRoofB = offsetPoly(hPolyB, hS.map((x) => x * hHt))
  roofRail(group, hRoofB, y02b, [])
  edgeClutter(group, hRoofB, y02b, grey, { inset: 1.0, every: 3.2, seed: 4 })
  // 함교 날개(02층 지붕 양끝 열린 발판 — 낮은 가림벽)
  for (const sd of [-1, 1]) {
    put(group, box(3.0, 1.0, 0.12), P, qx1 - 1.6, y02 + 0.5, sd * (bhz - 0.35))
    const tb = new THREE.Group()
    put(tb, cyl(0.06, 0.06, 1.0, 6), M.dark(), 0, 0.5, 0)
    put(tb, cyl(0.25, 0.25, 0.35, 10), M.white(), 0, 1.1, 0).rotation.z = Math.PI / 2
    tb.position.set(qx1 - 0.6, y02, sd * (bhz - 0.9))
    group.add(tb)
  }
  // 마스트 받침(함교 지붕 위 좁은 상자) + 사격통제 레이더 돔
  // 사용자 지적: 함교 지붕 위(앞쪽)에 근접 방어 유도탄(RAM)
  const ramF = ramLauncher()
  ramF.position.set(qx1 - 1.8, y02b, 0)
  group.add(ramF)
  const mbx1 = qx1 - 4.4
  const mbx0 = mbx1 - 7
  const mPoly = chamferRect(mbx0, mbx1, 3.2, 0.25, 0.25)
  put(group, block(mPoly, y02b, 2.4, 0.06), P)
  const y03 = y02b + 2.4
  railPoly(group, offsetPoly(mPoly, 0.14), y03, 0.9)
  for (const sd of [-1, 1]) {
    const dm = satDome(1.0)
    dm.position.set(mbx0 - 1.6, y02b, sd * 3.4)
    group.add(dm)
    const eo = eoTracker()
    eo.position.set(qx1 - 1.0, y02b, sd * 3.2)
    group.add(eo)
  }
  const fcR = whiteColors(new THREE.SphereGeometry(1.5, 18, 12))
  put(group, fcR, M.radome(), mbx0 + 1.6, y03 + 1.3, 2.2)
  put(group, cyl(0.6, 0.7, 0.4, 12), M.dark(), mbx0 + 1.6, y03 + 0.2, 2.2)

  // 주 마스트(사진 학습): 위로 좁아지는 닫힌 사각 탑 → 넓은 꼭대기 플랫폼(레이더·작은 돔) → 가는 기둥 + 원통 안테나
  const mx = (mbx0 + mbx1) / 2
  const tH = 11.5 + radarLv * 0.6
  const tPoly = chamferRect(mx - 1.7, mx + 1.7, 1.5, 0.3, 0.3)
  const tS = 0.055
  put(group, block(tPoly, y03, tH, tS), P)
  put(group, fillet(tPoly, y03, tS, 0.3), P, 0, 0, 0, false)
  const yt = y03 + tH
  // 탑 옆 사다리·장비 상자·중간 작은 발판
  for (const sd of [-1, 1]) {
    put(group, box(0.9, 1.1, 0.45), M.white(), mx + 0.3, y03 + tH * 0.45, sd * (1.5 - tS * tH * 0.45 + 0.2))
    put(group, whiteColors(new THREE.SphereGeometry(0.55, 12, 8)), M.radome(), mx + 1.2, y03 + tH * 0.72, sd * 1.35)
  }
  const lad = ladder(tH * 0.9)
  lad.position.set(mx - 1.7 + tS * tH * 0.5 - 0.15, y03, 0)
  lad.rotation.y = Math.PI
  group.add(lad)
  put(group, box(3.4, 0.16, 3.6), M.grille(), mx, y03 + tH * 0.58, 0)
  railPoly(group, chamferRect(mx - 1.7, mx + 1.7, 1.8, 0, 0), y03 + tH * 0.58 + 0.08, 0.7)
  // 꼭대기 플랫폼(갈색 미끄럼 방지 바닥 + 난간) — 넓게 내밀림
  const plat = chamferRect(mx - 2.6, mx + 3.4, 3.0, 0.8, 0.4)
  put(group, frustum(offsetPoly(plat, 0.9), plat, yt - 0.9, yt, { ao: false }), P)
  put(group, frustum(plat, plat, yt, yt + 0.06, { ao: false }), solid('#6d5a44', { roughness: 0.95 }))
  railPoly(group, offsetPoly(plat, 0.1), yt + 0.06, 0.8)
  for (const [ddx, ddz] of [[2.6, 2.2], [2.6, -2.2], [-1.8, 2.2], [-1.8, -2.2]]) put(group, whiteColors(new THREE.SphereGeometry(0.42, 12, 8)), M.radome(), mx + ddx, yt + 0.5, ddz)
  // 회전 레이더(플랫폼 위 받침 + 가로 안테나)
  put(group, cyl(0.45, 0.55, 1.2, 12), M.dark(), mx + 0.6, yt + 0.6, 0)
  const head = put(group, box(0.5, 1.2 + radarLv * 0.3, 5.0 + radarLv), M.white(), mx + 0.9, yt + 1.6, 0)
  head.name = 'spin'
  // 기둥 + 원통 안테나 + 피뢰침
  put(group, cyl(0.16, 0.24, 4.6, 8), P, mx - 1.2, yt + 2.3, 0)
  put(group, cyl(0.5, 0.5, 0.9, 14), M.white(), mx - 1.2, yt + 4.9, 0)
  put(group, cyl(0.04, 0.07, 3.0, 5), M.dark(), mx - 1.2, yt + 6.8, 0)
  const yd = new THREE.Group()
  yd.position.x = mx + 0.2
  yardArm(yd, yt - 2.4, 8.5, M.dark(), M.white())
  group.add(yd)

  // 앞 연돌(각진 사각, 위 검은 배기)
  const fx = -11
  funnelBurke(group, fx, y01, 8.4, 7.6, 8.2, grey, grey)
  // 함대함 발사통(연돌 사이, 양현으로 비스듬히)
  if (up.ssm !== false) {
    for (const s of [-1, 1]) {
      const q = ssmQuad(5.0)
      q.position.set(-20, y01, s * 2.3)
      q.rotation.y = Math.PI + s * 0.35
      group.add(q)
    }
  }
  for (const s of [-1, 1]) {
    // 단정(연돌 옆, 대빗)
    const b = rhib(7.0)
    b.position.set(-3.5, y01 + 1.4, s * (f.halfBreadth(-3.5, y01) - 1.6))
    group.add(b)
    for (const dx of [-2.6, 2.6]) {
      put(group, box(0.35, 2.6, 0.35), P, -3.5 + dx, y01 + 1.3, s * (f.halfBreadth(-3.5, y01) - 0.6))
      put(group, box(0.3, 0.3, 1.4), P, -3.5 + dx, y01 + 2.6, s * (f.halfBreadth(-3.5, y01) - 1.2))
    }
    const lr = liferafts(4)
    lr.position.set(-31, y01, s * (f.halfBreadth(-31, y01) - 1.3))
    group.add(lr)
    const d = decoy()
    d.position.set(-16, y01, s * 5.2)
    group.add(d)
  }
  // 뒤 연돌 블록 + 대공 탐색 레이더 마스트(넓은 사각 안테나)
  const ax = -30
  const aPoly = chamferRect(ax - 5, ax + 5, 4.4, 1.4, 1.0)
  const aS = [0.1, 0.12, 0.08, 0.12, 0.1, 0.12, 0.08, 0.12]
  const aH = 7.4
  put(group, block(aPoly, y01, aH, aS), P)
  put(group, fillet(aPoly, y01, aS, 0.3), P, 0, 0, 0, false)
  const aRoof = offsetPoly(aPoly, aS.map((x) => x * aH))
  railPoly(group, aRoof, y01 + aH, 0.9)
  for (const i of [0, 4]) {
    const l = new THREE.Group()
    const pl = new THREE.PlaneGeometry(5, 1.4)
    pl.rotateY(Math.PI / 2)
    put(l, pl, M.louver(), 0, 0, 0, false)
    group.add(mountOnWall(l, aPoly, i, y01, aH, aS[i], 0.55, 0.03))
  }
  // 배기구(뒤 연돌 꼭대기 뒤쪽)
  for (const s of [-1, 1]) {
    const c = put(group, cyl(0.8, 0.9, 1.4, 14), M.black(), ax - 3, y01 + aH + 0.7, s * 1.2)
    c.scale.set(1.2, 1, 1)
  }
  const am = new THREE.Group()
  am.position.set(ax + 1.5, y01 + aH, 0)
  group.add(am)
  const legs = [[1.1, 1.1], [1.1, -1.1], [-1.1, 1.1], [-1.1, -1.1]].map(([a2, b3]) => new THREE.Vector3(a2, 0, b3))
  const apex = new THREE.Vector3(0, 6.2, 0)
  for (const pp of legs) rod(am, pp, apex.clone().add(new THREE.Vector3(pp.x * 0.35, 0, pp.z * 0.35)), 0.13, P, 6)
  for (const t of [0.33, 0.66]) {
    const pts = legs.map((pp) => pp.clone().lerp(apex.clone().add(new THREE.Vector3(pp.x * 0.35, 0, pp.z * 0.35)), t))
    for (let i = 0; i < 4; i += 1) rod(am, pts[[0, 1, 3, 2][i]], pts[[0, 1, 3, 2][(i + 1) % 4]], 0.07, P, 4)
  }
  put(am, box(1.6, 0.2, 1.6), M.grille(), 0, 6.2, 0)
  // 넓은 사각 격자 안테나(회전)
  const big = new THREE.Group()
  big.position.set(0, 7.6, 0)
  big.name = 'spin2'
  am.add(big)
  const face = new THREE.PlaneGeometry(7.2, 2.6)
  face.rotateY(Math.PI / 2)
  put(big, face, M.grille(), 0.12, 0, 0, false).material = M.grille()
  put(big, box(0.18, 2.7, 7.3), M.dark(), -0.05, 0, 0)
  put(big, cyl(0.25, 0.3, 1.2, 8), M.dark(), -0.3, -0.9, 0)
  // 뒤 연돌 옆 돔(위성 통신)
  for (const s of [-1, 1]) {
    const sd = satDome(0.9)
    sd.position.set(ax - 1, y01 + aH, s * 2.9)
    group.add(sd)
  }

  // 격납고(선체 폭 가득) + 위 근접 방어 유도탄
  const hx0 = s1
  const hx1 = -37
  const hPoly = edgePoly(f, hx0, hx1, 0.3, 3, y01).map(([x, z]) => [x, z * 0.94])
  const hH = 4.4
  put(group, block(hPoly, y01, hH, 0.08), P)
  put(group, fillet(hPoly, y01, 0.08, 0.3), P, 0, 0, 0, false)
  const hRoof = offsetPoly(hPoly, 0.08 * hH)
  roofRail(group, hRoof, y01 + hH, [])
  edgeClutter(group, hRoof, y01 + hH, grey, { inset: 1.0, every: 3.0, seed: 9 })
  const ch = ciwsHeavy()
  ch.position.set(-41, y01 + hH, 0)
  group.add(ch)
  if (ciwsLv >= 1) {
    const c = ciwsGun()
    c.position.set(-52, y01 + hH, 0)
    group.add(c)
  }
  if (ciwsLv >= 2) {
    for (const s of [-1, 1]) {
      const c = ciwsGun()
      c.position.set(-25, y01, s * 5.0)
      group.add(c)
    }
  }
  const dw = f.halfBreadth(s1, D(s1)) * 1.1
  const door = new THREE.Mesh(new THREE.PlaneGeometry(dw, 5.2), M.shutter('#a3abb1'))
  door.position.set(s1 - 0.08, D(s1) + 2.6, 0)
  door.rotation.y = -Math.PI / 2
  group.add(door)
  put(group, box(0.35, 0.5, dw + 1.0), P, s1 - 0.2, D(s1) + 5.45, 0)
  for (const s of [-1, 1]) put(group, box(0.35, 5.4, 0.45), P, s1 - 0.2, D(s1) + 2.7, s * (dw / 2 + 0.25))
  for (const s of [-1, 1]) whip(group, fx - 5, y01 + 1, s * 3.6, 9, s * 0.07)

  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  let rotor = null
  if (aswLv >= 1) {
    const h = helo()
    h.position.set((f.xAft + s1) / 2, D((f.xAft + s1) / 2) + 0.1, 0)
    group.add(h)
    rotor = h.getObjectByName('rotor')
  }
  if (aswLv >= 2) towedArray(group, f)
  deckRails(group, f, [[s0 + 1, f.xBow - 15], [f.xAft + 0.4, s1 - 0.4]])
  const railPts = []
  for (let x = s1 + 0.5; x <= s0 - 0.5; x += 2) railPts.push(new THREE.Vector3(x, y01, f.halfBreadth(x, D(-10)) - 0.35 - 0.12 * 3.0))
  for (const s of [-1, 1]) railing(group, railPts.map((p) => new THREE.Vector3(p.x, p.y, p.z * s)))
  ensign(group, f)
  group.userData = { length: f.L, beam: f.B, rotor, spin: group.getObjectByName('spin'), waterline: waterline(f) }
  return group
}

// ── 호위함형 ─────────────────────────────────────────
function frigate(up, team) {
  const spec = {
    L: 129, B: 15.0, Bwl: 14.0, T: 4.6, Dmid: 6.0, Dbow: 8.8, Dstern: 5.4,
    stemRake: 0.07, forefoot: 0.13, knuckle: 0.6, knuckleFlare: 0.78, knuckleFwd: 0.22,
    entryWL: 0.5, entryDeck: 0.33, transomWL: 0.8, transomDeck: 0.9,
    dome: { len: 10, h: 2.8, w: 2.7, protrude: 2.0, drop: 0.5 },
    shaft: { z: 3.2, dia: 3.8, x: -50 },
  }
  const { f, group, grey } = baseHull(spec, team, team === 'blue' ? '873' : '')
  const dark = team === 'red' ? '#61666a' : '#7b858c'
  const P = paint(grey)
  const D = (x) => f.deckY(x)
  const vlsLv = up.vls ?? 0
  const radarLv = up.radar ?? 0
  const ciwsLv = up.ciws ?? 0
  const aswLv = up.asw ?? 0

  const gx = f.xBow - 24
  const gun = navalGun(grey, 0.85)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 13, breakwaterAt: 0.15 })
  const vc = 4 + vlsLv * 2
  const vx = gx - 7.5 - vc * 0.45
  const v = vls(vc, 4, 0.95)
  v.position.set(vx, D(vx) - 0.05, 0)
  group.add(v)

  // 상부 구조(함교~격납고 한 덩어리, 옆벽 기움)
  const s0 = vx - vc * 0.5 - 2.5
  const s1 = -42
  const lvl = 8.4 // 공개 사진(옆모습) 비례: 상부 구조 높이 ≈ 길이의 6.5%
  const y01 = D(-6) + lvl
  const poly1 = edgePoly(f, s1, s0, 0.9, 3, D(-6)).map(([x, z]) => (x > s0 - 0.1 ? [x, z * 0.55] : [x, z]))
  const d1b = deckBlock(f, poly1, null, 0.14, y01)
  put(group, d1b.geo, P)
  for (let i = 0; i < poly1.length; i += 1) if (i % 3 === 1) wallProps(group, poly1, i, d1b.y0, y01 - d1b.y0, 0.14, 2.4, dark, i)
  wallTrim(group, poly1, d1b.y0, y01 - d1b.y0, 0.14, grey, { seed: 4 })
  baseFillet(group, f, poly1, 0.14, grey, { r: 0.35 })
  const top1 = offsetPoly(poly1, 0.14 * (y01 - d1b.y0))
  // 함교 창(상부 구조 앞 경사면)
  const bx1 = s0
  for (let i = 0; i < poly1.length; i += 1) {
    const e = edgeNormal(poly1, i)
    if (e.mx > s0 - 0.5 && Math.abs(e.mz) < 0.1) group.add(mountOnWall(paneRow(e.len * 0.85, Math.max(3, Math.round((e.len * 0.85) / 1.2))), poly1, i, d1b.y0, y01 - d1b.y0, 0.14, 0.82, 0.02))
  }
  roofRail(group, top1, y01, [])

  // 통합 마스트(공개 사진 옆모습 기준): 넓은 받침 → 평판 레이더 단(발판) → 좁은 윗탑(돔) → 장대. 계단식으로 좁아진다
  const mx = bx1 - 11
  const mS = [0.12, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12]
  const tiers = [
    { hx: 5.0, hz: 4.3, cf: 1.8, h: 4.2 },
    { hx: 3.6, hz: 3.4, cf: 1.3, h: 5.4 },
    { hx: 2.0, hz: 1.9, cf: 0.7, h: 3.6 },
  ]
  let ty = y01
  let mPoly = null
  let mH = 0
  tiers.forEach((t, k) => {
    const poly = chamferRect(mx - t.hx, mx + t.hx, t.hz, t.cf, t.cf)
    put(group, block(poly, ty, t.h, mS), P)
    put(group, fillet(poly, ty, mS, k ? 0.2 : 0.3), P, 0, 0, 0, false)
    const top = offsetPoly(poly, mS.map((q) => q * t.h))
    // 단 사이 발판(격자) + 난간 + 장비
    const ring = top.map(([x, z]) => [mx + (x - mx) * 1.18, z * 1.2])
    put(group, frustum(ring, ring, ty + t.h - 0.05, ty + t.h + 0.1, { ao: false }), M.grille())
    railPoly(group, ring, ty + t.h + 0.1, 0.85)
    if (k === 1) {
      mPoly = poly
      mH = t.h
      const pw = 2.9 * (1 + radarLv * 0.1)
      for (const i of [1, 3, 5, 7]) group.add(mountOnWall(flatArray(pw, pw * 1.05), poly, i, ty, t.h, mS[i], 0.52, 0.12))
      for (const i of [2, 6]) group.add(mountOnWall(flatArray(2.0, 1.4), poly, i, ty, t.h, mS[i], 0.5, 0.12))
      for (const z of [-1, 1]) put(group, whiteColors(new THREE.SphereGeometry(0.55, 12, 8)), M.radome(), mx + t.hx * 0.7, ty + t.h + 0.7, z * t.hz)
    }
    if (k === 0) {
      for (const i of [1, 3, 5, 7]) group.add(mountOnWall(flatArray(1.4, 0.9), poly, i, ty, t.h, mS[i], 0.5, 0.12))
      const lad = new THREE.Group()
      lad.add(ladder(t.h * 0.9))
      group.add(mountOnWall(lad, poly, 4, ty, t.h, mS[4], 0.02, 0.1, -1.2))
      for (const z of [-1, 1]) {
        const e = eoTracker()
        e.position.set(mx + t.hx * 0.9, ty + t.h + 0.1, z * t.hz * 0.95)
        group.add(e)
      }
    }
    ty += t.h + 0.1
  })
  void mPoly
  void mH
  const ym = ty
  // 꼭대기: 적외선 탐지 원통(돔) + 항해 레이더 + 장대
  const dome = lathe([[0, 0], [1.3, 0], [1.3, 1.4], [1.0, 2.3], [0, 2.7]], 20)
  put(group, dome, M.radome(), mx, ym, 0)
  put(group, cyl(0.08, 0.14, 6.5, 6), M.dark(), mx - 0.6, ym + 2.7 + 3.2, 0)
  mastTop(group, mx - 0.6, ym + 5.6, { span: 1.8 })
  const sp = put(group, box(0.5, 0.9, 4.6 + radarLv * 0.5), M.white(), mx + 2.6, ym - 3.0, 0)
  sp.name = 'spin'
  const yard = new THREE.Group()
  yard.position.set(mx - 0.5, ym + 3.0, 0)
  yardArm(yard, 0, 8, M.dark(), M.white())
  group.add(yard)
  for (const s of [-1, 1]) {
    const sd = satDome(0.8)
    sd.position.set(mx - 7.5, y01, s * 3.4)
    group.add(sd)
  }

  // 가운데 한 단 높은 구조(창 줄 + 뒤쪽 배기 격자 — 사진에서 연돌이 따로 솟지 않음)
  const fx = -7.5
  const fPoly = chamferRect(fx - 6.2, fx + 6.2, 4.6, 0.8, 0.8)
  const fS = 0.1
  const fH = 1.9
  put(group, block(fPoly, y01, fH, fS), P)
  put(group, fillet(fPoly, y01, fS, 0.2), P, 0, 0, 0, false)
  for (const i of [0, 4]) group.add(mountOnWall(paneRow(9, 6, 0.8, 1.0), fPoly, i, y01, fH, fS, 0.55, 0.02))
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.6), M.grille())
  fg.rotation.x = -Math.PI / 2
  fg.position.set(fx - 3.2, y01 + fH + 0.02, 0)
  group.add(fg)
  for (const z of [-1.6, 1.6]) put(group, cyl(0.35, 0.4, 0.8, 10), M.black(), fx - 3.2, y01 + fH + 0.4, z)
  roofRail(group, offsetPoly(fPoly, fS * fH), y01 + fH, [])
  if (up.ssm !== false) {
    for (const s of [-1, 1]) {
      const q = ssmQuad(4.6)
      q.position.set(-22, y01, s * 2.0)
      q.rotation.y = Math.PI + s * 0.25
      group.add(q)
    }
  }
  for (const s of [-1, 1]) {
    // 상부 구조 옆 단정 칸(검은 개구부) + 안쪽 단정
    const bxB = -15
    const hbB = f.halfBreadth(bxB, D(bxB)) - 0.9
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.0), M.black())
    bay.position.set(bxB, D(bxB) + 2.2 + 0.4, s * (hbB - 0.14 * 2.6 + 0.04))
    bay.rotation.y = s > 0 ? 0 : Math.PI
    bay.rotation.x = s * -Math.atan(0.14)
    group.add(bay)
    const b = rhib(6.2)
    b.position.set(bxB, D(bxB) + 1.4, s * (hbB - 1.6))
    group.add(b)
    const lr = liferafts(4)
    lr.position.set(-30, y01, s * 4.4)
    group.add(lr)
    const d = decoy()
    d.position.set(-16.5, y01, s * 4.0)
    group.add(d)
  }
  // 격납고 위 근접 방어
  const ch = up.ram ? ramLauncher() : ciwsGun()
  ch.position.set(-36, y01, 0)
  group.add(ch)
  if (ciwsLv >= 1) {
    const c = ciwsGun()
    c.position.set(s0 - 2, D(s0 - 2) + 0.1 + 2.2, 0)
    put(group, block(chamferRect(s0 - 4.5, s0 + 0.5, 2.2, 0.6, 0.6), D(s0 - 2) - 0.2, 2.4, 0.15), P)
    group.add(c)
  }
  if (ciwsLv >= 2) {
    const c = ciwsGun()
    c.position.set(-26, y01, 0)
    group.add(c)
  }
  const dw = f.halfBreadth(s1, D(s1)) * 1.1
  const door = new THREE.Mesh(new THREE.PlaneGeometry(dw, 5.0), M.shutter('#a3abb1'))
  door.position.set(s1 - 0.12, D(s1) + 2.6, 0)
  door.rotation.y = -Math.PI / 2
  group.add(door)
  put(group, box(0.35, 0.5, dw + 1.0), P, s1 - 0.25, D(s1) + 5.35, 0)
  for (const s of [-1, 1]) put(group, box(0.35, 5.2, 0.45), P, s1 - 0.25, D(s1) + 2.6, s * (dw / 2 + 0.25))
  for (const s of [-1, 1]) whip(group, -16, y01, s * 3.4, 8, s * 0.07)

  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  let rotor = null
  if (aswLv >= 1) {
    const h = helo()
    h.position.set((f.xAft + s1) / 2, D((f.xAft + s1) / 2) + 0.1, 0)
    group.add(h)
    rotor = h.getObjectByName('rotor')
  }
  if (aswLv >= 2) towedArray(group, f)
  deckRails(group, f, [[s0 + 1, f.xBow - 13], [f.xAft + 0.4, s1 - 0.4], [s1 + 0.5, s0 - 0.5]])
  ensign(group, f)
  group.userData = { length: f.L, beam: f.B, rotor, spin: group.getObjectByName('spin'), waterline: waterline(f) }
  return group
}

// 경비·지원·특수 함종(auxships.js)이 같은 선체·부품 품질을 쓰도록 공통 도우미를 내보낸다.
export { baseHull, paneRow, deckSurf, baseFillet, appendages, hullNumber, conformPlane, draftMarks, edgePoly, deckBlock, edgeNormal, mountOnWall, windowStrip, wallProps, bowFittings, deckRails, roofRail, flightDeck, towedArray, ensign, V_MIN, V_MAX }
