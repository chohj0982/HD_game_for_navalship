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
import { assemble } from './models.js'

/** 파노라마 u(0~1)·고도각에서 태양 방향 (three.js 등장방형 규칙) */
export function sunFrom(u, el, rot = 0) {
  const a = (u - 0.5) * Math.PI * 2 + rot
  const e = THREE.MathUtils.degToRad(el)
  return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e))
}

export const loadHdr = (url) => new Promise((ok, no) => new HDRLoader().load(url, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; ok(t) }, undefined, no))
export const loadTex = (url, srgb = true) => new Promise((ok, no) => new THREE.TextureLoader().load(url, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; ok(t) }, undefined, no))

export class Studio {
  constructor(renderer, { high = true } = {}) {
    this.renderer = renderer
    this.high = high
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400)
    this.controls = new OrbitControls(this.camera, renderer.domElement)
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.06, minPolarAngle: 0.35, maxPolarAngle: 1.52, enablePan: false, autoRotate: true, autoRotateSpeed: 0.55 })
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false })
    const sun = new THREE.DirectionalLight(0xfff0dc, 4.4)
    sun.position.copy(sunFrom(0.59985, 33.8)).multiplyScalar(60)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(high ? 4096 : 2048)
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
    ao.render = (...a) => { if (this.sky) this.sky.visible = false; draw(...a); if (this.sky) this.sky.visible = true }
    c.addPass(ao)
    c.addPass(new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.13, 0.5, 1.4))
    c.addPass(new OutputPass())
    c.addPass(new SMAAPass())
    this.composer = c
  }

  show(def, { side = 0.75 } = {}) {
    this.unit?.dispose()
    this.holder.clear()
    const u = assemble(def, { hi: true, quality: 2, studio: true })
    this.unit = u
    this.holder.add(u.root)
    const r = u.radius
    const k = Math.max(1, r / 13) // 큰 폭격기는 배경도 넓힌다
    if (this.sky) { this.sky.scale.setScalar(k); this.sky.position.y = 6 * k - 0.01 }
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
    const d = u.radius * 2.75 * fit * k
    this.controls.maxDistance = Math.max(Math.min(60, u.radius * 4), d * 1.15)
    this.camera.position.set(Math.cos(az) * Math.cos(el) * d, u.midY + Math.sin(el) * d, Math.sin(az) * Math.cos(el) * d)
    this.controls.update()
  }

  frame(dt, t) {
    this.controls.update()
    this.unit?.tick?.(dt, t)
    if (this.composer) this.composer.render(dt)
    else this.renderer.render(this.scene, this.camera)
  }
}
