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
  const oct = new THREE.Shape()
  for (let i = 0; i < 8; i += 1) {
    const a = Math.PI / 8 + (i * Math.PI) / 4
    const r = size * 0.56
    if (i === 0) oct.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else oct.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  const frameGeo = new THREE.ExtrudeGeometry(oct, { depth: 0.5, bevelEnabled: false })
  frameGeo.translate(0, 0, -0.25)
  frameGeo.rotateY(Math.PI / 2)
  const frame = new THREE.Mesh(frameGeo, mat(team === 'red' ? '#6f7377' : '#8e989f', { flatShading: true }))
  const faceGeo = new THREE.CircleGeometry(size * 0.5, 8, Math.PI / 8)
  faceGeo.rotateY(Math.PI / 2)
  const face = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: 0.6, metalness: 0.2, color: '#e4eaee' }))
  face.position.x = 0.27
  g.add(frame, face)
  g.position.set(x, y, z)
  g.rotation.y = yaw
  g.rotation.z = 0.25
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

/** 선체 번호(가상)와 너클선, 상부 구조 옆면의 문·통풍구 같은 작은 디테일. */
function hullDetail(group, L, deckY, halfBeamAt, number, team) {
  if (number) {
    const tex = canvasTexture(256, 128, (g, w, h) => {
      g.fillStyle = '#ffffff'
      g.font = 'bold 96px Arial, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineWidth = 6
      g.strokeStyle = '#2b3036'
      g.strokeText(number, w / 2, h / 2 + 4)
      g.fillText(number, w / 2, h / 2 + 4)
    })
    const nx = L / 2 - L * 0.13
    for (const s of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }))
      plate.position.set(nx, deckY(nx) * 0.55, s * (halfBeamAt(nx) * 1.1 + 0.25))
      plate.rotation.y = s > 0 ? 0 : Math.PI
      group.add(plate)
    }
  }
  const pts = []
  for (const s of [-1, 1]) {
    for (let x = -L / 2 + 2; x < L / 2 - 4; x += 2) {
      const a = deckY(x) - 1.6
      const b = deckY(x + 2) - 1.6
      pts.push(x, a, s * halfBeamAt(x) * 1.115, x + 2, b, s * halfBeamAt(x + 2) * 1.115)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: team === 'red' ? '#5d6166' : '#7b858c' })))
}

function sideDetails(group, x0, x1, y0, halfW, every = 7) {
  const door = mat('#6d767d')
  const vent = mat('#4b5257')
  let k = 0
  for (let x = x0; x < x1; x += every) {
    k += 1
    for (const s of [-1, 1]) {
      const isDoor = k % 3 === 0
      const m = add(group, new THREE.BoxGeometry(isDoor ? 1.1 : 1.8, isDoor ? 2.0 : 0.7, 0.12), isDoor ? door : vent, x, y0 + (isDoor ? 1.1 : 2.6), s * halfW, false)
      m.receiveShadow = false
    }
  }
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
  return type === 'ddg' ? destroyer(up, team) : type === 'dda' ? stealthDestroyer(up, team) : frigate(up, team)
}

function common(L, B, D, T, team, sheer = 0.32) {
  const grey = team === 'red' ? '#7d8287' : '#9da7af'
  const group = new THREE.Group()
  const geo = hullGeometry({ L, B, D, T, flare: 0.14, sheer })
  add(group, geo.hull, new THREE.MeshStandardMaterial({ color: grey, vertexColors: true, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }))
  add(group, geo.transom, mat(grey, { side: THREE.DoubleSide }))
  add(group, geo.deck, new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 })).position.y = 0.02
  // 선수 방파판
  const bx = L / 2 - L * 0.2
  const bw = geo.halfBeamAt(bx) * 1.6
  const breakwater = add(group, new THREE.BoxGeometry(0.4, 1.2, bw), mat(grey), bx, geo.deckY(bx) + 0.6, 0)
  breakwater.rotation.y = 0
  // 선수 소나 돔(물속)
  add(group, new THREE.SphereGeometry(2.2, 24, 14), mat('#8e3a32'), L / 2 - 8.5, -T * 0.78, 0).scale.set(2.5, 0.85, 0.8)
  // 닻
  for (const s of [-1, 1]) add(group, new THREE.BoxGeometry(1.4, 1.6, 0.3), mat('#2a2e31'), L / 2 - 9, geo.deckY(L / 2 - 9) - 2.2, s * (geo.halfBeamAt(L / 2 - 9) + 0.05))
  return { group, grey, ...geo }
}

