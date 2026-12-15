// 경비·특수·지원 함종 절차적 3D 모델(가상 함형·가상 선체 번호). 전투함(warship.js)과 같은 선체 곡면(hullForm)·부품(shipKit)을 쓴다.
// 각 함은 공개 사진으로 널리 알려진 해당 함종의 '일반적인 배치'와 공개 제원(specs.js)의 길이·폭 비례만 따른다.
// 실제 함의 도면·상세 제원·상용 3D 모델을 쓰거나 본뜨지 않았다. 단위 m, 선수 +X, 위 +Y, 수선 y=0.
//  - fs  초계함(3,200톤급 수출형): 함포 → 16셀 수직발사관 → 함교 → 경사 통합 마스트(회전 레이더) → 연돌·함대함 → 격납고 → 비행갑판
//  - ffe 수출형 호위함(2,600톤급): 함포 → 빈 수직발사관 자리 → 함교(단거리 대공 발사기) → 마스트 → 함대함 → 한쪽으로 치우친 격납고
//  - ff1 1세대 호위함(울산급형): 헬기 갑판 없는 1980년대 배치 — 앞뒤 함포 2문, 격자 마스트, 큰 연돌, 쌍열포, 함대함 발사통, 폭뢰 레일
//  - opv 원해경비함: 높은 건현, 작은 함포, 높은 함교, 옆 단정 2척, 넓은 비행갑판·격납고(유도탄 없음)
//  - cg  해양경찰 경비함: 흰 선체·사선 띠, 방수포, 선미 고속단정 램프, 비행갑판
//  - ml  기뢰부설함: 함포 → 통합 마스트 → 격납고 위 수직발사관 → 비행갑판, 선미 기뢰 투하문 2개
//  - lst 상륙함: 선수 쌍열포·선수문, 앞 갑판 차량 해치·크레인, 가운데 함교·마스트, 넓은 비행갑판, 선미 램프
//  - ath 훈련함: 넓은 선체, 높은 앞쪽 상부 구조(강의실·병실 창 여러 줄), 함포, 넓은 비행갑판
//  - aor 군수지원함(26,000톤급 수출형): 앞쪽 거주 구역·연돌 → 보급용 문형 기둥 3기·연료관 → 컨테이너 → 격납고·비행갑판
//  - aoe 고속전투지원함: 앞쪽 함교(근접 방어포) → 보급 기둥 4기 → 뒤쪽 연돌 → 격납고·비행갑판
import * as THREE from 'three'
import { deckMesh, hullForm, hullMeshes, sonarDome, transomMesh, waterline } from './hullForm.js'
import {
  M, block, box, chamferRect, fillet, ladder, railing, ciwsGun, cyl, decoy, deckMat, edgeClutter, eoTracker, flatArray, frustum, helo, hullMaps, lathe, liferafts, navalGun,
  offsetPoly, paint, put, rhib, rod, satDome, solid, ssmQuad, vls, weathered, whip, whiteColors, yardArm,
} from './shipKit.js'
import {
  V_MAX, V_MIN, baseFillet, appendages, bowFittings, conformPlane, deckBlock, deckRails, draftMarks, edgeNormal, edgePoly, ensign, flightDeck, hullNumber,
  mountOnWall, roofRail, towedArray, wallProps, windowStrip,
} from './warship.js'
import {
  bridgeWings, davits, funnelTrim, hangarFrame, hatch, hose, hullPorts, knuckleCrane, landingCraft, mastTop, pipeRack, radarBar, rasStation, rws, stairs, twinGun, vehicle, wallPorts, wallTrim,
} from './shipDetail.js'

export const AUX_TYPES = ['fs', 'ffe', 'ff1', 'opv', 'cg', 'ml', 'lst', 'ath', 'aor', 'aoe']

export function buildAuxShip({ type, up = {}, team = 'blue' }) {
  const build = { fs: corvette, ffe: exportFrigate, ff1: ulsanType, opv: patrolVessel, cg: coastGuard, ml: minelayer, lst: landingShip, ath: trainingShip, aor: oiler, aoe: fastSupport }[type]
  return build(up, team)
}

// ── 공통 ───────────────────────────────────────────
function auxHull(spec, team, number, { hullPaint = null, deck = '#d4d8dc' } = {}) {
  const f = hullForm(spec)
  const group = new THREE.Group()
  const grey = spec.superPaint ?? (team === 'red' ? '#73787c' : '#8c959b')
  const hullGrey = hullPaint ?? (team === 'red' ? '#6e7377' : '#858e94')
  const maps = hullMaps({ L: f.L, vMin: V_MIN, vMax: V_MAX, grey: hullGrey, red: '#7a2a24' })
  const hullMat = weathered(new THREE.MeshStandardMaterial({ map: maps.map, normalMap: maps.normal, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.6, metalness: 0.03 }), { strength: 0.9, hull: true })
  const hm = hullMeshes(f, { vMin: V_MIN, vMax: V_MAX })
  put(group, hm.lower, hullMat)
  put(group, hm.upper, hullMat)
  put(group, transomMesh(f, { vMin: V_MIN, vMax: V_MAX }), hullMat)
  put(group, deckMesh(f), deckMat(deck))
  if (spec.dome) put(group, whiteColors(sonarDome(f, spec.dome)), solid('#7a2a24', { roughness: 0.65 }))
  appendages(group, f, spec)
  if (number) hullNumber(group, f, number, spec.numberAt ?? 0.15)
  draftMarks(group, f)
  return { f, group, grey, dark: team === 'red' ? '#61666a' : '#7b858c' }
}

/** 갑판 위 상부 구조 한 층: 선체 가장자리를 따르는 다각형(hz 없을 때) 또는 모서리 깎은 직사각형 */
function house(group, f, x0, x1, yTop, color, { inset = 0.9, slope = 0.1, hz = null, cf = 1.2, ca = 0.6, y0 = null, windows = 0, props = true, rail = true, seed = 1, clutter = true, ports = null, trim = true } = {}) {
  let poly
  let geo
  let base
  if (hz) {
    poly = chamferRect(x0, x1, hz, cf, ca)
    if (y0 == null) {
      const r = deckBlock(f, poly, null, slope, yTop)
      geo = r.geo
      base = r.y0
    } else {
      geo = block(poly, y0, yTop - y0, slope)
      base = y0
    }
  } else {
    const ym = f.deckY((x0 + x1) / 2)
    poly = edgePoly(f, x0, x1, inset, 3, ym)
    const r = deckBlock(f, poly, null, slope, yTop)
    geo = r.geo
    base = r.y0
  }
  put(group, geo, paint(color))
  const h = yTop - base
  // 밑동 필릿: 갑판 위 구조물은 갑판 곡면을 따라, 지붕 위에 올린 구조물은 그 지붕 높이에서
  baseFillet(group, f, poly, slope, color, { y: hz && y0 != null ? y0 : null, r: hz ? 0.3 : 0.4 })
  if (props) for (let i = 0; i < poly.length; i += 1) if (i % 2 === 1) wallProps(group, poly, i, base, h, slope, 2.6, color, seed + i)
  if (windows) {
    for (let i = 0; i < poly.length; i += 1) {
      const e = edgeNormal(poly, i)
      if (e.nx > 0.85) {
        for (let k = 0; k < windows; k += 1) group.add(mountOnWall(windowStrip(e.len * 0.85, 1.25), poly, i, base, h, slope, Math.min(0.88, (h - 1.0 - k * 1.8) / h), 0.03))
      }
    }
  }
  if (ports) wallPorts(group, poly, base, h, slope, ports)
  if (trim) wallTrim(group, poly, base, h, slope, color, { seed, doors: !ports })
  const top = offsetPoly(poly, slope * h)
  if (rail) roofRail(group, top, yTop, [])
  if (clutter) edgeClutter(group, top, yTop, color, { inset: 1.0, every: 3.2, seed: seed + 5 })
  return { poly, top, base, yTop }
}

