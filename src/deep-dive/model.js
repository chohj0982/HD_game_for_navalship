// 딥 다이브 러너 규칙. 도크 점프(src/dock-jump/model.js)의 흐름(인계 지점·게이트·휴식·유령 기록)을 잠수함에 맞게 옮겼다.
import { seabedAt } from './courses.js'
import { capsuleDepth, chargeCapacity, ultimateDuration, ultimateFor } from './ultimates.js'

export const ghostInterval = .12
export const subBody = { length: 92, height: 20 }
const rise = 430
const sink = 190
const drag = 2.3
const maxVertical = 185
const surfaceLimit = 10
const tiredAt = 25
export const pingWarn = .9

export const breaks = {
  snorkel: { title: '스노클 충전', action: '스노클로 충전하기', restore: 36, cost: 3.2, note: '디젤 발전기로 축전지를 채워요. 수면 가까이 머무는 시간이 늘어요.' },
  charge: { title: '정박 점검', action: '잠시 점검하기', restore: 22, cost: 1.8, note: '승조원이 장비를 점검하는 동안 축전지를 조금 채워요.' },
}

const standardTuning = { pace: 1, drain: 1, quietPace: .62, quietNoise: .45, rise: 1, reach: 30 }

export function newRun(course, sub = null) {
  const tuning = { ...standardTuning, ...sub?.tuning }
  return {
    course, sub, tuning, x: 90, depth: 70, vd: 0, vx: course.speed * .7, time: 0, motionTime: 0,
    holding: false, quiet: false, parts: 0, buoys: 0, collected: new Set(), gotBuoys: new Set(), passed: new Set(),
    rings: new Map(), ringMisses: 0, pinged: new Set(), detections: 0, evasions: 0, exposures: 0, groundings: 0, collisions: 0,
    hurt: 0, done: false, stage: 0, gate: null, handedOff: [], corrections: 0,
    energy: 100, breakType: null, breaksTaken: [], noise: 1,
    events: [], ghost: [[90, 70]], nextSample: ghostInterval,
    charge: 0, capsules: new Set(), power: null, ultimateUses: 0, grazes: 0, silentEvasions: 0,
  }
}

/** 지금 켜져 있는 궁극기 효과(없으면 null) */
export function activePower(run) {
  return run.power && run.motionTime < run.power.endsAt ? run.power.effect : null
}

export function ultimateLeft(run) {
  return run.power ? Math.max(0, run.power.endsAt - run.motionTime) : 0
}

/** 캡슐 3개가 차 있으면 궁극기를 켠다. */
export function activateUltimate(run) {
  if (run.charge < chargeCapacity || activePower(run) || !canSteer(run)) return false
  const effect = ultimateFor(run.sub)
  run.charge = 0
  run.ultimateUses += 1
  run.power = { effect, endsAt: run.motionTime + ultimateDuration }
  if (effect.restore) run.energy = Math.min(100, run.energy + effect.restore)
  run.events.push('ultimate')
  return true
}

export function hazardBottom(hazard, time) {
  return hazard.bottom + (hazard.bob ? Math.sin(time * 2 * Math.PI / hazard.period) * hazard.bob : 0)
}

export function setHolding(run, holding) {
  run.holding = Boolean(holding) && canSteer(run)
}

export function setQuiet(run, quiet) {
  if (!canSteer(run) && quiet) return
  if (run.quiet !== Boolean(quiet)) run.events.push(quiet ? 'quiet-on' : 'quiet-off')
  run.quiet = Boolean(quiet)
}

function canSteer(run) {
  return !run.done && run.gate === null && !run.breakType
}

/** 현재 소음 지수(0~1). 정숙 항주는 줄이고, 변온층 아래에서는 수면의 소나가 덜 듣는다. */
export function noiseLevel(run) {
  if (activePower(run)?.silent) return .05
  const [, layerBottom] = run.course.thermo
  let noise = .35 + .65 * Math.min(1, run.vx / run.course.speed)
  if (run.quiet) noise *= run.tuning.quietNoise
  if (run.depth > layerBottom) noise *= .5
  return Math.min(1, noise)
}

