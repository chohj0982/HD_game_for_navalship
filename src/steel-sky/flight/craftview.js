// 비행기 겉모습: 민항기는 buildLiner, 군용기는 본체 게임 모델. 무게중심을 원점에 맞춘다.
import * as THREE from 'three'
import { assemble } from '../models.js'
import { UNITS } from '../data.js'
import { cutSurfaces, poseSurfaces } from './surfaces.js'
import { buildLiner } from './airliners.js'
import { srcOf as page } from './craft.js'
import { HELIS, assembleHeli } from './helis.js'
import { Airflow } from './airflow.js'

export const nameOf = (c) => c.name ?? UNITS[c.id]?.name ?? c.id
/** 공개 제원 표. 조종 갈래의 기종은 여기 표를, 본체 유닛은 본체 자료를 쓴다 */
export const specOf = (c) => [...(c.spec ?? UNITS[c.id]?.spec ?? []), ...(c.H && !c.spec?.some(([k]) => k === '높이') ? [['높이', `${c.H} m`]] : []), ...(c.cls === 'airliner' || c.maker ? [['최대 운용 고도', `${Math.round(c.ceil * 0.0003048 * 10) / 10} km`]] : [])]
export const srcOf = (c) => page(c) ?? UNITS[c.id]?.src ?? null
export const noteOf = (c) => c.note ?? UNITS[c.id]?.note ?? ''
const KR = new Set(['kf21', 'f16', 'f35', 'f15k', 'ah64'])
// 앞전 뿌리에서 와류가 일어나는 자리(기수에서 뒤로 잰 비율, 높이, 옆): 스트레이크·카나드가 있는 기종
const STRAKE = { f16: [0.36, 0.35, 0.6], kf21: [0.4, 0.4, 1.1], f22: [0.38, 0.45, 1.4], f35: [0.37, 0.4, 1.3], su57: [0.36, 0.45, 1.6], su35: [0.36, 0.5, 1.1], j20: [0.4, 0.5, 1.5], rafale: [0.36, 0.7, 1.0], typhoon: [0.42, 0.4, 0.9] }
const SWEEP = { f16: 40, f15: 45, f15ex: 45, f15se: 45, f15k: 45, f15j: 45, f22: 42, f35: 35, su57: 48, su35: 42, j20: 47, rafale: 48, typhoon: 53, kf21: 40, b2: 33, a10: 1, mq9: 2 }
const dotTex = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.18, 'rgba(255,255,255,.75)'); q.addColorStop(0.45, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); t = new THREE.CanvasTexture(c); return t } })()

