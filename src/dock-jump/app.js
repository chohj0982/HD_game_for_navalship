import './styles.css'
import { courses, jobs } from './courses.js'
import { mountTrack, paintRunner } from './art.js'
import { equippedShip, equipShip, findShip, readyShips, restoreFleet, shipPlans, starterShip } from './fleet.js'
import { paintShipPlan } from './fleet-art.js'
import { mountFleetDesigner } from './fleet-ui.js'
import { showShipGuide } from './ship-guide.js'
import { activeUltimate, answerGate, breaks, chooseBreak, continueQuiz, currentQuizResult, isBoarding, isSliding, jumpsLeft, newRun, queueJump, queueSlide, releaseJump, tickRun, useUltimate } from './model.js'
import { drawQuizzes, quizBonus } from './quizzes.js'
import { findRunner, runners } from './runners.js'
import { chargeCapacity, dashDuration } from './ultimates.js'

const app = document.querySelector('#app')
const soundToggle = document.querySelector('#dock-sound')
const homeButton = document.querySelector('#dock-home')
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const storageKey = 'dock-jump-save-v3'
const step = 1 / 120
function fmt(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const centiseconds = Math.round(seconds * 100)
  const minutes = String(Math.floor(centiseconds / 6000)).padStart(2, '0')
  const remainder = ((centiseconds % 6000) / 100).toFixed(2).padStart(5, '0')
  return `${minutes}:${remainder}`
}

function readSave() {
  for (const key of [storageKey, 'dock-jump-save-v2', 'dock-jump-save-v1']) {
    try {
      const saved = JSON.parse(localStorage.getItem(key))
      const bolts = saved?.bolts
      if (typeof bolts !== 'number' || !Number.isSafeInteger(bolts * 2) || bolts < 0) continue
      const records = {}
      for (const id of key === 'dock-jump-save-v1' ? [] : courses.flatMap((course) => [course.id, course.recordId])) {
        const record = saved.records?.[id]
        if (Number.isFinite(record?.time) && record.time > 0 && Array.isArray(record.ghost)) records[id] = record
      }
      const previousLevel = key !== storageKey && Number.isInteger(saved.ship) ? Math.max(0, Math.min(3, saved.ship)) : 0
      const fleet = restoreFleet(saved.fleet, previousLevel)
      return {
        bolts, records, runner: findRunner(saved.runner).id,
        fleet, equippedShip: equippedShip(fleet, saved.equippedShip).id,
        shipPlan: findShip(saved.shipPlan ?? (previousLevel ? 'frigate' : '')).id,
      }
    } catch {}
  }
  return { bolts: 0, records: {}, runner: runners[0].id, fleet: restoreFleet(), shipPlan: shipPlans[0].id, equippedShip: starterShip.id }
}

const save = readSave()
let selected = courses[0]
let run = null
let frame = 0
let track = null
let session = null
let audio = null
let sound = false
let previousQuizzes = []

function writeSave() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(save))
    return true
  } catch { return false }
}

function unlocked(course) {
  return course === courses[0] || hasFinished(courses[0])
}

function hasFinished(course) {
  return Boolean(save.records[course.recordId] || save.records[course.id])
}

function playSound(event) {
  if (!sound || audio?.state !== 'running') return
  const notes = { jump: [284, 468], air: [468, 684], bolt: [850, 1210], hit: [188, 92], fall: [166, 83], shortcut: [374, 635],
    slide: [658, 283], handoff: [393, 598], recharged: [550, 785, 988], finish: [466, 580, 766],
    'quiz-right': [520, 680, 860], 'quiz-miss': [390, 293], install: [396, 620], launch: [294, 392, 494], splash: [170, 218, 326, 452],
    'ship-reveal': [392, 523, 659, 784, 1047], 'sub-reveal': [220, 294, 440, 587, 880],
    charge: [760, 950], 'charge-ready': [520, 748, 1040], board: [284, 420], 'board-flip': [492, 686],
    ultimate: [280, 418, 628, 860], 'dash-hit': [115, 207, 512], 'dash-evade': [440, 880], 'ultimate-guard': [395, 610] }[event]
  if (!notes) return
  for (const [index, frequency] of notes.entries()) {
    const at = audio.currentTime + index * .044
    const oscillator = audio.createOscillator()
    const volume = audio.createGain()
    oscillator.type = event === 'hit' || event === 'dash-hit' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(frequency, at)
    volume.gain.setValueAtTime(.001, at)
    volume.gain.exponentialRampToValueAtTime(.057, at + .01)
    volume.gain.exponentialRampToValueAtTime(.001, at + .13)
    oscillator.connect(volume)
    volume.connect(audio.destination)
    oscillator.start(at)
    oscillator.stop(at + .14)
  }
}

function closeScreen() {
  cancelAnimationFrame(frame)
  track?.close()
  track = null
  session = null
}