export function inLayer(run) {
  const [top, bottom] = run.course.thermo
  return run.depth >= top && run.depth <= bottom
}

function spendEnergy(run, amount) {
  const wasTired = run.energy < tiredAt
  run.energy = Math.max(0, run.energy - amount)
  if (!wasTired && run.energy < tiredAt) run.events.push('fatigue')
}

function updateGhost(run) {
  while (run.time >= run.nextSample) {
    run.ghost.push([Math.round(run.x), Math.round(run.depth), Number(run.quiet)])
    run.nextSample += ghostInterval
  }
}

/** 다음 핑까지 남은 시간(초). */
export function pingCountdown(ping, time) {
  const t = (time + ping.phase) % ping.period
  return ping.period - t
}

function pingIndex(ping, time) {
  return Math.floor((time + ping.phase) / ping.period)
}

function listen(run, previousTime) {
  for (const [index, ping] of run.course.pings.entries()) {
    if (Math.abs(run.x - ping.x) > ping.range) continue
    const before = pingIndex(ping, previousTime)
    const now = pingIndex(ping, run.motionTime)
    if (now === before) continue
    const key = `${index}:${now}`
    if (run.pinged.has(key)) continue
    run.pinged.add(key)
    const power = activePower(run)
    if (power?.silent) {
      run.evasions += 1
      run.silentEvasions += 1
      run.parts += 1 + (power.evadeBonus ?? 0)
      run.events.push('silent-evade')
    } else if (noiseLevel(run) > .6 && run.hurt <= 0) {
      run.detections += 1
      run.time += 1.4
      spendEnergy(run, 8)
      run.hurt = .5
      run.events.push('detected')
    } else {
      run.evasions += 1
      run.parts += 1
      run.events.push('evaded')
    }
  }
}

function collide(run) {
  if (run.hurt > 0) return
  const half = subBody.length / 2
  const top = run.depth - subBody.height / 2
  const bottom = run.depth + subBody.height / 2
  for (const [index, hazard] of run.course.hazards.entries()) {
    if (run.passed.has(index)) continue
    if (Math.abs(run.x - hazard.x) >= hazard.width / 2 + half - 8) continue
    const hazardBottomNow = hazard.kind === 'rock' ? seabedAt(run.course, hazard.x) + 40 : hazardBottom(hazard, run.motionTime)
    if (bottom < hazard.top + 4 || top > hazardBottomNow - 4) continue
    run.passed.add(index)
    if (activePower(run)?.guard) {
      run.grazes += 1
      run.parts += 1
      run.events.push('graze')
      continue
    }
    run.collisions += 1
    run.hurt = .8
    run.vx *= .6
    spendEnergy(run, 10)
    run.events.push('hit')
    return
  }
}

function collectCapsules(run) {
  if (run.charge >= chargeCapacity) return
  for (const [index, capsule] of (run.course.capsules ?? []).entries()) {
    if (run.capsules.has(index) || Math.abs(run.x + 20 - capsule.x) > 44 || Math.abs(run.depth - capsuleDepth(capsule, run.motionTime)) > 34) continue
    run.capsules.add(index)
    run.charge += 1
    run.events.push(run.charge === chargeCapacity ? 'charge-ready' : 'charge')
    if (run.charge >= chargeCapacity) return
  }
}

function collect(run) {
  collectCapsules(run)
  const reach = run.tuning.reach
  for (const [index, part] of run.course.bolts.entries()) {
    if (run.collected.has(index) || Math.abs(run.x + 30 - part.x) > reach + 18 || Math.abs(run.depth - part.depth) > reach) continue
    run.collected.add(index)
    run.parts += part.value
    run.events.push('bolt')
  }
  for (const [index, buoy] of run.course.buoys.entries()) {
    if (run.gotBuoys.has(index) || Math.abs(run.x + 20 - buoy.x) > 52 || Math.abs(run.depth - buoy.depth) > 36) continue
    run.gotBuoys.add(index)
    run.buoys += 1
    run.parts += 2
    run.events.push('buoy')
  }
  for (const [index, ring] of run.course.rings.entries()) {
    if (run.rings.has(index) || run.x < ring.x) continue
    const hit = Math.abs(run.depth - ring.depth) <= 30
    run.rings.set(index, hit ? 'hit' : 'miss')
    if (hit) {
      run.parts += 3
      run.events.push('ring')
    } else {
      run.ringMisses += 1
      run.time += .8
      run.events.push('ring-miss')
    }
  }
}

