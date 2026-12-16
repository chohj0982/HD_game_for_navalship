// 수상 전투함 선체 곡면(가상 함형). 단면을 수선 위·아래로 나눠 정의한다.
//  - 수선 아래: 초타원 단면(중앙부는 평평한 선저와 둥근 빌지, 선수로 갈수록 V형, 선미는 버턱이 올라가 트랜섬으로).
//  - 수선 위: 플레어(위로 갈수록 바깥으로 벌어짐) + 너클(꺾임선) 위아래를 다른 메시로 나눠 꺾임이 또렷하게 보이게.
//  - 선수재: 갑판에서 수선까지 앞으로 기운 클리퍼형, 수선 아래는 뒤로 휘어 앞발(forefoot)로 이어진다.
//  - 구상 소나 돔: 앞발 아래로 앞쪽으로 튀어나온 타원체.
// 치수는 공개 개요 수준(길이·폭·흘수)의 비례만 쓰고 실제 선도(lines plan)를 쓰지 않았다. 단위 m, 선수 +X, 위 +Y, 수선 y=0.
import * as THREE from 'three'

const clamp01 = (v) => Math.min(1, Math.max(0, v))
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const lerp = (a, b, t) => a + (b - a) * t

/**
 * 선체 형상 함수 묶음을 만든다.
 * @param {object} o
 * @param {number} o.L 전장, o.B 갑판 최대폭, o.Bwl 수선폭, o.T 흘수, o.Dmid 중앙 건현, o.Dbow 선수 건현, o.Dstern 선미 건현
 */
