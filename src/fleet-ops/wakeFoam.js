// 항주 물거품(절차적): 선수파 쿠션, 선체를 따라 흐르는 흰 물결, 켈빈 항적(±19.5°) 두 줄, 선미 난류 항적.
// 공개된 일반 원리(켈빈 항적 각 약 19.5°, 프로펠러 뒤 난류대)만 쓴 단순 표현이다. 수면 y=0, 선수 +X.
import * as THREE from 'three'

const foamTex = {}
/** 물거품 텍스처: 길쭉한 흰 반점 + 잔 거품(타일링) */
function foamTexture(base = 0.28) {
  if (foamTex[base]) return foamTex[base]
  const N = 512
  const c = document.createElement('canvas')
  c.width = N
  c.height = N
  const g = c.getContext('2d')
  g.clearRect(0, 0, N, N)
  g.fillStyle = `rgba(255,255,255,${base})`
  g.fillRect(0, 0, N, N)
  let s = 11
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const blob = (x, y, rx, ry, a) => {
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rx)
      gr.addColorStop(0, `rgba(255,255,255,${a})`)
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.save()
      g.translate(x + dx, y + dy)
      g.scale(1, ry / rx)
      g.translate(-(x + dx), -(y + dy))
      g.fillStyle = gr
      g.fillRect(x + dx - rx, y + dy - rx, rx * 2, rx * 2)
      g.restore()
    }
  }
  for (let i = 0; i < 420; i += 1) blob(r() * N, r() * N, 18 + r() * 60, 4 + r() * 10, 0.35 + r() * 0.45)
  for (let i = 0; i < 2600; i += 1) blob(r() * N, r() * N, 2 + r() * 5, 1 + r() * 2, 0.6 + r() * 0.4)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  foamTex[base] = t
  return t
}

/** 가운데 선(점마다 x,z,반폭,불투명도)을 따라 띠를 만든다. u = 길이(m)/tile */
function strip(pts, tile = 24) {
  const pos = []
  const uv = []
  const col = []
  const idx = []
  let run = 0
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]
    const q = pts[Math.min(pts.length - 1, i + 1)]
    const o = pts[Math.max(0, i - 1)]
    let dx = q.x - o.x
    let dz = q.z - o.z
    const len = Math.hypot(dx, dz) || 1
    dx /= len
    dz /= len
    if (i > 0) run += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z)
    // 가장자리 3줄(바깥은 투명): 가운데가 가장 진함
    for (const [k, a] of [[-1, 0], [-0.45, 1], [0, 1], [0.45, 1], [1, 0]]) {
      pos.push(p.x - dz * p.w * k, 0, p.z + dx * p.w * k)
      uv.push(run / tile, (k + 1) * 0.5 * (p.w / 8))
      col.push(1, 1, 1, Math.min(1, Math.max(0, p.a * a)))
    }
  }
  const C = 5
  for (let i = 0; i < pts.length - 1; i += 1) {
    for (let j = 0; j < C - 1; j += 1) {
      const a = i * C + j
      const b = a + C
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/**
 * 항주 물거품 묶음. length·beam은 모델(m) 기준, speed 0~1(빠를수록 길고 진함).
 * hb(x)는 수선 반폭 함수(있으면 선체에 딱 붙인다).
 */
export function buildWake({ length: L, beam: B, speed = 0.7, xBow = L / 2, xAft = -L / 2, hb = null }) {
  const g = new THREE.Group()
  g.name = 'wake'
  const mat = new THREE.MeshBasicMaterial({ map: foamTexture(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, fog: false, toneMapped: false, color: '#dfe7ea' })
  const spray = mat.clone()
  spray.map = foamTexture(0.7)
  spray.fog = false
  const half = (x) => (hb ? hb(x) : (B / 2) * Math.min(1, Math.max(0.15, (xBow - x) / (L * 0.3))))
  const add = (pts, tile, y) => {
    const m = new THREE.Mesh(strip(pts, tile), mat)
    m.position.y = y
    m.renderOrder = 2
    g.add(m)
    return m
  }
  // 선수 쿠션(선수 앞 짧은 흰 물결)
  add([{ x: xBow + 3, z: 0, w: 0.6, a: 0 }, { x: xBow + 1, z: 0, w: 2.0, a: 0.9 * speed }, { x: xBow - 2, z: 0, w: half(xBow - 2) + 1.4, a: 0.6 * speed }], 10, 0.06)
  // 선수파 물보라: 선수 양현에 붙어 솟는 흰 물결 벽(위로 갈수록 옅게)
  for (const s of [-1, 1]) {
    const pos = []
    const uv = []
    const col = []
    const idx = []
    const n = 24
    const len = L * 0.32
    for (let i = 0; i <= n; i += 1) {
      const t = i / n
      const x = xBow - 0.5 - t * len
      const hgt = (0.4 + 2.4 * Math.sin(Math.PI * Math.min(1, t * 3.2 + 0.15)) * Math.exp(-t * 2.2)) * speed
      const z = s * (half(x) + 0.25 + t * 0.6)
      for (const [k, a] of [[0, 0.95], [0.55, 0.7], [1, 0]]) {
        pos.push(x, -0.3 + (hgt + 0.3) * k, z + s * k * 0.5)
        uv.push((t * len) / 8, k * 0.4)
        col.push(1, 1, 1, a * (1 - t * 0.6))
      }
    }
    for (let i = 0; i < n; i += 1) for (let j = 0; j < 2; j += 1) {
      const a = i * 3 + j
      idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, spray)
    m.renderOrder = 3
    g.add(m)
  }
  // 선체를 따라 흐르는 흰 물결(양현)
  for (const s of [-1, 1]) {
    const pts = []
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const x = xBow - 1 - t * (xBow - xAft) * 1.02
      const w = 0.7 + 1.6 * Math.sin(Math.PI * Math.min(1, t * 2.2)) * speed + t * 1.5
      const out = half(x) + w * 0.8
      const a = (t < 0.35 ? 0.85 : 0.85 - (t - 0.35) * 0.7) * speed
      pts.push({ x, z: s * out, w, a: Math.max(0.15, a) })
    }
    add(pts, 18, 0.05)
  }
  // 켈빈 항적(선수 어깨에서 뒤로 ±19.5°) — 가는 줄, 멀수록 넓고 옅게
  const ang = THREE.MathUtils.degToRad(19.5)
  const kl = L * (1.4 + speed * 1.6)
  for (const s of [-1, 1]) {
    const pts = []
    const x0 = xBow - L * 0.12
    const z0 = s * half(x0)
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const d = t * kl
      pts.push({ x: x0 - Math.cos(ang) * d, z: z0 + s * Math.sin(ang) * d, w: 1.2 + t * 9, a: (1 - t) * 0.55 * speed })
    }
    add(pts, 30, 0.04)
  }
  // 선미 난류 항적(넓어지는 흰 띠 + 가운데 진한 줄)
  const sl = L * (1.6 + speed * 2.2)
  const pts = []
  for (let t = 0; t <= 1.0001; t += 0.04) {
    const x = xAft + 2 - t * sl
    pts.push({ x, z: Math.sin(t * 9) * 0.6, w: B * 0.42 + t * B * 1.3, a: Math.pow(Math.max(0, 1 - t), 1.3) * 0.95 * speed })
  }
  add(pts, 22, 0.03)
  const core = []
  for (let t = 0; t <= 1.0001; t += 0.05) core.push({ x: xAft + 1 - t * sl * 0.5, z: 0, w: B * 0.22 + t * B * 0.3, a: (1 - t) * speed })
  add(core, 9, 0.035)
  return g
}
