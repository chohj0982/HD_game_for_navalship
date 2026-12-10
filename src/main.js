import './styles.css'
import { equipment, stages, themes } from './missions.js'
import { designSummary, stageScore } from './review.js'
import { mountRequirements } from './workbenches.js'
import { mountDesign } from './design.js'
import { mountAssembly } from './production.js'
import { mountTrial } from './trial.js'
import { onAction, refresh } from './ui.js'

const app = document.querySelector('#app')
const guide = document.querySelector('#guide')
const restart = document.querySelector('#restart')
const modules = [mountRequirements, mountDesign, mountAssembly, mountTrial]
const intro = [
  '가상 선주의 요청을 수락·조정·보류하고 다음 단계에 넘길 조건을 정하세요.',
  '',
  '작업도에 맞게 블록과 층을 고르고 조립을 미리 확인하세요. 끝 블록은 직접 내려놓습니다.',
  '조타수가 운항하는 동안 복도에서 문을 열고 이동하세요. 관찰 두 가지를 사수에게 보고합니다.',
]

let run = null
let voyage = 0
let stage = 0
let dispose = () => {}

function moveToTop() {
  window.scrollTo(0, 0)
  app.querySelector('h1')?.focus({ preventScroll: true })
}

function showLaunch() {
  dispose()
  dispose = () => {}
  run = null
  app.dataset.screen = 'launch'
  let selected = null
  let device = null
  app.innerHTML = `
    <section class="launch-hero">
      <div class="launch-copy">
        <p class="overline">한 척의 함정이 완성되기까지</p>
        <h1 tabindex="-1">도면에서<br>첫 출항까지</h1>
        <p>선주와 협의한 요구를 설계하고, 모형을 조립하고, 출항 뒤 직접 확인하세요.</p>
      </div>
      <ol class="hero-route" role="list" aria-label="네 가지 미션">
        ${stages.map(({ label }, index) => `<li><span>${index + 1}</span>${label}</li>`).join('')}
      </ol>
    </section>
    <section class="launch-select" aria-labelledby="select-title">
      <div class="select-heading">
        <div><h2 id="select-title">어떤 일을 맡을까요?</h2><p>한 소재로 네 미션을 이어갑니다.</p></div>
        <span class="duration">한 판 약 6~8분 목표</span>
      </div>
      <div class="launch-controls"></div>
    </section>
  `
  const controls = app.querySelector('.launch-controls')

  function paint() {
    refresh(controls, `
      <div class="theme-list" role="group" aria-label="소재 선택">
        ${Object.entries(themes).map(([key, theme]) => `
          <button class="theme-card ${theme.accent}" type="button" data-action="theme" data-key="theme-${key}"
            data-value="${key}" aria-pressed="${selected === key}">
            <span class="theme-art theme-${key}" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="theme-content"><span class="theme-role">${theme.role}</span><strong>${theme.name}</strong><span>${theme.help}</span></span>
            <span class="theme-arrow" aria-hidden="true">${selected === key ? '✓' : '↗'}</span>
          </button>
        `).join('')}
      </div>
      ${selected === 'electric' ? `
        <div class="equipment-picker"><strong id="equipment-heading">전장 장비 선택</strong>
          <div class="compact-options" role="group" aria-labelledby="equipment-heading">
            ${Object.entries(equipment).map(([id, item]) => `
              <button type="button" class="choice-button" data-action="device" data-key="device-${id}" data-value="${id}" aria-pressed="${device === id}">${item.name}</button>
            `).join('')}
          </div>
        </div>` : ''}
      <div class="launch-actions">
        <span class="subtle">${selected ? (selected === 'electric' && device ? equipment[device].name : themes[selected].role) : '소재를 선택하세요'}</span>
        <button type="button" class="button primary launch-start" data-action="start" data-key="start"
          ${!selected || (selected === 'electric' && !device) ? 'disabled' : ''}>기본설계 시작 <span aria-hidden="true">→</span></button>
      </div>
    `)
  }
  onAction(controls, ({ action, value }) => {
    if (action === 'theme') {
      selected = value
      paint()
    } else if (action === 'device') {
      device = value
      paint()
    } else {
      start(selected, device)
    }
  })
  paint()
}

function start(theme, device) {
  voyage += 1
  run = { theme, device: theme === 'electric' ? device : null, voyage, startedAt: Date.now(), scores: {} }
  stage = 0
  showStage()
}

function progressMarkup() {
  return `<ol class="stage-track" role="list" aria-label="미션 진행">
    ${stages.map(({ label, task }, index) => `
      <li data-state="${run[stages[index].id] ? 'done' : index === stage ? 'current' : 'waiting'}" ${index === stage ? 'aria-current="step"' : ''}>
        <span class="stage-number" aria-hidden="true">${run[stages[index].id] ? '✓' : index + 1}</span>
        <span><strong>${label}</strong><small>${task}</small></span>
      </li>`).join('')}
  </ol>`
}

function themeName() {
  return run.device ? `전장 · ${equipment[run.device].name}` : themes[run.theme].role
}

