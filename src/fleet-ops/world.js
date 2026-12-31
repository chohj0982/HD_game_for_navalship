// 3D 작전 해역: 바다·섬·육각 격자·함정·연출·카메라·터치 입력.
import * as THREE from 'three'
import { elevationAt } from '../seafloor/korea-seas.js'
import { landColor } from '../seafloor/paint.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildSubmarine } from '../submarine/build.js'
import { SUB_CLASSES } from '../submarine/classes.js'
import { softDot } from '../submarine/textures.js'
import { HULLS } from './data.js'
import { SQRT3, cellCenter, fromAxial, key, neighbors } from './hex.js'
import { buildCargo } from './ships3d.js'
import { buildWarship } from './warship.js'
import { AUX_TYPES, buildAuxShip } from './auxships.js'
import { buildTerrain } from './terrain.js'
import { buildSubLite } from './subLite.js'
import { cachedModel, counterpart, disposeTree, mergeStatic } from './optimize.js'
import { depthCharges, heloSortie } from './asw.js'
import { patrolPlaneRun } from './mpa.js'
import { buildAircraft } from './aircraft.js'
import { breakApart, damageFx, debris, fireball, jolt, plume, puffs, shockRing, sinkBurning, sinkSub } from './wreck.js'
import { asmPath, bmPath, flyMissile, samPath } from './missile.js'
import { buildNavalBase, waveFlag } from './navalbase.js'
import { SEABED_Y, buildSeabed, makeWreck } from './underwater.js'
import { launchTorpedo } from './torpedo.js'

export const HEX = 10

const subUniforms = { uTime: { value: 0 }, uCaustic: { value: 0 } }
let dot = null
const dotTex = () => (dot ||= softDot(64))

// ── 바다 ──────────────────────────────────────────────
const oceanVert = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const oceanFrag = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform vec3 uSunDir;
uniform sampler2D uShore;
uniform vec4 uShoreRect;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorld;

vec2 wave(vec2 p, vec2 dir, float freq, float speed, float amp) {
  float ph = dot(p, dir) * freq + uTime * speed;
  return dir * cos(ph) * freq * amp;
}
void main() {
  vec2 p = vWorld.xz;
  vec2 g = vec2(0.0);
  g += wave(p, normalize(vec2(1.0, 0.35)), 0.11, 1.3, 0.55);
  g += wave(p, normalize(vec2(-0.4, 1.0)), 0.17, 1.7, 0.33);
  g += wave(p, normalize(vec2(0.8, -0.7)), 0.31, 2.4, 0.16);
  g += wave(p, normalize(vec2(-1.0, -0.2)), 0.63, 3.1, 0.07);
  g += wave(p, normalize(vec2(0.25, 0.95)), 1.21, 4.3, 0.035);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 4.0);
  vec2 suv = (p - uShoreRect.xy) / uShoreRect.zw;
  float shore = 0.0;
  suv.y = 1.0 - suv.y;
  if (suv.x > 0.0 && suv.x < 1.0 && suv.y > 0.0 && suv.y < 1.0) shore = texture2D(uShore, suv).r;
  vec3 base = mix(uDeep, uShallow, smoothstep(0.0, 1.0, shore) * 0.7);
  vec3 col = mix(base, uSky, 0.08 + fres * 0.55);
  vec3 h = normalize(uSunDir + viewDir);
  float spec = pow(max(dot(n, h), 0.0), 220.0);
  col += vec3(1.0, 0.95, 0.85) * spec * 1.6;
  // 해안 포말
  float foam = smoothstep(0.62, 0.9, shore) * (0.55 + 0.45 * sin(uTime * 1.6 + p.x * 0.4 + p.y * 0.3));
  col = mix(col, vec3(0.92, 0.97, 1.0), foam * 0.55);
  if (cameraPosition.y < 0.0) {
    // 물속에서 올려다본 수면: 출렁이는 밝은 천장
    float rip = 0.5 + 0.5 * sin(g.x * 9.0 + uTime * 1.3) * cos(g.y * 9.0 - uTime);
    float up = pow(max(dot(normalize(cameraPosition - vWorld), vec3(0.0, -1.0, 0.0)), 0.0), 2.0);
    col = mix(vec3(0.10, 0.42, 0.55), vec3(0.78, 0.95, 1.0), clamp(up * 0.9 + rip * 0.25, 0.0, 1.0));
  }
  float d = length(cameraPosition - vWorld);
  float fog = smoothstep(uFogNear, uFogFar, d);
  gl_FragColor = vec4(mix(col, uFogColor, fog), 1.0);
  #include <colorspace_fragment>
}`

function shoreTexture(mission) {
  const pad = mission.real ? HEX * 14 : HEX * 3
  const w = HEX * SQRT3 * (mission.cols + 0.5) + pad * 2
  const h = HEX * 1.5 * (mission.rows - 1) + HEX * 2 + pad * 2
  const canvas = document.createElement('canvas')
  canvas.width = mission.real ? 768 : 512
  canvas.height = Math.round((canvas.width * h) / w)
  const g = canvas.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, canvas.width, canvas.height)
  const sx = canvas.width / w
  // 실제 해역: 공개 수심을 화소마다 읽어 얕을수록 밝게(바다 셰이더가 얕은 물빛으로 칠한다). 육지는 지형 메시가 그린다.
  if (mission.real) {
    const img = g.createImageData(canvas.width, canvas.height)
    for (let py = 0; py < canvas.height; py += 1) for (let px = 0; px < canvas.width; px += 1) {
      const { lon, lat } = worldToLonLat(mission, px / sx - pad, py / sx - HEX - pad)
      const e = elevationAt(lon, lat)
      // 텍스처 끝에서는 바깥 바다색으로 자연스럽게 사라지게
      const edge = Math.min(px, py, canvas.width - 1 - px, canvas.height - 1 - py) / (HEX * 4 * sx)
      const v = (e >= 0 ? 1 : Math.max(0, Math.min(1, 1 - Math.log10(Math.max(8, -e) / 8) / 2.8))) * Math.min(1, edge)
      const i = (py * canvas.width + px) * 4
      img.data[i] = Math.round(v * 235)
      img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
    const tex = new THREE.CanvasTexture(canvas)
    return { tex, rect: new THREE.Vector4(-pad, -HEX - pad, w, h) }
  }
  for (const k of mission.land) {
    const [c, r] = k.split(',').map(Number)
    const { x, z } = cellCenter({ c, r }, HEX)
    const px = (x + pad) * sx
    const pz = (z + HEX + pad) * sx
    const grad = g.createRadialGradient(px, pz, 0, px, pz, HEX * 2.1 * sx)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.45, 'rgba(255,255,255,.85)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.globalCompositeOperation = 'lighten'
    g.fillRect(px - HEX * 2.2 * sx, pz - HEX * 2.2 * sx, HEX * 4.4 * sx, HEX * 4.4 * sx)
  }
  const tex = new THREE.CanvasTexture(canvas)
  return { tex, rect: new THREE.Vector4(-pad, -HEX - pad, w, h) }
}

export function makeOcean(size = 1600) {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color('#0a3d5a') },
    uShallow: { value: new THREE.Color('#2aa3a8') },
    uSky: { value: new THREE.Color('#b9dcef') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.75, 0.3).normalize() },
    uShore: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) },
    uShoreRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    uFogColor: { value: new THREE.Color('#9cc7de') },
    uFogNear: { value: 380 },
    uFogFar: { value: 900 },
  }
  uniforms.uShore.value.needsUpdate = true
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ uniforms, vertexShader: oceanVert, fragmentShader: oceanFrag, side: THREE.DoubleSide }))
  mesh.rotation.x = -Math.PI / 2
  mesh.receiveShadow = false
  return { mesh, uniforms }
}

function skyDome() {
  const geo = new THREE.SphereGeometry(1800, 32, 16)
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color('#3f86c0') }, uHorizon: { value: new THREE.Color('#cfe6f2') }, uSun: { value: new THREE.Vector3(0.4, 0.75, 0.3).normalize() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; varying vec3 vDir;
      void main(){ float h = max(vDir.y, 0.0); vec3 c = mix(uHorizon, uTop, pow(h, 0.55));
      float s = pow(max(dot(vDir, uSun), 0.0), 64.0); c += vec3(1.0,0.9,0.7) * s * 0.8;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      }`,
  })
  return new THREE.Mesh(geo, material)
}

// ── 섬 ────────────────────────────────────────────────
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** 실제 해역 작전의 월드 좌표(x, z) → 경위도. sea-missions.js의 칸 중심 계산과 같은 비례다. */
function worldToLonLat(mission, x, z) {
  const r = mission.real
  const u = (x + (HEX * SQRT3) / 2) / (HEX * SQRT3 * (mission.cols + 0.5))
  const v = (z + HEX) / (HEX * (1.5 * (mission.rows - 1) + 2))
  return { lon: r.west + (r.east - r.west) * u, lat: r.north - (r.north - r.south) * v }
}

/** 실제 해역: 공개 고도 자료로 만든 해안·산지 지형 메시(해안선이 육각 칸이 아니라 실제 모양을 따른다). */
function realTerrain(mission) {
  const pad = HEX * 14 // 작전 구역 밖까지 넉넉히: 지형 끝선이 화면에 안 보이게
  const x0 = -pad
  const z0 = -HEX - pad
  const w = HEX * SQRT3 * (mission.cols + 0.5) + pad * 2
  const h = HEX * 1.5 * (mission.rows - 1) + HEX * 2 + pad * 2
  const nx = Math.round(w / 1.8)
  const nz = Math.round(h / 1.8)
  const geo = new THREE.PlaneGeometry(w, h, nx, nz).rotateX(-Math.PI / 2)
  geo.translate(x0 + w / 2, 0, z0 + h / 2)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const sand = new THREE.Color('#d8c690')
  const tmp = new THREE.Color()
  let any = false
  for (let i = 0; i < pos.count; i += 1) {
    const { lon, lat } = worldToLonLat(mission, pos.getX(i), pos.getZ(i))
    const e = elevationAt(lon, lat)
    let y
    // 해수면에서 높이가 끊기지 않게(해안선이 칸 계단이 아니라 매끈한 곡선이 되도록)
    if (e > 0) {
      any = true
      y = Math.sqrt(e / 1500) * 9
      const c = landColor(e)
      tmp.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.86)
      if (e < 30) tmp.lerp(sand, 1 - e / 30)
    } else {
      y = -Math.sqrt(Math.min(200, -e) / 200) * 4
      tmp.copy(sand).multiplyScalar(0.7)
    }
    pos.setY(i, y)
    colors.set([tmp.r, tmp.g, tmp.b], i * 3)
  }
  if (!any) return null
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }))
  mesh.receiveShadow = true // 그림자를 드리우진 않는다(큰 지형의 그림자 패스를 아껴 모바일 부담을 줄임)
  return mesh
}

