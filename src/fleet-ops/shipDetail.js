// 함정 세부 부품 2차(공개 사진으로 널리 알려진 일반 형태만 단순화): 현창·함교 날개·격납고 문틀·보급 기둥·크레인·상륙정·차량·쌍열포·배관.
// 상용 모델·도면을 본뜨지 않은 절차적 형상이다. 단위 m, 선수 +X, 위 +Y.
import * as THREE from 'three'
import { M, box, cyl, ladder, lathe, paint, put, railing, rod, solid, whiteColors } from './shipKit.js'
import { conformPlane, edgeNormal, mountOnWall } from './warship.js'

const cache = new Map()

/** 둥근 현창 줄 텍스처(투명 배경 + 테두리 있는 짙은 유리) — 한 장 = 현창 1개 간격 */
function portTexture() {
  if (cache.has('portTex')) return cache.get('portTex')
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const g = c.getContext('2d')
  g.clearRect(0, 0, 64, 64)
  g.fillStyle = 'rgba(205,210,214,0.95)'
  g.beginPath()
  g.arc(32, 32, 22, 0, Math.PI * 2)
  g.fill()
  const gr = g.createRadialGradient(26, 26, 2, 32, 32, 18)
  gr.addColorStop(0, '#46606f')
  gr.addColorStop(0.6, '#152129')
  gr.addColorStop(1, '#0a1014')
  g.fillStyle = gr
  g.beginPath()
  g.arc(32, 32, 17, 0, Math.PI * 2)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.anisotropy = 8
  cache.set('portTex', t)
  return t
}

function portMaterial() {
  if (!cache.has('portMat')) cache.set('portMat', new THREE.MeshStandardMaterial({ map: portTexture(), transparent: true, alphaTest: 0.3, roughness: 0.2, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false }))
  return cache.get('portMat')
}

/** 텍스처 한 장 = 현창 1개: u 좌표를 개수만큼 늘린다 */
function repeatU(geo, n) {
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * n)
  return geo
}

/** 외판 현창 줄: x0~x1 구간, 높이 y, 간격 pitch, 지름 d */
export function hullPorts(group, f, x0, x1, y, { pitch = 2.2, d = 0.5 } = {}) {
  const n = Math.max(1, Math.round((x1 - x0) / pitch))
  const w = n * pitch
  const xc = (x0 + x1) / 2
  const h = (d * 64) / 44
  for (const s of [-1, 1]) {
    const geo = repeatU(conformPlane(f, xc, y, w, h, s, Math.max(4, n), 1), n)
    put(group, geo, portMaterial(), 0, 0, 0, false)
  }
}

/** 상부 구조 벽면 현창 줄(경사 벽에 붙음) — 옆벽(|nz|가 큰 변)에만 */
export function wallPorts(group, poly, base, h, slope, rows, { pitch = 1.5, d = 0.42, minLen = 2.5 } = {}) {
  for (let i = 0; i < poly.length; i += 1) {
    const e = edgeNormal(poly, i)
    if (Math.abs(e.nz) < 0.9 || e.len < minLen) continue
    const n = Math.max(1, Math.round((e.len * 0.84) / pitch))
    for (const t of rows) {
      const geo = new THREE.PlaneGeometry(n * pitch, (d * 64) / 44)
      geo.rotateY(Math.PI / 2)
      repeatU(geo, n)
      const g = new THREE.Group()
      put(g, geo, portMaterial(), 0, 0, 0, false)
      group.add(mountOnWall(g, poly, i, base, h, slope, t, 0.03))
    }
  }
}

