// 한반도 해저지형 지도: 2D 음영 해도 + 단면도 + 3D 지형. 게임 맵(오션 커맨드·딥 다이브)의 원본 데이터를 보여 준다.
import './styles.css'
import { BANDS, BOUNDS, FEATURES, GRID, SEAS, bandOf, elevationAt, regionAt, seaById, seaStats } from '../seafloor/korea-seas.js'
import { ISOBATHS, depthColor, paintRelief } from '../seafloor/paint.js'
import { SEA_MISSIONS } from '../fleet-ops/sea-missions.js'
import { seaOpsMissions } from '../deep-dive/sea-ops.js'

const root = document.querySelector('#atlas')
// 해도 내부 해상도: 큰 화면은 1.4배, 작은 화면은 기본(그리는 시간과 메모리 절약)
const CHART_SCALE = Math.min(innerWidth, innerHeight) < 700 ? 1 : 1.4
const CHART_W = Math.round(960 * CHART_SCALE)
const CHART_H = Math.round(800 * CHART_SCALE)
const stats = seaStats()
const MID = ((BOUNDS.north + BOUNDS.south) / 2) * (Math.PI / 180)
const KM_LAT = 111
const kmBetween = (a, b) => Math.hypot((b[0] - a[0]) * KM_LAT * Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180)), (b[1] - a[1]) * KM_LAT)

// 대표 단면(일반 지리 수준)
const SECTIONS = [
  { name: '북위 37.5° 가로지르기', note: '황해 → 한반도 → 동해', a: [124.0, 37.5], b: [132.2, 37.5] },
  { name: '제주에서 울릉도까지', note: '남해 → 대한해협 → 울릉분지', a: [126.6, 33.0], b: [131.0, 37.6] },
  { name: '대륙붕 끝에서 해구까지', note: '동중국해 → 오키나와 해곡 → 류큐 해구', a: [123.6, 31.2], b: [130.8, 24.6] },
  { name: '동해에서 일본 해구까지', note: '일본분지 → 일본 열도 → 일본 해구', a: [135.0, 40.6], b: [145.6, 37.6] },
]

const SEA_LABEL_AT = { 1: [122.6, 36.2], 2: [125.2, 29.2], 3: [127.6, 33.95], 4: [132.4, 40.3], 5: [138.6, 29.6] }

