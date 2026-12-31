// 조선소 3D: 선행의장 → 도크 탑재(골리앗 공중 반전) → 마지막 블록 직접 탑재 → 도장·진수 → 안벽의장 → 출항.
import './styles.css'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CrawlerCrane, Goliath, JibCrane } from './cranes.js'
import { SHIP, yDeck } from './hull.js'
import { NOTES, SOURCES } from './notes.js'
import { FIRST_BLOCK, available, blockList, canErect, placementGrade, scoreReport } from './rules.js'
import { Stage, ease, easeOut } from './scene.js'
import { quayItemGroups } from './frigate.js'
import { buildBlocks, preOutfitUnits } from './ship.js'
import { glowDot } from './textures.js'
import { DOCK, GY, KEEL_TOP, PIER, buildWorld } from './world.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const lerp = THREE.MathUtils.lerp
const params = new URLSearchParams(location.search)
const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches
const quality = params.get('q') || (mobile ? 'low' : 'high')

const SHIP_AT = V(-8, KEEL_TOP, 0)
const MOOR = V(228, -SHIP.T, PIER.z0 - SHIP.B / 2 - 2.2)
const PHASES = [
  ['pre', '선행의장'],
  ['erect', '도크 탑재'],
  ['manual', '마지막 블록'],
  ['launch', '도장·진수'],
  ['quay', '안벽의장'],
  ['sail', '출항'],
]

// ---------- DOM ----------
const app = document.querySelector('#app')
app.innerHTML = `
  <canvas class="view" aria-label="조선소 3D 장면"></canvas>
  <header class="bar">
    <a class="home" href="./hub.html" aria-label="게임 센터로">←</a>
    <div class="title"><strong>조선소 블록 탑재</strong><span>가상 HDF-3500급 호위함 · 블록에서 출항까지</span></div>
    <ol class="phases">${PHASES.map(([id, name], i) => `<li data-phase="${id}"><b>${i + 1}</b>${name}</li>`).join('')}</ol>
    <div class="tools">
      <button class="speed" type="button" aria-label="애니메이션 속도">2×</button>
      <button class="cam" type="button" aria-label="카메라 시점">전경</button>
      <button class="notes-btn" type="button">고증 노트</button>
    </div>
  </header>
  <section class="panel" aria-live="polite">
    <div class="panel-head"><h1 class="p-title"></h1><span class="p-meta"></span></div>
    <p class="p-text"></p>
    <div class="p-list"></div>
    <p class="p-feedback" role="status"></p>
    <div class="p-actions"></div>
  </section>
  <section class="pad" hidden>
    <div class="readout"><span>선수·선미 <b class="rx">0</b></span><span>좌우현 <b class="rz">0</b></span><span>높이 <b class="ry">0</b></span><span>흔들림 <b class="rs">0</b></span></div>
    <div class="dpad">
      <button data-k="zl" aria-label="화면 안쪽으로">▲</button>
      <button data-k="xl" aria-label="화면 왼쪽으로">◀</button>
      <button data-k="xr" aria-label="화면 오른쪽으로">▶</button>
      <button data-k="zr" aria-label="화면 바깥쪽으로">▼</button>
    </div>
    <div class="hoist">
      <button data-k="up" aria-label="올리기">올리기</button>
      <button data-k="down" class="down" aria-label="내리기">내리기</button>
    </div>
  </section>
  <aside class="notes" hidden>
    <div class="notes-in">
      <button class="notes-close" type="button" aria-label="닫기">×</button>
      <div class="notes-body"></div>
    </div>
  </aside>
  <div class="report" hidden></div>
  <div class="loading">조선소를 짓는 중…</div>
`
const $ = (s) => app.querySelector(s)
const canvas = $('.view')
const ui = { title: $('.p-title'), meta: $('.p-meta'), text: $('.p-text'), list: $('.p-list'), fb: $('.p-feedback'), actions: $('.p-actions') }

// ---------- 장면 ----------
const stage = new Stage(canvas, { quality })
const { scene } = stage
const world = buildWorld(scene, { quality })
const goliath = new Goliath({ zRigid: -36, zFlex: 84 })
scene.add(goliath.group)
goliath.set({ x: -60, zU: 30, zL: 20, hU: 55, hL: 50 })
const dockJib = new JibCrane({ color: '#e2a121', boom: 44 })
dockJib.group.position.set(60, 0, -30)
dockJib.set({ slew: Math.PI / 2 + 0.6, luff: 0.9, hook: 30 })
scene.add(dockJib.group)
const dockJib2 = new JibCrane({ color: '#e2a121', boom: 44 })
dockJib2.group.position.set(-100, 0, -30)
dockJib2.set({ slew: Math.PI / 2 - 0.4, luff: 1.0, hook: 34 })
scene.add(dockJib2.group)
const quayCrane = new JibCrane({ color: '#d1452f', boom: 48, gauge: 10 })
quayCrane.group.position.set(240, 0, PIER.z0 + 12)
quayCrane.group.rotation.y = 0
quayCrane.set({ slew: -Math.PI / 2, luff: 0.9, hook: 30 })
scene.add(quayCrane.group)
const quayCrane2 = new JibCrane({ color: '#d1452f', boom: 48, gauge: 10 })
quayCrane2.group.position.set(300, 0, PIER.z0 + 12)
quayCrane2.set({ slew: -Math.PI / 2 - 0.5, luff: 1.1, hook: 36 })
scene.add(quayCrane2.group)
const crawler = new CrawlerCrane({ boom: 34 })
crawler.group.position.set(-40, 0, 55)
scene.add(crawler.group)
// 옆 도크용 지브 크레인(배경)
for (const [x, s] of [
  [-60, 2.2],
  [30, 2.6],
]) {
  const j = new JibCrane({ color: '#e2a121', boom: 44 })
  j.group.position.set(x, 0, -48)
  j.set({ slew: s, luff: 0.95, hook: 24 })
  scene.add(j.group)
}

const shared = { uPaintX: { value: -999 } }
const shipRoot = new THREE.Group()
shipRoot.position.copy(SHIP_AT)
scene.add(shipRoot)
const { blocks, frig } = buildBlocks(shared)
stage.renderer.localClippingEnabled = true
const defs = blockList()
const units = preOutfitUnits(blocks)
const items = quayItemGroups(frig.items)

