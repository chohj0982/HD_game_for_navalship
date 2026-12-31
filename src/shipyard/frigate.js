// 오션 커맨드 호위함 모델(src/fleet-ops/warship.js의 ffg, hullForm·shipKit·shipDetail)을 그대로 쓰고,
// 블록 경계 평면으로 잘라 블록마다 따로 들고 옮길 수 있게 만든다.
//  - 블록 = 완성 모델의 해당 부분(재질 복제 + 클리핑 평면 4~6개) + hull.js의 안쪽 늑골·내저판.
//  - 함포·발사관·레이더·근접방어·함대함 발사관·단정은 블록에서 빼서 안벽의장 품목으로 쓴다.
//  - 블록 단계는 프라이머 색, 도장 단계에서 원래 도장(선체 방오·수선 띠·회색)으로 돌린다.
import * as THREE from 'three'
import { buildWarship } from '../fleet-ops/warship.js'
import { FORM, SHIP, yDeck } from './hull.js'
import { ZONE_X } from './rules.js'
import { steelTexture } from './textures.js'

const T = SHIP.T
const D = (x) => FORM.deckY(x)

// 모델 안의 주요 위치(warship.js frigate()와 같은 계산)
const GX = FORM.xBow - 24
const VX = GX - 7.5 - 4 * 0.45
const S0 = VX - 2 - 2.5
const MX = S0 - 11
const Y01 = D(-6) + 8.4 // 상부 구조 지붕(수선 기준)
const SUPER = [-42, ZONE_X[6]] // 갑판실이 있는 x 구간

/** 갑판 바로 위를 지나는 기울어진 경계(갑판실 바닥). 기선 기준 평면, 위쪽이 + */
function deckPlane(up = true) {
  const a = new THREE.Vector3(SUPER[0], D(SUPER[0]) + 0.12 + T, 0)
  const b = new THREE.Vector3(SUPER[1], D(SUPER[1]) + 0.12 + T, 0)
  const dir = b.clone().sub(a).normalize()
  const n = new THREE.Vector3(-dir.y, dir.x, 0).normalize()
  if (!up) n.negate()
  return new THREE.Plane().setFromNormalAndCoplanarPoint(n, a)
}
const px = (x, keep) => new THREE.Plane(new THREE.Vector3(keep > 0 ? 1 : -1, 0, 0), keep > 0 ? -x : x)
const py = (y, keep) => new THREE.Plane(new THREE.Vector3(0, keep > 0 ? 1 : -1, 0), keep > 0 ? -y : y)

/** 블록 id → 기선 기준 클리핑 평면(남길 쪽이 +). */
export function blockPlanes(def) {
  const z = ZONE_X
  if (def.kind === 'full') return def.id === 'A' ? [px(z[0] - 5, 1), px(z[1], -1)] : [px(z[7], 1), px(z[8] + 8, -1)]
  if (def.kind === 'lower') return [px(z[def.zone], 1), px(z[def.zone + 1], -1), py(SHIP.Dl, -1)]
  if (def.kind === 'upper') {
    const planes = [px(z[def.zone], 1), px(z[def.zone + 1], -1), py(SHIP.Dl, 1)]
    if (z[def.zone] < SUPER[1] - 0.5) planes.push(deckPlane(false))
    return planes
  }
  const roof = Y01 + T + 0.05
  if (def.id === 'H3') return [px(SUPER[0], 1), px(-14, -1), deckPlane(true)]
  if (def.id === 'H2') return [px(-14, 1), px(6, -1), deckPlane(true)]
  if (def.id === 'H1') return [px(6, 1), px(SUPER[1], -1), deckPlane(true), py(roof, -1)]
  return [px(6, 1), px(SUPER[1], -1), py(roof, 1)] // M
}

const PRIMER = { lower: '#8a5541', upper: '#8f9893', full: '#93735d', house: '#9ba2a5', mast: '#a2a8ab' }

/** 완성 모델 + 안벽의장 품목 분류. */
function buildModel() {
  const full = buildWarship({ type: 'ffg', up: { vls: 0, radar: 0, ciws: 0, asw: 0 }, team: 'blue' })
  fixZeroNormals(full)
  full.updateMatrixWorld(true)
  const paintMat = new Set()
  full.traverse((o) => {
    if (o.isMesh && o.material?.vertexColors && o.material.map) paintMat.add(o.material)
  })
  const items = { gun: [], vls: [], radar: [], ciws: [], ssm: [], boats: [] }
  const keep = []
  const box = new THREE.Box3()
  const c = new THREE.Vector3()
  for (const o of [...full.children]) {
    box.setFromObject(o)
    if (box.isEmpty()) {
      keep.push(o)
      continue
    }
    box.getCenter(c)
    const grp = o.isGroup || !o.isMesh
    const structural = o.isMesh && (paintMat.has(o.material) || o.material?.map?.name === 'grille' || o.material?.side === THREE.DoubleSide)
    let cat = null
    if (grp && Math.abs(c.x - GX) < 4 && c.y > D(GX) - 1) cat = 'gun'
    else if (grp && Math.abs(c.x - VX) < 4 && c.y < D(VX) + 1.5) cat = 'vls'
    else if (Math.abs(c.x - MX) < 9.5 && c.y > Y01 + 0.3 && (grp || !structural)) cat = 'radar'
    else if (grp && Math.abs(c.x + 36) < 3 && c.y > Y01 - 1) cat = 'ciws'
    else if (grp && Math.abs(c.x + 22) < 3 && c.y > Y01 - 1) cat = 'ssm'
    else if (grp && ((Math.abs(c.x + 15) < 4.5 && c.y < Y01) || (Math.abs(c.x + 30) < 3 && c.y > Y01 - 1) || (Math.abs(c.x + 16.5) < 1.5 && c.y > Y01 - 1))) cat = 'boats'
    if (cat) items[cat].push(o)
    else keep.push(o)
  }
  return { full, keep, items }
}

