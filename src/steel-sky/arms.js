// 무기 사용 효과: 무기 종류마다 다른 발사 불꽃·연기·비행 흔적·명중. 총력전과 비행 시뮬레이션이 함께 쓴다.
//   const a = armLook(q, 'kr')                       q = data.js의 weapons 항목(또는 { name, kind }), 쏜 나라
//   fire(fx, a, p, d, { k, ground, base, snow })     발사 순간. p 위치, d 방향(단위 벡터)
//   fly(fx, a, m, p, t, k, T, step)                  날아가는 동안 매 프레임. m = { last: p의 복사본, acc: 0 }, t 진행 방향, k 0~1, T 비행 시간
//   hit(fx, a, { x, y, z, on, d, snow, wet })        명중. on = 'armor' | 'soft' | 'air' | 'ship' | null(땅·물)
//   collide(fx, a, x, y, z, big, d)                  공중 요격(직격 / 파편)
// 근거(공개 자료, 2026-12-31 확인):
//   고온·저온 발사 https://en.wikipedia.org/wiki/Vertical_launching_system , https://www.globalmilitary.net/news/hot-launch-mk-41-vs-cold-launch-bulava-how-vertical-launch-cells-fire-missiles-explainer/
//   천궁 저온 발사와 직격 요격 https://view.asiae.co.kr/en/article/2026030515355257165
//   예광탄 색(서방 빨강, 러시아·중국 초록, 보통 다섯 발에 한 발) https://en.wikipedia.org/wiki/Tracer_ammunition
//   대전차미사일 저반동 사출 https://en.wikipedia.org/wiki/Soft_launch_(missile) , 이탈피 분리 https://en.wikipedia.org/wiki/Armour-piercing_fin-stabilized_discarding_sabot
//   수중 폭발의 물 돔·물기둥·물안개 https://en.wikipedia.org/wiki/Underwater_explosion
// 연기의 양과 색, 지속 시간은 위 설명과 공개 영상에서 흔히 보이는 모습에 맞춘 연출 값이다.
import * as THREE from 'three'

const R = Math.random, J = (v = 1) => (R() - 0.5) * 2 * v
const GREEN = new Set(['ru', 'cn', 'kp'])
const WHITE = [0.94, 0.94, 0.95], PALE = [0.82, 0.83, 0.86], GREY = [0.52, 0.51, 0.5], DARK = [0.09, 0.085, 0.08]
const SNOW = [0.8, 0.83, 0.88], SOIL = [0.3, 0.24, 0.17], SAND = [0.46, 0.38, 0.28]

const has = (s, ...l) => l.some((k) => s.includes(k))
const memo = new Map()