// 적치장(PE장) 배치: 두 줄. 갑판(상부) 블록은 뒤집어서(갑판이 바닥) 놓는다 — 공중 반전 대상.
const peRows = [
  { z: 44, ids: ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'A', 'F'] },
  { z: 66, ids: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'H3', 'H2', 'H1', 'M'] },
]
for (const row of peRows) {
  let x = -140
  for (const id of row.ids) {
    const b = blocks.get(id)
    const flip = b.kind === 'upper'
    b.flip = flip
    const half = b.size.y / 2
    b.pe = V(x + b.size.x / 2, GY + half + 0.5, row.z)
    b.peRot = flip ? Math.PI : 0
    b.pivot.position.copy(b.pe)
    b.pivot.rotation.x = b.peRot
    fixDecals(b)
    scene.add(b.pivot)
    x += b.size.x + 5
  }
}
// PE 받침목
{
  const geos = []
  for (const b of blocks.values()) for (const dx of [-0.35, 0, 0.35]) geos.push(new THREE.BoxGeometry(1.2, 0.5, b.size.z * 0.7).translate(b.pe.x + dx * b.size.x, GY + 0.25, b.pe.z))
  const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: '#7f6646', roughness: 0.9 }))
  m.receiveShadow = true
  scene.add(m)
}
// 선행의장 유닛: 팔레트에 놓아 둔다(블록 앞, 도크 쪽 통로)
for (const u of units) {
  const b = blocks.get(u.block)
  u.pallet = V(b.pe.x, GY + 0.05, b.flip ? 79 : 31)
  u.obj.position.copy(u.pallet)
  scene.add(u.obj)
}
// 안벽 품목: 부두 위 적치
items.forEach((it, i) => {
  it.pier = V(148 + i * 24, GY + 0.1, PIER.z0 + 19)
  it.obj.position.copy(it.pier)
  scene.add(it.obj)
})

// 슬링(훅 → 러그) 네 가닥
const slingMat = new THREE.MeshStandardMaterial({ color: '#e9e2c9', roughness: 0.6 })
const slings = Array.from({ length: 4 }, () => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 4).translate(0, 0.5, 0), slingMat)
  m.visible = false
  scene.add(m)
  return m
})
function setSling(m, a, b) {
  const d = V().subVectors(b, a)
  m.position.copy(a)
  m.scale.y = d.length()
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
  m.visible = true
}

// 목표 위치 유령(초록 외곽)
const ghostMat = new THREE.LineBasicMaterial({ color: '#7dffb0', transparent: true, opacity: 0.85, depthTest: false })
let ghost = null
function showGhost(b) {
  if (ghost) shipRoot.remove(ghost)
  ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(b.size.x, b.size.y, b.size.z)), ghostMat)
  ghost.position.copy(b.home)
  ghost.renderOrder = 5
  shipRoot.add(ghost)
}
function hideGhost() {
  if (ghost) shipRoot.remove(ghost)
  ghost = null
}

// 용접 불꽃
const sparkTex = glowDot()
const sparks = []
function burst(pos, n = 26) {
  for (let i = 0; i < n; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: new THREE.Color(5, 3.4, 1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
    s.position.copy(pos).add(V((Math.random() - 0.5) * 6, Math.random() * 0.6, (Math.random() - 0.5) * 6))
    s.scale.setScalar(0.5 + Math.random() * 0.7)
    s.userData.v = V((Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6)
    s.userData.life = 0.6 + Math.random() * 0.7
    scene.add(s)
    sparks.push(s)
  }
}
const weldLight = new THREE.PointLight('#ffb36b', 0, 40, 1.6)
scene.add(weldLight)

// 예인선
function tug() {
  const g = new THREE.Group()
  const h = new THREE.Mesh(new THREE.CapsuleGeometry(2.2, 9, 4, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1f2a33', roughness: 0.6 }))
  h.scale.set(1, 0.55, 1)
  h.position.y = 0.6
  const top = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 4.2), new THREE.MeshStandardMaterial({ color: '#c53a2b', roughness: 0.5 }))
  top.position.set(0, 2.2, 0)
  const house = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 3.2), new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.5 }))
  house.position.set(0.8, 4, 0)
  g.add(h, top, house)
  g.traverse((o) => {
    o.castShadow = true
  })
  g.visible = false
  scene.add(g)
  return g
}
const tugs = [tug(), tug()]
// 항적 거품
const wakeTex = (() => {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 256
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, 'rgba(255,255,255,0.0)')
  g.addColorStop(0.15, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 256)
  const t = new THREE.CanvasTexture(c)
  return t
})()
const wake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, depthWrite: false, opacity: 0 }))
wake.material.map.rotation = Math.PI / 2
wake.material.map.center.set(0.5, 0.5)
wake.position.y = 0.06
scene.add(wake)

// ---------- 상태 ----------
const st = {
  phase: 'intro',
  erected: new Set(),
  mistakes: 0,
  preDone: 0,
  placement: null,
  tries: 0,
  quayDone: 0,
  busy: false,
  startedAt: performance.now(),
  cam: 0,
}

const shipWorld = (p) => shipRoot.localToWorld(p.clone())

function attachPoints(b, r) {
  const hw = b.size.z / 2
  const hh = b.size.y / 2
  const dx = b.size.x * 0.28
  const A = b.flip ? V(0, 0, hw) : V(0, hh, hw * 0.75)
  const B = b.flip ? V(0, 0, -hw) : V(0, hh, -hw * 0.75)
  const sling = b.flip ? hh + 6 : 6
  const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), r)
  return { A, B, dx, sling, q }
}

/** 뒤집힌 블록의 번호 표기가 거꾸로 보이지 않게 평면 안에서 180° 돌린다. */
function fixDecals(b) {
  const flipped = Math.cos(b.pivot.rotation.x) < 0
  b.pivot.traverse((o) => {
    if (o.userData.decal) o.rotation.z = flipped ? Math.PI : 0
  })
}

/** 블록 중심 p, 회전 r(x축)에 맞춰 블록·훅·슬링을 놓는다. */
function carry(b, p, r, sway = V()) {
  b.pivot.position.copy(p).add(sway)
  b.pivot.rotation.set(r, 0, 0)
  fixDecals(b)
  b.pivot.updateMatrixWorld()
  const { A, B, dx, sling } = attachPoints(b, r)
  const wa = b.pivot.localToWorld(A.clone())
  const wb = b.pivot.localToWorld(B.clone())
  const hu = Math.max(wa.y, wb.y) + sling
  goliath.set({ x: p.x + sway.x, zU: wa.z, zL: wb.z, hU: wa.y + sling, hL: Math.min(hu - 2, wb.y + sling) })
  const hookU = V(p.x + sway.x, goliath.state.hU, wa.z)
  const hookL = V(p.x + sway.x, goliath.state.hL, wb.z)
  setSling(slings[0], b.pivot.localToWorld(A.clone().add(V(-dx, 0, 0))), hookU)
  setSling(slings[1], b.pivot.localToWorld(A.clone().add(V(dx, 0, 0))), hookU)
  setSling(slings[2], b.pivot.localToWorld(B.clone().add(V(-dx, 0, 0))), hookL)
  setSling(slings[3], b.pivot.localToWorld(B.clone().add(V(dx, 0, 0))), hookL)
}

function hideSlings() {
  for (const s of slings) s.visible = false
}

