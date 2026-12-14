// 수상함·화물선 절차적 3D 모델(가상 함형). 실제 함정의 도면이나 상용 게임 모델을 본뜨지 않고,
// 현대 수상 전투함의 일반적인 구성(선체·함교·면 배열 레이더·함포·수직발사관·격납고·비행갑판)만 단순화해 만든다.
// 단위는 m로 만들고, 호출하는 쪽에서 축척한다. 선수는 +X, 위는 +Y.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const matCache = new Map()
function mat(color, opts = {}) {
  const k = `${color}:${JSON.stringify(opts)}`
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.12, ...opts }))
  return matCache.get(k)
}

/** 선체 반폭 비율(0=선미 트랜섬, 1=선수 끝). */
function halfBeam(t, sternWidth = 0.82) {
  if (t < 0.18) return sternWidth + (1 - sternWidth) * smooth(0, 0.18, t)
  if (t < 0.56) return 1
  const u = (t - 0.56) / 0.44
  return Math.pow(Math.max(0, 1 - Math.pow(u, 1.9)), 0.75)
}

/**
 * 로프트 선체. 단면은 용골 → 빌지 → 플레어진 현측 → 갑판 가장자리 순(우현 → 좌현 한 바퀴).
 * 반환: { hull, deck, transom, deckY(t) }
 */
