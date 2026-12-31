// 조선소 크레인 절차적 모델(일반 구조만, 특정 조선소·제조사 디자인을 본뜨지 않음).
//  - 골리앗(갠트리) 크레인: 도크와 블록 적치장을 가로지르는 박스 거더, 한쪽은 고정 다리(rigid leg)·반대쪽은
//    힌지로 조금 움직이는 유연 다리(flexible leg). 거더 위를 달리는 상부 트롤리와 거더 아래를 달리는 하부 트롤리가
//    각각 훅을 내려 두 훅의 높이 차로 블록을 공중에서 뒤집는다(공중 반전, turn-over).
//  - 수평 인입식 지브 크레인(level-luffing): 레일 위 문형 받침 + 선회대 + 붐. 도크 옆·안벽 의장용.
//  - 크롤러 크레인: 적치장(PE장)에서 블록 안에 의장 유닛을 넣는 이동식 크레인.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { hazardTexture, labelTexture } from './textures.js'

const M = {}
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts)
  if (!M[key]) M[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...opts })
  return M[key]
}

function box(w, h, d, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.translate(x, y, z)
  return g
}

/** 두 점을 잇는 원기둥(부재·와이어). */
function strut(a, b, r, seg = 6) {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1)
  g.translate(0, len / 2, 0)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  g.applyQuaternion(q)
  g.translate(a.x, a.y, a.z)
  return g
}

function mesh(geo, material, cast = true) {
  const m = new THREE.Mesh(geo, material)
  m.castShadow = cast
  m.receiveShadow = true
  return m
}

/** 격자(래티스) 붐: 네 주현재 + 지그재그 사재. 길이 방향 +x. */
function latticeBoom(len, w, h, r = 0.18, bay = 3) {
  const parts = []
  const c = [
    [0, -h / 2, -w / 2],
    [0, -h / 2, w / 2],
    [0, h / 2, -w / 2],
    [0, h / 2, w / 2],
  ]
  for (const [, y, z] of c) parts.push(strut(new THREE.Vector3(0, y, z), new THREE.Vector3(len, y * 0.55, z * 0.55), r))
  const n = Math.max(2, Math.round(len / bay))
  for (let i = 0; i < n; i += 1) {
    const x0 = (i / n) * len
    const x1 = ((i + 1) / n) * len
    const s0 = 1 - 0.45 * (i / n)
    const s1 = 1 - 0.45 * ((i + 1) / n)
    const pairs = [
      [c[0], c[1]],
      [c[2], c[3]],
      [c[0], c[2]],
      [c[1], c[3]],
    ]
    for (const [p, q] of pairs) {
      const a = new THREE.Vector3(x0, p[1] * s0, p[2] * s0)
      const b = new THREE.Vector3(x1, q[1] * s1, q[2] * s1)
      parts.push(strut(i % 2 ? a : new THREE.Vector3(x0, q[1] * s0, q[2] * s0), i % 2 ? b : new THREE.Vector3(x1, p[1] * s1, p[2] * s1), r * 0.55, 4))
    }
  }
  return mergeGeometries(parts.map((p) => p.toNonIndexed()))
}

/** 다발 와이어(훅 블록과 트롤리 사이의 여러 가닥 = 도르래 배수). */
class RopeFall {
  constructor(parent, offsets, color = '#2b2b2b', r = 0.05) {
    this.ropes = offsets.map(([dx, dz]) => {
      const g = new THREE.CylinderGeometry(r, r, 1, 4, 1)
      g.translate(0, -0.5, 0)
      const m = mesh(g, mat(color, { metalness: 0.6, roughness: 0.4 }), false)
      m.userData.off = [dx, dz]
      parent.add(m)
      return m
    })
  }

  set(top, length) {
    for (const r of this.ropes) {
      r.position.set(top.x + r.userData.off[0], top.y, top.z + r.userData.off[1])
      r.scale.y = Math.max(0.01, length)
    }
  }
}

