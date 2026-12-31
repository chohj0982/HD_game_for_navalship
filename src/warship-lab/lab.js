// 군함 모델 검수실: 같은 모델을 스튜디오·바다 장면, 4K 포스터(GTAO·SMAA), 실루엣 모드로 렌더하고
// 참고 이미지를 반투명으로 겹치거나(사용자가 직접 불러옴), 참고 이미지의 배 영역(마스크)과 실루엣이 가장 잘 겹치는
// 카메라를 찾아(넬더-미드) 겹침 점수(IoU)와 차이 지도를 보여 준다. 참고 이미지는 저장소에 넣지 않는다(저작권).
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { buildWarship } from '../fleet-ops/warship.js'
import { AUX_TYPES, buildAuxShip } from '../fleet-ops/auxships.js'
import { buildWake } from '../fleet-ops/wakeFoam.js'

const q = new URLSearchParams(location.search)
const W = Number(q.get('w') || innerWidth)
const H = Number(q.get('h') || innerHeight)
const canvas = document.getElementById('c')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(q.get('w') ? 1 : Math.min(2, devicePixelRatio))
renderer.setSize(W, H, !q.get('w'))
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = Number(q.get('exp') || 1.0)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, W / H, 2, 9000)
const pmrem = new THREE.PMREMGenerator(renderer)
const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

const sun = new THREE.DirectionalLight('#fff4e2', 3.2)
sun.castShadow = true
sun.shadow.mapSize.set(4096, 4096)
Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 700 })
sun.shadow.bias = -0.0002
sun.shadow.normalBias = 0.04
scene.add(sun, sun.target)
const fill = new THREE.HemisphereLight('#e8f2ff', '#40484f', 0.5)
scene.add(fill)

let ship = null
let mode = q.get('scene') || 'studio'
const state = { type: q.get('type') || 'ddg', team: q.get('team') || 'blue', up: JSON.parse(q.get('up') || '{"asw":1}') }

// ── 장면 ─────────────────────────────────────────────
const studio = new THREE.Group()
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShadowMaterial({ opacity: 0.32 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -7.2
  ground.receiveShadow = true
  studio.add(ground)
}
let sea = null
function buildSea() {
  const g = new THREE.Group()
  const sky = new Sky()
  sky.scale.setScalar(5000)
  const u = sky.material.uniforms
  u.turbidity.value = 2.2
  u.rayleigh.value = 2.6
  u.mieCoefficient.value = 0.002
  u.mieDirectionalG.value = 0.82
  const elev = Number(q.get('sunEl') || 24)
  const azim = Number(q.get('sunAz') || 140)
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(azim))
  u.sunPosition.value.copy(sunDir)
  g.add(sky)
  // 바다: 짙은 남색 + 잔물결 노멀맵 + 하늘 환경 반사(거울 반사 대신 거칠기로 흐리게)
  const waterNormals = noiseNormalTexture()
  waterNormals.repeat.set(825, 825)
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(30000, 30000),
    new THREE.MeshPhysicalMaterial({ color: '#0b3550', roughness: 0.22, metalness: 0, normalMap: waterNormals, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 6 }),
  )
  water.rotation.x = -Math.PI / 2
  water.receiveShadow = true
  water.material.uniforms = { time: { value: 0 } }
  g.add(water)
  g.userData = { sky, water, sunDir }
  return g
}
/** 바다 노멀맵(여러 주파수 사인 + 잡음, 타일링) */
function noiseNormalTexture() {
  const N = 512
  const h = new Float32Array(N * N)
  const waves = []
  let s = 9
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  // 넓은 스펙트럼(긴 너울 + 잔물결), 진폭 ∝ 1/k
  for (let i = 0; i < 90; i += 1) {
    const k = 2 + Math.pow(r(), 1.8) * 40
    const a = r() * 6.283
    waves.push({ kx: Math.round(Math.cos(a) * k), ky: Math.round(Math.sin(a) * k * 0.7), a: 1.6 / k, p: r() * 6.283 })
  }
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    let v = 0
    for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / N) * 6.283 + w.p)
    h[y * N + x] = v
  }
  const data = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]
    const dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]
    const n = new THREE.Vector3(-dx * 0.9, -dy * 0.9, 1).normalize()
    const i = (y * N + x) * 4
    data[i] = (n.x * 0.5 + 0.5) * 255
    data[i + 1] = (n.y * 0.5 + 0.5) * 255
    data[i + 2] = (n.z * 0.5 + 0.5) * 255
    data[i + 3] = 255
  }
  const t = new THREE.DataTexture(data, N, N)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}

