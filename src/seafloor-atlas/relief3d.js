// 3D 해저지형: 격자 고도를 그대로 높이로 쓰는 지형 메시 + 반투명 해수면. 끌어서 돌리고 확대한다.
import * as THREE from 'three'
import { ELEVATION, FEATURES, GRID, SEAS } from '../seafloor/korea-seas.js'
import { depthColor, landColor } from '../seafloor/paint.js'

const KM_LAT = 111

export function mountRelief(canvas, exagInput) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#04121d')
  scene.fog = new THREE.Fog('#04121d', 2600, 5200)
  const camera = new THREE.PerspectiveCamera(42, 1, 5, 9000)

  // 1 단위 = 1km. 가로는 중간 위도 기준.
  const midLat = GRID.lat1 - (GRID.rows * GRID.step) / 2
  const kmX = GRID.step * KM_LAT * Math.cos((midLat * Math.PI) / 180)
  const kmZ = GRID.step * KM_LAT
  const W = kmX * (GRID.cols - 1)
  const D = kmZ * (GRID.rows - 1)
  const geo = new THREE.PlaneGeometry(W, D, GRID.cols - 1, GRID.rows - 1).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i += 1) {
    const e = ELEVATION[i]
    const c = e < 0 ? depthColor(-e) : landColor(e)
    colors[i * 3] = (c[0] / 255) ** 2.2
    colors[i * 3 + 1] = (c[1] / 255) ** 2.2
    colors[i * 3 + 2] = (c[2] / 255) ** 2.2
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: false }))
  scene.add(terrain)

  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4fb6e0', transparent: true, opacity: 0.22, roughness: 0.15, depthWrite: false }))
  water.position.y = 0.3
  scene.add(water)

  scene.add(new THREE.HemisphereLight('#cfe9ff', '#1a2630', 1.1))
  const sun = new THREE.DirectionalLight('#fff2dc', 2.2)
  sun.position.set(-1400, 1800, -900)
  scene.add(sun)

  const toXZ = (lon, lat) => ({ x: ((lon - GRID.lon0) / GRID.step - 0.5) * kmX - W / 2, z: ((GRID.lat1 - lat) / GRID.step - 0.5) * kmZ - D / 2 })
  const labels = new THREE.Group()
  scene.add(labels)
  const seaAt = { 1: [122.6, 36.2], 2: [125.2, 29.2], 3: [127.6, 33.95], 4: [134.6, 40.0], 5: [138.6, 29.6] }
  for (const s of SEAS) {
    const { x, z } = toXZ(...seaAt[s.id])
    labels.add(textSprite(s.short, s.color, 150, x, 60, z, true))
  }
  for (const f of FEATURES) {
    const { x, z } = toXZ(f.lon, f.lat)
    labels.add(textSprite(f.name, f.kind === 'island' || f.kind === 'reef' ? '#ffffff' : '#bfe9ff', 70, x, 40, z, false))
  }

  let exag = Number(exagInput.value)
  const applyExag = () => {
    for (let i = 0; i < pos.count; i += 1) {
      const e = ELEVATION[i]
      pos.setY(i, (e / 1000) * exag * (e > 0 ? 0.6 : 1))
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
  applyExag()
  exagInput.addEventListener('input', () => { exag = Number(exagInput.value); applyExag(); draw() })

  const view = { yaw: 0.05, pitch: 0.82, dist: 2900, target: new THREE.Vector3(80, -200, -60) }
  const draw = () => {
    const r = view.dist
    camera.position.set(view.target.x + Math.sin(view.yaw) * Math.cos(view.pitch) * r, view.target.y + Math.sin(view.pitch) * r, view.target.z + Math.cos(view.yaw) * Math.cos(view.pitch) * r)
    camera.lookAt(view.target)
    renderer.render(scene, camera)
  }
  const resize = () => {
    const w = canvas.clientWidth || 600
    const h = canvas.clientHeight || 400
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    draw()
  }
  new ResizeObserver(resize).observe(canvas)

  const pointers = new Map()
  let pinch = 0
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]) })
  canvas.addEventListener('pointerup', (e) => { pointers.delete(e.pointerId); pinch = 0 })
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); pinch = 0 })
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (pinch) view.dist = Math.max(500, Math.min(5200, view.dist * (pinch / d)))
      pinch = d
    } else {
      view.yaw -= (e.clientX - prev[0]) * 0.006
      view.pitch = Math.max(0.18, Math.min(1.45, view.pitch + (e.clientY - prev[1]) * 0.005))
    }
    draw()
  })
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.dist = Math.max(500, Math.min(5200, view.dist * (1 + Math.sign(e.deltaY) * 0.1))); draw() }, { passive: false })
  resize()
  return { draw, view, setView(v) { Object.assign(view, v); draw() } }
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
