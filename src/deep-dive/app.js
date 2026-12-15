// 딥 다이브: 도크 점프(공동개발자 작품)의 잠수함판.
// 러너 → 잠수함 디자인 → 작전 시뮬레이터가 부품(재화)과 모듈 능력치로 이어진다.
import '../dock-jump/styles.css'
import './styles.css'
import { courses, jobs } from './courses.js'
import { mountTrack, drawSub } from './art.js'
import { collectedSubs, findSub, restoreFleet, subPlans } from './fleet.js'
import { paintSubPlan } from './fleet-art.js'
import { mountFleetDesigner } from './fleet-ui.js'
import { activateUltimate, activePower, answerGate, breaks, chooseBreak, newRun, noiseLevel, setHolding, setQuiet, tickRun, inLayer, ultimateLeft } from './model.js'
import { chargeCapacity, ultimateFor } from './ultimates.js'
import { mountOps, mountOpsPrep } from './ops-ui.js'
import { subSprite } from './sub-sprite.js'

const app = document.querySelector('#app')
const soundToggle = document.querySelector('#dock-sound')
const homeButton = document.querySelector('#dock-home')
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const storageKey = 'deep-dive-save-v1'
const step = 1 / 120

function fmt(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const centiseconds = Math.round(seconds * 100)
  const minutes = String(Math.floor(centiseconds / 6000)).padStart(2, '0')
  const remainder = ((centiseconds % 6000) / 100).toFixed(2).padStart(5, '0')
  return `${minutes}:${remainder}`
}

function readSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (Number.isInteger(saved?.bolts) && saved.bolts >= 0) {
      const records = {}
      for (const { id } of courses) {
        const record = saved.records?.[id]
        if (Number.isFinite(record?.time) && record.time > 0 && Array.isArray(record.ghost)) records[id] = record
      }
      return {
        bolts: saved.bolts, records, sub: findSub(saved.sub).id, fleet: restoreFleet(saved.fleet),
        tails: typeof saved.tails === 'object' && saved.tails ? saved.tails : {}, ops: saved.ops ?? {}, opsMission: saved.opsMission,
      }
    }
  } catch {}
  return { bolts: 0, records: {}, sub: subPlans[1].id, fleet: restoreFleet(), tails: {}, ops: {}, opsMission: 'patrol' }
}

const save = readSave()
let selected = courses[0]
let run = null
let frame = 0
let track = null
let session = null
let opsView = null
let audio = null
let sound = false

function writeSave() {
  try { localStorage.setItem(storageKey, JSON.stringify(save)) } catch {}
}

function unlocked(course) {
  return course.id === 'harbor' || Boolean(save.records.harbor)
}

function playSound(event) {
  if (!sound || audio?.state !== 'running') return
  const notes = { bolt: [850, 1210], buoy: [660, 990], ring: [523, 784, 1046], hit: [188, 92], ground: [140, 90], detected: [300, 220, 160],
    evaded: [700, 900], exposed: [400, 200], handoff: [393, 598], recharged: [550, 785, 988], finish: [466, 580, 766],
    'quiet-on': [330, 260], charge: [880, 1175], 'charge-ready': [660, 880, 1320], ultimate: [392, 523, 784, 1046], install: [396, 620], launch: [396, 594, 792, 990], 'ring-miss': [220, 180] }[event]
  if (!notes) return
  for (const [index, frequency] of notes.entries()) {
    const at = audio.currentTime + index * .05
    const oscillator = audio.createOscillator()
    const volume = audio.createGain()
    oscillator.type = event === 'hit' || event === 'detected' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(frequency, at)
    volume.gain.setValueAtTime(.001, at)
    volume.gain.exponentialRampToValueAtTime(.057, at + .01)
    volume.gain.exponentialRampToValueAtTime(.001, at + .14)
    oscillator.connect(volume)
    volume.connect(audio.destination)
    oscillator.start(at)
    oscillator.stop(at + .16)
  }
}

function closeScreen() {
  cancelAnimationFrame(frame)
  track?.close()
  track = null
  session = null
  opsView?.close()
  opsView = null
  app.onclick = null
}

function heading() {
  app.querySelector('h1')?.focus({ preventScroll: true })
  window.scrollTo(0, 0)
}

