// 전투 지도용 가벼운 잠수함 모델(약 3천 삼각형). 설계실 쇼케이스는 src/submarine의 고해상도 모델을 그대로 쓴다.
// 비율(길이·지름·세일 위치·높이)은 같은 SUB_CLASSES 값에서 읽어 모양이 어긋나지 않게 한다.
import * as THREE from 'three'

export function buildSubLite(cls, { tail = cls.tail, team = 'blue' } = {}) {
  const L = cls.length
  const R = cls.beam / 2
  const g = new THREE.Group()
  const hullMat = new THREE.MeshStandardMaterial({ color: team === 'red' ? '#3b2d2b' : '#24282c', roughness: 0.55, metalness: 0.2 })
  const sailMat = new THREE.MeshStandardMaterial({ color: team === 'red' ? '#45322f' : '#2c3136', roughness: 0.5, metalness: 0.2 })
  // 선체 단면 반지름: 반구형 함수 → 평행 중앙부 → 원뿔형 함미
  const pts = []
  const N = 40
  for (let i = 0; i <= N; i += 1) {
    const s = i / N // 0 = 함수, 1 = 함미
    let r
    if (s < 0.1) r = R * Math.sqrt(1 - ((0.1 - s) / 0.1) ** 2)
    else if (s < 0.68) r = R
    else r = R * (1 - ((s - 0.68) / 0.32) ** 1.6 * 0.88)
    pts.push(new THREE.Vector2(Math.max(0.05, r), (0.5 - s) * L))
  }
  const hull = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 28), hullMat)
  hull.rotation.z = -Math.PI / 2 // 아래에서 위로 돌려야 면이 바깥을 본다
  g.add(hull)
  // 갑판 트렁크(낮은 등)
  if (cls.hull?.form !== 'stealth') {
    const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(R * 0.32, L * 0.55, 4, 10), hullMat)
    trunk.rotation.z = Math.PI / 2
    trunk.scale.set(1, 1, 1.4)
    trunk.position.set(L * 0.02, R * 0.78, 0)
    g.add(trunk)
  }
  // 세일: 앞이 둥근 날개꼴 단면을 위로 밀어 올림
  const sail = cls.sail ?? { at: 0.25, chord: 0.17, height: 0.5, thick: 0.25 }
  const chord = sail.chord * L
  const thick = Math.max(0.8, sail.thick * cls.beam * 0.5)
  const shape = new THREE.Shape()
  shape.moveTo(chord / 2, 0)
  shape.bezierCurveTo(chord / 2, thick * 0.6, chord * 0.25, thick / 2, 0, thick / 2)
  shape.lineTo(-chord / 2, thick * 0.18)
  shape.lineTo(-chord / 2, -thick * 0.18)
  shape.lineTo(0, -thick / 2)
  shape.bezierCurveTo(chord * 0.25, -thick / 2, chord / 2, -thick * 0.6, chord / 2, 0)
  const sh = sail.height * cls.beam
  const sailGeo = new THREE.ExtrudeGeometry(shape, { depth: sh + R * 0.6, bevelEnabled: false, curveSegments: 6 })
  sailGeo.rotateX(-Math.PI / 2)
  const sailMesh = new THREE.Mesh(sailGeo, sailMat)
  const sx = L / 2 - (sail.at + sail.chord / 2) * L
  sailMesh.position.set(sx, R * 0.4, 0)
  if (sail.blended) sailMesh.scale.set(1.2, 0.55, 1.5)
  g.add(sailMesh)
  if (sail.planes) {
    const plane = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.32, 0.18, thick * 3.4), sailMat)
    plane.position.set(sx + chord * 0.12, R * 0.4 + sh * 0.68, 0)
    g.add(plane)
  }
  // 선미 타: 十자 또는 X
  const finGeo = new THREE.BoxGeometry(L * 0.07, 0.2, R * 1.15)
  finGeo.translate(0, 0, R * 0.5)
  const fx = -L / 2 + L * 0.06
  const angles = tail === 'x' ? [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4] : [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]
  for (const a of angles) {
    const fin = new THREE.Mesh(finGeo, sailMat)
    fin.rotation.x = a
    fin.position.x = fx
    g.add(fin)
  }
  // 프로펠러(회전)
  const spinner = new THREE.Group()
  const blade = new THREE.BoxGeometry(0.25, R * 0.75, 0.55)
  blade.translate(0, R * 0.38, 0)
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#8c7a52', roughness: 0.4, metalness: 0.7 })
  for (let i = 0; i < 7; i += 1) {
    const b = new THREE.Mesh(blade, bladeMat)
    b.rotation.x = (i / 7) * Math.PI * 2
    b.rotation.y = 0.3
    spinner.add(b)
  }
  spinner.position.x = -L / 2 - 0.3
  g.add(spinner)
  g.userData = { length: L, spinner }
  return g
}
