// 강철과 하늘: 화면 전환, 도감, 부대 편성, 작전 진행
import { LINE, openLegal } from './legal/index.js'
import './styles.css'
import * as THREE from 'three'
import { Studio } from './studio.js'
import { World } from './world.js'
import { Sim, TICK, report } from './sim.js'
import { armed, canLoad, counts, racks, style, used, STYLES } from './loadout.js'
import { UNITS, IDS, NATIONS, CLASSES, OPS, PRESETS, FOE_DECKS, DECK_MAX, SCALES, ARMIES, OLD, armyDeck } from './data.js'
import { Hud } from './hud.js'
import { startFlight, FLIGHT_SETTINGS, FLIGHT_KEYS, flightSettings } from './flight/index.js'
import { rankOf, award, decisive, MEDALS } from './career.js'
import { startCampaign } from './campaign/index.js'
import { startSpace } from './recon/space.js'
import { spaceOf } from './recon/sat-data.js'
import { classIcon } from './icons.js'
import { thumbs, makeThumbs } from './thumbs.js'
import { sfx, hear as sound, battleSound, stopBattle, warmBattle } from './sound.js'
import { KIND, LEAN, gpu, readGpu, pixelRatio, fails, setFail } from './device.js'
import { cfg, onSetting, openSettings, settingsOpen, addTab } from './settings.js'
import { pollPad } from './pad.js'
import { SIDE_COL } from './icons.js'

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)]
const ui = $('#ui'), view = $('#view'), labels = $('#labels'), loadBox = $('#load')
const touch = matchMedia('(pointer:coarse)').matches

// ---- 저장 ----
const KEY = 'steel-sky-v1'
const save = { deck: [...PRESETS.kor.ids], stars: {}, best: {}, foe: 'east', easy: false, op: 'first', mine: 'kr', rival: 'ru', seen: false, loads: {}, scale: 'big', xp: 0, medals: [] }
try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s) Object.assign(save, s) } catch { /* 저장소 없음 */ }
save.deck = save.deck.filter((id) => UNITS[id]).slice(0, DECK_MAX)
if (!OPS[save.op]) save.op = 'first'
if (!ARMIES[save.mine]) save.mine = 'kr'
if (!ARMIES[save.rival]) save.rival = 'ru'
if (!FOE_DECKS[save.foe]) save.foe = 'east'
if (!SCALES[save.scale]) save.scale = 'big'
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* 저장소 없음 */ } }

// ---- 그리기 ----
let renderer
try { renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }) } catch {
  window.steelBoot?.say('이 화면에서는 3D(WebGL)를 켤 수 없어요. 사파리나 크롬에서 링크를 열어 주세요.', 'no webgl')
  throw new Error('no webgl')
}
renderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV) // 셰이더 검사는 개발할 때만: 휴대폰에서 전투가 더 빨리 열린다
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18
readGpu(renderer.getContext())
const high = () => cfg.q >= 2

let mode = 'studio', screen = 'title', scale = 1
let studio = null, world = null, sim = null, hud = null, paused = false, speed = 1, acc = 0
const size = { w: 0, h: 0 }
const ratio = () => pixelRatio(cfg.q, innerWidth, innerHeight, devicePixelRatio || 1) * (cfg.res / 100) * scale

function studioArea() {
  // 도감에서는 글 패널을 뺀 자리에 모델을 놓는다
  if (screen !== 'armory') return [0, 0]
  return size.w > 860 ? [310, 370] : size.h < 480 ? [0, 300] : [0, 0]
}
function resize() {
  size.w = innerWidth; size.h = innerHeight
  const pr = ratio()
  renderer.setPixelRatio(pr); renderer.setSize(size.w, size.h, false)
  if (mode === 'studio' && studio) {
    studio.setLevel(cfg.q)
    studio.resize(size.w, size.h, pr)
    const [l, r] = studioArea(), tall = size.w <= 860 && size.h >= 480, dy = tall ? size.h * (screen === 'armory' ? 0.21 : 0.17) : screen === 'armory' && size.h < 480 ? 34 : 0
    const c = studio.camera
    if (screen === 'title' && !tall) c.setViewOffset(size.w, size.h, -size.w * 0.16, 0, size.w, size.h)
    else if (l || dy) c.setViewOffset(size.w, size.h, -(l - r) / 2, dy, size.w, size.h)
    else c.clearViewOffset()
    if (studio.unit) studio.frameTo(...pose())
  }
  if (mode === 'battle' && world) { world.q = cfg.q; world.high = high(); world.resize(size.w, size.h, pr) }
  if (mode === 'flight') flight?.resize(size.w, size.h)
  if (mode === 'space') space?.resize(size.w, size.h)
  hud?.resize(size.w, size.h)
}
addEventListener('resize', resize)
const pose = () => {
  const tall = size.w <= 860 && size.h >= 480
  const wide = tall ? 0.98 : size.w <= 860 && screen === 'armory' ? 1.75 : screen === 'armory' ? (size.w > 860 ? size.w / Math.max(300, size.w - 680) : 1) : size.w > 860 ? 1.25 : 1
  const air = UNITS[current]?.dom === 'air'
  return [0.75, air ? 0.22 : 0.13, Math.min(2.3, wide * (screen === 'title' ? 0.95 : 0.88))]
}

