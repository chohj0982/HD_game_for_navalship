import test from 'node:test'
import assert from 'node:assert/strict'
import { CRAFT } from './craft.js'
import { APT } from './nav.js'
import { flyAll } from './flyall.js'

for (const id of Object.keys(CRAFT)) test(`${id}: 자동 이륙부터 자동 착륙까지`, () => {
  const r = flyAll(id)
  assert.equal(r.over, null, JSON.stringify(r.over)); assert.ok(r.done, 'not done')
  assert.ok(r.touch.sink < 2.2, `sink ${r.touch.sink}`); assert.ok(Math.abs(r.touch.off) < 8, `off ${r.touch.off}`); assert.ok(r.touch.along > 0 && r.touch.along < 900, `along ${r.touch.along}`)
})
test('옆바람 25노트에서도 자동 착륙', () => { const r = flyAll('b738', 'RKPK', 'RKPC', { wind: [7, -11] }); assert.ok(r.done && r.touch.sink < 2.5 && Math.abs(r.touch.off) < 10, JSON.stringify(r)) })
test('공항 일곱 곳 자료', () => assert.equal(Object.keys(APT).length, 7))
