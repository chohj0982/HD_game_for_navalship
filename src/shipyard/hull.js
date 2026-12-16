// 가상 호위함형 선체(HDF-3500급, 가정)의 선형과 블록 형상.
//  - 치수는 공개 개요 수준의 호위함 비례(길이 약 122m, 폭 14.6m)만 쓰고 실제 함의 선도·구획·중량을 쓰지 않았다.
//  - 좌표: 함 중앙 x=0, 선수 +x, 기선(용골 바닥) y=0, 우현 +z. 단위 m.
//  - 블록은 "외판 + 늑골(웹 프레임) + 이중저 내저판/갑판"으로 만들어 끝단이 열려 있을 때 내부 구조가 보이게 한다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { hullForm } from '../fleet-ops/hullForm.js'

// 오션 커맨드 호위함(src/fleet-ops/warship.js의 ffg)과 같은 선형 사양. 외판은 그 모델을 블록 경계로 잘라 쓰고,
// 여기서는 같은 선형으로 블록 안쪽(늑골·내저판) 구조만 만든다. hullForm은 수선 y=0 기준 → 기선(용골) 기준으로 T만큼 올린다.
export const FRIGATE_SPEC = {
  L: 129, B: 15.0, Bwl: 14.0, T: 4.6, Dmid: 6.0, Dbow: 8.8, Dstern: 5.4,
  stemRake: 0.07, forefoot: 0.13, knuckle: 0.6, knuckleFlare: 0.78, knuckleFwd: 0.22,
  entryWL: 0.5, entryDeck: 0.33, transomWL: 0.8, transomDeck: 0.9,
}
export const FORM = hullForm(FRIGATE_SPEC)
export const SHIP = { L: 129, B: 15.0, D: 10.6, Dl: 5.2, T: 4.6, ib: 1.15 }

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t

export const tOf = (x) => x / SHIP.L + 0.5

/** 갑판선(기선 기준). */
export function yDeck(x) {
  return FORM.deckY(clamp(x, FORM.xAft, FORM.xBow)) + SHIP.T
}

/** 용골선(기선 기준): 선미 버턱·선수재 앞발을 따른다. */
export function yKeel(x) {
  return FORM.keelY(clamp(x, FORM.xAft, FORM.xBow)) + SHIP.T
}

/** 기선 기준 높이 y에서의 반폭. */
export function widthAt(x, y) {
  return Math.max(0, FORM.halfBreadth(clamp(x, FORM.xAft, FORM.xBow), y - SHIP.T))
}

// ---------- 지오메트리 도우미 ----------