function paintCover(canvas) {
  const sub = findSub(save.sub)
  const sprite = subSprite(sub.cls, { view: 'hero', tail: save.tails[sub.id] ?? sub.cls.tail, width: 1400, height: 620 })
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const water = ctx.createLinearGradient(0, 0, 0, height)
  water.addColorStop(0, '#2b8db1'); water.addColorStop(.55, '#0d4563'); water.addColorStop(1, '#051a29')
  ctx.fillStyle = water
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 7; i += 1) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height * .8)
    gradient.addColorStop(0, 'rgba(200,240,255,.12)'); gradient.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gradient
    const x = width * (.25 + i * .12)
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 60, 0); ctx.lineTo(x + 220, height); ctx.lineTo(x + 90, height); ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = 'rgba(220,245,255,.35)'
  for (let i = 0; i < 60; i += 1) {
    ctx.beginPath(); ctx.arc((i * 211) % width, (i * 97) % height, 1 + (i % 4), 0, Math.PI * 2); ctx.fill()
  }
  if (sprite) ctx.drawImage(sprite.canvas, width * .18, height * .02, width * .86, width * .86 * sprite.canvas.height / sprite.canvas.width)
}

function showHub(focusAction = '') {
  closeScreen()
  run = null
  app.dataset.screen = 'hub'
  const sub = findSub(save.sub)
  const best = save.ops.patrol
  app.innerHTML = `
    <section class="cover dive-cover">
      <canvas class="cover-art" width="1400" height="620" aria-hidden="true"></canvas>
      <div class="cover-copy">
        <p class="genre">함정사업부 · 잠수함 편</p>
        <h1 tabindex="-1">딥 다이브<span>.</span></h1>
        <p class="pitch">설계한 잠수함으로 첫 잠항 시운전을 나가요.</p>
        <button class="primary start" data-action="start" type="button">잠항 시작 <span aria-hidden="true">→</span></button>
        <span class="selected-track">${selected.title}</span>
      </div>
    </section>
    <div class="hub-grid dive-grid">
      <section class="route-panel" aria-labelledby="routes-title">
        <div class="section-head"><h2 id="routes-title">시운전 코스</h2><span>한 판 약 35초</span></div>
        <div class="route-picker" role="group" aria-label="잠항할 코스">
          ${courses.map((course) => `
            <button class="route-card" type="button" data-action="course" data-course="${course.id}" aria-pressed="${selected.id === course.id}" ${unlocked(course) ? '' : 'disabled'}>
              <span class="route-art dive-art" data-variant="${course.id}" aria-hidden="true"><i></i><i></i><b></b></span>
              <span><strong>${course.title}</strong><small>${unlocked(course) ? course.summary : '첫 잠항 시운전 완주 후 열려요'}</small></span>
              <span class="route-time">${save.records[course.id] ? fmt(save.records[course.id].time) : course.rank}</span>
            </button>`).join('')}
        </div>
      </section>
      <section class="design-hub" aria-labelledby="design-hub-title">
        <div class="section-head"><h2 id="design-hub-title">나의 잠수함 디자인</h2><span class="wallet"><i aria-hidden="true"></i> ${save.bolts} 부품</span></div>
        <button class="design-launch" type="button" data-action="design" style="--ship-accent: ${sub.tint}">
          <canvas width="450" height="158" aria-hidden="true"></canvas>
          <span><small>잠수함 컬렉션 ${collectedSubs(save.fleet)} / ${subPlans.length}척</small><strong>설계실 열기 <b aria-hidden="true">→</b></strong></span>
        </button>
      </section>
      <section class="design-hub ops-hub" aria-labelledby="ops-hub-title">
        <div class="section-head"><h2 id="ops-hub-title">작전 시뮬레이터</h2><span>${best ? `최고 ${best.grade}` : '전략 · 턴제'}</span></div>
        <button class="ops-launch-card" type="button" data-action="ops">
          <span class="ops-mini" aria-hidden="true"></span>
          <span><small>내가 단 모듈이 능력치가 돼요</small><strong>훈련 작전 나가기 <b aria-hidden="true">→</b></strong></span>
        </button>
        <a class="ops-launch-card fleet-link" href="./fleet-ops.html">
          <span class="ops-mini" aria-hidden="true"></span>
          <span><small>수상함 + 잠수함 함대 · 3D 캠페인</small><strong>오션 커맨드 <b aria-hidden="true">→</b></strong></span>
        </a>
      </section>
    </div>`
  paintCover(app.querySelector('.cover-art'))
  paintSubPlan(app.querySelector('.design-launch canvas'), sub, { installed: save.fleet[sub.id], tail: save.tails[sub.id] ?? sub.cls.tail })
  if (focusAction === 'course') app.querySelector(`[data-course="${selected.id}"]`).focus({ preventScroll: true })
  else if (focusAction === 'design') app.querySelector('[data-action="design"]').focus()
  else heading()
}

