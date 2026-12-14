// 수상 전투함 절차적 3D 모델(가상 함형). 공개 사진으로 널리 알려진 국내 건조 함정의 '일반적인 배치'만 따른다.
//  - 구축함형(ddg): 대형 이지스 구축함의 일반 배치 — 함수 함포 → 전방 수직발사관 → 4면 팔각 레이더를 단 함교 블록
//    → 뒤로 기운 주 마스트 → 연돌 2개(사이에 함대함 발사통) → 후방 수직발사관 → 격납고(근접 방어) → 비행갑판.
//  - 호위함형(ffg): 신형 호위함의 일반 배치 — 함수 함포 → 수직발사관 → 함교와 하나로 이어진 통합 마스트(4면 평판 레이더)
//    → 낮은 연돌 → 격납고 → 비행갑판.
// 치수는 공개 개요 수준(구축함 약 166m×21m, 호위함 약 129m×15m)의 비례만 쓰고, 세부 장비 형상은 일반화·단순화했다.
// 실제 함의 도면·상세 제원·상용 게임 모델을 쓰지 않았다. 단위 m, 선수 +X, 위 +Y.
import * as THREE from 'three'
import { add, canvasTexture, ciws, deckTexture, helicopter, helipadTexture, hullGeometry, mat, vlsTexture } from './ships3d.js'

/** 옆에서 본 사다리꼴을 폭 방향으로 밀어낸 뒤, 높이에 따라 폭을 좁혀 스텔스형 경사 벽을 만든다. */
function deckhouse({ len, h, w, taper = 0.14, rakeF = 0.35, rakeA = 0.05, bevel = 0.25 }) {
  const shape = new THREE.Shape()
  shape.moveTo(-len / 2, 0)
  shape.lineTo(len / 2, 0)
  shape.lineTo(len / 2 - rakeF * h, h)
  shape.lineTo(-len / 2 + rakeA * h, h)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 })
  geo.translate(0, 0, -(w - bevel * 2) / 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const y = Math.max(0, pos.getY(i))
    pos.setZ(i, pos.getZ(i) * (1 - taper * (y / h)))
  }
  geo.computeVertexNormals()
  return geo
}

let windowTex = null
function windowTexture() {
  if (windowTex) return windowTex
  windowTex = canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = '#151d24'
    g.fillRect(0, 0, w, h)
    for (let x = 6; x < w; x += 42) {
      const grad = g.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#5d7a8f')
      grad.addColorStop(1, '#1b2833')
      g.fillStyle = grad
      g.fillRect(x, 8, 34, h - 16)
    }
  })
  return windowTex
}

let panelTex = null
function panelTexture() {
  if (panelTex) return panelTex
  panelTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#6f7c86'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#56626b'
    g.lineWidth = 2
    for (let i = 0; i <= 16; i += 1) {
      g.beginPath()
      g.moveTo((i * w) / 16, 0)
      g.lineTo((i * w) / 16, h)
      g.moveTo(0, (i * h) / 16)
      g.lineTo(w, (i * h) / 16)
      g.stroke()
    }
  })
  return panelTex
}

/** 팔각형 면 배열 레이더(구축함형). normal 방향을 바라보게 기울여 붙인다. */
function octPanel(group, x, y, z, yaw, size, team) {
  const g = new THREE.Group()
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.56, size * 0.56, 0.5, 8), mat(team === 'red' ? '#6f7377' : '#8e989f', { flatShading: true }))
  frame.rotation.z = Math.PI / 2
  frame.rotation.x = Math.PI / 8
  const face = new THREE.Mesh(new THREE.CircleGeometry(size * 0.5, 8, Math.PI / 8), new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: 0.4, metalness: 0.35, color: '#c9d2d8' }))
  face.rotation.y = Math.PI / 2
  face.position.x = 0.29
  g.add(frame, face)
  g.position.set(x, y, z)
  g.rotation.y = yaw
  g.rotation.z = -0.25
  g.traverse((n) => { n.castShadow = true })
  group.add(g)
}

/** 사각 평판 레이더(호위함형 통합 마스트). */
function flatPanel(group, x, y, z, yaw, w, h, tilt = 0.12) {
  const p = add(group, new THREE.BoxGeometry(0.35, h, w), new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: 0.45, metalness: 0.3 }), x, y, z)
  p.rotation.y = yaw
  p.rotation.z = -tilt
  return p
}

