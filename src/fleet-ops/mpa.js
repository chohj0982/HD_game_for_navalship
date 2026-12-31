// 궁극기 '대잠초계기' 출동 연출. 기체 모델은 aircraft.js(4발 터보프롭형·쌍발 제트형).
import * as THREE from 'three'
import { buildAircraft } from './aircraft.js'
import { plume, shockRing } from './wreck.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.25, ...extra })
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
  const plane = buildAircraft(ev.mpa)
  // 1m = 0.68 월드 단위(함정보다 조금 크게 보여 화면에서 잘 읽히도록)
  plane.scale.setScalar(0.68)
  const props = []
  plane.traverse((n) => n.name === 'prop' && props.push(n))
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
  const speed = ev.mpa === 'p8' ? 92 : 72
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
        for (const pr of props) pr.rotation.x += dt * 45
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
        for (const door of bay.children) door.rotation.x += ((open ? -door.userData.side * 1.3 : 0) - door.rotation.x) * Math.min(1, dt * 6)
        while (queue.length && queue[0].u <= u) {
          const q = queue.shift()
          const from = plane.position.clone().add(new THREE.Vector3(0, -1.6, 0))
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
        for (const z of [-1, 1]) trail.emit(plane.localToWorld(new THREE.Vector3(ev.mpa === 'p8' ? -8.3 : 1.6, 0.2, z * (plane.userData.span / 2))), 1, 0.1)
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