/** 함교 날개: 함교 옆으로 내민 발판 + 난간 + 측면 창 (x 앞끝, y 바닥, 반폭 hz에서 바깥으로 len) */
export function bridgeWings(group, x, y, hz, len, color, { depth = 2.6 } = {}) {
  for (const s of [-1, 1]) {
    put(group, box(depth, 0.28, len), paint(color), x - depth / 2, y, s * (hz + len / 2 - 0.2))
    // 아래 받침(쐐기)
    const brace = put(group, box(depth * 0.8, 0.9, 0.18), paint(color), x - depth / 2, y - 0.55, s * (hz + len - 0.8))
    brace.rotation.x = s * 0.5
    // 바깥 가림판 + 위 난간
    put(group, box(depth, 1.0, 0.1), paint(color), x - depth / 2, y + 0.62, s * (hz + len - 0.25))
    put(group, box(0.1, 1.0, len - 0.3), paint(color), x - 0.05, y + 0.62, s * (hz + len / 2 - 0.1))
    // 견시용 쌍안경 받침·탐조등
    put(group, cyl(0.06, 0.06, 1.0, 6), M.dark(), x - 0.6, y + 0.65, s * (hz + len - 0.7))
    put(group, cyl(0.28, 0.28, 0.4, 12), M.white(), x - 0.6, y + 1.3, s * (hz + len - 0.7)).rotation.z = Math.PI / 2
  }
}

/** 격납고 문: 셔터 + 굵은 문틀 + 위 조명 2개 + 문 앞 문턱 */
export function hangarFrame(group, x, y, w, h, color, shutter) {
  const door = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.shutter(shutter))
  door.position.set(x - 0.12, y + h / 2, 0)
  door.rotation.y = -Math.PI / 2
  group.add(door)
  const P = paint(color)
  put(group, box(0.35, 0.55, w + 1.1), P, x - 0.25, y + h + 0.25, 0)
  for (const s of [-1, 1]) put(group, box(0.35, h + 0.2, 0.5), P, x - 0.25, y + h / 2, s * (w / 2 + 0.25))
  put(group, box(0.4, 0.12, w), M.dark(), x - 0.3, y + 0.05, 0)
  for (const s of [-1, 1]) {
    const l = put(group, cyl(0.16, 0.24, 0.4, 10), M.white(), x - 0.5, y + h + 0.7, s * w * 0.3)
    l.rotation.z = Math.PI / 2 + 0.5
  }
  // 문 가운데 세로 이음(두 짝)
  put(group, box(0.05, h, 0.12), M.dark(), x - 0.15, y + h / 2, 0)
}

/** 굴뚝 옆면 환기 루버 + 꼭대기 테두리·기적 */
export function funnelTrim(group, x, y, len, w, h) {
  for (const s of [-1, 1]) {
    const v = new THREE.PlaneGeometry(len * 0.55, h * 0.32)
    const m = put(group, v, M.louver(), x + len * 0.05, y + h * 0.45, s * (w / 2 + 0.02 - 0.18 * h * 0.45 * 0.2), false)
    m.rotation.y = s > 0 ? 0 : Math.PI
  }
  put(group, cyl(0.12, 0.16, 0.9, 8), M.steel(), x + len * 0.35, y + h + 0.45, 0)
}

