// 파괴 연출: 피격 화염·파편·충격파, 손상 함정의 연기와 불, 대함미사일 격침(기울며 침몰),
// 어뢰 격침(용골 아래 폭발로 선체가 반으로 갈라져 V자로 가라앉음), 잠수함 격침(기포 분출).
// 모두 게임용 연출이며 실제 피해 양상을 재현하려는 것이 아니다.
import * as THREE from 'three'
import { softDot } from '../submarine/textures.js'

let dot = null
const dotTex = () => (dot ||= softDot(64))
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

let debrisGeo = null
let debrisMats = null
function debrisAssets() {
  if (!debrisGeo) {
    debrisGeo = new THREE.BoxGeometry(1, 1, 1)
    debrisMats = [
      new THREE.MeshStandardMaterial({ color: '#4a4e53', roughness: 0.7, metalness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: '#23201e', roughness: 0.9, emissive: '#c2400e', emissiveIntensity: 0.45 }),
      new THREE.MeshStandardMaterial({ color: '#8e949a', roughness: 0.5, metalness: 0.5 }),
    ]
  }
  return { geo: debrisGeo, mats: debrisMats }
}

/**
 * 월드 크기 빌보드 연기·불꽃(점 입자보다 가까이서 훨씬 풍성하게 보인다).
 * emit(at, n, spread, size): size는 월드 단위 지름.
 */
export function puffs(w, color, { life = 2.5, additive = false, grow = 2.2, rise = 3, max = 90, opacity = 0.8, wind = 0.8 } = {}) {
  const pool = []
  const base = new THREE.Color(color)
  let idle = 0
  const sys = {
    alive: true,
    emit(at, n = 1, spread = 1, size = 4) {
      idle = 0
      for (let i = 0; i < n; i += 1) {
        let p = pool.find((q) => !q.on)
        if (!p) {
          if (pool.length >= max) break
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: base, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }))
          sp.renderOrder = additive ? 9 : 8
          w.fxGroup.add(sp)
          p = { sp, v: new THREE.Vector3() }
          pool.push(p)
        }
        p.on = true
        p.age = 0
        p.size = size * (0.7 + Math.random() * 0.6)
        p.sp.visible = true
        p.sp.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.2) * spread * 0.5, (Math.random() - 0.5) * spread))
        p.v.set((Math.random() - 0.5) * spread * 0.8 + wind, rise * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * spread * 0.8)
        p.sp.material.rotation = Math.random() * Math.PI * 2
      }
    },
  }
  w.effects.push({
    update: (dt) => {
      idle += dt
      for (const p of pool) {
        if (!p.on) continue
        p.age += dt / life
        if (p.age >= 1) {
          p.on = false
          p.sp.visible = false
          continue
        }
        p.sp.position.addScaledVector(p.v, dt)
        p.v.multiplyScalar(1 - dt * 0.5)
        const s = p.size * (0.5 + p.age * grow)
        p.sp.scale.set(s, s, 1)
        const fade = additive ? (1 - p.age) ** 1.5 : Math.min(1, p.age * 6) * (1 - p.age)
        p.sp.material.opacity = opacity * fade
        if (additive) p.sp.material.color.copy(base).lerp(new THREE.Color('#ff3a10'), p.age)
      }
      if (idle > life + 1 && pool.every((p) => !p.on)) {
        sys.alive = false
        for (const p of pool) {
          w.fxGroup.remove(p.sp)
          p.sp.material.dispose()
        }
        return true
      }
      return false
    },
  })
  return sys
}