/** 골리앗 현재 상태 → 목표 상태 보간. */
function moveGoliath(to, dur) {
  const from = { ...goliath.state }
  return stage.anim(dur, (k) => {
    const s = {}
    for (const key of Object.keys(to)) s[key] = lerp(from[key], to[key], k)
    goliath.set(s)
  })
}

function blockTarget(b) {
  return shipWorld(b.home)
}

function clearHeight(b) {
  let top = GY + 8
  for (const id of st.erected) {
    const e = blocks.get(id)
    top = Math.max(top, shipWorld(e.home).y + e.size.y / 2)
  }
  return top + b.size.y / 2 + 7
}

/** 블록 하나를 적치장에서 도크로 탑재(자동). manual이면 공중에서 멈추고 조종으로 넘긴다. */
async function lift(b, { manual = false } = {}) {
  st.busy = true
  stage.shadowFocus.set(b.pe.x, 0, 30)
  // 1) 골리앗 주행·트롤리 이동 → 훅 내리기
  const pts = attachPoints(b, b.peRot)
  b.pivot.updateMatrixWorld()
  const wa = b.pivot.localToWorld(pts.A.clone())
  const wb = b.pivot.localToWorld(pts.B.clone())
  stage.view(V(b.pe.x + 60, 70, b.pe.z + 95), V(b.pe.x, 20, b.pe.z - 10))
  await moveGoliath({ x: b.pe.x, zU: wa.z, zL: wb.z, hU: 50, hL: 44 }, 2.2)
  await moveGoliath({ hU: wa.y + pts.sling, hL: Math.min(wa.y + pts.sling - 2, wb.y + pts.sling) }, 1.4)
  // 2) 들어 올리기(+공중 반전)
  const start = b.pe.clone()
  const clear = clearHeight(b)
  const up = V(start.x, Math.max(clear, start.y + 14), start.z)
  await stage.anim(2.2, (k) => carry(b, V().lerpVectors(start, up, k), b.peRot))
  if (b.flip) {
    ui.fb.textContent = `${b.id}: 상부·하부 트롤리 훅 높이를 달리해 공중에서 뒤집는 중(공중 반전)`
    stage.view(V(up.x + 55, up.y + 10, up.z + 45), V(up.x, up.y - 4, up.z), 1.4)
    await stage.anim(2.6, (k) => carry(b, up, lerp(Math.PI, 0, k)))
  }
  // 3) 도크 위로 이동(진자 흔들림 약간)
  const target = blockTarget(b)
  const over = V(target.x, up.y, target.z)
  stage.shadowFocus.set(target.x, 0, 10)
  stage.view(V(target.x + 70, target.y + 55, 95), V(target.x, target.y + 4, 0), 2.2)
  await stage.anim(2.8, (k, raw) => {
    const sw = Math.sin(raw * Math.PI) * 0.8
    carry(b, V().lerpVectors(up, over, k), 0, V(-sw * 0.6, 0, -sw))
  })
  if (manual) return { over, target }
  // 4) 내리기 → 착지
  const hover = target.clone().add(V(0, 1.2, 0))
  await stage.anim(2.2, (k) => carry(b, V().lerpVectors(over, hover, k), 0))
  await stage.anim(1.0, (k) => carry(b, V().lerpVectors(hover, target, k), 0), easeOut)
  await settle(b)
  return null
}

/** 착지 후: 용접 불꽃, 훅 회수, 블록을 함 좌표로 옮김. */
async function settle(b) {
  const target = blockTarget(b)
  burst(target.clone().add(V(b.size.x / 2, -b.size.y / 2 + 0.4, 0)))
  burst(target.clone().add(V(-b.size.x / 2, -b.size.y / 2 + 0.4, 0)))
  weldLight.position.copy(target).add(V(0, 2, 8))
  weldLight.intensity = 400
  hideSlings()
  scene.remove(b.pivot)
  b.pivot.position.copy(b.home)
  b.pivot.rotation.set(0, 0, 0)
  fixDecals(b)
  shipRoot.add(b.pivot)
  st.erected.add(b.id)
  await moveGoliath({ hU: goliath.state.hU + 8, hL: goliath.state.hL + 8 }, 1.0)
  weldLight.intensity = 0
  st.busy = false
}

// ---------- 선행의장 ----------
async function installUnit(u) {
  st.busy = true
  const b = blocks.get(u.block)
  stage.shadowFocus.set(b.pe.x, 0, 50)
  stage.view(V(b.pe.x + 34, 40, u.pallet.z > 50 ? 110 : 0), V(b.pe.x, 6, b.pe.z))
  // 크롤러 크레인 주행
  const from = crawler.group.position.clone()
  const to = V(b.pe.x + b.size.x / 2 + 3, 0, 55)
  await stage.anim(1.6, (k) => crawler.group.position.lerpVectors(from, to, k))
  crawler.group.updateMatrixWorld()
  const aimP = crawler.aim(u.pallet.x, u.pallet.z)
  const s0 = { ...crawler.state }
  await stage.anim(1.4, (k) => crawler.set({ slew: lerp(s0.slew, aimP.slew, k), luff: lerp(s0.luff, aimP.luff, k), hook: lerp(s0.hook, 4, k) }))
  // 훅에 유닛 매달기
  const hang = () => {
    const h = crawler.hookWorld()
    u.obj.position.set(h.x, h.y - 2.6, h.z)
  }
  await stage.anim(1.2, (k) => {
    crawler.set({ hook: lerp(4, 18, k) })
    hang()
  })
  b.pivot.updateMatrixWorld()
  const local = u.shipPos.clone().sub(b.center)
  const dest = b.pivot.localToWorld(local.clone())
  const aimB = crawler.aim(dest.x, dest.z)
  const s1 = { ...crawler.state }
  await stage.anim(1.8, (k) => {
    crawler.set({ slew: lerp(s1.slew, aimB.slew, k), luff: lerp(s1.luff, aimB.luff, k) })
    hang()
  })
  const h0 = crawler.state.hook
  const hDest = dest.y + 2.6
  await stage.anim(1.6, (k) => {
    crawler.set({ hook: lerp(h0, hDest, k) })
    hang()
  })
  scene.remove(u.obj)
  u.obj.position.copy(local).add(b.center).sub(b.center)
  u.obj.position.copy(local)
  u.obj.rotation.set(0, 0, 0)
  b.pivot.add(u.obj)
  burst(dest, 14)
  u.done = true
  st.preDone += 1
  await stage.anim(1.0, (k) => crawler.set({ hook: lerp(hDest, hDest + 10, k) }))
  st.busy = false
}