// 느린 기기에서는 해상도를 스스로 낮춘다
let slow = 0, frames = 0, good = 0, dropped = false
function adapt(ms) {
  if (!cfg.auto) { if (scale !== 1) { scale = 1; resize() } return }
  slow += ms; frames += 1
  if (frames < 70 && slow < 5000) return
  const avg = slow / frames; slow = frames = 0
  // 휴대폰은 가볍게 시작해, 도감에서 넉넉히 돌아가면 보통으로 올린다
  if (LEAN && !fails && cfg.gq === 'auto' && gpu.auto === 0 && !dropped && mode === 'studio' && avg < 18 && (good += 1) >= 3) { gpu.auto = 1; resize(); return }
  if (avg >= 18) good = 0
  // 해상도를 낮춰도 느리면 자동 화질을 한 단계 낮춘다
  if (avg > 34 && scale <= 0.7 && cfg.gq === 'auto' && gpu.auto > 0) { gpu.auto -= 1; dropped = true; scale = 0.85; resize(); return }
  if (avg > 34 && scale > 0.55) { scale = Math.max(0.55, scale * 0.82); resize() } else if (avg < 14 && scale < 1) { scale = Math.min(1, scale * 1.12); resize() }
}

let last = performance.now()
function loop(now) {
  requestAnimationFrame(loop)
  if (lost) return
  const raw = now - last; last = now
  const dt = Math.min(0.1, raw / 1000)
  if (document.hidden) return
  fps(raw)
  if (mode !== 'flight' || settingsOpen() || flight?.menuOn) pollPad(dt, { root: padRoot, battle: mode === 'battle' && hud && !ui.querySelector('.menu,.result') ? hud.pad : null, back: padBack })
  if (raw < 1500 && !loadBox.classList.contains('on')) adapt(raw)
  view.style.filter = cfg.bright === 100 ? '' : `brightness(${cfg.bright / 100})`
  if (mode === 'flight') flight?.frame(dt); else if (mode === 'space') space?.frame(dt); else if (mode === 'studio' && studio?.unit) { studio.frame(dt, now / 1000); if (screen === 'armory') placeLabels() } else if (mode === 'battle' && world?.ready) {
    if (!paused && !sim.over) {
      acc += dt * speed
      let n = 0
      while (acc >= TICK && n < 8) { hud.events(world.advance(hear)); acc -= TICK; n += 1 }
      if (n === 8) acc = 0
    }
    battleSound(world, dt, { paused: paused || sim.over, speed })
    world.frame(paused ? 0 : dt * (sim.over ? 0.5 : speed), Math.min(1, acc / TICK), hud.sel, dt)
    hud.frame(dt)
    if (sim.over && !ended) { hud.driveStop(); finish() }
  }
}

const hear = (name, p, info) => (p ? sound(name, p, info, world.camera) : sfx(name))

// ---- 화면 ----
let current = 'k2'
function go(name) {
  screen = name
  document.body.dataset.screen = name
  labels.innerHTML = ''
  ui.scrollTop = 0
  if (name !== 'battle' && mode === 'battle') { mode = 'studio'; stopBattle(); hud?.dispose(); hud = null; world.clear(); sim = null; renderer.toneMappingExposure = 1.18 }
  if (studio) studio.controls.enabled = mode === 'studio' && name !== 'plan'
  screens[name]?.()
  if (name !== 'battle') { if (studio?.unit && name === 'title') show('k2'); resize() }
}
function show(id) {
  current = id
  studio.show(id); studio.frameTo(...pose())
  studio.controls.autoRotate = !matchMedia('(prefers-reduced-motion:reduce)').matches
}