function showDesign() {
  closeScreen()
  run = null
  app.dataset.screen = 'design'
  mountFleetDesigner(app, save, (complete) => {
    writeSave()
    playSound(complete ? 'launch' : 'install')
  }, writeSave)
  heading()
}

function showOpsPrep() {
  closeScreen()
  run = null
  app.dataset.screen = 'ops-prep'
  mountOpsPrep(app, save, { writeSave, onLaunch: launchOps })
  window.scrollTo(0, 0)
}

let lastOps = null
function launchOps(sub, mission) {
  closeScreen()
  lastOps = { sub, mission }
  app.dataset.screen = 'ops'
  opsView = mountOps(app, save, sub, mission, { reduce, onFinish: () => { writeSave(); playSound('finish') } })
  window.scrollTo(0, 0)
}

function showSelect() {
  closeScreen()
  run = null
  app.dataset.screen = 'crew'
  app.innerHTML = `
    <section class="crew" aria-labelledby="crew-title">
      <header class="crew-header">
        <div><p>${selected.title}</p><h1 id="crew-title" tabindex="-1">잠수함 선택</h1></div>
        <button class="utility crew-back" type="button" data-action="hub"><span aria-hidden="true">‹</span> 메인으로</button>
      </header>
      <form class="crew-form">
        <div class="crew-stage sub-stage">
          <div class="crew-platform sub-platform" aria-hidden="true"><canvas class="sub-portrait" width="720" height="320"></canvas></div>
          <div class="crew-profile" aria-live="polite" aria-atomic="true">
            <p class="crew-feature"></p><h2></h2><p class="crew-skill"></p><p class="crew-strength"></p><p class="crew-tradeoff"></p>
          </div>
        </div>
        <fieldset class="crew-lineup sub-lineup" aria-label="잠항할 잠수함">
          ${subPlans.map((sub) => `
            <label class="crew-option" style="--crew-color: ${sub.tint}">
              <input type="radio" name="sub" value="${sub.id}" aria-label="${sub.short}" ${sub.id === save.sub ? 'checked' : ''}>
              <canvas width="240" height="96" aria-hidden="true"></canvas>
              <strong>${sub.short}</strong>
            </label>`).join('')}
        </fieldset>
        <button class="primary crew-start" type="submit"><span></span><span aria-hidden="true">→</span></button>
      </form>
    </section>`
  const form = app.querySelector('.crew-form')
  const stage = form.querySelector('.crew-stage')
  const art = form.querySelector('.sub-portrait')
  const show = () => {
    const sub = findSub(form.elements.sub.value)
    const tail = save.tails[sub.id] ?? sub.cls.tail
    stage.style.setProperty('--crew-color', sub.tint)
    const ctx = art.getContext('2d')
    ctx.clearRect(0, 0, art.width, art.height)
    const sprite = subSprite(sub.cls, { view: 'hero', tail, width: 1400, height: 620 })
    if (sprite) ctx.drawImage(sprite.canvas, -40, 0, art.width + 60, (art.width + 60) * sprite.canvas.height / sprite.canvas.width)
    stage.querySelector('.crew-feature').textContent = sub.cls.tagline
    stage.querySelector('h2').textContent = sub.name
    stage.querySelector('.crew-skill').textContent = sub.skill
    stage.querySelector('.crew-strength').textContent = sub.strength
    stage.querySelector('.crew-tradeoff').textContent = sub.tradeoff
    form.querySelector('.crew-start span').textContent = `${sub.short}으로 잠항하기`
  }
  for (const tile of form.querySelectorAll('.crew-option')) {
    const sub = findSub(tile.querySelector('input').value)
    const canvas = tile.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    drawSub(ctx, subSprite(sub.cls, { view: 'run', tail: save.tails[sub.id] ?? sub.cls.tail, width: 640, height: 198 }), canvas.width / 2, canvas.height * .55, canvas.width * .86 * sub.cls.length / 100)
  }
  form.addEventListener('change', show)
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    save.sub = findSub(form.elements.sub.value).id
    writeSave()
    startRun()
  })
  show()
  heading()
}