function setScene(m) {
  mode = m
  scene.remove(studio)
  if (sea) scene.remove(sea)
  if (m === 'sea') {
    if (!sea) sea = buildSea()
    scene.add(sea)
    const rt = pmrem.fromScene(sea.userData.sky, 0, 1, 4000)
    scene.environment = rt.texture
    scene.environmentIntensity = Number(q.get('env') || 0.12)
    scene.background = null
    sun.position.copy(sea.userData.sunDir).multiplyScalar(400)
    sun.intensity = 1.7
    fill.intensity = 0.18
    scene.fog = new THREE.Fog('#d3dde4', 900, 4200)
    renderer.toneMappingExposure = Number(q.get('exp') || 0.62)
    if (ship) ship.position.y = 0
  } else {
    scene.add(studio)
    scene.fog = null
    scene.environment = roomEnv
    scene.environmentIntensity = 0.4
    scene.background = new THREE.Color(q.get('bg') || '#eceef0')
    sun.position.set(120, 200, 190)
    sun.intensity = 3.2
    fill.intensity = 0.35
    renderer.toneMappingExposure = Number(q.get('exp') || 0.9)
    if (ship) ship.position.y = 0
  }
}

function loadShip() {
  if (ship) scene.remove(ship)
  ship = (AUX_TYPES.includes(state.type) ? buildAuxShip : buildWarship)({ type: state.type, up: state.up, team: state.team })
  ship.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true
      n.receiveShadow = true
    }
  })
  scene.add(ship)
  // 항주 물거품(바다 장면 + wake=속력 0~1)
  if (q.get('wake')) {
    const wl = ship.userData.waterline
    const n = wl.hb.length - 1
    const hb = (x) => {
      const t = Math.min(1, Math.max(0, (x - wl.xAft) / (wl.xBow - wl.xAft))) * n
      const i = Math.min(n - 1, Math.floor(t))
      return wl.hb[i] + (wl.hb[i + 1] - wl.hb[i]) * (t - i)
    }
    const wk = buildWake({ length: ship.userData.length, beam: ship.userData.beam, speed: Number(q.get('wake')), xBow: wl.xBow, xAft: wl.xAft, hb })
    ship.add(wk)
  }
  window.lab.shipInfo = { length: ship.userData.length, beam: ship.userData.beam }
}

// ── 카메라(배 중심 기준 구면 좌표) ─────────────────────
const view = { az: 35, el: 18, dist: 230, fov: 26, tx: 0, ty: 4, tz: 0, roll: 0, sx: 0, sy: 0 }
function applyView(v = view) {
  Object.assign(view, v)
  camera.fov = view.fov
  camera.aspect = W / H
  const target = new THREE.Vector3(view.tx, view.ty, view.tz)
  const p = new THREE.Vector3().setFromSphericalCoords(view.dist, THREE.MathUtils.degToRad(90 - view.el), THREE.MathUtils.degToRad(90 - view.az))
  camera.position.copy(target).add(p)
  camera.up.set(0, 1, 0)
  camera.lookAt(target)
  camera.rotateZ(THREE.MathUtils.degToRad(view.roll))
  // 화면상 이동(렌즈 시프트)
  camera.setViewOffset(W, H, view.sx * W, view.sy * H, W, H)
  camera.updateProjectionMatrix()
  sun.target.position.copy(target)
}

// ── 포스터 후처리 ─────────────────────────────────────
let composer = null
function posterComposer() {
  if (composer) return composer
  composer = new EffectComposer(renderer)
  composer.setPixelRatio(1)
  composer.setSize(W, H)
  composer.addPass(new RenderPass(scene, camera))
  const ao = new GTAOPass(scene, camera, W, H)
  ao.updateGtaoMaterial({ radius: Number(q.get('aoR') || 4), distanceExponent: 1.0, thickness: 6, scale: 2.0, samples: 24 })
  ao.blendIntensity = Number(q.get('ao') || 1.0)
  if (q.get('aoOnly')) ao.output = GTAOPass.OUTPUT.Denoise
  // 투명한 물거품은 AO 깊이·법선 패스에서 뺀다(수평선 쪽 검은 얼룩 방지)
  const baseHide = ao._overrideVisibility.bind(ao)
  ao._overrideVisibility = () => {
    baseHide()
    scene.traverse((o) => {
      if (o.name === 'wake' && o.visible) {
        o.visible = false
        ao._visibilityCache.push(o)
      }
    })
  }
  composer.addPass(ao)
  composer.addPass(new OutputPass())
  composer.addPass(new SMAAPass())
  return composer
}

