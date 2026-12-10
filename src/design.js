import { conduitLevels, equipment, fanParts } from './missions.js'
import { ports, reviewFan, reviewPipes, terminalLabel, traceConduit } from './review.js'
import { coordinates, onAction, refresh, signal } from './ui.js'

function shape(kind, turn, active = false) {
  return `<span class="conduit-shape ${active ? 'flowing' : ''}" aria-hidden="true">
    ${ports({ kind, turn }).map((side) => `<i class="arm arm-${side}"></i>`).join('')}
    <i class="junction ${kind === 'valve' ? 'valve' : ''}"></i></span>`
}

function tutorial(root, launch) {
  let corrected = false
  const paint = () => refresh(root, `
    <section class="bench tutorial">
      <div class="bench-heading"><h3>연습 · 꺾인 관 하나</h3><span class="context-label">탭해서 회전</span></div>
      <div class="tutorial-scene">
        <div class="tutorial-grid" aria-label="입구에서 아래 수도로 관을 연결하는 연습.">
          <button type="button" class="deck-cell tutorial-elbow ${corrected ? 'wet-cell' : 'fault-cell'}"
            data-key="try" data-action="turn" aria-label="연습 관 90도 회전" ${corrected ? 'disabled' : ''}>${shape('corner', corrected ? 1 : 0, corrected)}</button>
          <span class="deck-cell entry-cell">입구 ←</span>
          <span class="deck-cell goal-cell ${corrected ? 'wet-cell' : ''}">수도 ${corrected ? '✓' : ''}</span>
          <span class="deck-cell inactive-cell" aria-hidden="true"></span>
        </div>
        <div>
          <strong>${corrected ? '수도까지 연결됐어요' : '물길이 모서리에서 멈췄어요'}</strong>
          <p>${corrected ? '본 도면에서는 물길과 밸브의 점검 방향을 함께 맞춥니다.' : '빛나는 관을 한 번 눌러 입구와 수도가 이어지게 해보세요.'}</p>
        </div>
      </div>
      <div class="bench-actions">
        <button type="button" class="button primary" data-action="open" data-key="open" ${corrected ? '' : 'disabled'}>본 도면 열기</button>
      </div>
    </section>
  `)
  const handle = ({ action }) => {
    if (action === 'turn') {
      corrected = true
      paint()
      root.querySelector('[data-action="open"]').focus()
    } else launch()
  }
  root.addEventListener('click', function interact(event) {
    const button = event.target.closest('button[data-action]')
    if (!button || button.disabled) return
    if (button.dataset.action === 'open') root.removeEventListener('click', interact)
    handle(button.dataset)
  })
  paint()
}

