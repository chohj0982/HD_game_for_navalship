// 경비·지원 함종 절차적 3D 모델(가상 함형): 초계함 fs·원해경비함 opv·해양경찰 경비함 cg·군수지원함 aor.
// 공개 사진에서 널리 알려진 '일반 배치'와 공개 제원(specs.js)의 길이·폭 비례만 따르고, 상세 도면·상용 모델은 쓰지 않았다.
// 전투함 모델(warship.js)과 독립: 공통 소품은 이 파일에 따로 둔다. 단위 m, 선수 +X, 위 +Y.
import * as THREE from 'three'
import { add, canvasTexture, ciws, deckTexture, helicopter, helipadTexture, hullGeometry, mat, vlsTexture } from './ships3d.js'

export const AUX_TYPES = ['fs', 'opv', 'cg', 'aor']

export function buildAuxShip({ type, up = {}, team = 'blue' }) {
  return { fs: corvette, opv: patrolVessel, cg: coastGuard, aor: replenisher }[type](up, team)
}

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

function common(L, B, D, T, team, sheer = 0.32, paint = null, hullOpts = {}) {
  const grey = paint ?? (team === 'red' ? '#7d8287' : '#9da7af')
  const group = new THREE.Group()
  const geo = hullGeometry({ L, B, D, T, flare: 0.14, sheer, ...hullOpts })
  add(group, geo.hull, new THREE.MeshStandardMaterial({ color: grey, vertexColors: true, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }))
  add(group, geo.transom, mat(grey, { side: THREE.DoubleSide }))
  add(group, geo.deck, new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 })).position.y = 0.02
  if (!hullOpts.bulb) add(group, new THREE.SphereGeometry(2.0, 20, 12), mat('#8e3a32'), L / 2 - 8, -T * 0.78, 0).scale.set(2.2, 0.8, 0.75)
  for (const s of [-1, 1]) add(group, new THREE.BoxGeometry(1.4, 1.6, 0.3), mat('#2a2e31'), L / 2 - 9, geo.deckY(L / 2 - 9) - 2.2, s * (geo.halfBeamAt(L / 2 - 9) + 0.05))
  return { group, grey, ...geo }
}

// ── 경비·지원 함종(가상 함형). 공개 사진에서 널리 알려진 '일반 배치'만 단순화했다(상세 도면·상용 모델 미사용). ──

/** 회전 레이더 안테나(가로 막대) — 이름 spin으로 돌린다. */
function rotRadar(group, x, y, w = 4.6) {
  add(group, new THREE.CylinderGeometry(0.5, 0.6, 0.9, 10), mat('#3a4046'), x, y + 0.45, 0)
  const head = add(group, new THREE.BoxGeometry(0.6, 0.9, w), mat('#eceeef', { flatShading: true }), x, y + 1.3, 0)
  head.name = 'spin'
  return head
}

/** 경사진 닫힌 마스트(사각뿔대) + 꼭대기 회전 레이더. */
function slopeMast(group, x, y, h, base, grey) {
  const geo = new THREE.CylinderGeometry(base * 0.42, base, h, 4, 1)
  geo.rotateY(Math.PI / 4)
  add(group, geo, mat(grey, { flatShading: true }), x, y + h / 2, 0)
  rotRadar(group, x, y + h, base * 1.4)
  whip(group, x - 0.6, y + h + 1.6, 0, 4)
}

/** 큰 고속 단정(구조·단속용) + 받침대. */
function rhib(group, x, y, z, len = 7, color = '#f08a24') {
  const b = add(group, new THREE.CapsuleGeometry(0.9, len - 1.8, 4, 10), mat(color, { roughness: 0.7 }), x, y, z)
  b.rotation.z = Math.PI / 2
  b.scale.set(1, 0.8, 1)
  add(group, new THREE.BoxGeometry(1.6, 0.9, 1.1), mat('#f4f5f2'), x + 0.4, y + 0.8, z)
  // 다빗(단정 걸이)
  for (const dx of [-len * 0.35, len * 0.35]) {
    const d = add(group, new THREE.CylinderGeometry(0.12, 0.15, 3.2, 6), mat('#596169'), x + dx, y + 1.3, z * 0.85)
    d.rotation.x = Math.sign(z) * 0.45
  }
}

