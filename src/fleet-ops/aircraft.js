// 해상초계기 3D 2종. 단위는 미터, +x가 기수, +y가 위, 날개는 ±z.
// 공개된 외형과 대표 치수만 참고해 단순화했다(내부·장비 배치는 넣지 않음).
//  p3: 4발 터보프롭 초계기 — 길이 35.6m·날개폭 30.4m, 곧은 저익, 날개 위 엔진 4기(4날 프로펠러), 꼬리 MAD 막대, 높은 수직꼬리와 등지느러미
//  p8: 쌍발 제트 초계기 — 길이 39.5m·날개폭 37.6m, 여객기형 동체, 후퇴익+뒤로 꺾인(raked) 날개끝, 날개 밑 터보팬 2기, MAD 없음
// 치수 출처: 미 해군 공개 자료(navy.mil Fact Files: P-3C Orion, P-8A Poseidon)
import * as THREE from 'three'

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.25, ...extra })

function fuselage(profile, segs = 32) {
  // profile: [[반지름, x]] (앞→뒤). x축으로 돌린 회전체.
  const pts = profile.map(([r, x]) => new THREE.Vector2(r, -x))
  const g = new THREE.LatheGeometry(pts, segs)
  g.rotateZ(Math.PI / 2)
  return g
}

/** (x,z) 평면형을 두께 t로 뽑아 y가 위인 판으로. */
function plate(points, t, bevel = 0.08) {
  const s = new THREE.Shape()
  points.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z)))
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 })
  g.rotateX(Math.PI / 2)
  g.translate(0, t / 2, 0)
  return g
}

/** 수직 꼬리: (x,y) 평면형. */
function finPlate(points, t) {
  const s = new THREE.Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 })
  g.translate(0, 0, -t / 2)
  return g
}

/** 조종석 창: 동체 앞쪽 표면을 따라 감싸는 짙은 유리 띠(위쪽 절반, 가운데 기둥 하나). */
function cockpitBand(g, profile, x0, x1, glass, frame) {
  const rAt = (x) => {
    for (let i = 0; i < profile.length - 1; i += 1) {
      const [ra, xa] = profile[i]
      const [rb, xb] = profile[i + 1]
      if ((x <= xa && x >= xb) || (x >= xa && x <= xb)) return ra + ((rb - ra) * (x - xa)) / (xb - xa || 1)
    }
    return profile.at(-1)[0]
  }
  const pts = []
  for (let k = 0; k <= 6; k += 1) {
    const x = x0 + ((x1 - x0) * k) / 6
    pts.push(new THREE.Vector2(rAt(x) * 1.015 + 0.01, -x))
  }
  // 위쪽을 감싸는 띠(옆 아래쪽과 지붕 가운데는 비움): phi는 수평(옆)=0·π, 위=π/2
  for (const [a0, a1] of [[0.42, 1.38], [Math.PI - 1.38, Math.PI - 0.42]]) {
    const geo = new THREE.LatheGeometry(pts, 14, a0, a1 - a0)
    geo.rotateZ(Math.PI / 2)
    g.add(new THREE.Mesh(geo, glass))
  }
  // 앞 유리 가운데 기둥
  const mid = (x0 + x1) / 2
  const post = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x0 - x1) * 1.02, 0.1, 0.12), frame)
  post.position.set(mid, rAt(mid) * 1.0, 0)
  post.rotation.z = -0.3
  g.add(post)
}

function cabinWindows(g, x0, x1, y, zr, step, glass) {
  for (let x = x0; x > x1; x -= step) {
    for (const z of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), glass)
      w.position.set(x, y, z * zr)
      w.rotation.y = z > 0 ? 0 : Math.PI
      g.add(w)
    }
  }
}

function roundel(g, x, y, z, side) {
  // 가상 표식: 원형 띠(특정 국적 표식 아님)
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ color: '#f2f4f6' }))
  const i = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ color: '#2f6fae' }))
  d.position.set(x, y, z)
  i.position.set(x, y, z + side * 0.01)
  d.rotation.y = i.rotation.y = side > 0 ? 0 : Math.PI
  g.add(d, i)
}