/** 무기 하나의 겉모습. 이름과 종류로 정한다 */
export function armLook(q, nation = 'us') {
  const key = `${q.name}|${q.kind}|${q.mount ?? ''}|${GREEN.has(nation)}`
  if (memo.has(key)) return memo.get(key)
  const n = q.name, a = { kind: q.kind, muzzle: 'hot', tracer: GREEN.has(nation) ? [1.8, 8, 2.4] : [9.5, 2.6, 0.9], trail: null, flame: 1.6, burn: 1, hit: 'he', size: 1 }
  const mm = Number(/(\d+(?:\.\d+)?)mm/.exec(n)?.[1] ?? 0)
  if (q.kind === 'shell') {
    if (q.mount === 'gun') Object.assign(a, { muzzle: 'naval', size: mm / 127, hit: 'he' })
    else if (has(n, '저압포')) Object.assign(a, { muzzle: 'tank', size: 0.75, sabot: false, hit: 'he' })
    else Object.assign(a, { muzzle: 'tank', size: mm / 120, sabot: true, hit: 'apfsds' })
  } else if (q.kind === 'arc') Object.assign(a, { muzzle: 'howitzer', hit: 'howitzer', size: mm / 155 })
  else if (q.kind === 'gun') {
    if (has(n, '7연장')) Object.assign(a, { muzzle: 'gau8', every: 1, size: 1.3, hit: 'api' })
    else if (has(n, '유탄')) Object.assign(a, { muzzle: 'grenade', every: 9, size: 0.8, hit: 'cannon' })
    else if (has(n, '팰렁스', '골키퍼', 'CIWS', 'AK-630', 'PJ-11', '팔라시', '카시탄', 'M61', 'JM61')) Object.assign(a, { muzzle: 'gatling', every: 1, size: mm / 25, hit: 'cannon' })
    else if (mm < 15) Object.assign(a, { muzzle: 'mg', every: 4, size: 0.55, hit: 'ball' })
    else Object.assign(a, { muzzle: 'auto', every: 1, size: mm / 32, hit: 'cannon' })
  } else if (q.kind === 'rocket') Object.assign(a, { muzzle: 'rocket', trail: { c: WHITE, k: mm / 200, life: 5.5, a: 0.62 }, burn: 0.42, flame: 2.3, hit: 'frag-he', size: mm / 227 })
  else if (q.kind === 'atgm') {
    if (has(n, '헬파이어')) Object.assign(a, { muzzle: 'rail', trail: { c: PALE, k: 0.6, life: 1.6, a: 0.3 }, burn: 0.4 })
    else if (has(n, '비흐르')) Object.assign(a, { muzzle: 'tube', trail: { c: GREY, k: 0.6, life: 1.5, a: 0.32 }, burn: 0.35 })
    else Object.assign(a, { muzzle: 'soft', eject: 0.35, trail: { c: PALE, k: 0.45, life: 1.2, a: 0.28 }, burn: 0.65 })
    Object.assign(a, { hit: 'heat', flame: 1 })
  } else if (q.kind === 'agm') {
    if (has(n, '로켓')) Object.assign(a, { trail: { c: GREY, k: 0.45, life: 1.1, a: 0.3 }, burn: 0.5, hit: 'heat', flame: 1, size: 0.6 })
    else if (q.slot >= 2) Object.assign(a, { trail: { c: PALE, k: 0.4, life: 0.8, a: 0.12 }, burn: 0.05, hit: 'unitary', flame: 0.9, size: 0.8, skim: q.t?.includes('S') }) // 제트 순항: 떨어진 뒤 흔적 없이 난다
    else if (has(n, 'AGM-88', 'Kh-31')) Object.assign(a, { trail: { c: WHITE, k: 0.95, life: 4, a: 0.5 }, burn: 0.6, hit: 'frag-he', flame: 2 })
    else Object.assign(a, { trail: { c: PALE, k: 0.6, life: 1.8, a: 0.32 }, burn: 0.45, hit: 'heat', flame: 1.2, size: has(n, '매버릭') ? 1.5 : 1 })
    a.muzzle = 'rail'
  } else if (q.kind === 'aam') {
    // 저연 모터: 흰 줄이 옅고, 모터가 꺼지면 흔적 없이 날아간다. 미티어는 램제트라 끝까지 타지만 연기가 거의 없다
    const old = has(n, 'R-73', 'R-77', 'R-74')
    Object.assign(a, { muzzle: 'rail', trail: { c: WHITE, k: old ? 0.75 : 0.55, life: old ? 3 : 1.9, a: old ? 0.42 : 0.24 }, burn: 0.5, flame: 1.5, hit: 'frag' })
    if (has(n, '미티어')) { a.burn = 1; a.after = 0.22; a.trail.k = 0.45 }
  } else if (q.kind === 'sam') {
    const cold = has(n, '48N6', 'S-300F', 'HQ-9', 'HHQ-9', '9M96', '중거리 지대공')
    const small = has(n, 'RAM', 'HHQ-10', '미스트랄', '57E6', '9M311', '신궁', '스팅어', '천마', '타미르')
    Object.assign(a, { muzzle: cold ? 'cold' : small ? 'tube' : q.mount === 'vls' ? 'vls' : 'canister', eject: cold ? 0.55 : 0, trail: { c: WHITE, k: small ? 0.7 : has(n, '사드', 'SM-3', '애로우', '48N6') ? 1.7 : 1.25, life: small ? 2 : 5, a: small ? 0.36 : 0.6 }, burn: small ? 0.6 : 0.62, flame: small ? 1.2 : 2.2, hit: 'frag', size: small ? 0.6 : 1 })
    if (has(n, 'PAC-3', '사드', 'SM-3', '애로우', '중거리 지대공')) a.hit = 'kinetic'
    if (has(n, 'SM-3', 'SM-2·SM-6', 'SM-6', '57E6', '아스터', '애로우')) a.stage = 0.24
    if (has(n, '57E6')) a.burn = 0.3
  } else if (q.kind === 'asm' || q.kind === 'cruise') {
    // 부스터만 연기를 내고, 제트 엔진으로 순항할 때는 흔적이 거의 없다
    Object.assign(a, { muzzle: ['bow', 'top'].includes(q.mount) ? 'capsule' : q.mount === 'vls' ? 'vls' : 'canister', trail: { c: WHITE, k: 1.15, life: 4, a: 0.6 }, burn: 0.13, stage: 0.13, flame: 1.9, hit: q.kind === 'asm' ? 'asm' : 'unitary', after: 0, skim: q.kind === 'asm' })
    if (has(n, 'P-800', 'P-1000', 'P-700')) Object.assign(a, { after: 0.3, jet: 1.5 })
    if (has(n, 'YJ-18')) a.sprint = 0.8
  } else if (q.kind === 'tbm') Object.assign(a, { muzzle: q.cold ? 'capsule' : has(n, 'DF-21') ? 'cold' : 'tbm', eject: q.cold ? 0 : has(n, 'DF-21') ? 0.7 : 0, trail: { c: WHITE, k: 3, life: 7, a: 0.66 }, burn: 0.5, flame: 4, hit: 'warhead', reentry: true })
  else if (q.kind === 'bomb') Object.assign(a, { muzzle: 'drop', hit: 'bomb', size: has(n, 'GBU-31', 'JDAM') ? 1.35 : 1 })
  else if (q.kind === 'torp') Object.assign(a, { muzzle: 'torp', hit: 'torp', size: q.mount === 'side' ? 0.55 : 1 })
  memo.set(key, a)
  return a
}

/** 전장 카메라 거리(100~250 m)에서 읽히도록 연기를 조금 크고 짙게 그린다 */
const smoke = (fx, x, y, z, o) => { const q = { drag: 1.4, c: PALE, a: 0.45, s0: 1, s1: 4, tile: R() < 0.55 ? 0 : 1, ...o }; q.s0 *= 1.5; q.s1 *= 1.4; q.a = Math.min(0.85, q.a * 1.45); fx.add(x, y, z, q) }
const fire = (fx, x, y, z, o) => fx.add(x, y, z, { tile: 2, add: 1, c: [6, 2.7, 0.8], c1: [1.6, 0.35, 0.05], a: 0.95, life: 0.16, ...o })

