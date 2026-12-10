import { reviewInspection, reviewLayout, reviewSchedule } from './review.js'

function addRadioCards(group, options, name) {
  return options.map(({ label, value, mark }) => {
    const card = document.createElement('label')
    card.className = 'select-card'
    const input = document.createElement('input')
    input.type = 'radio'
    input.name = name
    input.value = value
    card.append(input)
    if (mark) {
      const badge = document.createElement('span')
      badge.className = 'location-mark'
      badge.textContent = mark
      card.append(badge)
    }
    card.append(label)
    group.append(card)
    return input
  })
}

function mountDesign({ mission, board, tools, onChange }) {
  board.classList.add('design-board')
  board.innerHTML = `
    <h3 id="board-title"></h3>
    <div class="deck" role="img"></div>
    <dl class="layout-checks">
      <div><dt>입구에서 장비까지</dt><dd data-route-result></dd></div>
      <div><dt>자재 구역 확보</dt><dd data-material-result></dd></div>
    </dl>
  `
  tools.innerHTML = `<fieldset class="select-group"><legend>작업대 위치</legend></fieldset>`
  board.querySelector('h3').textContent = mission.boardTitle

  const deck = board.querySelector('.deck')
  const cells = Array.from({ length: 15 }, (_, index) => {
    const cell = document.createElement('div')
    const placement = mission.placements.find(({ cell }) => cell === index)
    const start = index === mission.route[0]
    const end = index === mission.route.at(-1)

    if (mission.route.includes(index)) cell.classList.add('deck-route')
    if (index === mission.materialCell) cell.classList.add('deck-material')
    if (placement) cell.classList.add('deck-position')
    cell.textContent = placement?.mark ?? (start ? '입구' : end ? '장비' : '')
    if (start || end) cell.classList.add('deck-endpoint')
    if (mission.route.includes(index) && !start && !end && !placement) cell.classList.add('deck-arrow')

    deck.append(cell)
    return cell
  })

  const routeStatus = board.querySelector('[data-route-result]')
  const materialStatus = board.querySelector('[data-material-result]')
  let selected = mission.placements[0]

  function paint(result) {
    cells.forEach((cell, index) => {
      cell.classList.toggle('occupied', index === selected.cell)
      cell.classList.toggle('route-clear', Boolean(result?.routeClear && mission.route.includes(index)))
      cell.classList.toggle('obstructed', index === selected.cell && Boolean(result && !result.passed))
    })
    deck.setAttribute('aria-label', `가운데는 입구에서 장비로 가는 통로입니다. 현재 작업대는 ${selected.mark}, ${selected.label}에 있습니다.`)
    for (const [element, clear] of [[routeStatus, result?.routeClear], [materialStatus, result?.materialClear]]) {
      element.textContent = clear === undefined ? '시험 전' : clear ? '확보' : '막힘'
      element.dataset.state = clear === undefined ? 'idle' : clear ? 'pass' : 'fail'
    }
  }

  const options = mission.placements.map(({ mark, label }) => ({ value: mark, label, mark }))
  const radios = addRadioCards(tools.querySelector('fieldset'), options, 'placement')
  radios[0].checked = true
  radios.forEach((radio, index) => radio.addEventListener('change', () => {
    selected = mission.placements[index]
    paint()
    onChange()
  }))
  paint()

  return {
    ready: () => true,
    review() {
      const result = reviewLayout(mission, selected.cell)
      paint(result)
      const issue = result.routeClear
        ? '작업대가 자재 구역을 차지해요. 자재 구역을 비워 둘 수 있는 위치를 시험해 보세요.'
        : '작업대가 입구에서 장비로 가는 통로를 막아요. 통로 밖의 위치를 시험해 보세요.'
      return { passed: result.passed, title: result.passed ? '동선과 공간을 확보했어요' : '배치를 조정해 보세요', issue }
    },
  }
}