/** 접는 굴절 크레인(갑판 받침 + 두 마디 붐 + 갈고리) */
export function knuckleCrane(color, { reach = 12, yaw = 0 } = {}) {
  const g = new THREE.Group()
  const P = paint(color)
  put(g, cyl(0.9, 1.1, 2.6, 16), P, 0, 1.3, 0)
  const head = new THREE.Group()
  head.position.y = 2.6
  head.rotation.y = yaw
  g.add(head)
  put(head, box(2.2, 1.4, 1.8), P, 0, 0.7, 0)
  put(head, box(1.0, 1.0, 0.9), M.glass(), 0.9, 0.9, 0.9)
  // 첫째 붐(위로 들림) — 끝에서 둘째 붐이 아래로 꺾임
  const a = 0.85
  const l1 = reach * 0.55
  const b1 = put(head, box(l1, 0.7, 0.6), solid('#d9a72f', { roughness: 0.55 }), Math.cos(a) * l1 / 2, 1.4 + Math.sin(a) * l1 / 2, 0)
  b1.rotation.z = a
  const kx = Math.cos(a) * l1
  const ky = 1.4 + Math.sin(a) * l1
  const l2 = reach * 0.5
  const a2 = -0.35
  const b2 = put(head, box(l2, 0.55, 0.5), solid('#d9a72f', { roughness: 0.55 }), kx + Math.cos(a2) * l2 / 2, ky + Math.sin(a2) * l2 / 2, 0)
  b2.rotation.z = a2
  // 유압 실린더
  rod(head, new THREE.Vector3(0.4, 1.0, 0), new THREE.Vector3(kx * 0.5, 1.4 + Math.sin(a) * l1 * 0.5, 0), 0.12, M.steel(), 6)
  const tx = kx + Math.cos(a2) * l2
  const ty = ky + Math.sin(a2) * l2
  rod(head, new THREE.Vector3(tx, ty, 0), new THREE.Vector3(tx, ty - 3.5, 0), 0.03, M.dark(), 4)
  put(head, box(0.5, 0.6, 0.4), solid('#d9a72f'), tx, ty - 3.8, 0)
  return g
}

/** 상륙정(LCM형): 평평한 화물칸 + 앞 램프 + 뒤 조타실 */
export function landingCraft(len = 15, color = '#7c858b') {
  const g = new THREE.Group()
  const w = len * 0.29
  const P = paint(color)
  // 바닥 선체(앞쪽 경사)
  const shape = new THREE.Shape()
  shape.moveTo(-len / 2, 0)
  shape.lineTo(len / 2 - 1.4, 0)
  shape.lineTo(len / 2, 1.4)
  shape.lineTo(len / 2, 2.2)
  shape.lineTo(-len / 2, 2.2)
  shape.lineTo(-len / 2, 0)
  const hull = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false })
  hull.translate(0, 0, -w / 2)
  put(g, whiteColors(hull), P)
  // 화물칸(어두운 바닥) + 양옆 벽
  put(g, box(len * 0.62, 0.1, w - 0.8), solid('#4b5257', { roughness: 0.9 }), len * 0.06, 2.25, 0)
  // 앞 램프(살짝 높은 판)
  put(g, box(0.3, 2.4, w - 0.4), P, len / 2 - 0.15, 2.9, 0)
  // 조타실
  put(g, box(2.6, 1.8, w * 0.55), P, -len / 2 + 1.8, 3.1, 0)
  put(g, box(0.1, 0.6, w * 0.45), M.glass(), -len / 2 + 3.15, 3.55, 0)
  put(g, cyl(0.04, 0.05, 2.2, 5), M.dark(), -len / 2 + 1.4, 5.0, 0)
  return g
}

/** 받침 위 대빗(단정 크레인 팔) 한 쌍 */
export function davits(group, x, y, z, span, side, color) {
  for (const dx of [-span / 2, span / 2]) {
    const g = new THREE.Group()
    put(g, box(0.5, 3.2, 0.5), paint(color), 0, 1.6, 0)
    const arm = put(g, box(0.4, 0.4, 2.6), paint(color), 0, 3.2, side * 1.1)
    arm.rotation.x = side * -0.4
    rod(g, new THREE.Vector3(0, 3.5, side * 2.2), new THREE.Vector3(0, 1.4, side * 2.2), 0.03, M.dark(), 4)
    g.position.set(x + dx, y, z)
    group.add(g)
  }
}

