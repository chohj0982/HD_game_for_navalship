// 함정 조립: 오션 커맨드의 수상함·잠수함(한국 함급)과 navy.js(외국 함급)를 전장용으로 묶는다.
// 움직이지 않는 부품은 재질별로 합치고, 포탑·근접방어포·레이더·프로펠러만 따로 둔다. 미사일 발사 위치(수직발사관·함대함 발사대)를 함께 기록한다.
import * as THREE from 'three'
import { buildWarship } from '../fleet-ops/warship.js'
import { buildAuxShip } from '../fleet-ops/auxships.js'
import { mergeStatic, counterpart } from '../fleet-ops/optimize.js'
import { buildSubLite } from '../fleet-ops/subLite.js'
import { buildSubmarine } from '../submarine/build.js'
import { SUB_CLASSES as SUBS } from '../submarine/classes.js'
import { buildNavy, lcac } from './navy.js'
import { flag } from './insignia.js'
import { SHIPS } from './ships-data.js'
import { buildWar, WAR_IDS } from './warbuild.js'

const KR = {
  sejong: () => buildWarship({ type: 'ddg', up: { batch: 1 } }), jeongjo: () => buildWarship({ type: 'ddg', up: { batch: 2 } }), chungmugong: () => buildWarship({ type: 'dda' }), chungnam: () => buildWarship({ type: 'ffg', up: { asw: 1 } }),
  cheonwangbong: () => buildAuxShip({ type: 'lst' }), nampo: () => buildAuxShip({ type: 'ml' }),
}
// 외국 잠수함: 공개 제원의 길이·지름과 세일 위치, 꼬리 모양만 달리한 겉모습
const sub = (length, beam, tail, sail) => ({ ...SUBS.k3000, length, beam, tail: tail === 'x' ? 'x' : 'plus', vls: 0, hull: { ...SUBS.k3000.hull, vlsHump: 0 }, sail: { ...SUBS.k3000.sail, planes: false, ...sail } })
const SUBMARINES = {
  dosan: () => SUBS.k3000, sonwonil: () => SUBS.k1800,
  virginia: () => sub(115, 10.4, '+', { at: 0.22, chord: 0.09, height: 0.52, thick: 0.34 }), t212: () => sub(57.2, 6.8, 'x', { at: 0.3, chord: 0.16, height: 0.55, thick: 0.4, planes: true }),
  suffren: () => sub(99.5, 8.8, 'x', { at: 0.27, chord: 0.11, height: 0.5, thick: 0.34 }), taigei: () => sub(84, 9.1, 'x', { at: 0.24, chord: 0.15, height: 0.5, thick: 0.34, planes: true }),
  dolphin: () => sub(68.6, 6.8, 'x', { at: 0.28, chord: 0.15, height: 0.55, thick: 0.4 }), kilo: () => sub(73.8, 9.9, '+', { at: 0.33, chord: 0.22, height: 0.38, thick: 0.44 }), yuan: () => sub(77.6, 8.4, '+', { at: 0.27, chord: 0.16, height: 0.52, thick: 0.38, planes: true }),
}

