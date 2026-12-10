import { designSummary, reportMatches, trialFor } from './review.js'
import { onAction, placeByDrag, pulse, refresh } from './ui.js'

const statusNames = { departure: '출항 중', underway: '자동 운항 중', return: '복귀 중', docked: '접안 완료' }
const judgments = [['normal', '정상'], ['abnormal', '이상']]

export function mountTrial({ root, run, finish }) {
  const scenario = trialFor(run)
  const report = { judgment: null, clues: [null, null] }
  const cluesSeen = [false, false]
  const failed = new Set()
  let location = 'hall'
  let phase = 'departure'
  let operating = false
  let accepted = false
  let timer

  root.innerHTML = `
    <section class="bench trial-bench">
      <div class="bench-heading"><h3>선실 순회</h3><span class="context-label">조타수 운항</span></div>
      <div class="voyage-strip" data-voyage></div>
      <div class="trial-location"></div>
      <div class="observation-log"></div>
      <div class="feedback" data-feedback role="status"></div>
    </section>`
  const voyageStrip = root.querySelector('[data-voyage]')
  const scene = root.querySelector('.trial-location')
  const log = root.querySelector('.observation-log')
  const feedback = root.querySelector('[data-feedback]')

  function paintVoyage() {
    voyageStrip.innerHTML = `
      <div class="voyage-port"><i aria-hidden="true"></i><span>출항</span></div>
      <div class="voyage-track" data-phase="${phase}"><span class="voyage-ship" aria-hidden="true"></span></div>
      <div class="voyage-port"><i aria-hidden="true"></i><span>복귀</span></div>
      <strong role="status">${statusNames[phase]}</strong>`
  }

  function hallway() {
    return `<div class="passage">
      <p class="passage-location">주 통로</p>
      <div class="door-row" role="group" aria-label="이동할 선실">
        ${[...scenario.rooms, '사수 대기실'].map((room, index) => `
          <button type="button" class="door" data-action="enter" data-value="${index}" data-key="door-${index}">
            <span class="door-window" aria-hidden="true"></span><strong>${room}</strong>
            <span>${index === 2 ? '보고' : cluesSeen[index] ? '✓ 관찰함' : '문 열기'}</span>
          </button>`).join('')}
      </div>
    </div>`
  }

  function visual(index) {
    if (run.theme === 'pipe') return index === 0
      ? `<span class="fixture faucet" data-active="${cluesSeen[0]}" aria-hidden="true"><i></i><i></i><b></b></span>`
      : `<span class="fixture access-hatch" data-active="${cluesSeen[1]}" data-obstructed="${scenario.anomaly}" aria-hidden="true"><i></i><b></b></span>`
    if (run.theme === 'noise') return index === 0
      ? `<span class="fixture room-fan" data-running="${operating}" aria-hidden="true"><span class="fan-icon"><i></i><i></i><i></i></span></span>`
      : `<span class="fixture reading-screen">${cluesSeen[1] ? `<strong>${scenario.readings[0]} / ${scenario.readings[1]}</strong><span>소음 / 진동 · 가상 칸수</span>` : '<strong>— / —</strong><span>판독 대기</span>'}</span>`
    if (index === 0) return `<span class="fixture electric-input" data-active="${cluesSeen[0]}" aria-hidden="true">
      <span></span><strong>${run.device === 'lamp' ? '왼쪽 스위치' : '출입문'}</strong></span>`
    return `<span class="fixture device-display" data-active="${cluesSeen[index]}" data-right="${scenario.anomaly}" aria-hidden="true">
      ${run.device === 'lamp' ? '<i></i><i></i>' : '<span>열림</span><span>닫힘</span>'}</span>`
  }

  function roomMarkup(index) {
    const isFan = run.theme === 'noise'
    const secondReady = index !== 1 || run.theme === 'pipe' || operating
    const observed = isFan && index === 0 ? operating : cluesSeen[index]
    const measurement = isFan ? (index === 0 ? '팬 가동 중' : scenario.facts.join(' · ')) : scenario.facts[index]
    return `<div class="room">
      <div class="room-head"><h4>${scenario.rooms[index]}</h4><button type="button" class="choice-button" data-action="hall" data-key="hall">← 복도</button></div>
      <div class="room-scene">
        <button type="button" class="fixture-trigger" data-action="probe" data-value="${index}" data-key="probe"
          ${!secondReady || observed ? 'disabled' : ''}>
          ${visual(index)}<strong>${scenario.probes[index]}</strong>
        </button>
        ${!secondReady ? `<small>${scenario.rooms[0]} 입력 대기</small>` : ''}
        ${observed ? `<strong class="room-observed" role="status">✓ ${measurement}</strong>` : ''}
      </div>
    </div>`
  }

  function reportGroup(title, id, values, chosen) {
    return `<fieldset class="report-group" ${id.startsWith('clue-') ? `data-drop-clue="${id.at(-1)}"` : ''}><legend>${title}</legend><div class="compact-options">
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
    if (!reportMatches(scenario, report)) {
      failed.add(JSON.stringify(report))
      pulse(feedback, '관찰 또는 판정 불일치')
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
    }, 1250)
  }

  onAction(root, ({ action, value, index }) => {
    if (accepted) return
    if (action === 'submit') {
      submitReport()
      return
    }
    if (action === 'enter') location = Number(value)
    if (action === 'hall') location = 'hall'
    if (action === 'probe') {
      const probe = Number(value)
      if (probe === 0 && run.theme !== 'pipe') operating = true
      if (run.theme === 'noise') {
        if (probe === 1) cluesSeen.fill(true)
      } else cluesSeen[probe] = true
    }
    if (action === 'judgment') report.judgment = judgments[Number(index)][0]
    if (action === 'use-clue' && location === 2) report.clues[Number(index)] = scenario.facts[Number(index)]
    if (action.startsWith('clue-')) {
      const group = Number(action.at(-1))
      report.clues[group] = scenario.options[group][Number(index)]
    }
    feedback.replaceChildren()
    paint()
    if (action === 'enter') scene.querySelector('button[data-action="hall"]')?.focus({ preventScroll: true })
    if (action === 'hall') scene.querySelector('button[data-action="enter"]')?.focus({ preventScroll: true })
  })

  const stopDrag = placeByDrag(root, {
    items: '[data-drag-clue]',
    targets: '[data-drop-clue]',
    place(source, target) {
      if (location !== 2 || accepted) return
      if (source.dragClue !== target.dropClue) {
        pulse(feedback, '단서 위치 불일치')
        return
      }
      const index = Number(source.dragClue)
      report.clues[index] = scenario.facts[index]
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
    stopDrag()
  }
}