function updateHud() {
  const { elapsed, cargo, progress, zone, goal, energy, energyNumber, noise, noiseNumber } = session
  const elapsedText = fmt(run.time)
  if (elapsed.textContent !== elapsedText) elapsed.textContent = elapsedText
  const picked = String(run.parts)
  if (cargo.textContent !== picked) cargo.textContent = picked
  progress.style.setProperty('--progress', `${Math.min(100, run.x / run.course.stops.at(-1) * 100)}%`)
  const job = jobs[run.stage]
  if (zone.dataset.stage !== String(run.stage)) {
    zone.dataset.stage = String(run.stage)
    zone.textContent = `${job.label} · ${job.zone}`
    goal.textContent = job.goal
    for (const [index, station] of session.stations.entries()) {
      station.dataset.state = index < run.stage || run.done ? 'done' : index === run.stage ? 'current' : 'next'
      if (index === run.stage && !run.done) station.setAttribute('aria-current', 'step')
      else station.removeAttribute('aria-current')
    }
  }
  const battery = Math.ceil(run.energy)
  if (energy.getAttribute('aria-valuenow') !== String(battery)) {
    energy.setAttribute('aria-valuenow', String(battery))
    energyNumber.textContent = `${battery}%`
    energy.dataset.low = String(run.energy < 25)
    energy.style.setProperty('--stamina', `${battery}%`)
  }
  const level = Math.round(noiseLevel(run) * 100)
  noise.style.setProperty('--noise', `${level}%`)
  noise.dataset.loud = String(level > 60)
  noiseNumber.textContent = run.quiet ? '정숙' : inLayer(run) ? '변온층' : run.depth > run.course.thermo[1] ? '깊은 곳' : level > 60 ? '시끄러움' : '보통'
  const power = activePower(run)
  const pips = session.charge.querySelectorAll('i')
  pips.forEach((pip, index) => { pip.dataset.on = String(index < run.charge || Boolean(power)) })
  session.charge.setAttribute('aria-valuenow', String(run.charge))
  session.charge.dataset.ready = String(run.charge >= chargeCapacity)
  session.chargeLabel.textContent = power ? `${ultimateFor(run.sub).name} ${ultimateLeft(run).toFixed(1)}초` : run.charge >= chargeCapacity ? 'Shift로 발동!' : ultimateFor(run.sub).name
  session.ultimateButton.dataset.state = power ? 'active' : run.charge >= chargeCapacity ? 'ready' : 'charging'
  session.ultimateButton.disabled = !power && run.charge < chargeCapacity
  if (power) noiseNumber.textContent = power.silent ? '무음' : noiseNumber.textContent
  session.quietButton.dataset.state = run.quiet ? 'active' : 'ready'
  session.quietButton.setAttribute('aria-pressed', String(run.quiet))
  session.controls.inert = session.paused || run.gate !== null || Boolean(run.breakType)
}

function feedbackFor(event) {
  const messages = { hit: '충돌 · 축전지 −10', ground: '해저 접촉 · 축전지 −10', detected: '탐지됨! 기록 +1.4초', evaded: '탐지음 회피 · 부품 +1',
    exposed: '수면 노출 · 기록 +1초', ring: '심도 링 통과 · 부품 +3', 'ring-miss': '심도 링 놓침 · 재검사 +0.8초', buoy: '요구 부표 회수',
    fatigue: '축전지 부족 · 감속', charge: `설계 캡슐 ${run.charge} / ${chargeCapacity}`, 'charge-ready': '전술 기동 준비 완료 · Shift',
    ultimate: `${ultimateFor(run.sub).name} 발동!`, 'silent-evade': '무음 · 탐지음 흘려보냄', graze: '스쳐 지나감 · 부품 +1', 'ultimate-end': '전술 기동 종료' }
  if (event === 'handoff') messages.handoff = `✓ ${jobs[run.handedOff.at(-1)].delivery}`
  if (event === 'gate') showGate()
  if (event === 'break-stop') showBreak()
  if (event === 'recharged') messages.recharged = `축전지 +${Math.ceil(run.breaksTaken.at(-1).gained)}`
  if (messages[event]) {
    session.cue.textContent = messages[event]
    session.cue.dataset.effect = event === 'detected' || event === 'hit' || event === 'ground' || event === 'exposed' ? 'hit' : 'shortcut'
    session.cueUntil = run.time + .9
  }
  track.burst(run, event)
  playSound(event)
}