// ---------- 진수 ----------
async function paintAndLaunch() {
  st.busy = true
  hideGhost()
  stage.shadowFocus.set(-8, 0, 0)
  goliath.set({ hU: 60, hL: 56 })
  await moveGoliath({ x: -150, zU: 40, zL: 30 }, 2)
  ui.fb.textContent = '블록 이음부 용접·검사 후 선체 도장 중'
  stage.view(V(70, 22, 70), V(-8, 2, 0), 2)
  const painted = new Set()
  await stage.anim(5, (k) => {
    shared.uPaintX.value = lerp(-SHIP.L / 2 - 2, SHIP.L / 2 + 2, k)
    for (const b of blocks.values()) {
      if (painted.has(b.id) || shared.uPaintX.value < b.home.x) continue
      painted.add(b.id)
      frig.primer(b.id, false)
      b.pivot.traverse((o) => o.userData.decal && (o.visible = false))
    }
  })
  // 도크 주수
  ui.fb.textContent = '도크 문 밸브를 열어 바닷물을 채우는 중 — 배가 받침목에서 떠오릅니다'
  stage.view(V(160, 40, 110), V(10, -2, 0), 2)
  world.dockWater.visible = true
  const keel0 = SHIP_AT.y
  await stage.anim(7, (k) => {
    const h = lerp(DOCK.floor - 0.5, 0, k)
    world.dockWater.position.y = h
    shipRoot.position.y = Math.max(keel0, h - SHIP.T)
  })
  // 도크 문 열기
  ui.fb.textContent = '도크 게이트(케이슨)를 띄워 옆으로 옮기는 중'
  const g0 = world.gate.position.clone()
  await stage.anim(3, (k) => world.gate.position.set(g0.x + 10 * k, g0.y, g0.z + 55 * k))
  // 예인
  ui.fb.textContent = '예인선이 배를 안벽으로 옮기는 중'
  tugs.forEach((t) => (t.visible = true))
  const p0 = shipRoot.position.clone()
  const mid = V(MOOR.x, MOOR.y, 0)
  const follow = () => {
    tugs[0].position.set(shipRoot.position.x + SHIP.L / 2 + 22, 0, shipRoot.position.z)
    tugs[1].position.set(shipRoot.position.x - 10, 0, shipRoot.position.z - SHIP.B / 2 - 4)
    stage.shadowFocus.set(shipRoot.position.x, 0, shipRoot.position.z)
  }
  stage.view(V(150, 70, -130), V(120, 0, 30), 2.5)
  await stage.anim(8, (k) => {
    shipRoot.position.lerpVectors(p0, mid, k)
    follow()
  })
  await stage.anim(4, (k) => {
    shipRoot.position.lerpVectors(mid, MOOR, k)
    tugs[1].position.set(shipRoot.position.x - 10, 0, shipRoot.position.z - SHIP.B / 2 - 4)
    tugs[0].position.set(shipRoot.position.x + 20, 0, shipRoot.position.z - SHIP.B / 2 - 4)
  })
  tugs.forEach((t) => (t.visible = false))
  // 도크 문 닫기(다음 배 준비)
  world.gate.position.copy(g0)
  world.dockWater.visible = false
  st.busy = false
}

// ---------- 안벽의장 ----------
async function installItem(it, crane = quayCrane) {
  st.busy = true
  const dest = shipWorld(it.shipPos)
  stage.shadowFocus.set(dest.x, 0, dest.z)
  stage.view(V(dest.x + 30, dest.y + 30, dest.z - 70), V(dest.x, dest.y, dest.z + 6))
  crane.group.updateMatrixWorld()
  const from = crane.group.position.clone()
  const midX = THREE.MathUtils.clamp((it.pier.x + dest.x) / 2, 150, 310)
  await stage.anim(1.4, (k) => crane.group.position.set(lerp(from.x, midX, k), from.y, from.z))
  crane.group.updateMatrixWorld()
  const a = crane.aim(it.pier.x, it.pier.z)
  const s0 = { ...crane.state }
  await stage.anim(1.6, (k) => crane.set({ slew: lerp(s0.slew, a.slew, k), luff: lerp(s0.luff, a.luff, k), hook: lerp(s0.hook, it.obj.position.y + 3, k) }))
  const hang = () => {
    const h = crane.hookWorld()
    it.obj.position.set(h.x, h.y - 3, h.z)
  }
  await stage.anim(1.4, (k) => {
    crane.set({ hook: lerp(it.pier.y + 3, Math.max(dest.y + 12, 34), k) })
    hang()
  })
  const b = crane.aim(dest.x, dest.z)
  const s1 = { ...crane.state }
  await stage.anim(2, (k) => {
    crane.set({ slew: lerp(s1.slew, b.slew, k), luff: lerp(s1.luff, b.luff, k) })
    hang()
  })
  const h1 = crane.state.hook
  await stage.anim(1.8, (k) => {
    crane.set({ hook: lerp(h1, dest.y + 3, k) })
    hang()
  })
  scene.remove(it.obj)
  it.obj.position.copy(it.shipPos)
  shipRoot.add(it.obj)
  it.done = true
  st.quayDone += 1
  burst(dest, 10)
  await stage.anim(1, (k) => crane.set({ hook: lerp(dest.y + 3, dest.y + 14, k) }))
  st.busy = false
}

/** 선행의장에서 빠진 유닛: 선내 의장으로 갑판 개구부를 통해 반입(시간 더 듦). */
async function onboardUnit(u) {
  st.busy = true
  const b = blocks.get(u.block)
  const dest = shipWorld(V(b.center.x, yDeck(b.center.x), 0))
  if (u.obj.parent) u.obj.parent.remove(u.obj)
  u.obj.position.set(160, GY + 0.1, PIER.z0 + 8)
  u.obj.scale.setScalar(0.6)
  scene.add(u.obj)
  stage.view(V(dest.x + 30, dest.y + 30, dest.z - 60), V(dest.x, dest.y, dest.z))
  const crane = quayCrane
  crane.group.updateMatrixWorld()
  const a = crane.aim(u.obj.position.x, u.obj.position.z)
  const s0 = { ...crane.state }
  await stage.anim(1.4, (k) => crane.set({ slew: lerp(s0.slew, a.slew, k), luff: lerp(s0.luff, a.luff, k), hook: lerp(s0.hook, GY + 3, k) }))
  const hang = () => {
    const h = crane.hookWorld()
    u.obj.position.set(h.x, h.y - 2.6, h.z)
  }
  const bb = crane.aim(dest.x, dest.z)
  const s1 = { ...crane.state }
  await stage.anim(2.2, (k) => {
    crane.set({ slew: lerp(s1.slew, bb.slew, k), luff: lerp(s1.luff, bb.luff, k), hook: lerp(GY + 3, dest.y + 10, k) })
    hang()
  })
  await stage.anim(1.6, (k) => {
    crane.set({ hook: lerp(dest.y + 10, dest.y - 2, k) })
    hang()
  })
  scene.remove(u.obj)
  u.onboard = true
  st.busy = false
}