function handOff(run) {
  run.handedOff.push(run.stage)
  if (run.stage === run.course.stops.length - 1) {
    run.done = true
    run.holding = false
    run.events.push('finish')
    return
  }
  const completed = run.stage
  run.stage += 1
  run.events.push('handoff')
  if (completed === 1 || completed === 2) {
    run.breakType = completed === 1 ? 'snorkel' : 'charge'
    run.holding = false
    run.events.push('break-stop')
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

/** 게이트 정답: 상세설계는 요구서의 선미 타 형식, 시운전은 이번 항주의 탐지 횟수로 정한다. */
export function expectedAnswer(run) {
  if (run.gate === 1) return run.course.tail
  return run.detections === 0 ? 'normal' : 'different'
}

export function answerGate(run, value) {
  if (run.gate === null || run.done) return false
  if (value !== expectedAnswer(run)) {
    run.corrections += 1
    run.time += 1.2
    updateGhost(run)
    return false
  }
  run.gate = null
  handOff(run)
  return true
}

export function tickRun(run, seconds) {
  if (run.done || run.gate !== null || run.breakType) return
  const previousTime = run.motionTime
  run.time += seconds
  run.motionTime += seconds
  run.hurt = Math.max(0, run.hurt - seconds)
  const stamina = .86 + .14 * Math.min(1, run.energy / tiredAt)
  const power = activePower(run)
  if (run.power && !power) {
    run.power = null
    run.events.push('ultimate-end')
  }
  const pace = run.course.speed * run.tuning.pace * stamina * (run.hurt > .3 ? .64 : 1) * (run.quiet ? run.tuning.quietPace : 1) * (power?.pace ?? 1)
  if (!power?.noDrain) spendEnergy(run, seconds * run.tuning.drain * (run.quiet ? 1.2 : 2.1))
  run.vx += (pace - run.vx) * (1 - Math.exp(-5 * seconds))
  run.x += run.vx * seconds

  const accel = run.holding ? -rise * run.tuning.rise : sink
  run.vd += accel * seconds
  run.vd *= Math.exp(-drag * seconds)
  run.vd = Math.max(-maxVertical, Math.min(maxVertical, run.vd))
  run.depth += run.vd * seconds

  if (run.depth < surfaceLimit) {
    run.depth = surfaceLimit
    if (run.vd < 0) run.vd = 40
    if (run.hurt <= 0 && run.stage > 0) {
      run.exposures += 1
      run.time += 1
      run.hurt = .7
      run.events.push('exposed')
    }
  }
  const floor = seabedAt(run.course, run.x) - subBody.height / 2 - 2
  if (run.depth > floor) {
    run.depth = floor
    run.vd = -110
    if (run.hurt <= 0) {
      run.groundings += 1
      run.hurt = .7
      spendEnergy(run, 10)
      run.events.push('ground')
    }
  }
  run.noise = noiseLevel(run)
  collide(run)
  collect(run)
  listen(run, previousTime)

  const stop = run.course.stops[run.stage]
  if (stop !== undefined && run.x >= stop) {
    run.x = stop
    if (run.stage === 1 || run.stage === 3) {
      run.gate = run.stage
      run.holding = false
      run.quiet = false
      run.events.push('gate')
    } else handOff(run)
  }
  updateGhost(run)
}

export function ghostPosition(ghost, elapsed) {
  const index = elapsed / ghostInterval
  const from = ghost?.[Math.floor(index)]
  const to = ghost?.[Math.ceil(index)]
  if (!from || !to) return null
  const t = index % 1
  return { x: from[0] + (to[0] - from[0]) * t, depth: from[1] + (to[1] - from[1]) * t, quiet: Boolean(from[2]) }
}
