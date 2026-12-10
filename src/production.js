import { assemblyFor } from './review.js'
import { advanceCrane, canLift, craneDock, craneLoads, createCrane, reviewCraneDrop, steerCrane } from './crane-motion.js'
import { craneEmptyHook, craneHeight, craneHoist, craneLayerHeight, drawCrane, setupCraneCanvas } from './crane-art.js'
import { createCraneSound } from './crane-sound.js'
import { onAction } from './ui.js'

const dockHints = { left: '왼쪽 접합부 오차', right: '오른쪽 접합부 오차', notch: '접합 홈 방향 오차' }
const layerNames = ['하부', '설비', '상부']
const operationLabels = { pickup: '블록 집기', gripping: '집는 중', lifting: '인양 중', carry: '블록 놓기', dropping: '안착 중', complete: '안착 완료' }
const feedbackTime = 460
const overBerth = ({ x, y }) => Math.abs(x - craneDock.target) < .23 && y >= .55 && y <= .93

export function mountAssembly({ root, run, finish }) {
  const plan = assemblyFor(run)
  const crane = createCrane()
  const sound = createCraneSound()
  const placed = []
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let phase = 'pickup'
  let steady = reduce
  let orientation = 'upper'
  let blockX = crane.trolley
  let blockY = craneHoist
  let flight = null
  let failure = null
  let impact = null
  let revisions = 0
  let pointer = null
  let pendingDrop = null
  let frameId
  let previousTime = performance.now()

  root.innerHTML = `
    <section class="crane-bench" aria-label="크레인 조립대">
      <div class="crane-top">
        <div class="crane-load"><span class="load-swatch"></span><strong data-crane-load></strong><span class="crane-joint" hidden></span></div>
        <ol class="crane-steps" aria-label="안착 층" role="list">
          ${layerNames.map((label, index) => `<li data-layer-index="${index}">${label}</li>`).join('')}
        </ol>
      </div>
      <canvas class="crane-canvas" tabindex="0" aria-label="크레인 조립대. 블록을 잡아 조립대로 끌어 놓으세요. 방향키로 이동하고, 스페이스로 집거나 놓을 수도 있습니다."></canvas>
      <div class="crane-status-bar">
        <span class="crane-alignment"><i aria-hidden="true"></i><span data-crane-alignment></span></span>
        <span class="crane-alert" role="status"></span>
        <button type="button" class="crane-sound" data-action="sound" aria-pressed="false" ${sound.available ? '' : 'hidden'}>효과음</button>
      </div>
      <div class="crane-controls">
        <div class="crane-move-controls" role="group" aria-label="크레인 이동">
          <button type="button" class="button crane-move" data-action="left" aria-label="크레인 왼쪽 이동">←</button>
          <button type="button" class="button crane-move" data-action="right" aria-label="크레인 오른쪽 이동">→</button>
        </div>
        <div class="crane-aux-controls">
          <button type="button" class="button crane-aux" data-action="steady" aria-pressed="false">안정화</button>
          <button type="button" class="button crane-aux" data-action="flip" aria-label="블록 홈 방향 뒤집기" hidden>↻ 방향</button>
        </div>
        <button type="button" class="button crane-operation" data-action="lift">블록 집기</button>
      </div>
    </section>`
  const canvas = root.querySelector('canvas')
  const bench = root.querySelector('.crane-bench')
  const loadLabel = root.querySelector('[data-crane-load]')
  const jointLabel = root.querySelector('.crane-joint')
  const steps = [...root.querySelectorAll('[data-layer-index]')]
  const alert = root.querySelector('.crane-alert')
  const alignmentLabel = root.querySelector('[data-crane-alignment]')
  const operation = root.querySelector('[data-action="lift"]')
  const stabilize = root.querySelector('[data-action="steady"]')
  const flip = root.querySelector('[data-action="flip"]')
  const audioButton = root.querySelector('[data-action="sound"]')
  const moveButtons = root.querySelectorAll('.crane-move')
  let surface = setupCraneCanvas(canvas)

  function syncControls() {
    const index = placed.length
    const load = craneLoads[index]
    loadLabel.textContent = load ? plan[load.part] : '선체 조립 완료'
    jointLabel.hidden = index !== 2
    jointLabel.textContent = plan.sides[plan.side]
    steps.forEach((step, number) => {
      step.dataset.state = number < index ? 'placed' : number === index ? 'active' : 'waiting'
      if (number === index) step.setAttribute('aria-current', 'step')
      else step.removeAttribute('aria-current')
    })
    const moving = phase === 'pickup' || phase === 'carry'
    bench.dataset.phase = phase
    bench.dataset.layers = String(index)
    operation.dataset.action = phase === 'carry' ? 'drop' : 'lift'
    operation.textContent = operationLabels[phase]
    operation.setAttribute('aria-disabled', String(!moving))
    moveButtons.forEach((button) => { button.disabled = !moving })
    stabilize.setAttribute('aria-pressed', String(steady))
    stabilize.disabled = !moving
    flip.hidden = index !== 2
    flip.disabled = phase !== 'carry'
  }

  function announce(message, warn = false) {
    alert.textContent = message
    alert.dataset.warn = String(warn)
  }

  function beginFlight(next, now, duration, fromX, toX, fromY, toY, judgement) {
    phase = next
    flight = { start: now, duration: reduce ? Math.round(duration * .45) : duration, fromX, toX, fromY, toY, judgement }
    syncControls()
  }

  function renderFrame(now) {
    const delta = Math.max(0, Math.min(.045, (now - previousTime) / 1000))
    previousTime = now
    const load = craneLoads[placed.length]
    const approaching = Boolean(pendingDrop || (pointer?.direct && overBerth(pointer.point)))

    if (flight) {
      const progress = Math.max(0, Math.min(1, (now - flight.start) / flight.duration))
      const eased = phase === 'gripping' ? progress * progress * (3 - 2 * progress)
        : phase === 'dropping' ? progress ** 1.65 : 1 - (1 - progress) ** 2
      blockX = flight.fromX + (flight.toX - flight.fromX) * eased
      blockY = flight.fromY + (flight.toY - flight.fromY) * eased
      if (progress === 1) settleFlight(now)
    } else {
      blockX = advanceCrane(crane, delta, phase === 'carry' ? load : null, steady)
      const controlledHeight = phase === 'carry' && approaching ? craneHeight(placed.length) - .065 : craneHoist
      blockY += (controlledHeight - blockY) * (1 - Math.exp(-delta * 12))
      if (phase === 'carry' && pendingDrop && (Math.abs(blockX - crane.target) < .02 || now >= pendingDrop.deadline)) {
        activate('drop')
      }
    }

    const judgement = phase === 'carry' ? reviewCraneDrop(load, blockX, orientation, plan.side) : flight?.judgement
    const atPickup = phase === 'pickup' && canLift(crane)
    const alignment = atPickup ? 'pickup' : judgement?.issue === null ? 'ready' : 'moving'
    const label = atPickup ? '집기 범위'
      : alignment === 'ready' && approaching && pointer?.direct ? '손 떼서 안착'
      : judgement?.precise ? '정밀 안착 범위'
      : alignment === 'ready' ? '안착 범위'
      : judgement?.issue === 'notch' ? '홈 방향 확인'
      : phase === 'complete' ? '3층 안착' : '크레인 이동'
    if (bench.dataset.alignment !== alignment || alignmentLabel.textContent !== label) {
      bench.dataset.alignment = alignment
      alignmentLabel.textContent = label
    }
    if (impact && now - impact.at >= feedbackTime) impact = null
    paint(judgement, impact && { ...impact, progress: (now - impact.at) / feedbackTime }, approaching)
    if (phase !== 'complete' || impact) {
      frameId = requestAnimationFrame(renderFrame)
    } else {
      finish({
        cards: placed.map(({ part }) => plan[part]),
        layers: placed.map((layer) => ({ ...layer })),
        orientation: plan.sides[orientation],
        precise: placed.filter((layer) => layer.precise).length,
      }, revisions, { title: '선체 3층 안착' })
    }
  }

  function paint(judgement, landing, approaching) {
    drawCrane(surface, {
      trolley: crane.trolley, blockX, blockY, placed, orientation, targetOrientation: plan.side,
      canLift: canLift(crane), phase, failure, judgement, landing, reduce, approaching,
      theme: run.theme, device: run.device, design: run.design,
    })
  }

  function settleFlight(now) {
    const finished = flight
    flight = null
    if (phase === 'gripping') {
      sound.play('grip')
      beginFlight('lifting', now, 225, finished.toX, crane.trolley, finished.toY, craneHoist)
      return
    }
    if (phase === 'lifting') {
      phase = 'carry'
      syncControls()
      return
    }
    const { issue, precise } = finished.judgement
    const kind = issue ? 'missed' : precise ? 'precise' : 'contact'
    impact = { kind, at: now, position: finished.toX, layer: placed.length }
    sound.play(kind)
    if (issue) {
      failure = { issue, position: finished.toX }
      revisions += 1
      bench.dataset.fault = issue
      announce(dockHints[issue], true)
      beginFlight('lifting', now, 185, finished.toX, finished.toX, finished.toY, craneHoist)
      return
    }

    failure = null
    delete bench.dataset.fault
    placed.push({ part: craneLoads[placed.length].part, orientation, precise })
    announce(`${layerNames[placed.length - 1]} ${precise ? '정밀 안착' : '안착'}`)
    phase = placed.length === craneLoads.length ? 'complete' : 'pickup'
    orientation = phase === 'complete' ? orientation : 'upper'
    syncControls()
  }

  function steer(position) {
    if (phase !== 'pickup' && phase !== 'carry') return
    pendingDrop = null
    steerCrane(crane, position)
    if (failure) {
      failure = null
      delete bench.dataset.fault
      announce('')
    }
  }

  function activate(action) {
    if (action === 'sound') {
      audioButton.setAttribute('aria-pressed', String(sound.toggle()))
      return
    }
    if (phase !== 'pickup' && phase !== 'carry') return
    if (action === 'left') steer(crane.target - .035)
    if (action === 'right') steer(crane.target + .035)
    if (action === 'steady') {
      steady = !steady
      stabilize.setAttribute('aria-pressed', String(steady))
    }
    if (action === 'flip' && phase === 'carry' && placed.length === 2) {
      orientation = orientation === 'upper' ? 'lower' : 'upper'
      failure = null
      delete bench.dataset.fault
      announce('')
    }
    if (action === 'lift' && phase === 'pickup') {
      if (!canLift(crane)) {
        announce('집게를 적재대 위로', true)
        return
      }
      announce('')
      beginFlight('gripping', performance.now(), 205, crane.trolley, craneDock.pickup, craneEmptyHook, craneHeight(0))
    }
    if (action === 'drop' && phase === 'carry') {
      pendingDrop = null
      const load = craneLoads[placed.length]
      const judgement = reviewCraneDrop(load, blockX, orientation, plan.side)
      const targetHeight = craneHeight(placed.length)
      const duration = Math.max(120, 310 * (targetHeight - blockY) / (targetHeight - craneHoist))
      beginFlight('dropping', performance.now(), duration, blockX, blockX, blockY, targetHeight, judgement)
    }
  }

  function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect()
    return { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height }
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || (phase !== 'carry' && phase !== 'pickup')) return
    const point = canvasPoint(event)
    const load = craneLoads[placed.length]
    const loading = phase === 'pickup'
    const center = loading ? craneDock.pickup : blockX
    const top = loading ? craneHeight(0) : blockY
    const onBlock = Math.abs(point.x - center) <= load.width / 2 && point.y >= top - .025 && point.y <= top + craneLayerHeight
    const direct = onBlock && (!loading || canLift(crane))
    pendingDrop = null
    pointer = { id: event.pointerId, origin: point, point, direct, layer: placed.length, offset: direct ? point.x - center : 0 }
    canvas.setPointerCapture(event.pointerId)
    canvas.focus({ preventScroll: true })
    if (direct && loading) activate('lift')
    else if (!direct) steer(point.x)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer?.id) return
    pointer.point = canvasPoint(event)
    const aim = pointer.point.x - pointer.offset
    if (pointer.direct && flight && phase !== 'dropping') steerCrane(crane, aim)
    else steer(aim)
  })
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pointer?.id) return
    const gesture = pointer
    pointer = null
    const point = canvasPoint(event)
    const moved = Math.hypot(point.x - gesture.origin.x, point.y - gesture.origin.y) > .05
    const holding = phase === 'carry' || phase === 'gripping' || phase === 'lifting'
    if (!gesture.direct || !moved || !overBerth(point) || !holding || gesture.layer !== placed.length) return
    steerCrane(crane, point.x - gesture.offset)
    pendingDrop = { deadline: performance.now() + (phase === 'carry' ? 580 : 920) }
  })
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, (event) => { if (event.pointerId === pointer?.id) pointer = null })
  }
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      activate(event.key === 'ArrowLeft' ? 'left' : 'right')
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) activate(phase === 'carry' ? 'drop' : 'lift')
    }
  })
  const stopActions = onAction(root, ({ action }) => activate(action))

  const observer = new ResizeObserver(() => {
    surface = setupCraneCanvas(canvas)
    if (phase === 'complete' && !impact) paint()
  })
  observer.observe(canvas)
  syncControls()
  frameId = requestAnimationFrame(renderFrame)
  return () => {
    cancelAnimationFrame(frameId)
    observer.disconnect()
    stopActions()
    sound.close()
  }
}