export class CraftView {
  constructor(craft, livery, { high = true, real = true } = {}) {
    this.c = craft
    this.root = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.inner)
    if (craft.ext) {
      const a = this.a = HELIS[craft.id] ? assembleHeli(craft.id, { hi: true, quality: high ? 1 : 0 }) : assemble(craft.id, { hi: true, quality: high ? 1 : 0, nation: KR.has(craft.id) ? 'kr' : undefined }), m = a.model
      this.inner.add(a.root); this.inner.position.set(-craft.cg, (m.stand ?? craft.h) - craft.h, 0)
      this.radius = Math.max(craft.L, craft.span) / 2
      const cut = cutSurfaces(craft.id, craft.L, m.hull)
      if (cut) { a.body.children[0].geometry = cut.rest; this.surf = cut.parts.map((p) => { const o = new THREE.Mesh(p.geo, a.mat); o.castShadow = o.receiveShadow = true; o.position.copy(p.o); a.body.add(o); return { ...p, m: o } }) }
      if (m.legs) { this.legs = new THREE.Mesh(m.legs, a.mat); this.legs.castShadow = true; m.legs.computeBoundingBox(); this.legTop = m.legs.boundingBox.max.y; a.body.add(this.legs) }
      let e = [craft.L * 0.28, 0.95, 0]
      if (m.glass) { m.glass.computeBoundingBox(); const b = m.glass.boundingBox, l = b.max.x - b.min.x; e = [b.max.x - Math.min(l * 0.46, 1.55), b.max.y - 0.2, 0] }
      if (m.eye) e = m.eye
      if (craft.id === 'b2') e = [e[0] + 0.7, e[1] + 0.45, 0]
      this.eye = new THREE.Vector3(e[0] - craft.cg, e[1] + this.inner.position.y, m.eye?.[2] ?? (craft.id === 'b2' ? -0.45 : 0))
      const X = -craft.L / 2 - craft.cg, y = this.inner.position.y
      this.lightDef = { nav: [[-craft.L * 0.2 - craft.cg, y, -craft.span / 2, 0xff2a1a], [-craft.L * 0.2 - craft.cg, y, craft.span / 2, 0x22ff55], [X, y + 0.3, 0, 0xffffff]], beacon: [[-craft.cg - craft.L * 0.1, y + 1.1, 0]], land: [[craft.L * 0.2, -craft.h * 0.6, 0]] }
      if (craft.heli) this.lightDef.nav.forEach((n, i) => { if (i < 2) { n[2] = (i ? 1 : -1) * ({ ch47: 1.95, uh60: 1.28, kuh: 1.1 }[craft.id] ?? 2.4); if (m.eye) n[0] = craft.L * 0.2 - craft.cg } })
      if (craft.id === 'kuh') this.lightDef.nav.forEach((n, i) => { n[0] = craft.L / 2 - (i < 2 ? 5.6 : 15.05) - craft.cg; n[1] = y + (i < 2 ? -0.9 : 2.3) })
    } else {
      const l = this.l = buildLiner(craft, livery, { hi: true, real })
      this.inner.add(l.root); this.inner.position.x = -craft.cg; this.radius = l.radius
      l.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
      this.eye = new THREE.Vector3(l.eye[0] - craft.cg, l.eye[1], l.eye[2]); this.lightDef = l.lights
    }
    this.sprites = []
    const sp = (p, col, size, kind) => { const m = new THREE.SpriteMaterial({ map: dotTex(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const s = new THREE.Sprite(m); s.position.set(p[0] - (this.l ? craft.cg : 0), p[1], p[2]); s.userData = { size, kind }; s.renderOrder = 15; this.root.add(s); this.sprites.push(s) }
    for (const [x, y, z, c] of this.lightDef.nav) sp([x, y, z], c, 1.5, 'nav')
    for (const p of this.lightDef.beacon) sp(p, 0xff3020, 3.2, 'beacon')
    for (const [x, y, z] of this.lightDef.nav.slice(0, 2)) sp([x, y, z], 0xffffff, 4.2, 'strobe')
    for (const p of this.lightDef.land) sp(p, 0xfff4dd, 3.4, 'land')
    this.lamp = new THREE.SpotLight(0xfff1d8, 0, 420, 0.32, 0.6, 1.4); this.lamp.position.set(craft.L * 0.3, -craft.h * 0.5, 0); this.lamp.target.position.set(craft.L * 0.3 + 100, -13, 0); this.root.add(this.lamp, this.lamp.target)
    if (!craft.heli) {
      const g = craft.cg, tip = this.lightDef.nav.slice(0, 2).map(([x, y, z]) => [x - (this.l ? g : 0), y, z]), R = (p) => [p[0] - g, ...p.slice(1)]
      let d
      if (this.l) { const q = this.l.air; d = { span: craft.span, L: craft.L, r: q.r, tips: tip, edges: q.edges.map(R), jets: q.jets.map(R), wing: { ...q.wing, x: q.wing.x - g } } } else {
        const y = this.inner.position.y, H = craft.span / 2, tr = craft.id === 'a10' || craft.id === 'mq9' ? 0.6 : 0.22, cr = 2 * craft.S / craft.span / (1 + tr), tan = Math.tan((SWEEP[craft.id] ?? 40) * Math.PI / 180), yb = H / 3 * (1 + 2 * tr) / (1 + tr), mac = 2 / 3 * cr * (1 + tr + tr * tr) / (1 + tr), s = STRAKE[craft.id], ct = cr * tr, wx = mac * 0.25 + yb * tan + craft.L * 0.02
        d = { span: craft.span, L: craft.L, r: craft.id === 'b2' ? 1 : craft.L * 0.058, ab: !!craft.ab, tips: [-1, 1].map((k) => [wx - H * tan - ct * 0.6, y, k * H]), strakes: s ? [-1, 1].map((k) => [craft.L / 2 - g - craft.L * s[0], y + s[1], k * s[2]]) : null, jets: craft.prop ? [] : (this.a.model.nozzles ?? []).map(([x, Y, z, r]) => [x - g, Y + y, z, r / 0.8]), wing: { x: wx, cr, ct, tan, y: y + 0.25, di: 0 } }
      }
      this.flow = new Airflow(d, { high }); this.root.add(this.flow.body)
    }
    this.trash = [...this.sprites.map((s) => s.material), this.lamp]
  }
  frame(f, dt, t, night, cam) {
    this.root.quaternion.copy(f.q)
    const A = f.ap, ail = THREE.MathUtils.clamp((A?.p != null ? A.p * 4 : f.in.roll) * 0.8, -1, 1), elev = THREE.MathUtils.clamp(A?.n != null ? A.n * 1.5 : f.in.pitch, -1, 1), rud = THREE.MathUtils.clamp(A?.yaw ?? f.in.yaw, -1, 1), e = Math.min(1, dt * 8)
    this.s = this.s ? [this.s[0] + (ail - this.s[0]) * e, this.s[1] + (elev - this.s[1]) * e, this.s[2] + (rud - this.s[2]) * e] : [0, 0, 0]
    if (this.l) this.l.pose({ flap: f.flap, ail: this.s[0], elev: this.s[1], rud: this.s[2], spoil: f.spoil, gear: f.gear, n1: f.n1, dt, night })
    else {
      this.a.tick(dt * (this.c.heli || this.c.prop ? Math.max(0.05, f.n1 + (f.wow ? 0 : 0.4)) : 1)); this.a.flame(0)
      if (this.surf) poseSurfaces(this.surf, { flap: f.flap, ail: this.s[0], elev: this.s[1], rud: this.s[2], spoil: f.spoil, alpha: f.wow ? 0 : f.alpha })
      if (this.legs && !this.c.heli) { this.legs.visible = f.gear > 0.03; this.legs.scale.y = Math.max(0.05, f.gear); this.legs.position.y = this.legTop * (1 - f.gear) }
    }
    const flash = (p, w, o = 0) => ((t + o) % p < w ? 1 : 0), v = 0.35 + night * 0.65
    for (const s of this.sprites) { const u = s.userData, d = s.getWorldPosition(P).distanceTo(cam.position), k = u.kind === 'nav' ? 0.8 * v : u.kind === 'beacon' ? flash(1.15, 0.12) * v : u.kind === 'strobe' ? flash(1.3, 0.05, 0.4) * v : f.gear > 0.9 && (f.agl < 900 || f.wow) ? 0.3 + night * 0.65 : 0; s.visible = k > 0.01; s.material.opacity = k; s.scale.setScalar(u.size * (0.6 + 0.4 * night) * (1 + d / 260)) }
    this.lamp.intensity = night > 0.3 && f.gear > 0.9 ? 9000 : 0
  }
  /** 조종석에서는 유리와 조종석 둘레 불빛을 감춘다 */
  inside(v) { if (this.a?.glass) this.a.glass.visible = !v; for (const s of this.sprites) if (s.userData.kind === 'land') s.material.visible = !v }
  dispose() { this.root.removeFromParent(); this.flow?.dispose(); this.trash.forEach((x) => x.dispose()); this.l?.dispose(); this.a?.dispose() }
}
const P = new THREE.Vector3()