/** 옆면 창 줄(거주 구역·강의실): 상부 구조 옆벽에 가로 띠 */
function sideWindows(group, poly, base, h, slope, rows) {
  for (let i = 0; i < poly.length; i += 1) {
    const e = edgeNormal(poly, i)
    if (Math.abs(e.nz) < 0.9 || e.len < 4) continue
    for (const t of rows) group.add(mountOnWall(windowStrip(e.len * 0.8, 0.6), poly, i, base, h, slope, t, 0.03))
  }
}

/** 경사진 닫힌 통합 마스트 + 꼭대기 회전 레이더 + 가로 활대 */
function pyramidMast(group, x, y, h, base, color, radarLv = 0, { panels = false } = {}) {
  const poly = chamferRect(x - base, x + base, base * 0.85, base * 0.35, base * 0.35)
  const s = 0.22
  put(group, block(poly, y, h, s), paint(color))
  put(group, fillet(poly, y, s, 0.3), paint(color), 0, 0, 0, false)
  if (panels) for (const i of [1, 3, 5, 7]) group.add(mountOnWall(flatArray(base * 0.75, base * 0.8), poly, i, y, h, s, 0.6, 0.12))
  const top = offsetPoly(poly, s * h)
  put(group, frustum(top, offsetPoly(top, -0.3), y + h, y + h + 0.35, { ao: false }), M.dark())
  put(group, cyl(0.45, 0.55, 1.0, 12), M.dark(), x, y + h + 0.85, 0)
  const sp = put(group, box(0.5, 0.9, base * 1.6 + radarLv * 0.5), M.white(), x, y + h + 1.75, 0)
  sp.name = 'spin'
  const yd = new THREE.Group()
  yd.position.set(x - 0.4, y + h * 0.7, 0)
  yardArm(yd, 0, base * 2.6, M.dark(), M.white())
  group.add(yd)
  mastTop(group, x - base * 0.5, y + h + 2.3, { span: base * 1.4 })
  // 마스트 중간 작업 발판(격자) + 난간
  const py = y + h * 0.45
  put(group, box(base * 2.6, 0.12, base * 2.4), M.grille(), x, py, 0)
  railing(group, [[x - base * 1.3, base * 1.2], [x + base * 1.3, base * 1.2], [x + base * 1.3, -base * 1.2], [x - base * 1.3, -base * 1.2], [x - base * 1.3, base * 1.2]].map(([a, b]) => new THREE.Vector3(a, py + 0.06, b)), 0.9)
  // 마스트 이음 띠(3단 블록처럼 보이게)
  for (const t of [0.3, 0.62, 0.86]) {
    const p0 = offsetPoly(poly, s * h * t)
    put(group, frustum(offsetPoly(p0, 0.06), offsetPoly(p0, 0.06 - s * 0.14), y + h * t, y + h * t + 0.14, { ao: false }), paint(color))
  }
  // 앞쪽 항해 레이더(받침대) + 꼭대기 아래 위성 돔 2개 + 뒤쪽 사다리
  const nb = radarBar(base * 1.5)
  nb.position.set(x + base - s * h * 0.8 + 0.9, y + h * 0.8, 0)
  group.add(nb)
  put(group, box(1.4, 0.15, 0.9), M.grille(), x + base - s * h * 0.8 + 0.6, y + h * 0.8, 0)
  for (const z of [-1, 1]) put(group, lathe([[0, 0], [0.42, 0.05], [0.45, 0.5], [0.3, 0.85], [0, 0.95]], 14), M.radome(), x - base * 0.4, y + h + 0.35, z * base * 0.55)
  const ld = ladder(h * 0.95)
  ld.position.set(x - base - 0.2, y, 0)
  ld.rotation.z = -Math.atan(s)
  group.add(ld)
}

/** 1980년대식 격자(삼각) 마스트 */
function latticeMast(group, x, y, h, color, radarLv = 0) {
  const m = paint(color)
  const top = new THREE.Vector3(x, y + h, 0)
  const legs = [new THREE.Vector3(x + 1.6, y, 0), new THREE.Vector3(x - 1.6, y, 1.5), new THREE.Vector3(x - 1.6, y, -1.5)]
  for (const p of legs) rod(group, p, top, 0.22, m, 6)
  for (let k = 1; k <= 3; k += 1) {
    const pts = legs.map((p) => p.clone().lerp(top, k / 4))
    for (let i = 0; i < 3; i += 1) rod(group, pts[i], pts[(i + 1) % 3], 0.07, m, 4)
    if (k < 3) for (let i = 0; i < 3; i += 1) rod(group, pts[i], legs[(i + 1) % 3].clone().lerp(top, (k + 1) / 4), 0.05, m, 4)
  }
  put(group, box(2.6, 0.2, 2.6), m, x, y + h * 0.62, 0)
  const yd = new THREE.Group()
  yd.position.set(x, y + h * 0.78, 0)
  yardArm(yd, 0, 8, M.dark(), M.white())
  group.add(yd)
  const sp = put(group, box(0.45, 0.8, 4.4 + radarLv * 0.5), M.white(), x, y + h + 0.6, 0)
  sp.name = 'spin'
  // 사격통제 레이더 접시
  const dish = put(group, lathe([[0, 0], [1.0, 0.25], [1.1, 0.4]], 18), M.white(), x + 1.2, y + h * 0.62 + 1.1, 0)
  dish.rotation.z = -Math.PI / 2
  put(group, cyl(0.04, 0.07, 3.5, 5), M.dark(), x, y + h + 2.4, 0)
}

/** 각진 연돌 + 검은 배기구 */
function funnel(group, x, y, len, w, h, color, { slope = 0.18, rake = 0, pipes = 2 } = {}) {
  const poly = chamferRect(x - len / 2, x + len / 2, w / 2, len * 0.25, len * 0.1)
  const sl = [slope + rake, slope, slope, slope, slope + rake, slope, slope, slope].map((s, i) => (i === 3 || i === 4 ? Math.max(0, s - rake * 2) : s))
  put(group, block(poly, y, h, sl), paint(color))
  put(group, fillet(poly, y, sl, 0.25), paint(color), 0, 0, 0, false)
  const top = offsetPoly(poly, sl.map((s) => s * h))
  put(group, frustum(top, offsetPoly(top, 0.05), y + h, y + h + 0.45, { ao: false }), M.black())
  for (let k = 0; k < pipes; k += 1) {
    const z = pipes === 1 ? 0 : (k / (pipes - 1) - 0.5) * w * 0.4
    put(group, cyl(0.45, 0.5, 1.2, 12), M.black(), x - len * 0.1, y + h + 0.9, z)
  }
  funnelTrim(group, x, y, len, w * (1 - slope * 0.4), h)
  return { poly, top: y + h }
}

