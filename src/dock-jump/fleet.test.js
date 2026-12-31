import assert from 'node:assert/strict'
import test from 'node:test'
import { assemblyAreas, collectedShips, equippedShip, equipShip, installPart, restoreFleet, shipPlans } from './fleet.js'

test('다섯 함정은 각각 인하된 비용으로 아홉 부품을 조립한다', () => {
  const prices = [240, 280, 360, 270, 345]
  const stations = assemblyAreas.flatMap((area) => area.stations.map(({ id }) => id))
  shipPlans.forEach((ship, index) => {
    assert.deepEqual(ship.parts.map(({ id }) => id), stations)
    assert.equal(new Set(stations).size, 9)
    assert.equal(ship.parts.reduce((sum, { cost }) => sum + cost, 0), prices[index])
    assert.equal(ship.total, prices[index])
  })
  assert.equal(new Set(shipPlans.map((ship) => ship.ultimate.id)).size, 5)
  assert.deepEqual(shipPlans.filter((ship) => ship.submarine).map((ship) => ship.parts[0].name), ['압력선체', '압력선체'])
})

test('기존 선체, 조타실, 항해등 조립은 호위함에 옮기고 새 진행도를 복원한다', () => {
  assert.deepEqual(restoreFleet(null, 3), { opv: [], frigate: ['shell', 'bridge', 'lights'], destroyer: [], hds1500: [], hds3000: [] })
  assert.deepEqual(restoreFleet(null, 2).frigate, ['shell', 'bridge'])
  const restored = restoreFleet({ opv: ['shell', 'shell', 'aft', 'old-module'], frigate: [] })
  assert.deepEqual(restored, { opv: ['shell', 'aft'], frigate: [], destroyer: [], hds1500: [], hds3000: [] })
})

test('틀린 위치, 잔액 부족, 선체 미장착 또는 중복 장착은 부품을 쓰지 않는다', () => {
  const save = { bolts: 24, fleet: restoreFleet() }
  assert.equal(installPart(save, 'opv', 'shell', 'drive'), false)
  assert.equal(installPart(save, 'opv', 'bridge', 'bridge'), false)
  assert.equal(installPart(save, 'destroyer', 'shell', 'shell'), false)
  assert.equal(save.bolts, 24)
  assert.equal(installPart(save, 'opv', 'shell', 'shell'), true)
  save.bolts += 100
  assert.equal(installPart(save, 'opv', 'shell', 'shell'), false)
  assert.equal(save.bolts, 108)
  assert.deepEqual(save.fleet.opv, ['shell'])
  assert.equal(installPart(save, 'opv', 'exhaust', 'exhaust'), true)
  assert.equal(save.bolts, 82.5)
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

test('울산함은 기본 장착되고 완성한 함정만 교체 장착해 복원할 수 있다', () => {
  const fleet = restoreFleet({ hds1500: ['shell'], hds3000: shipPlans.find((ship) => ship.id === 'hds3000').parts.map((part) => part.id) })
  const save = { fleet, equippedShip: equippedShip(fleet).id }
  assert.equal(save.equippedShip, 'ulsan')
  assert.equal(equipShip(save, 'hds1500'), false)
  assert.equal(equipShip(save, 'hds3000'), true)
  assert.equal(equippedShip(fleet, save.equippedShip).id, 'hds3000')
  assert.equal(equipShip(save, 'ulsan'), true)
})
