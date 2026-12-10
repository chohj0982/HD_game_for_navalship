export function reviewLayout(mission, cell) {
  const routeClear = !mission.route.includes(cell)
  const materialClear = cell !== mission.materialCell
  return { routeClear, materialClear, passed: routeClear && materialClear }
}

export function reviewSchedule(jobs, order) {
  const positions = new Map(order.map((id, index) => [id, index]))
  const complete = order.length === jobs.length && jobs.every(({ id }) => positions.has(id))
  const violations = jobs.filter(({ id, after }) => after && positions.get(after) >= positions.get(id))
  return { violations, passed: complete && violations.length === 0 }
}

export function reviewInspection(records, marked, decision) {
  const differences = records.flatMap(({ standard, recorded }, index) => standard === recorded ? [] : [index])
  const missed = differences.filter((index) => !marked.includes(index))
  const extra = marked.filter((index) => !differences.includes(index))
  const expectedDecision = differences.length ? 'rework' : 'release'
  return {
    missed,
    extra,
    decisionMatches: decision === expectedDecision,
    passed: missed.length === 0 && extra.length === 0 && decision === expectedDecision,
  }
}