function propeller(blade, hub) {
  const p = new THREE.Group()
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 16), hub)
  spinner.rotation.z = -Math.PI / 2
  spinner.position.x = 0.45
  p.add(spinner)
  for (let i = 0; i < 4; i += 1) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.05, 0.34), blade)
    b.geometry.translate(0, 1.05, 0)
    b.rotation.x = (i * Math.PI) / 2
    b.rotation.y = 0.25
    p.add(b)
  }
  // 회전 흐림 원판(돌 때 보임)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), new THREE.MeshBasicMaterial({ color: '#cfd6dc', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }))
  disc.rotation.y = Math.PI / 2
  disc.position.x = 0.05
  p.add(disc)
  p.name = 'prop'
  return p
}

function bayDoors(g, x, y, len, color) {
  const bay = new THREE.Group()
  for (const s of [1, -1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.95), mat(color))
    door.geometry.translate(0, 0, s * 0.47)
    door.userData.side = s
    bay.add(door)
  }
  bay.position.set(x, y, 0)
  bay.name = 'bay'
  g.add(bay)
}

/** 4발 터보프롭 초계기(P-3 계열 외형). */
export function buildP3() {
  const g = new THREE.Group()
  const skin = mat('#c3c9ce')
  const belly = mat('#e7eaec')
  const dark = mat('#2a3036', { roughness: 0.4 })
  const glass = new THREE.MeshStandardMaterial({ color: '#0d1822', roughness: 0.08, metalness: 0.7 })
  const R = 1.72
  // 동체(앞 레이돔 → 원통 → 위로 올라가는 꼬리)
  const prof = [[0.02, 16.4], [0.75, 15.9], [1.25, 15.0], [1.6, 13.6], [R, 11.8], [R, -5.5], [1.6, -8.5], [1.25, -11], [0.8, -12.8], [0.5, -13.6]]
  const body = new THREE.Mesh(fuselage(prof), skin)
  body.scale.set(1, 1.06, 1)
  g.add(body)
  // 꼬리 쪽 동체가 위로 들리는 모양: 아래쪽 쐐기
  const tailUp = new THREE.Mesh(new THREE.CylinderGeometry(0.01, R * 0.95, 8.5, 24, 1, true), skin)
  tailUp.rotation.z = Math.PI / 2
  tailUp.position.set(-9.3, 0.35, 0)
  tailUp.scale.set(1, 1, 1)
  g.add(tailUp)
  // 아랫면 밝은 도장
  const bellyBand = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.01, R + 0.01, 17, 32, 1, true, Math.PI * 0.62, Math.PI * 0.76), belly)
  bellyBand.rotation.z = Math.PI / 2
  bellyBand.position.x = 3
  bellyBand.scale.set(1, 1, 1.06)
  g.add(bellyBand)
  // 코 레이돔(짙은 색)과 조종석
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.78, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark)
  nose.rotation.z = -Math.PI / 2
  nose.position.set(15.95, 0, 0)
  nose.scale.set(0.75, 1, 1)
  g.add(nose)
  cockpitBand(g, prof, 15.4, 14.2, glass, skin)
  cabinWindows(g, 10, -4, 0.55, R * 1.0, 2.2, glass)
  // 주날개: 곧은 테이퍼 저익(날개폭 30.4m)
  const half = 15.2
  const wing = plate([[3.6, 0], [3.0, half - 0.4], [2.6, half], [0.8, half], [0.4, half - 0.4], [-2.4, 0]], 0.55, 0.12)
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(wing, skin)
    w.position.set(0, -0.85, 0)
    w.scale.set(1, 1, s)
    w.rotation.x = s * -0.075 // 상반각
    g.add(w)
    // 엔진 2기씩: 날개 앞으로 길게 나온 나셀 + 4날 프로펠러
    for (const z of [4.7, 9.6]) {
      const lift = z * 0.075
      const nac = new THREE.Mesh(fuselage([[0.05, 3.2], [0.5, 2.9], [0.62, 2.2], [0.66, -0.5], [0.5, -2.4], [0.2, -3.4]], 18), skin)
      nac.position.set(3.3, -0.55 + lift, s * z)
      nac.scale.set(1, 1.15, 0.95)
      g.add(nac)
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.45), dark)
      intake.position.set(5.4, -1.05 + lift, s * z)
      g.add(intake)
      const prop = propeller(mat('#1d2125', { roughness: 0.6 }), mat('#b9c0c6'))
      prop.position.set(6.4, -0.55 + lift, s * z)
      g.add(prop)
    }
    // 날개 끝 등
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? '#3cff7a' : '#ff3b3b' }))
    tip.position.set(1.6, -0.85 + half * 0.075, s * (half + 0.05))
    g.add(tip)
    roundel(g, -1.5, -0.15 + 11 * 0.075, s * 11, 1)
  }
  // 수직꼬리: 높은 핀과 앞쪽 등지느러미
  const fin = new THREE.Mesh(finPlate([[-8.6, 1.0], [-11.2, 1.6], [-13.4, 6.9], [-15.3, 7.0], [-14.9, 1.0]], 0.38), skin)
  g.add(fin)
  const dorsal = new THREE.Mesh(finPlate([[-5.8, 1.55], [-10.0, 1.7], [-9.6, 2.6]], 0.3), skin)
  g.add(dorsal)
  // 수평꼬리(상반각)
  const tp = plate([[0, 0], [-1.4, 6.6], [-2.9, 6.6], [-3.6, 0]], 0.3)
  for (const s of [1, -1]) {
    const t = new THREE.Mesh(tp, skin)
    t.position.set(-11.6, 0.9, 0)
    t.scale.set(1, 1, s)
    t.rotation.x = s * -0.12
    g.add(t)
  }
  // 꼬리 MAD 막대(자기탐지기)
  const mad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 4.4, 14), mat('#9da5ac'))
  mad.rotation.z = Math.PI / 2
  mad.position.set(-15.7, 0.95, 0)
  g.add(mad)
  const madTip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat('#9da5ac'))
  madTip.position.set(-17.9, 0.95, 0)
  g.add(madTip)
  // 동체 밑: 무장창, 소노부이 발사구, 안테나
  bayDoors(g, 2.5, -1.8, 5.5, '#b2b9bf')
  for (let i = 0; i < 8; i += 1) {
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), dark)
    port.position.set(-3.2 - i * 0.45, -1.72, (i % 2 ? 0.25 : -0.25))
    g.add(port)
  }
  for (const [x, y, h] of [[6, 1.75, 0.8], [-2, 1.75, 0.6], [1, -1.82, -0.6]]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.6, Math.abs(h), 0.07), dark)
    a.position.set(x, y + h / 2, 0)
    g.add(a)
  }
  g.userData = { length: 35.6, span: 30.4, kind: 'p3' }
  finish(g)
  return g
}

