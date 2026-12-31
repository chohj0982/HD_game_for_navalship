// 세계 지도의 싸움 하나를 3D 작전으로 바꾼다. 지형은 그 지역 대표 도시 둘레(해안은 항구 둘레)의 실제 고도를 줄여 쓴다.
import { ARMIES, UNITS, armyDeck } from '../data.js'
import { REGIONS, NATIONS_ALL, LEVEL } from './war.js'
import url from './relief.webp'

const M = 32, SPAN = 2800
let atlas = null
/** 지역별 32×32 고도를 모은 그림. 처음 싸울 때 한 번만 푼다 */
export async function loadAtlas() {
  if (atlas) return atlas
  const im = new Image(); im.src = url; await im.decode()
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height)
  for (let i = 0; i < a.length; i += 1) a[i] = d[i * 4]
  c.width = c.height = 0; atlas = a; return a
}
const cell = (a, slot, i, j) => a[((slot >> 5) * M + j) * 32 * M + (slot & 31) * M + i]

/** win: [칸, 최저, 최고]. mode: null 내륙 · 'west' · 'south' (바다가 있는 쪽) */
export function relief(a, win, mode = null) {
  const [slot, lo, hi] = win, range = hi - lo, top = Math.min(125, 8 + range * 0.1), h = new Float32Array(M * M)
  // 해안 그림은 바다가 서쪽이다. 남쪽 바다 전장에서는 돌려서 읽는다
  const at = mode === 'south' ? (i, j) => cell(a, slot, M - 1 - j, i) : (i, j) => cell(a, slot, i, j)
  for (let j = 0; j < M; j += 1) for (let i = 0; i < M; i += 1) h[j * M + i] = (at(i, j) / 255) ** 2 * top
  const out = { n: M, h, rough: Math.min(1.2, Math.max(0.1, range / 1100)), lo, hi }
  if (mode) {
    let c = Float32Array.from({ length: M }, (_, j) => {
      let k = 0
      while (k < M - 6) { let land = 0; for (let q = 0; q < 6; q += 1) if (cell(a, slot, k + q, j) > 0) land += 1; if (land >= 5) break; k += 1 }
      return Math.max(-150, Math.min(150, (k / (M - 1) - 0.5) * SPAN + 330))
    })
    for (let t = 0; t < 2; t += 1) c = c.map((v, j) => (c[Math.max(0, j - 1)] + v * 2 + c[Math.min(M - 1, j + 1)]) / 4)
    out.coast = c
  }
  return out
}

/** 나라별 장비. 게임에 자료가 없는 나라는 공용 장비를 쓴다(실제 보유 장비가 아님) */
const POOL = ['infus', 'm1', 'leo2', 'bradley', 'k9', 'm270', 'patriot', 'f16', 'ah64', 'uh60', 'mq9', 'burke', 'wasp', 't212'].filter((id) => UNITS[id])
export const known = (code) => !!ARMIES[code]
export const deckOf = (code) => (known(code) ? armyDeck(code).ids : POOL)

const sky = (r, week) => (Math.abs(r.lat) > 56 || r.win[1] > 2600 || (r.lat > 42 && week % 52 < 12) ? 'winter' : (r.id + week) % 3 === 0 ? 'fire' : 'field')

/** war.plan() 결과 → 전투 요청. 돌아온 결과는 outcome()으로 war.fight()에 넣는다 */
export async function request(war, p) {
  const a = await loadAtlas(), r = REGIONS[p.to], att = p.i === war.me, foe = att ? p.own : p.i
  const sea = att && p.sea && r.coast ? 'west' : att && r.cap && r.coast && war.nat[war.me] && war.regs(war.me).some((q) => q.army.nav) ? 'south' : null
  const kind = !att ? 'defend' : sea === 'west' ? 'landing' : sea ? 'war' : 'conquest'
  const adv = att ? p.ratio : 1 / p.ratio, size = Math.min(1, (p.A + p.D) / (260 * war.k)), lv = LEVEL[war.level].k
  const zones = kind === 'landing' ? 4 : kind === 'war' || size > 0.45 ? 5 : 3, clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
  const edge = clamp(adv, 0.45, 2.4), start = Math.round((kind === 'war' ? 120 : kind === 'landing' ? 90 : 60 + size * 30) * clamp(edge ** 0.4, 0.75, 1.4))
  const mul = clamp((kind === 'landing' ? 0.8 : kind === 'defend' ? 1.2 : 0.85) * edge ** -0.6 * (0.6 + lv * 0.4), 0.4, 1.7)
  const op = {
    name: `${r.name} ${att ? (r.cap ? '수도 공략' : kind === 'landing' ? '상륙' : '공격') : '방어'}`, kind, sky: sky(r, war.week), seed: 100 + r.id, zones, sea, nations: true, difficulty: Math.round(clamp(4 - edge * 1.4 + lv, 1, 4)),
    time: kind === 'war' ? 780 : kind === 'landing' ? 720 : kind === 'defend' ? 330 : zones === 5 ? 540 : 360, goal: kind === 'war' ? 640 : zones === 5 ? 380 : 200, start, income: kind === 'war' ? 2.2 : 1.2 + size * 0.5, foe: mul,
    text: `${r.city} 일대의 실제 산과 ${sea ? '해안선을' : '골짜기를'} 줄여 옮긴 전장이에요. ${att ? { landing: '뭍의 거점을 모두 차지하면 지역이 넘어와요.', war: '거점 점수로 앞서거나 적 사령부를 무너뜨리면 수도가 넘어와요.', conquest: '거점 점수에서 앞서면 지역이 넘어와요.' }[kind] : '사령부를 끝까지 지키면 지역을 지켜요.'}`,
    tip: adv >= 1.2 ? '세계 지도에서 병력이 앞서요. 넉넉한 보급으로 밀어붙이세요.' : adv >= 0.85 ? '병력이 비슷해요. 거점을 먼저 잡는 쪽이 유리해요.' : '병력이 모자라요. 길목을 막고 포병과 항공으로 깎아 내세요.',
    relief: relief(a, sea ? r.coast : r.win, sea),
  }
  const me = NATIONS_ALL[war.me].code, him = NATIONS_ALL[foe].code, none = { camp: 0, plant: 0, depot: 0, base: 0 }
  const from = REGIONS[p.list[0].from], base = war.reg[p.list[0].from].bld, here = war.reg[p.to].bld
  return {
    nations: [me, him], names: [NATIONS_ALL[war.me].name, NATIONS_ALL[foe].name], op, deck: deckOf(me), foeDeck: deckOf(him), scale: war.scale, easy: war.level === 'easy',
    supply: [start, Math.round(start * mul)], bld: att ? [{ ...none, ...base }, { ...here }] : [{ ...here }, { ...none, ...base }],
    place: { name: r.name, city: r.city, lat: r.lat, lon: r.lon, from: from.name }, attack: att,
  }
}
/** 3D 전투 결과 → war.fight()에 넣을 값. win은 공격 쪽이 이겼는지로 바꾼다 */
export const outcome = (req, res) => (res ? { win: req.attack ? !!res.win : !res.win, stars: res.stars ?? 1, by: req.attack ? 'att' : 'def' } : null)