/** 발사 순간 */
export function launch(fx, a, p, d, { k = 1, ground = null, base = null, snow = false, air = false, n = 0 } = {}) {
  const s = a.size * k, sx = -d.z, sz = d.x, L = Math.hypot(sx, sz) || 1, ux = sx / L, uz = sz / L
  const dusty = (x, z, r, m) => { if (ground === null) return; for (let i = 0; i < m; i += 1) { const t = R() * 6.28, v = r * (0.4 + R()); fx.add(x + Math.cos(t) * 2, ground + 0.4, z + Math.sin(t) * 2, { vx: Math.cos(t) * v, vy: 0.6 + R() * 1.4, vz: Math.sin(t) * v, drag: 2.2, s0: 1.8, s1: 8 + R() * 4, life: 1.8 + R() * 1.8, c: snow ? SNOW : SAND, a: 0.3, tile: 1 }) } }
  const m = a.muzzle
  if (m === 'tank' || m === 'naval') {
    // 짧고 밝은 불덩이, 포구에서 앞으로 밀려나는 연기, 옆으로 퍼지는 연기 고리
    fx.flash(p.x, p.y, p.z, 9 * s); fx.flash(p.x + d.x * 3 * s, p.y + d.y * 3, p.z + d.z * 3 * s, 6 * s); fx.light(p.x, p.y, p.z, 3400 * s, 0.13)
    for (let i = 0; i < 8; i += 1) { const q = i * 0.95 * s; fire(fx, p.x + d.x * q, p.y + d.y * q, p.z + d.z * q, { vx: d.x * 16, vy: d.y * 16, vz: d.z * 16, drag: 5, s0: (2.6 - i * 0.12) * s, s1: (5.2 - i * 0.3) * s, life: 0.12 + i * 0.018 }) }
    for (let i = 0; i < 12; i += 1) { const v = (10 + R() * 26) * s; smoke(fx, p.x + d.x, p.y + d.y, p.z + d.z, { vx: d.x * v + J(3), vy: d.y * v + 0.6 + R(), vz: d.z * v + J(3), drag: 2.8, s0: 1.6 * s, s1: (6.5 + R() * 5) * s, life: 1.8 + R() * 1.8, c: m === 'naval' ? [0.62, 0.57, 0.48] : GREY, a: 0.42 }) }
    for (let i = 0; i < 12; i += 1) { const t = i / 12 * 6.28, c = Math.cos(t) * 13 * s, y = Math.sin(t) * 13 * s; smoke(fx, p.x + ux * c * 0.08, p.y + y * 0.08, p.z + uz * c * 0.08, { vx: ux * c + d.x * 6, vy: y, vz: uz * c + d.z * 6, drag: 4, s0: 1.1 * s, s1: 3.6 * s, life: 0.75 + R() * 0.3, c: PALE, a: 0.3, tile: 1 }) }
    if (a.sabot) for (let i = 0; i < 3; i += 1) { const t = i / 3 * 6.28 + R(), g = 0.16, c = Math.cos(t) * g, y = Math.sin(t) * g; fx.streak({ x: p.x + d.x * 3, y: p.y, z: p.z + d.z * 3, dx: d.x + ux * c, dy: d.y + y, dz: d.z + uz * c, D: 60 + R() * 25, t: 0, T: 0.42, len: 1.1, w: 0.3, c: [0.62, 0.6, 0.55] }) }
    if (ground !== null) dusty(p.x - d.x * 2, p.z - d.z * 2, 15 * s, 9)
  } else if (m === 'howitzer') {
    // 제퇴기 때문에 불꽃과 연기가 양옆 뒤쪽으로 갈라진다
    fx.flash(p.x, p.y, p.z, 11 * s); fx.light(p.x, p.y, p.z, 5200 * s, 0.17)
    for (const sd of [-1, 1]) for (let i = 0; i < 7; i += 1) { const v = 15 + i * 5, x = ux * sd - d.x * 0.42, z = uz * sd - d.z * 0.42; fire(fx, p.x + x * i * 0.6, p.y, p.z + z * i * 0.6, { vx: x * v, vy: 1, vz: z * v, drag: 5, s0: 2.4 * s, s1: 4.6 * s, life: 0.17 }); smoke(fx, p.x, p.y, p.z, { vx: x * v * 0.8 + J(2), vy: 1 + R(), vz: z * v * 0.8 + J(2), drag: 2.4, s0: 1.7 * s, s1: (7 + R() * 4) * s, life: 2 + R() * 1.6, c: GREY, a: 0.4 }) }
    for (let i = 0; i < 9; i += 1) { const v = 12 + R() * 30; fire(fx, p.x + d.x * i * 0.8, p.y + d.y * i * 0.8, p.z + d.z * i * 0.8, { s0: 2.6 * s, s1: 5 * s, life: 0.15 + R() * 0.06 }); smoke(fx, p.x, p.y, p.z, { vx: d.x * v, vy: d.y * v, vz: d.z * v, drag: 2.4, s0: 2 * s, s1: 9 * s, life: 2.4 + R() * 1.6, c: PALE, a: 0.36 }) }
    if (base) dusty(base.x, base.z, 17, 12)
  } else if (m === 'mg') { if (R() < 0.6) fx.flash(p.x, p.y, p.z, 1.3 * k); if (R() < 0.18) smoke(fx, p.x, p.y, p.z, { s0: 0.4, s1: 1.7, life: 0.7, a: 0.16, tile: 1 }) }
  else if (m === 'auto' || m === 'grenade') {
    const f = m === 'auto' ? 1 : 0.45
    fx.flash(p.x, p.y, p.z, 3 * s * f); for (let i = 0; i < 2; i += 1) fire(fx, p.x + d.x * i * 0.9 * s, p.y + d.y * i * 0.9 * s, p.z + d.z * i * 0.9 * s, { s0: 1.1 * s * f, s1: 2 * s * f, life: 0.07 })
    if (R() < 0.55) smoke(fx, p.x, p.y, p.z, { vx: d.x * 9 + J(), vy: 0.7, vz: d.z * 9 + J(), drag: 3, s0: 0.7, s1: 3.2 * s, life: 1.1, c: GREY, a: 0.24, tile: 1 })
  } else if (m === 'gatling' || m === 'gau8') {
    // 초당 수십 발이라 불꽃이 끊기지 않는 혀처럼 보인다
    const g = m === 'gau8' ? 1.5 : 1
    fx.flash(p.x, p.y, p.z, 3.2 * g * k); for (let i = 0; i < 4; i += 1) fire(fx, p.x + d.x * i * 0.75 * g, p.y + d.y * i * 0.75 * g, p.z + d.z * i * 0.75 * g, { s0: (1.5 - i * 0.2) * g, s1: (2 - i * 0.2) * g, life: 0.075, c: [8, 4.2, 1.5] })
    if (R() < (m === 'gau8' ? 1 : 0.4)) smoke(fx, p.x, p.y, p.z, { vx: J(2) + d.x * 5, vy: J(2), vz: J(2) + d.z * 5, drag: 2, s0: 1 * g, s1: 4.6 * g, life: m === 'gau8' ? 2.4 : 1.2, c: GREY, a: m === 'gau8' ? 0.4 : 0.22 })
  } else if (m === 'rail' || m === 'tube') {
    fx.flash(p.x, p.y, p.z, m === 'rail' ? 5 : 4); const c = m === 'tube' && !air ? 9 : 4
    for (let i = 0; i < c; i += 1) smoke(fx, p.x - d.x * 2, p.y - d.y * 2, p.z - d.z * 2, { vx: -d.x * (8 + R() * 16) + J(3), vy: -d.y * 8 + J(2), vz: -d.z * (8 + R() * 16) + J(3), s0: 1.1, s1: 5, life: 1.2 + R(), c: WHITE, a: 0.36 })
  } else if (m === 'soft') {
    // 약한 사출: 작은 연기만 나고, 조금 날아간 뒤 본 모터가 켜진다
    fx.flash(p.x, p.y, p.z, 2.2); for (let i = 0; i < 7; i += 1) smoke(fx, p.x, p.y, p.z, { vx: J(4) - d.x * 6, vy: 0.6 + R(), vz: J(4) - d.z * 6, s0: 0.9, s1: 4.2, life: 1.3 + R() * 0.6, a: 0.36 })
  } else if (m === 'cold') {
    // 가스로 밀어 올린다: 발사 순간 불꽃이 없고 통 주위로 옅은 증기만 퍼진다
    for (let i = 0; i < 16; i += 1) { const t = R() * 6.28, v = 3 + R() * 8; smoke(fx, p.x, p.y, p.z, { vx: Math.cos(t) * v, vy: 2 + R() * 5, vz: Math.sin(t) * v, drag: 2, s0: 1.4, s1: 6 + R() * 3, life: 1.5 + R(), c: PALE, a: 0.36, tile: 1 }) }
  } else if (m === 'vls') {
    // 셀 안에서 점화: 배기구로 불기둥이 치솟고 흰 연기가 갑판을 덮는다
    fx.flash(p.x, p.y + 1, p.z, 10); fx.light(p.x, p.y + 4, p.z, 5600, 0.55)
    for (let i = 0; i < 9; i += 1) fire(fx, p.x + J(0.7), p.y + i * 1.3, p.z + J(0.7), { vy: 26, drag: 2.5, s0: 2.4, s1: 3.6, life: 0.3 + R() * 0.25, delay: i * 0.03 })
    for (let i = 0; i < 26; i += 1) { const t = R() * 6.28, v = 3 + R() * 10, up = i % 3 === 0; smoke(fx, p.x, p.y + (up ? 3 : 0.5), p.z, { vx: Math.cos(t) * v, vy: up ? 9 + R() * 14 : 1 + R() * 2, vz: Math.sin(t) * v, drag: 1.5, s0: 2, s1: 9 + R() * 7, life: 2.6 + R() * 2.4, delay: R() * 0.35, c: WHITE, a: 0.55 }) }
  } else if (m === 'canister' || m === 'rocket' || m === 'tbm') {
    // 발사대 뒤로 강한 후폭풍, 땅에서 먼지가 함께 말려 올라온다
    const b = m === 'tbm' ? 2.1 : m === 'rocket' ? 1.15 : 1.3
    fx.flash(p.x, p.y, p.z, 9 * b); fx.light(p.x, p.y + 2, p.z, 4600 * b, 0.4)
    for (let i = 0; i < 6; i += 1) fire(fx, p.x - d.x * i * 1.4, p.y - d.y * i * 1.4, p.z - d.z * i * 1.4, { vx: -d.x * 24, vy: -d.y * 14, vz: -d.z * 24, drag: 3, s0: 2.4 * b, s1: 4.2 * b, life: 0.22 })
    for (let i = 0; i < 18; i += 1) { const v = 9 + R() * 26, t = R() * 6.28; smoke(fx, p.x - d.x * 5, ground === null ? p.y - d.y * 3 : Math.max(ground + 2.6 * b, p.y - 3 - R() * 2), p.z - d.z * 5, { vx: -d.x * v + Math.cos(t) * 7 * b, vy: 1 + R() * 2.5, vz: -d.z * v + Math.sin(t) * 7 * b, drag: 1.6, s0: 2 * b, s1: (9 + R() * 6) * b, life: 2.4 + R() * 2.4, c: WHITE, a: 0.5 }) }
    if (ground !== null) dusty(p.x - d.x * 7, p.z - d.z * 7, 19 * b, m === 'rocket' ? 8 : 14)
  } else if (m === 'capsule') { // 물속 발사: 기포가 먼저 오르고 물기둥을 뚫고 나온다
    fx.splash(p.x, p.z, 0.8); for (let i = 0; i < 20; i += 1) { const t = R() * 6.28, r = R() * 6; fx.add(p.x + Math.cos(t) * r, 0.4, p.z + Math.sin(t) * r, { vx: Math.cos(t) * 2, vy: 0.4 + R(), vz: Math.sin(t) * 2, s0: 2, s1: 9, life: 4 + R() * 3, c: [0.86, 0.93, 0.95], a: 0.5, tile: 1 }) }
  } else if (m === 'torp') for (let i = 0; i < 14; i += 1) fx.add(p.x + d.x * i * 0.6, 0.5, p.z + d.z * i * 0.6, { vx: d.x * 5 + J(2), vy: 2 + R() * 4, vz: d.z * 5 + J(2), g: -6, s0: 1.2, s1: 5, life: 1.4, c: [0.86, 0.91, 0.94], a: 0.55, tile: 1 })
}
export { launch as fire }

