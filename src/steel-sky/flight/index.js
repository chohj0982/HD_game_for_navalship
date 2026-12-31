// 비행 시뮬레이션: 준비 화면 → 비행 → 착륙 결과. startFlight 하나로 본체 게임에 붙인다.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { CRAFT, LINER_IDS, SUPPORT_IDS, KT } from './craft.js'
import { Flight, tasOf, air } from './physics.js'
import { Autopilot } from './autopilot.js'
import { APT, ends, end, prefDep, prefArr, plan, dist, angle, FT } from './nav.js'
import { Sky3, TIMES, WEATHER } from './scene.js'
import { W as MW, H as MH } from './geo.js'
import { CraftView, nameOf, noteOf, specOf, srcOf } from './craftview.js'
import { buildCockpit } from './cockpit.js'
import { readout, drawOverlay } from './instruments.js'
import { buildLiner } from './airliners.js'
import { listOf, DEFAULT } from './liveries.js'
import { Input } from './input.js'
import { HeatShader } from './airflow.js'
import { limits, standard, fit, preview, PAX } from './load.js'
import { FlightAudio } from './audio.js'
import { FLIGHT_SETTINGS, FLIGHT_KEYS, flightSettings as set, keyName } from './settings.js'
import { CSS } from './style.js'
export { FLIGHT_SETTINGS, FLIGHT_KEYS, flightSettings, keyName } from './settings.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), D = 180 / Math.PI
const FIGHTERS = ['kf21', 'f15k', 'f15ex', 'f15', 'f15j', 'f15se', 'f16', 'f35', 'f22', 'rafale', 'typhoon', 'su57', 'su35', 'j20', 'a10', 'b2', 'mq9'], HELI = ['ch47', 'uh60', 'kuh', 'ah64', 'ka52']
const GROUPS = [['보잉', LINER_IDS.filter((i) => CRAFT[i].maker === 'boeing')], ['에어버스', LINER_IDS.filter((i) => CRAFT[i].maker === 'airbus')], ['전투기·폭격기', FIGHTERS], ['수송·초계', SUPPORT_IDS], ['헬리콥터', HELI]]
const STARTS = { rwy: '활주로에서 이륙', air: '순항 중', final: '착륙 직전' }
const VIEWS = ['chase', 'cockpit', 'wing', 'tower', 'fly'], VNAME = { chase: '뒤에서 보기', cockpit: '조종석', wing: '날개 창가', tower: '관제탑', fly: '지나가는 모습' }
const PICK = 'steel-sky-flight-pick'
const ton = (v) => (v >= 1e4 ? `${(v / 1000).toFixed(0)} t` : v >= 1000 ? `${(v / 1000).toFixed(1)} t` : `${Math.round(v)} kg`)
const html = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild }

/** 비행 시뮬레이션 시작. frame(dt)를 매 프레임 불러 준다. scene·camera는 안에서 관리한다. */
export function startFlight(o) { return new Sim3(o) }

class Sim3 {
  constructor({ renderer, canvas, ui, quality = 1, level = quality >= 1 ? 2 : 1, onExit = () => {}, pick, setup }) {
    Object.assign(this, { r: renderer, canvas, onExit, shared: setup }); this.high = quality >= 1; this.level = level
    this.keepR = { tm: renderer.toneMapping, ex: renderer.toneMappingExposure, ac: renderer.autoClear }
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.pick = { craft: 'b738', liv: {}, dep: 'RKPK', arr: 'RKPC', load: {}, start: 'rwy', time: 'day', wx: 'clear', grp: 0 }
    try { Object.assign(this.pick, JSON.parse(localStorage.getItem(PICK) ?? '{}')) } catch { /* 저장소 없음 */ }
    Object.assign(this.pick, pick)
    if (!CRAFT[this.pick.craft]) this.pick.craft = 'b738'
    this.root = html(`<div class="fs"><style>${CSS}</style><canvas class="ov"></canvas><div class="fs-fly" hidden></div><div class="fs-lay"></div><div class="fs-fade"></div><div class="fs-load" role="status"><b>비행 준비 중</b><i></i><span>실제 지형과 공항을 펼치고 있어요</span></div></div>`)
    ui.append(this.root)
    this.ov = this.$('.ov'); this.g = this.ov.getContext('2d'); this.fly = this.$('.fs-fly'); this.lay = this.$('.fs-lay')
    this.touch = matchMedia('(pointer:coarse)').matches; this.root.classList.toggle('touch', this.touch)
    this.cam = new THREE.PerspectiveCamera(58, 1, 1, 420000); this.cam2 = new THREE.PerspectiveCamera(58, 1, 0.03, 30)
    this.t = 0; this.acc = 0; this.mode = 'load'; this.view = 'chase'; this.warp = 1; this.look = { y: 0, p: 0.12, z: 1, idle: 9 }; this.shake = 0; this.range = 40000; this.slow = 0
    this.input = new Input(canvas, { act: (k) => this.act(k), look: (x, y) => { this.look.y -= x; this.look.p += y; this.look.idle = 0 }, zoom: (k) => { this.look.z = clamp(this.look.z * k, 0.35, 5); this.look.idle = 0 } })
    this.unset = set.on((id) => this.onSet(id))
    this.resize(innerWidth, innerHeight)
    this.ready = this.boot().catch((e) => { console.error(e); this.$('.fs-load').innerHTML = '<b>비행 화면을 열지 못했어요</b><span>새로고침한 뒤 다시 시도해 주세요.</span><button>돌아가기</button>'; this.$('.fs-load button').onclick = () => this.exit() })
  }
  $(q) { return this.root.querySelector(q) }
  bar(k) { this.$('.fs-load i').style.setProperty('--w', `${k * 100}%`) }

