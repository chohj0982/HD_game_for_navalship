import { drawQuizzes, quizBonus } from './quizzes.js'
import { chargeCapacity, potionHeight } from './ultimates.js'
import { starterShip } from './fleet.js'

export const ghostInterval = .12
export const runnerBody = { width: 23, height: 39 }
const hitRadius = runnerBody.width / 2
const gravity = 1500
const jumpSpeed = 482
const airJumpSpeed = 426
const coyoteTime = .115
const bufferTime = .12
const tiredAt = 25
const paperFlight = { lead: 245, offset: 155, speed: 165, duration: 3.2 }
const waterSurface = { height: 0, afloat: true }
const standardTuning = {
  pace: 1, drain: 1, groundJump: 1, airJump: 1,
  slideTime: .48, slidePace: 1.05, slideCost: 2, reachX: 24, reachY: 27,
}

export const breaks = {
  lunch: { title: '점심시간', action: '점심 먹기', restore: 36, cost: 3.2 },
  rest: { title: '휴게시간', action: '잠깐 쉬기', restore: 22, cost: 1.8 },
}

export function newRun(course, runner = null, quizzes = drawQuizzes(), ship = starterShip) {
  const tuning = { ...standardTuning, ...runner?.tuning }
  return {
    course, runner, ship, tuning, x: 72, y: 0, vx: course.speed * tuning.pace * .7, vy: 0, time: 0, motionTime: 0,
    floor: course.surfaces[0], jumps: 0, coyote: coyoteTime, buffer: 0, holding: false,
    parts: 0, collected: new Set(), passed: new Set(), shortcuts: new Set(), collisions: 0, falls: 0,
    paperStarts: new Map(),
    charge: 0, potions: new Set(), ultimateUntil: 0, ultimateUses: 0,
    hurt: 0, recovery: 0, safeX: 72, done: false,
    stage: 0, gate: null, handedOff: [], corrections: 0, quizzes, quizAnswers: [],
    energy: 100, breakType: null, breaksTaken: [],
    slide: 0, slideDelay: 0, slideBuffer: 0,
    events: [], ghost: [[72, 0]], nextSample: ghostInterval,
  }
}

export function activeUltimate(run) {
  return run.ultimateUntil > run.motionTime ? run.ship.ultimate : null
}

export function useUltimate(run) {
  if (run.charge < chargeCapacity || activeUltimate(run) || run.done || run.gate !== null || run.breakType || run.recovery > 0) return false
  const power = run.ship.ultimate
  run.charge = 0
  run.ultimateUntil = run.motionTime + power.duration
  run.ultimateUses += 1
  if (power.restore) run.energy = Math.min(100, run.energy + power.restore)
  if (power.impulse) {
    run.vy = power.impulse
    run.floor = null
    run.jumps = 1
    run.coyote = 0
    run.buffer = 0
    run.slide = 0
    run.slideBuffer = 0
  }
  run.events.push('ultimate')
  return true
}

export function obstacleX(obstacle, time) {
  return obstacle.swing ? obstacle.x + Math.sin(time * 2 * Math.PI / obstacle.period) * obstacle.swing : obstacle.x
}

export function obstacleBottom(obstacle, time) {
  return obstacle.bottom + (obstacle.lift ? Math.sin(time * 2 * Math.PI / obstacle.period + Math.PI / 3) * obstacle.lift : 0)
}

export function obstaclePosition(run, obstacle) {
  if (obstacle.kind !== 'paper') {
    return { x: obstacleX(obstacle, run.motionTime), bottom: obstacleBottom(obstacle, run.motionTime) }
  }
  const start = run.paperStarts.get(obstacle)
  if (run.stage !== 0 || start === undefined) return null
  const age = run.motionTime - start
  if (age > paperFlight.duration) return null
  return {
    x: obstacle.x + paperFlight.offset - age * paperFlight.speed,
    bottom: obstacle.bottom + Math.sin(age * 10) * 2.5,
    age,
  }
}

function releasePapers(run) {
  if (run.stage !== 0) return
  for (const obstacle of run.course.hazards) {
    if (obstacle.kind === 'paper' && !run.paperStarts.has(obstacle) && run.x >= obstacle.x - paperFlight.lead) {
      run.paperStarts.set(obstacle, run.motionTime)
    }
  }
}

export function queueJump(run) {
  if (run.done || run.gate !== null || run.breakType || run.recovery > 0) return
  run.holding = true
  run.buffer = bufferTime
}

export function releaseJump(run) {
  run.holding = false
}

export function startSlide(run) {
  if (run.done || run.gate !== null || run.breakType || run.recovery > 0 || !run.floor || run.slideDelay > 0) return false
  run.slide = run.tuning.slideTime
  run.slideDelay = run.slide + .21
  run.slideBuffer = 0
  run.buffer = 0
  spendEnergy(run, run.tuning.slideCost)
  run.events.push('slide')
  return true
}