function stealthGun(group, x, y, grey) {
  const g = new THREE.Group()
  const shape = new THREE.Shape()
  shape.moveTo(-3.2, 0)
  shape.lineTo(3.4, 0)
  shape.lineTo(1.6, 2.4)
  shape.lineTo(-2.6, 2.6)
  shape.closePath()
  const turret = new THREE.ExtrudeGeometry(shape, { depth: 3.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 1 })
  turret.translate(0, 0, -1.8)
  const pos = turret.attributes.position
  for (let i = 0; i < pos.count; i += 1) pos.setZ(i, pos.getZ(i) * (1 - 0.22 * (pos.getY(i) / 2.6)))
  turret.computeVertexNormals()
  add(g, turret, mat(grey, { flatShading: true }), 0, 0.9, 0)
  add(g, new THREE.CylinderGeometry(2.9, 3.2, 0.9, 20), mat(grey), 0, 0.45, 0)
  const barrel = add(g, new THREE.CylinderGeometry(0.2, 0.32, 8.5, 12), mat('#4a5056'), 5.6, 2.1, 0)
  barrel.rotation.z = Math.PI / 2 - 0.08
  g.position.set(x, y, 0)
  group.add(g)
}

function funnel(group, x, y, len, w, h, grey) {
  add(group, deckhouse({ len, h, w, taper: 0.2, rakeF: 0.18, rakeA: -0.12, bevel: 0.3 }), mat(grey, { flatShading: true }), x, y, 0)
  const cap = add(group, new THREE.BoxGeometry(len * 0.8, 0.5, w * 0.62), mat('#1d2124'), x + h * 0.06, y + h + 0.1, 0)
  for (const dz of [-w * 0.15, w * 0.15]) add(group, new THREE.CylinderGeometry(0.55, 0.55, 1.2, 10), mat('#2a2e31'), x + h * 0.06, y + h + 0.5, dz)
  return cap
}

function boat(group, x, y, z) {
  const b = add(group, new THREE.CapsuleGeometry(1.1, 5.5, 4, 10), mat('#f08a24', { roughness: 0.7 }), x, y, z)
  b.rotation.z = Math.PI / 2
  b.scale.set(1, 1, 0.8)
  add(group, new THREE.BoxGeometry(2.4, 0.8, 1.4), mat('#ecedea'), x + 0.6, y + 0.9, z)
}

function railings(group, L, deckY, halfBeamAt, from, to) {
  const pts = []
  for (let x = from; x < to; x += 1.6) {
    const y = deckY(x)
    const z = halfBeamAt(x) * 1.02
    for (const s of [-1, 1]) pts.push(x, y, s * z, x, y + 1.1, s * z)
  }
  for (const s of [-1, 1]) {
    for (let x = from; x < to - 1.6; x += 1.6) pts.push(x, deckY(x) + 1.1, s * halfBeamAt(x) * 1.02, x + 1.6, deckY(x + 1.6) + 1.1, s * halfBeamAt(x + 1.6) * 1.02)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#d7dde1', transparent: true, opacity: 0.7 })))
}

function lattice(group, x, y, h, w, color) {
  // 주 마스트: 뒤로 기운 사각 기둥 + 가로대 + 안테나
  const g = new THREE.Group()
  const m = mat(color, { flatShading: true })
  const post = add(g, new THREE.CylinderGeometry(w * 0.18, w * 0.5, h, 4), m, 0, h / 2, 0)
  post.rotation.y = Math.PI / 4
  for (const [yy, span] of [[h * 0.45, w * 3.2], [h * 0.68, w * 2.4], [h * 0.86, w * 1.5]]) add(g, new THREE.BoxGeometry(0.35, 0.3, span), mat('#2d3237'), 0, yy, 0)
  add(g, new THREE.SphereGeometry(w * 0.45, 14, 10), mat('#eef0f0'), 0, h * 0.6, w * 0.9)
  add(g, new THREE.SphereGeometry(w * 0.45, 14, 10), mat('#eef0f0'), 0, h * 0.6, -w * 0.9)
  add(g, new THREE.CylinderGeometry(0.08, 0.08, h * 0.4, 5), mat('#2d3237'), 0, h * 1.18, 0)
  g.position.set(x, y, 0)
  g.rotation.z = 0.14
  group.add(g)
  return g
}

export function buildWarship({ type = 'ddg', up = {}, team = 'blue' }) {
  return type === 'ddg' ? destroyer(up, team) : frigate(up, team)
}

function common(L, B, D, T, team) {
  const grey = team === 'red' ? '#7d8287' : '#9da7af'
  const group = new THREE.Group()
  const geo = hullGeometry({ L, B, D, T, flare: 0.14, sheer: 0.32 })
  add(group, geo.hull, new THREE.MeshStandardMaterial({ color: grey, vertexColors: true, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }))
  add(group, geo.transom, mat(grey, { side: THREE.DoubleSide }))
  add(group, geo.deck, new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 })).position.y = 0.02
  // 선수 방파판
  const bx = L / 2 - L * 0.2
  const bw = geo.halfBeamAt(bx) * 1.6
  const breakwater = add(group, new THREE.BoxGeometry(0.4, 1.2, bw), mat(grey), bx, geo.deckY(bx) + 0.6, 0)
  breakwater.rotation.y = 0
  // 선수 소나 돔(물속)
  add(group, new THREE.SphereGeometry(2.4, 16, 10), mat('#7a2f2a'), L / 2 - 8, -T * 0.9, 0).scale.set(3, 0.8, 0.9)
  // 닻
  for (const s of [-1, 1]) add(group, new THREE.BoxGeometry(1.4, 1.6, 0.3), mat('#2a2e31'), L / 2 - 9, geo.deckY(L / 2 - 9) - 2.2, s * (geo.halfBeamAt(L / 2 - 9) + 0.05))
  return { group, grey, ...geo }
}

