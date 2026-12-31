// 수상 전투함 부품·재질 모음(가상·일반화 형상). 실제 장비의 도면·제원을 쓰지 않고, 공개 사진으로 널리 알려진
// '일반적인 겉모습'(포탑·수직발사관·면 배열 레이더·마스트·연돌·보트·난간 등)을 단순화해 만든다.
// 재질은 PBR(MeshStandardMaterial): 도장면은 거칠기 0.5~0.65, 금속 0, 캔버스로 만든 판 이음·얼룩 텍스처와 노멀맵,
// 정점 색으로 구조물 아랫부분을 어둡게 해 앰비언트 오클루전(AO)을 흉내 낸다. 단위 m, 선수 +X, 위 +Y.
import * as THREE from 'three'

// ── 텍스처 ──────────────────────────────────────────
const texCache = new Map()
function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d', { willReadFrequently: true }) // 노멀맵을 만들 때 픽셀을 되읽으므로 그래픽 메모리에 두지 않는다
  return c
}
function toTex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}
/** 회색조 높이 캔버스 → 노멀맵(소벨) */
function normalFromHeight(src, strength = 2) {
  const w = src.width
  const h = src.height
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data
  const out = canvas(w, h)
  const g = out.getContext('2d')
  const img = g.createImageData(w, h)
  const H = (x, y) => sd[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength
      const len = Math.hypot(dx, dy, 1)
      const i = (y * w + x) * 4
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255
      img.data[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return toTex(out, false)
}
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** 상부 구조 도장면: 1m×1m 판 이음, 용접 비드, 흐린 얼룩·빗물 자국(타일 4m). 흰 바탕(색은 재질 color가 곱해짐). */
function plateMaps() {
  if (texCache.has('plate')) return texCache.get('plate')
  const N = 512
  const r = rng(7)
  const col = canvas(N, N)
  const g = col.getContext('2d')
  g.fillStyle = '#f4f4f4'
  g.fillRect(0, 0, N, N)
  // 넓고 옅은 얼룩(덧칠 자국)
  for (let i = 0; i < 90; i += 1) {
    const x = r() * N
    const y = r() * N
    const rad = 20 + r() * 70
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, `rgba(${r() < 0.5 ? '110,116,120' : '255,255,255'},${0.03 + r() * 0.03})`)
    gr.addColorStop(1, 'rgba(128,128,128,0)')
    g.fillStyle = gr
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // 빗물 자국(세로 줄)
  for (let i = 0; i < 40; i += 1) {
    const x = r() * N
    const y = r() * N
    const grad = g.createLinearGradient(0, y, 0, y + 60 + r() * 120)
    grad.addColorStop(0, 'rgba(70,74,78,0.10)')
    grad.addColorStop(1, 'rgba(70,74,78,0)')
    g.fillStyle = grad
    g.fillRect(x, y, 1.5 + r() * 3, 180)
  }
  // 칠한 군함 외판은 용접선이 거의 안 보인다: 색 이음선은 아주 옅게, 판 크기는 2m(한 장 4m에 2×2)
  g.strokeStyle = 'rgba(80,86,92,0.035)'
  g.lineWidth = 2
  const step = N / 2
  for (let i = 0; i <= 2; i += 1) {
    g.beginPath()
    g.moveTo(0, i * step)
    g.lineTo(N, i * step)
    g.stroke()
  }
  for (let i = 0; i <= 2; i += 1) {
    const off = i % 2 ? step / 2 : 0
    for (let j = 0; j < 2; j += 1) {
      g.beginPath()
      g.moveTo(j * step + off, i * step)
      g.lineTo(j * step + off, (i + 1) * step)
      g.stroke()
    }
  }
  const hgt = canvas(N, N)
  const hg = hgt.getContext('2d')
  hg.fillStyle = '#808080'
  hg.fillRect(0, 0, N, N)
  hg.strokeStyle = '#727272'
  hg.lineWidth = 2.5
  hg.filter = 'blur(1.5px)'
  for (let i = 0; i <= 2; i += 1) {
    hg.beginPath()
    hg.moveTo(0, i * step)
    hg.lineTo(N, i * step)
    hg.stroke()
  }
  for (let i = 0; i <= 2; i += 1) {
    const off = i % 2 ? step / 2 : 0
    for (let j = 0; j < 2; j += 1) {
      hg.beginPath()
      hg.moveTo(j * step + off, i * step)
      hg.lineTo(j * step + off, (i + 1) * step)
      hg.stroke()
    }
  }
  // 판의 미세한 찌그러짐(오일 캔닝)
  for (let i = 0; i < 60; i += 1) {
    const x = r() * N
    const y = r() * N
    const rad = 30 + r() * 60
    const gr = hg.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, `rgba(${r() < 0.5 ? '150,150,150' : '100,100,100'},0.25)`)
    gr.addColorStop(1, 'rgba(128,128,128,0)')
    hg.fillStyle = gr
    hg.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  const res = { map: toTex(col), normal: normalFromHeight(hgt, 1.6) }
  texCache.set('plate', res)
  return res
}

/**
 * 외판 텍스처(전장 L, 높이 vMin~vMax를 0~1로): 선저 붉은 방오도료, 검은 수선 띠, 회색 외판,
 * 늑골 간격 판 이음, 닻·배수구 아래 녹물 자국, 수선 근처 때.
 */
export function hullMaps({ L, vMin, vMax, boot = [-0.5, 0.9], red = '#7c2b26', grey = '#8d969c', seed = 3 }) {
  const key = `hull|${L}|${vMin}|${vMax}|${boot}|${red}|${grey}`
  if (texCache.has(key)) return texCache.get(key)
  const W = 2048
  const H = 512
  const r = rng(seed)
  const vy = (y) => H - ((y - vMin) / (vMax - vMin)) * H // 캔버스 y(위가 0)
  const px = (x) => (x / L) * W
  const c = canvas(W, H)
  const g = c.getContext('2d')
  g.fillStyle = grey
  g.fillRect(0, 0, W, H)
  g.fillStyle = red
  g.fillRect(0, vy(boot[0]), W, H)
  g.fillStyle = '#1f2326'
  g.fillRect(0, vy(boot[1]), W, vy(boot[0]) - vy(boot[1]))
  // 얼룩
  for (let i = 0; i < 260; i += 1) {
    const x = r() * W
    const y = r() * H
    const rad = 20 + r() * 80
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, `rgba(${r() < 0.6 ? '60,64,68' : '255,255,255'},${0.025 + r() * 0.03})`)
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // 늑골 판 이음(세로)·수평 이음
  // 늑골(프레임) 자국은 아주 옅게(용접 열변형으로 살짝 비치는 정도), 판 이음은 높이맵에서
  g.strokeStyle = 'rgba(40,46,52,0.04)'
  g.lineWidth = 1.4
  for (const yy of [2.6, 5.2, 7.8, 10.4]) {
    g.beginPath()
    g.moveTo(0, vy(yy))
    g.lineTo(W, vy(yy))
    g.stroke()
  }
  // 녹물·배수 자국(세로로 흘러내림)
  for (let i = 0; i < 70; i += 1) {
    const x = r() * W
    const y0 = vy(3 + r() * 7)
    const len = 30 + r() * 120
    const gr = g.createLinearGradient(0, y0, 0, y0 + len)
    const rust = r() < 0.35
    gr.addColorStop(0, rust ? 'rgba(120,70,40,0.22)' : 'rgba(50,55,60,0.16)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(x, y0, 2 + r() * 5, len)
  }
  // 수선 바로 위 물때
  const wl = g.createLinearGradient(0, vy(1.8), 0, vy(boot[1]))
  wl.addColorStop(0, 'rgba(60,64,60,0)')
  wl.addColorStop(1, 'rgba(60,64,60,0.25)')
  g.fillStyle = wl
  g.fillRect(0, vy(1.8), W, vy(boot[1]) - vy(1.8))
  // 높이맵(이음선만)
  const hc = canvas(W / 2, H / 2)
  const hg = hc.getContext('2d')
  hg.fillStyle = '#808080'
  hg.fillRect(0, 0, W / 2, H / 2)
  // 용접 이음선: 실제 외판처럼 띠(strake) 높이 약 2.6m, 맞대기 이음은 약 9.6m 간격으로 엇갈림. 부드러운(흐린) 얕은 홈
  hg.strokeStyle = '#6e6e6e'
  hg.lineWidth = 2
  hg.filter = 'blur(1px)'
  const strakes = [-3.6, -1.8, 0.8, 2.6, 5.2, 7.8, 10.4, 13]
  for (let k = 0; k < strakes.length - 1; k += 1) {
    for (let x = (k % 2) * 4.8; x < L; x += 9.6) {
      hg.beginPath()
      hg.moveTo(px(x) / 2, vy(strakes[k + 1]) / 2)
      hg.lineTo(px(x) / 2, vy(strakes[k]) / 2)
      hg.stroke()
    }
  }
  for (const yy of [2.6, 5.2, 7.8, 10.4, -1.8, -3.6]) {
    hg.beginPath()
    hg.moveTo(0, vy(yy) / 2)
    hg.lineTo(W / 2, vy(yy) / 2)
    hg.stroke()
  }
  const map = toTex(c, true, false)
  const normal = normalFromHeight(hc, 1.2)
  normal.wrapS = normal.wrapT = THREE.ClampToEdgeWrapping
  const res = { map, normal }
  texCache.set(key, res)
  return res
}

/** 미끄럼 방지 갑판(4m 타일): 짙은 회색 거친 면 + 흰 보행선 흔적 */
function deckMaps() {
  if (texCache.has('deck')) return texCache.get('deck')
  const N = 512
  const r = rng(11)
  const c = canvas(N, N)
  const g = c.getContext('2d')
  g.fillStyle = '#5a6066'
  g.fillRect(0, 0, N, N)
  for (let i = 0; i < 26000; i += 1) {
    const v = 70 + r() * 40
    g.fillStyle = `rgba(${v},${v + 4},${v + 8},0.35)`
    g.fillRect(r() * N, r() * N, 1.5, 1.5)
  }
  for (let i = 0; i < 70; i += 1) {
    g.fillStyle = `rgba(${r() < 0.5 ? '30,32,34' : '150,150,145'},${0.04 + r() * 0.05})`
    const s = 20 + r() * 80
    g.beginPath()
    g.ellipse(r() * N, r() * N, s, s * 0.5, r() * 3, 0, Math.PI * 2)
    g.fill()
  }
  const hc = canvas(N, N)
  const hg = hc.getContext('2d')
  hg.fillStyle = '#808080'
  hg.fillRect(0, 0, N, N)
  for (let i = 0; i < 30000; i += 1) {
    const v = 100 + r() * 60
    hg.fillStyle = `rgb(${v},${v},${v})`
    hg.fillRect(r() * N, r() * N, 1.5, 1.5)
  }
  const res = { map: toTex(c), normal: normalFromHeight(hc, 2.5) }
  texCache.set('deck', res)
  return res
}

function cellsTexture(cols, rows) {
  const key = `vls|${cols}|${rows}`
  if (texCache.has(key)) return texCache.get(key)
  const S = 64
  const c = canvas(cols * S, rows * S)
  const g = c.getContext('2d')
  g.fillStyle = '#4c535a'
  g.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const x = i * S
      const y = j * S
      g.fillStyle = '#6f777e'
      g.fillRect(x + 4, y + 4, S - 8, S - 8)
      g.strokeStyle = '#262a2e'
      g.lineWidth = 3
      g.strokeRect(x + 4, y + 4, S - 8, S - 8)
      // 해치 경첩·배기 덮개
      g.fillStyle = '#5a6168'
      g.fillRect(x + 10, y + 10, S - 20, S - 30)
      g.fillStyle = '#353a3f'
      g.fillRect(x + 22, y + S - 18, S - 44, 6)
    }
  }
  // 모듈(8셀) 경계
  g.strokeStyle = '#1d2024'
  g.lineWidth = 5
  for (let i = 0; i <= cols; i += 2) {
    g.beginPath()
    g.moveTo(i * S, 0)
    g.lineTo(i * S, c.height)
    g.stroke()
  }
  for (let j = 0; j <= rows; j += 4) {
    g.beginPath()
    g.moveTo(0, j * S)
    g.lineTo(c.width, j * S)
    g.stroke()
  }
  const t = toTex(c, true, false)
  texCache.set(key, t)
  return t
}

function windowsTexture() {
  if (texCache.has('win')) return texCache.get('win')
  // 한 장 = 창 1.6m: 가는 창틀(도장색에 가까운 회색) + 검은 고무 패킹 + 하늘이 비치는 유리(위 밝음 → 아래 어두움) + 사선 반사
  const c = canvas(512, 128)
  const g = c.getContext('2d')
  g.fillStyle = '#868f95'
  g.fillRect(0, 0, 512, 128)
  for (const x0 of [6, 262]) {
    const w = 244
    g.fillStyle = '#1a2025'
    g.fillRect(x0, 10, w, 108)
    const gr = g.createLinearGradient(0, 14, 0, 114)
    gr.addColorStop(0, '#9fb3bf')
    gr.addColorStop(0.18, '#5d7383')
    gr.addColorStop(0.5, '#22333e')
    gr.addColorStop(1, '#0c1419')
    g.fillStyle = gr
    g.fillRect(x0 + 4, 14, w - 8, 100)
    g.save()
    g.beginPath()
    g.rect(x0 + 4, 14, w - 8, 100)
    g.clip()
    g.fillStyle = 'rgba(220,236,248,0.16)'
    g.beginPath()
    g.moveTo(x0 + 40, 14)
    g.lineTo(x0 + 110, 14)
    g.lineTo(x0 + 60, 114)
    g.lineTo(x0 - 10, 114)
    g.fill()
    g.fillStyle = 'rgba(220,236,248,0.08)'
    g.beginPath()
    g.moveTo(x0 + 130, 14)
    g.lineTo(x0 + 150, 14)
    g.lineTo(x0 + 100, 114)
    g.lineTo(x0 + 80, 114)
    g.fill()
    // 와이퍼 자국(반원 호)
    g.strokeStyle = 'rgba(180,200,210,0.10)'
    g.lineWidth = 3
    g.beginPath()
    g.arc(x0 + w / 2, 114, 80, Math.PI * 1.1, Math.PI * 1.9)
    g.stroke()
    g.restore()
  }
  const t = toTex(c, true, true)
  texCache.set('win', t)
  return t
}

function paneTexture() {
  if (texCache.has('pane')) return texCache.get('pane')
  const c = canvas(128, 128)
  const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 0, 128)
  gr.addColorStop(0, '#a6b9c4')
  gr.addColorStop(0.2, '#5f7584')
  gr.addColorStop(0.55, '#22333e')
  gr.addColorStop(1, '#0b1318')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = 'rgba(225,240,250,0.15)'
  g.beginPath()
  g.moveTo(20, 0)
  g.lineTo(58, 0)
  g.lineTo(28, 128)
  g.lineTo(-10, 128)
  g.fill()
  g.strokeStyle = '#151a1e'
  g.lineWidth = 6
  g.strokeRect(0, 0, 128, 128)
  const t = toTex(c, true, true)
  texCache.set('pane', t)
  return t
}

