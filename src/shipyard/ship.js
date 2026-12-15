// 블록·갑판실·의장품 메시 생성. 모든 블록 지오메트리는 함 좌표(hull.js)로 만들고,
// 블록마다 "피벗(블록 중심) → 메시(-중심)" 구조로 두어 크레인이 들고 돌릴 수 있게 한다.
import * as THREE from 'three'
import { HULL_ZONES, blockList } from './rules.js'
import { SHIP, deckhouseGeometry, finish, hullBlockGeometry, mergeParts, sonarDomeGeometry, widthAt, yDeck } from './hull.js'
import { deckTexture, labelTexture, steelTexture } from './textures.js'

const zoneX = (i) => (HULL_ZONES[i] - 0.5) * SHIP.L

/** 프라이머 ↔ 완성 도장을 uPaintX(함 좌표 x) 경계로 섞는 블록 재질. */
export function blockMaterial(shared) {
  const m = new THREE.MeshStandardMaterial({ map: steelTexture('#e9e6e1', 7), vertexColors: true, roughness: 0.72, metalness: 0.18, side: THREE.DoubleSide, emissive: new THREE.Color(0) })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPaintX = shared.uPaintX
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 paint;\nvarying vec3 vPaint;\nvarying float vShipX;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint;\nvShipX = position.x;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uPaintX;\nvarying vec3 vPaint;\nvarying float vShipX;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float painted = 1.0 - smoothstep(uPaintX - 0.6, uPaintX + 0.6, vShipX);
float tex = 0.86 + 0.14 * sampledDiffuseColor.g;
diffuseColor.rgb = mix(diffuseColor.rgb, vPaint * tex, painted);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.5, painted);')
  }
  m.customProgramCacheKey = () => 'block-paint'
  return m
}

/** 블록 객체: pivot(Group, 블록 중심) 안에 mesh. home = 탑재 완료 시 피벗의 함 좌표. */
function makeBlock(def, geo, shared, extra = []) {
  geo.computeBoundingBox()
  const center = geo.boundingBox.getCenter(new THREE.Vector3())
  const size = geo.boundingBox.getSize(new THREE.Vector3())
  const pivot = new THREE.Group()
  const material = blockMaterial(shared)
  const m = new THREE.Mesh(geo, material)
  m.position.copy(center).multiplyScalar(-1)
  m.castShadow = true
  m.receiveShadow = true
  pivot.add(m)
  for (const e of extra) {
    e.position.sub(center)
    pivot.add(e)
  }
  pivot.name = def.id
  return { ...def, pivot, mesh: m, material, center, size, home: center.clone(), units: [] }
}

/** 블록 측면의 블록 번호 표기. */
function idDecal(id, x, y, z, side) {
  const d = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshStandardMaterial({ map: labelTexture(id), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  d.position.set(x, y, z)
  d.rotation.y = side > 0 ? 0 : Math.PI
  d.userData.decal = true
  return d
}

function houseBlock(def, shared, { xa, xb, h, w, rakeF, rakeA, taper = 0.12 }) {
  const len = xb - xa
  const x = (xa + xb) / 2
  const parts = []
  const g = deckhouseGeometry({ len, h, w, rakeF, rakeA, taper })
  const base = Math.max(yDeck(xa), yDeck(xb))
  g.translate(x, base, 0)
  parts.push(g)
  return { parts, base, x, len }
}

function windows(x, y, w, h, rot) {
  const tex = labelTexture('▮▮▮▮▮▮', { fg: '#253742', bg: '#5c7586', w: 512, h: 96, font: 'bold 84px system-ui, sans-serif' })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.15, metalness: 0.6 }))
  m.position.set(x, y, 0)
  m.rotation.set(0, Math.PI / 2, 0)
  m.rotateX(rot)
  return m
}