/** 쌍발 제트 초계기(P-8 계열 외형). */
export function buildP8() {
  const g = new THREE.Group()
  const skin = mat('#a9b1b8')
  const dark = mat('#2a3036', { roughness: 0.4 })
  const glass = new THREE.MeshStandardMaterial({ color: '#0d1822', roughness: 0.08, metalness: 0.7 })
  const R = 1.88
  const prof = [[0.02, 19.8], [0.9, 19.25], [1.45, 18.3], [1.78, 16.8], [R, 14.8], [R, -8.5], [1.72, -12], [1.3, -15.6], [0.75, -18.2], [0.3, -19.7]]
  const body = new THREE.Mesh(fuselage(prof), skin)
  body.scale.set(1, 1.05, 1)
  g.add(body)
  // 꼬리 위로 올라가는 동체 끝
  const tailUp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, R * 0.9, 9.5, 24, 1, true), skin)
  tailUp.rotation.z = Math.PI / 2
  tailUp.position.set(-13.6, 0.45, 0)
  g.add(tailUp)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8c949b'))
  nose.rotation.z = -Math.PI / 2
  nose.position.set(19.3, -0.05, 0)
  nose.scale.set(0.6, 1, 1)
  g.add(nose)
  cockpitBand(g, prof, 18.7, 17.5, glass, skin)
  // 초계기라 창이 적다: 앞쪽 몇 개만
  cabinWindows(g, 12.5, 4.5, 0.55, R * 1.0, 1.4, glass)
  // 날개-동체 덮개
  const fairing = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), skin)
  fairing.scale.set(6.2, 0.8, 2.0)
  fairing.position.set(-1.0, -1.45, 0)
  g.add(fairing)
  // 후퇴익 + 뒤로 꺾인 날개끝(날개폭 37.6m)
  const half = 18.8
  const wing = plate([[4.4, 0], [3.2, 2.0], [-5.0, 15.6], [-7.9, half], [-8.7, half], [-7.3, 15.6], [-4.0, 6.4], [-4.6, 2.0], [-4.6, 0]], 0.5, 0.12)
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(wing, skin)
    w.position.set(0, -1.25, 0)
    w.scale.set(1, 1, s)
    w.rotation.x = s * -0.09
    g.add(w)
    // 날개 밑 터보팬(납작한 흡입구)
    const z = 5.1
    const lift = z * 0.09
    const nac = new THREE.Mesh(fuselage([[0.82, 2.9], [0.98, 2.5], [1.02, 0.5], [0.85, -1.2], [0.55, -1.9]], 24), mat('#9aa2a9'))
    nac.position.set(3.6, -2.35 + lift, s * z)
    nac.scale.set(1, 0.86, 1)
    g.add(nac)
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.1, 10, 26), mat('#d5dadf', { metalness: 0.6 }))
    lip.rotation.y = Math.PI / 2
    lip.scale.set(1, 0.86, 1)
    lip.position.set(6.48, -2.35 + lift, s * z)
    g.add(lip)
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), dark)
    fan.rotation.y = Math.PI / 2
    fan.position.set(6.3, -2.35 + lift, s * z)
    fan.scale.set(1, 0.86, 1)
    g.add(fan)
    const spin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 12), mat('#c8cdd2'))
    spin.rotation.z = -Math.PI / 2
    spin.position.set(6.45, -2.35 + lift, s * z)
    g.add(spin)
    const exh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.3, 16), dark)
    exh.rotation.z = Math.PI / 2
    exh.position.set(1.3, -2.35 + lift, s * z)
    g.add(exh)
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.3), skin)
    pylon.position.set(2.9, -1.7 + lift, s * z)
    g.add(pylon)
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? '#3cff7a' : '#ff3b3b' }))
    tip.position.set(-8.4, -1.25 + half * 0.09, s * (half + 0.05))
    g.add(tip)
    roundel(g, -5.4, -0.75 + 13 * 0.09, s * 13, 1)
  }
  // 수직꼬리(후퇴형)와 앞쪽 등지느러미
  const fin = new THREE.Mesh(finPlate([[-12.2, 1.2], [-16.2, 1.6], [-19.1, 8.8], [-20.9, 8.8], [-19.7, 1.2]], 0.4), skin)
  g.add(fin)
  const dorsal = new THREE.Mesh(finPlate([[-9.2, 1.75], [-13.6, 1.9], [-13.2, 2.7]], 0.3), skin)
  g.add(dorsal)
  const tp = plate([[0, 0], [-3.6, 7.0], [-5.0, 7.2], [-4.6, 0]], 0.32)
  for (const s of [1, -1]) {
    const t = new THREE.Mesh(tp, skin)
    t.position.set(-15.6, 0.7, 0)
    t.scale.set(1, 1, s)
    t.rotation.x = s * -0.12
    g.add(t)
  }
  // 동체 밑: 무장창(날개 뒤), 소노부이 발사구, 위·아래 안테나, 측방 감시 레이더 덮개
  bayDoors(g, -7.5, -1.92, 6, '#9aa2a9')
  for (let i = 0; i < 10; i += 1) {
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), dark)
    port.position.set(-11.2 - i * 0.42, -1.75, (i % 2 ? 0.25 : -0.25))
    g.add(port)
  }
  for (const [x, y, h] of [[10, 1.9, 0.7], [2, 1.9, 0.9], [-4, 1.9, 0.5], [8, -1.95, -0.6]]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.7, Math.abs(h), 0.07), dark)
    a.position.set(x, y + h / 2, 0)
    g.add(a)
  }
  const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 6, 6, 14), mat('#9da5ab'))
  pod.rotation.z = Math.PI / 2
  pod.position.set(9.5, -1.95, 0)
  g.add(pod)
  g.userData = { length: 39.5, span: 37.6, kind: 'p8' }
  finish(g)
  return g
}

function finish(g) {
  g.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true
      n.receiveShadow = true
    }
  })
}

export function buildAircraft(kind) {
  return kind === 'p8' ? buildP8() : buildP3()
}