function hangarDoor(group, f, x, w, h, color, frame = null) {
  // 문틀 색은 상부 구조 도장, 셔터는 한 톤 밝게(검은 구멍처럼 보이지 않게)
  hangarFrame(group, x, f.deckY(x) + 0.1, w, h, frame ?? color, frame ? '#a3abb1' : '#9aa2a8')
}

function addHelo(group, f, x0, x1, show = true) {
  if (!show) return null
  const h = helo()
  const x = (x0 + x1) / 2
  h.position.set(x, f.deckY(x) + 0.1, 0)
  group.add(h)
  return h.getObjectByName('rotor')
}

function sideBoats(group, f, x, len = 6.5, raise = 1.6) {
  for (const s of [-1, 1]) {
    const b = rhib(len)
    b.position.set(x, f.deckY(x) + raise, s * (f.halfBreadth(x, f.deckY(x)) - 0.2))
    group.add(b)
  }
}

function finish(group, f, rotor) {
  ensign(group, f)
  group.userData = { length: f.L, beam: f.B, rotor, spin: group.getObjectByName('spin'), waterline: waterline(f) }
  return group
}

/** 외판 데칼(캔버스 그림)을 양현에 붙인다 */
function hullDecal(group, f, x, y, w, h, draw) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  draw(c.getContext('2d'), c.width, c.height)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const material = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  for (const s of [-1, 1]) put(group, conformPlane(f, x, y, w, h, s), material, 0, 0, 0, false)
}

// ── 초계함(fs) ────────────────────────────────────────
function corvette(up, team) {
  const spec = { L: 118, B: 14.9, Bwl: 13.8, T: 4.2, Dmid: 5.8, Dbow: 8.4, Dstern: 5.2, knuckle: 0.6, knuckleFlare: 0.8, dome: { len: 9, h: 2.5, w: 2.4, protrude: 1.8, drop: 0.5 }, shaft: { z: 3.0, dia: 3.4, x: -46 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '761' : '')
  const D = (x) => f.deckY(x)
  const gx = f.xBow - 22
  const gun = navalGun(grey, 0.75)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 12, breakwaterAt: 0.15 })
  const vc = 8 + (up.vls ?? 0) * 2
  const v = vls(vc, 2, 0.95)
  const vx = gx - 7 - vc * 0.45
  v.position.set(vx, D(vx) - 0.05, 0)
  group.add(v)
  const s0 = vx - vc * 0.5 - 2
  const s1 = -36
  const y1 = D(-4) + 5.6
  const h1 = house(group, f, s1, s0, y1, grey, { slope: 0.13, windows: 0 })
  const bx = s0 - 1
  const h2 = house(group, f, bx - 12, bx, y1 + 3.4, grey, { hz: 5.4, y0: y1, slope: 0.2, cf: 2.2, windows: 1 })
  pyramidMast(group, bx - 8, h2.yTop, 9 + (up.radar ?? 0), 2.4, grey, up.radar ?? 0, { panels: true })
  bridgeWings(group, bx - 1.5, h2.yTop - 1.4, 4.4, 1.8, grey)
  funnel(group, -10, y1, 7, 5, 3.2, dark)
  for (const s of [-1, 1]) {
    const q = ssmQuad(4.4)
    q.position.set(-19, y1, s * 2.0)
    q.rotation.y = Math.PI + s * 0.25
    group.add(q)
    const lr = liferafts(4)
    lr.position.set(-27, y1, s * 4.2)
    group.add(lr)
    const sd = satDome(0.75)
    sd.position.set(bx - 13, y1, s * 3.6)
    group.add(sd)
    whip(group, -14, y1, s * 3.2, 7, s * 0.07)
  }
  sideBoats(group, f, -1)
  const c = ciwsGun()
  c.position.set(-32, y1, 0)
  group.add(c)
  if ((up.ciws ?? 0) >= 1) {
    const c2 = ciwsGun()
    c2.position.set(bx - 2, h2.yTop, 0)
    group.add(c2)
  }
  hangarDoor(group, f, s1, f.halfBreadth(s1, D(s1)) * 1.1, 4.8, dark, grey)
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  const rotor = addHelo(group, f, f.xAft + 0.4, s1, (up.asw ?? 0) >= 1)
  if ((up.asw ?? 0) >= 2) towedArray(group, f)
  deckRails(group, f, [[s0 + 1, f.xBow - 12], [f.xAft + 0.4, s1 - 0.4]])
  void h1
  return finish(group, f, rotor)
}

// ── 수출형 호위함(ffe) ─────────────────────────────────
function exportFrigate(up, team) {
  const spec = { L: 107, B: 14.0, Bwl: 13.0, T: 3.9, Dmid: 5.6, Dbow: 8.0, Dstern: 5.0, knuckle: 0.62, knuckleFlare: 0.8, dome: { len: 8, h: 2.3, w: 2.2, protrude: 1.6, drop: 0.4 }, shaft: { z: 2.8, dia: 3.2, x: -42 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '152' : '')
  const D = (x) => f.deckY(x)
  const gx = f.xBow - 20
  const gun = navalGun(grey, 0.72)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 11, breakwaterAt: 0.16 })
  // 빈 수직발사관 자리(덮개판) — Lv.1부터 셀이 생긴다
  const vx = gx - 8
  if ((up.vls ?? 0) >= 1) {
    const v = vls(4, 2, 0.95)
    v.position.set(vx, D(vx) - 0.05, 0)
    group.add(v)
  } else put(group, box(4.2, 0.25, 2.4), paint(dark), vx, D(vx) + 0.1, 0)
  const s0 = vx - 3.5
  const s1 = -30
  const y1 = D(-4) + 5.4
  house(group, f, s1, s0, y1, grey, { slope: 0.12 })
  const bx = s0 - 1
  const h2 = house(group, f, bx - 11, bx, y1 + 3.2, grey, { hz: 5.0, y0: y1, slope: 0.2, cf: 2, windows: 1 })
  for (const s of [-1, 1]) {
    // 함교 날개 단거리 대공 발사기(쌍열)
    const l = new THREE.Group()
    put(l, cyl(0.25, 0.3, 1.0, 8), M.dark(), 0, 0.5, 0)
    for (const dz of [-0.35, 0.35]) put(l, cyl(0.13, 0.13, 1.8, 8), M.white(), 0.2, 1.2, dz).rotation.z = Math.PI / 2 - 0.3
    l.position.set(bx - 3, y1, s * 4.3)
    group.add(l)
    const sd = satDome(0.7)
    sd.position.set(bx - 12, y1, s * 3.2)
    group.add(sd)
  }
  pyramidMast(group, bx - 7, h2.yTop, 8 + (up.radar ?? 0), 2.2, grey, up.radar ?? 0)
  bridgeWings(group, bx - 1.5, h2.yTop - 1.3, 4.1, 1.6, grey)
  funnel(group, -8, y1, 6.5, 4.6, 3.0, dark)
  for (const s of [-1, 1]) {
    const q = ssmQuad(4.2)
    q.position.set(-16, y1, s * 1.9)
    q.rotation.y = Math.PI + s * 0.3
    group.add(q)
    const d = decoy()
    d.position.set(-4, y1, s * 4)
    group.add(d)
  }
  sideBoats(group, f, 0, 6)
  // 우현으로 치우친 격납고(좌현은 통로)
  put(group, block(chamferRect(s1 - 0.1, -21, 3.6, 0.3, 0.3), y1 - 0.2, 0.8, 0.05), paint(grey), 0, 0, 2.4)
  if ((up.ciws ?? 0) >= 1) {
    const c = ciwsGun()
    c.position.set(-25, y1, -1.5)
    group.add(c)
  }
  hangarDoor(group, f, s1, f.halfBreadth(s1, D(s1)) * 1.05, 4.6, dark, grey)
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  const rotor = addHelo(group, f, f.xAft + 0.4, s1, (up.asw ?? 0) >= 1)
  deckRails(group, f, [[s0 + 1, f.xBow - 11], [f.xAft + 0.4, s1 - 0.4]])
  return finish(group, f, rotor)
}