function truss(group, x, y, h, base, color) {
  // 트러스 마스트: 위로 좁아지는 네 기둥 + 사선 부재 + 가로대(사진의 격자 마스트 느낌)
  const g = new THREE.Group()
  const m = mat(color)
  const dark = mat('#3a4046')
  const legs = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
  const at = (t, sx, sz) => new THREE.Vector3(sx * base * (1 - 0.72 * t), t * h, sz * base * (1 - 0.72 * t))
  const beam = (p, q, r, material) => {
    const d = q.clone().sub(p)
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), material)
    c.position.copy(p).addScaledVector(d, 0.5)
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    c.castShadow = true
    g.add(c)
  }
  for (const [sx, sz] of legs) beam(at(0, sx, sz), at(1, sx, sz), 0.28, m)
  const levels = 6
  for (let i = 0; i < levels; i += 1) {
    const t0 = i / levels
    const t1 = (i + 1) / levels
    for (let k = 0; k < 4; k += 1) {
      const [ax, az] = legs[[0, 1, 3, 2][k]]
      const [bx, bz] = legs[[0, 1, 3, 2][(k + 1) % 4]]
      beam(at(t1, ax, az), at(t1, bx, bz), 0.14, m)
      beam(at(t0, ax, az), at(t1, bx, bz), 0.1, m)
    }
  }
  // 가로 활대와 돔·안테나
  for (const [t, span] of [[0.55, base * 3.6], [0.8, base * 2.6]]) {
    const yard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, span), dark)
    yard.position.y = t * h
    g.add(yard)
  }
  for (const s of [-1, 1]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), mat('#eef0f0'))
    dome.position.set(0.4, h * 0.42, s * base * 0.9)
    g.add(dome)
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h * 0.45, 6), dark)
  top.position.y = h * 1.2
  g.add(top)
  g.position.set(x, y, 0)
  g.rotation.z = 0.1
  group.add(g)
  return g
}

let grateTex = null
function grateTexture() {
  if (grateTex) return grateTex
  grateTex = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#16191b'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#3b4146'
    g.lineWidth = 3
    for (let i = 0; i <= 8; i += 1) {
      g.beginPath()
      g.moveTo((i * w) / 8, 0)
      g.lineTo((i * w) / 8, h)
      g.moveTo(0, (i * h) / 8)
      g.lineTo(w, (i * h) / 8)
      g.stroke()
    }
  })
  return grateTex
}

/** 사진처럼 크고 각진 연돌: 아래가 넓고 위로 살짝 좁아지며 위는 검은 격자. */
function boxFunnel(group, x, y, len, w, h, grey) {
  add(group, deckhouse({ len, h, w, taper: 0.12, rakeF: 0.06, rakeA: 0.06, bevel: 0.35 }), mat(grey, { flatShading: true }), x, y, 0)
  const top = add(group, new THREE.PlaneGeometry(len * 0.86, w * 0.78), new THREE.MeshStandardMaterial({ map: grateTexture(), roughness: 0.9 }), x, y + h + 0.36, 0, false)
  top.rotation.x = -Math.PI / 2
  // 사진처럼 위로 튀어나온 검은 배기구 2개(가스터빈 배기)
  const soot = mat('#22262a', { flatShading: true })
  for (const sz of [-1, 1]) {
    add(group, new THREE.BoxGeometry(len * 0.36, 1.5, w * 0.3), soot, x + len * 0.12, y + h + 0.9, sz * w * 0.2)
    add(group, new THREE.BoxGeometry(len * 0.24, 1.0, w * 0.22), soot, x - len * 0.24, y + h + 0.65, sz * w * 0.2)
  }
  // 옆면 루버
  for (const s of [-1, 1]) {
    const louver = add(group, new THREE.PlaneGeometry(len * 0.55, h * 0.35), mat('#848d94', { side: THREE.DoubleSide }), x, y + h * 0.55, s * (w / 2) * 0.95, false)
    louver.rotation.x = s * 0.06
  }
}

