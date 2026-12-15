import assert from 'node:assert/strict'
import test from 'node:test'
import { findSub, subStats } from './fleet.js'
import { act, isDeepWater, isLand, isShoal, missions, newOps, reachable, signature } from './ops.js'
import { seaOpsMissions } from './sea-ops.js'

const water = (m) => Array.from({ length: 70 }, (_, i) => ({ c: i % 10, r: Math.floor(i / 10) })).filter((p) => !isLand(m, p.c, p.r))

test('실제 해역 잠항 작전 5개가 목록에 있고 다섯 바다를 맡는다', () => {
  assert.equal(seaOpsMissions.length, 5)
  assert.deepEqual(seaOpsMissions.map((m) => m.sea.id).sort(), [1, 2, 3, 4, 5])
  for (const m of seaOpsMissions) assert.ok(missions.includes(m))
})

test('정찰점·출발점·순찰로가 바다 위에 있고 모든 바다 칸이 이어진다', () => {
  for (const m of seaOpsMissions) {
    const pts = [m.start, ...m.objectives, ...m.target.route, ...m.enemies.flatMap((e) => e.route)]
    for (const p of pts) assert.ok(!isLand(m, p.c, p.r), `${m.id} ${p.c},${p.r}`)
    const cells = water(m)
    const seen = new Set([`${m.start.c},${m.start.r}`])
    const stack = [m.start]
    while (stack.length) {
      const p = stack.pop()
      for (let dc = -1; dc <= 1; dc += 1) for (let dr = -1; dr <= 1; dr += 1) {
        const k = `${p.c + dc},${p.r + dr}`
        if (!seen.has(k) && !isLand(m, p.c + dc, p.r + dr)) { seen.add(k); stack.push({ c: p.c + dc, r: p.r + dr }) }
      }
    }
    assert.equal(seen.size, cells.length, `${m.id} 바다 연결`)
  }
})

test('바다 성격: 황해는 얕은 칸이 많고, 동해·태평양은 깊은 칸이 대부분', () => {
  const share = (id, f) => { const m = seaOpsMissions.find((x) => x.id === id); const w = water(m); return w.filter((p) => f(m, p.c, p.r)).length / w.length }
  assert.ok(share('sea-yellow', isShoal) > 0.2)
  assert.ok(share('sea-east', isDeepWater) > 0.8)
  assert.ok(share('sea-pacific', isDeepWater) > 0.8)
  assert.equal(share('sea-south', isDeepWater), 0)
})

test('얕은 바다에선 깊게 못 숨고, 깊은 바다에선 더 조용하다', () => {
  const stats = subStats(findSub('k3000'), [])
  const yellow = seaOpsMissions.find((m) => m.id === 'sea-yellow')
  const shoal = water(yellow).find((p) => isShoal(yellow, p.c, p.r))
  const ops = newOps(yellow, stats)
  ops.pos = { ...shoal }
  assert.equal(act(ops, { type: 'depth', depth: 'deep' }), false)
  // 깊게 가던 잠수함이 얕은 칸에 들어가면 잠망경 심도로 바뀐다
  const ops2 = newOps(yellow, { ...stats, move: 9 })
  const reach = reachable(ops2)
  const into = [...reach.keys()].map((k) => k.split(',').map(Number)).find(([c, r]) => isShoal(yellow, c, r))
  if (into) {
    act(ops2, { type: 'move', to: { c: into[0], r: into[1] } })
    assert.equal(ops2.depth, 'shallow')
  }
  const east = seaOpsMissions.find((m) => m.id === 'sea-east')
  const deepOps = newOps(east, stats)
  const plain = newOps(missions[0], stats)
  assert.equal(signature(deepOps, { type: 'hold' }), signature(plain, { type: 'hold' }) - 1)
})