function showGate() {
  holdUp()
  const detail = run.gate === 1
  session.gate.hidden = false
  session.gate.dataset.mode = 'work'
  const tailName = { plus: '十자타', x: 'X타' }
  session.gate.innerHTML = `
    <div class="job-card">
      <p>${detail ? '상세설계 인계' : '시운전 보고'}</p>
      <h2 id="job-dialog" tabindex="-1">${detail ? '요구에 맞는 선미 타 작업도를 골라요' : '정숙 시험 결과를 보고해요'}</h2>
      <div class="job-evidence">${detail
        ? `<span>선주 요구서</span><strong>선미 타 · ${tailName[run.course.tail]}</strong>`
        : `<span>기준 · 탐지 0회</span><strong>이번 항주 · 탐지 ${run.detections}회</strong>`}</div>
      <div class="job-options">${detail
        ? '<button type="button" class="utility" data-action="answer" data-value="plus">十자타 작업도<small>구동기 2개 · 정숙</small></button><button type="button" class="utility" data-action="answer" data-value="x">X타 작업도<small>구동기 4개 · 기동</small></button>'
        : '<button type="button" class="utility" data-action="answer" data-value="normal">정상 보고</button><button type="button" class="utility" data-action="answer" data-value="different">이상 보고</button>'}</div>
      <p class="gate-feedback" role="status"></p>
    </div>`
  session.controls.inert = true
  session.gate.querySelector('h2').focus({ preventScroll: true })
}

function showBreak() {
  const type = run.breakType
  if (!type || session.gate.dataset.mode === type && !session.gate.hidden) return
  holdUp()
  const option = breaks[type]
  const gain = Math.ceil(Math.min(option.restore, 100 - run.energy))
  session.gate.hidden = false
  session.gate.dataset.mode = type
  session.gate.innerHTML = `
    <div class="job-card break-card">
      <span class="break-mark" aria-hidden="true">${type === 'snorkel' ? '🔋' : '🔧'}</span>
      <h2 id="job-dialog" tabindex="-1">${option.title}</h2>
      <p class="break-note">${option.note}</p>
      <div class="job-evidence"><span>현재 축전지</span><strong>${Math.ceil(run.energy)}%</strong></div>
      <div class="job-options">
        <button type="button" class="utility" data-action="rest" data-value="take">${option.action}<small>축전지 +${gain} · 기록 +${option.cost}초</small></button>
        <button type="button" class="utility" data-action="rest" data-value="skip">바로 잠항<small>기록 유지</small></button>
      </div>
    </div>`
  session.controls.inert = true
  session.gate.querySelector('h2').focus({ preventScroll: true })
}

function dismissBreak(value) {
  if (!session || !chooseBreak(run, value === 'take')) return
  session.gate.hidden = true
  updateHud()
  session.riseButton.focus({ preventScroll: true })
}

function respond(value) {
  if (!session || run.gate === null) return
  const detail = run.gate === 1
  if (!answerGate(run, value)) {
    session.gate.querySelector('.gate-feedback').textContent = detail ? '요구서의 선미 타 형식과 맞춰요 · 1.2초 추가' : '기준과 이번 항주의 탐지 횟수를 비교해요 · 1.2초 추가'
    updateHud()
    return
  }
  session.gate.hidden = true
  if (run.breakType) showBreak()
  updateHud()
  if (!run.breakType) session.riseButton.focus({ preventScroll: true })
}

function drawLoop(now) {
  const delta = Math.max(0, Math.min(.053, (now - session.previous) / 1000))
  session.previous = now
  if (!session.paused) {
    if (session.countdown > 0) {
      session.countdown -= delta
      if (session.countdown <= 0) session.ready.hidden = true
    } else {
      session.budget += delta
      while (session.budget >= step && !run.done && run.gate === null && !run.breakType) {
        tickRun(run, step)
        session.budget -= step
      }
      if (run.gate !== null || run.breakType) session.budget = 0
      for (const event of run.events.splice(0)) feedbackFor(event)
      if (run.time > session.cueUntil) session.cue.textContent = ''
      updateHud()
    }
  }
  track.draw(run)
  if (run.done) showFinish()
  else frame = requestAnimationFrame(drawLoop)
}

