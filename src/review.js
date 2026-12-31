import { equipment, fanParts, fanReadings } from './missions.js'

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

export function designSummary(run) {
  if (!run.design) return ''
  if (run.theme === 'pipe') return run.design.side === 'upper' ? '위쪽 물길 · 위쪽 점검구' : '아래쪽 물길 · 아래쪽 점검구'
  if (run.theme === 'noise') return `${run.design.slot} 자리 · ${fanParts[run.design.part]} · 예상 ${run.design.noise}/${run.design.vibration}칸`
  const item = equipment[run.device]
  return `${item.name} · ${terminalLabel[item.terminal]} 단자 · ${item.expected}`
}

export const terminalLabel = { left: '가', right: '나' }

export function assemblyFor(run) {
  if (run.theme === 'pipe') return {
    side: run.design.side,
    sides: { upper: '위쪽', lower: '아래쪽' },
    base: '하부 받침',
    module: '밸브 설비 블록',
    cap: '점검구 상부 블록',
  }
  if (run.theme === 'noise') return {
    side: run.design.slot === 'A' ? 'upper' : 'lower',
    sides: { upper: 'A 쪽', lower: 'B 쪽' },
    base: run.design.part === 'mount' ? '하부와 탄성 받침' : '하부 받침',
    module: run.design.part === 'cover' ? 'A 팬과 덮개' : 'B 팬 블록',
    cap: '환기실 상부 블록',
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
  if (run.theme === 'pipe') return {
    rooms: ['세면실', '점검구 앞'],
    probes: ['수도 열기', '손잡이까지 닿는지 확인'],
    labels: ['급수 관찰', '밸브 접근 관찰'],
    facts: ['수도에서 물이 나옴', anomaly ? '밸브 손잡이에 닿지 않음' : '밸브 손잡이에 닿음'],
    options: [['수도에서 물이 나옴', '수도에서 물이 나오지 않음'], ['밸브 손잡이에 닿음', '밸브 손잡이에 닿지 않음']],
    anomaly,
    response: anomaly ? '물은 나오지만 손잡이에 닿지 않았구나. 네가 정한 점검구 방향과 조립 기록을 현장과 대조해 볼게.' : '급수와 접근을 모두 확인했구나. 설계에서 확보한 물길과 조립한 점검구가 현장에서도 확인됐어.',
  }
  if (run.theme === 'noise') return {
    rooms: ['팬실', '침상 옆'],
    probes: ['시운전 팬 가동', '침상 옆 두 지표 측정'],
    labels: ['소음 판독', '진동 판독'],
    facts: ['소음 범위 안', anomaly ? '진동 범위 초과' : '진동 범위 안'],
    options: [['소음 범위 안', '소음 범위 초과'], ['진동 범위 안', '진동 범위 초과']],
    readings: [run.design.noise, anomaly ? 4 : run.design.vibration],
    anomaly,
    response: anomaly ? '팬을 켰을 때 침상에서 진동만 높았구나. 예상값과 비교하고 설치팀과 받침 및 위치 기록을 확인할게.' : '같은 조건에서 두 지표가 모두 기준 안이구나. 네 예상값과 가동 중 기록을 함께 남기자.',
  }
  const item = equipment[run.device]
  return {
    rooms: item.rooms,
    probes: [item.operate, item.inspect],
    labels: ['입력 관찰', '장비 반응 관찰'],
    facts: [item.command, anomaly ? item.anomaly : item.expected],
    options: [item.commandOptions, [item.expected, item.anomaly]],
    anomaly,
    response: anomaly ? '누른 입력과 장비 반응이 기대한 짝과 엇갈렸구나. 결선표와 조립 때 남긴 단자 표시부터 대조해 볼게.' : '입력에 맞는 장비 반응을 확인했구나. 결선표, 단자 표시, 이번 관찰을 한 장에 기록하자.',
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
