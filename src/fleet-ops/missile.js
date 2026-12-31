// 3D 미사일: 동체·날개·꼬리 화염·연기 꼬리·수직 발사 연출.
// 형상은 일반적인 대함·함대공·탄도 미사일의 공통 모양(원통 동체+뾰족한 머리+십자 날개)을
// 게임용으로 단순화한 것이며 특정 실제 무기의 치수나 성능을 재현하지 않는다.
// 화면 크기는 함정 옆에서도 보이도록 실제보다 크게 그린다.
import * as THREE from 'three'
import { softDot } from '../submarine/textures.js'
import { puffs } from './wreck.js'

let dot = null
const dotTex = () => (dot ||= softDot(64))
const Z = new THREE.Vector3(0, 0, 1)

/** 종류별 모양: 길이·지름·날개·색 */
const KINDS = {
  // 대함 순항: 가운데 접는 날개 + 꼬리 날개, 회색 동체·어두운 머리(탐색기 덮개)
  asm: { len: 3.6, r: 0.24, nose: 0.55, body: '#c9ced3', noseCol: '#3a4048', band: '#d9862b', wing: 0.62, tail: 0.5, flame: 1.4 },
  // 함대공: 가늘고 긴 흰 동체, 꼬리 날개 크고 가운데 띠 날개
  sam: { len: 3.2, r: 0.17, nose: 0.9, body: '#f1f3f4', noseCol: '#e3e6e8', band: '#3c8fd4', wing: 0.34, tail: 0.46, flame: 1.7 },
  // 탄도탄: 굵고 짧은 원뿔 머리, 날개 작음, 재진입 열 빛
  bm: { len: 6.4, r: 0.5, nose: 2.1, body: '#6b6f72', noseCol: '#3d3a37', band: '#9a3324', wing: 0, tail: 0.6, flame: 0 },
}

