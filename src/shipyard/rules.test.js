import assert from 'node:assert/strict'
import test from 'node:test'
import { available, blockList, canErect, placementGrade, scoreReport } from './rules.js'

test('첫 블록은 기관실 이중저 B3만 가능', () => {
  const none = new Set()
  assert.equal(canErect('B3', none).ok, true)
  const r = canErect('B1', none)
  assert.equal(r.ok, false)
  assert.deepEqual(r.missing, ['B3'])
  assert.deepEqual(available(none), ['B3'])
})

test('이중저는 이웃에 붙여 앞뒤로 넓혀 간다', () => {
  const e = new Set(['B3'])
  assert.deepEqual(available(e).sort(), ['B2', 'B4', 'S3'].sort())
  assert.equal(canErect('B5', e).ok, false)
  assert.deepEqual(canErect('S5', e).missing, ['B5'])
})

test('갑판실은 아래 갑판이 모두 앉아야 하고 마스트는 함교 뒤', () => {
  const e = new Set(['B3', 'B4', 'B5', 'B6', 'S4', 'S5'])
  const r = canErect('H1', e)
  assert.equal(r.ok, false)
  assert.deepEqual(r.missing, ['S6'])
  e.add('S6')
  assert.equal(canErect('H1', e).ok, true)
  assert.equal(canErect('M', e).ok, false)
})

test('모든 블록을 규칙대로 탑재할 수 있다', () => {
  const list = blockList()
  const e = new Set()
  for (let i = 0; i < list.length; i += 1) {
    const next = available(e, list)
    assert.ok(next.length > 0, `막힘: ${[...e]}`)
    e.add(next[0])
  }
  assert.equal(e.size, list.length)
})

test('정렬 오차 판정과 점수 합계', () => {
  assert.equal(placementGrade(0.03).grade, '완벽')
  assert.equal(placementGrade(0.5).score, 0)
  const s = scoreReport({ mistakes: 1, preDone: 4, placement: 100, quayDone: 5 })
  assert.equal(s.total, 94)
  assert.equal(scoreReport({ preDone: 2 }).quayDays, 57)
})