/** 전 블록 생성. 반환: Map(id → block) */
export function buildBlocks(shared) {
  const list = blockList()
  const blocks = new Map()
  const primerLow = '#8c5642'
  const primerUp = '#8e9792'
  for (const def of list) {
    if (def.kind === 'lower' || def.kind === 'upper' || def.kind === 'full') {
      const xa = zoneX(def.zone)
      const xb = zoneX(def.zone + 1)
      const primer = def.kind === 'lower' ? primerLow : def.kind === 'upper' ? primerUp : '#96765f'
      const { geo } = hullBlockGeometry({ xa, xb, kind: def.kind, primer })
      let g = geo
      if (def.id === 'F') g = mergeParts([geo, sonarDomeGeometry()])
      const midX = (xa + xb) / 2
      const yD = def.kind === 'lower' ? SHIP.Dl * 0.55 : def.kind === 'upper' ? (SHIP.Dl + yDeck(midX)) / 2 : yDeck(midX) * 0.6
      const decals = []
      for (const s of [-1, 1]) decals.push(idDecal(def.id, midX, yD, s * (widthAt(midX, yD) + 0.06), s))
      blocks.set(def.id, makeBlock(def, g, shared, decals))
    }
  }
  // 갑판실: 격납고(뒤끝 수직) · 중앙(연돌) · 함교(앞면 경사 + 창)
  const grey = '#9aa1a5'
  {
    const { parts, base } = houseBlock({}, shared, { xa: -40, xb: -14, h: 6.6, w: SHIP.B * 0.84, rakeF: 0.1, rakeA: 0.0 })
    // 격납고 문(뒤끝)
    const door = new THREE.BoxGeometry(0.2, 5.4, SHIP.B * 0.58)
    door.translate(-40.05, base + 2.8, 0)
    parts.push(finish(door, '#7f878c', () => new THREE.Color('#7f878c')))
    blocks.set('H3', makeBlock(list.find((b) => b.id === 'H3'), mergeParts(parts), shared))
  }
  {
    const { parts, base } = houseBlock({}, shared, { xa: -14, xb: 10, h: 5.6, w: SHIP.B * 0.8, rakeF: 0.15, rakeA: 0.15 })
    // 낮은 경사 연돌(배기구 덮개)
    const f = deckhouseGeometry({ len: 9, h: 3.6, w: SHIP.B * 0.38, rakeF: 0.5, rakeA: 0.5, taper: 0.18, primer: grey, paint: '#8f989e' })
    f.translate(-6, base + 5.6, 0)
    parts.push(f)
    const cap = new THREE.BoxGeometry(5, 0.3, SHIP.B * 0.26)
    cap.translate(-6, base + 9.3, 0)
    parts.push(finish(cap, '#2a2d30', () => new THREE.Color('#2a2d30')))
    blocks.set('H2', makeBlock(list.find((b) => b.id === 'H2'), mergeParts(parts), shared))
  }
  {
    const { parts, base } = houseBlock({}, shared, { xa: 10, xb: 32, h: 5.2, w: SHIP.B * 0.8, rakeF: 0.55, rakeA: 0.05 })
    const top = deckhouseGeometry({ len: 13, h: 3.4, w: SHIP.B * 0.7, rakeF: 0.75, rakeA: 0.1, taper: 0.16 })
    top.translate(24, base + 5.2, 0)
    parts.push(top)
    const win = windows(30.5 - 3.4 * 0.75 * 0.55 + 0.25, base + 5.2 + 1.9, SHIP.B * 0.46, 1.1, -0.62)
    const b = makeBlock(list.find((x) => x.id === 'H1'), mergeParts(parts), shared, [win])
    blocks.set('H1', b)
  }
  {
    // 통합 마스트: 위로 좁아지는 사각뿔대(레이더 면은 안벽에서 단다)
    const hBase = yDeck(22) + 5.2 + 3.4
    const mh = 13
    const g = new THREE.CylinderGeometry(2.5, 4.6, mh, 4, 1)
    g.rotateY(Math.PI / 4)
    g.translate(22, hBase + mh / 2, 0)
    const parts = [finish(g.toNonIndexed(), '#a7adb0', () => new THREE.Color('#8d979e'))]
    const plat = new THREE.BoxGeometry(5.4, 0.3, 5.4)
    plat.translate(22, hBase + mh + 0.15, 0)
    parts.push(finish(plat, '#8e959a', () => new THREE.Color('#8e959a')))
    blocks.set('M', makeBlock(list.find((b) => b.id === 'M'), mergeParts(parts), shared))
  }
  for (const b of blocks.values()) {
    b.mesh.geometry.computeBoundingBox()
  }
  return blocks
}

