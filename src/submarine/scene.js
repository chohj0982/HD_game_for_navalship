// 수중함 3D 장면: 수중 잠항 / 도크 검토 / 나란히 비교.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { SUB_CLASSES, hullRadius } from './classes.js'
import { buildSubmarine } from './build.js'
import { sToX } from './geometry.js'
import { concreteTexture, softDot } from './textures.js'

const DEEP = new THREE.Color(0x06263a)

const skyShader = {
  uniforms: { uSun: { value: new THREE.Vector3(0.25, 1, 0.35).normalize() } },
  vertexShader: `varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w;
}`,
  fragmentShader: `varying vec3 vDir;
uniform vec3 uSun;
void main() {
  float y = vDir.y;
  vec3 top = vec3(0.30, 0.72, 0.86);
  vec3 mid = vec3(0.035, 0.22, 0.33);
  vec3 low = vec3(0.004, 0.025, 0.05);
  vec3 c = mix(mid, top, smoothstep(0.05, 0.95, y));
  c = mix(c, low, smoothstep(0.0, -0.75, y));
  float sun = pow(max(dot(normalize(vDir), uSun), 0.0), 18.0);
  c += vec3(0.55, 0.85, 0.95) * sun * 0.55 * smoothstep(0.0, 0.6, y);
  gl_FragColor = vec4(c, 1.0);
}`,
}

const rayShader = {
  vertexShader: `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 vUv;
uniform float uTime;
uniform float uSeed;
uniform float uPower;
void main() {
  float edge = pow(sin(3.14159 * vUv.x), 2.2);
  float fall = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
  float flicker = 0.65 + 0.35 * sin(uTime * 0.7 + uSeed * 7.0 + vUv.x * 5.0);
  float a = edge * fall * flicker * uPower;
  gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * a, a);
}`,
}