/** 탄 하나의 빛줄기. 기관총은 몇 발에 한 발만 예광탄이라 every로 거른다 */
export function tracer(fx, a, p, d, D, T, n = 0) {
  if (a.every > 1 && n % a.every) return
  if (a.kind === 'shell') fx.streak({ x: p.x, y: p.y, z: p.z, dx: d.x, dy: d.y, dz: d.z, D, t: 0, T, len: a.sabot ? 34 : 18, w: a.sabot ? 0.16 : 0.26, c: a.muzzle === 'naval' ? [5, 2.4, 1] : a.tracer })
  else fx.streak({ x: p.x, y: p.y, z: p.z, dx: d.x, dy: d.y, dz: d.z, D, t: 0, T: Math.max(0.05, T), len: a.muzzle === 'gatling' || a.muzzle === 'gau8' ? 17 : 11, w: 0.08 + a.size * 0.06, c: a.tracer })
}

/** 저온·저반동 발사는 처음에 천천히 솟는다. 화면에 쓸 진행률을 돌려준다 */
export function ease(a, k, T) {
  if (!a.eject) return k
  const c = Math.min(0.34, a.eject / T), h = c * 0.5
  return k < c ? h * Math.sqrt(k / c) : h + (1 - h) * ((k - c) / (1 - c)) ** 1.12
}

