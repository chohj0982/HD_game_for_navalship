// 작전 시뮬레이터(턴제). 내가 장착한 모듈이 정숙·청음·축전지·기동 능력치가 되어 훈련 작전 결과를 바꾼다.
// 가상 훈련 해역이며 실제 전술·제원을 재현하지 않는다(게임 가정).

export const cols = 10
export const rows = 7
const moveCost = [1, 4, 8, 13]

const key = (c, r) => `${c},${r}`
export const distance = (a, b) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r))

import { seaOpsMissions } from './sea-ops.js'

// 실제 해역 수심 규칙(게임 가정): 40m 미만은 깊게 잠항 불가, 200m 이상에서 깊게 잠항하면 변온층 아래로 숨어 소음 -1.
export const SHOAL_DEPTH = 40
export const DEEP_DEPTH = 200
export const seabedAt = (mission, c, r) => mission.seabed?.[key(c, r)] ?? null
export const isShoal = (mission, c, r) => { const d = seabedAt(mission, c, r); return d != null && d < SHOAL_DEPTH }
export const isDeepWater = (mission, c, r) => { const d = seabedAt(mission, c, r); return d != null && d >= DEEP_DEPTH }

export const missions = [
  {
    id: 'patrol', title: '해역 정찰 훈련', rank: '입문', turns: 22,
    brief: '정찰점 세 곳을 잠망경으로 관측하고 출발 지점으로 돌아와요. 대항 함정 두 척이 순찰해요.',
    start: { c: 0, r: 5 },
    land: ['3,0', '4,0', '3,1', '6,4', '7,4', '6,5', '1,2', '9,6'],
    objectives: [{ c: 4, r: 3, label: 'A' }, { c: 8, r: 1, label: 'B' }, { c: 8, r: 5, label: 'C' }],
    target: { route: [{ c: 9, r: 3 }, { c: 9, r: 2 }, { c: 9, r: 3 }, { c: 9, r: 4 }] },
    enemies: [
      { id: 'e1', name: '대항 함정 1', sensor: 1, route: [{ c: 5, r: 1 }, { c: 6, r: 2 }, { c: 6, r: 3 }, { c: 5, r: 3 }, { c: 4, r: 2 }] },
      { id: 'e2', name: '대항 함정 2', sensor: 1, route: [{ c: 7, r: 6 }, { c: 8, r: 6 }, { c: 9, r: 5 }, { c: 8, r: 4 }, { c: 7, r: 3 }, { c: 6, r: 3 }, { c: 5, r: 5 }, { c: 6, r: 6 }] },
    ],
  },
  {
    id: 'strait', title: '해협 침투 훈련', rank: '도전', turns: 20,
    brief: '섬 사이 좁은 해협을 지나 정찰점 세 곳을 관측하고 돌아와요. 대항 함정이 세 척이에요.',
    start: { c: 0, r: 3 },
    land: ['2,0', '2,1', '3,1', '2,5', '2,6', '3,6', '5,2', '5,3', '6,3', '5,4', '8,0', '9,0'],
    objectives: [{ c: 4, r: 0, label: 'A' }, { c: 7, r: 2, label: 'B' }, { c: 6, r: 6, label: 'C' }],
    target: { route: [{ c: 9, r: 4 }, { c: 9, r: 5 }, { c: 8, r: 5 }, { c: 8, r: 4 }] },
    enemies: [
      { id: 'e1', name: '대항 함정 1', sensor: 1, route: [{ c: 3, r: 3 }, { c: 4, r: 2 }, { c: 4, r: 3 }, { c: 4, r: 4 }, { c: 3, r: 4 }] },
      { id: 'e2', name: '대항 함정 2', sensor: 1, route: [{ c: 6, r: 0 }, { c: 7, r: 1 }, { c: 8, r: 2 }, { c: 7, r: 3 }, { c: 6, r: 1 }] },
      { id: 'e3', name: '대항 함정 3', sensor: 2, route: [{ c: 7, r: 5 }, { c: 8, r: 6 }, { c: 9, r: 6 }, { c: 8, r: 4 }] },
    ],
  },
]

// 한반도 실제 해역 작전 5개(황해·남해·동해·동중국해·태평양)
missions.push(...seaOpsMissions)

export function findMission(id) {
  return missions.find((mission) => mission.id === id) ?? missions[0]
}

export function newOps(mission, stats) {
  return {
    mission, stats, turn: 1, pos: { ...mission.start }, depth: 'deep', battery: stats.battery,
    alerts: 0, observed: [], attacked: false, done: false, result: null,
    enemies: mission.enemies.map((enemy) => ({ ...enemy, pos: { ...enemy.route[0] }, leg: 0, hunt: 0, lastKnown: null, seen: false, ghost: null })),
    target: { pos: { ...mission.target.route[0] }, leg: 0 },
    log: [{ turn: 0, text: `${mission.title} 시작. 깊은 심도에서 출발해요.` }],
    lastDetect: [], listening: false,
  }
}

