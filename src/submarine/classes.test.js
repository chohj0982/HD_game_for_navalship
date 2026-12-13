import assert from 'node:assert/strict'
import test from 'node:test'
import { SUB_CLASSES, hullRadius, tailAngles } from './classes.js'

test('선체 반지름은 선수 끝 0에서 시작해 지름의 절반을 넘지 않는다', () => {
  for (const cls of Object.values(SUB_CLASSES)) {
    assert.equal(hullRadius(cls, 0), 0)
    let max = 0
    for (let s = 0; s <= cls.length; s += 0.5) max = Math.max(max, hullRadius(cls, s))
    assert.ok(Math.abs(max - cls.beam / 2) < 1e-9)
    assert.ok(hullRadius(cls, cls.length) < cls.beam * 0.1)
  }
})

test('3,000톤급은 공개 개요 수치를 쓰고, 차세대는 가정 표시가 붙는다', () => {
  const k = SUB_CLASSES.k3000
  assert.equal(k.length, 83.5)
  assert.equal(k.beam, 9.6)
  assert.equal(k.vls, 6)
  assert.ok(SUB_CLASSES.n.stats.every(([, , assumed]) => assumed))
})

test('구획 띠는 선수부터 선미까지 빈틈없이 이어진다', () => {
  for (const cls of Object.values(SUB_CLASSES)) {
    const parts = cls.compartments
    assert.equal(parts[0][1], 0)
    assert.equal(parts.at(-1)[2], 1)
    for (let i = 1; i < parts.length; i += 1) assert.equal(parts[i][1], parts[i - 1][2])
  }
})

test('十자타와 X타는 각 4장, 45도 차이', () => {
  assert.deepEqual(tailAngles('plus'), [0, 90, 180, 270])
  assert.deepEqual(tailAngles('x'), [45, 135, 225, 315])
})