function mountProduction({ mission, board, tools, check, onChange }) {
  board.classList.add('production-board')
  board.innerHTML = `
    <h3 id="board-title"></h3>
    <p class="board-help">↑로 작업을 앞당기고 ×로 공정표에서 뺄 수 있어요.</p>
    <ol class="timeline" role="list"></ol>
  `
  tools.innerHTML = `
    <p class="control-label" id="job-label">작업 카드</p>
    <div class="job-cards" role="group" aria-labelledby="job-label"></div>
  `
  board.querySelector('h3').textContent = mission.boardTitle
  const timeline = board.querySelector('.timeline')
  const cards = tools.querySelector('.job-cards')
  const order = []
  const jobsById = new Map(mission.jobs.map((job) => [job.id, job]))
  const jobButtons = new Map()

  const slots = mission.jobs.map((_, index) => {
    const row = document.createElement('li')
    row.innerHTML = `
      <span class="slot-step"></span>
      <span class="slot-empty">미배치</span>
      <button class="slot-job" type="button" hidden>
        <span><span data-job></span><small class="slot-issue" hidden>선행 작업 필요</small></span>
        <span class="slot-remove" aria-hidden="true">×</span>
      </button>
      <button class="slot-move" type="button" title="한 칸 앞당기기" hidden>↑</button>
    `
    row.querySelector('.slot-step').textContent = `${index + 1}차`
    const button = row.querySelector('button')
    button.addEventListener('click', () => {
      const [removed] = order.splice(index, 1)
      paint()
      onChange()
      jobButtons.get(removed).focus({ preventScroll: true })
    })
    row.querySelector('.slot-move').addEventListener('click', () => {
      const [job] = order.splice(index, 1)
      order.splice(index - 1, 0, job)
      paint()
      onChange()
      const earlierSlot = slots[index - 1]
      const target = earlierSlot.querySelector(index === 1 ? '.slot-job' : '.slot-move')
      target.focus({ preventScroll: true })
    })
    timeline.append(row)
    return row
  })

  for (const job of mission.jobs) {
    const button = document.createElement('button')
    button.className = 'job-card'
    button.type = 'button'
    button.innerHTML = '<strong></strong><span></span>'
    button.querySelector('strong').textContent = job.label
    button.querySelector('span').textContent = job.condition
    button.addEventListener('click', () => {
      order.push(job.id)
      paint()
      onChange()
      const nextJob = Array.from(jobButtons.values()).find((card) => !card.disabled) ?? check
      nextJob.focus({ preventScroll: true })
    })
    jobButtons.set(job.id, button)
    cards.append(button)
  }

  function paint(violations = []) {
    slots.forEach((row, index) => {
      const job = jobsById.get(order[index])
      const button = row.querySelector('.slot-job')
      const move = row.querySelector('.slot-move')
      const conflict = violations.some(({ id }) => id === job?.id)
      row.dataset.filled = String(Boolean(job))
      row.dataset.conflict = String(conflict)
      row.querySelector('.slot-empty').hidden = Boolean(job)
      row.querySelector('.slot-issue').hidden = !conflict
      button.hidden = !job
      move.hidden = !job || index === 0
      if (job) {
        button.querySelector('[data-job]').textContent = job.label
        button.setAttribute('aria-label', `${index + 1}차 ${job.label} 빼기`)
        move.setAttribute('aria-label', `${index + 1}차 ${job.label} 한 칸 앞당기기`)
      }
    })
    jobButtons.forEach((button, id) => {
      button.disabled = order.includes(id)
    })
  }
  paint()

  return {
    ready: () => order.length === mission.jobs.length,
    review() {
      const { passed, violations } = reviewSchedule(mission.jobs, order)
      paint(violations)
      if (passed) {
        board.querySelector('.board-help').hidden = true
        for (const slot of slots) {
          slot.querySelector('.slot-job').removeAttribute('aria-label')
          slot.querySelector('.slot-move').hidden = true
        }
      }
      const conflict = violations[0]
      const issue = conflict
        ? `작업 순서를 ${jobsById.get(conflict.after).label} → ${conflict.label}로 바꿔 보세요.`
        : ''
      return { passed, title: passed ? '공정 순서가 맞았어요' : '선행 작업이 필요해요', issue }
    },
  }
}

function mountQuality({ mission, board, tools, onChange }) {
  board.classList.add('quality-board')
  board.innerHTML = `
    <h3 id="board-title"></h3>
    <table class="inspection-table" aria-labelledby="board-title">
      <thead>
        <tr><th scope="col">검사 항목</th><th scope="col">기준</th><th scope="col">기록</th><th scope="col">차이</th></tr>
      </thead>
      <tbody></tbody>
    </table>
  `
  tools.innerHTML = `<fieldset class="select-group"><legend>인계 판단</legend></fieldset>`
  board.querySelector('h3').textContent = mission.boardTitle
  const table = board.querySelector('tbody')
  const decisions = mission.decisions.map(({ id, label }) => ({ value: id, label }))
  const radios = addRadioCards(tools.querySelector('fieldset'), decisions, 'decision')

  const records = mission.records.map(({ item, standard, recorded }) => {
    const row = document.createElement('tr')
    row.innerHTML = `
      <th scope="row"><span data-item></span><small class="record-note"></small></th>
      <td data-standard></td>
      <td data-recorded></td>
      <td><label class="mark-check"><input type="checkbox"></label></td>
    `
    row.querySelector('[data-item]').textContent = item
    row.querySelector('[data-standard]').textContent = standard
    row.querySelector('[data-recorded]').textContent = recorded
    const input = row.querySelector('input')
    input.setAttribute('aria-label', `${item} 차이 표시`)
    input.setAttribute('aria-description', `기준: ${standard}. 기록: ${recorded}.`)
    table.append(row)
    return { row, input }
  })

  function clearReview() {
    for (const { row } of records) {
      delete row.dataset.review
      row.querySelector('.record-note').textContent = ''
    }
    onChange()
  }

  for (const { row, input } of records) input.addEventListener('change', () => {
    row.dataset.marked = String(input.checked)
    clearReview()
  })
  radios.forEach((radio) => radio.addEventListener('change', clearReview))

  const selectedDecision = () => radios.find((radio) => radio.checked)?.value
  return {
    ready: () => Boolean(selectedDecision()),
    review() {
      const marked = records.flatMap(({ input }, index) => input.checked ? [index] : [])
      const result = reviewInspection(mission.records, marked, selectedDecision())
      records.forEach(({ row, input }, index) => {
        const missed = result.missed.includes(index)
        const extra = result.extra.includes(index)
        row.dataset.review = missed || extra ? 'attention' : input.checked ? 'pass' : 'idle'
        row.querySelector('.record-note').textContent = missed ? '표시 필요' : extra ? '기준 충족' : ''
      })
      const messages = []
      if (result.missed.length || result.extra.length) messages.push('검사표에서 다시 확인할 항목을 표시했어요.')
      if (!result.decisionMatches) messages.push('기록이 기준을 충족하는지 확인한 뒤 인계 여부를 다시 선택하세요.')
      return {
        passed: result.passed,
        title: result.passed ? '검사 기록과 판단이 맞았어요' : '검사표를 다시 대조해 보세요',
        issue: messages.join(' '),
      }
    },
  }
}

export const workbenches = { design: mountDesign, production: mountProduction, quality: mountQuality }
