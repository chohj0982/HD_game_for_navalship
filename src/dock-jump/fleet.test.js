import assert from 'node:assert/strict'
import test from 'node:test'
import { assemblyAreas, collectedShips, installPart, restoreFleet, shipPlans } from './fleet.js'

test('세 함정은 각각 다른 비용으로 아홉 부품을 조립한다', () => {
  const prices = [480, 560, 720]
  const stations = assemblyAreas.flatMap((area) => area.stations.map(({ id }) => id))
  shipPlans.forEach((ship, index) => {
    assert.deepEqual(ship.parts.map(({ id }) => id), stations)
    assert.equal(new Set(stations).size, 9)
    assert.equal(ship.parts.reduce((sum, { cost }) => sum + cost, 0), prices[index])
    assert.equal(ship.total, prices[index])
  })
  assert.equal(new Set(shipPlans.map((ship) => ship.parts.find(({ id }) => id === 'aft').name)).size, 3)
})

test('기존 선체, 조타실, 항해등 조립은 호위함에 옮기고 새 진행도를 복원한다', () => {
  assert.deepEqual(restoreFleet(null, 3), { opv: [], frigate: ['shell', 'bridge', 'lights'], destroyer: [] })
  assert.deepEqual(restoreFleet(null, 2).frigate, ['shell', 'bridge'])
  const restored = restoreFleet({ opv: ['shell', 'shell', 'aft', 'old-module'], frigate: [] })
  assert.deepEqual(restored, { opv: ['shell', 'aft'], frigate: [], destroyer: [] })
})

test('틀린 위치, 잔액 부족, 선체 미장착 또는 중복 장착은 부품을 쓰지 않는다', () => {
  const save = { bolts: 33, fleet: restoreFleet() }
  assert.equal(installPart(save, 'opv', 'shell', 'drive'), false)
  assert.equal(installPart(save, 'opv', 'bridge', 'bridge'), false)
  assert.equal(installPart(save, 'destroyer', 'shell', 'shell'), false)
  assert.equal(save.bolts, 33)
  assert.equal(installPart(save, 'opv', 'shell', 'shell'), true)
  save.bolts += 100
  assert.equal(installPart(save, 'opv', 'shell', 'shell'), false)
  assert.equal(save.bolts, 101)
  assert.deepEqual(save.fleet.opv, ['shell'])
})

test('마지막 부품을 장착할 때 컬렉션에 한 척이 더해진다', () => {
  const [opv] = shipPlans
  const save = { bolts: opv.total, fleet: restoreFleet() }
  for (const part of opv.parts.slice(0, -1)) {
    assert.equal(installPart(save, opv.id, part.id, part.id), true)
    assert.equal(collectedShips(save.fleet), 0)
  }
  assert.equal(installPart(save, opv.id, 'lights', 'lights'), true)
  assert.equal(save.bolts, 0)
  assert.equal(collectedShips(save.fleet), 1)
})