/** 훅 블록(도르래 상자 + 갈고리). 원점이 갈고리 끝. */
function hookBlock(scale = 1) {
  const g = new THREE.Group()
  const yellow = mat('#f0b81c', { roughness: 0.5 })
  g.add(mesh(box(2.2 * scale, 2.6 * scale, 1.2 * scale, 0, 2.9 * scale, 0), yellow))
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(1.0 * scale, 1.0 * scale, 0.25 * scale, 18).rotateZ(Math.PI / 2).translate(s * 0.4 * scale, 3.6 * scale, 0), mat('#3a3a3a')))
  const hook = new THREE.TorusGeometry(0.55 * scale, 0.2 * scale, 8, 18, Math.PI * 1.4)
  hook.rotateZ(-Math.PI * 0.2)
  hook.translate(0, 0.9 * scale, 0)
  g.add(mesh(hook, mat('#2d2d2d')))
  g.add(mesh(box(0.35 * scale, 1.0 * scale, 0.35 * scale, 0, 1.6 * scale, 0), mat('#2d2d2d')))
  return g
}

export class Goliath {
  /**
   * @param {object} o span: 레일 간격(z), height: 거더 하단 높이, railZ: [고정 다리 z, 유연 다리 z], groundY
   */
  constructor({ span = 120, height = 84, zRigid = -36, zFlex = 84, groundY = 3, capacity = '1,600t' } = {}) {
    this.group = new THREE.Group()
    this.groundY = groundY
    this.zRigid = zRigid
    this.zFlex = zFlex
    const zMid = (zRigid + zFlex) / 2
    this.height = height
    const gd = 10 // 거더 높이
    this.gd = gd
    const gw = 9 // 거더 폭(x)
    const len = Math.abs(zFlex - zRigid) + 22
    this.travel = new THREE.Group() // x 방향 주행 전체
    this.group.add(this.travel)
    const white = mat('#e9e7e1', { roughness: 0.45, metalness: 0.2 })
    const accent = mat('#2d6f9a', { roughness: 0.45, metalness: 0.2 })
    const steel = mat('#5d6266')
    const gy = groundY + height
    // 박스 거더 + 상부 레일 + 난간 보행로
    this.travel.add(mesh(box(gw, gd, len, 0, gy + gd / 2, zMid), white))
    this.travel.add(mesh(box(gw + 0.2, 1.2, len + 0.2, 0, gy + 0.6, zMid), accent))
    for (const s of [-1, 1]) {
      this.travel.add(mesh(box(0.4, 0.5, len, s * (gw / 2 - 0.6), gy + gd + 0.25, zMid), steel))
      // 거더 옆 보행로와 난간
      this.travel.add(mesh(box(1.4, 0.15, len, s * (gw / 2 + 0.7), gy + gd - 0.2, zMid), steel))
      this.travel.add(mesh(box(0.06, 1.1, len, s * (gw / 2 + 1.35), gy + gd + 0.4, zMid), mat('#f0c419')))
      // 하부 트롤리 주행 레일(거더 아래 플랜지)
      this.travel.add(mesh(box(0.5, 0.4, len - 6, s * 2.2, gy - 0.2, zMid), steel))
    }
    // 거더 측면 리브(보강재) 패턴
    const ribs = []
    for (let z = zRigid - 9; z <= zFlex + 9; z += 4) for (const s of [-1, 1]) ribs.push(box(0.18, gd - 1.4, 0.3, s * (gw / 2 + 0.05), gy + gd / 2 + 0.4, z))
    this.travel.add(mesh(mergeGeometries(ribs), white))
    // 거더 측면 표기(용량)
    for (const s of [-1, 1]) {
      const label = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshStandardMaterial({ map: labelTexture(capacity, { fg: '#1f4f72', w: 512, h: 128, font: 'bold 96px system-ui, sans-serif' }), transparent: true, roughness: 0.6 }))
      label.position.set(s * (gw / 2 + 0.25), gy + gd / 2 + 0.6, zMid)
      label.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2
      this.travel.add(label)
    }
    // 기계실(거더 위, 고정 다리 쪽)
    this.travel.add(mesh(box(gw - 1, 5, 14, 0, gy + gd + 2.5, zRigid + 4), white))
    this.travel.add(mesh(box(gw - 0.8, 0.6, 14.4, 0, gy + gd + 5.2, zRigid + 4), accent))
    // 고정 다리: x 방향으로 벌어진 A형 상자 기둥 두 개 + 상부 연결보 + 엘리베이터 탑
    const hz = mat('#e9e7e1', { map: hazardTexture() })
    const legParts = []
    const footW = 34
    for (const s of [-1, 1]) {
      legParts.push(strut(new THREE.Vector3(s * footW / 2, groundY + 3, zRigid), new THREE.Vector3(s * 3.2, gy, zRigid), 1.7, 4))
    }
    legParts.push(box(footW * 0.7, 3, 4, 0, gy - 18, zRigid))
    this.travel.add(mesh(mergeGeometries(legParts.map((p) => p.toNonIndexed())), white))
    this.travel.add(mesh(box(3, gy - groundY - 8, 3, footW / 2 - 6, groundY + (gy - groundY - 8) / 2 + 3, zRigid - 3.4), mat('#c8ccd0')))
    // 유연 다리: 가는 A형 + 위쪽 힌지 핀
    const flex = []
    for (const s of [-1, 1]) flex.push(strut(new THREE.Vector3(s * footW / 2, groundY + 3, zFlex), new THREE.Vector3(s * 2.2, gy - 1.5, zFlex), 1.05, 8))
    this.travel.add(mesh(mergeGeometries(flex.map((p) => p.toNonIndexed())), white))
    this.travel.add(mesh(new THREE.CylinderGeometry(1.3, 1.3, 6.5, 16).rotateZ(Math.PI / 2).translate(0, gy - 0.8, zFlex), steel))
    // 주행 대차(바퀴 묶음) + 하부 빔
    for (const z of [zRigid, zFlex]) {
      this.travel.add(mesh(box(footW + 8, 3, 3.6, 0, groundY + 1.9, z), z === zRigid ? white : white))
      this.travel.add(mesh(box(footW + 8.2, 1.2, 3.8, 0, groundY + 3.0, z), hz))
      const wheels = []
      for (let x = -footW / 2 - 3; x <= footW / 2 + 3; x += 1.6) wheels.push(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 10).rotateX(Math.PI / 2).translate(x, groundY + 0.45, z).toNonIndexed())
      this.travel.add(mesh(mergeGeometries(wheels), mat('#2c2f31')))
    }
    // 항공 장애등(빨강, 블룸)
    this.lights = []
    for (const z of [zRigid - 10, zFlex + 10, zMid]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.4, 0.3) }))
      l.position.set(0, gy + gd + 0.9, z)
      this.travel.add(l)
      this.lights.push(l)
    }

    // 상부 트롤리(거더 위) — 폭이 거더보다 넓어 와이어가 거더 옆으로 내려간다.
    this.upper = new THREE.Group()
    this.upper.add(mesh(box(gw + 7, 3.2, 10, 0, gy + gd + 1.8, 0), mat('#d8d6cf')))
    this.upper.add(mesh(box(gw + 7.2, 0.6, 10.2, 0, gy + gd + 3.6, 0), accent))
    this.upper.add(mesh(box(4, 2.6, 4, 0, gy + gd + 4.9, 2), mat('#d8d6cf')))
    this.upper.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, gw, 20).rotateZ(Math.PI / 2).translate(0, gy + gd + 1.5, -2.5), steel))
    this.travel.add(this.upper)
    // 하부 트롤리(거더 아래)
    this.lower = new THREE.Group()
    this.lower.add(mesh(box(5.5, 2.4, 7, 0, gy - 1.5, 0), mat('#d8d6cf')))
    this.lower.add(mesh(box(5.7, 0.5, 7.2, 0, gy - 2.6, 0), accent))
    this.travel.add(this.lower)
    this.hookUpper = hookBlock(1.05)
    this.hookLower = hookBlock(0.9)
    this.travel.add(this.hookUpper, this.hookLower)
    this.ropeUpper = new RopeFall(this.travel, [
      [-5.6, -0.4],
      [-5.6, 0.4],
      [-6.2, 0],
      [5.6, -0.4],
      [5.6, 0.4],
      [6.2, 0],
    ])
    this.ropeLower = new RopeFall(this.travel, [
      [-0.5, -0.4],
      [0.5, -0.4],
      [-0.5, 0.4],
      [0.5, 0.4],
    ])
    // 상부 트롤리 훅은 거더 양옆 와이어를 받는 스프레더 빔에 매단다.
    this.spreader = mesh(box(13, 0.9, 1.2), mat('#f0b81c'))
    this.travel.add(this.spreader)

    this.state = { x: 0, zU: zMid, zL: zMid - 10, hU: 40, hL: 34 }
    this.update()
  }

  get gy() {
    return this.groundY + this.height
  }

  /** hU/hL: 훅 끝 높이(월드 y). zU/zL: 트롤리 위치. x: 주행 위치. */
  set(p) {
    Object.assign(this.state, p)
    this.update()
  }

  update() {
    const { x, zU, zL, hU, hL } = this.state
    this.travel.position.x = x
    this.upper.position.z = zU
    this.lower.position.z = zL
    const topU = this.gy + this.gd + 1.2
    const spreaderY = hU + 5.2
    this.spreader.position.set(0, spreaderY, zU)
    this.ropeUpper.set(new THREE.Vector3(0, topU, zU), topU - spreaderY)
    this.hookUpper.position.set(0, hU, zU)
    const topL = this.gy - 2.8
    this.ropeLower.set(new THREE.Vector3(0, topL, zL), topL - (hL + 3.9))
    this.hookLower.position.set(0, hL, zL)
  }

  /** 훅 끝의 월드 좌표. */
  hookWorld(which) {
    const h = which === 'U' ? this.hookUpper : this.hookLower
    return new THREE.Vector3(this.travel.position.x + this.group.position.x, h.position.y, h.position.z + this.group.position.z)
  }

  blink(t) {
    const on = Math.sin(t * 3) > 0.2
    for (const l of this.lights) l.visible = on
  }
}