  async boot() {
    const sky = this.sky = new Sky3(this.r, { high: this.high, level: this.level })
    await sky.load((k) => this.bar(k)); if (this.dead) return
    sky.scene.add(this.cam)
    sky.lampMat.uniforms.uPx.value = this.r.getPixelRatio()
    // 땅 그림자
    const sm = new THREE.ShadowMaterial({ opacity: 0.5, color: 0x05070a }); sm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-min(.03,length(mvPosition.xyz)*3e-6)),1.);') }
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sm); this.shade.rotation.x = -Math.PI / 2; this.shade.receiveShadow = true; this.shade.renderOrder = -20; sky.scene.add(this.shade)
    // 하늘길 고리
    this.gates = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.045, 8, 44), new THREE.MeshBasicMaterial({ color: 0x7dffd0, transparent: true, opacity: 0.75, depthWrite: false }), 14); this.gates.frustumCulled = false; this.gates.renderOrder = 10; this.gates.count = 0; sky.scene.add(this.gates)
    this.pass1 = new RenderPass(sky.scene, this.cam); this.scene2 = new THREE.Scene(); this.pass2 = new RenderPass(this.scene2, this.cam2); this.pass2.clear = false; this.pass2.clearDepth = true
    this.sun2 = new THREE.DirectionalLight(0xffffff, 1); this.fill2 = new THREE.HemisphereLight(0xe8f0f8, 0x6b6256, 1); this.scene2.add(this.sun2, this.sun2.target, this.fill2)
    this.bar(0.95); await new Promise((q) => setTimeout(q)); if (this.dead) return
    this.templates(); this.applySky(); this.composerUp()
    this.$('.fs-load').remove(); this.menu()
  }

  /** 주기장에 세워 둘 비행기 네 종 */
  templates() {
    const real = set.get('real'), list = real ? [['b738', 'ke'], ['a20n', 'bx'], ['b738', '7c'], ['a21n', 'oz'], ['b738', 'lj']] : [['b738', 'hb'], ['a20n', 'gg'], ['a21n', 'db']]
    this.park?.forEach((p) => p.l.dispose()); for (const A of this.sky.apts?.values() ?? []) { A.parked?.removeFromParent(); A.parked = null }
    this.park = list.slice(0, this.high ? 5 : 3).map(([id, k]) => { const l = buildLiner(CRAFT[id], k, { hi: false, real }); l.pose({ gear: 1, n1: 0 }); l.root.traverse((q) => { if (q.isMesh) q.castShadow = false }); return { l, c: CRAFT[id] } })
  }
  parkAt(A) {
    const g = A.parked = new THREE.Group(), P = A.p, mx = P.rwy.reduce((s, r) => s + r.p[0] + r.p[2], 0) / P.rwy.length / 2, mz = P.rwy.reduce((s, r) => s + r.p[1] + r.p[3], 0) / P.rwy.length / 2
    const st = [...A.stands].sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz)), n = this.high ? 22 : 8
    st.slice(0, n).forEach((s, i) => { if (i % 5 === 4) return; const t = this.park[(i * 7 + P.id.charCodeAt(3)) % this.park.length], m = t.l.root.clone(); m.position.set(s.x - s.dx * t.c.L * 0.5, t.c.h, s.z - s.dz * t.c.L * 0.5); m.rotation.y = Math.atan2(-s.dz, s.dx); g.add(m) })
    A.g.add(g)
  }

  applySky() {
    const s = this.sky; s.setTime(this.pick.time, this.pick.wx); this.scene2.environment = s.env.texture; this.scene2.environmentIntensity = this.pick.time === 'night' ? 0.35 : 0.8
    this.sun2.color.copy(s.sun.color); this.sun2.intensity = s.sun.intensity * 0.8; this.fill2.intensity = { day: 1.7, dusk: 0.7, night: 0.12 }[this.pick.time]; this.r.toneMappingExposure = s.exposure
    this.ck?.setNight(s.T.night)
    if (this.f) { this.f.wind.set(WEATHER[this.pick.wx].wind[0], 0, WEATHER[this.pick.wx].wind[1]); this.f.turb = WEATHER[this.pick.wx].turb }
  }
  composerUp() {
    this.comp?.dispose(); this.comp = null
    if (!this.high || !set.get('bloom') || this.slow > 1) return
    const pr = this.r.getPixelRatio(), t = new THREE.WebGLRenderTarget(this.w * pr, this.h * pr, { type: THREE.HalfFloatType, samples: 4 })
    const c = this.comp = new EffectComposer(this.r, t); c.setPixelRatio(pr); c.setSize(this.w, this.h)
    c.addPass(this.pass1); this.heat = new ShaderPass(HeatShader); this.heat.enabled = false; c.addPass(this.heat); c.addPass(this.pass2)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.w / 2, this.h / 2), 0.26, 0.5, 1.5); c.addPass(this.bloom); c.addPass(new OutputPass())
  }
  resize(w, h) {
    this.w = w; this.h = h; const k = Math.min(devicePixelRatio || 1, 2); this.ov.width = w * k; this.ov.height = h * k; this.ok = k
    this.cam.aspect = this.cam2.aspect = w / h; if (this.sky?.lampMat) this.sky.lampMat.uniforms.uPx.value = this.r.getPixelRatio()
    if (this.comp) { this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(w, h) }
    if (this.map) this.mapSize()
  }

  // ---- 준비 화면 ----
  menu() {
    this.mode = 'menu'; this.view = 'chase'; this.warp = 1; this.fly.hidden = true; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, 9999, 9999); this.audio?.dispose(); this.audio = null; this.closeMap()
    this.setup(); this.look = { y: 2.35, p: 0.1, z: 1, idle: 0 }
    this.drawMenu()
  }
  save() { try { localStorage.setItem(PICK, JSON.stringify(this.pick)) } catch { /* 저장소 없음 */ } }
  drawMenu() {
    const p = this.pick, c = CRAFT[p.craft], real = set.get('real'), scr = this.$('.fs-list')?.scrollTop ?? 0
    const opt = (l, v) => l.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('')
    const A = Object.values(APT).map((a) => [a.id, a.name]), livs = !c.ext && c.cls === 'airliner' ? listOf(c.id, c.maker, real, set.get('anyLiv')).map(([k, a]) => [k, a.name]) : null
    this.lay.innerHTML = ''
    const m = html(`<section class="fs-menu" aria-label="비행 준비"><header><h2>비행 시뮬레이션</h2><span><button data-x="set">설정</button> <button data-x="exit">처음으로</button></span></header>
      <div class="fs-tabs" role="group" aria-label="기종 갈래">${GROUPS.map(([n], i) => `<button data-g="${i}" aria-pressed="${i === p.grp}">${n}</button>`).join('')}</div>
      <div class="fs-list" role="group" aria-label="기종">${GROUPS[p.grp][1].map((id) => `<button data-c="${id}" aria-pressed="${id === p.craft}">${nameOf(CRAFT[id])}</button>`).join('')}</div>
      <p class="fs-info">${noteOf(c)}</p>
      <details class="fs-sp"${this.specOpen ? ' open' : ''}><summary>공개 제원 보기</summary><dl>${specOf(c).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${srcOf(c) ? `<a href="${srcOf(c)}" target="_blank" rel="noopener">제원 출처: 위키백과(영문)</a>` : ''}</details>
      <button class="fs-ld" data-x="load">${this.loadLine()}</button>
      <div class="fs-form">
        ${livs ? `<label style="grid-column:1/-1">항공사<select data-s="liv">${opt(livs, this.livKey())}</select></label>` : ''}
        <label>출발 공항<select data-s="dep">${opt(A, p.dep)}</select></label><label>도착 공항<select data-s="arr">${opt(A, p.arr)}</select></label>
        </div><div class="fs-form t"><label>시작 위치<select data-s="start">${opt(Object.entries(STARTS), p.start)}</select></label><label>시간<select data-s="time">${opt(Object.entries(TIMES).map(([k, v]) => [k, v.name]), p.time)}</select></label>
        <label>날씨<select data-s="wx">${opt(Object.entries(WEATHER).map(([k, v]) => [k, v.name]), p.wx)}</select></label>
      </div>
      <div class="fs-start"><button class="go" data-x="go">직접 조종하기</button><button data-x="auto">자동항법으로 가기</button></div>
      <p class="fs-credit">지형 AWS Terrain Tiles · 위성사진 Copernicus Sentinel-2, ESA WorldCover 2021(CC BY 4.0) · 공항 OurAirports, © OpenStreetMap contributors(ODbL), Overture Maps. 항공사 이름과 도장은 각 회사의 상표이며 이 게임과 제휴 관계가 아니에요.</p></section>`)
    this.lay.append(m); this.$('.fs-list').scrollTop = scr
    this.$('.fs-sp').ontoggle = (e) => { this.specOpen = e.target.open }
    m.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return
      if (b.dataset.g) { p.grp = +b.dataset.g; if (!GROUPS[p.grp][1].includes(p.craft)) p.craft = GROUPS[p.grp][1][0]; this.save(); this.setup(); this.drawMenu(); this.$(`[data-g="${p.grp}"]`).focus({ preventScroll: true }) }
      if (b.dataset.c) { p.craft = b.dataset.c; this.save(); this.setup(); this.drawMenu(); this.$(`[data-c="${p.craft}"]`).focus({ preventScroll: true }) }
      const x = b.dataset.x; if (x === 'exit') this.exit(); if (x === 'go') this.begin(false); if (x === 'auto') this.begin(true); if (x === 'set') this.settings(() => this.drawMenu()); if (x === 'load') this.loads()
    }
    m.onchange = (e) => { const k = e.target.dataset.s; if (!k) return; const v = e.target.value; if (k === 'liv') p.liv[p.craft] = v; else p[k] = v; if (k === 'dep' && p.arr === v) p.arr = v === 'RKPK' ? 'RKPC' : 'RKPK'; if (k === 'arr' && p.dep === v) p.dep = v === 'RKPK' ? 'RKPC' : 'RKPK'; this.save(); if (k === 'time' || k === 'wx') this.applySky(); else this.setup(); this.drawMenu(); this.$(`[data-s="${k}"]`)?.focus({ preventScroll: true }) }
  }
  /** 고른 기종의 연료·승객·화물 */
  loadOf(c = CRAFT[this.pick.craft]) { return fit(c, { ...standard(c), ...this.pick.load[c.id] }, 'fuel').load }
  loadLine() { const c = CRAFT[this.pick.craft], l = this.loadOf(c), m = limits(c), v = preview(c, l); return `<b>연료${m.pax ? '·승객' : ''}${m.cargo ? '·화물' : ''} 싣기</b><span>연료 ${Math.round(l.fuel / m.fuel * 100)}%${m.pax ? `, ${l.pax}명` : ''}${m.cargo ? `, 화물 ${ton(l.cargo)}` : ''} · 무게 ${ton(v.mass)}</span>` }
  loads() {
    const c = CRAFT[this.pick.craft], m = limits(c); let l = this.loadOf(c)
    const row = (k, n, max, step) => `<div class="s"><label for="ld-${k}">${n}<small class="v-${k}"></small></label><input id="ld-${k}" data-k="${k}" type="range" min="${k === 'pos' ? -1 : 0}" max="${max}" step="${step}"></div>`
    const d = this.card(`<h3>${nameOf(c)}에 싣기</h3><div class="fs-set one">${row('fuel', '연료', m.fuel, m.fuel > 3e4 ? 500 : 50)}${m.pax ? row('pax', '승객', m.pax, 1) : ''}${m.cargo ? row('cargo', '화물', m.cargo, m.cargo > 9000 ? 250 : 50) : ''}${m.pax || m.cargo ? row('pos', '짐을 싣는 자리', 1, 0.1) : ''}</div><div class="fs-bar"><i></i><b></b></div><dl class="ld"></dl><p class="ldm" role="status"></p><div class="g"><button class="go" data-x="ok">이대로 싣기</button><button data-x="std">기본값으로</button></div>`)
    const show = (cut) => {
      const v = preview(c, l); d.querySelectorAll('input').forEach((i) => { i.value = l[i.dataset.k] })
      const T = { fuel: `${ton(l.fuel)} (${Math.round(l.fuel / m.fuel * 100)}%)`, pax: `${l.pax}명 / ${m.pax}석, ${ton(l.pax * PAX)}`, cargo: `${ton(l.cargo)} / ${ton(m.cargo)}`, pos: Math.abs(l.pos) < 0.15 ? '가운데' : `${Math.abs(l.pos) > 0.6 ? '많이 ' : '조금 '}${l.pos < 0 ? '앞으로. 기수가 무거워 천천히 들려요' : '뒤로. 기수가 가볍게 들리고 예민해져요'}` }
      for (const k of Object.keys(T)) { const e = d.querySelector(`.v-${k}`); if (e) e.textContent = T[k] }
      d.querySelector('.fs-bar i').style.width = `${v.mass / v.mtow * 100}%`; d.querySelector('.fs-bar b').textContent = `이륙 무게 ${ton(v.mass)} / 최대 ${ton(v.mtow)}`
      d.querySelector('.ld').innerHTML = c.heli ? `<dt>날 수 있는 시간</dt><dd>약 ${Math.floor(v.hours)}시간 ${Math.round(v.hours % 1 * 60)}분</dd><dt>가장 빠른 상승</dt><dd>초당 ${v.climb.toFixed(1)} m</dd>` : `<dt>기수를 드는 속도</dt><dd>${v.vr} 노트</dd><dt>이륙 활주 거리</dt><dd>약 ${Math.round(v.run / 10) * 10} m</dd>${c.ab ? `<dt>에프터버너를 켜면</dt><dd>약 ${Math.round(preview(c, l, 0, true).run / 10) * 10} m</dd>` : ''}<dt>갈 수 있는 거리</dt><dd>약 ${Math.round(v.range / 10) * 10} km</dd><dt>착륙 접근 속도</dt><dd>${v.vref} 노트</dd>`
      d.querySelector('.ldm').textContent = cut ? '최대이륙중량을 넘지 않는 만큼만 실었어요.' : ''
    }
    d.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; const r = fit(c, { ...l, [k]: +e.target.value }, k); l = r.load; show(r.cut) })
    d.addEventListener('click', (e) => { const x = e.target.closest('[data-x]')?.dataset.x; if (x === 'std') { l = standard(c); show() } if (x === 'ok') { this.pick.load[c.id] = l; this.save(); this.setup(); this.drawMenu(); this.$('.fs-ld')?.focus({ preventScroll: true }) } })
    show()
  }
  livKey() { const c = CRAFT[this.pick.craft], L = listOf(c.id, c.maker, set.get('real'), set.get('anyLiv')).map(([k]) => k), v = this.pick.liv[c.id]; return L.includes(v) ? v : L.includes(DEFAULT[c.id]) ? DEFAULT[c.id] : L[0] }

  /** 고른 대로 비행기를 놓는다 */
  setup() {
    const p = this.pick, c = CRAFT[p.craft], geo = this.sky.geo, floor = (x, z) => geo.floor(x, z)
    const key = c.ext ? c.id : `${c.id}/${this.livKey()}/${set.get('real')}`
    if (this.vkey !== key) { this.cv?.dispose(); this.cv = new CraftView(c, this.livKey(), { high: this.high, real: set.get('real') }); this.sky.scene.add(this.cv.root); if (this.cv.flow) this.sky.scene.add(this.cv.flow.world); this.vkey = key }
    if (this.ck?.id !== c.id) { this.ck?.dispose(); if (this.ck) this.scene2.remove(this.ck.root); this.ck = null }
    const f = this.f = new Flight(c, (x, z) => geo.ground(x, z), this.loadOf(c)), ap = this.ap = new Autopilot(f)
    // 바람을 안고 뜨고 내린다: 옆바람 날씨가 아니면 기본 활주로
    const dep = prefDep(p.dep), arr = prefArr(p.arr)
    const R = plan(dep, arr, c, { floor }); ap.setRoute(R); ap.copilot = set.get('copilot')
    if (p.start === 'rwy') { f.place({ x: dep.x + Math.sin(dep.hdg) * (c.heli ? 300 : 45 + c.L / 2), z: dep.z - Math.cos(dep.hdg) * (c.heli ? 300 : 45 + c.L / 2), y: dep.el, hdg: dep.hdg }); f.in.brake = 1 } else if (p.start === 'air') {
      const a = R.wps[0], b = R.wps[1], y = Math.max(R.cruise * 0.85, floor(a.x, a.z) + 600), h = Math.atan2(b.x - a.x, -(b.z - a.z))
      f.place({ x: a.x, z: a.z, y, hdg: h, V: c.heli ? c.cruise : Math.min(tasOf(Math.min(c.climb, y < 3000 ? 250 : 999) * KT, air(y)), c.mach * air(y).a), air: true }); ap.setRoute(R, 1); ap.from = { x: a.x, z: a.z }
    } else {
      const d = c.heli ? 2500 : 11000, u = { x: Math.sin(arr.hdg), z: -Math.cos(arr.hdg) }, y = arr.el + c.h + (d + 300) * Math.tan(3 / D)
      f.place({ x: arr.x - u.x * d, z: arr.z - u.z * d, y, hdg: arr.hdg, V: c.heli ? c.cruise * 0.7 : (f.c.vref + 12) * KT, air: true, gamma: c.heli ? 0 : -0.052 }); f.in.gear = true; f.gear = 1; if (!c.heli) { f.in.flap = f.flap = 2 }
      ap.setRoute(R, R.wps.length - 1); ap.from = { x: arr.x - u.x * 17000, z: arr.z - u.z * 17000 }; ap.phase = 'approach'
    }
    this.applySky(); f.derive()
    if (!f.wow && !c.heli) { for (let i = 0; i < 3; i += 1) f.step(1 / 240); f.in.thr = f.n1 = clamp(f.thrForForce(f.D + f.c.mass * 9.8 * f.v.y / f.V), 0.1, 0.9); ap.managed = true }
    this.over = null; this.touchE = null; this.result = null; this.took = !f.wow; this.minAgl = 9e9; this.called = f.agl / FT; this.gateList = null; this.snap = true; this.crashT = 0; this.man = 0; this.step1 = 0
    this.homeDep = dep; this.homeArr = arr; this.cv.flow?.clear(); this.super = 0; this.boomed = null; this.lowF = false
  }

  begin(auto) {
    this.setup(); this.save(); const c = this.f.c
    if (!this.ck) { this.ck = buildCockpit(c, { high: this.high }); this.ck.id = c.id; this.scene2.add(this.ck.root); this.ck.setNight(this.sky.T.night) }
    this.audio = new FlightAudio(c); this.audio.start()
    this.lay.innerHTML = ''; this.mode = 'fly'; this.paused = false; this.warp = 1; this.setView('chase'); this.look = { y: 0, p: 0.12, z: 1, idle: 9 }
    if (set.get('tilt')) this.input.startTilt()
    if (auto) this.ap.nav(); else if (!this.f.wow && !c.heli) this.ap.athr = true
    this.panel = !this.touch; this.flyUi(); this.canvas.focus?.()
  }

  // ---- 비행 중 화면 ----
  flyUi() {
    const u = this.fly, t = this.touch, c = this.f.c; u.hidden = false; this.root.classList.toggle('lefty', set.get('lefty'))
    const k = (id) => (t ? '' : `<small>${keyName(set.key(id))}</small>`)
    u.innerHTML = `<div class="fs-top"><button data-a="pause">메뉴</button><button data-a="view" class="v">시점</button><button data-a="map">지도</button><button data-a="panel" class="pn">자동조종</button></div>
      <div class="fs-time"><button data-a="slow" aria-label="시간 느리게">−</button><button class="w" data-a="fast" aria-label="시간 빠르게">1배속</button></div>
      <div class="fs-coach" role="status" hidden></div>
      <div class="fs-act">${c.heli ? '' : `<button data-a="gear" class="gr">바퀴${k('gear')}</button><button data-a="flapUp">플랩 −${k('flapUp')}</button><button data-a="flapDn" class="fl">플랩 +${k('flapDn')}</button>${c.ab ? `<button data-a="ab" class="ab">에프터<br>버너${k('ab')}</button>` : ''}<button data-a="spoil" class="sp">감속판${k('spoil')}</button><button data-a="rev" class="rv">역추력${k('rev')}</button>`}<button data-h="brake" class="bk">브레이크${k('brake')}</button></div>
      <div class="fs-ap" role="group" aria-label="자동조종 패널"><div class="m"><button data-a="ap" class="a1">오토<br>파일럿</button><button data-a="nav" class="a2">자동<br>항법</button><button data-a="athr" class="a3">자동<br>추력</button></div>
        ${[['spd', '속도'], ['hdg', '방위'], ['alt', '고도'], ['vs', '상승률']].map(([i, n]) => `<div class="r"><span>${n}</span><button data-n="${i}" data-d="-1" aria-label="${n} 내리기">−</button><output class="o-${i}"></output><button data-n="${i}" data-d="1" aria-label="${n} 올리기">+</button></div>`).join('')}
        <div class="m" style="grid-template-columns:1fr 1fr"><button data-a="land">자동 착륙</button><button data-a="spdauto" class="a4">속도 자동</button></div></div>
      <div class="fs-thr" role="slider" tabindex="0" aria-label="추력" aria-valuemin="0" aria-valuemax="100"><span>${c.heli ? '상승' : '추력'}</span><i></i><b></b></div>
      ${t ? '<div class="fs-stick" aria-label="조종 스틱"><i></i></div><div class="fs-rud" aria-label="방향타"><i>방향타</i></div>' : `<div class="fs-keys"><span><kbd>←↑↓→</kbd> 조종간 <kbd>${keyName(set.key('thrUp'))}</kbd><kbd>${keyName(set.key('thrDn'))}</kbd> 추력 <kbd>${keyName(set.key('yawL'))}</kbd><kbd>${keyName(set.key('yawR'))}</kbd> 방향타</span><span>끌어서 둘러보기 · 휠로 확대 · <kbd>${keyName(set.key('steer'))}</kbd> 마우스 조종</span></div>`}`
    u.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) { this.act(b.dataset.a); if (!t) b.blur() } }
    const bk = u.querySelector('.bk'); bk.onpointerdown = (e) => { bk.setPointerCapture(e.pointerId); this.input.touchBrake = true }; bk.onpointerup = bk.onpointercancel = () => { this.input.touchBrake = false }
    // 값 바꾸기: 누르고 있으면 빨라진다
    u.querySelectorAll('[data-n]').forEach((b) => { const go = () => { this.dial(b.dataset.n, +b.dataset.d, n); n += 1; w = Math.max(45, w * 0.86); id = setTimeout(go, w) }; let id, w, n; b.onpointerdown = () => { w = 330; n = 0; clearTimeout(id); go() }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(id); b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); this.dial(b.dataset.n, +b.dataset.d, 0) } } })
    const thr = u.querySelector('.fs-thr'), pull = (e) => { const r = thr.getBoundingClientRect(); this.setThr(clamp((r.bottom - e.clientY - 8) / (r.height - 16), 0, 1)) }
    thr.onpointerdown = (e) => { thr.setPointerCapture(e.pointerId); this.thrOn = true; pull(e) }; thr.onpointermove = (e) => { if (this.thrOn) pull(e) }; thr.onpointerup = thr.onpointercancel = () => { this.thrOn = false }
    if (t) {
      const s = u.querySelector('.fs-stick'), n = s.firstElementChild, mv = (e) => { const r = s.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.82), y = (e.clientY - r.top - R) / (R * 0.82); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } this.input.stick = { x, y }; this.input.last = 'touch'; n.style.transform = `translate(${x * R * 0.7}px,${y * R * 0.7}px)` }
      s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); this.st0 = true; mv(e) }; s.onpointermove = (e) => { if (this.st0) mv(e) }; s.onpointerup = s.onpointercancel = () => { this.st0 = false; this.input.stick = null; n.style.transform = '' }
      const d = u.querySelector('.fs-rud'), q = d.firstElementChild, md = (e) => { const r = d.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.32), -1, 1); this.input.rud = x; q.style.transform = `translateX(${x * r.width * 0.28}px)` }
      d.onpointerdown = (e) => { d.setPointerCapture(e.pointerId); this.rd0 = true; md(e) }; d.onpointermove = (e) => { if (this.rd0) md(e) }; d.onpointerup = d.onpointercancel = () => { this.rd0 = false; this.input.rud = null; q.style.transform = '' }
      this.input.last = 'touch'
    }
    this.el = { coach: u.querySelector('.fs-coach'), ap: u.querySelector('.fs-ap'), thrI: thr.querySelector('i'), thrB: thr.querySelector('b'), thr }
    this.uiT = 0; this.sync()
  }
  setThr(v) { const f = this.f; if (this.ap.on && this.ap.athr) return; if (this.ap.athr) { this.ap.athr = false; f.ap = null; this.say2('자동 추력을 끄고 직접 조절해요') } f.in.thr = v }

  dial(k, d, n) {
    const ap = this.ap, s = ap.sel, f = this.f, big = n > 12 ? 10 : 1
    if (k === 'spd') { if (ap.managed) { s.spd = Math.round((ap.spd ?? f.ias) / 5) * 5; ap.managed = false } s.spd = clamp(s.spd + d * 5 * (big > 1 ? 2 : 1), 60, f.c.vmo ?? 170); if (!ap.athr) ap.athr = true }
    if (k === 'hdg') { if (ap.lat !== 'hdg') { s.hdg = Math.round(f.track * D) / D; ap.lat = 'hdg'; if (ap.ver === 'vnav' || ap.ver === 'gs') { ap.ver = 'alt'; s.alt = Math.round(f.p.y / FT / 100) * 100 } } s.hdg = ((s.hdg + d * (big > 1 ? 5 : 1) / D) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) }
    if (k === 'alt') { if (ap.ver === 'vnav' || ap.ver === 'gs') s.alt = Math.round((ap.route ? Math.min(ap.route.cruise, f.p.y) : f.p.y) / FT / 500) * 500; if (ap.ver !== 'vs') ap.ver = 'alt'; s.alt = clamp(s.alt + d * 100 * (big > 1 ? 5 : 1), 200, f.c.ceil ?? 41000) }
    if (k === 'vs') { if (ap.ver !== 'vs') { s.vs = Math.round(f.v.y / FT * 60 / 100) * 100; if (ap.ver !== 'alt') s.alt = Math.round(f.p.y / FT / 100) * 100; ap.ver = 'vs' } s.vs = clamp(s.vs + d * 100, -6000, 12000); if (s.vs > 0 && s.alt * FT < f.p.y) s.alt = f.c.ceil; if (s.vs < 0 && s.alt * FT > f.p.y) s.alt = 1000 }
    this.uiT = 0
  }

  act(k) {
    if (this.mode !== 'fly') { if (k === 'pause' && this.mode === 'menu' && this.lay.querySelector('.fs-card')) this.lay.querySelector('[data-x="close"]')?.click(); return }
    const f = this.f, ap = this.ap, I = f.in
    if (k === 'pause') { if (this.map) this.closeMap(); else if (this.lay.children.length) { if (!this.result && !this.crashT) this.resume() } else this.pause(); return }
    if (k === 'map') { if (this.map) this.closeMap(); else this.openMap(); return }
    if (this.paused || this.crashT) return
    if (k === 'view') this.setView(VIEWS[(VIEWS.indexOf(this.view) + 1) % VIEWS.length], true)
    else if (k === 'cockpit') this.setView(this.view === 'cockpit' ? 'chase' : 'cockpit', true)
    else if (k === 'panel') { this.panel = !this.panel; if (this.touch && this.panel) this.say2('') } else if (k === 'gear') { if (f.wow) this.say2('땅에서는 바퀴를 올릴 수 없어요'); else if (!I.gear && f.ias > 285 && f.c.fbw !== 'fighter') this.say2('너무 빨라요. 270노트 아래에서 바퀴를 내리세요'); else I.gear = !I.gear } else if (k === 'flapDn' && !f.c.heli) { if (I.flap < 2 && f.ias > (f.c.vclean ?? 0) * 1.35) this.say2(`너무 빨라요. ${Math.round(f.c.vclean * 1.3)}노트 아래에서 플랩을 내리세요`); else I.flap = Math.min(2, I.flap + 1) } else if (k === 'flapUp' && !f.c.heli) I.flap = Math.max(0, I.flap - 1)
    else if (k === 'ab') this.burner()
    else if (k === 'spoil') I.spoil = I.spoil ? 0 : 1
    else if (k === 'rev') { if (f.wow) I.rev = !I.rev; else this.say2('역추력은 땅에 닿은 뒤에만 쓸 수 있어요') } else if (k === 'ap') { if (ap.on) this.apOff(); else if (f.wow) { ap.takeoff(); this.say2('자동 이륙을 시작해요') } else { if (ap.lat === 'nav' && !ap.route) ap.lat = 'hdg'; if (ap.ver === 'vnav' && ap.lat !== 'nav') ap.ver = 'alt'; ap.lat = 'hdg'; ap.ver = 'alt'; ap.engage(true); ap.path0 = null; this.say2('지금 방위와 고도를 지켜요') } } else if (k === 'nav') { if (ap.on && ap.lat === 'nav') { ap.lat = 'hdg'; ap.sel.hdg = f.track; ap.ver = 'alt'; ap.sel.alt = Math.round(f.p.y / FT / 100) * 100; this.say2('자동항법을 끄고 지금 방위를 지켜요') } else this.navOn() } else if (k === 'land') { this.approach(); } else if (k === 'spdauto') { ap.managed = !ap.managed; if (!ap.managed) ap.sel.spd = Math.round(f.ias) } else if (k === 'athr') { ap.athr = !ap.athr; if (!ap.athr && f.ap) f.ap.thr = undefined; if (!ap.athr && !ap.on) f.ap = null } else if (k === 'fast' || k === 'slow') this.setWarp(k === 'fast' ? (this.warp >= 16 ? 1 : this.warp * 2) : Math.max(1, this.warp / 2))
    else if (k === 'steer') { const L = ['off', 'point', 'drag'], n = L[(L.indexOf(set.get('steer')) + 1) % 3]; set.set('steer', n); this.say2({ off: '마우스 조종을 껐어요', point: '마우스 위치로 조종해요. 아래로 내리면 기수가 올라가요', drag: '왼쪽 단추로 끌어서 조종해요. 둘러보기는 오른쪽 단추예요' }[n]) }
    this.uiT = 0
  }
  /** 에프터버너: 달린 기종만. 켜면 추력 레버도 끝까지 민다 */
  burner() {
    const f = this.f, I = f.in; if (!f.c.ab) return this.say2(f.c.heli || f.c.cls === 'airliner' ? '이 기종에는 에프터버너가 없어요' : `${nameOf(f.c)}에는 에프터버너가 없어요`)
    if (f.load.fuel <= 0) return this.say2('연료가 없어요')
    I.ab = !I.ab; if (I.ab) { if (!(this.ap.on && this.ap.athr)) { this.ap.athr = false; if (!this.ap.on) f.ap = null; I.thr = 1 } this.say2('에프터버너를 켰어요. 추력이 크게 늘고 연료가 빠르게 줄어요') } else this.say2('에프터버너를 껐어요')
  }
  setWarp(n) { if (n > 1 && !this.ap.on) { this.say2('시간 빠르게는 오토파일럿으로 날 때만 쓸 수 있어요'); n = 1 } this.warp = n }
  apOff(why) { this.ap.engage(false); this.ap.athr = this.ap.athr && !this.f.wow && !this.f.c.heli; this.setWarp(1); this.audio?.beep([[880, 0.12, 0.05], [660, 0.12, 0.05], [880, 0.12]]); this.say2(why ?? '오토파일럿을 껐어요. 이제 직접 조종해요') }
  /** 지금 자리에서 경로를 다시 짜서 따라간다 */
  navOn() { const ap = this.ap, f = this.f; if (f.wow) { ap.nav(); this.say2('자동으로 이륙해서 목적지까지 가요'); return } if (!(ap.route && ap.wp && Math.abs(ap.xte ?? 9e9) < 3000 && ap.on)) this.replan(ap.route?.via ?? []); ap.path0 = null; ap.nav(); this.say2(`${APT[this.homeArr.apt].name}까지 자동항법으로 가요`) }
  replan(via) {
    const f = this.f, ap = this.ap, geo = this.sky.geo, W = ap.route?.wps ?? []
    if (!via.length && !f.wow && W.length && W[ap.leg]?.kind === 'rwy' && Math.abs(ap.xte ?? 0) < 400) return
    const R = f.wow ? plan(this.homeDep, this.homeArr, f.c, { via, floor: (x, z) => geo.floor(x, z) }) : plan(null, this.homeArr, f.c, { via, at: { x: f.p.x, z: f.p.z }, floor: (x, z) => geo.floor(x, z) }); R.via = via
    ap.setRoute(R); ap.path0 = null; this.gateList = null
  }
  approach() { const ap = this.ap, f = this.f; if (f.wow) return this.say2('이륙한 뒤에 쓸 수 있어요'); this.replan([]); ap.nav(); ap.path0 = null; this.say2(`${APT[this.homeArr.apt].name} ${this.homeArr.id} 활주로로 자동 착륙해요`) }
  say2(t) { this.msg = t; this.msgT = 4 }

  setView(v, say) {
    this.view = v; this.look.y = 0; this.look.p = v === 'chase' ? 0.12 : 0; this.look.z = 1; this.snap = true; this.flyP = null
    this.cv.inside(v === 'cockpit'); this.pass2.enabled = v === 'cockpit'; if (say) this.say2(VNAME[v])
  }
  pause() { this.paused = true; this.card(`<h3>잠시 멈춤</h3><p>${nameOf(this.f.c)}, ${APT[this.homeDep.apt].name}에서 ${APT[this.homeArr.apt].name}까지</p><div class="g"><button class="go" data-x="resume">이어서 날기</button><button data-x="set">조작·화면 설정</button><button data-x="again">처음 위치에서 다시</button><button data-x="menu">다른 비행 고르기</button><button data-x="exit">비행 끝내기</button></div>`) }
  resume() { this.lay.innerHTML = ''; this.paused = false }
  card(h, wide) {
    this.lay.innerHTML = ''; const c = html(`<section class="fs-card${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${h}</section>`); this.lay.append(c)
    c.addEventListener('click', (e) => { const x = e.target.closest('[data-x]')?.dataset.x; if (x === 'resume') this.resume(); if (x === 'again') this.begin(this.wasAuto); if (x === 'menu') this.menu(); if (x === 'exit') this.exit(); if (x === 'set') this.settings(() => this.pause()); if (x === 'on') { this.result = 'seen'; this.resume() } if (x === 'turn') { const p = this.pick; [p.dep, p.arr] = [p.arr, p.dep]; p.start = 'rwy'; this.begin(false) } })
    c.querySelector('.go')?.focus({ preventScroll: true }); return c
  }

  // ---- 설정 ----
  settings(back) {
    if (this.shared) return this.shared() // 게임 전체가 함께 쓰는 설정 화면
    const G = [...new Set(FLIGHT_SETTINGS.map((s) => s.group))]
    const row = (s) => { const v = set.get(s.id), id = `fs-${s.id}`; return `<div class="s"><label for="${id}">${s.name}${s.note ? `<small>${s.note}</small>` : ''}</label>${s.type === 'range' ? `<input id="${id}" type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}">` : s.type === 'select' ? `<select id="${id}">${s.options.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('')}</select>` : `<button id="${id}" aria-pressed="${v}">${v ? '켬' : '끔'}</button>`}</div>` }
    const c = this.card(`<h3>조작·화면 설정</h3><div class="fs-set">${G.map((g) => `<h4>${g}</h4>${FLIGHT_SETTINGS.filter((s) => s.group === g).map(row).join('')}`).join('')}</div>
      <h4 style="margin:0;color:var(--a);font-size:14px">키 바꾸기</h4><p style="font-size:14px;color:#b9c6cf">바꿀 동작을 누른 뒤 새 키를 누르세요.</p><div class="fs-bind">${FLIGHT_KEYS.map((k) => `<button data-k="${k.id}">${k.name}<kbd>${keyName(set.key(k.id))}</kbd></button>`).join('')}</div>
      <p style="font-size:14px;color:#b9c6cf">게임패드: 왼쪽 스틱 조종간, 오른쪽 스틱 둘러보기, RT·LT 추력, RB·LB 방향타, A 브레이크, B 바퀴, X 감속판, Y 시점, 십자키 위 오토파일럿, 아래 자동항법, 왼쪽·오른쪽 플랩</p>
      <div class="g"><button class="go" data-x="close">완료</button><button data-x="reset">처음 값으로</button></div>`, true)
    c.scrollTop = 0
    c.addEventListener('input', (e) => { const id = e.target.id?.slice(3), s = FLIGHT_SETTINGS.find((q) => q.id === id); if (s) set.set(id, s.type === 'range' ? +e.target.value : e.target.value) })
    c.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return
      const s = FLIGHT_SETTINGS.find((q) => `fs-${q.id}` === b.id)
      if (s) { const v = !set.get(s.id); set.set(s.id, v); if (s.id === 'tilt' && v) this.input.startTilt().then((ok) => { if (!ok) { set.set('tilt', false); b.textContent = '사용 못 함'; b.setAttribute('aria-pressed', false) } }); b.setAttribute('aria-pressed', v); b.textContent = v ? '켬' : '끔' }
      if (b.dataset.k) { c.querySelectorAll('.wait').forEach((q) => q.classList.remove('wait')); b.classList.add('wait'); b.querySelector('kbd').textContent = '키를 누르세요'; this.input.capture = (code) => { if (code !== 'Escape' || b.dataset.k === 'pause') set.bind(b.dataset.k, code); c.querySelectorAll('[data-k]').forEach((q) => { q.classList.remove('wait'); q.querySelector('kbd').textContent = keyName(set.key(q.dataset.k)) }) } }
      if (b.dataset.x === 'close') { this.input.capture = null; this.lay.innerHTML = ''; if (this.mode === 'fly') this.flyUi(); back() } if (b.dataset.x === 'reset') { set.reset(); this.settings(back) }
    })
  }
  /** 메뉴나 안내 창이 떠 있는가 */
  get menuOn() { return this.lay.childElementCount > 0 }
  onSet(id) { if (id === 'tilt' && this.shared && set.get('tilt')) this.input.startTilt().then((ok) => { if (!ok) set.set('tilt', false) }); if (id === 'bloom' || id === 'all') this.composerUp(); if (id === 'copilot' && this.ap) this.ap.copilot = set.get('copilot'); if ((id === 'real' || id === 'all') && this.sky?.apts) { this.templates(); if (this.mode === 'menu') this.setup() } }

  // ---- 지도 ----
  openMap() {
    const m = this.map = html('<section class="fs-map" aria-label="지도"><canvas></canvas><div class="b"><button data-m="clear">경유지 지우기</button><button data-m="me">내 위치</button><button class="go" data-m="x">닫기</button></div><p>지도를 누르면 경유지가 생기고, 공항을 누르면 목적지가 바뀌어요.</p></section>'); this.root.insertBefore(m, this.lay)
    const c = m.querySelector('canvas'), f = this.f; this.mg = c.getContext('2d'); this.mv = { x: f.p.x, z: f.p.z, k: Math.min(this.w, this.h) / 150000 }; this.mapSize(); this.mapHold = !this.ap.on
    if (this.ap.route) { const W = [...this.ap.route.wps, f.p], x0 = Math.min(...W.map((q) => q.x)), x1 = Math.max(...W.map((q) => q.x)), z0 = Math.min(...W.map((q) => q.z)), z1 = Math.max(...W.map((q) => q.z)); this.mv = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, k: Math.min(this.w / (x1 - x0 + 40000), this.h / (z1 - z0 + 50000)) } }
    m.onclick = (e) => { const x = e.target.closest('[data-m]')?.dataset.m; if (x === 'x') this.closeMap(); if (x === 'me') { this.mv.x = f.p.x; this.mv.z = f.p.z } if (x === 'clear') this.replan([]) }
    const P = new Map(); let moved = 0
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0 }
    c.onpointermove = (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (P.size === 2) { const [a, b] = [...P.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); p[0] = e.clientX; p[1] = e.clientY; const d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0 > 5) this.mv.k = clamp(this.mv.k * d1 / d0, 0.0008, 0.12); moved = 99; return } moved += Math.hypot(dx, dy); if (moved > 7) { this.mv.x -= dx / this.mv.k; this.mv.z -= dy / this.mv.k } p[0] = e.clientX; p[1] = e.clientY }
    c.onpointerup = (e) => { P.delete(e.pointerId); if (moved > 7) return; const x = this.mv.x + (e.clientX - this.w / 2) / this.mv.k, z = this.mv.z + (e.clientY - this.h / 2) / this.mv.k; const a = Object.values(APT).find((q) => Math.hypot(q.x - x, q.z - z) * this.mv.k < 26); if (a) { this.homeArr = prefArr(a.id); this.replan(this.ap.route?.via ?? []) } else this.replan([...(this.ap.route?.via ?? []), { x, z }].slice(-6)) }
    c.onpointercancel = (e) => P.delete(e.pointerId)
    c.onwheel = (e) => { e.preventDefault(); const k = clamp(this.mv.k * Math.exp(-e.deltaY * 0.0014), 0.0008, 0.12), x = (e.clientX - this.w / 2), y = (e.clientY - this.h / 2); this.mv.x += x / this.mv.k - x / k; this.mv.z += y / this.mv.k - y / k; this.mv.k = k }
    m.querySelector('.go').focus({ preventScroll: true })
  }
  mapSize() { const c = this.map.querySelector('canvas'); c.width = this.w * this.ok; c.height = this.h * this.ok }
  closeMap() { this.map?.remove(); this.map = null; this.mapHold = false }
  drawMap() {
    const g = this.mg, { x, z, k } = this.mv, w = this.w, h = this.h, P = (a, b) => [w / 2 + (a - x) * k, h / 2 + (b - z) * k], f = this.f
    g.setTransform(this.ok, 0, 0, this.ok, 0, 0); g.fillStyle = '#0a1c2c'; g.fillRect(0, 0, w, h); const [a, b] = P(-MW / 2, -MH / 2); g.imageSmoothingQuality = 'high'; g.globalAlpha = 0.9; g.drawImage(this.sky.mapImg, a, b, MW * k, MH * k); g.globalAlpha = 1
    const T = (t, X, Y, c = '#fff', s = 14) => { g.font = `600 ${s}px "IBM Plex Sans KR","Malgun Gothic",sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(4,10,16,.85)'; g.strokeText(t, X, Y); g.fillStyle = c; g.fillText(t, X, Y) }
    const R = this.ap.route
    if (R) { g.strokeStyle = 'rgba(4,10,16,.7)'; for (const [l, c] of [[6, 'rgba(4,10,16,.6)'], [3, '#ff7bf3']]) { g.lineWidth = l; g.strokeStyle = c; g.beginPath(); g.moveTo(...P(f.p.x, f.p.z)); for (let i = this.ap.leg; i < R.wps.length; i += 1) g.lineTo(...P(R.wps[i].x, R.wps[i].z)); g.stroke() } R.wps.forEach((q, i) => { if (i < this.ap.leg || q.kind === 'rwy') return; const [X, Y] = P(q.x, q.z); g.fillStyle = q.kind === 'via' ? '#ffcf5e' : '#ff7bf3'; g.beginPath(); g.arc(X, Y, 5, 0, 7); g.fill(); T(q.n, X + 10, Y, '#fff', 12.5) }) }
    for (const q of Object.values(APT)) { const [X, Y] = P(q.x, q.z), on = q.id === this.homeArr.apt; for (const r of q.rwy) { g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, 60 * k); g.beginPath(); g.moveTo(...P(q.x + r.p[0], q.z + r.p[1])); g.lineTo(...P(q.x + r.p[2], q.z + r.p[3])); g.stroke() } g.strokeStyle = on ? '#38f07a' : '#5fd8ff'; g.lineWidth = 2.5; g.beginPath(); g.arc(X, Y, on ? 13 : 9, 0, 7); g.stroke(); T(q.name + (on ? ' (목적지)' : ''), X + 18, Y, on ? '#7dffae' : '#c9f1ff') }
    const [X, Y] = P(f.p.x, f.p.z); g.save(); g.translate(X, Y); g.rotate(f.hdg); g.fillStyle = '#ffb454'; g.strokeStyle = '#10181e'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -15); g.lineTo(4, -3); g.lineTo(15, 5); g.lineTo(4, 4); g.lineTo(3, 11); g.lineTo(7, 14); g.lineTo(-7, 14); g.lineTo(-3, 11); g.lineTo(-4, 4); g.lineTo(-15, 5); g.lineTo(-4, -3); g.closePath(); g.fill(); g.stroke(); g.restore()
    if (R) { const d = this.ap.togo(); T(`남은 거리 ${(d / 1000).toFixed(0)} km`, 16, 28, '#fff', 16); if (f.gs > 30) T(`약 ${Math.max(1, Math.round(d / f.gs / 60))}분 뒤 도착`, 16, 52, '#fff', 15) }
  }

  // ---- 매 프레임 ----
  frame(dt) {
    if (this.dead || this.mode === 'load' || !this.f) return
    const raw = dt; dt = Math.min(dt, 0.05); this.t += dt
    const f = this.f, ap = this.ap
    // 너무 느리면 후처리를 끈다
    if (this.comp && this.mode === 'fly' && raw < 0.4) { this.ft = (this.ft ?? 0.016) * 0.97 + raw * 0.03; this.fc = (this.fc ?? 0) + 1; if (this.fc > 240 && this.ft > 0.045) { this.slow = 2; this.composerUp() } }
    const st = this.st = this.input.read(dt), run = this.mode === 'fly' && !this.paused && !this.mapHold && !this.crashT
    if (run) this.fly1(dt, st); else if (this.mode === 'fly' && this.crashT) { this.crashT += dt; if (this.crashT > 1.5 && !this.lay.children.length) this.crashCard() }
    this.look.idle += dt
    const sky = this.sky, night = sky.T.night
    this.cv.root.visible = true
    this.cv.frame(f, run ? dt : 0, this.t, night, this.cam)
    this.camera(dt, st)
    const c = this.cam; c.updateMatrixWorld(); sky.frame(c, f.p, f.agl + c.position.y * 0, this.t, dt)
    this.air3(run ? dt * this.warp : 0)
    for (const A of sky.apts.values()) if (!A.parked) { this.parkAt(A); break }
    const R = this.cv.radius * 1.25; sky.shadow(R); const gy = f.gnd.y - f.p.y, sun = sky.u.uSun.value
    const low = -gy < 500 && f.gnd.kind !== 'water'; this.shade.visible = low; if (low) { this.shade.position.set(0, gy + 0.03, 0); this.shade.scale.setScalar(R * 14); void sun } sky.sun.castShadow = true
    if (!low) sky.sr = sky.sr
    this.shadeFar(gy)
    this.gate()
    const RO = this.ro = readout(f, ap)
    if (this.view === 'cockpit' && this.ck && this.mode === 'fly') { this.ck.frame(f, ap, RO, { x: st.x, y: st.y, range: this.range }, dt); const q = QI.copy(f.q).invert(); this.sun2.position.copy(sun).applyQuaternion(q).multiplyScalar(10); this.cam2.quaternion.copy(this.headQ); this.cam2.position.copy(this.headP); this.cam2.fov = c.fov; this.cam2.updateProjectionMatrix() }
    const inside = this.view === 'cockpit' && this.mode === 'fly' && this.ck; this.pass2.enabled = !!inside
    if (this.comp) this.comp.render(dt); else { this.r.autoClear = true; this.r.render(sky.scene, c); if (inside) { this.r.autoClear = false; this.r.clearDepth(); this.r.render(this.scene2, this.cam2); this.r.autoClear = true } }
    this.audio?.frame(f, { inside, near: inside ? 1 : clamp(60 / (c.position.length() + 10), 0.12, 1) * (this.hush ? 0.02 : 1), paused: !run, cam: c.position, right: (this.earR ??= new THREE.Vector3()).setFromMatrixColumn(c.matrixWorld, 0), hush: this.hush, warp: this.warp, dt, rain: WEATHER[this.pick.wx].rain ?? 0 })
    if (this.mode === 'fly') this.hud(dt)
    if (this.map) this.drawMap()
  }
  /** 공기 흐름, 구름 속, 아지랑이, 소닉붐 */
  air3(dt) {
    const f = this.f, s = this.sky, u = s.u, c = this.cam, W = WEATHER[this.pick.wx], fl = this.cv.flow, on = set.get('flow') && this.view !== 'cockpit'
    const h = clamp(W.hum + 0.35 * s.inK + (s.dens > 0.002 ? 0.2 : 0) + (f.p.y < 2500 ? 0.04 : 0), 0, 1)
    const S = this.fs ??= { sky: new THREE.Color(), wind: f.wind }; Object.assign(S, { p: f.p, q: f.q, V: f.V, mach: f.mach, alt: f.p.y, T: f.at.T, rho: f.at.rho, CL: f.CL ?? 0, alpha: f.wow ? 0 : f.alpha ?? 0, h, abl: f.abl, n1: f.n1, flap: Math.min(1, f.flap), wind: f.wind, cam: c, sun: u.uSunC.value, sunI: u.uSunI.value, amb: u.uAmb.value, sunDir: u.uSun.value, night: s.T.night }); S.sky.copy(u.uZen.value).lerp(u.uHor.value, 0.6)
    if (fl) { fl.world.visible = !!set.get('flow'); fl.frame(S, dt, this.t); fl.body.visible = this.view !== 'cockpit'; if (!on && fl.vap) fl.vap.visible = false }
    if (this.heat) { this.heat.enabled = !!(on && fl && f.n1 > 0.1 && !f.c.prop && fl.heat(this.heat.uniforms, S, c, this.w, this.h)); this.heat.uniforms.uT.value = this.t % 60 }
    f.turb = W.turb + s.inK * 0.9
    // 기체와 카메라 사이의 안개
    const m = this.mist ??= (() => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uC: u.uLayC, uK: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `uniform vec3 uC; uniform float uK,uT; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float r=length(v), a=atan(v.y,v.x); float k=n(vec2(a*3.,log(r+.05)*2.4-uT*3.))*.6+n(vec2(a*7.,log(r+.05)*4.-uT*5.))*.4; gl_FragColor=vec4(uC,uK*(.72+.5*k)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` })); q.frustumCulled = false; q.renderOrder = 40; s.scene.add(q); return q })()
    const k = s.dens > 0 ? (1 - Math.exp(-s.dens * Math.min(90, this.view === 'cockpit' ? 60 : c.position.length()))) * 0.85 : 0; m.visible = k > 0.02; m.material.uniforms.uK.value = Math.min(0.92, k); m.material.uniforms.uT.value = (m.material.uniforms.uT.value + dt * f.V / 90) % 900
    this.sonic()
  }
  /** 소닉붐은 원뿔 모양 충격파가 듣는 사람을 지나는 순간에 들린다. 그 전에는 아무 소리도 나지 않는다 */
  sonic() {
    const f = this.f, out = this.view === 'fly' || this.view === 'tower', M = f.mach; this.hush = false
    if (this.mode !== 'fly') return
    if (M > 1.02 && !this.super) { this.super = 1; if (!out) this.say2('음속을 넘었어요. 소닉붐은 우리가 지나간 뒤 땅에 있는 사람에게 들려요') } else if (M < 0.97) this.super = 0
    if (!out || M <= 1.01) { this.boomed = null; return }
    const c = this.cam.position, v = QV.copy(f.v).normalize(), s = -c.dot(v), r = Math.sqrt(Math.max(0, c.lengthSq() - s * s)), in1 = s > 0 && s * Math.tan(Math.asin(1 / M)) >= r
    if (in1 && this.boomed === false) { const k = clamp(1.3 - r / 5000, 0.25, 1); this.audio?.boom(k, clamp(f.c.L / f.V * 2.2, 0.05, 0.16)); this.shake = Math.max(this.shake, 0.9 * k); this.say2('소닉붐이에요. 기체가 먼저 지나가고 충격파가 뒤따라와요') }
    this.boomed = in1; this.hush = !in1
  }
  /** 땅에서 멀수록 그림자 판을 해 방향으로 옮겨 그림자를 붙잡는다 */
  shadeFar(gy) { const s = this.sky.sun, d = this.sky.u.uSun.value; if (!this.shade.visible) return; const k = -gy / Math.max(0.12, d.y); this.shade.position.x = -d.x * k; this.shade.position.z = -d.z * k; s.shadow.camera.far = this.cv.radius * 1.25 * 7 + k; s.shadow.camera.updateProjectionMatrix(); this.shade.material.opacity = 0.52 * clamp(1.4 + gy / 420, 0, 1) * (1 - this.sky.T.night * 0.75) }

  fly1(dt, st) {
    const f = this.f, ap = this.ap, I = f.in
    // 사람이 조종간을 크게 움직이면 오토파일럿이 풀린다
    if (ap.on) { const m = Math.abs(st.x) > 0.4 || Math.abs(st.y) > 0.4; this.man = m ? this.man + dt : 0; if (this.man > 0.22) this.apOff('조종간을 움직여서 오토파일럿이 풀렸어요'); this.wasAuto = true }
    if (!ap.on) { I.roll = st.x; I.pitch = st.y; I.yaw = st.r; I.brake = f.c.heli && f.wow ? 1 : Math.max(st.brake, f.wow && f.gs < 1 && I.thr < 0.2 ? 1 : 0); I.move = st.y !== 0 } else { I.roll = I.pitch = I.yaw = 0 }
    if (st.thr) { if (ap.athr && !ap.on) { ap.athr = false; f.ap = null; this.say2('자동 추력을 끄고 직접 조절해요') } if (!ap.on || !ap.athr) I.thr = clamp(I.thr + st.thr * dt * 0.55, 0, 1) }
    const n = Math.max(1, Math.round(this.warp)), steps = Math.max(1, Math.round(dt * n / (1 / 120)))
    this.acc += dt * n; const h = 1 / 120; let i = 0
    while (this.acc >= h && i < steps + 4) { this.acc -= h; i += 1; if (i % 2) ap.update(h * 2); f.step(h); if (f.over) break; if (ap.done) break }
    if (this.acc > 0.1) this.acc = 0
    this.range = f.agl > 3000 ? 74080 : ap.togo() < 30000 ? 18520 : 37040
    for (const e of f.events.splice(0)) this.onTouch(e)
    if (!f.wow && f.agl > 20) { if (!this.took) { this.took = true } this.touchE = f.agl > 60 ? null : this.touchE }
    if (ap.on && this.warp > 1 && (ap.ver === 'gs' || ap.phase === 'takeoff') && f.agl < 260) this.warp = 1
    if (this.gearWas !== I.gear) { if (this.gearWas != null) this.audio?.thump(0.25); this.gearWas = I.gear }
    this.warnings(dt)
    if (f.over) this.crash()
    else if (this.touchE && f.wow && f.gs < (f.c.heli ? 0.6 : 2.2) && !this.result && this.took) this.landed()
    this.shake = Math.max(0, this.shake - dt * 1.6)
    if (f.wow) this.shake = Math.max(this.shake, Math.min(0.12, f.gs / 700) * (f.gnd.kind === 'pave' ? 1 : 4)); if (f.stall) this.shake = Math.max(this.shake, 0.35)
  }
  onTouch(e) {
    this.shake = clamp(e.sink * 0.22, 0.1, 1); this.audio?.touch(clamp(e.sink * 0.25, 0.15, 0.9), !this.f.c.heli && this.f.gs > 15); const r = this.homeArr; if (!this.took) return
    const E = Object.keys(APT).flatMap((a) => ends(a)).map((q) => { const dx = e.x - q.x, dz = e.z - q.z; return { q, along: dx * Math.sin(q.hdg) - dz * Math.cos(q.hdg), off: dx * Math.cos(q.hdg) + dz * Math.sin(q.hdg) } }).filter((q) => q.along > -60 && q.along < q.q.len && Math.abs(q.off) < 45 && Math.abs(angle(q.q.hdg - this.f.hdg)) < 1.2)[0]
    if (!this.touchE || e.sink > this.touchE.sink) this.touchE = { ...e, on: E, auto: this.ap.on, bounce: (this.touchE?.bounce ?? 0) + 1 }; void r
  }
  landed() {
    const e = this.touchE, f = this.f, fpm = Math.round(e.sink / FT * 60); this.result = 'show'; this.warn = ''; this.msgT = 0
    let s = 100; s -= clamp((fpm - 180) / 6, 0, 55); if (e.on) { s -= clamp((Math.abs(e.on.off) - 3) * 2.2, 0, 22); if (!f.c.heli) s -= clamp((Math.abs(e.on.along - 420) - 260) / 22, 0, 20) } else if (!f.c.heli) s -= 40; s = Math.round(clamp(s, 5, 100))
    const word = !e.on && !f.c.heli ? '활주로 밖이지만 무사히 섰어요' : fpm < 130 ? '깃털처럼 내려앉았어요' : fpm < 260 ? '아주 부드러운 착륙이에요' : fpm < 480 ? '무난한 착륙이에요' : fpm < 750 ? '조금 거친 착륙이에요' : '승객이 모두 깼어요'
    const place = e.on ? `${APT[e.on.q.apt].name} ${e.on.q.id} 활주로` : '공항 밖'
    this.paused = true
    this.card(`<h3>${e.auto ? '자동 착륙 완료' : `착륙 점수 ${s}점`}</h3><p>${word}</p><dl><dt>내린 곳</dt><dd>${place}</dd><dt>닿을 때 내려간 속도</dt><dd>분당 ${fpm} 피트</dd>${e.on ? `<dt>활주로 가운데에서</dt><dd>${Math.abs(e.on.off).toFixed(1)} m ${e.on.off > 0 ? '오른쪽' : '왼쪽'}</dd><dt>활주로 끝에서</dt><dd>${Math.round(e.on.along)} m 지점</dd>` : ''}<dt>닿을 때 속도</dt><dd>${Math.round(e.ias)} 노트</dd></dl><div class="g"><button class="go" data-x="turn">돌아가는 비행</button><button data-x="again">다시 하기</button><button data-x="on">그대로 더 날기</button><button data-x="menu">다른 비행 고르기</button></div>`)
  }
  crash() {
    const f = this.f; this.setWarp(1); this.shake = 1
    if (!set.get('damage')) { const y = f.gnd.y + 400, h = f.hdg; f.over = null; f.place({ x: f.p.x, z: f.p.z, y: Math.max(y, this.sky.geo.floor(f.p.x, f.p.z) + 300), hdg: h, V: f.c.heli ? 40 : f.c.vclean * 1.15 * KT, air: true }); this.ap.engage(false); if (!f.c.heli) this.ap.athr = true; this.snap = true; this.say2('부딪힌 자리 위에서 이어서 날아요'); return }
    this.crashT = 0.01; this.audio?.crash(); this.$('.fs-fade').style.opacity = 0.55; this.why = f.over.why
  }
  crashCard() { this.$('.fs-fade').style.opacity = 0; this.card(`<h3>비행이 끝났어요</h3><p>${this.why}</p><div class="g"><button class="go" data-x="again">다시 하기</button><button data-x="menu">다른 비행 고르기</button></div>`) }

  warnings(dt) {
    { const f = this.f, m = limits(f.c), k = f.load.fuel / m.fuel, min = f.load.fuel / Math.max(1e-4, f.flow) / 60; if (f.load.fuel <= 0) { if (this.lowF !== 2) { this.lowF = 2; this.audio?.beep([[500, 0.3, 0.1], [500, 0.3]], 0.2); this.say2(f.c.heli ? '연료가 떨어졌어요. 자동 회전으로 내려가요. 평평한 곳에 앉으세요' : '연료가 떨어져 엔진이 멈췄어요. 활공으로 내려가요') } } else if (!this.lowF && !f.wow && (k < 0.06 || min < 6)) { this.lowF = 1; this.audio?.beep([[740, 0.15, 0.08], [740, 0.15]], 0.15); this.say2(`연료가 ${Math.max(1, Math.round(min))}분쯤 남았어요`) } }
    const f = this.f, a = this.audio, ra = f.agl / FT, c = f.c; this.wT = (this.wT ?? 0) - dt; this.warn = ''
    if (!f.wow) {
      if (f.stall) { this.warn = '실속이에요. 조종간을 앞으로 밀고 추력을 올리세요'; if (this.wT < 0) { a?.beep([[420, 0.18, 0.04], [420, 0.18]], 0.18); a?.say('Stall'); this.wT = 1.6 } } else if (!c.heli) {
        const T = 11, g = this.sky.geo, app = this.ap.togo() < 14000 || (f.gear > 0.9 && f.in.flap > 0)
        let hit = false; for (const k of [0.4, 0.7, 1]) { const x = f.p.x + f.v.x * T * k, z = f.p.z + f.v.z * T * k; if (Math.max(0, g.height(x, z)) > f.p.y + f.v.y * T * k - (app ? -1e9 : 25)) hit = true }
        if (hit && f.airTime > 20) { this.warn = '앞에 땅이 있어요. 기수를 올리세요'; if (this.wT < 0) { a?.beep([[600, 0.15], [900, 0.2, 0.05], [600, 0.15], [900, 0.2]], 0.16); a?.say('Terrain. Pull up'); this.wT = 2.4 } } else if (ra < 900 && f.v.y < -1.5 && f.gear < 0.5 && f.ias < c.vref * 1.35 && c.fbw) { this.warn = '바퀴가 올라가 있어요'; if (this.wT < 0) { a?.say('Too low. Gear'); this.wT = 3 } } else if (ra < 1500 && ra > 60 && f.v.y / FT * 60 < -1300 - ra * 1.1) { this.warn = '너무 빨리 내려가고 있어요'; if (this.wT < 0) { a?.say('Sink rate'); this.wT = 2.6 } } else if (f.ias > (c.vmo + 8)) { this.warn = '너무 빨라요. 추력을 줄이세요'; if (this.wT < 0) { a?.beep([[1200, 0.08, 0.06], [1200, 0.08, 0.06], [1200, 0.08]], 0.1); this.wT = 1.2 } }
      }
      if (f.v.y < -0.3) for (const h of [1000, 500, 200, 100, 50, 40, 30, 20, 10]) if (ra <= h && this.called > h) { a?.say(h === 200 ? 'Minimums' : h === 20 && c.maker === 'airbus' && !c.ext ? 'Twenty. Retard' : { 1000: 'One thousand', 500: 'Five hundred', 100: 'One hundred', 50: 'Fifty', 40: 'Forty', 30: 'Thirty', 20: 'Twenty', 10: 'Ten' }[h]); break }
    }
    this.called = f.wow ? 0 : ra
  }

  /** 초보자에게 지금 할 일을 한 줄로 */
  coach() {
    const f = this.f, c = f.c, I = f.in, ap = this.ap, K = (id) => (this.input.last === 'touch' ? '' : this.input.pads && this.input.last === 'pad' ? '' : ` <kbd>${keyName(set.key(id))}</kbd>`), inv = set.get('invert')
    const pull = this.input.last === 'touch' ? '스틱을 아래로 살짝 당기세요' : `조종간을 당기세요 <kbd>${keyName(set.key(inv ? 'down' : 'up'))}</kbd>`
    const d = ap.togo(), arr = APT[this.homeArr.apt].name
    if (ap.on) { const w = ap.wp; if (ap.phase === 'takeoff') return '자동 이륙 중이에요'; if (ap.phase === 'land') return '착륙했어요. 자동으로 멈추고 있어요'; if (ap.lat !== 'nav') return `방위 ${String(Math.round(ap.sel.hdg * D) % 360).padStart(3, '0')}도, 고도 ${Math.round(ap.sel.alt)}피트로 가요. 자동항법을 켜면 ${arr}까지 데려다줘요${K('nav')}`; if (ap.ver === 'gs' || ap.ver === 'flare') return `${arr} ${this.homeArr.id} 활주로로 자동 착륙 중이에요`; return w ? `다음은 ${w.n}, ${arr}까지 ${Math.round(d / 1000)}km${this.warp === 1 && f.agl > 900 ? `. 시간을 빠르게 할 수 있어요${K('fast')}` : ''}` : '' }
    if (c.heli) { if (f.wow) return I.thr < 0.5 ? `상승 레버를 절반 위로 올리세요${K('thrUp')}` : '떠오르고 있어요'; return d < 2500 ? '속도를 줄이고 레버를 조금씩 내려 앉으세요' : `스틱을 앞으로 밀면 나아가요. 자동항법으로 갈 수도 있어요${K('nav')}` }
    if (f.wow) {
      if (this.touchE && this.took) return f.gs > 3 ? `브레이크를 밟으세요${K('brake')}. 역추력도 써 보세요${K('rev')}` : ''
      if (f.ias > c.vr) return `지금이에요. ${pull}`
      if (I.thr < 0.8) return `추력을 끝까지 올리세요${K('thrUp')}`
      return `활주로 가운데를 지키며 달려요. ${c.vr}노트가 되면 ${pull}`
    }
    const ra = f.agl
    if (I.gear && this.took && f.v.y > 1.5 && ra > 12 && d > 20000) return `떴어요. 바퀴를 올리세요${K('gear')}`
    if (I.flap > 0 && f.v.y > 0 && ra > 150 && f.ias > c.v2 + 14 && d > 30000) return `플랩을 올리세요${K('flapUp')}`
    if (d < 24000) {
      if (ra < 14) return '추력을 줄이고 기수를 살짝 들어 부드럽게 내려앉으세요'
      if (!I.gear) return `바퀴를 내리세요${K('gear')}`
      if (I.flap < 2) return f.ias > c.vclean * 1.3 ? `속도를 ${Math.round(c.vclean * 1.25)}노트 아래로 줄이세요${K('thrDn')}` : `플랩을 내리세요${K('flapDn')}`
      const R = this.ro, dv = f.ias - c.vref; if (!ap.athr && dv > 22) return `조금 빨라요. ${c.vref + 5}노트로 줄이세요`; if (!ap.athr && dv < -6) return '느려요. 추력을 올리세요'
      if (R?.gsDev > 0.8) return '활주로보다 높아요. 조금 더 내려가세요'; if (R?.gsDev < -0.8) return '너무 낮아요. 조금 올라가세요'
      if (R?.loc > 0.5) return '활주로가 오른쪽에 있어요'; if (R?.loc < -0.5) return '활주로가 왼쪽에 있어요'
      return '좋아요. 활주로 끝을 향해 그대로 내려가세요'
    }
    if (d < 45000) return `${arr}에 가까워졌어요. 고도와 속도를 천천히 줄이세요`
    return `${set.get('gates') ? '초록 고리를 따라가거나 ' : ''}자동항법을 켜 보세요${K('nav')}`
  }

  hud(dt) {
    this.uiT -= dt; this.msgT = Math.max(0, (this.msgT ?? 0) - dt)
    const compact = this.h < 480 || this.w < 700, show = !this.map && !this.lay.children.length
    this.hudN = (this.hudN ?? 0) + 1
    if (this.hudN % 2 === 0 || !show) {
      const g = this.g; g.setTransform(this.ok, 0, 0, this.ok, 0, 0); g.clearRect(0, 0, this.w, this.h)
      const ext = this.f.c.ext && this.view === 'cockpit', want = !(compact && this.panel) && show && !this.crashT && (this.view === 'cockpit' ? ext && this.look.p < 0.26 || compact : this.view === 'chase' && set.get('hud'))
      if (want) { const f = this.f, c = this.cam, V = new THREE.Vector3(), proj = (yaw, el) => { const h = f.hdg + yaw; V.set(Math.sin(h) * Math.cos(el), Math.sin(el), -Math.cos(h) * Math.cos(el)).multiplyScalar(1000).add(c.position).project(c); return V.z > 1 ? null : [(V.x + 1) / 2 * this.w, (1 - V.y) / 2 * this.h] }
        drawOverlay(g, this.w, this.h, f, this.ap, this.ro, { mode: ext ? 'hud' : 'out', proj: ext || this.look.y === 0 ? proj : null, compact, top: this.w < 760 && this.h > this.w ? 62 : 10 }) }
    }
    if (this.uiT <= 0) { this.uiT = 0.12; this.sync(show) }
  }
  sync(show = true) {
    const f = this.f, ap = this.ap, e = this.el, q = (s) => this.fly.querySelector(s), press = (s, v) => { const b = q(s); if (b && b.getAttribute('aria-pressed') !== String(!!v)) b.setAttribute('aria-pressed', !!v) }, txt = (el, t) => { if (el && el.innerHTML !== t && el._t !== t) { el.innerHTML = t; el._t = t } }
    this.fly.style.visibility = show ? '' : 'hidden'; e.ap.hidden = !this.panel
    press('.pn', this.panel); press('.a1', ap.on); press('.a2', ap.on && ap.lat === 'nav'); press('.a3', ap.athr); press('.a4', ap.managed); press('.gr', f.in.gear); press('.sp', f.in.spoil > 0); press('.ab', f.in.ab); press('.rv', f.in.rev); press('.fl', f.in.flap > 0)
    q('.gr')?.classList.toggle('mid', f.gear > 0.02 && f.gear < 0.98)
    if (q('.fl')) txt(q('.fl'), `플랩 ${f.c.flapNames[f.in.flap]}${this.touch ? '' : `<small>${keyName(set.key('flapDn'))}</small>`}`)
    const o = (k, t, a) => { const el = q(`.o-${k}`); txt(el, t); el.classList.toggle('auto', !!a) }
    o('spd', ap.managed ? `자동 ${ap.spd ? Math.round(ap.spd) : ''}` : Math.round(ap.sel.spd), ap.managed); o('hdg', ap.on && ap.lat === 'nav' ? '경로' : String(Math.round(ap.sel.hdg * D) % 360).padStart(3, '0'), ap.on && ap.lat === 'nav')
    o('alt', ap.on && (ap.ver === 'vnav' || ap.ver === 'gs' || ap.ver === 'flare') ? (ap.ver === 'vnav' ? '경로' : '착륙') : Math.round(ap.sel.alt), ap.on && ap.ver !== 'alt' && ap.ver !== 'vs'); o('vs', ap.ver === 'vs' ? Math.round(ap.sel.vs) : '자동', ap.ver !== 'vs')
    const t = f.ap?.thr ?? f.in.thr; e.thrI.style.height = `${t * 100}%`; e.thrB.style.bottom = `${6 + t * 88}%`; e.thrB.textContent = Math.round(t * 100); e.thr.classList.toggle('hot', f.abl > 0.05); e.thr.setAttribute('aria-valuenow', Math.round(t * 100))
    txt(q('.w'), `${this.warp}배속`)
    const line = this.warn || (this.msgT > 0 ? this.msg : set.get('coach') ? this.coach() : ''); e.coach.hidden = !line; e.coach.classList.toggle('warn', !!this.warn); txt(e.coach, line || '')
  }

  /** 하늘길 고리: 경로 위에 일정한 간격으로 */
  gate() {
    const f = this.f, ap = this.ap, G = this.gates, on = set.get('gates') && this.mode === 'fly' && !ap.on && ap.route && !f.c.heli && this.view !== 'tower'
    if (!on) { G.count = 0; return }
    if (!this.gateList || this.gateLeg !== ap.leg) {
      this.gateLeg = ap.leg; const W = ap.route.wps, L = [], pts = [ap.leg === 0 && this.homeDep ? { x: this.homeDep.fx, z: this.homeDep.fz } : ap.from, ...W.slice(ap.leg)], fake = { f: { p: { x: 0, z: 0 }, c: f.c }, route: ap.route, leg: 0 }
      let run = 0; const y0 = ap.leg === 0 ? this.homeDep.el : null
      for (let i = 1; i < pts.length; i += 1) { const a = pts[i - 1], b = pts[i], l = dist(a, b), fin = b.kind === 'rwy', gap = fin ? 1500 : i === 1 && y0 != null ? 2200 : 5000; for (let s = gap * 0.6; s < l - (fin ? 900 : 0); s += gap) { const x = a.x + (b.x - a.x) * s / l, z = a.z + (b.z - a.z) * s / l; fake.f.p.x = x; fake.f.p.z = z; fake.leg = ap.leg + i - 1; let y = Math.min(ap.route.cruise, Autopilot.prototype.profile.call(fake)); if (y0 != null) y = Math.min(y, y0 + 60 + (run + s) * 0.085); y = Math.max(y, this.sky.geo.floor(x, z) + (fin ? 0 : 250)); L.push({ x, y, z, h: Math.atan2(b.x - a.x, -(b.z - a.z)), r: fin ? Math.max(38, f.c.span * 0.75) : Math.max(110, f.c.span * 1.6) }) } run += l }
      this.gateList = L
    }
    // 이미 지난 고리는 뺀다
    let n = 0; const fx = f.v.x, fz = f.v.z, m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0)
    for (const g of this.gateList) { if (n >= 14) break; const dx = g.x - f.p.x, dz = g.z - f.p.z, d = Math.hypot(dx, dz); if (g.done) continue; if (d < g.r * 1.4 || (dx * fx + dz * fz < 0 && d < 3000)) { g.done = true; continue } if (d > 32000) continue; const s = g.r * (1 + d / 9000 * 0.25); m.compose(new THREE.Vector3(dx, g.y - f.p.y, dz), q.setFromAxisAngle(Y, -g.h), new THREE.Vector3(s, s, s)); G.setMatrixAt(n, m); n += 1 }
    G.count = n; G.instanceMatrix.needsUpdate = true
    // 한 구간을 지나면 다음 구간으로 넘긴다(직접 조종할 때)
    const w = ap.wp; if (w && w.kind !== 'rwy' && !f.wow) { const d = Math.hypot(w.x - f.p.x, w.z - f.p.z), past = (f.p.x - w.x) * Math.sin(Math.atan2(w.x - ap.from.x, -(w.z - ap.from.z))) - (f.p.z - w.z) * Math.cos(Math.atan2(w.x - ap.from.x, -(w.z - ap.from.z))) > 0; if (d < 2500 || past) { ap.from = { x: w.x, z: w.z }; ap.leg += 1 } }
  }

  // ---- 시점 ----
  camera(dt, st) {
    const f = this.f, c = this.cam, L = this.look, R = this.cv.radius, menu = this.mode === 'menu', fov = set.get('fov')
    const fw = new THREE.Vector3(1, 0, 0).applyQuaternion(f.q); let v = menu ? 'chase' : this.view
    const sh = set.get('shake') ? this.shake : 0, jit = (k) => (Math.sin(this.t * 71 * k) + Math.sin(this.t * 113 * k + 1)) * 0.5 * sh
    let near = 1, want = fov
    if (menu) L.y += dt * 0.05
    if (v === 'chase') {
      L.p = clamp(L.p, -1.2, 1.45)
      if (!menu && L.idle > 4 && !this.touch) { L.y = angle(L.y); L.y *= 1 - Math.min(1, dt * 1.5); if (Math.abs(L.y) < 0.004) L.y = 0; L.p += (0.12 - L.p) * Math.min(1, dt) } else if (!menu && L.idle > 4) { L.y = angle(L.y) * (1 - Math.min(1, dt * 1.5)); if (Math.abs(L.y) < 0.004) L.y = 0; L.p += (0.12 - L.p) * Math.min(1, dt) }
      // 부드럽게 따라가는 방향
      const yaw = Math.atan2(fw.z, fw.x), pit = Math.asin(clamp(fw.y, -1, 1)); const e = this.snap ? 1 : Math.min(1, dt * 3.2)
      this.cy = this.cy == null || this.snap ? yaw : this.cy + angle(yaw - this.cy) * e; this.cp = this.cp == null || this.snap ? pit : this.cp + (pit * 0.75 - this.cp) * e
      const a = this.cy + Math.PI + L.y, p = clamp(L.p - (menu ? 0 : this.cp), -1.45, 1.45), d = R * (menu ? 2.75 : 2.5) * L.z * Math.max(1, (menu ? 0.95 : 0.8) / c.aspect) + 5
      const up = R * 0.12
      c.position.set(Math.cos(a) * Math.cos(p) * d, Math.sin(p) * d + up, Math.sin(a) * Math.cos(p) * d)
      const g = this.sky.geo.ground(f.p.x + c.position.x, f.p.z + c.position.z).y - f.p.y + 1.6; if (c.position.y < g) c.position.y = g
      c.up.set(0, 1, 0); const lk = new THREE.Vector3(0, up * 0.6, 0); c.lookAt(lk); if (!menu) { c.rotateX(0.05); c.rotateZ(-f.bank * 0.12) }
      near = clamp(d * 0.15, 1, 4); if (menu) want = 42
      c.position.x += jit(1) * 0.3; c.position.y += jit(1.3) * 0.3
      // 준비 화면은 오른쪽에 비행기를 둔다
      if (menu) { const wide = this.w > 760 || this.w > this.h; c.setViewOffset(this.w, this.h, wide ? -this.w * 0.5 * Math.min(0.4, 430 / this.w) : 0, wide ? 0 : this.h * 0.3, this.w, this.h) } else c.clearViewOffset()
    } else {
      c.clearViewOffset()
      if (v === 'cockpit') {
        L.y = clamp(L.y, -2.4, 2.4); L.p = clamp(L.p, -0.9, 1.1); if (L.idle > 5 && !(Math.abs(L.y) > 0.5)) { L.y *= 1 - Math.min(1, dt); L.p *= 1 - Math.min(1, dt) }
        const q = this.headQ ??= new THREE.Quaternion(), hp = this.headP ??= new THREE.Vector3(); E.set(0, 0, 0); q.setFromAxisAngle(AY, -Math.PI / 2 - L.y).multiply(Q2.setFromAxisAngle(AX, -L.p - (f.c.ext ? 0.02 : 0.13)))
        hp.set(jit(1) * 0.004, jit(1.4) * 0.006 - clamp((f.nz - 1) * 0.004, -0.02, 0.03), 0)
        c.quaternion.copy(f.q).multiply(q); c.position.copy(this.cv.eye).add(hp).applyQuaternion(f.q); want = clamp((fov + 6) * L.z, 20, 90); near = 0.9
      } else if (v === 'wing') {
        const s = L.side ?? 1, pos = this.cv.l ? new THREE.Vector3(-R * 0.18, this.cv.l.top * 0.12 + 0.4, this.cv.l.eye ? Math.abs(this.cv.l.eye[2]) / 0.32 * 1.02 + 0.6 : 2.5) : new THREE.Vector3(-R * 0.2, R * 0.28, R * 0.12); if (this.cv.l) pos.x = R * 0.12
        c.position.copy(pos).applyQuaternion(f.q); L.p = clamp(L.p, -1, 1); c.quaternion.copy(f.q).multiply(Q2.setFromAxisAngle(AY, -Math.PI / 2 - 1.95 * s - L.y)).multiply(QX.setFromAxisAngle(AX, -0.12 - L.p)); want = clamp(fov * L.z, 20, 90); near = 0.5
      } else {
        if (v === 'tower') { const a = Object.values(APT).reduce((m, q) => (Math.hypot(q.x - f.p.x, q.z - f.p.z) < Math.hypot(m.x - f.p.x, m.z - f.p.z) ? q : m)), r = a.rwy[0].p; c.position.set(a.x + (r[0] + r[2]) / 2 + (r[3] - r[1]) * 0.12 - f.p.x, a.el + 42 - f.p.y, a.z + (r[1] + r[3]) / 2 - (r[2] - r[0]) * 0.12 - f.p.z); if (c.position.length() > 14000) c.position.setLength(14000) } else {
          if (!this.flyP || this.flyP.distanceTo(f.p) > Math.max(420, f.gs * 7) || this.snap) { const t = Math.max(60, f.gs * 4.2), s = Math.random() < 0.5 ? 1 : -1; this.flyP = f.p.clone().addScaledVector(f.v, f.gs > 1 ? t / Math.max(1, f.v.length()) : 0); this.flyP.x += -fw.z * s * R * 1.8; this.flyP.z += fw.x * s * R * 1.8; this.flyP.y = Math.max(this.flyP.y + R * (f.wow ? 0.2 : (Math.random() - 0.4) * 1.2), Math.max(0, this.sky.geo.height(this.flyP.x, this.flyP.z)) + 2.2); if (f.gs < 1) this.flyP.addScaledVector(fw, R * 1.6) }
          c.position.copy(this.flyP).sub(f.p)
        }
        c.up.set(0, 1, 0); c.lookAt(0, 0, 0); const d = c.position.length(); want = clamp(2 * Math.atan(R * 2.3 / d) * D * L.z, 1.6, 75); near = clamp(d * 0.2, 0.5, 60)
      }
    }
    this.snap = false; const e = v === 'fly' || v === 'tower' ? Math.min(1, dt * 5) : 1; c.fov += (want - c.fov) * e; c.near = near; c.updateProjectionMatrix(); void st
  }

  exit() { this.dispose(); this.onExit() }
  dispose() {
    if (this.dead) return; this.dead = true
    this.unset(); this.input.dispose(); this.audio?.dispose(); this.cv?.dispose(); this.ck?.dispose(); this.park?.forEach((p) => p.l.dispose()); this.comp?.dispose(); this.sky?.dispose(); this.root.remove()
    if (this.gates) { this.gates.geometry.dispose(); this.gates.material.dispose(); this.shade.geometry.dispose(); this.shade.material.dispose() }
    this.mist?.geometry.dispose(); this.mist?.material.dispose()
    Object.assign(this.r, { toneMapping: this.keepR.tm, toneMappingExposure: this.keepR.ex, autoClear: this.keepR.ac })
  }
}
const QV = new THREE.Vector3(), QI = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QX = new THREE.Quaternion(), E = new THREE.Vector3(), AY = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(1, 0, 0)
void end