// ── 부표·항구 ──────────────────────────────────────────
/** 함정 모델 안 수직발사관 묶음의 위치(모델 좌표)와 셀 배치 */
function vlsSpotsOf(model) {
  model.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert()
  const out = []
  model.traverse((n) => {
    if (n.name !== 'vls' || !n.userData.vls) return
    const p = new THREE.Vector3(0, 0.37, 0).applyMatrix4(n.matrixWorld).applyMatrix4(inv)
    out.push({ x: p.x, y: p.y, z: p.z, ...n.userData.vls })
  })
  return out
}

function textTag(text, color) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const g = canvas.getContext('2d')
  g.fillStyle = 'rgba(8,24,38,.78)'
  g.beginPath()
  g.roundRect(4, 8, 504, 80, 40)
  g.fill()
  g.lineWidth = 5
  g.strokeStyle = color
  g.stroke()
  g.fillStyle = color
  g.font = 'bold 44px sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 256, 50)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }))
  sprite.renderOrder = 20
  sprite.scale.set(28, 5.25, 1)
  return sprite
}

function labelSprite(text, color = '#ffffff', bg = 'rgba(8,24,38,.75)') {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const g = canvas.getContext('2d')
  g.fillStyle = bg
  g.beginPath()
  g.arc(64, 64, 54, 0, Math.PI * 2)
  g.fill()
  g.lineWidth = 8
  g.strokeStyle = color
  g.stroke()
  g.fillStyle = color
  g.font = 'bold 64px sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 64, 68)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }))
  sprite.renderOrder = 20
  return sprite
}

