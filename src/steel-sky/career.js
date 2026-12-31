// 계급, 훈장, 승부를 가른 이유. 모두 이 게임 안에서만 쓰는 기록이다
import { CLASSES } from './data.js'

const NAMES = ['소위', '중위', '대위', '소령', '중령', '대령', '준장', '소장', '중장', '대장']
const need = (i) => 120 * i * (i + 1) / 2 // 다음 계급까지 필요한 점수가 조금씩 는다
export function rankOf(xp = 0) {
  let i = 0
  while (i < NAMES.length - 1 && xp >= need(i + 1)) i += 1
  const a = need(i), b = need(i + 1)
  return { i, name: NAMES[i], next: NAMES[i + 1] ?? null, k: NAMES[i + 1] ? (xp - a) / (b - a) : 1, left: Math.max(0, b - xp) }
}

export const MEDALS = {
  first: { name: '첫 승리', how: '작전 하나를 이겨요', ok: (r) => r.win },
  swift: { name: '전광석화', how: '제한 시간의 절반 안에 이겨요', ok: (r) => r.win && r.time < r.limit * 0.5 },
  thrift: { name: '부하 사랑', how: '잃은 부대보다 세 배 넘게 부수고 이겨요', ok: (r) => r.win && r.kills >= 10 && r.kills >= r.lost * 3 },
  shield: { name: '하늘 방패', how: '한 작전에서 미사일 8발을 막아요', ok: (r) => r.stopped >= 8 },
  sapper: { name: '심장부 타격', how: '적 시설 두 곳을 무너뜨려요', ok: (r) => r.razed >= 2 },
  joint: { name: '합동작전', how: '병종 여섯 가지를 불러 이겨요', ok: (r) => r.win && r.classes >= 6 },
  total: { name: '총력전 승리', how: '총력전을 이겨요', ok: (r) => r.win && r.kind === 'war' },
  mass: { name: '총동원령', how: '총동원 규모로 이겨요', ok: (r) => r.win && r.scale === 'all' },
}

const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]
const has = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? a : b) }
/** 이번 전투에서 승부를 가른 일 한두 가지를 실제 기록에서 고른다 */
export function decisive(r) {
  const out = [], b = top(r.by), t = top(r.to), nm = (c) => CLASSES[c]?.name ?? '부대'
  if (r.win) {
    if (b && b[1] >= 2) out.push(`${has(nm(b[0]), '이', '가')} 적 ${b[1]}개 부대를 부숴 앞장섰어요.`)
    if (r.razed) out.push(`적 시설 ${r.razed}곳을 무너뜨려 증원을 늦췄어요.`)
    if (r.stopped >= 3) out.push(`날아온 미사일 ${r.stopped}발을 막아 냈어요.`)
    if (r.held >= 3 && out.length < 2) out.push(`거점 ${r.held}곳을 끝까지 쥐고 있었어요.`)
  } else {
    if (t && t[1] >= 2) out.push(`적 ${nm(t[0])}에 가장 많이 당했어요(${t[1]}개 부대). ${COUNTER[t[0]] ?? '무인기로 먼저 찾고 멀리서 두드려 보세요.'}`)
    if (r.held <= 1 && r.kind !== 'defend') out.push('거점을 거의 쥐지 못했어요. 장갑차와 보병을 빈 거점에 먼저 보내세요.')
  }
  return out.slice(0, 2)
}
const COUNTER = {
  tank: '공격헬기와 대전차미사일로 옆을 노려 보세요.', ifv: '전차를 앞세우면 쉽게 밀어낼 수 있어요.', inf: '자주포와 다연장로켓으로 두드려 보세요.', spg: '무인기로 찾아 전투기나 로켓으로 없애세요.', mlrs: '무인기로 찾아 공격기로 없애세요.', radar: '대레이더미사일을 단 비행기나 포병으로 없애세요.', engr: '전차 뒤에 숨어 있으니 포병이나 공격기로 노려 보세요.',
  recon: '전투기로 먼저 떨어뜨리세요.', support: '전투기로 먼저 떨어뜨리세요.', cv: '잠수함과 대함미사일을 모아 한꺼번에 공격하세요.', sam: '비행기를 보내기 전에 포병으로 방공부터 없애세요.', fighter: '방공 부대를 두 대씩 함께 보내세요.', strike: '방공과 전투기로 하늘을 먼저 지키세요.', heli: '방공 부대와 장갑차를 앞줄 가까이 두세요.', dd: '잠수함과 대함미사일로 적 함대부터 줄이세요.', sub: '구축함을 앞세워 잠수함을 먼저 찾으세요.', tbm: '천궁이나 패트리엇을 기지 곁에 두세요.', uav: '방공 부대로 무인기를 떨어뜨리세요.',
}

/** 전투 결과를 기록에 더하고, 새로 얻은 것을 알려 준다 */
export function award(save, r) {
  const before = rankOf(save.xp), gain = Math.round((r.win ? 60 + r.stars * 25 : 20) + Math.min(80, r.kills * 1.5))
  save.xp = (save.xp ?? 0) + gain; save.medals ??= []
  const got = Object.keys(MEDALS).filter((k) => !save.medals.includes(k) && MEDALS[k].ok(r)); save.medals.push(...got)
  const now = rankOf(save.xp)
  return { gain, got, now, up: now.i > before.i }
}