function heading() {
  app.querySelector('h1')?.focus({ preventScroll: true })
  window.scrollTo(0, 0)
}

function showHub(focusAction = '', savedParts = 0) {
  closeScreen()
  run = null
  app.dataset.screen = 'hub'
  const ship = equippedShip(save.fleet, save.equippedShip)
  app.innerHTML = `
    <section class="cover">
      <div class="cover-copy">
        <p class="genre">함정사업부 · 신입의 첫 현장</p>
        <h1 tabindex="-1">도크 점프<span>.</span></h1>
        <p class="pitch">요구서를 받아 시운전까지 달려요.</p>
        <button class="primary start" data-action="start" type="button">달리기 시작 <span aria-hidden="true">→</span></button>
        <span class="selected-track">${selected.title}</span>
        ${savedParts ? `<p class="run-saved" role="status">✓ 부품 ${savedParts}개 저장</p>` : ''}
      </div>
    </section>
    <div class="hub-grid">
      <section class="route-panel" aria-labelledby="routes-title">
        <div class="section-head"><h2 id="routes-title">코스</h2><span>주행 약 45초</span></div>
        <div class="route-picker" role="group" aria-label="달릴 코스">
          ${courses.map((course) => `
            <button class="route-card" type="button" data-action="course" data-course="${course.id}"
              aria-pressed="${selected.id === course.id}" ${unlocked(course) ? '' : 'disabled'}>
              <span class="route-art" data-variant="${course.id}" aria-hidden="true"><i></i><i></i><b></b></span>
              <span><strong>${course.title}</strong><small>${unlocked(course) ? course.summary : '주간 순회 완주 후 열려요'}</small>
                ${save.records[course.id] ? `<small>이전 코스 최고 ${fmt(save.records[course.id].time)}</small>` : ''}</span>
              <span class="route-time">${save.records[course.recordId] ? fmt(save.records[course.recordId].time) : course.rank}</span>
            </button>
          `).join('')}
        </div>
      </section>
      <section class="design-hub" aria-labelledby="design-hub-title">
        <div class="section-head"><h2 id="design-hub-title">나의 함정 디자인</h2><span class="wallet"><i aria-hidden="true"></i> ${save.bolts} 부품</span></div>
        <button class="design-launch" type="button" data-action="design" style="--ship-accent: ${ship.tint}">
          <canvas width="450" height="158" aria-hidden="true"></canvas>
          <span><small>장착 함정 · ${ship.name}</small><strong>설계실 열기 <b aria-hidden="true">→</b></strong></span>
        </button>
        <button class="utility hub-guide" type="button" data-action="guide">함정 도감 <span aria-hidden="true">↗</span></button>
      </section>
    </div>
  `
  paintShipPlan(app.querySelector('.design-launch canvas'), ship, { miniature: true })
  if (focusAction === 'course') app.querySelector(`[data-course="${selected.id}"]`).focus({ preventScroll: true })
  else if (focusAction === 'design') app.querySelector('[data-action="design"]').focus()
  else if (focusAction === 'start') {
    app.querySelector('[data-action="start"]').focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
  else heading()
}

function showDesign() {
  closeScreen()
  run = null
  app.dataset.screen = 'design'
  mountFleetDesigner(app, save, (complete) => {
    writeSave()
    if (!complete) playSound('install')
  }, writeSave, playSound)
  heading()
}

function showCrew() {
  closeScreen()
  run = null
  app.dataset.screen = 'crew'
  app.innerHTML = `
    <section class="crew" aria-labelledby="crew-title">
      <header class="crew-header">
        <div><p>${selected.title}</p><h1 id="crew-title" tabindex="-1">인턴 선택</h1></div>
        <button class="utility crew-back" type="button" data-action="hub"><span aria-hidden="true">‹</span> 메인으로</button>
      </header>
      <form class="crew-form">
        <div class="crew-stage">
          <div class="crew-platform" aria-hidden="true">
            <canvas class="crew-portrait" width="384" height="384"></canvas>
          </div>
          <div class="crew-profile" aria-live="polite" aria-atomic="true">
            <p class="crew-feature"></p>
            <h2></h2>
            <p class="crew-skill"></p>
            <p class="crew-strength"></p>
            <p class="crew-tradeoff"></p>
          </div>
        </div>
        <fieldset class="crew-lineup" aria-label="달릴 인턴">
          ${runners.map((runner) => `
            <label class="crew-option" style="--crew-color: ${runner.tint}">
              <input type="radio" name="runner" value="${runner.id}" aria-label="${runner.name}" ${runner.id === save.runner ? 'checked' : ''}>
              <canvas width="144" height="144" aria-hidden="true"></canvas>
              <strong>${runner.name}</strong>
            </label>
          `).join('')}
        </fieldset>
        <section class="crew-loadout" aria-label="함정 장착">
          <canvas width="300" height="108" aria-hidden="true"></canvas>
          <div class="loadout-control">
            <label for="loadout-ship">장착 함정</label>
            <select name="ship" id="loadout-ship" aria-describedby="loadout-power">
              ${readyShips(save.fleet).map((ship) => `<option value="${ship.id}" ${ship.id === save.equippedShip ? 'selected' : ''}>${ship.name}</option>`).join('')}
            </select>
          </div>
          <div class="loadout-power" id="loadout-power"><strong></strong><p></p><small>포션 ${chargeCapacity}개 → Shift로 탑승 · ${dashDuration}초 슈퍼 대시</small></div>
        </section>
        <button class="primary crew-start" type="submit"><span></span><span aria-hidden="true">→</span></button>
      </form>
    </section>
  `
  const form = app.querySelector('.crew-form')
  const stage = form.querySelector('.crew-stage')
  const art = form.querySelector('.crew-portrait')
  const feature = stage.querySelector('.crew-feature')
  const name = stage.querySelector('h2')
  const skill = stage.querySelector('.crew-skill')
  const strength = stage.querySelector('.crew-strength')
  const tradeoff = stage.querySelector('.crew-tradeoff')
  const launch = form.querySelector('.crew-start span')
  const loadout = form.querySelector('.crew-loadout')
  const showRunner = () => {
    const runner = findRunner(form.elements.runner.value)
    stage.style.setProperty('--crew-color', runner.tint)
    paintRunner(art, runner)
    feature.textContent = runner.feature
    name.textContent = runner.name
    skill.textContent = runner.skill
    strength.textContent = runner.strength
    tradeoff.textContent = runner.tradeoff
    launch.textContent = `${runner.name}으로 달리기`
  }
  for (const tile of form.querySelectorAll('.crew-option')) {
    paintRunner(tile.querySelector('canvas'), findRunner(tile.querySelector('input').value))
  }
  const showLoadout = () => {
    const ship = equippedShip(save.fleet, form.elements.ship.value)
    loadout.style.setProperty('--power-tint', ship.tint)
    loadout.querySelector('strong').textContent = ship.ultimate.name
    loadout.querySelector('p').textContent = ship.ultimate.description
    paintShipPlan(loadout.querySelector('canvas'), ship, { miniature: true })
  }
  form.elements.ship.addEventListener('change', showLoadout)
  form.addEventListener('change', (event) => {
    if (event.target.name === 'runner') showRunner()
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    save.runner = findRunner(form.elements.runner.value).id
    equipShip(save, form.elements.ship.value)
    writeSave()
    startRun()
  })
  showRunner()
  showLoadout()
  heading()
}

function updateUltimateHud() {
  const { ultimateHud, chargeMeter, chargeNumber, ultimateButton, ultimateButtonText } = session
  const power = activeUltimate(run)
  const boarding = isBoarding(run)
  const ready = !run.ride && run.charge === chargeCapacity
  const status = boarding ? 'boarding' : power ? 'active' : run.ride ? 'coasting' : ready ? 'ready' : 'charging'
  if (ultimateHud.dataset.state !== status) {
    ultimateHud.dataset.state = status
    ultimateButton.dataset.state = status
    ultimateButtonText.textContent = boarding ? '탑승 중' : power ? '대시 중' : run.ride ? '접안 중' : ready ? '탑승!' : '궁극기'
  }
  const label = boarding ? '앞구르기' : power ? `${(run.ride.endsAt - run.motionTime).toFixed(1)}초`
    : run.ride ? '접안 중' : ready ? '탑승 가능' : `${run.charge} / ${chargeCapacity}`
  const value = power ? Number((run.ride.endsAt - run.motionTime).toFixed(1)) : run.charge
  const max = power ? dashDuration : chargeCapacity
  if (chargeNumber.textContent !== label || chargeMeter.getAttribute('aria-valuemax') !== String(max)) {
    chargeNumber.textContent = label
    chargeMeter.setAttribute('aria-label', power ? '슈퍼 대시 남은 시간' : '궁극기 충전')
    chargeMeter.setAttribute('aria-valuetext', label)
    chargeMeter.setAttribute('aria-valuenow', String(value))
    chargeMeter.setAttribute('aria-valuemax', String(max))
    chargeMeter.style.setProperty('--charge', `${boarding ? 100 : value / max * 100}%`)
  }
  ultimateButton.disabled = !ready || run.recovery > 0
}

function updateHud() {
  const { elapsed, cargo, progress, zone, goal, pips, energy, energyNumber } = session
  const elapsedText = fmt(run.time)
  if (elapsed.textContent !== elapsedText) elapsed.textContent = elapsedText
  const picked = String(run.parts)
  if (cargo.textContent !== picked) cargo.textContent = picked
  progress.style.setProperty('--progress', `${Math.min(100, run.x / run.course.length * 100)}%`)
  const job = jobs[run.stage]
  if (zone.textContent !== job.label) {
    zone.textContent = job.label
    for (const [index, station] of session.stations.entries()) {
      station.dataset.state = index < run.stage || run.done ? 'done' : index === run.stage ? 'current' : 'next'
      if (index === run.stage && !run.done) station.setAttribute('aria-current', 'step')
      else station.removeAttribute('aria-current')
    }
  }
  if (goal.textContent !== job.goal) goal.textContent = job.goal
  app.dataset.job = job.id
  const stamina = Math.ceil(run.energy)
  if (energy.getAttribute('aria-valuenow') !== String(stamina)) {
    energy.setAttribute('aria-valuenow', String(stamina))
    energyNumber.textContent = `${stamina}%`
    energy.dataset.low = String(run.energy < 25)
    energy.style.setProperty('--stamina', `${stamina}%`)
  }
  const remaining = jumpsLeft(run)
  if (pips.dataset.remaining !== String(remaining)) pips.dataset.remaining = String(remaining)
  const sliding = isSliding(run) ? 'active' : run.slideDelay > 0 || run.recovery > 0 || run.ride ? 'wait' : run.slideBuffer > 0 ? 'queued' : 'ready'
  if (session.slideButton.dataset.state !== sliding) {
    session.slideButton.dataset.state = sliding
    session.slideButton.setAttribute('aria-disabled', String(sliding === 'wait' || sliding === 'active'))
  }
  updateUltimateHud()
  syncControls()
}

function syncControls() {
  const blocked = session.paused || run.gate !== null || Boolean(run.breakType)
  if (session.controls.inert !== blocked) session.controls.inert = blocked
}

function feedbackFor(event) {
  const messages = {
    shortcut: '지름길 가속', hit: '충돌 · 체력 −11', fall: '발판 복귀 · 체력 −15', fatigue: '체력 부족 · 감속',
    'charge-ready': '포션 충전 · 탑승 가능', board: '앞구르기 탑승', ultimate: run.ship.ultimate.name,
    'dash-hit': `돌파 ×${run.ride?.hits ?? 1} · 부품 +1`, 'dash-evade': `잠항 회피 ×${run.ride?.hits ?? 1} · 부품 +2`,
    'ultimate-guard': '호위 방패 · 충돌 방어',
  }
  if (event === 'handoff') messages.handoff = `✓ ${jobs[run.handedOff.at(-1)].delivery}`
  if (event === 'gate') showGate()
  if (event === 'break-stop') showBreak()
  if (event === 'recharged') messages.recharged = `체력 +${Math.ceil(run.breaksTaken.at(-1).gained)}`
  if (messages[event]) {
    session.cue.textContent = messages[event]
    session.cue.dataset.effect = event
    session.cueUntil = run.time + .82
  }
  track.burst(run, event)
  playSound(event)
}

function presentGate(mode, content) {
  jumpUp()
  const { gate } = session
  gate.dataset.mode = mode
  gate.innerHTML = content
  gate.hidden = false
  gate.scrollTop = 0
  syncControls()
  gate.querySelector('h2').focus({ preventScroll: true })
}

function gateHeader(content) {
  return `<header class="job-header">${content}<button class="utility job-exit" type="button" data-action="hub">나가기</button></header>`
}

function showGate() {
  const quiz = run.quizzes[run.gate]
  const label = quiz ? `${jobs[run.gate].label} 퀴즈` : '시운전 보고'
  const header = gateHeader(`<p>${label}</p>`)
  presentGate(quiz ? 'quiz' : 'work', quiz ? `
    <div class="job-card quiz-card">
      ${header}
      <h2 id="job-dialog" tabindex="-1">${quiz.prompt}</h2>
      <div class="quiz-options" role="group" aria-label="선택지">
        ${quiz.choices.map((choice, index) => `
          <button type="button" class="utility" data-action="answer" data-value="${choice.value}" aria-keyshortcuts="${index + 1}">
            <kbd aria-hidden="true">${index + 1}</kbd><span>${choice.text}</span>
          </button>`).join('')}
      </div>
    </div>` : `
    <div class="job-card">
      ${header}
      <h2 id="job-dialog" tabindex="-1">작업등 반응을 보고해요</h2>
      <div class="job-evidence"><span>기대 · 켜짐</span><strong>실제 · ${run.course.lampOn ? '켜짐' : '꺼짐'}</strong></div>
      <div class="job-options">
        <button type="button" class="utility" data-action="answer" data-value="normal">정상 보고</button>
        <button type="button" class="utility" data-action="answer" data-value="different">이상 보고</button>
      </div>
      <p class="gate-feedback" role="status"></p>
    </div>`)
}

function showQuizResult({ stage, quiz, choice, answer, correct }) {
  presentGate('quiz-result', `
    <div class="job-card quiz-result-card" data-correct="${correct}">
      ${gateHeader(`<p>${jobs[stage].label} 퀴즈</p>`)}
      <div class="quiz-verdict">
        <span class="quiz-result-icon" aria-hidden="true">${correct ? '✓' : '×'}</span>
        <h2 id="job-dialog" tabindex="-1">${correct ? '정답이에요!' : '오답이에요'}</h2>
        ${correct ? `<span class="wallet quiz-reward"><i aria-hidden="true"></i> 부품 +${quizBonus}</span>` : ''}
      </div>
      <dl class="quiz-answers">
        ${correct ? '' : `<div class="quiz-answer" data-answer="chosen"><dt>내 선택</dt><dd>${choice.text}</dd></div>`}
        <div class="quiz-answer" data-answer="correct"><dt>정답</dt><dd>${answer.text}</dd></div>
      </dl>
      <p class="quiz-lesson">${quiz.lesson}</p>
      <button class="primary quiz-continue" type="button" data-action="continue-quiz" aria-keyshortcuts="Enter">
        <span>이어가기</span><kbd aria-hidden="true">Enter</kbd>
      </button>
    </div>`)
}

function showBreak() {
  const type = run.breakType
  if (!type || session.gate.dataset.mode === type && !session.gate.hidden) return
  const option = breaks[type]
  const gain = Math.ceil(Math.min(option.restore, 100 - run.energy))
  presentGate(type, `
    <div class="job-card break-card">
      ${gateHeader(`<span class="break-mark" aria-hidden="true">${type === 'lunch' ? '🍙' : '☕'}</span>`)}
      <h2 id="job-dialog" tabindex="-1">${option.title}</h2>
      <div class="job-evidence"><span>현재 체력</span><strong>${Math.ceil(run.energy)}%</strong></div>
      <div class="job-options">
        <button type="button" class="utility" data-action="rest" data-value="take">${option.action}<small>체력 +${gain} · 기록 +${option.cost}초</small></button>
        <button type="button" class="utility" data-action="rest" data-value="skip">바로 달리기<small>기록 유지</small></button>
      </div>
    </div>`)
}

function dismissGate() {
  if (run.breakType) showBreak()
  else session.gate.hidden = true
  updateHud()
  if (!run.breakType && !run.done) session.jumpButton.focus({ preventScroll: true })
}

function dismissBreak(value) {
  if (session && chooseBreak(run, value === 'take')) dismissGate()
}

function respond(value) {
  if (!session || run.gate === null) return
  if (!answerGate(run, value)) {
    const feedback = session.gate.querySelector('.gate-feedback')
    if (feedback) feedback.textContent = '기대 동작과 실제 반응을 다시 비교해요 · 1.2초 추가'
    updateHud()
    return
  }
  const result = currentQuizResult(run)
  if (result) {
    showQuizResult(result)
    updateHud()
  } else dismissGate()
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
  const runner = findRunner(save.runner)
  const ship = equippedShip(save.fleet, save.equippedShip)
  const quizzes = drawQuizzes(previousQuizzes)
  previousQuizzes = quizzes
  run = newRun(selected, runner, quizzes, ship)
  const prior = save.records[selected.recordId]
  app.innerHTML = `
    <section class="race" aria-label="${selected.title} 타임어택">
      <div class="race-top">
        <div class="race-identity">
          <canvas class="race-portrait" width="88" height="88" style="--crew-color: ${runner.tint}" aria-hidden="true"></canvas>
          <div><p class="race-runner">${runner.name}</p><p class="race-zone" data-zone>${jobs[0].label}</p></div>
        </div>
        <div class="race-values">
          <span class="race-clock" data-time>00:00.00</span>
          <span class="race-cargo" aria-label="수집한 부품"><i aria-hidden="true"></i><span data-cargo>0</span></span>
          <button type="button" class="utility pause" data-action="pause" aria-label="일시정지">Ⅱ</button>
        </div>
      </div>
      <div class="race-brief"><h1 tabindex="-1" data-goal>${jobs[0].goal}</h1></div>
      <div class="energy-row">
        <span>체력</span><div class="energy-meter" data-energy role="meter" aria-label="체력" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"></div><strong data-energy-number>100%</strong>
      </div>
      <div class="ultimate-hud" style="--power-tint: ${ship.tint}">
        <div class="ultimate-label"><span>${ship.name}</span><strong>${ship.ultimate.name}</strong></div>
        <div class="charge-meter" role="meter" aria-label="궁극기 충전" aria-valuemin="0" aria-valuemax="${chargeCapacity}" aria-valuenow="0"></div>
        <strong class="charge-number">0 / ${chargeCapacity}</strong>
      </div>
      <ol class="dispatch-track" aria-label="인계 진행">
        ${jobs.map((job, index) => `<li data-index="${index}" data-state="${index === 0 ? 'current' : 'next'}"${index === 0 ? ' aria-current="step"' : ''}><i aria-hidden="true"></i>${job.label}</li>`).join('')}
      </ol>
      <div class="race-progress" data-progress aria-hidden="true"></div>
      <div class="track-frame">
        <canvas class="track" aria-label="함정사업부 코스. 포션을 모아 Shift나 궁극기 버튼으로 함정에 탑승하세요."></canvas>
        <div class="race-ready">준비</div>
        <div class="race-cue" role="status"></div>
        <div class="ghost-label">${prior ? `최고 기록 ${fmt(prior.time)}` : `목표 기록 ${fmt(selected.target)}`}</div>
        <div class="gate-layer" role="dialog" aria-modal="true" aria-labelledby="job-dialog" hidden></div>
        <div class="pause-layer" role="dialog" aria-modal="true" aria-labelledby="pause-dialog" hidden>
          <h2 id="pause-dialog">일시정지</h2>
          <button type="button" class="primary" data-action="resume">이어 달리기</button>
          <button type="button" class="utility" data-action="restart">다시 달리기</button>
          <button type="button" class="utility" data-action="hub">메인으로 돌아가기</button>
        </div>
      </div>
      <div class="race-controls" aria-label="달리기 조작">
        <button class="jump" type="button" aria-label="점프. 스페이스 키로도 점프할 수 있습니다.">
          <span aria-hidden="true">↑</span> 점프
          <span class="jump-pips" data-remaining="2" aria-hidden="true"><i></i><i></i></span>
        </button>
        <button class="slide" type="button" aria-label="슬라이드. 아래쪽 방향키로도 슬라이드할 수 있습니다.">
          <span aria-hidden="true">↓</span> 슬라이드
        </button>
        <button class="ultimate-button" type="button" data-action="ultimate" aria-keyshortcuts="Shift" disabled>
          <span class="ultimate-glyph" aria-hidden="true"></span><span class="ultimate-button-text">궁극기</span><kbd>Shift</kbd>
        </button>
      </div>
    </section>
  `
  const canvas = app.querySelector('.track')
  const jumpButton = app.querySelector('.jump')
  const slideButton = app.querySelector('.slide')
  paintRunner(app.querySelector('.race-portrait'), runner, true)
  track = mountTrack(canvas, reduce, prior)
  session = {
    elapsed: app.querySelector('[data-time]'), cargo: app.querySelector('[data-cargo]'),
    progress: app.querySelector('[data-progress]'), zone: app.querySelector('[data-zone]'), goal: app.querySelector('[data-goal]'),
    energy: app.querySelector('[data-energy]'), energyNumber: app.querySelector('[data-energy-number]'),
    stations: [...app.querySelectorAll('.dispatch-track li')], controls: app.querySelector('.race-controls'), slideButton,
    pips: app.querySelector('.jump-pips'), ready: app.querySelector('.race-ready'), cue: app.querySelector('.race-cue'),
    ultimateHud: app.querySelector('.ultimate-hud'), chargeMeter: app.querySelector('.charge-meter'),
    chargeNumber: app.querySelector('.charge-number'), ultimateButton: app.querySelector('.ultimate-button'),
    ultimateButtonText: app.querySelector('.ultimate-button-text'),
    layer: app.querySelector('.pause-layer'), gate: app.querySelector('.gate-layer'), jumpButton, previous: performance.now(), countdown: reduce ? .38 : .8,
    budget: 0, cueUntil: 0, paused: false,
  }
  for (const target of [canvas, jumpButton]) {
    target.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || session?.paused) return
      target.setPointerCapture(event.pointerId)
      jumpDown()
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) target.addEventListener(type, jumpUp)
  }
  jumpButton.addEventListener('click', (event) => {
    if (event.detail === 0) {
      jumpDown()
      jumpUp()
    }
  })
  slideButton.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.button === 0) slideDown()
  })
  slideButton.addEventListener('click', (event) => {
    if (event.detail === 0) slideDown()
  })
  track.draw(run)
  updateHud()
  heading()
  frame = requestAnimationFrame(drawLoop)
}

