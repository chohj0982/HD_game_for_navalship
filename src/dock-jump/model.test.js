import assert from 'node:assert/strict'
import test from 'node:test'
import { answerGate, chooseBreak, ghostPosition, isSliding, jumpsLeft, newRun, obstaclePosition, queueJump, queueSlide, releaseJump, startSlide, tickRun } from './model.js'
import { findRunner } from './runners.js'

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

test('점심시간에는 기록과 체력이 멈추고, 회복을 고르면 정해진 비용이 한 번 적용된다', () => {
  const run = newRun({ ...practice, stops: [150, 290, 620, 1000], voltage: 24, lampOn: true })
  run.energy = 50
  while (run.gate === null && run.time < 4) advance(run, 1)
  assert.equal(run.gate, 1)
  assert.equal(answerGate(run, '12'), false)
  assert.equal(answerGate(run, '24'), true)
  assert.equal(run.breakType, 'lunch')
  const { energy, time, motionTime } = run
  advance(run, 120)
  assert.deepEqual([run.energy, run.time], [energy, time])
  assert.equal(chooseBreak(run, true), true)
  assert.equal(run.energy, energy + 36)
  assert.equal(run.time, time + 3.2)
  assert.equal(run.motionTime, motionTime)
  assert.equal(chooseBreak(run, true), false)
})

test('체력이 낮으면 감속하고 휴식을 건너뛰면 시간과 체력이 그대로 이어진다', () => {
  const tired = newRun(practice)
  const fresh = newRun(practice)
  tired.energy = 6
  advance(tired, 196)
  advance(fresh, 196)
  assert.ok(tired.x + 24 < fresh.x)
  tired.breakType = 'rest'
  const { time, energy } = tired
  assert.equal(chooseBreak(tired, false), true)
  assert.deepEqual([tired.time, tired.energy, tired.breakType], [time, energy, null])
})

test('슬라이드로 낮은 적재함을 통과할 수 있고 연속 활성화는 제한된다', () => {
  const beam = { x: 181, width: 54, bottom: 24, height: 27 }
  const sliding = newRun({ ...practice, hazards: [beam] })
  const walking = newRun({ ...practice, hazards: [beam] })
  advance(sliding, 22)
  const before = sliding.energy
  assert.equal(startSlide(sliding), true)
  assert.equal(startSlide(sliding), false)
  assert.equal(sliding.energy, before - 2)
  advance(sliding, 63)
  advance(walking, 85)
  assert.equal(sliding.collisions, 0)
  assert.equal(walking.collisions, 1)
})

test('요구 문건은 접근할 때만 나타나 오른쪽에서 왼쪽으로 이동하다 사라진다', () => {
  const paper = { kind: 'paper', x: 420, width: 56, height: 28, bottom: 7 }
  const run = newRun({ ...practice, hazards: [paper] })
  assert.equal(obstaclePosition(run, paper), null)
  advance(run, 60)
  const visible = obstaclePosition(run, paper)
  assert.ok(visible.x > run.x)
  advance(run, 24)
  assert.ok(obstaclePosition(run, paper).x < visible.x)
  advance(run, 390)
  assert.equal(obstaclePosition(run, paper), null)
})

test('높이가 다른 요구 문건은 점프와 슬라이드로 각각 피할 수 있다', () => {
  for (const [bottom, dodge] of [[7, queueJump], [28, startSlide]]) {
    const paper = { kind: 'paper', x: 420, width: 56, height: 28, bottom }
    const course = { ...practice, hazards: [paper] }
    const runner = newRun(course)
    const walking = newRun(course)
    while (runner.time < 3) {
      const position = obstaclePosition(runner, paper)
      if (position && position.x - runner.x < 96) break
      advance(runner, 1)
    }
    dodge(runner)
    advance(runner, 120)
    advance(walking, 270)
    assert.equal(runner.collisions, 0)
    assert.equal(walking.collisions, 1)
  }
})

test('착지 직전에 누른 슬라이드는 바닥에 닿을 때 시작한다', () => {
  const run = newRun(practice)
  queueJump(run)
  advance(run, 66)
  assert.equal(run.floor, null)
  assert.equal(queueSlide(run), true)
  assert.equal(isSliding(run), false)
  advance(run, 16)
  assert.equal(isSliding(run), true)
})

test('구 인턴은 첫 점프가 높고 공중 점프는 낮다', () => {
  const standard = newRun(practice)
  const tall = newRun(practice, findRunner('gu'))
  for (const run of [standard, tall]) {
    queueJump(run)
    advance(run, 22)
  }
  assert.ok(tall.y > standard.y + 8)
  for (const run of [standard, tall]) {
    queueJump(run)
    advance(run, 1)
  }
  assert.ok(tall.vy < standard.vy)
  assert.equal(jumpsLeft(tall), 0)
})

test('김 인턴은 체력을 더 써서 길고 빠르게 슬라이드한다', () => {
  const standard = newRun(practice)
  const slider = newRun(practice, findRunner('kim'))
  for (const run of [standard, slider]) {
    assert.equal(startSlide(run), true)
    advance(run, 65)
  }
  assert.equal(isSliding(standard), false)
  assert.equal(isSliding(slider), true)
  assert.ok(slider.x > standard.x + 12)
  assert.ok(slider.energy < standard.energy)
})

test('조 인턴은 땅에서 조금 높은 부품까지 한 번만 회수한다', () => {
  const course = { ...practice, bolts: [{ x: 145, y: 61, value: 2 }] }
  const standard = newRun(course)
  const finder = newRun(course, findRunner('jo'))
  advance(standard, 65)
  advance(finder, 65)
  assert.equal(standard.parts, 0)
  assert.equal(finder.parts, 2)
  assert.ok(finder.x < standard.x)
})

test('기 인턴은 속도에 체력을 쓰고 한 인턴은 속도를 낮춰 체력을 아낀다', () => {
  const standard = newRun(practice)
  const sprinter = newRun(practice, findRunner('gi'))
  const steady = newRun(practice, findRunner('hin'))
  for (const run of [standard, sprinter, steady]) advance(run, 600)
  assert.ok(sprinter.x > standard.x && standard.x > steady.x)
  assert.ok(sprinter.energy < standard.energy && standard.energy < steady.energy)
})