/** 근접 방어 유도탄 발사기(일반형): 받침대 + 회전대 + 원형 셀이 보이는 상자형 발사통. */
function ramTexture() {
  return canvasTexture(256, 160, (g, w, h) => {
    g.fillStyle = '#d9dcde'
    g.fillRect(0, 0, w, h)
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 7; c += 1) {
      g.beginPath()
      g.arc(22 + c * 35, 30 + r * 50, 14, 0, Math.PI * 2)
      g.fillStyle = '#41474d'
      g.fill()
      g.strokeStyle = '#8b939a'
      g.lineWidth = 3
      g.stroke()
    }
  })
}
function ramLauncher(group, x, y, white) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(1.5, 1.8, 1.0, 16), mat(white), 0, 0.5, 0)
  add(g, new THREE.BoxGeometry(1.4, 1.8, 2.6), mat(white, { flatShading: true }), 0, 1.6, 0)
  const box = new THREE.Group()
  add(box, new THREE.BoxGeometry(3.0, 1.7, 2.5), mat(white, { flatShading: true }), 0, 0, 0)
  const face = add(box, new THREE.PlaneGeometry(2.3, 1.45), new THREE.MeshStandardMaterial({ map: ramTexture(), roughness: 0.7 }), 1.51, 0, 0, false)
  face.rotation.y = Math.PI / 2
  box.position.set(0.2, 2.6, 0)
  box.rotation.z = 0.32
  g.add(box)
  g.position.set(x, y, 0)
  group.add(g)
  return g
}

/** 1번함 계열 기둥형 마스트: 굵은 원기둥이 위로 좁아지고, 가로 활대 두 단과 작은 돔·안테나. */
function poleMast(group, x, y, h, color) {
  const g = new THREE.Group()
  const m = mat(color)
  const dark = mat('#3a4046')
  add(g, new THREE.CylinderGeometry(0.55, 1.3, h * 0.62, 10), m, 0, h * 0.31, 0)
  add(g, new THREE.CylinderGeometry(0.22, 0.5, h * 0.4, 8), m, 0, h * 0.8, 0)
  for (const s of [-1, 1]) {
    const strut = add(g, new THREE.CylinderGeometry(0.22, 0.32, h * 0.5, 6), m, -1.6, h * 0.24, s * 1.2)
    strut.rotation.z = -0.18
    strut.rotation.x = s * 0.1
  }
  for (const [t, span] of [[0.5, 12], [0.72, 8]]) {
    add(g, new THREE.BoxGeometry(0.5, 0.4, span), dark, 0, t * h, 0)
    add(g, new THREE.BoxGeometry(2.4, 0.3, 2.4), m, 0, t * h - 0.4, 0)
    for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.55, 12, 8), mat('#eceeef'), 0, t * h + 0.5, s * span * 0.42)
  }
  add(g, new THREE.CylinderGeometry(0.9, 0.9, 1.1, 14), mat('#eceeef'), 0.9, h * 0.6, 0)
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 4, 4), dark, 0, h + 1.6, 0)
  g.position.set(x, y, 0)
  group.add(g)
  return g
}

/** 위성 통신 돔(받침대 + 흰 구). */
function satDome(group, x, y, z, r = 1.1) {
  add(group, new THREE.CylinderGeometry(r * 0.35, r * 0.45, r * 1.1, 8), mat('#d9dddf'), x, y + r * 0.55, z)
  add(group, new THREE.SphereGeometry(r, 16, 12), mat('#f1f2f0', { roughness: 0.45 }), x, y + r * 1.1 + r * 0.8, z)
}

/** 채찍형 통신 안테나. */
function whip(group, x, y, z, h = 8, lean = 0) {
  const w = add(group, new THREE.CylinderGeometry(0.05, 0.1, h, 4), mat('#2f3439'), x, y + h / 2, z)
  w.rotation.x = lean
}