function railTexture() {
  if (texCache.has('rail')) return texCache.get('rail')
  const c = canvas(256, 64)
  const g = c.getContext('2d')
  g.clearRect(0, 0, 256, 64)
  g.fillStyle = '#e1e5e8'
  // 기둥(1.2m 간격 → 텍스처 1장 2.4m에 2개)
  for (const x of [4, 132]) g.fillRect(x, 0, 6, 64)
  // 와이어 3줄
  // 위 난간대(굵게, 텍스처 맨 위·맨 아래가 이어져 밉맵에서도 끊기지 않게) + 중간 와이어 2줄
  g.fillRect(0, 0, 256, 6)
  g.fillRect(0, 60, 256, 4)
  for (const y of [22, 42]) g.fillRect(0, y, 256, 3)
  const t = toTex(c, true, true)
  t.anisotropy = 8
  texCache.set('rail', t)
  return t
}

function shutterTexture() {
  if (texCache.has('shutter')) return texCache.get('shutter')
  const c = canvas(128, 128)
  const g = c.getContext('2d')
  g.fillStyle = '#8b949a'
  g.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 6) {
    g.fillStyle = 'rgba(40,46,52,0.35)'
    g.fillRect(0, y, 128, 1.5)
    g.fillStyle = 'rgba(255,255,255,0.12)'
    g.fillRect(0, y + 2, 128, 1)
  }
  const t = toTex(c, true, true)
  texCache.set('shutter', t)
  return t
}

