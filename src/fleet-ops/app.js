// 오션 커맨드: 함대 설계 → 작전 선택 → 육각 격자 턴제 해전 → 결과(훈장·계급·순위).
import './styles.css'
import { FACTIONS, factionName, BUDGET, CAMPAIGN, SPEAKERS, DEFAULT_FLEET, HULLS, MAX_SHIPS, MPA_TYPES, MISSIONS, SHIP_NAMES, STAT_INFO, TAILS, UPGRADES, UPGRADE_COST, fleetCost, shipCost, shipStats, sysOf } from './data.js'
import { HULL_GROUPS, SPEC_SOURCES } from './specs.js'
import { SHOW_REAL_CLASS_NAMES, COMBAT_SYSTEMS, DEFAULT_SYSTEMS, GUNS, POWER_NEED, PRESETS, PROPULSION, SOURCES, TURBINES, WEAPONS, WEAPON_SLOTS, powerMove, powerOf, presetLabel, weaponAllowed } from './systems.js'
import { key, parseKey as parseKeyCell, same } from './hex.js'
import { MEDALS, addToBoard, boardRankFor, loadMeta, rankOf, recordBattle, saveMeta } from './meta.js'
import { paintRelief } from '../seafloor/paint.js'
import { canDash, dashUnit, canDive, setDepth, DEPTHS, DEPTH_ORDER, autoEngage, BALLISTIC_DMG } from './sim.js'
import { ULT_MAX, mpaOf, canUseUlt, ultBuoyCells, usePatrolPlane, FORMATIONS, alive, attack, attackMove, canHit, fireDesignated, firingCell, weaponList, canUndo, canUseSkill, fleetFire, fleetMove, planFleetMove, undoMove, combatants, endTurn, grade, moveUnit, newBattle, previewAttack, reachable, senseRange, skillOf, targetsFrom, threatCells, unitAt, unitById, useSkill, visibleTo, waitUnit } from './sim.js'
import * as simAll from './sim.js'
import { DEEP_DEPTH, SHOAL_DEPTH } from './sim.js'
import { distance as hexDistance } from './hex.js'
const sim = { ...simAll, __d: hexDistance }
import { sfx, setSound, soundOn } from './sound.js'
import { HEX, World, wait } from './world.js'

const ui = document.getElementById('ui')
const canvas = document.getElementById('stage-canvas')
const overlay = document.getElementById('stage-overlay')
const meta = loadMeta()
let fleet = sanitizeFleet(meta.fleet) ?? structuredClone(DEFAULT_FLEET)
let world = null
let battle = null
let campaign = null // 진행 중인 캠페인 장 번호(자유 작전이면 null)
const budget = () => (campaign == null ? BUDGET : CAMPAIGN[campaign].budget)

function sanitizeFleet(saved) {
  if (!Array.isArray(saved) || !saved.length) return null
  const ok = saved.filter((s) => HULLS[s.hull] && (!['ssn', 'ssx'].includes(s.hull) || meta.unlocked.ssn)).slice(0, MAX_SHIPS)
  return ok.length && fleetCost(ok) <= BUDGET ? ok : null
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function ensureWorld() {
  if (world) return world
  try {
    world = new World(canvas, overlay, { onPick: (cell) => battle?.pick(cell), onHover: (cell, x, y) => battle?.hover(cell, x, y), onCommand: (cell) => battle?.command(cell), onBox: (ids) => battle?.box(ids) })
  } catch (err) {
    console.error(err)
    document.body.classList.add('no-webgl')
  }
  return world
}

function setScreen(name) {
  document.body.dataset.screen = name
  ui.scrollTop = 0
}

// ── 쇼케이스(타이틀·설계실 배경) ───────────────────────────
function showcase(units, view) {
  const w = ensureWorld()
  if (!w) return
  w.mission = null
  w.bounds = null
  w.mapGroup.clear()
  w.layers = null
  w.buoys = null
  w.ocean.uniforms.uShoreRect.value.set(1e5, 1e5, 1, 1)
  for (const name of ['fog', 'threat', 'fill', 'ring']) w.layers?.[name] && (w.layers[name].count = 0)
  w.clearUnits()
  w.noLabels = true
  w.rescueMarks = null
  w.setStorm(false)
  w.threatAt = null
  w.setViewShift(0)
  w.showcase = true
  w.syncUnits({ units })
  w.target.set(view.x ?? 0, 0, view.z ?? 0)
  Object.assign(w.view, view)
  w.userZoomed = false
}

function fakeUnit(ship, i, pos = { c: 0, r: 0 }) {
  const hull = HULLS[ship.hull]
  const stats = shipStats(ship)
  return { id: `p${i}-${ship.hull}-${JSON.stringify(ship.up)}-${JSON.stringify(ship.sys ?? '')}-${ship.tail ?? ''}`, side: 'blue', hull: ship.hull, kind: hull.kind, name: ship.name, design: ship, stats, hp: stats.hp, pos, revealed: 0 }
}

// ── 타이틀 ───────────────────────────────────────────────
function title() {
  battle = null
  setScreen('title')
  const formation = [
    { hull: 'ddg', up: { radar: 2, vls: 2, ciws: 2, asw: 1 }, name: '한빛' },
    { hull: 'ffg', up: { asw: 2 }, name: '누리' },
    { hull: 'ss', up: {}, tail: 'plus', name: '해솔' },
    { hull: 'ffg', up: { asw: 1 }, name: '가람' },
  ]
  const spots = [{ c: 0, r: 0 }, { c: -1, r: 1 }, { c: 1, r: 1 }, { c: -2, r: 0 }]
  const w = ensureWorld()
  showcase(formation.map((s, i) => fakeUnit(s, i, spots[i])), { dist: 74, tilt: 0.24, yaw: 0, x: 0, z: 8 })
  if (w) {
    // 대형: 칸 좌표 대신 직접 배치
    const place = [[18, 0, -4], [-2, 0, -16], [-6, 0, 14], [-26, 0, 0]]
    ;[...w.units.values()].forEach((entry, i) => {
      entry.holder.position.set(...place[i])
      entry.holder.rotation.y = 0.35
    })
    w.target.set(-2, 0, 0)
  }
  const rank = rankOf(meta.xp)
  const medalCount = Object.keys(meta.medals).length
  ui.innerHTML = `
    <section class="title-screen">
      <div class="title-copy">
        <p class="eyebrow">함정사업부 홍보관 · 전략 시뮬레이션</p>
        <h1>OCEAN<br><span>COMMAND</span></h1>
        <p class="tagline">내가 설계한 함대로 훈련 해역을 지켜요.<br>레이더 하나, 흡음 타일 한 장이 전투를 바꿉니다.</p>
        <div class="title-actions">
          <button class="primary big" data-go="campaign">캠페인 · 청해 연합 훈련</button>
          <button class="ghost" data-go="yard">자유 작전</button>
          <button class="ghost" data-go="quick">추천 함대로 바로 출격</button>
        </div>
        <div class="title-meta">
          <span class="chip">계급 <b>${rank.name}</b></span>
        <span class="chip">캠페인 <b>${Object.keys(meta.campaign ?? {}).length}/${CAMPAIGN.length}장</b></span>
          <span class="chip">훈장 <b>${medalCount}/${MEDALS.length}</b></span>
          <button class="chip link" data-go="board">함장 순위 TOP 10</button>
          <a class="chip link" href="./hub.html">← 게임 센터</a>
        </div>
        <p class="fine">가상 함명과 게임용 능력치예요. 실제 전술·성능·배치 정보는 쓰지 않았어요.</p>
      </div>
    </section>`
  ui.querySelector('[data-go="campaign"]').onclick = () => { sfx('ui'); campaignMenu() }
  ui.querySelector('[data-go="yard"]').onclick = () => { sfx('ui'); campaign = null; yard() }
  ui.querySelector('[data-go="quick"]').onclick = () => {
    sfx('ui')
    campaign = null
    if (fleetCost(fleet) > BUDGET) fleet = structuredClone(DEFAULT_FLEET)
    missionSelect()
  }
  ui.querySelector('[data-go="board"]').onclick = () => { sfx('ui'); boardModal() }
}

function boardModal() {
  const modal = document.createElement('div')
  modal.className = 'modal'
  modal.innerHTML = `<div class="modal-card" role="dialog" aria-label="함장 순위">
    <h2>오늘의 함장 TOP 10</h2>
    ${boardHtml()}
    <h3>훈장</h3>
    <ul class="medal-grid">${MEDALS.map((m) => `<li data-got="${Boolean(meta.medals[m.id])}"><b>${m.name}</b><small>${m.text}</small></li>`).join('')}</ul>
    <div class="row-end"><button class="ghost" data-reset>기록 지우기(부스 운영용)</button><button class="primary" data-close>닫기</button></div>
  </div>`
  document.body.appendChild(modal)
  modal.querySelector('[data-close]').onclick = () => modal.remove()
  modal.querySelector('[data-reset]').onclick = () => {
    if (!modal.dataset.armed) {
      modal.dataset.armed = '1'
      modal.querySelector('[data-reset]').textContent = '한 번 더 누르면 모두 지워요'
      return
    }
    Object.assign(meta, { xp: 0, wins: 0, plays: 0, medals: {}, unlocked: {}, board: [], fleet: null })
    saveMeta(meta)
    fleet = structuredClone(DEFAULT_FLEET)
    modal.remove()
    title()
  }
}

function boardHtml(highlightAt) {
  if (!meta.board.length) return '<p class="muted">아직 기록이 없어요. 첫 번째 함장이 되어 보세요.</p>'
  return `<ol class="board">${meta.board.map((e, i) => `<li data-me="${e.at === highlightAt}"><span>${i + 1}</span><b>${esc(e.name)}</b><em>${e.letter}</em><small>${esc(e.mission)}</small><strong>${e.points}</strong></li>`).join('')}</ol>`
}

// ── 캠페인 ───────────────────────────────────────────────
function campaignMenu() {
  setScreen('brief')
  const cleared = meta.campaign ?? {}
  ui.innerHTML = `
    <section class="brief campaign">
      <header class="bar">
        <button class="ghost small" data-act="home">← 처음</button>
        <div class="bar-title"><small>가상 해역 '청해' · 연합 훈련</small><b>캠페인</b></div>
      </header>
      <p class="campaign-intro">조선소에서 갓 인도한 신조 함대의 함장이 되어, 연합 훈련에서 대항군 '흑조 함대'와 겨루고 폭풍 속 구조까지 해내세요. 모든 국가·함대·인물은 가상이에요.</p>
      <ol class="chapters">
        ${CAMPAIGN.map((c, i) => {
          const m = MISSIONS.find((x) => x.id === c.mission)
          const open = i === 0 || cleared[CAMPAIGN[i - 1].mission]
          return `<li><button class="chapter" data-ch="${i}" ${open ? '' : 'disabled'} data-done="${Boolean(cleared[c.mission])}">
            <span class="ch-num">${c.chapter}</span>
            <span class="ch-body"><b>${c.name}</b><small>${m.title} · 예산 ${c.budget}점 · ${m.rounds}턴</small></span>
            <em>${cleared[c.mission] ? cleared[c.mission] : open ? '▶' : '🔒'}</em>
          </button></li>`
        }).join('')}
      </ol>
    </section>`
  ui.querySelector('[data-act="home"]').onclick = () => { sfx('ui'); title() }
  ui.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = async () => {
    sfx('ui')
    campaign = Number(b.dataset.ch)
    const ch = CAMPAIGN[campaign]
    await dialog(ch.intro, `${ch.chapter} · ${ch.name}`)
    if (fleetCost(fleet) > ch.budget) fleet = structuredClone(DEFAULT_FLEET)
    yard()
  }))
}

/** 대화 장면. 눌러서 넘긴다. */
function dialog(lines, heading = '') {
  return new Promise((resolve) => {
    const modal = document.createElement('div')
    modal.className = 'modal story'
    document.body.appendChild(modal)
    let i = 0
    const draw = () => {
      const [who, text] = lines[i]
      const sp = SPEAKERS[who]
      modal.innerHTML = `<div class="story-card" style="--sp:${sp.color}" role="dialog" aria-live="polite">
        ${heading ? `<p class="story-head">${heading}</p>` : ''}
        <div class="story-line"><span class="portrait">${sp.mark}</span><div><b>${sp.name}</b><small>${sp.role}</small><p>${esc(text)}</p></div></div>
        <div class="row-end"><button class="ghost small" data-skip>건너뛰기</button><button class="primary" data-next>${i < lines.length - 1 ? '다음' : '확인'} (${i + 1}/${lines.length})</button></div>
      </div>`
      modal.querySelector('[data-next]').focus()
    }
    const close = () => {
      modal.remove()
      resolve()
    }
    modal.onclick = (e) => {
      if (e.target.closest('[data-skip]')) return close()
      sfx('ui')
      i += 1
      if (i >= lines.length) close()
      else draw()
    }
    draw()
  })
}

// ── 설계실 ───────────────────────────────────────────────
let yardSel = 0
/** 실시간 모드 한 단계 길이(초). */
const RT_SECONDS = 15
let yardPlane = null

function mpaName(m) {
  return SHOW_REAL_CLASS_NAMES ? `${m.name}(${m.real})` : m.name
}

function mpaHint(m) {
  return `<b>${mpaName(m)}</b> 궁극기 지원기 · 길이 ${m.spec.length}m · 날개폭 ${m.spec.span}m · ${m.spec.engine} · ${m.spec.speed}<small>${m.blurb}</small>`
}
let yardTab = 'hull'

const ROLE_NAME = { area: '구역 방공', mid: '탄도탄 중간 요격', point: '근접 방어 유도탄', strike: '대함', asw: '대잠' }

function pctText(p) {
  return `${Math.round(p * 100)}%`
}