root.innerHTML = `
  <header class="atlas-top">
    <div>
      <p class="eyebrow">게임 맵 원본 · 공개 수심 자료</p>
      <h1>한반도 해저지형 지도</h1>
    </div>
    <nav>
      <a href="./hub.html">게임 센터</a>
      <a href="./fleet-ops.html">오션 커맨드</a>
      <a href="./deep-dive.html">딥 다이브</a>
    </nav>
  </header>
  <section class="atlas-body">
    <div class="map-col">
      <div class="view-tabs" role="tablist">
        <button role="tab" aria-selected="true" data-view="chart">2D 해도</button>
        <button role="tab" aria-selected="false" data-view="relief">3D 지형</button>
        <label class="toggle"><input type="checkbox" data-opt="regions" checked> 해역 경계</label>
        <label class="toggle"><input type="checkbox" data-opt="missions"> 게임 작전 구역</label>
      </div>
      <div class="map-frame" data-frame="chart">
        <canvas class="chart" width="${CHART_W}" height="${CHART_H}" aria-label="한반도 주변 해저지형 음영도. 누르면 그 지점의 수심을 보여 줘요."></canvas>
        <canvas class="chart-overlay" width="${CHART_W}" height="${CHART_H}" aria-hidden="true"></canvas>
      </div>
      <div class="map-frame" data-frame="relief" hidden>
        <canvas class="relief3d" aria-label="3D 해저지형. 끌어서 돌리고 휠·두 손가락으로 확대해요."></canvas>
        <div class="fly" role="group" aria-label="바다로 이동">
          <button data-fly="all">전체</button>${SEAS.map((s) => `<button data-fly="${s.id}" style="--sea:${s.color}">${s.short}</button>`).join('')}
        </div>
        <div class="relief-ui">
          <label>수직 과장 <input type="range" min="8" max="60" value="28" data-exag></label>
          <label><input type="checkbox" data-contours checked> 등심선</label>
          <span>끌어서 회전 · 휠/두 손가락 확대 · Shift·오른쪽 끌기 이동</span>
        </div>
      </div>
      <p class="readout" role="status" aria-live="polite">지도를 누르면 그 지점의 수심과 해역이 보여요. 두 번 누르면 그 사이 단면을 그려요.</p>
      <div class="legend">
        ${[0, 20, 40, 100, 200, 1000, 2000, 4000, 6000].map((d) => `<span><i style="background:rgb(${depthColor(d + 1).map(Math.round).join(',')})"></i>${d ? d.toLocaleString() : '0'}</span>`).join('')}<em>m</em>
      </div>
    </div>
    <aside class="side-col">
      <section class="section-card">
        <h2>단면도</h2>
        <div class="section-picks">${SECTIONS.map((s, i) => `<button data-section="${i}" aria-pressed="${i === 0}"><b>${s.name}</b><small>${s.note}</small></button>`).join('')}</div>
        <canvas class="profile" width="720" height="260" aria-label="선택한 단면의 수심 그래프"></canvas>
        <p class="profile-note"></p>
      </section>
      <section class="seas">
        ${stats.map((s) => `<article class="sea" style="--sea:${s.color}">
          <header><b>${s.name}</b><span>평균 약 ${s.avg.toLocaleString()}m · 최대 약 ${s.max.toLocaleString()}m</span></header>
          <div class="bar"><i style="width:${Math.min(100, Math.log10(Math.max(10, s.avg)) / 4 * 100)}%"></i></div>
          <p>${s.trait}</p>
          <p class="play"><b>게임에서</b> ${s.play}</p>
          <p class="links">${missionLinks(s.id)}</p>
        </article>`).join('')}
      </section>
      <section class="section-card rules">
        <h2>게임 수심 규칙 <small>게임 가정</small></h2>
        <ul>
          ${BANDS.slice(1).map((b) => `<li><b>${b.name}</b> ${b.max === Infinity ? '1,000m 이상' : `${b.max.toLocaleString()}m 미만`}${b.note ? ` · ${b.note}` : ''}</li>`).join('')}
        </ul>
        <p>다른 잠수함·해전 시뮬레이션처럼 수심을 '숨을 수 있는 깊이'로 바꿨어요. 얕은 바다는 숨을 곳이 없고, 깊은 바다에선 변온층 아래로 숨어 탐지 거리가 줄어요. 실제 음향·작전 수치는 쓰지 않았어요.</p>
      </section>
      <p class="source">지형: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">AWS Terrain Tiles</a>(GEBCO·ETOPO1 등 공개 수심 합성)를 ${GRID.step}° 격자(약 12~14km)로 단순화한 게임용 값이에요. 항해용 해도가 아니에요. 해역 경계와 지명 위치는 대략값이에요.</p>
    </aside>
  </section>`

function missionLinks(seaId) {
  const f = SEA_MISSIONS.find((m) => m.sea.id === seaId)
  const d = seaOpsMissions.find((m) => m.sea.id === seaId)
  return [f && `<a href="./fleet-ops.html">오션 커맨드 · ${f.title}</a>`, d && `<a href="./deep-dive.html">딥 다이브 · ${d.title}</a>`].filter(Boolean).join('')
}

// ── 2D 해도 ──
const chart = root.querySelector('.chart')
const overlay = root.querySelector('.chart-overlay')
const opts = { regions: true, missions: false }
let map = null
let picks = []

let painted = null
function drawChart() {
  painted = paintRelief(chart, { ...BOUNDS, regions: opts.regions })
  drawOverlay()
}

