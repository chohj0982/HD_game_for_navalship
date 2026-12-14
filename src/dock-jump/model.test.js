import assert from 'node:assert/strict'
import test from 'node:test'
import { activeUltimate, answerGate, chooseBreak, ghostPosition, isSliding, jumpsLeft, newRun, obstaclePosition, queueJump, queueSlide, releaseJump, startSlide, tickRun, useUltimate } from './model.js'
import { findShip } from './fleet.js'
import { chargeCapacity } from './ultimates.js'
import { findRunner } from './runners.js'
import { courses } from './courses.js'
import { drawQuizzes, quizBonus } from './quizzes.js'

const practice = { length: 3000, speed: 267, hazards: [], bolts: [], surfaces: [{ start: -200, end: 3000, height: 0 }] }

function advance(run, frames) {
  for (let frame = 0; frame < frames; frame += 1) tickRun(run, 1 / 120)
}

test('코스의 포션 세 개를 주워야 궁극기가 차고 퀴즈 중에는 발동할 수 없다', () => {
  const potions = [92, 150, 220].map((x, stage) => ({ x, y: 36, stage }))
  const run = newRun({ ...practice, potions })
  assert.equal(useUltimate(run), false)
  advance(run, 88)
  assert.equal(run.charge, chargeCapacity)
  assert.equal(run.potions.size, 3)
  run.gate = 0
  assert.equal(useUltimate(run), false)
  run.gate = null
  assert.equal(useUltimate(run), true)
  assert.equal(useUltimate(run), false)
  assert.equal(run.charge, 0)
  assert.equal(run.ultimateUses, 1)
  assert.equal(activeUltimate(run).id, 'guard')
})

test('울산함의 방패는 첫 충돌을 막고 다음 장애물은 평소처럼 처리한다', () => {
  const hazards = [190, 350].map((x) => ({ x, width: 43, height: 30, bottom: 0 }))
  const run = newRun({ ...practice, hazards })
  run.charge = chargeCapacity
  useUltimate(run)
  advance(run, 156)
  assert.equal(run.collisions, 1)
  assert.equal(run.events.filter((event) => event === 'ultimate-guard').length, 1)
})

test('HDS-1500 회피는 장애물을 통과하고 HDS-3000은 가속해 물길을 건넌다', () => {
  const phase = newRun({ ...practice, hazards: [{ x: 190, width: 43, height: 30, bottom: 0 }] }, null, [], findShip('hds1500'))
  phase.charge = chargeCapacity
  useUltimate(phase)
  advance(phase, 133)
  assert.equal(phase.collisions, 0)

  const course = { ...practice, surfaces: [{ start: 0, end: 240, height: 0 }, { start: 410, end: 3000, height: 0 }] }
  const dive = newRun(course, null, [], findShip('hds3000'))
  const walking = newRun(course)
  dive.charge = chargeCapacity
  useUltimate(dive)
  advance(dive, 165)
  advance(walking, 165)
  assert.ok(dive.x > 410)
  assert.equal(dive.falls, 0)
  assert.ok(walking.falls > 0)
  assert.equal(activeUltimate(dive).id, 'dive')
})

test('구조 보급은 체력을 회복하고 갑판 도약과 함대 질주는 다른 조작 선택을 준다', () => {
  const rescue = newRun(practice, null, [], findShip('opv'))
  const leap = newRun(practice, null, [], findShip('frigate'))
  const sprint = newRun(practice, null, [], findShip('destroyer'))
  const normal = newRun(practice)
  rescue.energy = 62
  for (const run of [rescue, leap, sprint]) {
    run.charge = chargeCapacity
    assert.equal(useUltimate(run), true)
  }
  assert.equal(rescue.energy, 86)
  assert.ok(leap.vy > 590)
  assert.equal(jumpsLeft(leap), 1)
  advance(normal, 90)
  advance(sprint, 90)
  assert.ok(sprint.x > normal.x + 35)
})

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
  assert.equal(run.gate, 0)
  assert.equal(answerGate(run, run.quizzes[0].answer), true)
  while (run.gate === null && run.time < 4) advance(run, 1)
  assert.equal(run.gate, 1)
  assert.equal(answerGate(run, run.quizzes[1].answer), true)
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

test('연속 플레이에서 문항을 바꾸고 선택지를 섞어도 정답 연결을 유지한다', () => {
  const first = drawQuizzes([], () => 0)
  const next = drawQuizzes(first, () => 0)
  const sameQuestion = drawQuizzes([], (() => {
    const values = [0, .99, .99]
    let index = 0
    return () => values[index++ % values.length]
  })())
  assert.equal(first.length, 3)
  for (const [stage, quiz] of first.entries()) {
    assert.notEqual(quiz.id, next[stage].id)
    assert.equal(quiz.id, sameQuestion[stage].id)
    assert.notDeepEqual(quiz.choices, sameQuestion[stage].choices)
    assert.equal(
      quiz.choices.find((choice) => choice.value === quiz.answer).text,
      sameQuestion[stage].choices.find((choice) => choice.value === sameQuestion[stage].answer).text,
    )
  }
})

test('세 설계 단계에 퀴즈가 한 번씩 나오고 시운전 보고는 이어진다', () => {
  const run = newRun({ ...practice, stops: [160, 360, 580, 850], lampOn: false })
  for (const stage of [0, 1, 2, 3]) {
    while (run.gate === null && run.time < 8) advance(run, 1)
    assert.equal(run.gate, stage)
    const before = [run.time, run.motionTime, run.energy, run.x]
    advance(run, 120)
    assert.deepEqual([run.time, run.motionTime, run.energy, run.x], before)
    const quiz = run.quizzes[stage]
    const parts = run.parts
    const wrong = stage === 1
    const choice = quiz ? quiz.choices.find((option) => (option.value === quiz.answer) !== wrong).value : 'different'
    assert.equal(answerGate(run, choice), true)
    assert.equal(answerGate(run, choice), false)
    assert.equal(run.parts, parts + (quiz && !wrong ? quizBonus : 0))
    assert.equal(run.time, before[0])
    if (stage === 1 || stage === 2) assert.equal(chooseBreak(run, false), true)
  }
  assert.equal(run.done, true)
  assert.deepEqual(run.quizAnswers.map(({ stage, correct }) => [stage, correct]), [[0, true], [1, false], [2, true]])
  assert.deepEqual(run.handedOff, [0, 1, 2, 3])
})

test('확장 코스는 구간마다 주행 거리를 1.5배로 늘리고 물길 폭을 유지한다', () => {
  const original = [
    { stops: [1465, 2905, 4820, 6900], gaps: [128, 160, 155, 200] },
    { stops: [1480, 3405, 5215, 7720], gaps: [175, 215, 230, 225] },
  ]
  for (const [index, course] of courses.entries()) {
    assert.deepEqual(course.stops, original[index].stops.map((stop) => Math.round(stop * 1.5)))
    assert.equal(course.length, course.stops.at(-1))
    assert.deepEqual(course.ground.slice(1).map(([start], gap) => start - course.ground[gap][1]), original[index].gaps)
    assert.notEqual(course.recordId, course.id)
  }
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
