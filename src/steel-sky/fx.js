// 연기·불·흙먼지·예광탄·파편. 한 번의 그리기로 수천 개 입자를 그린다.
import * as THREE from 'three'
import { rng } from './terrain.js'

function puffAtlas() {
  // 2×2: 짙은 연기, 옅은 연기, 불꽃, 불티/섬광
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S * 2
  const g = c.getContext('2d'), im = g.createImageData(S * 2, S * 2), r = rng(3)
  const lat = Array.from({ length: 65 * 65 }, () => r())
  const nz = (x, y, o) => { x = ((x + o * 17.3) % 64 + 64) % 64; y = ((y + o * 9.1) % 64 + 64) % 64; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => lat[(b % 64) * 65 + (a % 64)]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v }
  const f = (x, y, o) => nz(x, y, o) * 0.5 + nz(x * 2.1, y * 2.1, o + 1) * 0.27 + nz(x * 4.3, y * 4.3, o + 2) * 0.15 + nz(x * 8.7, y * 8.7, o + 3) * 0.08
  for (let t = 0; t < 4; t += 1) for (let y = 0; y < S; y += 1) for (let x = 0; x < S; x += 1) {
    const u = x / S * 2 - 1, v = y / S * 2 - 1, d = Math.hypot(u, v)
    const n = f(x / 38, y / 38, t * 5 + 1), n2 = f(x / 38 + 0.35, y / 38 - 0.7, t * 5 + 1)
    let a, l
    if (t < 2) { a = Math.max(0, Math.min(1, (1 - d) * 2.1 + (n - 0.5) * 2.4 - 0.25)) * (t ? 0.72 : 1); l = (t ? 0.74 : 0.62) + (n2 - n) * (t ? 0.8 : 1.4) - v * (t ? 0.16 : 0.26) - u * 0.08 + (n - 0.5) * 0.25 } else if (t === 2) { a = Math.max(0, Math.min(1, (1 - d) * 1.9 + (n - 0.55) * 3)); l = Math.min(1, a * 0.75 + n * 0.5) } else { a = Math.max(0, 1 - d) ** 2.4; l = 1 }
    a *= Math.min(1, Math.max(0, (1 - d) * 5))
    const k = ((y + (t > 1 ? S : 0)) * S * 2 + x + (t % 2 ? S : 0)) * 4
    im.data[k] = im.data[k + 1] = im.data[k + 2] = Math.max(0, Math.min(1, l)) * 255; im.data[k + 3] = a * 255
  }
  g.putImageData(im, 0, 0)
  const x = new THREE.CanvasTexture(c); x.flipY = false; x.anisotropy = 4
  return x
}