function grilleTexture() {
  if (texCache.has('grille')) return texCache.get('grille')
  const c = canvas(128, 128)
  const g = c.getContext('2d')
  g.fillStyle = '#121416'
  g.fillRect(0, 0, 128, 128)
  g.strokeStyle = '#3b4045'
  g.lineWidth = 2
  for (let i = 0; i <= 128; i += 10) {
    g.beginPath()
    g.moveTo(i, 0)
    g.lineTo(i, 128)
    g.moveTo(0, i)
    g.lineTo(128, i)
    g.stroke()
  }
  const t = toTex(c, true, true)
  texCache.set('grille', t)
  return t
}

function louverTexture() {
  if (texCache.has('louver')) return texCache.get('louver')
  const c = canvas(64, 64)
  const g = c.getContext('2d')
  g.fillStyle = '#6c757c'
  g.fillRect(0, 0, 64, 64)
  for (let y = 0; y < 64; y += 8) {
    g.fillStyle = '#2f3438'
    g.fillRect(0, y + 4, 64, 3)
    g.fillStyle = '#9aa3aa'
    g.fillRect(0, y + 2, 64, 1)
  }
  const t = toTex(c, true, true)
  texCache.set('louver', t)
  return t
}

function arrayFaceTexture() {
  if (texCache.has('array')) return texCache.get('array')
  const N = 256
  const c = canvas(N, N)
  const g = c.getContext('2d')
  g.fillStyle = '#5d666d'
  g.fillRect(0, 0, N, N)
  g.strokeStyle = 'rgba(30,34,38,0.35)'
  g.lineWidth = 1
  for (let i = 0; i <= N; i += 16) {
    g.beginPath()
    g.moveTo(i, 0)
    g.lineTo(i, N)
    g.moveTo(0, i)
    g.lineTo(N, i)
    g.stroke()
  }
  const t = toTex(c, true, true)
  texCache.set('array', t)
  return t
}

/** 비행갑판: 짙은 미끄럼 방지 면 + 착함 원·중심선·정렬선·경계선·계류점 */
export function flightDeckTexture(len, wid) {
  const key = `pad|${len}|${wid}`
  if (texCache.has(key)) return texCache.get(key)
  const ppm = 24
  const W = Math.round(len * ppm)
  const H = Math.round(wid * ppm)
  const c = canvas(W, H)
  const g = c.getContext('2d')
  const r = rng(5)
  g.fillStyle = '#4c5157'
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < W * H * 0.02; i += 1) {
    const v = 60 + r() * 40
    g.fillStyle = `rgba(${v},${v + 3},${v + 6},0.5)`
    g.fillRect(r() * W, r() * H, 1.5, 1.5)
  }
  // 계류점 격자
  g.fillStyle = '#2a2e32'
  for (let x = ppm * 1.5; x < W; x += ppm * 2.2) for (let y = ppm * 1.2; y < H; y += ppm * 2.2) {
    g.beginPath()
    g.arc(x, y, 3, 0, Math.PI * 2)
    g.fill()
  }
  // 경계선(흰 실선)
  g.strokeStyle = '#eceae2'
  g.lineWidth = ppm * 0.25
  g.strokeRect(ppm * 0.6, ppm * 0.6, W - ppm * 1.2, H - ppm * 1.2)
  // 중심선(노랑 점선, 선수 방향 = +u)
  g.strokeStyle = '#e6c24a'
  g.lineWidth = ppm * 0.25
  g.setLineDash([ppm * 1.6, ppm * 1.0])
  g.beginPath()
  g.moveTo(0, H / 2)
  g.lineTo(W, H / 2)
  g.stroke()
  g.setLineDash([])
  // 착함 원(노랑)과 정렬 가로선(흰)
  const cx = W * 0.58
  g.strokeStyle = '#e6c24a'
  g.lineWidth = ppm * 0.3
  g.beginPath()
  g.arc(cx, H / 2, Math.min(H * 0.36, ppm * 5), 0, Math.PI * 2)
  g.stroke()
  g.strokeStyle = '#eceae2'
  g.lineWidth = ppm * 0.4
  g.beginPath()
  g.moveTo(cx, ppm * 1.2)
  g.lineTo(cx, H - ppm * 1.2)
  g.stroke()
  // 앞쪽 정지선
  g.strokeStyle = '#d8423a'
  g.lineWidth = ppm * 0.3
  g.beginPath()
  g.moveTo(W - ppm * 2, ppm * 1.2)
  g.lineTo(W - ppm * 2, H - ppm * 1.2)
  g.stroke()
  const t = toTex(c, true, false)
  texCache.set(key, t)
  return t
}

// ── 재질 ─────────────────────────────────────────────
/**
 * 풍화 셰이더(절차적, 해상도 무관): 모형 좌표(m) 기준 잡음으로
 *  - 수직 벽: 빗물·배수 자국(세로 줄), 드문 녹물 번짐, 거칠기 얼룩
 *  - 수평 면: 때·소금 얼룩
 *  - 수선 근처(hull=true): 물때 띠
 * 모델이 게임에서 축소돼도 같은 크기로 보이도록 모델 행렬의 배율로 나눈다.
 */
const WEATHER_GLSL = `
varying vec3 vWxPos;
varying vec3 vWxNrm;
float wxHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wxNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wxHash(i), wxHash(i + vec2(1.0, 0.0)), u.x), mix(wxHash(i + vec2(0.0, 1.0)), wxHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`
export function weathered(material, { strength = 1, hull = false } = {}) {
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWxPos;\nvarying vec3 vWxNrm;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  float wxSc = max(length(modelMatrix[0].xyz), 1e-4);
  vWxPos = (modelMatrix * vec4(transformed, 1.0)).xyz / wxSc;
  vWxNrm = normalize(mat3(modelMatrix) * objectNormal);`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + WEATHER_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 wp = vWxPos;
    vec3 wn = normalize(vWxNrm);
    float vert = 1.0 - abs(wn.y);
    float u = dot(wp.xz, normalize(vec2(-wn.z, wn.x) + 1e-5));
    float s1 = wxNoise(vec2(u * 2.3, wp.y * 0.18));
    float s2 = wxNoise(vec2(u * 8.0, wp.y * 0.55));
    float streak = smoothstep(0.5, 0.95, s1 * 0.55 + s2 * 0.45);
    float rs = smoothstep(0.80, 0.97, wxNoise(vec2(u * 0.9 + 17.0, wp.y * 0.07 + 3.0)));
    float rr = rs * smoothstep(0.45, 1.0, wxNoise(vec2(u * 11.0, wp.y * 0.35)));
    float W = ${strength.toFixed(2)};
    diffuseColor.rgb *= 1.0 - W * 0.11 * streak * vert;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.62, 0.42), W * 0.55 * rr * vert);
    float gb = wxNoise(wp.xz * 0.3) * 0.6 + wxNoise(wp.xz * 1.9) * 0.4;
    diffuseColor.rgb *= 1.0 - W * 0.09 * (1.0 - vert) * gb;
    ${hull ? `float wl = smoothstep(2.2, 0.95, wp.y) * step(0.95, wp.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.8, 0.74), W * 0.35 * wl * (0.6 + 0.4 * s1));` : ''}
    wxStreak = streak * vert;
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + ${strength.toFixed(2)} * (0.14 * wxStreak - 0.05), 0.05, 1.0);`)
      .replace('void main() {', 'void main() {\n  float wxStreak = 0.0;')
  }
  material.customProgramCacheKey = () => `wx|${strength}|${hull}`
  return material
}

