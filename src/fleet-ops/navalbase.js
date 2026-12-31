// 가상 '청해 해군기지': 안벽(부두)·잔교·방파제·등대·창고·크레인·연료 탱크.
// 실제 기지의 배치·시설과 무관한 게임용 일반 항만 모습이다.
// 등대 색은 우리나라가 쓰는 국제항로표지 B지역 기준(바다에서 들어올 때 오른쪽 빨강·왼쪽 초록)을 따른다.
import * as THREE from 'three'
import { cellCenter } from './hex.js'

const mat = (color, rough = 0.85, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })

function box(w, h, d, m, x, y, z) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  b.position.set(x, y, z)
  b.castShadow = true
  b.receiveShadow = true
  return b
}

function lighthouse(color, M) {
  const g = new THREE.Group()
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.1, 6, 14), mat(color, 0.6))
  tower.position.y = 3
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.95, 1.1, 14), M.white)
  band.position.y = 3.4
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 10), new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffe38a', emissiveIntensity: 1.4 }))
  lamp.position.y = 6.5
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.9, 10), mat('#2c3338', 0.5))
  cap.position.y = 7.4
  g.add(tower, band, lamp, cap)
  g.traverse((o) => { if (o.isMesh) o.castShadow = true })
  return g
}

function crane(M) {
  const g = new THREE.Group()
  for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) g.add(box(0.35, 7, 0.35, M.crane, x, 3.5, z))
  g.add(box(3, 0.6, 3, M.crane, 0, 7.2, 0))
  const boom = box(12, 0.5, 0.7, M.crane, 4.5, 8, 0)
  g.add(boom, box(1.8, 1.4, 1.8, M.cab, 0, 8.2, 0))
  const hook = box(0.12, 3, 0.12, M.dark, 9.5, 6.3, 0)
  g.add(hook)
  return g
}

