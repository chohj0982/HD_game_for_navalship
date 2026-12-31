// 무기고(전시장): 실제 야외 파노라마(HDRI, CC0) 위에 무기를 세워 놓고 돌려 본다.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import fieldHdr from './assets/field.hdr?inline'
import fieldPano from './assets/field-pano.webp?inline'
import fieldSky from './assets/field-sky.webp?inline'
import { assemble } from './models.js'
import { texSize } from './device.js'
import { buildOcean, skyDome, swell } from './ocean.js'

/** 파노라마 u(0~1)·고도각에서 태양 방향 (three.js 등장방형 규칙) */
export function sunFrom(u, el, rot = 0) {
  const a = (u - 0.5) * Math.PI * 2 + rot
  const e = THREE.MathUtils.degToRad(el)
  return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e))
}

/** 파일 안에 든 HDR을 바로 푼다. fetch로 읽으면 앱 안 화면의 보안 규칙에 막힐 수 있다 */
export async function loadHdr(url) {
  const L = new HDRLoader(), buf = url.startsWith('data:') ? Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer : await (await fetch(url)).arrayBuffer(), d = L.parse(buf)
  const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type)
  Object.assign(t, { colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, flipY: true, needsUpdate: true, mapping: THREE.EquirectangularReflectionMapping })
  return t
}
const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
/** 휴대폰에서는 2048보다 큰 그림을 반으로 줄여 올린다(그래픽 메모리가 4분의 1로 준다) */
export async function loadTex(url, srgb = true) {
  let i = await image(url)
  const w = texSize(i.width)
  if (w < i.width) { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(i.height * w / i.width); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i = c }
  const t = new THREE.Texture(i); t.needsUpdate = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** 줄눈과 얼룩이 있는 콘크리트 바닥(24m 한 판) */
function slab() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#8d8e89'; g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 1500; i += 1) { const v = Math.random(); g.fillStyle = v > 0.5 ? 'rgba(255,255,255,.02)' : 'rgba(0,0,0,.022)'; const r = 6 + Math.random() ** 3 * 34; g.beginPath(); g.arc(Math.random() * 1024, Math.random() * 1024, r, 0, 7); g.fill() }
  g.strokeStyle = 'rgba(40,42,40,.55)'; g.lineWidth = 2.5; for (let i = 0; i < 4; i += 1) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, 1024); g.moveTo(0, i * 256); g.lineTo(1024, i * 256); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