function render(poster = q.get('poster') === '1') {
  applyView()
  if (poster) posterComposer().render()
  else renderer.render(scene, camera)
}

// ── 실루엣·겹침 점수 ─────────────────────────────────
const black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })
const waterMask = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }))
waterMask.position.y = 0.2
let refMask = null
let refW = 0
let refH = 0
const SW = 320
let sil = null
function silhouette(v) {
  const sh = Math.round((SW * H) / W)
  if (!sil) sil = new THREE.WebGLRenderTarget(SW, sh)
  applyView(v)
  const oldBg = scene.background
  const vis = []
  scene.children.forEach((c) => {
    if (c !== ship) {
      vis.push([c, c.visible])
      c.visible = false
    }
  })
  scene.background = new THREE.Color('#ffffff')
  // 배 재질을 검정으로 바꾸고, 사진 비교(clip=1)면 흰 수면으로 수선 아래를 가린다
  const swapped = []
  ship.traverse((n) => {
    if (n.isMesh) {
      swapped.push([n, n.material])
      n.material = black
    }
  })
  if (q.get('clip') === '1') scene.add(waterMask)
  renderer.setRenderTarget(sil)
  renderer.render(scene, camera)
  scene.remove(waterMask)
  swapped.forEach(([n, m]) => (n.material = m))
  const px = new Uint8Array(SW * sh * 4)
  renderer.readRenderTargetPixels(sil, 0, 0, SW, sh, px)
  renderer.setRenderTarget(null)
  scene.background = oldBg
  vis.forEach(([c, v0]) => (c.visible = v0))
  // 아래→위 뒤집기, 1=배
  const m = new Uint8Array(SW * sh)
  for (let y = 0; y < sh; y += 1) for (let x = 0; x < SW; x += 1) m[(sh - 1 - y) * SW + x] = px[(y * SW + x) * 4] < 128 ? 1 : 0
  return { m, w: SW, h: sh }
}
async function loadRefMask(url) {
  const img = await new Promise((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = url
  })
  const sh = Math.round((SW * H) / W)
  const c = document.createElement('canvas')
  c.width = SW
  c.height = sh
  const g = c.getContext('2d')
  g.drawImage(img, 0, 0, SW, sh)
  const d = g.getImageData(0, 0, SW, sh).data
  refMask = new Uint8Array(SW * sh)
  // 검정=배, 흰색=배경, 회색=판정 제외(그림자·글자 등)
  for (let i = 0; i < SW * sh; i += 1) refMask[i] = d[i * 4] < 64 ? 1 : d[i * 4] > 192 ? 0 : 2
  refW = SW
  refH = sh
  return refMask.reduce((a, b) => a + b, 0)
}
function iou(v) {
  const s = silhouette(v)
  let inter = 0
  let uni = 0
  for (let i = 0; i < s.m.length; i += 1) {
    const a = s.m[i]
    const b = refMask[i]
    if (b === 2) continue
    inter += a & b
    uni += a | b
  }
  return uni ? inter / uni : 0
}
/** 넬더-미드로 카메라 맞추기 */
function fit(keys, steps, iters = 160) {
  const x0 = keys.map((k) => view[k])
  const f = (x) => {
    const v = { ...view }
    keys.forEach((k, i) => (v[k] = x[i]))
    return -iou(v)
  }
  const n = keys.length
  let simplex = [x0]
  for (let i = 0; i < n; i += 1) {
    const x = x0.slice()
    x[i] += steps[i]
    simplex.push(x)
  }
  let vals = simplex.map(f)
  for (let it = 0; it < iters; it += 1) {
    const order = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b])
    simplex = order.map((i) => simplex[i])
    vals = order.map((i) => vals[i])
    const c = new Array(n).fill(0)
    for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) c[j] += simplex[i][j] / n
    const xr = c.map((cj, j) => cj + (cj - simplex[n][j]))
    const fr = f(xr)
    if (fr < vals[0]) {
      const xe = c.map((cj, j) => cj + 2 * (cj - simplex[n][j]))
      const fe = f(xe)
      if (fe < fr) {
        simplex[n] = xe
        vals[n] = fe
      } else {
        simplex[n] = xr
        vals[n] = fr
      }
    } else if (fr < vals[n - 1]) {
      simplex[n] = xr
      vals[n] = fr
    } else {
      const xc = c.map((cj, j) => cj + 0.5 * (simplex[n][j] - cj))
      const fc = f(xc)
      if (fc < vals[n]) {
        simplex[n] = xc
        vals[n] = fc
      } else {
        for (let i = 1; i <= n; i += 1) {
          simplex[i] = simplex[i].map((v, j) => simplex[0][j] + 0.5 * (v - simplex[0][j]))
          vals[i] = f(simplex[i])
        }
      }
    }
  }
  const best = vals.indexOf(Math.min(...vals))
  keys.forEach((k, i) => (view[k] = simplex[best][i]))
  return { iou: -vals[best], view: { ...view } }
}
/** 차이 지도: 참고만(빨강), 모델만(파랑), 겹침(회색) */
function diffImage() {
  const s = silhouette(view)
  const c = document.createElement('canvas')
  c.width = s.w
  c.height = s.h
  const g = c.getContext('2d')
  const img = g.createImageData(s.w, s.h)
  for (let i = 0; i < s.m.length; i += 1) {
    const a = s.m[i]
    const b = refMask[i]
    const col = b === 2 ? [235, 235, 200] : a && b ? [120, 126, 132] : b ? [225, 60, 50] : a ? [40, 120, 230] : [255, 255, 255]
    img.data.set([...col, 255], i * 4)
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}
/** 모델 실루엣 외곽선(투명 PNG) — 참고 이미지 위에 얹어 비교 */
function outlineImage(scale = 1, color = [0, 220, 255]) {
  const s = silhouette(view)
  const c = document.createElement('canvas')
  c.width = s.w
  c.height = s.h
  const g = c.getContext('2d')
  const img = g.createImageData(s.w, s.h)
  for (let y = 1; y < s.h - 1; y += 1) for (let x = 1; x < s.w - 1; x += 1) {
    const i = y * s.w + x
    if (s.m[i] && (!s.m[i - 1] || !s.m[i + 1] || !s.m[i - s.w] || !s.m[i + s.w])) img.data.set([...color, 255], i * 4)
  }
  g.putImageData(img, 0, 0)
  void scale
  return c.toDataURL('image/png')
}

window.lab = {
  view, applyView, render, setScene, loadShip, state, fit, iou, loadRefMask, diffImage, outlineImage,
  setShip(type, up, team) {
    Object.assign(state, { type, up: up ?? state.up, team: team ?? state.team })
    loadShip()
  },
  ship: () => ship,
  stats() {
    let tris = 0
    let meshes = 0
    ship.traverse((n) => {
      if (n.isMesh) {
        meshes += 1
        const g = n.geometry
        tris += (g.index ? g.index.count : g.attributes.position.count) / 3
      }
    })
    return { tris: Math.round(tris), meshes }
  },
}

loadShip()
setScene(mode)
for (const k of Object.keys(view)) if (q.has(k)) view[k] = Number(q.get(k))
if (q.get('ship') === 'off') ship.visible = false

// ── 대화형 UI(사람이 볼 때) ───────────────────────────
if (!q.get('w')) {
  const ui = document.getElementById('ui')
  ui.hidden = false
  const sel = (id, fn) => document.getElementById(id).addEventListener('input', (e) => fn(e.target.value))
  sel('type', (v) => window.lab.setShip(v))
  sel('scene', (v) => setScene(v))
  sel('opacity', (v) => (document.getElementById('ref').style.opacity = v))
  document.getElementById('file').addEventListener('change', (e) => {
    const file = e.target.files[0]
    if (file) document.getElementById('ref').src = URL.createObjectURL(file)
  })
  let drag = null
  canvas.addEventListener('pointerdown', (e) => (drag = { x: e.clientX, y: e.clientY, az: view.az, el: view.el }))
  addEventListener('pointerup', () => (drag = null))
  addEventListener('pointermove', (e) => {
    if (!drag) return
    view.az = drag.az - (e.clientX - drag.x) * 0.3
    view.el = Math.max(-10, Math.min(85, drag.el + (e.clientY - drag.y) * 0.3))
  })
  canvas.addEventListener('wheel', (e) => (view.dist *= e.deltaY > 0 ? 1.08 : 0.92))
  const tick = () => {
    const t = performance.now() / 1000
    if (sea) sea.userData.water.material.uniforms.time.value = t * 0.5
    const r = ship.getObjectByName('rotor')
    if (r) r.rotation.y = t * 12
    const sp = ship.getObjectByName('spin')
    if (sp) sp.rotation.y = t * 1.5
    render(false)
    document.getElementById('view').textContent = Object.entries(view).map(([k, v]) => `${k}=${(+v).toFixed(1)}`).join(' ')
    requestAnimationFrame(tick)
  }
  tick()
} else {
  if (sea) sea.userData.water.material.uniforms.time.value = Number(q.get('t') || 3)
  window.lab.ready = true
}