/** 차량(갑판 적재 표시용): kind = 'truck' | 'amph' | 'jeep' */
export function vehicle(kind = 'truck', color = '#5e6b4a') {
  const g = new THREE.Group()
  const P = solid(color, { roughness: 0.8 })
  const wheel = cyl(0.5, 0.5, 0.35, 12)
  wheel.rotateX(Math.PI / 2)
  if (kind === 'amph') {
    // 상륙돌격장갑차형(상자 차체 + 앞 경사 + 작은 포탑)
    put(g, box(7.8, 2.2, 3.2), P, 0, 1.4, 0)
    const nose = put(g, box(1.8, 1.6, 3.2), P, 4.3, 1.0, 0)
    nose.rotation.z = 0.6
    put(g, box(1.4, 0.7, 1.1), P, 1.6, 2.85, 1.0)
    put(g, box(7.6, 0.45, 0.25), M.rubber(), 0, 0.5, 1.6)
    put(g, box(7.6, 0.45, 0.25), M.rubber(), 0, 0.5, -1.6)
  } else if (kind === 'jeep') {
    put(g, box(4.2, 1.0, 1.9), P, 0, 1.0, 0)
    put(g, box(1.6, 0.8, 1.8), P, -0.6, 1.9, 0)
    for (const [dx, dz] of [[1.4, 0.9], [-1.4, 0.9], [1.4, -0.9], [-1.4, -0.9]]) put(g, wheel, M.rubber(), dx, 0.5, dz)
  } else {
    put(g, box(2.2, 2.3, 2.4), P, 2.6, 1.8, 0)
    put(g, box(0.05, 0.7, 2.0), M.glass(), 3.72, 2.3, 0)
    put(g, box(5.0, 2.6, 2.5), solid('#4f5a3e', { roughness: 0.95 }), -1.2, 2.1, 0)
    put(g, box(7.6, 0.4, 2.2), M.dark(), 0, 0.9, 0)
    for (const dx of [2.6, -0.6, -2.4]) for (const dz of [1.0, -1.0]) put(g, wheel, M.rubber(), dx, 0.5, dz)
  }
  return g
}

/** 40mm 쌍열포(경사 방패 포탑 + 포신 2문) */
export function twinGun(color, scale = 1) {
  const g = new THREE.Group()
  const s = scale
  const P = paint(color)
  put(g, cyl(1.5 * s, 1.7 * s, 0.6 * s, 18), P, 0, 0.3 * s, 0)
  const sh = new THREE.Shape()
  sh.moveTo(-1.9 * s, 0)
  sh.lineTo(1.3 * s, 0)
  sh.lineTo(1.9 * s, 0.7 * s)
  sh.lineTo(1.2 * s, 1.6 * s)
  sh.lineTo(-1.6 * s, 1.6 * s)
  sh.lineTo(-1.9 * s, 0)
  const tur = new THREE.ExtrudeGeometry(sh, { depth: 2.4 * s, bevelEnabled: true, bevelSize: 0.08 * s, bevelThickness: 0.08 * s, bevelSegments: 1 })
  tur.translate(0, 0, -1.2 * s)
  put(g, whiteColors(tur), P, 0, 0.6 * s, 0)
  for (const dz of [-0.45, 0.45]) {
    const b = put(g, cyl(0.07 * s, 0.11 * s, 3.4 * s, 8), M.steel(), 3.0 * s, 1.35 * s, dz * s)
    b.rotation.z = Math.PI / 2 - 0.08
    const sl = put(g, cyl(0.16 * s, 0.16 * s, 0.9 * s, 10), M.dark(), 1.9 * s, 1.25 * s, dz * s)
    sl.rotation.z = Math.PI / 2
  }
  return g
}

/** 원격 사격 무장(작은 기관포) */
export function rws(color) {
  const g = new THREE.Group()
  put(g, cyl(0.45, 0.55, 0.5, 12), paint(color), 0, 0.25, 0)
  put(g, box(1.2, 0.7, 0.9), paint(color), 0, 0.85, 0)
  put(g, box(0.4, 0.4, 0.4), M.glass(), 0.3, 1.35, 0.25)
  put(g, cyl(0.05, 0.06, 1.8, 6), M.dark(), 1.3, 0.85, 0).rotation.z = Math.PI / 2
  return g
}