/** 해군기지 3D. 지도 칸 좌표(HARBOR)로 위치를 잡는다. */
export function buildNavalBase(harbor, HEX) {
  const g = new THREE.Group()
  g.name = 'naval-base'
  const M = {
    concrete: mat('#b9b6ad', 0.95),
    deck: mat('#8d8b85', 0.95),
    rock: mat('#7c7a74', 1),
    white: mat('#f2f2ee', 0.7),
    roof: mat('#4c6f8c', 0.7),
    wall: mat('#d9d5ca', 0.9),
    hq: mat('#e8e4d8', 0.8),
    crane: mat('#e2a33a', 0.6, 0.3),
    cab: mat('#3c4a55', 0.6),
    dark: mat('#2b3035', 0.7),
    tank: mat('#e9e9e4', 0.5, 0.3),
    yellow: mat('#f2c84b', 0.8),
  }
  const at = (k) => {
    const [c, r] = typeof k === 'string' ? k.split(',').map(Number) : [k.c, k.r]
    return cellCenter({ c, r }, HEX)
  }
  // 안벽: 세로로 이어진 부두 칸을 한 덩어리 콘크리트로
  const quay = harbor.quay.map(at)
  const zs = quay.map((p) => p.z)
  const edgeX = Math.max(...quay.map((p) => p.x)) + 1
  const z0 = Math.min(...zs) - HEX * 0.75
  const z1 = Math.max(...zs) + HEX * 0.75
  const qw = edgeX + HEX * 1.3
  const qx = edgeX - qw / 2
  const deck = box(qw, 3.6, z1 - z0, M.concrete, qx, -0.4, (z0 + z1) / 2)
  g.add(deck)
  const top = 1.4
  // 안벽 가장자리 노란 선과 계선주
  g.add(box(0.25, 0.06, z1 - z0, M.yellow, edgeX - 0.6, top + 0.03, (z0 + z1) / 2))
  for (let z = z0 + 3; z < z1; z += 6) g.add(box(0.6, 0.7, 0.6, M.dark, edgeX - 0.3, top + 0.35, z))

  // 잔교: 정박지 줄 사이로 동쪽으로 뻗은 좁은 부두
  const rows = [...new Set(harbor.berths.map((b) => b.r))].sort((a, b) => a - b)
  const rz = rows.map((r) => cellCenter({ c: 0, r }, HEX).z)
  const pierZ = [rz[0] - HEX * 0.75, ...rz.slice(1).map((z, i) => (z + rz[i]) / 2), rz[rz.length - 1] + HEX * 0.75]
  const far = Math.max(...harbor.berths.map((b) => at(b).x)) - HEX * 0.2
  const pierLen = far - edgeX
  for (const z of pierZ) {
    g.add(box(pierLen, 1.2, 2.2, M.deck, edgeX + pierLen / 2, 0.6, z))
    for (let x = edgeX + 2; x < edgeX + pierLen; x += 4) g.add(box(0.5, 0.6, 0.5, M.dark, x, 1.5, z + 0.9), box(0.5, 0.6, 0.5, M.dark, x, 1.5, z - 0.9))
  }

  // 방파제: 칸 중심을 잇는 돌 둑
  const arm = (cells) => {
    for (let i = 0; i < cells.length - 1; i += 1) {
      const a = at(cells[i])
      const b = at(cells[i + 1])
      const len = Math.hypot(b.x - a.x, b.z - a.z)
      const m = box(len + 3, 2.4, 3.4, M.rock, (a.x + b.x) / 2, 0.2, (a.z + b.z) / 2)
      m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
      g.add(m)
      const cap = box(len + 2, 0.3, 2.2, M.concrete, (a.x + b.x) / 2, 1.5, (a.z + b.z) / 2)
      cap.rotation.y = m.rotation.y
      g.add(cap)
    }
  }
  const { north, south } = harbor
  arm([harbor.quay[0], ...north])
  arm([harbor.quay[harbor.quay.length - 1], ...south])
  // 방파제 끝 등대(들어올 때 오른쪽=북쪽 빨강, 왼쪽=남쪽 초록)
  const ne = at(north[north.length - 1])
  const se = at(south[south.length - 1])
  const red = lighthouse('#d23a2c', M)
  red.position.set(ne.x, 1.4, ne.z + 2)
  const green = lighthouse('#2f9a54', M)
  green.position.set(se.x, 1.4, se.z - 2)
  g.add(red, green)

  // 안벽 위 시설: 사령부·창고 2동·크레인 2기·연료 탱크·깃대
  const cx = qx - HEX * 0.45
  const mid = (z0 + z1) / 2
  const hq = new THREE.Group()
  hq.add(box(7, 5, 9, M.hq, 0, 2.5, 0), box(7.6, 0.5, 9.6, M.roof, 0, 5.2, 0), box(3, 2.5, 3, M.hq, 0, 6.6, 0))
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5, 6), M.white)
  mast.position.set(0, 10, 0)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), M.white)
  dome.position.set(0, 8.4, 0)
  hq.add(mast, dome)
  hq.position.set(cx, top, mid)
  g.add(hq)
  for (const dz of [-HEX * 1.6, HEX * 1.6]) {
    const shed = new THREE.Group()
    shed.add(box(8, 4, 12, M.wall, 0, 2, 0))
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 12, 16, 1, false, -Math.PI / 2.9, Math.PI / 1.45), M.roof)
    roof.rotation.x = Math.PI / 2
    roof.scale.set(0.72, 1, 0.35)
    roof.position.y = 3.2
    shed.add(roof)
    shed.position.set(cx - 1, top, mid + dz)
    g.add(shed)
  }
  for (const dz of [-HEX * 2.9, HEX * 0.9]) {
    const c = crane(M)
    c.position.set(edgeX - 3.2, top, mid + dz)
    g.add(c)
  }
  for (const [dx, dz] of [[-2, HEX * 3], [2.8, HEX * 3.25]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.4, 18), M.tank)
    t.position.set(cx + dx, top + 1.7, mid + dz)
    t.castShadow = true
    g.add(t)
  }
  // 깃발(펄럭임은 world가 userData.flag로)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 9, 6), M.white)
  pole.position.set(edgeX - 2, top + 4.5, mid - HEX * 0.5)
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8, 8, 1), new THREE.MeshStandardMaterial({ color: '#2a6fb0', side: THREE.DoubleSide, roughness: 0.8 }))
  flag.geometry.translate(1.5, 0, 0)
  flag.position.set(edgeX - 2, top + 8, mid - HEX * 0.5)
  g.add(pole, flag)
  g.userData.flag = flag
  g.userData.top = top
  return g
}

/** 깃발 펄럭임 */
export function waveFlag(flag, time) {
  const p = flag.geometry.attributes.position
  for (let i = 0; i < p.count; i += 1) {
    const x = Math.abs(p.getX(i))
    p.setZ(i, Math.sin(time * 5 + x * 1.6) * 0.25 * Math.min(1, x / 3))
  }
  p.needsUpdate = true
}