// ---------- 출항 ----------
async function sail() {
  st.busy = true
  tugs.forEach((t) => (t.visible = true))
  const p0 = shipRoot.position.clone()
  const p1 = V(p0.x + 80, p0.y, p0.z - 70)
  const p2 = V(900, p0.y, -40)
  wake.material.opacity = 0
  const upd = (k) => {
    tugs[0].position.set(shipRoot.position.x + SHIP.L / 2 + 25, 0, shipRoot.position.z)
    tugs[1].position.set(shipRoot.position.x - SHIP.L / 2 - 14, 0, shipRoot.position.z)
    wake.position.set(shipRoot.position.x - SHIP.L / 2 - 60 * k, 0.06, shipRoot.position.z)
    wake.scale.set(140 * k + 1, 1, 16)
    wake.material.opacity = 0.6 * k
    stage.shadowFocus.set(shipRoot.position.x, 0, shipRoot.position.z)
  }
  stage.view(V(p0.x + 160, 40, p0.z - 140), V(p0.x + 60, 4, p0.z - 40), 2.4, true)
  await stage.anim(6, (k) => {
    shipRoot.position.lerpVectors(p0, p1, k)
    upd(k * 0.3)
  })
  tugs.forEach((t) => (t.visible = false))
  stage.view(V(p1.x + 420, 50, p1.z + 140), V(p1.x + 260, 6, p1.z), 3, true)
  await stage.anim(9, (k) => {
    shipRoot.position.lerpVectors(p1, p2, k)
    upd(0.3 + k * 0.7)
  })
  st.busy = false
}

// ---------- UI 단계 ----------
function setPhase(id) {
  st.phase = id
  app.querySelectorAll('.phases li').forEach((li) => {
    const idx = PHASES.findIndex(([p]) => p === li.dataset.phase)
    const cur = PHASES.findIndex(([p]) => p === id)
    li.classList.toggle('on', idx === cur)
    li.classList.toggle('done', idx < cur)
  })
  $('.pad').hidden = id !== 'manual'
}

function button(label, fn, cls = '') {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  if (cls) b.className = cls
  b.addEventListener('click', fn)
  return b
}

function setActions(...btns) {
  ui.actions.replaceChildren(...btns)
}

function intro() {
  setPhase('intro')
  ui.title.textContent = '블록에서 출항까지'
  ui.meta.textContent = '약 4~6분'
  ui.text.innerHTML = '배는 통째로 만들지 않아요. 공장에서 만든 <b>블록</b>에 장비를 미리 넣고(선행의장), 골리앗 크레인으로 도크에 하나씩 쌓아 올린 뒤(탑재), 물을 채워 띄우고(진수), 안벽에서 무장과 센서를 달아요(안벽의장).'
  ui.list.innerHTML = `<ul class="facts"><li>블록 ${defs.length}개 · 선행의장 유닛 ${units.length}개 · 안벽 품목 ${items.length}개</li><li>마지막 블록은 직접 크레인을 조종해 내려놓아요.</li><li>함형·배치·수치는 모두 교육용 가정이에요.</li></ul>`
  ui.fb.textContent = ''
  setActions(button('시작하기', startPre, 'primary'), button('조선소 둘러보기', () => cycleCam(true)))
  stage.view(V(150, 48, -95), V(-30, 8, 22), 0.1, true)
}

function startPre() {
  setPhase('pre')
  openNote('pre', false)
  renderPre()
  const b = blocks.get('B3')
  stage.view(V(b.pe.x + 40, 55, 150), V(b.pe.x + 10, 4, 55), 2, true)
}

function renderPre() {
  ui.title.textContent = '1. 선행의장'
  ui.meta.textContent = `${st.preDone}/${units.length} 블록 의장`
  ui.text.innerHTML = '적치장에 놓인 블록이 아직 열려 있을 때 장비를 넣어요. 유닛을 누르면 크롤러 크레인이 블록 안에 내려놓아요. 갑판 블록 S3은 <b>뒤집혀</b> 있어서 천장 덕트를 아래보기 자세로 달 수 있어요.'
  ui.list.innerHTML = ''
  const grid = document.createElement('div')
  grid.className = 'grid'
  for (const u of units) {
    const btn = button(`${u.name}`, async () => {
      if (st.busy || u.done) return
      ui.fb.textContent = `${u.name} → 블록 ${u.block}에 설치 중`
      await installUnit(u)
      ui.fb.textContent = `${u.name} 설치 완료 (블록 ${u.block})`
      renderPre()
    }, u.done ? 'chip done' : 'chip')
    btn.innerHTML = `<b>${u.block}</b> ${u.name}${u.done ? ' ✓' : ''}`
    grid.append(btn)
  }
  ui.list.append(grid)
  const left = units.filter((u) => !u.done).length
  setActions(button(left ? `나머지는 나중에(선내 의장) · 탑재로` : '도크 탑재로', startErect, left ? '' : 'primary'))
}

function startErect() {
  setPhase('erect')
  openNote('erect', false)
  goliath.set({ hU: 55, hL: 50 })
  renderErect()
  stage.view(V(170, 120, 180), V(-10, 0, 30), 2, true)
}

function blockState(id) {
  if (st.erected.has(id)) return 'done'
  return canErect(id, st.erected).ok ? 'ready' : 'wait'
}

function renderErect(feedback = '') {
  const left = defs.filter((d) => !st.erected.has(d.id))
  ui.title.textContent = '2. 도크 탑재'
  ui.meta.textContent = `${st.erected.size}/${defs.length} 블록 · 순서 실수 ${st.mistakes}`
  ui.text.innerHTML = st.erected.size
    ? '초록 블록이 지금 올릴 수 있는 블록이에요. 아래가 받쳐지지 않은 블록을 고르면 무엇이 먼저인지 알려 줘요. <b>마지막 한 블록</b>은 직접 조종해요.'
    : `첫 블록(기준 블록)을 골라요. 힌트: 의장 물량이 가장 많고, 모든 블록의 기준이 되는 <b>기관실 이중저</b> 블록이에요.`
  ui.list.innerHTML = ''
  const grid = document.createElement('div')
  grid.className = 'grid blocks'
  for (const d of defs) {
    const s = blockState(d.id)
    const btn = button('', () => pick(d.id), `chip ${s}`)
    btn.innerHTML = `<b>${d.id}</b> ${d.name}${s === 'done' ? ' ✓' : ''}`
    btn.disabled = s === 'done'
    grid.append(btn)
  }
  ui.list.append(grid)
  ui.fb.textContent = feedback
  const auto = button('남은 블록 자동 탑재(마지막 제외)', autoErect)
  auto.disabled = left.length <= 1
  setActions(auto)
}

function flashMissing(ids) {
  for (const id of ids) {
    const b = blocks.get(id)
    if (!b) continue
    for (const m of b.flashMats) m.emissive.set('#ff2a1a')
    stage
      .anim(1.6, (k) => b.flashMats.forEach((m) => (m.emissiveIntensity = (1 - k) * 0.8 * (0.5 + 0.5 * Math.sin(k * 20)))), (k) => k)
      .then(() => {
        for (const m of b.flashMats) {
          m.emissive.set('#000000')
          m.emissiveIntensity = 1
        }
      })
  }
}