/** 모든 조각이 같은 속성(position, normal, uv, color, paint)을 갖게 맞춘다. */
function finish(geo, primer, paint) {
  if (!geo.index) geo = geo.toNonIndexed ? geo : geo
  if (!geo.attributes.normal) geo.computeVertexNormals()
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2))
  const n = geo.attributes.position.count
  const c = new Float32Array(n * 3)
  const p = new Float32Array(n * 3)
  const pos = geo.attributes.position
  const pc = new THREE.Color(primer)
  const col = new THREE.Color()
  for (let i = 0; i < n; i += 1) {
    c.set([pc.r, pc.g, pc.b], i * 3)
    const pv = typeof paint === 'function' ? paint(pos.getX(i), pos.getY(i), pos.getZ(i), col) : col.set(paint)
    p.set([pv.r, pv.g, pv.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
  geo.setAttribute('paint', new THREE.BufferAttribute(p, 3))
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color', 'paint'].includes(k)) geo.deleteAttribute(k)
  return geo.index ? geo.toNonIndexed() : geo
}

const HULL_GREY = new THREE.Color('#78838b')
const AF_RED = new THREE.Color('#7c2b25')
const BOOT = new THREE.Color('#1f2326')
const DECK = new THREE.Color('#4f5559')
/** 완성 도장: 수선 아래 방오(적색), 수선 띠(흑색), 위는 회색. */
export function hullPaint(x, y, z, out) {
  if (y < SHIP.T + 0.15) return out.copy(AF_RED)
  if (y < SHIP.T + 0.85) return out.copy(BOOT)
  return out.copy(HULL_GREY)
}

/** 외판 띠: x 구간과 높이 구간을 격자로 나눈 우현·좌현 면. */
function shell(xa, xb, ya, yb, nx = 18, ny = 14) {
  const pos = []
  const uv = []
  const idx = []
  for (const side of [1, -1]) {
    const base = pos.length / 3
    for (let i = 0; i <= nx; i += 1) {
      const x = lerp(xa, xb, i / nx)
      const lo = Math.max(ya, yKeel(x))
      const hi = Math.max(lo, Math.min(yb, yDeck(x)))
      let arc = 0
      let prev = null
      for (let j = 0; j <= ny; j += 1) {
        const s = j / ny
        const y = lerp(lo, hi, s)
        const z = widthAt(x, y) * side
        if (prev) arc += Math.hypot(z - prev[0], y - prev[1])
        prev = [z, y]
        pos.push(x, y, z)
        uv.push(x / 6, arc / 6 + (side > 0 ? 0 : 0.5))
      }
    }
    for (let i = 0; i < nx; i += 1) {
      for (let j = 0; j < ny; j += 1) {
        const a = base + i * (ny + 1) + j
        const b = a + ny + 1
        if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1)
        else idx.push(a, a + 1, b, b, a + 1, b + 1)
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

/** 수평 판(내저판·갑판). yOf(x)가 높이, 폭은 그 높이의 선체 반폭에서 inset만큼 안쪽. */
function plate(xa, xb, yOf, inset = 0, nx = 14) {
  const pos = []
  const uv = []
  const idx = []
  for (let i = 0; i <= nx; i += 1) {
    const x = lerp(xa, xb, i / nx)
    const y = yOf(x)
    const w = Math.max(0, widthAt(x, y) - inset)
    pos.push(x, y, -w, x, y, w)
    uv.push(x / 6, -w / 6, x / 6, w / 6)
  }
  for (let i = 0; i < nx; i += 1) {
    const a = i * 2
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** (z,y) 다각형을 x 위치의 얇은 판으로. */
function frameFromShape(shape, x, thick = 0.1) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 4 })
  // shape (sx, sy, sz) → 함 좌표 (x + sz, sy, sx)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const sx = pos.getX(i)
    const sy = pos.getY(i)
    const sz = pos.getZ(i)
    pos.setXYZ(i, x - thick / 2 + sz, sy, sx)
  }
  g.computeVertexNormals()
  // 압출 방향이 바뀌어 감김이 뒤집혔다 → 인덱스 순서를 되돌린다.
  const index = g.index
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i + 1)
      index.setX(i + 1, index.getX(i + 2))
      index.setX(i + 2, a)
    }
  } else {
    const arr = pos.array
    for (let i = 0; i < pos.count; i += 3) {
      for (let k = 0; k < 3; k += 1) {
        const t = arr[(i + 1) * 3 + k]
        arr[(i + 1) * 3 + k] = arr[(i + 2) * 3 + k]
        arr[(i + 2) * 3 + k] = t
      }
    }
  }
  g.computeVertexNormals()
  return g
}

function sideOutline(x, ya, yb, steps = 10) {
  const pts = []
  for (let j = 0; j <= steps; j += 1) {
    const y = lerp(ya, yb, j / steps)
    pts.push([widthAt(x, y), y])
  }
  return pts
}