const starRow = (n) => `<span class="stars" aria-label="별 ${n}개">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`
const setup = (more = {}) => { sfx('ui'); openSettings({ note: mode === 'battle' ? '품질을 바꾸면 해상도와 빛은 바로, 지형과 그림자는 다음 작전부터 달라져요.' : '', ...more }) }
function applySettings(id) {
  if (id === 'gq') setFail(0) // 직접 고르면 다음부터는 평소 메모리 한도로 연다
  if (['gq', 'res', 'auto', 'all'].includes(id)) { scale = 1; resize() }
  const y = cfg.side === 'yellow'
  SIDE_COL[1] = y ? '#ffc21a' : '#ff5a46'
  document.documentElement.style.setProperty('--them', y ? '#ffc21a' : '#ff6d5a')
  document.documentElement.style.setProperty('--ui', cfg.ui / 100)
}
onSetting(applySettings)
addTab({ id: 'flight', name: '비행 조종', items: FLIGHT_SETTINGS, keys: FLIGHT_KEYS, store: flightSettings, free: true, text: '비행 시뮬레이션에서만 쓰는 설정이에요.' })
const padRoot = () => document.querySelector('.setup') ?? ui.querySelector('.menu,.result') ?? ui
const padBack = () => { if (mode === 'flight') return; if (ui.querySelector('.menu')) hud?.menu(false); else $('#back')?.click() }
const fpsBox = document.createElement('p'); fpsBox.className = 'fps'; fpsBox.hidden = true; document.body.append(fpsBox)
let fN = 0, fT = 0
function fps(ms) { fN += 1; fT += ms; if (fT < 500) return; fpsBox.hidden = !cfg.fps; if (cfg.fps) fpsBox.textContent = `${Math.round(fN * 1000 / fT)} FPS · ${Math.round(size.w * ratio())}×${Math.round(size.h * ratio())}`; fN = fT = 0 }

