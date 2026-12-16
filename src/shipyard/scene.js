// 렌더러·하늘·조명·후처리·카메라와 애니메이션 시계.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { Sky } from 'three/examples/jsm/objects/Sky.js'

export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t) => 1 - (1 - t) ** 3

export class Stage {
  constructor(canvas, { quality }) {
    this.quality = quality
    const high = quality === 'high'
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, high ? 2 : 1.5))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.8
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.Fog('#aebfca', 700, 3200)
    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 6000)
    this.camera.position.set(260, 150, 260)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.maxPolarAngle = Math.PI * 0.48
    this.controls.minDistance = 12
    this.controls.maxDistance = 900
    this.controls.target.set(0, 10, 20)
    this.userAt = -99
    this.controls.addEventListener('start', () => {
      this.camTween = null
      this.userAt = this.time
    })
    this.time = 0
    this.speed = 2
    this.tasks = []
    this.clock = new THREE.Timer()

    // 하늘(대기 산란) + 같은 하늘로 만든 환경광
    const sky = new Sky()
    sky.scale.setScalar(5000)
    const u = sky.material.uniforms
    u.turbidity.value = 4.5
    u.rayleigh.value = 1.4
    u.mieCoefficient.value = 0.004
    u.mieDirectionalG.value = 0.82
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 34), THREE.MathUtils.degToRad(145))
    u.sunPosition.value.copy(this.sunDir)
    this.scene.add(sky)
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const envScene = new THREE.Scene()
    const sky2 = new Sky()
    sky2.scale.setScalar(100)
    Object.assign(sky2.material.uniforms.sunPosition.value, this.sunDir)
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) sky2.material.uniforms[k].value = u[k].value
    envScene.add(sky2)
    this.scene.environment = pmrem.fromScene(envScene, 0).texture
    this.scene.environmentIntensity = 0.22
    pmrem.dispose()

    this.sun = new THREE.DirectionalLight('#fff1dc', 2.8)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(high ? 4096 : 2048, high ? 4096 : 2048)
    const sc = this.sun.shadow.camera
    sc.left = -210
    sc.right = 210
    sc.top = 210
    sc.bottom = -210
    sc.near = 10
    sc.far = 900
    sc.updateProjectionMatrix()
    this.sun.shadow.bias = -0.0003
    this.sun.shadow.normalBias = 0.5
    this.scene.add(this.sun, this.sun.target)
    this.shadowFocus = new THREE.Vector3(0, 0, 20)
    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#6b6150', 0.4)
    this.scene.add(this.hemi)

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: high ? 4 : 2 }))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    const qp = new URLSearchParams(location.search)
    if (high && qp.get('ao') !== '0') {
      this.ao = new GTAOPass(this.scene, this.camera, 1, 1)
      this.ao.updateGtaoMaterial({ radius: 3.5, distanceExponent: 1.4, thickness: 2, scale: 1.0, samples: 12 })
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 })
      this.ao.blendIntensity = 0.7
      this.composer.addPass(this.ao)
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 3.0)
    if (qp.get('bloom') !== '0') this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }

  resize() {
    const c = this.renderer.domElement
    const w = c.clientWidth || window.innerWidth
    const h = c.clientHeight || window.innerHeight
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.fov = w < h ? 52 : 38
    this.camera.updateProjectionMatrix()
  }

  /** 애니메이션 시간(속도 배율 적용)으로 dur초 동안 fn(k) 호출. */
  anim(dur, fn, curve = ease) {
    return new Promise((resolve) => {
      this.tasks.push({ t: 0, dur, fn, curve, resolve })
    })
  }

  wait(dur) {
    return this.anim(dur, () => {})
  }

  /** 카메라를 위치·주시점으로 부드럽게 옮긴다(사용자가 방금 조작했으면 건너뜀). */
  view(pos, target, dur = 1.6, force = false) {
    if (!force && this.time - this.userAt < 5) return
    this.camTween = { from: this.camera.position.clone(), fromT: this.controls.target.clone(), pos: pos.clone(), target: target.clone(), t: 0, dur }
  }

  step() {
    this.clock.update()
    // fixedDt: 검증·포스터 촬영 때 화면 없이 애니메이션을 빨리 돌리는 용도
    const d = this.clock.getDelta()
    const raw = this.fixedDt ?? Math.min(0.05, d)
    this.time += raw
    const dt = raw * this.speed
    for (const task of [...this.tasks]) {
      task.t += dt
      const k = Math.min(1, task.t / task.dur)
      task.fn(task.curve(k), k)
      if (k >= 1) {
        this.tasks.splice(this.tasks.indexOf(task), 1)
        task.resolve()
      }
    }
    if (this.camTween) {
      const c = this.camTween
      c.t += raw
      const k = ease(Math.min(1, c.t / c.dur))
      this.camera.position.lerpVectors(c.from, c.pos, k)
      this.controls.target.lerpVectors(c.fromT, c.target, k)
      if (c.t >= c.dur) this.camTween = null
    }
    this.controls.update()
    // 그림자 범위를 관심 지점에 맞춰 이동
    this.sun.position.copy(this.shadowFocus).addScaledVector(this.sunDir, 420)
    this.sun.target.position.copy(this.shadowFocus)
    return { dt, raw }
  }

  render() {
    this.composer.render()
  }
}
