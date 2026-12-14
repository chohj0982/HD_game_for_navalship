import { conduitLevels, equipment, fanParts, frameLevel, trimLevel } from './missions.js'
import { columnName, ports, reviewFan, reviewFrames, reviewPipes, reviewTrim, terminalLabel, traceConduit } from './review.js'
import { coordinates, onAction, placeByDrag, pulse, refresh } from '../ui.js'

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
        <div class="tutorial-grid" aria-label="해수 흡입구에서 열교환기로 관을 연결하는 연습.">
          <button type="button" class="deck-cell tutorial-elbow ${corrected ? 'wet-cell' : 'fault-cell'}"
            data-key="try" data-action="turn" aria-label="연습 관 90도 회전" ${corrected ? 'disabled' : ''}>${shape('corner', corrected ? 1 : 0, corrected)}</button>
          <span class="deck-cell entry-cell">흡입구 ←</span>
          <span class="deck-cell goal-cell ${corrected ? 'wet-cell' : ''}">열교환기 ${corrected ? '✓' : ''}</span>
          <span class="deck-cell inactive-cell" aria-hidden="true"></span>
        </div>
        <strong>${corrected ? '연결 완료 ✓' : '↻ 관 회전'}</strong>
      </div>
      <div class="bench-actions">
        <button type="button" class="button primary" data-action="open" data-key="open" ${corrected ? '' : 'disabled'}>본 도면 열기</button>
      </div>
    </section>
  `)
  const dispose = onAction(root, ({ action }) => {
    if (action === 'turn') {
      corrected = true
      paint()
      root.querySelector('[data-action="open"]').focus()
    } else {
      dispose()
      launch()
    }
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
  let testing = false
  let testTimer
  const pulseInterval = matchMedia('(prefers-reduced-motion: reduce)').matches ? 26 : 86

  root.innerHTML = `
    <section class="bench conduit-bench" data-medium="${isPipe ? 'water' : 'signal'}">
      <div class="bench-heading"><h3>${isPipe ? '해수 냉각 도면' : `${item.name} 결선 도면`}</h3>
        <span class="context-label" data-test-label></span></div>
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
  const testLabel = root.querySelector('[data-test-label]')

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
    const locked = passed || testing ? 'disabled' : ''
    testLabel.textContent = testing ? (isPipe ? '해수 주입 중' : '시험 신호 투입 중')
      : passed ? '시험 완료' : isPipe ? '위·아래 해수 관' : `${terminalLabel[item.terminal]} 단자 지정`
    const layerName = isPipe ? '해수 관' : '케이블'
    const endLabel = isPipe ? '열교환기' : '표시판'
    const accessName = isPipe ? '점검구 접근' : '표시 작동'
    const doneWord = isPipe ? '접근 가능' : item.expected
    const waitingWord = routeChoice ? '확인 필요' : '미선택'
    const fault = checking && !testing ? result.fault : null
    const state = testing ? 'testing' : passed ? 'pass' : checking ? 'fault' : 'idle'
    refresh(view, `
      <div class="blueprint" data-test-state="${state}">
        <div class="deck-ruler" aria-hidden="true"><span></span>${['A', 'B', 'C', 'D', 'E'].map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="deck-grid" role="group" aria-label="가로 5칸 세로 3칸 도면">
          ${board.map((piece, index) => {
            const routePosition = result.wet.indexOf(index)
            const wet = routePosition >= 0
            const pulseMarker = testing && wet ? `data-pulse style="--pulse-delay:${routePosition * pulseInterval}ms"` : ''
            const hot = fault === index
            const hatchHere = isPipe && ((index === 2 && routeChoice === 'upper') || (index === 12 && routeChoice === 'lower'))
            const coordinate = coordinates(index)
            const row = index % level.width === 0 ? `<span class="row-label" aria-hidden="true">${Math.floor(index / level.width) + 1}</span>` : ''
            const cellState = `${wet ? 'wet-cell' : ''} ${hot ? 'fault-cell' : ''}`
            if (index === level.start || index === level.goal || level.obstacles.includes(index)) {
              const role = index === level.start ? 'entry-cell' : index === level.goal ? 'goal-cell' : 'obstacle-cell'
              const label = role === 'entry-cell' ? '흡입구 →' : role === 'goal-cell' ? `${endLabel}${result.reached && !testing ? ' ✓' : ''}` : '차단'
              return `${row}<span class="deck-cell ${role} ${cellState}" ${pulseMarker} aria-label="${coordinate} ${label}">${label}</span>`
            }
            const action = piece ? (tool === 'clear' ? '회수' : '회전') : '부품 놓기'
            const content = piece ? shape(piece.kind, piece.turn, wet) : '<span class="deck-cross" aria-hidden="true">+</span>'
            const hatchMark = hatchHere ? `<span class="hatch-mark" data-access="${result.accessible}" aria-hidden="true">${result.accessible ? '✓' : '점검구'}</span>` : ''
            const label = `${coordinate} ${piece ? `${labels[piece.kind]} ${piece.turn * 90}도` : '빈칸'} ${action}${hatchHere ? ' · 점검구 위치' : ''}${hot ? ' · 막힌 지점' : ''}`
            return `${row}<button type="button" class="deck-cell ${cellState}" data-action="cell" data-index="${index}" data-key="cell-${index}"
              ${piece ? `data-drag-cell="${index}"` : `data-drop-cell="${index}"`}
              aria-label="${label}" ${pulseMarker} ${locked}>${content}${hatchMark}</button>`
          }).join('')}
        </div>
        <div class="blueprint-key"><span><i class="legend-flow"></i> ${layerName} 연결</span><span><i class="legend-obstacle"></i> 차단 구역</span></div>
      </div>
      <div class="outcomes" aria-label="도면 확인 상태">
        <div data-ok="${!testing && result.reached}"><span>${isPipe ? '냉각' : '트레이 연결'}</span><strong>${testing ? '시험 중' : result.reached ? '✓ 도달' : '연결 중'}</strong></div>
        <div data-ok="${!testing && result.accessible}"><span>${accessName}</span><strong>${testing ? '시험 중' : result.accessible ? `✓ ${doneWord}` : checking && result.reached && routeChoice ? '위치가 맞지 않음' : waitingWord}</strong></div>
      </div>
      ${isPipe ? '' : `<div class="device-outlet" data-device="${run.device}" data-on="${!testing && result.accessible}">
        <i aria-hidden="true"></i><div><strong>트레이 밖 · ${item.name}</strong>
        <p>${!testing && result.accessible ? item.expected : '결선 신호 대기'} <small>· ${terminalLabel[item.terminal]} 단자</small></p></div>
      </div>`}`)
    const options = isPipe ? [['upper', '위쪽 점검구'], ['lower', '아래쪽 점검구']] : Object.entries(terminalLabel).map(([id, label]) => [id, `${label} 단자`])
    refresh(controls, `
      <div class="tool-row" role="group" aria-label="부품함">
        ${materials.map(([kind]) => `
          <button type="button" class="tool-button" data-action="tool" data-value="${kind}" data-key="tool-${kind}" data-drag-kind="${kind}"
            aria-pressed="${tool === kind}" ${locked}>
            <span class="tool-shape">${shape(kind, 0)}</span><span>${labels[kind]}</span><b>${inventory(kind)}</b>
          </button>`).join('')}
        <button type="button" class="tool-button recovery-tool" data-action="tool" data-value="clear" data-key="tool-clear"
          aria-pressed="${tool === 'clear'}" ${locked}><span aria-hidden="true">↶</span> 부품 회수</button>
      </div>
      <div class="route-options" role="group" aria-label="${isPipe ? '점검구 방향' : '결선 단자'}">
        ${options.map(([id, label]) => `<button type="button" class="choice-button" data-action="side" data-value="${id}" data-key="side-${id}"
          aria-pressed="${routeChoice === id}" ${locked}>${label}</button>`).join('')}
      </div>`)
    refresh(actions, passed ? '' : `
      <button type="button" class="button primary" data-action="review" data-key="review" aria-disabled="${testing}">${testing ? '시험 중' : isPipe ? '냉각·접근 시험' : '결선 시험'}</button>`)
  }

  function reviseCell(index) {
    const piece = board[index]
    if (tool === 'clear') board[index] = null
    else if (piece) piece.turn = (piece.turn + 1) % 4
    else if (inventory(tool) > 0) board[index] = { kind: tool, turn: 0 }
    else {
      pulse(feedback, '부품 수량 0')
      return false
    }
    return true
  }

  function review() {
    const check = getCheck()
    testing = true
    feedback.replaceChildren()
    paint()
    testTimer = setTimeout(() => finishTest(check), check.wet.length * pulseInterval + 180)
  }

  function finishTest(check) {
    testing = false
    checking = true
    if (check.reached && check.accessible) {
      passed = true
      feedback.replaceChildren()
      paint()
      finish({ side: check.side, route: check.wet, terminal: routeChoice, layout: board.map((part) => part ? { ...part } : null) }, reviewed.size, {
        title: isPipe ? '냉각·접근 확인' : `${item.name} 작동`,
      })
      return
    }
    reviewed.add(JSON.stringify([board, routeChoice]))
    if (!check.reached) {
      const location = coordinates(check.fault)
      const detail = check.cause === 'facing' ? '연결 방향 불일치' : check.cause === 'empty' ? '부품 필요' : '경로 차단'
      pulse(feedback, `${location} · ${detail}`)
    } else if (isPipe) {
      pulse(feedback, check.side ? '밸브와 점검구 방향 불일치' : '밸브 위치 · C1 또는 C3')
    } else {
      pulse(feedback, `단자 불일치 · ${terminalLabel[item.terminal]} 단자`)
    }
    paint()
  }

  const stopActions = onAction(root, ({ action, index, value }) => {
    if (passed || testing) return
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
  const dispose = placeByDrag(root, {
    items: '[data-drag-kind], [data-drag-cell]',
    targets: '[data-drop-cell]',
    place(source, target) {
      const destination = Number(target.dropCell)
      if (passed || testing || board[destination]) return
      if (source.dragKind) {
        if (!inventory(source.dragKind)) {
          pulse(feedback, '부품 수량 0')
          return
        }
        board[destination] = { kind: source.dragKind, turn: 0 }
        tool = source.dragKind
      } else {
        const origin = Number(source.dragCell)
        board[destination] = board[origin]
        board[origin] = null
      }
      checking = false
      feedback.replaceChildren()
      paint()
    },
  })
  paint()
  return () => {
    clearTimeout(testTimer)
    stopActions()
    dispose()
  }
}

function meter(label, value, prior) {
  const state = value === undefined ? 'idle' : value <= 2 ? 'good' : 'over'
  const caption = value === undefined ? '미측정' : `${value}칸 · ${value <= 2 ? '범위 안' : '범위 초과'}`
  return `<div class="meter" data-state="${state}">
    <div class="meter-head"><strong>${label}</strong><span>${caption}</span></div>
    <span class="meter-bars" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `
      <i data-fill="${i < value}" data-prior="${i + 1 === prior}"></i>`).join('')}</span>
    ${prior === undefined ? '' : `<small>직전 ${prior}칸</small>`}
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
      <div class="bench-heading"><h3>승조원 침실 비교 모형</h3><span class="context-label">같은 환기 조건</span></div>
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
        <div class="fan-floor" data-running="${running}" data-slot="${slot}" data-rattle="${running && sample?.vibration > 2}">
          <div role="group" aria-label="팬 자리" class="fan-positions">
            ${['A', 'B'].map((id) => `<button type="button" data-action="slot" data-value="${id}" data-key="fan-${id}"
              data-fan-slot="${id}" ${slot === id ? 'data-drag-fan' : ''} aria-pressed="${slot === id}" aria-label="${id} 자리" ${passed ? 'disabled' : ''}>
              ${slot === id ? `<span class="fan-unit" data-part="${part}" aria-hidden="true"><span class="fan-icon"><i></i><i></i><i></i></span></span>` : '<span class="empty-fan" aria-hidden="true">+</span>'}${id} 자리</button>`).join('')}
          </div>
          <span class="fan-airflow" aria-hidden="true"><i></i><i></i><i></i></span>
          <div class="bunk" aria-hidden="true"><i></i><span>침상</span></div>
        </div>
        <div class="fan-meters">
          ${meter('소음', sample?.noise, previous?.noise)}
          ${meter('진동', sample?.vibration, previous?.vibration)}
        </div>
      </div>`)
    refresh(options, `<div class="route-options" role="group" aria-label="비교 부품">
      ${Object.entries(fanParts).map(([id, label]) => `
        <button type="button" class="choice-button" data-key="part-${id}" data-action="part" data-value="${id}" data-drag-fan-part="${id}"
          aria-pressed="${part === id}" ${passed ? 'disabled' : ''}>${label}</button>`).join('')}
    </div>`)
    refresh(actions, passed ? '' : `
      <button type="button" class="button secondary" data-action="fan" data-key="fan-switch">${running ? '팬 멈춤' : '팬 가동'}</button>
      <button type="button" class="button primary" data-action="review" data-key="review" ${sample ? '' : 'disabled'}>측정값 검토</button>`)
  }

  function configure(action, value) {
    if ((action === 'slot' && value === slot) || (action === 'part' && value === part)) return
    previous = sample ?? previous
    if (action === 'slot') slot = value
    if (action === 'part') part = value
    sample = running ? reviewFan(slot, part) : null
    feedback.replaceChildren()
    paint()
  }

  onAction(root, ({ action, value }) => {
    if (passed) return
    if (action === 'review' && sample) {
      if (!sample.passed) {
        reviewed.add(`${slot}:${part}`)
        const failed = [sample.noise > 2 ? '소음' : '', sample.vibration > 2 ? '진동' : ''].filter(Boolean).join('·')
        pulse(feedback, `${failed} · 목표 초과`)
      } else {
        passed = true
        running = false
        feedback.replaceChildren()
        paint()
        finish({ slot, part, noise: sample.noise, vibration: sample.vibration }, reviewed.size, {
          title: '측정값 확인',
        })
      }
    } else if (action === 'fan') {
      running = !running
      if (running) sample = reviewFan(slot, part)
    } else {
      configure(action, value)
      return
    }
    paint()
  })
  const dispose = placeByDrag(root, {
    items: '[data-drag-fan], [data-drag-fan-part]',
    targets: '[data-fan-slot]',
    place(source, target) {
      if (passed) return
      if (source.dragFanPart && target.fanSlot === slot) configure('part', source.dragFanPart)
      if (Object.hasOwn(source, 'dragFan')) configure('slot', target.fanSlot)
    },
  })
  paint()
  return dispose
}