/** 원격 사격 무장(작은 포탑). */
function rws(group, x, y, z, color = '#7e878e') {
  add(group, new THREE.BoxGeometry(1.2, 0.8, 1.0), mat(color, { flatShading: true }), x, y + 0.4, z)
  add(group, new THREE.CylinderGeometry(0.07, 0.07, 1.8, 6), mat('#2b3035'), x + 1.1, y + 0.6, z).rotation.z = Math.PI / 2
}

/** 소형 함포(76mm급 단순화). */
function smallGun(group, x, y, grey, s = 0.8) {
  const g = new THREE.Group()
  const t = add(g, new THREE.SphereGeometry(2.0, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(grey, { flatShading: true }), 0, 0.5, 0)
  t.scale.set(1.25, 0.9, 1)
  add(g, new THREE.CylinderGeometry(2.1, 2.3, 0.5, 16), mat(grey), 0, 0.25, 0)
  add(g, new THREE.CylinderGeometry(0.16, 0.24, 5.2, 10), mat('#3d4247'), 3.4, 1.2, 0).rotation.z = Math.PI / 2 - 0.08
  g.scale.setScalar(s)
  g.position.set(x, y, 0)
  group.add(g)
}

function flightDeck(group, L, y, B, padLen = 18) {
  const padX = -L / 2 + padLen / 2 + 1.5
  const pad = add(group, new THREE.PlaneGeometry(padLen, B * 0.86), new THREE.MeshStandardMaterial({ map: helipadTexture(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), padX, y(padX) + 0.06, 0, false)
  pad.rotation.x = -Math.PI / 2
  pad.rotation.z = -Math.PI / 2
  return padX
}

/** 초계함형(fs): 함포 → 16셀 수직발사관 → 함교 → 경사 마스트(회전 레이더) → 연돌·함대함 발사통 → 격납고 → 비행갑판. */
function corvette(up, team) {
  const L = 118, B = 14.9, D = 7.6, T = 4.2
  const { group, grey, deckY: y, halfBeamAt } = common(L, B, D, T, team)
  const darker = team === 'red' ? '#6f7377' : '#929ca4'
  const white = '#eceeef'
  const gx = L / 2 - 22
  stealthGun(group, gx, y(gx), grey)
  const vc = 8 + (up.vls ?? 0) * 2
  const vx = gx - 10
  add(group, new THREE.BoxGeometry(vc * 0.9, 0.55, 4.2), new THREE.MeshStandardMaterial({ map: vlsTexture(vc, 2), roughness: 0.75 }), vx, y(vx) + 0.28, 0)
  const sx = -4
  add(group, deckhouse({ len: 56, h: 5.6, w: B * 0.82, taper: 0.1, rakeF: 0.5, rakeA: 0 }), mat(grey, { flatShading: true }), sx, y(sx), 0)
  const bx = 15
  add(group, deckhouse({ len: 15, h: 4, w: B * 0.72, taper: 0.16, rakeF: 0.7, rakeA: 0.1 }), mat(grey, { flatShading: true }), bx, y(bx) + 5.6, 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.44, 1.2), new THREE.MeshBasicMaterial({ map: windowTexture() }), bx + 7.5 - 1.7, y(bx) + 5.6 + 2.4, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.55
  slopeMast(group, bx - 6, y(bx) + 9.6, 10 + (up.radar ?? 0), 4.2, grey)
  funnel(group, -8, y(-8) + 5.6, 7, B * 0.38, 3, darker)
  for (const s of [-1, 1]) {
    const can = add(group, new THREE.BoxGeometry(4.6, 0.9, 1.1), mat('#7d878e'), -16, y(-16) + 6.1, s * B * 0.15)
    can.rotation.z = 0.18
    boat(group, 2, y(2) + 2.9, s * (B * 0.46))
  }
  ciws(group, -27, y(-27) + 5.6, 0, white)
  if ((up.ciws ?? 0) >= 1) ciws(group, bx + 5, y(bx) + 5.6, 0, white)
  const padX = flightDeck(group, L, y, B, 17)
  let rotor = null
  if ((up.asw ?? 0) >= 1) rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  sideDetails(group, sx - 25, sx + 24, y(sx), B * 0.41 + 0.05, 6)
  hullDetail(group, L, y, halfBeamAt, team === 'blue' ? '761' : '', team)
  bowBulwark(group, L, y, halfBeamAt, grey, 12)
  for (const sd of [-1, 1]) satDome(group, bx - 10, y(bx) + 5.6, sd * 3, 0.75)
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 6)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}

/** 원해경비함형(opv): 높은 건현, 앞쪽 함포, 2층 함교, 경사 마스트, 고속 단정, 넓은 비행갑판·격납고. 유도탄 없음. */
function patrolVessel(up, team) {
  const L = 94, B = 14.3, D = 8.2, T = 4
  const { group, grey, deckY: y, halfBeamAt } = common(L, B, D, T, team, 0.28)
  const white = '#eceeef'
  const gx = L / 2 - 17
  smallGun(group, gx, y(gx), grey, 0.85)
  const sx = 2
  add(group, deckhouse({ len: 44, h: 5, w: B * 0.86, taper: 0.08, rakeF: 0.4, rakeA: 0 }), mat(grey, { flatShading: true }), sx, y(sx), 0)
  const bx = 15
  add(group, deckhouse({ len: 14, h: 4.4, w: B * 0.8, taper: 0.12, rakeF: 0.8, rakeA: 0.05 }), mat(grey, { flatShading: true }), bx, y(bx) + 5, 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.6, 1.4), new THREE.MeshBasicMaterial({ map: windowTexture() }), bx + 7 - 1.9, y(bx) + 5 + 2.6, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.5
  for (const sd of [-1, 1]) rws(group, bx + 2, y(bx) + 9.4, sd * 3.6)
  slopeMast(group, bx - 5, y(bx) + 9.4, 9 + (up.radar ?? 0) * 1.5, 3.6, grey)
  funnel(group, -6, y(-6) + 5, 6, B * 0.36, 2.8, team === 'red' ? '#6f7377' : '#929ca4')
  for (const s of [-1, 1]) rhib(group, -2, y(-2) + 2.6, s * (B * 0.47), 7)
  ciws(group, -16, y(-16) + 5, 0, white)
  const padX = flightDeck(group, L, y, B, 20)
  let rotor = null
  if ((up.asw ?? 0) >= 1) rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  sideDetails(group, sx - 20, sx + 20, y(sx), B * 0.43 + 0.05, 5)
  hullDetail(group, L, y, halfBeamAt, team === 'blue' ? '1702' : '', team)
  bowBulwark(group, L, y, halfBeamAt, grey, 14)
  satDome(group, bx - 9, y(bx) + 5, 3.2, 0.8)
  whip(group, -8, y(-8) + 5, -3, 7, -0.06)
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 5)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}

function stripeTexture() {
  return canvasTexture(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    g.save()
    g.translate(w * 0.5, h * 0.5)
    g.transform(1, 0, -0.55, 1, 0, 0)
    g.fillStyle = '#1f4f9c'
    g.fillRect(-60, -h, 70, h * 2)
    g.fillStyle = '#d9302e'
    g.fillRect(22, -h, 22, h * 2)
    g.restore()
    g.fillStyle = '#1f3e72'
    g.font = 'bold 30px Arial, sans-serif'
    g.textAlign = 'left'
    g.fillText('COAST GUARD', w * 0.57, h * 0.64)
  })
}

