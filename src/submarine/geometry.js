// 잠수함 3D 형상 생성기(three.js 절차적 모델). 실제 도면이 아니라 공개 사진 수준의 일반 형태만 따른다.
import * as THREE from 'three'
import { hullRadius } from './classes.js'

const TAU = Math.PI * 2

// 선수 쪽 +X, 선미 쪽 -X. s(선수에서 잰 거리) → x 좌표.
export const sToX = (cls, s) => cls.length / 2 - s

function smooth(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// 길이 방향으로 곡률이 큰 선수·선미에 점을 더 촘촘히 둔다.
function stations(cls, count) {
  const out = []
  for (let i = 0; i <= count; i += 1) {
    const u = i / count
    const warped = u - Math.sin(u * TAU) * 0.075
    out.push(warped * cls.length)
  }
  return out
}

/** 압력선체 겉면(회전체). 이음매는 바닥(-Y)에 둔다. */
export function hullGeometry(cls, radial = 128, lengthwise = 220) {
  const points = stations(cls, lengthwise)
    .map((s) => new THREE.Vector2(Math.max(hullRadius(cls, s), 0.0001), cls.length / 2 - s))
    .reverse()
  const geometry = new THREE.LatheGeometry(points, radial, Math.PI / 2)
  geometry.rotateZ(-Math.PI / 2)
  return geometry
}

/** 선체 일부 구간·각도 범위만 감싸는 띠(소나창, 구획 표시 등). */
export function hullBand(cls, s0, s1, phi0, phi1, lift = 0.02, radial = 48, lengthwise = 60) {
  const positions = []
  const uvs = []
  const index = []
  for (let j = 0; j <= lengthwise; j += 1) {
    const s = s0 + (s1 - s0) * (j / lengthwise)
    const r = hullRadius(cls, s) + lift
    for (let i = 0; i <= radial; i += 1) {
      const phi = phi0 + (phi1 - phi0) * (i / radial)
      positions.push(sToX(cls, s), r * Math.cos(phi), r * Math.sin(phi))
      uvs.push(i / radial, j / lengthwise)
    }
  }
  for (let j = 0; j < lengthwise; j += 1) {
    for (let i = 0; i < radial; i += 1) {
      const a = j * (radial + 1) + i
      const b = a + radial + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * 원통형 압력선체 위 트렁크(자유 침수 상부 구조물). 단면은 둥근 모서리 사각형(초타원)이고,
 * 선체 원과 합집합을 이룬다. 위는 평갑판, 옆은 거의 수직인 벽이 선체에 얹힌다.
 * 반환하는 radiusAt(s, φ)은 축에서 φ 방향으로 잰 바깥면까지 거리. φ는 정상부(+Y)에서 +Z 쪽 각도.
 */
export function casingProfile(cls) {
  const L = cls.length
  const R = cls.beam / 2
  const c0 = cls.hull.casing * cls.beam
  const a0 = cls.hull.casingWidth * cls.beam
  const s0 = cls.hull.casingStart * L
  const s1 = cls.hull.casingEnd * L
  const ramp = L * 0.07
  // 앞쪽은 선수 곡면을 따라 짧게 올라오고, 뒤쪽은 길게 선체로 줄어든다.
  const fade = (s) => smooth(s0, s0 + L * 0.07, s) * (1 - smooth(s1 - ramp, s1, s))
  const box = (s) => {
    const r = hullRadius(cls, s)
    // 선수 곡면에서는 트렁크 높이도 선체 반지름에 맞춰 함께 줄여 턱이 생기지 않게 한다.
    const f = fade(s) * (s < L * 0.5 ? (r / R) ** 10 : 1)
    const top = r + c0 * f
    return { r, f, top, half: Math.min(a0, r * 0.78) * (0.55 + 0.45 * f) }
  }
  const radiusAt = (s, phi) => {
    const { r, f, top, half } = box(s)
    if (f <= 0.001) return r + 0.015
    const yc = top / 2
    const b = top / 2
    const n = 5
    const sz = Math.sin(phi)
    const cy = Math.cos(phi)
    const inside = (t) => Math.abs((t * sz) / half) ** n + Math.abs((t * cy - yc) / b) ** n <= 1
    let lo = 0
    let hi = top * 1.5
    if (!inside(hi * 0.0001 + 0.01)) return r + 0.015
    for (let k = 0; k < 30; k += 1) {
      const mid = (lo + hi) / 2
      if (inside(mid)) lo = mid
      else hi = mid
    }
    // 끝으로 갈수록 트렁크가 선체로 스며들도록 돌출량 자체를 줄인다.
    return r + 0.015 + Math.max(0, lo - r) * Math.min(1, f * 1.4)
  }
  const deckHeight = (s) => box(s).top
  const halfWidth = (s) => box(s).half
  const phiFoot = Math.asin(Math.min(a0 / R, 0.95)) + 0.25
  return { s0, s1, phiFoot, radiusAt, deckHeight, halfWidth, lift: (s) => box(s).top - box(s).r, R }
}

export function casingGeometry(cls, { radial = 128, lengthwise = 200, span = null, lift = 0 } = {}) {
  const p = casingProfile(cls)
  const positions = []
  const uvs = []
  const index = []
  const sA = p.s0 - 0.5
  const sB = p.s1 + 0.5
  for (let j = 0; j <= lengthwise; j += 1) {
    const s = sA + (sB - sA) * (j / lengthwise)
    for (let i = 0; i <= radial; i += 1) {
      const half = span ?? p.phiFoot + 0.08
      const phi = -half + 2 * half * (i / radial)
      const rho = p.radiusAt(s, phi) + lift
      positions.push(sToX(cls, s), rho * Math.cos(phi), rho * Math.sin(phi))
      uvs.push((phi * p.R) / (Math.PI * cls.beam), s / (Math.PI * cls.beam))
    }
  }
  for (let j = 0; j < lengthwise; j += 1) {
    for (let i = 0; i < radial; i += 1) {
      const a = j * (radial + 1) + i
      const b = a + radial + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** NACA 4자리 대칭 익형 두께(반두께, 시위 1 기준). */
export function nacaHalf(u, t) {
  const x = Math.min(Math.max(u, 0), 1)
  return 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
}

function sectionLoop(count, t) {
  // 앞전에 점을 모으는 코사인 분포로 둥근 앞전을 만든다.
  const pts = []
  for (let i = 0; i <= count; i += 1) {
    const u = (1 - Math.cos((i / count) * Math.PI)) / 2
    pts.push([u, nacaHalf(u, t)])
  }
  const loop = []
  for (let i = pts.length - 1; i >= 0; i -= 1) loop.push([pts[i][0], pts[i][1]])
  for (let i = 1; i < pts.length - 1; i += 1) loop.push([pts[i][0], -pts[i][1]])
  return loop
}

/**
 * 날개(타·수평타). 국부 좌표: 시위는 -X(앞전 x=0), 두께는 Z, 스팬은 +Y.
 * 끝단은 둥글게 줄여 닫는다.
 */
export function finGeometry({ root, tip, span, sweep = 0, thick = 0.12, rootDepth = 0.6, chordSeg = 28, spanSeg = 14 }) {
  const loop = sectionLoop(chordSeg, thick)
  const n = loop.length
  const positions = []
  const index = []
  const rows = spanSeg + 4
  for (let j = 0; j <= rows; j += 1) {
    const tipRow = j > spanSeg
    const k = tipRow ? (j - spanSeg) / 4 : 0
    const f = tipRow ? 1 : j / spanSeg
    const shrink = Math.cos((k * Math.PI) / 2)
    const chord = root + (tip - root) * f
    const y = -rootDepth + (span + rootDepth) * f + Math.sin((k * Math.PI) / 2) * thick * chord * 0.9
    const le = -sweep * f
    for (let i = 0; i < n; i += 1) {
      const [u, z] = loop[i]
      const uc = 0.5 + (u - 0.5) * (0.55 + 0.45 * shrink)
      positions.push(le - uc * chord, y, z * chord * shrink)
    }
  }
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = j * n + i
      const b = j * n + ((i + 1) % n)
      const c = a + n
      const d = b + n
      index.push(a, c, b, b, c, d)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** 함교탑(세일). 평면은 둥근 앞전·평행부·가늘어지는 뒷부분, 위로 압출하고 윗면은 베벨로 둥글린다. */
export function sailPlanHalf(u) {
  if (u < 0.2) {
    const t = 1 - u / 0.2
    return Math.sqrt(Math.max(0, 1 - t * t))
  }
  if (u < 0.62) return 1
  const t = (u - 0.62) / 0.38
  return 1 - 0.62 * (1 - Math.cos((t * Math.PI) / 2)) ** 0.9
}

export function sailGeometry(chord, thick, height) {
  const shape = new THREE.Shape()
  const n = 48
  const pts = []
  for (let i = 0; i <= n; i += 1) {
    const u = (1 - Math.cos((i / n) * Math.PI)) / 2
    pts.push([-u * chord, (sailPlanHalf(u) * thick) / 2])
  }
  const loop = [...pts.slice().reverse(), ...pts.slice(1, -1).map(([x, y]) => [x, -y])]
  loop.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  })
  shape.closePath()
  const bevel = Math.min(thick * 0.32, 0.6)
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.55,
    bevelSegments: 8,
    curveSegments: 4,
    steps: 6,
  })
  geometry.translate(0, 0, -bevel)
  geometry.rotateX(-Math.PI / 2)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * 스큐 프로펠러 날개 한 장. 축은 X, 날개는 +Y 방향으로 뻗는다.
 * 반경 ρ마다 나선 위의 얇은 단면을 놓고 끝으로 갈수록 뒤로 휘게(skew) 한다.
 */
export function propBladeGeometry({ hub, tip, pitch, skew = 0.55, chordMax, thick = 0.06, radialSeg = 18, chordSeg = 20 }) {
  const positions = []
  const index = []
  const loop = sectionLoop(chordSeg, thick)
  const n = loop.length
  for (let j = 0; j <= radialSeg; j += 1) {
    const f = j / radialSeg
    const rho = hub * 0.92 + (tip - hub * 0.92) * f
    const chord = chordMax * (0.55 + 0.85 * Math.sin(Math.PI * (0.18 + 0.72 * f))) * (1 - 0.88 * f ** 6)
    const beta = Math.atan(pitch / (TAU * rho))
    const theta0 = skew * f * f
    for (let i = 0; i < n; i += 1) {
      const [u, tz] = loop[i]
      const xi = (u - 0.5) * chord
      const tau = tz * chordMax * (1.1 - 0.75 * f)
      const axial = xi * Math.sin(beta) + tau * Math.cos(beta)
      const arc = xi * Math.cos(beta) - tau * Math.sin(beta)
      const theta = theta0 + arc / rho
      positions.push(axial, rho * Math.cos(theta), rho * Math.sin(theta))
    }
  }
  for (let j = 0; j < radialSeg; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = j * n + i
      const b = j * n + ((i + 1) % n)
      index.push(a, a + n, b, b, a + n, b + n)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** 덮개형 추진기 덮개(익형 단면 링). */
export function ductGeometry(radius, length, thick = 0.14) {
  const loop = sectionLoop(30, thick)
  const pts = loop.map(([u, z]) => new THREE.Vector2(radius + z * length * 1.2 + u * length * 0.08, -u * length + length / 2))
  pts.push(pts[0].clone())
  const geometry = new THREE.LatheGeometry(pts, 96)
  geometry.rotateZ(-Math.PI / 2)
  return geometry
}
