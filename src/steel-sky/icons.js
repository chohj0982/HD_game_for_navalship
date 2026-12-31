// 군대부호를 본뜬 병종 표지. 아군은 네모, 대항군은 마름모.
export const SIDE_COL = ['#57b2ff', '#ff5a46']

export function glyph(g, cls, x, y, s, col) {
  g.save(); g.translate(x, y); g.scale(s, s)
  g.strokeStyle = g.fillStyle = col; g.lineWidth = 0.17; g.lineJoin = g.lineCap = 'round'
  const p = (pts, fill) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (fill) { g.closePath(); g.fill() } else g.stroke() }
  const oval = () => { g.beginPath(); g.ellipse(0, 0, 0.62, 0.36, 0, 0, 7); g.stroke() }
  if (cls === 'dd') { p([[-0.72, 0.1], [0.75, 0.1], [0.5, 0.44], [-0.6, 0.44]], true); p([[-0.2, 0.02], [-0.2, -0.3], [0.16, -0.3], [0.16, 0.02]], true); p([[0, -0.3], [0, -0.62]]) } else if (cls === 'lhd') { p([[-0.74, 0], [0.76, 0], [0.62, 0.44], [-0.68, 0.44]], true); p([[-0.06, 0], [-0.06, -0.42], [0.24, -0.42], [0.24, 0]], true); p([[-0.62, -0.2], [-0.3, -0.2]]) } else if (cls === 'sub') { g.beginPath(); g.ellipse(0, 0.16, 0.74, 0.24, 0, 0, 7); g.fill(); p([[-0.02, 0], [0.04, -0.36], [0.28, -0.36], [0.3, 0]], true); p([[0.16, -0.36], [0.16, -0.58]]) } else if (cls === 'craft') { p([[-0.6, 0.3], [0.6, 0.3], [0.45, -0.1], [-0.5, -0.1]], true); p([[0, -0.2], [0.34, -0.5]]); p([[0, -0.2], [-0.34, -0.5]]) } else if (cls === 'tbm') { p([[0, -0.68], [0.15, -0.36], [0.15, 0.3], [0.34, 0.6], [-0.34, 0.6], [-0.15, 0.3], [-0.15, -0.36]], true) } else if (cls === 'tank') oval()
  else if (cls === 'cv') { p([[-0.8, -0.04], [0.8, -0.16], [0.62, 0.42], [-0.66, 0.42]], true); p([[-0.1, -0.1], [-0.1, -0.44], [0.16, -0.44], [0.16, -0.1]], true); p([[-0.68, -0.32], [-0.36, -0.32]]); p([[-0.52, -0.46], [-0.52, -0.18]]) }
  else if (cls === 'support') { p([[-0.72, 0], [0.72, 0]]); p([[0, -0.45], [0, 0.5]]); p([[-0.28, 0.5], [0.28, 0.5]]); p([[0.35, 0.26], [0.72, 0.26]]); p([[0.535, 0.08], [0.535, 0.44]]) }
  else if (cls === 'radar') { g.beginPath(); g.arc(-0.05, -0.1, 0.46, 0.5, 3.6); g.stroke(); p([[0.02, -0.02], [0.4, -0.42]]); p([[-0.12, 0.34], [-0.38, 0.62], [0.18, 0.62]], true) }
  else if (cls === 'engr') { p([[-0.6, 0.38], [-0.6, -0.34], [0.6, -0.34], [0.6, 0.38]]); p([[0, -0.34], [0, 0.38]]) }
  else if (cls === 'recon') { p([[-0.72, 0.1], [0.72, 0.1]]); p([[0, -0.1], [0, 0.55]]); p([[-0.25, 0.55], [0.25, 0.55]]); g.beginPath(); g.ellipse(0, -0.38, 0.5, 0.17, 0, 0, 7); g.fill() }
  else if (cls === 'inf') { p([[-0.75, -0.5], [0.75, 0.5]]); p([[0.75, -0.5], [-0.75, 0.5]]) } else if (cls === 'thel') { p([[-0.7, -0.42], [0.7, -0.42]]); p([[-0.42, -0.2], [0.36, -0.2], [0.5, 0.05], [0.3, 0.3], [-0.42, 0.3]], true); p([[0, -0.42], [0, -0.2]]); p([[-0.45, 0.5], [0.45, 0.5]]) } else if (cls === 'ifv') { oval(); p([[-0.75, -0.5], [0.75, 0.5]]); p([[0.75, -0.5], [-0.75, 0.5]]) } else if (cls === 'spg') { oval(); g.beginPath(); g.arc(0, 0, 0.17, 0, 7); g.fill() } else if (cls === 'mlrs') { g.beginPath(); g.arc(0, 0.32, 0.17, 0, 7); g.fill(); p([[-0.42, 0], [0, -0.3], [0.42, 0]]); p([[-0.42, -0.28], [0, -0.58], [0.42, -0.28]]) } else if (cls === 'sam') { g.beginPath(); g.arc(0, 0.45, 0.62, Math.PI, 0); g.stroke(); p([[0, 0.42], [0, -0.5]]) } else if (cls === 'fighter') p([[0, -0.68], [0.14, -0.15], [0.68, 0.25], [0.14, 0.2], [0.3, 0.6], [0, 0.48], [-0.3, 0.6], [-0.14, 0.2], [-0.68, 0.25], [-0.14, -0.15]], true); else if (cls === 'strike') { p([[0, -0.6], [0.7, 0.2], [0.2, 0.1], [0, 0.32], [-0.2, 0.1], [-0.7, 0.2]], true); g.beginPath(); g.arc(0, 0.56, 0.12, 0, 7); g.fill() } else if (cls === 'heli') p([[-0.68, -0.36], [0.68, 0.36], [0.68, -0.36], [-0.68, 0.36]], true); else if (cls === 'uav') p([[-0.7, -0.3], [0, 0.3], [0.7, -0.3], [0, 0]], true)
  g.restore()
}

export function badge(g, x, y, s, side, cls, { fill = 0.82, sel = false } = {}) {
  g.save()
  g.lineWidth = sel ? 2.4 : 1.5; g.strokeStyle = sel ? '#fff' : SIDE_COL[side]; g.fillStyle = side ? `rgba(58,14,10,${fill})` : `rgba(10,30,52,${fill})`
  g.beginPath()
  if (side) { const q = s * 0.86; g.moveTo(x, y - q); g.lineTo(x + q, y); g.lineTo(x, y + q); g.lineTo(x - q, y); g.closePath() } else g.rect(x - s * 0.88, y - s * 0.64, s * 1.76, s * 1.28)
  g.fill(); g.stroke(); g.restore()
  glyph(g, cls, x, y, s * (side ? 0.62 : 0.78), side ? '#ffc7be' : '#d6ecff')
}

/** 메뉴용 SVG 대신 작은 캔버스 주소 */
const memo = new Map()
export function classIcon(cls) {
  if (!memo.has(cls)) { const c = document.createElement('canvas'); c.width = c.height = 48; glyph(c.getContext('2d'), cls, 24, 24, 27, '#ece6d2'); memo.set(cls, c.toDataURL()) }
  return memo.get(cls)
}