// ---------- 선행의장 유닛(블록 단계에서 넣는 의장품) ----------

const U = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.35, ...o })

function unitGroup(parts) {
  const g = new THREE.Group()
  for (const [geo, m, x, y, z] of parts) {
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    g.add(mesh)
  }
  return g
}

/** 주기관 + 감속기 유닛(형상 일반화). */
function engineUnit() {
  const green = U('#5f7f6a')
  return unitGroup([
    [new THREE.BoxGeometry(7.5, 0.5, 3.4), U('#3d4246'), 0, 0.25, 0],
    [new THREE.BoxGeometry(6.2, 2.4, 2.6), green, -0.6, 1.7, 0],
    [new THREE.CylinderGeometry(0.9, 0.9, 6.4, 16).rotateZ(Math.PI / 2), green, -0.6, 3.1, 0],
    [new THREE.BoxGeometry(1.8, 2.8, 2.8), U('#4c6c8c'), 3.2, 1.9, 0],
    [new THREE.CylinderGeometry(0.25, 0.25, 4, 10).rotateZ(Math.PI / 2), U('#c0c4c7', { metalness: 0.8 }), 5.8, 1.9, 0],
    [new THREE.CylinderGeometry(0.4, 0.4, 3, 10), U('#b9b9b0'), -2.4, 4.6, 0],
  ])
}

function generatorUnit() {
  const parts = []
  for (const s of [-1, 1]) {
    parts.push([new THREE.BoxGeometry(5, 0.4, 2), U('#3d4246'), 0, 0.2, s * 2.2])
    parts.push([new THREE.BoxGeometry(3, 1.8, 1.6), U('#6b8f6d'), -0.8, 1.3, s * 2.2])
    parts.push([new THREE.CylinderGeometry(0.8, 0.8, 1.8, 16).rotateZ(Math.PI / 2), U('#2f5f8c'), 1.6, 1.2, s * 2.2])
  }
  return unitGroup(parts)
}

function pumpSkid() {
  const parts = [[new THREE.BoxGeometry(6, 0.3, 3.6), U('#3d4246'), 0, 0.15, 0]]
  for (let i = 0; i < 3; i += 1) {
    parts.push([new THREE.CylinderGeometry(0.45, 0.45, 1.3, 14), U('#2f6fae'), -2 + i * 2, 0.95, -0.9])
    parts.push([new THREE.BoxGeometry(0.9, 0.7, 0.7), U('#4b545b'), -2 + i * 2, 0.65, 0.6])
  }
  // 배관(녹색 = 해수, 노란색 = 연료 — 교육용 색 구분)
  parts.push([new THREE.CylinderGeometry(0.18, 0.18, 6, 10).rotateZ(Math.PI / 2), U('#3a8a4a'), 0, 1.9, -0.9])
  parts.push([new THREE.CylinderGeometry(0.14, 0.14, 6, 10).rotateZ(Math.PI / 2), U('#d8b021'), 0, 1.6, 1.2])
  for (let i = 0; i < 3; i += 1) parts.push([new THREE.CylinderGeometry(0.16, 0.16, 0.6, 10), U('#3a8a4a'), -2 + i * 2, 1.6, -0.9])
  parts.push([new THREE.TorusGeometry(0.35, 0.07, 6, 14).rotateX(Math.PI / 2), U('#c43c2e'), 0, 2.25, -0.9])
  return unitGroup(parts)
}

