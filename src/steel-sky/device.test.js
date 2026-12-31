import test from 'node:test'
import assert from 'node:assert/strict'
import { levelFor, pixelRatio, keepFew } from './device.js'

test('기기와 그래픽카드로 화질 단계를 고른다', () => {
  assert.equal(levelFor('phone', 'Apple GPU'), 0)
  assert.equal(levelFor('tablet', 'Apple GPU'), 1)
  assert.equal(levelFor('pc', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11)'), 3)
  assert.equal(levelFor('pc', 'ANGLE (AMD, AMD Radeon RX 6600)'), 3)
  assert.equal(levelFor('pc', 'ANGLE (AMD, AMD Radeon(TM) Graphics)'), 2)
  assert.equal(levelFor('pc', 'ANGLE (Intel, Intel(R) UHD Graphics 630)'), 1)
  assert.equal(levelFor('pc', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)'), 2)
  assert.equal(levelFor('pc', 'NVIDIA GeForce GTX 1660'), 3)
  assert.equal(levelFor('pc', 'NVIDIA GeForce MX450'), 2)
  assert.equal(levelFor('pc', 'Google SwiftShader'), 0)
})
test('휴대폰은 화소 수를 줄이고 컴퓨터는 늘린다', () => {
  const px = (q, w, h, d, k) => pixelRatio(q, w, h, d, k) ** 2 * w * h
  assert.ok(px(1, 393, 852, 3, 'phone') <= 1.3e6 && px(0, 393, 852, 3, 'phone') <= 0.7e6)
  assert.equal(pixelRatio(3, 1920, 1080, 1, 'pc'), 1.5)
  assert.equal(pixelRatio(3, 1920, 1080, 2, 'pc'), 2)
  assert.ok(px(3, 3840, 2160, 2, 'pc') <= 14.9e6)
})
test('보관함은 오래된 것부터 비운다', () => {
  const out = [], c = keepFew(2, (v) => out.push(v)); c.set('a', 1); c.set('b', 2); c.get('a'); c.set('c', 3)
  assert.deepEqual(out, [2]); assert.ok(c.has('a') && c.has('c'))
})
