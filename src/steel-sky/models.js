// 무기 모델 조립: 형상(같은 기종끼리 공유) + 위장 재질 + 움직이는 부품(포탑·포신·궤도·회전날개·분사 화염)
import * as THREE from 'three'
import { paintMaterial } from './kit.js'
import { GROUND as G1 } from './ground.js'
import { GROUND2 } from './ground2.js'
import { GROUND_KP } from './ground-kp.js'
import { AIR } from './air.js'
import { squadModel } from './troops.js'
import { UNITS } from './data.js'
import { markGeometry, markMaterial, decalMaterial } from './insignia.js'
import { assembleShip, isShip } from './ships.js'
import { RECON_AIR } from './recon/recon-air.js'
import { MORE_AIR } from './more/more-air.js'
import { SPECIAL_CARS } from './special/special-models.js'
import { LEAN, keepFew } from './device.js'

const GROUND = { ...G1, ...GROUND2, ...GROUND_KP, ...SPECIAL_CARS }

const cache = keepFew(LEAN ? 44 : 400, (m) => { for (const v of Object.values(m).flat()) if (v?.isBufferGeometry) v.dispose() })
export function modelOf(id, hi) {
  const key = `${id}:${hi}`
  if (!cache.has(key)) {
    const f = GROUND[id] ?? AIR[id] ?? RECON_AIR[id] ?? MORE_AIR[id] ?? squadModel(id)
    const m = f(hi)
    const box = new THREE.Box3()
    const add = (g, o = [0, 0, 0]) => { if (!g) return; g.computeBoundingBox(); box.union(g.boundingBox.clone().translate(new THREE.Vector3(...o))) }
    add(m.hull); add(m.stores); add(m.gear?.[0]); if (m.turret) add(m.turret, m.tpos)
    if (m.gun && m.turret && !m.vertical) add(m.gun, [m.tpos[0] + m.gpos[0], m.tpos[1] + m.gpos[1], 0])
    m.box = box
    // 포탑·포신은 제 좌표계를 쓰므로 땅에서 얼마나 높은지 따로 적어 둔다(진흙·먼지는 높이로 정한다)
    const lift = (g, y) => { if (g && m.tpos && !g.attributes.aLift) g.setAttribute('aLift', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(y), 1)) }
    lift(m.turret, m.tpos?.[1]); lift(m.gun, (m.tpos?.[1] ?? 0) + (m.gpos?.[1] ?? 0))
    m.tris = [m.hull, m.turret, m.gun, m.gear?.[0]].reduce((s, g) => s + (g ? g.attributes.position.count / 3 : 0), 0)
    cache.set(key, m)
  }
  return cache.get(key)
}

const mats = new Map()
export function matOf(id, quality) {
  const key = `${id}:${quality}`
  if (!mats.has(key)) mats.set(key, paintMaterial(UNITS[id].camo, { quality: Math.floor(quality), land: id in GROUND }))
  return mats.get(key)
}

/** 조종석 유리: 안이 비치고 하늘이 반사된다 */
let glassMat = null
const glassOf = () => (glassMat ??= new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.42, roughness: 0.03, metalness: 0.25, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false }))

const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uP: { value: 1 } },
  vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }',
  fragmentShader: `uniform float uT,uP; varying vec2 vU; varying vec3 vN; varying vec3 vV;
   void main(){ float t=vU.y; float f=pow(abs(dot(normalize(vN),normalize(vV))),1.4);
    float d=.55+.45*cos(t*34.); float fl=.92+.08*sin(uT*90.+t*20.);
    vec3 c=mix(vec3(1.5,1.2,1.25),vec3(1.7,.6,.2),smoothstep(0.,.75,t)); c+=vec3(1.1,.95,.9)*pow(d,6.)*(1.-t);
    float a=pow(1.-t,1.5)*f*fl*uP; gl_FragColor=vec4(c*a,a); }`,
})
export const flameTick = (t) => { flameMat.uniforms.uT.value = t }
const flameGeo = (() => { const g = new THREE.CylinderGeometry(0.04, 1, 1, 24, 12, true); g.rotateZ(Math.PI / 2); g.translate(-0.5, 0, 0); return g })()