/** 수평 인입식 지브 크레인. 원점 = 레일 중앙 바닥. 붐은 +x 방향으로 뻗고 선회(slew)·기복(luff) 각을 바꾼다. */
export class JibCrane {
  constructor({ color = '#e2a121', boom = 46, portal = 12, groundY = 3, gauge = 10 } = {}) {
    this.group = new THREE.Group()
    this.groundY = groundY
    this.boomLen = boom
    const paint = mat(color, { roughness: 0.5 })
    const dark = mat('#3c4043')
    // 문형 받침(네 다리) + 대차
    const legs = []
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(strut(new THREE.Vector3(sx * 5, groundY + 1.4, sz * gauge / 2), new THREE.Vector3(sx * 2.4, groundY + portal, sz * 2.4), 0.55, 6))
    legs.push(box(6.5, 1.6, 6.5, 0, groundY + portal + 0.8, 0))
    for (const sz of [-1, 1]) legs.push(box(12, 1.2, 1.4, 0, groundY + 1.4, sz * gauge / 2))
    this.group.add(mesh(mergeGeometries(legs.map((p) => p.toNonIndexed())), paint))
    const wheels = []
    for (const sx of [-5.2, -3.8, 3.8, 5.2]) for (const sz of [-1, 1]) wheels.push(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 10).rotateX(Math.PI / 2).translate(sx, groundY + 0.45, (sz * gauge) / 2).toNonIndexed())
    this.group.add(mesh(mergeGeometries(wheels), dark))
    // 선회대
    this.slew = new THREE.Group()
    this.slew.position.y = groundY + portal + 1.6
    this.group.add(this.slew)
    this.slew.add(mesh(new THREE.CylinderGeometry(3.2, 3.4, 1.2, 24).translate(0, 0.6, 0), dark))
    this.slew.add(mesh(box(9, 4.6, 6.4, -2.2, 3.5, 0), paint))
    this.slew.add(mesh(box(3.2, 2.4, 3, 2.6, 2.6, 2.6), mat('#dfe5e8', { roughness: 0.3 })))
    this.slew.add(mesh(box(3.4, 3.8, 5.8, -7.4, 3.0, 0), mat('#55595c')))
    // A 프레임
    const af = []
    for (const s of [-1, 1]) {
      af.push(strut(new THREE.Vector3(-4.5, 5.8, s * 2.4), new THREE.Vector3(-1.5, 15, s * 1.2), 0.4))
      af.push(strut(new THREE.Vector3(1.6, 5.8, s * 2.4), new THREE.Vector3(-1.5, 15, s * 1.2), 0.4))
    }
    this.slew.add(mesh(mergeGeometries(af.map((p) => p.toNonIndexed())), paint))
    // 붐(격자) — 피벗은 선회대 앞쪽
    this.boom = new THREE.Group()
    this.boom.position.set(1.8, 5.2, 0)
    this.slew.add(this.boom)
    this.boom.add(mesh(latticeBoom(boom, 2.6, 2.2, 0.16), paint))
    this.boom.add(mesh(box(1.6, 1.4, 1.6, boom, 0, 0), paint))
    this.stay = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 4).translate(0, 0.5, 0), dark)
    this.slew.add(this.stay)
    this.hook = hookBlock(0.55)
    this.group.add(this.hook)
    this.rope = new RopeFall(this.group, [
      [-0.2, 0],
      [0.2, 0],
    ])
    this.state = { slew: 0, luff: 0.5, hook: 20 }
    this.update()
  }

  set(p) {
    Object.assign(this.state, p)
    this.update()
  }

  tipLocal() {
    const { slew, luff } = this.state
    const r = 1.8 + Math.cos(luff) * this.boomLen
    const y = this.slew.position.y + 5.2 + Math.sin(luff) * this.boomLen
    return new THREE.Vector3(Math.cos(slew) * r, y, -Math.sin(slew) * r)
  }

  /** 월드 좌표 목표점까지의 선회각·기복각(사거리 r)을 구한다. */
  aim(worldX, worldZ) {
    const p = this.group.worldToLocal(new THREE.Vector3(worldX, 0, worldZ))
    const r = Math.hypot(p.x, p.z)
    const slew = Math.atan2(-p.z, p.x)
    const luff = Math.acos(THREE.MathUtils.clamp((r - 1.8) / this.boomLen, 0.12, 0.98))
    return { slew, luff }
  }

  update() {
    const { slew, luff, hook } = this.state
    this.slew.rotation.y = slew
    this.boom.rotation.z = luff
    const a = new THREE.Vector3(-1.5, 15, 0)
    const tip = new THREE.Vector3(this.boom.position.x + Math.cos(luff) * this.boomLen, this.boom.position.y + Math.sin(luff) * this.boomLen, 0)
    const d = new THREE.Vector3().subVectors(tip, a)
    this.stay.position.copy(a)
    this.stay.scale.y = d.length()
    this.stay.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    const t = this.tipLocal()
    this.hook.position.set(t.x, hook, t.z)
    this.rope.set(new THREE.Vector3(t.x, t.y - 0.8, t.z), t.y - 0.8 - (hook + 2.2))
  }

  hookWorld() {
    return this.group.localToWorld(this.hook.position.clone())
  }
}

