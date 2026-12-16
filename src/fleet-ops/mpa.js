// 궁극기 '대잠초계기' 3D 모델과 출동 연출.
// 특정 기종을 본뜨지 않은 가상 쌍발 제트 해상초계기: 둥근 동체, 아래로 처진 앞 레이돔, 후퇴익,
// 날개 밑 엔진 2기, 꼬리 자기탐지(MAD) 막대, 동체 밑 무장창. 회색 바탕에 파란 띠(우리 편 표시).
import * as THREE from 'three'
import { plume, shockRing } from './wreck.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.25, ...extra })
}

/** 길이 약 38(모델 단위), +x가 기수. */
export function buildPatrolPlane() {
  const g = new THREE.Group()
  const skin = mat('#aeb6bd')
  const dark = mat('#2a3036', { roughness: 0.4 })
  const stripe = mat('#2f6fae')
  const glass = new THREE.MeshStandardMaterial({ color: '#0e1a24', roughness: 0.1, metalness: 0.6 })
  // 동체: 반지름 프로파일을 x축으로 돌린다
  const prof = [[0.05, -19], [0.9, -17.5], [1.6, -14], [2.05, -9], [2.1, 6], [1.95, 11], [1.6, 14.5], [1.0, 17], [0.35, 18.6], [0.02, 19]]
  const body = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28)
  body.rotateZ(-Math.PI / 2)
  const fus = new THREE.Mesh(body, skin)
  fus.scale.set(1, 1.08, 1)
  g.add(fus)
  // 앞 레이돔(짙은 회색)과 조종석 창
  const radome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark)
  radome.rotation.z = -Math.PI / 2
  radome.position.set(18.2, -0.15, 0)
  radome.scale.set(0.9, 1, 1)
  g.add(radome)
  for (const z of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.05), glass)
    w.position.set(15.6, 0.9, z * 0.95)
    w.rotation.set(0, z * 0.5, z * -0.25)
    g.add(w)
  }
  // 옆 띠
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.13, 2.13, 26, 28, 1, true, Math.PI * 0.42, Math.PI * 0.16), stripe)
  band.rotation.z = Math.PI / 2
  band.position.x = -1
  g.add(band)
  const band2 = band.clone()
  band2.rotation.x = Math.PI
  g.add(band2)
  // 주날개: 후퇴익(얇은 상자를 비스듬히 잘라 만든 평면형)
  const wingShape = new THREE.Shape()
  wingShape.moveTo(0, 0)
  wingShape.lineTo(-6.5, 17)
  wingShape.lineTo(-9.2, 17)
  wingShape.lineTo(-7.2, 0)
  wingShape.closePath()
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.45, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 1 })
  wingGeo.rotateX(-Math.PI / 2)
  for (const s of [1, -1]) {
    const wing = new THREE.Mesh(wingGeo, skin)
    wing.position.set(3.5, -0.9, 0)
    wing.scale.set(1, 1, s)
    wing.rotation.x = s * 0.06 // 상반각
    g.add(wing)
    // 엔진 나셀
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.7, 5.2, 18), mat('#9aa2a9'))
    nac.rotation.z = Math.PI / 2
    nac.position.set(1.8, -1.9, s * 5.6)
    g.add(nac)
    const intake = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.14, 8, 18), dark)
    intake.rotation.y = Math.PI / 2
    intake.position.set(4.4, -1.9, s * 5.6)
    g.add(intake)
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.25), skin)
    pylon.position.set(1.6, -1.3, s * 5.6)
    g.add(pylon)
    // 날개 끝 등
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? '#3cff7a' : '#ff3b3b' }))
    tip.position.set(-5.2, -0.4, s * 17.1)
    g.add(tip)
  }
  // 꼬리: 수직핀·수평안정판
  const finShape = new THREE.Shape()
  finShape.moveTo(0, 0)
  finShape.lineTo(-4.5, 7)
  finShape.lineTo(-6.6, 7)
  finShape.lineTo(-6, 0)
  finShape.closePath()
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.35, bevelEnabled: false }), skin)
  fin.position.set(-12.2, 1.4, -0.17)
  g.add(fin)
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.4), stripe)
  finStripe.position.set(-16.4, 6.2, 0)
  g.add(finStripe)
  const tailShape = new THREE.Shape()
  tailShape.moveTo(0, 0)
  tailShape.lineTo(-3, 6.4)
  tailShape.lineTo(-4.6, 6.4)
  tailShape.lineTo(-4.2, 0)
  tailShape.closePath()
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.25, bevelEnabled: false })
  tailGeo.rotateX(-Math.PI / 2)
  for (const s of [1, -1]) {
    const t = new THREE.Mesh(tailGeo, skin)
    t.position.set(-13.4, 0.9, 0)
    t.scale.set(1, 1, s)
    g.add(t)
  }
  // 꼬리 MAD 막대
  const mad = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 3.6, 10), dark)
  mad.rotation.z = Math.PI / 2
  mad.position.set(-20.6, 0.4, 0)
  g.add(mad)
  // 동체 밑 무장창 문(열림 연출용)
  const bay = new THREE.Group()
  for (const s of [1, -1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(5, 0.08, 0.9), mat('#8d959c'))
    door.position.set(0, 0, s * 0.45)
    door.userData.side = s
    bay.add(door)
  }
  bay.position.set(-1, -2.15, 0)
  bay.name = 'bay'
  g.add(bay)
  // 동체 밑 안테나·소노부이 발사구 줄
  for (let i = 0; i < 6; i += 1) {
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 8), dark)
    port.position.set(-6 - i * 0.7, -2.1, 0)
    g.add(port)
  }
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.08), dark)
  blade.position.set(8, 2.4, 0)
  g.add(blade)
  g.traverse((n) => {
    if (n.isMesh) n.castShadow = true
  })
  g.userData.length = 40
  return g
}