function canMove() {
  return session && !session.paused && session.countdown <= 0 && run.gate === null && !run.breakType && !run.done
}

function jumpDown() {
  if (!canMove()) return
  queueJump(run)
  session.jumpButton.dataset.down = 'true'
}

function slideDown() {
  if (canMove()) queueSlide(run)
}

function ultimateDown() {
  if (canMove() && useUltimate(run)) updateHud()
}

function jumpUp() {
  if (!session || !run) return
  releaseJump(run)
  delete session.jumpButton.dataset.down
}

function pause(paused) {
  if (!session || run.done || run.gate !== null || run.breakType) return
  session.paused = paused
  session.layer.hidden = !paused
  jumpUp()
  syncControls()
  if (paused) session.layer.querySelector('[data-action="resume"]').focus()
  else session.jumpButton.focus({ preventScroll: true })
}

function confirmLeave(restart) {
  if (!session || run.done || session.leave?.open) return
  if (!session.paused) pause(true)
  const parts = run.parts
  const dialog = document.createElement('dialog')
  dialog.className = 'leave-dialog'
  dialog.setAttribute('aria-labelledby', 'leave-title')
  dialog.setAttribute('aria-describedby', 'leave-note')
  dialog.innerHTML = `
    <h2 id="leave-title">${restart ? '다시 달릴까요?' : '달리기를 마칠까요?'}</h2>
    <div class="leave-parts"><span>이번 달리기에서 획득</span><strong class="wallet"><i aria-hidden="true"></i> +${parts} 부품</strong></div>
    <p id="leave-note">모은 부품을 보관함에 넣어요. 코스 기록과 완주 보상은 완주할 때 반영돼요.</p>
    <p class="leave-error" role="alert" hidden>저장소에 접근할 수 없어요. 다시 시도하거나 달리기를 이어가세요.</p>
    <div class="leave-actions">
      <button class="utility" type="button" data-leave="continue" autofocus>계속 달리기</button>
      <button class="primary" type="button" data-leave="save">${restart ? '저장하고 다시 달리기' : '저장하고 나가기'}</button>
    </div>`
  session.leave = dialog
  app.append(dialog)
  dialog.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-leave]')?.dataset.leave
    if (choice === 'continue') dialog.close()
    if (choice !== 'save' || !dialog.open) return
    const previous = save.bolts
    save.bolts += parts
    if (parts && !writeSave()) {
      save.bolts = previous
      dialog.querySelector('.leave-error').hidden = false
      return
    }
    dialog.close()
    if (restart) startRun()
    else showHub('start', parts)
  })
  dialog.addEventListener('close', () => {
    dialog.remove()
    if (session?.leave !== dialog) return
    session.leave = null
    if (session.paused) pause(false)
    else session.gate.querySelector('h2')?.focus({ preventScroll: true })
  }, { once: true })
  dialog.showModal()
}