/** def id로 한 대를 조립. 반환: { root, turret, gun, setTravel, setFlame, tick, radius, midY } */
export function assemble(id, { hi = true, quality = 1, studio = false, nation } = {}) {
  if (isShip(id)) return assembleShip(id, { hi, studio })
  const m = modelOf(id, hi)
  const mat = matOf(id, quality)
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  const mesh = (g, parent, pos) => {
    const o = new THREE.Mesh(g, mat)
    o.castShadow = true
    o.receiveShadow = true
    if (pos) o.position.set(...pos)
    parent.add(o)
    return o
  }
  const out = { root, body, model: m, mat, spin: [], flames: [] }
  mesh(m.hull, body)
  const flagOf = nation ?? (UNITS[id].nation === 'eu' ? 'de' : UNITS[id].nation)
  const stick = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.renderOrder = 1; o.receiveShadow = true; body.add(o) }
  // 태극 표식은 옆면에만 붙인다. 날개 위에 붙이면 옆에서 볼 때 누워 보이고, 실제 F-15K 영상에서도 날개 위 표식은 확인되지 않았다
  if (m.marks?.length) { const kr = flagOf === 'kr', key = kr ? 'markGeoKr' : 'markGeo', list = kr ? m.marks.filter((q) => Math.abs(q.u[0]) > 0.7) : m.marks; if (list.length) stick(m[key] ??= markGeometry(list), markMaterial(kr && ['heli', 'thel'].includes(UNITS[id].cls) ? 'krheli' : flagOf)) }
  if (hi) for (const d of m.decals ?? []) stick(d.geo ??= markGeometry(d.at), decalMaterial(d.k))
  const hiG = m.glass
  if (hiG) { out.glass = new THREE.Mesh(hiG, glassOf()); out.glass.renderOrder = 3; body.add(out.glass) }
  if (m.stores) {
    // 남은 발수만큼만 그리도록 기체마다 그리기 범위를 따로 둔다
    const shell = (q) => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(q.attributes)) g.setAttribute(k, a); g.boundingSphere = q.boundingSphere; return g }
    out.stores = mesh(shell(m.stores), body)
    out.left = m.ends.length
    out.carry = (n, mm = m) => { out.left = n; out.stores.visible = n > 0; out.stores.geometry.setDrawRange(0, n ? mm.ends[n - 1] : 0) }
    out.swap = (mm) => { out.stores.geometry = shell(mm.stores); out.carry(out.left, mm) }
  }
  if (m.gear) { out.gear = mesh(m.gear[0], body) }
  if (m.turret) {
    out.turret = new THREE.Group()
    out.turret.position.set(...m.tpos)
    body.add(out.turret)
    mesh(m.turret, out.turret)
  }
  if (m.gun) {
    out.gun = new THREE.Group()
    out.gun.position.set(...m.gpos)
    ;(out.turret ?? body).add(out.gun)
    out.gunMesh = mesh(m.gun, out.gun)
    out.gun.rotation.z = studio ? (m.elev ? 0.45 : m.rest ?? 0.02) : (m.rest ?? 0)
  }
  // 지붕 기관총: 받침을 축으로 저마다 따로 돈다
  out.mgs = (m.mgs ?? []).map((q) => {
    const g = new THREE.Group()
    g.position.set(...q.p)
    ;(q.on === 't' && out.turret ? out.turret : body).add(g)
    return { g, mesh: mesh(q.geo, g), len: q.len }
  })
  if (m.legs && studio) out.legs = mesh(m.legs, body)
  for (const r of m.rotors ?? []) {
    const o = mesh(r.geo, body, r.pos)
    if (r.tilt) o.rotation.set(...r.tilt)
    out.spin.push({ o, axis: r.axis, v: r.v })
  }
  if (m.nozzles && !studio) for (const [x, y, z, r, len] of m.nozzles) {
    const f = new THREE.Mesh(flameGeo, flameMat)
    f.position.set(x, y, z)
    f.scale.set(len, r, r)
    f.userData.len = len
    body.add(f)
    out.flames.push(f)
  }
  let dist = 0
  const n = m.gear?.length ?? 1
  out.travel = (d) => {
    if (!m.gear) return
    dist += d
    const pitch = m.pitch ?? 0.17
    out.gear.geometry = m.gear[(Math.floor(dist / pitch * n) % n + n) % n]
  }
  out.flame = (p) => { for (const f of out.flames) { f.visible = p > 0.05; f.scale.x = f.userData.len * (0.4 + p * 0.8) } }
  out.tick = (dt) => { for (const s of out.spin) s.o.rotation[s.axis] += s.v * dt * (studio ? 0.12 : 1) }
  const size = m.box.getSize(new THREE.Vector3())
  out.radius = Math.max(size.x / 2, size.z / 2, size.y * 0.95, studio ? (UNITS[id].cls === 'inf' ? 2.05 : 4.6) : 0)
  if (studio) body.position.set(-(m.box.min.x + m.box.max.x) / 2, m.stand ?? 0, 0)
  out.midY = (studio ? (m.stand ?? 0) : 0) + (m.box.min.y + m.box.max.y) / 2
  out.dispose = () => {}
  return out
}
