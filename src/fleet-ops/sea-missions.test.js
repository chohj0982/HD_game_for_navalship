import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_FLEET, MISSIONS } from './data.js'
import { key } from './hex.js'
import { SEA_MISSIONS, seaMapConnected } from './sea-missions.js'
import { autoSide, endTurn, isLand, isShoal, newBattle, reachable, visibleTo } from './sim.js'

test('실제 해역 작전 5개가 다섯 바다를 하나씩 맡는다', () => {
  assert.equal(SEA_MISSIONS.length, 5)
  assert.deepEqual(SEA_MISSIONS.map((m) => m.sea.id).sort(), [1, 2, 3, 4, 5])
  for (const m of SEA_MISSIONS) assert.ok(MISSIONS.includes(m), m.id)
})

test('지도는 바다가 이어지고 모든 거점·출발점이 바다 위에 있다', () => {
  for (const m of SEA_MISSIONS) {
    assert.ok(seaMapConnected(m), `${m.id} 바다 연결`)
    const points = [...m.spawns, ...m.buoys, ...(m.rescue ?? []), ...m.red.map((x) => x.at), ...(m.convoy ?? []).map((x) => x.at), ...(m.port ? [m.port] : [])]
    for (const p of points) assert.ok(!isLand(m, p), `${m.id} ${key(p)} 육지`)
    const spawnKeys = new Set(m.spawns.map(key))
    assert.equal(spawnKeys.size, m.spawns.length, `${m.id} 출발점 중복`)
    for (const p of m.spawns) assert.ok(!isShoal(m, p), `${m.id} 출발점 ${key(p)}는 잠수함도 설 수 있어야 함`)
    for (const r of m.red.filter((x) => x.type === 'rss')) assert.ok(!isShoal(m, r.at), `${m.id} 대항 잠수함 위치`)
  }
})

test('바다별 지형 성격: 황해는 얕고 동해·태평양은 깊다', () => {
  const avg = (id) => { const d = Object.values(SEA_MISSIONS.find((m) => m.id === id).depth); return d.reduce((a, b) => a + b, 0) / d.length }
  assert.ok(avg('sea-yellow') < 100)
  assert.ok(avg('sea-south') < 200)
  assert.ok(avg('sea-east') > 1000)
  assert.ok(avg('sea-pacific') > 1500)
  assert.ok(avg('sea-east') > avg('sea-ecs') * 5)
  const east = SEA_MISSIONS.find((m) => m.id === 'sea-east')
  assert.ok(east.islands.some((i) => i.name === '울릉도') && east.islands.some((i) => i.name === '독도'))
})

test('잠수함은 얕은 바다에 못 들어가고, 깊은 바다에서 더 숨는다', () => {
  const m = SEA_MISSIONS.find((x) => x.id === 'sea-yellow')
  const fleet = [{ hull: 'ss', up: {}, tail: 'plus', name: '시험' }]
  const st = newBattle(m, fleet)
  const sub = st.units.find((u) => u.side === 'blue')
  for (const opt of reachable(st, sub).values()) assert.ok(!isShoal(m, opt.cell))
  // 같은 거리라도 깊은 칸에서 덜 보인다
  const fake = { mission: { ...m, depth: { '0,0': 1500, '1,0': 30 } }, units: [] }
  const watcher = { id: 'v', side: 'blue', disabled: false, pos: { c: 3, r: 0 }, stats: { sonar: 4, radar: 0 } }
  const target = { id: 't', side: 'red', kind: 'sub', disabled: false, revealed: 0, pos: { c: 0, r: 0 }, stats: { stealth: 1 }, base: { stealth: 1 } }
  fake.units = [watcher, target]
  assert.equal(visibleTo(fake, 'blue', target), false)
  fake.mission.depth['0,0'] = 100
  assert.equal(visibleTo(fake, 'blue', target), true)
})

test('봇끼리 실제 해역 작전을 끝까지 돌린다', () => {
  for (const m of SEA_MISSIONS) {
    const st = newBattle(m, structuredClone(DEFAULT_FLEET))
    let guard = 0
    while (!st.over && guard++ < 40) {
      autoSide(st, 'blue')
      endTurn(st)
    }
    assert.ok(st.over, `${m.id} 종료`)
  }
})
