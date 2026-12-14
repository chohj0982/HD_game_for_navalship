import assert from 'node:assert/strict'
import test from 'node:test'
import { incidentFor, incidents, stories, themes } from './missions.js'
import { assemblyFor, designSummary, reviewFrames, reviewTrim, trialFor } from './review.js'

test('the five submarine design fields are offered in the user order', () => {
  assert.deepEqual(Object.values(themes).map(({ role }) => role), ['선체', '종합', '전무장', '기장', '선장'])
  for (const theme of Object.values(themes)) {
    assert.deepEqual(theme.requirements.map(({ answer }) => answer).sort(), ['accept', 'adjust', 'hold'])
  }
})

test('frames must reinforce both sides of the hatch and keep gaps within two slots', () => {
  assert.equal(reviewFrames([2, 4, 6], 'upper').passed, true)
  assert.equal(reviewFrames([1, 2, 4, 6], 'upper').passed, true)
  assert.equal(reviewFrames([2, 3, 4, 6], 'upper').cause, 'on-hatch')
  const missing = reviewFrames([2, 6, 7], 'upper')
  assert.equal(missing.cause, 'reinforce')
  assert.equal(missing.fault, 4)
  const wide = reviewFrames([2, 4], 'upper')
  assert.equal(wide.cause, 'gap')
  assert.deepEqual([wide.wide.from, wide.wide.to], [4, 8])
  assert.equal(reviewFrames([2, 4, 6, 7], 'lower').passed, true)
  assert.equal(reviewFrames([1, 2, 4, 6, 7], 'lower').cause, 'stock')
})

test('trim balances only with the battery low and the moment at zero', () => {
  assert.equal(reviewTrim({ battery: { x: -2, layer: 'lower' }, tank: { x: 0, layer: 'upper' } }).passed, true)
  assert.equal(reviewTrim({ battery: { x: -1, layer: 'lower' }, tank: { x: -2, layer: 'lower' } }).passed, true)
  const high = reviewTrim({ battery: { x: -2, layer: 'upper' }, tank: { x: 0, layer: 'lower' } })
  assert.equal(high.moment, 0)
  assert.equal(high.passed, false)
  assert.equal(reviewTrim({ battery: { x: 0, layer: 'lower' }, tank: { x: 0, layer: 'upper' } }).moment, 4)
  assert.equal(reviewTrim({ battery: null, tank: null }).placed, false)
})

test('new fields carry their design into production and trials', () => {
  const hull = { theme: 'hull', voyage: 1, design: { side: 'lower', frames: [2, 4, 6, 7], maxGap: 2 } }
  assert.equal(assemblyFor(hull).sides[assemblyFor(hull).side], '뒤쪽 해치')
  assert.match(designSummary(hull), /뒤쪽 해치/)
  assert.equal(trialFor(hull).anomaly, true)
  assert.equal(trialFor({ ...hull, voyage: 2 }).facts[1], '해치 주변 변형 범위 안')
  const general = { theme: 'general', voyage: 2, design: { battery: { x: -2, layer: 'lower' }, tank: { x: 0, layer: 'upper' }, side: 'upper' } }
  assert.equal(assemblyFor(general).module, '축전지 블록')
  assert.equal(trialFor(general).facts[1], '심도 유지됨')
})

test('engineering, electric and habitability fields keep working trials', () => {
  const pipe = trialFor({ theme: 'pipe', voyage: 1, design: { side: 'upper' } })
  const lamp = trialFor({ theme: 'electric', device: 'lamp', voyage: 2, design: { side: 'lower' } })
  const noise = trialFor({ theme: 'noise', voyage: 1, design: { slot: 'B', part: 'mount', noise: 2, vibration: 2 } })
  for (const trial of [pipe, lamp, noise]) {
    assert.equal(trial.facts.length, 2)
    assert.ok(trial.response)
  }
  assert.equal(noise.anomaly, true)
})

test('every field has an owner story and each incident has exactly one right answer', () => {
  for (const key of Object.keys(themes)) assert.ok(stories[key]?.text)
  for (const incident of incidents) assert.equal(incident.choices.filter(({ ok }) => ok).length, 1)
  assert.equal(incidentFor('pipe', 1).id, 'leak')
  assert.notEqual(incidentFor('pipe', 2).id, 'leak')
})