/** 웹 프레임(늑골). kind: lower(U자+늑판), upper(뒤집힌 U+갑판보), full(둘 다). */
function webFrame(x, ya, yb, kind, depth = 0.45) {
  const y0 = Math.max(ya, yKeel(x))
  const y1 = Math.min(yb, yDeck(x))
  if (y1 - y0 < 1.2) return null
  const outer = sideOutline(x, y0, y1)
  const s = new THREE.Shape()
  const yib = y0 + SHIP.ib
  if (kind === 'lower') {
    // 우현 위 → 용골 → 좌현 위 (바깥), 좌현 안쪽 → 내저판 → 우현 안쪽
    const o = outer.slice().reverse()
    s.moveTo(o[0][0], o[0][1])
    for (const [z, y] of o.slice(1)) s.lineTo(z, y)
    for (const [z, y] of outer.slice(1)) s.lineTo(-z, y)
    const inner = sideOutline(x, Math.min(yib, y1 - 0.3), y1).map(([z, y]) => [Math.max(0.2, z - depth), y])
    for (const [z, y] of inner.slice().reverse()) s.lineTo(-z, y)
    for (const [z, y] of inner) s.lineTo(z, y)
    s.closePath()
  } else if (kind === 'upper') {
    s.moveTo(outer[0][0], outer[0][1])
    for (const [z, y] of outer.slice(1)) s.lineTo(z, y)
    for (const [z, y] of outer.slice().reverse()) s.lineTo(-z, y)
    const inner = sideOutline(x, y0, y1 - 0.55).map(([z, y]) => [Math.max(0.2, z - depth), y])
    for (const [z, y] of inner) s.lineTo(-z, y)
    for (const [z, y] of inner.slice().reverse()) s.lineTo(z, y)
    s.closePath()
  } else {
    s.moveTo(outer[0][0], outer[0][1])
    for (const [z, y] of outer.slice(1)) s.lineTo(z, y)
    for (const [z, y] of outer.slice().reverse()) s.lineTo(-z, y)
    s.closePath()
    const hy0 = Math.min(yib, y1 - 1)
    const hy1 = y1 - 0.55
    if (hy1 - hy0 > 0.6) {
      const inner = sideOutline(x, hy0, hy1).map(([z, y]) => [Math.max(0.15, z - depth), y])
      const hole = new THREE.Path()
      hole.moveTo(inner[0][0], inner[0][1])
      for (const [z, y] of inner.slice(1)) hole.lineTo(z, y)
      for (const [z, y] of inner.slice().reverse()) hole.lineTo(-z, y)
      hole.closePath()
      s.holes.push(hole)
    }
  }
  return frameFromShape(s, x)
}

/** 인양 러그(크레인 고리를 거는 판). */
function lugs(xa, xb, yTop, zOf) {
  const parts = []
  for (const fx of [0.22, 0.78]) {
    const x = lerp(xa, xb, fx)
    for (const side of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.5, 0.7, 0.06)
      g.translate(x, yTop + 0.35, side * zOf(x))
      parts.push(g)
    }
  }
  return parts
}

/**
 * 선체 블록 하나의 지오메트리. 반환: { geo, lugsLocal, center, size }
 * kind: 'lower' 하부(이중저) / 'upper' 상부(현측+갑판) / 'full' 선수·선미 일체.
 */
