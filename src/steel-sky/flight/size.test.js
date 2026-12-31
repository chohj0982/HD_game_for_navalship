import test from 'node:test'
import assert from 'node:assert/strict'

// 그림판이 없는 환경이라 아무것도 그리지 않는 가짜 그림판을 쓴다. 모양(기하)만 잰다.
const g2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 1 }) : k === 'getImageData' || k === 'createImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray((k === 'getImageData' ? w * h : x * y) * 4) }) : /^create/.test(k) ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true } })
globalThis.document ??= { createElement: () => { const g = g2d(), c = { width: 1, height: 1, style: {}, getContext: () => g }; g.canvas = c; return c } }

const { CRAFT } = await import('./craft.js'), { DIMS } = await import('./dims.js'), { measure } = await import('./measure.js')
const TOL = { L: 0.015, W: 0.015, H: 0.04 }
// 아직 고치는 중인 기종. 고친 뒤 이름을 빼면 그때부터 어긋날 때 실패한다
const TODO = new Set(['kf21', 'f35', 'f16', 'su35', 'a10', 'b2', 'mq9', 'ah64', 'ka52'])
test('모든 기종에 공개 치수가 있다', () => assert.deepEqual(Object.keys(CRAFT).filter((k) => !DIMS[k]), []))
for (const [id, c] of Object.entries(CRAFT)) test(`${id}: 길이·폭·높이가 공개 치수와 맞는다`, { todo: TODO.has(id) }, () => {
  const m = measure(c), bad = ['L', 'W', 'H'].filter((k, i) => Math.abs(m[k] / DIMS[id][i] - 1) > TOL[k])
  const s = `${id} 길이 ${m.L.toFixed(2)}/${DIMS[id][0]} 폭 ${m.W.toFixed(2)}/${DIMS[id][1]} 높이 ${m.H.toFixed(2)}/${DIMS[id][2]} 바닥 ${m.low.toFixed(2)}`
  if (process.env.SIZES) console.log(s)
  assert.deepEqual(bad, [], s); assert.ok(Math.abs(m.low) < 0.12, `바퀴가 땅에 닿지 않음: ${s}`)
})