/** 물기둥: 세로로 길쭉한 흰 물보라가 솟았다 무너진다. */
export function plume(w, at, height = 30, width = 7) {
  const col = w.particles(140, '#f4fbff', 4.4, 1.8, false, -20)
  col.emitColumn(at.clone().setY(0.4), 110, height)
  const spray = puffs(w, '#f2f8fb', { life: 1.8, grow: 1.4, rise: 0, max: 24, opacity: 0.6, wind: 0 })
  const parts = []
  for (let i = 0; i < 7; i += 1) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: '#f6fbfd', transparent: true, depthWrite: false }))
    sp.renderOrder = 8
    sp.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * width * 0.5, 0, (Math.random() - 0.5) * width * 0.5))
    w.fxGroup.add(sp)
    parts.push({ sp, h: height * (0.55 + Math.random() * 0.5), wd: width * (0.35 + Math.random() * 0.35) })
  }
  let t = 0
  let fell = false
  w.effects.push({
    update: (dt) => {
      t += dt
      const up = ease(Math.min(1, t / 0.7))
      const down = ease((t - 0.9) / 1.6)
      for (const p of parts) {
        const h = p.h * up * (1 - down * 0.6)
        p.sp.scale.set(p.wd * (1 + down * 1.2), Math.max(0.1, h), 1)
        p.sp.position.y = h * 0.5
        p.sp.material.opacity = 0.7 * (1 - down)
      }
      if (!fell && t > 1.1) {
        fell = true
        spray.emit(at.clone().setY(1.2), 12, width * 1.8, width * 0.7)
      }
      if (t > 2.6) {
        for (const p of parts) {
          w.fxGroup.remove(p.sp)
          p.sp.material.dispose()
        }
        return true
      }
      return false
    },
  })
}

/** 날아가는 파편: 포물선으로 떨어져 물에 닿으면 작은 물보라를 남긴다. */
export function debris(w, at, n = 10, power = 12) {
  const { geo, mats } = debrisAssets()
  const splash = w.particles(40, '#eef8ff', 1.6, 0.7, false, -16)
  const pieces = []
  for (let i = 0; i < n; i += 1) {
    const m = new THREE.Mesh(geo, mats[i % mats.length])
    m.scale.set(0.18 + Math.random() * 0.55, 0.08 + Math.random() * 0.22, 0.15 + Math.random() * 0.45)
    m.position.copy(at)
    m.castShadow = true
    const a = Math.random() * Math.PI * 2
    const sp = power * (0.35 + Math.random() * 0.65)
    pieces.push({ m, v: new THREE.Vector3(Math.cos(a) * sp * 0.6, power * (0.6 + Math.random() * 0.8), Math.sin(a) * sp * 0.6), spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9) })
    w.fxGroup.add(m)
  }
  let t = 0
  w.effects.push({
    update: (dt) => {
      t += dt
      let alive = 0
      for (const p of pieces) {
        if (!p.m.parent) continue
        p.v.y -= 30 * dt
        p.m.position.addScaledVector(p.v, dt)
        p.m.rotation.x += p.spin.x * dt
        p.m.rotation.y += p.spin.y * dt
        p.m.rotation.z += p.spin.z * dt
        if (p.m.position.y < 0 || t > 4) {
          if (t <= 4) splash.emitColumn(p.m.position.clone().setY(0.2), 5, 6)
          w.fxGroup.remove(p.m)
          continue
        }
        alive += 1
      }
      return alive === 0
    },
  })
}

/** 수면 위로 퍼지는 충격파 고리. */
export function shockRing(w, at, radius = 14, color = '#fff4dc', life = 0.8) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }))
  ring.position.copy(at).setY(0.35)
  ring.renderOrder = 7
  w.fxGroup.add(ring)
  let t = 0
  w.effects.push({
    update: (dt) => {
      t = Math.min(1, t + dt / life)
      const s = 1 + ease(t) * radius
      ring.scale.set(s, 1, s)
      ring.material.opacity = 0.5 * (1 - t) ** 2
      if (t >= 1) {
        w.fxGroup.remove(ring)
        ring.geometry.dispose()
        ring.material.dispose()
        return true
      }
      return false
    },
  })
}

/** 화구: 하얀 섬광 → 주황 불꽃 → 검은 연기. */
export function fireball(w, at, scale = 1) {
  w.flash(at, '#fff4d6', 9 * scale)
  w.flash(at, '#ff8a2a', 16 * scale)
  const flame = puffs(w, '#ffc46a', { life: 0.8, additive: true, grow: 1.8, rise: 4, max: 24, opacity: 1, wind: 0 })
  flame.emit(at, Math.round(10 * scale), 2.6 * scale, 3 * scale)
  const embers = w.particles(50, '#ffb347', 0.9, 1.2, false, -14, true)
  embers.emit(at, Math.round(36 * scale), 9 * scale)
  const smoke = puffs(w, '#2b2d31', { life: 3, grow: 2, rise: 4, max: 24, opacity: 0.55, wind: 2 })
  setTimeout(() => smoke.emit(at.clone().add(new THREE.Vector3(0, 1.5, 0)), Math.round(8 * scale), 2.4 * scale, 3 * scale), 140)
}

