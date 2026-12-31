import { designSummary, reportIssues, trialFor } from './review.js'
import { instrumentMarkup } from './trial-instruments.js'
import { incidentFor } from './missions.js'
import { onAction, placeByDrag, pulse, refresh } from '../ui.js'

const statusNames = { departure: '출항 중', underway: '잠항 중', return: '부상·복귀 중', docked: '접안 완료' }
const judgments = [['normal', '정상'], ['abnormal', '이상']]

export function mountTrial({ root, run, finish }) {
  const scenario = trialFor(run)
  const report = { judgment: null, clues: [null, null] }
  const cluesSeen = [false, false]
  const states = ['idle', 'idle']
  const failed = new Set()
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const inspections = [null, null]
  let issues = []
  let location = 'hall'
  let phase = 'departure'
  let accepted = false
  let timer
  // 돌발 상황: 두 구획 관찰을 마치고 복도로 나오면 발생한다.
  const incident = incidentFor(run.theme, run.voyage)
  const shift = run.voyage % incident.choices.length
  const choiceOrder = incident.choices.map((_, i) => (i + shift) % incident.choices.length)
  let incidentAnswer = null
  let incidentSeen = false

  root.innerHTML = `
    <section class="bench trial-bench">
      <div class="bench-heading"><h3>잠항 중 구획 순회</h3><span class="context-label">조타수 잠항</span></div>
      <div class="voyage-strip">
        <div class="voyage-port"><i aria-hidden="true"></i><span>출항</span></div>
        <div class="voyage-track" data-phase="departure"><span class="voyage-ship" aria-hidden="true"></span></div>
        <div class="voyage-port"><i aria-hidden="true"></i><span>부상·복귀</span></div>
        <strong data-voyage role="status"></strong>
      </div>
      <div class="trial-location"></div>
      <div class="observation-log"></div>
      <div class="feedback" data-feedback role="status"></div>
    </section>`
  const voyageStatus = root.querySelector('[data-voyage]')
  const voyageTrack = root.querySelector('.voyage-track')
  const scene = root.querySelector('.trial-location')
  const log = root.querySelector('.observation-log')
  const feedback = root.querySelector('[data-feedback]')

  function paintVoyage() {
    voyageTrack.dataset.phase = phase
    voyageStatus.textContent = statusNames[phase]
  }

  function incidentMarkup() {
    if (incidentAnswer === null) {
      return `<div class="incident" role="alertdialog" aria-labelledby="incident-title">
        <p class="incident-flag"><i aria-hidden="true"></i>돌발 상황 · 훈련</p>
        <h4 id="incident-title">${incident.title}</h4>
        <p>${incident.text}</p>
        <div class="incident-choices" role="group" aria-label="대응 고르기">
          ${choiceOrder.map((i) => `<button type="button" class="choice-button" data-action="incident" data-index="${i}" data-key="incident-${i}">${incident.choices[i].label}</button>`).join('')}
        </div>
      </div>`
    }
    const chosen = incident.choices[incidentAnswer]
    return `<div class="incident" data-ok="${chosen.ok}">
      <p class="incident-flag"><i aria-hidden="true"></i>${chosen.ok ? '침착한 대응 ✓' : '대응 검토 필요'}</p>
      <h4>${incident.title}</h4>
      <p class="incident-why">${chosen.why}</p>
      ${chosen.ok ? '' : `<p class="incident-right">바른 대응: <strong>${incident.choices.find(({ ok }) => ok).label}</strong></p>`}
      <div class="bench-actions"><button type="button" class="button primary" data-action="incident-done" data-key="incident-done">순회 계속</button></div>
    </div>`
  }

  function hallway() {
    if (states.every((state) => state === 'logged') && !incidentSeen) return incidentMarkup()
    return `<div class="passage">
      <p class="passage-location">압력선체 안 통로</p>
      <div class="door-row" role="group" aria-label="이동할 선실">
        ${[...scenario.rooms, '사수 대기실'].map((room, index) => `
          <button type="button" class="door" data-action="enter" data-value="${index}" data-key="door-${index}">
            <span class="door-window" aria-hidden="true"></span><strong>${room}</strong>
            <span>${index === 2 ? '보고' : states[index] === 'logged' ? '✓ 관찰함' : '문 열기'}</span>
          </button>`).join('')}
      </div>
    </div>`
  }

  function canInspect(index) {
    return states[index] === 'idle' && (index === 0 || run.theme === 'pipe' || states[0] !== 'idle')
  }

  function roomMarkup(index) {
    const isFan = run.theme === 'noise'
    const meter = isFan && index === 1
    const allowed = canInspect(index)
    const state = states[index]
    const measurement = isFan ? (index === 0 ? '팬 가동 중' : scenario.facts.join(' · ')) : scenario.facts[index]
    const cue = state === 'logged' ? `✓ ${measurement}` : state === 'running' ? '관찰 중'
      : !allowed ? `${scenario.rooms[0]} 작동 대기` : meter ? '계측기 → 침상 옆' : ''
    return `<div class="room">
      <div class="room-head"><h4>${scenario.rooms[index]} ${index === 1 ? `<small>${run.assembly.orientation}</small>` : ''}</h4><button type="button" class="choice-button" data-action="hall" data-key="hall">← 복도</button></div>
      <div class="room-scene" data-inspection="${state}">
        <button type="button" class="fixture-trigger" data-action="probe" data-value="${index}" data-key="probe"
          ${meter && allowed ? 'data-drag-meter' : ''} aria-disabled="${!allowed}">
          ${instrumentMarkup(run, scenario, index, states)}<strong>${scenario.probes[index]}</strong>
        </button>
        <div class="instrument-feedback">
          ${meter ? `<button type="button" class="meter-station" data-drop-meter data-action="sample" data-key="meter-station" aria-disabled="${!allowed}">
            <span class="bunk" aria-hidden="true"><i></i></span><strong>침상 옆</strong></button>` : ''}
          <strong class="room-observed" role="status">${cue}</strong>
        </div>
      </div>
    </div>`
  }

  function reportGroup(title, id, values, chosen) {
    const invalid = issues.includes(id)
    return `<fieldset class="report-group" data-review-field="${id}" data-mismatch="${invalid}" ${id.startsWith('clue-') ? `data-drop-clue="${id.at(-1)}"` : ''}><legend>${title}${invalid ? ' · 확인 필요' : ''}</legend><div class="compact-options">
      ${values.map(([value, label], index) => `<button type="button" class="choice-button" data-action="${id}" data-index="${index}" data-key="${id}-${index}"
        aria-pressed="${value === chosen}">${label}</button>`).join('')}
    </div></fieldset>`
  }

  function reportRoom() {
    const ready = cluesSeen.every(Boolean)
    return `<div class="room report-room">
      <div class="room-head"><h4>사수 대기실</h4><button type="button" class="choice-button" data-action="hall" data-key="hall">← 복도</button></div>
      ${ready ? `<div class="report-intro">설계 <strong>${designSummary(run)}</strong></div>
        ${reportGroup('현장 판정', 'judgment', judgments, report.judgment)}
        ${scenario.labels.map((label, index) => reportGroup(label, `clue-${index}`, scenario.options[index].map((option) => [option, option]), report.clues[index])).join('')}
        <div class="bench-actions">
          <button type="button" class="button primary" data-action="submit" data-key="submit"
            ${report.judgment && report.clues.every(Boolean) ? '' : 'disabled'}>사수에게 보고</button>
        </div>` : `<div class="report-intro">관찰 ${cluesSeen.filter(Boolean).length} / 2</div>`}
    </div>`
  }

  function paint() {
    if (accepted) {
      refresh(scene, `<div class="mentor-reply">
        <div class="mentor-symbol" aria-hidden="true">사</div>
        <strong>사수 · 보고 접수 ✓</strong>
      </div>`)
    } else {
      refresh(scene, location === 'hall' ? hallway() : location === 2 ? reportRoom() : roomMarkup(location))
    }
    refresh(log, `
      <div class="observations"><strong>관찰 노트</strong><span>${cluesSeen.filter(Boolean).length} / 2</span></div>
      <dl class="clue-log">${scenario.labels.map((label, index) => `
        <div data-seen="${cluesSeen[index]}"><dt>${label}</dt><dd>${cluesSeen[index] ?
          `<button type="button" class="clue-chip" data-action="use-clue" data-index="${index}" data-drag-clue="${index}" data-key="seen-${index}"
          aria-label="${scenario.facts[index]} 단서" ${accepted ? 'disabled' : ''}>${scenario.facts[index]}</button>` : '미관찰'}</dd></div>
      `).join('')}</dl>`)
  }

  function submitReport() {
    issues = reportIssues(scenario, report)
    if (issues.length) {
      failed.add(JSON.stringify(report))
      paint()
      pulse(feedback, '표시된 칸을 확인하세요')
      return
    }
    accepted = true
    phase = 'return'
    feedback.replaceChildren()
    paintVoyage()
    paint()
    clearTimeout(timer)
    timer = setTimeout(() => {
      phase = 'docked'
      paintVoyage()
      finish({ ...report, clues: [...report.clues], facts: [...scenario.facts], anomaly: scenario.anomaly }, failed.size, {
        title: '시운전 기록 완료',
      })
    }, reduce ? 170 : 1150)
  }

  function inspect(index) {
    if (!canInspect(index)) return
    states[index] = 'running'
    feedback.replaceChildren()
    paint()
    inspections[index] = setTimeout(() => {
      states[index] = 'logged'
      if (run.theme !== 'noise') cluesSeen[index] = true
      else if (index === 1) cluesSeen.fill(true)
      paint()
    }, reduce ? 85 : run.theme === 'noise' && index === 1 ? 720 : 460)
  }

  function setClue(index, value) {
    report.clues[index] = value
    issues = issues.filter((id) => id !== `clue-${index}`)
  }

  const stopActions = onAction(root, ({ action, value, index }) => {
    if (accepted) return
    if (action === 'submit') {
      submitReport()
      return
    }
    if (action === 'incident' && incidentAnswer === null) {
      incidentAnswer = Number(index)
      run.incident = { id: incident.id, title: incident.title, ok: incident.choices[incidentAnswer].ok }
    }
    if (action === 'incident-done') incidentSeen = true
    if (action === 'enter') location = Number(value)
    if (action === 'hall') location = 'hall'
    if (action === 'probe' || action === 'sample') {
      inspect(action === 'sample' ? 1 : Number(value))
      return
    }
    if (action === 'judgment') {
      report.judgment = judgments[Number(index)][0]
      issues = issues.filter((id) => id !== 'judgment')
    }
    if (action === 'use-clue' && location === 2) setClue(Number(index), scenario.facts[Number(index)])
    if (action.startsWith('clue-')) {
      const group = Number(action.at(-1))
      setClue(group, scenario.options[group][Number(index)])
    }
    feedback.replaceChildren()
    paint()
    if (action === 'enter') scene.querySelector('button[data-action="probe"], button[data-action="hall"]')?.focus({ preventScroll: true })
    if (action === 'hall' || action === 'incident-done') scene.querySelector('button[data-action="enter"], button[data-action="incident"]')?.focus({ preventScroll: true })
    if (action === 'incident') scene.querySelector('button[data-action="incident-done"]')?.focus({ preventScroll: true })
  })

  const stopDrag = placeByDrag(root, {
    items: '[data-drag-clue], [data-drag-meter]',
    targets: '[data-drop-clue], [data-drop-meter]',
    place(source, target) {
      if (location === 1 && !accepted && Object.hasOwn(source, 'dragMeter') && Object.hasOwn(target, 'dropMeter')) {
        inspect(1)
        return
      }
      if (location !== 2 || accepted) return
      if (source.dragClue !== target.dropClue) {
        pulse(feedback, '단서 위치 불일치')
        return
      }
      const index = Number(source.dragClue)
      setClue(index, scenario.facts[index])
      feedback.replaceChildren()
      paint()
    },
  })
  paintVoyage()
  paint()
  timer = setTimeout(() => {
    phase = 'underway'
    paintVoyage()
  }, 1450)
  return () => {
    clearTimeout(timer)
    inspections.forEach(clearTimeout)
    stopActions()
    stopDrag()
  }
}
