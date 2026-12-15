// 육각 격자(뾰족한 위, 홀수 행 오른쪽 밀림). 칸은 {c, r} 오프셋 좌표로 저장한다.
export const SQRT3 = Math.sqrt(3)

export const key = (cell) => `${cell.c},${cell.r}`
export const parseKey = (text) => {
  const [c, r] = text.split(',').map(Number)
  return { c, r }
}
export const same = (a, b) => a.c === b.c && a.r === b.r

export function toAxial({ c, r }) {
  return { q: c - (r - (r & 1)) / 2, r }
}

export function fromAxial({ q, r }) {
  return { c: q + (r - (r & 1)) / 2, r }
}

export function distance(a, b) {
  const A = toAxial(a)
  const B = toAxial(b)
  const dq = A.q - B.q
  const dr = A.r - B.r
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2
}

const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]

export function neighbors(cell) {
  const a = toAxial(cell)
  return DIRS.map(([dq, dr]) => fromAxial({ q: a.q + dq, r: a.r + dr }))
}

/** 칸 중심의 평면 좌표(x, z). size는 육각형 외접원 반지름. */
export function cellCenter(cell, size) {
  return { x: size * SQRT3 * (cell.c + 0.5 * (cell.r & 1)), z: size * 1.5 * cell.r }
}

export function cellsWithin(cell, radius, cols, rows) {
  const out = []
  for (let r = Math.max(0, cell.r - radius); r <= Math.min(rows - 1, cell.r + radius); r += 1) {
    for (let c = 0; c < cols; c += 1) if (distance(cell, { c, r }) <= radius) out.push({ c, r })
  }
  return out
}