/** 늘어진 호스(현수선 근사 튜브) */
export function hose(group, a, b, sag, r = 0.18, material = M.rubber()) {
  const pts = []
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10
    const p = a.clone().lerp(b, t)
    p.y -= sag * 4 * t * (1 - t)
    pts.push(p)
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, r, 6, false)
  put(group, tube, material, 0, 0, 0, false)
}

/** 해상 보급 기둥(킹포스트 2개 + 가로보 + 양현 활대·트롤리·호스·받침·조종실) — 바닥 y, 선체 반폭 hb */
export function rasStation(group, x, y, hb, color, { h = 15, seed = 0 } = {}) {
  const P = paint(color)
  const hz = Math.min(hb * 0.38, 4.6)
  // 기둥: 아래 굵고 위 가늘어짐 + 꼭대기 모자
  for (const s of [-1, 1]) {
    put(group, cyl(0.45, 0.75, h, 12), P, x, y + h / 2, s * hz)
    put(group, cyl(0.6, 0.5, 0.5, 12), M.dark(), x, y + h + 0.25, s * hz)
    // 사다리·안전 고리
    rod(group, new THREE.Vector3(x - 0.8, y, s * hz), new THREE.Vector3(x - 0.8, y + h - 1, s * hz), 0.04, M.dark(), 4)
  }
  // 위·중간 가로보
  put(group, box(1.2, 1.0, hz * 2 + 1.0), P, x, y + h - 0.5, 0)
  put(group, box(0.8, 0.5, hz * 2), P, x, y + h * 0.6, 0)
  // 작업 발판(중간)
  put(group, box(2.2, 0.15, hz * 2 + 1.6), M.grille(), x, y + h * 0.6 - 0.3, 0)
  for (const s of [-1, 1]) {
    // 바깥 팔(가로보에서 현측 쪽으로 내민 받침 + 트롤리 블록)
    const ax = put(group, box(0.7, 0.7, 4.2), P, x, y + h - 0.9, s * (hz + 2.4))
    ax.rotation.x = s * 0.12
    put(group, box(1.0, 0.9, 0.9), M.dark(), x, y + h - 1.7, s * (hz + 4.1))
    // 수송 줄(하이라인) — 바다 쪽으로 늘어짐
    hose(group, new THREE.Vector3(x, y + h - 1.6, s * (hz + 4.2)), new THREE.Vector3(x, y + h * 0.45, s * (hb + 14)), 2.5, 0.05, M.dark())
    // 연료 호스: 기둥 중간 안장(새들)에서 갑판 가장자리 쪽으로 늘어짐
    for (const k of [0, 1]) {
      const sy = y + h * (0.82 - k * 0.14)
      put(group, cyl(0.5, 0.5, 0.5, 10), M.dark(), x + 0.9, sy, s * (hz + 0.9 + k * 0.6)).rotation.x = Math.PI / 2
      hose(group, new THREE.Vector3(x + 0.9, sy, s * (hz + 1.0 + k * 0.6)), new THREE.Vector3(x + 1.2 + k, y + 1.4, s * (hb - 1.4)), 1.2 + k, 0.2)
    }
    // 현측 받침(호스 거치대·수신 프로브)
    put(group, box(2.6, 1.4, 1.0), P, x + 1.4, y + 0.7, s * (hb - 1.1))
    put(group, cyl(0.25, 0.3, 1.2, 10), solid('#d9a72f'), x + 1.4, y + 1.8, s * (hb - 1.1))
    // 보급 번호판(밝은 판)
    const sign = put(group, box(0.05, 1.0, 1.3), solid(seed % 2 ? '#e9e9e2' : '#d9a72f'), x - 0.1, y + h * 0.5, s * (hz + 0.5))
    sign.rotation.y = 0
  }
  // 기둥 아래 보급 조종실(창 있는 작은 집)
  put(group, box(2.6, 2.4, hz * 1.2), P, x - 2.2, y + 1.2, 0)
  put(group, box(0.05, 0.7, hz * 1.0), M.glass(), x - 0.88, y + 1.8, 0)
}

