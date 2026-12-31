// 태극과 태극기의 방향을 지키는 시험. 돌아가거나 거꾸로 되거나 거울처럼 뒤집히면 실패한다.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { taeguk, taegukLine, taegukgi, FLAG, MARK, markGeometry, TILT } from './insignia.js'
import * as LIV from './flight/liveries.js'

/** 캔버스를 흉내 내어 한 점의 색을 알아낸다. 그리는 순서대로 덮으므로 마지막에 칠한 색이 남는다 */
function probe(px, py) {
  let M = [1, 0, 0, 1, 0, 0], path = []; const stack = [], T = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]]
  const mul = (a, b, c, d, e, f) => { M = [M[0] * a + M[2] * b, M[1] * a + M[3] * b, M[0] * c + M[2] * d, M[1] * c + M[3] * d, ...T(e, f)] }
  const inside = (P) => { let w = false; for (let i = 0, j = P.length - 1; i < P.length; j = i, i += 1) { const [a, b] = P[i], [c, d] = P[j]; if ((b > py) !== (d > py) && px < ((c - a) * (py - b)) / (d - b) + a) w = !w } return w }
  const base = {
    color: null, lines: [], fillStyle: '#000',
    save() { stack.push(M) }, restore() { M = stack.pop() }, translate: (x, y) => mul(1, 0, 0, 1, x, y), rotate: (a) => mul(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0), scale: (x, y) => mul(x, 0, 0, y, 0, 0),
    beginPath() { path = [] }, closePath() {}, moveTo(x, y) { path.push(T(x, y)) }, lineTo(x, y) { path.push(T(x, y)) },
    arc(x, y, r, a, b, ccw = false) { const F = Math.PI * 2; let d = b - a; if (Math.abs(d) >= F) d = F; else if (ccw) d = -((((a - b) % F) + F) % F); else d = ((d % F) + F) % F; for (let i = 0; i <= 90; i += 1) { const q = a + (d * i) / 90; path.push(T(x + Math.cos(q) * r, y + Math.sin(q) * r)) } },
    fill() { if (path.length && inside(path)) base.color = base.fillStyle }, stroke() { base.lines.push(path) },
    fillRect(x, y, w, h) { if (inside([T(x, y), T(x + w, y), T(x + w, y + h), T(x, y + h)])) base.color = base.fillStyle },
  }
  return new Proxy(base, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true } })
}
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), kind = (c) => { if (!c) return '-'; const [r, g, b] = rgb(c.length === 4 ? '#' + [...c.slice(1)].map((q) => q + q).join('') : c); return r > 150 && g < 90 ? '빨강' : b > 120 && r < 80 ? '파랑' : r > 200 ? '흰색' : '검정' }
const at = (draw, x, y) => { const g = probe(x, y); draw(g); return kind(g.color) }

/** 원 안의 규격: 위 빨강, 아래 파랑, 빨강 머리는 왼쪽, 파랑 머리는 오른쪽 */
function upright(draw, cx, cy, r, name) {
  const p = (x, y) => at(draw, cx + x * r, cy + y * r)
  assert.equal(p(0.05, -0.85), '빨강', name + ' 위'); assert.equal(p(-0.05, 0.85), '파랑', name + ' 아래')
  const c = Math.cos(TILT) / 2, s = Math.sin(TILT) / 2
  assert.equal(p(-c, -s), '빨강', name + ' 왼쪽 머리'); assert.equal(p(c, s), '파랑', name + ' 오른쪽 머리')
  // 머리 끝: 왼쪽 반원은 대각선 아래, 오른쪽 반원은 대각선 위. 거울처럼 뒤집히면 여기서 걸린다
  const nx = -Math.sin(TILT) * 0.4, ny = Math.cos(TILT) * 0.4
  assert.equal(p(-c + nx, -s + ny), '빨강', name + ' 빨강 머리가 아래로'); assert.equal(p(c - nx, s - ny), '파랑', name + ' 파랑 머리가 위로')
}