const screens = {
  title() {
    const rk = rankOf(save.xp)
    const n = Object.values(save.stars).reduce((a, b) => a + b, 0)
    ui.innerHTML = `<section class="title">
      <h1><span lang="en">WARZENITH</span><em>워제니스</em></h1>
      <p>육해공 합동작전을 지휘하세요. 전차와 전투기부터 이지스함과 잠수함까지 실제 무기 ${IDS.length}종이 육지, 바다, 하늘에서 함께 싸웁니다.</p>
      <div class="go">${save.seen ? '' : '<button class="main" id="learn">2분 만에 배우기</button>'}<button ${save.seen ? 'class="main"' : ''} id="play">작전 고르기</button><button id="war">세계 전면전</button><button id="fly">비행 시뮬레이션</button><button id="arm">무기 도감</button><button id="orb">우주 정찰</button><button id="set">설정</button></div>
      ${save.xp ? `<p class="rank"><b>${rk.name}</b><span class="hp"><i style="width:${rk.k * 100}%"></i></span><em>${rk.next ? `${rk.next}까지 ${rk.left}점` : '최고 계급'} · 훈장 ${save.medals.length}/${Object.keys(MEDALS).length}</em></p>` : ''}
      <small>모은 별 ${n}/${Object.keys(OPS).length * 3} · 제원은 공개 자료 기준이고, 전투 수치는 게임용으로 줄인 값이에요.<button class="law" id="law">${LINE} · 저작권과 출처</button></small>
    </section>`
    if ($('#learn')) $('#learn').onclick = () => { sfx('call'); save.op = 'first'; battle() }
    $('#play').onclick = () => { sfx('ui'); go('plan') }
    $('#arm').onclick = () => { sfx('ui'); go('armory') }
    $('#war').onclick = () => { sfx('ui'); campaign() }
    $('#fly').onclick = () => { sfx('ui'); fly() }
    $('#orb').onclick = () => { sfx('ui'); orbit() }
    $('#set').onclick = () => setup()
    $('#law').onclick = () => { sfx('ui'); openLegal() }
  },

  armory() {
    const st = screens.armory.state ??= { cls: 'all', nation: 'all', tags: true }
    const list = () => IDS.filter((id) => (st.cls === 'all' || UNITS[id].cls === st.cls) && (st.nation === 'all' || UNITS[id].nation === st.nation || ARMIES[st.nation]?.ids.includes(id)))
    ui.innerHTML = `<section class="armory">
      <header><button id="back">처음으로</button><h2>무기 도감</h2><button id="dry" aria-pressed="false" hidden>물 빼고 보기</button><button id="tags" aria-pressed="${st.tags}">부위 이름</button></header>
      <nav class="list"><div class="pick"><label>종류<select id="f-cls"><option value="all">전체</option>${Object.entries(CLASSES).map(([k, c]) => `<option value="${k}">${c.name}</option>`).join('')}</select></label>
      <label>나라<select id="f-nat"><option value="all">전체</option>${Object.entries(NATIONS).map(([k, c]) => `<option value="${k}">${c.name}</option>`).join('')}</select></label></div><div class="rows"></div></nav>
      <article class="sheet"></article></section>`
    const rows = $('.rows'), sheet = $('.sheet')
    const drawList = () => {
      const l = list()
      rows.innerHTML = l.length ? l.map((id) => `<button data-id="${id}" aria-pressed="${id === current}"><img alt="" data-th="${id}" src="${thumbs.get(id) ?? classIcon(UNITS[id].cls)}"><b>${UNITS[id].name}</b><span>${NATIONS[UNITS[id].nation].name}${UNITS[id].old ? ' · 퇴역' : ''}</span></button>`).join('') : '<p>조건에 맞는 무기가 없어요. 다른 종류나 나라를 골라 보세요.</p>'
    }
    const drawSheet = () => {
      const u = UNITS[current], c = CLASSES[u.cls]
      $('#dry').hidden = !studio.unit?.ship; $('#dry').setAttribute('aria-pressed', Boolean(studio.dry))
      const bars = [['화력', Math.min(1, Math.max(0, ...u.weapons.map((w) => w.dmg * w.salvo ** 0.6)) / 420)], ['사거리', Math.min(1, Math.max(0, ...u.weapons.map((w) => w.range)) / 1300)], [u.dom !== 'air' ? '방어' : '은밀성', u.dom === 'sea' ? u.hp / 1600 : u.dom === 'land' ? u.armor[0] / 105 : 1 - (u.stealth ?? 1) * 0.92], ['속도', u.dom !== 'air' ? u.speed / 22 : u.speed / 140], ['탐지', Math.min(1, Math.max(u.view, u.radar ?? 0) / 1300)]]
      sheet.innerHTML = `<h3>${u.name}</h3><p class="kind">${NATIONS[u.nation].name} · ${c.name}${u.old ? (u.dom === 'sea' ? ' · 퇴역함' : ' · 퇴역') : ''}</p><p>${u.note}</p>
        <dl>${u.spec.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <h4>게임에서의 성격</h4><p>${c.tip}</p><ul class="bars">${bars.map(([k, v]) => `<li><span>${k}</span><i><b style="width:${Math.max(4, v * 100)}%"></b></i></li>`).join('')}</ul>
        <p class="arms">${u.weapons.map((w) => w.name).join(', ') || '무장 없음'}</p>
        <a href="${u.src}" target="_blank" rel="noopener">제원 출처: ${u.src.includes('wikipedia') ? '위키백과(영문)' : 'CSIS Missile Threat(영문)'}</a>`
      labels.innerHTML = st.tags ? u.parts.map((p) => `<span>${p[1]}</span>`).join('') : ''
    }
    rows.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sfx('ui'); show(b.dataset.id); $$('button', rows).forEach((x) => x.setAttribute('aria-pressed', x === b)); drawSheet(); sheet.scrollTop = 0; b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }
    $('#f-cls').value = st.cls; $('#f-nat').value = st.nation
    $('#f-cls').onchange = (e) => { st.cls = e.target.value; drawList() }
    $('#f-nat').onchange = (e) => { st.nation = e.target.value; drawList() }
    $('#back').onclick = () => { sfx('ui'); go('title') }
    $('#dry').onclick = () => { sfx('ui'); studio.drain(!studio.dry); $('#dry').setAttribute('aria-pressed', studio.dry) }
    $('#tags').onclick = (e) => { st.tags = !st.tags; e.currentTarget.setAttribute('aria-pressed', st.tags); drawSheet() }
    show(current); drawList(); drawSheet()
  },

  plan() {
    const op = OPS[save.op]
    const cost = save.deck.map((id) => UNITS[id].cost)
    const miss = [['tank', 'ifv'], ['sam', 'fighter']].map((k) => save.deck.some((id) => k.includes(UNITS[id].cls)))
    const land = save.deck.some((id) => UNITS[id].dom === 'land')
    const tip = !land ? '거점은 땅 위 부대만 점령할 수 있어요. 지상 무기를 하나 이상 넣으세요.' : !miss[0] ? '앞을 막아 줄 전차나 보병전투차가 없어요.' : !miss[1] ? '적 항공기를 막을 방공이나 전투기가 없어요.' : `평균 보급 ${(cost.reduce((a, b) => a + b, 0) / cost.length).toFixed(1)} · 지상 ${save.deck.filter((id) => UNITS[id].dom === 'land').length}종, 공중 ${save.deck.filter((id) => UNITS[id].dom === 'air').length}종`
    const kinds = { conquest: '거점 점령전', strike: '방공망 파괴', defend: '사령부 방어', landing: '상륙전', escort: '의전 차량 호위', war: '육해공 전면전' }
    const army = op.nations ? armyDeck(save.mine, !!op.sea, save.old) : null
    const pick = (v) => Object.entries(ARMIES).map(([k, a]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${a.name}</option>`).join('')
    ui.innerHTML = `<section class="plan">
      <header><button id="back">처음으로</button><h2>작전 준비</h2></header>
      <div class="ops">${Object.entries(OPS).map(([k, o]) => `<button data-op="${k}" aria-pressed="${k === save.op}" class="${o.sky}"><b>${o.name}</b><span>${kinds[o.kind]} · 난도 ${o.difficulty}</span>${starRow(save.stars[k] ?? 0)}</button>`).join('')}</div>
      <div class="brief"><div><h3>${op.name}</h3><p>${op.text}</p><p>${op.tip}</p></div>
        <div class="set">${op.nations ? `<label>우리 나라<select id="mine">${pick(save.mine)}</select></label><label>상대 나라<select id="rival">${pick(save.rival)}</select></label>` : ''}<label ${op.nations ? 'hidden' : ''}>상대<select id="foe">${Object.entries(FOE_DECKS).map(([k, f]) => `<option value="${k}">${f.name}</option>`).join('')}</select></label>
        ${save.op === 'first' ? '' : `<div class="scale" role="group" aria-label="병력 규모"><b>병력 규모</b><div class="pre">${Object.entries(SCALES).map(([k, s]) => `<button data-scale="${k}" aria-pressed="${k === save.scale}">${s.name}</button>`).join('')}</div><small>${SCALES[save.scale].text}. 시작 보급 ${Math.round(op.start * SCALES[save.scale].start)}, 부대 ${KIND === 'phone' ? SCALES[save.scale].lean : SCALES[save.scale].cap}개까지. 적도 똑같이 늘어나요.</small></div>`}
        <label class="tick"><input type="checkbox" id="easy" ${save.easy ? 'checked' : ''}>쉬운 난도 (적 증원과 명중률이 줄어요)</label>${op.nations && (OLD[save.mine] || OLD[save.rival]) ? `<label class="tick"><input type="checkbox" id="old" ${save.old ? 'checked' : ''}>퇴역함도 함께 (물러난 군함이 다시 나와요)</label>` : ''}</div>
        <button class="main" id="start" ${land || op.nations ? '' : 'disabled'}>출격</button></div>
      ${op.nations ? `<div class="deck"><h3>${ARMIES[save.mine].name} 전력</h3><p>실제로 쓰거나 도입 계약을 맺은 장비 가운데 이 게임에 있는 것들이에요. 빈 병종은 연합이 빌려줘요.</p><div class="group solo"><div>${army.ids.map((id) => `<div class="card"><img alt="" data-th="${id}" src="${thumbs.get(id) ?? classIcon(UNITS[id].cls)}"><b>${UNITS[id].name}${army.ally.includes(id) ? '<small>연합 지원</small>' : UNITS[id].old ? '<small>퇴역함</small>' : ''}</b><em>${UNITS[id].cost}</em></div>`).join('')}</div></div></div>` : ''}
      <div class="deck" ${op.nations ? 'hidden' : ''}><h3>내 부대 <em>${save.deck.length}/${DECK_MAX}</em></h3><p>${tip}</p>
        <div class="pre">${Object.entries(PRESETS).map(([k, p]) => `<button data-pre="${k}" aria-pressed="${p.ids.join() === save.deck.join()}">${p.name}</button>`).join('')}</div>
        ${Object.entries(CLASSES).filter(([, c]) => c.dom !== 'sea').map(([k, c]) => `<div class="group"><h4><img alt="" src="${classIcon(k)}">${c.name}</h4><div>${IDS.filter((id) => UNITS[id].cls === k).map((id) => `<button class="card" data-id="${id}" aria-pressed="${save.deck.includes(id)}" title="${c.tip}"><img alt="" data-th="${id}" src="${thumbs.get(id) ?? classIcon(k)}"><b>${UNITS[id].name}</b><em>${UNITS[id].cost}</em></button>`).join('')}</div></div>`).join('')}
      </div>${arming(op.nations ? army.ids : save.deck)}</section>`
    $('#back').onclick = () => { sfx('ui'); go('title') }
    $('#foe').value = save.foe; $('#foe').onchange = (e) => { save.foe = e.target.value; keep() }
    if (op.nations) for (const k of ['mine', 'rival']) $(`#${k}`).onchange = (e) => { save[k] = e.target.value; again() }
    if ($('#old')) $('#old').onchange = (e) => { save.old = e.target.checked; again() }
    $('.scale')?.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sfx('ui'); save.scale = b.dataset.scale; again() } })
    $('#easy').onchange = (e) => { save.easy = e.target.checked; keep() }
    const again = () => { const y = ui.scrollTop; keep(); screens.plan(); ui.scrollTop = y }
    $('.ops').onclick = (e) => { const b = e.target.closest('button'); if (b) { sfx('ui'); save.op = b.dataset.op; again() } }
    $('.pre').onclick = (e) => { const b = e.target.closest('button'); if (b) { sfx('ui'); save.deck = [...PRESETS[b.dataset.pre].ids]; again() } }
    $('.deck').addEventListener('click', (e) => {
      const b = e.target.closest('.card'); if (!b) return
      const id = b.dataset.id
      if (save.deck.includes(id)) save.deck = save.deck.filter((x) => x !== id)
      else if (save.deck.length < DECK_MAX) save.deck = [...save.deck, id].sort((a, c) => IDS.indexOf(a) - IDS.indexOf(c))
      else return toast(`부대는 ${DECK_MAX}종까지예요. 하나를 빼고 다시 골라 주세요.`)
      sfx('ui'); again()
    })
    $('.arming')?.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return
      const id = loadId
      if (b.dataset.arm) loadId = b.dataset.arm
      else if (b.dataset.style) { const s = style(id, b.dataset.style); if (s) save.loads[id] = s; else delete save.loads[id] }
      else if (b.dataset.i) { const n = counts(id, save.loads[id]), i = Number(b.dataset.i); n[i] = Math.max(0, n[i] + Number(b.dataset.d)); save.loads[id] = Object.fromEntries(racks(id).racks.flatMap((r) => r.items.map((it) => [it.i, n[it.i]]))) }
      const key = Object.entries(b.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join('')
      const sx = $('.who').scrollLeft; sfx('ui'); again(); $('.who').scrollLeft = sx; $(`.arming button${key}`)?.focus({ preventScroll: true })
    })
    $('#start').onclick = () => { sfx('call'); battle() }
  },
}