const matCache = new Map()
/** 도장면(판 이음·얼룩·노멀맵 + 정점 AO) */
export function paint(color, opts = {}) {
  const k = `paint|${color}|${JSON.stringify(opts)}`
  if (!matCache.has(k)) {
    const p = plateMaps()
    matCache.set(k, weathered(new THREE.MeshStandardMaterial({ color, map: p.map, normalMap: p.normal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.58, metalness: 0.04, vertexColors: true, ...opts })))
  }
  return matCache.get(k)
}
export function solid(color, opts = {}) {
  const k = `solid|${color}|${JSON.stringify(opts)}`
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...opts }))
  return matCache.get(k)
}
export function deckMat(color = '#ffffff') {
  const k = `deck|${color}`
  if (!matCache.has(k)) {
    const d = deckMaps()
    matCache.set(k, new THREE.MeshStandardMaterial({ color, map: d.map, normalMap: d.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.92, metalness: 0 }))
  }
  return matCache.get(k)
}
export const M = {
  dark: () => solid('#2c3237', { roughness: 0.6 }),
  black: () => solid('#16191c', { roughness: 0.8 }),
  white: () => solid('#e9ecec', { roughness: 0.42 }),
  radome: () => solid('#f1f2ee', { roughness: 0.35 }),
  glass: () => solid('#0d1a22', { roughness: 0.08, metalness: 0.6 }),
  trim: () => solid('#737c82', { roughness: 0.6 }),
  bronze: () => solid('#b08a4a', { roughness: 0.32, metalness: 0.9 }),
  steel: () => solid('#8a9298', { roughness: 0.35, metalness: 0.7 }),
  rubber: () => solid('#24272a', { roughness: 0.9 }),
  orange: () => solid('#e8792a', { roughness: 0.6 }),
  red: () => solid('#7c2b26', { roughness: 0.7 }),
  window: () => {
    if (!matCache.has('windowMat')) matCache.set('windowMat', new THREE.MeshStandardMaterial({ map: windowsTexture(), roughness: 0.12, metalness: 0.3 }))
    return matCache.get('windowMat')
  },
  pane: () => {
    if (!matCache.has('paneMat')) matCache.set('paneMat', new THREE.MeshStandardMaterial({ map: paneTexture(), roughness: 0.08, metalness: 0.35 }))
    return matCache.get('paneMat')
  },
  rail: () => {
    if (!matCache.has('railMat')) matCache.set('railMat', new THREE.MeshStandardMaterial({ map: railTexture(), alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.2 }))
    return matCache.get('railMat')
  },
  shutter: (color) => {
    const k = `shutter|${color}`
    if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, map: shutterTexture(), roughness: 0.6 }))
    return matCache.get(k)
  },
  grille: () => {
    if (!matCache.has('grilleMat')) matCache.set('grilleMat', new THREE.MeshStandardMaterial({ map: grilleTexture(), roughness: 0.9 }))
    return matCache.get('grilleMat')
  },
  louver: () => {
    if (!matCache.has('louverMat')) matCache.set('louverMat', new THREE.MeshStandardMaterial({ map: louverTexture(), roughness: 0.6 }))
    return matCache.get('louverMat')
  },
  array: (color) => {
    const k = `array|${color}`
    if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, map: arrayFaceTexture(), roughness: 0.48, metalness: 0.15 }))
    return matCache.get(k)
  },
  cells: (cols, rows) => {
    const k = `cells|${cols}|${rows}`
    if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ map: cellsTexture(cols, rows), roughness: 0.7, metalness: 0.1 }))
    return matCache.get(k)
  },
}

// ── 기하 도우미 ───────────────────────────────────────
export function put(group, geo, material, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, material)
  m.position.set(x, y, z)
  m.castShadow = cast
  m.receiveShadow = true
  group.add(m)
  return m
}

/** 정점 AO: y0(구조물 밑동)에서 fall m 위까지 어둡게, 꼭대기 모서리는 살짝 밝게 */
export function bakeAO(geo, y0, fall = 1.6, depth = 0.38) {
  const p = geo.attributes.position
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i += 1) {
    const h = p.getY(i) - y0
    const k = 1 - depth * Math.pow(Math.max(0, 1 - h / fall), 1.6)
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return geo
}
export function whiteColors(geo) {
  const n = geo.attributes.position.count
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
  return geo
}

/** 볼록 다각형([x,z] 반시계, 위에서 봄)을 변마다 d[i]만큼 안으로 민다 */
export function offsetPoly(poly, d) {
  const n = poly.length
  const lines = []
  for (let i = 0; i < n; i += 1) {
    const [x0, z0] = poly[i]
    const [x1, z1] = poly[(i + 1) % n]
    const dx = x1 - x0
    const dz = z1 - z0
    const len = Math.hypot(dx, dz) || 1
    // 반시계(위에서 x→오른쪽, z→아래?)를 일반화: 중심 쪽 법선을 고른다
    let nx = -dz / len
    let nz = dx / len
    const cx = poly.reduce((s, p) => s + p[0], 0) / n
    const cz = poly.reduce((s, p) => s + p[1], 0) / n
    if ((cx - x0) * nx + (cz - z0) * nz < 0) {
      nx = -nx
      nz = -nz
    }
    const di = Array.isArray(d) ? d[i] : d
    lines.push({ px: x0 + nx * di, pz: z0 + nz * di, dx, dz })
  }
  const out = []
  for (let i = 0; i < n; i += 1) {
    const a = lines[(i + n - 1) % n]
    const b = lines[i]
    const den = a.dx * b.dz - a.dz * b.dx
    if (Math.abs(den) < 1e-9) {
      out.push([b.px, b.pz])
      continue
    }
    const t = ((b.px - a.px) * b.dz - (b.pz - a.pz) * b.dx) / den
    out.push([a.px + a.dx * t, a.pz + a.dz * t])
  }
  return out
}

/**
 * 경사 벽 구조물: 바닥 다각형 bottom, 윗면 다각형 top(같은 꼭짓점 수), 높이 y0→y1.
 * 면마다 평평한 법선, 벽 UV는 둘레 길이/높이(m/4), 정점 AO 포함.
 */
export function frustum(bottom, top, y0, y1, { cap = true, ao = true, base = true } = {}) {
  const pos = []
  const uv = []
  const n = bottom.length
  let run = 0
  const S = 4
  for (let i = 0; i < n; i += 1) {
    const b0 = bottom[i]
    const b1 = bottom[(i + 1) % n]
    const t0 = top[i]
    const t1 = top[(i + 1) % n]
    const len = Math.hypot(b1[0] - b0[0], b1[1] - b0[1])
    const quad = [
      [b0[0], y0, b0[1], run, y0],
      [b1[0], y0, b1[1], run + len, y0],
      [t1[0], y1, t1[1], run + len, y1],
      [t0[0], y1, t0[1], run, y1],
    ]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(quad[k][0], quad[k][1], quad[k][2])
      uv.push(quad[k][3] / S, quad[k][4] / S)
    }
    run += len
  }
  const capPoly = (poly, y, up) => {
    const contour = poly.map(([x, z]) => new THREE.Vector2(x, z))
    const tris = THREE.ShapeUtils.triangulateShape(contour, [])
    for (const t of tris) {
      const order = up ? t : [t[0], t[2], t[1]]
      for (const k of order) {
        pos.push(poly[k][0], y, poly[k][1])
        uv.push(poly[k][0] / S, poly[k][1] / S)
      }
    }
  }
  if (cap) capPoly(top, y1, true)
  if (base) capPoly(bottom, y0, false)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  // 감기 방향을 법선이 바깥을 보도록 고정
  fixOutward(g, bottom, top, y0, y1)
  if (ao) bakeAO(g, y0)
  else whiteColors(g)
  return g
}
function fixOutward(g, bottom, top, y0, y1) {
  const p = g.attributes.position
  const nrm = g.attributes.normal
  const cx = (bottom.reduce((s, q) => s + q[0], 0) + top.reduce((s, q) => s + q[0], 0)) / (bottom.length + top.length)
  const cz = (bottom.reduce((s, q) => s + q[1], 0) + top.reduce((s, q) => s + q[1], 0)) / (bottom.length + top.length)
  const cy = (y0 + y1) / 2
  for (let i = 0; i < p.count; i += 3) {
    const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3
    const my = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3
    const mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3
    const dot = (mx - cx) * nrm.getX(i) + (my - cy) * nrm.getY(i) + (mz - cz) * nrm.getZ(i)
    if (dot < 0) {
      // 두 번째·세 번째 정점 교환
      for (const attr of [p, nrm, g.attributes.uv]) {
        const s = attr.itemSize
        for (let c = 0; c < s; c += 1) {
          const a = attr.array[(i + 1) * s + c]
          attr.array[(i + 1) * s + c] = attr.array[(i + 2) * s + c]
          attr.array[(i + 2) * s + c] = a
        }
      }
      for (let k = 0; k < 3; k += 1) nrm.setXYZ(i + k, -nrm.getX(i + k), -nrm.getY(i + k), -nrm.getZ(i + k))
    }
  }
}


/**
 * 밑동 필릿: 벽(poly, 기울기 slope)이 바닥(y = yAt 또는 yAt(x, z))과 만나는 모서리를 반지름 r의 오목한 곡면으로 잇는다.
 * 매끈한 법선 + 아래로 갈수록 어두운 접촉 그림자(정점 색).
 */