/** 전무장설계 탭: 전투체계·유도탄·근접 방어포. */
function weaponsHtml(ship, left) {
  const sys = sysOf(ship)
  const cs = COMBAT_SYSTEMS[sys.cs]
  const slots = WEAPON_SLOTS[ship.hull]
  const wcost = (id) => WEAPONS[id].cost
  const csOpts = Object.values(COMBAT_SYSTEMS).filter((c) => c.hulls.includes(ship.hull))
  return `
    <div class="sys-block">
      <h3>전투체계 <small>함의 두뇌: 센서와 무장을 묶어 지휘해요</small></h3>
      <div class="opt-grid">${csOpts.map((c) => {
        const extra = c.cost - cs.cost
        return `<button class="opt" data-cs="${c.id}" aria-pressed="${c.id === sys.cs}" ${c.id !== sys.cs && extra > left ? 'disabled' : ''}><b>${c.name}</b><small>${c.bmd ? '탄도탄 요격 가능' : c.aegis ? '공중 방어' : '국산 체계'}</small><em>${c.cost}점</em></button>`
      }).join('')}</div>
      <p class="learn"><b>${cs.name}</b> ${cs.learn}</p>
    </div>
    <div class="sys-block">
      <h3>유도탄 <small>수직발사관 ${sys.wpn.length}/${slots}종 · 사거리·요격 확률은 게임용 단순화</small></h3>
      <ul class="wpn-list">${Object.values(WEAPONS).filter((w) => w.hulls.includes(ship.hull)).map((w) => {
        const on = sys.wpn.includes(w.id)
        const allowed = weaponAllowed(ship.hull, sys.cs, w.id)
        const why = !allowed ? (w.need === 'bmd' ? '이지스 기준선 9 필요' : 'SM 유도 체계 필요') : !on && sys.wpn.length >= slots ? '발사관 가득' : !on && wcost(w.id) > left ? '예산 부족' : ''
        const pk = w.role === 'mid' ? `탄도탄 ${pctText(w.pkTbm)}` : w.pkAir ? `대함미사일 ${pctText(w.pkAir)}${w.pkTbm ? ` · 탄도탄 ${pctText(w.pkTbm)}` : ''}` : ''
        return `<li><button class="wpn" data-wpn="${w.id}" aria-pressed="${on}" ${!on && why ? 'disabled' : ''}>
          <span class="wpn-head"><b>${w.name}</b><em>${w.cost}점</em></span>
          <span class="wpn-tags"><i>${ROLE_NAME[w.role]}</i>${w.range != null && w.role !== 'mid' ? `<i>우산 ${w.range}칸</i>` : w.role === 'mid' ? '<i>지도 전체</i>' : ''}${pk ? `<i>요격 ${pk}</i>` : ''}${w.ammo ? `<i>${w.ammo}회</i>` : ''}${why ? `<i class="no">${why}</i>` : ''}</span>
          <small>${w.learn}</small><small class="pub">공개 자료: ${w.pub}</small>
        </button></li>`
      }).join('')}</ul>
    </div>
    <div class="sys-block">
      <h3>근접 방어포 <small>마지막 방어층</small></h3>
      <div class="opt-grid">${Object.values(GUNS).map((g) => `<button class="opt" data-gun="${g.id}" aria-pressed="${g.id === sys.gun}"><b>${g.name}</b><small>요격 ${pctText(g.pk)}</small><em>${g.cost}점</em></button>`).join('')}</div>
      <p class="learn">${GUNS[sys.gun].learn}</p>
    </div>`
}

/** 기장설계 탭: 추진 방식·가스터빈. */
function engineHtml(ship, left) {
  const sys = sysOf(ship)
  const p = PROPULSION[sys.prop]
  const power = powerOf(ship.hull, sys.prop, sys.gt)
  const need = POWER_NEED[ship.hull]
  const mv = powerMove(ship.hull, sys.prop, sys.gt)
  return `
    <div class="sys-block">
      <h3>추진 방식 <small>"또는(O)"은 바꿔 쓰고, "그리고(A)"는 함께 돌려요</small></h3>
      <div class="opt-grid prop">${Object.values(PROPULSION).map((q) => {
        const extra = q.cost - p.cost
        return `<button class="opt" data-prop="${q.id}" aria-pressed="${q.id === sys.prop}" ${q.id !== sys.prop && extra > left ? 'disabled' : ''}><b>${q.name}</b><small>${q.full}</small><em>${q.cost}점</em></button>`
      }).join('')}</div>
      <div class="learn prop-card">
        <b>${p.name} · ${p.full}</b> ${p.learn}
        <div class="prop-meters">
          <span>최고 속력<i style="--v:${(mv + 1) / 2}"></i><em>${mv > 0 ? '기동 +1' : mv < 0 ? '기동 -1' : '보통'}</em></span>
          <span>연비(전속 횟수)<i style="--v:${p.fuel / 3}"></i><em>${p.fuel}회 · +${p.dash}칸</em></span>
          <span>조용함<i style="--v:${(p.quiet + 1) / 2}"></i><em>${p.quiet > 0 ? '잠수함이 1칸 덜 들어요' : p.quiet < 0 ? '1칸 더 잘 들려요' : '보통'}</em></span>
        </div>
        <small class="pub">참고: ${p.real}</small>
      </div>
    </div>
    <div class="sys-block">
      <h3>가스터빈 <small>${p.gt[ship.hull]}기 탑재${p.together ? '' : ' · 전속 때 이 중 하나씩 바꿔 쓰는 방식이 아니라 묶음 출력 기준'}</small></h3>
      <div class="opt-grid">${Object.values(TURBINES).map((t) => {
        const extra = t.cost - TURBINES[sys.gt].cost
        return `<button class="opt" data-gt="${t.id}" aria-pressed="${t.id === sys.gt}" ${t.id !== sys.gt && extra > left ? 'disabled' : ''}><b>${t.name}</b><small>${t.mw}MW급</small><em>${t.cost}점</em></button>`
      }).join('')}</div>
      <div class="power" style="--p:${Math.min(1, power / (need * 1.5))};--need:${1 / 1.5}">
        <span>출력 ${power}MW / 필요 ${need}MW</span><i></i>
        <small>${mv > 0 ? '필요 출력보다 15% 넘게 남아 기동 +1' : mv < 0 ? '필요 출력의 70%도 안 돼 기동 -1' : '제 속력을 낼 만큼'}</small>
      </div>
      <p class="learn">${TURBINES[sys.gt].learn} 출력은 공개 자료의 대략적인 급이고, 필요 출력은 게임용 가정이에요.</p>
    </div>`
}

function specHtml(hull) {
  const sp = hull.spec
  const src = SPEC_SOURCES[hull.id]
  const rows = [['길이', `${sp.length}m`], ['폭', `${sp.beam}m`], ['배수량', `${sp.disp}톤`], ['최대 속력', `${sp.speed}노트`], ['항속', sp.range ? `${sp.range.toLocaleString()}해리` : '비공개'],
    ['추진', sp.prop], ['승조원', sp.crew ? `${sp.crew}명` : '비공개'], ['무장', sp.arms], ['항공', sp.heli], ...(sp.cargo ? [['적재', sp.cargo]] : [])]
  return `<details class="spec-card"><summary>공개 제원 보기 <small>대표 함급 기준·가상 함명</small></summary>
    <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(String(v))}</dd></div>`).join('')}</dl>
    ${src ? `<p class="spec-src">출처: <a href="${src[1]}" target="_blank" rel="noopener">${esc(src[0])}</a></p>` : ''}</details>`
}

function presetsHtml(ship) {
  const list = PRESETS[ship.hull] ?? []
  if (!list.length) return ''
  return `<div class="presets"><span>공개 구성 불러오기</span>${list.map((p) => `<button class="ghost small" data-preset="${p.id}">${presetLabel(p)}</button>`).join('')}<button class="ghost small" data-preset="default">기본</button></div>`
}

function sourcesHtml() {
  return `<details class="sources"><summary>공개 자료 출처와 단순화 원칙</summary>
    <p>사거리·요격 확률·출력은 아래 공개 자료를 참고해 게임용으로 줄이고 단순화한 가정이에요. 실제 성능·교전 절차와 다릅니다. 함명은 모두 가상이에요.</p>
    <ul>${SOURCES.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${t}</a></li>`).join('')}</ul>
  </details>`
}

function yard() {
  battle = null
  setScreen('yard')
  if (yardSel >= fleet.length) yardSel = 0
  renderYard()
}

function previewSelected() {
  if (yardPlane) {
    showcase([], { dist: 58, tilt: 0.3, yaw: world?.view.yaw ?? 0.6, x: 0, z: 0 })
    if (world) {
      world.showAircraft(yardPlane)
      world.target.set(0, 7, 0)
      world.showcase = 'spin'
      world.setViewShift(innerWidth <= 760 ? 0.3 : 0)
    }
    return
  }
  world?.showAircraft(null)
  const ship = fleet[yardSel]
  if (!ship) return showcase([], { dist: 40, tilt: 0.3 })
  const sub = HULLS[ship.hull].kind === 'sub'
  const keepYaw = world?.view.yaw ?? 0.6
  showcase([fakeUnit(ship, yardSel)], { dist: sub ? 22 : 23, tilt: sub ? 0.4 : 0.24, yaw: keepYaw, x: 0, z: 0 })
  if (world) {
    world.showcase = 'spin'
    world.setViewShift(innerWidth <= 760 ? 0.3 : 0)
  }
}

function renderYard() {
  const used = fleetCost(fleet)
  const left = budget() - used
  const chapter = campaign != null ? CAMPAIGN[campaign] : null
  const ship = fleet[yardSel]
  const hull = ship && HULLS[ship.hull]
  const stats = ship && shipStats(ship)
  const base = ship && shipStats(ship, false)
  const skill = ship && skillOf({ hull: ship.hull })
  ui.innerHTML = `
    <section class="yard">
      <header class="bar">
        <button class="ghost small" data-act="home">← 처음</button>
        <div class="bar-title"><small>${chapter ? `${chapter.chapter} ${chapter.name}` : '1단계'}</small><b>함대 설계실</b></div>
        <div class="budget" style="--used:${Math.min(1, used / budget())}" data-over="${left < 0}"><span>설계 예산</span><b>${used} / ${budget()}</b><i></i></div>
        <button class="primary" data-act="launch" ${fleet.length && left >= 0 ? '' : 'disabled'}>${chapter ? '출격 ▶' : '작전 선택 →'}</button>
      </header>
      <aside class="panel fleet-panel">
        <h2>내 함대 <small>${fleet.length}/${MAX_SHIPS}척</small></h2>
        <ul class="fleet-list">
          ${fleet.map((s, i) => `<li><button class="ship-card" data-sel="${i}" aria-pressed="${i === yardSel}" style="--accent:${HULLS[s.hull].tint}">
            <span class="ship-kind">${HULL_GROUPS.find(([g]) => g === HULLS[s.hull].group)?.[1] ?? '수상함'} · ${HULLS[s.hull].role}</span>
            <b>${esc(s.name)}</b><small>${HULLS[s.hull].short}${s.tail ? ` · ${TAILS[s.tail].name}` : ''}</small>
            <em>${shipCost(s)}점</em><span class="lv-dots">${Object.values(s.up).reduce((a, b) => a + b, 0)} 업그레이드</span>
          </button>${fleet.length > 1 ? `<button class="remove" data-del="${i}" aria-label="${esc(s.name)} 빼기">×</button>` : ''}</li>`).join('')}
        </ul>
        <h3>궁극기 지원기 <small>대잠초계기 · 눌러서 3D 보기</small></h3>
        <div class="mpa-pick">${Object.values(MPA_TYPES).map((m) => `<button class="mpa-card" data-mpa="${m.id}" aria-pressed="${(meta.mpa ?? 'p3') === m.id}">
          <b>${mpaName(m)}</b><small>반경 ${m.radius}칸 · 경어뢰 ${m.torpedoes}발</small></button>`).join('')}</div>
        <h3>함정 추가</h3>
        ${HULL_GROUPS.map(([gid, gname, gnote]) => `<div class="add-group"><h4>${gname} <small>${gnote}</small></h4><div class="add-grid">
          ${Object.values(HULLS).filter((h) => h.group === gid).map((h) => {
            const locked = ['ssn', 'ssx'].includes(h.id) && !meta.unlocked.ssn
            const cant = fleet.length >= MAX_SHIPS || h.cost > left
            return `<button class="add-hull" data-add="${h.id}" ${locked || cant ? 'disabled' : ''} style="--accent:${h.tint}">
              <b>${h.short}</b><small>${locked ? '🔒 첫 승리 시 해금' : h.role}</small><em>${h.cost}점</em></button>`
          }).join('')}
        </div></div>`).join('')}
        <p class="tip">팁: 함을 늘릴지, 적은 함을 업그레이드할지가 핵심이에요. 잠수함은 숨어서 다가가 방어를 무시하는 어뢰를 쏘고, 호위함은 잠수함을 찾아요. 군수지원함은 옆 아군을 보급하고, 해양경찰 경비함은 다친 아군을 구조해요.</p>
      </aside>
      ${left < 0 ? `<p class="over-note">예산을 ${-left}점 넘었어요. 업그레이드를 낮추거나 함을 빼세요.</p>` : ''}
      <div class="viewport-hint">${yardPlane ? mpaHint(MPA_TYPES[yardPlane]) : ship ? `<b>${esc(ship.name)}</b> ${hull.name}<small>${hull.blurb}</small>` : ''}</div>
      ${ship ? `<aside class="panel up-panel">
        <h2>${hull.short} 설계 <small>${shipCost(ship)}점</small></h2>
        ${hull.systems ? `<div class="sys-tabs" role="tablist">${[['hull', '선체·센서'], ['weapons', '전무장설계'], ['engine', '기장설계']].map(([id, t]) => `<button role="tab" data-tab="${id}" aria-selected="${yardTab === id}">${t}</button>`).join('')}</div>` : ''}
        ${hull.systems && yardTab !== 'hull' ? `${presetsHtml(ship)}${yardTab === 'weapons' ? weaponsHtml(ship, left) : engineHtml(ship, left)}${sourcesHtml()}` : `
        ${hull.tails ? `<div class="tail-pick"><span>선미 타</span>${Object.entries(TAILS).map(([id, t]) => `<button data-tail="${id}" aria-pressed="${(ship.tail ?? 'plus') === id}"><b>${t.name}</b><small>${t.note}</small></button>`).join('')}</div>` : ''}
        <ul class="slots">
          ${hull.slots.map((slot) => {
            const u = UPGRADES[slot]
            const lv = ship.up[slot] ?? 0
            return `<li><div><b>${u.name}</b><small>${u.area} · ${u.note}</small></div>
              <div class="lv" role="group" aria-label="${u.name} 단계">${[0, 1, 2].map((n) => {
                const extra = UPGRADE_COST[n] - UPGRADE_COST[lv]
                const cant = extra > left
                return `<button data-slot="${slot}" data-lv="${n}" aria-pressed="${n === lv}" ${cant && n !== lv ? 'disabled' : ''}>${n === 0 ? '기본' : `Lv.${n}`}<small>${n === 0 ? '0' : `+${UPGRADE_COST[n]}`}</small></button>`
              }).join('')}</div></li>`
          }).join('')}
        </ul>
        <div class="stat-table">
          ${['hp', 'move', 'radar', 'sonar', 'stealth', 'atkS', 'atkU', 'range', 'def'].map((k) => {
            const d = stats[k] - base[k]
            return `<div title="${STAT_INFO[k][1]}"><span>${STAT_INFO[k][0]}</span><i style="--v:${Math.min(1, stats[k] / 10)}"></i><b>${stats[k]}${d ? `<em>+${d}</em>` : ''}</b></div>`
          }).join('')}
        </div>
        ${skill ? `<p class="skill-note"><b>함장 지휘 · ${skill.name}</b> ${skill.text} (${skill.repeat ? '매 턴 1회' : '한 판 1회'})</p>` : ''}
        ${hull.spec ? specHtml(hull) : ''}
        ${hull.systems ? `<p class="skill-note"><b>설계 요약</b> ${COMBAT_SYSTEMS[sysOf(ship).cs].name} · ${sysOf(ship).wpn.map((w) => WEAPONS[w].short).join('·') || '유도탄 없음'} · ${PROPULSION[sysOf(ship).prop].name}+${TURBINES[sysOf(ship).gt].name}</p>` : ''}`}
      </aside>` : ''}
    </section>`
  previewSelected()
  ui.querySelector('[data-act="home"]').onclick = () => { sfx('ui'); title() }
  ui.querySelector('[data-act="launch"]').onclick = () => {
    sfx('launch')
    persistFleet()
    if (chapter) startBattle(MISSIONS.find((m) => m.id === chapter.mission))
    else missionSelect()
  }
  ui.querySelectorAll('[data-sel]').forEach((b) => (b.onclick = () => { sfx('ui'); yardSel = Number(b.dataset.sel); yardPlane = null; renderYard() }))
  ui.querySelectorAll('[data-mpa]').forEach((b) => (b.onclick = () => {
    sfx('ui')
    meta.mpa = b.dataset.mpa
    saveMeta(meta)
    yardPlane = b.dataset.mpa
    renderYard()
  }))
  ui.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
    sfx('ui')
    fleet.splice(Number(b.dataset.del), 1)
    yardSel = Math.min(yardSel, fleet.length - 1)
    renderYard()
  }))
  ui.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => {
    sfx('build')
    const h = HULLS[b.dataset.add]
    const name = SHIP_NAMES.find((n) => !fleet.some((s) => s.name === n)) ?? h.short
    fleet.push({ hull: h.id, up: {}, ...(h.tails ? { tail: h.subClass === 'n' ? 'x' : 'plus' } : {}), ...(h.systems ? { sys: { ...DEFAULT_SYSTEMS[h.id], wpn: [...DEFAULT_SYSTEMS[h.id].wpn] } } : {}), name })
    yardSel = fleet.length - 1
    renderYard()
  }))
  ui.querySelectorAll('[data-slot]').forEach((b) => (b.onclick = () => {
    sfx('build')
    ship.up[b.dataset.slot] = Number(b.dataset.lv)
    if (!ship.up[b.dataset.slot]) delete ship.up[b.dataset.slot]
    renderYard()
  }))
  ui.querySelectorAll('[data-tail]').forEach((b) => (b.onclick = () => { sfx('build'); ship.tail = b.dataset.tail; renderYard() }))
  ui.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { sfx('ui'); yardTab = b.dataset.tab; renderYard() }))
  const setSys = (patch) => {
    sfx('build')
    ship.sys = { ...sysOf(ship), ...patch }
    ship.sys = sysOf(ship)
    renderYard()
  }
  ui.querySelectorAll('[data-cs]').forEach((b) => (b.onclick = () => setSys({ cs: b.dataset.cs })))
  ui.querySelectorAll('[data-gun]').forEach((b) => (b.onclick = () => setSys({ gun: b.dataset.gun })))
  ui.querySelectorAll('[data-prop]').forEach((b) => (b.onclick = () => setSys({ prop: b.dataset.prop })))
  ui.querySelectorAll('[data-gt]').forEach((b) => (b.onclick = () => setSys({ gt: b.dataset.gt })))
  ui.querySelectorAll('[data-wpn]').forEach((b) => (b.onclick = () => {
    const cur = sysOf(ship).wpn
    const id = b.dataset.wpn
    setSys({ wpn: cur.includes(id) ? cur.filter((w) => w !== id) : [...cur, id] })
  }))
  ui.querySelectorAll('[data-preset]').forEach((b) => (b.onclick = () => {
    const p = (PRESETS[ship.hull] ?? []).find((x) => x.id === b.dataset.preset)
    const { cs, wpn, gun, prop, gt } = p ?? DEFAULT_SYSTEMS[ship.hull]
    setSys({ cs, wpn: [...wpn], gun, prop, gt })
  }))
}