export class Fx {
  constructor(scene, { max = 4200, sky, height }) {
    this.max = max; this.n = 0; this.height = height
    this.p = [] // 살아 있는 입자
    const q = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aC = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aE = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    for (const [k, a] of [['aP', this.aP], ['aC', this.aC], ['aE', this.aE]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) }
    const L = new THREE.Color(sky.sunCol)
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: { t: { value: puffAtlas() }, fc: { value: new THREE.Color(sky.fog) }, fd: { value: sky.dens }, lit: { value: new THREE.Vector3(0.55 + L.r * 0.55, 0.55 + L.g * 0.5, 0.6 + L.b * 0.42) } },
      vertexShader: `attribute vec4 aP,aC,aE; varying vec2 vU; varying vec4 vC; varying float vA,vF; uniform float fd;
       void main(){ float c=cos(aE.x),s=sin(aE.x); vec4 mv=viewMatrix*vec4(aP.xyz,1.); vec2 q=mat2(c,s,-s,c)*position.xy*aP.w; mv.xy+=q; mv.z+=min(aP.w*.3,-mv.z*.2);
        vU=(uv+vec2(mod(aE.y,2.),floor(aE.y/2.)))*.5; vC=aC; vA=aE.z; float d=length(mv.xyz)*fd; vF=1.-exp(-d*d); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D t; uniform vec3 fc,lit; varying vec2 vU; varying vec4 vC; varying float vA,vF;
       void main(){ vec4 x=texture2D(t,vU); float a=x.a*vC.a; vec3 c=vC.rgb*x.r*mix(lit,vec3(1.),vA); c=mix(c,fc,vF*(1.-vA)); gl_FragColor=vec4(c*a,a*(1.-vA)); }`,
    })
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20
    this.scene = scene
    scene.add(this.mesh)
    // 예광탄·파편
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: true }), 260); this.streaks.frustumCulled = false; this.streaks.count = 0
    this.chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.9 }), 260); this.chunks.frustumCulled = false; this.chunks.castShadow = true; this.chunks.count = 0
    this.streaks.setColorAt(0, new THREE.Color(1, 1, 1))
    scene.add(this.streaks, this.chunks)
    this.st = []; this.ch = []
    this.lights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffa04a, 0, 260, 1.6); scene.add(l); return { l, t: 1, d: 1, p: 0 } })
    this.rings = []
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })
  }

  add(x, y, z, o) {
    if (this.p.length >= this.max) return
    this.p.push({ x, y, z, vx: 0, vy: 0, vz: 0, s0: 1, s1: 3, life: 1, t: 0, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.5, tile: 0, add: 0, c: [0.5, 0.5, 0.5], a: 0.6, drag: 0.6, g: 0, delay: 0, ...o })
  }

  light(x, y, z, p, d) { const l = this.lights.reduce((a, b) => (a.t / a.d > b.t / b.d ? a : b)); l.l.position.set(x, y, z); l.p = p * 0.42; l.d = d; l.t = 0 }
  flash(x, y, z, s) { this.add(x, y, z, { tile: 3, add: 1, s0: s, s1: s * 1.6, life: 0.1, c: [9, 6.2, 3.2], a: 1 }) }

  muzzle(p, d, k = 1) {
    this.flash(p.x, p.y, p.z, 5 * k)
    for (let i = 0; i < 5; i += 1) this.add(p.x + d.x * i * 0.8 * k, p.y + d.y * i * 0.8, p.z + d.z * i * 0.8 * k, { tile: 2, add: 1, s0: 1.8 * k, s1: 4 * k, life: 0.14 + i * 0.02, c: [5, 2.4, 0.8], a: 0.9 })
    for (let i = 0; i < 12; i += 1) { const v = 8 + Math.random() * 22; this.add(p.x + d.x, p.y + d.y, p.z + d.z, { vx: d.x * v * k + (Math.random() - 0.5) * 5, vy: d.y * v + 1 + Math.random() * 2, vz: d.z * v * k + (Math.random() - 0.5) * 5, drag: 3, s0: 1.5 * k, s1: (6 + Math.random() * 5) * k, life: 1.4 + Math.random() * 1.4, c: [0.62, 0.6, 0.57], a: 0.32, tile: i % 2 }) }
  }

  dust(x, y, z, k = 1, col = [0.46, 0.38, 0.28]) {
    this.add(x + (Math.random() - 0.5) * 2, y + 0.3, z + (Math.random() - 0.5) * 2, { vx: (Math.random() - 0.5) * 2, vy: 0.8 + Math.random(), vz: (Math.random() - 0.5) * 2, s0: 1.6 * k, s1: 7 * k, life: 1.6 + Math.random() * 1.4, c: col, a: 0.2, tile: 1 })
  }

  impact(x, y, z, k = 1, snow = false) {
    const c = snow ? [0.74, 0.76, 0.8] : [0.33, 0.27, 0.2]
    this.flash(x, y + 0.6, z, 6 * k)
    for (let i = 0; i < 10; i += 1) this.add(x, y, z, { vx: (Math.random() - 0.5) * 9 * k, vy: (6 + Math.random() * 13) * k ** 0.5, vz: (Math.random() - 0.5) * 9 * k, g: -13, drag: 0.7, s0: 1.4 * k, s1: 5 * k, life: 1.1 + Math.random() * 0.8, c, a: 0.75, tile: 0 })
    for (let i = 0; i < 6; i += 1) this.dust(x, y, z, 1.5 * k, c)
    this.debris(x, y, z, 5, 10 * k)
  }

  explode(x, y, z, k = 1, { air = false, snow = false } = {}) {
    this.flash(x, y + 1.5 * k, z, 13 * k ** 0.8); this.flash(x, y + 1.5 * k, z, 8 * k ** 0.8)
    this.light(x, y + 5 * k, z, 9000 * k * k, 0.6)
    for (let i = 0; i < 18; i += 1) { const a = Math.random() * 6.28, e = Math.random() * 1.4 - (air ? 0.7 : 0), v = (4 + Math.random() * 12) * k; this.add(x, y + k, z, { vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v + 3 * k, vz: Math.sin(a) * Math.cos(e) * v, drag: 2.4, s0: 3 * k, s1: (7 + Math.random() * 6) * k, life: 0.45 + Math.random() * 0.45, tile: 2, add: 1, c: [6.5, 2.5, 0.62], c1: [1.2, 0.18, 0.03], a: 1 }) }
    for (let i = 0; i < 20; i += 1) { const a = Math.random() * 6.28, v = (2 + Math.random() * 8) * k; this.add(x, y + k * (1 + Math.random() * 3), z, { vx: Math.cos(a) * v, vy: (3 + Math.random() * 8) * k ** 0.6, vz: Math.sin(a) * v, drag: 1.3, s0: 3.5 * k, s1: (12 + Math.random() * 12) * k, life: 2.6 + Math.random() * 3, delay: 0.12 + Math.random() * 0.2, c: [0.13, 0.12, 0.115], c1: [0.34, 0.33, 0.32], a: 0.72, tile: 0 }) }
    if (!air) { const c = snow ? [0.72, 0.75, 0.8] : [0.3, 0.25, 0.18]; for (let i = 0; i < 14; i += 1) { const a = i / 14 * 6.28, v = (13 + Math.random() * 9) * k; this.add(x, y + 0.5, z, { vx: Math.cos(a) * v, vy: 1 + Math.random() * 2, vz: Math.sin(a) * v, drag: 2.6, s0: 2.5 * k, s1: 11 * k, life: 1.7 + Math.random(), c, a: 0.42, tile: 1 }) } for (let i = 0; i < 9; i += 1) this.add(x, y, z, { vx: (Math.random() - 0.5) * 14 * k, vy: (12 + Math.random() * 14) * k ** 0.5, vz: (Math.random() - 0.5) * 14 * k, g: -14, drag: 0.5, s0: 1.8 * k, s1: 6 * k, life: 1.6, c, a: 0.8, tile: 0 }) }
    this.debris(x, y + 1, z, Math.round(14 * Math.min(1.6, k)), 20 * k ** 0.6)
    const m = new THREE.Mesh(this.ringGeo ??= new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), this.ringMat.clone()); m.position.set(x, y + 1.2, z); this.scene.add(m); this.rings.push({ m, t: 0, k })
  }

  /** 물기둥: 하얀 기둥이 솟았다가 무너지고 물안개가 남는다 */
  splash(x, z, k = 1) {
    const c = [0.86, 0.9, 0.93]
    const n = Math.round(10 + 9 * k)
    for (let i = 0; i < n; i += 1) { const v = (13 + Math.random() * 15) * k ** 0.62; this.add(x + (Math.random() - 0.5) * 2.4 * k, 0.4, z + (Math.random() - 0.5) * 2.4 * k, { vx: (Math.random() - 0.5) * 4 * k, vy: v, vz: (Math.random() - 0.5) * 4 * k, g: -13, drag: 0.35, s0: 1.5 * k, s1: (4.5 + Math.random() * 3) * k, life: 1.5 + 0.55 * k ** 0.5 + Math.random() * 0.6, c, a: 0.82, tile: 0 }) }
    for (let i = 0; i < 9 + k * 3; i += 1) { const a = Math.random() * 6.28, v = (6 + Math.random() * 8) * k ** 0.7; this.add(x, 0.6, z, { vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 3, vz: Math.sin(a) * v, drag: 1.7, g: -1, s0: 2 * k, s1: 9 * k, life: 2.2 + Math.random() * 1.6, delay: Math.random() * 0.7, c, a: 0.42, tile: 1 }) }
  }

  /** 꼬리를 끄는 불티 */
  sparks(x, y, z, n, v) { for (let i = 0; i < n; i += 1) { const a = Math.random() * 6.28, e = Math.random() * 2.4 - 1, q = v * (0.4 + Math.random()); this.add(x, y, z, { vx: Math.cos(a) * Math.cos(e) * q, vy: Math.sin(e) * q + 6, vz: Math.sin(a) * Math.cos(e) * q, g: -15, drag: 0.5, s0: 1.5, s1: 0.4, life: 1 + Math.random() * 1.2, tile: 3, add: 1, c: [9, 4, 1.2], c1: [3, 0.5, 0.05], a: 1 }) } }

  /** 불기둥(장약·탄약 화재): 위로 곧게 뿜는다 */
  jet(x, y, z, k = 1, dir = [0, 1, 0]) {
    for (let i = 0; i < 2; i += 1) { const v = (22 + Math.random() * 16) * k; this.add(x + (Math.random() - 0.5) * 0.7 * k, y, z + (Math.random() - 0.5) * 0.7 * k, { vx: dir[0] * v + (Math.random() - 0.5) * 3, vy: dir[1] * v, vz: dir[2] * v + (Math.random() - 0.5) * 3, drag: 1.6, tile: 2, add: 1, s0: 1.2 * k, s1: 4.6 * k, life: 0.42 + Math.random() * 0.3, c: [8.5, 4.6, 1.7], c1: [2.2, 0.35, 0.05], a: 1 }) }
    if (Math.random() < 0.5) this.add(x, y + 9 * k, z, { vx: (Math.random() - 0.5) * 3 + 1.5, vy: 9 + Math.random() * 5, vz: (Math.random() - 0.5) * 3, drag: 0.3, s0: 3 * k, s1: 14 * k, life: 4 + Math.random() * 3, c: [0.16, 0.14, 0.13], c1: [0.4, 0.39, 0.38], a: 0.5, tile: 0 })
    if (Math.random() < 0.35) this.sparks(x, y + 2, z, 1, 20 * k)
  }

  /** 압력파: 얇은 수증기 막이 반구로 퍼진다 */
  shock(x, y, z, k = 1) {
    this.shockMat ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying float f; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); f=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz))); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float f; uniform float o; void main(){ gl_FragColor=vec4(vec3(.9,.95,1.)*pow(f,5.)*o,1.); }' })
    const m = new THREE.Mesh(this.domeGeo ??= new THREE.SphereGeometry(1, 28, 14, 0, 6.2832, 0, 1.5708), this.shockMat.clone()); m.position.set(x, y, z); m.renderOrder = 19; this.scene.add(m); this.rings.push({ m, t: 0, k: k * 1.25, dome: true })
  }

  debris(x, y, z, n, v) { for (let i = 0; i < n && this.ch.length < 260; i += 1) { const a = Math.random() * 6.28; this.ch.push({ x, y, z, vx: Math.cos(a) * v * Math.random(), vy: v * (0.5 + Math.random() * 0.8), vz: Math.sin(a) * v * Math.random(), s: 0.2 + Math.random() * 0.5, r: Math.random() * 6, t: 0 }) } }
  streak(o) { if (this.st.length < 260) this.st.push(o) }

  trail(x, y, z, k = 1, life = 3) { this.add(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6, { s0: 1.2 * k, s1: 4.6 * k, life: life * (0.8 + Math.random() * 0.4), c: [0.88, 0.88, 0.9], a: 0.5, tile: 1, vy: 0.3 }) }
  flame(x, y, z, k = 1) { this.add(x, y, z, { tile: 2, add: 1, s0: 1.8 * k, s1: 0.5 * k, life: 0.09, c: [7, 3.2, 1.1], a: 1 }) }
  burn(x, y, z, k, wind) {
    if (Math.random() < 0.55) this.add(x + (Math.random() - 0.5) * 2 * k, y, z + (Math.random() - 0.5) * 2 * k, { tile: 2, add: 1, vy: 3 + Math.random() * 3, s0: 2 * k, s1: 0.7 * k, life: 0.5 + Math.random() * 0.4, c: [4.2, 1.5, 0.35], c1: [1.2, 0.2, 0.02], a: 0.85 })
    this.add(x + (Math.random() - 0.5) * k, y + 1.5 * k, z + (Math.random() - 0.5) * k, { vx: wind * 2.6 + (Math.random() - 0.5), vy: 5 + Math.random() * 3, vz: wind + (Math.random() - 0.5), drag: 0.18, s0: 2 * k, s1: (11 + Math.random() * 7) * k, life: 5 + Math.random() * 3.5, c: [0.055, 0.052, 0.05], c1: [0.27, 0.27, 0.28], a: 0.55, tile: 0 })
  }

  frame(dt) {
    const { aP, aC, aE } = this
    let n = 0
    const P = this.p
    for (let i = P.length - 1; i >= 0; i -= 1) {
      const q = P[i]
      if (q.delay > 0) { q.delay -= dt; continue }
      q.t += dt
      if (q.t >= q.life) { P[i] = P[P.length - 1]; P.pop(); continue }
      const k = Math.exp(-q.drag * dt)
      q.vx *= k; q.vy = q.vy * k + q.g * dt; q.vz *= k
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.vr * dt
    }
    for (const q of P) {
      if (q.delay > 0) continue
      const t = q.t / q.life
      const o = n * 4
      aP.array[o] = q.x; aP.array[o + 1] = q.y; aP.array[o + 2] = q.z; aP.array[o + 3] = q.s0 + (q.s1 - q.s0) * (1 - (1 - t) ** 2)
      const c = q.c, d = q.c1 ?? c
      aC.array[o] = c[0] + (d[0] - c[0]) * t; aC.array[o + 1] = c[1] + (d[1] - c[1]) * t; aC.array[o + 2] = c[2] + (d[2] - c[2]) * t
      aC.array[o + 3] = q.a * (q.add ? 1 - t : Math.min(1, t * 9) * (1 - t) ** 1.2)
      aE.array[o] = q.r; aE.array[o + 1] = q.tile; aE.array[o + 2] = q.add
      n += 1
    }
    this.mesh.geometry.instanceCount = n
    for (const a of [aP, aC, aE]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true }
    // 예광탄
    const M = new THREE.Matrix4(), v = new THREE.Vector3(), Q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), s = new THREE.Vector3(), C = new THREE.Color()
    this.st = this.st.filter((q) => { q.t += dt; return q.t < q.T })
    this.st.forEach((q, i) => { const k = q.t / q.T; const L = Math.min(q.len, q.D * 0.4); v.set(q.x + q.dx * q.D * k, q.y + q.dy * q.D * k, q.z + q.dz * q.D * k); Q.setFromUnitVectors(X, s.set(q.dx, q.dy, q.dz)); M.compose(v, Q, s.set(L, q.w, q.w)); this.streaks.setMatrixAt(i, M); this.streaks.setColorAt(i, C.setRGB(...q.c)) })
    this.streaks.count = this.st.length; this.streaks.instanceMatrix.needsUpdate = true; if (this.streaks.instanceColor) this.streaks.instanceColor.needsUpdate = true
    this.ch = this.ch.filter((q) => { q.t += dt; q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < this.height(q.x, q.z)) { q.vy = Math.abs(q.vy) * 0.25; q.vx *= 0.5; q.vz *= 0.5; q.y = this.height(q.x, q.z) + 0.05 } return q.t < 4 })
    this.ch.forEach((q, i) => { M.compose(v.set(q.x, q.y, q.z), Q.setFromAxisAngle(X, q.r + q.t * 9 * Math.exp(-q.t)), s.set(1.5, 0.28, 0.85).multiplyScalar(q.s * Math.min(1, 4 - q.t))); this.chunks.setMatrixAt(i, M) })
    this.chunks.count = this.ch.length; this.chunks.instanceMatrix.needsUpdate = true
    for (const l of this.lights) { l.t += dt; l.l.intensity = l.t < l.d ? l.p * (1 - l.t / l.d) ** 2 : 0 }
    this.rings = this.rings.filter((r) => { r.t += dt; const k = r.t / 0.4; r.m.scale.setScalar(r.k * (2 + k * 34)); if (r.dome) r.m.material.uniforms.o.value = 0.5 * (1 - k) ** 1.5; else r.m.material.opacity = 0.32 * (1 - k); if (k >= 1) { this.scene.remove(r.m); r.m.material.dispose(); return false } return true })
  }

  dispose() { this.scene.remove(this.mesh, this.streaks, this.chunks); for (const l of this.lights) this.scene.remove(l.l); this.mat.uniforms.t.value.dispose(); this.mat.dispose(); this.mesh.geometry.dispose() }
}