/** 지명 표지(섬은 흰 글씨, 해저 지형은 하늘색 기울임). */
function nameSprite(text, kind) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const g = canvas.getContext('2d')
  const under = kind !== 'island'
  g.font = `${under ? 'italic 600' : '800'} 54px system-ui, sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 10
  g.strokeStyle = 'rgba(2,18,30,.75)'
  g.strokeText(text, 256, 50)
  g.fillStyle = under ? '#bfe9ff' : '#ffffff'
  g.fillText(text, 256, 50)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, opacity: under ? 0.75 : 0.95 }))
  sprite.renderOrder = 19
  sprite.scale.set(22, 4.1, 1)
  return sprite
}

function buoyModel() {
  const g = new THREE.Group()
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 2.2, 16), new THREE.MeshStandardMaterial({ color: '#f2c84b', roughness: 0.5 }))
  body.position.y = 0.6
  g.add(body)
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 12), new THREE.MeshStandardMaterial({ color: '#2b2f33' }))
  top.position.y = 2.9
  g.add(top)
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff4c2' }))
  lamp.position.y = 4.3
  g.add(lamp)
  g.traverse((n) => { n.castShadow = true })
  return g
}

function hexRing(inner, outer) {
  return new THREE.RingGeometry(HEX * inner, HEX * outer, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2)
}

// ── 세계 ──────────────────────────────────────────────
export class World {
  constructor(canvas, overlay, { onPick, onHover, onCommand, onBox } = {}) {
    this.canvas = canvas
    this.overlay = overlay
    this.onPick = onPick
    this.onHover = onHover
    this.onCommand = onCommand
    this.onBox = onBox
    this.mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.mobile ? 1.5 : 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = !this.mobile
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.Fog('#9cc7de', 380, 900)
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.4
    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 4000)
    this.sky = skyDome()
    this.scene.add(this.sky)
    const hemi = new THREE.HemisphereLight('#dff1ff', '#1b4a63', 0.65)
    this.scene.add(hemi)
    this.sun = new THREE.DirectionalLight('#fff2dc', 3.0)
    this.sun.position.set(160, 260, 120)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(this.mobile ? 1024 : 4096, this.mobile ? 1024 : 4096) // PC는 선체 그림자를 더 또렷하게
    Object.assign(this.sun.shadow.camera, { left: -180, right: 180, top: 140, bottom: -140, near: 50, far: 700 })
    this.sun.shadow.bias = -0.0006
    this.scene.add(this.sun)
    this.scene.add(this.sun.target)
    const ocean = makeOcean()
    this.ocean = ocean
    this.scene.add(ocean.mesh)
    this.mapGroup = new THREE.Group()
    this.scene.add(this.mapGroup)
    this.unitGroup = new THREE.Group()
    this.scene.add(this.unitGroup)
    this.fxGroup = new THREE.Group()
    this.scene.add(this.fxGroup)
    this.units = new Map()
    this.effects = []
    this.clock = new THREE.Clock()
    this.target = new THREE.Vector3(0, 0, 0)
    this.view = { dist: 260, tilt: 0.95, yaw: 0 }
    this.camAnim = null
    this.showcase = false
    this.raycaster = new THREE.Raycaster()
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    this.bindInput()
    this.resize()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas.parentElement)
    this.running = true
    const loop = () => {
      if (!this.running) return
      this.raf = requestAnimationFrame(loop)
      this.frame()
    }
    loop()
  }

  dispose() {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.renderer.dispose()
    this.overlay.innerHTML = ''
  }

  resize() {
    const el = this.canvas.parentElement
    const w = el.clientWidth || innerWidth
    const h = el.clientHeight || innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.applyShift()
    this.fit()
  }

  /** 화면 아래를 가리는 패널이 있을 때 그림 중심을 위로 올린다(0~0.4, 화면 높이 비율). */
  setViewShift(fraction) {
    this.shift = fraction
    this.applyShift()
  }

  applyShift() {
    const el = this.canvas.parentElement
    const w = el.clientWidth || innerWidth
    const h = el.clientHeight || innerHeight
    if (this.shift) this.camera.setViewOffset(w, h, 0, h * this.shift, w, h)
    else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
  }

  // ── 지도 ──
  setMission(mission) {
    this.mission = mission
    this.camMode = 'normal'
    this.follow = null
    if (this.mineGroup) this.setMines([])
    if (this.buoyFieldGroup) this.setSonobuoys([])
    disposeTree(this.mapGroup)
    this.mapGroup.clear()
    this.ocean.uniforms.uShore.value?.dispose?.()
    const shore = shoreTexture(mission)
    this.ocean.uniforms.uShore.value = shore.tex
    this.ocean.uniforms.uShoreRect.value = shore.rect
    if (mission.real) {
      // 실제 해역: 해안·산지는 공개 고도 자료 지형, 격자보다 작은 섬(울릉도·독도 등)만 칸 지형으로
      const terrain = realTerrain(mission)
      if (terrain) this.mapGroup.add(terrain)
      const tiny = new Set((mission.islands ?? []).filter((i) => i.unresolved).map((i) => `${i.c},${i.r}`))
      this.terrain = buildTerrain({ ...mission, land: mission.land.filter((k) => tiny.has(k)) }, HEX, this.mobile ? 'low' : 'high')
    } else {
      // 해군기지 안벽·방파제 칸은 섬이 아니라 항만 시설로 그린다
      const built = mission.harbor ? new Set([...mission.harbor.quay, ...mission.harbor.breakwater]) : new Set()
      this.terrain = buildTerrain({ ...mission, land: mission.land.filter((k) => !built.has(k)) }, HEX, this.mobile ? 'low' : 'high')
    }
    this.mapGroup.add(this.terrain)
    this.seabed = buildSeabed(mission, HEX, this.mobile ? 'low' : 'high')
    this.mapGroup.add(this.seabed)
    this.wrecks = new THREE.Group()
    this.mapGroup.add(this.wrecks)
    this.navalBase = null
    if (mission.harbor) {
      this.navalBase = buildNavalBase(mission.harbor, HEX)
      this.mapGroup.add(this.navalBase)
      const q = cellCenter({ c: 0, r: 5 }, HEX)
      const tag = textTag(`⚓ ${mission.harbor.name}`, '#9fe2ff')
      tag.position.set(q.x, 18, q.z)
      this.mapGroup.add(tag)
    }
    // 격자선
    const pts = []
    const landSet = new Set(mission.land)
    for (let r = 0; r < mission.rows; r += 1) for (let c = 0; c < mission.cols; c += 1) {
      if (landSet.has(`${c},${r}`)) continue
      const { x, z } = cellCenter({ c, r }, HEX)
      for (let i = 0; i < 6; i += 1) {
        const a0 = Math.PI / 6 + (i * Math.PI) / 3
        const a1 = a0 + Math.PI / 3
        pts.push(x + Math.cos(a0) * HEX, 0.15, z + Math.sin(a0) * HEX, x + Math.cos(a1) * HEX, 0.15, z + Math.sin(a1) * HEX)
      }
    }
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    this.grid = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: '#e6f6ff', transparent: true, opacity: 0.16, depthWrite: false }))
    this.mapGroup.add(this.grid)
    // 지도 테두리(작전 구역)
    const max = cellCenter({ c: mission.cols - 1, r: mission.rows - 1 }, HEX)
    this.bounds = { minX: -HEX, maxX: max.x + HEX * 1.8, minZ: -HEX, maxZ: max.z + HEX }
    this.center = new THREE.Vector3((this.bounds.minX + this.bounds.maxX) / 2, 0, (this.bounds.minZ + this.bounds.maxZ) / 2)
    // 넓은 지도 전체에 그림자가 닿게 해 그림자 범위를 지도 크기에 맞춘다
    const hw = (this.bounds.maxX - this.bounds.minX) / 2 + 30
    const hh = (this.bounds.maxZ - this.bounds.minZ) / 2 + 30
    Object.assign(this.sun.shadow.camera, { left: -hw, right: hw, top: hh, bottom: -hh })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.target.position.copy(this.center)
    this.sun.position.copy(this.center).add(new THREE.Vector3(160, 260, 120))
    this.target.copy(this.center)
    this.target.z += HEX * 1.4
    this.sun.target.position.copy(this.center)
    this.sun.position.copy(this.center).add(new THREE.Vector3(160, 260, 120))
    // 부표
    this.buoys = new Map()
    for (const b of mission.buoys ?? []) {
      const { x, z } = cellCenter(b, HEX)
      const g = buoyModel()
      g.position.set(x, 0, z)
      const ring = new THREE.Mesh(new THREE.RingGeometry(HEX * 2.32, HEX * 2.46, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2c84b', transparent: true, opacity: 0.5, depthWrite: false }))
      ring.position.set(x, 0.12, z)
      const label = labelSprite(b.label, '#f2c84b')
      label.scale.set(7, 7, 1)
      label.position.set(x, 11, z)
      this.mapGroup.add(g, ring, label)
      this.buoys.set(b.label, { model: g, ring, label })
    }
    this.rescueMarks = new Map()
    for (const p of mission.rescue ?? []) {
      const { x, z } = cellCenter(p, HEX)
      const raft = new THREE.Group()
      const tube = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.6, 10, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff7a2f', roughness: 0.6 }))
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 12), new THREE.MeshStandardMaterial({ color: '#ff9a4d', roughness: 0.7 }))
      canopy.position.y = 1.2
      raft.add(tube, canopy)
      raft.position.set(x, 0.3, z)
      raft.traverse((n) => { n.castShadow = true })
      const ring = new THREE.Mesh(new THREE.RingGeometry(HEX * 2.32, HEX * 2.46, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff9a4d', transparent: true, opacity: 0.6, depthWrite: false }))
      ring.position.set(x, 0.12, z)
      const label = labelSprite(p.label, '#ff9a4d')
      label.scale.set(7, 7, 1)
      label.position.set(x, 10, z)
      this.mapGroup.add(raft, ring, label)
      this.rescueMarks.set(p.label, { raft, ring, label })
    }
    // 실제 해역: 섬·해저 지형 이름
    for (const f of mission.labels ?? []) {
      const at = mission.islands?.find((i) => i.name === f.name) ?? f.at
      const { x, z } = cellCenter(at, HEX)
      const tag = nameSprite(f.name, f.kind)
      tag.position.set(x, f.kind === 'island' ? 13 : 3.5, z + (f.kind === 'island' ? 0 : HEX * 0.55))
      this.mapGroup.add(tag)
    }
    if (mission.port) {
      const { x, z } = cellCenter(mission.port, HEX)
      const pier = new THREE.Mesh(new THREE.BoxGeometry(HEX * 0.8, 2, HEX * 1.6), new THREE.MeshStandardMaterial({ color: '#b8b2a4', roughness: 0.9 }))
      pier.position.set(x + HEX * 0.95, 0.6, z)
      pier.castShadow = true
      const ring = new THREE.Mesh(hexRing(0.8, 1.0), new THREE.MeshBasicMaterial({ color: '#7fe3c7', transparent: true, opacity: 0.7, depthWrite: false }))
      ring.position.set(x, 0.14, z)
      const label = labelSprite('★', '#7fe3c7')
      label.scale.set(7, 7, 1)
      label.position.set(x, 10, z)
      this.mapGroup.add(pier, ring, label)
    }
    // 하이라이트 계층
    this.layers = {}
    const makeLayer = (name, geo, opacity, max = Math.max(140, mission.cols * mission.rows)) => {
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false }), max)
      mesh.count = 0
      mesh.renderOrder = 5
      mesh.frustumCulled = false
      this.mapGroup.add(mesh)
      this.layers[name] = mesh
    }
    makeLayer('fog', new THREE.CircleGeometry(HEX * 0.995, 6, Math.PI / 6).rotateX(-Math.PI / 2), 0.26, mission.cols * mission.rows)
    makeLayer('threat', new THREE.CircleGeometry(HEX * 0.97, 6, Math.PI / 6).rotateX(-Math.PI / 2), 0.2, mission.cols * mission.rows)
    makeLayer('fill', new THREE.CircleGeometry(HEX * 0.9, 6, Math.PI / 6).rotateX(-Math.PI / 2), 0.3)
    makeLayer('ring', hexRing(0.8, 0.96), 0.95)
    this.fit()
  }

  setLayer(name, cells, color, y = 0.2) {
    const mesh = this.layers?.[name]
    if (!mesh) return
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    mesh.count = Math.min(cells.length, mesh.instanceMatrix.count)
    cells.slice(0, mesh.count).forEach((cell, i) => {
      const { x, z } = cellCenter(cell, HEX)
      m.makeTranslation(x, y + (name === 'ring' ? 0.05 : 0), z)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c.set(cell.color ?? color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  setStorm(on) {
    this.stormOn = on
    const u = this.ocean.uniforms
    u.uDeep.value.set(on ? '#0b2a36' : '#0a3d5a')
    u.uSky.value.set(on ? '#6f8794' : '#b9dcef')
    u.uFogColor.value.set(on ? '#56707e' : '#9cc7de')
    u.uFogNear.value = on ? 160 : 380
    u.uFogFar.value = on ? 520 : 900
    this.scene.fog.color.set(u.uFogColor.value)
    this.scene.fog.near = u.uFogNear.value
    this.scene.fog.far = u.uFogFar.value
    this.sun.intensity = on ? 1.1 : 3.0
    if (on && !this.rain) {
      const n = 900
      const pos = new Float32Array(n * 6)
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#cfe3ee', transparent: true, opacity: 0.35, depthWrite: false }))
      this.rain.frustumCulled = false
      this.rain.userData.drops = Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * 300, y: Math.random() * 120, z: (Math.random() - 0.5) * 220 }))
      this.scene.add(this.rain)
    }
    if (this.rain) this.rain.visible = on
  }

  updateRain(dt) {
    if (!this.rain?.visible) return
    const pos = this.rain.geometry.attributes.position.array
    this.rain.userData.drops.forEach((d, i) => {
      d.y -= dt * 140
      if (d.y < 0) d.y += 120
      const x = this.target.x + d.x
      const z = this.target.z + d.z
      pos.set([x, d.y, z, x - 1.2, d.y + 5, z + 0.6], i * 6)
    })
    this.rain.geometry.attributes.position.needsUpdate = true
  }

  setRescued(rescued) {
    for (const [label, m] of this.rescueMarks ?? []) {
      const done = Boolean(rescued[label])
      m.ring.material.color.set(done ? '#7fe3c7' : '#ff9a4d')
      m.raft.visible = !done
      m.label.material.opacity = done ? 0.35 : 1
    }
  }

  /** 기뢰 표시: 육각 칸 가운데 작은 계류 기뢰(아군만 보이는 표식). */
  setMines(mines = []) {
    if (!this.mineGroup) {
      this.mineGroup = new THREE.Group()
      this.scene.add(this.mineGroup)
      this.mineGeo = new THREE.SphereGeometry(0.55, 12, 8)
      this.mineMat = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.5, metalness: 0.3 })
      this.hornGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.5, 5)
      this.hornMat = new THREE.MeshStandardMaterial({ color: '#d1a23a' })
    }
    const sig = mines.map((m) => `${m.c},${m.r},${m.side}`).join('|')
    if (sig === this.mineSig) return
    this.mineSig = sig
    this.mineGroup.clear()
    for (const m of mines) {
      if (m.side !== 'blue') continue
      const p = this.cellPos(m, 0.25)
      const g = new THREE.Group()
      g.add(new THREE.Mesh(this.mineGeo, this.mineMat))
      for (const r of [0, Math.PI / 2]) {
        const h = new THREE.Mesh(this.hornGeo, this.hornMat)
        h.rotation.z = r
        g.add(h)
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.25, 24), new THREE.MeshBasicMaterial({ color: '#d6a8ff', transparent: true, opacity: 0.8, side: THREE.DoubleSide }))
      ring.rotation.x = -Math.PI / 2
      ring.position.y = -0.2
      g.add(ring)
      g.position.copy(p)
      this.mineGroup.add(g)
    }
  }

  /** 화면 사각형 안에 보이는 함 id 목록(박스 선택) */
  unitsInRect(x0, y0, x1, y1) {
    const rect = this.canvas.getBoundingClientRect()
    const v = new THREE.Vector3()
    const out = []
    for (const [id, entry] of this.units) {
      if (!entry.holder.visible) continue
      v.setFromMatrixPosition(entry.holder.matrixWorld)
      v.project(this.camera)
      const sx = rect.left + ((v.x + 1) / 2) * rect.width
      const sy = rect.top + ((1 - v.y) / 2) * rect.height
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) out.push(id)
    }
    return out
  }

  /** 레이더·소나·무장 사거리 원: [{cell, range(칸), color, fill}] */
  setRanges(list = []) {
    if (!this.rangeGroup) {
      this.rangeGroup = new THREE.Group()
      this.scene.add(this.rangeGroup)
    }
    const sig = list.map((r) => `${r.cell.c},${r.cell.r},${r.range},${r.color}`).join('|')
    if (sig === this.rangeSig) return
    this.rangeSig = sig
    for (const c of this.rangeGroup.children) c.geometry.dispose()
    this.rangeGroup.clear()
    const step = HEX * SQRT3
    for (const [i, r] of list.entries()) {
      if (!(r.range > 0)) continue
      const { x, z } = cellCenter(r.cell, HEX)
      const R = r.range * step + step * 0.45
      const ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.45, R + 0.45, 120), new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.85, depthWrite: false }))
      ring.rotation.x = -Math.PI / 2
      ring.position.set(x, 0.45 + i * 0.02, z)
      ring.renderOrder = 5
      this.rangeGroup.add(ring)
      if (r.fill) {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 120), new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.06, depthWrite: false }))
        disc.rotation.x = -Math.PI / 2
        disc.position.set(x, 0.4 + i * 0.02, z)
        this.rangeGroup.add(disc)
      }
    }
  }

  setBuoyOwners(owner) {
    if (!this.buoys) return
    for (const [label, b] of this.buoys) {
      const side = owner[label]
      const color = side === 'blue' ? '#5fc3ff' : side === 'red' ? '#ff6b5e' : '#f2c84b'
      b.ring.material.color.set(color)
      b.ring.material.opacity = side ? 0.95 : 0.5
    }
  }

  // ── 함정 ──
  modelFor(unit) {
    const holder = new THREE.Group()
    let model
    let scale
    let y = 0
    let subY = null
    if (unit.static) {
      model = cachedModel('base', () => mergeStatic(buildBase()))
      scale = 1
    } else if (unit.hull === 'cargo') {
      model = cachedModel('cargo', () => mergeStatic(buildCargo()))
      scale = 13.5 / 150
    } else if (HULLS[unit.hull].kind === 'sub') {
      const cls = SUB_CLASSES[HULLS[unit.hull].subClass]
      const tail = unit.design?.tail ?? cls.tail
      if (!this.showcase && this.mobile) {
        // 휴대폰 전투 지도: 가벼운 모델(고해상도 모델은 한 척에 약 20만 삼각형). PC는 설계실과 같은 고해상도 모델.
        model = cachedModel(`sublite|${cls.id}|${tail}|${unit.side}`, () => {
          const m = buildSubLite(cls, { tail, team: unit.side })
          return mergeStatic(m, [m.userData.spinner])
        }, (clone, t) => { clone.userData.spinner = counterpart(clone, t, t.userData.spinner) })
      } else model = cachedModel(`sub|${cls.id}|${tail}|${unit.side}`, () => {
        const built = buildSubmarine(cls, { tail, uniforms: subUniforms })
        built.bubbles.visible = false
        if (unit.side === 'red') {
          const tinted = new Map()
          built.group.traverse((n) => {
            if (n.isMesh && n.material?.color) {
              if (!tinted.has(n.material)) {
                const m = n.material.clone()
                m.color.lerp(new THREE.Color('#5a3a36'), 0.35)
                tinted.set(n.material, m)
              }
              n.material = tinted.get(n.material)
            }
          })
        }
        built.group.userData.spinner = built.spinner
        return mergeStatic(built.group, [built.spinner, built.bubbles])
      }, (clone, t) => { clone.userData.spinner = counterpart(clone, t, t.userData.spinner) })
      scale = ({ n: 12.2, x: 11.8, k3000: 10.6, k1800: 8.6 }[cls.id] ?? 10.6) / cls.length
      y = this.showcase ? -cls.beam * 0.2 * scale : -cls.beam * 0.36 * scale
      subY = { surface: -cls.beam * 0.16 * scale, periscope: -cls.beam * 0.55 * scale, shallow: -cls.beam * 0.95 * scale, deep: -cls.beam * 2.6 * scale, dive: -cls.beam * 0.95 * scale, surf: -cls.beam * 0.16 * scale } // 설계실: 부상 상태로 선체를 보여 줌 · 전투 지도: 세일과 등이 물 위로 살짝
    } else {
      const look = HULLS[unit.hull].look
      const up = visualUp(unit)
      model = cachedModel(`ship|${unit.hull}|${unit.side}|${JSON.stringify(up)}`, () => {
        const m = AUX_TYPES.includes(unit.hull) ? buildAuxShip({ type: unit.hull, up, team: unit.side }) : buildWarship({ type: unit.hull, up, team: unit.side })
        m.userData.vlsSpots = vlsSpotsOf(m)
        return mergeStatic(m, [m.userData.rotor, m.userData.spin])
      }, (clone, t) => {
        clone.userData.rotor = counterpart(clone, t, t.userData.rotor)
        clone.userData.spin = counterpart(clone, t, t.userData.spin)
      })
      scale = (unit.lookLen ?? look.length) / model.userData.length
    }
    model.scale.setScalar(scale)
    model.position.y = y
    model.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true
      }
    })
    holder.add(model)
    // 함미 깃대와 펄럭이는 깃발(가상 함대기: 우리 파랑·대항군 적갈색)
    if (!unit.static && !unit.convoy && HULLS[unit.hull]?.kind !== 'sub') {
      const len = HULLS[unit.hull]?.look?.length ?? 12
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.8, 5), new THREE.MeshStandardMaterial({ color: '#e8e8e4' }))
      pole.position.set(-len * 0.45, 1.15, 0)
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28, 6, 1).translate(-0.23, 0, 0), new THREE.MeshStandardMaterial({ color: unit.side === 'blue' ? '#2a6fb0' : '#8a2f26', side: THREE.DoubleSide, roughness: 0.8 }))
      flag.position.set(-len * 0.45, 1.42, 0)
      holder.add(pole, flag)
      holder.userData.flag = flag
    }
    // 소속 표시 고리
    const ringColor = unit.convoy ? '#7fe3c7' : unit.side === 'blue' ? '#5fc3ff' : '#ff6b5e'
    const ring = new THREE.Mesh(new THREE.RingGeometry(HEX * 0.62, HEX * 0.7, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.85, depthWrite: false }))
    ring.position.y = 0.25
    ring.renderOrder = 6
    holder.add(ring)
    // 항적
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: wakeTexture(), transparent: true, opacity: 0.0, depthWrite: false }))
    wake.position.set(-HEX * 1.1, 0.18, 0)
    wake.scale.set(HEX * 1.6, 1, HEX * 0.9)
    holder.add(wake)
    if (HULLS[unit.hull]?.kind === 'sub') {
      // 물속 선체 그림자
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dotTex(), color: '#021624', transparent: true, opacity: 0.55, depthWrite: false }))
      shadow.scale.set(HEX * 1.25, 1, HEX * 0.32)
      shadow.position.y = 0.12
      holder.add(shadow)
    } else {
      // 수면 접촉 그림자 + 선체를 감싸는 흰 물결(그림자 지도가 없는 휴대폰에서도 배가 물에 떠 보이게)
      const len = HULLS[unit.hull]?.look?.length ?? 12
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dotTex(), color: '#021a2a', transparent: true, opacity: 0.5, depthWrite: false }))
      shadow.scale.set(len * 1.25, 1, len * 0.32)
      shadow.position.y = 0.1
      holder.add(shadow)
      const hug = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#eefaff', transparent: true, opacity: 0.22, depthWrite: false }))
      hug.scale.set(len * 1.05, 1, len * 0.24)
      hug.position.y = 0.16
      holder.add(hug)
    }
    holder.userData = { model, ring, wake, len: HULLS[unit.hull]?.look?.length ?? 12, baseY: subY && !this.showcase ? subY.dive : y, unit: unit.id, subY: this.showcase ? null : subY }
    if (subY && !this.showcase) model.position.y = subY.dive
    return holder
  }

  syncUnits(state, { visibleIds, selectedId, groupIds = null } = {}) {
    const seen = new Set()
    for (const unit of state.units) {
      let entry = this.units.get(unit.id)
      if (!entry) {
        const holder = this.modelFor(unit)
        const { x, z } = cellCenter(unit.pos, HEX)
        holder.position.set(x, 0, z)
        holder.rotation.y = unit.side === 'red' ? Math.PI : 0
        this.unitGroup.add(holder)
        const label = document.createElement('div')
        label.className = `unit-tag ${unit.convoy ? 'convoy' : unit.side}`
        this.overlay.appendChild(label)
        entry = { holder, label, heading: holder.rotation.y, hp: unit.hp, sink: 0 }
        this.units.set(unit.id, entry)
      }
      seen.add(unit.id)
      const visible = (visibleIds ? visibleIds.has(unit.id) : true) && !unit.arrived
      entry.unit = unit
      entry.holder.visible = Boolean(visible || entry.anim)
      entry.label.hidden = !visible || this.noLabels || unit.disabled
      const picked = unit.id === selectedId || Boolean(groupIds?.has(unit.id))
      entry.label.dataset.selected = String(picked)
      entry.label.dataset.group = String(Boolean(groupIds?.has(unit.id)))
      entry.label.dataset.done = String(Boolean(unit.side === 'blue' && !unit.convoy && unit.acted))
      entry.label.dataset.disabled = String(unit.disabled)
      const pct = Math.max(0, unit.hp / unit.stats.hp)
      const warn = this.threatAt ? this.threatAt(unit) : 0
      entry.label.innerHTML = `<b>${unit.name}</b><i style="--hp:${pct}"></i>${unit.revealed > 0 && unit.kind === 'sub' ? '<em>노출</em>' : ''}${warn ? `<em class="warn">위협 ${warn}</em>` : ''}`
      entry.holder.userData.ring.material.opacity = picked ? 1 : unit.disabled ? 0 : 0.7
      entry.holder.userData.ring.scale.setScalar(picked ? 1.12 : 1)
      if (unit.disabled && !entry.disabledShown) {
        entry.disabledShown = true
        entry.label.hidden = true
      }
      if (unit.disabled) entry.holder.visible = entry.sink < 1
    }
    for (const [id, entry] of this.units) {
      if (!seen.has(id)) {
        this.unitGroup.remove(entry.holder)
        entry.label.remove()
        this.units.delete(id)
      }
    }
  }

  clearUnits() {
    for (const entry of this.units.values()) {
      this.unitGroup.remove(entry.holder)
      entry.label.remove()
    }
    this.units.clear()
  }

  // ── 연출 ──
  animateMove(id, path, duration = 0.32) {
    const entry = this.units.get(id)
    if (!entry) return Promise.resolve()
    const pts = path.map((cell) => {
      const { x, z } = cellCenter(cell, HEX)
      return new THREE.Vector3(x, 0, z)
    })
    entry.anim = true
    entry.holder.visible = true
    const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3) : new THREE.LineCurve3(pts[0], pts[pts.length - 1])
    const total = duration * Math.max(1, pts.length - 1)
    return new Promise((resolve) => {
      let t = 0
      this.effects.push({
        update: (dt) => {
          t = Math.min(1, t + dt / total)
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
          const p = curve.getPointAt(e)
          const ahead = curve.getPointAt(Math.min(1, e + 0.02))
          entry.holder.position.x = p.x
          entry.holder.position.z = p.z
          if (ahead.distanceTo(p) > 0.01) {
            const target = Math.atan2(-(ahead.z - p.z), ahead.x - p.x)
            let diff = target - entry.holder.rotation.y
            diff = Math.atan2(Math.sin(diff), Math.cos(diff))
            entry.holder.rotation.y += diff * Math.min(1, dt * 9)
          }
          entry.holder.userData.wake.material.opacity = 0.75 * Math.sin(Math.PI * t) + 0.2
          this.shipSpray(entry, Math.sin(Math.PI * t))
          if (t >= 1) {
            entry.anim = false
            resolve()
            return true
          }
          return false
        },
      })
    })
  }

  /** 항해 중 물보라: 선수 양옆 물결(선수파)·선미 흰 거품 항적. 지도 전체가 한 입자 묶음을 같이 쓴다. */
  shipSpray(entry, power = 1) {
    if (!this.foam?.alive) this.foam = this.particles(this.mobile ? 500 : 1100, '#f4fbff', 5.5, 2.8)
    if (!this.spray?.alive) this.spray = this.particles(this.mobile ? 200 : 400, '#ffffff', 2.6, 0.7, false, -14)
    const h = entry.holder
    const sub = HULLS[entry.unit?.hull]?.kind === 'sub'
    if (sub && !entry.unit?.surfaced) return
    const L = (h.userData.len ?? 12) * (sub ? 0.7 : 1)
    const fwd = new THREE.Vector3(Math.cos(h.rotation.y), 0, -Math.sin(h.rotation.y))
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const at = (f, s, y = 0.3) => h.position.clone().addScaledVector(fwd, L * f).addScaledVector(side, s).setY(y)
    const beam = L * 0.09
    if (Math.random() < power + 0.2) {
      for (const sgn of [-1, 1]) {
        this.foam.emit(at(0.42, sgn * beam), 1, 0.4)
        this.foam.emit(at(0.1, sgn * beam * 1.6), 1, 0.6)
        this.spray.emit(at(0.46, sgn * beam * 0.9, 0.8), 1, 0.6 * power + 0.2)
      }
      this.foam.emit(at(-0.52, 0), 2, beam * 0.8)
    }
  }

  worldPos(id, lift = 2) {
    const entry = this.units.get(id)
    if (!entry) return new THREE.Vector3()
    return entry.holder.position.clone().add(new THREE.Vector3(0, lift, 0))
  }

  cellPos(cell, lift = 2) {
    const { x, z } = cellCenter(cell, HEX)
    return new THREE.Vector3(x, lift, z)
  }

  faceTo(id, otherId) {
    const a = this.units.get(id)
    const b = this.units.get(otherId)
    if (!a || !b) return
    const d = b.holder.position.clone().sub(a.holder.position)
    // 측면으로 쏘는 느낌을 주려 완전히 돌리지 않고 30%만
    const target = Math.atan2(-d.z, d.x)
    let diff = target - a.holder.rotation.y
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    a.holder.rotation.y += diff * 0.3
  }

  /** 대함미사일 일제 발사와 층층 요격 연출. salvo가 없으면 예전 연출. */
  async animateSalvo(event, from, to) {
    const targetEntry = this.units.get(event.target)
    const runs = event.salvo.map(async (m, i) => {
      await wait(i * 260)
      const start = await this.vlsHatch(event.id)
      const curve = asmPath(start, to)
      const stops = { area: 0.5, point: 0.8, gun: 0.92 }
      const len = 1.1 + from.distanceTo(to) / 200
      const end = stops[m.shots.find((x) => x.hit)?.role] ?? 1
      const incoming = flyMissile(this, curve, { kind: 'asm', len, upto: end })
      for (const shot of m.shots) {
        const meet = curve.getPointAt(stops[shot.role])
        const delay = Math.max(0, len * stops[shot.role] - (shot.role === 'gun' ? 0.25 : 0.9)) * 1000
        wait(delay).then(async () => {
          if (shot.role === 'gun') {
            this.gunBurst(this.worldPos(shot.by, 4), meet, shot.hit)
          } else {
            const src = shot.role === 'area' ? await this.vlsHatch(shot.by) : this.worldPos(shot.by, 4)
            const fly = shot.role === 'area' ? 0.55 : 0.4
            flyMissile(this, samPath(src, meet, shot.role === 'area' ? 8 : 4), { kind: 'sam', len: fly }).then(() => {
              this.interceptFx(meet, shot.hit)
              this.floatText(meet, `${shot.name} ${shot.hit ? '요격' : '빗나감'}`, shot.hit ? 'spot' : 'info')
            })
          }
        })
      }
      await incoming
      if (m.leaked) {
        this.impact(to, 'missile', false, targetEntry)
      }
    })
    await Promise.all(runs)
    if (targetEntry && event.dmg) this.floatText(to, `-${event.dmg}`, event.killed ? 'kill' : 'hit')
    else this.floatText(to, '전부 요격!', 'spot')
    if (event.killed && targetEntry) this.sinkUnit(targetEntry, 'missile')
    return wait(event.killed ? 1400 : 420)
  }

  /** 탄도탄: 지도 밖 높은 곳에서 떨어진다. SM-3는 높은 곳, SM-6는 낮은 곳에서 만난다. */
  async animateBallistic(ev) {
    const to = this.worldPos(ev.target, 2)
    const from = to.clone().add(new THREE.Vector3(160, 170, -40))
    const stops = { mid: 0.45, area: 0.85 }
    const hitShot = ev.shots.find((x) => x.hit)
    const end = hitShot ? stops[hitShot.role] : 1
    const len = 2.2
    const path = bmPath(from, to)
    const meetAt = (f) => path.getPointAt(f)
    const incoming = flyMissile(this, path, { kind: 'bm', len, upto: end })
    for (const shot of ev.shots) {
      const meet = meetAt(stops[shot.role])
      wait(Math.max(0, len * stops[shot.role] - 1.25) * 1000).then(async () => {
        const src = await this.vlsHatch(shot.by)
        flyMissile(this, samPath(src, meet, 14), { kind: 'sam', len: 0.9 }).then(() => {
          this.interceptFx(meet, shot.hit, 1.8)
          this.floatText(meet, `${shot.name} ${shot.hit ? '요격!' : '빗나감'}`, shot.hit ? 'spot' : 'info')
        })
      })
    }
    await incoming
    if (ev.leaked) {
      this.impact(to, 'missile', true)
      this.floatText(to, ev.shots.length ? `-${ev.dmg}` : `요격 수단 없음 -${ev.dmg}`, 'kill')
      const entry = this.units.get(ev.target)
      if (ev.killed && entry) this.sinkUnit(entry)
    }
    return wait(700)
  }

  animateAttack(event) {
    if (event.salvo) {
      const from = this.worldPos(event.id, 5)
      const to = this.worldPos(event.target, 2.5)
      this.faceTo(event.id, event.target)
      const te = this.units.get(event.target)
      if (te) te.holder.visible = true
      return this.animateSalvo(event, from, to)
    }
    const from = this.worldPos(event.id, event.weapon === 'torpedo' ? 0.3 : 5)
    const to = this.worldPos(event.target, event.weapon === 'torpedo' ? 0.3 : 2.5)
    this.faceTo(event.id, event.target)
    const targetEntry = this.units.get(event.target)
    if (targetEntry) targetEntry.holder.visible = true
    const done = event.weapon === 'torpedo' ? this.torpedoFrom(event.id, to)
      : event.weapon === 'depth' ? depthCharges(this, event.id, event.target)
        : event.weapon === 'asw' ? this.torpedoFrom(event.id, to, true)
          : this.vlsHatch(event.id).then((start) => this.missile(start, to))
    return done.then(() => {
      if (event.weapon === 'depth') this.floatText(to.clone().setY(4), '폭뢰 명중!', 'spot')
      else this.impact(to, event.weapon, event.killed, targetEntry)
      this.floatText(to, `-${event.dmg}`, event.killed ? 'kill' : 'hit')
      if (event.killed && targetEntry) this.sinkUnit(targetEntry, event.weapon)
      return wait(event.killed ? 1400 : 420)
    })
  }

  /** 궁극기: 대잠초계기 출동. 카메라를 넓게 잡고 화면 위·아래 띠와 제목을 띄운다. */
  async animateUlt(ev) {
    const strip = document.createElement('div')
    strip.className = 'ult-cine'
    strip.innerHTML = `<i></i><b>대잠초계기 출동</b><small>${ev.mpa === 'p8' ? '쌍발 제트 초계기' : '4발 터보프롭 초계기'} · 소노부이 장벽 · 경어뢰 투하</small><i></i>`
    this.overlay.appendChild(strip)
    requestAnimationFrame(() => strip.classList.add('on'))
    const keepDist = this.view.dist
    this.focusOn(ev.cell, Math.max(120, Math.min(keepDist, 170)))
    for (const s of ev.strikes) {
      const te = this.units.get(s.target)
      if (te) te.holder.visible = true
    }
    const landed = []
    await patrolPlaneRun(this, ev, {
      cellPos: (cell) => this.cellPos(cell, 0),
      unitPos: (id) => this.worldPos(id, 0),
      onBuoy: (cell) => {
        landed.push(cell)
        this.buoyPing(cell)
      },
      // 카메라가 초계 구역을 잡은 채로 초계기 쪽으로 살짝 따라간다
      onMove: (p) => {
        if (this.camAnim) return
        const want = this.cellPos(ev.cell, 0).lerp(p.clone().setY(0), 0.3)
        this.target.lerp(want, 0.04)
      },
    })
    for (const id of ev.revealed) {
      if (!ev.strikes.some((s) => s.target === id)) this.floatText(this.worldPos(id, 2), '초계기 탐지!', 'spot')
    }
    for (const s of ev.strikes) {
      const at = this.worldPos(s.target, 0.3)
      this.floatText(at, `-${s.dmg}`, s.killed ? 'kill' : 'hit')
      const te = this.units.get(s.target)
      if (s.killed && te) this.sinkUnit(te, 'asw')
    }
    strip.classList.remove('on')
    setTimeout(() => strip.remove(), 600)
    await wait(ev.strikes.some((s) => s.killed) ? 1200 : 500)
  }

  /** 설계실 전시용 초계기(kind 없으면 치움). 수면 위에 띄워 천천히 프로펠러를 돌린다. */
  showAircraft(kind) {
    if (this.showPlane) {
      this.scene.remove(this.showPlane)
      this.showPlane = null
    }
    if (!kind) return
    const plane = buildAircraft(kind)
    plane.scale.setScalar(0.68)
    plane.position.set(0, 7, 0)
    plane.rotation.z = 0.04
    const props = []
    plane.traverse((n) => n.name === 'prop' && props.push(n))
    this.scene.add(plane)
    this.showPlane = plane
    this.effects.push({
      update: (dt) => {
        for (const p of props) p.rotation.x += dt * 30
        plane.position.y = 7 + Math.sin(performance.now() / 900) * 0.4
        return this.showPlane !== plane
      },
    })
  }

  /** 소노부이 입수 지점에 음파 고리 한 번. */
  buoyPing(cell) {
    shockRing(this, this.cellPos(cell, 0), 7, '#6fe3ff', 1.2)
  }

  /** 남아 있는 소노부이 장벽: 칸마다 주황 부이와 천천히 퍼지는 하늘색 고리. fields = [{cells, until}] */
  setSonobuoys(fields = []) {
    if (!this.buoyFieldGroup) {
      this.buoyFieldGroup = new THREE.Group()
      this.scene.add(this.buoyFieldGroup)
      this.sbGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.9, 10)
      this.sbMat = new THREE.MeshStandardMaterial({ color: '#f1a43a', roughness: 0.5, emissive: '#5a2a00', emissiveIntensity: 0.4 })
      this.sbAnt = new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5)
      this.effects.push({
        update: () => {
          const t = performance.now() / 1000
          for (const r of this.buoyFieldGroup.children) {
            if (!r.userData.pulse) continue
            const k = (t * 0.45 + r.userData.phase) % 1
            r.scale.setScalar(0.4 + k * 1.6)
            r.material.opacity = 0.55 * (1 - k)
          }
          return false
        },
      })
    }
    const sig = fields.map((f) => f.cells.map((c) => `${c.c},${c.r}`).join(';')).join('|')
    if (sig === this.sbSig) return
    this.sbSig = sig
    for (const c of this.buoyFieldGroup.children) if (c.userData.pulse) c.material.dispose()
    this.buoyFieldGroup.clear()
    fields.forEach((f, fi) => f.cells.forEach((cell, i) => {
      const p = this.cellPos(cell, 0)
      const b = new THREE.Mesh(this.sbGeo, this.sbMat)
      b.position.copy(p).add(new THREE.Vector3(2.2, 0.25, -1.4))
      const ant = new THREE.Mesh(this.sbAnt, this.sbMat)
      ant.position.y = 1.1
      b.add(ant)
      this.buoyFieldGroup.add(b)
      const ring = new THREE.Mesh(new THREE.RingGeometry(HEX * 0.7, HEX * 0.76, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6fe3ff', transparent: true, opacity: 0.4, depthWrite: false }))
      ring.position.copy(p).setY(0.3)
      ring.userData = { pulse: true, phase: (i * 0.13 + fi * 0.37) % 1 }
      this.buoyFieldGroup.add(ring)
    }))
  }

  /** 잠항(물거품이 끓어오름)·부상(물이 갈라지며 솟음) 연출. */
  diveFx(id, surfaced) {
    const e = this.units.get(id)
    if (!e) return
    const p = e.holder.position.clone().setY(0.3)
    const foam = this.particles(80, '#eaf7fc', 1.6, 1.3, !surfaced, surfaced ? -10 : 0)
    if (surfaced) foam.emitColumn(p, 40, 6)
    else foam.emit(p, 40, 3)
    shockRing(this, p, 8, '#dff6ff', 1)
  }

  /** 대잠헬기 출격 연출(탐지와 경어뢰). */
  async animateHelo(ev) {
    const te = ev.strike && this.units.get(ev.strike.target)
    if (te) te.holder.visible = true
    await heloSortie(this, ev, 4, HEX)
    if (ev.strike) {
      const to = this.worldPos(ev.strike.target, 0.3)
      this.floatText(to, `-${ev.strike.dmg}`, ev.strike.killed ? 'kill' : 'hit')
      if (ev.strike.killed && te) this.sinkUnit(te, 'asw')
      await wait(ev.strike.killed ? 1200 : 300)
    }
  }

  /** 수직발사관 덮개를 열고, 열린 셀 위치(월드)를 돌려준다. 발사관이 없는 함은 함 위쪽에서. */
  vlsHatch(id) {
    const entry = this.units.get(id)
    const model = entry?.holder.userData.model
    const spots = model?.userData.vlsSpots
    if (!spots?.length || !entry.holder.visible) return Promise.resolve(this.worldPos(id, 5))
    const sp = spots[Math.floor(Math.random() * spots.length)]
    // 화면에서 보이도록 2×2 셀 덮개를 함께 연다(가운데에서 발사)
    const n = Math.min(2, sp.cols, sp.rows)
    const c0 = Math.floor(Math.random() * (sp.cols - n + 1))
    const r0 = Math.floor(Math.random() * (sp.rows - n + 1))
    const cell = sp.cell
    const cellPos = (c, r) => new THREE.Vector3(sp.x + (c - (sp.cols - 1) / 2) * cell, sp.y, sp.z + (r - (sp.rows - 1) / 2) * cell)
    const local = cellPos(c0 + (n - 1) / 2, r0 + (n - 1) / 2)
    const parts = []
    const doorGeo = new THREE.BoxGeometry(cell * 0.9, 0.12, cell * 0.9)
    const doorMat = new THREE.MeshStandardMaterial({ color: '#7a858c', roughness: 0.45, metalness: 0.35 })
    const holeGeo = new THREE.PlaneGeometry(cell * 0.86, cell * 0.86).rotateX(-Math.PI / 2)
    const holeMat = new THREE.MeshBasicMaterial({ color: '#1a0d05' })
    const pivots = []
    for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
      const at = cellPos(c0 + i, r0 + j)
      const hole = new THREE.Mesh(holeGeo, holeMat)
      hole.position.copy(at).setY(at.y + 0.015)
      const pivot = new THREE.Group()
      pivot.position.set(at.x - cell * 0.46, at.y + 0.05, at.z)
      const door = new THREE.Mesh(doorGeo, doorMat)
      door.position.x = cell * 0.45
      pivot.add(door)
      model.add(hole, pivot)
      parts.push(hole, pivot)
      pivots.push(pivot)
    }
    // 열린 발사관 안쪽 불빛(점화 직전)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: '#ffb35a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
    glow.position.copy(model.localToWorld(local.clone()))
    glow.scale.setScalar(0.9)
    this.fxGroup.add(glow)
    let t = 0
    let fired = false
    return new Promise((resolve) => {
      this.effects.push({
        update: (dt) => {
          t += dt
          // 0~0.35초 열림(불빛이 차오름), 1.6초까지 열린 채, 0.3초 동안 닫힘
          const open = t < 0.35 ? t / 0.35 : t < 1.6 ? 1 : Math.max(0, 1 - (t - 1.6) / 0.3)
          for (const pv of pivots) pv.rotation.z = open * 1.95
          glow.material.opacity = t < 0.35 ? t / 0.35 : Math.max(0, 1 - (t - 0.35) / 0.5)
          if (!fired && t >= 0.35) {
            fired = true
            resolve(model.localToWorld(local.clone().setY(local.y + 0.2)))
          }
          if (t >= 1.9) {
            model.remove(...parts)
            this.fxGroup.remove(glow)
            glow.material.dispose()
            doorGeo.dispose()
            doorMat.dispose()
            holeGeo.dispose()
            holeMat.dispose()
            return true
          }
          return false
        },
      })
    })
  }

  /** 어뢰 발사: 잠수함은 함수 발사관, 수상함은 표적 쪽 현측 발사관 */
  torpedoFrom(id, to, light = false) {
    const entry = this.units.get(id)
    if (!entry) return this.torpedo(this.worldPos(id, 0.3), to)
    const h = entry.holder
    const len = h.userData.len ?? 12
    const fwd = new THREE.Vector3(Math.cos(h.rotation.y), 0, -Math.sin(h.rotation.y))
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const toT = to.clone().sub(h.position).setY(0)
    const sub = entry.unit?.kind === 'sub'
    if (sub) {
      const L = (HULLS[entry.unit.hull]?.look?.length ?? 11) * 0.5
      const from = h.position.clone().addScaledVector(fwd, L * 0.85).setY(Math.min(-1, h.userData.model.position.y))
      return launchTorpedo(this, { from, dir: fwd, to, mode: 'sub' })
    }
    const s = Math.sign(side.dot(toT)) || 1
    const from = h.position.clone().addScaledVector(side, s * len * 0.07).addScaledVector(fwd, -len * 0.08).setY(1.6)
    return launchTorpedo(this, { from, dir: side.clone().multiplyScalar(s).add(toT.normalize()).normalize(), to, mode: 'ship', light })
  }

  missile(from, to) {
    return flyMissile(this, asmPath(from, to), { kind: 'asm', len: 1.1 + from.distanceTo(to) / 200 })
  }

  /** 요격 성공: 흰 섬광·파편 불꽃·작은 연기 / 실패: 작은 섬광만 */
  interceptFx(at, hit, scale = 1) {
    if (!hit) return this.flash(at, '#7fa7c0', 4 * scale)
    this.flash(at, '#ffffff', 10 * scale)
    this.flash(at, '#ffb35a', 6 * scale)
    shockRing(this, at.clone(), 6 * scale, '#fff4dc', 0.45)
    const sparks = this.particles(40, '#ffd08a', 1.1, 0.9, false, -10, true)
    sparks.emit(at, Math.round(28 * scale), 5 * scale)
    const smoke = puffs(this, '#5b5f63', { life: 2.4, grow: 2, rise: 1, max: 8, opacity: 0.5, wind: 1 })
    smoke.emit(at, 5, 1.6 * scale, 2.4 * scale)
  }

  /** 근접 방어포: 빠른 예광탄 줄기가 여러 번 */
  gunBurst(src, meet, hit) {
    const tracer = this.particles(90, '#ffd27a', 0.7, 0.18, false, 0, true)
    let n = 0
    let t = 0
    this.effects.push({
      update: (dt) => {
        t += dt
        while (n < Math.min(14, Math.floor(t / 0.03))) {
          const jitter = new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.6)
          for (let k = 1; k <= 6; k += 1) tracer.emit(src.clone().lerp(meet.clone().add(jitter), k / 6), 1, 0.08)
          n += 1
        }
        if (n >= 14) {
          if (hit) this.interceptFx(meet, true, 0.7)
          return true
        }
        return false
      },
    })
    this.flash(src, '#ffcf7a', 2.5)
  }

  torpedo(from, to) {
    const trail = this.particles(80, '#e6fbff', 2.2, 0.9)
    const start = from.clone().setY(0.3)
    const end = to.clone().setY(0.3)
    return new Promise((resolve) => {
      let t = 0
      const len = 0.9 + start.distanceTo(end) / 120
      this.effects.push({
        update: (dt) => {
          t = Math.min(1, t + dt / len)
          const p = start.clone().lerp(end, t)
          p.y = 0.3
          trail.emit(p, 2, 0.4)
          if (t >= 1) {
            resolve()
            return true
          }
          return false
        },
      })
    })
  }

  aswStrike(from, to) {
    // 함재 헬기·대잠 무기를 추상화: 표적 위 물보라 고리
    const ring = new THREE.Mesh(new THREE.RingGeometry(2, 2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.9, depthWrite: false }))
    ring.position.copy(to).setY(0.3)
    this.fxGroup.add(ring)
    this.flash(from, '#ffd38a', 3)
    return new Promise((resolve) => {
      let t = 0
      this.effects.push({
        update: (dt) => {
          t = Math.min(1, t + dt / 0.9)
          ring.scale.setScalar(1 + t * 3)
          ring.material.opacity = 0.9 * (1 - t)
          if (t >= 1) {
            this.fxGroup.remove(ring)
            resolve()
            return true
          }
          return false
        },
      })
    })
  }

  impact(at, weapon, big, entry = null) {
    if (weapon === 'missile') {
      // 화구·파편·충격파
      fireball(this, at, big ? 1.3 : 0.9)
      debris(this, at, big ? 12 : 7, big ? 14 : 11)
      shockRing(this, at, big ? 18 : 12, '#ffe7c2', 0.7)
      const sparks = this.particles(40, '#ffcf7a', 1.4, 0.6, false, 0, true)
      sparks.emit(at, 24, 9)
    } else {
      // 물기둥과 수중 충격파(격침이면 선체 절단 연출이 큰 물기둥을 따로 만든다)
      if (!big) plume(this, at, 20, 6)
      this.flash(at.clone().setY(1), '#e8fbff', big ? 12 : 8)
      shockRing(this, at, big ? 20 : 13, '#eaf8ff', 0.9)
      if (entry && !big) jolt(this, entry, 1)
    }
    if (entry && !big && weapon === 'missile') jolt(this, entry, 0.5)
    this.shake(big ? 1.6 : 0.8)
  }

  /** 격침 연출: 어뢰·대잠 무기는 선체 절단, 미사일은 화재·기울며 침몰, 잠수함은 기포와 함께 가라앉음. */
  sinkUnit(entry, cause = 'missile') {
    entry.label.hidden = true
    entry.sinkCause = cause
    const unit = entry.unit
    const hull = unit && HULLS[unit.hull]
    const length = hull?.look?.length ?? 12
    if (unit?.kind === 'sub' || hull?.kind === 'sub') return sinkSub(this, entry)
    if (!unit?.static && (cause === 'torpedo' || cause === 'asw')) return breakApart(this, entry, length)
    return sinkBurning(this, entry, length)
  }

  flash(at, color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    s.position.copy(at)
    this.fxGroup.add(s)
    let t = 0
    this.effects.push({
      update: (dt) => {
        t += dt / 0.45
        s.scale.setScalar(size * (0.6 + t))
        s.material.opacity = Math.max(0, 1 - t)
        if (t >= 1) {
          this.fxGroup.remove(s)
          return true
        }
        return false
      },
    })
  }

  particles(max, color, size, life, rise = false, gravity = 0, additive = false) {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(max * 3)
    const alpha = new Float32Array(max)
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1))
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uMap: { value: dotTex() }, uColor: { value: new THREE.Color(color) }, uSize: { value: size * this.renderer.getPixelRatio() * 40 } },
      vertexShader: 'attribute float alpha; varying float vA; uniform float uSize; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = uSize * (0.6 + (1.0 - alpha) * 1.4) / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec3 uColor; varying float vA; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(uColor, t.a * vA); }',
    })
    const points = new THREE.Points(geo, material)
    points.frustumCulled = false
    this.fxGroup.add(points)
    const parts = []
    let next = 0
    let idle = 0
    // 방금 뿌린 입자를 이번 프레임에 바로 그린다(빠른 미사일 뒤에 틈이 생기지 않게)
    const show = (i) => {
      const q = parts[i]
      pos[i * 3] = q.p.x
      pos[i * 3 + 1] = q.p.y
      pos[i * 3 + 2] = q.p.z
      alpha[i] = rise ? 0.55 : 0.9
      geo.attributes.position.needsUpdate = true
      geo.attributes.alpha.needsUpdate = true
    }
    const sys = {
      alive: true,
      emit: (at, n, spread = 1) => {
        for (let i = 0; i < n; i += 1) {
          parts[next] = { p: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.3) * spread, (Math.random() - 0.5) * spread)), v: new THREE.Vector3((Math.random() - 0.5) * spread * 2, rise ? 2 + Math.random() * 3 : (Math.random() - 0.2) * spread * 2, (Math.random() - 0.5) * spread * 2), age: 0 }
          show(next)
          next = (next + 1) % max
        }
        idle = 0
      },
      emitColumn: (at, n, height) => {
        for (let i = 0; i < n; i += 1) {
          const a = Math.random() * Math.PI * 2
          const r = Math.random() * 2.2
          parts[next] = { p: at.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)), v: new THREE.Vector3(Math.cos(a) * r * 1.2, height * (0.5 + Math.random() * 0.6), Math.sin(a) * r * 1.2), age: 0 }
          show(next)
          next = (next + 1) % max
        }
        idle = 0
      },
    }
    this.effects.push({
      update: (dt) => {
        idle += dt
        for (let i = 0; i < max; i += 1) {
          const q = parts[i]
          if (!q) {
            alpha[i] = 0
            continue
          }
          q.age += dt / life
          q.v.y += gravity * dt
          q.v.multiplyScalar(1 - dt * (rise ? 0.6 : 1.2))
          q.p.addScaledVector(q.v, dt)
          if (q.p.y < 0 && gravity) q.age = 1
          pos[i * 3] = q.p.x
          pos[i * 3 + 1] = q.p.y
          pos[i * 3 + 2] = q.p.z
          alpha[i] = Math.max(0, 1 - q.age) * (rise ? 0.55 : 0.9)
        }
        geo.attributes.position.needsUpdate = true
        geo.attributes.alpha.needsUpdate = true
        if (idle > life + 4) {
          sys.alive = false
          this.fxGroup.remove(points)
          geo.dispose()
          material.dispose()
          return true
        }
        return false
      },
    })
    return sys
  }

  floatText(at, text, kind) {
    const el = document.createElement('div')
    el.className = `float-text ${kind}`
    el.textContent = text
    this.overlay.appendChild(el)
    const p = at.clone()
    let t = 0
    this.effects.push({
      update: (dt) => {
        t += dt / 1.4
        const s = p.clone().add(new THREE.Vector3(0, 6 + t * 8, 0)).project(this.camera)
        el.style.transform = `translate(${((s.x + 1) / 2) * this.overlay.clientWidth}px, ${((1 - s.y) / 2) * this.overlay.clientHeight}px) translate(-50%, -50%)`
        el.style.opacity = String(Math.min(1, 3 * (1 - t)))
        if (t >= 1) {
          el.remove()
          return true
        }
        return false
      },
    })
  }

  shake(amount) {
    this.shakeAmt = Math.max(this.shakeAmt ?? 0, amount)
  }

  // ── 카메라 ──
  fit() {
    if (!this.bounds) return
    const w = this.bounds.maxX - this.bounds.minX
    const h = this.bounds.maxZ - this.bounds.minZ
    const aspect = this.camera.aspect
    const fov = (this.camera.fov * Math.PI) / 180
    const portrait = aspect < 1
    const fitTilt = portrait ? 1.12 : 1.02
    this.view.fitTilt = fitTilt
    const needW = (w * 0.5) / Math.tan(fov / 2) / aspect
    const needH = (h * 0.62) / Math.tan(fov / 2) / Math.sin(fitTilt)
    this.view.fitDist = Math.max(needW, needH) * (portrait ? 0.5 : 1.02)
    this.view.fullDist = Math.max(needW, needH) * (portrait ? 0.8 : 1.02)
    this.view.minDist = 36
    this.view.maxDist = Math.max(needW, needH) * 1.3
    // 사용자가 시점을 바꿔 둔 상태면 기울기·거리는 그대로
    if (this.camMode && this.camMode !== 'normal') return
    this.view.tilt = fitTilt
    if (!this.userZoomed) this.view.dist = this.view.fitDist
  }

  /**
   * 시점 바꾸기: tactical(위에서 내려다봄·지도 전체), normal(기본 비스듬히), close(고른 함 뒤 낮게 따라감).
   * 부드럽게 옮겨 간다.
   */
  setCamMode(mode, followId = null) {
    this.camMode = mode
    const from = { ...this.view }
    const fitTilt = this.view.fitTilt ?? 1.02
    const to = mode === 'tactical' ? { tilt: 1.42, dist: (this.view.fullDist ?? this.view.fitDist ?? this.view.dist) * 1.08, yaw: 0 }
      : mode === 'close' ? { tilt: 0.36, dist: 62, yaw: this.view.yaw }
      : mode === 'under' ? { tilt: -0.08, dist: 40, yaw: this.view.yaw + 0.9 }
        : { tilt: fitTilt, dist: this.view.fitDist ?? this.view.dist, yaw: 0 }
    this.follow = mode === 'close' || mode === 'under' ? followId : null
    if (mode !== 'close' && mode !== 'under' && this.bounds) {
      const c = new THREE.Vector3((this.bounds.minX + this.bounds.maxX) / 2, 0, (this.bounds.minZ + this.bounds.maxZ) / 2)
      const t0 = this.target.clone()
      let t = 0
      this.camAnim = (dt) => {
        t = Math.min(1, t + dt / 0.7)
        const e = 1 - (1 - t) ** 3
        this.view.tilt = from.tilt + (to.tilt - from.tilt) * e
        this.view.dist = from.dist + (to.dist - from.dist) * e
        this.view.yaw = from.yaw + (Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw))) * e
        this.target.lerpVectors(t0, c, e)
        if (t >= 1) this.camAnim = null
      }
      return
    }
    let t = 0
    this.camAnim = (dt) => {
      t = Math.min(1, t + dt / 0.7)
      const e = 1 - (1 - t) ** 3
      this.view.tilt = from.tilt + (to.tilt - from.tilt) * e
      this.view.dist = from.dist + (to.dist - from.dist) * e
      if (t >= 1) this.camAnim = null
    }
  }

  /** 카메라가 수면 아래면 물속 안개·해저를 켜고 하늘을 끈다. */
  updateUnderwater(time) {
    const under = this.camera.position.y < -0.5
    if (this.seabed) {
      this.seabed.visible = under
      const snow = this.seabed.userData.snow
      if (under && snow) snow.position.y = Math.sin(time * 0.2) * 1.5
    }
    if (this.wrecks) this.wrecks.visible = under
    if (under === this.isUnder) return
    this.isUnder = under
    this.sky.visible = !under
    const u = this.ocean.uniforms
    if (under) {
      this.airFog = { color: u.uFogColor.value.clone(), near: u.uFogNear.value, far: u.uFogFar.value }
      u.uFogColor.value.set('#0b5f80')
      u.uFogNear.value = 8
      u.uFogFar.value = 260
      this.scene.background = new THREE.Color('#0b5f80')
    } else if (this.airFog) {
      u.uFogColor.value.copy(this.airFog.color)
      u.uFogNear.value = this.airFog.near
      u.uFogFar.value = this.airFog.far
      this.scene.background = null
    }
    this.scene.fog.color.copy(u.uFogColor.value)
    this.scene.fog.near = u.uFogNear.value
    this.scene.fog.far = u.uFogFar.value
  }

  rotateView(delta) {
    const y0 = this.view.yaw
    let t = 0
    this.camAnim = (dt) => {
      t = Math.min(1, t + dt / 0.35)
      this.view.yaw = y0 + delta * (1 - (1 - t) ** 3)
      if (t >= 1) this.camAnim = null
    }
  }

  focusOn(cell, dist) {
    const { x, z } = cellCenter(cell, HEX)
    const from = this.target.clone()
    const to = new THREE.Vector3(x, 0, z)
    const d0 = this.view.dist
    const d1 = dist ?? this.view.dist
    let t = 0
    this.camAnim = (dt) => {
      t = Math.min(1, t + dt / 0.6)
      const e = 1 - (1 - t) ** 3
      this.target.lerpVectors(from, to, e)
      this.view.dist = d0 + (d1 - d0) * e
      if (t >= 1) this.camAnim = null
    }
  }

  clampTarget() {
    if (!this.bounds) return
    this.target.x = Math.min(this.bounds.maxX, Math.max(this.bounds.minX, this.target.x))
    this.target.z = Math.min(this.bounds.maxZ, Math.max(this.bounds.minZ, this.target.z))
  }

  bindInput() {
    const el = this.canvas
    const pointers = new Map()
    let drag = null
    let pinch = null
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    let boxEl = null
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 1) {
        // 오른쪽 버튼 = 명령(이동·공격), Shift+왼쪽 끌기 = 박스 선택, 터치 길게 누르기 = 명령
        drag = { x: e.clientX, y: e.clientY, moved: 0, target: this.target.clone(), right: e.button === 2, box: e.button === 0 && e.shiftKey && !this.showcase, spin: e.button === 1 || (e.button === 0 && e.altKey), yaw: this.view.yaw }
        if (e.pointerType === 'touch' && !this.showcase) {
          const d = drag
          d.timer = setTimeout(() => {
            if (drag === d && d.moved <= 8) {
              d.used = true
              const cell = this.cellAt(d.x, d.y)
              if (cell) this.onCommand?.(cell)
            }
          }, 480)
        }
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: this.view.dist }
        drag = null
      }
    })
    el.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') this.onHover?.(this.cellAt(e.clientX, e.clientY), e.clientX, e.clientY)
        return
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        this.view.dist = Math.min(this.view.maxDist, Math.max(this.view.minDist, (pinch.dist * pinch.d) / d))
        this.userZoomed = true
        return
      }
      if (drag && this.showcase === 'spin') {
        const dx = e.clientX - drag.x
        drag.moved = Math.max(drag.moved, Math.abs(dx))
        this.dragging = true
        this.view.yaw -= (e.clientX - (drag.lx ?? drag.x)) * 0.008
        drag.lx = e.clientX
        return
      }
      if (drag?.spin && !this.showcase) {
        // 가운데 버튼(또는 Alt+끌기): 시점 회전
        drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x))
        this.view.yaw = drag.yaw - (e.clientX - drag.x) * 0.006
        return
      }
      if (drag && (drag.box || drag.right) && !this.showcase) {
        const dx = e.clientX - drag.x
        const dy = e.clientY - drag.y
        drag.moved = Math.max(drag.moved, Math.hypot(dx, dy))
        if (drag.box && drag.moved > 6) {
          if (!boxEl) {
            boxEl = document.createElement('div')
            boxEl.className = 'select-box'
            document.body.appendChild(boxEl)
          }
          Object.assign(boxEl.style, { left: `${Math.min(drag.x, e.clientX)}px`, top: `${Math.min(drag.y, e.clientY)}px`, width: `${Math.abs(dx)}px`, height: `${Math.abs(dy)}px` })
        }
        return
      }
      if (drag && !this.showcase) {
        const dx = e.clientX - drag.x
        const dy = e.clientY - drag.y
        drag.moved = Math.max(drag.moved, Math.hypot(dx, dy))
        if (drag.moved > 6) {
          const k = (this.view.dist / el.clientHeight) * 0.9
          // 시점이 돌아가 있어도 끄는 방향대로 움직이게
          const cy = Math.cos(this.view.yaw)
          const sy = Math.sin(this.view.yaw)
          const fz = dy * k / Math.sin(this.view.tilt)
          this.target.x = drag.target.x - dx * k * cy - fz * sy
          this.target.z = drag.target.z + dx * k * sy - fz * cy
          this.follow = null
          this.clampTarget()
          this.camAnim = null
        }
      }
    })
    const up = (e) => {
      if (!pointers.has(e.pointerId)) return
      pointers.delete(e.pointerId)
      if (drag?.timer) clearTimeout(drag.timer)
      if (boxEl) {
        boxEl.remove()
        boxEl = null
      }
      if (drag?.box && drag.moved > 6 && pointers.size === 0) {
        this.onBox?.(this.unitsInRect(Math.min(drag.x, e.clientX), Math.min(drag.y, e.clientY), Math.max(drag.x, e.clientX), Math.max(drag.y, e.clientY)))
      } else if (drag && !drag.used && drag.moved <= 6 && pointers.size === 0 && !pinch) {
        const cell = this.cellAt(e.clientX, e.clientY)
        if (cell) (drag.right ? this.onCommand : this.onPick)?.(cell)
      }
      if (pointers.size === 0) {
        this.dragging = false
        drag = null
        pinch = null
      }
    }
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', (e) => {
      e.preventDefault()
      this.view.dist = Math.min(this.view.maxDist, Math.max(this.view.minDist, this.view.dist * (1 + Math.sign(e.deltaY) * 0.1)))
      this.userZoomed = true
    }, { passive: false })
  }

  cellAt(clientX, clientY) {
    if (!this.mission) return null
    const rect = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const hit = new THREE.Vector3()
    if (!this.raycaster.ray.intersectPlane(this.plane, hit)) return null
    const q = ((SQRT3 / 3) * hit.x - hit.z / 3) / HEX
    const r = ((2 / 3) * hit.z) / HEX
    let rx = Math.round(q)
    let rz = Math.round(r)
    const ry = Math.round(-q - r)
    const dx = Math.abs(rx - q)
    const dz = Math.abs(rz - r)
    const dy = Math.abs(ry - (-q - r))
    if (dx > dz && dx > dy) rx = -ry - rz
    else if (!(dz > dy)) {
      /* y 보정은 쓰지 않음 */
    } else rz = -rx - ry
    const cell = fromAxial({ q: rx, r: rz })
    if (cell.c < 0 || cell.r < 0 || cell.c >= this.mission.cols || cell.r >= this.mission.rows) return null
    return cell
  }

  screenOf(cell) {
    const { x, z } = cellCenter(cell, HEX)
    const s = new THREE.Vector3(x, 0, z).project(this.camera)
    return { x: ((s.x + 1) / 2) * this.overlay.clientWidth, y: ((1 - s.y) / 2) * this.overlay.clientHeight }
  }

  // ── 프레임 ──
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta())
    const time = this.clock.elapsedTime
    this.ocean.uniforms.uTime.value = time
    subUniforms.uTime.value = time
    if (this.camAnim) this.camAnim(dt)
    if (this.navalBase) waveFlag(this.navalBase.userData.flag, time)
    if (this.follow && !this.showcase) {
      const fe = this.units.get(this.follow)
      if (fe && fe.holder.visible) {
        const y = this.camMode === 'under' ? Math.min(-5, (fe.holder.userData.model?.position.y ?? 0) - 1) : 0
        this.target.lerp(fe.holder.position.clone().setY(y), Math.min(1, dt * 4))
      }
    }
    if (this.showcase === 'spin') {
      if (!this.dragging) this.view.yaw += dt * 0.18
    } else if (this.showcase && this.showcase !== 'hold') {
      this.view.yaw = Math.sin(time * 0.07) * 0.5
    }
    const offset = new THREE.Vector3(Math.sin(this.view.yaw) * Math.cos(this.view.tilt), Math.sin(this.view.tilt), Math.cos(this.view.yaw) * Math.cos(this.view.tilt)).multiplyScalar(this.view.dist)
    this.camera.position.copy(this.target).add(offset)
    if (this.shakeAmt > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt
      this.shakeAmt *= 0.88
    }
    this.camera.lookAt(this.target)
    this.updateUnderwater(time)
    // 효과 안에서 새 효과를 만들 수 있으므로(격침 중 연쇄 폭발 등) 도는 동안 추가된 것도 잃지 않게 한다
    const running = this.effects
    this.effects = []
    const kept = running.filter((fx) => !fx.update(dt))
    this.effects = kept.concat(this.effects)
    this.updateRain(dt)
    // 함정 흔들림·항적·라벨
    const w = this.overlay.clientWidth
    const h = this.overlay.clientHeight
    for (const entry of this.units.values()) {
      const { model, wake } = entry.holder.userData
      const phase = entry.holder.position.x * 0.07 + entry.holder.position.z * 0.05
      const sy = entry.holder.userData.subY
      if (sy && !entry.unit?.disabled) {
        // 잠항·부상: 목표 심도로 천천히
        const want = sy[entry.unit?.surfaced ? 'surface' : entry.unit?.depth ?? 'shallow'] ?? sy.dive
        model.position.y += (want - model.position.y) * Math.min(1, dt * 1.2)
        entry.holder.userData.baseY = model.position.y
      }
      if (!entry.unit?.disabled) {
        model.rotation.x = Math.sin(time * 1.1 + phase) * 0.025
        model.rotation.z = Math.sin(time * 0.8 + phase) * 0.012
      }
      if (!entry.anim) wake.material.opacity += (0.22 - wake.material.opacity) * dt * 2
      if (this.showcase) wake.material.opacity = 0.8
      for (const m of this.rescueMarks?.values() ?? []) m.raft.position.y = 0.3 + Math.sin(time * 1.7 + m.raft.position.x) * 0.25
      model.userData.rotor && (model.userData.rotor.rotation.y += dt * 30)
      if (entry.holder.userData.flag && entry.holder.visible) waveFlag(entry.holder.userData.flag, time + phase * 3)
      if (model.userData.spin) model.userData.spin.rotation.y += dt * 2
      if (model.userData.spinner) model.userData.spinner.rotation.x += dt * 2
      damageFx(this, entry, dt, entry.unit ? HULLS[entry.unit.hull]?.look?.length : 12)
      if (entry.unit?.disabled && !entry.unit.static && !entry.holder.visible && !entry.wreck && this.wrecks) {
        // 가라앉은 함정은 해저에 잔해로 남는다(수중 시점에서 보임)
        entry.wreck = makeWreck(entry.holder, model, entry.sinkCause ?? 'missile', entry.holder.userData.len ?? 12)
        this.wrecks.add(entry.wreck)
        entry.sink = Math.max(entry.sink ?? 0, 1)
        // 위에서도 침몰 위치를 알 수 있게 수면에 작은 표지(수중 시점에서 잔해를 볼 수 있어요)
        const mark = labelSprite('✕', '#c9d6e0', 'rgba(20,30,40,.6)')
        mark.scale.set(4.5, 4.5, 1)
        mark.position.set(entry.holder.position.x, 2.5, entry.holder.position.z)
        mark.material.opacity = 0.75
        this.mapGroup.add(mark)
      }
      if (!entry.label.hidden) {
        const p = entry.holder.position.clone().add(new THREE.Vector3(0, this.camMode === 'close' ? 5 : 9, 0)).project(this.camera)
        entry.label.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px) translate(-50%, -100%)`
      }
    }
    this.renderer.render(this.scene, this.camera)
  }
}

