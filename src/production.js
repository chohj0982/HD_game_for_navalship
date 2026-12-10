import { assemblyFor, layers, reviewAssembly, reviewLanding } from './review.js'
import { onAction, refresh, signal } from './ui.js'

const layerNames = ['하부 층', '설비 층', '상부 층']
const docking = [['left', '왼쪽 자리'], ['center', '가운데 자리'], ['right', '오른쪽 자리']]

export function mountAssembly({ root, run, finish }) {
  const plan = assemblyFor(run)
  const failed = new Set()
  let queue = []
  let prefix = []
  let pending = null
  let phase = 'plan'
  let failure = null
  let orientation = 'upper'
  let position = null
  let landingIssue = false
  let animateAssembly = false

  root.innerHTML = `
    <section class="bench assembly-bench">
      <div class="bench-heading"><h3>측면 작업도와 조립대</h3><span class="context-label" data-build-progress></span></div>
      <div class="blueprint-note"><strong>작업도 · ${plan.sides[plan.side]}</strong><span>${plan.blueprint}</span></div>
      <div class="assembly-model"></div>
      <div class="assembly-tools"></div>
      <div class="feedback" data-feedback role="status"></div>
      <div class="bench-actions"></div>
    </section>`
  const model = root.querySelector('.assembly-model')
  const tools = root.querySelector('.assembly-tools')
  const actions = root.querySelector('.bench-actions')
  const feedback = root.querySelector('[data-feedback]')
  const progress = root.querySelector('[data-build-progress]')

  function paint() {
    const placed = phase === 'done' ? 3 : prefix.length
    progress.textContent = `${placed} / 3층 안착`
    refresh(model, `
      <div class="assembly-stand" data-phase="${phase}" data-preview="${animateAssembly}">
        <div class="assembly-rig" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="stack">
          ${[2, 1, 0].map((index) => {
            const solid = index < placed
            const proposed = queue.find((job, i) => i >= prefix.length && job.layer === index)
            const hung = phase === 'final' && index === 2
            const stamp = index === 1 ? plan.sides[plan.side] : index === 2 ? plan.sides[orientation] : ''
            const state = solid ? 'solid' : proposed ? 'planned' : 'empty'
            const fault = failure !== null && queue[failure]?.layer === index
            const label = `${layerNames[index]}${fault ? ' · 첫 막힘' : ''}`
            if (hung) return `
              <div class="model-layer" data-state="target">
                <span class="layer-label">상부 층</span>
                <div class="dock-grid" role="group" aria-label="최종 블록 안착 위치">
                  ${docking.map(([id, name]) => `
                    <button type="button" data-action="position" data-value="${id}" data-key="dock-${id}" aria-pressed="${position === id}">${name}</button>
                  `).join('')}
                </div>
              </div>`
            const content = `<span class="layer-label">${label}</span><span class="model-block ${layers[index]}" data-orientation="${index === 1 ? plan.side : orientation}">
              ${solid ? `<span>${plan[layers[index]]}</span><i>${stamp}</i>`
                : proposed ? `<span>${plan[proposed.part]}</span>` : '<span>＋</span>'}</span>`
            return phase === 'plan' && !solid
              ? `<button type="button" class="model-layer" data-state="${state}" data-fault="${fault}" data-layer="${index}" data-action="layer"
                data-key="layer-${index}" aria-label="${label}에 배치">${content}</button>`
              : `<div class="model-layer" data-state="${state}" data-fault="${fault}" data-level="${index}">${content}</div>`
          }).join('')}
          <div class="cradle" aria-hidden="true"></div>
        </div>
        ${phase === 'final' ? `
          <div class="hanging-block ${position ? `at-${position}` : ''}" data-orientation="${orientation}" data-fault="${landingIssue}" aria-hidden="true">
            <i></i><span>${plan.cap}<b>${plan.sides[orientation]}</b></span>
          </div>` : ''}
      </div>`)
    refresh(tools, phase === 'plan' ? `
      <div class="stock-title"><strong>작업 카드</strong><span class="subtle">카드 선택 → 놓을 층</span></div>
      <div class="part-stock" role="group" aria-label="조립할 블록">
        ${['module', 'cap', 'base'].map((part) => `
          <button type="button" class="tool-button" data-action="select" data-value="${part}" data-key="stock-${part}" data-drag-part="${part}"
            draggable="${!queue.some((job) => job.part === part)}" aria-pressed="${pending === part}"
            ${queue.some((job) => job.part === part) ? 'disabled' : ''}>${plan[part]}</button>`).join('')}
      </div>
      <ol class="assembly-queue" aria-label="계획한 작업 순서">
        ${layers.map((_, index) => {
          const job = queue[index]
          return `<li data-locked="${index < placed}"><span class="queue-number">${index + 1}</span>
            <span>${job ? `${plan[job.part]} · ${layerNames[job.layer]}` : '미배치'}</span>
            ${job && index >= placed ? `<button type="button" data-action="unplan" data-index="${index}" data-key="unplan-${index}" aria-label="${index + 1}번 작업부터 취소">×</button>` : ''}</li>`
        }).join('')}
      </ol>` : phase === 'final' ? `
      <div class="landing-tools"><p><strong>현재 방향</strong> ${plan.sides[orientation]}</p>
        <button type="button" class="choice-button" data-action="flip" data-key="flip">↔ 방향 뒤집기</button></div>` : '')
    refresh(actions, phase === 'plan' ? `
      <span class="subtle">${pending ? `${plan[pending]}을 놓을 층을 선택하세요.` : '작업 카드 세 장을 편성하세요.'}</span>
      <button type="button" class="button primary" data-action="preview" data-key="preview" ${queue.length === 3 ? '' : 'disabled'}>조립 미리보기</button>`
      : phase === 'blocked' ? `
      <span class="subtle">완료한 ${prefix.length}층은 유지됩니다.</span>
      <button type="button" class="button primary" data-action="repair" data-key="repair">${prefix.length + 1}번째 작업부터 수정</button>`
      : phase === 'final' ? `
      <span class="subtle">작업도의 자리와 표시 방향을 맞추세요.</span>
      <button type="button" class="button primary" data-action="land" data-key="land" ${position ? '' : 'disabled'}>마지막 블록 놓기</button>` : '')
  }

  function planLayer(index) {
    if (phase !== 'plan' || !pending || queue.length === 3 || queue.some((job) => job.part === pending)) return
    queue.push({ part: pending, layer: index })
    pending = null
    feedback.replaceChildren()
    paint()
  }

  onAction(root, ({ action, index, layer, value }) => {
    if (action === 'select') pending = value
    if (action === 'layer') {
      if (pending) planLayer(Number(layer))
      else signal(feedback, '놓을 작업 카드를 먼저 선택하세요', '카드 하나를 고른 뒤 모형에서 층을 누르면 작업 순서에 들어갑니다.', 'hint')
      return
    }
    if (action === 'unplan') queue.splice(Number(index))
    if (action === 'preview') {
      const result = reviewAssembly(queue, plan)
      prefix = result.prefix
      phase = result.ready ? 'final' : 'blocked'
      animateAssembly = true
      failure = result.ready ? null : prefix.length
      if (result.ready) {
        signal(feedback, '조립팀이 마지막 블록을 건넸어요', '안착시킬 자리를 누르면 윤곽이 보입니다. 방향을 맞춘 뒤 직접 놓아 보세요.', 'hint')
      } else {
        failed.add(JSON.stringify(queue))
        signal(feedback, `${prefix.length + 1}번째 작업에서 막혔어요`, result.issue, 'warn')
      }
    }
    if (action === 'repair') {
      queue = [...prefix]
      failure = null
      phase = 'plan'
      feedback.replaceChildren()
    }
    if (action === 'position' || action === 'flip') {
      if (action === 'position') position = value
      else orientation = orientation === 'upper' ? 'lower' : 'upper'
      landingIssue = false
      feedback.replaceChildren()
    }
    if (action === 'land') {
      const result = reviewLanding(plan, position, orientation)
      if (result.passed) {
        phase = 'done'
        animateAssembly = true
        feedback.replaceChildren()
        paint()
        finish({ cards: layers.map((part) => plan[part]), orientation: plan.sides[orientation], position, prefix: [...prefix] }, failed.size, {
          title: '마지막 블록을 안착시켰어요',
          text: '작업 순서와 표시 방향을 기록했습니다. 이제 현장에서 확인해요.',
        })
        return
      }
      failed.add(`landing:${position}:${orientation}`)
      landingIssue = true
      signal(feedback, '마지막 블록의 접합을 확인하세요', result.issue, 'warn')
    }
    paint()
    animateAssembly = false
    if (action === 'preview') actions.querySelector('button')?.focus({ preventScroll: true })
  })

  root.addEventListener('dragstart', (event) => {
    const part = event.target.closest('[data-drag-part]:not(:disabled)')?.dataset.dragPart
    if (part) {
      event.dataTransfer.setData('text/plain', part)
      event.dataTransfer.effectAllowed = 'move'
    }
  })
  root.addEventListener('dragover', (event) => {
    if (event.target.closest('button[data-layer]')) event.preventDefault()
  })
  root.addEventListener('drop', (event) => {
    const target = event.target.closest('button[data-layer]')
    if (!target) return
    event.preventDefault()
    const part = event.dataTransfer.getData('text/plain')
    if (layers.includes(part)) {
      pending = part
      planLayer(Number(target.dataset.layer))
    }
  })

  paint()
}
