// 바다 아래: 모래 해저·섬의 바위 기둥·해초·떠다니는 입자, 그리고 가라앉은 함정 잔해.
// 수중 시점(카메라가 수면 아래)일 때만 보이게 해서 위에서 볼 때 성능에 영향이 없게 한다.
// 해저 깊이는 화면 연출용으로 줄인 값이다(실제 수심과 무관).
import * as THREE from 'three'
import { cellCenter } from './hex.js'

export const SEABED_Y = -42

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

function sandTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#b9a77c'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2600; i += 1) {
    const x = hash(i, 1) * 256
    const y = hash(i, 2) * 256
    const v = 150 + hash(i, 3) * 70
    g.fillStyle = `rgba(${v},${v * 0.9},${v * 0.66},${0.25 + hash(i, 4) * 0.35})`
    g.fillRect(x, y, 2, 2)
  }
  // 모래 물결 무늬
  g.strokeStyle = 'rgba(120,100,70,.18)'
  g.lineWidth = 3
  for (let y = 8; y < 256; y += 16) {
    g.beginPath()
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 4)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(40, 40)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** 해저 묶음(처음에는 숨김). */
export function buildSeabed(mission, HEX, quality = 'high') {
  const g = new THREE.Group()
  g.name = 'seabed'
  g.visible = false
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1, color: '#d9cfae' }))
  floor.position.y = SEABED_Y
  floor.receiveShadow = true
  g.add(floor)
  // 섬·안벽 아래 바위 기둥(위에서 보면 섬이 떠 있지 않게)
  const rock = new THREE.MeshStandardMaterial({ color: '#5f6a5c', roughness: 1, flatShading: true })
  const geo = new THREE.CylinderGeometry(HEX * 0.8, HEX * 1.15, -SEABED_Y, 7, 3)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i)
    if (Math.abs(y) < -SEABED_Y / 2 - 0.1) pos.setX(i, pos.getX(i) * (0.85 + hash(i, 9) * 0.3)), pos.setZ(i, pos.getZ(i) * (0.85 + hash(i, 7) * 0.3))
  }
  geo.computeVertexNormals()
  const rocks = new THREE.InstancedMesh(geo, rock, mission.land.length)
  const m = new THREE.Matrix4()
  mission.land.forEach((k, i) => {
    const [c, r] = k.split(',').map(Number)
    const { x, z } = cellCenter({ c, r }, HEX)
    m.makeRotationY(hash(c, r) * Math.PI)
    m.setPosition(x, SEABED_Y / 2 - 1.5, z)
    rocks.setMatrixAt(i, m)
  })
  g.add(rocks)
  // 해초: 가늘고 긴 초록 잎을 바위 둘레에
  const n = quality === 'low' ? 160 : 420
  const leaf = new THREE.ConeGeometry(0.35, 7, 4, 3)
  leaf.translate(0, 3.5, 0)
  const weed = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: '#3f7f4a', roughness: 0.8 }), n)
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3()
  const p = new THREE.Vector3()
  for (let i = 0; i < n; i += 1) {
    const k = mission.land[i % mission.land.length].split(',').map(Number)
    const { x, z } = cellCenter({ c: k[0], r: k[1] }, HEX)
    const a = hash(i, 5) * Math.PI * 2
    const d = HEX * (1.6 + hash(i, 6) * 1.6)
    p.set(x + Math.cos(a) * d, SEABED_Y, z + Math.sin(a) * d)
    q.setFromEuler(new THREE.Euler((hash(i, 8) - 0.5) * 0.4, 0, (hash(i, 9) - 0.5) * 0.4))
    s.set(1, 0.6 + hash(i, 10) * 0.9, 1)
    m.compose(p, q, s)
    weed.setMatrixAt(i, m)
  }
  g.add(weed)
  g.userData.weed = weed
  // 떠다니는 입자(마린 스노)
  const cnt = quality === 'low' ? 300 : 900
  const pts = new Float32Array(cnt * 3)
  for (let i = 0; i < cnt; i += 1) {
    pts[i * 3] = (hash(i, 11) - 0.3) * 500
    pts[i * 3 + 1] = SEABED_Y + hash(i, 12) * -SEABED_Y
    pts[i * 3 + 2] = (hash(i, 13) - 0.2) * 360
  }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.BufferAttribute(pts, 3))
  const snow = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#cfeefa', size: 0.35, transparent: true, opacity: 0.6, depthWrite: false }))
  g.add(snow)
  g.userData.snow = snow
  return g
}

/** 가라앉은 함정 잔해: 모델을 복제해 어둡게 물들이고 해저에 눕힌다. 어뢰 격침이면 두 동강. */
export function makeWreck(holder, model, cause, length = 12) {
  const g = new THREE.Group()
  const tint = (src, planes) => {
    const c = src.clone(true)
    c.traverse((o) => {
      if (!o.isMesh) return
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      const out = mats.map((mm) => {
        const nm = mm.clone()
        if (nm.color) nm.color.multiplyScalar(0.5).lerp(new THREE.Color('#4a5a4a'), 0.35)
        if (nm.emissive) nm.emissive.set('#000000')
        nm.transparent = false
        nm.opacity = 1
        if (planes) {
          nm.clippingPlanes = planes
          nm.side = THREE.DoubleSide
        }
        return nm
      })
      o.material = Array.isArray(o.material) ? out : out[0]
      o.castShadow = false
    })
    c.visible = true
    c.position.set(0, 0, 0)
    c.rotation.set(0, 0, 0)
    return c
  }
  const yaw = holder.rotation.y
  const base = new THREE.Vector3(holder.position.x, SEABED_Y + 0.6, holder.position.z)
  if (cause === 'torpedo' || cause === 'asw') {
    // 두 동강: 앞·뒤 반쪽이 각각 기울어 놓임(월드 좌표 절단면)
    const fwd = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    const gap = length * 0.12
    for (const sign of [1, -1]) {
      const piece = new THREE.Group()
      const at = base.clone().addScaledVector(fwd, sign * gap)
      piece.position.copy(at)
      piece.rotation.set(0, yaw, 0)
      piece.rotateZ(sign * 0.22)
      piece.rotateX(sign * 0.35)
      const plane = new THREE.Plane()
      piece.updateMatrixWorld(true)
      const normal = new THREE.Vector3(sign, 0, 0).transformDirection(piece.matrixWorld)
      plane.setFromNormalAndCoplanarPoint(normal, at)
      const half = tint(model, [plane])
      half.scale.copy(model.scale)
      half.position.y = -model.scale.y * 0.4
      piece.add(half)
      g.add(piece)
    }
  } else {
    // 미사일 격침: 옆으로 기울어 선미부터 박힌 채 놓임
    const piece = tint(model)
    piece.scale.copy(model.scale)
    g.position.copy(base)
    g.rotation.set(0, yaw, 0)
    g.rotateX(0.55)
    g.rotateZ(-0.12)
    g.add(piece)
  }
  g.userData.wreck = true
  return g
}