export function isLand(mission, c, r) {
  return c < 0 || r < 0 || c >= cols || r >= rows || mission.land.includes(key(c, r))
}

/** 기동 범위 안에서 육지를 피해 갈 수 있는 칸과 거리(칸 수). */
export function reachable(ops) {
  const limit = ops.battery <= 0 ? 0 : ops.stats.move
  const seen = new Map([[key(ops.pos.c, ops.pos.r), 0]])
  let frontier = [ops.pos]
  for (let step = 1; step <= limit; step += 1) {
    const next = []
    for (const cell of frontier) {
      for (let dc = -1; dc <= 1; dc += 1) for (let dr = -1; dr <= 1; dr += 1) {
        const c = cell.c + dc
        const r = cell.r + dr
        if (isLand(ops.mission, c, r) || seen.has(key(c, r))) continue
        if (moveCost[step] > ops.battery) continue
        seen.set(key(c, r), step)
        next.push({ c, r })
      }
    }
    frontier = next
  }
  return seen
}

/** 이번 행동의 소음(신호 세기). 이동 거리, 심도, 스노클이 키우고 정숙 능력치가 줄인다. */
export function signature(ops, action) {
  const steps = action.type === 'move' ? action.steps : 0
  const at = action.type === 'move' && action.to ? action.to : ops.pos
  const shoal = isShoal(ops.mission, at.c, at.r)
  const depth = shoal ? 'shallow' : action.depth ?? ops.depth
  let value = steps + (depth === 'shallow' ? 1 : -1) - Math.floor(ops.stats.quiet / 2)
  if (depth === 'deep' && isDeepWater(ops.mission, at.c, at.r)) value -= 1
  if (action.type === 'snorkel') value += 3
  if (action.type === 'attack') value += 1
  return value
}

export function detectRange(enemy, sig) {
  return Math.max(0, enemy.sensor + sig)
}

export function sonarRange(ops, listening = false) {
  return ops.stats.sonar + (listening ? 1 : 0) + (ops.depth === 'deep' ? 0 : -1)
}

/** 행동하기 전에 어떤 함정이 나를 탐지할지 미리 본다(적이 이번 턴에 움직이기 전 위치 기준 추정). */
export function previewDetection(ops, action, at = ops.pos) {
  const sig = signature(ops, action)
  return ops.enemies.filter((enemy) => enemy.seen && distance(enemy.pos, at) <= detectRange(enemy, sig)).map((enemy) => enemy.id)
}

function stepToward(from, to, mission, steps) {
  let pos = { ...from }
  for (let i = 0; i < steps; i += 1) {
    if (pos.c === to.c && pos.r === to.r) break
    const options = []
    for (let dc = -1; dc <= 1; dc += 1) for (let dr = -1; dr <= 1; dr += 1) {
      const c = pos.c + dc
      const r = pos.r + dr
      if ((dc || dr) && !isLand(mission, c, r)) options.push({ c, r })
    }
    options.sort((a, b) => distance(a, to) - distance(b, to) || (Math.abs(a.c - to.c) + Math.abs(a.r - to.r)) - (Math.abs(b.c - to.c) + Math.abs(b.r - to.r)))
    if (!options.length || distance(options[0], to) >= distance(pos, to)) break
    pos = options[0]
  }
  return pos
}

function moveEnemies(ops) {
  for (const enemy of ops.enemies) {
    if (enemy.hunt > 0 && enemy.lastKnown) {
      enemy.pos = stepToward(enemy.pos, enemy.lastKnown, ops.mission, 1)
      enemy.hunt -= 1
      if (enemy.hunt === 0) enemy.lastKnown = null
    } else {
      const goal = enemy.route[(enemy.leg + 1) % enemy.route.length]
      enemy.pos = stepToward(enemy.pos, goal, ops.mission, 1)
      if (enemy.pos.c === goal.c && enemy.pos.r === goal.r) enemy.leg = (enemy.leg + 1) % enemy.route.length
    }
  }
  const goal = ops.mission.target.route[(ops.target.leg + 1) % ops.mission.target.route.length]
  ops.target.pos = stepToward(ops.target.pos, goal, ops.mission, 1)
  if (ops.target.pos.c === goal.c && ops.target.pos.r === goal.r) ops.target.leg = (ops.target.leg + 1) % ops.mission.target.route.length
}

function observe(ops) {
  if (ops.depth !== 'shallow') return []
  const range = ops.stats.periscope
  const found = ops.mission.objectives.filter((objective) => !ops.observed.includes(objective.label) && distance(objective, ops.pos) <= range)
  for (const objective of found) ops.observed.push(objective.label)
  return found
}

export function canAttack(ops) {
  return !ops.attacked && distance(ops.target.pos, ops.pos) <= 2
}

