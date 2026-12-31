// 섬 지형: 육지 칸들의 거리장으로 하나의 높이 지형을 만든다(붙은 칸은 한 섬으로 이어짐).
// 해안선은 잡음으로 흔들고, 높이·경사에 따라 젖은 모래·모래·풀·숲·바위·절벽 색을 칠한다.
// 나무와 바위는 인스턴싱(드로우콜 몇 개)으로 올린다. 바다 밑 지형은 다루지 않는다(다른 작업 담당).
import * as THREE from 'three'
import { cellCenter } from './hex.js'

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

function vnoise(x, y) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash2(xi, yi)
  const b = hash2(xi + 1, yi)
  const c = hash2(xi, yi + 1)
  const d = hash2(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function fbm(x, y, oct = 4) {
  let s = 0
  let amp = 0.5
  let f = 1
  for (let i = 0; i < oct; i += 1) {
    s += vnoise(x * f, y * f) * amp
    f *= 2.03
    amp *= 0.5
  }
  return s
}

const COL = {
  wet: new THREE.Color('#a89a72'),
  sand: new THREE.Color('#e2cf98'),
  grass: new THREE.Color('#6f9a4f'),
  grass2: new THREE.Color('#87a85a'),
  forest: new THREE.Color('#3f6a3a'),
  rock: new THREE.Color('#8b867a'),
  cliff: new THREE.Color('#6c665c'),
  peak: new THREE.Color('#b4ad9c'),
}

/**
 * @param mission 작전(land: ['c,r', ...])
 * @param HEX 칸 크기
 * @param quality 'high' | 'low' (모바일은 해상도·나무 수를 줄임)
 */
export function buildTerrain(mission, HEX, quality = 'high') {
  const group = new THREE.Group()
  const cells = mission.land.map((k) => {
    const [c, r] = k.split(',').map(Number)
    const { x, z } = cellCenter({ c, r }, HEX)
    return { c, r, x, z, peak: 3.6 + hash2(c, r) * 3.5 }
  })
  if (!cells.length) return group
  // 칸마다 붙은 육지 수가 많을수록 더 높게(큰 섬의 중심 산)
  for (const a of cells) a.peak += cells.filter((b) => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < HEX * 1.9).length * 1.6

  const reach = HEX * 1.25
  const heightAt = (x, z) => {
    let best = 0
    let peak = 0
    for (const p of cells) {
      const d = Math.hypot(x - p.x, z - p.z)
      if (d > reach * 1.6) continue
      const e = Math.max(0, 1 - d / reach)
      const s = e * e * (3 - 2 * e)
      if (s > best) best = s
      peak = Math.max(peak, p.peak * s)
    }
    // 해안선 흔들기 + 산등성이
    const n = fbm(x * 0.07, z * 0.07)
    const ridge = 1 - Math.abs(fbm(x * 0.05 + 7, z * 0.05 - 3) * 2 - 1)
    if (best <= 0) return -4
    const e = best + (n - 0.5) * 0.3 * Math.min(1, best * 4)
    if (e <= 0.02) return -4
    // 둥근 언덕: 해안은 완만한 모래톱, 안쪽은 부드러운 구릉
    const t = Math.min(1, e / 0.75)
    const shape = t * t * (3 - 2 * t)
    return shape * peak * (0.8 + 0.35 * ridge) + (n - 0.5) * 0.9 * shape - 0.6
  }

  // 지형 격자 범위: 육지 칸 둘레만
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const p of cells) {
    minX = Math.min(minX, p.x - reach * 1.3)
    maxX = Math.max(maxX, p.x + reach * 1.3)
    minZ = Math.min(minZ, p.z - reach * 1.3)
    maxZ = Math.max(maxZ, p.z + reach * 1.3)
  }
  const step = quality === 'low' ? 2.2 : 1.4
  const nx = Math.ceil((maxX - minX) / step) + 1
  const nz = Math.ceil((maxZ - minZ) / step) + 1
  const H = new Float32Array(nx * nz)
  for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) H[j * nx + i] = heightAt(minX + i * step, minZ + j * step)

  // 물 위(또는 물가)에 닿는 사각형만 삼각형으로 만든다
  const pos = []
  const col = []
  const vmap = new Int32Array(nx * nz).fill(-1)
  const idx = []
  const c = new THREE.Color()
  const vert = (i, j) => {
    const k = j * nx + i
    if (vmap[k] >= 0) return vmap[k]
    const h = H[k]
    const x = minX + i * step
    const z = minZ + j * step
    const hx = H[j * nx + Math.min(nx - 1, i + 1)] - H[j * nx + Math.max(0, i - 1)]
    const hz = H[Math.min(nz - 1, j + 1) * nx + i] - H[Math.max(0, j - 1) * nx + i]
    const slope = Math.hypot(hx, hz) / (2 * step)
    const n = fbm(x * 0.21, z * 0.21, 3)
    if (h < 0.12) c.copy(COL.wet)
    else if (h < 0.75 + n * 0.5) c.copy(COL.sand)
    else if (slope > 1.25) c.copy(COL.cliff).lerp(COL.rock, n)
    else if (h > 11 + n * 3) c.copy(COL.peak).lerp(COL.rock, n * 0.6)
    else if (h > 2.2 + n * 1.5) c.copy(COL.forest).lerp(COL.grass, n * 0.35)
    else c.copy(COL.grass).lerp(COL.grass2, n)
    // 경사가 있으면 바위 섞기, 아주 미세한 밝기 변화
    if (slope > 0.85 && h > 0.8) c.lerp(COL.rock, Math.min(0.55, (slope - 0.85) * 1.2))
    c.multiplyScalar(0.92 + hash2(i, j) * 0.12)
    pos.push(x, Math.max(h, -3.5), z)
    col.push(c.r, c.g, c.b)
    vmap[k] = pos.length / 3 - 1
    return vmap[k]
  }
  for (let j = 0; j < nz - 1; j += 1) {
    for (let i = 0; i < nx - 1; i += 1) {
      const a = H[j * nx + i]
      const b = H[j * nx + i + 1]
      const d = H[(j + 1) * nx + i]
      const e = H[(j + 1) * nx + i + 1]
      if (Math.max(a, b, d, e) < -0.4) continue
      const v0 = vert(i, j)
      const v1 = vert(i + 1, j)
      const v2 = vert(i, j + 1)
      const v3 = vert(i + 1, j + 1)
      idx.push(v0, v2, v1, v1, v2, v3)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }))
  land.castShadow = quality !== 'low'
  land.receiveShadow = true
  land.name = 'terrain'
  group.add(land)

  // 나무(침엽수 두 층 원뿔)와 바위를 인스턴싱
  const spots = []
  const rocks = []
  for (let j = 1; j < nz - 1; j += 1) {
    for (let i = 1; i < nx - 1; i += 1) {
      const h = H[j * nx + i]
      const x = minX + i * step + (hash2(i, j) - 0.5) * step
      const z = minZ + j * step + (hash2(j, i) - 0.5) * step
      const hx = H[j * nx + i + 1] - H[j * nx + i - 1]
      const hz = H[(j + 1) * nx + i] - H[(j - 1) * nx + i]
      const slope = Math.hypot(hx, hz) / (2 * step)
      const n = fbm(x * 0.21, z * 0.21, 3)
      if (h > 1.8 + n * 1.5 && h < 11 && slope < 1.1 && hash2(i * 3, j * 7) < 0.7) spots.push([x, heightAt(x, z), z, 0.45 + hash2(i, j * 5) * 0.4])
      else if (h > -0.3 && h < 0.5 && hash2(i * 11, j) < 0.05) rocks.push([x, h, z, 0.6 + hash2(j, i * 3) * 1.4])
    }
  }
  const maxTrees = quality === 'low' ? 160 : 520
  const trees = spots.length > maxTrees ? spots.filter((_, k) => k % Math.ceil(spots.length / maxTrees) === 0) : spots
  if (trees.length) {
    const cone = new THREE.ConeGeometry(1.25, 3.4, 6)
    cone.translate(0, 2.3, 0)
    const cone2 = new THREE.ConeGeometry(0.95, 2.6, 6)
    cone2.translate(0, 3.9, 0)
    const trunk = new THREE.CylinderGeometry(0.18, 0.24, 1.2, 5)
    trunk.translate(0, 0.6, 0)
    const leafGeo = mergeSimple([cone, cone2])
    const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }), trees.length)
    const trunks = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: '#5b4632', roughness: 1 }), trees.length)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    const tint = new THREE.Color()
    trees.forEach(([x, y, z, k], n) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash2(x, z) * Math.PI)
      s.set(k, k * (0.9 + hash2(z, x) * 0.4), k)
      p.set(x, y - 0.2, z)
      m.compose(p, q, s)
      leaves.setMatrixAt(n, m)
      trunks.setMatrixAt(n, m)
      tint.set('#2f5a34').lerp(new THREE.Color('#4f7d3e'), hash2(x * 2, z))
      leaves.setColorAt(n, tint)
    })
    leaves.castShadow = quality !== 'low'
    group.add(leaves, trunks)
  }
  if (rocks.length) {
    const rockGeo = new THREE.DodecahedronGeometry(1, 0)
    const inst = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: '#8a8578', roughness: 1, flatShading: true }), rocks.length)
    const m = new THREE.Matrix4()
    rocks.forEach(([x, y, z, k], n) => {
      m.compose(new THREE.Vector3(x, y - 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(hash2(x, 1), hash2(z, 2) * 3, 0)), new THREE.Vector3(k, k * 0.7, k))
      inst.setMatrixAt(n, m)
    })
    group.add(inst)
  }
  // 가장 큰 섬 꼭대기 근처 해안에 등대 하나(지형 읽기 쉽게 하는 소품)
  const biggest = cells.reduce((a, b) => (b.peak > a.peak ? b : a))
  const lh = lighthouse()
  const ang = hash2(biggest.c, biggest.r) * Math.PI * 2
  let lx = biggest.x
  let lz = biggest.z
  for (let d = 0; d < reach * 1.4; d += 0.5) {
    const tx = biggest.x + Math.cos(ang) * d
    const tz = biggest.z + Math.sin(ang) * d
    if (heightAt(tx, tz) < 1.2) break
    lx = tx
    lz = tz
  }
  lh.position.set(lx, heightAt(lx, lz) - 0.2, lz)
  group.add(lh)
  group.userData.heightAt = heightAt
  return group
}

function mergeSimple(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g))
  const total = parts.reduce((n, g) => n + g.attributes.position.count, 0)
  const pos = new Float32Array(total * 3)
  let o = 0
  for (const g of parts) {
    pos.set(g.attributes.position.array, o)
    o += g.attributes.position.array.length
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.computeVertexNormals()
  return out
}

function lighthouse() {
  const g = new THREE.Group()
  const white = new THREE.MeshStandardMaterial({ color: '#f1f1ec', roughness: 0.6 })
  const red = new THREE.MeshStandardMaterial({ color: '#c2453a', roughness: 0.6 })
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 7, 12), white)
  tower.position.y = 3.5
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.12, 1.2, 12), red)
  band.position.y = 4.2
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1, 10), new THREE.MeshBasicMaterial({ color: '#fff3b0' }))
  lamp.position.y = 7.5
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.1, 12), red)
  cap.position.y = 8.55
  g.add(tower, band, lamp, cap)
  g.traverse((n) => { n.castShadow = true })
  return g
}