/** 비행 중: 모터가 타는 동안만 불꽃과 연기 */
export function fly(fx, a, m, p, t, k, T, step = 3.2) {
  const L = Math.hypot(p.x - m.last.x, p.y - m.last.y, p.z - m.last.z)
  const c = a.eject ? Math.min(0.34, a.eject / T) : 0, lit = k >= c, on = lit && k < c + a.burn * (1 - c) || (a.sprint && k > a.sprint)
  if (lit && c && !m.lit) { m.lit = true; m.last.copy(p); fx.flash(p.x - t.x * 4, p.y - t.y * 4, p.z - t.z * 4, a.muzzle === 'soft' ? 4 : 11); if (a.muzzle === 'cold') { fx.light(p.x, p.y, p.z, 5200, 0.4); for (let i = 0; i < 14; i += 1) smoke(fx, p.x - t.x * 5, p.y - t.y * 5, p.z - t.z * 5, { vx: J(8), vy: -7 - R() * 12, vz: J(8), s0: 1.8, s1: 8 + R() * 5, life: 2.4 + R() * 1.8, c: WHITE, a: 0.52 }) } return }
  if (!lit) { m.last.copy(p); return }
  if (a.stage && !m.staged && k > a.stage) { m.staged = true; fx.flash(p.x - t.x * 6, p.y - t.y * 6, p.z - t.z * 6, 4); fx.streak({ x: p.x, y: p.y, z: p.z, dx: t.x * 0.5, dy: -0.4, dz: t.z * 0.5, D: 45, t: 0, T: 1.1, len: 2.2, w: 0.45, c: [0.4, 0.4, 0.4] }); for (let i = 0; i < 5; i += 1) smoke(fx, p.x - t.x * 5, p.y - t.y * 5, p.z - t.z * 5, { vx: J(4), vy: J(3), vz: J(4), s0: 1.2, s1: 5, life: 1.6, c: WHITE, a: 0.4 }) }
  const tr = a.trail, n = Math.min(24, Math.floor((L + m.acc) / step)); m.acc = L + m.acc - n * step
  const at = (i) => { const q = (i + 0.5) / Math.max(1, n); return [m.last.x + (p.x - m.last.x) * q - t.x * 4, m.last.y + (p.y - m.last.y) * q - t.y * 4, m.last.z + (p.z - m.last.z) * q - t.z * 4] }
  if (on && tr) {
    fx.flame(p.x - t.x * 4.2, p.y - t.y * 4.2, p.z - t.z * 4.2, a.flame)
    if (a.flame > 2) fx.flame(p.x - t.x * 6.2, p.y - t.y * 6.2, p.z - t.z * 6.2, a.flame * 0.7)
    for (let i = 0; i < n; i += 1) { const [x, y, z] = at(i); fx.add(x + J(0.3), y + J(0.3), z + J(0.3), { s0: 3 * tr.k, s1: 6.6 * tr.k, life: tr.life * (0.8 + R() * 0.4), c: tr.c, a: Math.min(0.85, tr.a * 1.4), tile: R() < 0.15 && tr.k > 1 ? 0 : 1, vy: 0.3, vx: J(0.5), vz: J(0.5) }) }
  } else {
    if (a.after && tr) { fx.flame(p.x - t.x * 4.2, p.y - t.y * 4.2, p.z - t.z * 4.2, a.jet ?? 0.9); for (let i = 0; i < n; i += 2) { const [x, y, z] = at(i); fx.add(x, y, z, { s0: 0.7, s1: 2.4, life: 0.9, c: PALE, a: a.after, tile: 1 }) } }
    else if (a.jet !== 0 && (a.kind === 'asm' || a.kind === 'cruise')) fx.add(p.x - t.x * 4.6, p.y - t.y * 4.6, p.z - t.z * 4.6, { tile: 3, add: 1, s0: 0.9, s1: 0.5, life: 0.06, c: [4, 1.7, 0.7], a: 0.9 })
    if (a.reentry && t.y < -0.2) { fx.flame(p.x, p.y, p.z, 2.4); for (let i = 0; i < Math.min(6, n); i += 1) { const [x, y, z] = at(i); fx.add(x, y, z, { tile: 2, add: 1, s0: 1.4, s1: 0.4, life: 0.24, c: [5, 2.2, 0.8], a: 0.7 }) } }
  }
  if (a.skim && p.y < 14 && R() < 0.5) fx.add(p.x - t.x * 7, 0.4, p.z - t.z * 7, { vy: 1.2, s0: 0.8, s1: 3.6, life: 0.8, c: [0.88, 0.92, 0.94], a: 0.26, tile: 1 })
  m.last.copy(p)
}

