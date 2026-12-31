// 파괴 연출: 무엇이 무엇에 맞았는지에 따라 다르게 부서진다. 장비와 구조물만 다룬다(사람 묘사 없음).
//  - 회전식 자동장전 전차(T-90M·99A식): 포탑 아래 둥글게 놓인 탄약이 타며 해치로 불기둥 → 유폭으로 포탑이 솟는다. https://en.wikipedia.org/wiki/Jack-in-the-box_effect
//  - 포탑 뒤 격실에 탄약을 두는 전차(M1·K2·10식·르클레르·레오파르트2): 압력배출판이 열리며 포탑 뒤로 불기둥, 포탑은 제자리에 남는다.
//  - 로켓·미사일 차량: 추진제 화재와 연쇄 폭발. 항공기: 날개나 꼬리가 떨어져 나가 돌며 추락.
//  - 함정: 미사일이면 불타며 기울어 가라앉고, 어뢰면 용골이 꺾여 두 동강. 잠수함은 기포와 기름띠만 떠오른다.
import * as THREE from 'three'

const CAROUSEL = new Set(['t90m', 't99a']), VENT = new Set(['m1', 'k2', 'type10', 'leclerc', 'leo2'])
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }

export class Ruin {
  constructor(world) { this.w = world; this.jobs = []; this.pieces = []; world.renderer.localClippingEnabled = true }

  frame(dt, t) { this.jobs = this.jobs.filter((j) => { j.t += dt; return !j.run(j.t, dt, t) }) }
  job(run) { this.jobs.push({ t: 0, run }) }
  dispose() { for (const o of this.pieces) this.w.scene.remove(o); this.pieces = []; this.jobs = [] }