function cloneMaterial(m, planes) {
  const n = m.clone()
  n.onBeforeCompile = m.onBeforeCompile
  if (m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) n.customProgramCacheKey = m.customProgramCacheKey
  n.clippingPlanes = planes
  n.clipShadows = true
  return n
}

/**
 * 블록마다 잘린 외형 그룹을 만든다.
 * @returns {{ parts: Map<string, {group, planes, local, mats}>, items: object, primer(id,on), updateClips() }}
 */
export function buildFrigateParts(defs) {
  const { keep, items } = buildModel()
  const parts = new Map()
  const bb = new THREE.Box3()
  for (const def of defs) {
    const local = blockPlanes(def)
    const planes = local.map((p) => p.clone())
    const group = new THREE.Group() // 기선 기준(함 좌표). 안에 수선 기준 모델을 T만큼 올려 둔다.
    const wl = new THREE.Group()
    wl.position.y = T
    group.add(wl)
    const mats = new Map()
    const xr = [Infinity, -Infinity]
    for (const p of local) if (Math.abs(p.normal.x) > 0.99) (p.normal.x > 0 ? (xr[0] = -p.constant) : (xr[1] = p.constant))
    for (const o of keep) {
      bb.setFromObject(o)
      if (!bb.isEmpty() && (bb.max.x < xr[0] - 0.01 || bb.min.x > xr[1] + 0.01)) continue
      const copy = o.clone(true)
      copy.traverse((m) => {
        if (!m.isMesh) return
        const list = Array.isArray(m.material) ? m.material : [m.material]
        const next = list.map((mat) => {
          if (!mats.has(mat)) mats.set(mat, cloneMaterial(mat, planes))
          return mats.get(mat)
        })
        m.material = Array.isArray(m.material) ? next : next[0]
        m.castShadow = true
        m.receiveShadow = true
      })
      wl.add(copy)
    }
    // 프라이머 대상: 도장면(선체·갑판·상부 구조). 원래 색·맵을 기억했다가 도장 때 돌린다.
    const primerList = []
    for (const [orig, mat] of mats) {
      const paintable = mat.map && (mat.vertexColors || mat.normalMap) && !mat.transparent && mat.alphaTest === 0
      if (paintable) primerList.push({ mat, color: mat.color.clone(), map: mat.map, orig })
    }
    // 선체 번호·흘수 표시 같은 도장 데칼은 프라이머 단계에서 숨긴다.
    const decals = []
    group.traverse((m) => {
      if (m.isMesh && m.material?.transparent && m.material.polygonOffset) decals.push(m)
    })
    parts.set(def.id, { group, planes, local, primerList, decals, kind: def.kind })
  }
  const steel = steelTexture('#e9e6e1', 7)
  const primer = (id, on) => {
    const part = parts.get(id)
    for (const p of part.primerList) {
      if (on) {
        p.mat.color.set(PRIMER[part.kind])
        p.mat.map = steel
      } else {
        p.mat.color.copy(p.color)
        p.mat.map = p.map
      }
      p.mat.needsUpdate = true
    }
    for (const d of part.decals) d.visible = !on
  }
  /** 블록 그룹의 현재 월드 행렬로 클리핑 평면을 옮긴다(매 프레임). */
  const updateClips = () => {
    for (const part of parts.values()) {
      part.group.updateWorldMatrix(true, false)
      part.local.forEach((p, i) => part.planes[i].copy(p).applyMatrix4(part.group.matrixWorld))
    }
  }
  return { parts, items, primer, updateClips }
}

/**
 * 안벽의장 품목 그룹: 분류된 원본 객체를 하나로 묶고 중심을 피벗으로.
 * shipPos = 기선 기준 함 좌표 설치 위치.
 */
export function quayItemGroups(items) {
  const defs = [
    ['gun', '함포'],
    ['vls', '수직발사관 모듈'],
    ['radar', '레이더 평판·마스트 꼭대기'],
    ['ciws', '근접방어무기'],
    ['ssm', '함대함 유도탄 발사관'],
    ['boats', '고속단정·구명뗏목'],
  ]
  const out = []
  const bb = new THREE.Box3()
  for (const [id, name] of defs) {
    const list = items[id]
    if (!list.length) continue
    const g = new THREE.Group()
    bb.makeEmpty()
    for (const o of list) bb.expandByObject(o)
    const center = bb.getCenter(new THREE.Vector3())
    const bottom = bb.min.y
    const pivot = new THREE.Vector3(center.x, bottom, center.z)
    for (const o of list) {
      const c = o.clone(true)
      c.position.sub(pivot)
      c.traverse((m) => {
        if (m.isMesh) m.castShadow = true
      })
      g.add(c)
    }
    out.push({ id, name, obj: g, shipPos: pivot.clone().add(new THREE.Vector3(0, T, 0)), size: bb.getSize(new THREE.Vector3()) })
  }
  return out
}

export { yDeck }

/** 퇴화 삼각형의 길이 0 법선은 셰이더에서 NaN이 되어 블룸이 하얗게 번진다 → 위쪽 법선으로 채운다. */
function fixZeroNormals(root) {
  const seen = new Set()
  root.traverse((o) => {
    const a = o.geometry?.attributes?.normal
    if (!a || seen.has(a)) return
    seen.add(a)
    let fixed = 0
    for (let i = 0; i < a.count; i++) {
      if (Math.hypot(a.getX(i), a.getY(i), a.getZ(i)) < 1e-4) { a.setXYZ(i, 0, 1, 0); fixed++ }
    }
    if (fixed) a.needsUpdate = true
  })
}