function quizReview(result) {
  if (!result) return ''
  const { quiz, choice, answer, correct } = result
  return `<details class="quiz-review" data-correct="${correct}">
    <summary>${correct ? '정답' : '오답'} · ${quiz.topic}</summary>
    <p>${quiz.prompt}</p>
    ${correct ? '' : `<p>내 선택 · ${choice.text}</p>`}
    <p><strong>정답</strong> · ${answer.text}</p>
    <p>${quiz.lesson}</p>
  </details>`
}

function showFinish() {
  const { course, runner, ship, ultimateUses, dashHits } = run
  const old = save.records[course.recordId]
  const best = !old || run.time < old.time
  const first = !hasFinished(course)
  const reachedNext = first && course.id === 'yard'
  const targetBonus = run.time <= course.target && (!old || old.time > course.target) ? 8 : 0
  const received = run.parts + (first ? 8 : 0) + targetBonus
  if (best) save.records[course.recordId] = { time: run.time, ghost: run.ghost, runner: runner.id }
  save.bolts += received
  writeSave()
  const clear = {
    time: run.time, hits: run.collisions, falls: run.falls, shortcuts: run.shortcuts.size, work: run.handedOff, quizzes: run.quizAnswers,
    energy: Math.ceil(run.energy), recharge: run.breaksTaken.reduce((total, item) => total + item.cost, 0),
  }
  const deliveries = [
    '선주 요구서 검토',
    '작업도 인계',
    '설비 블록 조립대 도착',
    course.lampOn ? '점등 확인 · 정상 보고' : '꺼짐 확인 · 이상 보고',
  ]
  const correct = clear.quizzes.filter((result) => result.correct).length
  closeScreen()
  run = null
  app.dataset.screen = 'finish'
  app.innerHTML = `
    <section class="finish-card">
      <div class="finish-photo"><div class="finish-copy"><p>${course.title} · ${runner.name}</p><h1 tabindex="-1">완주!</h1></div></div>
      <div class="finish-body">
        <div class="finish-time"><strong>${fmt(clear.time)}</strong><span>${best ? '최고 기록' : `최고 ${fmt(old.time)}`}</span></div>
        <dl class="run-stats">
          <div><dt>획득 부품</dt><dd>+${received}</dd></div>
          <div><dt>지름길</dt><dd>${clear.shortcuts}곳</dd></div>
          <div><dt>충돌 · 복귀</dt><dd>${clear.hits + clear.falls}회</dd></div>
          <div><dt>남은 체력</dt><dd>${clear.energy}%</dd></div>
        </dl>
        <p class="record-note quiz-score">퀴즈 ${correct} / ${clear.quizzes.length} 정답${correct ? ` · 부품 +${quizBonus * correct}` : ''}</p>
        <p class="record-note">${ship.name} · 탑승 ${ultimateUses}회${dashHits ? ` · 장애물 ${dashHits}개 돌파` : ''}</p>
        ${clear.recharge ? `<p class="record-note">점심·휴식 ${clear.recharge.toFixed(1)}초가 기록에 포함됐어요</p>` : ''}
        ${targetBonus ? '<p class="unlock">목표 기록 달성 · 보너스 부품 8개</p>' : ''}
        ${reachedNext ? '<p class="unlock">저녁 시운전이 열렸어요</p>' : ''}
        <div class="finish-actions">
          <button class="primary" type="button" data-action="restart">다시 달리기 <span aria-hidden="true">↻</span></button>
          <button class="utility" type="button" data-action="design">함정 디자인</button>
          <button class="utility" type="button" data-action="crew">인턴 바꾸기</button>
          <button class="utility" type="button" data-action="hub">메인으로</button>
          ${reachedNext ? '<button class="utility" type="button" data-action="next-course">저녁 시운전 →</button>' : ''}
        </div>
        <details class="record-card" open>
          <summary>신입의 인계 기록</summary>
          <ol class="work-log" aria-label="신입의 인계 기록">
            ${clear.work.map((index) => `
              <li><strong>${jobs[index].label} · ${deliveries[index]}</strong><p>${jobs[index].lesson}</p>
                ${quizReview(clear.quizzes.find((result) => result.stage === index))}
              </li>`).join('')}
          </ol>
        </details>
      </div>
    </section>
  `
  heading()
}

