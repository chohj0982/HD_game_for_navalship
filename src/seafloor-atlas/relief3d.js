// 3D 해저지형: 격자 고도를 정점 높이로 쓰고, 색·음영·등심선·물빛을 셰이더에서 계산한다.
// 성능: 정점 높이는 셰이더에서 과장 배율만 곱하므로 슬라이더를 움직여도 다시 계산하지 않는다.
// 화면은 바뀔 때만 그린다(요청 기반 렌더). 모바일은 정점 수를 1/4로 줄이고 픽셀 비율을 낮춘다.
import * as THREE from 'three'
import { ELEVATION, FEATURES, GRID, SEAS } from '../seafloor/korea-seas.js'
import { depthColor, landColor } from '../seafloor/paint.js'

const KM_LAT = 111
const SEA_LABEL_AT = { 1: [122.6, 36.2], 2: [125.2, 29.2], 3: [127.6, 33.95], 4: [132.4, 40.3], 5: [138.6, 29.6] }

/** 색 띠 텍스처: 왼쪽 절반 = 수심(제곱근 눈금, 깊을수록 왼쪽), 오른쪽 절반 = 육지 고도. */
function rampTexture() {
  const W = 512
  const data = new Uint8Array(W * 4)
  for (let i = 0; i < W; i += 1) {
    const t = i < 256 ? (255 - i) / 255 : (i - 256) / 255
    const c = i < 256 ? depthColor(GRID.seaMax * t * t) : landColor(GRID.landMax * t * t)
    data.set([c[0], c[1], c[2], 255], i * 4)
  }
  const tex = new THREE.DataTexture(data, W, 1)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

const terrainVert = /* glsl */ `
attribute float elev;
attribute vec2 grad;
uniform float uExag;
varying float vElev;
varying vec3 vWorld;
varying vec3 vNormal2;
void main() {
  vElev = elev;
  // 높이 기울기(m/km)에 과장 배율을 곱해 부드러운 정점 법선을 만든다
  float k = uExag / 1000.0 * (elev > 0.0 ? 0.6 : 1.0);
  vNormal2 = normalize(vec3(-grad.x * k, 1.0, -grad.y * k));
  vec3 p = position;
  p.y = elev / 1000.0 * uExag * (elev > 0.0 ? 0.6 : 1.0);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const terrainFrag = /* glsl */ `
uniform sampler2D uRamp;
uniform vec3 uSun;
uniform float uSeaMax;
uniform float uLandMax;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
uniform float uContours;
varying float vElev;
varying vec3 vWorld;
varying vec3 vNormal2;

float line(float v, float level) {
  float w = fwidth(v) * 1.1;
  return 1.0 - smoothstep(0.0, w, abs(v - level));
}

void main() {
  vec3 n = normalize(vNormal2);
  float u = vElev < 0.0 ? 0.5 - sqrt(min(1.0, -vElev / uSeaMax)) * 0.5 : 0.5 + sqrt(min(1.0, vElev / uLandMax)) * 0.5;
  vec3 base = texture2D(uRamp, vec2(clamp(u, 0.002, 0.998), 0.5)).rgb;
  // 두 방향 조명 + 경사 음영(골짜기·해구를 또렷하게)
  float diff = max(dot(n, uSun), 0.0);
  float fill = max(dot(n, normalize(vec3(0.6, 0.5, 0.8))), 0.0) * 0.25;
  float slope = 1.0 - n.y;
  vec3 col = base * (0.42 + diff * 0.78 + fill) * (1.0 - slope * 0.35);
  // 바다 쪽: 깊을수록 물빛에 잠긴다
  if (vElev < 0.0) {
    float d = sqrt(min(1.0, -vElev / uSeaMax));
    col = mix(col, vec3(0.02, 0.10, 0.22), d * 0.35);
    // 등심선(200·1,000·2,000·4,000·6,000m)
    float depth = -vElev;
    float c = max(max(line(depth, 200.0), line(depth, 1000.0)), max(line(depth, 2000.0), max(line(depth, 4000.0), line(depth, 6000.0))));
    // 평평한 바닥에서 잡음처럼 끊기는 선은 지운다(경사가 있는 곳만 선으로)
    float steep = smoothstep(2.0, 12.0, fwidth(depth));
    col = mix(col, vec3(0.75, 0.92, 1.0), c * 0.45 * uContours * steep);
  }
  float dist = length(cameraPosition - vWorld);
  col = mix(col, uFog, smoothstep(uFogNear, uFogFar, dist));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

const waterFrag = /* glsl */ `
uniform vec3 uSun;
uniform vec3 uSky;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorld;
void main() {
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 n = vec3(0.0, 1.0, 0.0);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float spec = pow(max(dot(reflect(-uSun, n), v), 0.0), 90.0);
  vec3 col = mix(vec3(0.16, 0.45, 0.62), uSky, fres);
  float alpha = 0.10 + fres * 0.55 + spec * 0.6;
  col += vec3(1.0, 0.95, 0.85) * spec * 0.9;
  float dist = length(cameraPosition - vWorld);
  col = mix(col, uFog, smoothstep(uFogNear, uFogFar, dist));
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`

export function mountRelief(canvas, exagInput, { contoursInput } = {}) {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance', preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(mobile ? 1.5 : 2, devicePixelRatio || 1))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  const fog = new THREE.Color('#071a2a')
  const sky = new THREE.Color('#9fc9e4')

  // 하늘: 화면 전체 그라데이션(가벼운 평면 하나)
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; void main(){ vec3 top = vec3(0.02,0.07,0.13); vec3 hor = vec3(0.10,0.28,0.40);
      gl_FragColor = vec4(mix(hor, top, smoothstep(0.35, 1.0, vUv.y)), 1.0);
      #include <colorspace_fragment>
      }`,
  }))
  skyMesh.frustumCulled = false
  skyMesh.renderOrder = -1
  scene.add(skyMesh)

  const camera = new THREE.PerspectiveCamera(40, 1, 5, 12000)

  // 1 단위 = 1km. 모바일은 두 칸마다 한 정점.
  const stride = mobile ? 2 : 1
  const cols = Math.floor((GRID.cols - 1) / stride) + 1
  const rows = Math.floor((GRID.rows - 1) / stride) + 1
  const midLat = GRID.lat1 - (GRID.rows * GRID.step) / 2
  const kmX = GRID.step * KM_LAT * Math.cos((midLat * Math.PI) / 180) * stride
  const kmZ = GRID.step * KM_LAT * stride
  const W = kmX * (cols - 1)
  const D = kmZ * (rows - 1)
  const geo = new THREE.PlaneGeometry(W, D, cols - 1, rows - 1).rotateX(-Math.PI / 2)
  const elev = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) elev[j * cols + i] = ELEVATION[j * stride * GRID.cols + i * stride]
  geo.setAttribute('elev', new THREE.BufferAttribute(elev, 1))
  // 기울기는 한 번만 계산(중앙 차분, m/km). 과장 배율은 셰이더가 곱한다.
  const grad = new Float32Array(cols * rows * 2)
  const at = (i, j) => elev[Math.max(0, Math.min(rows - 1, j)) * cols + Math.max(0, Math.min(cols - 1, i))]
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const k = (j * cols + i) * 2
    grad[k] = (at(i + 1, j) - at(i - 1, j)) / (2 * kmX)
    grad[k + 1] = (at(i, j + 1) - at(i, j - 1)) / (2 * kmZ)
  }
  geo.setAttribute('grad', new THREE.BufferAttribute(grad, 2))
  geo.deleteAttribute('normal')
  geo.deleteAttribute('uv')
  const uniforms = {
    uExag: { value: Number(exagInput.value) },
    uRamp: { value: rampTexture() },
    uSun: { value: new THREE.Vector3(-0.55, 0.62, -0.45).normalize() },
    uSeaMax: { value: GRID.seaMax },
    uLandMax: { value: GRID.landMax },
    uFog: { value: fog },
    uSky: { value: sky },
    uFogNear: { value: 3200 },
    uFogFar: { value: 7000 },
    uContours: { value: 1 },
  }
  const terrain = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: terrainVert, fragmentShader: terrainFrag, extensions: { derivatives: true } }))
  terrain.frustumCulled = false
  scene.add(terrain)

  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: waterFrag,
  }))
  water.position.y = 0.4
  water.renderOrder = 2
  scene.add(water)

  // 지명
  const toXZ = (lon, lat) => ({ x: ((lon - GRID.lon0) / GRID.step - 0.5) * (kmX / stride) - W / 2, z: ((GRID.lat1 - lat) / GRID.step - 0.5) * (kmZ / stride) - D / 2 })
  const labels = new THREE.Group()
  scene.add(labels)
  for (const s of SEAS) {
    const { x, z } = toXZ(...SEA_LABEL_AT[s.id])
    labels.add(textSprite(s.short, s.color, 130, x, 70, z, true))
  }
  for (const f of FEATURES) {
    const { x, z } = toXZ(f.lon, f.lat)
    const island = f.kind === 'island' || f.kind === 'reef'
    labels.add(textSprite(f.name, island ? '#ffffff' : '#bfe9ff', 56, x, island ? 55 : 30, z, false))
  }

  let queued = false
  const view = { yaw: 0.05, pitch: 0.82, dist: 2900, target: new THREE.Vector3(80, -200, -60) }
  const render = () => {
    queued = false
    const r = view.dist
    camera.position.set(view.target.x + Math.sin(view.yaw) * Math.cos(view.pitch) * r, view.target.y + Math.sin(view.pitch) * r, view.target.z + Math.cos(view.yaw) * Math.cos(view.pitch) * r)
    camera.lookAt(view.target)
    renderer.render(scene, camera)
  }
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(render) } }
  exagInput.addEventListener('input', () => { uniforms.uExag.value = Number(exagInput.value); draw() })
  contoursInput?.addEventListener('change', () => { uniforms.uContours.value = contoursInput.checked ? 1 : 0; draw() })

  const resize = () => {
    const w = canvas.clientWidth || 600
    const h = canvas.clientHeight || 400
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    draw()
  }
  new ResizeObserver(resize).observe(canvas)

  // 조작: 한 손가락/마우스 = 회전, 두 손가락 = 확대, 오른쪽 버튼·Shift = 이동
  const pointers = new Map()
  let pinch = 0
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]) })
  const up = (e) => { pointers.delete(e.pointerId); pinch = 0 }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    const dx = e.clientX - prev[0]
    const dy = e.clientY - prev[1]
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (pinch) view.dist = Math.max(450, Math.min(6000, view.dist * (pinch / d)))
      pinch = d
    } else if (e.buttons === 2 || e.shiftKey) {
      const k = view.dist / 900
      view.target.x -= (Math.cos(view.yaw) * dx + Math.sin(view.yaw) * dy) * k
      view.target.z -= (-Math.sin(view.yaw) * dx + Math.cos(view.yaw) * dy) * k
    } else {
      view.yaw -= dx * 0.006
      view.pitch = Math.max(0.16, Math.min(1.45, view.pitch + dy * 0.005))
    }
    draw()
  })
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.dist = Math.max(450, Math.min(6000, view.dist * (1 + Math.sign(e.deltaY) * 0.1))); draw() }, { passive: false })
  resize()
  return {
    draw, view, mobile, vertices: cols * rows,
    setView(v) { Object.assign(view, v); if (v.target) view.target = new THREE.Vector3(...v.target); render() },
    /** 지역으로 날아가기(부드럽게) */
    flyTo(lon, lat, dist = 1300) {
      const { x, z } = toXZ(lon, lat)
      const from = { x: view.target.x, z: view.target.z, d: view.dist }
      const t0 = performance.now()
      const step = (now) => {
        const t = Math.min(1, (now - t0) / 700)
        const e = t * t * (3 - 2 * t)
        view.target.x = from.x + (x - from.x) * e
        view.target.z = from.z + (z - from.z) * e
        view.dist = from.d + (dist - from.d) * e
        render()
        if (t < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    },
  }
}

function textSprite(text, color, height, x, y, z, bold) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  g.font = `${bold ? '900' : '700'} ${bold ? 76 : 56}px system-ui, sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 12
  g.strokeStyle = 'rgba(2,14,24,.85)'
  g.strokeText(text, 256, 64)
  g.fillStyle = color
  g.fillText(text, 256, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
  s.scale.set(height * 4, height, 1)
  s.position.set(x, y, z)
  s.renderOrder = 10
  return s
}