// ── 1세대 호위함(ff1, 울산급형) ─────────────────────────
function ulsanType(up, team) {
  const spec = { L: 104, B: 12.5, Bwl: 11.8, T: 3.8, Dmid: 5.0, Dbow: 7.6, Dstern: 4.6, stemRake: 0.08, knuckle: 0.7, knuckleFlare: 0.9, sternLift: 0.25, shaft: { z: 2.6, dia: 3.0, x: -42 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '951' : '')
  const D = (x) => f.deckY(x)
  // 앞 함포
  const g1x = f.xBow - 20
  const g1 = navalGun(grey, 0.7)
  g1.position.set(g1x, D(g1x) + 0.1, 0)
  group.add(g1)
  bowFittings(group, f, grey, { bulwark: 10, breakwaterAt: 0.17 })
  // 함교(각진 상자형, 거의 수직 벽) + 격자 마스트
  const s0 = g1x - 7
  const y1 = D(s0 - 6) + 2.6
  const fwd = house(group, f, s0 - 24, s0, y1, grey, { slope: 0.03, inset: 1.0 })
  const br = house(group, f, s0 - 9, s0 - 0.5, y1 + 2.8, grey, { hz: 4.4, y0: y1, slope: 0.05, cf: 1.2, windows: 1 })
  latticeMast(group, s0 - 12, y1, 13, grey, up.radar ?? 0)
  // 쌍열포 2문(함교 양옆 받침대) + 함교 날개
  for (const s of [-1, 1]) {
    put(group, cyl(1.2, 1.3, 1.2, 14), paint(grey), s0 - 4, y1 + 0.6, s * 3.6)
    const t = twinGun(grey, 0.6)
    t.position.set(s0 - 4, y1 + 1.2, s * 3.6)
    t.rotation.y = s * 0.5
    group.add(t)
  }
  bridgeWings(group, s0 - 1.5, y1 + 1.6, 3.9, 1.6, grey)
  // 큰 연돌(뒤로 기운 사각)
  funnel(group, -6, D(-6) + 2.6, 9, 5.4, 5.2, dark, { slope: 0.08, rake: 0.25, pipes: 2 })
  put(group, block(chamferRect(-14, 1, 4.6, 0.6, 0.6), D(-6) - 0.2, 2.8, 0.04), paint(grey))
  // 함대함 발사통 2조(연돌 뒤 사선)
  const sx = -19
  for (const s of [-1, 1]) {
    const q = ssmQuad(4.6)
    q.position.set(sx, D(sx) + 0.2, s * 1.8)
    q.rotation.y = Math.PI + s * 0.4
    group.add(q)
    // 어뢰 발사관(3연장)
    const tt = new THREE.Group()
    for (const dy of [0, 0.42, 0.84]) put(tt, cyl(0.2, 0.2, 3.0, 8), M.dark(), 0, dy + 0.3, 0).rotation.z = Math.PI / 2
    tt.position.set(-2, D(-2) + 0.1, s * (f.halfBreadth(-2, D(-2)) - 1.2))
    tt.rotation.y = s * 0.5
    group.add(tt)
  }
  // 뒤 갑판실 + 뒤 함포
  const aft = house(group, f, -36, -22, D(-30) + 2.6, grey, { slope: 0.04 })
  const g2 = navalGun(grey, 0.7)
  g2.rotation.y = Math.PI
  g2.position.set(f.xAft + 11, D(f.xAft + 11) + 0.1, 0)
  group.add(g2)
  // 뒤 갑판실 위 쌍열포
  const t3 = twinGun(grey, 0.6)
  t3.position.set(-26, aft.yTop, 0)
  t3.rotation.y = Math.PI
  group.add(t3)
  // 폭뢰 레일
  for (const s of [-1, 1]) for (const dz of [0, 0.5]) rod(group, new THREE.Vector3(f.xAft + 0.6, D(f.xAft + 0.6) + 0.2, s * (3.6 + dz)), new THREE.Vector3(f.xAft + 6, D(f.xAft + 6) + 0.2, s * (3.6 + dz)), 0.08, M.dark(), 4)
  sideBoats(group, f, -12, 5.5, 1.4)
  if ((up.asw ?? 0) >= 2) towedArray(group, f)
  deckRails(group, f, [[s0 + 1, f.xBow - 10], [f.xAft + 0.4, -36.5], [-21.5, -14.5]])
  void fwd
  void br
  return finish(group, f, null)
}

// ── 원해경비함(opv) ────────────────────────────────────
function patrolVessel(up, team) {
  const spec = { L: 94, B: 14.3, Bwl: 13.6, T: 4.0, Dmid: 6.6, Dbow: 9.0, Dstern: 6.0, stemRake: 0.08, knuckle: 0.66, knuckleFlare: 0.85, shaft: { z: 3.0, dia: 3.0, x: -37 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '1702' : '')
  const D = (x) => f.deckY(x)
  const gx = f.xBow - 16
  const gun = navalGun(grey, 0.62)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 12, breakwaterAt: 0.18 })
  const s0 = gx - 6
  const s1 = -22
  const y1 = D(-2) + 5.0
  house(group, f, s1, s0, y1, grey, { slope: 0.08 })
  const bx = s0 - 0.5
  const h2 = house(group, f, bx - 11, bx, y1 + 3.6, grey, { hz: 6.0, y0: y1, slope: 0.12, cf: 2.4, windows: 1 })
  for (const s of [-1, 1]) {
    // 원격 무장(함교 지붕 양옆)
    const r = rws(grey)
    r.position.set(bx - 2, h2.yTop, s * 4.0)
    group.add(r)
    const eo = eoTracker()
    eo.position.set(bx - 6, h2.yTop, s * 2.4)
    group.add(eo)
  }
  pyramidMast(group, bx - 8, h2.yTop, 7.5 + (up.radar ?? 0) * 1.2, 1.9, grey, up.radar ?? 0)
  bridgeWings(group, bx - 1.5, h2.yTop - 1.4, 5.0, 1.8, grey)
  funnel(group, -10, y1, 5.5, 4.2, 2.8, dark)
  // 옆 단정 칸(선체에 파인 자리) + 단정
  sideBoats(group, f, -2, 7.5, 2.2)
  const sd = satDome(0.8)
  sd.position.set(-16, y1, 3)
  group.add(sd)
  if ((up.ciws ?? 0) >= 1) {
    const c = ciwsGun()
    c.position.set(-19, y1, 0)
    group.add(c)
  }
  hangarDoor(group, f, s1, f.halfBreadth(s1, D(s1)) * 1.1, 4.6, dark, grey)
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  const rotor = addHelo(group, f, f.xAft + 0.4, s1, (up.asw ?? 0) >= 1)
  deckRails(group, f, [[s0 + 1, f.xBow - 12], [f.xAft + 0.4, s1 - 0.4]])
  return finish(group, f, rotor)
}

