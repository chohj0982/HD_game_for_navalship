import assert from 'node:assert/strict'
import test from 'node:test'
import { findSub, installPart, restoreFleet, subStats } from './fleet.js'
import { act, detectRange, missions, newOps, reachable, signature } from './ops.js'

test('installed modules and the tail choice change the stats', () => {
  const sub = findSub('k3000')
  const empty = subStats(sub, [])
  const all = sub.parts.map((part) => part.id)
  const plus = subStats(sub, all, 'plus')
  const x = subStats(sub, all, 'x')
  assert.ok(plus.quiet > empty.quiet)
  assert.ok(plus.battery > empty.battery)
  assert.equal(plus.periscope, 1)
  assert.equal(plus.quiet, x.quiet + 1)
  assert.equal(x.agility, plus.agility + 1)
})

test('modules need the pressure hull first and cost parts', () => {
  const save = { bolts: 500, fleet: restoreFleet() }
  assert.equal(installPart(save, 'm1800', 'sail', 'sail'), false)
  assert.equal(installPart(save, 'm1800', 'pressure', 'sail'), false)
  assert.equal(installPart(save, 'm1800', 'pressure', 'pressure'), true)
  assert.equal(installPart(save, 'm1800', 'sail', 'sail'), true)
  assert.deepEqual(save.fleet.m1800, ['pressure', 'sail'])
  assert.ok(save.bolts < 500)
})

test('moving further and staying shallow is louder', () => {
  const stats = subStats(findSub('k3000'), [])
  const ops = newOps(missions[0], stats)
  const hold = signature(ops, { type: 'hold' })
  const run = signature(ops, { type: 'move', steps: 2 })
  const shallow = signature(ops, { type: 'move', steps: 2, depth: 'shallow' })
  assert.ok(hold < run && run < shallow)
  assert.ok(signature(ops, { type: 'snorkel', depth: 'shallow' }) > shallow)
  assert.equal(detectRange({ sensor: 1 }, -5), 0)
})

test('moves stay within range, avoid land and spend battery', () => {
  const stats = subStats(findSub('k3000'), [])
  const ops = newOps(missions[0], stats)
  const reach = reachable(ops)
  for (const [key, steps] of reach) {
    const [c, r] = key.split(',').map(Number)
    assert.ok(steps <= stats.move)
    assert.ok(!missions[0].land.includes(`${c},${r}`))
  }
  assert.equal(act(ops, { type: 'move', to: { c: 9, r: 0 } }), false)
  assert.equal(act(ops, { type: 'move', to: { c: 1, r: 4 } }), true)
  assert.equal(ops.turn, 2)
  assert.ok(ops.battery < stats.battery)
})

test('objectives are only observed at periscope depth', () => {
  const stats = subStats(findSub('k3000'), [])
  const ops = newOps(missions[0], stats)
  const objective = missions[0].objectives[0]
  ops.pos = { c: objective.c - 1, r: objective.r }
  act(ops, { type: 'move', to: { c: objective.c, r: objective.r } })
  assert.equal(ops.observed.length, 0)
  act(ops, { type: 'depth', depth: 'shallow' })
  act(ops, { type: 'listen' })
  assert.deepEqual(ops.observed, [objective.label])
})

test('three alerts end the exercise', () => {
  const stats = subStats(findSub('k3000'), [])
  const ops = newOps(missions[0], stats)
  ops.depth = 'shallow'
  ops.pos = { ...ops.enemies[0].pos }
  ops.enemies[0].route = [ops.pos, ops.pos]
  for (let i = 0; i < 3 && !ops.done; i += 1) act(ops, { type: 'snorkel' })
  assert.equal(ops.done, true)
  assert.equal(ops.result.outcome, 'caught')
})
