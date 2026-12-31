import { decisions, themes } from './missions.js'
import { onAction, placeByDrag, pulse, refresh } from '../ui.js'

export function mountRequirements({ root, run, finish }) {
  const requests = themes[run.theme].requirements
  const selections = requests.map(() => null)
  const reviewed = new Set()
  let selected = null
  let issues = new Set()
  let passed = false
  let received = null

  root.innerHTML = `
    <section class="bench sorting-bench" aria-label="선주 요청 분류">
      <div class="request-dock"></div>
      <div class="feedback" role="status" data-feedback></div>
      <div class="bench-actions"></div>
    </section>
  `
  const dock = root.querySelector('.request-dock')
  const feedback = root.querySelector('[data-feedback]')
  const actions = root.querySelector('.bench-actions')

  function card(index) {
    const { title, condition, mark } = requests[index]
    return `<button type="button" class="request-chip" data-action="choose" data-index="${index}" data-key="request-${index}"
      data-drag-request="${index}" data-issue="${issues.has(index)}" aria-pressed="${selected === index}" ${passed ? 'disabled' : ''}>
      <span class="request-mark" aria-hidden="true">${mark}</span><span><strong>${title}</strong><small>${condition}</small></span>
    </button>`
  }

  function paint() {
    refresh(dock, `
      <div class="request-source" aria-label="대기 중인 요청">
        ${requests.map((_, index) => selections[index] ? '' : card(index)).join('') || '<span class="empty-dock" aria-hidden="true">✓</span>'}
      </div>
      <div class="request-bins">
        ${decisions.map(({ id, label }) => {
          const cards = requests.map((_, index) => selections[index] === id ? card(index) : '').join('')
          return `<div class="request-bin" data-drop-request="${id}" data-occupied="${Boolean(cards)}" ${received !== null && selections[received] === id ? 'data-received' : ''}>
            <button type="button" class="request-bin-label" data-action="assign" data-value="${id}" data-key="bin-${id}"
              ${passed ? 'disabled' : ''}>${label}</button>
            <div class="request-placed">${cards || '<span class="empty-dock" aria-hidden="true">＋</span>'}</div>
          </div>`
        }).join('')}
      </div>
    `)
    const count = selections.filter(Boolean).length
    refresh(actions, passed ? '' : `
      <span class="subtle">${count} / ${requests.length}</span>
      <button class="button primary" type="button" data-key="review" data-action="review" ${count === requests.length ? '' : 'disabled'}>요구 확정</button>
    `)
    received = null
  }

  function assign(index, value) {
    if (passed || !decisions.some(({ id }) => id === value)) return
    selections[index] = value
    received = index
    selected = null
    issues.delete(index)
    feedback.replaceChildren()
    paint()
  }

  onAction(root, ({ action, index, value }) => {
    if (passed) return
    if (action === 'choose') {
      const choice = Number(index)
      selected = selected === choice ? null : choice
      paint()
      return
    }
    if (action === 'assign') {
      if (selected !== null) assign(selected, value)
      return
    }
    issues = new Set(requests.flatMap(({ answer }, i) => answer !== selections[i] ? [i] : []))
    if (issues.size) {
      reviewed.add(selections.join(' '))
      pulse(feedback, '표시된 카드 다시 배치')
      paint()
      return
    }
    passed = true
    paint()
    finish({ selections: [...selections], agreed: requests.map(({ agreed }) => agreed) }, reviewed.size, { title: '요구 확정' })
  })

  const dispose = placeByDrag(root, {
    items: '[data-drag-request]',
    targets: '[data-drop-request]',
    place: (item, target) => assign(Number(item.dragRequest), target.dropRequest),
  })
  paint()
  return dispose
}