export function queueSlide(run) {
  if (run.done || run.gate !== null || run.breakType || run.recovery > 0 || run.slideDelay > 0) return false
  if (run.floor) return startSlide(run)
  run.slideBuffer = .14
  return true
}

export function isSliding(run) {
  return run.slide > 0 && Boolean(run.floor)
}

export function jumpsLeft(run) {
  if (run.recovery > 0) return 0
  const used = run.floor || run.coyote > 0 ? 0 : Math.max(1, run.jumps)
  return Math.max(0, 2 - used)
}

function jump(run) {
  if (!run.buffer || !jumpsLeft(run)) return
  const grounded = run.floor || run.coyote > 0
  run.jumps = grounded ? 1 : 2
  run.vy = grounded ? jumpSpeed * run.tuning.groundJump : airJumpSpeed * run.tuning.airJump
  run.floor = null
  run.slide = 0
  run.coyote = 0
  run.buffer = 0
  run.events.push(grounded ? 'jump' : 'air')
}

function hitSurface(run, previousY) {
  let landing = null
  if (run.vy > 0) return landing
  for (const floor of run.course.surfaces) {
    if (run.x + hitRadius < floor.start || run.x - hitRadius > floor.end) continue
    if (previousY + .02 < floor.height || run.y > floor.height) continue
    if (!landing || floor.height > landing.height) landing = floor
  }
  return landing
}

function settle(run, floor, wasGrounded) {
  run.y = floor.height
  run.vy = 0
  run.floor = floor
  run.coyote = coyoteTime
  run.jumps = 0
  if (!wasGrounded) run.events.push('land')
  if (floor.fast && !run.shortcuts.has(floor)) {
    run.shortcuts.add(floor)
    run.events.push('shortcut')
  }
  if (!floor.afloat && floor.height === 0 && run.x > floor.start + 25 && run.x + 125 < floor.end) {
    const drivenOver = run.course.hazards.some((obstacle) => {
      const position = obstaclePosition(run, obstacle)
      return position && Math.abs(position.x - run.x) < 133
    })
    if (!drivenOver) run.safeX = run.x
  }
}

function collect(run) {
  const { reachX, reachY } = run.tuning
  for (const [index, part] of run.course.bolts.entries()) {
    if (run.collected.has(index) || Math.abs(run.x - part.x) > reachX || Math.abs(run.y + 22 - part.y) > reachY) continue
    run.collected.add(index)
    run.parts += part.value
    run.events.push('bolt')
  }
}

function collectPotions(run) {
  if (run.charge === chargeCapacity) return
  for (const [index, potion] of (run.course.potions ?? []).entries()) {
    if (run.potions.has(index) || Math.abs(run.x - potion.x) > 24 || Math.abs(run.y + 23 - potionHeight(potion, run.motionTime)) > 28) continue
    run.potions.add(index)
    run.charge += 1
    run.events.push(run.charge === chargeCapacity ? 'charge-ready' : 'charge')
    if (run.charge === chargeCapacity) return
  }
}

function collide(run, power) {
  if (run.hurt > 0) return
  const height = isSliding(run) ? 17 : runnerBody.height
  for (const [index, obstacle] of run.course.hazards.entries()) {
    if (run.passed.has(index)) continue
    const position = obstaclePosition(run, obstacle)
    if (!position || run.y + height < position.bottom || run.y > position.bottom + obstacle.height - 2) continue
    if (Math.abs(run.x - position.x) >= obstacle.width / 2 + hitRadius - 3) continue
    run.passed.add(index)
    if (power?.id === 'phase') continue
    if (power?.id === 'guard') {
      run.ultimateUntil = run.motionTime
      run.events.push('ultimate-guard')
      break
    }
    run.collisions += 1
    run.hurt = .78
    run.vx *= .62
    spendEnergy(run, 11)
    run.events.push('hit')
    break
  }
}

function spendEnergy(run, amount) {
  const wasTired = run.energy < tiredAt
  run.energy = Math.max(0, run.energy - amount)
  if (!wasTired && run.energy < tiredAt) run.events.push('fatigue')
}

function updateGhost(run) {
  while (run.time >= run.nextSample) {
    run.ghost.push([Math.round(run.x), Math.round(run.y), Number(isSliding(run))])
    run.nextSample += ghostInterval
  }
}

function handOff(run) {
  run.slideBuffer = 0
  run.handedOff.push(run.stage)
  if (run.stage === run.course.stops.length - 1) {
    run.done = true
    run.events.push('finish')
  } else {
    const completed = run.stage
    run.stage += 1
    run.safeX = run.x
    run.events.push('handoff')
    if (completed === 1 || completed === 2) {
      run.breakType = completed === 1 ? 'lunch' : 'rest'
      run.holding = false
      run.buffer = 0
      run.events.push('break-stop')
    }
  }
}