async function pick(id) {
  if (st.busy || st.phase !== 'erect') return
  const r = canErect(id, st.erected)
  if (!r.ok) {
    st.mistakes += 1
    flashMissing(r.missing)
    renderErect(`⚠ ${id}: ${r.reason} 먼저 올릴 블록 → ${r.missing.join(', ')} (빨갛게 깜박이는 블록)`)
    return
  }
  const left = defs.filter((d) => !st.erected.has(d.id))
  const b = blocks.get(id)
  if (left.length === 1) return startManual(b)
  renderErect(`${b.id} ${b.name} 탑재 중…`)
  app.querySelectorAll('.grid button').forEach((x) => (x.disabled = true))
  showGhost(b)
  await lift(b)
  hideGhost()
  if (id === FIRST_BLOCK) renderErect('기준 블록 탑재 완료 — 이것을 기공(킬 레잉)이라고도 해요. 이제 앞뒤로 넓혀 가요.')
  else renderErect(`${b.id} 탑재 완료`)
}

async function autoErect() {
  if (st.busy) return
  while (defs.length - st.erected.size > 1) {
    const next = available(st.erected)
    const left = defs.filter((d) => !st.erected.has(d.id))
    // 마지막으로 남길 블록이 마스트가 되게 우선순위를 둔다.
    const choice = next.find((id) => id !== 'M') || next[0]
    if (left.length === 1) break
    const b = blocks.get(choice)
    renderErect(`${b.id} ${b.name} 자동 탑재 중…`)
    app.querySelectorAll('.grid button, .p-actions button').forEach((x) => (x.disabled = true))
    showGhost(b)
    await lift(b)
    hideGhost()
  }
  renderErect('마지막 블록만 남았어요. 고르면 직접 조종해요.')
}

// ---------- 마지막 블록 직접 탑재 ----------
const keys = new Set()
const ctl = { on: false, b: null, p: V(), vel: V(), sway: V(), swayV: V(), target: V(), touching: false }
async function startManual(b) {
  setPhase('manual')
  openNote('manual', false)
  ui.title.textContent = '3. 마지막 블록 — 직접 탑재'
  ui.meta.textContent = `${b.id} ${b.name}`
  ui.text.innerHTML = '방향 버튼(키보드 ←→↑↓, 화면 기준)으로 골리앗 주행과 트롤리를 움직이고, <b>내리기</b>(S·Space)로 블록을 내려요. 움직이면 블록이 흔들려요. 초록 외곽선에 맞춰 흔들림이 잦아든 뒤 내려 놓아요.'
  ui.list.innerHTML = ''
  ui.fb.textContent = '크레인이 블록을 들어 올리는 중…'
  setActions()
  showGhost(b)
  const { over, target } = await lift(b, { manual: true })
  // 일부러 비켜 둔 위치에서 시작
  ctl.b = b
  ctl.target.copy(target)
  ctl.p.copy(over).add(V(9, 0, -7))
  ctl.vel.set(0, 0, 0)
  ctl.sway.set(0, 0, 0)
  ctl.swayV.set(0.6, 0, -0.4)
  await stage.anim(1.2, (k) => carry(b, V().lerpVectors(over, ctl.p, k), 0))
  ctl.on = true
  st.busy = false
  ui.fb.textContent = '조종 시작! 초록 외곽선 위로 옮겨요.'
  stage.view(V(target.x + 38, target.y + 26, target.z + 48), V(target.x, target.y + 2, target.z), 1.6, true)
}

function manualStep(dt) {
  if (!ctl.on) return
  const b = ctl.b
  const acc = V()
  const fine = Math.hypot(ctl.p.x - ctl.target.x, ctl.p.z - ctl.target.z) < 2.5 ? 0.45 : 1
  // 화면 기준 조작: ▲는 카메라에서 멀어지는 쪽, ▶는 화면 오른쪽. 골리앗 주행(x)·트롤리(z)로 나눠 움직인다.
  const fwd = V()
  stage.camera.getWorldDirection(fwd)
  fwd.y = 0
  fwd.normalize()
  const right = V(-fwd.z, 0, fwd.x)
  const ix = (keys.has('xr') ? 1 : 0) - (keys.has('xl') ? 1 : 0)
  const iz = (keys.has('zl') ? 1 : 0) - (keys.has('zr') ? 1 : 0)
  acc.addScaledVector(right, ix).addScaledVector(fwd, iz)
  if (acc.lengthSq() > 1) acc.normalize()
  const maxV = 4.5 * fine
  ctl.vel.x = THREE.MathUtils.damp(ctl.vel.x, acc.x * maxV, 2.2, dt)
  ctl.vel.z = THREE.MathUtils.damp(ctl.vel.z, acc.z * maxV, 2.2, dt)
  const prevV = ctl.vel.clone()
  ctl.p.x += ctl.vel.x * dt
  ctl.p.z += ctl.vel.z * dt
  let vy = 0
  if (keys.has('down')) vy = -2.2 * (ctl.p.y - ctl.target.y < 3 ? 0.35 : 1)
  if (keys.has('up')) vy = 2.4
  ctl.p.y = Math.min(ctl.target.y + 30, ctl.p.y + vy * dt)
  // 진자: 줄 길이 L, 트롤리 가속도에 반대로 흔들림
  const L = Math.max(6, goliath.gy - ctl.p.y)
  const w2 = 9.81 / L
  const ax = (ctl.vel.x - (ctl.prevVx ?? ctl.vel.x)) / Math.max(dt, 1e-3)
  const az = (ctl.vel.z - (ctl.prevVz ?? ctl.vel.z)) / Math.max(dt, 1e-3)
  ctl.prevVx = prevV.x
  ctl.prevVz = prevV.z
  ctl.swayV.x += (-w2 * ctl.sway.x - ax * 0.35 - 0.35 * ctl.swayV.x) * dt
  ctl.swayV.z += (-w2 * ctl.sway.z - az * 0.35 - 0.35 * ctl.swayV.z) * dt
  ctl.sway.x += ctl.swayV.x * dt
  ctl.sway.z += ctl.swayV.z * dt
  const swayAmp = Math.hypot(ctl.sway.x, ctl.sway.z)
  const pos = ctl.p.clone()
  // 바닥 접촉
  if (pos.y <= ctl.target.y) {
    pos.y = ctl.target.y
    ctl.p.y = ctl.target.y
    touchDown()
    return
  }
  carry(b, pos, 0, ctl.sway)
  const dx = pos.x + ctl.sway.x - ctl.target.x
  const dz = pos.z + ctl.sway.z - ctl.target.z
  $('.rx').textContent = `${(dx * 100).toFixed(0)}cm`
  $('.rz').textContent = `${(dz * 100).toFixed(0)}cm`
  $('.ry').textContent = `${(pos.y - ctl.target.y).toFixed(1)}m`
  $('.rs').textContent = `${(swayAmp * 100).toFixed(0)}cm`
  $('.rs').classList.toggle('warn', swayAmp > 0.15)
  ghostMat.color.set(Math.hypot(dx, dz) < 0.15 ? '#7dffb0' : '#ffe27d')
}