/** 갑판 배관 줄 + 받침 + 밸브 핸들 */
export function pipeRack(group, x0, x1, y, zs, { r = 0.36, every = 6 } = {}) {
  for (const z of zs) {
    const p = put(group, cyl(r, r, x1 - x0, 10), M.steel(), (x0 + x1) / 2, y + 0.9, z, false)
    p.rotation.z = Math.PI / 2
  }
  const zmin = Math.min(...zs) - 0.6
  const zmax = Math.max(...zs) + 0.6
  for (let x = x0 + 1; x < x1; x += every) {
    put(group, box(0.3, 0.5, zmax - zmin), M.dark(), x, y + 0.45, (zmin + zmax) / 2, false)
    for (const z of zs) {
      const w = put(group, new THREE.TorusGeometry(0.32, 0.05, 6, 14), solid(z > 0 ? '#c23b2e' : '#d9a72f'), x + 2.5, y + 1.6, z, false)
      w.rotation.x = Math.PI / 2
      put(group, cyl(0.06, 0.06, 0.4, 6), M.dark(), x + 2.5, y + 1.4, z, false)
    }
  }
}

/** 화물 승강기 해치·적재 칸(어두운 판 + 테두리) */
export function hatch(group, x, y, w, d, color) {
  put(group, box(w + 0.4, 0.35, d + 0.4), paint(color), x, y + 0.17, 0)
  put(group, box(w, 0.06, d), solid('#4a5157', { roughness: 0.85 }), x, y + 0.37, 0)
  for (let k = 1; k < 4; k += 1) put(group, box(0.08, 0.08, d), M.dark(), x - w / 2 + (w * k) / 4, y + 0.42, 0)
}

/** 회전 레이더 안테나(가로 막대형) */
export function radarBar(len) {
  const g = new THREE.Group()
  put(g, cyl(0.3, 0.4, 0.5, 10), M.dark(), 0, 0.25, 0)
  put(g, box(0.35, 0.5, len), M.white(), 0, 0.75, 0)
  put(g, box(0.15, 0.25, len * 0.9), M.dark(), -0.2, 0.75, 0)
  return g
}

/** 항해등·안테나 무더기(마스트 꼭대기) */
export function mastTop(group, x, y, { span = 2.4 } = {}) {
  put(group, cyl(0.05, 0.09, 4.2, 6), M.dark(), x, y + 2.1, 0)
  put(group, cyl(0.18, 0.18, 0.35, 8), M.white(), x, y + 4.35, 0)
  for (const s of [-1, 1]) {
    put(group, cyl(0.03, 0.05, 2.2, 5), M.dark(), x - 0.3, y + 1.1, s * span * 0.4)
    put(group, box(0.25, 0.25, 0.25), solid(s > 0 ? '#2f9e5a' : '#c23b2e', { emissive: s > 0 ? '#0d3a20' : '#3a0d0d' }), x + 0.2, y + 0.3, s * span * 0.5)
  }
  // ESM 원통 둘레
  put(group, cyl(0.55, 0.55, 0.7, 16), M.radome(), x, y + 1.0, 0)
}

/** 계단식 경사 사다리(갑판 사이) */
export function stairs(group, x, y, z, h, yaw = 0) {
  const g = new THREE.Group()
  const len = h * 1.1
  const flight = put(g, box(len * 1.05, 0.08, 0.8), M.grille(), 0, 0, 0)
  flight.rotation.z = Math.atan2(h, len)
  for (const s of [-1, 1]) {
    const r = put(g, box(len * 1.05, 0.06, 0.05), M.dark(), 0, 0.95, s * 0.42)
    r.rotation.z = Math.atan2(h, len)
  }
  g.position.set(x, y + h / 2, z)
  g.rotation.y = yaw
  group.add(g)
}