function drawOverlay() {
  const g = overlay.getContext('2d')
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, overlay.width, overlay.height)
  g.setTransform(CHART_SCALE, 0, 0, CHART_SCALE, 0, 0)
  map = { lonToX: (lon) => painted.lonToX(lon) / CHART_SCALE, latToY: (lat) => painted.latToY(lat) / CHART_SCALE }
  // 경위도 눈금
  g.strokeStyle = 'rgba(255,255,255,.12)'
  g.fillStyle = 'rgba(255,255,255,.55)'
  g.font = '600 11px system-ui, sans-serif'
  g.lineWidth = 1
  for (let lon = 120; lon < BOUNDS.east; lon += 5) {
    const x = map.lonToX(lon)
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 800); g.stroke()
    g.fillText(`${lon}°E`, x + 3, 794)
  }
  for (let lat = 25; lat < BOUNDS.north; lat += 5) {
    const y = map.latToY(lat)
    g.beginPath(); g.moveTo(0, y); g.lineTo(960, y); g.stroke()
    g.fillText(`${lat}°N`, 4, y - 3)
  }
  // 해역 이름
  g.textAlign = 'center'
  for (const s of SEAS) {
    const [lon, lat] = SEA_LABEL_AT[s.id]
    const x = map.lonToX(lon)
    const y = map.latToY(lat)
    g.font = '800 22px system-ui, sans-serif'
    g.lineWidth = 5
    g.strokeStyle = 'rgba(3,18,30,.7)'
    g.strokeText(s.short, x, y)
    g.fillStyle = s.color
    g.fillText(s.short, x, y)
  }
  // 지명
  for (const f of FEATURES) {
    const x = map.lonToX(f.lon)
    const y = map.latToY(f.lat)
    const island = f.kind === 'island' || f.kind === 'reef'
    g.font = `${island ? '800' : 'italic 600'} 12px system-ui, sans-serif`
    g.fillStyle = island ? '#fff' : '#cdeeff'
    g.lineWidth = 3
    g.strokeStyle = 'rgba(3,18,30,.8)'
    if (island) { g.beginPath(); g.arc(x, y, f.tiny ? 2.5 : 3.5, 0, Math.PI * 2); g.fill() }
    g.strokeText(f.name, x, y - 7)
    g.fillText(f.name, x, y - 7)
  }
  // 게임 작전 구역
  if (opts.missions) {
    g.setLineDash([6, 4])
    g.lineWidth = 2
    for (const m of SEA_MISSIONS) box(g, m.real, '#ffd166', `오션 커맨드 · ${m.title}`)
    for (const m of seaOpsMissions) box(g, m.real, '#7fe3c7', `딥 다이브 · ${m.title}`)
    g.setLineDash([])
  }
  // 단면선
  const sec = currentSection()
  if (sec) {
    const ax = map.lonToX(sec.a[0]); const ay = map.latToY(sec.a[1])
    const bx = map.lonToX(sec.b[0]); const by = map.latToY(sec.b[1])
    g.strokeStyle = '#ffffff'
    g.lineWidth = 2.5
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke()
    g.fillStyle = '#ffffff'
    for (const [x, y, t] of [[ax, ay, 'A'], [bx, by, 'B']]) {
      g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#06192a'; g.font = '900 11px system-ui'; g.fillText(t, x, y + 4); g.fillStyle = '#fff'
    }
  }
  if (picks.length === 1) {
    g.fillStyle = '#ffd166'
    g.beginPath(); g.arc(map.lonToX(picks[0][0]), map.latToY(picks[0][1]), 7, 0, Math.PI * 2); g.fill()
  }
  g.textAlign = 'start'
}

function box(g, r, color, text) {
  const x = map.lonToX(r.west); const y = map.latToY(r.north)
  const w = map.lonToX(r.east) - x; const h = map.latToY(r.south) - y
  g.strokeStyle = color
  g.strokeRect(x, y, w, h)
  g.font = '700 10px system-ui'
  g.fillStyle = color
  g.textAlign = 'left'
  g.fillText(text, x + 3, y - 4)
  g.textAlign = 'center'
}

function pointFromEvent(event) {
  const r = overlay.getBoundingClientRect()
  const x = ((event.clientX - r.left) / r.width) * overlay.width
  const y = ((event.clientY - r.top) / r.height) * overlay.height
  return [BOUNDS.west + (x / overlay.width) * (BOUNDS.east - BOUNDS.west), BOUNDS.north - (y / overlay.height) * (BOUNDS.north - BOUNDS.south)]
}