export function fillet(poly, yAt, slope = 0, r = 0.35, steps = 4) {
  const n = poly.length
  const yf = typeof yAt === 'function' ? yAt : () => yAt
  const sl = Array.isArray(slope) ? slope : poly.map(() => slope)
  const pos = []
  const col = []
  const uv = []
  let run = [0]
  for (let i = 1; i <= n; i += 1) run.push(run[i - 1] + Math.hypot(poly[i % n][0] - poly[i - 1][0], poly[i % n][1] - poly[i - 1][1]))
  for (let k = 0; k <= steps; k += 1) {
    const th = (k / steps) * Math.PI / 2
    const o = r * (1 - Math.sin(th))
    const u = r * (1 - Math.cos(th))
    const ring = offsetPoly(poly, sl.map((q) => q * u - o))
    for (let i = 0; i <= n; i += 1) {
      const [x, z] = ring[i % n]
      const [bx, bz] = poly[i % n]
      pos.push(x, yf(bx, bz) + u, z)
      const c = 0.72 + 0.28 * (k / steps)
      col.push(c, c, c)
      uv.push(run[i] / 4, u / 4)
    }
  }
  const idx = []
  const w = n + 1
  for (let k = 0; k < steps; k += 1) for (let i = 0; i < n; i += 1) {
    const a = k * w + i
    idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // 법선이 위·바깥을 보도록(첫 링 법선이 아래면 뒤집기)
  if (g.attributes.normal.getY(0) < 0) {
    for (let q = 0; q < idx.length; q += 3) [idx[q + 1], idx[q + 2]] = [idx[q + 2], idx[q + 1]]
    g.setIndex(idx)
    g.computeVertexNormals()
  }
  return g.toNonIndexed()
}

/** 모서리를 깎은 직사각형(앞 x1, 뒤 x0, 반폭 hz) */
export function chamferRect(x0, x1, hz, cf = 0, ca = 0, hzFront = hz) {
  return [
    [x0 + ca, -hz],
    [x1 - cf, -hzFront],
    [x1, -hzFront + cf],
    [x1, hzFront - cf],
    [x1 - cf, hzFront],
    [x0 + ca, hz],
    [x0, hz - ca],
    [x0, -hz + ca],
  ]
}

/** 바닥 다각형을 높이 h만큼 세운 경사벽 블록(벽마다 기울기 slope[i] = 수평 후퇴 / 높이) */
export function block(poly, y0, h, slope = 0.12, opts) {
  const d = Array.isArray(slope) ? slope.map((s) => s * h) : slope * h
  return frustum(poly, offsetPoly(poly, d), y0, y0 + h, opts)
}

/** 원통·원뿔(옆에서 본 반경 프로파일)을 회전 — 마스트·포신 등 */
export function lathe(profile, seg = 16) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), seg)
  return whiteColors(g)
}
export function box(w, h, d) {
  return whiteColors(new THREE.BoxGeometry(w, h, d))
}
export function cyl(rt, rb, h, seg = 12) {
  return whiteColors(new THREE.CylinderGeometry(rt, rb, h, seg))
}
/** p→q를 잇는 원통 막대 */
export function rod(group, p, q, r, material, seg = 6) {
  const d = new THREE.Vector3().subVectors(q, p)
  const m = new THREE.Mesh(cyl(r, r, d.length(), seg), material)
  m.position.copy(p).addScaledVector(d, 0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  m.castShadow = true
  group.add(m)
  return m
}

/** 난간: 점 목록(갑판 가장자리)을 따라 알파 텍스처 띠(높이 1.05m) */
export function railing(group, pts, h = 1.05) {
  const pos = []
  const uv = []
  let run = 0
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i]
    const b = pts[i + 1]
    const len = a.distanceTo(b)
    const q = [
      [a.x, a.y, a.z, run, 0],
      [b.x, b.y, b.z, run + len, 0],
      [b.x, b.y + h, b.z, run + len, 1],
      [a.x, a.y + h, a.z, run, 1],
    ]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(q[k][0], q[k][1], q[k][2])
      uv.push(q[k][3] / 2.4, q[k][4])
    }
    // 위 난간대: 위를 향한 얇은 띠(위에서 내려다볼 때 끊기지 않는 선) — 텍스처의 불투명한 줄을 쓴다
    const dx = (b.x - a.x) / (len || 1)
    const dz = (b.z - a.z) / (len || 1)
    const ox = -dz * 0.03
    const oz = dx * 0.03
    const vTop = 0.98
    const t = [
      [a.x - ox, a.y + h, a.z - oz, run],
      [b.x - ox, b.y + h, b.z - oz, run + len],
      [b.x + ox, b.y + h, b.z + oz, run + len],
      [a.x + ox, a.y + h, a.z + oz, run],
    ]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(t[k][0], t[k][1], t[k][2])
      uv.push(t[k][3] / 2.4, vTop)
    }
    run += len
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  const m = put(group, g, M.rail(), 0, 0, 0, false)
  return m
}
/** 구조물 지붕 둘레 난간(다각형) */
export function railPoly(group, poly, y, h = 1.0, skip = []) {
  for (let i = 0; i < poly.length; i += 1) {
    if (skip.includes(i)) continue
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    railing(group, [new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1])], h)
  }
}

// ── 장비 ─────────────────────────────────────────────
/** 스텔스형 함포(각진 포탑 + 긴 포신 + 포구) */
export function navalGun(grey, scale = 1) {
  // 127mm급 스텔스 포탑 일반형(공개 사진): 낮은 원형 받침 → 앞이 쐐기처럼 깎인 다면 차폐판 → 포구 쪽 고무 덮개(부트) → 긴 포신(62구경)
  const g = new THREE.Group()
  g.name = 'gun' // 다른 게임(강철과 하늘)이 포탑을 돌리고 발사 위치를 찾는 표식
  const p = paint(grey)
  const s = scale
  put(g, cyl(2.55 * s, 2.75 * s, 0.55 * s, 28), p, 0, 0.27 * s, 0)
  put(g, cyl(2.6 * s, 2.6 * s, 0.08 * s, 28), M.dark(), 0, 0.57 * s, 0)
  const base = [
    [-3.3 * s, -2.1 * s], [0.6 * s, -2.1 * s], [3.2 * s, -0.8 * s], [3.2 * s, 0.8 * s], [0.6 * s, 2.1 * s], [-3.3 * s, 2.1 * s], [-3.7 * s, 1.5 * s], [-3.7 * s, -1.5 * s],
  ]
  const top = [
    [-2.9 * s, -1.25 * s], [0.0 * s, -1.25 * s], [1.3 * s, -0.55 * s], [1.3 * s, 0.55 * s], [0.0 * s, 1.25 * s], [-2.9 * s, 1.25 * s], [-3.3 * s, 0.85 * s], [-3.3 * s, -0.85 * s],
  ]
  put(g, frustum(base, top, 0.6 * s, 2.45 * s, { ao: false }), p)
  put(g, fillet(base, 0.6 * s, 0, 0.12 * s), p, 0, 0, 0, false)
  // 차폐판 이음 띠·윗면 해치·환기구·뒤 출입문
  put(g, frustum(top.map(([x, z]) => [x * 1.01, z * 1.02]), top, 2.45 * s, 2.52 * s, { ao: false }), p)
  put(g, box(1.1 * s, 0.12 * s, 0.9 * s), M.dark(), -1.6 * s, 2.55 * s, 0.4 * s)
  put(g, box(0.5 * s, 0.18 * s, 0.4 * s), M.dark(), -2.5 * s, 2.58 * s, -0.5 * s)
  const door = put(g, box(0.06 * s, 1.1 * s, 0.7 * s), M.dark(), -3.52 * s, 1.35 * s, 0)
  door.rotation.z = 0.05
  // 포 부트(포구 덮개, 짙은 고무)
  const boot = put(g, lathe([[0.62 * s, 0], [0.58 * s, 0.25 * s], [0.45 * s, 0.6 * s], [0.34 * s, 0.85 * s]], 16), M.rubber(), 2.45 * s, 1.55 * s, 0)
  boot.rotation.z = -Math.PI / 2 + 0.07
  const barrel = new THREE.Group()
  put(barrel, cyl(0.3 * s, 0.34 * s, 1.6 * s, 16), M.steel(), 0, 0.8 * s, 0)
  put(barrel, cyl(0.16 * s, 0.22 * s, 6.6 * s, 16), M.steel(), 0, 4.9 * s, 0)
  put(barrel, cyl(0.19 * s, 0.17 * s, 0.7 * s, 16), M.steel(), 0, 8.5 * s, 0)
  put(barrel, cyl(0.1 * s, 0.1 * s, 0.05 * s, 12), M.black(), 0, 8.86 * s, 0)
  barrel.rotation.z = -Math.PI / 2 + 0.07
  barrel.position.set(2.9 * s, 1.52 * s, 0)
  barrel.name = 'barrel'
  barrel.userData.len = 8.9 * s
  g.add(barrel)
  return g
}

