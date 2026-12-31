// 땅에 남는 궤도 자국과 바퀴 자국. 한 번의 그리기로 모두 그리고, 오래된 자국부터 덮어쓴다
import * as THREE from 'three'

function tread(wheel) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64
  const g = c.getContext('2d')
  for (const x of [8, 90]) {
    const w = 30, s = g.createLinearGradient(x - 5, 0, x + w + 5, 0)
    s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.2, 'rgba(255,255,255,.55)'); s.addColorStop(0.8, 'rgba(255,255,255,.55)'); s.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = s; g.fillRect(x - 5, 0, w + 10, 64); g.fillStyle = 'rgba(255,255,255,.75)'
    if (wheel) for (let i = 0; i < 8; i += 1) { g.fillRect(x + 4, i * 8, 9, 4); g.fillRect(x + 17, i * 8 + 4, 9, 4) } else for (let i = 0; i < 4; i += 1) g.fillRect(x, i * 16 + 3, w, 8)
  }
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4
  return t
}

export class Tracks {
  constructor(scene, map, { max = 2600, snow = 0 } = {}) {
    this.scene = scene; this.map = map; this.max = max; this.i = 0; this.last = new Map(); this.time = 0
    const g = new THREE.BufferGeometry(), idx = new Uint32Array(max * 6)
    for (let i = 0; i < max; i += 1) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6)
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 12), 3); this.uv = new THREE.BufferAttribute(new Float32Array(max * 12), 3); this.born = new THREE.BufferAttribute(new Float32Array(max * 4).fill(-1e4), 1)
    for (const a of [this.pos, this.uv, this.born]) a.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.pos); g.setAttribute('aUv', this.uv); g.setAttribute('aT', this.born); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0)
    this.tex = [tread(false), tread(true)]
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tA: { value: this.tex[0] }, tB: { value: this.tex[1] }, t: { value: 0 }, col: { value: snow ? new THREE.Color(0.2, 0.19, 0.19) : new THREE.Color(0.05, 0.036, 0.02) } },
      vertexShader: 'attribute vec3 aUv; attribute float aT; varying vec3 vU; varying float vA; varying float vD; uniform float t; void main(){ vU=aUv; vA=1.-smoothstep(70.,150.,t-aT); vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 vU; varying float vA,vD; uniform sampler2D tA,tB; uniform vec3 col; void main(){ float a=vU.z>.5?texture2D(tB,vU.xy).a:texture2D(tA,vU.xy).a; a*=vA*(.26+.22*sin(vU.y*.37+vU.x)*sin(vU.y*.11))*(1.-smoothstep(260.,620.,vD)); if(a<.01) discard; gl_FragColor=vec4(col,a); }',
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    })
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.n = 0
    scene.add(this.mesh)
  }

  /** 차량이 지나간 자리. w: 좌우 폭, wheel: 바퀴 차량 */
  add(id, x, z, h, w, wheel) {
    const l = this.last.get(id), step = 3.4
    if (!l) { this.last.set(id, { x, z, h, v: 0 }); return }
    const d = Math.hypot(x - l.x, z - l.z)
    if (d < step) return
    if (d < 30 && !this.map.wet(x, z)) {
      const k = this.i * 4, v = l.v + d / 1.5, put = (n, px, pz, ph, s, vv) => { const X = px - Math.sin(ph) * s * w / 2, Z = pz + Math.cos(ph) * s * w / 2; this.pos.setXYZ(n, X, this.map.height(X, Z) + 0.09, Z); this.uv.setXYZ(n, s * 0.5 + 0.5, vv, wheel ? 1 : 0); this.born.setX(n, this.time) }
      put(k, l.x, l.z, l.h, -1, l.v); put(k + 1, l.x, l.z, l.h, 1, l.v); put(k + 2, x, z, h, -1, v); put(k + 3, x, z, h, 1, v)
      this.i = (this.i + 1) % this.max; this.n = Math.min(this.max, this.n + 1); this.dirty = true; l.v = v
    }
    l.x = x; l.z = z; l.h = h
  }

  frame(dt) {
    this.time += dt; this.mat.uniforms.t.value = this.time
    if (!this.dirty) return
    this.dirty = false; this.mesh.geometry.setDrawRange(0, this.n * 6); for (const a of [this.pos, this.uv, this.born]) a.needsUpdate = true
  }

  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); for (const t of this.tex) t.dispose() }
}
