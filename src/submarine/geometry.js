// 잠수함 3D 형상 생성기(three.js 절차적 모델). 실제 도면이 아니라 공개 사진 수준의 일반 형태만 따른다.
import * as THREE from 'three'
import { bowDrop, hullRadius, sectionRadius } from './classes.js'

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
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i += 1) pos.setY(i, pos.getY(i) + bowDrop(cls, cls.length / 2 - pos.getX(i)))
  geometry.computeVertexNormals()
  return geometry
}

/** 선체 일부 구간·각도 범위만 감싸는 띠(소나창, 구획 표시 등). */
export function hullBand(cls, s0, s1, phi0, phi1, lift = 0.02, radial = 48, lengthwise = 60, { bulge = false } = {}) {
  const positions = []
  const uvs = []
  const index = []
  for (let j = 0; j <= lengthwise; j += 1) {
    const s = s0 + (s1 - s0) * (j / lengthwise)
    for (let i = 0; i <= radial; i += 1) {
      const phi = phi0 + (phi1 - phi0) * (i / radial)
      // bulge: 가운데가 볼록하고 가장자리·양끝이 선체로 스며드는 패널(측면 소나 덮개 등)
      let h = lift
      if (bulge) {
        const across = Math.sin(Math.PI * (i / radial)) ** 0.6
        const t = j / lengthwise
        const along = Math.min(1, Math.min(t, 1 - t) / 0.04) ** 0.7
        h = 0.004 + lift * across * along
      }
      const r = sectionRadius(cls, s, phi) + h
      positions.push(sToX(cls, s), r * Math.cos(phi) + bowDrop(cls, s), r * Math.sin(phi))
      uvs.push(i / radial, j / lengthwise)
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

/**
 * 원통형 압력선체 위 트렁크(자유 침수 상부 구조물). 단면은 둥근 모서리 사각형(초타원)이고,
 * 선체 원과 합집합을 이룬다. 위는 평갑판, 옆은 거의 수직인 벽이 선체에 얹힌다.
 * 반환하는 radiusAt(s, φ)은 축에서 φ 방향으로 잰 바깥면까지 거리. φ는 정상부(+Y)에서 +Z 쪽 각도.
 */
/** 두 값의 부드러운 최댓값(다항식 smooth max): 차이가 k보다 작은 곳에서 둥글게 이어진다. */
export function smoothMax(a, b, k) {
  if (k <= 0) return Math.max(a, b)
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / k))
  return a + (b - a) * h + k * h * (1 - h)
}

export function casingProfile(cls) {
  const L = cls.length
  const R = cls.beam / 2
  const c0 = cls.hull.casing * cls.beam
  const a0 = cls.hull.casingWidth * cls.beam
  const s0 = cls.hull.casingStart * L
  const s1 = cls.hull.casingEnd * L
  const ramp = L * 0.07
  // 선수: 209·214급 계열처럼 갑판선이 길게 완만히 내려가 둥근 함수 끝으로 이어진다.
  // 선체(초타원 2.7)보다 완만한 원호(지수 2)로 갑판선을 그리고, 둘의 차이만큼 트렁크가 솟는다.
  const sb = cls.hull.bow * L + cls.beam * 0.45
  const hump = (cls.hull.vlsHump || 0) * cls.beam
  const humpAt = (cls.sail.at + cls.sail.chord) * L
  const topLine = (s) => {
    const r = hullRadius(cls, s)
    if (s < sb) {
      const t = 1 - s / sb
      return Math.max(r, (R + c0) * Math.pow(Math.max(0, 1 - t ** 2.2), 1 / 2.2))
    }
    // 세일 뒤 수직발사관 구역은 트렁크가 조금 더 높다(혹).
    const h = hump * smooth(humpAt - L * 0.17, humpAt - L * 0.06, s) * (1 - smooth(humpAt + L * 0.12, humpAt + L * 0.2, s))
    return r + (c0 + h) * (1 - smooth(s1 - ramp, s1, s))
  }
  const box = (s) => {
    const r = hullRadius(cls, s)
    const top = topLine(s)
    const lift = top - r
    return { r, top, f: Math.min(1, lift / (0.35 * c0)), half: Math.min(a0, r * (cls.hull.casingCap || 0.7)) }
  }
  const filletK = cls.hull.seamFillet ?? c0 * 0.5 + 0.18
  const radiusAt = (s, phi) => {
    const { r, f, top, half } = box(s)
    if (f <= 0.001 || s < 0) return r + 0.015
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
    const boxR = r + (lo - r) * Math.min(1, f * 1.4)
    // 트렁크 옆면과 선체가 만나는 곳을 각진 모서리 대신 부드러운 필릿(smooth max)으로 잇는다.
    return 0.015 + smoothMax(r, boxR, filletK)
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
      positions.push(sToX(cls, s), rho * Math.cos(phi) + bowDrop(cls, s), rho * Math.sin(phi))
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

export const NACA_0018 = 0.18
/** X타 단면(사용자 지정): 최대 두께 20% */
export const NACA_0020 = 0.2

/** NACA 4자리 대칭 익형 단면 중 시위 u0~u1 구간만 닫힌 다각형으로 돌려준다(타판 분할용). */
function sectionPart(count, t, u0, u1) {
  const upper = []
  for (let i = 0; i <= count; i += 1) {
    // 코사인 분포로 앞전을 촘촘하게
    const k = (1 - Math.cos((i / count) * Math.PI)) / 2
    const u = u0 + (u1 - u0) * k
    upper.push([u, nacaHalf(u, t)])
  }
  const loop = [...upper]
  for (let i = upper.length - 1; i >= 0; i -= 1) {
    const [u, z] = upper[i]
    if (z > 1e-6) loop.push([u, -z])
  }
  return loop
}

/**
 * 타·수평타. 단면은 NACA 0018(최대 두께 18%, 시위 30% 지점), 평면은 직선 테이퍼 사다리꼴.
 * 국부 좌표: 시위는 -X(앞전 x=0), 두께는 Z, 스팬은 +Y. 끝단은 평평하게 막는다.
 * u0~u1로 시위 일부만 만들면 고정 안정판과 움직이는 타판을 나눠 그릴 수 있다.
 */
export function finGeometry({ root, tip, span, sweep = 0, thick = NACA_0018, rootDepth = 0.6, chordSeg = 32, spanSeg = 22, u0 = 0, u1 = 1, rootFillet = 0, tipBulb = 0 }) {
  const loop = sectionPart(chordSeg, thick, u0, u1)
  const n = loop.length
  const positions = []
  const index = []
  const total = span + rootDepth
  // 뿌리 필릿: 선체와 만나는 곳에서 두께·시위가 부드럽게 넓어져 꺾인 이음새 대신 둥글게 붙는다.
  const fh = Math.max(0.05, rootFillet * root)
  for (let j = 0; j <= spanSeg; j += 1) {
    const f = Math.pow(j / spanSeg, 1.35)
    const y = -rootDepth + total * f
    const g = Math.max(0, (y + rootDepth) / total)
    const chord = root + (tip - root) * g
    const le = -sweep * g
    const q = y < fh ? Math.min(1.6, 1 - y / fh) : 0
    // tipBulb: 끝단 와류를 줄이는 윙팁처럼, 바깥 끝 20% 구간에서 두께가 부드럽게 불어난다
    const tq = tipBulb > 0 ? Math.max(0, (g - 0.8) / 0.2) : 0
    const thickK = (rootFillet > 0 ? 1 + 1.4 * q * q : 1) * (1 + tipBulb * Math.sin((Math.PI / 2) * tq) ** 2)
    const grow = rootFillet > 0 ? 0.08 * chord * q * q : 0
    for (let i = 0; i < n; i += 1) {
      const [u, z] = loop[i]
      positions.push(le + grow - u * (chord + 2 * grow), y, z * chord * thickK)
    }
  }
  for (let j = 0; j < spanSeg; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = j * n + i
      const b = j * n + ((i + 1) % n)
      index.push(a, a + n, b, b, a + n, b + n)
    }
  }
  // 윙팁: 끝을 평평한 부채꼴 대신 둥근 반구처럼 닫는다
  let rows = spanSeg
  if (tipBulb > 0) {
    const last = spanSeg * n
    const ring = []
    for (let i = 0; i < n; i += 1) ring.push([positions[(last + i) * 3], positions[(last + i) * 3 + 2]])
    let cx = 0
    let cz = 0
    for (const [x, z] of ring) { cx += x; cz += z }
    cx /= n
    cz /= n
    const capH = Math.max(...ring.map(([, z]) => Math.abs(z - cz))) * 1.1
    for (let k = 1; k <= 6; k += 1) {
      const a = (k / 6) * (Math.PI / 2) * 0.92
      const sc = Math.cos(a)
      for (const [x, z] of ring) positions.push(cx + (x - cx) * (0.35 + 0.65 * sc), span + capH * Math.sin(a), cz + (z - cz) * sc)
      const j = spanSeg + k - 1
      for (let i = 0; i < n; i += 1) {
        const a0 = j * n + i
        const b0 = j * n + ((i + 1) % n)
        index.push(a0, a0 + n, b0, b0, a0 + n, b0 + n)
      }
    }
    rows = spanSeg + 6
  }
  // 끝단 덮개: 단면 중심에서 부채꼴
  const tipStart = rows * n
  let cx = 0
  let cz = 0
  for (let i = 0; i < n; i += 1) {
    cx += positions[(tipStart + i) * 3]
    cz += positions[(tipStart + i) * 3 + 2]
  }
  const center = positions.length / 3
  positions.push(cx / n, tipBulb > 0 ? positions[tipStart * 3 + 1] : span, cz / n)
  for (let i = 0; i < n; i += 1) index.push(tipStart + i, center, tipStart + ((i + 1) % n))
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
export function propBladeGeometry({ hub, tip, pitch, skew = 0.55, chordMax, thick = 0.06, radialSeg = 32, chordSeg = 28 }) {
  const positions = []
  const index = []
  const loop = sectionLoop(chordSeg, thick)
  const n = loop.length
  for (let j = 0; j <= radialSeg; j += 1) {
    const f = j / radialSeg
    const rho = hub * 0.92 + (tip - hub * 0.92) * f
    // 넓은 언월도형 날개: 뿌리는 좁고 0.6~0.7R에서 가장 넓으며, 끝은 둥글게 모인다
    const chord = chordMax * (0.5 + 0.8 * Math.sin(Math.PI * (0.12 + 0.7 * f))) * Math.sqrt(Math.max(0.02, 1 - f ** 3.2))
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

/**
 * 함교탑(세일) 정밀형. 참고 측면도·진수식 사진의 윤곽을 따른다.
 * - 앞 모서리: 앞면은 거의 수직, 윗앞 모서리는 높이 28%·시위 12% 반경으로 둥글림
 * - 밑동: 트렁크와 만나는 곳이 앞뒤·좌우로 벌어지는 필릿
 * - 뒤 모서리: 아래로 갈수록 뒤로 벌어지는 경사, 윗뒤 모서리는 작게 둥글림
 * - 평면: 둥근 앞전, 평행부, 뒤로 조금 좁아지다 뭉툭하게 끝남
 * 국부 좌표: 앞전 밑동 x=0, 뒤쪽 -X, 위 +Y(갑판 y=0), 두께 Z. bury만큼 아래로 묻힌다.
 */
export function sailShape(chord, thick, height, { frontRake = 0, frontCurve = 'line', topRound = 0.12, topRoundFrom = 0.72, fillet = 0.05, rearRake = 0.08, rearFillet = 0.05 } = {}) {
  const C = chord
  const H = height
  // 1차 사업 측면도 기준: 앞면은 거의 수직이고 윗앞 모서리만 중간 크기로 둥글다(브리지 창 자리).
  const front = (v) => {
    const flare = fillet * C * (1 - smooth(0, 0.18, v)) ** 2
    // 214급처럼 앞면이 뒤로 눕는 세일: 위로 갈수록 앞전이 뒤로 물러난다
    // 'concave': 1,800톤급 사진처럼 밑에서는 빨리 눕다가 위로 갈수록 서는 오목한 앞전(밑동 필릿이 길게 깔림)
    // 갑판 아래 묻히는 부분(v<0)은 경사를 0으로 두어 앞으로 삐져나오지 않게 한다
    const vc = Math.max(0, v)
    const lean = frontCurve === 'concave' ? -frontRake * C * (1 - Math.pow(1 - vc, 1.45)) : -frontRake * C * Math.pow(vc, 0.85)
    let round = 0
    if (v > topRoundFrom) {
      const w = Math.min(1, (v - topRoundFrom) / (1 - topRoundFrom))
      round = topRound * C * (1 - Math.sqrt(Math.max(0, 1 - w * w)))
    }
    return flare + lean - round
  }
  // 뒷면은 아래로 갈수록 뒤로 벌어지는 경사(시위의 8%)와 밑동 필릿, 윗뒤 모서리는 작게 둥글림.
  const rear = (v) => {
    const rake = rearRake * C * (1 - v)
    const flare = rearFillet * C * (1 - smooth(0, 0.14, v)) ** 2
    let round = 0
    if (v > 0.93) {
      const w = Math.min(1, (v - 0.93) / 0.07)
      round = 0.025 * C * (1 - Math.sqrt(Math.max(0, 1 - w * w)))
    }
    return -C - rake - flare + round
  }
  // 밑동은 살짝만 벌린다: 트렁크 폭보다 넓어지면 옆으로 턱이 진 치마처럼 보인다
  const width = (v) => thick * (1 + 0.12 * (1 - smooth(0, 0.22, v)) ** 2)
  const half = (u) => {
    if (u < 0.2) {
      const t = 1 - u / 0.2
      return Math.sqrt(Math.max(0, 1 - t * t))
    }
    if (u < 0.6) return 1
    const t = (u - 0.6) / 0.4
    return 1 - 0.42 * t ** 1.4
  }
  return { C, H, front, rear, width, half }
}

export function sailLoftGeometry(chord, thick, height, bury = 1.2, shapeOpts = {}) {
  const sh = sailShape(chord, thick, height, shapeOpts)
  const cols = 56
  const plan = []
  for (let i = 0; i <= cols; i += 1) {
    const u = (1 - Math.cos((i / cols) * Math.PI)) / 2
    plan.push([u, sh.half(u)])
  }
  const loop = [...plan.map(([u, h]) => [u, h]), ...plan.slice(0, -1).reverse().map(([u, h]) => [u, -h])].slice(0, -1)
  // 앞전 u=0이 위·아래 두 번 들어가지 않게 마지막 점(-0) 제거
  const n = loop.length
  const rows = []
  const vs = []
  const below = -bury / height
  for (let i = 0; i <= 6; i += 1) vs.push(below + (0 - below) * (i / 6))
  for (let i = 1; i <= 34; i += 1) {
    const t = i / 34
    vs.push(t < 0.5 ? 0.5 * (2 * t) ** 1.6 : 1 - 0.5 * (2 - 2 * t) ** 1.6)
  }
  for (const v of vs) rows.push({ v, k: 1, lift: 0 })
  const rTop = Math.min(0.35, thick * 0.15)
  for (let i = 1; i <= 5; i += 1) {
    const a = (i / 5) * (Math.PI / 2)
    rows.push({ v: 1, k: Math.cos(a), lift: rTop * Math.sin(a) })
  }
  const positions = []
  for (const { v, k, lift } of rows) {
    const vv = Math.max(v, 0)
    // 갑판 아래로 묻히는 부분은 계속 바깥으로 벌려서, 둥근 갑판과 만나는 선이 꺾이지 않고 필릿처럼 눕게 한다.
    const under = Math.max(0, -v) * height
    // 단, 트렁크 밖으로 삐져나와 반투명한 치마처럼 보이지 않게 조금만 벌린다.
    const xf = sh.front(vv) + Math.min(under, 0.25) * 0.5
    const xr = sh.rear(vv) - Math.min(under, 0.25) * 0.5
    const w = sh.width(vv) / 2 + Math.min(under, 0.25) * 0.2
    const inset = (1 - k) * rTop
    for (const [u, h] of loop) {
      const x = xf - inset + (xr + inset - (xf - inset)) * u
      positions.push(x, v * height + lift, h * w * k)
    }
  }
  const index = []
  for (let j = 0; j < rows.length - 1; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = j * n + i
      const b = j * n + ((i + 1) % n)
      // 바깥을 향하는 감김 순서(예전에는 안쪽을 향해 세일이 반투명하게·뒤집혀 보였다)
      index.push(a, a + n, b, b, a + n, b + n)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const uvs = []
  for (let p = 0; p < positions.length; p += 3) uvs.push(positions[p] / 3, positions[p + 1] / 3)
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return { geometry, shape: sh }
}

/**
 * 스텔스 선체: 팔각 면마다 따로 점을 둬서 모서리(차인선)가 또렷하게 보이게 한다.
 * 함수 끝은 평평한 팔각 면으로 닫는다.
 */
export function stealthHullGeometry(cls, perFacet = 10, lengthwise = 240) {
  const L = cls.length
  const positions = []
  const uvs = []
  const index = []
  const ss = stations(cls, lengthwise)
  ss[0] = 0
  const facets = 8
  const step = TAU / facets
  const rows = ss.length
  for (let k = 0; k < facets; k += 1) {
    const base = positions.length / 3
    const phi0 = k * step - step / 2
    for (let j = 0; j < rows; j += 1) {
      const s = ss[j]
      for (let i = 0; i <= perFacet; i += 1) {
        const phi = phi0 + (step * i) / perFacet
        const r = Math.max(sectionRadius(cls, s, phi), 0.0001)
        positions.push(sToX(cls, s), r * Math.cos(phi) + bowDrop(cls, s), r * Math.sin(phi))
        uvs.push(phi / TAU, s / L)
      }
    }
    const w = perFacet + 1
    for (let j = 0; j < rows - 1; j += 1) {
      for (let i = 0; i < perFacet; i += 1) {
        const a = base + j * w + i
        const b = a + w
        index.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }
  // 함수 앞면(평평한 팔각)
  const capBase = positions.length / 3
  const y0 = bowDrop(cls, 0)
  positions.push(L / 2, y0, 0)
  uvs.push(0.5, 0)
  const ring = facets * perFacet
  for (let n = 0; n <= ring; n += 1) {
    const phi = -step / 2 + (TAU * n) / ring
    const r = sectionRadius(cls, 0, phi)
    positions.push(L / 2, r * Math.cos(phi) + y0, r * Math.sin(phi))
    uvs.push(0.5 + 0.1 * Math.sin(phi), 0.1 * Math.cos(phi))
  }
  for (let n = 0; n < ring; n += 1) index.push(capBase, capBase + 1 + n, capBase + 1 + n + 1)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * 블렌디드 세일(첨단 개념): 낮고 길며, 앞쪽은 선체에서 길게 비탈져 올라오고
 * 뒤끝은 고래 등지느러미처럼 윗끝이 뒤로 휘어 나온 팁(낫 모양 뒷전)이다.
 * 밑동이 넓게 벌어져 선체와 이어지는 필릿처럼 보인다.
 * 국부 좌표: 앞전 밑동 x=0, 뒤쪽 -X, 위 +Y. bury만큼 선체 속으로 묻힌다.
 */
export function blendedSailGeometry(chord, thick, height, bury = 1.4, cols = 72, around = 40) {
  const positions = []
  const index = []
  const uvs = []
  const ramp = 0.46
  const heightAt = (u) => {
    // 앞 비탈: 오목하게 시작해 볼록하게 이어지는 S곡선
    const t = Math.min(1, u / ramp)
    const front = t * t * (3 - 2 * t)
    const rear = u < 0.93 ? 1 : Math.pow(Math.max(0, 1 - Math.pow((u - 0.93) / 0.07, 2)), 0.5)
    // 뒤쪽으로 갈수록 살짝 솟아 지느러미 팁이 위·뒤를 향한다
    const peak = 1 + 0.1 * smooth(0.6, 0.95, u)
    return height * (0.04 + 0.96 * Math.pow(front, 0.8)) * rear * peak
  }
  const widthAt = (u) => {
    const le = 0.25 + 0.75 * Math.pow(Math.min(1, u / (ramp * 0.9)), 0.7)
    const te = u < 0.9 ? 1 : Math.pow(Math.max(0, 1 - Math.pow((u - 0.9) / 0.1, 2)), 0.5)
    return (thick / 2) * le * Math.max(te, 0.02)
  }
  for (let j = 0; j <= cols; j += 1) {
    const u = j / cols
    const h = Math.max(heightAt(u), 0.001)
    const w = Math.max(widthAt(u), 0.001)
    for (let i = 0; i <= around; i += 1) {
      // θ: 오른쪽 밑동(0) → 정상(π/2) → 왼쪽 밑동(π)
      const th = (i / around) * Math.PI
      const c = Math.cos(th)
      const sn = Math.sin(th)
      const n = 2.8
      const zN = Math.sign(c) * Math.pow(Math.abs(c), 2 / n)
      const yN = Math.pow(sn, 2 / n)
      // 아래로 갈수록 벌어지는 필릿
      const flare = 1 + 0.75 * Math.pow(1 - yN, 3)
      // 윗앞 모서리가 살짝 앞으로 나온 입술
      // 뒤끝: 고래 등지느러미처럼 윗끝은 뒤로 휘어 나오고(팁), 밑동은 앞으로 파여 들어간 낫 모양
      const tail = smooth(0.72, 1, u)
      const lip = -chord * 0.2 * Math.pow(yN, 2.2) * tail + chord * 0.07 * Math.pow(1 - yN, 1.5) * tail
      // 팁 쪽은 얇아져 지느러미 끝처럼 보이게
      const thin = 1 - 0.45 * tail * Math.pow(yN, 2)
      positions.push(-u * chord + lip, -bury + (h + bury) * yN, w * zN * flare * thin)
      uvs.push(i / around, u)
    }
  }
  const w = around + 1
  for (let j = 0; j < cols; j += 1) {
    for (let i = 0; i < around; i += 1) {
      const a = j * w + i
      const b = a + w
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  // 앞쪽 닫기(앞전은 폭이 0으로 모이므로 따로 캡 불필요), 뒤끝도 폭·높이가 0으로 모인다.
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return { geometry, heightAt, widthAt }
}
