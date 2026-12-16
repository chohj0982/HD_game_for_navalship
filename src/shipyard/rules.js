// 도크 탑재 순서 규칙과 점수(화면과 분리된 순수 로직, node --test로 검사).
//  일반 원칙(조선소 공개 설명 수준):
//   1) 첫 블록(기준 블록)은 기관실 이중저 블록. 탑재 기준점이 되고 의장 물량이 가장 많아 먼저 앉힌다.
//   2) 이중저(하부) 블록은 이미 앉힌 이웃 블록에 붙여 앞뒤로 넓혀 간다.
//   3) 현측·갑판(상부) 블록은 바로 아래 이중저 블록이 앉은 뒤에 올린다.
//   4) 갑판실 블록은 그 아래 갑판 블록이 모두 앉은 뒤, 마스트는 함교 갑판실 위에 올린다.

/** 블록 정의: id, 종류, 구역 번호(선미 0 → 선수 7), 지지 조건. */
// 함 좌표 x(m) 구역 경계: 선미 블록은 비행갑판까지, 갑판실(격납고 앞끝 -42m)부터 이중저·현측 6구역, 선수 블록.
export const ZONE_X = [-64.5, -42, -27.3, -12.6, 2.1, 16.8, 31.6, 46.4, 64.5]
export const HULL_ZONES = ZONE_X.map((x) => x / 129 + 0.5)
export const FIRST_BLOCK = 'B3'

export function blockList() {
  const list = [{ id: 'A', kind: 'full', zone: 0, name: '선미 블록', needs: [['B1']] }]
  for (let z = 1; z <= 6; z += 1) {
    const nb = []
    if (z > 1) nb.push(`B${z - 1}`)
    if (z < 6) nb.push(`B${z + 1}`)
    list.push({ id: `B${z}`, kind: 'lower', zone: z, name: `이중저 블록 ${z}`, needs: z === 3 ? [] : [nb] })
  }
  for (let z = 1; z <= 6; z += 1) list.push({ id: `S${z}`, kind: 'upper', zone: z, name: `현측·갑판 블록 ${z}`, needs: [[`B${z}`]] })
  list.push({ id: 'F', kind: 'full', zone: 7, name: '선수 블록', needs: [['B6']] })
  list.push({ id: 'H3', kind: 'house', name: '격납고 갑판실', needs: [['S1'], ['S2']] })
  list.push({ id: 'H2', kind: 'house', name: '중앙 갑판실·배기부', needs: [['S2'], ['S3'], ['S4']] })
  list.push({ id: 'H1', kind: 'house', name: '함교 갑판실', needs: [['S4'], ['S5']] })
  list.push({ id: 'M', kind: 'mast', name: '통합 마스트', needs: [['H1']] })
  return list
}

/**
 * needs: [[a, b], [c]] = (a 또는 b) 그리고 c.
 * 첫 블록은 needs가 비어 있는 기준 블록만 가능. 기준 블록이 앉은 뒤에는 needs를 만족해야 한다.
 * 반환: { ok, missing: [아직 없는 블록 id], reason }
 */
export function canErect(id, erected, list = blockList()) {
  const block = list.find((b) => b.id === id)
  if (!block) return { ok: false, missing: [], reason: '없는 블록' }
  if (erected.has(id)) return { ok: false, missing: [], reason: '이미 탑재됨' }
  if (!erected.size) {
    if (id === FIRST_BLOCK) return { ok: true, missing: [], reason: '' }
    return { ok: false, missing: [FIRST_BLOCK], reason: '첫 블록은 기관실 이중저 블록(B3)으로 기준을 잡아요.' }
  }
  const missing = []
  for (const group of block.needs) if (!group.some((n) => erected.has(n))) missing.push(group[0])
  if (!missing.length) return { ok: true, missing, reason: '' }
  const kindText = { lower: '이웃 이중저 블록에 붙여야 해요.', upper: '아래 이중저 블록이 먼저 앉아야 해요.', full: '이웃 이중저 블록이 먼저 앉아야 해요.', house: '아래 갑판 블록이 모두 앉아야 해요.', mast: '함교 갑판실 위에 올려요.' }
  return { ok: false, missing, reason: kindText[block.kind] }
}

/** 현재 탑재 가능한 블록 목록. */
export function available(erected, list = blockList()) {
  return list.filter((b) => canErect(b.id, erected, list).ok).map((b) => b.id)
}

/** 마지막 블록 직접 탑재의 정렬 오차(m) → 판정. */
export function placementGrade(err) {
  if (err <= 0.05) return { grade: '완벽', score: 100 }
  if (err <= 0.15) return { grade: '양호', score: 85 }
  if (err <= 0.35) return { grade: '보정 필요', score: 60 }
  return { grade: '재작업', score: 0 }
}

/**
 * 공정 품질(%) = 탑재 순서 40 + 선행의장 25 + 마지막 블록 20 + 안벽의장 15.
 *  - 순서 실수 한 번에 6점 감점(최저 0).
 *  - 선행의장 유닛을 블록 단계에서 넣은 비율만큼 25점(일반 원칙: 블록에서 할수록 작업이 쉽고 빠르다).
 */
export function scoreReport({ mistakes = 0, preDone = 0, preTotal = 4, placement = 0, quayDone = 0, quayTotal = 5 }) {
  const order = Math.max(0, 40 - mistakes * 6)
  const pre = preTotal ? Math.round((25 * preDone) / preTotal) : 25
  const last = Math.round((20 * placement) / 100)
  const quay = quayTotal ? Math.round((15 * quayDone) / quayTotal) : 15
  const total = order + pre + last + quay
  // 선행의장률이 낮으면 안벽(선내) 의장 기간이 늘어난다(교육용 가정치: 유닛당 +6일).
  const quayDays = 45 + (preTotal - preDone) * 6
  return { order, pre, last, quay, total, quayDays }
}