async function touchDown() {
  ctl.on = false
  const b = ctl.b
  const dx = ctl.p.x + ctl.sway.x - ctl.target.x
  const dz = ctl.p.z + ctl.sway.z - ctl.target.z
  const err = Math.hypot(dx, dz) + Math.hypot(ctl.sway.x, ctl.sway.z) * 0.5
  const g = placementGrade(err)
  st.tries += 1
  if (g.score === 0 && st.tries < 4) {
    ui.fb.textContent = `⚠ 이음부가 ${Math.round(err * 100)}cm 어긋났어요 — 재작업! 다시 들어 올려 맞춰요. (시도 ${st.tries}/3)`
    flashMissing([b.id])
    const up = ctl.p.clone().add(V(0, 3, 0))
    await stage.anim(1, (k) => carry(b, V().lerpVectors(ctl.p, up, k), 0, ctl.sway))
    ctl.p.copy(up)
    ctl.on = true
    return
  }
  st.placement = g.score === 0 ? 30 : g.score
  st.busy = true
  await stage.anim(0.8, (k) => carry(b, V().lerpVectors(ctl.p.clone().add(ctl.sway), ctl.target, k), 0))
  hideGhost()
  ghostMat.color.set('#7dffb0')
  await settle(b)
  ui.fb.textContent = `착지! 오차 ${Math.round(err * 100)}cm → ${g.score === 0 ? '현장 보정 후 용접' : g.grade}`
  setPhase('manual')
  $('.pad').hidden = true
  ui.title.textContent = '3. 탑재 완료'
  ui.text.innerHTML = '모든 블록이 도크에서 한 척으로 이어졌어요. 이음부 용접과 검사를 마치면 도장하고 진수해요.'
  setActions(button('도장·진수', startLaunch, 'primary'))
}

async function startLaunch() {
  setPhase('launch')
  openNote('launch', false)
  ui.title.textContent = '4. 도장·진수'
  ui.meta.textContent = ''
  ui.fb.textContent = ''
  ui.text.innerHTML = '선체를 칠하고, 도크에 바닷물을 채워 배를 띄운 뒤 예인선으로 안벽까지 옮겨요.'
  ui.list.innerHTML = ''
  setActions()
  await paintAndLaunch()
  startQuay()
}

function startQuay() {
  setPhase('quay')
  openNote('quay', false)
  renderQuay()
  const d = shipWorld(V(0, 10, 0))
  stage.view(V(d.x + 40, 60, d.z - 120), V(d.x, 6, d.z + 6), 2, true)
}

function renderQuay(feedback = '') {
  const pending = units.filter((u) => !u.done && !u.onboard)
  ui.title.textContent = '5. 안벽의장'
  ui.meta.textContent = `${st.quayDone}/${items.length} 품목`
  ui.text.innerHTML = pending.length
    ? `선행의장에서 넣지 못한 유닛 <b>${pending.length}개</b>는 먼저 갑판 개구부로 배 안에 반입해야 해요(선내 의장). 그다음 큰 장비를 달아요.`
    : '부두 크레인으로 무장·센서를 배에 올려 달아요. 순서는 자유예요.'
  ui.list.innerHTML = ''
  const grid = document.createElement('div')
  grid.className = 'grid'
  for (const u of pending) {
    const btn = button('', async () => {
      if (st.busy) return
      ui.fb.textContent = `${u.name} 선내 반입 중 — 블록 단계보다 오래 걸려요`
      await onboardUnit(u)
      renderQuay(`${u.name} 선내 반입 완료`)
    }, 'chip wait')
    btn.innerHTML = `<b>선내</b> ${u.name}`
    grid.append(btn)
  }
  for (const it of items) {
    const btn = button('', async () => {
      if (st.busy || it.done || pending.length) return
      ui.fb.textContent = `${it.name} 탑재 중`
      await installItem(it)
      renderQuay(`${it.name} 설치 완료`)
    }, `chip ${it.done ? 'done' : pending.length ? 'wait' : 'ready'}`)
    btn.innerHTML = `${it.name}${it.done ? ' ✓' : ''}`
    btn.disabled = it.done
    grid.append(btn)
  }
  ui.list.append(grid)
  ui.fb.textContent = feedback
  const all = st.quayDone === items.length
  setActions(button(all ? '시운전 출항' : '출항(미완 품목 감점)', startSail, all ? 'primary' : ''))
}

async function startSail() {
  if (st.busy) return
  setPhase('sail')
  ui.title.textContent = '6. 출항'
  ui.meta.textContent = ''
  ui.text.innerHTML = '예인선이 부두에서 떼어 낸 뒤, 배는 자기 힘으로 시운전 해역으로 나가요.'
  ui.list.innerHTML = ''
  setActions()
  await sail()
  report()
}

function report() {
  const s = scoreReport({ mistakes: st.mistakes, preDone: st.preDone, preTotal: units.length, placement: st.placement ?? 0, quayDone: st.quayDone, quayTotal: items.length })
  const mins = ((performance.now() - st.startedAt) / 60000).toFixed(1)
  const r = $('.report')
  r.hidden = false
  r.innerHTML = `<div class="report-in">
    <span class="tag">공정 품질</span>
    <h2>${s.total}%</h2>
    <table>
      <tr><th>탑재 순서</th><td>${s.order}/40</td><td>순서 실수 ${st.mistakes}회</td></tr>
      <tr><th>선행의장</th><td>${s.pre}/25</td><td>${st.preDone}/${units.length} 유닛을 블록 단계에서</td></tr>
      <tr><th>마지막 블록</th><td>${s.last}/20</td><td>시도 ${st.tries}회</td></tr>
      <tr><th>안벽의장</th><td>${s.quay}/15</td><td>${st.quayDone}/${items.length} 품목</td></tr>
    </table>
    <p>예상 안벽 기간 <b>${s.quayDays}일</b>(교육용 가정: 선행의장에서 빠진 유닛 1개당 +6일) · 플레이 ${mins}분</p>
    <div class="row"><button type="button" class="primary again">다시 만들기</button><a href="./hub.html">게임 센터</a></div>
  </div>`
  r.querySelector('.again').addEventListener('click', () => location.reload())
  try {
    const prev = JSON.parse(localStorage.getItem('shipyard-best-v1') || 'null')
    if (!prev || prev.total < s.total) localStorage.setItem('shipyard-best-v1', JSON.stringify({ total: s.total, at: Date.now() }))
  } catch {
    /* 저장 불가 환경 */
  }
}