export class Studio {
  constructor(renderer, { q = 2 } = {}) {
    const high = q >= 2
    this.renderer = renderer
    this.high = high; this.q = q
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400)
    this.controls = new OrbitControls(this.camera, renderer.domElement)
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.06, minPolarAngle: 0.35, maxPolarAngle: 1.52, enablePan: false, autoRotate: true, autoRotateSpeed: 0.55 })
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false })
    const sun = new THREE.DirectionalLight(0xfff0dc, 4.4)
    sun.position.copy(sunFrom(0.59985, 33.8)).multiplyScalar(60)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar([1024, 2048, 4096, 4096][q])
    sun.shadow.bias = -0.0002
    sun.shadow.normalBias = 0.025
    sun.shadow.radius = 2.5
    this.sun = sun
    this.scene.add(sun, sun.target)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.ShadowMaterial({ opacity: 0.62, color: 0x0a0806 }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.004
    shadow.receiveShadow = true
    this.scene.add(shadow)
    this.shadow = shadow
    this.holder = new THREE.Group()
    this.scene.add(this.holder)
    this.ready = this.load()
    this.unit = null
  }

  async load() {
    const [hdr, pano] = await Promise.all([loadHdr(fieldHdr), loadTex(fieldPano)])
    const pm = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pm.fromEquirectangular(hdr).texture
    this.scene.environmentIntensity = 0.95
    pm.dispose(); hdr.dispose()
    pano.anisotropy = 8
    const sky = new GroundedSkybox(pano, 6, 130, this.high ? 128 : 64)
    sky.position.y = 6 - 0.01
    sky.material.color.setScalar(1.12)
    sky.renderOrder = -1
    this.sky = sky
    this.scene.add(sky)
  }

  /** 함정은 바다 위에 띄워 보여 준다 */
  async atSea(on) {
    this.wet = on
    if (on && !this.sea) {
      const S = { sun: sunFrom(0.59985, 33.8), sunCol: 0xfff0d8, sunI: 4.3, gain: 1.25, fog: 0xa9bccb, dens: 0.00019 }
      const tex = await (this.seaTex ??= loadTex(fieldSky))
      if (!this.sea) {
        tex.wrapS = THREE.RepeatWrapping; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter
        const none = { value: Array.from({ length: 5 }, () => new THREE.Vector4(1e6, 1e6, 1, 0)) }
        const map = { ext: 10, n: 8, h: new Float32Array(64).fill(-30) }
        this.sea = buildOcean({ renderer: this.renderer, scene: this.scene, map, sky: S, skyTex: tex, high: this.high, zoneU: none, zoneC: { value: Array.from({ length: 5 }, () => new THREE.Color(1, 1, 1)) }, zoneA: { value: 0 }, sea: 0.55 })
        this.dome = skyDome(S, tex); this.scene.add(this.dome)
      }
    }
    const w = Boolean(this.wet && this.sea)
    if (this.sea) this.sea.mesh.visible = this.dome.visible = w
    if (this.sky) this.sky.visible = !w
    this.shadow.visible = !w
    this.camera.far = w || this.dry ? 12000 : 400; this.camera.near = w || this.dry ? 1 : 0.1; this.camera.updateProjectionMatrix()
  }

  /** 물을 빼고 건선거에 올려 선저까지 보여 준다. 받침목 배치는 겉모습용이고 실제 도면이 아니다 */
  drain(on) {
    const u = this.unit; this.dry = Boolean(on && u?.ship)
    if (this.dock) { this.scene.remove(this.dock); this.dock.traverse((o) => o.geometry?.dispose()); this.dock = null; this.scene.fog = null }
    this.atSea(Boolean(u?.ship && !this.dry))
    if (!u?.ship) return
    u.root.rotation.set(0, 0, 0); u.root.position.y = 0; this.controls.minPolarAngle = 0; this.controls.maxPolarAngle = this.dry ? 1.56 : (this.polar ??= this.controls.maxPolarAngle)
    if (!this.dry) { this.controls.target.y = u.midY; return }
    const L = u.length, B = u.beam, box = new THREE.Box3().setFromObject(u.body), y0 = u.sub ? -B / 2 : box.min.y, H = u.sub ? Math.max(1.8, y0 - box.min.y + 0.5) : 1.8, g = this.dock = new THREE.Group(), std = (c, r = 0.95) => new THREE.MeshStandardMaterial({ color: c, roughness: r })
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6000, 48).rotateX(-Math.PI / 2), std(0xffffff)), pit = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.3, B * 3).rotateX(-Math.PI / 2), std(0x6a6b67)); floor.position.y = -0.04; floor.material.map = pit.material.map = this.slab ??= slab(); { const a = floor.geometry.attributes.position, uv = floor.geometry.attributes.uv; for (let i = 0; i < a.count; i += 1) uv.setXY(i, a.getX(i) / 24, a.getZ(i) / 24) } { const uv = pit.geometry.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i) * L * 1.3 / 24, uv.getY(i) * B * 3 / 24) } pit.material.color.set(0xb9b8b2); floor.receiveShadow = pit.receiveShadow = true; g.add(floor, pit)
    const n = Math.floor(L * 0.72 / 4.5), M = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, H, 2.2), std(0x8a7354), n * 3), m = new THREE.Matrix4(); for (let i = 0; i < n; i += 1) for (const k of [-1, 0, 1]) M.setMatrixAt(i * 3 + k + 1, m.makeTranslation((i - (n - 1) / 2) * 4.5, H / 2, k * B * 0.2)); M.castShadow = M.receiveShadow = true; g.add(M)
    const line = std(0xd8c04a); for (const k of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.3, 0.35).rotateX(-Math.PI / 2), line); q.position.set(0, 0.03, k * B * 1.5); q.receiveShadow = true; g.add(q) }
    this.scene.add(g); u.root.position.y = H - y0; this.controls.target.y = H - y0
    if (this.dome) { this.dome.visible = true; this.dome.position.set(0, 0, 0); if (this.sky) this.sky.visible = false } this.scene.fog = new THREE.Fog(0xa9bccb, L * 3, 3600)
  }

  setLevel(q) {
    if (q === this.q) return
    this.q = q; this.high = q >= 2
    if (!this.high) { this.composer?.dispose(); this.composer = null }
    const s = this.sun.shadow; s.mapSize.setScalar([1024, 2048, 4096, 4096][q]); s.map?.dispose(); s.map = null
    if (this.def) this.show(this.def)
  }

  resize(w, h, pr) {
    this.w = w; this.h = h
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    if (!this.high) return
    this.composer?.dispose()
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 })
    const c = new EffectComposer(this.renderer, rt)
    c.setPixelRatio(pr); c.setSize(w, h)
    c.addPass(new RenderPass(this.scene, this.camera))
    const ao = new GTAOPass(this.scene, this.camera, w, h)
    ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.25, samples: 12 })
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 12 })
    ao.blendIntensity = 0.95
    const draw = ao.render.bind(ao)
    ao.render = (...a) => { const l = [this.sky, this.sea?.mesh, this.dome].filter((o) => o?.visible); for (const o of l) o.visible = false; draw(...a); for (const o of l) o.visible = true }
    c.addPass(ao)
    c.addPass(new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.13, 0.5, 1.4))
    c.addPass(new OutputPass())
    c.addPass(new SMAAPass())
    this.composer = c
  }

  show(def, { side = 0.75 } = {}) {
    this.unit?.dispose()
    this.holder.clear()
    const u = assemble(def, { hi: true, quality: this.q ? 2 : 1, studio: true })
    this.unit = u; this.def = def
    if (this.dock || this.dry) this.drain(false)
    this.atSea(Boolean(u.ship))
    this.holder.add(u.root)
    const r = u.radius
    const k = Math.max(1, r / 13) // 큰 폭격기는 배경도 넓힌다
    if (this.sky && !u.ship) { this.sky.scale.setScalar(k); this.sky.position.y = 6 * k - 0.01 }
    const s = this.sun.shadow.camera
    Object.assign(s, { left: -r * 1.4, right: r * 1.4, top: r * 1.4, bottom: -r * 1.4, near: 5, far: 60 + r * 3 })
    s.updateProjectionMatrix()
    this.sun.target.position.set(0, 0, 0)
    this.controls.target.set(0, u.midY, 0)
    this.controls.minDistance = r * 1.1
    this.controls.maxDistance = Math.min(60, r * 4)
    this.controls.autoRotate = true
    this.frameTo(side, 0.16)
  }

  frameTo(az, el, k = 1) {
    const u = this.unit
    const fit = Math.max(1, 1.25 / this.camera.aspect)
    const d = u.radius * (u.ship ? 2.05 : 2.75) * fit * k
    this.controls.maxDistance = Math.max(Math.min(60, u.radius * 4), d * 1.15)
    this.camera.position.set(Math.cos(az) * Math.cos(el) * d, u.midY + Math.sin(el) * d, Math.sin(az) * Math.cos(el) * d)
    this.controls.update()
  }

  frame(dt, t) {
    this.controls.update()
    this.unit?.tick?.(dt, t)
    if (this.wet && this.sea && this.unit?.ship) {
      const u = this.unit, L = u.length * 0.3
      if (this.camera.position.y < 3) this.camera.position.y = 3
      if (!u.sub) { const a = swell(L, 0, t, 0.55), b = swell(-L, 0, t, 0.55); u.root.position.y = (a + b) * 0.2; u.root.rotation.z = Math.atan2(a - b, L * 2) * 0.5; u.root.rotation.x = swell(0, 9, t, 0.55) * 0.012 }
      this.sea.ships([{ x: 0, z: 0, h: 0, v: 1.6, len: u.length, beam: u.beam }])
      this.dome.position.copy(this.camera.position)
      this.sea.frame(this.camera, t); this.sea.mirror(this.camera, [this.dome], this.w, this.h)
    }
    if (this.composer) this.composer.render(dt)
    else this.renderer.render(this.scene, this.camera)
  }
}