function persistFleet() {
  meta.fleet = fleet
  saveMeta(meta)
}

// ── 작전 선택 ─────────────────────────────────────────────
function missionSelect() {
  setScreen('brief')
  persistFleet()
  ui.innerHTML = `
    <section class="brief">
      <header class="bar">
        <button class="ghost small" data-act="yard">← 설계실</button>
        <div class="bar-title"><small>2단계</small><b>작전 선택</b></div>
      </header>
      <div class="brief-fleet">${fleet.map((s) => `<span style="--accent:${HULLS[s.hull].tint}"><b>${esc(s.name)}</b> ${HULLS[s.hull].short}</span>`).join('')}<em>${fleetCost(fleet)} / ${BUDGET}점</em></div>
      <p class="brief-note">자유 작전은 캠페인 작전도 모두 고를 수 있어요.</p>
      <div class="mode-pick" role="group" aria-label="진행 방식">
        <span>진행 방식</span>
        <button class="ghost small" data-mode="turn" aria-pressed="${!meta.realtime}">턴제 <small>한 턴씩 생각하며</small></button>
        <button class="ghost small" data-mode="rt" aria-pressed="${Boolean(meta.realtime)}">실시간(RTS) <small>${RT_SECONDS}초마다 시간이 흘러요</small></button>
      </div>
      <div class="mode-pick faction-pick" role="group" aria-label="대항군">
        <span>대항군 <small>(자유 작전)</small></span>
        ${Object.keys(FACTIONS).map((id) => `<button class="ghost small" data-faction="${id}" aria-pressed="${(meta.faction ?? 'black') === id}">${esc(factionName(id))} <small>${esc(FACTIONS[id].note ?? '')}</small></button>`).join('')}
      </div>
      <h3 class="mission-group">훈련 해역 '청해'(가상)</h3>
      <div class="mission-grid">
        ${MISSIONS.filter((m) => !m.real).map((m) => `<button class="mission-card" data-mission="${m.id}">
          <span class="rank">${m.rank}</span>
          <h2>${m.title}</h2>
          <p>${m.brief}</p>
          <ul><li>${m.rounds}턴</li><li>대항군 ${m.red.length}척</li>${m.convoy ? '<li>화물선 2척 호위</li>' : m.base ? '<li>탄도탄 방어</li>' : m.rescue ? '<li>구조 3곳</li>' : m.buoys.length ? '<li>부표 3곳</li>' : '<li>잠수함 사냥</li>'}</ul>
          <b class="go">출격 ▶</b>
        </button>`).join('')}
      </div>
      <h3 class="mission-group">한반도 실제 해역 <small>공개 수심 자료를 게임용으로 단순화한 지형</small></h3>
      <div class="mission-grid sea-grid">
        ${MISSIONS.filter((m) => m.real).map((m) => `<button class="mission-card sea-card" data-mission="${m.id}" style="--sea:${m.sea.color}">
          <canvas class="sea-thumb" width="320" height="196" data-thumb="${m.id}" aria-hidden="true"></canvas>
          <span class="rank">${m.sea.name}</span>
          <h2>${m.title}</h2>
          <p>${m.brief}</p>
          <ul><li>${m.rounds}턴</li><li>대항군 ${m.red.length}척</li><li>칸 간격 약 ${m.real.spacing}km</li><li>최대 수심 약 ${Math.max(...Object.values(m.depth)).toLocaleString()}m</li></ul>
          <b class="go">출격 ▶</b>
        </button>`).join('')}
      </div>
      <p class="brief-note">수심 규칙: 40m 미만 얕은 바다에는 잠수함이 못 들어가요. 200m 이상 깊은 바다의 잠수함은 정숙 +1(변온층 아래로 숨기). 지형 출처: AWS Terrain Tiles(GEBCO·ETOPO1 등 공개 수심 합성).</p>
      <div class="howto">
        <h3>조작</h3>
        <ol>
          <li><b>함 선택</b> 우리 함(파란 고리)을 눌러요.</li>
          <li><b>이동</b> 파란 칸을 누르면 움직여요. 지도는 끌어서 옮기고 두 손가락·휠로 확대해요.</li>
          <li><b>공격</b> 붉은 고리 적을 한 번 누르면 예상 피해, 한 번 더 누르면 발사해요.</li>
          <li><b>지휘</b> 함마다 한 판에 한 번 쓰는 함장 스킬이 있어요.</li>
          <li><b>위협 예고</b> 붉은 칸은 다음 턴 보이는 적이 닿을 수 있는 곳이에요. 숨은 잠수함은 표시되지 않아요.</li>
        </ol>
      </div>
    </section>`
  ui.querySelector('[data-act="yard"]').onclick = () => { sfx('ui'); yard() }
  ui.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => {
    sfx('ui')
    meta.realtime = b.dataset.mode === 'rt'
    saveMeta(meta)
    ui.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
  }))
  ui.querySelectorAll('[data-faction]').forEach((b) => (b.onclick = () => {
    sfx('ui')
    meta.faction = b.dataset.faction
    saveMeta(meta)
    ui.querySelectorAll('[data-faction]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
  }))
  ui.querySelectorAll('[data-mission]').forEach((b) => (b.onclick = () => { sfx('launch'); startBattle(MISSIONS.find((m) => m.id === b.dataset.mission)) }))
  ui.querySelectorAll('[data-thumb]').forEach((cv) => paintSeaThumb(cv, MISSIONS.find((m) => m.id === cv.dataset.thumb)))
}

/** 실제 해역 작전 카드의 미니 해도: 수심 음영 + 육각 작전 구역 + 거점 표시. */
function paintSeaThumb(canvas, m) {
  const r = m.real
  const padLon = (r.east - r.west) * 0.08
  const padLat = (r.north - r.south) * 0.08
  const view = { west: r.west - padLon, east: r.east + padLon, north: r.north + padLat, south: r.south - padLat }
  const map = paintRelief(canvas, view)
  const g = canvas.getContext('2d')
  g.strokeStyle = 'rgba(255,255,255,.85)'
  g.setLineDash([5, 4])
  g.lineWidth = 1.5
  g.strokeRect(map.lonToX(r.west), map.latToY(r.north), map.lonToX(r.east) - map.lonToX(r.west), map.latToY(r.south) - map.latToY(r.north))
  g.setLineDash([])
  g.font = '700 11px system-ui, sans-serif'
  for (const f of m.labels) {
    const x = map.lonToX(f.lon)
    const y = map.latToY(f.lat)
    g.fillStyle = 'rgba(4,20,32,.7)'
    const w = g.measureText(f.name).width + 8
    g.fillRect(x - w / 2, y - 18, w, 15)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.fillText(f.name, x, y - 7)
    g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill()
  }
}

// ── 전투 ─────────────────────────────────────────────────
function startBattle(mission) {
  const w = ensureWorld()
  setScreen('battle')
  if (!w) {
    ui.innerHTML = '<p class="panel">이 기기에서 3D 그래픽(WebGL)을 쓸 수 없어요.</p>'
    return
  }
  w.showcase = false
  w.showAircraft(null)
  w.noLabels = false
  w.clearUnits()
  w.view.yaw = 0
  w.userZoomed = false
  w.setViewShift(innerWidth <= 760 ? 0.1 : 0.04)
  w.setStorm(false)
  w.setMission(mission)
  battle = new Battle(mission, w)
}

class Battle {
  constructor(mission, w) {
    this.mission = mission
    this.w = w
    this.state = newBattle(mission, structuredClone(fleet), { faction: campaign != null ? 'black' : (meta.faction ?? 'black') })
    this.state.mpa = MPA_TYPES[meta.mpa] ? meta.mpa : 'p3'
    this.realtime = Boolean(meta.realtime)
    this.rtLeft = RT_SECONDS
    this.paused = false
    this.fleetDesign = structuredClone(fleet)
    this.sel = null
    this.pending = null
    this.busy = false
    this.showThreat = false
    w.threatAt = (u) => (u.side === 'blue' && !u.disabled && !u.arrived && this.state.phase === 'blue' && visibleTo(this.state, 'red', u) ? this.threats?.get(key(u.pos)) ?? 0 : 0)
    this.render()
    this.refresh()
    if (mission.harbor) {
      // 출항 연출: 해군기지 정박지를 가까이 비추다가 작전 해역 전체로 물러난다
      const berth = mission.harbor.berths[0]
      w.target.set(...cellXZ(berth)).setY(0)
      Object.assign(w.view, { dist: 70, tilt: 0.55, yaw: -0.5 })
      w.camMode = 'intro' // 화면 크기 맞춤(fit)이 연출 시점을 덮지 않게
      sfx('horn')
      this.banner(`⚓ ${mission.harbor.name} 출항`, `${mission.title} · 방파제 어귀(동쪽)로 빠져나가세요`).then(() => {
        if (w.camMode === 'intro') w.setCamMode('normal')
        return this.banner(`${mission.title}`, '1턴 · 우리 턴')
      }).then(() => this.playStory(this.state.opening ?? []))
    } else this.banner(`${mission.title}`, `1턴 · 우리 턴 · 대항군 ${factionName(this.state.faction ?? 'black')}`).then(() => this.playStory(this.state.opening ?? []))
    const first = combatants(this.state, 'blue')[0]
    if (first) this.select(first.id, false)
    if (innerWidth <= 760 && first) {
      w.userZoomed = true
      w.focusOn(first.pos, 175)
    }
  }

  visibleIds() {
    const ids = new Set()
    for (const u of this.state.units) {
      if (u.side === 'blue' || visibleTo(this.state, 'blue', u)) ids.add(u.id)
      if (u.disabled) ids.add(u.id)
    }
    return ids
  }

