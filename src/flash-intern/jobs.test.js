import test from 'node:test'
import assert from 'node:assert/strict'
import { computeResult, readSave, writeSave, JOBS, JOB_IDS } from './jobs.js'
import { GAMES } from './games.js'

test('미니게임 12개가 9개 직무를 모두 다룬다', () => {
  assert.equal(GAMES.length, 12)
  assert.deepEqual([...new Set(GAMES.map((g) => g.job))].sort(), [...JOB_IDS].sort())
})

test('빠르게 성공한 직무가 1위, 동점이면 전공 직무 우선', () => {
  const stats = [
    { job: 'electric', win: true, left: 1 },
    { job: 'hull', win: true, left: 1 },
    { job: 'trial', win: false, left: 0 },
  ]
  const r = computeResult(stats, 'elec')
  assert.equal(r.top[0], 'electric')
  assert.equal(r.score, 300)
  assert.equal(r.cleared, 2)
  assert.equal(computeResult(stats, 'naval').top[0], 'hull')
  assert.equal(r.type, JOBS.electric)
})

test('저장값: 최고 점수와 열린 직무가 쌓인다', () => {
  const mem = new Map()
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }
  let save = readSave(storage)
  assert.deepEqual(save, { best: 0, plays: 0, unlocked: [] })
  const stats = [{ job: 'deck', win: true, left: 0.5 }]
  save = writeSave(storage, save, computeResult(stats, 'mech'), stats)
  assert.deepEqual(readSave(storage), { best: 125, plays: 1, unlocked: ['deck'] })
})