export function hullBlockGeometry({ xa, xb, kind, primer, outer = true }) {
  const parts = []
  const ya = kind === 'upper' ? SHIP.Dl : -1
  const yb = kind === 'lower' ? SHIP.Dl : 99
  const nx = Math.max(6, Math.round((xb - xa) / 1.2))
  if (outer) parts.push(finish(shell(xa, xb, ya, yb, nx, kind === 'upper' ? 8 : 14), primer, hullPaint))
  const interior = () => new THREE.Color(primer).multiplyScalar(0.92)
  if (kind !== 'upper') {
    // 이중저 내저판
    const xs = [xa, xb].map((x) => clamp(x, -SHIP.L / 2, SHIP.L / 2))
    const pl = plate(xs[0], xs[1], (x) => yKeel(x) + SHIP.ib, 0.02, nx)
    parts.push(finish(pl, '#9a8d7c', interior))
  }
  if (kind !== 'lower') {
    if (outer) parts.push(finish(plate(xa, xb, (x) => yDeck(x) - 0.001, 0, nx), primer, () => DECK))
    // 갑판 아래 면(위에서 뒤집혀 지어질 때 보이는 천장)
    const under = plate(xa, xb, (x) => yDeck(x) - 0.12, 0.05, nx)
    under.scale(1, 1, -1)
    parts.push(finish(under, primer, interior))
  }
  // 웹 프레임: 2.4m 간격(가정) + 블록 양끝
  const frames = []
  const spacing = 2.4
  for (let x = xa + 0.25; x <= xb - 0.2; x += spacing) frames.push(x)
  frames.push(xb - 0.25)
  for (const x of frames) {
    const f = webFrame(x, ya, yb, kind)
    if (f) parts.push(finish(f, primer, interior))
  }
  // 선미 트랜섬 판
  if (outer && xa <= -SHIP.L / 2 + 0.01) {
    const x = -SHIP.L / 2
    const s = new THREE.Shape()
    const outer = sideOutline(x, yKeel(x), yDeck(x))
    s.moveTo(outer[0][0], outer[0][1])
    for (const [z, y] of outer.slice(1)) s.lineTo(z, y)
    for (const [z, y] of outer.slice().reverse()) s.lineTo(-z, y)
    s.closePath()
    parts.push(finish(frameFromShape(s, x + 0.05, 0.12), primer, hullPaint))
  }
  // 수평 이음 가장자리를 따라 인양 러그
  const top = kind === 'lower' ? SHIP.Dl : yDeck(lerp(xa, xb, 0.5))
  const zOf = (x) => Math.max(0.6, widthAt(x, Math.min(top, yDeck(x))) * (kind === 'lower' ? 0.92 : 0.55))
  for (const g of lugs(xa, xb, kind === 'lower' ? SHIP.Dl - 0.3 : top, zOf)) parts.push(finish(g, '#d9c34a', () => new THREE.Color('#d9c34a')))
  const geo = mergeGeometries(parts, false)
  geo.computeBoundingBox()
  const box = geo.boundingBox
  const center = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  return { geo, center, size }
}

/** 소나 돔(선수 블록 아래, 도장 시 방오색). */
export function sonarDomeGeometry() {
  const g = new THREE.SphereGeometry(1.4, 24, 14)
  g.scale(4.2, 0.9, 1)
  g.translate(SHIP.L / 2 - 13, 0.6, 0)
  return finish(g, '#8a5a46', () => AF_RED)
}

// ---------- 상부 구조(갑판실) ----------

/** 옆모습 사다리꼴을 폭 방향으로 밀고 위로 갈수록 좁혀 경사 벽을 만든다. */
export function deckhouseGeometry({ len, h, w, taper = 0.12, rakeF = 0.4, rakeA = 0.05, bevel = 0.2, primer = '#9aa1a5', paint = '#8a949b' }) {
  const shape = new THREE.Shape()
  shape.moveTo(-len / 2, 0)
  shape.lineTo(len / 2, 0)
  shape.lineTo(len / 2 - rakeF * h, h)
  shape.lineTo(-len / 2 + rakeA * h, h)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 })
  geo.translate(0, 0, -(w - bevel * 2) / 2)
  const pos = geo.attributes.position
  const uv = []
  for (let i = 0; i < pos.count; i += 1) {
    const y = Math.max(0, pos.getY(i))
    pos.setZ(i, pos.getZ(i) * (1 - taper * (y / h)))
    uv.push((pos.getX(i) + pos.getZ(i)) / 6, pos.getY(i) / 6)
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return finish(geo.toNonIndexed(), primer, () => new THREE.Color(paint))
}

/** 블록 하나를 여러 조각으로 묶는다(재질 공용 지오메트리). */
export function mergeParts(parts) {
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)
}

export { finish }