/** 상부 구조 옆벽 다듬기: 지붕 처마 띠·갑판 높이 이음선·세로 전선관·수밀문(문틀·손잡이·등)·환기 루버·외부 사다리.
 *  공개 사진에서 흔히 보이는 일반 의장만 단순화했다. 옆벽(|nz| 큰 변) 길이 3m 이상에만 붙는다. */
export function wallTrim(group, poly, base, h, slope, color, { seed = 1, doors = true } = {}) {
  const trim = paint(color)
  const frameM = solid(color, { roughness: 0.75 })
  let run = 0
  for (let i = 0; i < poly.length; i += 1) {
    const e = edgeNormal(poly, i)
    if (Math.abs(e.nz) < 0.7 || e.len < 1.2) continue
    const L = e.len
    const short = L < 6
    run += 1
    const at = (obj, t, out, along) => group.add(mountOnWall(obj, poly, i, base, h, slope, t, out, along))
    const strip = (w, hh, len) => {
      const g = new THREE.Group()
      put(g, box(w, hh, len), trim, 0, 0, 0, false)
      return g
    }
    // 처마 띠(빗물 받이) + 갑판 높이 이음선
    at(strip(0.12, 0.12, L * 0.97), Math.max(0.5, (h - 0.12) / h), 0.06, 0)
    for (let y = 2.55; y < h - 0.8; y += 2.55) at(strip(0.05, 0.07, L * 0.95), y / h, 0.03, 0)
    // 세로 전선관(일정 간격)
    const nC = short ? run % 2 : Math.floor(L / 7)
    for (let k = 0; k < nC; k += 1) {
      const along = short ? 0 : -L / 2 + (L / nC) * (k + 0.5) + 1.6
      if (!short && Math.abs(along) > L / 2 - 0.6) continue
      const g = new THREE.Group()
      put(g, box(0.1, h * 0.78, 0.32), trim, 0, 0, 0, false)
      at(g, 0.47, 0.06, along)
    }
    if (!doors || h < 2.3) continue
    // 수밀문: 문틀 + 문짝 + 손잡이 + 위 작업등
    const nD = short ? ((run + seed) % 4 === 1 ? 1 : 0) : Math.max(1, Math.floor(L / 11))
    for (let k = 0; k < nD; k += 1) {
      const along = short ? 0 : -L / 2 + (L / nD) * (k + 0.5) - 1.1 + ((seed + i + k) % 3) * 0.7
      if (!short && Math.abs(along) > L / 2 - 1) continue
      const d = new THREE.Group()
      put(d, box(0.06, 2.15, 1.12), frameM, 0, 0, 0, false)
      put(d, box(0.1, 1.9, 0.86), trim, 0.03, -0.04, 0, false)
      for (const dy of [-0.5, 0.45]) put(d, box(0.08, 0.07, 0.22), M.dark(), 0.1, dy, 0.28, false)
      put(d, box(0.22, 0.1, 0.3), M.dark(), 0.12, 1.25, 0, false)
      at(d, Math.min(0.5, 1.12 / h), 0.03, along)
      // 문 옆 환기 루버(높이)
      if (h > 3) {
        const v = new THREE.Group()
        const pg = new THREE.PlaneGeometry(0.9, 0.5)
        pg.rotateY(Math.PI / 2)
        put(v, pg, M.louver(), 0, 0, 0, false)
        at(v, Math.min(0.85, 2.4 / h), 0.03, short ? 0 : along + 1.6)
      }
    }
    // 외부 사다리(벽 끝쪽 한 곳)
    if (!short && (seed + i) % 2 === 0 && h > 2.4) {
      const ld = ladder(h - 0.2)
      ld.position.y = -(h - 0.2) / 2
      const g = new THREE.Group()
      g.add(ld)
      at(g, 0.5, 0.18, (L / 2 - 0.9) * (i % 4 < 2 ? 1 : -1))
    }
  }
}

export { railing }