/** 선수 방파벽: 갑판 가장자리를 따라 앞쪽만 둘러친 낮은 벽. */
function bowBulwark(group, L, deckY, halfBeamAt, grey, len = 20) {
  for (const s of [-1, 1]) {
    for (let x = L / 2 - len; x < L / 2 - 1.5; x += 1.5) {
      const z0 = halfBeamAt(x) * 1.11
      const z1 = halfBeamAt(x + 1.5) * 1.11
      const seg = add(group, new THREE.BoxGeometry(1.6, 1.3, 0.2), mat(grey), x + 0.75, (deckY(x) + deckY(x + 1.5)) / 2 + 0.6, s * (z0 + z1) / 2)
      seg.rotation.y = -s * Math.atan2(z1 - z0, 1.5)
    }
  }
}

/** 이지스 구축함형 주 마스트: 아래는 닫힌 사각 탑, 위는 격자, 가로 활대 3단·작은 돔·꼭대기 안테나. */
function towerMast(group, x, y, h, grey) {
  const g = new THREE.Group()
  const m = mat(grey, { flatShading: true })
  const dark = mat('#353b40')
  const white = mat('#eef0f0')
  const low = new THREE.CylinderGeometry(1.7, 2.9, h * 0.42, 4)
  low.rotateY(Math.PI / 4)
  add(g, low, m, 0, h * 0.21, 0)
  add(g, new THREE.BoxGeometry(4.6, 0.35, 5.2), m, 0, h * 0.42 + 0.17, 0)
  const legs = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
  const at = (t, sx, sz) => new THREE.Vector3(sx * 1.25 * (1 - 0.6 * t), h * 0.42 + t * h * 0.5, sz * 1.25 * (1 - 0.6 * t))
  const beam = (p, q, r) => {
    const d = q.clone().sub(p)
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), m)
    c.position.copy(p).addScaledVector(d, 0.5)
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    g.add(c)
  }
  for (const [sx, sz] of legs) beam(at(0, sx, sz), at(1, sx, sz), 0.16)
  for (let i = 0; i < 4; i += 1) {
    const t0 = i / 4
    const t1 = (i + 1) / 4
    for (let k = 0; k < 4; k += 1) {
      const [ax, az] = legs[[0, 1, 3, 2][k]]
      const [bx, bz] = legs[[0, 1, 3, 2][(k + 1) % 4]]
      beam(at(t1, ax, az), at(t1, bx, bz), 0.08)
      beam(at(t0, ax, az), at(t1, bx, bz), 0.06)
    }
  }
  for (const [t, span] of [[0.47, 13], [0.66, 10], [0.84, 6.5]]) {
    add(g, new THREE.BoxGeometry(0.4, 0.3, span), dark, 0, t * h, 0)
    for (const sd of [-1, 1]) {
      add(g, new THREE.BoxGeometry(0.5, 0.9, 0.5), white, 0, t * h + 0.5, sd * span * 0.45)
    }
  }
  add(g, new THREE.SphereGeometry(0.8, 12, 10), white, 1.4, h * 0.55, 1.0)
  add(g, new THREE.SphereGeometry(0.8, 12, 10), white, 1.4, h * 0.55, -1.0)
  add(g, new THREE.CylinderGeometry(0.7, 0.7, 0.6, 12), white, 0, h * 0.93, 0)
  add(g, new THREE.CylinderGeometry(0.06, 0.1, h * 0.25, 5), dark, 0, h * 1.07, 0)
  g.position.set(x, y, 0)
  group.add(g)
  return g
}