app.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]')
  if (!button || button.disabled) return
  const { action, course, value } = button.dataset
  if (action === 'start' || action === 'crew') showCrew()
  else if (action === 'restart') session ? confirmLeave(true) : startRun()
  else if (action === 'design') showDesign()
  else if (action === 'guide') showShipGuide(app, button.dataset.guideShip ?? save.equippedShip)
  else if (action === 'course') {
    selected = courses.find((candidate) => candidate.id === course && unlocked(candidate)) ?? selected
    showHub('course')
  } else if (action === 'ultimate') ultimateDown()
  else if (action === 'answer') respond(value)
  else if (action === 'continue-quiz') {
    if (session && continueQuiz(run)) dismissGate()
  } else if (action === 'rest') dismissBreak(value)
  else if (action === 'pause') pause(true)
  else if (action === 'resume') pause(false)
  else if (action === 'hub') {
    if (session) confirmLeave(false)
    else showHub(app.dataset.screen === 'crew' ? 'start' : app.dataset.screen === 'design' ? 'design' : '')
  }
  else if (action === 'next-course') {
    selected = courses[1]
    showCrew()
  }
})

function gateKeys(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'Escape') {
    event.preventDefault()
    confirmLeave(false)
  } else if (session.gate.dataset.mode === 'quiz' && /^[1-3]$/.test(event.key)) {
    event.preventDefault()
    if (!event.repeat) session.gate.querySelectorAll('[data-action="answer"]')[Number(event.key) - 1]?.click()
  } else if (session.gate.dataset.mode === 'quiz-result' && event.key === 'Enter' && !event.target.closest('button')) {
    event.preventDefault()
    if (!event.repeat) session.gate.querySelector('[data-action="continue-quiz"]').click()
  } else if (event.key === 'Tab') {
    const buttons = [...session.gate.querySelectorAll('button:enabled')]
    const index = buttons.indexOf(document.activeElement)
    const atEdge = event.shiftKey ? index <= 0 : index === buttons.length - 1
    if (index === -1 || atEdge) {
      event.preventDefault()
      const first = index === -1 ? buttons.find((button) => button.dataset.action !== 'hub') : buttons[0]
      const next = event.shiftKey ? buttons.at(-1) : first
      next?.focus()
    }
  }
}

document.addEventListener('keydown', (event) => {
  if (app.querySelector('dialog[open]')) return
  if (app.dataset.screen === 'design' && event.key === 'Escape') {
    event.preventDefault()
    showHub('design')
  }
  if (app.dataset.screen === 'crew' && event.key === 'Escape') {
    event.preventDefault()
    showHub('start')
  }
  if (!session) return
  if (run.gate !== null || run.breakType) {
    gateKeys(event)
    return
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    pause(!session.paused)
  } else if (event.key === 'Shift' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
    ultimateDown()
  } else if (!session.paused && event.key === 'ArrowDown') {
    event.preventDefault()
    if (!event.repeat) slideDown()
  } else if (!session.paused && (event.code === 'Space' || event.key === 'ArrowUp')
    && (!event.target.closest('button') || event.target === session.jumpButton)) {
    event.preventDefault()
    if (!event.repeat) jumpDown()
  }
})
document.addEventListener('keyup', (event) => {
  if (event.code === 'Space' || event.key === 'ArrowUp') jumpUp()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && session && !session.leave?.open) pause(true)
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
homeButton.addEventListener('click', () => session ? confirmLeave(false) : showHub())

showHub()