// ── 해양경찰 경비함(cg) ────────────────────────────────
function coastGuard(up, team) {
  const white = team === 'red' ? '#b9bdc0' : '#eef0f1'
  const spec = { L: 117, B: 15, Bwl: 14.0, T: 4.3, Dmid: 6.4, Dbow: 9.0, Dstern: 5.8, knuckle: 0.62, knuckleFlare: 0.85, superPaint: white, shaft: { z: 3.2, dia: 3.4, x: -46 } }
  const { f, group } = auxHull(spec, team, team === 'blue' ? '3021' : '', { hullPaint: white })
  const D = (x) => f.deckY(x)
  const trim = '#d3d7da'
  const gx = f.xBow - 20
  const gun = navalGun(trim, 0.55)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, white, { bulwark: 14, breakwaterAt: 0.16 })
  const s0 = gx - 6
  const s1 = -32
  const y1 = D(-4) + 5.4
  house(group, f, s1, s0, y1, white, { slope: 0.08 })
  const bx = s0 - 0.5
  const h2 = house(group, f, bx - 13, bx, y1 + 3.6, white, { hz: 6.2, y0: y1, slope: 0.12, cf: 2.4, windows: 1 })
  // 방수포 2문(함교 지붕) + 탐조등
  for (const s of [-1, 1]) {
    const wc = new THREE.Group()
    put(wc, cyl(0.45, 0.55, 0.9, 12), solid('#c6362f'), 0, 0.45, 0)
    put(wc, cyl(0.16, 0.24, 2.4, 10), solid('#c6362f'), 1.0, 1.1, 0).rotation.z = Math.PI / 2 - 0.3
    wc.position.set(bx - 2, h2.yTop, s * 3.2)
    group.add(wc)
    put(group, cyl(0.35, 0.35, 0.5, 12), M.white(), bx - 5, h2.yTop + 0.25, s * 4.2).rotation.z = Math.PI / 2
  }
  pyramidMast(group, bx - 9, h2.yTop, 9 + (up.radar ?? 0) * 1.2, 2.0, white, up.radar ?? 0)
  bridgeWings(group, bx - 1.5, h2.yTop - 1.4, 5.2, 2.0, white)
  hullPorts(group, f, -20, 30, D(5) - 2.2, { pitch: 2.4 })
  // 연돌 2개(양현)
  for (const s of [-1, 1]) {
    put(group, block(chamferRect(-11, -5, 1.0, 1.0, 0.4), y1, 3.2, 0.1), paint(trim), 0, 0, s * 2.6)
    put(group, cyl(0.4, 0.45, 1.0, 10), M.black(), -8.5, y1 + 3.6, s * 2.6)
  }
  // 고속 단정(주황 2척·검정 2척) + 다빗
  sideBoats(group, f, 4, 8, 2.0)
  sideBoats(group, f, -18, 6.5, 1.8)
  // 선미 고속단정 램프(트랜섬 가운데 검은 슬롯)
  const ramp = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.6), M.black())
  ramp.position.set(f.xAft - 0.05, D(f.xAft) - 2.0, 0)
  ramp.rotation.y = -Math.PI / 2
  group.add(ramp)
  // 사선 띠 + 'COAST GUARD'(가상 표식, 실제 기관 표기 아님)
  hullDecal(group, f, f.xBow - f.L * 0.4, D(f.xBow - f.L * 0.4) * 0.52, 28, 7, (g, w, h) => {
    g.save()
    g.translate(w * 0.24, h / 2)
    g.transform(1, 0, -0.5, 1, 0, 0)
    g.fillStyle = '#1f4f9c'
    g.fillRect(-60, -h, 110, h * 2)
    g.fillStyle = '#d9302e'
    g.fillRect(70, -h, 34, h * 2)
    g.restore()
    g.fillStyle = '#1f3e72'
    g.font = 'bold 70px Arial, sans-serif'
    g.textBaseline = 'middle'
    g.fillText('COAST GUARD', w * 0.42, h * 0.62)
  })
  hangarDoor(group, f, s1, f.halfBreadth(s1, D(s1)) * 1.1, 4.8, '#b9bec2', white)
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  const rotor = addHelo(group, f, f.xAft + 0.4, s1, true)
  deckRails(group, f, [[s0 + 1, f.xBow - 14], [f.xAft + 0.4, s1 - 0.4]])
  return finish(group, f, rotor)
}

