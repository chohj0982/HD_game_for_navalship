// 조선소 배경: 바다·건조 도크·적치장(PE장)·공장동·안벽·먼 산.
// 배치는 "도크 + 골리앗이 덮는 적치장 + 안벽 의장 부두"라는 대형 조선소의 일반 구성을 따르되 특정 조선소 배치도를 쓰지 않았다.
// 좌표: 해수면 y=0, 야드 바닥 y=3, 도크 바닥 y=-11. 도크 축은 x(바다 쪽 +x), 폭은 z.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { concreteTexture, corrugatedTexture, hazardTexture, hillTexture, officeTexture, rng, steelTexture, waterNormals, windowBandTexture, yardTexture } from './textures.js'

export const GY = 3
export const DOCK = { x0: -150, x1: 125, z0: -24, z1: 24, floor: -11 }
export const DOCK2 = { x0: -120, x1: 125, z0: -104, z1: -60, floor: -11 }
export const PIER = { x0: 125, x1: 330, z0: 100, z1: 124 }
export const KEEL_TOP = DOCK.floor + 1.6

function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material)
  m.castShadow = cast
  m.receiveShadow = receive
  return m
}

function box(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.translate(x, y, z)
  return g
}

/** 반복 UV를 월드 크기에 맞춘 상자(콘크리트 벽 등). */
function texturedBox(w, h, d, x, y, z, scale = 8) {
  const g = box(w, h, d, x, y, z)
  const uv = g.attributes.uv
  const n = g.attributes.normal
  for (let i = 0; i < uv.count; i += 1) {
    const ax = Math.abs(n.getX(i))
    const ay = Math.abs(n.getY(i))
    const sx = ax > 0.5 ? d : w
    const sy = ay > 0.5 ? d : h
    uv.setXY(i, (uv.getX(i) * sx) / scale, (uv.getY(i) * sy) / scale)
  }
  return g
}

export function waterMaterial(color = '#0f3a48') {
  const normal = waterNormals()
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, metalness: 0.0, normalMap: normal, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 1.1 })
  normal.repeat.set(60, 60)
  return m
}

