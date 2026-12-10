import { fanParts } from './missions.js'
import { designSummary, reportMatches, trialFor } from './review.js'
import { onAction, refresh, signal } from './ui.js'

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
      ? `<div class="fixture faucet" data-active="${cluesSeen[0]}" aria-hidden="true"><i></i><i></i><b></b></div>`
      : `<div class="fixture access-hatch" data-active="${cluesSeen[1]}" data-obstructed="${scenario.anomaly}" aria-hidden="true"><i></i><b></b></div>`
    if (run.theme === 'noise') return index === 0
      ? `<div class="fixture room-fan" data-running="${operating}" aria-hidden="true"><span class="fan-icon"><i></i><i></i><i></i></span></div>`
      : `<div class="fixture reading-screen">${cluesSeen[1] ? `<strong>${scenario.readings[0]} / ${scenario.readings[1]}</strong><span>소음 / 진동 · 가상 칸수</span>` : '<strong>— / —</strong><span>판독 대기</span>'}</div>`
    if (index === 0) return `<div class="fixture electric-input" data-active="${cluesSeen[0]}" aria-hidden="true">
      <span></span><strong>${run.device === 'lamp' ? '왼쪽 스위치' : '출입문'}</strong></div>`
    return `<div class="fixture device-display" data-active="${cluesSeen[index]}" data-right="${scenario.anomaly}" aria-hidden="true">
      ${run.device === 'lamp' ? '<i></i><i></i>' : '<span>열림</span><span>닫힘</span>'}</div>`
  }

  function roomMarkup(index) {
    const isFan = run.theme === 'noise'
    const secondReady = index !== 1 || run.theme === 'pipe' || operating
    const observed = isFan && index === 0 ? operating : cluesSeen[index]
    const note = run.theme === 'pipe' && index === 1
      ? `작업도에는 ${run.design.side === 'upper' ? '위쪽' : '아래쪽'} 점검구가 기록돼요.`
      : isFan && index === 0 ? `설계 기록은 ${run.design.slot} 자리 · ${fanParts[run.design.part]}입니다.`
      : isFan ? '팬 가동 중에 침상 옆의 두 수치를 판독하세요.'
      : '작업 카드의 기대 동작을 떠올려 보세요.'
    const measurement = isFan ? (index === 0 ? '팬이 가동 중이에요.' : scenario.facts.join(' · ')) : scenario.facts[index]
    return `<div class="room">
      <div class="room-head"><h4>${scenario.rooms[index]}</h4><button type="button" class="choice-button" data-action="hall" data-key="hall">← 복도</button></div>
      <div class="room-scene">
        ${visual(index)}
        <div><p>${note}</p>
          <button type="button" class="button primary" data-action="probe" data-value="${index}" data-key="probe"
            ${!secondReady || observed ? 'disabled' : ''}>${scenario.probes[index]}</button>
          ${!secondReady ? `<small>먼저 ${scenario.rooms[0]}에서 ${isFan ? '팬을 가동하세요.' : '입력을 주세요.'}</small>` : ''}
          ${observed ? `<strong class="room-observed" role="status">✓ ${measurement}</strong>` : ''}
        </div>
      </div>
    </div>`
  }

  function reportGroup(title, id, values, chosen) {
    return `<fieldset class="report-group"><legend>${title}</legend><div class="compact-options">
      ${values.map(([value, label], index) => `<button type="button" class="choice-button" data-action="${id}" data-index="${index}" data-key="${id}-${index}"
        aria-pressed="${value === chosen}">${label}</button>`).join('')}
    </div></fieldset>`
  }

  function reportRoom() {
    const ready = cluesSeen.every(Boolean)
    return `<div class="room report-room">
      <div class="room-head"><h4>사수 대기실</h4><button type="button" class="choice-button" data-action="hall" data-key="hall">← 복도</button></div>
      ${ready ? `<p class="report-intro">설계 기록 <strong>${designSummary(run)}</strong></p>
        ${reportGroup('현장 판정', 'judgment', judgments, report.judgment)}
        ${scenario.labels.map((label, index) => reportGroup(label, `clue-${index}`, scenario.options[index].map((option) => [option, option]), report.clues[index])).join('')}
        <div class="bench-actions">
          <button type="button" class="button primary" data-action="submit" data-key="submit"
            ${report.judgment && report.clues.every(Boolean) ? '' : 'disabled'}>사수에게 보고</button>
        </div>` : '<p class="report-intro">두 단서를 관찰하고 다시 와 주세요. 설계와 실제 반응을 함께 확인할게요.</p>'}
    </div>`
  }

  function paint() {
    if (accepted) {
      refresh(scene, `<div class="mentor-reply">
        <div class="mentor-symbol" aria-hidden="true">사</div>
        <div><p class="context-label">사수 · 보고 접수</p><h4>${scenario.anomaly ? '현장 확인을 이어갈게' : '예상한 대로 동작했어'}</h4>
          <p>“${scenario.response}”</p>
          <ul><li>상세설계에서 기대한 동작과 위치를 확인</li><li>생산 작업 순서와 설치 표시를 대조</li><li>시운전에서 쓴 조건과 판독 위치를 기록</li></ul>
        </div>
      </div>`)
    } else {
      refresh(scene, location === 'hall' ? hallway() : location === 2 ? reportRoom() : roomMarkup(location))
    }
    refresh(log, `
      <div class="observations"><strong>관찰 노트</strong><span>${cluesSeen.filter(Boolean).length} / 2</span></div>
      <dl class="clue-log">${scenario.labels.map((label, index) => `
        <div data-seen="${cluesSeen[index]}"><dt>${label}</dt><dd>${cluesSeen[index] ? scenario.facts[index] : '미관찰'}</dd></div>
      `).join('')}</dl>`)
  }

  function submitReport() {
    if (!reportMatches(scenario, report)) {
      failed.add(JSON.stringify(report))
      signal(feedback, '사수가 관찰 내용을 다시 물었어요', '노트의 두 관찰과 정상·이상 판정을 대조해 보고를 보완하세요.', 'warn')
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
        title: '복귀 완료 · 시운전 일지 저장',
        text: '설계안, 조립 기록, 두 관찰을 한 일지로 정리했습니다.',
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
    if (action.startsWith('clue-')) {
      const group = Number(action.at(-1))
      report.clues[group] = scenario.options[group][Number(index)]
    }
    feedback.replaceChildren()
    paint()
    if (action === 'enter') scene.querySelector('button[data-action="hall"]')?.focus({ preventScroll: true })
    if (action === 'hall') scene.querySelector('button[data-action="enter"]')?.focus({ preventScroll: true })
  })

  paintVoyage()
  paint()
  timer = setTimeout(() => {
    phase = 'underway'
    paintVoyage()
  }, 1450)
  return () => clearTimeout(timer)
}
