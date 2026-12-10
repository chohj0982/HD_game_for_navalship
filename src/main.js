import './styles.css'
import { missions } from './missions.js'
import { workbenches } from './workbenches.js'

const game = document.querySelector('#game')
const progress = document.querySelector('#progress')
const progressCount = document.querySelector('#progress-count')
const missionList = document.querySelector('#mission-list')
const missionTemplate = document.querySelector('#mission-template')
const resultTemplate = document.querySelector('#result-template')
const guide = document.querySelector('#guide')

const results = []
let step = 0

const missionRows = missions.map(({ role, task }, index) => {
  const row = document.createElement('li')
  row.innerHTML = `
    <span class="step-number" aria-hidden="true"></span>
    <span class="step-detail"><strong></strong><span></span></span>
    <span class="step-state"></span>
  `
  row.querySelector('.step-number').textContent = index + 1
  row.querySelector('strong').textContent = role
  row.querySelector('.step-detail span').textContent = task
  missionList.append(row)
  return row
})

function updateProgress() {
  progress.value = results.length
  progressCount.textContent = `${results.length} / ${missions.length} 완료`
  missionRows.forEach((row, index) => {
    const current = index === step
    const completed = index < results.length
    row.dataset.state = current ? 'current' : completed ? 'completed' : 'waiting'
    if (current) row.setAttribute('aria-current', 'step')
    else row.removeAttribute('aria-current')
    row.querySelector('.step-state').textContent = completed ? '완료' : current ? '진행 중' : '대기'
  })
}

function renderMission(mission) {
  const panel = missionTemplate.content.cloneNode(true)
  panel.querySelector('[data-role]').textContent = mission.role
  panel.querySelector('[data-task]').textContent = mission.task
  panel.querySelector('[data-question]').textContent = mission.title
  panel.querySelector('[data-scenario]').textContent = mission.scenario

  const board = panel.querySelector('[data-board]')
  const tools = panel.querySelector('[data-tools]')
  const feedback = panel.querySelector('[data-feedback]')
  const check = panel.querySelector('[data-check]')
  const next = panel.querySelector('[data-next]')
  let attempts = 0
  let reviewed = false

  const bench = workbenches[mission.id]({
    mission, board, tools, check,
    onChange() {
      reviewed = false
      check.removeAttribute('aria-disabled')
      check.disabled = !bench.ready()
      feedback.replaceChildren()
    },
  })
  check.textContent = mission.submit
  check.disabled = !bench.ready()

  check.addEventListener('click', () => {
    if (reviewed || !bench.ready()) return

    reviewed = true
    attempts += 1
    const { passed, title, issue } = bench.review()
    const heading = document.createElement('strong')
    heading.textContent = title
    const detail = document.createElement('p')
    detail.textContent = passed ? mission.explanation : issue
    feedback.dataset.passed = String(passed)
    feedback.replaceChildren(heading, detail)

    if (passed) {
      results.push(attempts)
      for (const control of [...board.querySelectorAll('button, input'), ...tools.querySelectorAll('button, input')]) {
        control.disabled = true
      }
      updateProgress()
      check.hidden = true
      next.hidden = false
      next.focus()
    } else {
      check.setAttribute('aria-disabled', 'true')
    }
  })

  next.textContent = step === missions.length - 1 ? '결과 보기' : '다음 미션'
  next.addEventListener('click', () => {
    step += 1
    render(true)
  })
  game.replaceChildren(panel)
}

function renderResult() {
  const panel = resultTemplate.content.cloneNode(true)
  const resultList = panel.querySelector('[data-results]')
  const firstPasses = results.filter((attempts) => attempts === 1).length

  missions.forEach((mission, index) => {
    const attempts = results[index]
    const row = document.createElement('li')
    row.innerHTML = '<strong></strong><p></p><span class="result-status"></span>'
    row.querySelector('strong').textContent = mission.role
    row.querySelector('p').textContent = mission.takeaway
    const status = row.querySelector('.result-status')
    status.dataset.firstPass = String(attempts === 1)
    status.textContent = attempts === 1 ? '첫 시도 통과' : `${attempts}회 검토 후 통과`
    resultList.append(row)
  })

  panel.querySelector('[data-score]').textContent = `${firstPasses} / ${missions.length}`
  panel.querySelector('[data-restart]').addEventListener('click', () => {
    step = 0
    results.length = 0
    render(true)
  })
  game.replaceChildren(panel)
}

function render(moveFocus = false) {
  const mission = missions[step]
  if (mission) renderMission(mission)
  else renderResult()
  updateProgress()
  if (moveFocus) game.querySelector('h2').focus()
}

progress.max = missions.length
document.querySelector('#open-guide').addEventListener('click', () => guide.showModal())
render()
