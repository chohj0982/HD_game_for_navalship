import assert from 'node:assert/strict'
import test from 'node:test'
import { ghostPosition, jumpsLeft, newRun, queueJump, releaseJump, tickRun } from './model.js'

const practice = { length: 3000, speed: 267, hazards: [], bolts: [], surfaces: [{ start: -200, end: 3000, height: 0 }] }

function advance(run, frames) {
  for (let frame = 0; frame < frames; frame += 1) tickRun(run, 1 / 120)
}

test('짧게 누르기와 길게 누르기는 높이가 다르고, 공중에서 한 번 더 뛸 수 있다', () => {
  const short = newRun(practice)
  const high = newRun(practice)
  queueJump(short)
  releaseJump(short)
  queueJump(high)
  advance(short, 23)
  advance(high, 23)
  assert.ok(high.y - short.y > 12)
  assert.equal(jumpsLeft(high), 1)
  queueJump(high)
  advance(high, 2)
  assert.ok(high.events.includes('air'))
  const next = high.vy
  queueJump(high)
  advance(high, 1)
  assert.equal(jumpsLeft(high), 0)
  assert.ok(high.vy < next)
})

test('높은 통로에 착지하면 같은 시간 동안 더 멀리 간다', () => {
  const shortcut = { start: 125, end: 850, height: 52, fast: true }
  const high = newRun({ ...practice, surfaces: [...practice.surfaces, shortcut] })
  const ground = newRun(practice)
  queueJump(high)
  advance(high, 180)
  advance(ground, 180)
  assert.equal(high.shortcuts.size, 1)
  assert.ok(high.x - ground.x > 35)
  assert.ok(ghostPosition(high.ghost, 1).x > ghostPosition(ground.ghost, 1).x)
})

test('물에 떨어지면 통과한 발판에서 달리기를 이어가고 기록 시간은 누적된다', () => {
  const run = newRun({ ...practice, surfaces: [{ start: 0, end: 243, height: 0 }, { start: 414, end: 3000, height: 0 }] })
  while (run.falls === 0 && run.time < 4) advance(run, 1)
  assert.equal(run.falls, 1)
  const before = run.time
  const safe = run.safeX
  while (run.recovery > 0 && run.time < 5) advance(run, 1)
  assert.equal(run.recovery, 0)
  assert.equal(run.x, safe)
  assert.ok(run.time > before + .4)
})