test('태극은 빨강이 위, 파랑이 아래이고 규격대로 기운다', () => {
  upright((g) => taeguk(g, 100, 100, 50), 100, 100, 50, 'taeguk')
  upright((g) => MARK.kr(g, 512, 256), 256, 128, 256 * 0.36, '공군 표식')
  upright((g) => FLAG.kr(g, 384, 256), 192, 128, 64, '태극기')
  upright((g) => LIV.flag(g, 200, 200, 200), 200, 200, 50, '수송기 태극기')
  // 저시인성 두 색 표식은 색을 빨강과 파랑으로 바꿔 같은 규격으로 본다
  upright((g) => LIV.roundelKr(g, 100, 100, 50, '#cd2e3a', '#0047a0'), 100, 100, 50, '수송기 표식')
  const heli = (x, y) => { const g = probe(128 * 2 + x * 92, 128 + y * 92); MARK.krheli(g, 512, 256); return g.color }; assert.equal(heli(0.05, -0.85), '#23271f'); assert.equal(heli(-0.05, 0.85), '#8d8a68'); assert.equal(heli(-0.42 - 0.22, -0.28 + 0.33), '#23271f')
})
test('저시인성 표식의 태극 선도 같은 방향이다', () => {
  for (const draw of [(g) => taegukLine(g, 0, 0, 1), (g) => { g.scale(1 / (256 * 0.4), 1 / (256 * 0.4)); g.translate(-256, -128); MARK.krlo(g, 512, 256) }]) {
    const g = probe(9, 9); draw(g); const l = g.lines.at(-1), a = l[0], b = l.at(-1)
    assert.ok(a[0] < -0.8 && a[1] < -0.5, '왼쪽 위에서 시작'); assert.ok(b[0] > 0.8 && b[1] > 0.5, '오른쪽 아래에서 끝')
    // 앞 절반은 대각선 아래로, 뒤 절반은 위로 부푼다
    const off = ([x, y]) => -Math.sin(TILT) * x + Math.cos(TILT) * y; assert.ok(off(l[45]) > 0.4); assert.ok(off(l.at(-45)) < -0.4)
  }
})
test('건곤감리가 제자리에 있다', () => {
  const W = 384, H = 256, D = 128, d = D * (0.5 + 0.25 + 1 / 6), step = D / 12 + D / 24
  const read = (a) => [1, 0, -1].map((i) => { const q = d + i * step; return at((g) => taegukgi(g, W, H), W / 2 + Math.cos(a) * q, H / 2 + Math.sin(a) * q) === '검정' ? 1 : 0 })
  assert.deepEqual(read(Math.PI + TILT), [1, 1, 1], '건 왼쪽 위'); assert.deepEqual(read(TILT), [0, 0, 0], '곤 오른쪽 아래')
  assert.deepEqual(read(-TILT), [0, 1, 0], '감 오른쪽 위'); assert.deepEqual(read(Math.PI - TILT), [1, 0, 1], '리 왼쪽 아래')
})
test('기체와 깃발에 붙은 면이 돌아가거나 뒤집히지 않는다', async () => {
  const { modelOf } = await import('./models.js'), { flagGeometry } = await import('./insignia.js'), { ARMIES, UNITS } = await import('./data.js'), { HELIS } = await import('./flight/helis.js')
  // 바깥에서 볼 때 그림의 오른쪽이 화면 오른쪽, 그림의 위가 하늘 쪽
  const check = (g, name) => {
    const p = g.attributes.position, t = g.attributes.uv, ix = g.index.array, v = (i) => new THREE.Vector3().fromBufferAttribute(p, i); let n = 0
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], A = v(a), e1 = v(b).sub(A), e2 = v(c).sub(A), N = e1.clone().cross(e2).normalize(); if (Math.abs(N.z) < 0.3) continue
      const du1 = t.getX(b) - t.getX(a), dv1 = t.getY(b) - t.getY(a), du2 = t.getX(c) - t.getX(a), dv2 = t.getY(c) - t.getY(a), det = du1 * dv2 - du2 * dv1
      const U = e1.clone().multiplyScalar(dv2).addScaledVector(e2, -dv1).divideScalar(det).normalize(), V = e2.clone().multiplyScalar(du1).addScaledVector(e1, -du2).divideScalar(det).normalize()
      assert.ok(V.y > 0.6, name + ' 위가 하늘'); assert.ok(U.dot(new THREE.Vector3(0, 1, 0).cross(N).normalize()) > 0.6, name + ' 좌우'); n += 1
    }
    assert.ok(n > 0, name)
  }
  const list = new Set([...ARMIES.kr.ids, 'kf21', 'f15k', 'f35', 'f16', ...Object.keys(HELIS)]); let seen = 0
  for (const id of list) if (UNITS[id]?.dom === 'air' || HELIS[id]) {
    const m = modelOf(id, true), side = (m.marks ?? []).filter((q) => Math.abs(q.u[0]) > 0.7); if (side.length) { check(markGeometry(side), id); seen += 1 }
    for (const d of m.decals ?? []) check(markGeometry(d.at), id + d.k)
  }
  assert.ok(seen >= 5, '표식이 있는 기종 ' + seen)
  check(flagGeometry('kr', 3.6), '함정 깃발')
})
