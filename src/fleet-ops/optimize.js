// 모바일 최적화: 함정 모델의 움직이지 않는 부품을 재질별로 한 덩어리로 합쳐 드로우콜을 줄이고,
// 같은 설계의 모델은 한 번만 만들어 복제(지오메트리·재질 공유)한다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function keepAlive(obj, keep) {
  for (let o = obj; o; o = o.parent) if (keep.has(o)) return true
  return false
}

/** group 안의 정적 메시를 재질별로 병합한다. keep에 든 객체(와 그 자식)는 그대로 둔다. */
export function mergeStatic(group, keepObjects = []) {
  const keep = new Set(keepObjects.filter(Boolean))
  group.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert()
  const buckets = new Map()
  const victims = []
  group.traverse((n) => {
    if (!n.isMesh || n.isInstancedMesh || n.isSkinnedMesh || Array.isArray(n.material) || keepAlive(n, keep)) return
    const m = n.material
    let geo = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone()
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, n.matrixWorld))
    if (!geo.attributes.normal) geo.computeVertexNormals()
    const count = geo.attributes.position.count
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2))
    if (m.vertexColors) {
      if (!geo.attributes.color) geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3))
    } else geo.deleteAttribute('color')
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) geo.deleteAttribute(name)
    geo.morphAttributes = {}
    geo.clearGroups()
    const k = `${m.uuid}|${n.castShadow}|${n.renderOrder}`
    if (!buckets.has(k)) buckets.set(k, { material: m, geos: [], cast: n.castShadow, receive: n.receiveShadow, order: n.renderOrder })
    buckets.get(k).geos.push(geo)
    victims.push(n)
  })
  for (const n of victims) n.parent.remove(n)
  for (const b of buckets.values()) {
    const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false)
    if (!merged) continue
    for (const g of b.geos) if (g !== merged) g.dispose()
    const mesh = new THREE.Mesh(merged, b.material)
    mesh.castShadow = true
    mesh.receiveShadow = b.receive
    mesh.renderOrder = b.order
    group.add(mesh)
  }
  return group
}

const cache = new Map()

/** key가 같으면 한 번 만든 모델을 복제해 돌려준다. relink(clone, template)로 움직이는 부품 참조를 다시 잇는다. */
export function cachedModel(key, build, relink) {
  if (!cache.has(key)) {
    cache.set(key, build())
    // 설계실에서 설계를 자주 바꾸므로 오래된 것부터 버린다(복제본이 지오메트리를 쓰고 있을 수 있어 dispose는 하지 않음)
    if (cache.size > 48) cache.delete(cache.keys().next().value)
  }
  const template = cache.get(key)
  const clone = template.clone(true)
  clone.userData = { ...template.userData }
  if (relink) relink(clone, template)
  return clone
}

/** 같은 위치의 자식 경로로 복제본 속 객체를 찾는다. */
export function counterpart(clone, template, obj) {
  if (!obj) return null
  const path = []
  for (let o = obj; o && o !== template; o = o.parent) path.unshift(o.parent.children.indexOf(o))
  let cur = clone
  for (const i of path) cur = cur?.children[i]
  return cur ?? null
}

/** 지도 바꿀 때 지형·표식의 지오메트리·재질·텍스처를 풀어 메모리 누수를 막는다(공유 캐시는 건드리지 않음). */
export function disposeTree(root, shared = new Set()) {
  root.traverse((n) => {
    if (n.geometry && !shared.has(n.geometry)) n.geometry.dispose()
    const mats = Array.isArray(n.material) ? n.material : n.material ? [n.material] : []
    for (const m of mats) {
      if (shared.has(m)) continue
      for (const v of Object.values(m)) if (v && v.isTexture && !shared.has(v)) v.dispose()
      m.dispose()
    }
  })
}