const spray = (fx, x, y, z, n, v, d, spread, c = [9, 6.4, 3], T = 0.32) => { for (let i = 0; i < n; i += 1) { const e = J(spread), f = J(spread), g = J(spread), L = Math.hypot(d.x + e, d.y + f, d.z + g) || 1; fx.streak({ x, y, z, dx: (d.x + e) / L, dy: (d.y + f) / L, dz: (d.z + g) / L, D: v * (0.35 + R() * 0.8), t: 0, T: T * (0.6 + R() * 0.8), len: 2.6 + R() * 3, w: 0.09 + R() * 0.08, c }) } }
const UP = { x: 0, y: 1, z: 0 }

/** 흙기둥: 좁고 높게 솟았다가 떨어진다 */
function column(fx, x, y, z, k, tall, snow, black = 0.35) {
  k *= 1.3
  for (let i = 0; i < 20; i += 1) { const v = (9 + R() * 17) * Math.sqrt(k) * tall, w = 0.14 + R() * 0.16, t = R() * 6.28; fx.add(x + J(k), y + 0.4, z + J(k), { vx: Math.cos(t) * v * w, vy: v, vz: Math.sin(t) * v * w, g: -15, drag: 0.55, s0: 1.5 * k, s1: (5 + R() * 3) * k, life: 1.6 + R() * 1.2, c: R() < black ? DARK : snow ? SNOW : SOIL, c1: snow ? SNOW : SAND, a: 0.72, tile: 0 }) }
  for (let i = 0; i < 12; i += 1) { const t = i / 12 * 6.28, v = (10 + R() * 8) * k; fx.add(x, y + 0.5, z, { vx: Math.cos(t) * v, vy: 0.8 + R() * 1.6, vz: Math.sin(t) * v, drag: 2.7, s0: 2 * k, s1: 9 * k, life: 1.8 + R() * 1.4, c: snow ? SNOW : SAND, a: 0.36, tile: 1 }) }
  fx.debris(x, y + 0.5, z, Math.round(6 * k), 13 * k ** 0.6)
}