function destroyer(up, team) {
  // 공개 개요: 길이 약 166m(후속형 170m), 폭 21m. 사진에서 읽은 배치를 단순화했다.
  const L = 166
  const B = 21
  const D = 9.8
  const T = 6.3
  const { group, grey, deckY, halfBeamAt } = common(L, B, D, T, team, 0.42)
  const darker = team === 'red' ? '#6f7377' : '#8f99a1'
  const white = '#eceeef'
  const y = (x) => deckY(x)

  // 함포(선수에서 약 30m)와 전방 수직발사관(낮은 단 위)
  const gx = L / 2 - 30
  stealthGun(group, gx, y(gx), grey)
  const vlsLv = up.vls ?? 0
  const fx = gx - 9.5
  const fcols = 4 + vlsLv * 2
  add(group, deckhouse({ len: fcols * 1.4 + 2, h: 1.4, w: B * 0.62, taper: 0.05, rakeF: 0.3, rakeA: 0.3, bevel: 0.2 }), mat(grey, { flatShading: true }), fx, y(fx), 0)
  add(group, new THREE.BoxGeometry(fcols * 1.4, 0.3, B * 0.5), new THREE.MeshStandardMaterial({ map: vlsTexture(fcols, 7), roughness: 0.75 }), fx, y(fx) + 1.55, 0)

  // 함교에서 격납고까지 이어지는 긴 01갑판 상부 구조
  const sFront = 36.5
  const sBack = -58
  const sLen = sFront - sBack
  const sx = (sFront + sBack) / 2
  const h0 = 5.2
  // 사진처럼 상부 구조 옆벽이 선체 옆면과 거의 한 면으로 이어지게(가장 좁은 곳 폭에 맞춤)
  let minHB = Infinity
  for (let x = sBack; x <= sFront; x += 2) minHB = Math.min(minHB, halfBeamAt(x))
  const sW = minHB * 2 * 1.04
  add(group, deckhouse({ len: sLen, h: h0, w: sW, taper: 0.05, rakeF: 0.35, rakeA: 0, bevel: 0.2 }), mat(grey, { flatShading: true }), sx, y(sx), 0)
  const base0 = (x) => y(x) + h0
  sideDetails(group, sBack + 4, sFront - 6, y(sx), sW / 2 + 0.03)

  // 함교 블록(2단) — 위 블록 네 모서리에 팔각 레이더
  const bx = 20
  const h1 = 6.5
  const h2 = 6.5
  add(group, deckhouse({ len: 26, h: h1, w: sW * 0.95, taper: 0.12, rakeF: 0.5, rakeA: 0.1 }), mat(grey, { flatShading: true }), bx, base0(bx), 0)
  add(group, deckhouse({ len: 20, h: h2, w: B * 0.66, taper: 0.16, rakeF: 0.45, rakeA: 0.2 }), mat(grey, { flatShading: true }), bx - 1, base0(bx) + h1, 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.52, 1.6), new THREE.MeshBasicMaterial({ map: windowTexture() }), bx + 13 - h1 * 0.5 * 0.6, base0(bx) + h1 * 0.6, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.46
  const radarLv = up.radar ?? 0
  const rs = 5.6 * (1 + radarLv * 0.12)
  const ry = base0(bx) + h1 + h2 * 0.5
  const cz = B * 0.25
  for (const [px, pz, yaw] of [[bx + 7.0, 5.8, -Math.PI / 4], [bx + 7.0, -5.8, Math.PI / 4], [bx - 9.9, 5.8, (-3 * Math.PI) / 4], [bx - 9.9, -5.8, (3 * Math.PI) / 4]]) {
    octPanel(group, px, ry, pz, yaw, rs, team)
  }
  add(group, new THREE.BoxGeometry(9, 1.4, B * 0.36), mat(darker, { flatShading: true }), bx - 2, base0(bx) + h1 + h2 + 0.7, 0)
  const mast = towerMast(group, bx - 4, base0(bx) + h1 + h2 + 1.2, 22, grey)
  // 함교 지붕 위성 돔·안테나(사진의 흰 돔들)
  const roof = base0(bx) + h1 + h2
  for (const sd of [-1, 1]) {
    satDome(group, bx + 4, roof, sd * 3.6, 0.9)
    satDome(group, bx - 9, roof - 0.2, sd * 4.2, 1.1)
    whip(group, bx - 12, roof - 1, sd * 5.5, 9, sd * 0.08)
  }
  for (const sd of [-1, 1]) whip(group, -14, base0(-14), sd * 3.5, 10, sd * 0.06)
  whip(group, -32, base0(-32), 4, 8, 0.05)
  if (radarLv >= 2) {
    const head = add(mast, new THREE.BoxGeometry(0.8, 1.3, 7), mat(white, { flatShading: true }), 0, 22 * 0.95, 0)
    head.name = 'spin'
  }
  // 함포 뒤·함교 앞 단: 근접 방어 유도탄 발사기(사용자 지정, 기관포 대신)
  const ciwsLv = up.ciws ?? 0
  if (up.ram || up.ram === undefined) ramLauncher(group, sFront - 2, base0(sFront - 2), white)
  else ciws(group, sFront - 2, base0(sFront - 2), 0, white)

  // 각진 연돌 2개(위 검은 격자)와 사이의 함대함 발사통·보트
  boxFunnel(group, -4, base0(-4), 11, B * 0.5, 8.5, darker)
  boxFunnel(group, -24, base0(-24), 11, B * 0.5, 9.2, darker)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k += 1) {
      const can = add(group, new THREE.BoxGeometry(6, 1.1, 1.3), mat('#7d878e'), -14, base0(-14) + 0.7 + k * 1.2, s * (B * 0.16))
      can.rotation.z = 0.18
    }
    boat(group, -14, y(-14) + 3, s * (B * 0.44))
  }

  // 후부: 근접 방어·후방 수직발사관(격납고 지붕 앞)·격납고
  ciws(group, -35, base0(-35), B * 0.2, white)
  const acols = 4 + vlsLv
  add(group, new THREE.BoxGeometry(acols * 1.5, 0.5, B * 0.42), new THREE.MeshStandardMaterial({ map: vlsTexture(acols, 6), roughness: 0.75 }), -44, base0(-44) + 0.25, 0)
  const hgx = -51
  add(group, deckhouse({ len: 14, h: 2.6, w: B * 0.86, taper: 0.08, rakeF: 0.1, rakeA: 0, bevel: 0.25 }), mat(grey, { flatShading: true }), hgx, base0(hgx), 0)
  for (const s of [-1, 1]) add(group, new THREE.PlaneGeometry(B * 0.34, h0 + 1.6), mat('#7f8990', { side: THREE.DoubleSide }), sBack - 0.05, y(sBack) + (h0 + 1.6) / 2, s * B * 0.21, false).rotation.y = Math.PI / 2
  if (ciwsLv >= 1) {
    const box = add(group, new THREE.BoxGeometry(2.2, 2, 2.6), mat(white, { flatShading: true }), hgx + 2, base0(hgx) + 3.6, -B * 0.18)
    box.rotation.z = 0.25
  }
  if (ciwsLv >= 2) {
    ciws(group, 4, base0(4), B * 0.36, white)
    ciws(group, 4, base0(4), -B * 0.36, white)
  }

  // 비행갑판·헬기·예인 소나
  const padX = (sBack + -L / 2) / 2
  const pad = add(group, new THREE.PlaneGeometry(-L / 2 - sBack + 0 > 0 ? 1 : sBack + L / 2 - 2, B * 0.88), new THREE.MeshStandardMaterial({ map: helipadTexture(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), padX, y(padX) + 0.06, 0, false)
  pad.rotation.x = -Math.PI / 2
  pad.rotation.z = -Math.PI / 2
  const aswLv = up.asw ?? 0
  let rotor = null
  if (aswLv >= 1) rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  if (aswLv >= 2) add(group, new THREE.CylinderGeometry(0.12, 0.12, 50, 5), mat('#ff9f3a'), -L / 2 - 25, 0.05, 2.5, false).rotation.z = Math.PI / 2
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 6)
  hullDetail(group, L, y, halfBeamAt, team === 'blue' ? '991' : '', team)
  bowBulwark(group, L, y, halfBeamAt, grey, 18)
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
  sideDetails(group, sx - 33, sx + 30, y(sx), B * 0.42 + 0.05, 6)
  hullDetail(group, L, y, halfBeamAt, team === 'blue' ? '831' : '', team)
  bowBulwark(group, L, y, halfBeamAt, grey, 14)
  for (const sd of [-1, 1]) {
    satDome(group, bx - 8, y(bx) + 11, sd * 3.2, 0.8)
    whip(group, -12, y(-12) + 6.5, sd * 3, 8, sd * 0.07)
  }
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 6)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}