function mountConduit({ root, run, finish }) {
  const isPipe = run.theme === 'pipe'
  const level = conduitLevels[isPipe ? 'pipe' : run.device]
  const item = equipment[run.device]
  const board = Array(level.width * level.height).fill(null)
  const labels = {
    corner: isPipe ? '꺾인 관' : '꺾인 케이블',
    valve: '직선 밸브',
    straight: '직선 케이블',
  }
  const materials = Object.entries(level.stock)
  const reviewed = new Set()
  let tool = 'corner'
  let routeChoice = null
  let passed = false
  let checking = false

  root.innerHTML = `
    <section class="bench conduit-bench" data-medium="${isPipe ? 'water' : 'signal'}">
      <div class="bench-heading"><h3>${isPipe ? '세면실 급수 도면' : `${item.name} 결선 도면`}</h3>
        <span class="context-label">${isPipe ? '위·아래 물길' : `${terminalLabel[item.terminal]} 단자 지정`}</span></div>
      <div class="conduit-view"></div>
      <div class="conduit-controls"></div>
      <div class="feedback" data-feedback role="status"></div>
      <div class="bench-actions"></div>
    </section>
  `
  const view = root.querySelector('.conduit-view')
  const controls = root.querySelector('.conduit-controls')
  const feedback = root.querySelector('[data-feedback]')
  const actions = root.querySelector('.bench-actions')

  function inventory(kind) {
    return level.stock[kind] - board.filter((piece) => piece?.kind === kind).length
  }

  function getCheck() {
    if (isPipe) return reviewPipes(level, board, routeChoice)
    const route = traceConduit(level, board)
    return { ...route, accessible: route.reached && routeChoice === item.terminal }
  }

  function paint() {
    const result = getCheck()
    const layerName = isPipe ? '물길' : '케이블'
    const endLabel = isPipe ? '수도' : '출력'
    const accessName = isPipe ? '점검구 접근' : '장비 작동'
    const doneWord = isPipe ? '접근 가능' : item.expected
    const waitingWord = routeChoice ? '확인 필요' : '미선택'
    const fault = checking ? result.fault : null
    refresh(view, `
      <div class="blueprint">
        <div class="deck-ruler" aria-hidden="true"><span></span>${['A', 'B', 'C', 'D', 'E'].map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="deck-grid" role="group" aria-label="가로 5칸 세로 3칸 도면">
          ${board.map((piece, index) => {
            const wet = result.wet.includes(index)
            const hot = fault === index
            const hatchHere = isPipe && ((index === 2 && routeChoice === 'upper') || (index === 12 && routeChoice === 'lower'))
            const coordinate = coordinates(index)
            const row = index % level.width === 0 ? `<span class="row-label" aria-hidden="true">${Math.floor(index / level.width) + 1}</span>` : ''
            const cellState = `${wet ? 'wet-cell' : ''} ${hot ? 'fault-cell' : ''}`
            if (index === level.start || index === level.goal || level.obstacles.includes(index)) {
              const role = index === level.start ? 'entry-cell' : index === level.goal ? 'goal-cell' : 'obstacle-cell'
              const label = role === 'entry-cell' ? '입구 →' : role === 'goal-cell' ? `${endLabel}${result.reached ? ' ✓' : ''}` : '차단'
              return `${row}<span class="deck-cell ${role} ${cellState}" aria-label="${coordinate} ${label}">${label}</span>`
            }
            const action = piece ? (tool === 'clear' ? '회수' : '회전') : '부품 놓기'
            const content = piece ? shape(piece.kind, piece.turn, wet) : '<span class="deck-cross" aria-hidden="true">+</span>'
            const hatchMark = hatchHere ? `<span class="hatch-mark" data-access="${result.accessible}" aria-hidden="true">${result.accessible ? '✓' : '점검구'}</span>` : ''
            const label = `${coordinate} ${piece ? `${labels[piece.kind]} ${piece.turn * 90}도` : '빈칸'} ${action}${hatchHere ? ' · 점검구 위치' : ''}${hot ? ' · 막힌 지점' : ''}`
            return `${row}<button type="button" class="deck-cell ${cellState}" data-action="cell" data-index="${index}" data-key="cell-${index}"
              aria-label="${label}" ${passed ? 'disabled' : ''}>${content}${hatchMark}</button>`
          }).join('')}
        </div>
        <div class="blueprint-key"><span><i class="legend-flow"></i> ${layerName} 연결</span><span><i class="legend-obstacle"></i> 차단 구역</span></div>
      </div>
      <div class="outcomes" aria-label="도면 확인 상태">
        <div data-ok="${result.reached}"><span>${isPipe ? '급수' : '트레이 연결'}</span><strong>${result.reached ? '✓ 도달' : '연결 중'}</strong></div>
        <div data-ok="${result.accessible}"><span>${accessName}</span><strong>${result.accessible ? `✓ ${doneWord}` : checking && result.reached && routeChoice ? '위치가 맞지 않음' : waitingWord}</strong></div>
      </div>
      ${isPipe ? '' : `<div class="device-outlet" data-device="${run.device}" data-on="${result.accessible}">
        <i aria-hidden="true"></i><div><strong>트레이 밖 · ${item.name}</strong>
        <p>${result.accessible ? item.expected : '결선 신호 대기'} <small>· ${terminalLabel[item.terminal]} 단자</small></p></div>
      </div>`}`)
    const options = isPipe ? [['upper', '위쪽 점검구'], ['lower', '아래쪽 점검구']] : Object.entries(terminalLabel).map(([id, label]) => [id, `${label} 단자`])
    refresh(controls, `
      <div class="tool-row" role="group" aria-label="부품함">
        ${materials.map(([kind]) => `
          <button type="button" class="tool-button" data-action="tool" data-value="${kind}" data-key="tool-${kind}"
            aria-pressed="${tool === kind}" ${passed ? 'disabled' : ''}>
            <span class="tool-shape">${shape(kind, 0)}</span><span>${labels[kind]}</span><b>${inventory(kind)}</b>
          </button>`).join('')}
        <button type="button" class="tool-button recovery-tool" data-action="tool" data-value="clear" data-key="tool-clear"
          aria-pressed="${tool === 'clear'}" ${passed ? 'disabled' : ''}><span aria-hidden="true">↶</span> 부품 회수</button>
      </div>
      <div class="route-options" role="group" aria-label="${isPipe ? '점검구 방향' : '결선 단자'}">
        ${options.map(([id, label]) => `<button type="button" class="choice-button" data-action="side" data-value="${id}" data-key="side-${id}"
          aria-pressed="${routeChoice === id}" ${passed ? 'disabled' : ''}>${label}</button>`).join('')}
      </div>`)
    refresh(actions, passed ? '' : `<p class="subtle">빈칸에 놓기 · 놓인 조각 탭으로 회전</p>
      <button type="button" class="button primary" data-action="review" data-key="review">${isPipe ? '급수·접근 시험' : '결선 시험'}</button>`)
  }

  function reviseCell(index) {
    const piece = board[index]
    if (tool === 'clear') board[index] = null
    else if (piece) piece.turn = (piece.turn + 1) % 4
    else if (inventory(tool) > 0) board[index] = { kind: tool, turn: 0 }
    else {
      signal(feedback, '부품이 모두 배치됐어요', '부품 회수로 옮길 조각을 되돌리거나 다른 종류를 선택하세요.', 'warn')
      return false
    }
    return true
  }

  function review() {
    const check = getCheck()
    checking = true
    if (check.reached && check.accessible) {
      passed = true
      feedback.replaceChildren()
      paint()
      finish({ side: check.side, route: check.wet, terminal: routeChoice, layout: board.map((part) => part ? { ...part } : null) }, reviewed.size, {
        title: isPipe ? '급수와 점검 조건을 확보했어요' : `${item.name} 작동을 확인했어요`,
        text: isPipe ? '지금 정한 물길과 점검구 방향이 모형 작업도에 반영됩니다.' : '결선한 단자와 기대 동작을 작업 카드에 기록했습니다.',
      })
      return
    }
    reviewed.add(JSON.stringify([board, routeChoice]))
    if (!check.reached) {
      const location = coordinates(check.fault)
      const detail = check.cause === 'facing' ? '입력과 조각의 연결 방향이 어긋났어요. 해당 칸의 조각을 회전해 보세요.'
        : check.cause === 'empty' ? '다음 조각이 없어요. 부품을 고르고 표시된 칸에 이어 보세요.'
        : '차단 구역과 도면 가장자리를 피하도록 앞 조각의 방향을 바꿔 보세요.'
      signal(feedback, `${location}에서 ${isPipe ? '물길이' : '신호가'} 멈췄어요`, detail, 'warn')
    } else if (isPipe) {
      signal(feedback, '수도에 물이 나왔어요', check.side ? '손잡이에 닿도록 점검구만 밸브와 같은 쪽으로 옮기세요.' : '직선 밸브를 우회 경로의 가운데 C1 또는 C3에 놓으세요.', 'warn')
    } else {
      signal(feedback, '트레이 경로가 연결됐어요', `장비가 반응하도록 ${terminalLabel[item.terminal]} 단자에 결선하세요.`, 'warn')
    }
    paint()
  }

  onAction(root, ({ action, index, value }) => {
    if (passed) return
    if (action === 'review') {
      review()
      return
    }
    if (action === 'tool') tool = value
    if (action === 'side') routeChoice = value
    if (action === 'cell' && !reviseCell(Number(index))) return
    if (action !== 'tool') {
      checking = false
      feedback.replaceChildren()
    }
    paint()
  })
  paint()
}