  render() {
    ui.innerHTML = `
      <section class="battle-ui">
        <header class="hud">
          <button class="ghost small" data-act="menu" aria-label="메뉴">☰</button>
          <div class="hud-title"><small>${this.mission.title}${this.state.faction && this.state.faction !== 'black' ? ` · 대항 ${esc(factionName(this.state.faction))}` : ''}</small><b class="round"></b></div>
          <div class="hud-score"></div>
          <button class="ult" data-act="ult" title="궁극기: 대잠초계기 호출 (U). 턴마다·명중·격침으로 게이지가 차요"><span class="ult-fill"></span><b>✈ 대잠초계기</b><small class="ult-pct"></small></button>
          ${this.realtime ? `<div class="rt-clock" title="실시간 모드: 시간이 다 되면 손 안 댄 함은 사거리 안 적을 스스로 공격하고, 대항군이 움직여요 (P 일시정지)"><i></i><b></b><button class="ghost small" data-act="pause">⏸</button></div>` : ''}
          <button class="ghost small" data-act="view" title="시점 바꾸기 (V) · 회전 [ ] 또는 가운데 버튼·Alt+끌기">시점</button>
          <button class="ghost small toggle" data-act="threat" aria-pressed="false" title="보이는 적 전체의 다음 턴 사정권 표시">위협</button>
          <button class="ghost small toggle" data-act="ranges" aria-pressed="true" title="고른 함의 레이더(초록)·소나(하늘)·무장(빨강) 범위 (R)">범위</button>
          <button class="ghost small toggle" data-act="sound" aria-pressed="${soundOn()}">소리</button>
        </header>
        <div class="banner" hidden></div>
        <div class="hover-tip" hidden></div>
        <footer class="dock">
          <div class="unit-card"></div>
          <div class="fleet-bar" role="group" aria-label="함대 지휘">
            <button class="ghost small toggle" data-act="fleet" aria-pressed="false" title="여러 척을 골라 한꺼번에 움직이고 쏘기 (F)">함대 지휘</button>
            <button class="ghost small" data-act="all" title="움직일 수 있는 우리 함 모두 고르기 (A)">전체 선택</button>
            <span class="form-pick">${Object.entries(FORMATIONS).map(([id, f]) => `<button class="ghost small" data-form="${id}" aria-pressed="${id === 'keep'}" title="${f.note} (${f.key})">${f.name}</button>`).join('')}</span>
            <button class="ghost small" data-act="undo" disabled title="공격·대기 전 이동 되돌리기 (Z)">↶ 되돌리기</button>
          </div>
          <div class="actions">
            <button class="ghost" data-act="next">다음 함</button>
            <button class="ghost" data-act="skill" disabled>지휘</button>
            <button class="ghost" data-act="dash" disabled title="연료를 써서 이번 턴 기동 증가(추진 방식마다 횟수가 달라요)">전속</button>
            <button class="ghost" data-act="wait" disabled>대기</button>
            <button class="primary" data-act="end">턴 종료 ▶</button>
          </div>
          <div class="depth-pick" hidden role="group" aria-label="잠수함 심도">
            <span class="depth-title">심도 <small>S 위로 · D 아래로</small></span>
            ${DEPTH_ORDER.map((d) => `<button class="ghost small" data-depth="${d}" title="${DEPTHS[d].name}: ${DEPTHS[d].note}">${DEPTHS[d].short}</button>`).join('')}
            <span class="battery" title="배터리: 잠항하면 줄고 부상·잠망경 심도(스노클)에서 충전돼요"><i></i><b></b></span>
          </div>
          <p class="hint"></p>
          <ol class="log"></ol>
        </footer>
      </section>`
    const $ = (s) => ui.querySelector(s)
    // 넓은 화면: 함 정보·무장 패널을 오른쪽 옆 패널로(지도 가림 방지)
    if (matchMedia('(min-width: 1100px)').matches) ui.querySelector('.battle-ui').appendChild($('.unit-card'))
    this.group = []
    this.formation = 'keep'
    this.fleetMode = false
    this.el = { tip: $('.hover-tip'), view: $('[data-act="view"]'), fleet: $('[data-act="fleet"]'), undo: $('[data-act="undo"]'), forms: [...ui.querySelectorAll('[data-form]')], formPick: $('.form-pick'), round: $('.round'), score: $('.hud-score'), card: $('.unit-card'), hint: $('.hint'), log: $('.log'), banner: $('.banner'), end: $('[data-act="end"]'), skill: $('[data-act="skill"]'), wait: $('[data-act="wait"]'), dash: $('[data-act="dash"]') }
    $('[data-act="dash"]').onclick = () => this.dash()
    $('[data-act="fleet"]').onclick = () => this.toggleFleet()
    $('[data-act="all"]').onclick = () => this.selectAll()
    $('[data-act="undo"]').onclick = () => this.undo()
    for (const b of ui.querySelectorAll('[data-form]')) b.onclick = () => this.setFormation(b.dataset.form)
    $('[data-act="end"]').onclick = () => this.endTurn()
    $('[data-act="wait"]').onclick = () => {
      if (!this.sel || this.busy) return
      waitUnit(this.state, this.sel)
      sfx('ui')
      this.nextUnit()
    }
    $('[data-act="skill"]').onclick = () => this.skill()
    $('[data-act="ult"]').onclick = () => this.ult()
    $('[data-act="view"]').onclick = () => this.cycleView()
    ui.querySelectorAll('[data-depth]').forEach((b) => (b.onclick = () => this.dive(b.dataset.depth)))
    if (this.realtime) {
      $('[data-act="pause"]').onclick = () => this.togglePause()
      this.rtTimer = setInterval(() => this.rtTick(0.1), 100)
    }
    $('[data-act="next"]').onclick = () => { sfx('ui'); this.nextUnit(true) }
    this.showRanges = true
    $('[data-act="ranges"]').onclick = (e) => {
      this.showRanges = !this.showRanges
      e.currentTarget.setAttribute('aria-pressed', String(this.showRanges))
      this.refresh()
    }
    this.el.card.onclick = (e) => {
      const b = e.target.closest('[data-aim]')
      if (b) this.setAim(b.dataset.aim)
      if (e.target.closest('[data-helo]')) this.skill()
    }
    $('[data-act="threat"]').onclick = (e) => {
      this.showThreat = !this.showThreat
      e.currentTarget.setAttribute('aria-pressed', String(this.showThreat))
      this.refresh()
    }
    $('[data-act="sound"]').onclick = (e) => {
      setSound(!soundOn())
      e.currentTarget.setAttribute('aria-pressed', String(soundOn()))
    }
    $('[data-act="menu"]').onclick = () => this.menu()
    this.keys = (e) => {
      if (document.body.dataset.screen !== 'battle' || this.busy) return
      if (e.key === 'Enter' || e.key === 'e' || e.key === 'E') this.endTurn()
      else if (e.key === 'Tab' || e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        this.nextUnit(true)
      } else if (e.key === 'q' || e.key === 'Q') this.skill()
      else if (e.key === 'u' || e.key === 'U') this.ult()
      else if (e.key === 'v' || e.key === 'V') this.cycleView()
      else if (e.key === 'd' || e.key === 'D') this.dive(1)
      else if (e.key === 's' || e.key === 'S') this.dive(-1)
      else if ((e.key === 'p' || e.key === 'P') && this.realtime) this.togglePause()
      else if (e.key === '[') this.w.rotateView(-Math.PI / 4)
      else if (e.key === ']') this.w.rotateView(Math.PI / 4)
      else if (e.key === ' ') {
        e.preventDefault()
        if (this.sel) {
          waitUnit(this.state, this.sel)
          this.nextUnit()
        }
      } else if (e.key === 'Escape') {
        if (this.ultAim) {
          this.ultAim = false
          this.refresh()
        } else if (this.fleetMode) this.toggleFleet(false)
        else this.select(null)
      } else if (e.key === 'f' || e.key === 'F') this.toggleFleet()
      else if (e.key === 'a' || e.key === 'A') this.selectAll()
      else if (e.key === 'z' || e.key === 'Z') this.undo()
      else if (e.key === 'r' || e.key === 'R') ui.querySelector('[data-act="ranges"]')?.click()
      else {
        const form = Object.entries(FORMATIONS).find(([, f]) => f.key === e.key)
        if (form) this.setFormation(form[0])
      }
    }
    addEventListener('keydown', this.keys)
    this.shiftKeys = (e) => { this.shiftHeld = e.shiftKey }
    addEventListener('keydown', this.shiftKeys)
    addEventListener('keyup', this.shiftKeys)
  }

  menu() {
    const modal = document.createElement('div')
    modal.className = 'modal'
    modal.innerHTML = `<div class="modal-card small"><h2>작전 일시정지</h2>
      <button class="primary" data-m="resume">계속하기</button>
      <button class="ghost" data-m="restart">처음부터 다시</button>
      <button class="ghost" data-m="yard">설계실로</button>
      <button class="ghost" data-m="title">타이틀로</button></div>`
    document.body.appendChild(modal)
    modal.onclick = (e) => {
      const m = e.target.dataset?.m
      if (!m && e.target !== modal) return
      modal.remove()
      if (m === 'restart') this.leave(() => startBattle(this.mission))
      if (m === 'yard') this.leave(yard)
      if (m === 'title') this.leave(title)
    }
  }

  leave(next) {
    this.stopClock()
    removeEventListener('keydown', this.keys)
    removeEventListener('keydown', this.shiftKeys)
    removeEventListener('keyup', this.shiftKeys)
    battle = null
    next()
  }

  unit(id) {
    return unitById(this.state, id)
  }

  select(id, focus = true) {
    if (id !== this.sel) this.aim = null
    this.sel = id
    if (id && this.w.camMode === 'close') this.w.follow = id
    this.pending = null
    this.pendingCell = null
    this.plan = null
    const u = id && this.unit(id)
    if (u && focus) this.w.focusOn(u.pos)
    this.refresh()
  }

  nextUnit(force = false) {
    const list = combatants(this.state, 'blue').filter((u) => !u.acted && (!u.moved || targetsFrom(this.state, u).length))
    if (!list.length) {
      this.select(null)
      return
    }
    const idx = list.findIndex((u) => u.id === this.sel)
    const next = force ? list[(idx + 1) % list.length] : list.find((u) => u.id !== this.sel) ?? list[0]
    this.select(next.id)
  }

  hover(cell, x, y) {
    this.tipAt(cell, x, y)
    if (!this.ultAim) return
    this.ultHover = cell
    this.setLayers()
  }

  /** 마우스를 올린 함정의 정보 창(보이는 함만). */
  tipAt(cell, x, y) {
    const tip = this.el.tip
    if (!tip) return
    const st = this.state
    const u = cell && unitAt(st, cell)
    if (!u || u.static || (u.side === 'red' && !visibleTo(st, 'blue', u)) || document.body.dataset.screen !== 'battle') {
      tip.hidden = true
      return
    }
    const s = u.stats
    const hull = HULLS[u.hull]
    const enemy = u.side === 'red'
    const state = u.disabled ? '무력화' : u.kind === 'sub' ? `${DEPTHS[u.depth ?? 'shallow'].name}${u.battery !== undefined && !enemy ? ` · 배터리 ${u.battery}%` : ''}` : u.convoy ? '호송 대상' : ''
    const rows = u.convoy ? [] : weaponList(u).filter((w) => ['S', 'U', 'D', 'H'].includes(w.id))
    const skill = !enemy && skillOf(u)
    tip.innerHTML = `<header data-side="${u.convoy ? 'convoy' : u.side}"><b>${esc(u.name)}</b><small>${esc(u.cls)}${hull?.role ? ` · ${hull.role}` : ''}</small></header>
      <div class="hp"><i style="--hp:${u.hp / s.hp}"></i><span>내구 ${u.hp}/${s.hp}${state ? ` · ${state}` : ''}${u.revealed > 0 && enemy ? ' · 노출' : ''}</span></div>
      <p class="chips"><span>기동 ${s.move}</span>${s.radar ? `<span>레이더 ${s.radar}</span>` : ''}<span>소나 ${s.sonar}</span>${s.stealth ? `<span>정숙 ${s.stealth}</span>` : ''}${s.def ? `<span>방어 ${s.def}</span>` : ''}</p>
      ${rows.length ? `<ul>${rows.map((w) => `<li><b>${w.kind}</b><em>피해 ${w.dmg} · ${w.range}칸</em></li>`).join('')}</ul>` : ''}
      ${skill ? `<p class="tip-skill">지휘 · ${skill.name}</p>` : ''}
      ${hull?.spec?.length ? `<p class="tip-spec">공개 제원 ${hull.spec.length}m · ${hull.spec.disp ?? ''}</p>` : ''}`
    tip.hidden = false
    const r = ui.getBoundingClientRect()
    const w = tip.offsetWidth
    const h = tip.offsetHeight
    tip.style.left = `${Math.min(r.width - w - 8, x - r.left + 16)}px`
    tip.style.top = `${Math.max(8, Math.min(r.height - h - 8, y - r.top - h / 2))}px`
  }

  // ── 실시간 모드 ───────────────────────────────────
  rtTick(dt) {
    const st = this.state
    if (st.over || document.body.dataset.screen !== 'battle') return
    const clock = ui.querySelector('.rt-clock')
    if (!this.busy && !this.paused && st.phase === 'blue' && !this.ultAim) {
      this.rtLeft -= dt
      if (this.rtLeft <= 0) {
        this.rtLeft = RT_SECONDS
        this.endTurn()
      }
    }
    if (clock) {
      clock.style.setProperty('--left', String(Math.max(0, this.rtLeft / RT_SECONDS)))
      clock.dataset.warn = String(this.rtLeft < 4)
      clock.querySelector('b').textContent = this.paused ? '일시정지' : this.busy ? '교전 중' : `${Math.ceil(this.rtLeft)}초`
    }
  }

  togglePause() {
    this.paused = !this.paused
    const b = ui.querySelector('[data-act="pause"]')
    if (b) b.textContent = this.paused ? '▶' : '⏸'
    this.toast(this.paused ? '일시정지 · 지휘는 계속 내릴 수 있어요' : '다시 진행')
  }

  stopClock() {
    if (this.rtTimer) clearInterval(this.rtTimer)
    this.rtTimer = null
  }