function startRun() {
  closeScreen()
  app.dataset.screen = 'race'
  const sub = findSub(save.sub)
  const tail = save.tails[sub.id] ?? sub.cls.tail
  run = newRun(selected, sub)
  const prior = save.records[selected.id]
  app.innerHTML = `
    <section class="race dive-race" aria-label="${selected.title} 타임어택">
      <div class="race-top">
        <div class="race-identity">
          <canvas class="race-portrait sub-badge" width="120" height="88" style="--crew-color: ${sub.tint}" aria-hidden="true"></canvas>
          <div><p class="race-runner">${sub.short}</p><p class="race-zone" data-zone></p></div>
        </div>
        <div class="race-values">
          <span class="race-clock" data-time>00:00.00</span>
          <span class="race-cargo" aria-label="수집한 부품"><i aria-hidden="true"></i><span data-cargo>0</span></span>
          <button type="button" class="utility pause" data-action="pause" aria-label="일시정지">Ⅱ</button>
        </div>
      </div>
      <div class="race-brief"><h1 tabindex="-1" data-goal>${jobs[0].goal}</h1></div>
      <div class="dive-meters">
        <div class="energy-row"><span>축전지</span><div class="energy-meter" data-energy role="meter" aria-label="축전지" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"></div><strong data-energy-number>100%</strong></div>
        <div class="energy-row noise-row"><span>소음</span><div class="noise-meter" data-noise aria-hidden="true"></div><strong data-noise-number>보통</strong></div>
        <div class="energy-row charge-row"><span>전술</span><div class="charge-pips" data-charge role="meter" aria-label="궁극기 차징" aria-valuemin="0" aria-valuemax="${chargeCapacity}" aria-valuenow="0">${'<i></i>'.repeat(chargeCapacity)}</div><strong data-charge-label>${ultimateFor(sub).name}</strong></div>
      </div>
      <ol class="dispatch-track" aria-label="검증 진행">
        ${jobs.map((job, index) => `<li data-index="${index}" data-state="${index === 0 ? 'current' : 'next'}"${index === 0 ? ' aria-current="step"' : ''}><i aria-hidden="true"></i>${job.label}</li>`).join('')}
      </ol>
      <div class="race-progress" data-progress aria-hidden="true"></div>
      <div class="track-frame">
        <canvas class="track dive-track" aria-label="잠항 코스. 상승 버튼을 누르고 있으면 떠오르고, 떼면 가라앉아요."></canvas>
        <div class="race-ready">잠항 준비</div>
        <div class="race-cue" role="status"></div>
        <div class="ghost-label">${prior ? `최고 기록 ${fmt(prior.time)}` : `목표 기록 ${fmt(selected.target)}`}</div>
        <div class="gate-layer" role="dialog" aria-modal="true" aria-labelledby="job-dialog" hidden></div>
        <div class="pause-layer" role="dialog" aria-modal="true" aria-labelledby="pause-dialog" hidden>
          <h2 id="pause-dialog">일시정지</h2>
          <button type="button" class="primary" data-action="resume">이어 잠항하기</button>
          <button type="button" class="utility" data-action="restart">다시 잠항하기</button>
          <button type="button" class="utility" data-action="hub">메인으로 돌아가기</button>
        </div>
      </div>
      <div class="race-controls" aria-label="잠항 조작">
        <button class="jump rise" type="button" aria-label="상승. 누르고 있는 동안 떠올라요. 스페이스 키나 위쪽 방향키로도 조작해요.">
          <span aria-hidden="true">↑</span> 상승 <small class="hold-hint">누르고 있기</small>
        </button>
        <button class="slide quiet" type="button" aria-pressed="false" aria-label="정숙 항주 켜고 끄기. 아래쪽 방향키로도 조작해요.">
          <span aria-hidden="true">≋</span> 정숙 항주
        </button>
        <button class="ultimate-button" type="button" data-state="charging" disabled aria-label="궁극기 ${ultimateFor(sub).name}. 설계 캡슐 ${chargeCapacity}개를 모으면 켤 수 있어요. Shift나 E 키로도 써요.">
          <span aria-hidden="true">${ultimateFor(sub).icon}</span> ${ultimateFor(sub).name} <kbd aria-hidden="true">Shift</kbd>
        </button>
      </div>
    </section>`
  const canvas = app.querySelector('.track')
  const riseButton = app.querySelector('.rise')
  const quietButton = app.querySelector('.quiet')
  const ultimateButton = app.querySelector('.ultimate-button')
  const badge = app.querySelector('.sub-badge')
  drawSub(badge.getContext('2d'), subSprite(sub.cls, { view: 'run', tail, width: 640, height: 198 }), 60, 48, 104)
  track = mountTrack(canvas, { reduce, record: prior, sub, tail, ghostSub: prior ? findSub(prior.sub) : sub })
  session = {
    elapsed: app.querySelector('[data-time]'), cargo: app.querySelector('[data-cargo]'),
    progress: app.querySelector('[data-progress]'), zone: app.querySelector('[data-zone]'), goal: app.querySelector('[data-goal]'),
    energy: app.querySelector('[data-energy]'), energyNumber: app.querySelector('[data-energy-number]'),
    noise: app.querySelector('[data-noise]'), noiseNumber: app.querySelector('[data-noise-number]'),
    stations: [...app.querySelectorAll('.dispatch-track li')], controls: app.querySelector('.race-controls'),
    ready: app.querySelector('.race-ready'), cue: app.querySelector('.race-cue'),
    layer: app.querySelector('.pause-layer'), gate: app.querySelector('.gate-layer'), riseButton, quietButton, ultimateButton,
    charge: app.querySelector('[data-charge]'), chargeLabel: app.querySelector('[data-charge-label]'),
    previous: performance.now(), countdown: reduce ? .38 : .9, budget: 0, cueUntil: 0, paused: false,
  }
  for (const target of [canvas, riseButton]) {
    target.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || session?.paused) return
      target.setPointerCapture(event.pointerId)
      holdDown()
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) target.addEventListener(type, holdUp)
  }
  quietButton.addEventListener('click', () => toggleQuiet())
  ultimateButton.addEventListener('click', () => useUltimate())
  track.draw(run)
  updateHud()
  heading()
  frame = requestAnimationFrame(drawLoop)
}

