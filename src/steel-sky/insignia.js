// 나라별 깃발과 군용기 국적 표식. 공개된 국기·표식의 규격을 보고 캔버스에 직접 그린다.
//  태극기 규격: 대한민국국기법 시행령(괘 배치·지름은 세로의 1/2). 각국 표식: en.wikipedia.org/wiki/Military_aircraft_insignia , List_of_national_flags
//  일본 함정은 국내 정서를 생각해 자위함기 대신 국기를 단다.
import * as THREE from 'three'

const cache = new Map()
const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
const star = (g, x, y, r, rot = -Math.PI / 2, k = 0.382, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i += 1) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r * k : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q) } g.closePath(); g.fill() }
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
// ---- 태극: 게임의 모든 태극과 태극기는 아래 함수로만 그린다(방향은 taeguk.test.js가 지킨다) ----
//  근거: 대한민국국기법 시행령의 제작 기준(국가기록원 theme.archives.go.kr/next/symbolKorea/makeNationalFlag.do).
//  왼쪽 위에서 오른쪽 아래로 그은 대각선을 따라 지름을 나누고, 왼쪽 반원은 대각선 아래, 오른쪽 반원은 위에 둔다. 빨강이 위, 파랑이 아래.
export const TILT = Math.atan(2 / 3)
export function taeguk(g, x, y, r, tilt = TILT, red = '#cd2e3a', blue = '#0047a0', bare = false) {
  // bare: 아래쪽을 칠하지 않고 비워 기체 색이 보이게 한다(헬기 표식)
  const low = bare ? 'destination-out' : 'source-over'
  g.save(); g.translate(x, y); g.rotate(tilt)
  g.fillStyle = red; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.fill(); g.globalCompositeOperation = low; g.fillStyle = blue; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill()
  g.globalCompositeOperation = 'source-over'; disc(g, -r / 2, 0, r / 2, red); g.globalCompositeOperation = low; disc(g, r / 2, 0, r / 2, blue); g.restore()
}
/** 저시인성 표식의 가는 태극 선. 위와 같은 모양의 경계만 긋는다 */
export function taegukLine(g, x, y, r) {
  g.save(); g.translate(x, y); g.rotate(TILT); g.beginPath(); g.arc(-r / 2, 0, r / 2, Math.PI, 0, true); g.arc(r / 2, 0, r / 2, Math.PI, 0); g.stroke(); g.restore()
}
/** 태극기 전체를 w×h(3:2)로. 태극 지름은 세로의 1/2, 괘는 지름의 1/4만큼 띄우고 가로 1/2, 세로 1/3 */
export function taegukgi(g, w, h) {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const D = h / 2, cx = w / 2, cy = h / 2; taeguk(g, cx, cy, D / 2); g.fillStyle = '#000'
  const d = D / 2 + D / 4 + D / 6, W = D / 2, t = D / 12, gap = D / 24
  // 건(왼쪽 위)·곤(오른쪽 아래)·감(오른쪽 위)·리(왼쪽 아래). 효는 바깥쪽부터, 1은 이어진 효
  for (const [ang, bars] of [[Math.PI + TILT, [1, 1, 1]], [TILT, [0, 0, 0]], [-TILT, [0, 1, 0]], [Math.PI - TILT, [1, 0, 1]]]) {
    g.save(); g.translate(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d); g.rotate(ang + Math.PI / 2)
    bars.forEach((b, i) => { const y = (i - 1) * (t + gap) - t / 2; if (b) g.fillRect(-W / 2, y, W, t); else { g.fillRect(-W / 2, y, W / 2 - gap / 2, t); g.fillRect(gap / 2, y, W / 2 - gap / 2, t) } }); g.restore()
  }
}
const bands = (cols, v) => (g, w, h) => cols.forEach((c, i) => { g.fillStyle = c; if (v) g.fillRect((i * w) / cols.length, 0, w / cols.length + 1, h); else g.fillRect(0, (i * h) / cols.length, w, h / cols.length + 1) })
export const FLAG = {
  // 북한: 나라를 구별하는 표시로만 쓴다
  kp: (g, w, h) => { g.fillStyle = '#024fa2'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h / 6, w, (h * 2) / 3); g.fillStyle = '#ed1c27'; g.fillRect(0, h * 0.195, w, h * 0.61); disc(g, w / 3, h / 2, h * 0.222, '#fff'); g.fillStyle = '#ed1c27'; star(g, w / 3, h / 2, h * 0.222) },
  kr: taegukgi,
  us: (g, w, h) => { for (let i = 0; i < 13; i += 1) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(0, (i * h) / 13, w, h / 13 + 1) } const W = w * 0.4, H = (h * 7) / 13; g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; for (let j = 0; j < 9; j += 1) for (let i = 0; i < (j % 2 ? 5 : 6); i += 1) star(g, W * ((i * 2 + 1 + (j % 2)) / 12), H * ((j + 1) / 10), h * 0.03) },
  jp: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); disc(g, w / 2, h / 2, h * 0.3, '#bc002d') },
  cn: (g, w, h) => { g.fillStyle = '#de2910'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffde00'; const u = w / 30; star(g, 5 * u, 5 * u, 3 * u); for (const [x, y] of [[10, 2], [12, 4], [12, 7], [10, 9]]) star(g, x * u, y * u, u, Math.atan2(5 - y, 5 - x)) },
  // 러시아 해군기(성 안드레이 십자)
  ru: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f4fa3'; g.lineWidth = h * 0.15; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke() },
  de: bands(['#111', '#dd0000', '#ffce00']), fr: bands(['#0055a4', '#fff', '#ef4135'], 1), it: bands(['#009246', '#fff', '#ce2b37'], 1),
  il: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0038b8'; g.fillRect(0, h * 0.1, w, h * 0.14); g.fillRect(0, h * 0.76, w, h * 0.14); g.strokeStyle = '#0038b8'; g.lineWidth = h * 0.035; for (const k of [1, -1]) { g.beginPath(); for (let i = 0; i < 3; i += 1) { const a = -Math.PI / 2 * k + (i * 2 * Math.PI) / 3; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * h * 0.17, h / 2 + Math.sin(a) * h * 0.17) } g.closePath(); g.stroke() } },
  // 브라질 국기
  gb: (g, w, h) => { g.fillStyle = '#012169'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); const x = (c, k) => { g.strokeStyle = c; g.lineWidth = h * k; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke() }, p = (c, k) => { g.fillStyle = c; g.fillRect(0, h * (0.5 - k / 2), w, h * k); g.fillRect(w / 2 - h * k / 2, 0, h * k, h) }; x('#fff', 0.2); x('#c8102e', 0.08); p('#fff', 0.34); p('#c8102e', 0.2); g.restore() },
  br: (g, w, h) => { g.fillStyle = '#009b3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fedf00'; g.beginPath(); g.moveTo(w * 0.08, h / 2); g.lineTo(w / 2, h * 0.1); g.lineTo(w * 0.92, h / 2); g.lineTo(w / 2, h * 0.9); g.fill(); disc(g, w / 2, h / 2, h * 0.24, '#002776'); g.strokeStyle = '#fff'; g.lineWidth = h * 0.04; g.beginPath(); g.arc(w * 0.44, h * 0.82, h * 0.4, -1.85, -0.75); g.stroke() },
}
export function flagTexture(n) { const k = 'f' + n; if (!cache.has(k)) cache.set(k, canvas(384, n === 'fr' || n === 'de' || n === 'ru' || n === 'kr' || n === 'cn' || n === 'jp' || n === 'it' ? 256 : n === 'kp' ? 192 : 224, FLAG[n] ?? FLAG.us)); return cache.get(k) }