function ledgerMarkup() {
  return `
    <div class="ledger-theme"><span class="ledger-mark ${themes[run.theme].accent}" aria-hidden="true">${themes[run.theme].mark}</span>
      <div><small>선택 소재</small><strong>${themeName()}</strong></div></div>
    <dl>
      ${run.requirements ? `<div><dt>합의한 조건</dt><dd>${run.requirements.agreed.slice(0, 2).join(' · ')}</dd></div>` : ''}
      ${run.design ? `<div><dt>설계안</dt><dd>${designSummary(run)}</dd></div>` : ''}
      ${run.assembly ? `<div><dt>조립 기록</dt><dd>${run.assembly.cards.join(' → ')} · ${run.assembly.orientation}</dd></div>` : ''}
      ${run.trial ? `<div><dt>시운전 관찰</dt><dd>${run.trial.facts.join(' · ')}</dd></div>` : ''}
    </dl>
    ${run.requirements ? '' : '<p class="subtle">협의를 마치면 요구사항이 여기에 기록됩니다.</p>'}
  `
}

function showStage() {
  dispose()
  app.dataset.screen = 'mission'
  const theme = themes[run.theme]
  const current = stages[stage]
  const titles = ['선주의 요청을 어떻게 반영할까요?', theme.designTitle, '작업도대로 모형을 완성하세요', theme.trialTitle]
  app.innerHTML = `
    <div class="progress-wrap">${progressMarkup()}</div>
    <div class="mission-heading">
      <p class="role-line"><span class="role-tag">${current.label}</span><span>${themeName()}</span></p>
      <h1 id="stage-title" tabindex="-1">${titles[stage]}</h1>
      <p>${stage === 1 ? theme.detail : intro[stage]}</p>
    </div>
    <div class="mission-layout">
      <div class="mission-main"><div id="work-area"></div><div id="completion" hidden></div></div>
      <aside class="ledger">
        <details ${matchMedia('(min-width: 861px)').matches ? 'open' : ''}>
          <summary>항차 작업 카드</summary><div class="ledger-body">${ledgerMarkup()}</div>
        </details>
      </aside>
    </div>
  `
  const root = app.querySelector('#work-area')
  const completion = app.querySelector('#completion')
  const finish = (record, revisions, { title, text }) => {
    if (run[current.id]) return
    run[current.id] = record
    run.scores[current.id] = stageScore(revisions)
    app.querySelector('.progress-wrap').innerHTML = progressMarkup()
    app.querySelector('.ledger-body').innerHTML = ledgerMarkup()
    completion.hidden = false
    const nextLabel = ['상세설계로', '생산설계로', '시운전으로', '인도 기록 보기'][stage]
    completion.innerHTML = `<div><strong>${title}</strong><p>${text}</p></div>
      <button type="button" class="button primary">${nextLabel} <span aria-hidden="true">→</span></button>`
    const next = completion.querySelector('button')
    next.addEventListener('click', () => {
      stage += 1
      if (stage < stages.length) showStage()
      else showResult()
    }, { once: true })
    next.focus()
  }
  dispose = modules[stage]({ root, run, finish }) ?? (() => {})
  moveToTop()
}

function showResult() {
  dispose()
  dispose = () => {}
  app.dataset.screen = 'result'
  const total = Object.values(run.scores).reduce((sum, value) => sum + value, 0)
  const seconds = Math.floor((Date.now() - run.startedAt) / 1000)
  const detail = [
    run.requirements.agreed.slice(0, 2).join(' · '),
    designSummary(run),
    `${run.assembly.cards.join(' → ')} · ${run.assembly.orientation}`,
    `${run.trial.facts.join(' · ')} · ${run.trial.judgment === 'normal' ? '정상' : '이상'} 보고`,
  ]
  app.innerHTML = `
    <div class="progress-wrap">${progressMarkup()}</div>
    <section class="debrief-head">
      <div><p class="overline">복귀 · 보고 접수</p><h1 tabindex="-1">인도 기록을 완성했어요</h1>
        <p>${themeName()} · ${Math.floor(seconds / 60)}분 ${seconds % 60}초</p></div>
      <div class="score-tile"><span>설계품질</span><strong>${total}<small>%</small></strong></div>
    </section>
    <section class="bench debrief-record" aria-labelledby="record-title">
      <div class="bench-heading"><h2 id="record-title">나의 작업 일지</h2><span class="context-label">단계별 25점</span></div>
      <ol class="debrief-list">
        ${stages.map(({ id, label }, index) => `<li><span class="record-number" aria-hidden="true">${index + 1}</span>
          <div><strong>${label}</strong><p>${detail[index]}</p></div><span class="record-score">${run.scores[id]}점</span></li>`).join('')}
      </ol>
      <p class="subtle">보완이 필요했던 검토마다 2점, 단계별 최대 10점까지 반영했습니다.</p>
      <div class="debrief-actions">
        <button class="button secondary" type="button" data-action="different">다른 소재 선택</button>
        <button class="button primary" type="button" data-action="again">같은 소재 다시 플레이</button>
      </div>
    </section>
  `
  onAction(app.querySelector('.debrief-actions'), ({ action }) => {
    if (action === 'again') start(run.theme, run.device)
    else {
      showLaunch()
      moveToTop()
    }
  })
  moveToTop()
}

document.querySelector('#guide-control').addEventListener('click', () => guide.showModal())
document.querySelector('#home-control').addEventListener('click', (event) => {
  event.preventDefault()
  if (run && stage < stages.length) {
    restart.returnValue = ''
    restart.showModal()
  } else {
    showLaunch()
    moveToTop()
  }
})
restart.addEventListener('close', () => {
  if (restart.returnValue === 'restart') {
    showLaunch()
    moveToTop()
  }
})

showLaunch()