/** 수직발사관 묶음(갑판에 묻힘): cols × rows 셀 */
export function vls(cols, rows, cell = 1.0) {
  const g = new THREE.Group()
  // 전투 지도에서 발사 덮개를 열 수 있게 위치·크기를 남긴다(world.js가 병합 전에 읽음)
  g.name = 'vls'
  g.userData.vls = { cols, rows, cell }
  const w = cols * cell
  const d = rows * cell
  put(g, box(w + 0.6, 0.35, d + 0.6), solid('#4a5157', { roughness: 0.7 }), 0, 0.17, 0)
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.cells(cols, rows))
  top.rotation.x = -Math.PI / 2
  top.position.y = 0.36
  top.receiveShadow = true
  g.add(top)
  return g
}

/** 근접 방어 유도탄 발사기(상자형 21셀, 일반형) */
export function ramLauncher() {
  // RAM 21셀형(공개 사진 일반형): 원통 받침 → 고각 받침대 → 앞이 둥근 21관 발사기 상자(앞면 3줄×7) + 양옆 유도 안테나
  const g = new THREE.Group()
  g.name = 'ram' // 다른 게임(강철과 하늘)이 포탑을 돌리고 발사 위치를 찾는 표식
  const w = M.white()
  put(g, cyl(1.4, 1.7, 0.9, 24), w, 0, 0.45, 0)
  put(g, cyl(1.2, 1.3, 0.5, 24), w, 0, 1.15, 0)
  for (const z of [-1.0, 1.0]) put(g, box(1.2, 1.6, 0.25), w, 0, 2.0, z)
  const head = new THREE.Group()
  put(head, box(3.0, 1.55, 1.75), w)
  // 앞면(오목하게 들어간 관 입구판)
  put(head, box(0.12, 1.35, 1.55), M.dark(), 1.52, 0, 0)
  const face = new THREE.CircleGeometry(0.095, 12)
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 7; c += 1) {
    const f = put(head, face, M.black(), 1.59, -0.42 + r * 0.42, -0.6 + c * 0.2, false)
    f.rotation.y = Math.PI / 2
  }
  // 옆 유도 안테나(작은 원뿔)
  for (const z of [-1, 1]) {
    const a = put(head, lathe([[0.18, 0], [0.12, 0.5], [0.02, 0.6]], 10), w, 1.3, 0.55, z * 0.95)
    a.rotation.z = -Math.PI / 2
  }
  put(head, box(0.9, 0.4, 0.5), w, -0.7, 0.95, 0.55)
  head.position.set(0.1, 2.75, 0)
  head.rotation.z = 0.28
  g.add(head)
  return g
}

/** 근접 방어 기관포(흰 레이더 돔 + 회전 포신, 일반형) */
export function ciwsGun() {
  // 팰렁스형(공개 사진 일반형): 원통 받침 → 양옆 고각 받침대(요크) → 위 흰 원통 레이더 돔(둥근 머리) → 앞 6연장 포신 덮개 + 아래 탄창 원통 + 옆 광학 센서
  const g = new THREE.Group()
  g.name = 'ciws' // 다른 게임(강철과 하늘)이 포탑을 돌리고 발사 위치를 찾는 표식
  const w = M.white()
  put(g, cyl(1.05, 1.2, 0.9, 24), w, 0, 0.45, 0)
  put(g, cyl(0.95, 1.0, 0.5, 24), w, 0, 1.15, 0)
  for (const z of [-0.75, 0.75]) put(g, box(1.1, 1.1, 0.22), w, 0.1, 1.9, z)
  const head = new THREE.Group()
  // 레이더 돔: 원통 + 반구 머리(뒤쪽으로 살짝 치우침)
  put(head, cyl(0.72, 0.72, 1.3, 24), w, -0.35, 1.35, 0)
  put(head, new THREE.SphereGeometry(0.72, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), w, -0.35, 2.0, 0)
  put(head, box(1.3, 0.75, 1.15), w, 0.05, 0.4, 0)
  // 탄창(포신 아래 큰 원통)
  const drum = put(head, cyl(0.42, 0.42, 1.6, 18), w, 0.0, -0.15, 0)
  drum.rotation.z = Math.PI / 2
  // 포신 덮개(구멍 뚫린 원통) + 포구
  const sh = put(head, cyl(0.24, 0.26, 1.9, 16), w, 1.45, 0.45, 0)
  sh.rotation.z = Math.PI / 2
  for (const x of [1.0, 1.4, 1.8]) {
    const v = put(head, cyl(0.265, 0.265, 0.06, 16), M.dark(), x, 0.45, 0)
    v.rotation.z = Math.PI / 2
  }
  const mz = put(head, cyl(0.2, 0.2, 0.35, 14), M.dark(), 2.55, 0.45, 0)
  mz.rotation.z = Math.PI / 2
  // 옆 적외선 센서 상자
  put(head, box(0.5, 0.35, 0.3), M.dark(), 0.35, 0.95, 0.72)
  head.position.set(0.1, 1.85, 0)
  g.add(head)
  return g
}

/** 골키퍼형 대형 근접 방어(낮고 넓은 포탑 + 위 레이더) */
export function ciwsHeavy() {
  // 골키퍼형(공개 사진 일반형): 넓고 낮은 포탑 + 앞 7연장 포신 + 위 앞쪽 추적 레이더(원통 접시) + 뒤 기둥 위 회전 탐색 레이더
  const g = new THREE.Group()
  g.name = 'ciws' // 다른 게임(강철과 하늘)이 포탑을 돌리고 발사 위치를 찾는 표식
  const w = M.white()
  put(g, cyl(1.9, 2.05, 0.9, 28), w, 0, 0.45, 0)
  put(g, frustum(chamferRect(-2.0, 1.5, 1.45, 0.7, 0.4), chamferRect(-1.8, 1.1, 1.15, 0.5, 0.3), 0.9, 2.5, { ao: false }), w)
  put(g, box(0.9, 1.0, 2.0), w, 1.45, 1.5, 0)
  const sh = put(g, cyl(0.36, 0.4, 2.8, 16), M.dark(), 3.1, 1.55, 0)
  sh.rotation.z = Math.PI / 2 - 0.06
  for (const x of [2.3, 2.9, 3.5]) {
    const r = put(g, cyl(0.42, 0.42, 0.08, 16), w, x, 1.53 + (x - 3.1) * 0.06, 0)
    r.rotation.z = Math.PI / 2 - 0.06
  }
  // 추적 레이더(앞 위, 짧은 원통 + 앞 접시면)
  const tr = put(g, cyl(0.55, 0.6, 0.9, 20), w, 0.4, 3.0, 0)
  tr.rotation.z = Math.PI / 2
  put(g, cyl(0.2, 0.3, 0.6, 12), w, 0.3, 2.6, 0)
  // 탐색 레이더(뒤 기둥 위 가로 막대)
  put(g, cyl(0.16, 0.2, 1.0, 10), w, -1.2, 3.0, 0)
  put(g, box(0.35, 0.55, 2.6), w, -1.2, 3.65, 0)
  put(g, box(0.1, 0.35, 2.4), M.dark(), -1.0, 3.65, 0)
  return g
}