/** 크롤러 크레인(적치장 선행의장용). 원점 = 바닥 중앙, 붐 +x. */
export class CrawlerCrane {
  constructor({ groundY = 3, boom = 36, color = '#d93d2b' } = {}) {
    this.group = new THREE.Group()
    this.boomLen = boom
    const paint = mat(color, { roughness: 0.5 })
    const dark = mat('#2f3235')
    for (const s of [-1, 1]) this.group.add(mesh(new THREE.CapsuleGeometry(0.9, 6.2, 4, 10).rotateZ(Math.PI / 2).translate(0, groundY + 0.9, s * 2.3), dark))
    this.slew = new THREE.Group()
    this.slew.position.y = groundY + 1.9
    this.group.add(this.slew)
    this.slew.add(mesh(box(6, 2.2, 4, -0.8, 1.1, 0), paint))
    this.slew.add(mesh(box(2.2, 2.4, 1.6, 1.6, 1.4, 1.6), mat('#cfd6da', { roughness: 0.3 })))
    this.slew.add(mesh(box(2, 2.6, 3.6, -3.6, 1.3, 0), dark))
    this.boom = new THREE.Group()
    this.boom.position.set(1.6, 1.6, 0)
    this.slew.add(this.boom)
    this.boom.add(mesh(latticeBoom(boom, 1.4, 1.4, 0.1, 2.4), paint))
    this.hook = hookBlock(0.35)
    this.group.add(this.hook)
    this.rope = new RopeFall(this.group, [[0, 0]])
    this.state = { slew: 0, luff: 1.0, hook: 14 }
    this.update()
  }

  set(p) {
    Object.assign(this.state, p)
    this.update()
  }

  aim(worldX, worldZ) {
    const p = this.group.worldToLocal(new THREE.Vector3(worldX, 0, worldZ))
    const r = Math.hypot(p.x, p.z)
    return { slew: Math.atan2(-p.z, p.x), luff: Math.acos(THREE.MathUtils.clamp((r - 1.6) / this.boomLen, 0.15, 0.97)) }
  }

  update() {
    const { slew, luff, hook } = this.state
    this.slew.rotation.y = slew
    this.boom.rotation.z = luff
    const r = 1.6 + Math.cos(luff) * this.boomLen
    const y = this.slew.position.y + 1.6 + Math.sin(luff) * this.boomLen
    const tx = Math.cos(slew) * r
    const tz = -Math.sin(slew) * r
    this.hook.position.set(tx, hook, tz)
    this.rope.set(new THREE.Vector3(tx, y, tz), y - (hook + 1.4))
  }

  hookWorld() {
    return this.group.localToWorld(this.hook.position.clone())
  }
}