/** 태극기는 어느 쪽에서 보아도 앞면으로 보이게 한다: 뒷면에 그림을 뒤집지 않은 면을 한 장 더 붙인다 */
function bothSides(geo) {
  const n = geo.attributes.position.count, dbl = (a, f) => { const out = new Float32Array(a.array.length * 2); out.set(a.array); for (let i = 0; i < a.array.length; i += 1) out[a.array.length + i] = f(a.array[i], i % a.itemSize); return new THREE.BufferAttribute(out, a.itemSize) }
  geo.setAttribute('position', dbl(geo.attributes.position, (v) => v)); geo.setAttribute('normal', dbl(geo.attributes.normal, (v) => -v)); geo.setAttribute('uv', dbl(geo.attributes.uv, (v, k) => (k ? v : 1 - v)))
  const q = [...geo.index.array], b = []; for (let i = 0; i < q.length; i += 3) b.push(q[i] + n, q[i + 2] + n, q[i + 1] + n); geo.setIndex([...q, ...b])
}
/** 뒤로 나부끼는 깃발. 깃대가 원점, −X로 휘날린다 */
export function flagGeometry(n, w = 3.6) {
  const h = w / 1.5, geo = new THREE.PlaneGeometry(w, h, 14, 4), p = geo.attributes.position
  for (let i = 0; i < p.count; i += 1) { const x = p.getX(i) + w / 2, k = x / w; p.setXYZ(i, -x, p.getY(i) - k * k * h * 0.16 + Math.sin(k * 5) * h * 0.03, Math.sin(k * 7.5) * w * 0.07 * k) }
  geo.computeVertexNormals()
  if (n === 'kr') bothSides(geo)
  return geo
}
export function flag(n, w = 3.6) {
  const geo = flagGeometry(n, w)
  const k = 'fm' + n; if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ map: flagTexture(n), side: n === 'kr' ? THREE.FrontSide : THREE.DoubleSide, roughness: 0.85 }))
  const m = new THREE.Mesh(geo, cache.get(k)); m.name = 'flag'; return m
}