/**
 * 스텔스 구축함형(dda): 4천 톤급 다목적 구축함의 일반 배치(사용자 제공 사진 참고, 비율만).
 * 함포 → 전방 수직발사관 → 각진 함교 → 닫힌 피라미드형 주 마스트 → 경사 연돌 → 함대함 발사통 → 후방 마스트 → 격납고(근접 방어) → 비행갑판.
 * 벽은 모두 안쪽으로 기울인 평면(레이더 반사를 줄이는 스텔스 설계의 일반 원리)으로 단순화했다.
 */
function stealthDestroyer(up, team) {
  const L = 154
  const B = 17
  const D = 8.8
  const T = 5.2
  const { group, grey, deckY, halfBeamAt } = common(L, B, D, T, team, 0.36)
  const darker = team === 'red' ? '#6f7377' : '#8f99a1'
  const white = '#eceeef'
  const y = (x) => deckY(x)
  const flat = (c) => mat(c, { flatShading: true })

  // 함포와 전방 수직발사관(갑판에 묻힌 덮개)
  const gx = L / 2 - 30
  stealthGun(group, gx, y(gx), grey)
  const vlsLv = up.vls ?? 0
  const vc = 4 + vlsLv * 2
  const vx = gx - 11
  add(group, new THREE.BoxGeometry(vc * 1.4, 0.4, 6.2), new THREE.MeshStandardMaterial({ map: vlsTexture(vc, 4), roughness: 0.75 }), vx, y(vx) + 0.2, 0)

  // 긴 1층 상부 구조: 옆벽이 크게 안으로 기운 각진 덩어리
  const sF = 36
  const sB = -50
  const sx = (sF + sB) / 2
  const h0 = 5.4
  add(group, deckhouse({ len: sF - sB, h: h0, w: B * 0.9, taper: 0.2, rakeF: 0.55, rakeA: 0, bevel: 0.15 }), flat(grey), sx, y(sx), 0)
  const top0 = (x) => y(x) + h0
  sideDetails(group, sB + 6, sF - 8, y(sx), B * 0.45 * 0.97, 8)

  // 함교: 앞이 비스듬한 2단 블록, 창 띠
  const bx = 24
  add(group, deckhouse({ len: 22, h: 5, w: B * 0.74, taper: 0.22, rakeF: 0.75, rakeA: 0.1, bevel: 0.12 }), flat(grey), bx, top0(bx), 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.5, 1.2), new THREE.MeshBasicMaterial({ map: windowTexture() }), bx + 11 - 5 * 0.75 * 0.62, top0(bx) + 5 * 0.62, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.64
  add(group, deckhouse({ len: 14, h: 3.4, w: B * 0.56, taper: 0.24, rakeF: 0.6, rakeA: 0.2, bevel: 0.1 }), flat(grey), bx - 4, top0(bx) + 5, 0)
  // 함교 양옆 돔(위성 통신 등 일반 장비)
  for (const sd of [-1, 1]) {
    add(group, new THREE.CylinderGeometry(0.5, 0.6, 1.2, 8), mat(white), bx - 6, top0(bx) + 5.6, sd * B * 0.27)
    add(group, new THREE.SphereGeometry(1.15, 16, 12), mat(white), bx - 6, top0(bx) + 6.9, sd * B * 0.27)
  }

  // 닫힌 피라미드형 주 마스트: 4면이 모두 기운 탑 + 위 플랫폼 + 회전 레이더
  const mx = bx - 9
  const my = top0(mx) + 5 + 3.4
  const mh = 11
  const mastGeo = new THREE.CylinderGeometry(1.5, 3.4, mh, 4, 1)
  mastGeo.rotateY(Math.PI / 4)
  add(group, mastGeo, flat(grey), mx, my + mh / 2, 0)
  add(group, new THREE.BoxGeometry(5.2, 0.5, 6.4), flat(darker), mx, my + mh + 0.25, 0)
  const radarLv = up.radar ?? 0
  const ant = add(group, new THREE.BoxGeometry(0.6, 1.4 + radarLv * 0.3, 6 + radarLv), flat(white), mx, my + mh + 1.6, 0)
  ant.name = 'spin'
  add(group, new THREE.CylinderGeometry(0.12, 0.18, 6, 6), mat('#3a4046'), mx - 0.6, my + mh + 4.5, 0)
  add(group, new THREE.SphereGeometry(0.9, 14, 10), mat(white), mx + 1.8, my + mh * 0.62, 0)
  for (const sd of [-1, 1]) add(group, new THREE.BoxGeometry(0.4, 0.3, 4.6), mat('#3a4046'), mx, my + mh * 0.78, sd * 2.2)

  // 경사 연돌(앞뒤·옆이 모두 기운 덩어리, 위는 검은 배기구)
  const fx = -10
  add(group, deckhouse({ len: 12, h: 6.5, w: B * 0.5, taper: 0.3, rakeF: 0.45, rakeA: 0.45, bevel: 0.12 }), flat(darker), fx, top0(fx), 0)
  const cap = add(group, new THREE.PlaneGeometry(5, 3.2), new THREE.MeshStandardMaterial({ map: grateTexture(), roughness: 0.9 }), fx, top0(fx) + 6.52, 0, false)
  cap.rotation.x = -Math.PI / 2

  // 함대함 발사통(경사 4연장 2조) — 해성 선택 시
  if (up.ssm !== false) {
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 2; k += 1) {
        const can = add(group, new THREE.BoxGeometry(5.4, 0.9, 1.1), mat('#7d878e'), -20, top0(-20) + 0.7 + k * 1.0, sd * (B * 0.17))
        can.rotation.z = 0.2
      }
    }
  }
  for (const sd of [-1, 1]) boat(group, -2, y(-2) + 3, sd * (B * 0.45))

  // 후방 마스트(작은 격자 + 회전 레이더)와 격납고
  const ax = -30
  add(group, deckhouse({ len: 10, h: 2.6, w: B * 0.5, taper: 0.25, rakeF: 0.4, rakeA: 0.4, bevel: 0.1 }), flat(grey), ax, top0(ax), 0)
  lattice(group, ax, top0(ax) + 2.6, 6.5, 1.6, grey)
  add(group, new THREE.BoxGeometry(0.4, 1, 3.6), flat(white), ax, top0(ax) + 9.6, 0)
  const ciwsLv = up.ciws ?? 0
  if (up.ram) ramLauncher(group, -42, top0(-42), white)
  else ciws(group, -42, top0(-42), 0, white)
  if (ciwsLv >= 1) ciws(group, sF - 1, top0(sF - 1) - 0.4, 0, white)
  for (const sd of [-1, 1]) add(group, new THREE.PlaneGeometry(B * 0.34, h0 - 0.4), mat('#7f8990', { side: THREE.DoubleSide }), sB - 0.05, y(sB) + (h0 - 0.4) / 2, sd * B * 0.2, false).rotation.y = Math.PI / 2

  // 비행갑판·헬기·예인 소나
  const padX = (sB - L / 2) / 2
  const pad = add(group, new THREE.PlaneGeometry(-sB + -L / 2 > 0 ? 1 : sB + L / 2 - 2, B * 0.86), new THREE.MeshStandardMaterial({ map: helipadTexture(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), padX, y(padX) + 0.06, 0, false)
  pad.rotation.x = -Math.PI / 2
  pad.rotation.z = -Math.PI / 2
  const aswLv = up.asw ?? 0
  let rotor = null
  if (aswLv >= 1) rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  if (aswLv >= 2) add(group, new THREE.CylinderGeometry(0.12, 0.12, 50, 5), mat('#ff9f3a'), -L / 2 - 25, 0.05, 2.2, false).rotation.z = Math.PI / 2
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 6)
  hullDetail(group, L, y, halfBeamAt, team === 'blue' ? '974' : '', team)
  bowBulwark(group, L, y, halfBeamAt, grey, 16)
  for (const sd of [-1, 1]) {
    whip(group, fx - 4, top0(fx) + 1, sd * 3, 9, sd * 0.07)
    satDome(group, ax + 3, top0(ax) + 2.6, sd * 2.6, 0.7)
  }
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}