export function hullForm(o) {
  const {
    L, B, Bwl = B * 0.93, T, Dmid, Dbow = Dmid * 1.45, Dstern = Dmid * 0.85,
    stemRake = 0.075, forefoot = 0.15, transomDepth = 0.55, transomWL = 0.8, transomDeck = 0.9,
    entryWL = 0.5, entryDeck = 0.36, knuckle = 0.7, knuckleFlare = 0.9, knuckleFwd = 0.3,
    bilgeN = 3.4, sternLift = 0.32, forefootPow = 1.7,
  } = o
  const xBow = L / 2
  const xAft = -L / 2
  // 갑판 높이(현호): 중앙부 평평, 앞으로 크게 올라가고 뒤로 조금 내려간다.
  const deckY = (x) => {
    const t = (x - xAft) / L
    const fwd = smoothstep(0.52, 1.0, t)
    const aft = 1 - smoothstep(0.0, 0.3, t)
    return Dmid + (Dbow - Dmid) * Math.pow(fwd, 1.6) - (Dmid - Dstern) * aft
  }
  const yTop = deckY(xBow)
  // 선수재 윤곽 x(y): 수선 위는 앞으로 기울고(클리퍼), 아래는 앞발로 휘어 들어간다.
  const xStemWL = xBow - stemRake * L
  const xForefoot = xStemWL - forefoot * L
  const stemX = (y) => {
    if (y >= 0) {
      const h = clamp01(y / yTop)
      // 위로 갈수록 기울기 커짐(오목한 클리퍼)
      return xStemWL + (xBow - xStemWL) * Math.pow(h, 1.25)
    }
    const d = clamp01(-y / T)
    return xStemWL - (xStemWL - xForefoot) * Math.pow(d, forefootPow)
  }
  // 선미 버턱: 선저가 트랜섬 쪽으로 올라감
  const sternKeel = (x) => {
    const t = clamp01((x - xAft) / (sternLift * L))
    const k = 1 - t
    return -T + (T - transomDepth) * Math.pow(smoothstep(0, 1, k), 1.15)
  }
  // 용골선 y(x): 앞쪽은 선수재 역함수
  const keelY = (x) => {
    if (x <= xForefoot) return sternKeel(x)
    // stemX는 y에 대해 단조 증가 → 이분법
    let lo = -T
    let hi = yTop
    if (x >= xBow) return yTop
    for (let i = 0; i < 40; i += 1) {
      const mid = (lo + hi) / 2
      if (stemX(mid) < x) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }
  // 높이 y에서의 평면 형상 비율(선수 끝 0 → 중앙 1 → 트랜섬 비율)
  const plan = (x, y) => {
    const h = clamp01(y / yTop)
    const xs = stemX(y)
    const entry = lerp(entryWL, entryDeck, Math.pow(h, 0.8)) * L
    const s = clamp01((xs - x) / entry)
    // 수선 근처는 가늘고(뾰족한 입사각), 위로 갈수록 통통하게(플레어)
    const e = lerp(2.15, 1.55, h)
    let p = 1 - Math.pow(1 - s, e)
    // 수선 아래 앞부분은 더 가늘게
    if (y < 0) p = Math.pow(p, 1 + 0.35 * clamp01(-y / T))
    // 선미
    const ta = clamp01((x - xAft) / (0.3 * L))
    const sternW = y >= 0 ? lerp(transomWL, transomDeck, h) : transomWL * (1 - 0.25 * clamp01(-y / T))
    const pa = sternW + (1 - sternW) * smoothstep(0, 1, ta)
    return Math.max(0, p) * pa
  }
  const tFwd = (x) => clamp01((x - xAft) / L)
  // 반폭 z(x, y)
  const halfBreadth = (x, y) => {
    const ky = keelY(x)
    const P = plan(x, y)
    if (y < 0) {
      const depth = -ky
      if (depth <= 1e-4) return (Bwl / 2) * P
      const d = clamp01(-y / depth)
      // 초타원 지수: 중앙 bilgeN, 선수 쪽 V형(1.7), 선미 쪽 2.6
      const t = tFwd(x)
      const n = t > 0.62 ? lerp(bilgeN, 1.65, smoothstep(0.62, 0.95, t)) : t < 0.3 ? lerp(2.4, bilgeN, smoothstep(0.0, 0.3, t)) : bilgeN
      const r = Math.pow(Math.max(0, 1 - Math.pow(d, n)), 1 / n)
      return (Bwl / 2) * P * r
    }
    const dy = deckY(x)
    const h = clamp01(y / dy)
    // 플레어: 너클 아래 빠르게, 위로 완만. 선수부에서 플레어가 더 강함.
    const fwdBoost = smoothstep(0.55, 0.95, tFwd(x))
    const kf = lerp(knuckleFlare, Math.min(1, knuckleFlare + knuckleFwd), fwdBoost)
    const F = h < knuckle ? (h / knuckle) * kf : kf + (1 - kf) * ((h - knuckle) / (1 - knuckle))
    return (Bwl / 2 + (B / 2 - Bwl / 2) * F) * P
  }
  return { L, B, Bwl, T, xBow, xAft, deckY, stemX, keelY, halfBreadth, knuckle, yTop, xStemWL, xForefoot }
}

/** 선수·선미로 갈수록 촘촘한 단면 위치 */
function stations(f, n) {
  const xs = []
  for (let i = 0; i <= n; i += 1) {
    const u = i / n
    // 양 끝 밀도 증가
    const w = u < 0.5 ? 0.5 * Math.pow(2 * u, 1.25) : 1 - 0.5 * Math.pow(2 * (1 - u), 1.6)
    xs.push(f.xAft + w * f.L)
  }
  return xs
}

/**
 * 선체 외판 메시(우현·좌현) — 너클 아래(lower)와 위(upper)를 따로 만든다.
 * UV: u = (x - xAft)/L, v = (y + vPad)/vRange → 외판 텍스처(수선 띠·선저 도료)를 높이 기준으로 붙인다.
 */
export function hullMeshes(f, { sections = 150, rowsLow = 26, rowsHigh = 8, vMin = -8, vMax = 16 } = {}) {
  const xs = stations(f, sections)
  const build = (part) => {
    const pos = []
    const uv = []
    const idx = []
    const rows = part === 'low' ? rowsLow : rowsHigh
    const perSide = rows + 1
    for (let si = 0; si < xs.length; si += 1) {
      const x = Math.min(xs[si], f.xBow - 1e-3)
      const ky = f.keelY(x)
      const dy = f.deckY(x)
      const kn = Math.max(ky, dy * f.knuckle)
      for (const side of [1, -1]) {
        for (let r = 0; r <= rows; r += 1) {
          const t = r / rows
          let y
          if (part === 'low') {
            if (ky < 0) {
              // 아래 60%는 선저→수선(빌지 쪽 촘촘), 위 40%는 수선→너클
              if (t < 0.62) {
                const u = t / 0.62
                y = ky * (0.5 + 0.5 * Math.cos(Math.PI * u))
              } else y = ((t - 0.62) / 0.38) * kn
            } else y = ky + (kn - ky) * t
          } else y = kn + (dy - kn) * t
          const z = f.halfBreadth(x, y) * side
          pos.push(x, y, z)
          uv.push((x - f.xAft) / f.L, (y - vMin) / (vMax - vMin))
        }
      }
    }
    const stride = perSide * 2
    for (let si = 0; si < xs.length - 1; si += 1) {
      for (let sideI = 0; sideI < 2; sideI += 1) {
        for (let r = 0; r < rows; r += 1) {
          const a = si * stride + sideI * perSide + r
          const b = a + stride
          // 우현(+z)은 바깥을, 좌현은 반대로 감는다
          if (sideI === 0) idx.push(a, b, a + 1, a + 1, b, b + 1)
          else idx.push(a, a + 1, b, a + 1, b + 1, b)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  return { lower: build('low'), upper: build('high'), stations: xs }
}

/** 갑판(약간의 캠버) — 중앙선에서 가장자리로 띠를 만든다. UV는 월드 좌표(m) 기준. */
export function deckMesh(f, { sections = 120, across = 6, camber = 0.22, x0 = f.xAft, x1 = f.xBow, lift = 0 } = {}) {
  const pos = []
  const uv = []
  const idx = []
  const n = sections
  for (let i = 0; i <= n; i += 1) {
    const x = Math.min(x0 + ((x1 - x0) * i) / n, f.xBow - 1e-3)
    const dy = f.deckY(x)
    const hb = f.halfBreadth(x, dy)
    for (let j = -across; j <= across; j += 1) {
      const s = j / across
      const z = s * hb
      const y = dy + camber * (1 - s * s) * Math.min(1, hb / 4) + lift
      pos.push(x, y, z)
      uv.push(x / 4, z / 4)
    }
  }
  const row = across * 2 + 1
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < row - 1; j += 1) {
      const a = i * row + j
      const b = a + row
      idx.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 트랜섬(선미 평판) */
export function transomMesh(f, { vMin = -8, vMax = 16 } = {}) {
  const x = f.xAft
  const ky = f.keelY(x + 1e-3)
  const dy = f.deckY(x)
  const pts = []
  const N = 16
  for (let i = 0; i <= N; i += 1) {
    const y = ky + ((dy - ky) * i) / N
    pts.push([f.halfBreadth(x + 1e-3, y), y])
  }
  const shape = new THREE.Shape()
  shape.moveTo(0, ky)
  for (const [z, y] of pts) shape.lineTo(z, y)
  for (const [z, y] of pts.slice().reverse()) shape.lineTo(-z, y)
  shape.lineTo(0, ky)
  const g = new THREE.ShapeGeometry(shape)
  // shape의 x축 = 선체 z, y = 높이 → 선미를 바라보도록(-X) 돌린다
  g.rotateY(-Math.PI / 2)
  g.translate(x, 0, 0)
  const p = g.attributes.position
  const uv = []
  for (let i = 0; i < p.count; i += 1) uv.push(0.001, (p.getY(i) - vMin) / (vMax - vMin))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

/** 갑판 가장자리 선(x 구간)의 점들 — 난간·방파벽·외판 끝단용 */
export function deckEdge(f, x0, x1, step = 1.5, inset = 0) {
  const pts = []
  const n = Math.max(2, Math.ceil((x1 - x0) / step))
  for (let i = 0; i <= n; i += 1) {
    const x = Math.min(x0 + ((x1 - x0) * i) / n, f.xBow - 0.05)
    const y = f.deckY(x)
    pts.push(new THREE.Vector3(x, y, Math.max(0, f.halfBreadth(x, y) - inset)))
  }
  return pts
}

/** 구상 소나 돔: 앞발 아래 앞쪽으로 튀어나온 매끈한 물방울형 */
export function sonarDome(f, { len = 16, h = 4.2, w = 3.8, protrude = 2.5, drop = 0.6 } = {}, { vMin = -8, vMax = 16 } = {}) {
  // 앞쪽이 뭉툭하고(최대 반경 약 30% 지점) 뒤로 길게 가늘어져 용골 속으로 사라지는 물방울형.
  // 선체와 같은 UV(u=길이 비, v=높이 비)를 줘서 선체 재질을 그대로 써도 색 이음매가 생기지 않게 한다.
  const pts = []
  const N = 40
  const tail = 1.5
  for (let i = 0; i <= N; i += 1) {
    const t = i / N
    let r
    if (t < 0.3) r = Math.sin((Math.PI / 2) * Math.pow(t / 0.3, 0.55))
    else r = 0.5 + 0.5 * Math.cos((Math.PI * (t - 0.3)) / 0.7)
    pts.push(new THREE.Vector2(Math.max(0.0001, r), (1 - t) * len * tail))
  }
  const g = new THREE.LatheGeometry(pts, 40)
  g.rotateZ(-Math.PI / 2)
  g.scale(1, h / 2, w / 2)
  const xFront = f.stemX(-f.T * 0.62) + protrude
  g.translate(xFront - len * tail, -f.T * 0.62 - drop, 0)
  const p = g.attributes.position
  const uv = g.attributes.uv
  // 위쪽 절반은 좌우를 좁혀(배 모양 단면) 용골 V 단면으로 자연스럽게 이어지게 한다
  const yc = -f.T * 0.62 - drop
  for (let i = 0; i < p.count; i += 1) {
    const k = (p.getY(i) - yc) / (h / 2)
    if (k > 0) {
      const x = p.getX(i)
      const hbK = Math.max(0.05, f.halfBreadth(Math.min(x, f.xBow - 0.01), p.getY(i)))
      const zMax = Math.min(w / 2, hbK * 0.92 + (w / 2) * (1 - k) * (1 - k))
      const z = p.getZ(i)
      if (Math.abs(z) > zMax) p.setZ(i, Math.sign(z) * zMax)
      p.setZ(i, p.getZ(i) * (1 - 0.35 * k * k))
    }
  }
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getX(i) - f.xAft) / f.L, (p.getY(i) - vMin) / (vMax - vMin))
  g.computeVertexNormals()
  return g
}

/** 수선(y≈0) 반폭 표본: 항주 물거품을 선체에 붙일 때 쓴다 */
export function waterline(f, n = 40) {
  const x0 = f.xAft
  const x1 = f.xStemWL
  const hb = []
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / n
    hb.push(Math.max(0, f.halfBreadth(x, 0.05)))
  }
  return { xAft: x0, xBow: x1, hb }
}