let wakeTex = null
/** 설계(전무장) → 3D 표시용 업그레이드 값. */
function visualUp(unit) {
  const d = unit.design
  if (!d) return {}
  const up = { ...(d.up ?? {}) }
  const wpn = d.sys?.wpn ?? []
  if (d.sys) {
    const cells = wpn.filter((w) => w !== 'ram' && w !== 'ssm').length
    up.vls = cells >= 3 ? 2 : cells >= 2 ? 1 : 0
    up.ciws = wpn.includes('ksaam') ? 1 : 0
    up.ram = wpn.includes('ram')
    up.ssm = wpn.includes('ssm')
    up.gun = d.sys.gun
    // 이지스 구축함: 전투체계 기준선 9(2차형 프리셋)를 고르면 2차형(배치-II) 함형으로 보인다
    if (unit.hull === 'ddg') up.batch = d.sys.cs === 'bl9' ? 2 : 1
  }
  return up
}

/** 청해 기지: 방파제·건물·레이더 돔이 있는 작은 해상 기지(가상). */
function buildBase() {
  const g = new THREE.Group()
  const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
  const add = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    g.add(mesh)
    return mesh
  }
  add(new THREE.CylinderGeometry(HEX * 0.78, HEX * 0.86, 1.6, 6), m('#8d8f86'), 0, 0.2, 0).rotation.y = Math.PI / 6
  add(new THREE.BoxGeometry(HEX * 1.1, 0.8, 1.6), m('#a3a59b'), HEX * 0.3, 1.2, HEX * 0.55)
  for (const [x, z, w, h, d] of [[-3, -2, 5, 4, 4], [2.5, -3, 4, 6, 3.5], [-1, 3, 6, 3, 3], [4, 2, 3, 3.5, 3]]) add(new THREE.BoxGeometry(w, h, d), m('#d8dcd8'), x, 1 + h / 2, z)
  add(new THREE.CylinderGeometry(0.4, 0.5, 6, 8), m('#c9ced1'), -4.5, 4, 3.5)
  add(new THREE.SphereGeometry(2.2, 20, 14), m('#f2f4f4'), -4.5, 8, 3.5)
  add(new THREE.CylinderGeometry(0.15, 0.15, 7, 6), m('#59626b'), 2.5, 9.5, -3)
  const flagGeo = new THREE.PlaneGeometry(2.4, 1.4)
  add(flagGeo, new THREE.MeshBasicMaterial({ color: '#5fc3ff', side: THREE.DoubleSide }), 3.7, 12.2, -3)
  g.userData = { length: HEX * 1.6 }
  return g
}

function wakeTexture() {
  if (wakeTex) return wakeTex
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const g = canvas.getContext('2d')
  // 선미 뒤로 퍼지는 V자 포말(+x가 함 쪽)
  for (let i = 0; i < 900; i += 1) {
    const u = Math.random()
    const spread = (1 - u) * 0.42 + 0.04
    const side = Math.random() < 0.5 ? -1 : 1
    const along = Math.random()
    const v = 0.5 + side * spread * (along < 0.65 ? Math.random() : 1)
    const a = u * 0.55 * (0.5 + Math.random() * 0.5)
    g.fillStyle = `rgba(255,255,255,${a})`
    g.beginPath()
    g.arc(u * 256, v * 128, 1 + Math.random() * 3 * u, 0, Math.PI * 2)
    g.fill()
  }
  const grad = g.createLinearGradient(0, 0, 256, 0)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(1, 'rgba(255,255,255,0.35)')
  g.fillStyle = grad
  g.fillRect(0, 54, 256, 20)
  wakeTex = new THREE.CanvasTexture(canvas)
  return wakeTex
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms))
