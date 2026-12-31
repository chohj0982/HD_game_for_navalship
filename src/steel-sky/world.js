// 전장 화면: 시뮬레이션 상태를 3D로 옮긴다. 카메라, 부대 모델, 발사·폭발, 잔해.
import * as THREE from 'three'
import { TroopField } from './troops.js'
import { cinema } from './cine.js'
import { buildScenery, SKIES } from './scenery.js'
import { Tracks } from './tracks.js'
import { WHEEL } from './audio/pick.js'
import { Fx } from './fx.js'
import { assemble, modelOf, flameTick, matOf } from './models.js'
import { Bag, S } from './kit.js'
import { store } from './air.js'
import { HALF } from './terrain.js'
import { TICK } from './sim.js'
import { ARMIES } from './data.js'
import { assembleShip } from './ships.js'
import { shotAt, COLD } from './naval.js'
import { cfg } from './settings.js'
import { rumble } from './pad.js'
import { swell } from './ocean.js'
import { Ruin } from './ruin.js'
import { Herd } from './herd.js'
import { Forts } from './forts.js'
import { LEAN } from './device.js'
import { armLook, launch, tracer, ease, fly, hit as strike, collide, underwater } from './arms.js'

const MAN_SCALE = 1.35
export const UNIT_SCALE = 1.15 // 전장에서 보기 쉽게 차량과 기체를 조금 키운다. 함정은 1배라 이보다 키우면 비행기와 배의 비율이 어긋난다
const SIDE = [new THREE.Color(0x3aa0ff), new THREE.Color(0xff4b3a), new THREE.Color(0xe8e2d0)]
const V = () => new THREE.Vector3()
const mix = (a, b, t) => a + (b - a) * t
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

function missileGeo(len, r) { const b = new Bag(true); store(b, 0, 0, 0, len, r, { mid: true, fins: 0.9, band: false }); return b.build() }

/** 직격탄이 빗나가 땅에 떨어지거나 장갑 없는 표적을 맞힐 때 쓰는 고폭 명중 */
const HE = { kind: 'shell', hit: 'he', size: 1.1, tracer: [9, 3, 1] }
const slant = (k) => (['arc', 'rocket', 'bomb', 'tbm', 'cruise'].includes(k) ? -0.8 : -0.05)

export class World {
  constructor(renderer, { q = 2 } = {}) {
    const high = q >= 2; this.q = q
    this.renderer = renderer; this.high = high
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(42, 1, 1, 16000)
    this.cam = { x: -900, z: 0, yaw: 0, pitch: 0.78, d: 330 } // 목표값
    this.cur = { ...this.cam, y: 0 }
    this.units = new Map(); this.wrecks = []; this.missiles = new Map(); this.falling = []
    this.follow = null; this.shake = 0; this.time = 0
    this.ready = false
  }

