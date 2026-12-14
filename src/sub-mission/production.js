import { assemblyFor } from './review.js'
import {
  advanceCrane, advanceDrop, carriedPose, craneDock, craneLoads, createCrane, createYard, fastenLoad,
  gripOffset, gripPoint, loosePose, rackPose, releaseLoad, removeLooseLoad, steerCrane, takeHold, winchCrane,
} from '../crane-motion.js'
import { drawCrane, setupCraneCanvas } from './crane-art.js'
import { createCraneSound } from '../crane-sound.js'
import { onAction } from '../ui.js'

const layers = ['하부', '설비', '상부']
const faults = { left: '오른쪽 접합판을 놓침', right: '왼쪽 접합판을 놓침', tilt: '블록이 기울었어요', notch: '상부 홈 방향이 어긋남' }
const arrows = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
const idle = (phase) => phase === 'pickup' || phase === 'retry'

export function mountAssembly({ root, run, finish }) {
  const plan = assemblyFor(run)
  const rig = createCrane()
  const yard = createYard()
  const sound = createCraneSound()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const placed = []
  let phase = 'pickup'
  let orientation = 'upper'
  let pose = rackPose(craneLoads[0])
  let velocity = { x: 0, y: 0, angle: 0 }
  let grip = null
  let fault = null
  let impact = null
  let pointer = null
  let frameId
  let corrections = 0
  let finishAt = 0
  let lastFrame = performance.now()

  root.innerHTML = `
    <section class="crane-bench" aria-label="크레인 조립대">
      <div class="crane-top">
        <div class="crane-load"><span class="load-swatch"></span><strong data-crane-load></strong><span class="crane-joint" hidden></span></div>
        <ol class="crane-steps" aria-label="안착 층" role="list">
          ${layers.map((label, index) => `<li data-layer-index="${index}">${label}</li>`).join('')}
        </ol>
      </div>
      <canvas class="crane-canvas" tabindex="0" aria-label="크레인 조립대. 블록을 잡아 끌고 손을 떼서 놓으세요. 방향키로 좌우와 높이를 조절하고 스페이스로 집거나 놓을 수 있습니다."></canvas>
      <div class="crane-status-bar">
        <span class="crane-alignment"><i aria-hidden="true"></i><span data-crane-alignment></span></span>
        <span class="crane-alert" role="status"></span>
        <button type="button" class="crane-sound" data-action="sound" aria-pressed="false" ${sound.available ? '' : 'hidden'}>효과음</button>
      </div>
      <div class="crane-controls">
        <div class="crane-move-controls" role="group" aria-label="크레인 좌우 이동과 높이">
          <button type="button" class="button crane-move" data-action="left" aria-label="크레인 왼쪽 이동">←</button>
          <button type="button" class="button crane-move" data-action="right" aria-label="크레인 오른쪽 이동">→</button>
          <button type="button" class="button crane-move" data-action="up" aria-label="블록 올리기">↑</button>
          <button type="button" class="button crane-move" data-action="down" aria-label="블록 내리기">↓</button>
        </div>
        <button type="button" class="button crane-aux" data-action="flip" aria-label="상부 블록의 홈 방향 뒤집기" hidden>↔ 방향</button>
        <button type="button" class="button crane-operation" data-action="lift">블록 집기</button>
      </div>
    </section>`
  const canvas = root.querySelector('canvas')
  const bench = root.querySelector('.crane-bench')
  const loadLabel = root.querySelector('[data-crane-load]')
  const jointLabel = root.querySelector('.crane-joint')
  const steps = [...root.querySelectorAll('[data-layer-index]')]
  const alert = root.querySelector('.crane-alert')
  const status = root.querySelector('[data-crane-alignment]')
  const operation = root.querySelector('.crane-operation')
  const flip = root.querySelector('[data-action="flip"]')
  const audioButton = root.querySelector('[data-action="sound"]')
  const moveButtons = [...root.querySelectorAll('.crane-move')]
  let surface = setupCraneCanvas(canvas)

  function currentLoad() {
    return craneLoads[placed.length]
  }

  function syncControls() {
    const index = placed.length
    const load = currentLoad()
    const moving = idle(phase) || phase === 'carry'
    bench.dataset.phase = phase
    bench.dataset.layers = String(index)
    loadLabel.textContent = load ? plan[load.part] : '선체 조립 완료'
    jointLabel.hidden = index !== 2
    jointLabel.textContent = plan.sides[plan.side]
    for (const [number, step] of steps.entries()) {
      step.dataset.state = number < index ? 'placed' : number === index ? 'active' : 'waiting'
      if (number === index) step.setAttribute('aria-current', 'step')
      else step.removeAttribute('aria-current')
    }
    operation.dataset.action = phase === 'carry' ? 'drop' : 'lift'
    operation.textContent = { pickup: '블록 집기', gripping: '집는 중', carry: '블록 놓기', loose: '안착 확인 중', retry: '다시 집기', complete: '안착 완료' }[phase]
    operation.setAttribute('aria-disabled', String(!moving))
    for (const button of moveButtons) {
      const vertical = button.dataset.action === 'up' || button.dataset.action === 'down'
      button.disabled = vertical ? phase !== 'carry' : !moving
    }
    flip.hidden = index !== 2
    flip.disabled = !moving
    flip.setAttribute('aria-pressed', String(orientation === 'lower'))
  }

  function announce(message, warn = false) {
    alert.textContent = message
    alert.dataset.warn = String(warn)
  }

  function nearLoad(x, load) {
    return Math.abs(x - pose.x) < load.width * .43 + 12
  }

  function lowestHook(load) {
    return yard.support.y - load.height - 13
  }

  function aim(x, y) {
    const load = currentLoad()
    if (grip) {
      grip.aimX = x
      grip.aimY = y
      return
    }
    steerCrane(rig, x)
    if (phase === 'carry') winchCrane(rig, y, lowestHook(load))
  }

  function pick(aimX, direct = false) {
    if (!idle(phase)) return
    const load = currentLoad()
    if (!direct && !nearLoad(aimX, load)) {
      announce('집게를 블록 위로', true)
      return
    }
    const offset = gripOffset(pose, load, aimX)
    const point = gripPoint(pose, load, offset)
    grip = {
      start: performance.now(), duration: reduced ? 100 : 165, offset, point,
      fromX: rig.x, fromY: rig.y, aimX: point.x, aimY: craneDock.hoist,
    }
    phase = 'gripping'
    fault = null
    delete bench.dataset.fault
    announce('')
    syncControls()
  }

  function unhook() {
    if (phase !== 'carry') return
    releaseLoad(yard, currentLoad(), pose, velocity, orientation)
    phase = 'loose'
    rig.targetY = craneDock.rest
    impact = null
    syncControls()
  }

  function motion(now, seconds, load) {
    if (grip) {
      const progress = Math.min(1, Math.max(0, (now - grip.start) / grip.duration))
      const eased = progress * progress * (3 - 2 * progress)
      rig.x = grip.fromX + (grip.point.x - grip.fromX) * eased
      rig.y = grip.fromY + (grip.point.y - grip.fromY) * eased
      if (progress === 1) {
        const held = grip
        grip = null
        removeLooseLoad(yard)
        takeHold(rig, pose, load, held.offset)
        phase = 'carry'
        aim(held.aimX, held.aimY)
        velocity = { x: 0, y: 0, angle: 0 }
        sound.play('grip')
        syncControls()
      }
      return
    }

    advanceCrane(rig, seconds, phase === 'carry' ? load : null, orientation, reduced)
    if (phase === 'carry') {
      const next = carriedPose(rig, load)
      const halfSpan = Math.abs(Math.sin(next.angle)) * load.width / 2 + Math.cos(next.angle) * load.height / 2
      const overSupport = Math.abs(next.x - yard.support.x) < load.width / 2 + load.spread + 14
      if (overSupport && rig.targetY > craneDock.hoist) {
        const correction = Math.max(0, next.y + halfSpan - yard.support.y + 8)
        rig.y -= correction
        next.y -= correction
      }
      if (seconds > 0) {
        velocity = { x: (next.x - pose.x) / seconds, y: (next.y - pose.y) / seconds, angle: (next.angle - pose.angle) / seconds }
      }
      pose = next
    } else if (phase === 'loose') {
      const settled = advanceDrop(yard, seconds, load, orientation, plan.side)
      pose = loosePose(yard)
      const strike = yard.drop.strike
      if (strike && (!impact || (strike.id > impact.id && now - impact.at > 170))) {
        if (!impact) sound.play('strike')
        impact = { ...strike, at: now, kind: strike.missed ? 'missed' : 'contact' }
      }
      if (settled) settle(now, settled)
    }
  }

  function settle(now, { pose: landed, issue, precise, strike }) {
    const load = currentLoad()
    if (issue) {
      corrections += 1
      fault = { issue, pose: landed, strike }
      bench.dataset.fault = issue
      announce(faults[issue], true)
      sound.play('missed')
      phase = 'retry'
    } else {
      placed.push({ part: load.part, orientation, precise, pose: landed })
      fastenLoad(yard, landed, load, currentLoad())
      announce(`${layers[placed.length - 1]} ${precise ? '정밀 안착' : '안착'}`)
      sound.play(precise ? 'precise' : 'contact')
      if (placed.length === craneLoads.length) {
        phase = 'complete'
        finishAt = now + 380
      } else {
        phase = 'pickup'
        pose = rackPose(currentLoad())
        orientation = 'upper'
      }
    }
    if (strike) impact = { ...strike, at: now, kind: issue ? 'missed' : precise ? 'precise' : 'contact' }
    syncControls()
  }

  function draw(now) {
    const load = currentLoad()
    const holding = phase === 'carry'
    const hook = holding ? gripPoint(pose, load, rig.grip) : rig
    const centered = holding && Math.abs(pose.x - yard.support.x) + load.spread < load.width / 2 - 5
    const statusText = {
      pickup: nearLoad(rig.x, load ?? craneLoads[0]) ? '집기 가능' : '집게 이동',
      gripping: '집게 내리는 중',
      carry: centered ? '두 접합판 위' : '운반 중',
      loose: '충돌·균형 확인',
      retry: '멈춘 블록 다시 집기',
      complete: '3층 안착',
    }[phase]
    if (status.textContent !== statusText) status.textContent = statusText
    const alignment = centered ? 'ready' : idle(phase) && load && nearLoad(rig.x, load) ? 'pickup' : 'moving'
    if (bench.dataset.alignment !== alignment) bench.dataset.alignment = alignment
    drawCrane(surface, {
      run, phase, pose, placed, load, orientation, targetOrientation: plan.side, support: yard.support,
      hook, trolley: rig.x, centered, fault, reduced, strike: impact && { ...impact, age: (now - impact.at) / 480 },
    })
  }

  function renderFrame(now) {
    const seconds = Math.max(0, Math.min(.045, (now - lastFrame) / 1000))
    lastFrame = now
    if (phase !== 'complete') motion(now, seconds, currentLoad())
    draw(now)
    if (phase === 'complete' && now >= finishAt) {
      finish({
        cards: placed.map(({ part }) => plan[part]),
        layers: placed.map((layer) => ({ ...layer })),
        orientation: plan.sides[orientation],
        precise: placed.filter((layer) => layer.precise).length,
      }, corrections, { title: '링 블록 3층 안착' })
    } else frameId = requestAnimationFrame(renderFrame)
  }

  function activate(action) {
    if (action === 'sound') {
      audioButton.setAttribute('aria-pressed', String(sound.toggle()))
      return
    }
    if (!idle(phase) && phase !== 'carry') return
    if (action === 'lift') pick(rig.x)
    else if (action === 'drop') unhook()
    else if (action === 'flip' && placed.length === 2) {
      orientation = orientation === 'upper' ? 'lower' : 'upper'
      syncControls()
    } else if (action === 'left' || action === 'right') {
      aim(rig.targetX + (action === 'left' ? -24 : 24), rig.targetY)
    } else if (phase === 'carry' && (action === 'up' || action === 'down')) {
      aim(rig.targetX, rig.targetY + (action === 'up' ? -26 : 26))
    }
  }

  function canvasPoint(event) {
    const bounds = canvas.getBoundingClientRect()
    return { x: (event.clientX - bounds.left) / bounds.width * craneDock.width,
      y: (event.clientY - bounds.top) / bounds.height * craneDock.height }
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || (!idle(phase) && phase !== 'carry')) return
    const point = canvasPoint(event)
    const load = currentLoad()
    const angle = pose.angle
    const dx = point.x - pose.x
    const dy = point.y - pose.y
    const onBlock = Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) < load.width / 2 + 13
      && Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle)) < load.height / 2 + 12
    const loading = idle(phase)
    if (loading && onBlock) pick(point.x, true)
    pointer = { id: event.pointerId, start: point, direct: onBlock,
      fromX: grip ? grip.aimX : onBlock ? rig.targetX : point.x,
      fromY: grip ? grip.aimY : rig.targetY }
    canvas.setPointerCapture(event.pointerId)
    canvas.focus({ preventScroll: true })
    if (!onBlock) aim(point.x, rig.targetY)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer?.id) return
    const point = canvasPoint(event)
    aim(pointer.fromX + point.x - pointer.start.x, pointer.fromY + point.y - pointer.start.y)
  })
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pointer?.id) return
    const { direct, start } = pointer
    pointer = null
    const point = canvasPoint(event)
    if (direct && Math.hypot(point.x - start.x, point.y - start.y) > 22) unhook()
  })
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, (event) => { if (event.pointerId === pointer?.id) pointer = null })
  }
  canvas.addEventListener('keydown', (event) => {
    if (arrows[event.key]) {
      event.preventDefault()
      activate(arrows[event.key])
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) activate(phase === 'carry' ? 'drop' : 'lift')
    }
  })
  const stopActions = onAction(root, ({ action }) => activate(action))
  const observer = new ResizeObserver(() => {
    surface = setupCraneCanvas(canvas)
    if (phase === 'complete') draw(performance.now())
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
