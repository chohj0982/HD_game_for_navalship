// 3D 잠수함 모델(src/submarine)을 한 번 렌더링해 2D 캔버스에서 쓰는 그림으로 만든다.
// 2D로 다시 그리지 않고 3D 함형을 그대로 쓰기 위해서다.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildSubmarine } from '../submarine/build.js'

let renderer = null
let environment = null
const cache = new Map()
const uniforms = { uTime: { value: 0 }, uCaustic: { value: 0 } }

function setup() {
  if (renderer) return renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  } catch {
    renderer = false
    return renderer
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.35
  renderer.setClearColor(0x000000, 0)
  const pmrem = new THREE.PMREMGenerator(renderer)
  environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  return renderer
}

/**
 * view: 'side'(정측면, 도면용) · 'hero'(비스듬한 3/4) · 'top'(위에서 내려다봄, 작전 지도용) · 'run'(러너용 살짝 내려다본 측면)
 * 반환: { canvas, bounds } — bounds는 캔버스 픽셀 기준 선수(bowX)·선미(sternX)·축 높이(axisY)
 */
export function subSprite(cls, { view = 'side', tail = cls.tail, width = 640, height = 220, masts = false, tint = null, fov = 24 } = {}) {
  const key = `${cls.id}:${view}:${tail}:${width}x${height}:${masts}:${tint}:${fov}`
  if (cache.has(key)) return cache.get(key)
  const gl = setup()
  if (!gl) return null
  // 2배 크기로 렌더링한 뒤 줄여 그려 가장자리 계단 현상을 줄인다(슈퍼샘플링).
  const ss = Math.min(2, Math.floor(8192 / Math.max(width, height))) || 1
  gl.setPixelRatio(1)
  gl.setSize(width * ss, height * ss, false)
  const scene = new THREE.Scene()
  scene.environment = environment
  const sub = buildSubmarine(cls, { tail, uniforms, mastsUp: masts })
  sub.bubbles.visible = false
  if (tint) {
    sub.group.traverse((node) => {
      if (!node.isMesh || !node.material?.color) return
      node.material = node.material.clone()
      node.material.color.lerp(new THREE.Color(tint), 0.35)
    })
  }
  scene.add(sub.group)
  const key1 = new THREE.DirectionalLight(0xffffff, 2.2)
  key1.position.set(-30, 60, 40)
  scene.add(key1)
  const rim = new THREE.DirectionalLight(0x9fdcff, 1.2)
  rim.position.set(40, 10, -50)
  scene.add(rim)
  scene.add(new THREE.HemisphereLight(0xcfefff, 0x1c2a33, 0.9))

  const L = cls.length
  const aspect = width / height
  let camera
  if (view === 'hero') {
    camera = new THREE.PerspectiveCamera(fov, aspect, 1, 1000)
    camera.position.set(L * 0.78, L * 0.16, L * 1.05)
    camera.lookAt(-L * 0.02, 1.6, 0)
  } else {
    const span = L * 0.56
    const halfW = span
    const halfH = span / aspect
    camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, -500, 500)
    if (view === 'top') {
      camera.position.set(0, 100, 0)
      camera.up.set(0, 0, -1)
      camera.lookAt(0, 0, 0)
    } else if (view === 'run') {
      camera.position.set(0, 22, 100)
      camera.lookAt(0, 2.4, 0)
      camera.position.y += 2.4
    } else {
      camera.position.set(0, 2.4, 100)
      camera.lookAt(0, 2.4, 0)
    }
  }
  camera.updateProjectionMatrix()
  gl.render(scene, camera)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(gl.domElement, 0, 0, width, height)
  const project = (x, y) => {
    const v = new THREE.Vector3(x, y, 0).project(camera)
    return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height]
  }
  const [bowX, axisY] = project(L / 2, 0)
  const [sternX] = project(-L / 2, 0)
  const bounds = { bowX, sternX, axisY, project }
  sub.group.traverse((node) => {
    node.geometry?.dispose()
    if (node.material) for (const m of [].concat(node.material)) m.dispose()
  })
  const result = { canvas, bounds }
  cache.set(key, result)
  return result
}