/** 수면 위 기름띠: 천천히 퍼졌다가 사라진다. */
export function oilSlick(w, at, size = 16) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dotTex(), color: '#0b1014', transparent: true, opacity: 0, depthWrite: false }))
  mesh.position.copy(at).setY(0.16)
  mesh.rotation.y = Math.random() * Math.PI
  mesh.renderOrder = 5
  w.fxGroup.add(mesh)
  let t = 0
  w.effects.push({
    update: (dt) => {
      t += dt
      const grow = ease(Math.min(1, t / 6))
      mesh.scale.set(size * (0.3 + grow), 1, size * 0.7 * (0.3 + grow))
      mesh.material.opacity = 0.55 * Math.min(1, t / 1.2) * (t > 14 ? Math.max(0, 1 - (t - 14) / 4) : 1)
      if (t > 18) {
        w.fxGroup.remove(mesh)
        mesh.geometry.dispose()
        mesh.material.dispose()
        return true
      }
      return false
    },
  })
}

/** 선체 길이(배 좌표계)와 중심. 들보 방향은 x. */
function hullBox(holder, model) {
  const saved = holder.matrixWorld.clone()
  holder.matrixWorld.identity()
  const box = new THREE.Box3().setFromObject(model)
  holder.matrixWorld.copy(saved)
  model.updateMatrixWorld(true)
  return box
}

/** 피격 지점 근처 선체를 살짝 들썩이게(어뢰·미사일 충격). */
export function jolt(w, entry, amount = 1) {
  const model = entry.holder.userData.model
  const baseY = entry.holder.userData.baseY
  let t = 0
  w.effects.push({
    update: (dt) => {
      t += dt / 0.9
      if (!entry.unit?.disabled) model.position.y = baseY + Math.sin(t * Math.PI * 3) * (1 - t) * 0.9 * amount
      if (t >= 1) {
        if (!entry.unit?.disabled) model.position.y = baseY
        return true
      }
      return false
    },
  })
}

/** 손상된 함정: 체력 2/3 아래면 연기, 1/3 아래면 불길까지. 매 프레임 부른다. */
export function damageFx(w, entry, dt, length = 12) {
  const u = entry.unit
  if (!u || u.disabled || u.static || u.kind === 'sub' || !entry.holder.visible || !u.stats?.hp) return
  const pct = u.hp / u.stats.hp
  if (pct >= 0.67) return
  const d = (entry.dmg ||= { spot: new THREE.Vector3((Math.random() - 0.35) * length * 0.45, 2.4, (Math.random() - 0.5) * 0.8), acc: 0, flick: 0 })
  d.acc += dt
  if (d.acc < (pct < 0.34 ? 0.07 : 0.12)) return
  d.acc = 0
  if (!d.smoke?.alive) d.smoke = puffs(w, pct < 0.34 ? '#27292c' : '#5a5f66', { life: 3, grow: 2.4, rise: 3.2, max: 40, opacity: 0.6, wind: 1.6 })
  const p = entry.holder.localToWorld(d.spot.clone())
  d.smoke.emit(p, 1, 0.6, pct < 0.34 ? 2.4 : 1.8)
  if (pct < 0.34) {
    if (!d.fire?.alive) d.fire = puffs(w, '#ffb04a', { life: 0.55, additive: true, grow: 1.2, rise: 2.5, max: 20, opacity: 0.95, wind: 0.4 })
    d.fire.emit(p.clone().setY(p.y - 0.5), 1, 0.5, 2.2)
    d.flick += 1
    if (d.flick % 9 === 0) w.flash(p, '#ff9440', 3.5)
  }
}