  /** 모델을 평면으로 잘라 두 조각으로 만든다. 평면은 모델 기준 x = at. 반환: 각 조각의 덩어리와 매 프레임 자르기 갱신 함수 */
  split(root, at, axis = 'x') {
    const out = []
    for (const side of [1, -1]) {
      const g = side > 0 ? root : root.clone(true), plane = new THREE.Plane(), mats = new Map()
      const n0 = new THREE.Vector3(axis === 'x' ? side : 0, 0, axis === 'z' ? side : 0)
      if (side < 0) this.w.scene.add(g)
      out.push({ g, plane, mats, update() { g.updateMatrixWorld(); const p = new THREE.Vector3(axis === 'x' ? at : 0, 0, axis === 'z' ? at : 0); g.localToWorld(p); plane.setFromNormalAndCoplanarPoint(n0.clone().transformDirection(g.matrixWorld), p) } })
    }
    for (const q of out) q.g.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return
      if (!q.mats.has(o.material)) { const src = o.material, m = src.clone(); m.defines = { ...src.defines }; m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; m.clippingPlanes = [q.plane]; m.clipShadows = true; m.side = THREE.DoubleSide; q.mats.set(src, m) }
      o.material = q.mats.get(o.material)
    })
    this.pieces.push(out[1].g)
    return out
  }

  // ---- 차량 ----
  vehicle(v, w, e, hear) {
    const { fx, scene, snow } = this.w, u = v.u, m = v.m, big = e.kind !== 'gun'
    const top = () => { const p = new THREE.Vector3(); (m.turret ?? m.body).getWorldPosition(p); return p }
    if (m.turret && CAROUSEL.has(u.type) && big && Math.random() < 0.75) {
      // 해치에서 불기둥이 1~3초 솟다가 유폭
      const p = top(), T = 0.9 + Math.random() * 2
      this.job((t) => {
        if (t < T) { fx.jet(p.x, p.y + 1.6, p.z, 0.85 + t * 0.25); return false }
        fx.explode(p.x, p.y + 1, p.z, 2.3, { snow }); fx.sparks(p.x, p.y + 2, p.z, 30, 36); this.w.bump(p, 3); hear?.('kill', p)
        const o = m.turret; scene.attach(o); this.pieces.push(o)
        w.tur = { o, vx: (Math.random() - 0.5) * 11, vy: 21 + Math.random() * 11, vz: (Math.random() - 0.5) * 11, r: (Math.random() - 0.5) * 5 }
        return true
      })
    } else if (m.turret && VENT.has(u.type) && big) {
      // 압력배출판: 포탑 뒤 지붕에서 불기둥이 몇 초 뿜고 잦아든다
      const o = m.turret, T = 5 + Math.random() * 3, p = new THREE.Vector3()
      this.job((t) => { p.set(-2.1, 1.1, (Math.random() - 0.5) * 1.3); o.localToWorld(p); if (t > 0.35) fx.jet(p.x, p.y, p.z, 0.95 * (1 - ease((t - T * 0.6) / (T * 0.4)) * 0.7), [-0.12, 1, 0]); return t > T })
    } else if (['mlrs', 'sam', 'tbm'].includes(u.cls)) {
      // 추진제 화재: 로켓이 사방으로 튀고 잇달아 터진다
      const p = { x: w.x, y: w.y + 3, z: w.z }; let next = 0.4, n = u.cls === 'tbm' ? 3 : 5 + Math.floor(Math.random() * 4)
      const run = []
      this.job((t, dt) => {
        fx.jet(p.x + (Math.random() - 0.5) * 5, p.y, p.z + (Math.random() - 0.5) * 3, u.cls === 'tbm' ? 1.5 : 0.8, [(Math.random() - 0.5) * 0.9, 0.8, (Math.random() - 0.5) * 0.9])
        if (n > 0 && t > next) { n -= 1; next = t + 0.25 + Math.random() * 0.7; const a = Math.random() * 6.28; run.push({ x: p.x, y: p.y, z: p.z, a, e: 0.2 + Math.random() * 0.7, v: 40 + Math.random() * 40, t: 0, L: 0.7 + Math.random() }); fx.explode(p.x + (Math.random() - 0.5) * 8, p.y - 1, p.z + (Math.random() - 0.5) * 8, 0.8 + Math.random() * 0.5, { snow }); hear?.('hit', p) }
        for (const q of run) { if (q.t > q.L) continue; q.t += dt; q.a += (Math.random() - 0.5) * dt * 14; q.x += Math.cos(q.a) * q.v * dt; q.z += Math.sin(q.a) * q.v * dt; q.y += (Math.sin(q.e) * q.v - q.t * 26) * dt; const g = this.w.sim.map.surf(q.x, q.z); fx.trail(q.x, q.y, q.z, 0.9, 2.4); fx.flame(q.x, q.y, q.z, 1.2); if (q.t > q.L || q.y < g) { q.t = 99; fx.explode(q.x, Math.max(g, q.y), q.z, 0.5, { snow }) } }
        return t > 6
      })
    } else if (m.turret && big && Math.random() < 0.3) { const o = m.turret; scene.attach(o); this.pieces.push(o); w.tur = { o, vx: (Math.random() - 0.5) * 9, vy: 11 + Math.random() * 6, vz: (Math.random() - 0.5) * 9, r: (Math.random() - 0.5) * 4 } } else {
      // 연료·탄약이 튀며 탄다
      let next = 1.2
      this.job((t) => { if (t > next) { next = t + 0.5 + Math.random() * 1.6; fx.sparks(w.x, w.y + 3, w.z, 5, 16); fx.flash(w.x, w.y + 3, w.z, 6) } return t > 7 })
    }
  }

  // ---- 항공기: 날개나 꼬리가 떨어져 나간다 ----
  aircraft(v, w, e) {
    if (!this.w.high || e.kind === 'gun') return false
    const u = v.u, m = v.m, { fx } = this.w, box = m.model.box
    const heli = u.heli, wing = !heli && Math.random() < 0.6
    m.body.updateMatrixWorld(true)
    const cut = wing ? (box.max.z * (0.3 + Math.random() * 0.25)) * (Math.random() < 0.5 ? 1 : -1) : mix(box.min.x, box.max.x, heli ? 0.36 : 0.3)
    this.w.scene.attach(m.body); this.w.scene.remove(m.root)
    const [a, b] = this.split(m.body, cut, wing ? 'z' : 'x')
    this.pieces.push(m.body)
    const main = (wing ? cut > 0 : false) ? b : a, small = main === a ? b : a
    const f = [Math.cos(u.h) * u.v, Math.sin(u.h) * u.v]
    const parts = [
      { q: main, p: main.g.position, vx: f[0] * 0.8, vy: 5, vz: f[1] * 0.8, r: [wing ? Math.sign(cut) * (3 + Math.random() * 3) : 0.6, heli ? 4 : 0.2, wing ? -0.25 : -0.9], big: 1 },
      { q: small, p: small.g.position, vx: f[0] * 0.45 + (Math.random() - 0.5) * 14, vy: 9, vz: f[1] * 0.45 + (Math.random() - 0.5) * 14, r: [Math.random() * 7 - 3.5, Math.random() * 5 - 2.5, Math.random() * 6 - 3], big: 0 },
    ]
    this.job((t, dt) => {
      let left = 0
      for (const k of parts) {
        if (k.done) continue
        left += 1
        k.vy -= (k.big ? 17 : 22) * dt; const dr = Math.exp(-(k.big ? 0.1 : 0.7) * dt); k.vx *= dr; k.vz *= dr
        k.p.x += k.vx * dt; k.p.y += k.vy * dt; k.p.z += k.vz * dt
        k.q.g.rotateX(k.r[0] * dt); k.q.g.rotateY(k.r[1] * dt); k.q.g.rotateZ(k.r[2] * dt); k.q.update()
        if (k.big) { fx.burn(k.p.x, k.p.y, k.p.z, 1.1, 0); fx.flame(k.p.x, k.p.y, k.p.z, 3) } else if (Math.random() < 0.6) fx.trail(k.p.x, k.p.y, k.p.z, 0.8, 1.6)
        const map = this.w.sim.map, g = map.surf(k.p.x, k.p.z)
        if (k.p.y < g + 1) {
          k.done = true
          if (map.wet(k.p.x, k.p.z)) { fx.splash(k.p.x, k.p.z, k.big ? 3 : 1.2); this.w.scene.remove(k.q.g) } else { k.p.y = g + 0.7; k.q.update(); if (k.big) { fx.explode(k.p.x, g, k.p.z, 2.3, { snow: this.w.snow }); this.w.scenery.scorch(k.p.x, k.p.z, 26, 0.95); this.w.bump(k.p, 2.2); const at = k.p.clone(), t0 = t; this.job((q) => { if (Math.random() < 0.2) fx.burn(at.x + (Math.random() - 0.5) * 8, g + 1.5, at.z + (Math.random() - 0.5) * 8, 1.3 * (1 - q / 40), 0.7); return q > 34 }) } else fx.impact(k.p.x, g, k.p.z, 1, this.w.snow) }
        }
      }
      return !left
    })
    return true
  }

  // ---- 함정 ----
  ship(v, e, hear) {
    const W = this.w, { fx, scene } = W, u = v.u, m = v.m, L = m.length, h = u.h
    const at = (dx, dz = 0) => [u.x + Math.cos(h) * dx - Math.sin(h) * dz, u.z + Math.sin(h) * dx + Math.cos(h) * dz]
    const root = m.root; root.position.set(u.x, u.y, u.z)
    this.pieces.push(root)
    hear?.('kill', { x: u.x, y: 0, z: u.z }, m.sub ? { land: { kind: 'torp' } } : undefined)
    if (m.sub) {
      // 물속에서 터진 뒤 큰 물마루와 기포, 떠오르는 기름띠
      fx.splash(u.x, u.z, 4.6); W.bump({ x: u.x, y: 0, z: u.z }, 2.4)
      this.job((t, dt) => {
        root.position.y = u.y - t * t * 0.25 - t * 0.9; m.body.rotation.z = -ease(t / 9) * 0.5
        for (let i = 0; i < 2; i += 1) { const [x, z] = at((Math.random() - 0.5) * L * 0.8, (Math.random() - 0.5) * 9); fx.add(x, 0.35, z, { s0: 1, s1: 5 + Math.random() * 4, life: 1.8, c: [0.82, 0.89, 0.91], a: 0.55 * (1 - t / 16), tile: 1, vy: 0.4 }) }
        if (Math.random() < dt * 3) { const [x, z] = at((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 18); fx.add(x, 0.3, z, { s0: 8, s1: 26, life: 14, c: [0.02, 0.022, 0.02], a: 0.35, tile: 1 }) }
        if (t > 15) { scene.remove(root); return true }
        return false
      })
      return
    }
    if (u.cls === 'craft') { fx.explode(u.x, 3, u.z, 1.8, { air: true }); this.job((t) => { root.position.y = u.y - t * 1.1; m.body.rotation.x = ease(t / 3) * 0.9; if (Math.random() < 0.5) fx.burn(u.x, 3, u.z, 1.1, 0.6); if (t > 6) { scene.remove(root); return true } return false }); return }
    const torp = e.kind === 'torp' || (e.kind === 'bomb' && Math.random() < 0.4)
    const list = (Math.random() < 0.5 ? -1 : 1)
    // 탄약고·연료 연쇄 폭발
    const blasts = Array.from({ length: 5 }, (_, i) => [0.1 + i * 0.55 + Math.random() * 0.4, (Math.random() - 0.5) * L * 0.7, 1.4 + Math.random() * 1.5])
    const fires = Array.from({ length: 6 }, () => [(Math.random() - 0.5) * L * 0.72, 5 + Math.random() * 8])
    const oil = (t, dt, T) => { if (Math.random() < dt * 2.5) { const [x, z] = at((Math.random() - 0.5) * L * 0.7, (Math.random() - 0.5) * 30); fx.add(x, 0.3, z, { s0: 10, s1: 34, life: 16, c: [0.02, 0.021, 0.02], a: 0.32, tile: 1 }) } if (Math.random() < dt * 12 * ease(t / T)) { const [x, z] = at((Math.random() - 0.5) * L, (Math.random() - 0.5) * 22); fx.add(x, 0.4, z, { s0: 2, s1: 9, life: 2.4, c: [0.84, 0.9, 0.92], a: 0.5, tile: 1, vy: 0.5 }) } }
    const burn = (t, y, k) => { for (const f of fires) if (Math.random() < 0.3 * k) { const [x, z] = at(f[0]); const h0 = f[1] + y(f[0]); if (h0 > 0.5) fx.burn(x, h0, z, 2.3, 0.8) } }
    if (torp) {
      fx.splash(u.x, u.z, 7); fx.splash(...at(10), 5); W.bump({ x: u.x, y: 2, z: u.z }, 5)
      const cut = (Math.random() - 0.5) * L * 0.16, [a, b] = this.split(m.body, cut)
      scene.attach(a.g); scene.attach(b.g); this.pieces.push(a.g)
      const pa = a.g.position.clone(), qa = a.g.quaternion.clone(), pb = b.g.position.clone().copy(pa), qb = qa.clone(); b.g.quaternion.copy(qa); b.g.position.copy(pa); b.g.scale.copy(a.g.scale)
      const pivot = new THREE.Vector3(cut, 0, 0), tmp = new THREE.Vector3(), rq = new THREE.Quaternion(), ax = new THREE.Vector3(0, 0, 1), T = 26
      const pose = (q, p0, q0, ang, dx, dy, roll) => { rq.setFromAxisAngle(ax, ang).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), roll)); q.g.quaternion.copy(q0).multiply(rq); tmp.copy(pivot).applyQuaternion(q.g.quaternion); const w0 = pivot.clone().applyQuaternion(q0).add(p0); q.g.position.copy(w0).sub(tmp); q.g.position.x += Math.cos(h) * dx; q.g.position.z += Math.sin(h) * dx; q.g.position.y += dy; q.update() }
      this.job((t, dt) => {
        const heave = Math.sin(Math.min(1, t / 0.7) * Math.PI) * 3.4, k = ease(t / 5), s = ease((t - 6) / 18)
        // 가운데가 먼저 내려앉아 V자로 꺾이고, 두 토막이 끝을 들며 가라앉는다
        pose(a, pa, qa, 0.16 * k + 0.95 * s, 3 * k + 6 * s, heave - 5 * k - (L * 0.5) * s * s - 14 * s, 0.1 * list * k)
        pose(b, pb, qb, -0.13 * k - 0.8 * s, -3 * k - 6 * s, heave - 5 * k - (L * 0.5) * s * s - 14 * s, -0.14 * list * k)
        for (const q of blasts) if (q[0] && t > q[0]) { const [x, z] = at(q[1] * 0.4); fx.explode(x, 5, z, q[2], { air: true }); q[0] = 0 }
        burn(t, () => -5 * k - 22 * s, 1 - s); oil(t, dt, 10)
        if (t < 9 && Math.random() < 0.4) { const [x, z] = at(cut + (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 20); fx.add(x, 0.8, z, { vy: 2 + Math.random() * 3, s0: 3, s1: 12, life: 2.4, c: [0.85, 0.9, 0.93], a: 0.5, tile: 1 }) }
        if (t > T) { scene.remove(a.g, b.g, root); return true }
        return false
      })
      return
    }
    const T = 42, bow = Math.random() < 0.5 ? 1 : -1
    this.job((t, dt) => {
      const k = ease(t / 14), s = ease((t - 12) / 28)
      m.body.rotation.x = list * (0.34 * k + 0.75 * s); m.body.rotation.z = bow * (0.03 * k + 0.3 * s)
      root.position.y = -4 * k - (m.model.box.max.y * 0.7 + L * 0.13) * s
      for (const q of blasts) if (q[0] && t > q[0] * 1.8) { const [x, z] = at(q[1]); fx.explode(x, 8, z, q[2], { air: true }); fx.sparks(x, 9, z, 14, 26); W.bump({ x, y: 6, z }, 1.4); hear?.('boom', { x, y: 5, z }); q[0] = 0 }
      burn(t, () => root.position.y, 1 - s * 0.8); oil(t, dt, 20)
      if (t > T) { scene.remove(root); return true }
      return false
    })
  }
}