/** 전선 트레이·통풍 덕트: 뒤집힌 상부 블록의 갑판 아래(천장)에 아래보기 자세로 설치. */
function cableTrays(len) {
  const parts = []
  for (const z of [-2.4, 2.4]) parts.push([new THREE.BoxGeometry(len, 0.12, 0.8), U('#b9bec2', { metalness: 0.7 }), 0, 0, z])
  parts.push([new THREE.BoxGeometry(len, 0.7, 1.1), U('#c8cdd0', { metalness: 0.6 }), 0, 0.5, 0])
  for (let x = -len / 2 + 1; x < len / 2; x += 2) parts.push([new THREE.BoxGeometry(0.1, 0.9, 6), U('#6f777c'), x, 0.45, 0])
  return unitGroup(parts)
}

/**
 * 선행의장 유닛 정의. local = 블록 피벗 기준 설치 위치(탑재 완료 자세 기준).
 * upsideDown 블록(상부)은 갑판 아래 천장에 매단다.
 */
export function preOutfitUnits(blocks) {
  const defs = [
    { id: 'engine', block: 'B3', name: '주기관·감속기 유닛', make: engineUnit, at: (b) => new THREE.Vector3(b.center.x - 1, SHIP.ib + 0.02, 0) },
    { id: 'gen', block: 'B2', name: '발전기 유닛 2대', make: generatorUnit, at: (b) => new THREE.Vector3(b.center.x, SHIP.ib + 0.02, 0) },
    { id: 'pump', block: 'B4', name: '펌프·밸브 스키드', make: pumpSkid, at: (b) => new THREE.Vector3(b.center.x, SHIP.ib + 0.02, 0) },
    { id: 'tray', block: 'S3', name: '전선 트레이·통풍 덕트', make: () => cableTrays(11), at: (b) => new THREE.Vector3(b.center.x, yDeck(b.center.x) - 1.35, 0) },
  ]
  return defs.map((d) => {
    const b = blocks.get(d.block)
    const obj = d.make()
    const shipPos = d.at(b)
    return { ...d, obj, shipPos, done: false }
  })
}

// ---------- 안벽의장 품목 ----------

function stealthGun(grey) {
  const g = new THREE.Group()
  const shape = new THREE.Shape()
  shape.moveTo(-3.0, 0)
  shape.lineTo(3.2, 0)
  shape.lineTo(1.5, 2.3)
  shape.lineTo(-2.4, 2.5)
  shape.closePath()
  const turret = new THREE.ExtrudeGeometry(shape, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 1 })
  turret.translate(0, 0, -1.7)
  const pos = turret.attributes.position
  for (let i = 0; i < pos.count; i += 1) pos.setZ(i, pos.getZ(i) * (1 - 0.22 * (pos.getY(i) / 2.5)))
  turret.computeVertexNormals()
  const m = U(grey, { roughness: 0.5, metalness: 0.2, flatShading: true })
  const t = new THREE.Mesh(turret, m)
  t.position.y = 0.8
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.0, 0.8, 20), m)
  ring.position.y = 0.4
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 7.5, 12), U('#4a5056'))
  barrel.rotation.z = Math.PI / 2 - 0.08
  barrel.position.set(5, 2.0, 0)
  for (const o of [t, ring, barrel]) {
    o.castShadow = true
    g.add(o)
  }
  return g
}

function vlsModule() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#5e666c'
  x.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 8; i += 1)
    for (let j = 0; j < 2; j += 1) {
      x.fillStyle = '#737c82'
      x.fillRect(8 + i * 31, 10 + j * 58, 26, 50)
      x.strokeStyle = '#3a4045'
      x.strokeRect(8 + i * 31, 10 + j * 58, 26, 50)
    }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const g = new THREE.Group()
  const top = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 4.6), [U('#6b7378'), U('#6b7378'), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), U('#6b7378'), U('#6b7378'), U('#6b7378')])
  top.position.y = 0.25
  top.castShadow = true
  g.add(top)
  return g
}