/** 해양경찰 경비함형(cg): 흰 선체·사선 띠, 함교 위 방수포, 선미 고속 단정 램프, 비행갑판. 경비용 함포뿐. */
function coastGuard(up, team) {
  const L = 117, B = 15, D = 8, T = 4.2
  const paint = team === 'red' ? '#b8bcbf' : '#f2f4f5'
  const { group, grey, deckY: y, halfBeamAt } = common(L, B, D, T, team, 0.3, paint)
  const trim = '#d6dadd'
  const gx = L / 2 - 20
  smallGun(group, gx, y(gx), trim, 0.7)
  const sx = 4
  add(group, deckhouse({ len: 54, h: 5.4, w: B * 0.84, taper: 0.06, rakeF: 0.35, rakeA: 0 }), mat(paint, { flatShading: true }), sx, y(sx), 0)
  const bx = 20
  add(group, deckhouse({ len: 16, h: 4.2, w: B * 0.8, taper: 0.1, rakeF: 0.8, rakeA: 0.05 }), mat(paint, { flatShading: true }), bx, y(bx) + 5.4, 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.62, 1.4), new THREE.MeshBasicMaterial({ map: windowTexture() }), bx + 8 - 1.8, y(bx) + 5.4 + 2.5, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.5
  // 방수포 2문(함교 지붕)
  for (const sd of [-1, 1]) {
    add(group, new THREE.CylinderGeometry(0.45, 0.6, 1, 10), mat('#c6362f'), bx + 3, y(bx) + 9.6 + 0.5, sd * 2.6)
    add(group, new THREE.CylinderGeometry(0.16, 0.22, 2.4, 8), mat('#c6362f'), bx + 4.1, y(bx) + 10.4, sd * 2.6).rotation.z = Math.PI / 2 - 0.3
  }
  slopeMast(group, bx - 6, y(bx) + 9.6, 10 + (up.radar ?? 0) * 1.5, 3.8, paint)
  // 연돌 2개(흰 외판 + 검은 꼭대기)
  for (const sd of [-1, 1]) funnel(group, -4, y(-4) + 5.4, 6, B * 0.18, 3.4, trim).position.z = sd * 2.4
  for (const s of [-1, 1]) {
    rhib(group, 6, y(6) + 2.8, s * (B * 0.47), 8, '#f08a24')
    rhib(group, -12, y(-12) + 2.8, s * (B * 0.47), 6.5, '#2f3a44')
  }
  // 선미 단정 램프(어두운 슬롯)
  add(group, new THREE.BoxGeometry(0.2, 2.4, 3.6), mat('#22272b'), -L / 2 + 0.2, y(-L / 2) - 2.2, 0)
  const padX = flightDeck(group, L, y, B, 18)
  const rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  // 사선 띠와 글자(가상 표식)
  const tex = stripeTexture()
  for (const s of [-1, 1]) {
    const nx = L / 2 - 42
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide }))
    plate.position.set(nx, y(nx) * 0.55, s * (halfBeamAt(nx) * 1.1 + 0.22))
    plate.rotation.y = s > 0 ? 0 : Math.PI
    group.add(plate)
  }
  sideDetails(group, sx - 25, sx + 25, y(sx), B * 0.42 + 0.05, 5)
  hullDetail(group, L, y, halfBeamAt, team === 'blue' ? '3021' : '', team)
  bowBulwark(group, L, y, halfBeamAt, paint, 14)
  satDome(group, bx - 10, y(bx) + 5.4, 3.4, 0.85)
  satDome(group, bx - 10, y(bx) + 5.4, -3.4, 0.85)
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 5)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}