  /** 심도 바꾸기: depth 이름, 또는 +1(아래로)·-1(위로) */
  dive(to = 1) {
    if (!this.sel || this.busy) return
    const u = this.unit(this.sel)
    if (!u || u.kind !== 'sub') return
    const cur = DEPTH_ORDER.indexOf(u.depth ?? 'shallow')
    const depth = typeof to === 'string' ? to : DEPTH_ORDER[Math.max(0, Math.min(DEPTH_ORDER.length - 1, cur + to))]
    const ev = setDepth(this.state, this.sel, depth)
    if (!ev) {
      if (u.battery !== undefined && u.battery <= 0 && DEPTH_ORDER.indexOf(depth) > 1) this.toast('배터리 방전: 잠망경 심도나 부상으로 충전하세요')
      return
    }
    this.showDive(ev)
    this.refresh()
  }

  showDive(ev) {
    const up = DEPTH_ORDER.indexOf(ev.depth) <= 1
    sfx(up ? 'move' : 'torpedo')
    this.w.diveFx(ev.id, ev.surfaced)
    this.w.floatText(this.w.worldPos(ev.id, 2), ev.forced ? '배터리 방전 · 스노클!' : DEPTHS[ev.depth].name, ev.forced ? 'hit' : 'info')
  }

  // ── 시점 ─────────────────────────────────────────
  cycleView() {
    const order = ['normal', 'tactical', 'close', 'under']
    const next = order[(order.indexOf(this.w.camMode ?? 'normal') + 1) % order.length]
    const blues = this.state.units.filter((u) => u.side === 'blue' && !u.disabled && !u.convoy)
    const followId = this.sel ?? (next === 'under' ? blues.find((u) => u.kind === 'sub') : null)?.id ?? blues[0]?.id
    this.w.setCamMode(next, followId)
    this.toast({ tactical: '시점: 전술 지도(위에서)', close: '시점: 근접 추적(고른 함을 따라가요)', under: '시점: 수중(바다 아래에서 잠수함·가라앉은 함정을 봐요)' }[next] ?? '시점: 기본')
    this.refresh()
  }

  // ── 궁극기: 대잠초계기 ─────────────────────────────
  ult() {
    if (this.busy || this.state.over || this.state.phase !== 'blue') return
    if (!canUseUlt(this.state)) {
      this.toast(`대잠초계기 게이지 ${Math.floor(this.state.ult ?? 0)}% · 턴이 지나거나 명중·격침하면 차요`)
      return
    }
    sfx('lock')
    this.ultAim = !this.ultAim
    this.ultHover = null
    this.refresh()
  }

  async fireUlt(cell) {
    const ev = usePatrolPlane(this.state, cell)
    this.ultAim = false
    if (!ev) return this.refresh()
    this.busy = true
    this.refresh()
    sfx('launch')
    await this.w.animateUlt(ev)
    for (const s of ev.strikes) sfx(s.killed ? 'kill' : 'hit')
    this.busy = false
    this.toast(`대잠초계기 · 발견 ${ev.revealed.length}척${ev.strikes.length ? ` · 경어뢰 ${ev.strikes.length}발 명중` : ''}`)
    if (this.state.over) return this.finish()
    this.refresh()
  }

  async pick(cell) {
    if (this.busy || this.state.over || this.state.phase !== 'blue') return
    if (this.ultAim) return this.fireUlt(cell)
    const st = this.state
    const occupant = unitAt(st, cell)
    const visible = occupant && (occupant.side === 'blue' || visibleTo(st, 'blue', occupant))
    const sel = this.sel && this.unit(this.sel)
    if (this.fleetMode) return this.pickFleet(cell, occupant, visible)
    if (this.aim && sel && visible && occupant.side === 'red') return this.command(cell)
    if (visible && occupant.side === 'blue' && !occupant.convoy) {
      sfx('ui')
      if (this.shiftHeld && sel && sel.id !== occupant.id) {
        // Shift+클릭: 지금 함과 함께 함대 지휘로
        this.group = [sel.id, occupant.id]
        this.toggleFleet(true, false)
        return
      }
      this.select(occupant.id, false)
      return
    }
    if (visible && occupant.side === 'red') {
      if (sel && !sel.acted && targetsFrom(st, sel).includes(occupant)) {
        if (this.pending === occupant.id) {
          await this.fire(sel, occupant)
        } else {
          this.pending = occupant.id
          sfx('lock')
          this.refresh()
        }
        return
      }
      this.inspect = occupant.id
      this.refresh()
      return
    }
    if (sel && !sel.moved && !sel.acted) {
      const opt = reachable(st, sel).get(key(cell))
      if (opt && opt.steps > 0) {
        this.busy = true
        const ev = moveUnit(st, sel.id, cell)
        this.refresh()
        sfx('move')
        await this.w.animateMove(sel.id, ev.path)
        this.busy = false
        this.pending = null
        if (ev.mine) {
          this.w.floatText(this.w.worldPos(sel.id, 2), `기뢰 접촉 -${ev.mine.dmg}`, 'hit')
          this.w.setMines(st.mines)
        }
        // 이동 뒤 쏠 표적이 없으면 다음 함으로(이 함은 눌러서 되돌리기 가능)
        if (!targetsFrom(st, sel).length) {
          this.refresh()
          await wait(150)
          this.nextUnit()
        } else this.refresh()
        return
      }
    }
    this.inspect = null
    this.pending = null
    this.refresh()
  }

  // ── RTS식 명령: 우클릭(길게 누르기) = 이동·공격, Shift+끌기 = 박스 선택 ──
  actors() {
    if (this.fleetMode) return this.movableGroup()
    const u = this.sel && this.unit(this.sel)
    return u && u.side === 'blue' && !u.convoy && !u.disabled && !u.acted ? [u] : []
  }

  async command(cell) {
    if (this.busy || this.state.over || this.state.phase !== 'blue') return
    const st = this.state
    const occupant = unitAt(st, cell)
    const visible = occupant && visibleTo(st, 'blue', occupant)
    let actors = this.actors()
    if (visible && occupant.side === 'red') {
      if (this.aim) actors = actors.filter((u) => (this.aim === 'U') === (occupant.kind === 'sub'))
      actors = actors.filter((u) => canHit(u, occupant) > 0)
      if (!actors.length) {
        this.toast('이 표적을 쏠 무장이 없어요')
        return
      }
      this.busy = true
      this.pending = null
      let fired = 0
      let marked = 0
      for (const u of actors) {
        if (occupant.disabled || st.over) break
        const evs = attackMove(st, u.id, occupant.id)
        for (const ev of evs) {
          if (ev.type === 'move') {
            this.refresh()
            sfx('move')
            await this.w.animateMove(ev.id, ev.path, 0.2)
          } else if (ev.type === 'attack') {
            fired += 1
            this.refresh()
            sfx(ev.weapon === 'torpedo' ? 'torpedo' : 'launch')
            await this.w.animateAttack(ev)
            sfx(ev.killed ? 'kill' : ev.dmg ? 'hit' : 'lock')
          }
        }
        if (u.designated) marked += 1
      }
      this.busy = false
      this.aim = null
      this.toast(`${fired ? `${fired}척 사격` : ''}${fired && marked ? ' · ' : ''}${marked ? `${marked}척 표적 지정(사거리에 들면 턴 끝에 자동 사격)` : ''}` || '명령 실행')
      this.refresh()
      if (st.over) return this.finish()
      return
    }
    if (occupant || this.mission.land.includes(key(cell))) return
    const movers = actors.filter((u) => !u.moved)
    if (!movers.length) return
    if (movers.length > 1) {
      this.pendingCell = key(cell)
      this.plan = null
      // 함대: 미리 보기 없이 바로 출발
      this.pendingCell = key(cell)
      return this.pickFleet(cell, null, false, true)
    }
    const u = movers[0]
    const opt = reachable(st, u).get(key(cell))
    const target = opt && opt.steps > 0 ? opt : null
    this.busy = true
    const ev = target ? moveUnit(st, u.id, cell) : null
    if (!ev) {
      // 사거리 밖 칸: 가장 가까운 칸까지
      const evs = fleetMove(st, [u.id], cell, 'keep')
      this.refresh()
      for (const e of evs) await this.w.animateMove(e.id, e.path, 0.22)
    } else {
      this.refresh()
      sfx('move')
      await this.w.animateMove(u.id, ev.path)
      if (ev.mine) this.w.floatText(this.w.worldPos(u.id, 2), `기뢰 접촉 -${ev.mine.dmg}`, 'hit')
    }
    this.busy = false
    this.refresh()
    if (st.over) return this.finish()
  }

  box(ids) {
    if (this.busy || this.state.phase !== 'blue') return
    const mine = ids.map((id) => this.unit(id)).filter((u) => u && u.side === 'blue' && !u.convoy && !u.disabled && !u.acted)
    if (!mine.length) return
    sfx('ui')
    if (mine.length === 1) {
      this.fleetMode = false
      this.group = []
      this.select(mine[0].id, false)
      return
    }
    this.group = mine.map((u) => u.id)
    this.fleetMode = true
    this.pendingCell = null
    this.plan = null
    this.toast(`${mine.length}척 선택 · 우클릭으로 이동·공격`)
    this.refresh()
  }

  setAim(id) {
    this.aim = this.aim === id ? null : id
    sfx('lock')
    this.refresh()
  }

  weaponRows(u) {
    const d = u.design
    const sys = d?.sys
    const names = {
      S: u.kind === 'sub' ? '중어뢰' : sys?.wpn?.includes('ssm') ? '함대함 유도탄 + 함포' : u.stats.range >= 3 ? '함대함 유도탄·함포' : '함포',
      U: u.kind === 'sub' ? '중어뢰' : sys?.wpn?.includes('asroc') ? '대잠 로켓 + 경어뢰·헬기' : '경어뢰·헬기',
    }
    return weaponList(u).map((w) => {
      if (w.id === 'S' || w.id === 'U') {
        const on = this.aim === w.id
        return `<button class="wpn-row" data-aim="${w.id}" aria-pressed="${on}" title="눌러서 표적 지정 모드: 사거리 안 ${w.id === 'U' ? '잠수함' : '수상 표적'}만 고리 표시, 적을 누르면 사격(멀면 다가가서)">
          <b>${w.kind}</b><span>${names[w.id]}</span><em>피해 ${w.dmg} · ${w.range}칸</em></button>`
      }
      if (w.id === 'H') {
        const ready = canUseSkill(this.state, u)
        return `<button class="wpn-row helo" data-helo ${ready ? '' : 'disabled'} title="대잠헬기 출격(Q): 4칸 안 잠수함을 찾아 2턴 드러내고 가장 가까운 한 척에 경어뢰"><b>${w.kind}</b><span>${ready ? '눌러서 출격' : '출격 완료'}</span><em>피해 ${w.dmg} · ${w.range}칸</em></button>`
      }
      if (w.id === 'D') return `<div class="wpn-row passive"><b>${w.kind}</b><span>${w.note}</span><em>피해 ${w.dmg} · 1칸</em></div>`
      return `<div class="wpn-row passive"><b>${w.kind}</b><span>${esc(w.name ?? '')}</span><em>${w.range === 0 ? '근접' : typeof w.range === 'number' ? `${w.range}칸` : w.range}${w.ammo != null ? ` · ${w.ammo}발` : ''}${w.pk ? ` · 요격 ${Math.round(w.pk * 100)}%` : ''}</em></div>`
    }).join('')
  }

  // ── 함대 지휘 ─────────────────────────────────────
  movableGroup() {
    return this.group.map((id) => this.unit(id)).filter((u) => u && !u.disabled && !u.acted && !u.convoy)
  }

  toggleFleet(on = !this.fleetMode, seed = true) {
    if (this.busy) return
    this.fleetMode = on
    if (on && seed && !this.group.length) {
      const first = this.sel && this.unit(this.sel)
      this.group = first && !first.acted && first.side === 'blue' ? [first.id] : []
      if (!this.group.length) this.selectAll(false)
    }
    if (!on) this.group = []
    this.pendingCell = null
    this.plan = null
    this.pending = null
    sfx('ui')
    this.refresh()
  }

  selectAll(render = true) {
    if (this.busy) return
    const list = combatants(this.state, 'blue').filter((u) => !u.acted)
    // 기함: 지금 고른 함이 있으면 그 함, 없으면 첫 함
    const flag = list.find((u) => u.id === this.sel) ?? list[0]
    this.group = flag ? [flag.id, ...list.filter((u) => u.id !== flag.id).map((u) => u.id)] : []
    this.fleetMode = true
    this.pendingCell = null
    this.plan = null
    if (render) {
      sfx('ui')
      this.refresh()
    }
  }

  setFormation(id) {
    if (!FORMATIONS[id]) return
    this.formation = id
    for (const b of this.el.forms) b.setAttribute('aria-pressed', String(b.dataset.form === id))
    if (this.pendingCell) this.plan = planFleetMove(this.state, this.movableGroup().filter((u) => !u.moved).map((u) => u.id), this.pendingCell, id)
    sfx('ui')
    this.refresh()
  }

  async pickFleet(cell, occupant, visible, immediate = false) {
    const st = this.state
    if (visible && occupant.side === 'blue' && !occupant.convoy) {
      // 함 누르기: 함대에 넣기/빼기(처음 고른 함이 기함)
      sfx('ui')
      const i = this.group.indexOf(occupant.id)
      if (i >= 0) this.group.splice(i, 1)
      else if (!occupant.acted) this.group.push(occupant.id)
      this.sel = occupant.id
      this.pendingCell = null
      this.plan = null
      this.refresh()
      return
    }
    const members = this.movableGroup()
    if (visible && occupant.side === 'red') {
      const shooters = members.filter((u) => targetsFrom(st, u).includes(occupant))
      if (!shooters.length) {
        this.inspect = occupant.id
        this.refresh()
        return
      }
      if (this.pending !== occupant.id) {
        this.pending = occupant.id
        this.pendingCell = null
        this.plan = null
        sfx('lock')
        this.refresh()
        return
      }
      await this.fleetFire(shooters, occupant)
      return
    }
    const movers = members.filter((u) => !u.moved)
    if (!movers.length || this.mission.land.includes(key(cell))) return
    const k = key(cell)
    if (!immediate && this.pendingCell !== k) {
      this.pendingCell = k
      this.pending = null
      this.plan = planFleetMove(st, movers.map((u) => u.id), cell, this.formation)
      sfx('lock')
      this.refresh()
      return
    }
    this.busy = true
    const evs = fleetMove(st, movers.map((u) => u.id), cell, this.formation)
    this.pendingCell = null
    this.plan = null
    sfx('move')
    this.refresh()
    await Promise.all(evs.map((ev, i) => wait(i * 120).then(() => this.w.animateMove(ev.id, ev.path, 0.2))))
    for (const ev of evs) if (ev.mine) this.w.floatText(this.w.worldPos(ev.id, 2), `기뢰 접촉 -${ev.mine.dmg}`, 'hit')
    this.w.setMines(st.mines)
    this.busy = false
    this.toast(`함대 ${evs.length}척 이동 · ${FORMATIONS[this.formation].name}`)
    this.refresh()
    if (st.over) return this.finish()
  }

