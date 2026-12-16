// 블록·갑판실·의장품 메시 생성. 모든 블록 지오메트리는 함 좌표(hull.js)로 만들고,
// 블록마다 "피벗(블록 중심) → 메시(-중심)" 구조로 두어 크레인이 들고 돌릴 수 있게 한다.
import * as THREE from 'three'
import { ZONE_X, blockList } from './rules.js'
import { buildFrigateParts } from './frigate.js'
import { SHIP, hullBlockGeometry, widthAt, yDeck } from './hull.js'
import { deckTexture, labelTexture, steelTexture } from './textures.js'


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

/** 블록 측면의 블록 번호 표기. */
function idDecal(id, x, y, z, side) {
  const d = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshStandardMaterial({ map: labelTexture(id), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  d.position.set(x, y, z)
  d.rotation.y = side > 0 ? 0 : Math.PI
  d.userData.decal = true
  return d
}

/**
 * 전 블록 생성. 외형은 오션 커맨드 호위함 모델을 블록 경계로 자른 것(frigate.js), 안쪽은 늑골·내저판(hull.js).
 * 블록 = pivot(블록 중심) → inner(-중심, 함 기선 좌표) → [안쪽 구조 메시, 잘린 외형 그룹, 번호 표기]
 */
export function buildBlocks(shared) {
  const list = blockList()
  const frig = buildFrigateParts(list)
  const blocks = new Map()
  const bb = new THREE.Box3()
  for (const def of list) {
    const part = frig.parts.get(def.id)
    const inner = new THREE.Group()
    inner.add(part.group)
    let interior = null
    let material = null
    if (def.kind === 'lower' || def.kind === 'upper' || def.kind === 'full') {
      const xa = ZONE_X[def.zone]
      const xb = ZONE_X[def.zone + 1]
      const primer = def.kind === 'lower' ? '#8a5541' : def.kind === 'upper' ? '#8f9893' : '#93735d'
      const { geo } = hullBlockGeometry({ xa, xb, kind: def.kind, primer, outer: false })
      material = blockMaterial(shared)
      interior = new THREE.Mesh(geo, material)
      interior.castShadow = true
      interior.receiveShadow = true
      inner.add(interior)
      const midX = (xa + xb) / 2
      const yD = def.kind === 'lower' ? SHIP.Dl * 0.6 : def.kind === 'upper' ? (SHIP.Dl + yDeck(midX)) / 2 : yDeck(midX) * 0.55
      for (const sd of [-1, 1]) inner.add(idDecal(def.id, midX, yD, sd * (widthAt(midX, yD) + 0.08), sd))
    }
    // 블록 범위 = 외형 그룹 경계 상자를 클리핑 평면(축 정렬)으로 잘라 낸 것
    bb.setFromObject(part.group)
    for (const p of part.local) {
      const n = p.normal
      if (Math.abs(n.x) > 0.99) n.x > 0 ? (bb.min.x = Math.max(bb.min.x, -p.constant)) : (bb.max.x = Math.min(bb.max.x, p.constant))
      else if (Math.abs(n.y) > 0.99) n.y > 0 ? (bb.min.y = Math.max(bb.min.y, -p.constant)) : (bb.max.y = Math.min(bb.max.y, p.constant))
      else {
        // 기울어진 갑판 경계: 블록 x 중앙에서의 높이로 근사
        const xm = (bb.min.x + bb.max.x) / 2
        const y = -(p.normal.x * xm + p.constant) / p.normal.y
        n.y > 0 ? (bb.min.y = Math.max(bb.min.y, y)) : (bb.max.y = Math.min(bb.max.y, y))
      }
    }
    if (interior) {
      interior.geometry.computeBoundingBox()
      bb.min.y = Math.max(bb.min.y, Math.min(bb.max.y - 0.5, interior.geometry.boundingBox.min.y))
    }
    const center = bb.getCenter(new THREE.Vector3())
    const size = bb.getSize(new THREE.Vector3())
    inner.position.copy(center).multiplyScalar(-1)
    const pivot = new THREE.Group()
    pivot.name = def.id
    pivot.add(inner)
    const flashMats = [...new Set([...(material ? [material] : []), ...part.primerList.map((p) => p.mat)])]
    blocks.set(def.id, { ...def, pivot, inner, mesh: interior, material, flashMats, center, size, home: center.clone(), units: [], part })
    frig.primer(def.id, true)
  }
  return { blocks, frig }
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

export { deckTexture }
