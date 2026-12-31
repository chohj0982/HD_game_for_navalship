// 어뢰 발사 연출: 잠수함은 함수 발사관에서 압축 공기와 함께 밀려 나가고,
// 수상함은 갑판 옆 발사관에서 바다로 던져진 뒤 물속을 달린다.
// 어뢰 모양은 일반적인 중어뢰·경어뢰의 공통 형태(둥근 머리·원통 동체·십자 꼬리·프로펠러)를 단순화했고,
// 크기는 화면에서 보이도록 키웠다. 실제 무기의 성능·치수와 무관하다.
import * as THREE from 'three'

const X = new THREE.Vector3(1, 0, 0)
let parts = null
function torpedoParts() {
  if (parts) return parts
  const L = 3.4
  const R = 0.2
  const pts = [[0.001, 0], [R * 0.55, 0.05], [R * 0.9, 0.22], [R, 0.45], [R, L - 0.7], [R * 0.82, L - 0.3], [R * 0.45, L - 0.05], [0.001, L]]
  const body = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 16)
  body.rotateZ(Math.PI / 2) // y=0(둥근 머리) → x=0, y=L(꼬리) → x=-L
  body.translate(L * 0.5, 0, 0) // 머리가 +x
  const fin = new THREE.BoxGeometry(0.42, 0.03, 0.34)
  const prop = new THREE.BoxGeometry(0.04, 0.5, 0.08)
  parts = {
    L,
    body,
    fin,
    prop,
    hull: new THREE.MeshStandardMaterial({ color: '#2d3a40', roughness: 0.45, metalness: 0.4 }),
    nose: new THREE.MeshStandardMaterial({ color: '#c79a2c', roughness: 0.5, metalness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: '#1b2226', roughness: 0.6, metalness: 0.5 }),
  }
  return parts
}

/** 어뢰 3D 모델(+x가 머리). userData.prop을 돌린다. */
export function buildTorpedo(light = false) {
  const P = torpedoParts()
  const g = new THREE.Group()
  g.add(new THREE.Mesh(P.body, light ? P.nose : P.hull))
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.5, 16, 1, true).rotateZ(Math.PI / 2), light ? P.hull : P.nose)
  band.position.x = P.L * 0.5 - 0.6
  g.add(band)
  for (let i = 0; i < 4; i += 1) {
    const f = new THREE.Mesh(P.fin, P.dark)
    const a = (i * Math.PI) / 2
    f.position.set(-P.L * 0.5 + 0.35, Math.cos(a) * 0.22, Math.sin(a) * 0.22)
    f.rotation.x = a
    g.add(f)
  }
  const prop = new THREE.Group()
  for (let i = 0; i < 3; i += 1) {
    const b = new THREE.Mesh(P.prop, P.dark)
    b.rotation.x = (i * Math.PI) / 3
    prop.add(b)
  }
  prop.position.x = -P.L * 0.5 - 0.05
  g.add(prop)
  g.userData.prop = prop
  g.traverse((o) => { o.frustumCulled = false })
  return g
}

/**
 * 어뢰 한 발. from: 발사 위치(월드), dir: 발사 방향(수평), to: 표적.
 * mode 'sub' = 물속 발사관(기포 분출) / 'ship' = 갑판 발사관(포물선으로 바다에 떨어짐).
 */
export function launchTorpedo(w, { from, dir, to, mode = 'sub', light = false }) {
  const t = buildTorpedo(light)
  w.fxGroup.add(t)
  const runY = -1.4
  const wake = w.particles(420, '#f4fbff', 8, 2.4) // 수면 위 흰 항적
  const bubbles = w.particles(160, '#dff6ff', 1.2, 1.4, true) // 물속 기포
  const flat = dir.clone().setY(0).normalize()
  const water = mode === 'sub' ? from.clone() : from.clone().addScaledVector(flat, 4.5).setY(-0.2)
  const runFrom = water.clone().setY(runY)
  const runTo = to.clone().setY(runY)
  // 잠수함: 발사관 앞에서 출발해 살짝 휘며 표적으로, 수상함: 떨어진 자리에서 표적으로
  const mid = runFrom.clone().lerp(runTo, 0.35).addScaledVector(flat, runFrom.distanceTo(runTo) * 0.12)
  const run = new THREE.QuadraticBezierCurve3(runFrom, mid, runTo)
  const runLen = 0.9 + runFrom.distanceTo(runTo) / 95
  const drop = mode === 'ship' ? 0.45 : 0
  // 발사 순간
  if (mode === 'sub') {
    // 압축 공기 덩어리가 수면으로 솟아 흰 거품이 끓어오름
    const boil = w.particles(60, '#f4fbff', 3.2, 1.6, false, -6)
    w.flash(from.clone().setY(0.4), '#e8fbff', 6)
    setTimeout(() => boil.emitColumn(from.clone().setY(0.2), 26, 3.5), 150)
    bubbles.emit(from, 30, 1.2)
  } else {
    w.flash(from, '#d8e6ee', 2.5)
  }
  const tan = new THREE.Vector3()
  const prev = new THREE.Vector3()
  let time = 0
  let splashed = mode === 'sub'
  return new Promise((resolve) => {
    w.effects.push({
      update: (dt) => {
        time += dt
        if (time < drop) {
          // 갑판 발사관에서 비스듬히 튀어나와 바다로 떨어짐
          const k = time / drop
          const p = from.clone().lerp(water, k)
          p.y = from.y + (water.y - from.y) * k * k + Math.sin(k * Math.PI) * 1.2
          t.position.copy(p)
          tan.copy(water).sub(from).normalize()
          t.quaternion.setFromUnitVectors(X, tan.setY(tan.y - k * 0.6).normalize())
          return false
        }
        if (!splashed) {
          splashed = true
          w.flash(water.clone().setY(0.6), '#ffffff', 4)
          const sp = w.particles(40, '#eef8ff', 1.8, 0.8, false, -14)
          sp.emit(water.clone().setY(0.4), 26, 2.2)
        }
        const k = Math.min(1, (time - drop) / runLen)
        // 처음 순간 가속
        const u = k < 0.1 ? (k * k) / 0.2 : (k - 0.05) / 0.95
        const p = run.getPoint(Math.min(1, u))
        run.getTangent(Math.min(0.999, u), tan)
        t.position.copy(p)
        t.quaternion.setFromUnitVectors(X, tan.normalize())
        t.userData.prop.rotation.x += dt * 40
        // 물속 기포 꼬리와 수면 항적
        const tail = p.clone().addScaledVector(tan, -1.8)
        bubbles.emit(tail, 2, 0.3)
        if (prev.lengthSq() === 0 || prev.distanceTo(p) > 0.5) {
          wake.emit(p.clone().setY(0.3), 3, 0.5)
          prev.copy(p)
        }
        if (k >= 1) {
          w.fxGroup.remove(t)
          resolve(to)
          return true
        }
        return false
      },
    })
  })
}