// ---- 무장 편성 ----
let loadId = null
function arming(ids) {
  const list = ids.filter(canLoad)
  if (!list.length) return ''
  if (!list.includes(loadId)) loadId = list.find((id) => UNITS[id].cls === 'fighter') ?? list[0]
  const id = loadId, n = counts(id, save.loads[id]), rk = racks(id).racks
  const aim = (q) => [['G', '지상'], ['A', '공중'], ['S', '함정'], ['U', '잠수함'], ['B', '탄도탄']].filter(([k]) => q.t.includes(k)).map(([, v]) => v).join('·')
  return `<div class="arming"><h3>무장 편성</h3><p>무기 종류와 수량을 직접 정해요. 칸을 비운 비행기는 그만큼 더 오래 떠 있어요.</p>
    <div class="who" role="group" aria-label="무장을 바꿀 부대">${list.map((k) => `<button data-arm="${k}" aria-pressed="${k === id}">${UNITS[k].name}${save.loads[k] ? '<i>변경</i>' : ''}</button>`).join('')}</div>
    <div class="rackbox"><div class="pre" role="group" aria-label="빠른 편성">${Object.entries(STYLES).filter(([k]) => k === 'base' || style(id, k)).map(([k, v]) => `<button data-style="${k}" ${k === 'base' ? `aria-pressed="${!save.loads[id]}"` : ''}>${v}</button>`).join('')}</div>
    ${rk.map((r) => { const u = used(r, n), f = r.cap - u + 1e-6; return `<div class="rack"><h4>${r.label}<em>${Math.round(u)}/${r.cap}칸</em></h4><div class="fill"><i style="width:${Math.min(100, u / r.cap * 100)}%"></i></div>
      ${r.items.map((it) => `<div class="arm"><b>${it.q.name}</b><span>${aim(it.q)}${it.slot > 1 ? ` · 한 발에 ${it.slot}칸` : ''}</span><button data-i="${it.i}" data-d="${-it.step}" aria-label="${it.q.name} 줄이기" ${n[it.i] ? '' : 'disabled'}>−</button><output>${n[it.i]}</output><button data-i="${it.i}" data-d="${it.step}" aria-label="${it.q.name} 늘리기" ${it.slot * it.step <= f ? '' : 'disabled'}>+</button></div>`).join('')}</div>` }).join('')}</div></div>`
}