  async fleetFire(shooters, target) {
    this.busy = true
    this.pending = null
    const st = this.state
    let n = 0
    for (const u of shooters) {
      if (target.disabled || st.over) break
      const [ev] = fleetFire(st, [u.id], target.id)
      if (!ev) continue
      n += 1
      this.refresh()
      sfx(ev.weapon === 'torpedo' ? 'torpedo' : 'launch')
      await this.w.animateAttack(ev)
      sfx(ev.killed ? 'kill' : ev.dmg ? 'hit' : 'lock')
    }
    this.busy = false
    this.toast(`집중 사격 ${n}척${target.disabled ? ` · ${target.name} 무력화` : ''}`)
    this.refresh()
    if (st.over) return this.finish()
  }

  async undo() {
    if (this.busy) return
    const targets = this.fleetMode ? this.group : [this.sel]
    const evs = []
    for (const id of targets) {
      const u = id && this.unit(id)
      if (u && canUndo(this.state, u)) evs.push(undoMove(this.state, id))
    }
    if (!evs.length) return
    this.busy = true
    sfx('ui')
    this.refresh()
    await Promise.all(evs.map((ev) => this.w.animateMove(ev.id, ev.path, 0.14)))
    this.busy = false
    this.toast(`이동 되돌리기 ${evs.length}척`)
    this.refresh()
  }

  async fire(sel, target) {
    this.busy = true
    const ev = attack(this.state, sel.id, target.id)
    this.pending = null
    this.refresh()
    sfx(ev.weapon === 'torpedo' ? 'torpedo' : 'launch')
    await this.w.animateAttack(ev)
    sfx(ev.killed ? 'kill' : ev.dmg ? 'hit' : 'lock')
    this.busy = false
    this.refresh()
    if (this.state.over) return this.finish()
    this.nextUnit()
  }

  dash() {
    if (!this.sel || this.busy) return
    const ev = dashUnit(this.state, this.sel)
    if (!ev) return
    sfx('skill')
    const u = this.unit(this.sel)
    this.w.floatText(this.w.worldPos(u.id, 2), `전속 +${ev.amount}`, 'info')
    this.toast(`${u.name} 전속 항주 · 남은 연료 ${u.fuel}회`)
    this.refresh()
  }

  async skill() {
    if (!this.sel || this.busy) return
    const ev = useSkill(this.state, this.sel)
    if (!ev) return
    sfx('skill')
    const u = this.unit(this.sel)
    const name = skillOf(u).name
    this.toast(`${u.name} · ${name}`)
    if (ev.skill === 'aegis') for (const id of ev.affected) this.w.flash(this.w.worldPos(id, 3), '#7fd3ff', 14)
    if (ev.skill === 'helo') {
      this.busy = true
      this.refresh()
      for (const id of ev.affected) this.w.floatText(this.w.worldPos(id, 2), '잠수함 발견!', 'spot')
      if (ev.strike) sfx('torpedo')
      await this.w.animateHelo(ev)
      if (ev.strike) sfx(ev.strike.killed ? 'kill' : 'hit')
      if (!ev.affected.length) this.w.floatText(this.w.worldPos(u.id, 2), '4칸 안에 잠수함 없음', 'info')
      this.busy = false
      if (this.state.over) return this.finish()
    }
    if (ev.skill === 'silent') this.w.floatText(this.w.worldPos(u.id, 2), '무음 항주', 'info')
    if (ev.skill === 'drone') {
      this.w.flash(this.w.worldPos(u.id, 5), '#d8f59a', 12)
      this.w.floatText(this.w.worldPos(u.id, 2), '레이더 +3', 'info')
      for (const id of ev.affected) this.w.floatText(this.w.worldPos(id, 2), '잠수함 발견!', 'spot')
    }
    if (ev.skill === 'guns') this.w.floatText(this.w.worldPos(u.id, 2), '대함 +2', 'info')
    if (ev.skill === 'mines') {
      this.w.setMines(this.state.mines)
      this.w.floatText(this.w.worldPos(u.id, 2), `기뢰 ${ev.affected.length}칸 부설`, 'info')
    }
    if (ev.skill === 'landing' || ev.skill === 'medical') {
      for (const id of ev.affected) {
        this.w.flash(this.w.worldPos(id, 2), ev.skill === 'medical' ? '#ffffff' : '#ffe08a', 6)
        this.w.floatText(this.w.worldPos(id, 2), ev.skill === 'medical' ? '치료 +3' : '방어 +1·내구 +1', 'info')
      }
    }
    if (ev.skill === 'rescue' || ev.skill === 'ras') {
      const label = ev.skill === 'rescue' ? '응급 수리 +2' : '보급 완료'
      for (const id of ev.affected) {
        this.w.flash(this.w.worldPos(id, 2), ev.skill === 'rescue' ? '#ffffff' : '#ffc26b', 6)
        this.w.floatText(this.w.worldPos(id, 2), label, 'info')
      }
      if (!ev.affected.length) this.w.floatText(this.w.worldPos(u.id, 2), ev.skill === 'rescue' ? '2칸 안에 다친 아군 없음' : '바로 옆에 아군 없음', 'info')
    }
    this.refresh()
  }

  async endTurn() {
    if (this.busy || this.state.over) return
    this.busy = true
    this.rtLeft = RT_SECONDS
    // 지정해 둔 표적이 사거리에 들어온 함은 턴을 넘기기 전에 자동 사격
    const shots = fireDesignated(this.state, 'blue')
    // 실시간 모드: 명령을 받지 않은 함도 사거리 안 적을 스스로 공격
    if (this.realtime) shots.push(...autoEngage(this.state, 'blue'))
    for (const ev of shots) {
      this.refresh()
      sfx(ev.weapon === 'torpedo' ? 'torpedo' : 'launch')
      await this.w.animateAttack(ev)
      sfx(ev.killed ? 'kill' : ev.dmg ? 'hit' : 'lock')
    }
    if (this.state.over) {
      this.busy = false
      return this.finish()
    }
    this.select(null, false)
    sfx('ui')
    // 이동 전 위치를 기억해 두었다가 이벤트 순서대로 재생한다.
    const before = new Map(this.state.units.map((u) => [u.id, { ...u.pos }]))
    const events = endTurn(this.state)
    // 화면에는 아직 옛 상태로 보여야 하므로 위치만 먼저 되돌려 둔다
    for (const [id, pos] of before) {
      const entry = this.w.units.get(id)
      if (entry && !entry.anim) entry.holder.userData.lastPos = pos
    }
    const finalVisible = this.visibleIds()
    this.el.end.disabled = true
    for (const ev of events) {
      if (ev.type === 'phase' && ev.side === 'red') {
        this.setLayers(true)
        if (!this.realtime) await this.banner('대항군 턴', '적 함대가 움직여요')
      } else if (ev.type === 'move') {
        const u = this.unit(ev.id)
        const shown = u.side === 'blue' || finalVisible.has(u.id) || u.revealed > 0
        if (shown) {
          this.w.syncUnits(this.state, { visibleIds: new Set([...finalVisible, ev.id]) })
          if (u.side === 'red' && !this.realtime) this.w.focusOn(ev.path[ev.path.length - 1])
          sfx('move')
          await this.w.animateMove(ev.id, ev.path, this.realtime ? 0.13 : 0.24)
          if (ev.mine) {
            sfx('hit')
            this.w.flash(this.w.cellPos(ev.mine.cell, 1), '#ffb04d', 7)
            this.w.floatText(this.w.worldPos(ev.id, 2), `기뢰 접촉 -${ev.mine.dmg}`, 'hit')
            this.w.setMines(this.state.mines)
            await wait(350)
          }
        } else {
          const entry = this.w.units.get(ev.id)
          const end = ev.path[ev.path.length - 1]
          if (entry) entry.holder.position.set(...cellXZ(end))
        }
      } else if (ev.type === 'attack') {
        const a = this.unit(ev.id)
        this.w.syncUnits(this.state, { visibleIds: new Set([...finalVisible, ev.id, ev.target]) })
        this.w.focusOn(this.unit(ev.target).pos)
        await wait(250)
        sfx(ev.weapon === 'torpedo' ? 'torpedo' : 'launch')
        if (a.kind === 'sub') this.w.floatText(this.w.worldPos(a.id, 2), '잠수함 공격!', 'spot')
        await this.w.animateAttack(ev)
        sfx(ev.killed ? 'kill' : ev.dmg ? 'hit' : 'lock')
      } else if (ev.type === 'ballistic') {
        this.w.syncUnits(this.state, { visibleIds: finalVisible })
        const t = this.unit(ev.target)
        this.w.focusOn(t.pos, 230)
        sfx('launch')
        await this.w.animateBallistic(ev)
        sfx(ev.leaked ? (ev.killed ? 'kill' : 'hit') : 'skill')
        this.toast(ev.leaked ? `탄도탄 ${t.name} 피격 -${ev.dmg}` : `${ev.shots.find((x) => x.hit).name} 탄도탄 요격!`)
        this.refresh()
      } else if (ev.type === 'story' || ev.type === 'spawn' || ev.type === 'spot') {
        await this.playStory([ev])
      } else if (ev.type === 'rescue') {
        const p = this.mission.rescue.find((x) => x.label === ev.label)
        this.w.setRescued(this.state.rescued)
        this.w.floatText(this.w.cellPos(p), `구조 ${ev.label} 완료!`, 'spot')
        sfx('skill')
        await wait(700)
      } else if (ev.type === 'dive') {
        if (this.unit(ev.id)?.side === 'blue') this.showDive(ev)
      } else if (ev.type === 'repair' && ev.harbor) {
        this.w.floatText(this.w.worldPos(ev.id, 3), `기지 정비 +${ev.heal}`, 'spot')
      } else if (ev.type === 'arrive') {
        this.toast(`${this.unit(ev.id).name} 입항!`)
        sfx('skill')
      } else if (ev.type === 'score') {
        // 모아서 한 번에 표시
      } else if (ev.type === 'phase' && ev.side === 'blue') {
        this.w.syncUnits(this.state, { visibleIds: this.visibleIds() })
        const gained = events.filter((e) => e.type === 'score')
        const b = gained.filter((e) => e.side === 'blue').map((e) => e.label)
        const r = gained.filter((e) => e.side === 'red').map((e) => e.label)
        const sub = this.mission.buoys.length ? `부표 우리 +${b.length}${b.length ? `(${b.join('')})` : ''} · 대항군 +${r.length}` : this.mission.convoy ? `화물선 ${this.convoyText()}` : this.mission.rescue ? `구조 ${Object.keys(this.state.rescued).length} / ${this.mission.rescue.length}` : `남은 잠수함 ${combatants(this.state, 'red').filter((u) => u.kind === 'sub').length}척`
        await this.banner(`${this.state.round}턴 · 우리 턴`, sub)
      }
    }
    this.busy = false
    this.el.end.disabled = false
    if (this.state.over) return this.finish()
    this.nextUnit()
  }

  /** 자유 작전에서 다른 대항군을 고르면 대사 속 '흑조'를 그 진영 이름으로 */
  foeText(text) {
    const f = this.state.faction && this.state.faction !== 'black' ? FACTIONS[this.state.faction] : null
    return f && text ? text.replaceAll('흑조', f.short) : text
  }

  async playStory(events) {
    for (const ev of events) {
      if (ev.type === 'story') {
        if (ev.kind === 'storm') {
          this.w.setStorm(true)
          sfx('hit')
        }
        if (ev.kind === 'radio' && this.state.round > 1 && this.w.stormOn && !this.state.storm) this.w.setStorm(false)
        await this.radio(ev.who, this.foeText(ev.text))
      } else if (ev.type === 'spawn') {
        const u = this.unit(ev.id)
        this.refresh()
        this.w.focusOn(u.pos)
        this.w.flash(this.w.worldPos(u.id, 3), u.side === 'blue' ? '#7fd3ff' : '#ff8a78', 16)
        this.w.floatText(this.w.worldPos(u.id, 2), u.side === 'blue' ? '합류!' : '적 증원!', 'spot')
        await wait(700)
      } else if (ev.type === 'spot') {
        this.refresh()
        const u = this.unit(ev.id)
        this.w.focusOn(u.pos)
        this.w.floatText(this.w.worldPos(u.id, 2), '잠수함 포착!', 'spot')
        await wait(600)
      }
    }
    this.refresh()
  }

  radio(who, text) {
    const sp = SPEAKERS[who] ?? SPEAKERS.ctrl
    const box = document.createElement('div')
    box.className = 'radio'
    box.style.setProperty('--sp', sp.color)
    box.innerHTML = `<span class="portrait">${sp.mark}</span><div><b>${sp.name} <small>무전</small></b><p>${esc(text)}</p></div>`
    ui.appendChild(box)
    sfx('lock')
    return wait(Math.min(4200, 1600 + text.length * 35)).then(() => {
      box.classList.add('out')
      setTimeout(() => box.remove(), 400)
    })
  }

  convoyText() {
    const c = this.state.units.filter((u) => u.convoy)
    return `입항 ${c.filter((u) => u.arrived).length} · 항해 중 ${c.filter((u) => !u.arrived && !u.disabled).length} · 피격 ${c.filter((u) => u.disabled).length}`
  }

  banner(title, sub) {
    const el = this.el.banner
    el.innerHTML = `<b>${title}</b><small>${sub ?? ''}</small>`
    el.hidden = false
    el.classList.remove('show')
    void el.offsetWidth
    el.classList.add('show')
    return wait(1100).then(() => {
      el.hidden = true
    })
  }

  toast(text) {
    const t = document.createElement('div')
    t.className = 'toast'
    t.textContent = text
    ui.appendChild(t)
    setTimeout(() => t.remove(), 1800)
  }