/** 팔각형 면 배열 레이더(테두리 + 안쪽 배열면). +X 방향을 바라봄 */
export function octArray(size, frameColor, { flush = false } = {}) {
  const g = new THREE.Group()
  const oct = (r) => {
    const s = new THREE.Shape()
    for (let i = 0; i < 8; i += 1) {
      const a = Math.PI / 8 + (i * Math.PI) / 4
      const fn = i ? 'lineTo' : 'moveTo'
      s[fn](Math.cos(a) * r, Math.sin(a) * r)
    }
    return s
  }
  if (flush) {
    // 벽면과 한 면: 얇은 테두리 고리 + 배열 면(벽에서 수 cm만 뜬다)
    const ring = oct(size * 0.54)
    ring.holes.push(new THREE.Path(oct(size * 0.47).getPoints().reverse()))
    const rg = new THREE.ShapeGeometry(ring)
    rg.rotateY(Math.PI / 2)
    put(g, whiteColors(rg), paint(frameColor), 0.01, 0, 0, false)
    const face = new THREE.ShapeGeometry(oct(size * 0.47))
    face.rotateY(Math.PI / 2)
    const uvs = face.attributes.uv
    for (let i = 0; i < uvs.count; i += 1) uvs.setXY(i, uvs.getX(i) / 3, uvs.getY(i) / 3)
    put(g, face, M.array('#b9c1c7'), 0.012, 0, 0, false)
    return g
  }
  const fr = new THREE.ExtrudeGeometry(oct(size * 0.54), { depth: 0.55, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1 })
  fr.translate(0, 0, -0.55)
  fr.rotateY(Math.PI / 2)
  put(g, whiteColors(fr), paint(frameColor))
  const face = new THREE.ShapeGeometry(oct(size * 0.47))
  face.rotateY(Math.PI / 2)
  const uvs = face.attributes.uv
  for (let i = 0; i < uvs.count; i += 1) uvs.setXY(i, uvs.getX(i) / 3, uvs.getY(i) / 3)
  put(g, face, M.array('#c3cad0'), 0.14, 0, 0, false)
  return g
}

/** 사각 평판 배열 레이더(+X 방향) */
export function flatArray(w, h) {
  const g = new THREE.Group()
  put(g, box(0.4, h + 0.3, w + 0.3), solid('#7d878e'), 0, 0, 0)
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.array('#b9c2c8'))
  f.rotation.y = Math.PI / 2
  f.position.x = 0.21
  g.add(f)
  return g
}

/** 위성 통신 돔 */
export function satDome(r = 1.0) {
  const g = new THREE.Group()
  put(g, cyl(r * 0.32, r * 0.42, r * 0.9, 10), M.white(), 0, r * 0.45, 0)
  put(g, whiteColors(new THREE.SphereGeometry(r, 20, 14)), M.radome(), 0, r * 0.9 + r * 0.82, 0)
  return g
}

/** 전자광학 추적기(작은 구형 머리 + 받침) */
export function eoTracker() {
  const g = new THREE.Group()
  put(g, cyl(0.3, 0.4, 0.9, 10), M.white(), 0, 0.45, 0)
  put(g, box(0.5, 0.6, 1.3), M.white(), 0, 1.15, 0)
  put(g, whiteColors(new THREE.SphereGeometry(0.42, 14, 10)), M.white(), 0, 1.15, 0.75)
  put(g, whiteColors(new THREE.SphereGeometry(0.42, 14, 10)), M.white(), 0, 1.15, -0.75)
  return g
}

export function whip(group, x, y, z, h = 8, lean = 0, lz = 0) {
  const w = put(group, cyl(0.035, 0.08, h, 5), M.dark(), x, y + h / 2, z)
  w.rotation.z = lean
  w.rotation.x = lz
  return w
}

/** 기만탄 발사기(6연장 경사 통) */
export function decoy() {
  const g = new THREE.Group()
  put(g, box(1.2, 0.5, 1.2), M.dark(), 0, 0.25, 0)
  for (let i = 0; i < 6; i += 1) {
    const t = put(g, cyl(0.14, 0.14, 1.3, 8), M.dark(), -0.3 + (i % 3) * 0.3, 0.95, (i < 3 ? -0.22 : 0.22))
    t.rotation.x = i < 3 ? -0.5 : 0.5
  }
  return g
}

/** 함대함 유도탄 4연장 경사 발사통 */
export function ssmQuad(len = 5.2) {
  // 4연장 경사 발사관(원통 캐니스터 2×2 + 띠 + 받침 틀) — 공개 사진의 일반형
  const g = new THREE.Group()
  g.name = 'ssm' // 다른 게임(강철과 하늘)이 포탑을 돌리고 발사 위치를 찾는 표식
  const c = solid('#8a949a', { roughness: 0.5 })
  const frame = solid('#6c757b', { roughness: 0.6 })
  for (const sx of [-1, 1]) {
    put(g, box(0.3, 1.2 + sx * 0.45, 1.9), frame, sx * len * 0.3, (1.2 + sx * 0.45) / 2, 0)
    put(g, box(0.5, 0.12, 2.4), frame, sx * len * 0.3, 0.06, 0)
  }
  put(g, box(len * 0.66, 0.1, 0.18), frame, 0, 0.5, -1.0)
  put(g, box(len * 0.66, 0.1, 0.18), frame, 0, 0.5, 1.0)
  const pack = new THREE.Group()
  for (let r = 0; r < 2; r += 1) for (let k = 0; k < 2; k += 1) {
    const y = r * 0.7
    const z = -0.36 + k * 0.72
    const can = put(pack, cyl(0.32, 0.32, len, 16), c, 0, y, z)
    can.rotation.z = Math.PI / 2
    for (const x of [-len * 0.42, -len * 0.15, len * 0.15, len * 0.42]) {
      const b = put(pack, cyl(0.345, 0.345, 0.12, 16), c, x, y, z)
      b.rotation.z = Math.PI / 2
    }
    const cap = put(pack, new THREE.CircleGeometry(0.3, 16), M.dark(), len / 2 + 0.01, y, z, false)
    cap.rotation.y = Math.PI / 2
  }
  pack.position.y = 1.2
  pack.rotation.z = 0.16
  g.add(pack)
  return g
}

/** 고속 단정(RHIB): 회색 선체 + 짙은 튜브 + 콘솔 */
export function rhib(len = 7.5) {
  const g = new THREE.Group()
  const hullG = lathe([[0, 0], [0.5, 0.05], [0.85, 0.35], [0.95, 0.8], [0.8, 1.0]], 14)
  hullG.rotateZ(-Math.PI / 2)
  hullG.scale(len, 0.9, 1.15)
  put(g, hullG, M.white(), -len * 0.5, 0.55, 0)
  const tube = lathe([[0.01, 0], [0.32, 0.05], [0.32, 0.92], [0.18, 1.0]], 14)
  tube.rotateZ(-Math.PI / 2)
  tube.scale(len * 0.96, 1, 1)
  for (const s of [-1, 1]) put(g, tube, solid('#3a3f44', { roughness: 0.8 }), -len * 0.48, 0.85, s * 0.95)
  put(g, box(1.1, 0.9, 0.9), M.white(), -0.4, 1.3, 0)
  put(g, box(0.6, 0.5, 0.8), M.glass(), -0.05, 1.55, 0)
  return g
}

/** 구명정 캡슐 거치대(흰 캡슐 n개) */
export function liferafts(n = 4) {
  const g = new THREE.Group()
  put(g, box(n * 0.75 + 0.2, 0.2, 1.0), M.dark(), 0, 0.1, 0)
  const cap = whiteColors(new THREE.CapsuleGeometry(0.33, 0.55, 4, 12))
  cap.rotateX(Math.PI / 2)
  for (let i = 0; i < n; i += 1) put(g, cap, M.white(), -((n - 1) * 0.75) / 2 + i * 0.75, 0.55, 0)
  return g
}

/** 계류 비트(쌍기둥) */
export function bollard() {
  const g = new THREE.Group()
  put(g, box(1.2, 0.12, 0.5), M.dark(), 0, 0.06, 0)
  for (const s of [-1, 1]) put(g, cyl(0.17, 0.19, 0.55, 10), M.dark(), s * 0.38, 0.33, 0)
  return g
}

/** 양묘기·체인 */
export function windlass() {
  const g = new THREE.Group()
  put(g, cyl(0.5, 0.65, 0.5, 14), M.dark(), 0, 0.25, 0)
  put(g, cyl(0.35, 0.35, 0.35, 14), M.dark(), 0, 0.65, 0)
  return g
}

/** 닻(현측 닻 구멍에 걸린 일반형) — +Z 방향 바깥 */
export function anchor() {
  const g = new THREE.Group()
  const d = M.dark()
  put(g, box(0.35, 1.8, 0.35), d, 0, 0, 0)
  const fl = put(g, box(1.6, 0.35, 0.3), d, 0, -0.9, 0)
  fl.rotation.z = 0
  for (const s of [-1, 1]) {
    const f = put(g, box(0.4, 0.9, 0.25), d, s * 0.75, -0.6, 0.05)
    f.rotation.z = -s * 0.5
  }
  return g
}