const gradeShader = {
  uniforms: { tDiffuse: { value: null }, uVignette: { value: 0.32 }, uContrast: { value: 0.0 }, uGrain: { value: 0.025 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse;
uniform float uVignette;
uniform float uContrast;
uniform float uGrain;
uniform float uTime;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
void main() {
  vec4 c = texture2D(tDiffuse, vUv);
  vec2 d = vUv - 0.5;
  float v = 1.0 - uVignette * smoothstep(0.25, 0.85, length(d * vec2(1.1, 1.0)) * 1.25);
  // 부드러운 S자 대비 + 그림자 살짝 차갑게, 밝은 곳 살짝 따뜻하게
  vec3 sc = c.rgb * c.rgb * (3.0 - 2.0 * c.rgb);
  c.rgb = mix(c.rgb, sc, uContrast);
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  c.rgb += (vec3(-0.012, 0.0, 0.016) * (1.0 - lum) + vec3(0.014, 0.006, -0.01) * lum) * uContrast * 2.0;
  c.rgb *= v;
  c.rgb += (hash(vUv * 937.0) - 0.5) * uGrain;
  gl_FragColor = c;
}`,
}

function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export class SubScene {
  constructor(canvas, { onLabels } = {}) {
    this.canvas = canvas
    this.onLabels = onLabels || (() => {})
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.3, 2500)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.minDistance = 8
    this.controls.maxDistance = 420
    this.controls.addEventListener('start', () => {
      this.tween = null
    })
    this.uniforms = { uTime: { value: 0 }, uCaustic: { value: 1 } }
    this.clock = new THREE.Clock()
    this.subs = []
    this.config = { cls: 'n', tail: null, mode: 'dive', bands: false }
    this.paused = false

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    // 도크 반사 환경: 밝은 하늘·또렷한 지평선·회색 바닥 + 위쪽 큰 소프트박스 두 장.
    // 클리어코트 선체에 수평 반사선이 길게 생겨 곡면이 읽힌다.
    const studio = new THREE.Scene()
    studio.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vDir;
void main(){
  float y = vDir.y;
  vec3 sky = mix(vec3(0.92,0.95,0.98), vec3(0.55,0.66,0.78), smoothstep(0.02,0.9,y));
  vec3 ground = mix(vec3(0.42,0.43,0.44), vec3(0.16,0.17,0.18), smoothstep(0.0,-0.6,y));
  vec3 c = y > 0.0 ? sky : ground;
  c += vec3(0.35) * exp(-abs(y) * 60.0);
  gl_FragColor = vec4(c, 1.0);
}`,
    })))
    for (const [x, z, w] of [[4, 3, 7], [-5, -2, 5]]) {
      const box = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.2), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }))
      box.material.color.setScalar(4)
      box.position.set(x, 8, z)
      box.lookAt(0, 0, 0)
      studio.add(box)
    }
    this.envDock = pmrem.fromScene(studio, 0.03).texture
    const envScene = new THREE.Scene()
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ ...skyShader, side: THREE.BackSide, uniforms: THREE.UniformsUtils.clone(skyShader.uniforms) })))
    this.envDive = pmrem.fromScene(envScene, 0.02).texture
    pmrem.dispose()

    this.buildLights()
    this.buildDive()
    this.buildDock()

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    // 도크 검토용 주변광 차폐: 세일 밑동·타 뿌리·받침목 아래 접촉 그늘을 살린다.
    this.ao = new GTAOPass(this.scene, this.camera, 1, 1)
    this.ao.updateGtaoMaterial({ radius: 2.4, distanceExponent: 1.6, thickness: 1.5, scale: 1.0, samples: 16 })
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 })
    this.ao.blendIntensity = 0.85
    this.composer.addPass(this.ao)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.55, 0.86)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.grade = new ShaderPass(gradeShader)
    this.composer.addPass(this.grade)

    this.resize()
    window.addEventListener('resize', () => this.resize())
    this.loop = this.loop.bind(this)
  }

  buildLights() {
    this.sun = new THREE.DirectionalLight(0xffffff, 3)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(4096, 4096)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.06
    this.scene.add(this.sun, this.sun.target)
    this.hemi = new THREE.HemisphereLight(0x9fdcff, 0x06121c, 1)
    this.rim = new THREE.DirectionalLight(0x6fc6ff, 1)
    this.scene.add(this.hemi, this.rim)
  }

  buildDive() {
    const dive = new THREE.Group()
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 64, 32), new THREE.ShaderMaterial({ ...skyShader, side: THREE.BackSide, depthWrite: false, fog: false }))
    sky.renderOrder = -10
    this.sky = sky
    dive.add(sky)
    this.rays = []
    for (let i = 0; i < 11; i += 1) {
      const mat = new THREE.ShaderMaterial({
        ...rayShader,
        uniforms: { uTime: this.uniforms.uTime, uSeed: { value: Math.random() }, uPower: { value: 0.3 + Math.random() * 0.35 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      })
      const w = 5 + Math.random() * 12
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(w, 180), mat)
      ray.userData.base = new THREE.Vector3(-70 + i * 14 + Math.random() * 8, 70, -30 + Math.random() * 50)
      ray.userData.tilt = 0.18 + Math.random() * 0.12
      dive.add(ray)
      this.rays.push(ray)
    }
    const count = 2600
    const pos = new Float32Array(count * 3)
    this.snowBox = new THREE.Vector3(180, 70, 120)
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * this.snowBox.x
      pos[i * 3 + 1] = (Math.random() - 0.5) * this.snowBox.y
      pos[i * 3 + 2] = (Math.random() - 0.5) * this.snowBox.z
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.snow = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.16, map: softDot(), transparent: true, opacity: 0.55, depthWrite: false, color: 0xa9dcef, sizeAttenuation: true }),
    )
    dive.add(this.snow)
    this.dive = dive
    this.scene.add(dive)
  }

  buildDock() {
    const dock = new THREE.Group()
    // 건조 도크: 콘크리트 바닥(8m 슬래브), 뒤쪽 계단식 측벽과 위 레일, 바닥 배수로
    const concrete = concreteTexture()
    concrete.repeat.set(800 / 32, 800 / 32)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: concrete, color: 0xa8aaab, roughness: 0.9, metalness: 0 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    dock.add(floor)
    const wallTex = concreteTexture()
    wallTex.repeat.set(12, 1)
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: 0xa3a6a7, roughness: 0.92 })
    const wallZ = -46
    const steps = [
      [0, 3.2, 0],
      [3.2, 3.2, -3],
      [6.4, 3.2, -6],
      [9.6, 3.4, -9],
    ]
    for (const [y, h, dz] of steps) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(320, h, 4), wallMat)
      step.position.set(0, y + h / 2, wallZ + dz - 2)
      step.castShadow = true
      step.receiveShadow = true
      dock.add(step)
    }
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe7b416, roughness: 0.5, metalness: 0.3 })
    for (let x = -150; x <= 150; x += 6) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), railMat)
      post.position.set(x, 13 + 0.55, wallZ - 9 - 1.2)
      dock.add(post)
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(300, 0.08, 0.08), railMat)
    rail.position.set(0, 14.05, wallZ - 9 - 1.2)
    dock.add(rail)
    const drain = new THREE.Mesh(new THREE.PlaneGeometry(320, 0.8), new THREE.MeshStandardMaterial({ color: 0x5d6264, roughness: 0.6 }))
    drain.rotation.x = -Math.PI / 2
    drain.position.set(0, 0.01, wallZ + 2.5)
    drain.receiveShadow = true
    dock.add(drain)
    this.blocks = new THREE.Group()
    dock.add(this.blocks)
    // 사람 크기 비교용 인형(1.8m)
    const person = new THREE.Group()
    const skin = new THREE.MeshStandardMaterial({ color: 0xf2a33a, roughness: 0.6 })
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.95, 6, 16), skin)
    body.position.y = 0.72
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }))
    head.position.y = 1.6
    person.add(body, head)
    person.traverse((o) => {
      o.castShadow = true
    })
    this.person = person
    dock.add(person)
    this.dock = dock
    this.scene.add(dock)
  }

  setConfig(patch) {
    this.config = { ...this.config, ...patch }
    this.rebuild()
  }

  rebuild() {
    for (const sub of this.subs) {
      this.scene.remove(sub.group)
      sub.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
      })
    }
    this.subs = []
    this.blocks.clear()
    const { mode, cls, tail, bands } = this.config
    const ids = mode === 'compare' ? ['x', 'n', 'k3000', 'k1800'] : [cls]
    const longest = Math.max(...ids.map((id) => SUB_CLASSES[id].length))
    ids.forEach((id, i) => {
      const data = SUB_CLASSES[id]
      const sub = buildSubmarine(data, { tail: mode === 'compare' ? data.tail : tail || data.tail, uniforms: this.uniforms, mastsUp: mode !== 'dive' })
      sub.bands.visible = bands
      const blockH = 1.5
      if (mode === 'dive') {
        sub.group.position.set(0, 0, 0)
      } else {
        const z = mode === 'compare' ? (i - (ids.length - 1) / 2) * 18 : 0
        sub.group.position.set(mode === 'compare' ? (longest - data.length) / 2 : 0, data.beam / 2 + blockH, z)
        // 반목(킬 블록): 콘크리트 받침 위에 나무 덧판
        const blockMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 })
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x6c7072, roughness: 0.9 })
        for (let s = data.length * 0.12; s < data.length * 0.86; s += 7.5) {
          const h = blockH + (data.beam / 2 - hullRadius(data, s)) + 0.2
          const cap = Math.min(0.45, h * 0.35)
          const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, h - cap, 3.4), baseMat)
          base.position.set(sub.group.position.x + sToX(data, s), (h - cap) / 2, z)
          const block = new THREE.Mesh(new THREE.BoxGeometry(1.4, cap, 3.0), blockMat)
          block.position.set(sub.group.position.x + sToX(data, s), h - cap / 2, z)
          for (const m of [base, block]) {
            m.castShadow = true
            m.receiveShadow = true
            this.blocks.add(m)
          }
        }
      }
      sub.baseY = sub.group.position.y
      this.scene.add(sub.group)
      this.subs.push(sub)
    })
    this.applyMode()
  }

  applyMode() {
    const { mode } = this.config
    const main = this.subs[0].cls
    const L = Math.max(...this.subs.map((s) => s.cls.length))
    const dive = mode === 'dive'
    this.dive.visible = dive
    this.dock.visible = !dive
    this.uniforms.uCaustic.value = dive ? 1 : 0
    if (dive) {
      this.scene.background = DEEP
      this.scene.environment = this.envDive
      this.scene.environmentIntensity = 0.75
      this.scene.fog = new THREE.FogExp2(0x0a3550, 0.0052)
      this.sun.color.set(0xcff3ff)
      this.sun.intensity = 3.4
      this.sun.position.set(18, 90, 30)
      this.hemi.color.set(0x7cc8ec)
      // 물속 산란광: 아래쪽도 완전히 검지 않게 푸른 반사광을 깐다
      this.hemi.groundColor.set(0x0b3348)
      this.hemi.intensity = 1.15
      this.rim.color.set(0x3fa7e0)
      this.rim.intensity = 1.9
      this.rim.position.set(-60, -10, -50)
      this.renderer.toneMappingExposure = 1.15
      this.bloom.enabled = true
      this.ao.enabled = false
      this.bloom.strength = 0.2
      this.grade.uniforms.uVignette.value = 0.42
      this.grade.uniforms.uContrast.value = 0.2
    } else {
      this.scene.background = new THREE.Color(0xdfe6ec)
      this.scene.environment = this.envDock
      this.scene.environmentIntensity = 1.0
      this.scene.fog = new THREE.Fog(0xdfe6ec, 160, 520)
      this.sun.color.set(0xfff4e6)
      this.sun.intensity = 3.6
      // 비스듬히 낮은 키 라이트: 트렁크 모서리·세일 곡면에 명암이 또렷하게 생긴다
      this.sun.position.set(55, 52, 60)
      this.hemi.color.set(0xeef4ff)
      this.hemi.groundColor.set(0x5d6670)
      this.hemi.intensity = 0.6
      this.rim.color.set(0xcfe4ff)
      this.rim.intensity = 0.9
      this.rim.position.set(-50, 30, -60)
      this.renderer.toneMappingExposure = 1.12
      this.bloom.enabled = false
      this.ao.enabled = true
      this.grade.uniforms.uVignette.value = 0.22
      this.grade.uniforms.uContrast.value = 0.28
      this.person.position.set(L / 2 + 6, 0, mode === 'compare' ? 0 : 8)
    }
    const cam = this.sun.shadow.camera
    const half = L * 0.62
    cam.left = -half
    cam.right = half
    cam.top = half
    cam.bottom = -half
    cam.near = 1
    cam.far = 260
    cam.updateProjectionMatrix()
    this.sun.target.position.set(0, dive ? 0 : main.beam / 2, 0)
    this.view(this.lastView || 'hero', true)
  }

  presets() {
    const L = Math.max(...this.subs.map((s) => s.cls.length))
    const sub = this.subs[0]
    const R = sub.cls.beam / 2
    const y0 = sub.baseY
    const compare = this.config.mode === 'compare'
    const dive = this.config.mode === 'dive'
    const k = this.aspectFactor() * (compare && this.camera.aspect < 1 ? 1.2 : 1)
    const p = (x, y, z) => new THREE.Vector3(x * k, y0 + y * k, z * k)
    return {
      hero: dive
        ? { pos: p(L * 0.86, -R * 0.8, L * 1.12), target: new THREE.Vector3(L * 0.03, y0 + R * 0.25, 0) }
        : compare
          ? { pos: p(L * 0.7, L * 0.5, L * 0.98), target: new THREE.Vector3(L * 0.03, y0 * 0.5, 0) }
          : { pos: p(L * 0.55, L * 0.2, L * 0.68), target: new THREE.Vector3(0, y0 * 0.6, 0) },
      side: { pos: p(L * 0.08, R * 0.4, L * 1.3), target: new THREE.Vector3(0, y0 + R * 0.2, 0) },
      bow: { pos: p(L * 0.66, R * 1.6, L * 0.3), target: new THREE.Vector3(L * 0.22, y0 + R * 0.3, 0) },
      stern: { pos: p(-L * 0.62, R * 0.6, L * 0.24), target: new THREE.Vector3(-L * 0.38, y0, 0) },
      top: { pos: p(0.01, L * 0.92, L * 0.12), target: new THREE.Vector3(0, y0, 0) },
    }
  }

  aspectFactor() {
    const a = this.camera.aspect
    return a < 1.2 ? Math.min(2.9, 1.25 / a) : 1
  }

  view(name, instant = false) {
    this.lastView = name
    const preset = this.presets()[name]
    if (!preset) return
    if (instant) {
      this.camera.position.copy(preset.pos)
      this.controls.target.copy(preset.target)
      this.controls.update()
      this.tween = null
      return
    }
    this.tween = { t: 0, fromPos: this.camera.position.clone(), fromTarget: this.controls.target.clone(), ...preset }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    this.composer.setPixelRatio(this.renderer.getPixelRatio())
    this.camera.aspect = w / h
    // 넓은 화면에서는 오른쪽 설정 패널만큼 그림 중심을 왼쪽으로 옮긴다.
    // 좁은 화면에서는 아래 패널만큼 그림을 위로 올린다.
    if (w > 720) this.camera.setViewOffset(w, h, 175, 0, w, h)
    else this.camera.setViewOffset(w, h, 0, h * 0.2, w, h)
    this.camera.updateProjectionMatrix()
  }

  start() {
    this.clock.start()
    this.renderer.setAnimationLoop(this.loop)
  }

  stop() {
    this.renderer.setAnimationLoop(null)
  }

  step(dt, elapsed) {
    this.uniforms.uTime.value = elapsed
    this.grade.uniforms.uTime.value = elapsed % 10
    if (this.tween) {
      this.tween.t = Math.min(1, this.tween.t + dt / 1.1)
      const e = ease(this.tween.t)
      this.camera.position.lerpVectors(this.tween.fromPos, this.tween.pos, e)
      this.controls.target.lerpVectors(this.tween.fromTarget, this.tween.target, e)
      if (this.tween.t >= 1) this.tween = null
    }
    const dive = this.config.mode === 'dive'
    for (const sub of this.subs) {
      sub.spinner.rotation.x -= dt * (dive ? 1.4 : 0.25)
      sub.bubbles.visible = dive
      if (dive) {
        const { seed, origin, radius } = sub.bubbles.userData
        const arr = sub.bubbles.geometry.attributes.position.array
        for (let i = 0; i < seed.length; i += 3) {
          const life = (seed[i] + elapsed * 0.09 * seed[i + 2]) % 1
          const spread = radius * (0.4 + life * 2.4)
          const a = seed[i + 1] + elapsed * 0.8 * seed[i + 2]
          arr[i] = origin - life * 46
          arr[i + 1] = Math.cos(a) * spread + life * life * 5
          arr[i + 2] = Math.sin(a) * spread
        }
        sub.bubbles.geometry.attributes.position.needsUpdate = true
        sub.bubbles.material.opacity = 0.55
      }
      if (dive) {
        sub.group.position.y = sub.baseY + Math.sin(elapsed * 0.35) * 0.35
        sub.group.rotation.z = Math.sin(elapsed * 0.27) * 0.012
        sub.group.rotation.x = Math.sin(elapsed * 0.21) * 0.006
      }
    }
    if (dive) {
      const arr = this.snow.geometry.attributes.position.array
      const bx = this.snowBox.x / 2
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += dt * 2.2
        arr[i + 1] -= dt * 0.15
        if (arr[i] > bx) arr[i] -= this.snowBox.x
        if (arr[i + 1] < -this.snowBox.y / 2) arr[i + 1] += this.snowBox.y
      }
      this.snow.geometry.attributes.position.needsUpdate = true
      this.snow.position.copy(this.controls.target)
      this.sky.position.copy(this.camera.position)
      for (const ray of this.rays) {
        ray.position.copy(ray.userData.base)
        ray.position.x += Math.sin(elapsed * 0.13 + ray.userData.base.z) * 3
        ray.lookAt(this.camera.position.x, ray.position.y, this.camera.position.z)
        ray.rotateZ(ray.userData.tilt)
      }
    }
    this.controls.update()
  }

  labels() {
    const out = []
    const { mode, bands } = this.config
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    const project = (v) => {
      const p = v.clone().project(this.camera)
      return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, visible: p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 }
    }
    if (mode !== 'dive') {
      out.push({ key: 'person', text: '사람 1.8m', kind: 'band', color: '#f2a33a', ...project(this.person.position.clone().setY(2.3)) })
    }
    for (const sub of this.subs) {
      if (mode === 'compare') {
        const v = new THREE.Vector3(-sub.cls.length / 2 + 10, sub.top - sub.cls.beam * 0.3, 0).add(sub.group.position)
        out.push({ key: sub.cls.id, text: `${sub.cls.short} · ${sub.cls.length}m`, kind: 'name', ...project(v) })
      }
      if (bands) {
        for (const band of sub.bands.children) {
          const v = new THREE.Vector3(sToX(sub.cls, band.userData.s), -sub.cls.beam / 2 - 1.4, 0).add(sub.group.position)
          out.push({ key: `${sub.cls.id}-${band.userData.label}`, text: band.userData.label, kind: 'band', color: band.material.color.getStyle(), ...project(v) })
        }
      }
    }
    return out
  }

  render() {
    this.composer.render()
  }

  loop() {
    if (this.paused) return
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.step(dt, this.clock.elapsedTime)
    this.render()
    this.onLabels(this.labels())
  }

  /** 현재 화면을 배율만큼 크게 다시 그려 PNG 데이터 URL로 돌려준다. */
  snapshot(scale = 2) {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    const ratio = this.renderer.getPixelRatio()
    this.renderer.setPixelRatio(scale)
    this.composer.setPixelRatio(scale)
    this.composer.setSize(w, h)
    this.render()
    const url = this.renderer.domElement.toDataURL('image/png')
    this.renderer.setPixelRatio(ratio)
    this.composer.setPixelRatio(ratio)
    this.resize()
    return url
  }
}