function canMove() {
  return session && !session.paused && session.countdown <= 0 && run.gate === null && !run.breakType && !run.done
}

function holdDown() {
  if (!canMove()) return
  setHolding(run, true)
  session.riseButton.dataset.down = 'true'
}

function holdUp() {
  if (!session || !run) return
  setHolding(run, false)
  delete session.riseButton.dataset.down
}

function useUltimate() {
  if (!canMove()) return
  if (activateUltimate(run)) updateHud()
}

function toggleQuiet() {
  if (!canMove()) return
  setQuiet(run, !run.quiet)
  updateHud()
}

function pause(paused) {
  if (!session || run.done || run.gate !== null || run.breakType) return
  session.paused = paused
  session.layer.hidden = !paused
  holdUp()
  session.controls.inert = paused
  if (paused) session.layer.querySelector('[data-action="resume"]').focus()
  else session.riseButton.focus({ preventScroll: true })
}

function showFinish() {
  const { course, sub } = run
  const old = save.records[course.id]
  const best = !old || run.time < old.time
  const first = !old
  const reachedNext = first && course.id === 'harbor'
  const targetBonus = run.time <= course.target && (!old || old.time > course.target) ? 8 : 0
  const received = run.parts + (first ? 8 : 0) + targetBonus
  if (best) save.records[course.id] = { time: run.time, ghost: run.ghost, sub: sub.id }
  save.bolts += received
  writeSave()
  const tailName = { plus: '十자타', x: 'X타' }[course.tail]
  const deliveries = [
    `요구 부표 ${run.buoys} / ${course.buoys.length}개 회수`,
    `${tailName} 작업도`,
    `심도 링 ${[...run.rings.values()].filter((state) => state === 'hit').length} / ${course.rings.length}개 통과`,
    run.detections ? `탐지 ${run.detections}회 · 이상 보고` : '탐지 0회 · 정상 보고',
  ]
  const work = [...run.handedOff]
  const stats = { detections: run.detections, evasions: run.evasions, bumps: run.collisions + run.groundings + run.exposures, battery: Math.ceil(run.energy), recharge: run.breaksTaken.reduce((total, item) => total + item.cost, 0) }
  closeScreen()
  const time = run.time
  run = null
  app.dataset.screen = 'finish'
  app.innerHTML = `
    <section class="finish-card dive-finish">
      <div class="finish-photo"><canvas class="cover-art" width="1400" height="620" aria-hidden="true"></canvas><div class="finish-copy"><p>${course.title} · ${sub.short}</p><h1 tabindex="-1">시운전 완료!</h1></div></div>
      <div class="finish-body">
        <div class="finish-time"><strong>${fmt(time)}</strong><span>${best ? '최고 기록' : `최고 ${fmt(old.time)}`}</span></div>
        <dl class="run-stats">
          <div><dt>획득 부품</dt><dd>+${received}</dd></div>
          <div><dt>탐지 회피</dt><dd>${stats.evasions}회</dd></div>
          <div><dt>탐지됨</dt><dd>${stats.detections}회</dd></div>
          <div><dt>충돌·접촉</dt><dd>${stats.bumps}회</dd></div>
        </dl>
        ${stats.recharge ? `<p class="record-note">충전·점검 ${stats.recharge.toFixed(1)}초가 기록에 포함됐어요</p>` : ''}
        ${targetBonus ? '<p class="unlock">목표 기록 달성 · 보너스 부품 8개</p>' : ''}
        ${reachedNext ? '<p class="unlock">야간 해협 통과가 열렸어요</p>' : ''}
        <div class="finish-actions">
          <button class="primary" type="button" data-action="restart">다시 잠항 <span aria-hidden="true">↻</span></button>
          <button class="utility" type="button" data-action="design">잠수함 디자인</button>
          <button class="utility" type="button" data-action="ops">작전 시뮬레이터</button>
          <button class="utility" type="button" data-action="crew">잠수함 바꾸기</button>
          <button class="utility" type="button" data-action="hub">메인으로</button>
          ${reachedNext ? '<button class="utility" type="button" data-action="next-course">야간 해협 →</button>' : ''}
        </div>
        <details class="record-card" open>
          <summary>시운전 검증 기록</summary>
          <ol class="work-log">
            ${work.map((index) => `<li><strong>${jobs[index].label} · ${deliveries[index]}</strong><p>${jobs[index].lesson}</p></li>`).join('')}
          </ol>
        </details>
      </div>
    </section>`
  paintCover(app.querySelector('.cover-art'))
  heading()
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]')
  if (!button || button.disabled || !app.contains(button)) return
  const { action, course, value } = button.dataset
  if (action === 'start' || action === 'crew') showSelect()
  else if (action === 'restart') startRun()
  else if (action === 'design') showDesign()
  else if (action === 'ops') showOpsPrep()
  else if (action === 'ops-again' && lastOps) launchOps(lastOps.sub, lastOps.mission)
  else if (action === 'course') {
    selected = courses.find((candidate) => candidate.id === course && unlocked(candidate)) ?? selected
    showHub('course')
  } else if (action === 'answer') respond(value)
  else if (action === 'rest') dismissBreak(value)
  else if (action === 'pause') pause(true)
  else if (action === 'resume') pause(false)
  else if (action === 'hub') showHub(app.dataset.screen === 'design' ? 'design' : '')
  else if (action === 'next-course') {
    selected = courses[1]
    showSelect()
  }
})