/** 명중. on: armor(장갑차량) soft(그 밖의 지상 표적) air ship null(땅) */
export function hit(fx, a, { x, y, z, on = null, d = UP, snow = false, k = 1 }) {
  const s = a.size * k, back = { x: -d.x, y: Math.max(0.25, -d.y), z: -d.z }
  const h = a.hit
  if (h === 'ball') { if (on === 'armor') { spray(fx, x, y + 2, z, 2, 9, back, 0.8, [8, 5, 2], 0.2) } else fx.dust(x, y, z, 0.45, snow ? SNOW : SAND); return }
  if (h === 'cannon' || h === 'api') {
    const e = on === 'air' ? 0 : 2
    if (on === 'armor' || on === 'ship' || on === 'air') { fx.flash(x + J(1.4), y + e, z + J(1.4), 2.2 * s + 0.8); spray(fx, x, y + e, z, h === 'api' ? 5 : 3, 12, back, 0.9); if (R() < 0.4) smoke(fx, x, y + e, z, { vy: 1.5, s0: 0.8, s1: 3, life: 0.9, c: GREY, a: 0.3 }) }
    else { fx.flash(x, y + 0.5, z, 1.7 * s + 0.6); for (let i = 0; i < 2; i += 1) fx.add(x + J(), y, z + J(), { vx: J(2), vy: 5 + R() * 7, vz: J(2), g: -11, drag: 0.8, s0: 0.7, s1: 3.2 * s + 0.8, life: 0.9 + R() * 0.5, c: snow ? SNOW : SOIL, a: 0.6, tile: 0 }) }
    return
  }
  if (h === 'apfsds') {
    if (on === 'armor') {
      // 관통자는 폭발하지 않는다: 흰 섬광과 넓게 튀는 불티, 옅은 연기
      fx.flash(x, y + 2, z, 8); fx.flash(x, y + 2, z, 4); fx.light(x, y + 3, z, 2200, 0.12)
      spray(fx, x, y + 2, z, 24, 26, back, 1.1, [11, 8.6, 5]); fx.sparks(x, y + 2, z, 9, 17)
      for (let i = 0; i < 6; i += 1) smoke(fx, x, y + 2, z, { vx: J(4), vy: 2 + R() * 2, vz: J(4), s0: 1, s1: 5, life: 1.4 + R(), c: GREY, a: 0.32 })
    } else { // 흙을 길게 긁고 튕겨 나간다
      fx.flash(x, y + 0.6, z, 3); for (let i = 0; i < 12; i += 1) { const q = i * 1.3; fx.add(x + d.x * q, y + 0.2, z + d.z * q, { vx: d.x * 13 + J(3), vy: 7 + R() * 9, vz: d.z * 13 + J(3), g: -13, drag: 0.8, s0: 1.1, s1: 4.6, life: 1.2 + R() * 0.6, c: snow ? SNOW : SOIL, a: 0.62, tile: 0 }) }
      fx.streak({ x, y: y + 1, z, dx: d.x * 0.94, dy: 0.3, dz: d.z * 0.94, D: 90, t: 0, T: 0.3, len: 14, w: 0.12, c: a.tracer })
    }
    return
  }
  if (h === 'heat') {
    // 성형작약: 날카로운 섬광과 작고 짙은 연기
    fx.flash(x, y + 2, z, 11 * s ** 0.5); fx.light(x, y + 4, z, 4200, 0.18); spray(fx, x, y + 2, z, 14, 18, back, 1.3)
    for (let i = 0; i < 8; i += 1) fire(fx, x + J(), y + 1.8 + J(), z + J(), { vx: J(9), vy: 3 + R() * 6, vz: J(9), drag: 3, s0: 1.8 * s, s1: 4.4 * s, life: 0.3 + R() * 0.2 })
    for (let i = 0; i < 11; i += 1) smoke(fx, x, y + 2, z, { vx: J(6), vy: 3 + R() * 5, vz: J(6), s0: 1.5 * s, s1: (6 + R() * 3) * s, life: 2 + R() * 1.4, c: DARK, c1: [0.4, 0.39, 0.38], a: 0.6, tile: 0 })
    if (on !== 'ship') column(fx, x, y, z, 0.55 * s, 0.7, snow, 0.2)
    return
  }
  if (h === 'he' || h === 'howitzer' || h === 'frag-he') {
    // 곡사포탄은 불꽃보다 검은 연기와 흙이 먼저 보인다
    const g = h === 'howitzer' ? 1.15 * s : h === 'he' ? 0.7 * s : 1.2 * s
    fx.flash(x, y + 1, z, 9 * g); fx.light(x, y + 4, z, 4200 * g, 0.2)
    for (let i = 0; i < 6; i += 1) fire(fx, x + J(g), y + 1 + R() * g, z + J(g), { vx: J(8) * g, vy: 4 + R() * 7, vz: J(8) * g, drag: 3, s0: 2 * g, s1: 5 * g, life: 0.2 + R() * 0.14 })
    for (let i = 0; i < 12; i += 1) smoke(fx, x, y + 1, z, { vx: J(9) * g, vy: 4 + R() * 9, vz: J(9) * g, drag: 1.5, s0: 2.4 * g, s1: (9 + R() * 6) * g, life: 2.8 + R() * 2.4, c: DARK, c1: [0.42, 0.4, 0.37], a: 0.66, tile: 0 })
    if (on !== 'ship') column(fx, x, y, z, g, h === 'howitzer' ? 1.15 : 0.85, snow)
    spray(fx, x, y + 1, z, 10, 34 * g, UP, 2.2, [6, 3, 1.1], 0.3); fx.shock(x, y, z, g)
    return
  }
  if (h === 'bomb' || h === 'unitary' || h === 'warhead' || h === 'asm') {
    // 큰 탄두: 압력파가 수증기 막으로 보이고, 불덩이가 식으며 버섯 모양 먼지로 오른다
    const g = { bomb: 1.9, unitary: 1.8, warhead: 2.7, asm: 1.7 }[h] * s
    fx.shock(x, y, z, g * 1.5); fx.explode(x, y, z, g, { snow, air: on === 'ship' })
    if (on !== 'ship') {
      column(fx, x, y, z, g * 0.95, h === 'warhead' ? 1.5 : 1.2, snow, 0.5)
      for (let i = 0; i < 16; i += 1) { const t = i / 16 * 6.28; fx.add(x + Math.cos(t) * g * 2, y + 11 * g + R() * 4, z + Math.sin(t) * g * 2, { vx: Math.cos(t) * 3.4 * g, vy: 5 + R() * 3, vz: Math.sin(t) * 3.4 * g, drag: 0.45, s0: 4 * g, s1: (11 + R() * 5) * g, life: 6 + R() * 4, delay: 0.5 + R() * 0.7, c: [0.2, 0.17, 0.14], c1: snow ? SNOW : [0.5, 0.45, 0.38], a: 0.42, tile: 0 }) }
    } else fx.sparks(x, y, z, 10 * g, 26)
    return
  }
  if (h === 'frag' || h === 'kinetic') { collide(fx, a, x, y, z, 1, d, !on) }
}