/**
 * 한 턴을 진행한다. action: {type:'move', to:{c,r}} | {type:'hold'} | {type:'listen'} | {type:'snorkel'} | {type:'attack'} | {type:'depth', depth}
 * 'depth'는 턴을 쓰지 않는 즉시 전환이다.
 */
export function act(ops, action) {
  if (ops.done) return false
  if (action.type === 'depth') {
    if (action.depth === 'deep' && isShoal(ops.mission, ops.pos.c, ops.pos.r)) return false
    ops.depth = action.depth
    return true
  }
  let steps = 0
  if (action.type === 'move') {
    const reach = reachable(ops)
    steps = reach.get(key(action.to.c, action.to.r))
    if (steps === undefined || steps === 0) return false
  }
  if (action.type === 'snorkel' && ops.depth !== 'shallow') return false
  if (action.type === 'attack' && !canAttack(ops)) return false
  const sig = signature(ops, { ...action, steps })
  const notes = []
  if (action.type === 'move') {
    ops.pos = { ...action.to }
    if (ops.depth === 'deep' && isShoal(ops.mission, ops.pos.c, ops.pos.r)) {
      ops.depth = 'shallow'
      notes.push(`수심 약 ${seabedAt(ops.mission, ops.pos.c, ops.pos.r)}m · 얕아서 잠망경 심도로 부상`)
    }
    ops.battery = Math.max(0, ops.battery - moveCost[steps])
  } else if (action.type === 'snorkel') {
    ops.battery = Math.min(ops.stats.battery, ops.battery + 35)
  } else {
    ops.battery = Math.max(0, ops.battery - 1)
  }
  if (action.type === 'attack') {
    ops.attacked = true
    notes.push('모의 공격 성공 · 훈련 표적에 명중 판정')
  }
  if (action.type === 'snorkel') notes.push('스노클로 축전지 +35')
  ops.listening = action.type === 'listen'

  moveEnemies(ops)
  // 탐지 판정
  ops.lastDetect = []
  for (const enemy of ops.enemies) {
    if (distance(enemy.pos, ops.pos) <= detectRange(enemy, sig)) {
      ops.lastDetect.push(enemy.id)
      enemy.hunt = 2
      enemy.lastKnown = { ...ops.pos }
    }
  }
  if (ops.lastDetect.length) {
    ops.alerts += 1
    notes.push(`탐지됨! 경보 ${ops.alerts}/3`)
  }
  // 청음: 소나 범위 안의 함정을 표시
  const range = sonarRange(ops, ops.listening)
  for (const enemy of ops.enemies) {
    const heard = distance(enemy.pos, ops.pos) <= range
    if (heard) {
      enemy.seen = true
      enemy.ghost = null
    } else if (enemy.seen) {
      enemy.seen = false
      enemy.ghost = { ...enemy.pos }
    }
  }
  const found = observe(ops)
  for (const objective of found) notes.push(`정찰점 ${objective.label} 관측 완료`)
  if (ops.depth === 'deep' && ops.mission.objectives.some((o) => !ops.observed.includes(o.label) && distance(o, ops.pos) <= ops.stats.periscope)) {
    notes.push('정찰점 근처예요. 잠망경 심도로 올라와야 관측할 수 있어요')
  }
  ops.log.push({ turn: ops.turn, text: `${describe(action, steps)}${notes.length ? ' · ' + notes.join(' · ') : ''}` })

  const home = ops.pos.c === ops.mission.start.c && ops.pos.r === ops.mission.start.r
  if (ops.alerts >= 3) finish(ops, 'caught')
  else if (home && ops.observed.length === ops.mission.objectives.length) finish(ops, 'success')
  else if (ops.turn >= ops.mission.turns) finish(ops, 'timeout')
  else ops.turn += 1
  return true
}

function describe(action, steps) {
  if (action.type === 'move') return `${steps}칸 이동`
  if (action.type === 'listen') return '정지 청음'
  if (action.type === 'snorkel') return '스노클 충전'
  if (action.type === 'attack') return '모의 공격'
  return '대기'
}

function finish(ops, outcome) {
  ops.done = true
  const turnsLeft = ops.mission.turns - ops.turn
  const score = Math.max(0, ops.observed.length * 30 + (ops.attacked ? 25 : 0) + (outcome === 'success' ? 20 + turnsLeft * 2 + Math.round(ops.battery / 10) : 0) - ops.alerts * 10)
  const grade = outcome !== 'success' ? (score >= 60 ? 'C' : 'D') : score >= 140 ? 'S' : score >= 115 ? 'A' : score >= 90 ? 'B' : 'C'
  const reward = { S: 36, A: 26, B: 18, C: 10, D: 5 }[grade]
  ops.result = { outcome, score, grade, reward, turnsLeft }
  ops.log.push({ turn: ops.turn, text: outcome === 'success' ? '귀환 완료! 작전 성공' : outcome === 'caught' ? '경보 3회 · 훈련 종료' : '시간 초과 · 훈련 종료' })
}