  setLayers(enemyPhase = false) {
    const st = this.state
    const w = this.w
    const sel = !enemyPhase && this.sel && this.unit(this.sel)
    // 탐지 범위 밖(수상 표적 기준) 어둡게
    const fog = []
    const allThreats = enemyPhase ? new Map() : threatCells(st, 'blue')
    this.threats = allThreats
    const insp0 = this.inspect && this.unit(this.inspect)
    const threats = enemyPhase ? new Map() : this.showThreat ? allThreats : insp0 && insp0.side === 'red' && !insp0.disabled ? threatCells(st, 'blue', insp0.id) : new Map()
    const threat = []
    const blue = alive(st, 'blue')
    for (let r = 0; r < this.mission.rows; r += 1) for (let c = 0; c < this.mission.cols; c += 1) {
      const cell = { c, r }
      if (this.mission.land.includes(key(cell))) continue
      const seen = blue.some((v) => distanceOK(v, cell))
      if (!seen) fog.push(cell)
      const t = threats.get(key(cell))
      if (t) threat.push({ ...cell, color: t > 1 ? '#ff4a3d' : '#ff7a6a' })
    }
    w.setLayer('fog', fog, '#001018', 0.17)
    w.setLayer('threat', threat, '#ff6b5e', 0.18)
    const fill = []
    const ring = []
    if (!enemyPhase && this.fleetMode) {
      const members = this.movableGroup()
      const seenFill = new Set()
      for (const u of members) {
        if (!u.moved) for (const opt of reachable(st, u).values()) if (opt.steps > 0 && !seenFill.has(key(opt.cell))) {
          seenFill.add(key(opt.cell))
          fill.push({ ...opt.cell, color: '#5aa9e6' })
        }
        for (const t of targetsFrom(st, u)) ring.push({ ...t.pos, color: t.id === this.pending ? '#ffffff' : '#ff4a3d' })
      }
      this.group.forEach((id, i) => {
        const u = this.unit(id)
        if (u && !u.disabled) ring.push({ ...u.pos, color: i === 0 ? '#ffd166' : '#9fe2ff' })
      })
      for (const p of this.plan ?? []) if (!same(p.from, p.to)) ring.push({ ...p.to, color: '#ffe08a' })
      if (this.pendingCell) ring.push({ ...parseKeyCell(this.pendingCell), color: '#ffffff' })
    } else if (sel && !sel.acted) {
      if (!sel.moved) for (const opt of reachable(st, sel).values()) if (opt.steps > 0) {
        fill.push({ ...opt.cell, color: '#38b6ff' })
        if (allThreats.has(key(opt.cell))) ring.push({ ...opt.cell, color: '#ff9a4d' })
      }
      for (const t of targetsFrom(st, sel)) {
        if (this.aim && (this.aim === 'U') !== (t.kind === 'sub')) continue
        ring.push({ ...t.pos, color: t.id === this.pending ? '#ffffff' : '#ff4a3d' })
      }
      // 표적 지정 모드: 다가가면 쏠 수 있는 적은 주황
      if (this.aim) for (const t of alive(st, 'red')) {
        if ((this.aim === 'U') !== (t.kind === 'sub') || !visibleTo(st, 'blue', t) || targetsFrom(st, sel).includes(t)) continue
        if (firingCell(st, sel, t)) ring.push({ ...t.pos, color: '#ff9a4d' })
      }
    }
    if (sel?.designated) {
      const t = this.unit(sel.designated)
      if (t && !t.disabled && visibleTo(st, 'blue', t)) ring.push({ ...t.pos, color: '#ffd166' })
    }
    if (sel && !this.fleetMode) ring.push({ ...sel.pos, color: '#9fe2ff' })
    const insp = this.inspect && this.unit(this.inspect)
    if (insp && !insp.disabled) ring.push({ ...insp.pos, color: '#ffd166' })
    // 레이더·소나·무장 범위 원(고른 함, 함대면 기함)
    const focus = enemyPhase ? null : (this.fleetMode ? this.unit(this.group[0]) : sel) || (insp0 && !insp0.disabled ? insp0 : null)
    const ranges = []
    if (this.showRanges && focus && !focus.disabled && visibleTo(st, 'blue', focus)) {
      const fs = focus.stats
      if (focus.side === 'blue') {
        if (fs.radar) ranges.push({ cell: focus.pos, range: fs.radar, color: '#7ee08a', fill: true })
        if (fs.sonar) ranges.push({ cell: focus.pos, range: fs.sonar, color: '#5fd3ff' })
        const wr = this.aim === 'U' ? fs.rangeU : this.aim === 'S' ? fs.range : Math.max(fs.atkS > 0 ? fs.range : 0, fs.atkU > 0 ? fs.rangeU : 0)
        if (wr) ranges.push({ cell: focus.pos, range: wr, color: '#ff6b5e' })
      } else {
        const wr = Math.max(fs.atkS > 0 ? fs.range : 0, fs.atkU > 0 ? fs.rangeU : 0)
        if (wr) ranges.push({ cell: focus.pos, range: wr + fs.move, color: '#ff9a4d' })
        if (wr) ranges.push({ cell: focus.pos, range: wr, color: '#ff4a3d', fill: true })
      }
    }
    // 남은 소노부이 장벽(하늘색), 궁극기 조준 중이면 초계 구역 미리 보기(노랑)
    for (const f of st.sonobuoys ?? []) ranges.push({ cell: f.cell, range: f.radius ?? mpaOf(st).radius, color: '#6fe3ff' })
    if (this.ultAim && this.ultHover) {
      ranges.length = 0
      ranges.push({ cell: this.ultHover, range: mpaOf(st).radius, color: '#ffd166', fill: true })
      for (const c of ultBuoyCells(st, this.ultHover)) fill.push(c)
    }
    w.setRanges(ranges)
    w.setLayer('fill', fill, '#38b6ff', 0.22)
    w.setLayer('ring', ring, '#ffffff', 0.24)
    w.setBuoyOwners(st.owner)
  }

  refresh() {
    const st = this.state
    this.setLayers()
    this.w.syncUnits(st, { visibleIds: this.visibleIds(), selectedId: this.fleetMode ? null : this.sel, groupIds: this.fleetMode ? new Set(this.group) : null })
    this.w.setMines(st.mines)
    this.el.fleet.setAttribute('aria-pressed', String(this.fleetMode))
    this.el.fleet.textContent = this.fleetMode ? `함대 지휘 ${this.group.length}척` : '함대 지휘'
    this.el.formPick.dataset.on = String(this.fleetMode)
    const undoIds = this.fleetMode ? this.group : [this.sel]
    this.el.undo.disabled = !undoIds.some((id) => id && canUndo(st, this.unit(id)))
    this.el.round.textContent = `${Math.min(st.round, this.mission.rounds)} / ${this.mission.rounds} ${this.realtime ? '단계 · 실시간' : '턴'}`
    if (this.mission.buoys.length) {
      this.el.score.innerHTML = `<span class="blue">${st.score.blue}</span><span class="buoys">${this.mission.buoys.map((b) => `<i data-owner="${st.owner[b.label] ?? ''}">${b.label}</i>`).join('')}</span><span class="red">${st.score.red}</span>`
    } else if (this.mission.rescue) {
      this.el.score.innerHTML = `<span class="convoy">${this.mission.rescue.map((p) => `<i data-state="${st.rescued[p.label] ? 'in' : 'sail'}">${st.rescued[p.label] ? '✓' : p.label}</i>`).join('')}</span>`
      this.w.setRescued(st.rescued)
    } else if (this.mission.base) {
      const b = st.units.find((u) => u.static)
      const bm = st.units.filter((u) => u.side === 'blue').reduce((n, u) => n + (u.defense?.layers ?? []).filter((l) => l.pkTbm > 0).reduce((a, l) => a + l.ammo, 0), 0)
      this.el.score.innerHTML = `<span class="convoy"><i data-state="${b.disabled ? 'lost' : 'in'}" title="${b.name}">◆${b.hp}</i><i data-state="sail" title="남은 탄도탄 요격탄">🛡${bm}</i></span>`
    } else if (!this.mission.convoy) {
      const subs = st.units.filter((u) => u.side === 'red')
      this.el.score.innerHTML = `<span class="convoy">${subs.map((u) => `<i data-state="${u.disabled ? 'in' : 'lost'}">${u.disabled ? '✓' : u.kind === 'sub' ? '?' : '!'}</i>`).join('')}</span>`
    } else {
      const c = st.units.filter((u) => u.convoy)
      this.el.score.innerHTML = `<span class="convoy">${c.map((u) => `<i data-state="${u.arrived ? 'in' : u.disabled ? 'lost' : 'sail'}" title="${u.name}">${u.arrived ? '★' : u.disabled ? '✕' : `${u.hp}`}</i>`).join('')}</span>`
    }
    const sel = this.sel && this.unit(this.sel)
    const shown = (this.inspect && this.unit(this.inspect)) || sel
    this.el.card.innerHTML = this.fleetMode && !(this.inspect && this.unit(this.inspect)) ? this.fleetCardHtml() : shown ? this.cardHtml(shown) : '<p class="muted">함을 눌러 선택하세요.</p>'
    this.el.skill.disabled = !(sel && canUseSkill(st, sel))
    this.el.skill.textContent = sel && skillOf(sel) ? `지휘: ${skillOf(sel).name}${st.skillsUsed[sel.id] ? ' (사용함)' : ''}` : '지휘'
    this.el.wait.disabled = !(sel && !sel.acted)
    const dp = ui.querySelector('.depth-pick')
    if (dp) {
      dp.hidden = !(sel && sel.kind === 'sub' && sel.side === 'blue')
      if (!dp.hidden) {
        for (const b of dp.querySelectorAll('[data-depth]')) {
          const d = b.dataset.depth
          b.setAttribute('aria-pressed', String(d === (sel.depth ?? 'shallow')))
          b.disabled = d !== (sel.depth ?? 'shallow') && (!canDive(st, sel, d) || (sel.battery !== undefined && sel.battery <= 0 && DEPTH_ORDER.indexOf(d) > 1))
        }
        const bat = dp.querySelector('.battery')
        bat.dataset.nuke = String(sel.battery === undefined)
        bat.style.setProperty('--bat', String((sel.battery ?? 100) / 100))
        bat.dataset.low = String((sel.battery ?? 100) <= 25)
        bat.querySelector('b').textContent = sel.battery === undefined ? '원자력 · 무제한' : `배터리 ${sel.battery}%`
      }
    }
    this.el.dash.hidden = !(sel && sel.fuel != null && sel.dashMove)
    this.el.dash.disabled = !(sel && canDash(st, sel))
    this.el.dash.textContent = sel?.dashMove ? `전속 +${sel.dashMove} (${sel.fuel})` : '전속'
    const remaining = combatants(st, 'blue').filter((u) => !u.acted).length
    this.el.end.dataset.ready = String(remaining === 0)
    this.el.end.textContent = this.realtime ? '시간 넘기기 ▶' : remaining ? `턴 종료 (${remaining}척 남음)` : '턴 종료 ▶'
    this.el.hint.textContent = this.hintText(sel)
    if (this.el.view) this.el.view.textContent = ({ normal: '시점: 기본', tactical: '시점: 전술', close: '시점: 근접', under: '시점: 수중' }[this.w.camMode] ?? '시점: 기본')
    const ultBtn = ui.querySelector('[data-act="ult"]')
    if (ultBtn) {
      const pct = Math.floor(((st.ult ?? 0) / ULT_MAX) * 100)
      ultBtn.style.setProperty('--fill', `${pct}%`)
      ultBtn.dataset.ready = String(canUseUlt(st))
      ultBtn.setAttribute('aria-pressed', String(Boolean(this.ultAim)))
      ultBtn.querySelector('.ult-pct').textContent = this.ultAim ? '구역 선택' : pct >= 100 ? '호출 가능 (U)' : `${pct}%`
    }
    this.w.setSonobuoys((st.sonobuoys ?? []).map((f) => ({ cells: ultBuoyCells(st, f.cell) })))
    this.el.log.innerHTML = st.log.slice(-3).reverse().map((l) => `<li data-side="${l.side}">${l.round}턴 · ${esc(this.foeText(l.text))}</li>`).join('')
  }

  hintText(sel) {
    const st = this.state
    if (st.over) return ''
    if (this.ultAim) return `${mpaName(mpaOf(st))}: 지도에서 초계 구역(반경 ${mpaOf(st).radius}칸)을 누르세요. 소노부이로 잠수함을 3턴 드러내고 가장 가까운 ${mpaOf(st).torpedoes}척에 경어뢰를 떨어뜨려요. Esc로 취소.`
    if (this.fleetMode) {
      const members = this.movableGroup()
      if (!members.length) return '함대 지휘: 우리 함을 눌러 함대에 넣으세요(처음 고른 함이 노란 고리 기함). 전체 선택(A)도 돼요.'
      if (this.pending) {
        const t = this.unit(this.pending)
        const n = members.filter((u) => targetsFrom(st, u).includes(t)).length
        const dmg = members.filter((u) => targetsFrom(st, u).includes(t)).reduce((a, u) => a + previewAttack(st, u, t).dmg, 0)
        return `집중 사격: ${n}척이 ${t.name}을(를) 차례로 쏴요(예상 합계 최대 ${dmg} 피해, 내구 ${t.hp}). 한 번 더 누르면 발사.`
      }
      if (!members.some((u) => !u.moved) && !members.some((u) => targetsFrom(st, u).length)) return '함대 이동을 마쳤어요. 되돌리기(Z)로 무르거나 턴 종료를 누르세요.'
      if (this.plan) return `${FORMATIONS[this.formation].name}: 노란 칸이 도착 자리예요. 같은 칸을 한 번 더 누르면 출발, 진형 버튼으로 바꿔 볼 수 있어요.`
      return `함대 ${members.length}척 · ${FORMATIONS[this.formation].name}(${FORMATIONS[this.formation].note}). 바다 칸을 누르면 기함이 그 칸으로, 나머지는 진형대로 따라가요. 붉은 고리 적을 누르면 집중 사격.`
    }
    if (this.pending && sel) {
      const t = this.unit(this.pending)
      const p = previewAttack(st, sel, t)
      return `${p.depth ? '폭뢰 투하! ' : ''}예상 피해 ${p.dmg}${p.kill ? ' · 무력화 판정!' : ` (남은 내구 ${t.hp - p.dmg})`}${p.reveal ? ' · 쏘면 위치가 드러나요' : ''}. 한 번 더 누르면 발사.`
    }
    if (this.mission.base && (sel?.hull === 'ddg' || !sel)) {
      const next = (this.mission.events ?? []).find((e) => e.type === 'ballistic' && e.round >= st.round)
      if (next && next.round === st.round) return `이번 턴이 끝나면 탄도탄 ${next.count}발! SM-6 함은 ${this.mission.base.name} 3칸 안에 두세요(SM-3는 어디서든 요격).`
    }
    if (!sel) return '우리 함을 누르거나 Shift+끌기로 여러 척 고르세요. 고른 뒤 우클릭(터치는 길게 누르기)으로 이동·공격해요.'
    if (this.aim && !sel.acted) return `표적 지정(${this.aim === 'U' ? '대잠' : '대함'}): 붉은 고리는 바로, 주황 고리는 다가가서 쏴요. 멀면 표적만 지정돼 사거리에 들 때 턴 끝에 자동 사격.`
    if (sel.acted) return `${sel.name}은(는) 이번 턴 행동을 마쳤어요.`
    const targets = targetsFrom(st, sel)
    if (sel.moved && canUndo(st, sel) && !targets.length) return '이동했어요. 되돌리기(Z)로 무를 수 있어요. 대기를 누르거나 다른 함을 고르세요.'
    if (!sel.moved) return targets.length ? '우클릭: 칸은 이동, 적은 공격(멀면 다가가서). 왼클릭도 돼요. 초록 원=레이더, 하늘 원=소나, 빨강 원=무장 사거리.' : '칸을 눌러 이동하세요(주황 칸은 다음 턴 적 사정권). 적이 사거리에 들면 붉은 고리가 떠요.'
    return targets.length ? '붉은 고리 적을 눌러 공격하거나 대기하세요.' : '대기를 누르세요.'
  }