// ── 기뢰부설함(ml) ─────────────────────────────────────
function minelayer(up, team) {
  const spec = { L: 114, B: 17, Bwl: 15.8, T: 4.4, Dmid: 6.6, Dbow: 9.2, Dstern: 6.2, knuckle: 0.6, knuckleFlare: 0.82, transomDepth: 0.4, dome: { len: 9, h: 2.6, w: 2.5, protrude: 1.8, drop: 0.5 }, shaft: { z: 3.6, dia: 3.4, x: -45 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '581' : '')
  const D = (x) => f.deckY(x)
  const gx = f.xBow - 20
  const gun = navalGun(grey, 0.75)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 13, breakwaterAt: 0.16 })
  const s0 = gx - 7
  const s1 = -26
  const y1 = D(-2) + 6.2
  house(group, f, s1, s0, y1, grey, { slope: 0.13 })
  const bx = s0 - 0.5
  const h2 = house(group, f, bx - 14, bx, y1 + 3.4, grey, { hz: 6.0, y0: y1, slope: 0.2, cf: 2.6, windows: 1 })
  pyramidMast(group, bx - 9, h2.yTop, 10 + (up.radar ?? 0), 2.6, grey, up.radar ?? 0, { panels: true })
  bridgeWings(group, bx - 1.5, h2.yTop - 1.4, 5.0, 2.0, grey)
  // 격납고 위 수직발사관 16셀
  const v = vls(8, 2, 0.95)
  v.position.set(-20, y1 + 0.05, 0)
  group.add(v)
  funnel(group, -8, y1, 6, 5.2, 2.6, dark)
  for (const s of [-1, 1]) {
    const d = decoy()
    d.position.set(-2, y1, s * 5)
    group.add(d)
    const tt = new THREE.Group()
    for (const dy of [0, 0.42, 0.84]) put(tt, cyl(0.2, 0.2, 3.0, 8), M.dark(), 0, dy + 0.3, 0).rotation.z = Math.PI / 2
    tt.position.set(4, D(4) + 0.1, s * (f.halfBreadth(4, D(4)) - 1.4))
    tt.rotation.y = s * 0.5
    group.add(tt)
  }
  sideBoats(group, f, 8, 6.5)
  if ((up.ciws ?? 0) >= 1) {
    const c = ciwsGun()
    c.position.set(bx - 3, h2.yTop, 0)
    group.add(c)
  }
  hangarDoor(group, f, s1, f.halfBreadth(s1, D(s1)) * 1.0, 4.8, dark, grey)
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  // 선미 기뢰 투하문 2개(트랜섬) + 갑판 아래 레일 끝
  for (const s of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.0), M.shutter('#4a5056'))
    door.position.set(f.xAft - 0.05, D(f.xAft) - 1.8, s * 2.6)
    door.rotation.y = -Math.PI / 2
    group.add(door)
    // 계류 기뢰 하나(투하 직전)
    const mine = put(group, whiteColors(new THREE.SphereGeometry(0.55, 14, 10)), M.dark(), f.xAft - 0.4, D(f.xAft) - 2.4, s * 2.6)
    mine.scale.set(1, 1, 1)
  }
  const rotor = addHelo(group, f, f.xAft + 0.4, s1, (up.asw ?? 0) >= 1)
  if ((up.asw ?? 0) >= 2) towedArray(group, f)
  deckRails(group, f, [[s0 + 1, f.xBow - 13], [f.xAft + 0.4, s1 - 0.4]])
  return finish(group, f, rotor)
}

// ── 상륙함(lst) ────────────────────────────────────────
// 공개 자료: 길이 126.9m·폭 19.4m, 40mm 쌍열포 1문, 4셀 수직발사관, 상륙정(LCM) 2척, 선미 넓은 비행갑판(격납고 없음).
// 배치는 이 함종의 일반형(선수문·앞 갑판 차량 적재·크레인, 가운데 상부 구조, 뒤 비행갑판)만 따랐다.
function landingShip(up, team) {
  const spec = { L: 127, B: 19.4, Bwl: 18.4, T: 5.0, Dmid: 7.8, Dbow: 10.4, Dstern: 7.4, stemRake: 0.05, forefoot: 0.08, forefootPow: 2.2, entryWL: 0.4, entryDeck: 0.42, knuckle: 0.72, knuckleFlare: 0.9, transomDepth: 0.9, shaft: { z: 4.2, dia: 3.6, x: -52 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '683' : '', { deck: '#c9cdd1' })
  const D = (x) => f.deckY(x)
  bowFittings(group, f, grey, { bulwark: 16, breakwaterAt: 0.1 })
  // 선수 40mm 쌍열포(높은 받침)
  const gx = f.xBow - 13
  put(group, cyl(1.9, 2.1, 1.4, 16), paint(grey), gx, D(gx) + 0.7, 0)
  const g = twinGun(grey, 0.85)
  g.position.set(gx, D(gx) + 1.4, 0)
  group.add(g)
  // 선수문 이음선(가운데 세로 + 양현 경첩선) — 얇은 어두운 띠
  const bxs = f.xStemWL
  rod(group, new THREE.Vector3(f.xBow + 0.05, D(f.xBow) - 0.3, 0), new THREE.Vector3(bxs + 0.05, 0.4, 0), 0.05, M.dark(), 4)
  for (const s of [-1, 1]) {
    for (const [ya, yb] of [[D(f.xBow - 9) - 0.4, 0.6]]) {
      const x = f.xBow - 9
      rod(group, new THREE.Vector3(x, ya, s * (f.halfBreadth(x, ya) + 0.03)), new THREE.Vector3(x - 0.3, yb, s * (f.halfBreadth(x - 0.3, yb) + 0.03)), 0.05, M.dark(), 4)
    }
    const x2 = f.xBow - 8.8
    rod(group, new THREE.Vector3(x2, 0.6, s * (f.halfBreadth(x2, 0.6) + 0.03)), new THREE.Vector3(f.xStemWL - 0.3, 0.6, s * 0.15), 0.05, M.dark(), 4)
  }
  // 앞 갑판: 차량 승강 해치 + 적재 차량 + 굴절 크레인 2기
  hatch(group, 24, D(24), 12, 7.4, grey)
  const vs = [['truck', 34, -4.6, 0], ['truck', 34, 4.6, 0], ['amph', 24, -6.2, 0], ['amph', 14.5, 5.8, 0], ['jeep', 39.5, 0, 0]]
  for (const [k, x, z] of vs) {
    const v = vehicle(k, k === 'amph' ? '#566152' : '#5e6b4a')
    v.position.set(x, D(x) + 0.05, z)
    group.add(v)
  }
  for (const [x, z, yaw] of [[11, -6.6, 2.6], [11, 6.6, -2.6]]) {
    const c = knuckleCrane(grey, { reach: 11, yaw })
    c.position.set(x, D(x), z)
    group.add(c)
  }
  // 가운데 상부 구조(4층) + 함교 + 마스트 2개 + 연돌 2개
  const s0 = 6
  const s1 = -30
  const y1 = D(-10) + 7.0
  const h1 = house(group, f, s1, s0, y1, grey, { slope: 0.06, inset: 1.2, ports: [0.35, 0.62] })
  const h2 = house(group, f, -12, s0 - 1, y1 + 3.4, grey, { hz: 7.4, y0: y1, slope: 0.1, cf: 2.6, windows: 1 })
  bridgeWings(group, s0 - 2.5, h2.yTop - 1.4, 7.0, 2.4, grey)
  // 앞 함교 지붕 위 통합 마스트, 뒤쪽 보조 마스트
  pyramidMast(group, -4, h2.yTop, 9 + (up.radar ?? 0), 2.2, grey, up.radar ?? 0)
  const am = new THREE.Group()
  put(am, cyl(0.35, 0.5, 8, 8), paint(grey), 0, 4, 0)
  const rb = radarBar(3.6)
  rb.position.y = 8
  am.add(rb)
  am.position.set(-22, y1, 0)
  group.add(am)
  for (const s of [-1, 1]) {
    const fg = new THREE.Group()
    funnel(fg, -27.4, y1, 4.4, 2.4, 3.6, dark, { pipes: 1 })
    fg.position.z = s * 4.4
    group.add(fg)
  }
  for (const s of [-1, 1]) {
    // 상륙정(LCM) — 01갑판 지붕 양옆 받침대 + 대빗
    const lx = -18
    const z = s * 5.7
    const lcm = landingCraft(12.5)
    lcm.position.set(lx, y1 + 0.6, z)
    group.add(lcm)
    for (const dx of [-4, 4]) put(group, box(0.6, 0.7, 3.4), M.dark(), lx + dx, y1 + 0.35, z)
    davits(group, lx, y1, s * 7.9, 9, s, grey)
    const sd = satDome(0.9)
    sd.position.set(-9, h2.yTop, s * 4.2)
    group.add(sd)
    whip(group, -29, y1, s * 7.4, 8, s * 0.06)
    const d = decoy()
    d.position.set(s0 - 6, h2.yTop, s * 5.6)
    group.add(d)
  }
  // 해궁 4셀(상부 구조 뒤 지붕)
  const v = vls(2, 2, 0.95)
  v.position.set(-27.4, y1 + 0.05, 0)
  group.add(v)
  if ((up.ciws ?? 0) >= 1) {
    const c = ciwsGun()
    c.position.set(s0 - 3, h2.yTop, 0)
    group.add(c)
  }
  // 넓은 비행갑판(헬기 2대 자리) + 선미 램프 문
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.4)
  const rotor = addHelo(group, f, f.xAft + 0.4, s1, true)
  const ramp = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.4), M.shutter('#4a5056'))
  ramp.position.set(f.xAft - 0.05, D(f.xAft) - 2.6, 0)
  ramp.rotation.y = -Math.PI / 2
  group.add(ramp)
  for (const s of [-1, 1]) put(group, box(0.3, 4.8, 0.35), paint(grey), f.xAft - 0.1, D(f.xAft) - 2.6, s * 3.2)
  put(group, box(0.3, 0.35, 6.8), paint(grey), f.xAft - 0.1, D(f.xAft) - 0.2, 0)
  hullPorts(group, f, -30, 6, D(-10) - 1.6, { pitch: 2.6 })
  deckRails(group, f, [[s0 + 1, f.xBow - 16], [f.xAft + 0.4, s1 - 0.4]])
  return finish(group, f, rotor)
}