/** 대함미사일·탄도탄 격침: 연쇄 폭발 뒤 옆으로 기울고 함수부터 가라앉는다. */
export function sinkBurning(w, entry, length = 12) {
  const { holder } = entry
  const model = holder.userData.model
  const baseY = holder.userData.baseY
  const side = Math.random() < 0.5 ? -1 : 1
  holder.userData.ring.visible = false
  const smoke = puffs(w, '#25272a', { life: 4, grow: 2.2, rise: 5, max: 80, opacity: 0.5, wind: 3 })
  const fire = puffs(w, '#ffa040', { life: 0.5, additive: true, grow: 1.1, rise: 2.5, max: 40, opacity: 0.85, wind: 0.4 })
  const blasts = [0.25, 0.75, 1.3, 2.1].map((at) => ({ at, x: (Math.random() - 0.5) * length * 0.7, done: false }))
  let t = 0
  let acc = 0
  let slick = false
  w.effects.push({
    update: (dt) => {
      t += dt
      acc += dt
      for (const b of blasts) {
        if (!b.done && t >= b.at) {
          b.done = true
          const p = holder.localToWorld(new THREE.Vector3(b.x, 2.5, 0))
          fireball(w, p, 0.7 + Math.random() * 0.4)
          debris(w, p, 5, 10)
          w.shake(0.7)
        }
      }
      const roll = ease(t / 3)
      const k = ease((t - 1.8) / 5)
      entry.sink = Math.min(0.99, t / 7)
      model.rotation.x = side * (0.06 + roll * 0.38 + k * 0.3)
      model.rotation.z = -k * 0.22
      model.position.y = baseY - roll * 0.5 - k * 6
      if (acc > 0.08 && t < 5.8) {
        acc = 0
        const top = holder.localToWorld(new THREE.Vector3((Math.random() - 0.4) * length * 0.4, 2.5 - k * 4, 0))
        top.y = Math.max(top.y, 0.6)
        smoke.emit(top.clone().setY(top.y + 1.5), 1, 1, 2.2)
        if (t < 4.5) fire.emit(top, 2, 1.6, 1.7)
      }
      if (!slick && t > 1.4) {
        slick = true
        oilSlick(w, holder.position, length * 1.3)
      }
      if (t > 7.2) {
        entry.sink = 1
        holder.visible = false
        holder.userData.ring.visible = true
        return true
      }
      return false
    },
  })
}

/**
 * 어뢰 격침: 용골 아래 폭발 → 버블이 선체를 들어 올렸다가(호깅) 꺼지며(새깅) 등뼈가 부러진다.
 * 모델을 둘로 복제해 각자 절단면 반대쪽을 잘라내고(로컬 클리핑), 함수·함미가 V자로 들려 가라앉는다.
 */