function meter(label, value, prior) {
  const state = value === undefined ? 'idle' : value <= 2 ? 'good' : 'over'
  const caption = value === undefined ? '미측정' : `${value}칸 · ${value <= 2 ? '범위 안' : '범위 초과'}`
  return `<div class="meter" data-state="${state}">
    <div class="meter-head"><strong>${label}</strong><span>${caption}</span></div>
    <span class="meter-bars" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `
      <i data-fill="${i < value}" data-prior="${i + 1 === prior}"></i>`).join('')}</span>
    <small>목표 2칸 이하${prior === undefined ? '' : ` · 직전 ${prior}칸`}</small>
  </div>`
}

function mountFan({ root, finish }) {
  const reviewed = new Set()
  let slot = 'A'
  let part = 'plain'
  let running = false
  let sample = null
  let previous = null
  let passed = false

  root.innerHTML = `
    <section class="bench fan-bench">
      <div class="bench-heading"><h3>침상 옆 비교 모형</h3><span class="context-label">같은 환기 조건</span></div>
      <div class="fan-view"></div>
      <div class="fan-options"></div>
      <div class="feedback" data-feedback role="status"></div>
      <div class="bench-actions"></div>
    </section>`
  const view = root.querySelector('.fan-view')
  const options = root.querySelector('.fan-options')
  const actions = root.querySelector('.bench-actions')
  const feedback = root.querySelector('[data-feedback]')

  function paint() {
    refresh(view, `
      <div class="fan-scene">
        <div class="fan-floor" data-running="${running}">
          <div role="group" aria-label="팬 자리" class="fan-positions">
            ${['A', 'B'].map((id) => `<button type="button" data-action="slot" data-value="${id}" data-key="fan-${id}"
              aria-pressed="${slot === id}" aria-label="${id} 자리" ${passed ? 'disabled' : ''}>
              ${slot === id ? `<span class="fan-unit" data-part="${part}" aria-hidden="true"><span class="fan-icon"><i></i><i></i><i></i></span></span>` : '<span class="empty-fan" aria-hidden="true">+</span>'}${id} 자리</button>`).join('')}
          </div>
          <div class="bunk" aria-hidden="true"><i></i><span>침상</span></div>
        </div>
        <div class="fan-meters">
          ${meter('소음', sample?.noise, previous?.noise)}
          ${meter('진동', sample?.vibration, previous?.vibration)}
        </div>
      </div>`)
    refresh(options, `<div class="route-options" role="group" aria-label="비교 부품">
      ${Object.entries(fanParts).map(([id, label]) => `
        <button type="button" class="choice-button" data-key="part-${id}" data-action="part" data-value="${id}"
          aria-pressed="${part === id}" ${passed ? 'disabled' : ''}>${label}</button>`).join('')}
    </div>`)
    refresh(actions, passed ? '' : `
      <button type="button" class="button secondary" data-action="fan" data-key="fan-switch">${running ? '팬 멈춤' : '팬 가동'}</button>
      <button type="button" class="button primary" data-action="review" data-key="review" ${sample ? '' : 'disabled'}>측정값 검토</button>`)
  }

  onAction(root, ({ action, value }) => {
    if (passed) return
    if (action === 'review' && sample) {
      if (!sample.passed) {
        reviewed.add(`${slot}:${part}`)
        const failed = [sample.noise > 2 ? '소음' : '', sample.vibration > 2 ? '진동' : ''].filter(Boolean).join('·')
        signal(feedback, `${failed}이 목표를 넘었어요`, '팬 자리나 부품 하나만 바꿔 직전 측정값과 비교해 보세요.', 'warn')
      } else {
        passed = true
        running = false
        feedback.replaceChildren()
        paint()
        finish({ slot, part, noise: sample.noise, vibration: sample.vibration }, reviewed.size, {
          title: '소음과 진동이 기준 안에 들어왔어요',
          text: `${slot} 자리의 ${fanParts[part]} 조합을 조립 작업도로 넘깁니다.`,
        })
      }
    } else if (action === 'fan') {
      running = !running
      if (running) sample = reviewFan(slot, part)
    } else {
      if ((action === 'slot' && value === slot) || (action === 'part' && value === part)) return
      previous = sample ?? previous
      if (action === 'slot') slot = value
      if (action === 'part') part = value
      sample = running ? reviewFan(slot, part) : null
      feedback.replaceChildren()
    }
    paint()
  })
  paint()
}

export function mountDesign(options) {
  if (options.run.theme === 'noise') mountFan(options)
  else if (options.run.theme === 'pipe') tutorial(options.root, () => {
    mountConduit(options)
    options.root.querySelector('button[data-action="cell"]')?.focus({ preventScroll: true })
  })
  else mountConduit(options)
}