export function mountDesign(options) {
  if (options.run.theme === 'hull') return mountFrames(options)
  if (options.run.theme === 'general') return mountTrim(options)
  if (options.run.theme === 'noise') return mountFan(options)
  if (options.run.theme !== 'pipe') return mountConduit(options)
  let stopDrag
  tutorial(options.root, () => {
    stopDrag = mountConduit(options)
    options.root.querySelector('button[data-action="cell"]')?.focus({ preventScroll: true })
  })
  return () => stopDrag?.()
}

// ── 선체설계: 압력선체 늑골 배치와 수압 시험 ─────────────────────────
function mountFrames({ root, finish }) {
  const level = frameLevel
  const reviewed = new Set()
  let frames = []
  let hatch = null
  let result = null
  let testing = false
  let passed = false
  let timer

  root.innerHTML = `
    <section class="bench frame-bench">
      <div class="bench-heading"><h3>압력선체 한 구간 · 옆에서 본 도면</h3><span class="context-label" data-test-label></span></div>
      <div class="frame-view"></div>
      <div class="frame-controls"></div>
      <div class="feedback" data-feedback role="status"></div>
      <div class="bench-actions"></div>
    </section>`
  const view = root.querySelector('.frame-view')
  const controls = root.querySelector('.frame-controls')
  const feedback = root.querySelector('[data-feedback]')
  const actions = root.querySelector('.bench-actions')
  const testLabel = root.querySelector('[data-test-label]')

  function paint() {
    const hatchSlot = hatch ? level.hatches[hatch] : null
    const check = reviewFrames(frames, hatch)
    const locked = passed || testing ? 'disabled' : ''
    const showFault = result && !result.passed && !testing
    testLabel.textContent = testing ? '수압 가하는 중' : passed ? '시험 통과' : `늑골 ${level.stock - frames.length}개 남음`
    const cells = Array.from({ length: level.slots + 2 }, (_, slot) => {
      if (slot === 0 || slot === level.slots + 1) return `<span class="frame-slot bulkhead" aria-label="${slot === 0 ? '앞' : '뒤'} 격벽">격벽</span>`
      const has = frames.includes(slot)
      const isHatch = slot === hatchSlot
      const inWide = showFault && result.wide && slot > result.wide.from && slot < result.wide.to
      const hot = showFault && (result.fault === slot || inWide)
      return `<button type="button" class="frame-slot" data-action="slot" data-value="${slot}" data-key="frame-${slot}" data-drop-frame="${slot}"
        data-has="${has}" data-hatch="${isHatch}" data-hot="${hot}" aria-label="${slot}번 자리 ${has ? '늑골 있음, 누르면 회수' : isHatch ? '해치 구멍' : '빈 자리, 누르면 늑골 놓기'}" ${locked}>
        ${has ? '<i class="frame-ring" aria-hidden="true"></i>' : ''}${isHatch ? '<b class="frame-hatch" aria-hidden="true">해치</b>' : ''}<small>${slot}</small></button>`
    }).join('')
    refresh(view, `
      <div class="frame-hull" data-state="${testing ? 'testing' : passed ? 'pass' : showFault ? 'fault' : 'idle'}">
        <div class="frame-pressure" aria-hidden="true">${Array.from({ length: 9 }, () => '<i></i>').join('')}</div>
        <div class="frame-row" role="group" aria-label="늑골 자리 1~${level.slots}">${cells}</div>
        <div class="frame-pressure bottom" aria-hidden="true">${Array.from({ length: 9 }, () => '<i></i>').join('')}</div>
      </div>
      <div class="outcomes" aria-label="도면 확인 상태">
        <div data-ok="${!testing && check.gaps.length > 0 && !check.gaps.some((gap) => gap.size > level.maxGap)}"><span>늑골 간격</span><strong>${check.gaps.length ? `최대 ${Math.max(...check.gaps.map((gap) => gap.size))}칸 · 기준 ${level.maxGap}칸` : '해치 위치 먼저'}</strong></div>
        <div data-ok="${!testing && hatch && frames.includes(hatchSlot - 1) && frames.includes(hatchSlot + 1)}"><span>해치 보강</span><strong>${!hatch ? '미선택' : frames.includes(hatchSlot - 1) && frames.includes(hatchSlot + 1) ? '✓ 양옆 보강' : '양옆에 늑골 필요'}</strong></div>
      </div>`)
    refresh(controls, `
      <div class="tool-row" role="group" aria-label="부품함">
        <button type="button" class="tool-button" data-key="tool-frame" data-drag-frame="new" data-action="noop" ${locked}>
          <span class="tool-shape"><i class="frame-ring" aria-hidden="true"></i></span><span>늑골(링 프레임)</span><b>${level.stock - frames.length}</b></button>
      </div>
      <div class="route-options" role="group" aria-label="해치 위치">
        ${[['upper', '앞쪽 해치'], ['lower', '뒤쪽 해치']].map(([id, label]) => `<button type="button" class="choice-button" data-action="hatch" data-value="${id}" data-key="hatch-${id}" aria-pressed="${hatch === id}" ${locked}>${label}</button>`).join('')}
      </div>`)
    refresh(actions, passed ? '' : `<button type="button" class="button primary" data-action="review" data-key="review" ${hatch && !testing ? '' : 'disabled'}>${testing ? '시험 중' : '수압 시험'}</button>`)
  }

  function toggle(slot) {
    if (frames.includes(slot)) frames = frames.filter((value) => value !== slot)
    else if (hatch && level.hatches[hatch] === slot) {
      pulse(feedback, '해치 구멍에는 늑골을 둘 수 없어요')
      return
    } else if (frames.length >= level.stock) {
      pulse(feedback, '늑골 수량 0 · 다른 늑골을 회수하세요')
      return
    } else frames = [...frames, slot]
    result = null
    feedback.replaceChildren()
    paint()
  }

  function review() {
    testing = true
    feedback.replaceChildren()
    paint()
    timer = setTimeout(() => {
      testing = false
      result = reviewFrames(frames, hatch)
      if (result.passed) {
        passed = true
        paint()
        const maxGap = Math.max(...result.gaps.map((gap) => gap.size))
        finish({ side: hatch, frames: [...frames].sort((a, b) => a - b), maxGap }, reviewed.size, { title: '수압 시험 통과' })
        return
      }
      reviewed.add(JSON.stringify([frames, hatch]))
      const messages = {
        reinforce: `${result.fault}번 자리 · 해치 옆 보강 늑골 필요`,
        gap: `${result.wide?.from}~${result.wide?.to} 사이 간격 ${result.wide?.size}칸 · 처음 찌그러진 곳`,
        'on-hatch': '해치 구멍 위의 늑골을 옮기세요',
        stock: '늑골은 4개까지',
      }
      pulse(feedback, messages[result.cause] ?? '다시 확인하세요')
      paint()
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 120 : 900)
  }

  const stop = onAction(root, ({ action, value }) => {
    if (passed || testing) return
    if (action === 'slot') toggle(Number(value))
    else if (action === 'hatch') {
      hatch = value
      frames = frames.filter((slot) => slot !== level.hatches[hatch])
      result = null
      feedback.replaceChildren()
      paint()
    } else if (action === 'review') review()
  })
  const stopDrag = placeByDrag(root, {
    items: '[data-drag-frame]',
    targets: '[data-drop-frame]',
    place(source, target) {
      if (passed || testing) return
      const slot = Number(target.dropFrame)
      if (!frames.includes(slot)) toggle(slot)
    },
  })
  paint()
  return () => {
    clearTimeout(timer)
    stop()
    stopDrag()
  }
}

// ── 종합설계: 트림·복원성 균형 ─────────────────────────────────────
function mountTrim({ root, finish }) {
  const level = trimLevel
  const reviewed = new Set()
  const placement = { battery: null, tank: null }
  const fixed = { x: 2, layer: 'lower' }
  let tool = 'battery'
  let result = null
  let testing = false
  let passed = false
  let timer

  root.innerHTML = `
    <section class="bench trim-bench">
      <div class="bench-heading"><h3>잠수함 옆모습 · 무게 배치</h3><span class="context-label" data-test-label></span></div>
      <div class="trim-view"></div>
      <div class="trim-controls"></div>
      <div class="feedback" data-feedback role="status"></div>
      <div class="bench-actions"></div>
    </section>`
  const view = root.querySelector('.trim-view')
  const controls = root.querySelector('.trim-controls')
  const feedback = root.querySelector('[data-feedback]')
  const actions = root.querySelector('.bench-actions')
  const testLabel = root.querySelector('[data-test-label]')

  const occupied = (x, layer) => (fixed.x === x && fixed.layer === layer) ? 'fixed'
    : Object.entries(placement).find(([, spot]) => spot && spot.x === x && spot.layer === layer)?.[0]

  function paint() {
    const check = reviewTrim(placement)
    const tilt = Math.max(-14, Math.min(14, -check.moment * 2.2))
    const locked = passed || testing ? 'disabled' : ''
    const wobble = result && !testing && result.placed && !result.low
    testLabel.textContent = testing ? '잠항 균형 시험 중' : passed ? '시험 통과' : `모멘트 ${check.moment > 0 ? '+' : ''}${check.moment}`
    refresh(view, `
      <div class="trim-sea" data-state="${testing ? 'testing' : passed ? 'pass' : wobble ? 'wobble' : 'idle'}">
        <div class="trim-sub" style="--tilt:${tilt}deg">
          <span class="trim-sail" aria-hidden="true"></span>
          <div class="trim-grid" role="group" aria-label="구획 5칸 × 2층">
            ${['upper', 'lower'].map((layer) => level.columns.map((x) => {
              const who = occupied(x, layer)
              const label = `${columnName(x)} ${layer === 'upper' ? '위층' : '아래층'}`
              if (who === 'fixed') return '<span class="trim-cell fixed" aria-label="선수 소나·장비 (고정, 무거움)">소나·장비</span>'
              return `<button type="button" class="trim-cell" data-action="cell" data-value="${x}:${layer}" data-key="cell-${x}-${layer}" data-drop-trim="${x}:${layer}"
                data-item="${who ?? ''}" aria-label="${label} ${who ? level.items[who].name + ', 누르면 회수' : '빈칸'}" ${locked}>${who ? `<b>${level.items[who].mark}</b><small>${level.items[who].name}</small>` : ''}</button>`
            }).join('')).join('')}
          </div>
        </div>
        <span class="trim-level" aria-hidden="true"></span>
        <div class="trim-ends" aria-hidden="true"><span>선미</span><span>선수</span></div>
      </div>
      <div class="outcomes" aria-label="균형 상태">
        <div data-ok="${!testing && check.placed && check.moment === 0}"><span>트림(앞뒤 기울기)</span><strong>${check.moment === 0 ? '✓ 수평' : check.moment > 0 ? '선수가 숙여짐' : '선미가 처짐'}</strong></div>
        <div data-ok="${!testing && result?.passed === true}"><span>복원성</span><strong>${result && !testing ? (result.low ? '✓ 무게중심 낮음' : '무게중심이 높아 흔들림') : '시험 전'}</strong></div>
      </div>`)
    refresh(controls, `
      <div class="tool-row" role="group" aria-label="배치할 무게">
        ${Object.entries(level.items).map(([id, item]) => `<button type="button" class="tool-button" data-action="tool" data-value="${id}" data-key="tool-${id}" data-drag-trim="${id}" aria-pressed="${tool === id}" ${locked}>
          <span class="tool-shape trim-token">${item.mark}</span><span>${item.name}</span><b>무게 ${item.weight}</b></button>`).join('')}
      </div>`)
    refresh(actions, passed ? '' : `<button type="button" class="button primary" data-action="review" data-key="review" ${check.placed && !testing ? '' : 'disabled'}>${testing ? '시험 중' : '잠항 균형 시험'}</button>`)
  }

  function put(id, x, layer) {
    if (occupied(x, layer)) return
    placement[id] = { x, layer }
    result = null
    feedback.replaceChildren()
    paint()
  }

  function review() {
    testing = true
    paint()
    timer = setTimeout(() => {
      testing = false
      result = reviewTrim(placement)
      if (result.passed) {
        passed = true
        paint()
        finish({ battery: { ...placement.battery }, tank: { ...placement.tank }, side: placement.battery.x === -2 ? 'upper' : 'lower' }, reviewed.size, { title: '잠항 균형 확인' })
        return
      }
      reviewed.add(JSON.stringify(placement))
      pulse(feedback, result.moment !== 0 ? (result.moment > 0 ? '선수 쪽이 무거워요 · 무게를 선미로' : '선미 쪽이 무거워요 · 무게를 선수로') : '축전지가 위층이라 흔들려요 · 아래층으로')
      paint()
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 120 : 900)
  }

  const stop = onAction(root, ({ action, value }) => {
    if (passed || testing) return
    if (action === 'tool') {
      tool = value
      paint()
    } else if (action === 'cell') {
      const [x, layer] = value.split(':')
      const who = occupied(Number(x), layer)
      if (who && who !== 'fixed') {
        placement[who] = null
        tool = who
        result = null
        paint()
      } else put(tool, Number(x), layer)
    } else if (action === 'review') review()
  })
  const stopDrag = placeByDrag(root, {
    items: '[data-drag-trim]',
    targets: '[data-drop-trim]',
    place(source, target) {
      if (passed || testing) return
      const [x, layer] = target.dropTrim.split(':')
      tool = source.dragTrim
      put(source.dragTrim, Number(x), layer)
    },
  })
  paint()
  return () => {
    clearTimeout(timer)
    stop()
    stopDrag()
  }
}