export function hullGeometry({ L, B, D, T, sheer = 0.28, sternWidth = 0.82, flare = 0.1, bulb = false }) {
  const NS = 72
  const NP = 13
  const deckY = (t) => D + D * sheer * smooth(0.55, 1, t) * smooth(0.55, 1, t) + D * 0.04 * (1 - smooth(0, 0.12, t))
  const pos = []
  const col = []
  const idx = []
  const hullColor = new THREE.Color()
  const below = new THREE.Color('#7a2f2a')
  const boot = new THREE.Color('#1d2125')
  const ring = (t) => {
    const hb = (B / 2) * halfBeam(t, sternWidth)
    const draft = T * (t < 0.08 ? 0.55 + 0.45 * smooth(0, 0.08, t) : t > 0.9 ? 1 - 0.75 * smooth(0.9, 1, t) : 1)
    const vee = smooth(0.55, 1, t) // 선수로 갈수록 V형
    const top = deckY(t)
    const pts = []
    // 아래쪽 반(용골 → 수선), 우현
    for (let i = 0; i <= 6; i += 1) {
      const a = (i / 6) * (Math.PI / 2)
      const round = [Math.sin(a), 1 - Math.cos(a)]
      const v = [i / 6, i / 6]
      const z = hb * 0.94 * (round[0] * (1 - vee) + v[0] * vee)
      const y = -draft + draft * (round[1] * (1 - vee) + v[1] * vee)
      pts.push([z, y])
    }
    // 수선 위 → 갑판(바깥으로 벌어짐)
    for (let i = 1; i <= 6; i += 1) {
      const f = i / 6
      pts.push([hb * (0.94 + 0.06 * f) * (1 + flare * f * smooth(0.4, 0.9, t)), top * f])
    }
    return pts
  }
  for (let s = 0; s <= NS; s += 1) {
    const t = s / NS
    const x = (t - 0.5) * L
    const pts = ring(t)
    // 우현(+z) 갑판에서 용골까지, 다시 좌현으로
    const loop = [...pts.slice().reverse().map(([z, y]) => [z, y]), ...pts.slice(1).map(([z, y]) => [-z, y])]
    for (const [z, y] of loop) {
      pos.push(x, y, z)
      if (y < -0.05 * T) hullColor.copy(below)
      else if (y < 0.12 * T) hullColor.copy(boot)
      else hullColor.set('#ffffff')
      col.push(hullColor.r, hullColor.g, hullColor.b)
    }
  }
  const per = NP * 2 - 1
  for (let s = 0; s < NS; s += 1) {
    for (let p = 0; p < per - 1; p += 1) {
      const a = s * per + p
      const b = a + per
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const hull = new THREE.BufferGeometry()
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  hull.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  hull.setIndex(idx)
  hull.computeVertexNormals()

  // 갑판: 좌우 가장자리 사이 띠
  const dpos = []
  const didx = []
  for (let s = 0; s <= NS; s += 1) {
    const t = s / NS
    const x = (t - 0.5) * L
    const [z, y] = ring(t)[12]
    dpos.push(x, y, z, x, y, -z)
  }
  for (let s = 0; s < NS; s += 1) {
    const a = s * 2
    didx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const deck = new THREE.BufferGeometry()
  deck.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3))
  const uv = []
  for (let s = 0; s <= NS; s += 1) uv.push(s / NS, 0, s / NS, 1)
  deck.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  deck.setIndex(didx)
  deck.computeVertexNormals()

  // 트랜섬(선미 평판)
  const tp = ring(0)
  const shape = new THREE.Shape()
  shape.moveTo(tp[0][0], tp[0][1])
  for (const [z, y] of tp) shape.lineTo(z, y)
  for (const [z, y] of tp.slice().reverse()) shape.lineTo(-z, y)
  const transom = new THREE.ShapeGeometry(shape)
  transom.rotateY(Math.PI / 2)
  transom.translate(-L / 2, 0, 0)
  return { hull, deck, transom, deckY: (x) => deckY(x / L + 0.5), halfBeamAt: (x) => (B / 2) * halfBeam(x / L + 0.5, sternWidth) }
}

/** 옆면이 안쪽으로 기운 상부 구조물(스텔스형 경사). */
function taperedBlock(len, width, height, taper = 0.16, frontRake = 0.12) {
  const w0 = width / 2
  const w1 = w0 * (1 - taper)
  const l0 = len / 2
  const v = [
    [-l0, 0, -w0], [l0, 0, -w0], [l0, 0, w0], [-l0, 0, w0],
    [-l0 + len * 0.02, height, -w1], [l0 - len * frontRake, height, -w1], [l0 - len * frontRake, height, w1], [-l0 + len * 0.02, height, w1],
  ]
  const faces = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]
  const pos = []
  for (const f of faces) {
    const [a, b, c, d] = f.map((i) => v[i])
    pos.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  // 면 방향을 바깥으로(위 정의는 일부 면이 안쪽) — 양면으로 처리
  return g
}

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

let deckTex = null
function deckTexture() {
  if (deckTex) return deckTex
  deckTex = canvasTexture(1024, 128, (g, w, h) => {
    g.fillStyle = '#5b6168'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 2600; i += 1) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.05})`
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1 + Math.random() * 3)
    }
    g.strokeStyle = 'rgba(30,34,38,.55)'
    g.lineWidth = 2
    for (let x = 0; x < w; x += 48) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, h)
      g.stroke()
    }
    g.strokeStyle = 'rgba(235,235,225,.5)'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(0, h / 2)
    g.lineTo(w, h / 2)
    g.stroke()
  })
  return deckTex
}

const helipadCache = new Map()
function helipadTexture() {
  if (helipadCache.has('pad')) return helipadCache.get('pad')
  const t = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3f454b'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#f2f0e6'
    g.lineWidth = 7
    g.beginPath()
    g.arc(w / 2, h / 2, w * 0.36, 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = '#f2c84b'
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(w / 2, 6)
    g.lineTo(w / 2, h - 6)
    g.stroke()
    g.fillStyle = '#f2f0e6'
    g.font = 'bold 120px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('H', w / 2, h / 2 + 6)
  })
  helipadCache.set('pad', t)
  return t
}

function vlsTexture(cols, rows) {
  return canvasTexture(64 * cols, 64 * rows, (g, w, h) => {
    g.fillStyle = '#4b5157'
    g.fillRect(0, 0, w, h)
    for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows; r += 1) {
      g.fillStyle = '#6b7279'
      g.fillRect(c * 64 + 5, r * 64 + 5, 54, 54)
      g.strokeStyle = '#2b2f33'
      g.lineWidth = 3
      g.strokeRect(c * 64 + 5, r * 64 + 5, 54, 54)
      g.fillStyle = '#3a3f44'
      g.fillRect(c * 64 + 24, r * 64 + 14, 16, 36)
    }
  })
}

function numberTexture(text, color = '#f4f4ee') {
  return canvasTexture(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    g.fillStyle = color
    g.font = 'bold 92px "Arial Narrow", Arial, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, w / 2, h / 2 + 4)
  })
}

function add(group, geo, material, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, material)
  m.position.set(x, y, z)
  m.castShadow = cast
  m.receiveShadow = true
  group.add(m)
  return m
}

function radarPanels(group, x, y, z, width, height, size, color) {
  // 4면 고정형 면 배열(일반적인 현대 전투함 구성). 블록 네 귀퉁이 면에 45° 비스듬히 붙인다.
  const panel = new THREE.BoxGeometry(0.3, height * size, width * size * 0.62)
  const m = mat(color, { roughness: 0.4, metalness: 0.35 })
  const off = width * 0.36
  for (const [dx, dz, ry] of [[1, 1, Math.PI / 4], [1, -1, -Math.PI / 4], [-1, 1, -Math.PI / 4], [-1, -1, Math.PI / 4]]) {
    const p = add(group, panel, m, x + dx * off, y, z + dz * off)
    p.rotation.y = ry
    p.rotation.z = dx * 0.12
  }
}

function ciws(group, x, y, z, white) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(0.9, 1.1, 1.6, 14), mat(white), 0, 0.8, 0)
  add(g, new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(white), 0, 1.6, 0)
  add(g, new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6), mat('#30353a'), 1.1, 1.1, 0).rotation.z = Math.PI / 2
  g.position.set(x, y, z)
  group.add(g)
  return g
}

function gun(group, x, y, hullGrey) {
  const g = new THREE.Group()
  const turret = new THREE.CylinderGeometry(2.0, 2.6, 2.2, 7)
  const t = add(g, turret, mat(hullGrey, { flatShading: true }), 0, 1.1, 0)
  t.rotation.y = Math.PI / 7
  t.scale.set(1.25, 1, 1)
  const barrel = add(g, new THREE.CylinderGeometry(0.22, 0.3, 8, 10), mat('#3d4247'), 4.6, 1.45, 0)
  barrel.rotation.z = Math.PI / 2 - 0.06
  g.position.set(x, y, 0)
  group.add(g)
}

function helicopter(group, x, y) {
  const g = new THREE.Group()
  const body = add(g, new THREE.CapsuleGeometry(0.9, 3.2, 6, 12), mat('#59626b'), 0, 1.1, 0)
  body.rotation.z = Math.PI / 2
  const tail = add(g, new THREE.CylinderGeometry(0.18, 0.4, 5, 8), mat('#59626b'), -4, 1.5, 0)
  tail.rotation.z = Math.PI / 2
  const rotor = add(g, new THREE.CylinderGeometry(5.2, 5.2, 0.05, 28), mat('#20252a', { transparent: true, opacity: 0.55 }), 0.2, 2.3, 0, false)
  rotor.name = 'rotor'
  g.position.set(x, y, 0)
  group.add(g)
  return g
}

function mast(group, x, y, h, grey, extra) {
  const g = new THREE.Group()
  add(g, new THREE.CylinderGeometry(0.35, 1.1, h, 4), mat(grey, { flatShading: true }), 0, h / 2, 0).rotation.y = Math.PI / 4
  for (const [yy, w] of [[h * 0.55, 5], [h * 0.8, 3.4]]) add(g, new THREE.BoxGeometry(0.3, 0.22, w), mat('#2c3136'), 0, yy, 0)
  add(g, new THREE.CylinderGeometry(0.06, 0.06, 4, 5), mat('#2c3136'), 0, h + 2, 0)
  if (extra) {
    // 레이더 Lv.2: 마스트 꼭대기 회전 레이더
    const head = add(g, new THREE.BoxGeometry(0.6, 1.1, 5.4), mat('#e8eaea', { flatShading: true }), 0, h + 0.8, 0)
    head.name = 'spin'
  }
  g.position.set(x, y, 0)
  group.add(g)
  return g
}

/**
 * 수상 전투함. spec: { type:'ddg'|'ffg', up:{...}, team:'blue'|'red', number }
 * 반환 group(축척 전, m 단위)과 메타(length).
 */
export function buildWarship({ type = 'ddg', up = {}, team = 'blue', number = '' }) {
  const big = type === 'ddg'
  const L = big ? 160 : 122
  const B = big ? 20 : 14.5
  const D = big ? 8.5 : 7
  const T = big ? 6 : 4.5
  const grey = team === 'red' ? '#8c8f93' : '#a9b2ba'
  const darker = team === 'red' ? '#73777c' : '#8d979f'
  const group = new THREE.Group()
  const { hull, deck, transom, deckY, halfBeamAt } = hullGeometry({ L, B, D, T, flare: 0.12 })
  const hullMat = new THREE.MeshStandardMaterial({ color: grey, vertexColors: true, roughness: 0.58, metalness: 0.15, side: THREE.DoubleSide })
  add(group, hull, hullMat)
  add(group, transom, mat(grey, { side: THREE.DoubleSide }))
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.92, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1 })
  add(group, deck, deckMat).position.y = 0.02
  const y0 = (x) => deckY(x)

  const s = big ? 1 : 0.78
  const white = '#e8ebec'
  // 주 함교 블록
  const fwdX = big ? 22 : 16
  const bridge = add(group, taperedBlock(30 * s, B * 0.82, 10 * s, 0.2, 0.18), mat(grey, { flatShading: true, side: THREE.DoubleSide }), fwdX, y0(fwdX), 0)
  bridge.name = 'bridge'
  add(group, taperedBlock(16 * s, B * 0.6, 5 * s, 0.25, 0.25), mat(grey, { flatShading: true, side: THREE.DoubleSide }), fwdX + 2 * s, y0(fwdX) + 10 * s, 0)
  // 함교 창
  const windows = add(group, new THREE.BoxGeometry(0.3, 1.1 * s, B * 0.5), mat('#1b2a36', { roughness: 0.15, metalness: 0.6 }), fwdX + 13.2 * s, y0(fwdX) + 8.2 * s, 0)
  windows.rotation.z = 0.35
  const radarLv = up.radar ?? 0
  radarPanels(group, fwdX + 2 * s, y0(fwdX) + 12.6 * s, 0, B * 0.6, 4.5 * s, 1 + radarLv * 0.18, team === 'red' ? '#62676c' : '#7f8a93')
  mast(group, fwdX - 3 * s, y0(fwdX) + 15 * s, 13 * s, grey, radarLv >= 2)

  // 연돌
  const fx = big ? -4 : -6
  add(group, taperedBlock(12 * s, B * 0.42, 8 * s, 0.25, 0.25), mat(darker, { flatShading: true, side: THREE.DoubleSide }), fx, y0(fx), 0)
  add(group, new THREE.BoxGeometry(6 * s, 0.6, B * 0.26), mat('#202326'), fx + 1, y0(fx) + 8 * s, 0)
  // 중앙 상부 구조(연돌 둘레)
  add(group, taperedBlock(24 * s, B * 0.7, 4 * s, 0.1, 0.05), mat(grey, { flatShading: true, side: THREE.DoubleSide }), fx + 2, y0(fx), 0)

  // 격납고 + 비행갑판
  const hx = big ? -32 : -26
  add(group, taperedBlock(20 * s, B * 0.84, 7 * s, 0.14, 0.05), mat(grey, { flatShading: true, side: THREE.DoubleSide }), hx, y0(hx), 0)
  add(group, new THREE.BoxGeometry(0.2, 5 * s, B * 0.55), mat('#6d757c'), hx - 10 * s - 0.05, y0(hx) + 2.8 * s, 0)
  const padX = -L / 2 + 15 * s
  const pad = add(group, new THREE.PlaneGeometry(22 * s, B * 0.86), new THREE.MeshStandardMaterial({ map: helipadTexture(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), padX, y0(padX) + 0.06, 0, false)
  pad.rotation.x = -Math.PI / 2
  pad.rotation.z = -Math.PI / 2

  // 함포
  const gx = L / 2 - (big ? 26 : 20)
  gun(group, gx, y0(gx), grey)

  // 수직발사관(무장 레벨에 따라 셀 증가)
  const vlsLv = up.vls ?? 0
  const vcols = [3, 4, 5][vlsLv] + (big ? 1 : 0)
  const vrows = big ? 4 : 2
  const vx = gx - 9 * s
  const vls = add(group, new THREE.BoxGeometry(vcols * 1.6, 0.5, vrows * 1.6), new THREE.MeshStandardMaterial({ map: vlsTexture(vrows, vcols), roughness: 0.75 }), vx, y0(vx) + 0.25, 0)
  vls.material.map.rotation = Math.PI / 2
  if (vlsLv >= 2) {
    const vx2 = hx + 13 * s
    add(group, new THREE.BoxGeometry(5, 0.5, vrows * 1.6), new THREE.MeshStandardMaterial({ map: vlsTexture(vrows, 3), roughness: 0.75 }), vx2, y0(vx2) + 0.25, 0)
  }
  // 대함 유도탄 발사대(연돌 뒤, 경사진 통)
  for (const side of [-1, 1]) {
    const can = add(group, new THREE.BoxGeometry(5 * s, 1.4, 2.6), mat(darker), fx - 9 * s, y0(fx) + 4.6 * s, side * B * 0.2)
    can.rotation.z = 0.2
  }

  // 근접 방어(레벨에 따라 개수)
  const ciwsLv = up.ciws ?? 0
  ciws(group, hx, y0(hx) + 7 * s, 0, white)
  if (ciwsLv >= 1) ciws(group, fwdX + 15 * s, y0(fwdX) + 4 * s, 0, white)
  if (ciwsLv >= 2) {
    ciws(group, fx - 2, y0(fx) + 4 * s, B * 0.3, white)
    ciws(group, fx - 2, y0(fx) + 4 * s, -B * 0.3, white)
  }

  // 대잠: 헬기(Lv.1+), 예인 소나 케이블(Lv.2)
  const aswLv = up.asw ?? 0
  let rotor = null
  if (aswLv >= 1) {
    const heli = helicopter(group, padX + 1, y0(padX) + 0.05)
    rotor = heli.getObjectByName('rotor')
  }
  if (aswLv >= 2) {
    const cable = add(group, new THREE.CylinderGeometry(0.12, 0.12, 50, 5), mat('#ff9f3a'), -L / 2 - 25, 0.05, 2.5, false)
    cable.rotation.z = Math.PI / 2
  }
  // 선수 소나 돔(물속)
  add(group, new THREE.SphereGeometry(2.4, 16, 10), mat('#7a2f2a'), L / 2 - 8, -T * 0.9, 0).scale.set(3, 0.8, 0.9)

  // 선체 번호
  if (number) {
    for (const side of [-1, 1]) {
      const label = add(group, new THREE.PlaneGeometry(10 * s, 5 * s), new THREE.MeshBasicMaterial({ map: numberTexture(number), transparent: true, depthWrite: false }), L / 2 - 20 * s, D * 0.55, side * (halfBeamAt(L / 2 - 20 * s) * 1.06 + 0.1), false)
      label.rotation.y = side > 0 ? 0 : Math.PI
    }
  }
  // 난간·계류 장비 느낌의 작은 박스들
  for (let i = 0; i < 6; i += 1) {
    const x = -L * 0.3 + i * 8
    add(group, new THREE.BoxGeometry(2.4, 1.2, 1.4), mat('#c6ccd1'), x, y0(x) + 0.6, (i % 2 ? 1 : -1) * B * 0.38)
  }

  group.userData = { length: L, beam: B, rotor, spin: group.getObjectByName('spin') }
  return group
}

/** 화물선(호송 대상). 컨테이너 적재 상선. */
export function buildCargo() {
  const L = 150
  const B = 24
  const D = 9
  const T = 7
  const group = new THREE.Group()
  const { hull, deck, transom, deckY } = hullGeometry({ L, B, D, T, sheer: 0.18, sternWidth: 0.9, flare: 0.04 })
  const hullMat = new THREE.MeshStandardMaterial({ color: '#284e7a', vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })
  add(group, hull, hullMat)
  add(group, transom, mat('#284e7a', { side: THREE.DoubleSide }))
  add(group, deck, mat('#5a2d24')).position.y = 0.02
  // 선미 거주구
  const ax = -L / 2 + 18
  add(group, new THREE.BoxGeometry(14, 18, B * 0.86), mat('#f0f0ea'), ax, deckY(ax) + 9, 0)
  add(group, new THREE.BoxGeometry(10, 1, B * 1.04), mat('#f0f0ea'), ax + 2, deckY(ax) + 17, 0)
  add(group, new THREE.BoxGeometry(5, 8, 5), mat('#c43d32'), ax - 6, deckY(ax) + 20, 0)
  const colors = ['#c43d32', '#2f7d6d', '#e0a13a', '#3d6fb6', '#8a8f94', '#c46a2f']
  let k = 0
  for (let x = ax + 14; x < L / 2 - 18; x += 13) {
    for (let tier = 0; tier < 2 + (k % 2); tier += 1) {
      for (const z of [-B * 0.27, 0, B * 0.27]) {
        k += 1
        add(group, new THREE.BoxGeometry(12, 2.6, B * 0.26), mat(colors[(k * 7 + tier) % colors.length], { roughness: 0.8 }), x, deckY(x) + 1.3 + tier * 2.6, z)
      }
    }
  }
  group.userData = { length: L, beam: B }
  return group
}
