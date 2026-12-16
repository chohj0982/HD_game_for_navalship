// 함형 데이터로 잠수함 한 척을 조립한다.
import * as THREE from 'three'
import { bowDrop, hullRadius, sectionRadius, tailAngles } from './classes.js'
import { blendedSailGeometry, stealthHullGeometry, casingGeometry, casingProfile, ductGeometry, finGeometry, hullBand, hullGeometry, NACA_0018, NACA_0020, propBladeGeometry, sailLoftGeometry, sToX } from './geometry.js'
import { draftMarkTexture, softDot, tileTextures } from './textures.js'

let dotTex = null
const bubbleTexture = () => (dotTex ||= softDot())

let tileSet = null
function tiles() {
  if (!tileSet) tileSet = tileTextures()
  return tileSet
}

/** 수중 모드에서 선체 윗면에 일렁이는 빛무늬(caustics)를 더한다. */
export function addCaustics(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime
    shader.uniforms.uCaustic = uniforms.uCaustic
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCauWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCauWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vCauWorld;
uniform float uTime;
uniform float uCaustic;
float causticAt(vec2 p, float t) {
  vec2 i = p;
  float c = 1.0;
  const float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `if (uCaustic > 0.0) {
  vec3 wN = inverseTransformDirection(normal, viewMatrix);
  float up = smoothstep(0.35, 0.95, wN.y);
  vec2 cp = mod(vCauWorld.xz * 0.34, 6.2831) - 250.0;
  float k = causticAt(cp, uTime * 0.45 + 23.0);
  outgoingLight += vec3(0.55, 0.85, 1.0) * k * up * uCaustic * 0.3;
}
#include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'caustic'
}

function tileMaterial(repeatX, repeatY, uniforms) {
  const set = tiles()
  const clone = (t) => {
    const c = t.clone()
    c.repeat.set(repeatX, repeatY)
    c.needsUpdate = true
    return c
  }
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x62676d,
    map: clone(set.map),
    roughnessMap: clone(set.roughnessMap),
    bumpMap: clone(set.bumpMap),
    bumpScale: 0.4,
    roughness: 0.7,
    metalness: 0.05,
    // 젖은 고무 타일처럼 곡면을 따라 흐르는 은은한 반사
    clearcoat: 0.35,
    clearcoatRoughness: 0.42,
    sheen: 0.12,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0x9fb4c4),
    envMapIntensity: 1.05,
  })
  addCaustics(m, uniforms)
  return m
}

/** 부착물(타·해치 등)에 선체와 같은 크기의 흡음 타일 UV를 깔아 도장이 끊겨 보이지 않게 한다. */
function planarUV(geometry, size) {
  const p = geometry.attributes.position
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i += 1) {
    uv[i * 2] = p.getX(i) / size
    uv[i * 2 + 1] = p.getY(i) / size
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

function solid(color, opts, uniforms) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, metalness: 0.08, clearcoat: 0.1, envMapIntensity: 0.9, ...opts })
  if (uniforms) addCaustics(m, uniforms)
  return m
}

function shadowed(mesh) {
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** 선체 표면 위 점과 법선(회전체 기준). φ는 정상부(+Y)에서 +Z 쪽으로 잰 각도. */
export function hullPoint(cls, s, phi, lift = 0) {
  const r = hullRadius(cls, s) + lift
  const eps = 0.05
  const slope = (hullRadius(cls, s + eps) - hullRadius(cls, s - eps)) / (2 * eps)
  const radial = new THREE.Vector3(0, Math.cos(phi), Math.sin(phi))
  const position = new THREE.Vector3(sToX(cls, s), bowDrop(cls, s), 0).addScaledVector(radial, r)
  const normal = radial.clone().add(new THREE.Vector3(slope, 0, 0)).normalize()
  return { position, normal }
}

export function buildSubmarine(cls, { tail = cls.tail, uniforms, mastsUp = false }) {
  const group = new THREE.Group()
  group.name = cls.id
  const L = cls.length
  const D = cls.beam
  const R = D / 2
  const around = 3
  const along = Math.round((3 * L) / (Math.PI * D))

  // 선체
  const skin = tileMaterial(around, along, uniforms)
  const stealth = cls.hull.form === 'stealth'
  const hull = shadowed(new THREE.Mesh(stealth ? stealthHullGeometry(cls) : hullGeometry(cls), skin))
  group.add(hull)

  // 갑판 덮개와 침수구(스텔스 선체는 트렁크 없이 매끈)
  if (!stealth) {
  const casingSkin = tileMaterial(3, 3, uniforms)
  // 트렁크도 선체와 같은 도장(같은 색·타일)이라 둘이 만나는 곳에 색 경계가 생기지 않는다
  const casing = shadowed(new THREE.Mesh(casingGeometry(cls), casingSkin))
  group.add(casing)
  {
    // 평갑판 미끄럼 방지 도막
    const deckMat = solid(0x383c41, { roughness: 0.9, clearcoat: 0, polygonOffset: true, polygonOffsetFactor: -1 }, uniforms)
    const deck = new THREE.Mesh(casingGeometry(cls, { radial: 16, span: Math.atan((cls.hull.casingWidth * D * 0.7) / (R + cls.hull.casing * D)), lift: 0.015 }), deckMat)
    deck.receiveShadow = true
    group.add(deck)
  }
  }
  const prof = stealth ? { deckHeight: (s) => sectionRadius(cls, s, 0) + bowDrop(cls, s) } : casingProfile(cls)
  // 서구권 잠수함 방식: 트렁크 옆벽에 침수구 줄을 두지 않고 매끈하게 둔다.

  // 함교탑
  const sailChord = cls.sail.chord * L
  const sailThick = cls.sail.thick * D
  const sailHeight = cls.sail.height * D
  const sailS = cls.sail.at * L
  const deckAtSail = prof.deckHeight(sailS + sailChord * 0.4)
  // 앞면이 눕은 세일은 윗면이 그만큼 뒤로 물러나므로 위쪽 장비도 같이 옮긴다
  const topRake = (cls.sail.shape?.topStart ?? cls.sail.shape?.frontRake ?? 0) * sailChord
  // 세일도 선체와 같은 색·같은 크기 타일(세일 UV는 미터/3 단위). 따로 밝거나 촘촘하면 반투명하게 떠 보인다.
  const sailTile = 3 / ((Math.PI * D) / around)
  const sailMat = tileMaterial(sailTile, sailTile, uniforms)
  const blended = Boolean(cls.sail.blended)
  const { geometry: sailGeo } = blended ? blendedSailGeometry(sailChord, sailThick, sailHeight, 1.6) : sailLoftGeometry(sailChord, sailThick, sailHeight, 1.6, cls.sail.shape || {})
  const sail = shadowed(new THREE.Mesh(sailGeo, sailMat))
  sail.position.set(sToX(cls, sailS), deckAtSail - 0.05, 0)
  group.add(sail)
  if (!blended && !cls.sail.bridgeCowl) {
  // 세일 윗면 앞쪽 함교(브리지) 개구부와 바람막이
  const bridgeHole = new THREE.Mesh(new THREE.BoxGeometry(sailChord * 0.13, 0.5, sailThick * 0.42), new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 0.9 }))
  bridgeHole.position.set(sToX(cls, sailS) - topRake - sailChord * 0.2, deckAtSail + sailHeight + 0.05, 0)
  group.add(bridgeHole)
  const screen = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, sailThick * 0.4), solid(0x2a2e33, { roughness: 0.5 }, uniforms)))
  screen.position.set(sToX(cls, sailS) - topRake - sailChord * 0.125, deckAtSail + sailHeight + 0.3, 0)
  screen.rotation.z = -0.35
  group.add(screen)
  // 1,800톤급 사진: 세일 윗면 앞쪽에 앞으로 조금 튀어나온 사다리꼴 브리지 바람막이(카울)
  if (cls.sail.bridgeCowl) {
    const cw = sailThick * 0.5
    const shape = new THREE.Shape()
    const cl = sailChord * 0.12
    const ch = 0.5
    shape.moveTo(0, 0)
    shape.lineTo(-cl, 0)
    shape.lineTo(-cl * 0.92, ch)
    shape.lineTo(cl * 0.12, ch)
    shape.lineTo(0, 0)
    const cowlGeo = new THREE.ExtrudeGeometry(shape, { depth: cw, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 })
    cowlGeo.translate(0, 0, -cw / 2)
    const cowl = shadowed(new THREE.Mesh(cowlGeo, sailMat))
    cowl.position.set(sToX(cls, sailS) - topRake - sailChord * 0.02, deckAtSail + sailHeight - 0.12, 0)
    group.add(cowl)
    // 옆면 작은 점검 해치(사진의 네모 테두리)
    for (const side of [1, -1]) {
      const hatch = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.6), new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }))
      hatch.position.set(sToX(cls, sailS) - sailChord * 0.36, deckAtSail + sailHeight * 0.42, side * (sailThick / 2 + 0.03))
      if (side < 0) hatch.rotation.y = Math.PI
      group.add(hatch)
    }
  }
  // 측면도에 보이는 세일 윗앞 브리지 창(좌우)
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x0a0c0e, roughness: 0.35, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 })
  for (const side of [1, -1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(sailChord * 0.075, 0.32), windowMat)
    win.position.set(sToX(cls, sailS) - topRake * 0.86 - sailChord * 0.15, deckAtSail + sailHeight * 0.86, side * (0.93 * sailThick / 2 + 0.02))
    if (side < 0) win.rotation.y = Math.PI
    group.add(win)
  }
  }
  const sailTop = deckAtSail + sailHeight + 0.15
  if (cls.sail.fillet) {
    const fillet = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), sailMat))
    fillet.scale.set(sailChord * 0.42, 1.55, sailThick * 0.95)
    fillet.position.set(sToX(cls, sailS) - sailChord * 0.3, deckAtSail - 0.15, 0)
    group.add(fillet)
    const aft = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), sailMat))
    aft.scale.set(sailChord * 0.5, 1.1, sailThick * 0.6)
    aft.position.set(sToX(cls, sailS) - sailChord * 0.75, deckAtSail - 0.2, 0)
    group.add(aft)
  }

  // 마스트 덮개(잠항 중이라 대부분 내려간 상태)
  const mastMat = solid(0x2b2f33, { roughness: 0.5 }, uniforms)
  // 참고 단면도의 세일 위 마스트: 광학 마스트 2, 레이더, 통신, 위성통신, 스노클.
  // 도크에서는 올린 상태, 잠항 중에는 덮개 높이만 보인다.
  const masts = blended
    ? [
        [0.56, 0.24, 3.4, 'optronic'],
        [0.63, 0.22, 3.9, 'optronic'],
        [0.7, 0.2, 3.0, 'radar'],
        [0.77, 0.2, 3.6, 'comms'],
        [0.84, 0.3, 2.6, 'satcom'],
      ]
    : [
        [0.16, 0.26, 3.4, 'optronic'],
        [0.27, 0.24, 3.9, 'optronic'],
        [0.38, 0.22, 3.0, 'radar'],
        [0.48, 0.2, 3.6, 'comms'],
        [0.57, 0.3, 2.6, 'satcom'],
        [0.7, 0.42, 3.3, 'snorkel'],
      ]
  const headMat = solid(0x24282c, { roughness: 0.45 }, uniforms)
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1620, roughness: 0.08, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.6 })
  const lathe = (pts, mat) => shadowed(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 32), mat))
  // 참고 단면도처럼 마스트마다 모양을 다르게: 아래 덮개(슬리브) + 몸통 + 머리 + 가는 휩 안테나
  for (const [f, r, up, kind] of masts) {
    // 잠항 중에는 마스트를 세일 윗면까지 완전히 내려 덮개 뚜껑만 평평하게 보이게 한다
    const h = mastsUp ? up : 0.06
    const x = sToX(cls, sailS + topRake + (sailChord - topRake) * f)
    const y0 = sailTop - 0.1
    const mast = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.85, h, 28), mastMat))
    mast.position.set(x, y0 + h / 2, 0)
    group.add(mast)
    if (!mastsUp) continue
    const sleeve = lathe([[0.001, 0], [r * 1.3, 0], [r * 1.22, 0.35], [r * 1.02, 0.5], [0.001, 0.5]], mastMat)
    sleeve.position.set(x, y0, 0)
    group.add(sleeve)
    const top = y0 + h
    if (kind === 'optronic') {
      // 센서 머리: 굵어진 원통 + 앞쪽 어두운 창 + 둥근 뚜껑
      const head = lathe([[0.001, 0], [r * 0.85, 0], [r * 1.25, 0.18], [r * 1.25, 0.78], [r * 1.05, 0.95], [0.001, 1.0]], headMat)
      head.position.set(x, top, 0)
      const win = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.27, r * 1.27, 0.26, 24, 1, true, -0.7, 1.4), glassMat)
      win.position.set(x, top + 0.5, 0)
      win.rotation.y = Math.PI / 2
      group.add(head, win)
    } else if (kind === 'radar') {
      // 작은 평판 레이더: 가로 막대 안테나
      const head = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.22), headMat))
      head.position.set(x, top + 0.12, 0)
      const pod = lathe([[0.001, 0], [r * 1.1, 0], [r * 1.1, 0.3], [0.001, 0.42]], headMat)
      pod.position.set(x, top - 0.3, 0)
      group.add(head, pod)
    } else if (kind === 'satcom') {
      const head = lathe([[0.001, 0], [r * 1.35, 0], [r * 1.5, 0.25], [r * 1.2, 0.6], [0.001, 0.72]], headMat)
      head.position.set(x, top, 0)
      group.add(head)
    } else if (kind === 'snorkel') {
      // 굵은 흡기관: 위가 열린 테두리
      const pipe = lathe([[r * 0.95, 0], [r * 1.12, 0], [r * 1.12, 0.9], [r * 1.22, 1.0], [r * 1.22, 1.15], [r * 0.95, 1.15]], headMat)
      pipe.position.set(x, top - 0.4, 0)
      const hole = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 28), new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 1 }))
      hole.rotation.x = -Math.PI / 2
      hole.position.set(x, top + 0.6, 0)
      group.add(pipe, hole)
    } else {
      // 통신 마스트: 가늘어지는 머리 + 휩 안테나
      const head = lathe([[0.001, 0], [r * 1.05, 0], [r * 0.9, 0.5], [r * 0.4, 0.9], [0.001, 0.95]], headMat)
      head.position.set(x, top, 0)
      group.add(head)
    }
    if (kind === 'comms' || kind === 'radar') {
      const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, kind === 'comms' ? 3.2 : 1.8, 8), headMat)
      whip.position.set(x, top + (kind === 'comms' ? 2.4 : 1.1), 0)
      group.add(whip)
    }
  }

  // 함교탑 수평타
  // 부착물은 선체와 같은 타일 도장(같은 색·광택·타일 크기)으로 이어 붙인다
  const tileSize = (Math.PI * D) / around
  const finMat = tileMaterial(1, 1, uniforms)
  const finG = (o) => planarUV(finGeometry(o), tileSize)
  if (cls.sail.planes) {
    for (const side of [1, -1]) {
      // 참고 사진: 세일 앞쪽 1/3, 높이 절반쯤. 시위는 세일 시위의 약 1/4, 밖으로 지름의 약 0.2배
      const g = finG({ root: sailChord * 0.25, tip: sailChord * 0.2, span: sailThick / 2 + D * 0.2, sweep: 0.2, rootDepth: 0 })
      const fin = shadowed(new THREE.Mesh(g, finMat))
      fin.rotation.x = side * (Math.PI / 2)
      fin.position.set(sToX(cls, sailS + sailChord * 0.09), deckAtSail + sailHeight * 0.5, 0)
      group.add(fin)
    }
  }
  if (cls.bowPlanes && typeof cls.bowPlanes === 'object') {
    // 첨단 개념 그림: 함수 아래 옆구리의 작은 수평타
    const s = L * cls.bowPlanes.at
    for (const side of [1, -1]) {
      const phi = side * THREE.MathUtils.degToRad(cls.bowPlanes.phi)
      const r = sectionRadius(cls, s, phi)
      const holder = new THREE.Group()
      const fin = shadowed(new THREE.Mesh(finG({ root: D * 0.26, tip: D * 0.17, span: D * 0.16, sweep: D * 0.08, rootDepth: r * 0.2 }), finMat))
      fin.position.y = r - 0.05
      holder.add(fin)
      holder.rotation.x = phi
      holder.position.set(sToX(cls, s), bowDrop(cls, s), 0)
      group.add(holder)
    }
  } else if (cls.bowPlanes) {
    // 1,800톤급: 선수 상부 트렁크(갑판 덮개) 옆면에 붙은 수평타. 갑판 높이 바로 아래에서 옆으로 뻗는다.
    const s = L * (cls.bowPlaneAt || 0.16)
    const top = prof.deckHeight(s)
    const half = prof.halfWidth(s)
    for (const side of [1, -1]) {
      // 뿌리는 트렁크 옆면에 곧게 붙고(뿌리 필릿 없음), 끝단만 윙팁처럼 둥글게 불룩하다
      const g = finG({ root: D * 0.36, tip: D * 0.25, span: D * 0.3, sweep: D * 0.05, rootDepth: 0.3, rootFillet: 0, tipBulb: 0.6 })
      const fin = shadowed(new THREE.Mesh(g, finMat))
      fin.rotation.x = side * (Math.PI / 2)
      fin.position.set(sToX(cls, s), top - D * 0.06, side * (half - 0.25))
      group.add(fin)
    }
  }

  // 수직발사관 덮개
  const hatchMat = solid(0x34383d, { roughness: 0.62, clearcoat: 0.35, clearcoatRoughness: 0.42, envMapIntensity: 1.05 }, uniforms)
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x0b0d0f, roughness: 0.9 })
  const cols = Math.ceil(cls.vls / cls.vlsRows)
  const vlsStart = sailS + sailChord + 1.6
  const pitch = 1.95
  for (let i = 0; i < cls.vls; i += 1) {
    const col = Math.floor(i / cls.vlsRows)
    const row = i % cls.vlsRows
    const s = vlsStart + col * pitch
    const z = (row - (cls.vlsRows - 1) / 2) * 1.85
    const y = prof.deckHeight(s)
    // 2차 사업 비교도처럼 사각 칸 안에 둥근 덮개
    const seam = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 1.78), seamMat)
    seam.position.set(sToX(cls, s), y + 0.02, z)
    const frame = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 1.66), hatchMat))
    frame.position.set(sToX(cls, s), y + 0.04, z)
    const lid = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.14, 40), hatchMat))
    lid.position.set(sToX(cls, s), y + 0.12, z)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 8, 40), seamMat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(sToX(cls, s), y + 0.09, z)
    if (stealth) {
      // 매끈한 선체에 맞춘 평평한 덮개: 이음선만 보인다.
      const flush = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 6, 40), seamMat)
      flush.rotation.x = Math.PI / 2
      flush.position.set(sToX(cls, s), y - (z * z) / (2 * R) + 0.01, z)
      group.add(flush)
      continue
    }
    group.add(seam, frame, lid, ring)
  }
  const vlsEnd = vlsStart + (cols - 1) * pitch

  // 탈출 해치
  for (const s of [sailS - L * 0.05, vlsEnd + L * 0.07, L * 0.66]) {
    const hatch = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.12, 32), hatchMat))
    hatch.position.set(sToX(cls, s), prof.deckHeight(s) + 0.04, 0)
    group.add(hatch)
  }
  // 구조정 결합 표시: 앞·뒤 탈출 해치 둘레의 흰 고리(서방 잠수함에서 흔히 보이는 갑판 표식)
  const markMat = new THREE.MeshStandardMaterial({ color: 0xa7acae, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3 })
  for (const s of [sailS - L * 0.05, vlsEnd + L * 0.07]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.16, 48), markMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.set(sToX(cls, s), prof.deckHeight(s) + 0.02, 0)
    group.add(ring)
  }
  // 접이식 계선주(볼라드) 두 쌍: 갑판 가장자리 가까이, 낮게
  if (!stealth) {
    for (const s of [L * 0.11, L * 0.8]) {
      for (const side of [1, -1]) {
        for (const ds of [0, 0.9]) {
          const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.32, 16), hatchMat))
          const ss = s + ds
          post.position.set(sToX(cls, ss), prof.deckHeight(ss) + 0.1, side * Math.max(0.6, prof.halfWidth(ss) * 0.7))
          group.add(post)
        }
      }
    }
  }

  // 어뢰관 문(선수 좌우)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })
  const doorGeo = new THREE.RingGeometry(0.34, 0.4, 40)
  const perSide = Math.ceil(cls.tubes / 2)
  if (stealth) {
    // 평평한 함수 앞면에 2줄 × 3
    const rN = hullRadius(cls, 0)
    for (let k = 0; k < cls.tubes; k += 1) {
      const col = k % 3
      const row = Math.floor(k / 3)
      const door = new THREE.Mesh(doorGeo, doorMat)
      door.position.set(L / 2 + 0.02, bowDrop(cls, 0) - rN * 0.12 - row * rN * 0.42, (col - 1) * rN * 0.42)
      door.rotation.y = Math.PI / 2
      door.scale.setScalar(0.85)
      group.add(door)
    }
  }
  for (const side of stealth ? [] : [1, -1]) {
    for (let k = 0; k < perSide; k += 1) {
      // 함수 앞면 아래쪽: 2단으로 쌓고 뒤로 한 칸씩(지름이 작은 함은 문도 작게)
      const col = Math.floor(k / 2)
      const row = k % 2
      const ds = Math.min(1, D / 9.6)
      const s = L * 0.012 + col * 1.3
      const phi = side * (1.7 + row * (0.36 + 0.2 * (1 - ds)))
      const { position, normal } = hullPoint(cls, s, phi, 0.02)
      const door = new THREE.Mesh(doorGeo, doorMat)
      door.position.copy(position)
      door.lookAt(position.clone().add(normal))
      door.scale.set(1.3 * (0.75 + 0.25 * ds), 0.75 + 0.25 * ds, 1)
      group.add(door)
    }
  }

  // 흘수 표시: 용골에서 잰 높이(m)에 맞춰 선수·선미 양舷에 흰 숫자(도크 사진에서 흔히 보이는 표시)
  {
    const marks = [2, 4, 6, 8].filter((d) => d < D - 0.8)
    const texCache = new Map()
    for (const sFrac of [stealth ? 0.15 : 0.07, 0.86]) {
      const s = L * sFrac
      const r0 = hullRadius(cls, s)
      const drop = bowDrop(cls, s)
      for (const d of marks) {
        const y = -R + d
        if (Math.abs(y) > r0 * 0.92) continue
        if (!texCache.has(d)) texCache.set(d, draftMarkTexture(`${d}M`))
        const mat = new THREE.MeshBasicMaterial({ map: texCache.get(d), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, toneMapped: true })
        for (const side of [1, -1]) {
          const phi = side * Math.acos(y / r0)
          const r = sectionRadius(cls, s, phi) + 0.03
          const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72), mat)
          const pos = new THREE.Vector3(sToX(cls, s), r * Math.cos(phi) + drop, r * Math.sin(phi))
          plate.position.copy(pos)
          plate.lookAt(pos.clone().add(new THREE.Vector3(0, Math.cos(phi), Math.sin(phi))))
          group.add(plate)
        }
      }
    }
  }

  // 선수 아래 옆구리 그릴(3,000톤급 진수 사진의 함수 하부 격자 개구부)
  if (!stealth) {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 256
    const g = c.getContext('2d')
    g.fillStyle = '#07090a'
    g.fillRect(0, 0, 64, 256)
    g.fillStyle = '#4a5056'
    for (let k = 1; k < 8; k += 1) g.fillRect(0, k * 32 - 3, 64, 6)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    const grilleMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })
    for (const side of [1, -1]) {
      const a = side * 1.98
      const grille = new THREE.Mesh(hullBand(cls, L * 0.115, L * 0.115 + 1.8, a - side * 0.07, a + side * 0.07, 0.025, 4, 8), grilleMat)
      group.add(grille)
    }
  }

  // 1,800톤급: 옆구리 아래쪽에 길게 붙은 소나 페어링(둥근 막대)
  if (cls.flankFairing) {
    const fr = D * 0.05
    const s0 = L * 0.17
    const s1 = L * 0.64
    const len = s1 - s0
    const fairMat = tileMaterial(4, 1, uniforms)
    for (const side of [1, -1]) {
      const phi = side * 1.98
      const r = hullRadius(cls, (s0 + s1) / 2) + fr * 0.5
      const body = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(fr, len - fr * 2, 8, 24), fairMat))
      body.rotation.z = Math.PI / 2
      body.position.set(sToX(cls, (s0 + s1) / 2), r * Math.cos(phi), r * Math.sin(phi))
      group.add(body)
    }
  }

  // 측면 소나 배열: 검은 줄 대신 선체 위에 낮게 볼록 솟은 긴 덮개 패널(가장자리·양끝은 선체로 스며듦)
  if (cls.flank) {
    const flankMat = solid(0x2a2e33, { roughness: 0.52, clearcoat: 0.3 }, uniforms)
    for (const side of [1, -1]) {
      // 1·2차 측면도의 옆구리 선: 선체 중앙선보다 아래, 함수 뒤에서 기관실 앞까지 길게
      const a = side > 0 ? 1.82 : -1.98
      const band = shadowed(new THREE.Mesh(hullBand(cls, L * 0.17, L * 0.72, a, a + 0.16, D * 0.012, 18, 120, { bulge: true }), flankMat))
      group.add(band)
    }
  }

  // 선미 타
  const tailMat = tileMaterial(1, 1, uniforms)
  const finS = L * (cls.tailAt || 0.905)
  const rAt = hullRadius(cls, finS)
  const spanOut = tail === 'x' ? D * 0.38 : D * 0.32
  const tailThick = tail === 'x' ? NACA_0020 : NACA_0018
  for (const deg of tailAngles(tail)) {
    // 사용자 지정 익형: 十자타 NACA 0018, X타 NACA 0020. 뿌리 필릿 없이 익형 그대로 선체에 꽂는다.
    // 안정판(앞 62%) + 타판(뒤 35%), 사이에 경첩 틈
    const planform = stealth
      ? { root: D * 0.46, tip: D * 0.3, span: D * 0.42, sweep: D * 0.2, rootDepth: rAt * 0.95, thick: tailThick }
      : { root: D * 0.5, tip: D * 0.34, span: spanOut, sweep: D * 0.1, rootDepth: rAt * 0.95, thick: tailThick }
    const holder = new THREE.Group()
    const fixed = shadowed(new THREE.Mesh(finG({ ...planform, u0: 0, u1: 0.62 }), tailMat))
    const flap = shadowed(new THREE.Mesh(finG({ ...planform, u0: 0.645, u1: 1 }), tailMat))
    fixed.position.set(0, rAt, 0)
    flap.position.set(0, rAt, 0)
    holder.add(fixed, flap)
    holder.rotation.x = THREE.MathUtils.degToRad(deg)
    holder.position.x = sToX(cls, finS)
    group.add(holder)
  }

  // 고정 수직안정판(X타 위쪽, 차세대 개념도)
  if (tail === 'x' && cls.fixedFin) {
    const ahead = (cls.dorsalAhead || 0) * L
    const rFin = hullRadius(cls, finS - ahead)
    const fin = shadowed(new THREE.Mesh(finG({ root: D * 0.42, tip: D * 0.3, span: D * (stealth ? 0.3 : 0.36), sweep: D * 0.1, rootDepth: rFin * 0.95, thick: tailThick }), tailMat))
    fin.position.set(sToX(cls, finS - ahead) + D * 0.05, rFin, 0)
    group.add(fin)
  }

  // 추진기
  const spinner = new THREE.Group()
  const sternX = sToX(cls, L)
  const bronze = new THREE.MeshPhysicalMaterial({ color: 0x7f6446, metalness: 0.9, roughness: 0.4, clearcoat: 0.15, envMapIntensity: 1.1 })
  addCaustics(bronze, uniforms)
  if (cls.propulsor === 'pumpjet') {
    const ductR = R * 0.4
    const ductLen = D * 0.48
    const duct = shadowed(new THREE.Mesh(ductGeometry(ductR, ductLen, 0.16), tailMat))
    duct.position.x = sternX - ductLen * 0.15
    group.add(duct)
    for (let k = 0; k < 11; k += 1) {
      const vane = new THREE.Mesh(new THREE.BoxGeometry(ductLen * 0.32, ductR, 0.07), tailMat)
      const holder = new THREE.Group()
      vane.position.y = ductR * 0.5
      vane.rotation.x = 0.25
      holder.add(vane)
      holder.rotation.x = (k / 11) * Math.PI * 2
      holder.position.x = sternX + ductLen * 0.12
      group.add(holder)
    }
    for (let k = 0; k < 9; k += 1) {
      const blade = new THREE.Mesh(propBladeGeometry({ hub: R * 0.1, tip: ductR * 0.97, pitch: ductR * 3.2, skew: 0.35, chordMax: ductR * 0.42, thick: 0.08 }), bronze)
      blade.rotation.x = (k / 9) * Math.PI * 2
      spinner.add(blade)
    }
    spinner.position.x = sternX - ductLen * 0.25
    const cone = shadowed(new THREE.Mesh(new THREE.ConeGeometry(R * 0.11, ductLen * 0.75, 32), tailMat))
    cone.rotation.z = Math.PI / 2
    cone.position.x = sternX - ductLen * 0.5
    group.add(cone)
  } else {
    const tipR = R * 0.43
    for (let k = 0; k < 7; k += 1) {
      const blade = shadowed(new THREE.Mesh(propBladeGeometry({ hub: R * 0.11, tip: tipR, pitch: tipR * 2.4, skew: 0.55, chordMax: tipR * 0.62, thick: 0.08 }), bronze))
      blade.rotation.x = (k / 7) * Math.PI * 2
      spinner.add(blade)
    }
    const hub = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.12, R * 0.09, 1.3, 32), bronze))
    hub.rotation.z = Math.PI / 2
    spinner.add(hub)
    // 보스 캡: 날개 뒤에서 원뿔처럼 모이는 유선형
    const hr = R * 0.12
    const cap = shadowed(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [hr, 0], [hr * 0.97, hr * 0.5], [hr * 0.78, hr * 1.1], [hr * 0.42, hr * 1.55], [0.001, hr * 1.75]].map(([a, b]) => new THREE.Vector2(a, b)), 40), bronze))
    cap.rotation.z = Math.PI / 2
    cap.position.x = -0.65
    spinner.add(cap)
    spinner.position.x = sternX - 0.9
  }
  group.add(spinner)

  // 추진기 뒤 기포(수중 모드에서만 보임)
  const bubbleCount = 260
  const bubblePos = new Float32Array(bubbleCount * 3)
  const bubbleSeed = new Float32Array(bubbleCount * 3)
  for (let i = 0; i < bubbleCount; i += 1) {
    bubbleSeed[i * 3] = Math.random()
    bubbleSeed[i * 3 + 1] = Math.random() * Math.PI * 2
    bubbleSeed[i * 3 + 2] = 0.3 + Math.random() * 0.7
  }
  const bubbleGeo = new THREE.BufferGeometry()
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3))
  const bubbles = new THREE.Points(bubbleGeo, new THREE.PointsMaterial({ size: 0.22, map: bubbleTexture(), transparent: true, opacity: 0.5, depthWrite: false, color: 0xd8f4ff }))
  bubbles.frustumCulled = false
  bubbles.userData = { seed: bubbleSeed, origin: sternX - 1.5, radius: R * 0.3 }
  group.add(bubbles)

  // 구획 표시(평소 숨김)
  const bands = new THREE.Group()
  bands.visible = false
  for (const [label, a, b, color] of cls.compartments) {
    const band = new THREE.Mesh(
      hullBand(cls, Math.max(a * L, 0.2), Math.min(b * L, L - 0.2), 0, Math.PI * 2, 0.12, 96, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
    )
    band.userData = { label, s: ((a + b) / 2) * L }
    bands.add(band)
  }
  group.add(bands)

  return { group, spinner, bands, bubbles, cls, tail, top: sailTop + 1.5 }
}