const cache = new Map()
function parts(kind) {
  if (cache.has(kind)) return cache.get(kind)
  const k = KINDS[kind]
  // 동체: 뒤쪽 살짝 좁아지는 보트테일 → 원통 → 오자이브 머리 (Lathe, +y가 머리)
  const pts = []
  const L = k.len
  pts.push(new THREE.Vector2(0.001, 0))
  pts.push(new THREE.Vector2(k.r * 0.78, 0))
  pts.push(new THREE.Vector2(k.r, L * 0.06))
  pts.push(new THREE.Vector2(k.r, L - k.nose))
  for (let i = 1; i <= 8; i += 1) {
    const t = i / 8
    pts.push(new THREE.Vector2(Math.max(0.001, k.r * Math.cos(t * Math.PI * 0.5) ** 0.85), L - k.nose + k.nose * t))
  }
  const body = new THREE.LatheGeometry(pts, 18)
  body.rotateX(Math.PI / 2) // +y → +z (머리 방향 +z)
  body.translate(0, 0, -L * 0.5)
  // 머리 덮개(색이 다른 부분)
  const nosePts = pts.slice(-9).map((p) => new THREE.Vector2(p.x * 1.02, p.y))
  const nose = new THREE.LatheGeometry(nosePts, 18)
  nose.rotateX(Math.PI / 2)
  nose.translate(0, 0, -L * 0.5)
  const band = new THREE.CylinderGeometry(k.r * 1.03, k.r * 1.03, L * 0.05, 18, 1, true)
  band.rotateX(Math.PI / 2)
  band.translate(0, 0, L * 0.18)
  // 날개(사다리꼴 판)
  const fin = (span, root, tip, sweep) => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(span, -sweep)
    s.lineTo(span, -sweep - tip)
    s.lineTo(0, -root)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false })
    g.translate(0, 0, -0.02)
    g.rotateX(Math.PI / 2) // shape x→바깥(반지름), shape y→동체 축 z, 두께→y
    return g
  }
  const fins = []
  if (k.tail) {
    const g = fin(k.tail, L * 0.16, L * 0.07, L * 0.07)
    for (let i = 0; i < 4; i += 1) fins.push({ g, z: -L * 0.5 + L * 0.17, a: Math.PI / 4 + (i * Math.PI) / 2 })
  }
  if (k.wing) {
    const g = fin(k.wing, L * 0.2, L * 0.1, L * 0.08)
    for (let i = 0; i < 4; i += 1) fins.push({ g, z: L * 0.08, a: Math.PI / 4 + (i * Math.PI) / 2, wing: true })
  }
  const mats = {
    body: new THREE.MeshStandardMaterial({ color: k.body, roughness: 0.42, metalness: 0.35 }),
    nose: new THREE.MeshStandardMaterial({ color: k.noseCol, roughness: 0.55, metalness: 0.1 }),
    band: new THREE.MeshStandardMaterial({ color: k.band, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }),
    fin: new THREE.MeshStandardMaterial({ color: k.body, roughness: 0.5, metalness: 0.3 }),
    flameOut: new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
    flameIn: new THREE.MeshBasicMaterial({ color: '#fff4c8', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  }
  // 꼬리 화염: 바깥(주황)·안(하양) 두 겹 원뿔, -z 방향으로 뻗음
  const flame = new THREE.ConeGeometry(k.r * 0.95, 1, 12, 1, true)
  flame.rotateX(-Math.PI / 2)
  flame.translate(0, 0, -0.5)
  const flameIn = new THREE.ConeGeometry(k.r * 0.55, 1, 10, 1, true)
  flameIn.rotateX(-Math.PI / 2)
  flameIn.translate(0, 0, -0.5)
  const out = { k, body, nose, band, fins, mats, flame, flameIn }
  cache.set(kind, out)
  return out
}

/** 미사일 한 발의 3D 모델. userData.flame으로 화염을 깜빡인다. */
export function buildMissile(kind = 'asm') {
  const P = parts(kind)
  const g = new THREE.Group()
  g.add(new THREE.Mesh(P.body, P.mats.body))
  g.add(new THREE.Mesh(P.nose, P.mats.nose))
  g.add(new THREE.Mesh(P.band, P.mats.band))
  for (const f of P.fins) {
    const m = new THREE.Mesh(f.g, P.mats.fin)
    m.position.set(Math.cos(f.a) * P.k.r * 0.9, Math.sin(f.a) * P.k.r * 0.9, f.z)
    m.rotation.z = f.a
    g.add(m)
  }
  const flames = new THREE.Group()
  flames.position.z = -P.k.len * 0.5
  if (P.k.flame) {
    flames.add(new THREE.Mesh(P.flame, P.mats.flameOut), new THREE.Mesh(P.flameIn, P.mats.flameIn))
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: '#ffb766', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    glow.scale.setScalar(1.8)
    glow.position.z = -0.25
    flames.add(glow)
  } else {
    // 탄도탄 재진입: 머리 쪽 붉은 열
    const heat = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: '#ff7a3a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    heat.scale.setScalar(5)
    heat.position.z = P.k.len
    flames.add(heat)
  }
  g.add(flames)
  g.userData.flame = flames
  g.userData.flameLen = P.k.flame
  g.traverse((o) => { o.frustumCulled = false })
  return g
}

// ── 비행 경로 ────────────────────────────────────────
const up = (v, y) => v.clone().setY(y)

/** 대함 미사일: 수직 발사 → 기울어 낮게 바다 스치듯 → 표적 앞에서 솟구쳤다 내리꽂기 */
export function asmPath(from, to) {
  const flat = to.clone().sub(from).setY(0)
  const d = flat.length()
  const dir = flat.normalize()
  if (d < 26) return new THREE.CatmullRomCurve3([from, from.clone().add(new THREE.Vector3(0, 7, 0)).addScaledVector(dir, 2), up(from.clone().lerp(to, 0.6), 7), to], false, 'centripetal')
  const skim = 3.2
  return new THREE.CatmullRomCurve3([
    from,
    from.clone().add(new THREE.Vector3(0, 9, 0)).addScaledVector(dir, 1.5),
    up(from.clone().addScaledVector(dir, Math.min(16, d * 0.22)), skim + 3),
    up(from.clone().lerp(to, 0.55), skim),
    up(to.clone().addScaledVector(dir, -Math.min(12, d * 0.16)), skim + 6),
    to,
  ], false, 'centripetal')
}

/** 함대공 요격탄: 수직으로 솟아오른 뒤 만나는 점으로 꺾여 들어감 */
export function samPath(from, meet, loft = 10) {
  const dir = meet.clone().sub(from).setY(0)
  const d = dir.length()
  dir.normalize()
  const top = Math.max(meet.y, from.y) + loft
  return new THREE.CatmullRomCurve3([
    from,
    from.clone().add(new THREE.Vector3(0, Math.min(loft, 8), 0)),
    up(from.clone().addScaledVector(dir, d * 0.45), top),
    meet,
  ], false, 'centripetal')
}

/** 탄도탄: 높은 곳에서 거의 곧게 떨어짐 */
export function bmPath(from, to) {
  const mid = from.clone().lerp(to, 0.5)
  mid.y += 12
  return new THREE.QuadraticBezierCurve3(from, mid, to)
}

/** 발사 연출: 수직 발사관 위 섬광·하얀 배기 구름이 갑판을 덮고 퍼짐 */
export function launchFx(w, at, kind = 'asm') {
  w.flash(at, '#ffe3a8', kind === 'sam' ? 3 : 3.6)
  const cloud = puffs(w, '#e8ecef', { life: 2.2, grow: 2.6, rise: 1.6, max: 16, opacity: 0.7, wind: 1.2 })
  cloud.emit(at.clone().add(new THREE.Vector3(0, -1.5, 0)), 10, 3.4, 3.2)
  const hot = puffs(w, '#ffb35a', { life: 0.4, additive: true, grow: 1.2, rise: 3, max: 4, opacity: 0.7, wind: 0 })
  hot.emit(at, 3, 0.8, 1.4)
}

/**
 * 경로를 따라 미사일을 날린다. upto(0~1)까지만 날고(요격 지점), 걸린 시간은 len*upto초.
 * 반환 Promise는 마지막 위치로 풀린다.
 */
export function flyMissile(w, curve, { kind = 'asm', len = 1.2, upto = 1, launch = true } = {}) {
  const m = buildMissile(kind)
  const scale = (kind === 'bm' ? 1 : 0.72) * (w.mobile ? 1.2 : 1)
  m.scale.setScalar(scale)
  w.fxGroup.add(m)
  const start = curve.getPointAt(0)
  if (launch && kind !== 'bm') launchFx(w, start, kind)
  const smoke = w.particles(kind === 'bm' ? 260 : 320, kind === 'bm' ? '#cfc6bd' : '#eef2f5', kind === 'bm' ? 26 : 17, kind === 'bm' ? 2 : 1.7)
  const hot = w.particles(90, '#ffe2b8', 9, 0.32, false, 0, true)
  const tan = new THREE.Vector3()
  const prev = start.clone()
  let t = 0
  const step = kind === 'bm' ? 0.7 : 0.32
  return new Promise((resolve) => {
    w.effects.push({
      update: (dt) => {
        t = Math.min(1, t + dt / (len * Math.max(0.05, upto)))
        // 처음 12%는 천천히 가속(부스터), 이후 일정 속도
        const s = (t < 0.12 ? (t * t) / 0.24 : t - 0.06) / 0.94
        const u = Math.min(1, s) * upto
        const p = curve.getPointAt(u)
        curve.getTangentAt(Math.min(0.999, u), tan)
        m.position.copy(p)
        m.quaternion.setFromUnitVectors(Z, tan.normalize())
        // 연기 꼬리: 지나온 길을 일정 간격으로 메움(빠를 때 끊기지 않게)
        const tail = p.clone().addScaledVector(tan, -(KINDS[kind].len * 0.55 * scale))
        const dist = tail.distanceTo(prev)
        const n = Math.floor(dist / step)
        for (let i = 1; i <= n; i += 1) smoke.emit(prev.clone().lerp(tail, (i * step) / dist), 1, 0.25)
        if (n) prev.lerp(tail, (n * step) / dist)
        hot.emit(tail, 3, 0.2)
        const fl = m.userData.flame
        if (m.userData.flameLen) {
          const f = m.userData.flameLen * (t < 0.12 ? 1.5 : 1) * (0.85 + Math.random() * 0.3)
          fl.children[0].scale.set(1, 1, f)
          fl.children[1].scale.set(1, 1, f * 0.6)
        } else fl.children[0].material.opacity = 0.6 + Math.random() * 0.4
        if (t >= 1) {
          w.fxGroup.remove(m)
          for (const c of m.children) if (c.isSprite) c.material.dispose()
          for (const c of m.userData.flame.children) if (c.isSprite) c.material.dispose()
          resolve(p)
          return true
        }
        return false
      },
    })
  })
}