const readout = root.querySelector('.readout')
function describe([lon, lat]) {
  const e = elevationAt(lon, lat)
  const sea = seaById(regionAt(lon, lat))
  const where = `${lat.toFixed(2)}°N ${lon.toFixed(2)}°E`
  if (e >= 0) return `${where} · 육지(고도 약 ${Math.round(e).toLocaleString()}m)`
  const d = Math.round(-e)
  return `${where} · <b>수심 약 ${d.toLocaleString()}m</b> · ${bandOf(d).name}${sea ? ` · ${sea.name}` : ''}`
}

overlay.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse') readout.innerHTML = describe(pointFromEvent(event)) })
overlay.addEventListener('pointerdown', (event) => {
  const p = pointFromEvent(event)
  readout.innerHTML = describe(p)
  picks.push(p)
  if (picks.length === 2) {
    custom = { name: '직접 그린 단면', note: `${picks[0][1].toFixed(1)}°N ${picks[0][0].toFixed(1)}°E → ${picks[1][1].toFixed(1)}°N ${picks[1][0].toFixed(1)}°E`, a: picks[0], b: picks[1] }
    sectionIndex = -1
    picks = []
    for (const b of root.querySelectorAll('[data-section]')) b.setAttribute('aria-pressed', 'false')
    drawProfile()
  }
  drawOverlay()
})

// ── 단면도 ──
let sectionIndex = 0
let custom = null
const currentSection = () => (sectionIndex >= 0 ? SECTIONS[sectionIndex] : custom)

function drawProfile() {
  const sec = currentSection()
  const cv = root.querySelector('.profile')
  const g = cv.getContext('2d')
  const W = cv.width; const H = cv.height
  const pad = { l: 54, r: 12, t: 16, b: 30 }
  const n = 360
  const total = kmBetween(sec.a, sec.b)
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const lon = sec.a[0] + (sec.b[0] - sec.a[0]) * t
    const lat = sec.a[1] + (sec.b[1] - sec.a[1]) * t
    return { km: total * t, e: elevationAt(lon, lat), sea: regionAt(lon, lat) }
  })
  const deepest = Math.min(...pts.map((p) => p.e))
  const top = Math.max(500, ...pts.map((p) => p.e))
  const bottom = deepest < -6000 ? -10000 : deepest < -3000 ? -6000 : deepest < -1000 ? -4000 : deepest < -200 ? -1000 : -200
  const X = (km) => pad.l + (km / total) * (W - pad.l - pad.r)
  const Y = (e) => pad.t + ((top - e) / (top - bottom)) * (H - pad.t - pad.b)
  g.clearRect(0, 0, W, H)
  g.fillStyle = '#04121d'
  g.fillRect(0, 0, W, H)
  // 바다(해수면 아래) 배경: 해역 색 띠
  for (let i = 0; i < n; i += 1) {
    const s = seaById(pts[i].sea)
    g.fillStyle = s ? `${s.color}22` : 'transparent'
    g.fillRect(X(pts[i].km), Y(0), X(pts[i + 1].km) - X(pts[i].km) + 0.5, Y(bottom) - Y(0))
  }
  // 수층(얕은→깊은 그라데이션)
  const water = g.createLinearGradient(0, Y(0), 0, Y(bottom))
  water.addColorStop(0, 'rgba(90,180,220,.55)'); water.addColorStop(1, 'rgba(8,30,70,.8)')
  g.fillStyle = water
  g.beginPath(); g.moveTo(X(0), Y(0))
  for (const p of pts) g.lineTo(X(p.km), Y(Math.min(0, p.e)))
  g.lineTo(X(total), Y(0)); g.closePath(); g.fill()
  // 해저·육지 단면
  g.fillStyle = '#6b5a45'
  g.beginPath(); g.moveTo(X(0), Y(bottom))
  for (const p of pts) g.lineTo(X(p.km), Y(Math.max(bottom, p.e)))
  g.lineTo(X(total), Y(bottom)); g.closePath(); g.fill()
  g.strokeStyle = '#d9c49a'
  g.lineWidth = 1.5
  g.beginPath()
  pts.forEach((p, i) => (i ? g.lineTo(X(p.km), Y(Math.max(bottom, p.e))) : g.moveTo(X(p.km), Y(Math.max(bottom, p.e)))))
  g.stroke()
  // 기준선·눈금
  g.strokeStyle = 'rgba(255,255,255,.18)'
  g.fillStyle = 'rgba(255,255,255,.65)'
  g.font = '600 11px system-ui'
  g.textAlign = 'right'
  const ticks = [0, ...ISOBATHS.filter((d) => -d >= bottom).map((d) => -d)]
  let lastY = -99
  for (const e of ticks) {
    if (Y(e) - lastY < 16) continue
    lastY = Y(e)
    g.beginPath(); g.moveTo(pad.l, Y(e)); g.lineTo(W - pad.r, Y(e)); g.stroke()
    g.fillText(e === 0 ? '해수면' : `${(-e).toLocaleString()}m`, pad.l - 5, Y(e) + 4)
  }
  g.textAlign = 'center'
  for (let km = 0; km <= total; km += total > 900 ? 200 : 100) g.fillText(`${km}km`, X(km), H - 10)
  g.fillStyle = '#fff'
  g.font = '900 12px system-ui'
  g.fillText('A', X(0) + 8, pad.t + 4)
  g.fillText('B', X(total) - 8, pad.t + 4)
  g.textAlign = 'start'
  const exag = Math.round(((total * 1000) / (top - bottom)) * ((H - pad.t - pad.b) / (W - pad.l - pad.r)))
  root.querySelector('.profile-note').innerHTML = `<b>${sec.name}</b> · ${sec.note} · 길이 약 ${Math.round(total).toLocaleString()}km · 가장 깊은 곳 약 ${Math.round(-Math.min(0, deepest)).toLocaleString()}m · 세로 약 ${exag.toLocaleString()}배 과장`
}

