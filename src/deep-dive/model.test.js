import assert from 'node:assert/strict'
import test from 'node:test'
import { courses } from './courses.js'
import { answerGate, chooseBreak, expectedAnswer, newRun, noiseLevel, setHolding, setQuiet, tickRun } from './model.js'

const course = courses[0]

function runTo(run, x, control = () => {}) {
  for (let i = 0; i < 120 * 60 && run.x < x && !run.done; i += 1) {
    if (run.gate !== null || run.breakType) break
    control(run)
    tickRun(run, 1 / 120)
  }
}

test('holding rises and releasing sinks', () => {
  const run = newRun(course)
  run.depth = 120
  setHolding(run, true)
  for (let i = 0; i < 60; i += 1) tickRun(run, 1 / 120)
  assert.ok(run.depth < 120)
  setHolding(run, false)
  const top = run.depth
  for (let i = 0; i < 120; i += 1) tickRun(run, 1 / 120)
  assert.ok(run.depth > top)
})

test('quiet running and going below the layer both lower noise', () => {
  const run = newRun(course)
  run.vx = course.speed
  run.depth = 80
  const loud = noiseLevel(run)
  setQuiet(run, true)
  assert.ok(noiseLevel(run) < .6 && noiseLevel(run) < loud)
  setQuiet(run, false)
  run.depth = course.thermo[1] + 10
  assert.ok(noiseLevel(run) <= .6)
  assert.ok(loud > .6)
})

test('a loud submarine in ping range is detected and a quiet one evades', () => {
  const ping = course.pings[0]
  const loud = newRun(course)
  loud.x = ping.x - 10
  loud.depth = 100
  loud.motionTime = ping.period - ping.phase - .01
  loud.vx = course.speed
  loud.stage = 1
  loud.depth = 100
  for (let i = 0; i < 4; i += 1) {
    loud.depth = 100
    tickRun(loud, 1 / 120)
  }
  assert.equal(loud.detections, 1)

  const quiet = newRun(course)
  quiet.x = ping.x - 10
  quiet.motionTime = ping.period - ping.phase - .01
  quiet.stage = 1
  setQuiet(quiet, true)
  for (let i = 0; i < 4; i += 1) {
    quiet.depth = 100
    tickRun(quiet, 1 / 120)
  }
  assert.equal(quiet.detections, 0)
  assert.equal(quiet.evasions, 1)
})

test('the detail gate asks for the required tail and the trial gate follows detections', () => {
  const run = newRun(course)
  runTo(run, course.stops[1] + 1, (r) => { r.depth = 90; r.vd = 0; r.hurt = 1 })
  assert.equal(run.gate, 1)
  assert.equal(expectedAnswer(run), course.tail)
  assert.equal(answerGate(run, course.tail === 'x' ? 'plus' : 'x'), false)
  assert.equal(run.corrections, 1)
  assert.equal(answerGate(run, course.tail), true)
  assert.equal(run.breakType, 'snorkel')
  const before = run.energy
  chooseBreak(run, true)
  assert.ok(run.energy >= before)
  run.detections = 2
  run.gate = 3
  assert.equal(expectedAnswer(run), 'different')
})

test('passing a ring at its depth rewards parts and missing costs time', () => {
  const ring = course.rings[0]
  const hit = newRun(course)
  hit.stage = 2
  hit.x = ring.x - 2
  hit.depth = ring.depth
  setHolding(hit, false)
  hit.vd = 0
  tickRun(hit, 1 / 60)
  assert.equal(hit.rings.get(0), 'hit')
  const miss = newRun(course)
  miss.stage = 2
  miss.x = ring.x - 2
  miss.depth = ring.depth + 80
  const time = miss.time
  tickRun(miss, 1 / 60)
  assert.equal(miss.rings.get(0), 'miss')
  assert.ok(miss.time > time + .8)
})

test('three design capsules charge a submarine-specific ultimate that lasts five seconds', async () => {
  const { activateUltimate, activePower } = await import('./model.js')
  const { subPlans } = await import('./fleet.js')
  const sub = subPlans.find(({ id }) => id === 'm1800')
  const run = newRun(courses[0], sub)
  assert.equal(activateUltimate(run), false)
  run.charge = 3
  assert.equal(activateUltimate(run), true)
  assert.equal(run.charge, 0)
  assert.equal(activePower(run).name, '무음 잠항')
  assert.ok(noiseLevel(run) < .1)
  for (let i = 0; i < 6 * 60; i += 1) tickRun(run, 1 / 60)
  assert.equal(activePower(run), null)
  assert.ok(run.events.includes('ultimate-end'))
})

test('every course offers twelve capsules, three per stage', () => {
  for (const course of courses) {
    assert.equal(course.capsules.length, 12)
    for (let stage = 0; stage < 4; stage += 1) assert.equal(course.capsules.filter((capsule) => capsule.stage === stage).length, 3)
  }
})