const NAVY = '#1c2a5a', LOW = '#4d555c'
const ringD = (g, x, y, ...rc) => { for (const [r, c] of rc) disc(g, x, y, r, c) }
/** 국적 표식. 2:1 캔버스 가운데에 그린다. 요즘 전투기처럼 저시인성 회색을 쓰는 나라는 회색으로 */
export const MARK = {
  // 한국 공군: 태극 원판과 양옆 날개 막대
  kr: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.36; g.fillStyle = NAVY; g.fillRect(x - r * 2.32, y - r * 0.42, r * 4.64, r * 0.84); disc(g, x, y, r * 1.12, NAVY); g.fillStyle = '#eef0ee'; g.fillRect(x - r * 2.2, y - r * 0.31, r * 1.2, r * 0.62); g.fillRect(x + r, y - r * 0.31, r * 1.2, r * 0.62); g.fillStyle = '#c0303c'; g.fillRect(x - r * 2.2, y - r * 0.1, r * 1.2, r * 0.2); g.fillRect(x + r, y - r * 0.1, r * 1.2, r * 0.2); taeguk(g, x, y, r, TILT, '#c0303c', '#23458c') },
  // 한국 공군 전투기 저시인성 표식: 흰 회색 원판에 가는 태극 선, 양옆 세 줄 막대.
  //  근거: 공군 F-15K 지상 전시 영상 썸네일(youtube m-g0_X0VyY8, LfhEyglmKfc, 5GLrUcg8uv8)의 동체 표식. KF-21(uXeJ3hPbd8c)도 같은 꼴
  krlo: (g, w, h) => {
    const x = w / 2, y = h / 2, r = h * 0.4, W = '#dde1df', D = '#4a5157'; disc(g, x, y, r, W)
    g.strokeStyle = D; g.lineWidth = r * 0.05; taegukLine(g, x, y, r)
    g.fillStyle = W; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) g.fillRect(s > 0 ? x + r * 1.13 : x - r * 2.13, y + r * (k * 0.31 - 0.1), r, r * 0.2)
  },
  // 우리 군 헬기: 검은 위쪽과 테두리, 아래쪽은 기체 색 그대로, 양옆 세 줄(KAI 수리온 공식 사진 koreaaero.com/KO/images/business/kuh1/slide_img02.jpg)
  krheli: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.36, D = '#23271f'; disc(g, x, y, r * 1.07, D); taeguk(g, x, y, r, TILT, D, '#8d8a68', true); g.fillStyle = D; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) g.fillRect(s > 0 ? x + r * 1.18 : x - r * 2.13, y + r * (k * 0.31 - 0.095), r * 0.95, r * 0.19) },
  us: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.38; g.fillStyle = LOW; g.fillRect(x - r * 2.05, y - r * 0.34, r * 4.1, r * 0.68); disc(g, x, y, r * 1.08, LOW); g.fillStyle = '#a3a9ad'; g.fillRect(x - r * 1.95, y - r * 0.22, r * 0.9, r * 0.44); g.fillRect(x + r * 1.05, y - r * 0.22, r * 0.9, r * 0.44); star(g, x, y, r) },
  jp: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.4, '#e9ebea'], [h * 0.36, '#b3202c']),
  cn: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.4; g.fillStyle = '#f0c419'; g.fillRect(x - r * 2.2, y - r * 0.3, r * 4.4, r * 0.6); star(g, x, y, r * 1.14); g.fillStyle = '#c8202a'; g.fillRect(x - r * 2.12, y - r * 0.22, r * 1.4, r * 0.44); g.fillRect(x + r * 0.72, y - r * 0.22, r * 1.4, r * 0.44); star(g, x, y, r) },
  ru: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.4; g.fillStyle = '#2a4b9b'; star(g, x, y, r * 1.2); g.fillStyle = '#f1f2f1'; star(g, x, y, r * 1.1); g.fillStyle = '#c22028'; star(g, x, y, r * 0.94) },
  kp: (g, w, h) => { const x = w / 2, y = h / 2; ringD(g, x, y, [h * 0.42, '#24408f'], [h * 0.36, '#eceeed']); g.fillStyle = '#c22028'; star(g, x, y, h * 0.34) },
  // 독일 연방군 철십자
  de: (g, w, h) => { const x = w / 2, y = h / 2; const cross = (r, c) => { g.fillStyle = c; for (let i = 0; i < 4; i += 1) { g.save(); g.translate(x, y); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(-r * 0.12, 0); g.quadraticCurveTo(-r * 0.16, -r * 0.6, -r * 0.4, -r); g.lineTo(r * 0.4, -r); g.quadraticCurveTo(r * 0.16, -r * 0.6, r * 0.12, 0); g.fill(); g.restore() } }; cross(h * 0.44, '#eceeec'); cross(h * 0.385, '#15181a') },
  fr: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#c8303a'], [h * 0.29, '#eceeed'], [h * 0.15, '#243f8f']),
  gb: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.4, '#6d7f9e'], [h * 0.17, '#b98386']),
  it: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#2f8a57'], [h * 0.29, '#eceeed'], [h * 0.15, '#c43a40']),
  il: (g, w, h) => { const x = w / 2, y = h / 2; disc(g, x, y, h * 0.42, '#f1f2f2'); g.fillStyle = '#1b56b5'; for (const k of [1, -1]) { g.beginPath(); for (let i = 0; i < 3; i += 1) { const a = (-Math.PI / 2) * k + (i * 2 * Math.PI) / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * h * 0.36, y + Math.sin(a) * h * 0.36) } g.fill() } },
  pl: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.36; g.fillStyle = '#eceeed'; g.fillRect(x - r * 1.12, y - r * 1.12, r * 2.24, r * 2.24); g.fillStyle = '#c8303a'; g.fillRect(x, y - r, r, r); g.fillRect(x - r, y, r, r); g.fillStyle = '#eceeed'; g.fillRect(x - r, y - r, r, r); g.fillRect(x, y, r, r); g.strokeStyle = '#c8303a'; g.lineWidth = r * 0.12; g.strokeRect(x - r, y - r, r * 2, r * 2) },
  gr: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#1f5fa8'], [h * 0.28, '#eceeed'], [h * 0.14, '#1f5fa8']),
  // 브라질 공군: 초록·노랑으로 나뉜 별과 파란 원
  br: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.44; g.fillStyle = '#f2cf2f'; star(g, x, y, r); g.fillStyle = '#1f9447'; for (let i = 0; i < 5; i += 1) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + Math.PI / 5) * r * 0.382, y + Math.sin(a + Math.PI / 5) * r * 0.382); g.fill() } disc(g, x, y, r * 0.34, '#eceeed'); disc(g, x, y, r * 0.28, '#23407f') },
  tr: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#c8303a'], [h * 0.28, '#eceeed'], [h * 0.14, '#c8303a']),
  in: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#e07a2a'], [h * 0.28, '#eceeed'], [h * 0.14, '#24843f']),
  eg: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#c8303a'], [h * 0.28, '#eceeed'], [h * 0.14, '#1c1c1c']),
  ro: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#24408f'], [h * 0.28, '#e8c62c'], [h * 0.14, '#c8303a']),
  fi: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#8b9298'], [h * 0.28, LOW], [h * 0.12, '#8b9298']),
  no: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, LOW], [h * 0.3, '#9aa1a6'], [h * 0.17, LOW]),
  ua: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#e8c62c'], [h * 0.31, '#2a5fb0']),
  au: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, LOW], [h * 0.3, '#a3a9ad'], [h * 0.13, LOW]),
  // 사우디아라비아·아랍에미리트: 국기 색 사각/원 단순화
  sa: (g, w, h) => ringD(g, w / 2, h / 2, [h * 0.42, '#1c7a45'], [h * 0.3, '#eceeed'], [h * 0.17, '#1c7a45']),
  ae: (g, w, h) => { const x = w / 2, y = h / 2, r = h * 0.4; ringD(g, x, y, [r, '#eceeed']); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); ['#1c7a45', '#eceeed', '#1c1c1c'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x - r, y - r + (i * r * 2) / 3, r * 2, (r * 2) / 3) }); g.fillStyle = '#c8303a'; g.fillRect(x - r, y - r, r * 0.6, r * 2); g.restore() },
}
const markMats = new Map()
// 한국은 전투기도 헬기도 저시인성 흰 표식을 쓴다(F-15K·KF-21·수리온 공개 영상)
export function markMaterial(n) {
  const k = n === 'kr' ? 'krlo' : MARK[n] ? n : 'us'
  if (!markMats.has(k)) markMats.set(k, new THREE.MeshStandardMaterial({ map: canvas(512, 256, MARK[k]), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
  return markMats.get(k)
}
/** 국기나 글자 표식: 'flag:kr', 'text:ROKAF 049' */
export function decalMaterial(k) {
  if (!markMats.has(k)) {
    const [t, v] = [k.slice(0, 4), k.slice(5)]
    const map = t === 'flag' ? flagTexture(v) : canvas(512, 128, (g, w, h) => { const [a, b] = v.includes(' ') ? v.split(' ') : ['', v]; g.fillStyle = '#d3d8d6'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.font = '600 62px "Arial Narrow", Arial, sans-serif'; const q = a ? g.measureText(a).width + 22 : 0; g.font = '600 112px "Arial Narrow", Arial, sans-serif'; const m = g.measureText(b).width, x = (w - q - m) / 2; g.fillText(b, x + q, h * 0.86); g.font = '600 62px "Arial Narrow", Arial, sans-serif'; if (a) g.fillText(a, x, h * 0.86) })
    markMats.set(k, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
  }
  return markMats.get(k)
}
/** 표식 자리 목록 → 한 덩어리 사각형들. q: { p:[x,y,z], u:[x,y,z] 글자 오른쪽, v:[x,y,z] 글자 위, r } */
export function markGeometry(list) {
  const pos = [], uv = [], nor = [], idx = []
  // a: 가로 반폭(r 배), bend: 동체 옆면이 위아래로 굽은 반지름(m)
  for (const { p, u, v, r, a: wide = 2.5, h: tall = 1.25, bend, skin } of list) {
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], rows = bend ? 6 : 1
    if (skin) { // 동체 겉면에서 뽑은 격자점이 있으면 그대로 감는다
      const o = pos.length / 3, R = skin.length - 1, C = skin[0].length - 1
      skin.forEach((row, k) => row.forEach((q, i) => { pos.push(...q); nor.push(...n); uv.push(i / C, k / R) }))
      for (let k = 0; k < R; k += 1) for (let i = 0; i < C; i += 1) { const e = o + k * (C + 1) + i; idx.push(e, e + 1, e + C + 2, e, e + C + 2, e + C + 1) }
      continue
    }
    for (let i = 0; i < rows; i += 1) {
      const o = pos.length / 3
      for (const [a, k] of [[-1, i], [1, i], [1, i + 1], [-1, i + 1]]) { const b = (k / rows) * 2 - 1, d = bend ? -((b * r * tall) ** 2) / (2 * bend) : 0; pos.push(...[0, 1, 2].map((j) => p[j] + u[j] * a * r * wide + v[j] * b * r * tall + n[j] * d)); nor.push(...n); uv.push((a + 1) / 2, (b + 1) / 2) }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g
}