root.querySelector('.section-picks').addEventListener('click', (event) => {
  const b = event.target.closest('[data-section]')
  if (!b) return
  sectionIndex = Number(b.dataset.section)
  for (const x of root.querySelectorAll('[data-section]')) x.setAttribute('aria-pressed', String(x === b))
  drawProfile()
  drawOverlay()
})

for (const input of root.querySelectorAll('[data-opt]')) {
  input.addEventListener('change', () => {
    opts[input.dataset.opt] = input.checked
    if (input.dataset.opt === 'regions') drawChart()
    else drawOverlay()
  })
}

// ── 3D 지형(필요할 때만 불러온다) ──
let relief = null
root.querySelector('.view-tabs').addEventListener('click', async (event) => {
  const b = event.target.closest('[data-view]')
  if (!b) return
  for (const x of root.querySelectorAll('[data-view]')) x.setAttribute('aria-selected', String(x === b))
  for (const f of root.querySelectorAll('[data-frame]')) f.hidden = f.dataset.frame !== b.dataset.view
  if (b.dataset.view === 'relief' && !relief) {
    const { mountRelief } = await import('./relief3d.js')
    relief = mountRelief(root.querySelector('.relief3d'), root.querySelector('[data-exag]'), { contoursInput: root.querySelector('[data-contours]') })
  }
})

// 바다별 시점(3D)
const FLY = { 1: [123.6, 36.4, 1100, 0.9], 2: [126.0, 29.6, 1300, 0.8], 3: [128.3, 34.3, 800, 0.75], 4: [133.0, 39.0, 1500, 0.7], 5: [136.0, 29.0, 2100, 0.62] }
root.querySelector('.fly').addEventListener('click', (event) => {
  const b = event.target.closest('[data-fly]')
  if (!b || !relief) return
  if (b.dataset.fly === 'all') { relief.setView({ yaw: 0.05, pitch: 0.82, dist: 2900, target: [80, -200, -60] }); return }
  const [lon, lat, dist, pitch] = FLY[b.dataset.fly]
  relief.view.pitch = pitch
  relief.flyTo(lon, lat, dist)
})

drawChart()
drawProfile()
window.__atlas = { get relief() { return relief }, describe, MID }