const cache = new Map()
const MOVE = new Set(['gun', 'ciws', 'ram', 'spin', 'spin2', 'rotor', 'fan'])
function template(id, hi) {
  const key = `${id}:${hi && SUBMARINES[id] ? 1 : 0}`
  if (cache.has(key)) return cache.get(key)
  let g, spinner = null
  if (SUBMARINES[id]) {
    const c = SUBMARINES[id]()
    if (c.id && hi) { const b = buildSubmarine(c, { uniforms: { uTime: { value: 0 }, uCaustic: { value: 0 } } }); b.bubbles.visible = false; g = b.group; spinner = b.spinner } else { g = buildSubLite(c); spinner = g.userData.spinner }
    g.userData.length = c.length; g.userData.beam = c.beam; g.userData.sub = true
  } else g = id === 'lcac' ? lcac() : buildWar(id) ?? KR[id]?.() ?? buildNavy(id)
  if (!SUBMARINES[id] && id !== 'lcac') { const n = SHIPS[id]?.nation ?? 'us', L = g.userData.length; for (const [x, y, w, pole] of g.userData.flags ?? [[-L / 2 + 0.7, (g.userData.deckY ?? 7) + 4, 3, 0]]) { const m = flag(n, w); m.position.set(x, y, 0); g.add(m); void pole } }
  { const off = []; g.traverse((n) => { if (!n.visible) off.push(n) }); for (const n of off) n.removeFromParent() }
  g.updateMatrixWorld(true)
  // 발사 위치: 묶기 전에 배 좌표로 적어 둔다
  const spots = { vls: [], ssm: [] }, keep = []
  g.traverse((n) => {
    if (n.name === 'vls' && n.userData.vls) { const { cols, rows, cell } = n.userData.vls; const p = new THREE.Vector3().setFromMatrixPosition(n.matrixWorld); for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) spots.vls.push([p.x + (i - (cols - 1) / 2) * cell, p.y + 0.6, p.z + (j - (rows - 1) / 2) * cell]) }
    if (n.name === 'ssm') { const p = new THREE.Vector3().setFromMatrixPosition(n.matrixWorld), d = new THREE.Vector3(1, 0.35, 0).transformDirection(n.matrixWorld); for (let i = 0; i < 4; i += 1) spots.ssm.push([p.x + d.x * 2.6, p.y + 2 + (i % 2) * 0.8, p.z + d.z * 2.6, d.x, d.y, d.z]) }
    if (MOVE.has(n.name)) { let up = false; for (let o = n.parent; o; o = o.parent) if (keep.includes(o)) up = true; if (!up) keep.push(n) }
  })
  if (spinner) keep.push(spinner)
  // 포탑 안쪽도 재질별로 합친다(포신은 따로 남긴다)
  for (const k of keep) { const b = k.getObjectByName('barrel'); if (['gun', 'ciws', 'ram'].includes(k.name)) { const base = k; mergeStatic(base, [b]); if (b) mergeStatic(b) } }
  const inst = g.userData
  mergeStatic(g, keep)
  g.userData = { ...inst, spots, keep, spinner }
  let tris = 0; g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; tris += (n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count) / 3 } })
  g.userData.tris = tris
  g.userData.box = new THREE.Box3().setFromObject(g)
  cache.set(key, g)
  return g
}

/** 배 한 척. 반환 모양은 models.js assemble()과 같다(root·body·radius·midY·tick…) */
export function assembleShip(id, { hi = true, studio = false } = {}) {
  const t = template(id, hi)
  const body = t.clone(true)
  const root = new THREE.Group(); root.add(body)
  const u = t.userData, find = (o) => counterpart(body, t, o)
  const mounts = u.keep.map((k) => ({ k: k.name, o: find(k), barrel: null, yaw0: k.rotation.y, src: k })).filter((q) => q.o)
  for (const q of mounts) q.barrel = q.o.getObjectByName('barrel') ?? null
  const spin = mounts.filter((q) => ['spin', 'spin2', 'rotor', 'fan'].includes(q.k)).map((q) => ({ o: q.o, axis: q.k === 'fan' ? 'x' : 'y', v: q.k === 'fan' ? 22 : q.k === 'rotor' ? 0 : 1.6 }))
  const prop = find(u.spinner)
  const out = { root, body, ship: true, sub: !!u.sub, length: u.length, beam: u.beam, spots: u.spots, guns: mounts.filter((q) => q.k === 'gun'), close: mounts.filter((q) => q.k === 'ciws' || q.k === 'ram'), spin, flames: [], mgs: [], model: { box: u.box, tris: u.tris, ship: true } }
  out.tick = (dt, v = 1) => { for (const s of spin) s.o.rotation[s.axis] += s.v * dt; if (prop) prop.rotation.x += dt * v * 1.5 }
  out.flame = () => {}; out.travel = () => {}; out.dispose = () => {}
  const box = u.box
  out.radius = u.length / 2
  if (studio) body.position.y = u.sub ? u.beam * 0.1 : 0
  out.midY = (studio ? body.position.y : 0) + (u.sub ? 0 : box.max.y * 0.25)
  return out
}
export const isShip = (id) => !!(KR[id] || WAR_IDS().includes(id) || SUBMARINES[id] || id === 'lcac') || !!buildable(id)
import { NAVY_IDS } from './navy.js'
const buildable = (id) => NAVY_IDS.includes(id)
export const SHIP_IDS = [...new Set([...Object.keys(KR), ...WAR_IDS(), ...NAVY_IDS, ...Object.keys(SUBMARINES), 'lcac'])]
