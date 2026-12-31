import { equipment, fanParts, fanReadings, frameLevel, trimLevel } from './missions.js'

const offsets = [[-1, 0], [0, 1], [1, 0], [0, -1]]
const piecePorts = { corner: [0, 1], valve: [1, 3], straight: [1, 3] }

export function ports({ kind, turn }) {
  return piecePorts[kind].map((direction) => (direction + turn) % 4)
}

export function traceConduit(level, board) {
  const wet = [level.start]
  let current = level.start
  let direction = 1
  while (true) {
    const [rowDelta, columnDelta] = offsets[direction]
    const row = Math.floor(current / level.width) + rowDelta
    const column = current % level.width + columnDelta
    if (row < 0 || column < 0 || row >= level.height || column >= level.width) {
      return { reached: false, wet, fault: current, cause: 'edge' }
    }
    const next = row * level.width + column
    const entry = (direction + 2) % 4
    if (next === level.goal && entry === 3) {
      return { reached: true, wet: [...wet, next], fault: null }
    }
    if (level.obstacles.includes(next)) return { reached: false, wet, fault: next, cause: 'blocked' }
    if (wet.includes(next)) return { reached: false, wet, fault: next, cause: 'loop' }
    const sockets = board[next] ? ports(board[next]) : []
    if (!sockets.length) return { reached: false, wet, fault: next, cause: 'empty' }
    if (!sockets.includes(entry)) return { reached: false, wet, fault: next, cause: 'facing' }
    wet.push(next)
    current = next
    direction = sockets.find((side) => side !== entry)
  }
}

export function reviewPipes(level, board, hatch) {
  const trace = traceConduit(level, board)
  const valve = trace.wet.find((cell) => board[cell]?.kind === 'valve')
  const side = valve === 2 ? 'upper' : valve === 12 ? 'lower' : null
  return { ...trace, side, accessible: trace.reached && side !== null && hatch === side }
}

export function reviewFan(slot, part) {
  const [noise, vibration] = fanReadings[slot][part]
  return { noise, vibration, passed: noise <= 2 && vibration <= 2 }
}

// 선체: 늑골 배치 검토. 격벽(0, slots+1) 사이 간격, 해치 양옆 보강을 본다.
export function reviewFrames(frames, hatchSide, level = frameLevel) {
  const hatch = level.hatches[hatchSide]
  const sorted = [...new Set(frames)].filter((slot) => slot >= 1 && slot <= level.slots).sort((a, b) => a - b)
  if (!hatch) return { passed: false, cause: 'hatch', fault: null, gaps: [] }
  if (sorted.includes(hatch)) return { passed: false, cause: 'on-hatch', fault: hatch, gaps: [] }
  const points = [0, ...sorted, level.slots + 1]
  const gaps = points.slice(1).map((point, index) => ({ from: points[index], to: point, size: point - points[index] }))
  const wide = gaps.find((gap) => gap.size > level.maxGap)
  const missing = [hatch - 1, hatch + 1].find((slot) => !sorted.includes(slot))
  if (sorted.length > level.stock) return { passed: false, cause: 'stock', fault: null, gaps }
  if (missing !== undefined) return { passed: false, cause: 'reinforce', fault: missing, gaps }
  if (wide) return { passed: false, cause: 'gap', fault: (wide.from + wide.to) / 2, gaps, wide }
  return { passed: true, cause: null, fault: null, gaps }
}

// 종합설계: 트림 모멘트와 무게중심(축전지 층) 검토
export function reviewTrim(placement, level = trimLevel) {
  let moment = level.baseMoment
  for (const [id, spot] of Object.entries(placement)) {
    if (spot) moment += level.items[id].weight * spot.x
  }
  const placed = Object.values(placement).every(Boolean)
  const low = placement.battery?.layer === 'lower'
  return { moment, placed, low, passed: placed && moment === 0 && low }
}

export function designSummary(run) {
  if (!run.design) return ''
  if (run.theme === 'hull') return `${run.design.side === 'upper' ? '앞쪽' : '뒤쪽'} 해치 · 늑골 ${run.design.frames.length}개 · 최대 간격 ${run.design.maxGap}칸`
  if (run.theme === 'general') return `축전지 ${columnName(run.design.battery.x)} 아래층 · 보정 탱크 ${columnName(run.design.tank.x)} · 트림 0`
  if (run.theme === 'pipe') return run.design.side === 'upper' ? '위쪽 해수 관 · 위쪽 점검구' : '아래쪽 해수 관 · 아래쪽 점검구'
  if (run.theme === 'noise') return `${run.design.slot} 자리 · ${fanParts[run.design.part]} · 예상 ${run.design.noise}/${run.design.vibration}칸`
  const item = equipment[run.device]
  return `${item.name} · ${terminalLabel[item.terminal]} 단자 · ${item.expected}`
}

export function columnName(x) {
  return { '-2': '선미 끝', '-1': '선미 쪽', 0: '가운데', 1: '선수 쪽', 2: '선수 끝' }[x]
}

export const terminalLabel = { left: '가', right: '나' }

