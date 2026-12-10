import { decisions, themes } from './missions.js'
import { onAction, refresh, signal } from './ui.js'

export function mountRequirements({ root, run, finish }) {
  const requests = themes[run.theme].requirements
  const selections = requests.map(() => null)
  const issues = new Set()
  const reviewed = new Set()
  let revisions = 0
  let passed = false

  root.innerHTML = `
    <section class="bench briefing-bench">
      <div class="bench-heading"><h3>선주가 남긴 요청</h3><span class="context-label">출항 전 협의</span></div>
      <div class="request-list"></div>
      <div class="feedback" role="status" data-feedback></div>
      <div class="bench-actions"></div>
    </section>
  `
  const list = root.querySelector('.request-list')
  const feedback = root.querySelector('[data-feedback]')
  const actions = root.querySelector('.bench-actions')

  function paint() {
    refresh(list, requests.map((request, index) => `
      <article class="request ${issues.has(index) ? 'needs-review' : ''}">
        <div class="request-index" aria-hidden="true">${index + 1}</div>
        <div class="request-content">
          <h4>${request.title}</h4>
          <p class="request-quote">“${request.request}”</p>
          <p class="request-fact">${request.fact}</p>
          <div class="decision-row" role="group" aria-label="${request.title} 판단">
            ${decisions.map(({ id, label }) => `
              <button type="button" class="choice-button" data-key="request-${index}-${id}" data-action="decide" data-index="${index}" data-value="${id}"
                aria-pressed="${selections[index] === id}" ${passed ? 'disabled' : ''}>${label}</button>
            `).join('')}
          </div>
          ${issues.has(index) ? '<p class="request-warning">조건을 읽고 판단을 다시 선택하세요.</p>' : ''}
        </div>
      </article>
    `).join(''))
    const done = selections.filter(Boolean).length
    refresh(actions, passed ? '' : `
      <span class="subtle">${done} / ${requests.length} 판단</span>
      <button class="button primary" type="button" data-key="review" data-action="review"
        ${done !== requests.length ? 'disabled' : ''}>요구 협의 완료</button>
    `)
  }

  onAction(root, ({ action, index, value }) => {
    if (passed) return
    if (action === 'decide') {
      selections[Number(index)] = value
      issues.delete(Number(index))
      feedback.replaceChildren()
      paint()
      return
    }
    issues.clear()
    requests.forEach((request, i) => {
      if (request.answer !== selections[i]) issues.add(i)
    })
    if (issues.size) {
      const signature = selections.join(' ')
      if (!reviewed.has(signature)) revisions += 1
      reviewed.add(signature)
      signal(feedback, '협의할 요청이 남았어요', '표시된 요청의 현장 조건을 다시 읽고 필요한 판단을 바꿔 보세요.', 'warn')
      paint()
      return
    }
    passed = true
    paint()
    finish({ selections: [...selections], agreed: requests.map(({ agreed }) => agreed) }, revisions, {
      title: '작업 카드에 요구를 기록했어요',
      text: '기능과 점검 조건을 상세설계로 넘깁니다.',
    })
  })

  paint()
}