let buoyAssets = null
function buoyMesh() {
  buoyAssets ||= {
    body: new THREE.CylinderGeometry(0.28, 0.28, 1.4, 10),
    chute: new THREE.ConeGeometry(0.9, 0.8, 10, 1, true),
    bodyMat: mat('#f1a43a'),
    chuteMat: new THREE.MeshStandardMaterial({ color: '#f5f5f0', side: THREE.DoubleSide, roughness: 0.8 }),
  }
  const g = new THREE.Group()
  g.add(new THREE.Mesh(buoyAssets.body, buoyAssets.bodyMat))
  const chute = new THREE.Mesh(buoyAssets.chute, buoyAssets.chuteMat)
  chute.position.y = 1.9
  chute.name = 'chute'
  g.add(chute)
  return g
}

/** 낙하산을 단 물체가 떨어져 물에 닿는다. */
function parachuteDrop(w, from, to, dur, obj) {
  obj.position.copy(from)
  w.fxGroup.add(obj)
  return new Promise((resolve) => {
    let t = 0
    w.effects.push({
      update: (dt) => {
        t = Math.min(1, t + dt / dur)
        const k = 1 - (1 - t) ** 1.6
        obj.position.lerpVectors(from, to, k)
        obj.rotation.z = Math.sin(t * 12) * 0.12
        if (t >= 1) {
          const s = w.particles(24, '#eef8ff', 1.3, 0.6, false, -16)
          s.emitColumn(to.clone().setY(0.2), 8, 5)
          w.fxGroup.remove(obj)
          resolve()
          return true
        }
        return false
      },
    })
  })
}

/**
 * 초계기 출동: 지도 밖에서 들어와 고른 칸 위를 낮게 지나며 소노부이를 깔고,
 * 크게 선회해 다시 들어오며 표적 잠수함에 경어뢰(낙하산)를 떨어뜨린 뒤 빠져나간다.
 * cellPos(cell)는 월드 좌표, onBuoy(cell)는 소노부이가 물에 닿을 때 부른다.
 */
