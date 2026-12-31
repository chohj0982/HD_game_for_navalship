// 화면에 뜨는 모델 그대로의 크기를 잰다. 시험(size.test.js)과 크기 비교 화면이 함께 쓴다.
import * as THREE from 'three'
import { CraftView } from './craftview.js'

// 공개 높이가 꼬리 회전날개를 뺀 값인 헬기
const HUB = new Set(['kuh', 'ah64'])

export function measure(craft) {
  const v = new CraftView(craft, undefined, { high: true }); v.root.updateMatrixWorld(true)
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], p = new THREE.Vector3(), c = new THREE.Vector3(); let rotor = 0, body = -1e9
  const grow = (q) => ['x', 'y', 'z'].forEach((k, i) => { lo[i] = Math.min(lo[i], q[k]); hi[i] = Math.max(hi[i], q[k]) })
  v.inner.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.position || m.material.transparent || m.material.isShaderMaterial) return
    for (let q = m; q; q = q.parent) if (!q.visible) return
    const a = m.geometry.attributes.position, spin = craft.heli && v.a.spin.some((r) => r.o === m)
    if (!spin) { for (let i = 0; i < a.count; i += 1) { grow(p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld)); body = Math.max(body, p.y) } return }
    // 회전날개는 도는 원판으로 잰다
    c.setFromMatrixPosition(m.matrixWorld); let r = 0, y0 = 1e9, y1 = -1e9, main = 0
    for (let i = 0; i < a.count; i += 1) { p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).sub(c); main = Math.max(main, Math.hypot(p.x, p.z)); r = Math.max(r, p.length()); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    if (main > 4) { rotor = Math.max(rotor, main * 2); grow(p.set(c.x - main, c.y + y0, 0)); grow(p.set(c.x + main, c.y + y1, 0)); body = Math.max(body, c.y + y1) } else { grow(p.set(c.x - r, c.y - r, c.z)); grow(p.set(c.x + r, c.y + r, c.z)) }
  })
  return { L: hi[0] - lo[0], W: craft.heli ? rotor : hi[2] - lo[2], H: (HUB.has(craft.id) ? body : hi[1]) + craft.h, low: lo[1] + craft.h }
}