  async start(sim) {
    this.clear()
    this.sim = sim
    this.scenery = await buildScenery(this.renderer, this.scene, sim.map, sim.op.sky, { high: this.high })
    const sky = this.scenery.sky
    this.snow = sky.snow > 0
    this.renderer.toneMappingExposure = sky.expo
    const sun = new THREE.DirectionalLight(sky.sunCol, sky.sunI)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar([1024, 1536, 4096, 4096][this.q]); if (!this.q) sun.castShadow = false
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5; sun.shadow.radius = 1.6
    this.sun = sun; this.sunDir = sky.sun.clone()
    this.scene.add(sun, sun.target)
    this.tracks = new Tracks(this.scene, sim.map, { max: this.high ? 5200 : 1400, snow: SKIES[sim.op.sky]?.snow })
    this.fx = new Fx(this.scene, { sky, height: (x, z) => sim.map.surf(x, z), max: this.high ? 4200 : 1800 })
    const mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 })
    this.msl = { mat: mm, big: missileGeo(5.2, 0.17), small: missileGeo(3.2, 0.13), shell: missileGeo(1.4, 0.14), asm: missileGeo(5.8, 0.18), tbm: missileGeo(7.6, 0.46), torp: new THREE.CapsuleGeometry(0.27, 6, 6, 12).rotateZ(Math.PI / 2) }
    this.ruin = new Ruin(this)
    this.burnMats = new Map()
    this.makePools()
    this.herd = new Herd(this.scene); this.forts = new Forts(this); this.near = 1e9
    this.ready = true
    const b = sim.map.ports && sim.map.bases[0].sea ? { x: sim.map.ports[0].x + 120, z: sim.map.ports[0].z } : sim.map.bases[0]
    Object.assign(this.cam, { x: b.x + 190, z: b.z, yaw: 0, pitch: 0.42, d: 250 })
    Object.assign(this.cur, this.cam); this.cur.y = sim.map.surf(b.x, b.z)
  }

  makePools() {
    // 선택 고리·이동 표시
    const ring = new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2)
    this.selMat = new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false })
    this.selGeo = ring
    this.selBig = new THREE.RingGeometry(0.972, 1, 96).rotateX(-Math.PI / 2)
    this.marks = []
  }

  clear() {
    this.ready = false
    for (const u of this.units.values()) this.scene.remove(u.m.root, u.ring)
    for (const w of [...this.wrecks, ...this.falling]) this.scene.remove(w.root)
    for (const m of this.missiles.values()) this.scene.remove(m.o)
    this.units.clear(); this.missiles.clear(); this.wrecks = []; this.falling = []; this.follow = null
    this.ruin?.dispose(); this.ruin = null
    this.herd?.dispose(); this.herd = null; this.forts?.dispose(); this.forts = null
    this.troops?.dispose(); this.troops = null
    this.tracks?.dispose(); this.tracks = null; this.fx?.dispose(); this.scenery?.dispose()
    if (this.sun) { this.scene.remove(this.sun, this.sun.target); this.sun.dispose() }
    this.fx = this.scenery = null
  }

  resize(w, h, pr) {
    this.w = w; this.h = h
    this.camera.aspect = w / h; this.camera.fov = w < h ? 54 : 42
    this.camera.updateProjectionMatrix()
    this.composer?.dispose(); this.composer = null
    if (!this.high) return
    const sky = this.scenery.sky, c = cinema(this.renderer, this.scene, this.camera, w, h, pr, { q: this.q, sun: this.sunDir, sunCol: sky.sunCol, sky: this.sim.op.sky, dens: sky.dens })
    this.composer = c
  }

  // ---- 화면 ↔ 땅 ----
  pick(px, py) {
    const n = new THREE.Vector2(px / this.w * 2 - 1, -(py / this.h) * 2 + 1)
    const r = new THREE.Raycaster(); r.setFromCamera(n, this.camera)
    const o = r.ray.origin, d = r.ray.direction
    let t = 0, last = 0
    for (let i = 0; i < 400; i += 1) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; const g = y - this.sim.map.surf(x, z); if (g < 0) { let a = last, b = t; for (let k = 0; k < 12; k += 1) { const m = (a + b) / 2; if (o.y + d.y * m - this.sim.map.surf(o.x + d.x * m, o.z + d.z * m) < 0) b = m; else a = m } return { x: o.x + d.x * b, z: o.z + d.z * b } } last = t; t += Math.max(1, g * 0.45); if (t > 6000) break }
    return null
  }

  project(x, y, z) { const v = (this._v ??= V()).set(x, y, z).project(this.camera); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, ok: v.z < 1 && v.z > -1 } }

  // ---- 부대 ----
  /** 총력전에서는 그 나라가 실제로 쓰는 장비면 그 나라 표식을, 연합 지원 장비면 제작국 표식을 단다 */
  flagOf(u) { const n = this.nations?.[u.side]; return n && ARMIES[n]?.ids.includes(u.type) ? n : undefined }
  sync() {
    const { sim } = this
    const live = new Set()
    for (const u of sim.units) {
      if (!u.alive) continue
      live.add(u.id)
      let v = this.units.get(u.id)
      if (!v) {
        const m = u.cls === 'inf' ? this.stub() : u.sea ? assembleShip(u.type, { hi: false }) : assemble(u.type, { hi: false, quality: this.high ? 1 : 0, nation: this.flagOf(u) })
        const hiM = null
        m.root.scale.setScalar(u.sea ? 1 : UNIT_SCALE)
        if (m.mat && m.mat.envMap !== this.scene.environment) { m.mat.envMap = this.scene.environment; m.mat.envMapIntensity = this.scenery.sky.env * 1.75; m.mat.needsUpdate = true }
        m.root.rotation.order = 'YZX'
        const ring = new THREE.Mesh(u.sea ? this.selBig : this.selGeo, this.selMat); ring.visible = false; ring.renderOrder = 15
        this.scene.add(m.root, ring)
        v = { m, ring, hi: false, hiM, px: u.x, py: u.y, pz: u.z, ph: u.h, up: V().set(0, 1, 0), dust: 0, rec: 0, pt: u.tur, show: 0 }
        this.units.set(u.id, v)
      }
      v.u = u
    }
    this.live = live
  }

  /** 보병 분대는 개별 모델 대신 TroopField가 한꺼번에 그린다 */
  stub() { const root = new THREE.Group(), body = new THREE.Group(); root.add(body); return { root, body, troop: true, radius: 5.5, midY: 1, spin: [], flames: [], mgs: [], model: { box: new THREE.Box3(V().set(-5, 0, -5), V().set(5, 1.8, 5)) }, tick() {}, flame() {} } }

  prune() {
    const { live } = this
    for (const [id, v] of this.units) if (!live.has(id)) { this.scene.remove(v.m.root, v.ring); this.units.delete(id) }
  }

  /** 시뮬레이션 한 걸음 + 화면 반영. 이번 걸음의 사건을 돌려준다. */
  advance(hear) {
    const { sim } = this
    this.snap(); sim.step(); this.sync()
    const list = sim.events; sim.events = []
    this.hear = hear; this.events(list, hear); this.prune()
    return list
  }

  /** 가까운 부대는 고해상도 형상으로 바꾼다 */
  lod(v, near) {
    if (v.m.ship || v.m.troop) return
    if (v.hi === near) return
    v.hi = near
    const a = modelOf(v.u.type, near)
    const m = v.m
    m.body.children[0].geometry = a.hull
    if (m.gear) { m.gear.geometry = a.gear[0]; m.gearSet = a.gear }
    if (m.turret && a.turret) m.turret.children.find((c) => c.isMesh).geometry = a.turret
    if (m.gunMesh) m.gunMesh.geometry = a.gun
    m.mgs?.forEach((q, i) => { if (a.mgs?.[i]) q.mesh.geometry = a.mgs[i].geo })
    m.spin.forEach((s, i) => { s.o.geometry = a.rotors[i].geo })
  }

  /** 시뮬레이션이 한 걸음 가기 직전 위치 저장(부드러운 보간용) */
  snap() { for (const v of this.units.values()) { const u = v.u; v.px = u.x; v.py = u.y; v.pz = u.z; v.ph = u.h; v.pt = u.tur; v.pr = u.roll } }

  placeUnits(alpha, dt, selected) {
    const cp = this.camera.position
    this.troops ??= new TroopField(this.scene, (id) => { const q = matOf(id, this.high ? 1 : 0); if (q.envMap !== this.scene.environment) { q.envMap = this.scene.environment; q.envMapIntensity = this.scenery.sky.env * 1.75; q.needsUpdate = true } return q }, this.high)
    this.troops.begin(this.sim.t)
    const top = this.high ? 18 : 6, ds = [] // 가장 가까운 몇 대만 자세한 모형으로 그린다
    for (const v of this.units.values()) {
      const { u, m } = v
      const vis = u.vis
      v.show += ((vis ? 1 : 0) - v.show) * Math.min(1, dt * 6)
      m.root.visible = v.show > 0.4
      const x = mix(v.px, u.x, alpha), y = mix(v.py, u.y, alpha), z = mix(v.pz, u.z, alpha), h = v.ph + wrap(u.h - v.ph) * alpha
      v.x = x; v.y = y; v.z = z
      const sel = selected.has(u.id)
      v.ring.visible = sel && vis && !this.follow
      const R = m.ship ? m.radius * 1.12 : Math.max(6, m.radius * UNIT_SCALE * 1.05)
      if (sel) { v.ring.position.set(x, u.air ? y : m.ship ? 0.8 : y + 0.5, z); v.ring.scale.setScalar(R) }
      if (!m.root.visible) continue
      const d = Math.hypot(cp.x - x, cp.y - y, cp.z - z)
      v.dc = d; if (!m.ship && !m.troop) ds.push(d)
      this.lod(v, d < Math.min(this.high ? 260 : 60, this.near))
      m.root.position.set(x, y, z)
      if (m.troop) { this.troops.place(v, x, z, h, dt, this.sim.map, MAN_SCALE, cp, u.aim && this.sim.obj(u.aim.id)); continue }
      if (u.hp < u.max * 0.55) this.hurtSmoke(v, dt)
      if (m.ship) { this.placeShip(v, alpha, dt, h); continue }
      this.aimGuns(v, dt)
      if (u.air) {
        m.root.rotation.set(0, -h, 0)
        m.body.rotation.order = 'ZXY'
        m.body.rotation.set(u.roll, 0, u.heli ? u.pitch : u.pitch)
        m.tick(dt)
        m.flame(u.jet ? (u.exit || u.evade > this.sim.t || u.aim ? 1 : 0.45) : 0)
        if (u.heli && y - this.sim.map.surf(x, z) < 60 && Math.random() < dt * 12) { const a = Math.random() * 6.28; this.fx.dust(x + Math.cos(a) * 14, this.sim.map.surf(x, z), z + Math.sin(a) * 14, 1.6, this.snow || this.sim.map.wet(x, z) ? [0.8, 0.83, 0.88] : undefined) }
        if (u.jet && Math.abs(u.roll) > 0.75 && this.high) for (const s of [-1, 1]) { const w = m.model.box.max.z * UNIT_SCALE * s, c = Math.cos(u.roll); this.fx.add(x - Math.sin(h) * w * c - Math.cos(h) * 6, y - Math.sin(u.roll) * w, z + Math.cos(h) * w * c - Math.sin(h) * 6, { s0: 0.5, s1: 1.5, life: 0.5, c: [0.95, 0.96, 1], a: 0.35, tile: 1 }) }
      } else {
        // 지형에 맞춰 기울이기
        const n = u.swim ? [Math.sin(this.time * 1.1 + u.id) * 0.03, 1, Math.cos(this.time * 0.9 + u.id) * 0.04] : this.sim.map.normal(x, z, 5)
        if (u.swim && u.v > 1 && Math.random() < dt * 14) this.fx.add(x - Math.cos(h) * 5, 0.4, z - Math.sin(h) * 5, { s0: 1.5, s1: 6, life: 1.5, c: [0.86, 0.9, 0.92], a: 0.4, tile: 1, vy: 0.6 })
        v.up.lerp(this._n ??= V(), 0).set(mix(v.up.x, n[0], Math.min(1, dt * 7)), mix(v.up.y, n[1], Math.min(1, dt * 7)), mix(v.up.z, n[2], Math.min(1, dt * 7))).normalize()
        const f = (this._f ??= V()).set(Math.cos(h), 0, Math.sin(h)), r = (this._r ??= V()).crossVectors(f, v.up).normalize(), ff = (this._g ??= V()).crossVectors(v.up, r)
        m.root.quaternion.setFromRotationMatrix((this._m ??= new THREE.Matrix4()).makeBasis(ff, v.up, r))
        const moved = Math.hypot(x - (v.lx ?? x), z - (v.lz ?? z)); v.lx = x; v.lz = z
        if (moved > 0 && moved < 5) {
          const set = m.gearSet ?? m.model.gear, pitch = 0.17
          v.dist = (v.dist ?? 0) + moved / UNIT_SCALE
          m.gear.geometry = set[Math.floor(v.dist / pitch * set.length) % set.length]
          v.dust += moved
          if (!u.swim) this.tracks.add(u.id, x, z, h, (v.wid ??= m.model.box.max.z * 1.84 * UNIT_SCALE), WHEEL.has(u.type))
          if (!u.swim && v.dust > (this.high ? 2.6 : 6)) { v.dust = 0; const s = Math.random() < 0.5 ? 1 : -1; this.fx.dust(x - Math.cos(h) * 6 - Math.sin(h) * 2.4 * s, y, z - Math.sin(h) * 6 + Math.cos(h) * 2.4 * s, 0.9 + u.v * 0.05, this.snow ? [0.76, 0.79, 0.84] : undefined) }
        }
        // 포탑, 고각, 반동
        const mdl = m.model
        if (m.turret && !mdl.noTraverse) m.turret.rotation.y = -(v.pt + wrap(u.tur - v.pt) * alpha)
        if (m.gun) {
          let e = mdl.rest ?? 0
          const t = u.man ? u.man.at : u.aim && (this.sim.byId?.get(u.aim.id))
          if (mdl.vertical) e = u.moving ? 0.0 : Math.PI / 2
          else if (u.cls === 'mlrs') e = u.aim && (!u.man || !u.man.why) && !u.moving ? 0.85 : 0
          else if (u.cls === 'spg') e = u.aim && (!u.man || !u.man.why) && !u.moving ? 0.72 : 0.06
          else if (t) e = Math.max(-0.12, Math.min(1.1, Math.atan2(t.y - u.y - (t.air ? 0 : 0), Math.hypot(t.x - u.x, t.z - u.z)) + (t.air ? 0 : 0.01)))
          m.gun.rotation.z += (e - m.gun.rotation.z) * Math.min(1, dt * (mdl.vertical ? 1.1 : 2.5))
          v.rec *= Math.exp(-dt * 5)
          m.gunMesh.position.x = -v.rec
        }
      }
    }
    this.troops.end()
    this.near = ds.length > top ? ds.sort((a, b) => a - b)[top] : 1e9
    // 자세히 볼 필요가 없는 차량과 비행기는 같은 모양끼리 묶어 한 번에 그린다
    this.herd.begin(this.camera)
    for (const v of this.units.values()) {
      const { m } = v
      if (m.ship || m.troop) continue
      if (v.hi || this.follow === v.u.id) { if (!m.root.parent) this.scene.add(m.root); continue }
      if (m.root.parent) m.root.removeFromParent()
      if (m.root.visible) this.herd.add(m, m.radius * UNIT_SCALE, v.dc > (LEAN ? 140 : 320))
    }
    this.herd.end()
  }

  /** 함정: 물결 따라 흔들리고 포탑이 표적을 본다 */
  placeShip(v, alpha, dt, h) {
    const { u, m } = v, t = this.time, x = v.x, z = v.z, S = this.scenery.ocean ? 1 : 0
    const c = Math.cos(h), s = Math.sin(h), l = m.length * 0.32, b = m.beam * 0.5
    let bob = 0, pit = 0, rol = 0
    if (S && !m.sub) { const a = swell(x + c * l, z + s * l, t), q = swell(x - c * l, z - s * l, t); bob = (a + q) * 0.22; pit = Math.atan2(a - q, l * 2) * 0.55; rol = (swell(x - s * b, z + c * b, t) - swell(x + s * b, z - c * b, t)) / (b * 2) * 0.3 }
    m.root.position.set(x, v.y + bob * (u.cls === 'craft' ? 1.6 : 1), z)
    m.root.rotation.set(0, -h, 0)
    m.body.rotation.order = 'ZXY'
    m.body.rotation.set(rol + mix(v.pr ?? u.roll, u.roll, alpha), 0, pit + (u.cls === 'craft' ? 0 : u.v * 0.0006))
    m.tick(dt, u.v)
    const tgt = u.aim && this.sim.obj(u.aim.id)
    for (const g of m.guns) {
      const T = tgt && !tgt.sub ? tgt : null
      const want = T ? -wrap(Math.atan2(T.z - z, T.x - x) - h) : g.yaw0
      g.o.rotation.y += wrap(want - g.o.rotation.y) * Math.min(1, dt * 1.7)
      if (g.barrel) { const e = T ? Math.min(0.7, 0.05 + Math.hypot(T.x - x, T.z - z) / 2600 + (T.air ? 0.35 : 0)) : 0.07; g.e = mix(g.e ?? 0.07, e, Math.min(1, dt * 2)); g.barrel.rotation.z = -Math.PI / 2 + g.e; g.rec = (g.rec ?? 0) * Math.exp(-dt * 6) }
    }
    for (const g of m.close) { const T = g.at && t - g.at.t < 2.5 ? g.at : null; const want = T ? -wrap(Math.atan2(T.z - z, T.x - x) - h) : g.yaw0; g.o.rotation.y += wrap(want - g.o.rotation.y) * Math.min(1, dt * 7) }
    // 뱃머리가 물결을 때리는 순간 양쪽으로 갈라지는 물보라
    if (S && this.high && !m.sub && u.cls !== 'craft' && u.v > 4) {
      const dip = pit - (m.pit ?? pit); m.pit = pit; m.hit = (m.hit ?? 0) - dt
      if (dip < 0 && pit < 0.001 && m.hit < 0 && Math.hypot(x - this.cur.x, z - this.cur.z) < 900) {
        m.hit = 1.1 + Math.random(); const n = 7 + Math.round(u.v * 0.7), X = m.length * 0.44
        for (const q of [1, -1]) for (let i = 0; i < n; i += 1) { const f = i / n, a = X - f * m.length * 0.12, w = m.beam * (0.06 + f * 0.36), o = 4 + Math.random() * 5; this.fx.add(x + c * a - s * q * w, 0.3, z + s * a + c * q * w, { vx: c * u.v * 0.5 - s * q * o, vy: 3 + Math.random() * 5.5 * (1 - f * 0.6), vz: s * u.v * 0.5 + c * q * o, g: 9, drag: 0.5, s0: 2, s1: 8 + Math.random() * 4, life: 1.2 + Math.random() * 0.6, delay: f * 0.18, c: [1.25, 1.32, 1.36], a: 0.62, tile: 1 }) }
      }
    }
    // 물보라: 뱃머리와 상륙정 치마
    if (u.v > 3 && this.high) {
      if (u.cls === 'craft') { if (Math.random() < dt * 60) { const a = Math.random() * 6.28, wet = this.sim.map.wet(x, z); this.fx.add(x + Math.cos(a) * 11, Math.max(0.5, v.y), z + Math.sin(a) * 8, { vx: Math.cos(a) * 5, vy: 1.5, vz: Math.sin(a) * 5, drag: 1, s0: 2, s1: 8, life: 1.5, c: wet ? [0.85, 0.89, 0.92] : [0.55, 0.47, 0.34], a: 0.35, tile: 1 }) } } else if (!m.sub && Math.random() < dt * u.v * 1.3) { const q = Math.random() < 0.5 ? 1 : -1; this.fx.add(x + c * m.length * 0.47 - s * q * 2, 0.8, z + s * m.length * 0.47 + c * q * 2, { vx: c * 2 - s * q * 5, vy: 2 + Math.random() * 3, vz: s * 2 + c * q * 5, g: -5, drag: 0.6, s0: 1, s1: 4.5, life: 1.1, c: [0.9, 0.93, 0.95], a: 0.4, tile: 1 }) }
    }
  }

  /** 지붕 기관총을 쏠 표적 쪽으로 돌린다 */
  aimGuns(v, dt) {
    const m = v.m
    if (!m.mgs?.length) return
    v.mg ??= m.mgs.map(() => ({ y: 0, z: 0, at: null }))
    m.mgs.forEach((q, i) => {
      const k = v.mg[i], A = k.at && this.time - k.at.t < 2.2 ? k.at : null
      let y = 0, e = 0
      if (A) { q.g.parent.updateWorldMatrix(true, false); const p = q.g.parent.worldToLocal(V().set(A.x, A.y, A.z)).sub(q.g.position); y = Math.atan2(-p.z, p.x); e = Math.max(-0.15, Math.min(1.1, Math.atan2(p.y, Math.hypot(p.x, p.z)))) }
      k.y += wrap(y - k.y) * Math.min(1, dt * 6); k.z += (e - k.z) * Math.min(1, dt * 6)
      q.g.rotation.order = 'YZX'; q.g.rotation.y = k.y; q.g.rotation.z = k.z
    })
  }

  hurtSmoke(v, dt) {
    const { u, m } = v, k = 1 - u.hp / u.max
    if (Math.random() > dt * (m.ship ? 16 : 9) * k) return
    if (m.sub) { this.fx.add(v.x + (Math.random() - 0.5) * 12, 0.4, v.z + (Math.random() - 0.5) * 12, { s0: 1, s1: 5, life: 1.4, c: [0.8, 0.88, 0.9], a: 0.5, tile: 1 }); return }
    const at = v.hurtAt ??= m.ship ? [(Math.random() - 0.5) * m.length * 0.5, 7 + Math.random() * 5, 0] : [-1.5 * UNIT_SCALE, u.air ? 0 : 2.6 * UNIT_SCALE, 0]
    const h = u.h, x = v.x + Math.cos(h) * at[0], z = v.z + Math.sin(h) * at[0]
    const big = m.ship ? 2.1 : 0.8
    if (k > 0.72 || (m.ship && k > 0.6)) this.fx.burn(x, v.y + at[1], z, big * 0.75, 0.6)
    else this.fx.add(x, v.y + at[1], z, { vx: 1.4, vy: u.air ? 1 : 4, vz: 0.6, drag: 0.2, s0: big, s1: big * 6, life: 3.2, c: [0.12, 0.12, 0.12], c1: [0.4, 0.4, 0.4], a: 0.42, tile: 0 })
  }

  /** 무기가 나가는 위치와 방향. 모델에 적어 둔 발사구(ports), 기관총 받침(mgs), 무장창·날개 걸이(rails), 함정 발사관을 쓴다 */
  muzzle(v, n = 0, w = 0, s = null) {
    if (v.u.d.weapons[w].like >= 0) w = v.u.d.weapons[w].like
    const m = v.m, u = v.u, q = u.d.weapons[w]
    m.root.updateWorldMatrix(true, true)
    const p = V(), d = V()
    if (m.ship) return this.shipMuzzle(v, n, q, s)
    if (m.troop) return this.troops?.muzzle(v, w, n, MAN_SCALE) ?? { p: p.set(v.x ?? u.x, u.y + 2, v.z ?? u.z), d: d.set(Math.cos(u.h), 0, Math.sin(u.h)) }
    const mdl = m.model
    if (!u.air) {
      const mgI = w > 0 && q.kind === 'gun' ? u.d.weapons.slice(1, w).filter((k) => k.kind === 'gun').length : -1
      if (mgI >= 0 && m.mgs[mgI]) {
        const g = m.mgs[mgI]
        v.mg ??= m.mgs.map(() => ({ y: 0, z: 0, at: null })); if (s) v.mg[mgI].at = { x: s.tx, y: s.ty, z: s.tz, t: this.time }
        g.g.localToWorld(p.set(g.len, 0, 0)); d.set(1, 0, 0).transformDirection(g.g.matrixWorld)
        return { p, d }
      }
      const port = mdl.ports?.[w]
      if (port?.length) {
        const [on, x, y, z] = port[n % port.length], o = on === 't' && m.turret ? m.turret : on === 'g' && m.gun ? m.gun : m.body
        o.localToWorld(p.set(x, y, z)); d.set(1, 0, 0).transformDirection(o.matrixWorld)
        return { p, d }
      }
      if (m.gun) {
        if (mgI >= 0) p.set(1.2, 0.02, -0.28); else p.set(mdl.muzzle, 0, 0)
        m.gun.localToWorld(p); d.set(1, 0, 0).transformDirection(m.gun.matrixWorld)
        return { p, d }
      }
    }
    const gun = q?.kind === 'gun', rail = mdl.rails
    if (gun && mdl.gunAt) p.set(mdl.gunAt[0], mdl.gunAt[1], mdl.gunAt[2] ?? 0)
    else if (!gun && mdl.tubes) p.set(...mdl.tubes[n % mdl.tubes.length])
    else if (!gun && rail?.length) { p.set(...rail[Math.max(0, (m.left ?? 1) - 1) % rail.length]); if (m.carry && m.left > 0) m.carry(m.left - 1) } else if (!gun && mdl.bay) { p.set(mdl.bay[0], mdl.bay[1], (n % 2 ? 1 : -1) * (mdl.bay[2] ?? 0.5)); v.bay = 1 } else p.set(gun ? mdl.box.max.x * 0.95 : 0, gun ? -0.4 : -0.8, gun ? 0 : (n % 2 ? 1 : -1) * 2.2)
    m.body.localToWorld(p); d.set(1, 0, 0).transformDirection(m.body.matrixWorld)
    return { p, d }
  }

  shipMuzzle(v, n, q, s) {
    const m = v.m, p = V(), d = V(), at = (x, y, z, dx, dy, dz) => { m.body.localToWorld(p.set(x, y, z)); d.set(dx, dy, dz).transformDirection(m.body.matrixWorld); return { p, d } }
    const L = m.length, B = m.beam, side = s ? Math.sign(-Math.sin(v.u.h) * (s.tx - v.x) + Math.cos(v.u.h) * (s.tz - v.z)) || 1 : 1
    const mount = q.mount
    if (mount === 'gun' && m.guns.length) { const g = m.guns[n % m.guns.length]; if (g.barrel) { g.barrel.localToWorld(p.set(0, g.barrel.userData.len ?? 7, 0)); d.set(0, 1, 0).transformDirection(g.barrel.matrixWorld) } else { g.o.localToWorld(p.set(5, 2, 0)); d.set(1, 0, 0).transformDirection(g.o.matrixWorld) } return { p, d } }
    if ((mount === 'ciws' || mount === 'ram') && m.close.length) { const l = m.close.filter((g) => g.k === mount), pool = l.length ? l : m.close; let g = pool[0], b = 1e9; if (s) for (const k of pool) { k.o.getWorldPosition(p); const e = Math.hypot(p.x - s.tx, p.z - s.tz); if (e < b) { b = e; g = k } } if (s) g.at = { x: s.tx, z: s.tz, t: this.time }; g.o.localToWorld(p.set(2.4, 2.6, 0)); d.set(1, mount === 'ram' ? 0.4 : 0.1, 0).normalize().transformDirection(g.o.matrixWorld); return { p, d } }
    if (mount === 'ssm' && m.spots.ssm.length) { const c = m.spots.ssm.filter((k) => Math.sign(k[5]) === side || Math.abs(k[5]) < 0.2), k = (c.length ? c : m.spots.ssm)[n % (c.length || m.spots.ssm.length)]; return at(...k) }
    if ((mount === 'vls' || mount === 'ssm' || mount === 'ram') && m.spots.vls.length) { const k = m.spots.vls[Math.floor((n * 7 + v.u.id * 3 + this.sim.t * 5) % m.spots.vls.length)]; return { ...at(k[0], k[1], k[2], 0, 1, 0), vertical: true } }
    if (mount === 'bow') return at(L * 0.49, -1, side, 1, 0, 0)
    if (mount === 'top') return { ...at(L * 0.05, B * 0.55, 0, 0, 1, 0), vertical: true }
    if (mount === 'side') return at(-L * 0.05, 4, side * B * 0.5, 0.3, 0.1, side)
    return at(L * (v.u.cls === 'craft' ? 0.3 : 0.25), Math.max(4, m.model.box.max.y * 0.42), side * B * 0.4, 0.6, 0.4, side)
  }

  // ---- 사건 → 연출 ----
  events(list, hear) {
    const { sim, fx } = this
    for (const e of list) {
      if (e.k === 'fire') {
        const v = this.units.get(e.u), s = sim.shots.find((q) => q.id === e.s)
        if (!v || !s) continue
        const show = v.u.vis || s.side === 0
        const { p, d, vertical } = this.muzzle(v, e.n, e.w, s)
        const tx = s.tx, ty = s.ty + (s.guided ? 0 : 2.2), tz = s.tz
        const D = Math.hypot(tx - p.x, ty - p.y, tz - p.z)
        const dir = V().set((tx - p.x) / D, (ty - p.y) / D, (tz - p.z) / D)
        const a = armLook(s.q, this.flagOf(v.u) ?? v.u.d.nation)
        const at = { k: v.m.ship && (s.kind === 'shell') ? 1.5 : 1, ground: v.u.air || v.m.ship ? null : v.y, base: v, snow: this.snow, air: v.u.air, n: e.n }
        if (s.kind === 'shell' || s.kind === 'gun') {
          if (show) launch(fx, a, p, d, at)
          if (s.kind === 'shell') v.rec = 0.6
          tracer(fx, a, p, dir, D, s.T, e.n)
          hear?.(s.kind, p, { fire: s.q, n: e.n, cls: v.u.cls })
        } else {
          const big = s.kind === 'sam' || s.kind === 'rocket' || s.kind === 'bomb'
          const o = new THREE.Mesh(s.kind === 'arc' ? this.msl.shell : s.kind === 'tbm' ? this.msl.tbm : s.kind === 'torp' ? this.msl.torp : s.kind === 'asm' || s.kind === 'cruise' ? this.msl.asm : big ? this.msl.big : this.msl.small, this.msl.mat)
          o.scale.setScalar(s.kind === 'arc' ? 1.4 : 1.7); o.castShadow = true
          this.scene.add(o)
          this.missiles.set(s.id, { o, s, a, p0: p.clone(), d0: d.clone(), last: p.clone(), acc: 0, vertical: vertical ?? v.m.model.vertical, show, v, seed: Math.random() * 6 })
          if (show) launch(fx, a, p, d, at)
          if (s.kind === 'arc') v.rec = 0.9
          hear?.(s.kind, p, { fire: s.q, cls: v.u.cls, cold: a.muzzle === 'capsule' || a.muzzle === 'cold' })
        }
      } else if (e.k === 'land') {
        const m = this.missiles.get(e.s)
        if (m) { this.scene.remove(m.o); this.missiles.delete(e.s) }
        const y = e.air ? e.y : sim.map.surf(e.x, e.z)
        const at = { x: e.x, y, z: e.z }
        const shooter = this.units.get(e.uid)?.u, a = m?.a ?? armLook(e.q, shooter ? this.flagOf(shooter) ?? shooter.d.nation : 'us')
        const from = shooter ?? { x: e.x - 1, z: e.z }, L = Math.hypot(e.x - from.x, e.z - from.z) || 1, d = { x: (e.x - from.x) / L, y: slant(e.kind), z: (e.z - from.z) / L }
        if (e.int) { if (e.kind !== 'gun') collide(fx, a, e.x, e.y, e.z, 0.6, d, true); continue }
        if (e.kind === 'torp') { underwater(fx, e.x, e.z, (e.sea ? 2.1 : 1) * a.size); if (e.sea) this.bump({ x: e.x, y: 4, z: e.z }, 2.6); hear?.('boom', at, { land: e }); continue }
        if (e.water && !e.air && !e.sea) { const k = { gun: 0.25, shell: 0.8, arc: 1.2, rocket: 1.2, bomb: 2 }[e.kind] ?? 1.4; if (e.kind !== 'gun' || Math.random() < 0.5) fx.splash(e.x, e.z, k * (e.kind === 'gun' ? 0.6 + a.size * 0.5 : 1)); if (e.kind !== 'gun') hear?.('dirt', at, { land: e }); continue }
        if (e.sea && e.kind !== 'gun') { this.hitShip(e, hear, a, d); continue }
        const on = !e.hit ? null : e.air ? 'air' : e.sea ? 'ship' : ['tank', 'ifv', 'spg'].includes(e.tc) ? 'armor' : 'soft'
        if (e.kind === 'gun') { if (!e.air || e.hit) strike(fx, a, { ...at, y: e.sea ? 5 + Math.random() * 5 : y, on, d, snow: this.snow }); continue }
        if (e.air || e.y > y + 20) { const o = e.hit ? 0 : 15; collide(fx, a, e.x + (Math.random() - 0.5) * 2 * o, e.y + o * 0.6, e.z + (Math.random() - 0.5) * 2 * o, 1, d, !e.hit) } else {
          strike(fx, a.hit === 'apfsds' && on === 'soft' ? HE : a.hit === 'frag' || a.hit === 'kinetic' ? HE : a, { ...at, on, d, snow: this.snow })
          const r = { shell: a.hit === 'apfsds' ? 4 : 9, arc: 19, rocket: 20, bomb: 27, atgm: 12, agm: 16, tbm: 38, cruise: 29 }[e.kind] ?? 14
          if (!(on === 'armor' && e.kind === 'shell')) this.scenery.scorch(e.x, e.z, r, 0.85)
        }
        this.bump(at, { arc: 1.05, rocket: 1.25, bomb: 2.1, shell: 0.35, atgm: 0.7, agm: 1, tbm: 3.4, cruise: 2.3, sam: 0.7, aam: 0.6 }[e.kind] ?? 1)
        hear?.('boom', at, { land: e })
      } else if (e.k === 'intercept') {
        const by = this.missiles.get(e.by), a = by?.a ?? armLook(e.q), t = by ? V().set(1, 0, 0).applyQuaternion(by.o.quaternion) : undefined
        for (const id of [e.s, e.by]) { const m = this.missiles.get(id); if (m) { this.scene.remove(m.o); this.missiles.delete(id) } }
        if (e.gun) fx.explode(e.x, e.y, e.z, 1.1, { air: true }); else { collide(fx, a, e.x, e.y, e.z, e.kind === 'tbm' ? 1.6 : 1, t); if (a.hit !== 'kinetic') fx.explode(e.x, e.y, e.z, e.kind === 'tbm' ? 1.7 : 1, { air: true }) }
        hear?.('boom', { x: e.x, y: e.y, z: e.z }, { land: { kind: 'sam', air: true } })
      } else if (e.k === 'kill') this.kill(e, hear)
      else if (e.k === 'raze') this.forts.raze(e, hear)
      else if (e.k === 'flare') { const v = this.units.get(e.u); if (v) hear?.('flare', v); if (v) for (let i = 0; i < 7; i += 1) { const a = Math.random() * 6.28; fx.add(v.x, v.y - 1, v.z, { vx: Math.cos(a) * 14, vy: -3 - Math.random() * 6, vz: Math.sin(a) * 14, g: -5, drag: 0.6, s0: 3.2, s1: 1.4, life: 2.1, tile: 3, add: 1, c: [9, 7, 4.6], a: 1 }); fx.add(v.x, v.y, v.z, { vx: Math.cos(a) * 12, vy: -3, vz: Math.sin(a) * 12, drag: 0.8, s0: 1, s1: 6, life: 2.6, c: [0.9, 0.9, 0.92], a: 0.4, tile: 1 }) } } else if (e.k === 'cap') hear?.(e.side ? 'lost' : 'cap', null)
    }
  }

  /** 수직 발사·탄도탄 발사 연기 */
  launchSmoke(p, k) { const fx = this.fx; fx.light(p.x, p.y + 4, p.z, 5200 * k, 0.5); for (let i = 0; i < 16; i += 1) { const a = Math.random() * 6.28, v = (3 + Math.random() * 9) * k; fx.add(p.x, p.y, p.z, { vx: Math.cos(a) * v, vy: 1 + Math.random() * 3, vz: Math.sin(a) * v, drag: 1.5, s0: 2 * k, s1: (9 + Math.random() * 6) * k, life: 2.4 + Math.random() * 1.8, c: [0.9, 0.89, 0.87], a: 0.55, tile: i % 2 }) } }

  /** 함정 피격: 옆구리에서 불덩이(어뢰는 arms.underwater) */
  hitShip(e, hear, a, d) {
    const v = this.units.get(e.tid), fx = this.fx
    const L = v ? v.m.length * 0.36 : 30, o = (Math.random() - 0.5) * L * 2, h = v?.u.h ?? 0, y = 5 + Math.random() * 7, k = { asm: 2, agm: 1.4, bomb: 1.9, tbm: 2.6 }[e.kind] ?? 1
    const x = e.x + Math.cos(h) * o, z = e.z + Math.sin(h) * o
    strike(fx, a.hit === 'apfsds' ? HE : a, { x, y, z, on: 'ship', d })
    if (v && k > 1) v.hurtAt = [o, y, 0]
    if (k > 1.2) fx.splash(x, z, 1.2)
    this.bump({ x, y, z }, k)
    hear?.('boom', { x: e.x, y: 0, z: e.z }, { land: e })
  }

  bump(p, k) { const d = this.camera.position.distanceTo(p); const s = k * 170 / (d + 60); this.shake = Math.min(3.4, this.shake + s); if (s > 0.5) rumble(s * 0.35, 120 + s * 90) }

  burnt(type) {
    if (!this.burnMats.has(type)) { const m = assemble(type, { hi: false, quality: this.high ? 1 : 0 }).mat.clone(); const src = assemble(type, { hi: false, quality: this.high ? 1 : 0 }).mat; m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; m.defines = { ...src.defines }; const u = {}; for (const [k, q] of Object.entries(src.userData.u)) u[k] = { value: q.value }; u.uBurn = { value: 0.86 }; const orig = src.onBeforeCompile; m.onBeforeCompile = (sh, r) => { orig(sh, r); Object.assign(sh.uniforms, u) }; this.burnMats.set(type, m) }
    return this.burnMats.get(type)
  }

  kill(e, hear) {
    if (e.hq) { const b = this.sim.map.bases[e.side], p = { x: b.x, y: this.sim.map.height(b.x, b.z), z: b.z }; this.fx.explode(p.x + 60, p.y + 5, p.z, 3.4, { snow: this.snow }); this.bump(p, 6); hear?.('kill', p) }
    const v = this.units.get(e.u)
    if (!v) return
    const { fx } = this, u = v.u, m = v.m
    if (!m.root.parent) this.scene.add(m.root)
    const p = { x: u.x, y: u.y, z: u.z }
    this.units.delete(e.u); this.scene.remove(v.ring)
    if (m.ship) { this.ruin.ship(v, e, hear); return }
    if (m.troop) { fx.dust(p.x, p.y, p.z, 2.4, this.snow ? [0.8, 0.83, 0.88] : undefined); this.scene.remove(m.root); return }
    const big = u.air ? (u.type === 'b2' ? 2.4 : 1.3) : u.cls === 'mlrs' || u.cls === 'sam' ? 1.9 : 1.55
    fx.explode(p.x, p.y + (u.air ? 0 : 2), p.z, big, { air: u.air, snow: this.snow })
    this.bump(p, big * 1.4); hear?.('kill', p)
    if (!m.root.visible) { this.scene.remove(m.root); return }
    const mat = this.burnt(u.type)
    m.root.traverse((o) => { if (o.isMesh && o.material === m.mat) o.material = mat })
    m.flame(0)
    const w = { root: m.root, m, t: 0, x: p.x, y: p.y, z: p.z, k: u.air ? 1.2 : 1, burn: 38 + Math.random() * 25 }
    if (u.air && this.ruin.aircraft(v, w, e)) return
    if (u.air) { this.falling.push({ ...w, vx: Math.cos(u.h) * u.v * 0.75, vy: 4, vz: Math.sin(u.h) * u.v * 0.75, spin: (Math.random() - 0.5) * 5 }); return }
    this.scenery.scorch(p.x, p.z, 15, 0.9)
    this.ruin.vehicle(v, w, e, hear)
    this.wrecks.push(w)
    while (this.wrecks.length > (this.high ? 26 : 12)) { const o = this.wrecks.shift(); this.scene.remove(o.root); if (o.tur) this.scene.remove(o.tur.o) }
  }

  // ---- 매 프레임 ----
  frame(dt, alpha, selected, camDt = dt) {
    if (!this.ready) return
    this.time += dt
    const { fx, sim } = this
    flameTick(this.time)
    this.placeUnits(alpha, dt, selected)
    // 미사일·포탄
    for (const m of this.missiles.values()) {
      const s = m.s
      const now = sim.t - TICK + alpha * TICK
      const k = Math.min(1, Math.max(0, (now - s.t0) / s.T))
      const D = Math.hypot(s.tx - m.p0.x, s.tz - m.p0.z)
      const p = m.o.position
      const at = (q) => {
        const x = mix(m.p0.x, s.tx, q), z = mix(m.p0.z, s.tz, q)
        let y = mix(m.p0.y, s.ty, q)
        if (s.kind === 'arc') y += 4 * q * (1 - q) * (70 + D * 0.42)
        else if (s.kind === 'rocket') y += 4 * q * (1 - q) * (60 + D * 0.36)
        else if (s.kind === 'bomb') return [mix(m.p0.x, s.tx, 1 - (1 - q) ** 1.25), mix(m.p0.y, s.ty, q ** 1.8), mix(m.p0.z, s.tz, 1 - (1 - q) ** 1.25)]
        else if (['tbm', 'cruise', 'asm', 'torp'].includes(s.kind)) return shotAt(s, q, sim.map, m.p0.x, m.p0.y, m.p0.z)
        else if (m.vertical) { const l = Math.sin(Math.min(1, q * 1.15) * Math.PI) ** 0.8; const e = q * q * (3 - 2 * q); return [mix(m.p0.x, s.tx, e), mix(m.p0.y, s.ty, q) + l * (55 + D * 0.12), mix(m.p0.z, s.tz, e)] } else { const w = Math.sin(q * Math.PI); y += w * (s.kind === 'agm' ? 6 : s.kind === 'atgm' ? 9 + D * 0.03 : D * 0.05); return [x + Math.sin(q * 9 + m.seed) * w * 1.5, y, z + Math.cos(q * 8 + m.seed) * w * 1.5] }
        return [x, y, z]
      }
      const kk = s.q.cold ? k : ease(m.a, k, s.T), a = at(kk), b = at(Math.min(1, kk + 0.012)), c = at(Math.max(0, kk - 0.012))
      p.set(a[0], a[1], a[2])
      m.o.quaternion.setFromUnitVectors((this._x ??= V().set(1, 0, 0)), (this._t ??= V()).set(b[0] - c[0], b[1] - c[1], b[2] - c[2]).normalize())
      const vis = m.show || p.distanceTo(this.camera.position) < 500
      m.o.visible = vis
      if (s.kind === 'torp') { if (vis) { const L = p.distanceTo(m.last); m.acc += L; if (m.acc > 2.2) { m.acc = 0; fx.add(p.x, 0.35, p.z, { s0: 1.3, s1: 5.5, life: 5, c: [0.8, 0.88, 0.9], a: 0.42, tile: 1 }) } } } else if (s.kind !== 'arc' && s.kind !== 'bomb' && vis) {
        if (s.q.cold && k < COLD) { // 물을 뒤집어쓰고 솟아오른다
          m.last.copy(p)
          if (p.y > -2 && !m.out) { m.out = true; fx.splash(p.x, p.z, 1.25) }
          if (p.y > 0) for (let i = 0; i < 3; i += 1) fx.add(p.x + (Math.random() - 0.5) * 3, p.y - 5 - Math.random() * 7, p.z + (Math.random() - 0.5) * 3, { vx: (Math.random() - 0.5) * 6, vy: 4 + Math.random() * 6, vz: (Math.random() - 0.5) * 6, g: -14, s0: 1.4, s1: 5.5, life: 1.3, c: [0.9, 0.95, 0.97], a: 0.6, tile: 1 })
          continue
        }
        if (s.q.cold && !m.lit) { m.lit = true; this.launchSmoke(p, 2.4); fx.flash(p.x, p.y - 7, p.z, 11); fx.splash(p.x, p.z, 1.8); this.hear?.('missile', p) }
        fly(fx, m.a, m, p, this._t, k, s.T, this.high ? 3.2 : 8); continue
      }
      m.last.copy(p)
    }
    // 잔해
    for (const w of this.wrecks) {
      w.t += dt
      if (w.t < w.burn && Math.random() < dt * (this.high ? 11 : 5) * (1 - w.t / w.burn * 0.6)) fx.burn(w.x, w.y + 2.5, w.z, 1.15 * (1 - w.t / w.burn * 0.45), Math.sin(this.time * 0.13) + 0.6)
      if (w.tur && !w.tur.rest) { const t = w.tur, o = t.o; t.vy -= 15 * dt; o.position.x += t.vx * dt; o.position.y += t.vy * dt; o.position.z += t.vz * dt; o.rotateX(t.r * dt); o.rotateZ(t.r * 0.6 * dt); if (Math.random() < dt * 30) fx.add(o.position.x, o.position.y, o.position.z, { s0: 1.5, s1: 6, life: 1.4, c: [0.1, 0.1, 0.1], a: 0.5 }); const g = sim.map.surf(o.position.x, o.position.z); if (t.vy < 0 && o.position.y < g + 0.8) { o.position.y = g + 0.7; t.rest = true; fx.impact(o.position.x, g, o.position.z, 0.7, this.snow) } }
    }
    this.falling = this.falling.filter((w) => {
      w.t += dt; w.vy -= 26 * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt
      w.root.position.set(w.x, w.y, w.z); w.m.body.rotation.x += w.spin * dt; w.m.body.rotation.z = Math.atan2(w.vy, Math.hypot(w.vx, w.vz) + 1) * 0.8
      fx.burn(w.x, w.y, w.z, 0.9, 0)
      const g = sim.map.surf(w.x, w.z)
      if (w.y > g + 1) return true
      if (sim.map.wet(w.x, w.z)) { fx.splash(w.x, w.z, 2.6); this.scene.remove(w.root); this.bump(w, 1); return false }
      fx.explode(w.x, g, w.z, 2, { snow: this.snow }); this.scenery.scorch(w.x, w.z, 24, 0.95); this.bump(w, 2)
      w.root.position.y = g + 0.6; w.y = g; w.t = 0
      this.wrecks.push(w)
      return false
    })
    this.marks = this.marks.filter((q) => { q.t += dt; q.o.scale.setScalar(16 - q.t * 14); q.o.material.opacity = Math.max(0, 1 - q.t / 0.7); if (q.t > 0.7) { this.scene.remove(q.o); return false } return true })
    this.ruin.frame(dt, this.time); this.forts.frame(dt)
    this.moveCamera(camDt)
    const oc = this.scenery.ocean
    if (oc) { const l = []; for (const v of this.units.values()) if (v.m.root.visible && v.m.ship && (!v.m.sub || v.u.v > 1)) l.push({ x: v.x, z: v.z, h: v.u.h, v: v.m.sub ? v.u.v * 0.35 : Math.max(1.2, v.u.v), len: v.m.sub ? v.m.length * 0.2 : v.m.length, beam: v.m.sub ? 2 : v.m.beam }); l.sort((a, b) => Math.hypot(a.x - this.cur.x, a.z - this.cur.z) - Math.hypot(b.x - this.cur.x, b.z - this.cur.z)); oc.ships(l) }
    this.scenery.frame(this.camera, this.focus, this.time)
    fx.frame(dt); this.tracks.frame(dt)
    oc?.mirror(this.camera, [fx.mesh, this.scenery.trees.group].filter(Boolean), this.w, this.h)
    for (let i = 0; i < sim.zones.length; i += 1) { const z = sim.zones[i]; this.scenery.zoneC.value[i].lerp(z.own === 0 ? SIDE[0] : z.own === 1 ? SIDE[1] : SIDE[2], 0.08) }
    this.scenery.zoneA.value = Math.min(0.85, 0.3 + this.cur.d / 900)
    if (this.composer) this.composer.render(dt)
    else this.renderer.render(this.scene, this.camera)
  }

  mark(x, z, color) { const o = new THREE.Mesh(this.selGeo, this.selMat.clone()); o.material.color.set(color); o.position.set(x, this.sim.map.surf(x, z) + 1.2, z); this.scene.add(o); this.marks.push({ o, t: 0 }) }

  moveCamera(dt) {
    const c = this.cam, k = this.cur, m = this.sim.map
    if (this.follow) { const v = this.units.get(this.follow); if (v) { c.x = v.x; c.z = v.z; this.fy = v.u.air ? v.y : v.m.ship ? 9 : v.y + 3; if (this.chase) c.yaw += wrap(v.u.h + (v.u.air ? 0 : v.u.tur * 0.6) - c.yaw) * Math.min(1, dt * 1.6) } else { this.follow = null; this.chase = false } }
    c.d = Math.max(this.follow ? 20 : 34, Math.min(1500, c.d)); c.pitch = Math.max(0.1, Math.min(1.45, c.pitch))
    c.x = Math.max(-HALF - 60, Math.min(HALF + 60, c.x)); c.z = Math.max(-HALF - 60, Math.min(HALF + 60, c.z))
    if (this.follow) { const v = this.units.get(this.follow); if (v) { c.x = v.x; c.z = v.z } }
    const s = 1 - Math.exp(-dt * (this.follow ? 9 : 8))
    k.x += (c.x - k.x) * (this.follow ? 1 - Math.exp(-dt * 16) : s); k.z += (c.z - k.z) * (this.follow ? 1 - Math.exp(-dt * 16) : s); k.d += (c.d - k.d) * s; k.pitch += (c.pitch - k.pitch) * s; k.yaw += wrap(c.yaw - k.yaw) * s
    const ty = this.follow ? this.fy : m.surf(k.x, k.z) + 2
    k.y += (ty - k.y) * (this.follow ? 1 - Math.exp(-dt * 12) : 1 - Math.exp(-dt * 5))
    const cp = Math.cos(k.pitch)
    const x = k.x - Math.cos(k.yaw) * cp * k.d, z = k.z - Math.sin(k.yaw) * cp * k.d
    let y = k.y + Math.sin(k.pitch) * k.d
    y = Math.max(y, m.surf(x, z) + 3.5)
    this.shake *= Math.exp(-dt * 5)
    const q = this.shake * Math.min(1, k.d / 90) * cfg.shake / 100
    this.camera.position.set(x + (Math.random() - 0.5) * q, y + (Math.random() - 0.5) * q, z + (Math.random() - 0.5) * q)
    this.focus = (this._fo ??= V()).set(k.x, k.y, k.z)
    this.camera.lookAt(this.focus)
    this.camera.near = Math.max(0.6, k.d * 0.02); this.man?.view(this.camera); this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    // 그림자 범위는 보는 거리에 맞춘다
    const R = Math.max(48, Math.min(700, k.d * 0.95)), sh = this.sun.shadow
    if (Math.abs((this.sR ?? 0) - R) > R * 0.12) { this.sR = R; Object.assign(sh.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 2600 }); sh.camera.updateProjectionMatrix() }
    const tx = this.sR * 2 / sh.mapSize.x * 6
    const fwd = Math.min(260, k.d * 0.25)
    const fx = Math.round((k.x + Math.cos(k.yaw) * fwd * (1 - k.pitch / 1.6)) / tx) * tx, fz = Math.round((k.z + Math.sin(k.yaw) * fwd * (1 - k.pitch / 1.6)) / tx) * tx
    this.sun.target.position.set(fx, k.y, fz)
    this.sun.position.set(fx, k.y, fz).addScaledVector(this.sunDir, 1300)
    sh.normalBias = Math.max(0.05, this.sR / sh.mapSize.x * 2.4)
  }
}