function toast(text) { const t = document.createElement('p'); t.className = 'toast'; t.role = 'status'; t.textContent = text; document.body.append(t); setTimeout(() => t.remove(), 2600) }

function placeLabels() {
  const u = studio.unit, list = labels.children
  if (!list.length || !u) return
  const v = new THREE.Vector3(), parts = UNITS[current].parts
  const used = []
  for (let i = 0; i < list.length; i += 1) {
    v.set(...parts[i][2]); v.y -= u.model.stand ?? 0; u.body.localToWorld(v); v.project(studio.camera)
    const x = (v.x + 1) / 2 * size.w; const y0 = (1 - v.y) / 2 * size.h; let y = y0
    const left = x < size.w / 2 + (studioArea()[0] - studioArea()[1]) / 2
    for (let k = 0; k < 6; k += 1) if (used.some((q) => Math.abs(q[1] - y) < 26 && Math.abs(q[0] - x) < 170)) y += 26
    used.push([x, y])
    list[i].className = left ? 'l' : ''
    list[i].style.setProperty('--dy', `${y0 - y}px`)
    list[i].style.transform = `translate(${x}px,${y}px)`
  }
}

// ---- 전투 ----
let ended = false
/** req가 있으면 세계 지도에서 넘어온 싸움이다. 나라, 장비, 보급, 시설 단계가 모두 들어 있다 */
async function battle(seed = Math.floor(Math.random() * 9999)) {
  const req = camp?.req, op = req?.op ?? OPS[save.op]
  loadBox.hidden = false
  loadBox.innerHTML = `<div><h2>${op.name}</h2><p>${op.text}</p><p>${op.tip}</p><span>전장을 펼치고 있어요</span></div>`
  loadBox.classList.add('on')
  await new Promise((ok) => setTimeout(ok, 60))
  hud?.dispose(); hud = null; stopBattle(); warmBattle()
  if (!world || world.q !== cfg.q) { world?.clear(); world = new World(renderer, { q: cfg.q }) }
  world.nations = req ? req.nations : op.nations ? [save.mine, save.rival] : null
  const arms = [Object.fromEntries(Object.entries(save.loads).filter(([id]) => UNITS[id]).map(([id, sel]) => [id, armed(id, sel)])), {}], K = SCALES[req?.scale]
  const space = (req ? req.nations : op.nations ? [save.mine, save.rival] : ['kr', 'ru']).map(spaceOf)
  sim = req ? new Sim({ space, op: req.op, deck: req.deck, foeDeck: req.foeDeck, seed, easy: req.easy, scale: req.scale, lean: KIND === 'phone', arms, supply: req.supply.map((v) => v * (K?.start ?? 1)), bld: req.bld.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.max(1, v)]))) }) : new Sim({ space, op: save.op, deck: op.nations ? armyDeck(save.mine, !!op.sea, save.old).ids : save.deck.filter((id) => UNITS[id].dom !== 'sea'), foeDeck: op.nations ? armyDeck(save.rival, !!op.sea, save.old).ids : FOE_DECKS[save.foe].ids, seed, easy: save.easy, scale: save.op === 'first' ? 'normal' : save.scale, lean: KIND === 'phone', arms })
  ended = false; paused = false; speed = 1; acc = 0
  try { await world.start(sim) } catch (e) { console.error(e); loadBox.hidden = true; loadBox.classList.remove('on'); toast('전장을 불러오지 못했어요. 설정에서 그래픽을 가볍게로 바꾸고 다시 해 보세요.'); return camp ? camp.end(null) : go('plan') }
  mode = 'battle'; go('battle')
  hud = new Hud({ ui, view, over: $('#over'), world, sim, touch, thumbs, first: !camp && save.op === 'first' && !save.seen, camp: Boolean(camp), control: { get paused() { return paused }, pause(v) { paused = v ?? !paused }, get speed() { return speed }, setSpeed(v) { speed = v }, setup, quit: () => (camp ? camp.end(null) : go('plan')), restart: () => battle() } })
  resize()
  world.sync(); world.prune(); world.frame(0.016, 1, hud.sel)
  loadBox.classList.remove('on'); setTimeout(() => { loadBox.hidden = true }, 500)
}