/** 5날 프로펠러(지름 dia), 축은 +X */
export function propeller(dia = 5, blades = 5) {
  const g = new THREE.Group()
  const b = M.bronze()
  const hub = lathe([[0, -0.9], [0.5, -0.8], [0.55, 0.3], [0.3, 0.8], [0, 0.95]], 16)
  hub.rotateZ(-Math.PI / 2)
  put(g, hub, b)
  const r = dia / 2
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.35)
  shape.bezierCurveTo(r * 0.45, -0.75, r * 0.95, -0.4, r, 0.1)
  shape.bezierCurveTo(r * 0.9, 0.6, r * 0.4, 0.55, 0, 0.35)
  shape.closePath()
  const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 10 })
  whiteColors(bg)
  for (let i = 0; i < blades; i += 1) {
    const m = new THREE.Mesh(bg, b)
    m.rotation.set((i * Math.PI * 2) / blades, 0, 0)
    const pivot = new THREE.Group()
    m.rotation.set(0, 0.55, 0)
    m.position.set(0, 0, 0)
    const holder = new THREE.Group()
    holder.add(m)
    // 날개를 Y축(반경 방향)으로 세운다
    m.rotation.set(0, -0.6, Math.PI / 2)
    holder.rotation.x = (i * Math.PI * 2) / blades
    pivot.add(holder)
    g.add(pivot)
  }
  return g
}

/** NACA 대칭 익형 타(코드 c, 스팬 span) — 위아래 방향 */
export function rudder(c = 3.2, span = 4.2, t = 0.15) {
  const pts = []
  const N = 16
  for (let i = 0; i <= N; i += 1) {
    const x = (1 - Math.cos((Math.PI * i) / N)) / 2
    const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
    pts.push([x, yt])
  }
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  for (const [x, y] of pts) s.lineTo(-x * c, y * c)
  for (const [x, y] of pts.slice().reverse()) s.lineTo(-x * c, -y * c)
  const geo = new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: false })
  geo.rotateX(Math.PI / 2)
  geo.translate(c * 0.3, 0, 0)
  return whiteColors(geo)
}

/** 유도·통신 마스트에 붙는 가로 활대(양끝 안테나 박스) */
export function yardArm(group, y, span, dark, white) {
  put(group, box(0.35, 0.28, span), dark, 0, y, 0)
  for (const s of [-1, 1]) {
    put(group, box(0.3, 1.0, 0.3), white, 0.1, y + 0.55, s * span * 0.46)
    put(group, cyl(0.03, 0.03, 1.4, 4), dark, -0.2, y - 0.7, s * span * 0.38)
  }
}

/** 해상 헬기(일반형): 몸통·꼬리·주회전익(이름 rotor) */
export function helo(color = '#6a737a') {
  // 함載 헬기 일반형: 유선형 동체 + 앞 유리창 + 엔진 덮개 + 꼬리 붐·수직핀·수평안정판·꼬리 로터 + 바퀴 3개
  const g = new THREE.Group()
  const c = solid(color, { roughness: 0.55 })
  const body = lathe([[0.01, 0], [0.7, 0.4], [1.1, 1.5], [1.25, 3.2], [1.2, 4.6], [0.95, 6.0], [0.5, 6.9], [0.25, 7.25]], 20)
  body.rotateZ(Math.PI / 2)
  body.scale(1, 1.08, 0.88)
  put(g, body, c, 3.6, 1.4, 0)
  // 앞 유리(감싸는 짙은 유리 두 장)
  for (const z of [-1, 1]) {
    const gl = put(g, box(1.2, 0.75, 0.05), M.glass(), 2.7, 2.0, z * 0.62)
    gl.rotation.y = z * 0.35
  }
  put(g, box(0.06, 0.7, 1.0), M.glass(), 3.35, 1.95, 0).rotation.z = 0.5
  // 엔진 덮개 + 배기구
  put(g, lathe([[0.01, 0], [0.55, 0.3], [0.6, 1.8], [0.4, 2.6]], 14), c, 1.6, 2.65, 0).rotation.z = Math.PI / 2
  for (const z of [-1, 1]) put(g, cyl(0.16, 0.18, 0.4, 10), M.dark(), -0.6, 2.7, z * 0.35).rotation.z = Math.PI / 2
  // 꼬리 붐·핀·안정판
  put(g, cyl(0.22, 0.45, 7.0, 12), c, -6.0, 1.95, 0).rotation.z = Math.PI / 2 - 0.05
  const fin = put(g, box(1.5, 2.2, 0.14), c, -9.6, 2.9, 0)
  fin.rotation.z = -0.35
  put(g, box(1.1, 0.08, 2.6), c, -8.7, 2.05, 0)
  const tr = new THREE.Group()
  for (let i = 0; i < 4; i += 1) {
    const b = put(tr, box(0.12, 1.5, 0.04), M.dark(), 0, 0, 0, false)
    b.rotation.x = (i * Math.PI) / 4
  }
  tr.position.set(-10.0, 3.4, 0.25)
  g.add(tr)
  // 바퀴: 앞 1 + 옆 스폰슨 2
  put(g, cyl(0.22, 0.22, 0.18, 12), M.rubber(), 3.0, 0.22, 0).rotation.x = Math.PI / 2
  for (const z of [-1, 1]) {
    put(g, box(1.4, 0.35, 0.5), c, 0.6, 0.75, z * 1.15)
    put(g, cyl(0.28, 0.28, 0.22, 12), M.rubber(), 0.6, 0.28, z * 1.25).rotation.x = Math.PI / 2
  }
  const rotor = new THREE.Group()
  for (let i = 0; i < 4; i += 1) {
    const b = put(rotor, box(7.6, 0.06, 0.5), M.dark(), 3.8, 0, 0, false)
    const hold = new THREE.Group()
    hold.add(b)
    hold.rotation.y = (i * Math.PI) / 2
    rotor.add(hold)
  }
  put(rotor, cyl(0.35, 0.35, 0.4, 10), M.dark(), 0, 0, 0)
  put(rotor, cyl(0.12, 0.12, 0.6, 8), M.dark(), 0, -0.4, 0)
  rotor.position.set(0.6, 3.4, 0)
  rotor.name = 'rotor'
  g.add(rotor)
  return g
}

/** 지붕 가장자리 안쪽을 따라 사물함·환기 상자·케이블 릴 같은 작은 소품을 늘어놓는다(결정적 난수) */
export function edgeClutter(group, poly, y, color, { inset = 0.9, every = 2.6, seed = 1, skip = [], minLen = 3 } = {}) {
  const r = rng(seed * 97 + 13)
  const mats = [solid(color, { roughness: 0.6 }), M.dark(), M.white()]
  const inner = offsetPoly(poly, inset)
  for (let i = 0; i < inner.length; i += 1) {
    if (skip.includes(i)) continue
    const [x0, z0] = inner[i]
    const [x1, z1] = inner[(i + 1) % inner.length]
    const len = Math.hypot(x1 - x0, z1 - z0)
    if (len < minLen) continue
    const yaw = Math.atan2(-(z1 - z0), x1 - x0)
    for (let t = every * 0.5; t < len - 0.6; t += every * (0.6 + r() * 0.8)) {
      const u = t / len
      const kind = r()
      const w = 0.6 + r() * 1.1
      const h = 0.45 + r() * 0.7
      const d = 0.45 + r() * 0.35
      const m = kind < 0.75 ? mats[0] : kind < 0.92 ? mats[1] : mats[2]
      const b = put(group, box(w, h, d), m, x0 + (x1 - x0) * u, y + h / 2, z0 + (z1 - z0) * u)
      b.rotation.y = yaw
    }
  }
}

/** 벽면 사다리(두 기둥 + 발판) — +X를 바라보는 벽 앞 */
export function ladder(h = 2.6) {
  const g = new THREE.Group()
  const m = M.dark()
  for (const s of [-1, 1]) put(g, box(0.06, h, 0.06), m, 0, h / 2, s * 0.22, false)
  for (let y = 0.3; y < h; y += 0.3) put(g, box(0.05, 0.04, 0.44), m, 0, y, 0, false)
  return g
}
