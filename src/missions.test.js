import assert from 'node:assert/strict'
import test from 'node:test'
import { conduitLevels, equipment, themes } from './missions.js'
import { assemblyFor, reportIssues, reportMatches, reviewFan, reviewPipes, stageScore, traceConduit, trialFor } from './review.js'
import { advanceCrane, advanceDrop, carriedPose, craneDock, craneLoads, createCrane, createYard, fastenLoad, releaseLoad, removeLooseLoad, steerCrane } from './crane-motion.js'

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

test('설비는 무게중심에서 벗어나 집으면 기울고, 급히 이동하면 뒤로 흔들린다', () => {
  const rig = createCrane()
  const load = craneLoads[1]
  rig.grip = -34
  for (let frame = 0; frame < 110; frame += 1) advanceCrane(rig, 1 / 60, load, 'upper')
  assert.ok(carriedPose(rig, load).angle > .35)
  steerCrane(rig, 700)
  advanceCrane(rig, 1 / 60, load, 'upper')
  assert.ok(rig.sway < -20)
})

function land(yard, load, x, vx = 0, side = 'upper', target = 'upper') {
  releaseLoad(yard, load, { x, y: yard.support.y - 90, angle: 0 }, { x: vx, y: 0, angle: 0 }, side)
  for (let frame = 0; frame < 260; frame += 1) {
    const settled = advanceDrop(yard, 1 / 60, load, side, target)
    if (settled) return settled
  }
  assert.fail('블록이 멈추지 않음')
}

test('같은 위치에서 놓아도 이동 중인 블록의 충돌과 최종 위치가 달라진다', () => {
  const load = craneLoads[0]
  const centered = land(createYard(), load, craneDock.bayX)
  const moving = land(createYard(), load, craneDock.bayX, 490)
  assert.equal(centered.issue, null)
  assert.ok(centered.strike && moving.strike)
  assert.ok(moving.issue)
  assert.ok(moving.pose.x - centered.pose.x > 110)
})

test('다음 층은 실제로 안착한 위치를 받침으로 삼고, 틀린 홈은 같은 층만 다시 놓는다', () => {
  const yard = createYard()
  const plan = assemblyFor({ theme: 'pipe', design: { side: 'lower' } })
  const [base, module, cap] = craneLoads
  const footing = land(yard, base, craneDock.bayX + 34)
  assert.equal(footing.issue, null)
  assert.ok(footing.pose.x > craneDock.bayX + 24)
  fastenLoad(yard, footing.pose, base, module)
  assert.equal(yard.support.x, footing.pose.x)
  const equipment = land(yard, module, yard.support.x)
  assert.equal(equipment.issue, null)
  fastenLoad(yard, equipment.pose, module, cap)
  const support = yard.support
  assert.equal(land(yard, cap, support.x, 0, 'upper', plan.side).issue, 'notch')
  removeLooseLoad(yard)
  assert.equal(yard.support, support)
  assert.equal(land(yard, cap, support.x, 0, 'lower', plan.side).issue, null)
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