export function assemblyFor(run) {
  if (run.theme === 'hull') return {
    side: run.design.side,
    sides: { upper: '앞쪽 해치', lower: '뒤쪽 해치' },
    base: '하부 링 블록',
    module: '보강 늑골 블록',
    cap: '해치 상부 블록',
  }
  if (run.theme === 'general') return {
    side: run.design.side,
    sides: { upper: '축전지 선미 끝', lower: '축전지 선미 쪽' },
    base: '하부 탱크 블록',
    module: '축전지 블록',
    cap: '상부 갑판 블록',
  }
  if (run.theme === 'pipe') return {
    side: run.design.side,
    sides: { upper: '위쪽', lower: '아래쪽' },
    base: '하부 받침',
    module: '해수 밸브 블록',
    cap: '점검구 상부 블록',
  }
  if (run.theme === 'noise') return {
    side: run.design.slot === 'A' ? 'upper' : 'lower',
    sides: { upper: 'A 쪽', lower: 'B 쪽' },
    base: run.design.part === 'mount' ? '침실 하부와 탄성 받침' : '침실 하부 블록',
    module: run.design.part === 'cover' ? 'A 팬과 덮개' : 'B 팬 블록',
    cap: '침실 상부 블록',
  }
  return {
    side: equipment[run.device].terminal === 'left' ? 'upper' : 'lower',
    sides: { upper: '가 단자 쪽', lower: '나 단자 쪽' },
    base: '하부 케이블 트레이',
    module: `${equipment[run.device].name} 블록`,
    cap: '단자 표시 상부 블록',
  }
}

export function trialFor(run) {
  const anomaly = run.voyage % 2 === 1
  if (run.theme === 'hull') return {
    rooms: ['선체 계측반', '해치 주변'],
    probes: ['시험 심도까지 잠항', '해치 주변 변형 계측'],
    labels: ['선체 변형 판독', '해치 주변 판독'],
    facts: ['선체 변형 범위 안', anomaly ? '해치 주변 변형 범위 초과' : '해치 주변 변형 범위 안'],
    options: [['선체 변형 범위 안', '선체 변형 범위 초과'], ['해치 주변 변형 범위 안', '해치 주변 변형 범위 초과']],
    readings: [2, anomaly ? 4 : 2],
    channels: ['선체', '해치'],
    anomaly,
    response: anomaly ? '선체는 괜찮은데 해치 주변만 많이 변형됐구나. 네가 놓은 보강 늑골 위치와 용접 기록을 대조해 볼게.' : '시험 심도에서 선체와 해치 주변이 모두 기준 안이구나. 늑골 배치와 계측 기록을 함께 남기자.',
  }
  if (run.theme === 'general') return {
    rooms: ['조종실', '보정 탱크 앞'],
    probes: ['정지 잠항 유지', '심도계 지켜보기'],
    labels: ['트림 판독', '심도 유지 판독'],
    facts: ['트림 0° 부근', anomaly ? '심도가 조금씩 내려감' : '심도 유지됨'],
    options: [['트림 0° 부근', '선수가 숙여짐'], ['심도 유지됨', '심도가 조금씩 내려감']],
    readings: [1, anomaly ? 4 : 1],
    channels: ['트림', '심도 변화'],
    anomaly,
    response: anomaly ? '수평은 맞았는데 점점 가라앉는구나. 보급품을 더 실어 전체가 무거워졌을 수 있어. 보정 탱크 기록과 적재표를 대조할게.' : '트림도 심도도 그대로구나. 네 무게 계산이 물속에서도 맞았어.',
  }
  if (run.theme === 'pipe') return {
    rooms: ['기관실 열교환기', '선체 밸브 앞'],
    probes: ['해수 펌프 가동', '손잡이까지 닿는지 확인'],
    labels: ['냉각 관찰', '밸브 접근 관찰'],
    facts: ['열교환기에 해수 흐름', anomaly ? '밸브 손잡이에 닿지 않음' : '밸브 손잡이에 닿음'],
    options: [['열교환기에 해수 흐름', '열교환기에 해수 없음'], ['밸브 손잡이에 닿음', '밸브 손잡이에 닿지 않음']],
    anomaly,
    response: anomaly ? '해수는 흐르는데 밸브에 손이 닿지 않는구나. 네가 정한 점검구 방향과 조립 기록을 현장과 대조해 볼게.' : '냉각과 접근을 모두 확인했구나. 설계한 해수 관과 점검구가 현장에서도 확인됐어.',
  }
  if (run.theme === 'noise') return {
    rooms: ['침실 환기팬', '침상 옆'],
    probes: ['환기팬 가동', '침상 옆 두 지표 측정'],
    labels: ['소음 판독', '진동 판독'],
    facts: ['소음 범위 안', anomaly ? '진동 범위 초과' : '진동 범위 안'],
    options: [['소음 범위 안', '소음 범위 초과'], ['진동 범위 안', '진동 범위 초과']],
    readings: [run.design.noise, anomaly ? 4 : run.design.vibration],
    channels: ['소음', '진동'],
    anomaly,
    response: anomaly ? '팬을 켰을 때 침상에서 진동만 높았구나. 예상값과 비교하고 받침과 위치 기록을 확인할게.' : '같은 조건에서 두 지표가 모두 기준 안이구나. 네 예상값과 가동 중 기록을 함께 남기자.',
  }
  const item = equipment[run.device]
  return {
    rooms: item.rooms,
    probes: [item.operate, item.inspect],
    labels: ['입력 관찰', '표시 관찰'],
    facts: [item.command, anomaly ? item.anomaly : item.expected],
    options: [item.commandOptions, [item.expected, item.anomaly]],
    anomaly,
    response: anomaly ? '입력과 표시가 기대한 짝과 엇갈렸구나. 결선표와 조립 때 남긴 단자 표시부터 대조해 볼게.' : '입력에 맞는 표시를 확인했구나. 결선표, 단자 표시, 이번 관찰을 한 장에 기록하자.',
  }
}

export function reportMatches(scenario, report) {
  return reportIssues(scenario, report).length === 0
}

export function reportIssues(scenario, report) {
  const issues = scenario.facts.flatMap((fact, index) => report.clues[index] === fact ? [] : [`clue-${index}`])
  if (report.judgment !== (scenario.anomaly ? 'abnormal' : 'normal')) issues.unshift('judgment')
  return issues
}

export function stageScore(revisions) {
  return Math.max(15, 25 - revisions * 2)
}