function destroyer(up, team) {
  const L = 166
  const B = 21.4
  const D = 9.5
  const T = 6.3
  const { group, grey, deckY, halfBeamAt } = common(L, B, D, T, team)
  const darker = team === 'red' ? '#6f7377' : '#929ca4'
  const white = '#eceeef'
  const y = (x) => deckY(x)

  // 함포·전방 수직발사관
  const gx = L / 2 - 30
  stealthGun(group, gx, y(gx), grey)
  const vlsLv = up.vls ?? 0
  const fcols = 6 + vlsLv * 2
  const fx = gx - 14
  add(group, new THREE.BoxGeometry(fcols * 1.5, 0.6, 9.6), new THREE.MeshStandardMaterial({ map: vlsTexture(fcols, 6), roughness: 0.75 }), fx, y(fx) + 0.3, 0)

  // 함교 블록(2단) + 창
  const hx = 26
  const h1 = 8.5
  const h2 = 9
  add(group, deckhouse({ len: 40, h: h1, w: B * 0.86, taper: 0.12, rakeF: 0.4, rakeA: 0.0 }), mat(grey, { flatShading: true }), hx, y(hx), 0)
  add(group, deckhouse({ len: 26, h: h2, w: B * 0.7, taper: 0.18, rakeF: 0.55, rakeA: 0.15 }), mat(grey, { flatShading: true }), hx + 1, y(hx) + h1, 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.5, 1.5), new THREE.MeshBasicMaterial({ map: windowTexture() }), hx + 13 - h2 * 0.55 * 0.62, y(hx) + h1 + h2 * 0.62, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.5
  // 상부 함교 지붕 장비
  add(group, new THREE.BoxGeometry(8, 1.6, B * 0.4), mat(darker, { flatShading: true }), hx - 2, y(hx) + h1 + h2 + 0.8, 0)
  // 4면 팔각 레이더: 앞쪽 두 면은 함교 앞 모서리, 뒤쪽 두 면은 블록 뒤 모서리
  const radarLv = up.radar ?? 0
  const rs = 6.4 * (1 + radarLv * 0.12)
  const ry = y(hx) + h1 + h2 * 0.55
  // 상부 블록 네 모서리를 45°로 깎은 면에 붙인다(블록 밖으로 살짝 나오게)
  const cz = B * 0.27
  octPanel(group, hx + 11.4, ry, cz, -Math.PI / 4, rs, team)
  octPanel(group, hx + 11.4, ry, -cz, Math.PI / 4, rs, team)
  octPanel(group, hx - 10.6, ry, cz, (-3 * Math.PI) / 4, rs, team)
  octPanel(group, hx - 10.6, ry, -cz, (3 * Math.PI) / 4, rs, team)
  // 레이더를 받치는 모서리 블록
  for (const [px, pz, yaw] of [[hx + 10.6, cz * 0.86, -Math.PI / 4], [hx + 10.6, -cz * 0.86, Math.PI / 4], [hx - 9.8, cz * 0.86, (-3 * Math.PI) / 4], [hx - 9.8, -cz * 0.86, (3 * Math.PI) / 4]]) {
    const b = add(group, new THREE.BoxGeometry(1.6, rs * 1.05, rs * 1.05), mat(grey, { flatShading: true }), px, ry, pz)
    b.rotation.y = yaw
    b.rotation.z = -0.25
  }
  const mast = lattice(group, hx - 8, y(hx) + h1 + h2 + 1.5, 19, 2.2, grey)
  if (radarLv >= 2) {
    const head = add(mast, new THREE.BoxGeometry(0.8, 1.3, 7), mat(white, { flatShading: true }), 0, 18, 0)
    head.name = 'spin'
  }

  // 연돌 2개와 그 사이 중앙 구조물·발사통
  add(group, deckhouse({ len: 46, h: 4.5, w: B * 0.72, taper: 0.1, rakeF: 0.1, rakeA: 0.1 }), mat(grey, { flatShading: true }), -6, y(-6), 0)
  funnel(group, 3, y(3) + 4.5, 10, B * 0.44, 9.5, darker)
  funnel(group, -19, y(-19) + 4.5, 10, B * 0.44, 8.5, darker)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k += 1) {
      const can = add(group, new THREE.BoxGeometry(6, 1.1, 1.3), mat('#7d878e'), -8, y(-8) + 5.3 + k * 1.2, s * (B * 0.14))
      can.rotation.z = 0.18
    }
    boat(group, -8, y(-8) + 4.9, s * (B * 0.36))
  }

  // 후방 수직발사관 + 격납고
  const ax = -34
  const acols = 4 + vlsLv
  add(group, new THREE.BoxGeometry(acols * 1.5, 0.6, 8), new THREE.MeshStandardMaterial({ map: vlsTexture(acols, 5), roughness: 0.75 }), ax, y(ax) + 0.3, 0)
  const hgx = -50
  add(group, deckhouse({ len: 22, h: 7.6, w: B * 0.88, taper: 0.1, rakeF: 0.05, rakeA: 0.0 }), mat(grey, { flatShading: true }), hgx, y(hgx), 0)
  for (const s of [-1, 1]) add(group, new THREE.PlaneGeometry(B * 0.34, 6), mat('#7f8990', { side: THREE.DoubleSide }), hgx - 11.05, y(hgx) + 3.2, s * B * 0.2, false).rotation.y = Math.PI / 2

  // 근접 방어(레벨에 따라 개수)
  const ciwsLv = up.ciws ?? 0
  ciws(group, hgx + 3, y(hgx) + 7.6, 0, white)
  ciws(group, hx + 15, y(hx) + h1, 0, white)
  if (ciwsLv >= 1) {
    // 함대공 근접 방어 발사기(상자형)
    const box = add(group, new THREE.BoxGeometry(2.2, 2, 2.6), mat(white, { flatShading: true }), hgx - 4, y(hgx) + 8.6, 0)
    box.rotation.z = 0.25
  }
  if (ciwsLv >= 2) {
    ciws(group, -12, y(-12) + 4.5, B * 0.3, white)
    ciws(group, -12, y(-12) + 4.5, -B * 0.3, white)
  }

  // 비행갑판·헬기·예인 소나
  const padX = -L / 2 + 13
  const pad = add(group, new THREE.PlaneGeometry(24, B * 0.88), new THREE.MeshStandardMaterial({ map: helipadTexture(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), padX, y(padX) + 0.06, 0, false)
  pad.rotation.x = -Math.PI / 2
  pad.rotation.z = -Math.PI / 2
  const aswLv = up.asw ?? 0
  let rotor = null
  if (aswLv >= 1) rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  if (aswLv >= 2) add(group, new THREE.CylinderGeometry(0.12, 0.12, 50, 5), mat('#ff9f3a'), -L / 2 - 25, 0.05, 2.5, false).rotation.z = Math.PI / 2
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 6)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}