/** 공중에서 터질 때. 직격형은 강한 섬광과 앞으로 쏟아지는 불티, 파편형은 검은 연기 덩이 */
export function collide(fx, a, x, y, z, big = 1, d = UP, miss = false) {
  if (a.hit === 'kinetic' && !miss) {
    fx.flash(x, y, z, 24 * big); fx.flash(x, y, z, 12 * big); fx.light(x, y, z, 12000 * big, 0.3)
    spray(fx, x, y, z, 26, 70 * big, d, 0.9, [12, 10, 7], 0.7); fx.sparks(x, y, z, 24 * big, 30)
    for (let i = 0; i < 9; i += 1) smoke(fx, x, y, z, { vx: J(9) + d.x * 14, vy: J(9), vz: J(9) + d.z * 14, drag: 0.9, s0: 2 * big, s1: 9 * big, life: 3 + R() * 2, c: WHITE, a: 0.4 })
    return
  }
  const g = (miss ? 0.6 : 1) * big * Math.max(0.6, a.size)
  fx.flash(x, y, z, 12 * g); fx.light(x, y, z, 4200 * g, 0.2)
  for (let i = 0; i < 6; i += 1) fire(fx, x + J(g), y + J(g), z + J(g), { vx: J(12), vy: J(12), vz: J(12), drag: 3, s0: 2 * g, s1: 5 * g, life: 0.26 })
  for (let i = 0; i < 14; i += 1) smoke(fx, x, y, z, { vx: J(13) * g, vy: J(13) * g, vz: J(13) * g, drag: 2, s0: 2.4 * g, s1: (8 + R() * 5) * g, life: 3.4 + R() * 2.6, c: [0.13, 0.125, 0.12], c1: [0.42, 0.42, 0.43], a: 0.6, tile: 0 })
  spray(fx, x, y, z, 16, 40 * g, { x: 0, y: 0, z: 0 }, 1, [8, 5, 2.2], 0.35)
}

/** 어뢰·물속 폭발: 하얀 물 돔이 부풀고, 물기둥이 솟고, 아래로 물안개가 퍼진다 */
export function underwater(fx, x, z, k = 1) {
  const c = [0.93, 0.96, 0.98]
  for (let i = 0; i < 26; i += 1) { const t = R() * 6.28, r = Math.sqrt(R()) * 11 * k; fx.add(x + Math.cos(t) * r, 1, z + Math.sin(t) * r, { vx: Math.cos(t) * 3, vy: (11 + R() * 7) * (1 - r / 16 / k), vz: Math.sin(t) * 3, g: -9, drag: 0.5, s0: 7 * k, s1: 13 * k, life: 1.4 + R() * 0.5, c, a: 0.8, tile: 1 }) }
  for (let i = 0; i < 64; i += 1) { const v = (14 + R() * 46) * k ** 0.5, w = 1 - v / 70 / k ** 0.5; fx.add(x + J(5 * k), 1, z + J(5 * k), { vx: J(5) * w, vy: v, vz: J(5) * w, g: -17, drag: 0.3, delay: 0.25 + R() * 0.4, s0: 5 * k, s1: (11 + R() * 6) * k, life: 3 + R() * 1.4, c: i % 5 ? c : [0.5, 0.54, 0.55], a: 0.85, tile: i % 3 ? 1 : 0 }) }
  for (let i = 0; i < 30; i += 1) { const t = i / 30 * 6.28, v = (12 + R() * 9) * k; fx.add(x, 3, z, { vx: Math.cos(t) * v, vy: 0.8 + R() * 1.4, vz: Math.sin(t) * v, drag: 1, delay: 1.9 + R() * 0.7, s0: 7 * k, s1: 19 * k, life: 4 + R() * 2.4, c, a: 0.5, tile: 1 }) }
}