// ── 훈련함(ath) ────────────────────────────────────────
function trainingShip(up, team) {
  const spec = { L: 142, B: 25, Bwl: 21.0, T: 5.2, Dmid: 8.0, Dbow: 10.6, Dstern: 7.6, stemRake: 0.08, entryWL: 0.45, entryDeck: 0.42, knuckle: 0.66, knuckleFlare: 0.9, bilgeN: 3.8, shaft: { z: 5.0, dia: 3.8, x: -58 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '81' : '')
  const D = (x) => f.deckY(x)
  const gx = f.xBow - 22
  const gun = navalGun(grey, 0.8)
  gun.position.set(gx, D(gx) + 0.1, 0)
  group.add(gun)
  bowFittings(group, f, grey, { bulwark: 16, breakwaterAt: 0.14 })
  // 높은 상부 구조(강의실·병실): 3층 + 함교
  const s0 = gx - 8
  const s1 = -26
  const y1 = D(-4) + 8.0
  const h1 = house(group, f, s1, s0, y1, grey, { slope: 0.05, inset: 1.4, ports: [0.3, 0.55] })
  sideWindows(group, h1.poly, h1.base, y1 - h1.base, 0.05, [0.82])
  hullPorts(group, f, s1 - 4, s0 + 6, D(-4) - 1.4, { pitch: 2.0 })
  hullPorts(group, f, s1 + 2, s0 + 2, D(-4) - 3.6, { pitch: 2.4 })
  const h2 = house(group, f, s1 + 8, s0 - 1, y1 + 3.0, grey, { hz: 9.0, y0: y1, slope: 0.08, cf: 3, windows: 0 })
  sideWindows(group, h2.poly, h2.base, 3.0, 0.08, [0.55])
  const h3 = house(group, f, s0 - 14, s0 - 2, y1 + 6.0, grey, { hz: 7.6, y0: y1 + 3.0, slope: 0.12, cf: 2.6, windows: 1 })
  pyramidMast(group, s0 - 10, h3.yTop, 9 + (up.radar ?? 0), 2.2, grey, up.radar ?? 0)
  bridgeWings(group, s0 - 3, h3.yTop - 1.4, 7.2, 2.4, grey)
  funnel(group, -14, y1 + 3.0, 7, 5.6, 3.4, dark)
  // 40mm 쌍열포(격납고 지붕, 뒤를 봄)
  const g40 = twinGun(grey, 0.7)
  g40.position.set(s1 + 3, y1, 0)
  g40.rotation.y = Math.PI
  group.add(g40)
  for (const s of [-1, 1]) {
    const sd = satDome(0.9)
    sd.position.set(s0 - 17, y1 + 3.0, s * 5)
    group.add(sd)
    const lr = liferafts(6)
    lr.position.set(-20, y1, s * 9.6)
    group.add(lr)
    whip(group, -22, y1 + 3.0, s * 5, 8, s * 0.06)
  }
  sideBoats(group, f, -6, 8, 2.4)
  sideBoats(group, f, 10, 7, 2.4)
  hangarDoor(group, f, s1, f.halfBreadth(s1, D(s1)) * 0.9, 5.4, dark, grey)
  // 선미 단정 램프 2개(트랜섬)
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), M.shutter('#4a5056'))
    r.position.set(f.xAft - 0.05, D(f.xAft) - 2.2, s * 4.2)
    r.rotation.y = -Math.PI / 2
    group.add(r)
    put(group, box(0.3, 0.3, 3.8), paint(grey), f.xAft - 0.1, D(f.xAft) - 0.8, s * 4.2)
  }
  flightDeck(group, f, f.xAft + 0.4, s1 - 0.1)
  const rotor = addHelo(group, f, f.xAft + 0.4, s1, true)
  deckRails(group, f, [[s0 + 1, f.xBow - 16], [f.xAft + 0.4, s1 - 0.4]])
  return finish(group, f, rotor)
}

