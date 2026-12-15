import assert from 'node:assert/strict'
import test from 'node:test'
import { shipPlans } from '../dock-jump/fleet.js'
import { readProfile, saveKeys } from './profile.js'

function memory(values) {
  return { getItem: (key) => (key in values ? JSON.stringify(values[key]) : null) }
}

test('an empty browser starts as a visitor with nothing collected', () => {
  const profile = readProfile(memory({}))
  assert.equal(profile.points, 0)
  assert.equal(profile.rank, '견학생')
  assert.equal(profile.subs.total, 4)
  assert.equal(profile.team.total, 5)
})

test('surface, submarine and design-team records add up into one rank', () => {
  const opv = shipPlans[0]
  const profile = readProfile(memory({
    [saveKeys.dock]: { bolts: 0, fleet: { [opv.id]: opv.parts.map(({ id }) => id) }, records: { yard: { time: 28, ghost: [] } } },
    [saveKeys.dive]: { bolts: 0, fleet: {}, records: { harbor: { time: 40, ghost: [] } } },
    [saveKeys.team]: { hull: { stars: 11 }, general: { stars: 9 } },
  }))
  assert.deepEqual(profile.surface.have, [opv.name])
  assert.deepEqual(profile.team.have, ['선체설계', '종합설계'])
  assert.equal(profile.team.stars, 20)
  // 2(수상함) + 4(설계 2분야) + 2(코스 완주) + 1(도크 점프 목표 기록)
  assert.equal(profile.points, 9)
  assert.equal(profile.rank, '설계 엔지니어')
})

test('broken saves are ignored rather than crashing the hub', () => {
  const storage = { getItem: () => '{not json' }
  assert.equal(readProfile(storage).points, 0)
})