export function chooseBreak(run, take) {
  const type = run.breakType
  if (!type) return false
  run.breakType = null
  if (take) {
    const { restore, cost } = breaks[type]
    const gained = Math.min(restore, 100 - run.energy)
    run.energy += gained
    run.time += cost
    run.breaksTaken.push({ type, gained, cost })
    updateGhost(run)
    run.events.push('recharged')
  }
  return true
}

export function answerGate(run, value) {
  if (run.gate === null || run.done) return false
  const quiz = run.quizzes[run.gate]
  let quizEvent
  if (quiz) {
    const choice = quiz.choices.find((option) => option.value === value)
    if (!choice) return false
    const correct = choice.value === quiz.answer
    run.quizAnswers.push({ stage: run.gate, quiz, choice, correct })
    if (correct) run.parts += quizBonus
    quizEvent = correct ? 'quiz-right' : 'quiz-miss'
  } else if (value !== (run.course.lampOn ? 'normal' : 'different')) {
    run.corrections += 1
    run.time += 1.2
    updateGhost(run)
    return false
  }
  run.gate = null
  handOff(run)
  if (quizEvent) run.events.push(quizEvent)
  return true
}

export function tickRun(run, seconds) {
  if (run.done || run.gate !== null || run.breakType) return
  run.time += seconds
  run.motionTime += seconds
  if (run.recovery > 0) {
    run.recovery = Math.max(0, run.recovery - seconds)
    if (run.recovery === 0) {
      run.x = run.safeX
      run.vy = 0
      run.y = 0
      run.vx = run.course.speed * run.tuning.pace * .61
      run.jumps = 0
      run.floor = run.course.surfaces.find((floor) => floor.height === 0 && run.x >= floor.start && run.x <= floor.end)
      run.coyote = coyoteTime
      run.hurt = .48
    }
    updateGhost(run)
    return
  }

  jump(run)
  run.buffer = Math.max(0, run.buffer - seconds)
  run.hurt = Math.max(0, run.hurt - seconds)
  run.slide = Math.max(0, run.slide - seconds)
  run.slideDelay = Math.max(0, run.slideDelay - seconds)
  run.slideBuffer = Math.max(0, run.slideBuffer - seconds)
  const power = activeUltimate(run)
  const parcel = run.stage === 2 ? .96 : 1
  const stamina = .88 + .12 * Math.min(1, run.energy / tiredAt)
  const pace = run.course.speed * run.tuning.pace * parcel * stamina * (run.floor?.fast ? 1.24 : 1)
    * (run.hurt ? .64 : 1) * (isSliding(run) ? run.tuning.slidePace : 1) * (power?.pace ?? 1)
  const drain = (run.course.staminaRate ?? 1) * run.tuning.drain
  spendEnergy(run, seconds * drain * (2.2 + (run.floor?.fast ? .58 : 0) + (run.stage === 2 ? .63 : 0)))
  run.vx += (pace - run.vx) * (1 - Math.exp(-7 * seconds))
  run.x += run.vx * seconds
  releasePapers(run)
  const previousY = run.y
  const wasGrounded = Boolean(run.floor)
  run.vy -= gravity * (!run.holding && run.vy > 0 ? 1.58 : 1) * seconds
  run.y += run.vy * seconds
  const floor = hitSurface(run, previousY) ?? (power?.id === 'dive' && run.y <= 0 ? waterSurface : null)
  if (floor) {
    settle(run, floor, wasGrounded)
    if (run.slideBuffer > 0) startSlide(run)
  } else {
    run.floor = null
    run.coyote = Math.max(0, run.coyote - seconds)
  }
  collide(run, power)
  collect(run)
  collectPotions(run)
  if (run.y < -92) {
    run.falls += 1
    run.recovery = .55
    run.buffer = 0
    run.holding = false
    run.slideBuffer = 0
    spendEnergy(run, 15)
    run.events.push('fall')
  }
  const stop = run.course.stops?.[run.stage]
  if (stop !== undefined && run.x >= stop && run.recovery === 0) {
    run.x = stop
    run.gate = run.stage
    run.buffer = 0
    run.holding = false
    run.slideBuffer = 0
    run.events.push('gate')
  } else if (!run.course.stops && run.x >= run.course.length) {
    run.done = true
    run.events.push('finish')
  }
  updateGhost(run)
}

export function ghostPosition(ghost, elapsed) {
  const index = elapsed / ghostInterval
  const from = ghost?.[Math.floor(index)]
  const to = ghost?.[Math.ceil(index)]
  if (!from || !to) return null
  const t = index % 1
  return { x: from[0] + (to[0] - from[0]) * t, y: from[1] + (to[1] - from[1]) * t, slide: Boolean(from[2]) }
}