export async function patrolPlaneRun(w, ev, { cellPos, unitPos, onBuoy, onMove }) {
  const center = cellPos(ev.cell)
  const plane = buildPatrolPlane()
  const scale = 0.62
  plane.scale.setScalar(scale)
  w.fxGroup.add(plane)
  const bay = plane.getObjectByName('bay')
  // 진입 방향: 카메라 왼쪽 위에서 오른쪽 아래로 화면을 가로지르게
  const camDir = new THREE.Vector3().subVectors(w.target, w.camera.position).setY(0).normalize()
  const side = new THREE.Vector3(-camDir.z, 0, camDir.x)
  const dir = side.clone().multiplyScalar(-1).addScaledVector(camDir, 0.35).normalize()
  const perp = new THREE.Vector3(-dir.z, 0, dir.x)
  const P = (a, b, y) => center.clone().addScaledVector(dir, a).addScaledVector(perp, b).setY(y)
  const pts = [P(-170, 25, 50), P(-90, 8, 34), P(-30, 0, 22), P(30, 0, 20), P(70, -15, 26), P(88, -48, 30), P(52, -80, 32), P(-12, -82, 30), P(-60, -52, 27), P(-58, -12, 23), P(-25, 0, 20), P(25, 0, 19), P(90, 15, 30), P(200, 40, 60)]
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
  const total = curve.getLength()
  const speed = 78
  const dur = total / speed
  // 소노부이는 첫 통과, 경어뢰는 두 번째 통과에 떨어진다(경로 위 가장 가까운 지점에서)
  const passU = (target, from, to) => {
    let best = from
    let bd = Infinity
    for (let u = from; u <= to; u += 0.002) {
      const p = curve.getPointAt(u)
      const d = (p.x - target.x) ** 2 + (p.z - target.z) ** 2
      if (d < bd) {
        bd = d
        best = u
      }
    }
    return best
  }
  const lenTo = (i) => new THREE.CatmullRomCurve3(pts.slice(0, i + 1), false, 'centripetal').getLength() / total
  const firstPass = [lenTo(1), lenTo(4)]
  const secondPass = [lenTo(8), lenTo(12)]
  const drops = ev.buoys.map((cell) => ({ kind: 'buoy', cell, at: cellPos(cell), u: 0 }))
  for (const d of drops) d.u = passU(d.at, ...firstPass)
  const shots = ev.strikes.map((s) => ({ kind: 'torp', strike: s, at: unitPos(s.target), u: 0 }))
  for (const d of shots) d.u = passU(d.at, ...secondPass)
  const queue = [...drops, ...shots].sort((a, b) => a.u - b.u)
  const pending = []
  const trail = w.particles(220, '#f4f8fb', 1.5, 1.8)
  let t = 0
  let prevHead = null
  let bank = 0
  await new Promise((resolve) => {
    w.effects.push({
      update: (dt) => {
        t = Math.min(1, t + dt / dur)
        const u = t
        const p = curve.getPointAt(u)
        const ahead = curve.getPointAt(Math.min(1, u + 0.004))
        plane.position.copy(p)
        onMove?.(p)
        const d = ahead.clone().sub(p)
        const head = Math.atan2(-d.z, d.x)
        if (prevHead !== null) {
          let dh = head - prevHead
          dh = Math.atan2(Math.sin(dh), Math.cos(dh))
          bank += (THREE.MathUtils.clamp((-dh / Math.max(dt, 1e-3)) * 0.55, -0.75, 0.75) - bank) * Math.min(1, dt * 4)
        }
        prevHead = head
        plane.rotation.set(0, 0, 0)
        plane.rotateY(head)
        plane.rotateX(bank)
        plane.rotateZ(Math.atan2(d.y, Math.hypot(d.x, d.z)))
        // 무장창: 두 번째 통과 때 열림
        const open = u > secondPass[0] - 0.03 && u < secondPass[1] ? 1 : 0
        for (const door of bay.children) door.rotation.x += ((open ? door.userData.side * 1.2 : 0) - door.rotation.x) * Math.min(1, dt * 6)
        while (queue.length && queue[0].u <= u) {
          const q = queue.shift()
          const from = plane.position.clone().add(new THREE.Vector3(0, -1.4, 0))
          if (q.kind === 'buoy') {
            pending.push(parachuteDrop(w, from, q.at.clone().setY(0.3), 1.1, buoyMesh()).then(() => onBuoy?.(q.cell)))
          } else {
            const torp = buoyMesh()
            torp.children[0].material = mat('#3b4248')
            torp.children[0].scale.set(1.2, 1.6, 1.2)
            pending.push(parachuteDrop(w, from, q.at.clone().setY(0.3), 1.0, torp).then(async () => {
              await wait(650)
              plume(w, q.at, q.strike.killed ? 30 : 24, 7)
              shockRing(w, q.at, 14, '#eaf8ff', 0.9)
              w.flash(q.at.clone().setY(1), '#e8fbff', 11)
              w.shake(1.1)
              q.done?.()
            }))
          }
        }
        // 엔진 뒤 아지랑이 대신 옅은 비행운
        // 날개 끝 비행운(낮게 지날 때 옅게)
        for (const z of [-17, 17]) trail.emit(plane.localToWorld(new THREE.Vector3(-5.5, -0.4, z)), 1, 0.1)
        if (t >= 1) {
          w.fxGroup.remove(plane)
          resolve()
          return true
        }
        return false
      },
    })
  })
  await Promise.all(pending)
}