export function breakApart(w, entry, length = 12) {
  const { holder } = entry
  const model = holder.userData.model
  w.renderer.localClippingEnabled = true
  model.rotation.set(0, 0, 0)
  const box = hullBox(holder, model)
  const center = box.getCenter(new THREE.Vector3())
  const span = box.max.x - box.min.x || length
  const cutX = center.x - span * (0.02 + Math.random() * 0.08)
  const halves = []
  for (const s of [1, -1]) {
    const pivot = new THREE.Group()
    pivot.position.set(cutX, 0, 0)
    holder.add(pivot)
    const half = model.clone(true)
    half.visible = true
    half.position.set(model.position.x - cutX, model.position.y, model.position.z)
    half.rotation.set(0, 0, 0)
    pivot.add(half)
    const localPlane = new THREE.Plane(new THREE.Vector3(s, 0, 0), -0.04)
    const worldPlane = new THREE.Plane()
    const mats = new Map()
    half.traverse((n) => {
      if (!n.isMesh || !n.material) return
      const swap = (m) => {
        if (!mats.has(m)) {
          const c = m.clone()
          c.clippingPlanes = [worldPlane]
          c.clipShadows = true
          c.side = THREE.DoubleSide
          mats.set(m, c)
        }
        return mats.get(m)
      }
      n.material = Array.isArray(n.material) ? n.material.map(swap) : swap(n.material)
    })
    halves.push({ s, pivot, localPlane, worldPlane, mats, drop: s > 0 ? 1 : 1.1, tilt: (s > 0 ? 0.78 : 0.62) * (0.85 + Math.random() * 0.3) })
  }
  model.visible = false
  holder.userData.ring.visible = false
  const updatePlanes = () => {
    for (const h of halves) {
      h.pivot.updateMatrixWorld(true)
      h.worldPlane.copy(h.localPlane).applyMatrix4(h.pivot.matrixWorld)
    }
  }
  updatePlanes()

  // 용골 아래 폭발: 거대한 물기둥과 충격파
  const at = holder.localToWorld(new THREE.Vector3(cutX, 0.4, 0))
  plume(w, at, 28, 7)
  w.flash(at.clone().setY(2), '#e8fbff', 22)
  w.shake(2.4)

  const fire = puffs(w, '#ffa040', { life: 0.5, additive: true, grow: 1.1, rise: 2.5, max: 40, opacity: 0.8, wind: 0.3 })
  const smoke = puffs(w, '#2a2c30', { life: 4, grow: 2.2, rise: 5, max: 90, opacity: 0.5, wind: 3 })
  const foam = puffs(w, '#e6f3f8', { life: 2.2, grow: 1.8, rise: 0, max: 60, opacity: 0.4, wind: 0 })
  let t = 0
  let acc = 0
  let cracked = false
  let slick = false
  w.effects.push({
    update: (dt) => {
      t += dt
      acc += dt
      entry.sink = Math.min(0.99, t / 9)
      // 0~0.45초: 버블이 선체 가운데를 들어 올림(양 끝이 처짐)
      const lift = t < 0.45 ? Math.sin((t / 0.45) * Math.PI) : 0
      const k = ease((t - 0.45) / 4.2)
      const sinkK = ease((t - 2.6) / 6.6)
      for (const h of halves) {
        h.pivot.rotation.z = h.s * (-0.07 * lift + h.tilt * k)
        h.pivot.rotation.x = h.s * 0.1 * k
        h.pivot.position.x = cutX + h.s * k * span * 0.07
        h.pivot.position.y = lift * 1.6 - k * 1.2 - sinkK * 12 * h.drop
      }
      updatePlanes()
      if (!cracked && t > 0.45) {
        cracked = true
        const p = holder.localToWorld(new THREE.Vector3(cutX, 2, 0))
        fireball(w, p, 1.2)
        debris(w, p, 14, 14)
        w.shake(1.4)
      }
      if (acc > 0.07 && t > 0.45 && t < 7.5) {
        acc = 0
        const p = holder.localToWorld(new THREE.Vector3(cutX, 1.2 - sinkK * 6, 0))
        p.y = Math.max(p.y, 0.5)
        smoke.emit(p.clone().setY(p.y + 1.5), 1, 1, 2)
        if (t < 5.5 && Math.random() < 0.6) fire.emit(p, 1, 1.2, 1.2)
        foam.emit(p.clone().setY(0.3), 1, span * 0.4, 2)
      }
      if (!slick && t > 1.6) {
        slick = true
        oilSlick(w, at, length * 1.5)
      }
      if (t > 9) {
        entry.sink = 1
        holder.visible = false
        for (const h of halves) {
          holder.remove(h.pivot)
          for (const m of h.mats.values()) m.dispose()
        }
        model.visible = true
        holder.userData.ring.visible = true
        return true
      }
      return false
    },
  })
}

/** 잠수함 격침: 수중 폭발 기포가 솟고 함수부터 깊이 가라앉는다. */
export function sinkSub(w, entry) {
  const { holder } = entry
  const model = holder.userData.model
  const baseY = holder.userData.baseY
  const at = holder.position.clone().setY(0.4)
  plume(w, at, 26, 7)
  shockRing(w, at, 16, '#e8fbff', 1)
  w.flash(at.clone().setY(1), '#dff6ff', 14)
  w.shake(1.6)
  const bubbles = w.particles(80, '#d8f4ff', 1.4, 1.2, true)
  holder.userData.ring.visible = false
  let t = 0
  let acc = 0
  let slick = false
  w.effects.push({
    update: (dt) => {
      t += dt
      acc += dt
      const k = ease(t / 4.2)
      entry.sink = Math.min(0.99, t / 4.4)
      model.rotation.z = -k * 0.45
      model.position.y = baseY - k * 12
      if (acc > 0.08 && t < 3.6) {
        acc = 0
        bubbles.emit(holder.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0.2, (Math.random() - 0.5) * 2)), 3, 1.2)
      }
      if (!slick && t > 1.2) {
        slick = true
        oilSlick(w, at, 12)
      }
      if (t > 4.6) {
        entry.sink = 1
        holder.visible = false
        holder.userData.ring.visible = true
        return true
      }
      return false
    },
  })
}