// ── 군수지원함(aor, 26,000톤급 수출형) ─────────────────
function oiler(up, team) {
  const spec = { L: 173, B: 24.5, Bwl: 24.0, T: 8.0, Dmid: 10.5, Dbow: 13.0, Dstern: 10.0, stemRake: 0.05, forefoot: 0.06, entryWL: 0.32, entryDeck: 0.4, knuckle: 0.8, knuckleFlare: 0.95, bilgeN: 5, transomDepth: 1.2, dome: { len: 14, h: 5.2, w: 5.0, protrude: 3.5, drop: 0.1 }, shaft: { z: 5.0, dia: 5.6, x: -78 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '57' : '', { deck: '#c7cbcf' })
  const D = (x) => f.deckY(x)
  bowFittings(group, f, grey, { bulwark: 18, breakwaterAt: 0.11 })
  // 앞쪽 거주 구역(5층) + 함교
  const s0 = 58
  const s1 = 32
  const y1 = D(45) + 11
  const h1 = house(group, f, s1, s0, y1, grey, { slope: 0.04, inset: 0.6, ports: [0.3, 0.52, 0.74] })
  sideWindows(group, h1.poly, h1.base, y1 - h1.base, 0.04, [0.92])
  const h2 = house(group, f, s1 + 6, s0 - 1, y1 + 3.6, grey, { hz: f.halfBreadth(48, y1) + 0.6, y0: y1, slope: 0.05, cf: 2.6, windows: 1 })
  pyramidMast(group, s1 + 12, h2.yTop, 9 + (up.radar ?? 0), 2.4, grey, up.radar ?? 0)
  bridgeWings(group, s0 - 2, h2.yTop - 1.4, f.halfBreadth(48, y1) - 0.2, 1.8, grey)
  funnel(group, s1 + 2, y1, 8, 7, 5, dark)
  for (const s of [-1, 1]) {
    const sd = satDome(1.0)
    sd.position.set(s1 + 8, h2.yTop, s * 5)
    group.add(sd)
    const r = new THREE.Group()
    put(r, box(1.2, 0.8, 1.0), paint(grey), 0, 0.4, 0)
    put(r, cyl(0.06, 0.06, 1.8, 6), M.dark(), 1.2, 0.55, 0).rotation.z = Math.PI / 2
    r.position.set(s0 - 4, h2.yTop, s * 8)
    group.add(r)
  }
  sideBoats(group, f, s1 + 4, 7.5, 2.5)
  // 보급 구역(문형 기둥 3기 + 연료관 3줄)
  for (const [k, gx] of [18, -2, -22].entries()) rasStation(group, gx, D(gx), f.halfBreadth(gx, D(gx)), grey, { h: 15, seed: k })
  pipeRack(group, -40, 28, D(0), [-2.2, -1.2, 1.2, 2.2])
  for (const hx of [8, -12]) {
    hatch(group, hx, D(hx), 5, 4, grey)
  }
  // 컨테이너
  const colors = ['#2f6f9f', '#c9553a', '#2f8a5a', '#d7a531']
  for (let i = 0; i < 6; i += 1) put(group, box(6, 2.6, 2.4), solid(colors[i % 4], { roughness: 0.7 }), -36 + (i % 3) * 6.4, D(-36) + 1.3 + Math.floor(i / 3) * 2.6, 7)
  // 격납고 + 비행갑판
  const hx0 = -60
  const hx1 = -44
  house(group, f, hx0, hx1, D(-52) + 7.5, grey, { hz: 8.5, slope: 0.04, cf: 0.6, ca: 0.6 })
  if ((up.ciws ?? 0) >= 1) {
    const c = ciwsGun()
    c.position.set(-52, D(-52) + 7.5, 0)
    group.add(c)
  }
  hangarDoor(group, f, hx0, 13, 6, dark, grey)
  flightDeck(group, f, f.xAft + 0.4, hx0 - 0.2)
  const rotor = addHelo(group, f, f.xAft + 0.4, hx0, true)
  deckRails(group, f, [[s0 + 1, f.xBow - 18], [f.xAft + 0.4, hx0 - 0.4], [hx1 + 1, s1 - 1]])
  return finish(group, f, rotor)
}

// ── 고속전투지원함(aoe) ────────────────────────────────
function fastSupport(up, team) {
  const spec = { L: 190, B: 25, Bwl: 24.0, T: 8.0, Dmid: 10.5, Dbow: 13.4, Dstern: 9.8, stemRake: 0.06, forefoot: 0.08, entryWL: 0.42, entryDeck: 0.4, knuckle: 0.75, knuckleFlare: 0.9, bilgeN: 4.4, dome: { len: 13, h: 4.6, w: 4.4, protrude: 3.2, drop: 0.1 }, shaft: { z: 5.2, dia: 5.4, x: -86 } }
  const { f, group, grey, dark } = auxHull(spec, team, team === 'blue' ? '59' : '', { deck: '#c7cbcf' })
  const D = (x) => f.deckY(x)
  bowFittings(group, f, grey, { bulwark: 20, breakwaterAt: 0.12 })
  // 앞쪽 함교 블록(근접 방어포)
  const s0 = 62
  const s1 = 40
  const y1 = D(50) + 9
  const h1 = house(group, f, s1, s0, y1, grey, { slope: 0.08, inset: 0.8, ports: [0.4, 0.66] })
  sideWindows(group, h1.poly, h1.base, y1 - h1.base, 0.08, [0.88])
  const h2 = house(group, f, s1 + 4, s0 - 1, y1 + 3.6, grey, { hz: 9.4, y0: y1, slope: 0.12, cf: 3, windows: 1 })
  pyramidMast(group, s1 + 10, h2.yTop, 11 + (up.radar ?? 0), 2.6, grey, up.radar ?? 0, { panels: true })
  bridgeWings(group, s0 - 2.5, h2.yTop - 1.4, 9.0, 2.2, grey)
  // 근접 방어포: 선수 쪽 높은 받침(공개 기사: 함수에 설치)
  const cx = f.xBow - 22
  put(group, block(chamferRect(cx - 2.4, cx + 2.4, 2.4, 0.8, 0.4), D(cx) - 0.2, 3.4, 0.12), paint(grey))
  const c = ciwsGun()
  c.position.set(cx, D(cx) + 3.2, 0)
  group.add(c)
  for (const s of [-1, 1]) {
    const d = decoy()
    d.position.set(s1 + 2, y1, s * 8)
    group.add(d)
    const sd = satDome(1.0)
    sd.position.set(s1 + 4, h2.yTop, s * 6)
    group.add(sd)
  }
  // 보급 구역(문형 기둥 4기) + 연료관
  for (const [k, gx] of [28, 8, -12, -32].entries()) rasStation(group, gx, D(gx), f.halfBreadth(gx, D(gx)), grey, { h: 16, seed: k })
  pipeRack(group, -40, 36, D(0), [-2.4, -1.3, 1.3, 2.4])
  for (const hx of [18, -2, -22]) hatch(group, hx, D(hx), 5, 4, grey)
  // 뒤쪽 상부 구조·연돌·격납고
  const a0 = -42
  const a1 = -70
  const ya = D(-56) + 8
  house(group, f, a1, a0, ya, grey, { slope: 0.06, inset: 0.8, ports: [0.5] })
  funnel(group, -50, ya, 9, 8, 5, dark)
  sideBoats(group, f, -50, 7.5, 2.4)
  if ((up.ciws ?? 0) >= 1) {
    const c2 = ciwsGun()
    c2.position.set(-62, ya, 0)
    group.add(c2)
  }
  hangarDoor(group, f, a1, 14, 6.2, dark, grey)
  flightDeck(group, f, f.xAft + 0.4, a1 - 0.2)
  const rotor = addHelo(group, f, f.xAft + 0.4, a1, true)
  deckRails(group, f, [[s0 + 1, f.xBow - 20], [f.xAft + 0.4, a1 - 0.4], [a0 + 1, s1 - 1]])
  return finish(group, f, rotor)
}