// ---- 세계 전면전 ----
let camp = null, war = null
function campaign() {
  go('campaign'); mode = 'map'; studio.controls.enabled = false
  war = startCampaign({ ui, sound: sfx, onExit: () => { mode = 'studio'; go('title') },
    onBattle: (req) => new Promise((ok) => { camp = { req, end(r) { camp = null; go('campaign'); mode = 'map'; ok(r) } }; battle() }) })
}

// ---- 우주 정찰(위성과 궤도) ----
let space = null
function orbit(pick) {
  go('space'); mode = 'space'; studio.controls.enabled = false
  const sh = [renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate], ex = renderer.toneMappingExposure; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = high() > 0
  space = startSpace({ renderer, canvas: view, ui, quality: high() ? 1 : 0, lean: LEAN, nations: NATIONS, sound: sfx, pick, onExit: () => { space.end(); space = null; [renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate] = sh; renderer.toneMappingExposure = ex; mode = 'studio'; go('title') } })
  resize()
}

// ---- 비행 시뮬레이션 ----
let flight = null
function fly(pick) {
  go('flight'); mode = 'flight'; studio.controls.enabled = false; ui.innerHTML = ''
  flight = startFlight({ renderer, canvas: view, ui, quality: high() ? 1 : 0, level: cfg.q, pick, setup: () => setup({ start: 'flight' }), onExit: () => { flight = null; mode = 'studio'; renderer.toneMappingExposure = 1.18; go('title') } })
  resize()
}