/** 해상 보급용 킹포스트(문형 기둥 + 붐 + 호스). */
function rasGantry(group, x, y, B, grey) {
  const m = mat(grey, { flatShading: true })
  for (const s of [-1, 1]) add(group, new THREE.BoxGeometry(1.2, 13, 1.2), m, x, y + 6.5, s * B * 0.22)
  add(group, new THREE.BoxGeometry(1.4, 1.2, B * 0.44 + 1.2), m, x, y + 13, 0)
  for (const s of [-1, 1]) {
    const boom = add(group, new THREE.CylinderGeometry(0.22, 0.28, 9, 6), mat('#f0c03a'), x, y + 10, s * (B * 0.22 + 3.4))
    boom.rotation.x = s * 1.05
    const hose = add(group, new THREE.TorusGeometry(1.4, 0.22, 6, 14, Math.PI), mat('#24292d'), x, y + 8, s * (B * 0.4))
    hose.rotation.y = Math.PI / 2
  }
}

/** 군수지원함형(aor): 앞쪽 거주 구역·함교 → 연돌 → 보급용 킹포스트 3기·연료관 → 컨테이너 → 격납고 → 비행갑판. 구상 선수. */
function replenisher(up, team) {
  const L = 173, B = 24.5, D = 14, T = 8
  const { group, grey, deckY: y, halfBeamAt } = common(L, B, D, T, team, 0.18, null, { bulb: true, sternWidth: 0.9 })
  const darker = team === 'red' ? '#6f7377' : '#929ca4'
  const white = '#eceeef'
  // 앞쪽 거주 구역(4층) + 함교
  const ax = 46
  add(group, deckhouse({ len: 26, h: 10, w: B * 0.9, taper: 0.05, rakeF: 0.2, rakeA: 0 }), mat(grey, { flatShading: true }), ax, y(ax), 0)
  add(group, deckhouse({ len: 18, h: 4, w: B * 0.98, taper: 0.04, rakeF: 0.5, rakeA: 0 }), mat(grey, { flatShading: true }), ax + 2, y(ax) + 10, 0)
  const win = add(group, new THREE.PlaneGeometry(B * 0.8, 1.5), new THREE.MeshBasicMaterial({ map: windowTexture() }), ax + 11 - 1, y(ax) + 12, 0, false)
  win.rotation.y = Math.PI / 2
  win.rotation.x = -0.25
  slopeMast(group, ax - 2, y(ax) + 14, 9 + (up.radar ?? 0), 3.4, grey)
  funnel(group, ax - 14, y(ax), 8, B * 0.36, 15, darker)
  // 보급 구역
  for (const gx of [24, 2, -20]) rasGantry(group, gx, y(gx), B, grey)
  for (const s of [-1, 0, 1]) add(group, new THREE.CylinderGeometry(0.45, 0.45, 70, 8), mat('#6c757c'), 2, y(2) + 0.7, s * 3).rotation.z = Math.PI / 2
  const colors = ['#2f6f9f', '#c9553a', '#2f8a5a', '#d7a531']
  for (let i = 0; i < 6; i += 1) add(group, new THREE.BoxGeometry(6, 2.6, 2.4), mat(colors[i % 4], { roughness: 0.7 }), -32 + (i % 3) * 6.4, y(-32) + 1.3 + Math.floor(i / 3) * 2.6, 6)
  // 격납고 + 비행갑판
  const hx = -50
  add(group, deckhouse({ len: 22, h: 7, w: B * 0.7, taper: 0.06, rakeF: 0.1, rakeA: 0 }), mat(grey, { flatShading: true }), hx, y(hx), 0)
  add(group, new THREE.PlaneGeometry(B * 0.5, 6), mat('#7f8990', { side: THREE.DoubleSide }), hx - 11.05, y(hx) + 3.2, 0, false).rotation.y = Math.PI / 2
  if ((up.ciws ?? 0) >= 1) ciws(group, hx, y(hx) + 7, 0, white)
  for (const sd of [-1, 1]) rws(group, ax + 6, y(ax) + 14, sd * 7)
  const padX = flightDeck(group, L, y, B, 24)
  const rotor = helicopter(group, padX + 1, y(padX) + 0.05).getObjectByName('rotor')
  for (const s of [-1, 1]) boat(group, ax - 4, y(ax) + 5, s * (B * 0.46))
  sideDetails(group, ax - 12, ax + 12, y(ax), B * 0.45 + 0.05, 4)
  hullDetail(group, L, y, halfBeamAt, team === 'blue' ? '57' : '', team)
  satDome(group, ax - 6, y(ax) + 14, 4, 1)
  satDome(group, ax - 6, y(ax) + 14, -4, 1)
  railings(group, L, y, halfBeamAt, -L / 2 + 1, L / 2 - 6)
  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}
