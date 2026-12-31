import test from 'node:test'
import assert from 'node:assert/strict'
import { rankOf, award, decisive, MEDALS } from './career.js'

const base = { win: true, stars: 3, kills: 40, lost: 9, time: 200, limit: 600, stopped: 9, razed: 2, classes: 7, held: 4, by: { tank: 22, spg: 9 }, to: { sam: 4 }, kind: 'war', scale: 'all' }
test('계급은 점수가 늘수록 오르고 끝이 있다', () => {
  let last = -1; for (let x = 0; x < 9000; x += 50) { const r = rankOf(x); assert.ok(r.i >= last && r.k >= 0 && r.k <= 1); last = r.i }
  assert.equal(rankOf(1e6).next, null); assert.equal(rankOf(0).name, '소위')
})
test('훈장은 한 번만 받고, 진 전투에서는 승리 훈장을 받지 않는다', () => {
  const s = {}; assert.equal(award(s, base).got.length, Object.keys(MEDALS).length); assert.equal(award(s, base).got.length, 0)
  assert.deepEqual(award({}, { ...base, win: false, stopped: 0, razed: 0 }).got, [])
})
test('승부를 가른 이유는 실제 기록에서 고른다', () => {
  assert.match(decisive(base)[0], /주력전차가 적 22개/); assert.match(decisive({ ...base, win: false, razed: 0 })[0], /방공/); assert.equal(decisive({ ...base, by: {}, razed: 0, stopped: 0, held: 0 }).length, 0)
})
