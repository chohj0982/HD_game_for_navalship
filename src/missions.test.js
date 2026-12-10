import assert from 'node:assert/strict'
import test from 'node:test'
import { conduitLevels, equipment, themes } from './missions.js'
import { assemblyFor, reportIssues, reportMatches, reviewFan, reviewPipes, stageScore, traceConduit, trialFor } from './review.js'
import { advanceCrane, canLift, craneDock, craneLoads, createCrane, reviewCraneDrop, steerCrane } from './crane-motion.js'

function boardFor(cells) {
  const board = Array(15).fill(null)
  for (const [index, kind, turn] of cells) board[index] = { kind, turn }
  return board
}

test('배관의 위·아래 경로로 급수할 수 있고 점검구 방향을 각각 확인한다', () => {
  const upper = boardFor([[6, 'corner', 3], [1, 'corner', 1], [2, 'valve', 0], [3, 'corner', 2], [8, 'corner', 0]])
  const lower = boardFor([[6, 'corner', 2], [11, 'corner', 0], [12, 'valve', 0], [13, 'corner', 3], [8, 'corner', 1]])
  assert.deepEqual(reviewPipes(conduitLevels.pipe, upper, 'upper').wet, [5, 6, 1, 2, 3, 8, 9])
  assert.deepEqual(reviewPipes(conduitLevels.pipe, lower, 'lower').wet, [5, 6, 11, 12, 13, 8, 9])
  assert.equal(reviewPipes(conduitLevels.pipe, upper, 'upper').accessible, true)
  assert.equal(reviewPipes(conduitLevels.pipe, lower, 'lower').accessible, true)
  assert.equal(reviewPipes(conduitLevels.pipe, upper, 'lower').reached, true)
  assert.equal(reviewPipes(conduitLevels.pipe, upper, 'lower').accessible, false)
})

test('흐름을 실제 도달한 위치까지만 그린다', () => {
  assert.deepEqual(traceConduit(conduitLevels.pipe, boardFor([])), { reached: false, wet: [5], fault: 6, cause: 'empty' })
  assert.equal(traceConduit(conduitLevels.pipe, boardFor([[6, 'corner', 0]])).cause, 'facing')
  assert.equal(traceConduit(conduitLevels.pipe, boardFor([[6, 'valve', 0]])).cause, 'blocked')
})

test('팬의 두 설계안이 통과하고 B 자리 덮개는 진동만 초과한다', () => {
  assert.deepEqual(reviewFan('A', 'cover'), { noise: 2, vibration: 2, passed: true })
  assert.deepEqual(reviewFan('B', 'mount'), { noise: 2, vibration: 2, passed: true })
  assert.deepEqual(reviewFan('B', 'cover'), { noise: 1, vibration: 4, passed: false })
})

test('조명과 문 열림 표시등은 각자의 트레이와 단자를 가진다', () => {
  const lamp = boardFor([[6, 'corner', 3], [1, 'corner', 1], [2, 'straight', 0], [3, 'straight', 0]])
  const indicator = boardFor([[6, 'corner', 2], [11, 'corner', 0], [12, 'straight', 0], [13, 'straight', 0]])
  assert.equal(traceConduit(conduitLevels.lamp, lamp).reached, true)
  assert.equal(traceConduit(conduitLevels.indicator, indicator).reached, true)
  assert.notEqual(equipment.lamp.terminal, equipment.indicator.terminal)
})

test('크레인은 적재대 위에서 집고 이동할 때 집게와 블록이 다르게 움직인다', () => {
  const crane = createCrane()
  assert.equal(canLift(crane), true)
  steerCrane(crane, 1.5)
  assert.equal(crane.target, .92)
  const projected = advanceCrane(crane, .04, craneLoads[2], false)
  assert.ok(projected < crane.trolley)
  assert.equal(canLift(crane), false)
})

test('층이 올라갈수록 안착 범위가 좁아지고 상부 홈은 방향을 확인한다', () => {
  const plan = assemblyFor({ theme: 'pipe', design: { side: 'lower' } })
  const target = craneDock.target
  assert.deepEqual(reviewCraneDrop(craneLoads[0], target + .05, 'upper', plan.side), { issue: null, precise: false })
  assert.equal(reviewCraneDrop(craneLoads[1], target - .05, 'upper', plan.side).issue, 'left')
  assert.equal(reviewCraneDrop(craneLoads[2], target + .05, 'lower', plan.side).issue, 'right')
  assert.equal(reviewCraneDrop(craneLoads[2], target, 'upper', plan.side).issue, 'notch')
  assert.deepEqual(reviewCraneDrop(craneLoads[2], target, 'lower', plan.side), { issue: null, precise: true })
  assert.match(assemblyFor({ theme: 'noise', design: { part: 'mount', slot: 'B' } }).base, /받침/)
})

test('흔들림 안정화 시 상부 블록 정지 위치에서 안착 범위를 확보할 수 있다', () => {
  const crane = createCrane()
  steerCrane(crane, craneDock.target)
  let settled
  for (let frame = 0; frame < 300; frame += 1) {
    settled = advanceCrane(crane, 1 / 60, craneLoads[2], true)
  }
  assert.equal(reviewCraneDrop(craneLoads[2], settled, 'lower', 'lower').issue, null)
})

test('정상·이상은 설계 기록과 별도로 생성되며 보고에 두 실제 관찰과 판정이 필요하다', () => {
  const design = { slot: 'B', part: 'mount', noise: 2, vibration: 2 }
  const run = { theme: 'noise', design, voyage: 1 }
  const abnormal = trialFor(run)
  const normal = trialFor({ ...run, voyage: 2 })
  assert.equal(abnormal.anomaly, true)
  assert.deepEqual(abnormal.readings, [2, 4])
  assert.deepEqual(normal.readings, [2, 2])
  assert.equal(design.vibration, 2)
  assert.equal(reportMatches(normal, { judgment: 'normal', clues: normal.facts }), true)
  assert.equal(reportMatches(abnormal, { judgment: 'normal', clues: abnormal.facts }), false)
  assert.deepEqual(reportIssues(abnormal, { judgment: 'abnormal', clues: [abnormal.facts[0], normal.facts[1]] }), ['clue-1'])
  assert.equal(reportMatches(abnormal, { judgment: 'abnormal', clues: [abnormal.facts[0]] }), false)
  assert.equal(reportMatches(abnormal, { judgment: 'abnormal', clues: abnormal.facts }), true)
  assert.equal(stageScore(0), 25)
  assert.equal(stageScore(1), 23)
  assert.equal(stageScore(9), 15)
  assert.equal(Object.keys(themes).length, 3)
})
