// 대잠전 연출: 폭뢰 투하(함미 투하 → 가라앉음 → 수중 폭발 물기둥 연쇄)와
// 대잠헬기 출격(모함에서 이륙 → 표적 상공 정지 비행 → 디핑 소나 음파 → 경어뢰 투하 → 귀환).
// 장르 수준의 게임 연출이며 실제 운용 절차를 재현하려는 것이 아니다.
import * as THREE from 'three'
import { helo } from './shipKit.js'
import { plume, shockRing } from './wreck.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

let canGeo = null
let canMat = null
function canister() {
  canGeo ||= new THREE.CylinderGeometry(0.32, 0.32, 0.8, 10).rotateZ(Math.PI / 2)
  canMat ||= new THREE.MeshStandardMaterial({ color: '#2d3236', roughness: 0.6, metalness: 0.4 })
  const m = new THREE.Mesh(canGeo, canMat)
  m.castShadow = true
  return m
}

/** 한 물체를 포물선으로 날려 물에 떨어뜨린다. 떨어지면 작은 물보라. */
function lob(w, obj, from, to, height, dur) {
  w.fxGroup.add(obj)
  return new Promise((resolve) => {
    let t = 0
    w.effects.push({
      update: (dt) => {
        t = Math.min(1, t + dt / dur)
        obj.position.lerpVectors(from, to, t)
        obj.position.y = from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * height
        obj.rotation.z += dt * 6
        if (t >= 1) {
          const s = w.particles(30, '#eef8ff', 1.4, 0.6, false, -16)
          s.emitColumn(to.clone().setY(0.2), 10, 6)
          resolve()
          return true
        }
        return false
      },
    })
  })
}

/** 물에 들어간 물체가 천천히 가라앉으며 사라진다. */
function sinkAway(w, obj, depth = 4, dur = 0.9) {
  const y0 = obj.position.y
  let t = 0
  w.effects.push({
    update: (dt) => {
      t = Math.min(1, t + dt / dur)
      obj.position.y = y0 - depth * t
      if (t >= 1) {
        w.fxGroup.remove(obj)
        return true
      }
      return false
    },
  })
}

/**
 * 폭뢰: 공격함 함미에서 4발을 표적 둘레로 투하 → 가라앉은 뒤 차례로 수중 폭발.
 * 마지막 폭발 뒤에 끝난다(피해·격침 연출은 부르는 쪽에서).
 */
export async function depthCharges(w, fromId, targetId) {
  const a = w.units.get(fromId)
  const center = w.worldPos(targetId, 0)
  if (!a) return
  const stern = a.holder.localToWorld(new THREE.Vector3(-(a.holder.userData.model.userData.length ?? 120) * a.holder.userData.model.scale.x * 0.45, 1.4, 0))
  const pattern = [[0, 0], [2.6, 1.2], [-2.4, 1.6], [0.6, -2.6]]
  const drops = pattern.map(([dx, dz], i) => (async () => {
    await wait(i * 220)
    const to = center.clone().add(new THREE.Vector3(dx, 0.2, dz))
    const c = canister()
    c.position.copy(stern)
    await lob(w, c, stern.clone(), to, 3.5, 0.55)
    sinkAway(w, c)
    // 설정 수심까지 가라앉는 시간
    await wait(650 + i * 160)
    plume(w, to, 15 + Math.random() * 6, 4.5)
    shockRing(w, to, 9, '#e6f7ff', 0.8)
    w.flash(to.clone().setY(0.6), '#dff6ff', 7)
    w.shake(0.7)
  })())
  await Promise.all(drops)
}

/** 대잠헬기 출격: ev.strike가 있으면 경어뢰를 떨어뜨린다. 탐지만이면 둘레를 한 바퀴 돌고 온다. */
export async function heloSortie(w, ev, range = 4, hexSize = 8) {
  const ship = w.units.get(ev.id)
  if (!ship) return
  const copter = helo('#5b646b')
  const rotor = copter.getObjectByName('rotor')
  const scale = 0.22
  copter.scale.setScalar(scale)
  copter.traverse((n) => { if (n.isMesh) n.castShadow = true })
  w.fxGroup.add(copter)
  const deck = ship.holder.localToWorld(new THREE.Vector3(-(ship.holder.userData.model.userData.length ?? 120) * ship.holder.userData.model.scale.x * 0.36, 1.6, 0))
  const aim = ev.strike ? w.worldPos(ev.strike.target, 0) : ship.holder.position.clone().add(new THREE.Vector3(hexSize * 2, 0, -hexSize))
  const hover = aim.clone().add(new THREE.Vector3(-3, 7, 2))
  const cruise = 12
  const face = (from, to) => {
    const d = to.clone().sub(from)
    if (d.lengthSq() > 0.01) copter.rotation.y = Math.atan2(-d.z, d.x) + Math.PI
  }
  const fly = (from, to, dur, arc = 0) => new Promise((resolve) => {
    let t = 0
    face(from, to)
    w.effects.push({
      update: (dt) => {
        t = Math.min(1, t + dt / dur)
        const k = ease(t)
        copter.position.lerpVectors(from, to, k)
        copter.position.y += Math.sin(t * Math.PI) * arc
        copter.rotation.z = Math.sin(t * Math.PI) * 0.18 // 앞으로 숙이고 날기
        rotor.rotation.y += dt * 40
        if (t >= 1) {
          copter.rotation.z = 0
          resolve()
          return true
        }
        return false
      },
    })
  })
  // 이륙
  copter.position.copy(deck)
  const up = deck.clone().setY(cruise * 0.6)
  await fly(deck, up, 0.6)
  await fly(up, hover.clone().setY(cruise), 0.9 + up.distanceTo(hover) / 90, 2)
  await fly(hover.clone().setY(cruise), hover, 0.5)
  // 디핑 소나: 줄 내리고 음파 고리 3번
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), new THREE.MeshBasicMaterial({ color: '#d7dde2' }))
  cable.position.copy(hover).setY(hover.y / 2)
  cable.scale.y = hover.y
  w.fxGroup.add(cable)
  let spin = true
  w.effects.push({
    update: (dt) => {
      rotor.rotation.y += dt * 40
      copter.position.y = hover.y + Math.sin(performance.now() / 300) * 0.15
      return !spin
    },
  })
  for (let i = 0; i < 3; i += 1) {
    shockRing(w, hover.clone().setY(0.3), range * hexSize * 0.42, '#6fe3ff', 1.1)
    await wait(320)
  }
  w.fxGroup.remove(cable)
  cable.geometry.dispose()
  cable.material.dispose()
  if (ev.strike) {
    // 경어뢰 투하: 낙하 → 입수 → 잠시 뒤 수중 폭발
    const torp = canister()
    torp.scale.set(1.6, 0.6, 0.6)
    const drop = aim.clone().add(new THREE.Vector3(0.5, 0.2, 0))
    w.floatText(hover.clone(), '경어뢰 투하', 'info')
    await lob(w, torp, copter.position.clone(), drop, 0.4, 0.6)
    sinkAway(w, torp, 3, 0.6)
    await wait(700)
    plume(w, drop, ev.strike.killed ? 22 : 16, 5)
    shockRing(w, drop, 12, '#eaf8ff', 0.9)
    w.flash(drop.clone().setY(1), '#e8fbff', 9)
    w.shake(1)
  }
  spin = false
  // 귀환
  await fly(hover, deck.clone().setY(cruise), 1 + hover.distanceTo(deck) / 90, 2)
  await fly(deck.clone().setY(cruise), deck, 0.7)
  w.fxGroup.remove(copter)
}
