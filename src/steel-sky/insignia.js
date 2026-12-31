// 나라별 깃발과 군용기 국적 표식. 공개된 국기·표식의 규격을 보고 캔버스에 직접 그린다.
//  태극기 규격: 대한민국국기법 시행령(괘 배치·지름은 세로의 1/2). 각국 표식: en.wikipedia.org/wiki/Military_aircraft_insignia , List_of_national_flags
//  일본 함정은 국내 정서를 생각해 자위함기 대신 국기를 단다.
import * as THREE from 'three'

const cache = new Map()
const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
const star = (g, x, y, r, rot = -Math.PI / 2, k = 0.382, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i += 1) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r * k : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q) } g.closePath(); g.fill() }
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
/** 태극 무늬. tilt: 국기는 대각선 기울기 atan(2/3) */
export function taeguk(g, x, y, r, tilt = Math.atan(2 / 3), red = '#cd2e3a', blue = '#0047a0') {
  g.save(); g.translate(x, y); g.rotate(tilt)
  g.fillStyle = red; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.fill(); g.fillStyle = blue; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill()
  disc(g, -r / 2, 0, r / 2, red); disc(g, r / 2, 0, r / 2, blue); g.restore()
}
const bands = (cols, v) => (g, w, h) => cols.forEach((c, i) => { g.fillStyle = c; if (v) g.fillRect((i * w) / cols.length, 0, w / cols.length + 1, h); else g.fillRect(0, (i * h) / cols.length, w, h / cols.length + 1) })
const FLAG = {
  kr: (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const r = h / 4, cx = w / 2, cy = h / 2; taeguk(g, cx, cy, r); g.fillStyle = '#111'
    const a = Math.atan(2 / 3), d = r * 2 * 0.95 + r * 0.05, W = r, t = r / 6, gap = r / 12
    // 건(왼쪽 위)·곤(오른쪽 아래)·감(오른쪽 위)·리(왼쪽 아래)
    for (const [ang, bars] of [[Math.PI + a, [1, 1, 1]], [a, [0, 0, 0]], [-a, [0, 1, 0]], [Math.PI - a, [1, 0, 1]]]) { g.save(); g.translate(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d); g.rotate(ang + Math.PI / 2); bars.forEach((b, i) => { const y = (1 - i) * (t + gap) - t / 2; if (b) g.fillRect(-W / 2, -y - t, W, t); else { g.fillRect(-W / 2, -y - t, W / 2 - gap / 2, t); g.fillRect(gap / 2, -y - t, W / 2 - gap / 2, t) } }); g.restore() }
  },
  us: (g, w, h) => { for (let i = 0; i < 13; i += 1) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, (i * h) / 13, w, h / 13 + 1) } const W = w * 0.4, H = (h * 7) / 13; g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; for (let j = 0; j < 9; j += 1) for (let i = 0; i < (j % 2 ? 5 : 6); i += 1) star(g, W * ((i * 2 + 1 + (j % 2)) / 12), H * ((j + 1) / 10), h * 0.03) },
  jp: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); disc(g, w / 2, h / 2, h * 0.3, '#bc002d') },
  cn: (g, w, h) => { g.fillStyle = '#de2910'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffde00'; const u = w / 30; star(g, 5 * u, 5 * u, 3 * u); for (const [x, y] of [[10, 2], [12, 4], [12, 7], [10, 9]]) star(g, x * u, y * u, u, Math.atan2(5 - y, 5 - x)) },
  // 러시아 해군기(성 안드레이 십자)
  ru: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f4fa3'; g.lineWidth = h * 0.15; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke() },
  de: bands(['#111', '#dd0000', '#ffce00']), fr: bands(['#0055a4', '#fff', '#ef4135'], 1), it: bands(['#009246', '#fff', '#ce2b37'], 1),
  il: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0038b8'; g.fillRect(0, h * 0.1, w, h * 0.14); g.fillRect(0, h * 0.76, w, h * 0.14); g.strokeStyle = '#0038b8'; g.lineWidth = h * 0.035; for (const k of [1, -1]) { g.beginPath(); for (let i = 0; i < 3; i += 1) { const a = -Math.PI / 2 * k + (i * 2 * Math.PI) / 3; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * h * 0.17, h / 2 + Math.sin(a) * h * 0.17) } g.closePath(); g.stroke() } },
  // 브라질 국기
  br: (g, w, h) => { g.fillStyle = '#009b3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fedf00'; g.beginPath(); g.moveTo(w * 0.08, h / 2); g.lineTo(w / 2, h * 0.1); g.lineTo(w * 0.92, h / 2); g.lineTo(w / 2, h * 0.9); g.fill(); disc(g, w / 2, h / 2, h * 0.24, '#002776'); g.strokeStyle = '#fff'; g.lineWidth = h * 0.04; g.beginPath(); g.arc(w * 0.44, h * 0.82, h * 0.4, -1.85, -0.75); g.stroke() },
}
export function flagTexture(n) { const k = 'f' + n; if (!cache.has(k)) cache.set(k, canvas(384, n === 'fr' || n === 'de' || n === 'ru' || n === 'kr' || n === 'cn' || n === 'jp' || n === 'it' ? 256 : 224, FLAG[n] ?? FLAG.us)); return cache.get(k) }

/** 뒤로 나부끼는 깃발. 깃대가 원점, −X로 휘날린다 */
export function flag(n, w = 3.6) {
  const h = w / 1.5, geo = new THREE.PlaneGeometry(w, h, 14, 4), p = geo.attributes.position
  for (let i = 0; i < p.count; i += 1) { const x = p.getX(i) + w / 2, k = x / w; p.setXYZ(i, -x, p.getY(i) - k * k * h * 0.16 + Math.sin(k * 5) * h * 0.03, Math.sin(k * 7.5) * w * 0.07 * k) }
  const uv = geo.attributes.uv; void uv; geo.computeVertexNormals()
  const k = 'fm' + n; if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ map: flagTexture(n), side: THREE.DoubleSide, roughness: 0.85 }))
  const m = new THREE.Mesh(geo, cache.get(k)); m.name = 'flag'; return m
}