  fleetCardHtml() {
    const st = this.state
    const rows = this.group.map((id, i) => {
      const u = this.unit(id)
      if (!u) return ''
      const state = u.disabled ? '무력화' : u.acted ? '행동 완료' : u.moved ? (canUndo(st, u) ? '이동함 · 되돌리기 가능' : '이동함') : '대기'
      return `<li data-flag="${i === 0}"><b>${i === 0 ? '★ ' : ''}${esc(u.name)}</b><small>${esc(u.cls)} · 기동 ${u.stats.move} · 내구 ${u.hp}/${u.stats.hp}</small><em>${state}</em></li>`
    }).join('')
    return `<div class="card-head" data-side="blue"><b>함대 지휘</b><small>${FORMATIONS[this.formation].name} · ★ 기함</small><em>${this.group.length}척</em></div>
      <ul class="fleet-list-mini">${rows || '<li class="muted">우리 함을 눌러 넣으세요</li>'}</ul>`
  }

  cardHtml(u) {
    const st = this.state
    const enemy = u.side === 'red'
    const s = u.stats
    const status = u.disabled ? '무력화' : enemy ? (u.revealed > 0 ? '노출됨' : '탐지됨') : u.convoy ? '호송 대상' : u.acted ? '행동 완료' : u.moved ? '이동함 · 공격 가능' : '대기 중'
    const pending = this.pending && this.unit(this.pending)
    const pv = pending && this.sel ? previewAttack(st, this.unit(this.sel), pending) : null
    return `<div class="card-head" data-side="${u.convoy ? 'convoy' : u.side}">
        <b>${esc(u.name)}</b><small>${esc(u.cls)} · ${u.kind === 'sub' ? '잠수함' : '수상함'}</small><em>${status}</em>
      </div>
      <div class="hp"><i style="--hp:${u.hp / s.hp}"></i><span>내구 ${u.hp}/${s.hp}${pv && pending === u ? ` → ${Math.max(0, u.hp - pv.dmg)}` : ''}</span></div>
      <div class="chips">
        <span>기동 ${s.move}</span>${s.radar ? `<span>레이더 ${s.radar}</span>` : ''}<span>소나 ${s.sonar}</span>${s.stealth ? `<span>정숙 ${s.stealth}</span>` : ''}
        ${s.atkS ? `<span>대함 ${s.atkS}·${s.range}칸</span>` : ''}${s.atkU ? `<span>대잠 ${s.atkU}·${s.rangeU}칸</span>` : ''}${s.def ? `<span>방어 ${s.def}</span>` : ''}
        ${s.quiet ? `<span>${s.quiet > 0 ? '조용함' : '소음'} ${s.quiet > 0 ? '+' : ''}${s.quiet}</span>` : ''}
        ${enemy || u.convoy ? (u.defense?.layers ?? []).map((l) => `<span class="ammo" data-out="${l.ammo <= 0}">${l.name} ${l.ammo}</span>`).join('') : ''}${u.dashMove ? `<span>전속 ${u.fuel}회</span>` : ''}
        ${this.depthChip(u)}
      </div>
      ${!enemy && !u.convoy && !u.static ? `<div class="weapons"><h4>탑재 무장 <small>공격 줄을 누르면 표적 지정 · 우클릭으로 바로 명령</small></h4>${this.weaponRows(u)}</div>` : ''}
      ${u.designated && this.unit(u.designated) && !this.unit(u.designated).disabled ? `<p class="designated">🎯 표적 지정: ${esc(this.unit(u.designated).name)} (사거리에 들면 턴 끝에 자동 사격)</p>` : ''}`
  }

  /** 실제 해역 작전: 그 함이 있는 칸의 수심과 효과. */
  depthChip(u) {
    const d = this.mission.depth?.[key(u.pos)]
    if (d == null) return ''
    const band = d < SHOAL_DEPTH ? '얕은 바다' : d < DEEP_DEPTH ? '대륙붕' : d < 1000 ? '대륙사면' : '심해'
    const effect = u.kind === 'sub' && d >= DEEP_DEPTH ? ' · 정숙 +1' : ''
    return `<span class="depth" title="공개 수심 자료를 단순화한 게임 값">수심 약 ${d.toLocaleString()}m · ${band}${effect}</span>`
  }

  finish() {
    this.stopClock()
    removeEventListener('keydown', this.keys)
    removeEventListener('keydown', this.shiftKeys)
    removeEventListener('keyup', this.shiftKeys)
    const st = this.state
    const g = grade(st)
    const rec = recordBattle(meta, st, g, this.fleetDesign, campaign)
    setTimeout(() => result(st, g, rec, this.mission), 900)
  }
}

function cellXZ(cell) {
  const x = HEX * Math.sqrt(3) * (cell.c + 0.5 * (cell.r & 1))
  return [x, 0, HEX * 1.5 * cell.r]
}

function distanceOK(v, cell) {
  const range = Math.max(v.stats.radar, v.stats.sonar)
  const a = v.pos
  return hexDist(a, cell) <= range
}

function hexDist(a, b) {
  const aq = a.c - (a.r - (a.r & 1)) / 2
  const bq = b.c - (b.r - (b.r & 1)) / 2
  const dq = aq - bq
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2
}

// ── 결과 ─────────────────────────────────────────────────
function result(st, g, rec, mission) {
  setScreen('result')
  sfx(st.result.win ? 'win' : 'lose')
  const t = st.tally
  const rank = rankOf(meta.xp)
  const nextAt = rank.next ? rank.next[0] : meta.xp
  const prog = rank.next ? (meta.xp - rank.at) / (nextAt - rank.at) : 1
  const reasons = { baseLost: '기지 피격', rescued: '조난자 전원 구조', annihilate: '대항군 전원 무력화', wiped: '우리 전투함 전원 무력화', convoyLost: '화물선 모두 피격', time: '작전 시간 종료' }
  const place = boardRankFor(meta, g.points)
  const ch = campaign != null && CAMPAIGN[campaign].mission === mission.id ? CAMPAIGN[campaign] : null
  const hasNext = ch && st.result.win && campaign < CAMPAIGN.length - 1
  const designRows = [
    ['업그레이드로 더 준 피해', t.bonusDamage, '수직발사관·어뢰 체계 등'],
    ['방어 업그레이드·지휘로 막은 피해', t.blocked, '근접 방어 체계·방공 우산'],
    ['흡음 타일·타 설계로 숨은 횟수', t.stealthSaves, '대항군 소나가 우리 잠수함을 놓친 턴'],
    ['센서 업그레이드로 먼저 본 횟수', t.sensorSpots, '레이더·소나 업그레이드 없으면 못 봤을 적'],
    ['대함미사일 요격', `${t.intercepts}/${t.intercepts + t.leaks}`, Object.entries(t.byWeapon).map(([k, v]) => `${k} ${v}`).join(' · ') || '전무장설계의 방공 유도탄·근접 방어포'],
    ['탄도탄 요격', `${t.bmdKills}/${t.bmdKills + t.bmdLeaks}`, t.bmdKills + t.bmdLeaks ? `요격 시도 ${t.bmdShots}발${Object.keys(t.byWeaponTbm ?? {}).length ? ` · ${Object.entries(t.byWeaponTbm).map(([k, v]) => `${k} ${v}`).join(' · ')}` : ''} · SM-3 중간, SM-6 종말 단계` : '이 작전엔 탄도탄이 없었어요'],
    ['조용한 추진으로 안 들킨 횟수', t.quietSaves, 'CODLOG·CODLAG·IEP: 전동기 저속 항주가 소음을 줄여요'],
    ['전속 항주(연비)', t.dashes, '연비 좋은 추진 방식일수록 전속을 더 자주 써요'],
    ...(t.resupplied ? [['해상 보급', `${t.resupplied}회`, '군수지원함이 옆 아군의 유도탄·연료를 다시 채움']] : []),
    ...(t.ultUses ? [['대잠초계기 호출', `${t.ultUses}회 · 경어뢰 ${t.ultHits ?? 0}발 명중`, '궁극기: 소노부이 장벽과 경어뢰']] : []),
    ...(t.depthHits ? [['폭뢰 명중', `${t.depthHits}회`, '바로 옆까지 다가가 폭뢰를 떨어뜨린 횟수']] : []),
    ...(t.heloHits ? [['대잠헬기 경어뢰 명중', `${t.heloHits}회`, '디핑 소나로 찾고 경어뢰로 공격']] : []),
    ...(t.mineHits ? [['기뢰로 멈춘 적', `${t.mineHits}척`, '기뢰부설함이 깐 기뢰에 걸린 대항군']] : []),
    ...(t.repaired ? [['구조·응급 수리', `내구 ${t.repaired}`, '해양경찰 경비함·상륙함·훈련함이 다친 아군을 회복시킴']] : []),
  ]
  ui.innerHTML = `
    <section class="result" data-win="${st.result.win}">
      <div class="result-card">
        <p class="eyebrow">${mission.title} · ${reasons[st.result.reason]}</p>
        <div class="grade-row"><div class="grade" data-g="${g.letter}">${g.letter}</div>
          <div><h1>${st.result.win ? '작전 성공' : '작전 실패'}</h1>
          <p class="pts"><b>${g.points}</b>점 · 격침 판정 ${t.kills} · 손실 ${t.losses}${mission.base ? ` · 기지 내구 ${st.result.baseHp}` : ''}${mission.convoy ? ` · 입항 ${st.result.arrived}/${st.result.convoy}` : mission.rescue ? ` · 구조 ${st.result.rescued}/${mission.rescue.length}` : mission.buoys.length ? ` · 부표 ${st.score.blue}:${st.score.red}` : ''}</p></div></div>
        <h3>설계가 만든 차이</h3>
        <ul class="design-diff">${designRows.map(([a, v, n]) => `<li data-zero="${!v || v === '0/0'}"><span>${a}<small>${n}</small></span><b>${v}</b></li>`).join('')}</ul>
        ${rec.earned.length || rec.unlocks.length || rec.promoted ? `<div class="rewards">
          ${rec.promoted ? `<div class="reward promo">진급! <b>${rec.promoted}</b></div>` : ''}
          ${rec.unlocks.map(() => '<div class="reward unlock">신규 함 해금 <b>차세대 잠수함 HDS-N급</b></div>').join('')}
          ${rec.earned.map((m) => `<div class="reward medal">훈장 <b>${m.name}</b><small>${m.text}</small></div>`).join('')}
        </div>` : ''}
        <div class="xp"><span>${rank.name}</span><i style="--p:${prog}"></i><small>+${rec.xp} XP${rank.next ? ` · 다음 ${rank.next[1]}까지 ${nextAt - meta.xp}` : ''}</small></div>
        <div class="board-entry">
          ${place ? `<form class="callsign"><label>순위 ${place}위! 호출부호를 남기세요 <input maxlength="6" placeholder="예: 바다1" required></label><button class="primary">등록</button></form>` : ''}
          <div class="board-wrap">${boardHtml()}</div>
        </div>
        <div class="result-actions">
          ${hasNext ? '<button class="primary" data-r="next">다음 장 ▶</button>' : ''}
          <button class="${hasNext ? 'ghost' : 'primary'}" data-r="again">같은 함대로 다시</button>
          <button class="ghost" data-r="yard">설계 바꾸기</button>
          <button class="ghost" data-r="title">타이틀</button>
        </div>
        <p class="fine">설계 → 생산 → 시운전 → 운용까지, 함정사업부는 이 모든 과정을 함께 합니다.</p>
      </div>
    </section>`
  const form = ui.querySelector('.callsign')
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault()
      const name = form.querySelector('input').value.trim().slice(0, 6) || '무명'
      addToBoard(meta, { name, points: g.points, letter: g.letter, mission: mission.title.replace(' 훈련', '') })
      const me = meta.board.find((x) => x.name === name && x.points === g.points)
      ui.querySelector('.board-wrap').innerHTML = boardHtml(me?.at)
      form.remove()
      sfx('skill')
    }
  }
  if (ch) dialog(st.result.win ? ch.win : ch.lose, `${ch.chapter} · ${ch.name}`)
  ui.querySelector('[data-r="next"]')?.addEventListener('click', async () => {
    campaign += 1
    const next = CAMPAIGN[campaign]
    await dialog(next.intro, `${next.chapter} · ${next.name}`)
    yard()
  })
  ui.querySelector('[data-r="again"]').onclick = () => startBattle(mission)
  ui.querySelector('[data-r="yard"]').onclick = () => yard()
  ui.querySelector('[data-r="title"]').onclick = () => { campaign = null; title() }
}

// 개발·검증용 훅(화면 자동 점검 스크립트가 사용)
window.__fleetOps = { get battle() { return battle }, get world() { return world }, title, yard, missionSelect, startBattle: (id) => startBattle(MISSIONS.find((m) => m.id === id)), meta, same, senseRange, sim }

title()
