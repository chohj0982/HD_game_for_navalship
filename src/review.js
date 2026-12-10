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
    blueprint: '밸브와 점검구를 같은 쪽으로 맞추세요.',
    base: '하부 받침',
    module: '밸브 설비 블록',
    cap: '점검구 상부 블록',
    obstruction: '덮개가 먼저 닫혀 밸브 설비를 넣을 공간이 없어요.',
  }
  if (run.theme === 'noise') return {
    side: run.design.slot === 'A' ? 'upper' : 'lower',
    sides: { upper: 'A 쪽', lower: 'B 쪽' },
    blueprint: run.design.slot === 'B' ? '하부에 받침을 준비한 뒤 B 자리에 팬을 얹으세요.' : 'A 자리의 팬에 덮개를 붙인 뒤 상부를 닫으세요.',
    base: run.design.part === 'mount' ? '하부와 탄성 받침' : '하부 받침',
    module: run.design.part === 'cover' ? 'A 팬과 덮개' : 'B 팬 블록',
    cap: '환기실 상부 블록',
    obstruction: run.design.slot === 'B' ? '팬을 놓기 전에 하부에 탄성 받침을 준비해야 해요.' : '덮개가 달린 팬을 넣으려면 하부 받침을 먼저 준비해야 해요.',
  }
  return {
    side: equipment[run.device].terminal === 'left' ? 'upper' : 'lower',
    sides: { upper: '가 단자 쪽', lower: '나 단자 쪽' },
    blueprint: '결선 카드에 기록한 쪽으로 상부 연결 표시를 맞추세요.',
    base: '하부 케이블 트레이',
    module: `${equipment[run.device].name} 블록`,
    cap: '단자 표시 상부 블록',
    obstruction: '장비가 들어갈 공간을 먼저 준비해야 해요.',
  }
}

export const layers = ['base', 'module', 'cap']

export function reviewAssembly(queue, plan) {
  for (const [index, job] of queue.entries()) {
    if (job.part !== layers[index] || job.layer !== index) {
      const issue = job.part === 'cap' && index < 2
        ? '지금 상부를 닫으면 설비 블록을 넣을 통로가 막혀요.'
        : index === 0 && job.part === 'module' ? plan.obstruction
        : `${index + 1}번째 작업은 ${plan[layers[index]]}을 해당 층에 배치해야 해요.`
      return { ready: false, prefix: queue.slice(0, index), issue }
    }
  }
  return { ready: queue.length === 3, prefix: queue.slice(0, 2), issue: '' }
}

export function reviewLanding(plan, position, side) {
  if (position !== 'center') return { passed: false, issue: '접합 표시가 중심선에서 벗어났어요. 가운데 자리를 선택하세요.' }
  if (side !== plan.side) return { passed: false, issue: `표시 방향이 조립도와 엇갈려요. ${plan.sides[plan.side]}으로 뒤집어 보세요.` }
  return { passed: true, issue: '' }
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
  return report.judgment === (scenario.anomaly ? 'abnormal' : 'normal')
    && scenario.facts.every((fact, index) => report.clues[index] === fact)
}

export function stageScore(revisions) {
  return Math.max(15, 25 - revisions * 2)
}