function frigate(up, team) {
  const L = 129
  const B = 15
  const D = 8
  const T = 4.8
  const { group, grey, deckY, halfBeamAt } = common(L, B, D, T, team)
  const darker = team === 'red' ? '#6f7377' : '#929ca4'
  const white = '#eceeef'
  const y = (x) => deckY(x)

  const gx = L / 2 - 24
  stealthGun(group, gx * 1, y(gx), grey)
  const vlsLv = up.vls ?? 0
  const vc = 4 + vlsLv * 2
  const vx = gx - 11
  add(group, new THREE.BoxGeometry(vc * 1.4, 0.55, 5.6), new THREE.MeshStandardMaterial({ map: vlsTexture(vc, 4), roughness: 0.75 }), vx, y(vx) + 0.28, 0)

  // 함교부터 격납고까지 이어진 상부 구조
  const sx = -6
  add(group, deckhouse({ len: 70, h: 6.5, w: B * 0.84, taper: 0.12, rakeF: 0.5, rakeA: 0.0 }), mat(grey, { flatShading: true }), sx, y(sx), 0)
  const bx = 18
  add(group, deckhouse({ len: 20, h: 4.5, w: B * 0.74, taper: 0.16, rakeF: 0.7, rakeA: 0.1 }), mat(grey, { flatShading: true }), bx, y(bx) + 6.5, 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.48, 1.3), new THREE.MeshBasicMaterial({ map: windowTexture() }), bx + 10 - 4.5 * 0.7 * 0.6, y(bx) + 6.5 + 4.5 * 0.6, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.55

  // 통합 마스트: 위로 좁아지는 피라미드 + 4면 평판 레이더
  const mx = bx - 6
  const mh = 15
  const mastGeo = new THREE.CylinderGeometry(2.6, 5.2, mh, 4, 1)
  mastGeo.rotateY(Math.PI / 4)
  add(group, mastGeo, mat(grey, { flatShading: true }), mx, y(mx) + 11 + mh / 2, 0)
  const radarLv = up.radar ?? 0
  const pw = 3.3 * (1 + radarLv * 0.12)
  const py = y(mx) + 11 + mh * 0.58
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2
    flatPanel(group, mx + Math.cos(a) * 3.35, py, -Math.sin(a) * 3.35, a, pw, pw * 1.1)
  }
  add(group, new THREE.CylinderGeometry(1.2, 1.4, 2.4, 12), mat(white), mx, y(mx) + 11 + mh + 1.2, 0)
  add(group, new THREE.CylinderGeometry(0.08, 0.08, 6, 5), mat('#2d3237'), mx, y(mx) + 11 + mh + 5, 0)
  if (radarLv >= 2) {
    const head = add(group, new THREE.BoxGeometry(0.7, 1.1, 5.4), mat(white, { flatShading: true }), mx, y(mx) + 11 + mh + 3, 0)
    head.name = 'spin'
  }
  // 낮은 연돌
  funnel(group, -8, y(-8) + 6.5, 8, B * 0.4, 3.5, darker)
  for (const s of [-1, 1]) {
    const can = add(group, new THREE.BoxGeometry(5, 1, 1.2), mat('#7d878e'), -18, y(-18) + 7, s * B * 0.16)
    can.rotation.z = 0.18
    boat(group, 0, y(0) + 3.2, s * (B * 0.47))
  }
  // 격납고 끝단·근접 방어
  const hgx = -34
  for (const s of [-1, 1]) add(group, new THREE.PlaneGeometry(B * 0.32, 5.2), mat('#7f8990', { side: THREE.DoubleSide }), hgx - 7.6, y(hgx) + 2.8, s * B * 0.18, false).rotation.y = Math.PI / 2
  const ciwsLv = up.ciws ?? 0
  ciws(group, hgx + 2, y(hgx) + 6.5, 0, white)
  if (ciwsLv >= 1) ciws(group, bx + 8, y(bx) + 6.5, 0, white)
  if (ciwsLv >= 2) {
    const box = add(group, new THREE.BoxGeometry(2, 1.8, 2.3), mat(white, { flatShading: true }), -22, y(-22) + 6.5 + 0.9, 0)
    box.rotation.z = 0.25
  }
  const padX = -L / 2 + 11
  const pad = add(group, new THREE.PlaneGeometry(20, B * 0.88), new THREE.MeshStandardMaterial({ map: helipadTexture(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), padX, y(padX) + 0.06, 0, false)
  pad.rotation.x = -Math.PI / 2
  pad.rotation.z = -Math.PI / 2
  const aswLv = up.asw ?? 0
  let rotor = null
  if (aswLv >= 1) rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  if (aswLv >= 2) add(group, new THREE.CylinderGeometry(0.12, 0.12, 50, 5), mat('#ff9f3a'), -L / 2 - 25, 0.05, 2, false).rotation.z = Math.PI / 2
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 6)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}
