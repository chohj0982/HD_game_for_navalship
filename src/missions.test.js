import assert from 'node:assert/strict'
import test from 'node:test'
import { missions } from './missions.js'
import { reviewInspection, reviewLayout, reviewSchedule } from './review.js'

const [design, production, quality] = missions

test('세 직무 미션에 목표, 검토 동작, 직무 해설이 있다', () => {
  assert.deepEqual(missions.map(({ id }) => id), ['design', 'production', 'quality'])
  for (const { role, title, scenario, boardTitle, submit, explanation, takeaway } of missions) {
    assert.ok([role, title, scenario, boardTitle, submit, explanation, takeaway].every((text) => text.trim()))
  }
})

test('배치 시험은 통로와 자재 구역을 따로 확인한다', () => {
  const [onRoute, onMaterial, inFreeSpace] = design.placements
  assert.deepEqual(reviewLayout(design, onRoute.cell), { routeClear: false, materialClear: true, passed: false })
  assert.deepEqual(reviewLayout(design, onMaterial.cell), { routeClear: true, materialClear: false, passed: false })
  assert.deepEqual(reviewLayout(design, inFreeSpace.cell), { routeClear: true, materialClear: true, passed: true })
})

test('공정 검토는 작업 세 개와 각 선행 조건을 요구한다', () => {
  const { jobs } = production
  assert.equal(reviewSchedule(jobs, ['clear', 'install', 'handoff']).passed, true)
  assert.deepEqual(reviewSchedule(jobs, ['install', 'handoff', 'clear']).violations.map(({ id }) => id), ['install'])
  assert.equal(reviewSchedule(jobs, ['clear', 'install']).passed, false)
  assert.equal(reviewSchedule(jobs, ['clear', 'install', 'install']).passed, false)
})

test('검사 검토는 누락, 잘못된 표시, 인계 판단을 따로 평가한다', () => {
  const { records } = quality
  const incorrect = reviewInspection(records, [0, 1], 'release')
  assert.deepEqual(incorrect, { missed: [3], extra: [0], decisionMatches: false, passed: false })
  assert.equal(reviewInspection(records, [1, 3], 'release').passed, false)
  assert.equal(reviewInspection(records, [1, 3], 'rework').passed, true)
  assert.equal(reviewInspection(records.filter(({ standard, recorded }) => standard === recorded), [], 'release').passed, true)
})