// ---------- 고증 노트 ----------
function openNote(key, show = true) {
  const n = NOTES[key]
  const srcs = n.src.map((k) => `<li><a href="${SOURCES[k].url}" target="_blank" rel="noopener">${SOURCES[k].label}</a></li>`).join('')
  const yard = NOTES.yard
  $('.notes-body').innerHTML = `<h2>${n.title}</h2>${n.body.map((p) => `<p>${p}</p>`).join('')}<h3>출처(공개 자료)</h3><ul>${srcs}</ul><h2>${yard.title}</h2>${yard.body.map((p) => `<p>${p}</p>`).join('')}<ul>${yard.src.map((k) => `<li><a href="${SOURCES[k].url}" target="_blank" rel="noopener">${SOURCES[k].label}</a></li>`).join('')}</ul>`
  if (show) $('.notes').hidden = false
}
$('.notes-btn').addEventListener('click', () => {
  const map = { intro: 'yard', pre: 'pre', erect: 'erect', manual: 'manual', launch: 'launch', quay: 'quay', sail: 'quay' }
  openNote(map[st.phase] || 'yard')
})
$('.notes-close').addEventListener('click', () => ($('.notes').hidden = true))
$('.speed').addEventListener('click', (e) => {
  stage.speed = stage.speed === 1 ? 2 : stage.speed === 2 ? 4 : 1
  e.currentTarget.textContent = `${stage.speed}×`
})

const CAMS = [
  ['전경', () => [V(300, 170, 300), V(0, 0, 20)]],
  ['근경', () => [V(150, 48, -95), V(-30, 8, 22)]],
  ['골리앗', () => [V(goliath.travel.position.x + 70, 120, -110), V(goliath.travel.position.x, 50, 24)]],
  ['도크', () => [V(shipRoot.position.x + 75, 30, -70), V(shipRoot.position.x, 0, 0)]],
  ['적치장', () => [V(-10, 60, 150), V(-10, 4, 55)]],
  ['부두', () => [V(260, 50, 20), V(230, 8, 95)]],
]
function cycleCam(force = false) {
  st.cam = (st.cam + 1) % CAMS.length
  const [name, f] = CAMS[st.cam]
  const [p, t] = f()
  stage.view(p, t, 1.8, true)
  $('.cam').textContent = name
  if (force) ui.fb.textContent = `${name} 시점 — 화면을 끌어 돌리고, 두 손가락(휠)으로 확대해요.`
}
$('.cam').addEventListener('click', () => cycleCam())

// 조종 입력(버튼 누르고 있기 + 키보드)
app.querySelectorAll('.pad button').forEach((btn) => {
  const k = btn.dataset.k
  const on = (e) => {
    e.preventDefault()
    keys.add(k)
    btn.classList.add('held')
  }
  const off = () => {
    keys.delete(k)
    btn.classList.remove('held')
  }
  btn.addEventListener('pointerdown', on)
  btn.addEventListener('pointerup', off)
  btn.addEventListener('pointerleave', off)
  btn.addEventListener('pointercancel', off)
})
const keyMap = { ArrowLeft: 'xl', ArrowRight: 'xr', ArrowUp: 'zl', ArrowDown: 'zr', KeyA: 'xl', KeyD: 'xr', KeyW: 'zl', KeyS: 'down', Space: 'down', KeyQ: 'up', KeyE: 'down', ShiftLeft: 'up' }
addEventListener('keydown', (e) => {
  if (!ctl.on) return
  const k = keyMap[e.code]
  if (k) {
    keys.add(k)
    e.preventDefault()
  }
})
addEventListener('keyup', (e) => keys.delete(keyMap[e.code]))

// 3D에서 블록 누르기(탑재 단계)
const ray = new THREE.Raycaster()
canvas.addEventListener('click', (e) => {
  if (st.phase !== 'erect' || st.busy) return
  const r = canvas.getBoundingClientRect()
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), stage.camera)
  const pivots = [...blocks.values()].filter((b) => !st.erected.has(b.id)).map((b) => b.pivot)
  const hit = ray.intersectObjects(pivots, true)[0]
  let o = hit?.object
  while (o && !blocks.has(o.name)) o = o.parent
  if (o) pick(o.name)
})

// ---------- 루프 ----------
let frames = 0
function loop() {
  const { dt, raw } = stage.step()
  manualStep(raw)
  frig.updateClips()
  goliath.blink(stage.time)
  for (const s of [...sparks]) {
    s.userData.life -= raw
    s.userData.v.y -= 9.8 * raw
    s.position.addScaledVector(s.userData.v, raw)
    s.material.opacity = Math.max(0, s.userData.life)
    if (s.userData.life <= 0) {
      scene.remove(s)
      s.material.dispose()
      sparks.splice(sparks.indexOf(s), 1)
    }
  }
  if (weldLight.intensity > 0) weldLight.intensity = 250 + Math.random() * 300
  const wn = world.sea.material.normalMap
  wn.offset.x = (stage.time * 0.004) % 1
  wn.offset.y = (stage.time * 0.0025) % 1
  // 떠 있는 배의 작은 흔들림
  if (st.phase === 'quay' || st.phase === 'sail') {
    shipRoot.rotation.x = Math.sin(stage.time * 0.7) * 0.004
    shipRoot.position.y = -SHIP.T + Math.sin(stage.time * 0.9) * 0.05
  }
  if (!stage.skipRender || frames < 2) stage.render()
  frames += 1
  if (frames === 2) $('.loading').remove()
  void dt
  requestAnimationFrame(loop)
}

// 테스트·포스터용 훅
window.__yard = {
  cam: (a, b, c, d, e, f) => {
    stage.camTween = null
    stage.camera.position.set(a, b, c)
    stage.controls.target.set(d, e, f)
    stage.userAt = stage.time + 1e6
  },
  /** 검증용: 애니메이션 없이 블록을 앉힌다(n개 남김). */
  instantErect(leave = 1) {
    while (defs.length - st.erected.size > leave) {
      const id = available(st.erected).find((x) => x !== 'M') || available(st.erected)[0]
      const b = blocks.get(id)
      scene.remove(b.pivot)
      b.pivot.position.copy(b.home)
      b.pivot.rotation.set(0, 0, 0)
      fixDecals(b)
      shipRoot.add(b.pivot)
      st.erected.add(id)
    }
  },
  /** 검증용: 화면을 그리지 않고 고정 간격으로 빨리 돌린다(촬영 직전 끈다). */
  fast(on) {
    stage.skipRender = on
    stage.fixedDt = on ? 0.05 : undefined
  },
  world, frig, sail,
  stage, carry, hideSlings, startLaunch, startSail, touchDown, st, blocks, goliath, lift, pick, installUnit, paintAndLaunch, installItem, startPre, startErect, startManual, startQuay, autoErect, ctl, shipRoot, units, items, report }
intro()
requestAnimationFrame(loop)