export function buildWorld(scene, { quality = 'high' } = {}) {
  const world = new THREE.Group()
  scene.add(world)
  const conc = new THREE.MeshStandardMaterial({ map: concreteTexture(), color: '#b9b8b2', roughness: 0.92 })
  const concWall = new THREE.MeshStandardMaterial({ map: concreteTexture('#a2a39e'), color: '#b0afaa', roughness: 0.95 })
  const yardTex = yardTexture()
  yardTex.repeat.set(1, 1)
  const yardMat = new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.95 })
  yardMat.onBeforeCompile = (s) => {
    // 월드 xz로 타일링(큰 평면에서도 텍스처 크기 일정)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWXZ;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvWXZ = (modelMatrix * vec4(position,1.0)).xz;\n#ifdef USE_MAP\nvMapUv = vWXZ / 48.0;\n#endif')
    // 야드 바깥은 풀·숲 색으로(조선소 담장 너머)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWXZ;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float dOut = max(max(-340.0 - vWXZ.x, vWXZ.x - 400.0), max(-230.0 - vWXZ.y, vWXZ.y - 280.0));
float grass = smoothstep(0.0, 50.0, dOut);
float n = sampledDiffuseColor.r;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.23, 0.12) * (0.7 + 0.6 * n), grass);`,
      )
  }

  // ---- 땅(도크 구멍 두 개를 뚫은 평면) ----
  // Shape 좌표 (x, y=-z). 위 경로는 z가 +에서 -로 가므로 PIER의 z 부호를 뒤집어 쓴다.
  const shapePts = [
    [-2600, 2600],
    [125, 2600],
    [125, PIER.z0],
    [PIER.x1, PIER.z0],
    [PIER.x1, PIER.z1],
    [125, PIER.z1],
    [125, -2600],
    [-2600, -2600],
  ].map(([x, z]) => new THREE.Vector2(x, -z))
  const landShape = new THREE.Shape(shapePts)
  for (const d of [DOCK, DOCK2]) {
    const hole = new THREE.Path([
      new THREE.Vector2(d.x0, -d.z0),
      new THREE.Vector2(d.x1 + 0.01, -d.z0),
      new THREE.Vector2(d.x1 + 0.01, -d.z1),
      new THREE.Vector2(d.x0, -d.z1),
    ])
    landShape.holes.push(hole)
  }
  const landGeo = new THREE.ShapeGeometry(landShape)
  landGeo.rotateX(-Math.PI / 2)
  landGeo.translate(0, GY, 0)
  const ground = mesh(landGeo, yardMat, { cast: false })
  world.add(ground)
  // 부두 앞면·안벽(바다 쪽 수직 콘크리트)
  const quayFace = []
  quayFace.push(texturedBox(3, 16, PIER.z0 - DOCK.z1, 126.5, GY - 8, (PIER.z0 + DOCK.z1) / 2))
  quayFace.push(texturedBox(3, 16, DOCK.z0 - DOCK2.z1, 126.5, GY - 8, (DOCK.z0 + DOCK2.z1) / 2))
  quayFace.push(texturedBox(3, 16, 2400, 126.5, GY - 8, DOCK2.z0 - 1200))
  quayFace.push(texturedBox(3, 16, 2400, 126.5, GY - 8, PIER.z1 + 1200))
  quayFace.push(texturedBox(PIER.x1 - 125, 16, 3, (PIER.x1 + 125) / 2, GY - 8, PIER.z0 - 1.5))
  quayFace.push(texturedBox(PIER.x1 - 125, 16, 3, (PIER.x1 + 125) / 2, GY - 8, PIER.z1 + 1.5))
  quayFace.push(texturedBox(3, 16, PIER.z1 - PIER.z0 + 6, PIER.x1 + 1.5, GY - 8, (PIER.z0 + PIER.z1) / 2))
  world.add(mesh(mergeGeometries(quayFace), concWall))
  // 안벽 갓돌(밝은 띠)·방현재·계선주
  const cap = []
  const fend = []
  const bollard = []
  for (let x = 130; x < PIER.x1; x += 14) {
    fend.push(box(1.6, 3.2, 1.2, x, 0.8, PIER.z0 - 3.4))
    bollard.push(new THREE.CylinderGeometry(0.45, 0.55, 1, 10).translate(x + 7, GY + 0.5, PIER.z0 + 1.2))
  }
  cap.push(box(PIER.x1 - 125, 0.4, 1.2, (PIER.x1 + 125) / 2, GY + 0.2, PIER.z0 + 0.6))
  world.add(mesh(mergeGeometries(cap), new THREE.MeshStandardMaterial({ color: '#d9d6cc', roughness: 0.8 })))
  world.add(mesh(mergeGeometries(fend), new THREE.MeshStandardMaterial({ color: '#1e2124', roughness: 0.9 })))
  world.add(mesh(mergeGeometries(bollard.map((b) => b.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.5, metalness: 0.5 })))

  // ---- 건조 도크 ----
  const handles = {}
  for (const [d, main] of [
    [DOCK, true],
    [DOCK2, false],
  ]) {
    const len = d.x1 - d.x0
    const wid = d.z1 - d.z0
    const h = GY - d.floor
    const walls = []
    walls.push(texturedBox(len, h, 3, (d.x0 + d.x1) / 2, d.floor + h / 2, d.z0 - 1.5))
    walls.push(texturedBox(len, h, 3, (d.x0 + d.x1) / 2, d.floor + h / 2, d.z1 + 1.5))
    walls.push(texturedBox(3, h, wid + 6, d.x0 - 1.5, d.floor + h / 2, (d.z0 + d.z1) / 2))
    // 측벽 계단식 단(알타·altar): 아래 두 단
    for (const s of [-1, 1]) {
      const zEdge = s > 0 ? d.z1 : d.z0
      walls.push(texturedBox(len, 3.2, 1.6, (d.x0 + d.x1) / 2, d.floor + 1.6, zEdge - s * 0.8))
      walls.push(texturedBox(len, 6.4, 0.8, (d.x0 + d.x1) / 2, d.floor + 3.2, zEdge - s * 0.4))
    }
    world.add(mesh(mergeGeometries(walls), concWall))
    const floorTex = concreteTexture()
    const floor = new THREE.PlaneGeometry(len, wid)
    floor.rotateX(-Math.PI / 2)
    floor.translate((d.x0 + d.x1) / 2, d.floor, (d.z0 + d.z1) / 2)
    const uv = floor.attributes.uv
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * len) / 16, (uv.getY(i) * wid) / 16)
    world.add(mesh(floor, new THREE.MeshStandardMaterial({ map: floorTex, color: '#9fa09b', roughness: 0.9 }), { cast: false }))
    // 배수로
    for (const s of [-1, 1]) world.add(mesh(box(len, 0.05, 0.9, (d.x0 + d.x1) / 2, d.floor + 0.03, (s > 0 ? d.z1 : d.z0) - s * 2.4), new THREE.MeshStandardMaterial({ color: '#3c4042', roughness: 0.6 }), { cast: false }))
    // 도크 가장자리 난간(노랑)
    const rails = []
    for (const z of [d.z0 - 0.6, d.z1 + 0.6]) {
      rails.push(box(len, 0.08, 0.08, (d.x0 + d.x1) / 2, GY + 1.1, z))
      rails.push(box(len, 0.06, 0.06, (d.x0 + d.x1) / 2, GY + 0.6, z))
      for (let x = d.x0; x <= d.x1; x += 4) rails.push(box(0.08, 1.1, 0.08, x, GY + 0.55, z))
    }
    world.add(mesh(mergeGeometries(rails), new THREE.MeshStandardMaterial({ color: '#f0c21b', roughness: 0.5 }), { cast: false }))
    // 측벽 계단(지그재그)
    const stairs = []
    for (const x of [d.x0 + 40, d.x0 + len * 0.55]) {
      for (let i = 0; i < 14; i += 1) stairs.push(box(1.2, 0.18, 1.2, x + i * 0.9, d.floor + 13.6 - i * 0.98, d.z1 - 0.7))
    }
    world.add(mesh(mergeGeometries(stairs), new THREE.MeshStandardMaterial({ color: '#c9a21a', roughness: 0.6 })))
    // 도크 게이트(케이슨): 바다 쪽 끝의 떠 있는 강철 문
    const gate = new THREE.Group()
    const gMat = new THREE.MeshStandardMaterial({ map: steelTexture('#5d6870', 11), color: '#ffffff', roughness: 0.7, metalness: 0.3 })
    gate.add(mesh(texturedBox(5, h + 1, wid + 6, 0, d.floor + (h + 1) / 2, (d.z0 + d.z1) / 2, 6), gMat))
    gate.add(mesh(box(5.4, 0.6, wid + 6.4, 0, GY + 0.8, (d.z0 + d.z1) / 2), new THREE.MeshStandardMaterial({ color: '#c8352a', roughness: 0.6 })))
    // 주수 밸브 하우징
    for (let i = -1; i <= 1; i += 1) gate.add(mesh(box(2, 1.6, 2.4, -2.2, GY + 1.6, (d.z0 + d.z1) / 2 + i * 12), new THREE.MeshStandardMaterial({ color: '#d6d8d4', roughness: 0.6 })))
    gate.position.x = d.x1 + 2.5
    world.add(gate)
    if (main) {
      handles.gate = gate
      // 받침목(킬 블록 + 빌지 블록): 콘크리트 밑동 + 나무 덮개
      const keel = []
      const wood = []
      for (let x = -66; x <= 56; x += 2.4) {
        keel.push(box(1.4, 1.2, 2.2, x - 10, d.floor + 0.6, 0))
        wood.push(box(1.3, 0.4, 2.0, x - 10, d.floor + 1.4, 0))
        if (Math.abs(x) < 40 && Math.round(x / 2.4) % 2 === 0)
          for (const s of [-1, 1]) {
            keel.push(box(1.2, 1.0, 1.6, x - 10, d.floor + 0.5, s * 4.8))
            wood.push(box(1.1, 0.5, 1.5, x - 10, d.floor + 1.25, s * 4.8))
          }
      }
      world.add(mesh(mergeGeometries(keel), conc))
      world.add(mesh(mergeGeometries(wood), new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 0.9 })))
      handles.keelBlocks = true
    }
  }

  // ---- 바다·해저 ----
  const sea = mesh(new THREE.PlaneGeometry(5000, 5200).rotateX(-Math.PI / 2).translate(125 + 2500, 0, 0), waterMaterial(), { cast: false })
  world.add(sea)
  const bed = mesh(new THREE.PlaneGeometry(5000, 5200).rotateX(-Math.PI / 2).translate(125 + 2500, -16, 0), new THREE.MeshStandardMaterial({ color: '#1d3a3a', roughness: 1 }), { cast: false, receive: false })
  world.add(bed)
  handles.sea = sea
  // 도크 주수용 물(진수 때 차오른다)
  const dockWater = mesh(new THREE.PlaneGeometry(DOCK.x1 - DOCK.x0, DOCK.z1 - DOCK.z0).rotateX(-Math.PI / 2), waterMaterial('#173f45'), { cast: false })
  dockWater.position.set((DOCK.x0 + DOCK.x1) / 2, DOCK.floor - 1, 0)
  dockWater.visible = false
  world.add(dockWater)
  handles.dockWater = dockWater

  // ---- 골리앗 레일(땅에 묻힌 콘크리트 보 + 강철 레일) ----
  const railGeo = []
  for (const z of [-36, 84]) {
    railGeo.push(box(400, 0.25, 1.6, -40, GY + 0.05, z))
    railGeo.push(box(400, 0.3, 0.25, -40, GY + 0.25, z))
  }
  for (const z of [-30 - 4, -30 + 4]) railGeo.push(box(300, 0.25, 0.25, -20, GY + 0.15, z))
  for (const z of [PIER.z0 + 7, PIER.z0 + 17]) railGeo.push(box(PIER.x1 - 130, 0.25, 0.25, (PIER.x1 + 130) / 2, GY + 0.15, z))
  world.add(mesh(mergeGeometries(railGeo), new THREE.MeshStandardMaterial({ color: '#5a5e60', roughness: 0.4, metalness: 0.7 }), { cast: false }))
  // 적치장(PE장) 바닥 표시: 노란 구획선
  const lines = []
  for (let x = -140; x <= 110; x += 24) lines.push(box(0.3, 0.02, 40, x, GY + 0.02, 55))
  lines.push(box(252, 0.02, 0.3, -15, GY + 0.02, 35))
  lines.push(box(252, 0.02, 0.3, -15, GY + 0.02, 75))
  world.add(mesh(mergeGeometries(lines), new THREE.MeshStandardMaterial({ color: '#e5bd2a', roughness: 0.8 }), { cast: false }))

  // ---- 공장동(조립·도장), 사무동 ----
  const rand = rng(2026)
  const shed = (x, z, w, d, h, tint, arch = false) => {
    const g = new THREE.Group()
    const wall = new THREE.MeshStandardMaterial({ map: corrugatedTexture(tint), roughness: 0.7, metalness: 0.2 })
    const wallGeo = texturedBox(w, h, d, 0, h / 2, 0, 10)
    g.add(mesh(wallGeo, wall))
    // 채광 띠
    const band = new THREE.MeshStandardMaterial({ map: windowBandTexture(), roughness: 0.3, metalness: 0.2 })
    for (const s of [-1, 1]) {
      const p = mesh(new THREE.PlaneGeometry(w * 0.96, 3), band, { cast: false })
      p.position.set(0, h - 3, s * (d / 2 + 0.05))
      if (s < 0) p.rotation.y = Math.PI
      p.material.map.repeat.set(w / 30, 1)
      g.add(p)
    }
    // 지붕
    const roofMat = new THREE.MeshStandardMaterial({ color: '#5f6d76', roughness: 0.6, metalness: 0.3 })
    if (arch) {
      const r = new THREE.CylinderGeometry(d / 2, d / 2, w, 24, 1, false, -Math.PI / 2, Math.PI)
      r.rotateZ(Math.PI / 2)
      r.scale(1, 0.32, 1)
      r.translate(0, h, 0)
      g.add(mesh(r, roofMat))
    } else {
      const roof = new THREE.BufferGeometry()
      const rh = d * 0.12
      const v = [-w / 2, h, -d / 2, w / 2, h, -d / 2, w / 2, h + rh, 0, -w / 2, h + rh, 0, -w / 2, h, d / 2, w / 2, h, d / 2]
      roof.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      roof.setIndex([0, 2, 1, 0, 3, 2, 3, 4, 5, 3, 5, 2])
      roof.computeVertexNormals()
      g.add(mesh(roof, new THREE.MeshStandardMaterial({ color: '#5f6d76', roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide })))
      // 지붕 환기구
      for (let i = -w / 2 + 10; i < w / 2 - 5; i += 16) g.add(mesh(box(4, 1.4, 3, i, h + rh + 0.4, 0), roofMat))
    }
    // 끝단 큰 출입문(블록 반출용)
    const door = mesh(new THREE.PlaneGeometry(d * 0.6, h * 0.75), new THREE.MeshStandardMaterial({ color: '#2a2f33', roughness: 0.9 }), { cast: false })
    door.position.set(w / 2 + 0.05, h * 0.375, 0)
    door.rotation.y = Math.PI / 2
    g.add(door)
    g.position.set(x, GY, z)
    world.add(g)
    return g
  }
  // 블록 조립 공장(적치장 뒤)
  shed(-80, 135, 130, 46, 28, '#8fa5b5')
  shed(70, 135, 110, 46, 26, '#a9b4bb')
  // 도장 공장(블록 도장 셀)
  shed(-20, 205, 150, 40, 22, '#7f97a8', true)
  // 가공 공장(도크 끝 뒤)
  shed(-250, 20, 90, 70, 30, '#9aa9b3')
  shed(-250, -80, 90, 60, 24, '#b1b8bc', true)
  // 사무동
  const office = new THREE.Group()
  const offMat = new THREE.MeshStandardMaterial({ map: officeTexture(), roughness: 0.4, metalness: 0.2 })
  const ob = texturedBox(40, 28, 16, 0, 14, 0, 16)
  office.add(mesh(ob, offMat))
  office.position.set(60, GY, -150)
  world.add(office)
  // 강판 적치·파이프 묶음·컨테이너
  const plates = []
  const pipes = []
  const contGeo = []
  for (let i = 0; i < 18; i += 1) {
    const x = -140 + rand() * 60
    const z = 95 + rand() * 6
    plates.push(box(10 + rand() * 4, 0.6 + rand() * 1.4, 2.6, x, GY + 0.6, z + (i % 3) * 3))
  }
  for (let i = 0; i < 10; i += 1) for (let j = 0; j < 4; j += 1) pipes.push(new THREE.CylinderGeometry(0.4, 0.4, 12, 10).rotateZ(Math.PI / 2).translate(100 + (j % 2) * 0.4, GY + 0.4 + j * 0.7, 92 + i * 0.85).toNonIndexed())
  const contColors = ['#2e6da4', '#c0392b', '#e0a325', '#3b8b5e', '#8e9aa3']
  const contMats = contColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.2 }))
  for (let i = 0; i < 26; i += 1) {
    const x = -170 + (i % 13) * 6.6
    const z = -150 - Math.floor(i / 13) * 3
    const m = mesh(box(6, 2.6, 2.44, x, GY + 1.3 + (i % 4 === 0 ? 2.6 : 0), z), contMats[i % contMats.length])
    world.add(m)
  }
  world.add(mesh(mergeGeometries(plates), new THREE.MeshStandardMaterial({ map: steelTexture('#6b5146', 4), roughness: 0.8, metalness: 0.3 })))
  world.add(mesh(mergeGeometries(pipes), new THREE.MeshStandardMaterial({ color: '#7d6152', roughness: 0.7, metalness: 0.4 })))
  // 조명탑
  const towers = []
  const lamps = []
  for (const [x, z] of [
    [-150, 30],
    [-40, 30],
    [70, 30],
    [-150, -30],
    [-40, -40],
    [90, -40],
    [200, PIER.z0 + 22],
  ]) {
    towers.push(new THREE.CylinderGeometry(0.25, 0.45, 30, 8).translate(x, GY + 15, z).toNonIndexed())
    lamps.push(box(3, 1, 1, x, GY + 30, z).toNonIndexed())
  }
  world.add(mesh(mergeGeometries(towers), new THREE.MeshStandardMaterial({ color: '#9aa1a6', roughness: 0.5, metalness: 0.5 })))
  world.add(mesh(mergeGeometries(lamps), new THREE.MeshStandardMaterial({ color: '#e7ecef', emissive: '#fff6d8', emissiveIntensity: 0.12 })))

  // ---- 옆 도크: 건조 중인 대형 상선 선체(크기 비교용, 형상 일반화) ----
  const merchant = new THREE.Group()
  const mL = 210
  const mB = 34
  const prof = new THREE.Shape()
  prof.moveTo(-mL / 2, 2)
  prof.lineTo(mL / 2 - 18, 0)
  prof.quadraticCurveTo(mL / 2 + 4, 0, mL / 2, 18)
  prof.lineTo(-mL / 2, 18)
  prof.closePath()
  const hullG = new THREE.ExtrudeGeometry(prof, { depth: mB, bevelEnabled: false, steps: 1 })
  hullG.translate(0, 0, -mB / 2)
  const pos = hullG.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i)
    const t = (x + mL / 2) / mL
    const taper = t > 0.85 ? 1 - ((t - 0.85) / 0.15) ** 2 * 0.9 : t < 0.08 ? 0.85 + (t / 0.08) * 0.15 : 1
    pos.setZ(i, pos.getZ(i) * taper)
  }
  hullG.computeVertexNormals()
  merchant.add(mesh(hullG, new THREE.MeshStandardMaterial({ map: steelTexture('#8b4a3a', 5), roughness: 0.75, metalness: 0.2 })))
  // 위에 아직 덜 올린 상부 블록들
  const upper = []
  for (let i = 0; i < 9; i += 1) if (i !== 3 && i !== 6) upper.push(box(20, 7, mB - 1, -mL / 2 + 30 + i * 20, 21.5, 0))
  upper.push(box(18, 26, mB - 8, -mL / 2 + 12, 31, 0))
  merchant.add(mesh(mergeGeometries(upper), new THREE.MeshStandardMaterial({ map: steelTexture('#a4a8a5', 6), roughness: 0.75, metalness: 0.2 })))
  merchant.position.set((DOCK2.x0 + DOCK2.x1) / 2, DOCK2.floor + 1.6, (DOCK2.z0 + DOCK2.z1) / 2)
  merchant.scale.set(1, 1, (DOCK2.z1 - DOCK2.z0 - 8) / mB)
  world.add(merchant)

  // ---- 먼 산(대기 원근) ----
  const hills = new THREE.PlaneGeometry(6000, 6000, 160, 160)
  hills.rotateX(-Math.PI / 2)
  const hp = hills.attributes.position
  const hr = rng(88)
  const bumps = Array.from({ length: 40 }, () => [hr() * 6000 - 3000, hr() * 6000 - 3000, 150 + hr() * 500, 60 + hr() * 240])
  for (let i = 0; i < hp.count; i += 1) {
    const x = hp.getX(i)
    const z = hp.getZ(i)
    // 바다 쪽(+x, 항만 입구) 가운데는 비워 두고 양옆·뒤로 산
    const dist = Math.hypot(x + 100, z)
    let y = 0
    for (const [bx, bz, r, h] of bumps) y += h * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (r * r))
    const ring = THREE.MathUtils.smoothstep(dist, 650, 1200)
    const harbor = x > 300 ? THREE.MathUtils.smoothstep(Math.abs(z), 350, 900) : 1
    hp.setY(i, -30 + (y + 25) * ring * harbor)
  }
  hills.computeVertexNormals()
  const hillTex = hillTexture()
  hillTex.repeat.set(30, 30)
  const hillMesh = mesh(hills, new THREE.MeshStandardMaterial({ map: hillTex, roughness: 1 }), { cast: false, receive: false })
  world.add(hillMesh)

  // ---- 작업자(안전조끼·흰 안전모, 크기 비교) ----
  const people = []
  const vests = []
  const helmets = []
  const pr = rng(7)
  const spots = []
  for (let i = 0; i < 40; i += 1) spots.push([-120 + pr() * 220, GY, 38 + pr() * 34])
  for (let i = 0; i < 18; i += 1) spots.push([-60 + pr() * 110, DOCK.floor, (pr() > 0.5 ? 1 : -1) * (12 + pr() * 9)])
  for (let i = 0; i < 12; i += 1) spots.push([140 + pr() * 160, GY, PIER.z0 + 3 + pr() * 18])
  for (const [x, y, z] of spots) {
    people.push(new THREE.CapsuleGeometry(0.22, 1.0, 3, 6).translate(x, y + 0.75, z).toNonIndexed())
    vests.push(new THREE.CylinderGeometry(0.27, 0.27, 0.55, 6).translate(x, y + 1.05, z).toNonIndexed())
    helmets.push(new THREE.SphereGeometry(0.17, 8, 6).translate(x, y + 1.62, z).toNonIndexed())
  }
  world.add(mesh(mergeGeometries(people), new THREE.MeshStandardMaterial({ color: '#2d3b55', roughness: 0.8 })))
  world.add(mesh(mergeGeometries(vests), new THREE.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#331100', roughness: 0.6 })))
  world.add(mesh(mergeGeometries(helmets), new THREE.MeshStandardMaterial({ color: '#f5f5f0', roughness: 0.4 })))

  // ---- 블록 운반차(SPMT, 다축 바퀴 대차) ----
  const spmt = new THREE.Group()
  spmt.add(mesh(box(18, 1.2, 6, 0, 1.4, 0), new THREE.MeshStandardMaterial({ color: '#e6b31e', roughness: 0.5 })))
  spmt.add(mesh(box(18.2, 0.4, 6.2, 0, 2.1, 0), new THREE.MeshStandardMaterial({ map: hazardTexture(), roughness: 0.6 })))
  const wh = []
  for (let x = -8; x <= 8; x += 1.6) for (const s of [-1, 1]) wh.push(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 10).rotateX(Math.PI / 2).translate(x, 0.45, s * 2.4).toNonIndexed())
  spmt.add(mesh(mergeGeometries(wh), new THREE.MeshStandardMaterial({ color: '#202224', roughness: 0.8 })))
  spmt.add(mesh(box(2, 2, 3, 9.5, 2, 0), new THREE.MeshStandardMaterial({ color: '#d9dde0', roughness: 0.3 })))
  spmt.position.set(-30, GY, 92)
  world.add(spmt)
  handles.spmt = spmt

  return { world, ...handles }
}