function radarSet() {
  // 통합 마스트 4면 평판 레이더 + 꼭대기 돔·안테나(형상 일반화)
  const g = new THREE.Group()
  const panel = U('#7f888f', { roughness: 0.4 })
  const face = U('#5a636a', { roughness: 0.35, metalness: 0.4 })
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4
    const p = new THREE.Group()
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 3.0), panel)
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.9, 2.6), face)
    f.position.x = 0.17
    p.add(frame, f)
    p.position.set(Math.cos(a) * 2.9, 0, -Math.sin(a) * 2.9)
    p.rotation.y = a
    p.rotation.z = 0.12
    g.add(p)
  }
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 2.2, 16), U('#eceeef', { roughness: 0.35 }))
  dome.position.y = 7.6
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 6), U('#2d3237'))
  mast.position.y = 11
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 4.6), U('#eceeef', { flatShading: true }))
  bar.position.y = 9.2
  g.add(dome, mast, bar)
  g.traverse((o) => {
    o.castShadow = true
  })
  return g
}

function ciwsMount() {
  const w = U('#eceeef', { roughness: 0.35 })
  const g = new THREE.Group()
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.6, 14), w)
  base.position.y = 0.8
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), w)
  dome.position.y = 1.6
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6), U('#30353a'))
  gun.rotation.z = Math.PI / 2
  gun.position.set(1.1, 1.1, 0)
  g.add(base, dome, gun)
  g.traverse((o) => {
    o.castShadow = true
  })
  return g
}

function boats() {
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 5, 4, 10).rotateZ(Math.PI / 2), U('#f07a28', { roughness: 0.6 }))
    hull.scale.set(1, 0.6, 1)
    hull.position.set(0, 0.6, s * 5.2)
    const davit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.3), U('#d0d4d6'))
    davit.position.set(0, 1.4, s * 4.4)
    g.add(hull, davit)
  }
  g.traverse((o) => {
    o.castShadow = true
  })
  return g
}

/** 안벽의장 품목: shipPos는 함 좌표 설치 위치. */
export function quayItems() {
  const hBase = yDeck(22) + 5.2 + 3.4
  return [
    { id: 'gun', name: '함포', make: () => stealthGun('#8a949b'), shipPos: new THREE.Vector3(44, yDeck(44), 0) },
    { id: 'vls', name: '수직발사관 덮개 모듈', make: vlsModule, shipPos: new THREE.Vector3(36.5, yDeck(36.5), 0) },
    { id: 'radar', name: '레이더 평판·마스트 꼭대기', make: radarSet, shipPos: new THREE.Vector3(22, hBase + 7.4, 0) },
    { id: 'ciws', name: '근접방어무기', make: ciwsMount, shipPos: new THREE.Vector3(-25, yDeck(-25) + 6.6, 0) },
    { id: 'boats', name: '고속단정 2척', make: boats, shipPos: new THREE.Vector3(-2, yDeck(-2) + 2.6, 0) },
  ]
}

/** 비행갑판 표시(도장 후 보이게). */
export function helipadDecal() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(0,0,0,0)'
  g.fillRect(0, 0, 512, 512)
  g.strokeStyle = '#f2f2ec'
  g.lineWidth = 10
  g.beginPath()
  g.arc(256, 256, 200, 0, Math.PI * 2)
  g.stroke()
  g.strokeStyle = '#e8c547'
  g.lineWidth = 8
  g.beginPath()
  g.moveTo(256, 20)
  g.lineTo(256, 492)
  g.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))
  m.rotation.x = -Math.PI / 2
  m.position.set(-51, yDeck(-51) + 0.03, 0)
  return m
}

export { deckTexture }