document.addEventListener('keydown', (event) => {
  if (['design', 'crew', 'ops-prep'].includes(app.dataset.screen) && event.key === 'Escape') {
    event.preventDefault()
    showHub()
  }
  if (!session || run.gate !== null || run.breakType) return
  if (event.key === 'Escape') {
    event.preventDefault()
    pause(!session.paused)
  } else if (!session.paused && event.key === 'ArrowDown') {
    event.preventDefault()
    if (!event.repeat) toggleQuiet()
  } else if (!session.paused && (event.key === 'Shift' || event.key === 'e' || event.key === 'E' || event.key === 'ArrowRight')) {
    event.preventDefault()
    if (!event.repeat) useUltimate()
  } else if (!session.paused && (event.code === 'Space' || event.key === 'ArrowUp')
    && (!event.target.closest('button') || event.target === session.riseButton)) {
    event.preventDefault()
    if (!event.repeat) holdDown()
  }
})
document.addEventListener('keyup', (event) => {
  if (event.code === 'Space' || event.key === 'ArrowUp') holdUp()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && session) pause(true)
})

soundToggle.addEventListener('click', () => {
  const Audio = window.AudioContext ?? window.webkitAudioContext
  if (!Audio) return
  sound = !sound
  if (sound) {
    audio ??= new Audio()
    audio.resume().catch(() => {})
  }
  soundToggle.textContent = sound ? '효과음 켬' : '효과음 끔'
  soundToggle.setAttribute('aria-pressed', String(sound))
})
if (!(window.AudioContext ?? window.webkitAudioContext)) soundToggle.hidden = true
homeButton.addEventListener('click', () => session ? pause(true) : showHub())

window.__deepDive = { save, get run() { return run }, get ops() { return opsView?.ops }, tickRun }
showHub()
