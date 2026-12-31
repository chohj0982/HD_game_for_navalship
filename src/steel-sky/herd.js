// 멀리 있는 차량과 비행기를 한꺼번에 그린다. 같은 모양끼리 묶어 부대가 수백 개여도 그리기 호출이 늘지 않게 한다
import * as THREE from 'three'
import { Bag, S } from './kit.js'

/** 멀리서 보는 궤도와 바퀴: 바퀴 하나하나 대신 옆모습만 남긴 덩어리 두 개 */
export function farGear(model) {
  if (model.gearFar) return model.gearFar
  const g = model.gear[0]; g.computeBoundingBox()
  const { min, max } = g.boundingBox, b = new Bag(false), h = max.y - min.y, w = Math.min(0.62, (max.z - min.z) * 0.2), n = min.y, l = max.x - min.x
  for (const s of [-1, 1]) {
    const z = s * (Math.max(Math.abs(min.z), Math.abs(max.z)) - w / 2)
    b.prism([[min.x, n + h * 0.55], [min.x + l * 0.08, n + h], [max.x - l * 0.08, n + h], [max.x, n + h * 0.6], [max.x - l * 0.13, n], [min.x + l * 0.11, n]], z - w / 2, z + w / 2, S.track, { c: 0 })
  }
  return (model.gearFar = b.build())
}

const LIT = (m) => m.isMeshStandardMaterial || m.isMeshBasicMaterial
export class Herd {
  constructor(scene) { this.scene = scene; this.sets = new Map(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.ball = new THREE.Sphere() }

  begin(camera) {
    camera.updateMatrixWorld()
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const s of this.sets.values()) s.n = 0
  }

  /** 화면 안에 있으면 그릴 목록에 더한다. far면 궤도를 단순한 모양으로 바꾼다 */
  add(m, r, far) {
    this.ball.center.copy(m.root.position); this.ball.radius = r + 6
    if (!this.fr.intersectsSphere(this.ball)) return
    m.root.updateMatrixWorld(true)
    this.walk(m.root, m, far)
  }

  walk(o, m, far) {
    if (!o.visible && o !== m.root) return
    if (o.isMesh && LIT(o.material)) this.put(o === m.gear && far ? farGear(m.model) : o === m.stores ? m.model.stores : o.geometry, o)
    for (const c of o.children) this.walk(c, m, far)
  }

  put(geo, o) {
    const k = `${geo.id}:${o.material.id}`
    let s = this.sets.get(k)
    if (!s) this.sets.set(k, s = { geo, mat: o.material, max: 0, n: 0, idle: 0, mesh: null, src: o })
    if (s.n >= s.max) {
      const old = s.mesh
      s.max = Math.max(8, s.max * 2)
      s.mesh = new THREE.InstancedMesh(geo, s.mat, s.max)
      s.mesh.frustumCulled = false; s.mesh.castShadow = o.castShadow; s.mesh.receiveShadow = o.receiveShadow; s.mesh.renderOrder = o.renderOrder
      if (old) { s.mesh.instanceMatrix.array.set(old.instanceMatrix.array); this.scene.remove(old); old.dispose() }
      this.scene.add(s.mesh)
    }
    s.mesh.setMatrixAt(s.n, o.matrixWorld); s.n += 1
  }

  end() {
    for (const [k, s] of this.sets) {
      s.mesh.count = s.n; s.mesh.visible = s.n > 0
      if (s.n) { s.mesh.instanceMatrix.needsUpdate = true; s.idle = 0 } else if ((s.idle += 1) > 600) { this.scene.remove(s.mesh); s.mesh.dispose(); this.sets.delete(k) } // 오래 안 쓴 묶음은 내려놓는다
    }
  }

  get calls() { let n = 0; for (const s of this.sets.values()) if (s.n) n += 1; return n }
  dispose() { for (const s of this.sets.values()) { this.scene.remove(s.mesh); s.mesh.dispose() } this.sets.clear() }
}