function finish() {
  ended = true
  const r = report(sim)
  sfx(r.win ? 'win' : 'lose')
  if (r.win && !camp) { save.stars[save.op] = Math.max(save.stars[save.op] ?? 0, r.stars) }
  if (!camp) save.seen = true
  const full = { ...r, kind: sim.op.kind, scale: sim.scale, limit: sim.op.time }, w = award(save, full), key = decisive(full)
  keep()
  const ids = Object.keys(OPS), next = ids[ids.indexOf(save.op) + 1]
  const mvp = r.best ? UNITS[r.best].name : '없음'
  setTimeout(() => {
    if (mode !== 'battle' || !hud) return
    const why = r.win ? { conquest: '거점을 지켜 점수에서 앞섰어요.', strike: '방공 진지를 모두 부쉈어요.', defend: '사령부를 끝까지 지켰어요.', landing: '해안 거점을 모두 차지했어요.', war: '전면전에서 이겼어요.' }[sim.op.kind] : { conquest: '거점 점수에서 밀렸어요. 보병전투차로 빈 거점부터 빠르게 차지해 보세요.', strike: '시간 안에 방공 진지를 다 부수지 못했어요. 무인기로 찾고 로켓과 자주포로 먼저 두드려 보세요.', defend: '사령부가 무너졌어요. 길목에 전차를 세우고 뒤에서 자주포로 받쳐 보세요.', landing: '시간 안에 거점을 다 차지하지 못했어요. 함포와 순항미사일로 해안을 먼저 두드리고, 상륙함을 해변 가까이 대 보세요.', war: '점수에서 밀리거나 사령부를 잃었어요. 방공을 사령부 곁에 두고 바다 거점도 함께 노려 보세요.' }[sim.op.kind]
    const el = document.createElement('section'); el.className = 'result'; el.role = 'dialog'
    el.innerHTML = `<div><h2>${r.win ? '작전 성공' : '작전 실패'}</h2>${starRow(r.stars)}<p>${why}</p>${key.length ? `<h3>승부를 가른 것</h3><ul class="key">${key.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}
      <div class="rank"><b>${w.up ? `${w.now.name} 진급!` : w.now.name}</b><span class="hp"><i style="width:${w.now.k * 100}%"></i></span><em>+${w.gain}점${w.now.next ? ` · ${w.now.next}까지 ${w.now.left}점` : ''}</em></div>${w.got.length ? `<ul class="medals">${w.got.map((m) => `<li><b>${MEDALS[m].name}</b>${MEDALS[m].how}</li>`).join('')}</ul>` : ''}
      <dl><div><dt>부순 적</dt><dd>${r.kills}</dd></div><div><dt>잃은 부대</dt><dd>${r.lost}</dd></div>${sim.sides[0].stopped ? `<div><dt>요격한 미사일</dt><dd>${sim.sides[0].stopped}</dd></div>` : ""}<div><dt>걸린 시간</dt><dd>${Math.floor(r.time / 60)}분 ${Math.floor(r.time % 60)}초</dd></div><div><dt>가장 많이 부른 무기</dt><dd>${mvp}</dd></div></dl>
      <div class="go">${camp ? '<button class="main" id="map">세계 지도로</button>' : r.win && next ? '<button class="main" id="next">다음 작전</button><button id="again">다시 하기</button>' : '<button class="main" id="again">다시 하기</button>'}${camp ? '' : '<button id="plan">부대 고치기</button>'}</div></div>`
    ui.append(el)
    if (camp) $('#map').onclick = () => camp.end(r)
    else { $('#again').onclick = () => battle(); $('#plan').onclick = () => go('plan') }
    if ($('#next')) $('#next').onclick = () => { save.op = next; keep(); go('plan') }
    $('.main', el).focus({ preventScroll: true })
  }, 1600)
}

// ---- 시작 ----
studio = new Studio(renderer, { q: cfg.q })
// 휴대폰은 메모리가 모자라거나 다른 앱을 쓰다 오면 3D 화면을 거둬 간다. 더 가벼운 화질로 다시 열고, 또 그러면 알려 준다
let lost = false
view.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); if (lost) return
  lost = true; setFail(fails + 1)
  if (fails < 1) return void location.reload()
  window.steelBoot?.say('기기가 3D 화면을 닫았어요. 다른 앱을 닫고 다시 열어 보세요.', 'webglcontextlost')
})
applySettings()
go('title')
requestAnimationFrame(loop)
window.steelBoot?.step('무기 만들기')
studio.ready.then(() => { show('k2'); resize(); document.body.classList.add('ready'); window.steelBoot?.done() })
  .then(() => makeThumbs(!new URLSearchParams(location.search).has('bake'), (id) => { for (const i of $$(`[data-th="${id}"]`)) i.src = thumbs.get(id) }))
window.steelSky = { get war() { return war }, get space() { return space }, orbit, thumbs, cfg, gpu, kind: KIND, addTab, get flight() { return flight }, get studio() { return studio }, get sim() { return sim }, get world() { return world }, get hud() { return hud }, get screen() { return screen }, get scale() { return scale } }
