// 번개 인턴십: 5초 미니게임 12개로 함정사업부 9개 직무를 체험하고, 나의 직무 유형과 수료증을 받는다.
import './styles.css'
import { GAMES } from './games.js'
import { W, H, C, text, shipSide, skyScene, waterFront, FONT } from './art.js'
import { bowWave } from './ships.js'
import { JOBS, JOB_IDS, MAJORS, DIVISION_FACTS, SOURCES, computeResult, readSave, writeSave } from './jobs.js'

const app = document.querySelector('#app')
const storage = (() => { try { return window.localStorage } catch { return { getItem: () => null, setItem: () => {} } } })()
let save = readSave(storage)
const player = { major: 'naval', name: '' }

// ---------- 효과음 ----------
let audio = null
let soundOn = true
function beep(freq, dur = 0.12, type = 'square', vol = 0.06, slide = 0) {
  if (!soundOn) return
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)()
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime
    o.type = type; o.frequency.setValueAtTime(freq, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur)
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur)
  } catch { /* 오디오 불가 */ }
}
const sfx = {
  go: () => { beep(520, 0.08); setTimeout(() => beep(780, 0.12), 90) },
  win: () => { beep(660, 0.09, 'triangle', 0.08); setTimeout(() => beep(990, 0.16, 'triangle', 0.08), 80) },
  lose: () => beep(220, 0.3, 'sawtooth', 0.05, -120),
  tap: () => beep(880, 0.04, 'square', 0.03),
}
document.querySelector('#fi-sound').addEventListener('click', (e) => {
  soundOn = !soundOn
  e.currentTarget.textContent = soundOn ? '효과음 켬' : '효과음 끔'
  e.currentTarget.setAttribute('aria-pressed', String(soundOn))
})

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// ---------- 타이틀 ----------
function titleScreen() {
  stopLoop()
  app.innerHTML = `
    <section class="fi-title">
      <div class="fi-hero">
        <canvas class="fi-hero-art" width="1200" height="640" aria-hidden="true"></canvas>
        <div class="fi-hero-copy">
          <span class="fi-eyebrow">HD현대중공업 함정사업부 · 대학생 직무 체험</span>
          <h1>번개 인턴십</h1>
          <p class="fi-lead">함정 한 척에는 수많은 엔지니어의 손이 닿아요.<br>미니게임 12개를 <b>5초씩</b> 해 보면, 나에게 맞는 직무가 보여요.</p>
          <ul class="fi-pills"><li>약 2분</li><li>직무 9개</li><li>나의 직무 유형</li><li>수료증 저장</li></ul>
          <button class="fi-cta" id="fi-start" type="button">인턴십 시작하기</button>
          ${save.plays ? `<p class="fi-best">내 최고 점수 <b>${save.best}</b>점 · 체험한 직무 ${save.unlocked.length}/9</p>` : ''}
        </div>
      </div>
      <section class="fi-flow" aria-labelledby="fi-flow-title">
        <h2 id="fi-flow-title">수주부터 인도까지, 한 척이 완성되는 순서대로 플레이해요</h2>
        <ol class="fi-steps">
          <li><b>기본설계</b><span>선주 요구 읽기</span></li>
          <li><b>상세설계</b><span>선체·종합·기장·전장·전무장·선장</span></li>
          <li><b>생산</b><span>블록 탑재</span></li>
          <li><b>시운전</b><span>바다에서 검증</span></li>
        </ol>
      </section>
      <section class="fi-dex" aria-labelledby="fi-dex-title">
        <h2 id="fi-dex-title">직무 도감 <small>${save.unlocked.length} / 9</small></h2>
        <ul class="fi-dex-grid">${JOB_IDS.map((id) => {
          const job = JOBS[id], on = save.unlocked.includes(id)
          return `<li class="${on ? 'on' : ''}" style="--c:${job.color}"><b>${job.name}</b><span>${on ? job.line : '미니게임을 성공하면 열려요'}</span></li>`
        }).join('')}</ul>
      </section>
      ${factsBlock()}
    </section>`
  drawHero(app.querySelector('.fi-hero-art'))
  app.querySelector('#fi-start').addEventListener('click', majorScreen)
  app.querySelector('#fi-start').focus()
}

function factsBlock() {
  return `<section class="fi-facts" aria-labelledby="fi-facts-title">
    <h2 id="fi-facts-title">함정사업부는 이런 곳이에요</h2>
    <div class="fi-fact-grid">${DIVISION_FACTS.map((f) => `<article><strong>${f.big}</strong><p>${f.text}</p></article>`).join('')}</div>
    <p class="fi-source">출처: ${SOURCES.map((s) => `<a href="${s.href}" target="_blank" rel="noopener">${s.label}</a>`).join(' · ')}</p>
  </section>`
}

function drawHero(canvas) {
  const g = canvas.getContext('2d')
  g.save(); g.scale(canvas.width / 600, canvas.height / 320)
  skyScene(g, 3, 186, { mood: 'dusk', hills: false, to: 320 })
  // 먼 조선소 골리앗 크레인
  g.fillStyle = '#3a3350'
  g.fillRect(40, 120, 5, 66); g.fillRect(150, 120, 5, 66); g.fillRect(30, 114, 136, 8)
  g.fillRect(470, 140, 4, 46); g.fillRect(540, 140, 4, 46); g.fillRect(462, 136, 90, 6)
  g.fillRect(0, 178, 600, 8)
  shipSide(g, 'opv', 545, 189, 0.3, { shadow: false })
  shipSide(g, 'destroyer', 350, 210, 0.9)
  bowWave(g, 350, 210, 0.9, 3)
  shipSide(g, 'sub', 420, 282, 0.5)
  waterFront(g, 210, 3, { alpha: 0.5, to: 320, color: '47,74,110' })
  g.restore()
}

// ---------- 전공 선택 ----------
function majorScreen() {
  app.innerHTML = `
    <section class="fi-panel fi-major">
      <span class="fi-eyebrow">입사 서류 · 1/1</span>
      <h1>전공을 알려 주세요</h1>
      <p>전공은 점수에 영향을 주지 않아요. 결과에서 <b>내 전공과 이어지는 직무</b>를 짚어 줄 때만 써요.</p>
      <div class="fi-majors" role="radiogroup" aria-label="전공">${MAJORS.map((m, i) => `<button type="button" role="radio" aria-checked="${m.id === player.major}" data-major="${m.id}"><kbd>${i + 1}</kbd>${m.name}</button>`).join('')}</div>
      <label class="fi-name">수료증에 넣을 이름 (선택)<input id="fi-name" maxlength="12" placeholder="예: 김인턴" value="${esc(player.name)}" autocomplete="off"></label>
      <button class="fi-cta" id="fi-go" type="button">첫 출근하기 →</button>
      <p class="fi-note">이름은 이 기기 화면에만 쓰이고 어디에도 보내지 않아요.</p>
    </section>`
  const pick = (id) => {
    player.major = id
    app.querySelectorAll('[data-major]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.major === id)))
  }
  app.querySelectorAll('[data-major]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.major)))
  const go = () => { player.name = app.querySelector('#fi-name').value.trim(); runScreen(save.plays > 0 && lastRunCleared >= 10 ? 1 : 0) }
  app.querySelector('#fi-go').addEventListener('click', go)
  app.querySelector('#fi-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') go() })
  majorKeys = (e) => {
    if (e.target.tagName === 'INPUT') return
    const k = Number(e.key)
    if (k >= 1 && k <= MAJORS.length) pick(MAJORS[k - 1].id)
    if (e.key === 'Enter') go()
  }
  app.querySelector('[aria-checked="true"]').focus()
}
let majorKeys = null
window.addEventListener('keydown', (e) => { if (majorKeys && app.querySelector('.fi-major')) majorKeys(e) })

// ---------- 플레이 ----------
let raf = 0
let run = null
let lastRunCleared = 0
window.__flashIntern = () => run
function stopLoop() { cancelAnimationFrame(raf); raf = 0; run = null }

function mulberry(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

function buildOrder(rng) {
  // 검수용: ?only=pipes,crane 처럼 특정 미니게임만 이어서 플레이
  const only = new URLSearchParams(location.search).get('only')
  if (only) return only.split(',').map((id) => GAMES.find((g) => g.id === id)).filter(Boolean)
  const first = GAMES.find((g) => g.id === 'order')
  const last = GAMES.find((g) => g.id === 'channel')
  const mid = GAMES.filter((g) => g !== first && g !== last)
  for (let i = mid.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [mid[i], mid[j]] = [mid[j], mid[i]] }
  return [first, ...mid, last]
}

function runScreen(bonusLevel = 0) {
  const seed = Number(new URLSearchParams(location.search).get('seed')) || (Date.now() & 0xffffffff)
  const rng = mulberry(seed)
  app.innerHTML = `
    <section class="fi-play">
      <div class="fi-hud">
        <span class="fi-lives" aria-label="남은 안전모"></span>
        <ol class="fi-dots" aria-hidden="true">${GAMES.map(() => '<li></li>').join('')}</ol>
        <span class="fi-score" aria-live="polite">0점</span>
      </div>
      <div class="fi-stage"><canvas id="fi-canvas" tabindex="0" aria-label="미니게임 화면"></canvas></div>
      <p class="fi-sr" aria-live="assertive"></p>
    </section>`
  const canvas = app.querySelector('#fi-canvas')
  const g = canvas.getContext('2d')
  run = {
    order: buildOrder(rng), rng, i: -1, lives: 3, score: 0, stats: [], bonusLevel,
    phase: 'intro', phaseT: 0, t: 0, game: null, parts: [], shake: 0, flash: 0, flashColor: '#fff', def: null, timeLeft: 0, timeMax: 0, last: performance.now(), result: null,
  }
  const fit = () => {
    const stage = app.querySelector('.fi-stage')
    if (!stage) return
    const r = stage.getBoundingClientRect()
    const scale = Math.min(r.width / W, r.height / H)
    const cw = Math.floor(W * scale), ch = Math.floor(H * scale)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr)
    run && (run.px = canvas.width / W)
  }
  fit()
  window.onresize = fit
  const toLogical = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H] }
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); canvas.focus({ preventScroll: true })
    canvas.setPointerCapture?.(e.pointerId)
    if (run?.phase === 'play') { sfx.tap(); run.game.down?.(...toLogical(e)) } else if (run?.phase === 'intro' && run.phaseT > 0.35) startGame()
  })
  canvas.addEventListener('pointermove', (e) => { if (run?.phase === 'play') run.game.move?.(...toLogical(e)) })
  const up = (e) => { if (run?.phase === 'play') run.game.up?.(...toLogical(e)) }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.focus({ preventScroll: true })
  next()
  const loop = (now) => {
    if (!run) return
    const dt = Math.min(0.05, (now - run.last) / 1000)
    run.last = now
    step(dt)
    if (!run) return
    g.setTransform(run.px, 0, 0, run.px, 0, 0)
    drawFrame(g)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
}

const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'action', Enter: 'action', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' }
function keyName(e) {
  if (KEYMAP[e.code]) return KEYMAP[e.code]
  const m = /^(Digit|Numpad)([1-6])$/.exec(e.code)
  return m ? m[2] : null
}
window.addEventListener('keydown', (e) => {
  if (!run) return
  const name = keyName(e)
  if (!name) return
  e.preventDefault()
  if (e.repeat) return
  if (run.phase === 'play') run.game.key?.(name, true)
  else if (run.phase === 'intro' && name === 'action' && run.phaseT > 0.35) startGame()
})
window.addEventListener('keyup', (e) => { if (run?.phase === 'play') { const name = keyName(e); if (name) run.game.key?.(name, false) } })

function levelFor(i) { return 1 + Math.floor(i / 4) + run.bonusLevel }

function next() {
  run.i += 1
  if (run.i >= run.order.length || run.lives <= 0) { finish(); return }
  run.def = run.order[run.i]
  run.phase = 'intro'
  run.phaseT = 0
  const level = levelFor(run.i)
  run.timeMax = run.def.time / (1 + 0.12 * (level - 1))
  run.game = run.def.create(level, run.rng, run.timeMax)
  run.timeLeft = run.timeMax
  updateHud()
  app.querySelector('.fi-sr').textContent = `${JOBS[run.def.job].name}: ${run.def.verb}`
  sfx.go()
}

function startGame() { run.phase = 'play'; run.phaseT = 0 }

function step(dt) {
  run.t += dt
  run.phaseT += dt
  stepFx(dt)
  if (run.phase === 'intro') {
    if (run.phaseT > 1.25) startGame()
    return
  }
  if (run.phase === 'play') {
    run.game.update?.(dt, run.t)
    run.timeLeft -= dt
    if (!run.game.state && run.timeLeft <= 0) run.game.state = run.def.survive ? 'win' : 'lose'
    if (run.game.state) {
      const win = run.game.state === 'win'
      const left = run.def.survive ? (win ? 0.6 : 0) : Math.max(0, run.timeLeft / run.timeMax)
      run.stats.push({ job: run.def.job, game: run.def.id, win, left })
      run.result = { win, points: win ? 100 + Math.round(left * 50) : 0 }
      run.score += run.result.points
      if (!win) run.lives -= 1
      run.phase = 'result'
      run.phaseT = 0
      win ? sfx.win() : sfx.lose()
      burst(win)
      updateHud()
      app.querySelector('.fi-sr').textContent = win ? `성공! ${run.result.points}점` : '실패. 안전모 하나를 잃었어요'
    }
    return
  }
  if (run.phase === 'result') {
    run.game.update?.(dt * 0.25, run.t)
    if (run.phaseT > 1.45) next()
  }
}

function burst(win) {
  const colors = win ? ['#ffd166', '#7fe3c7', '#5ec8f2', '#ff7ab6', '#ffffff', '#8ee07a'] : ['#ff5d6c', '#ffb35c', '#ffffff']
  const n = win ? 70 : 24
  for (let k = 0; k < n; k += 1) {
    const a = Math.random() * Math.PI * 2, v = (win ? 260 : 160) + Math.random() * 320
    run.parts.push({ x: W / 2, y: 330, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (win ? 220 : 60), r: Math.random() * 6, life: 1.4, size: 5 + Math.random() * 7, c: colors[k % colors.length], spin: (Math.random() - 0.5) * 12 })
  }
  run.flash = 1; run.flashColor = win ? '#ffffff' : '#ff5d6c'
  if (!win) run.shake = 0.45
}

function stepFx(dt) {
  run.shake = Math.max(0, run.shake - dt)
  run.flash = Math.max(0, run.flash - dt * 4)
  run.parts = run.parts.filter((p) => (p.life -= dt) > 0)
  for (const p of run.parts) { p.vy += 900 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.spin * dt }
}

function drawFx(g) {
  for (const p of run.parts) {
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, p.life * 1.5)
    g.fillStyle = p.c; g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
    g.restore()
  }
  if (run.flash > 0) { g.globalAlpha = run.flash * 0.35; g.fillStyle = run.flashColor; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
}

function updateHud() {
  const lives = app.querySelector('.fi-lives')
  if (!lives) return
  lives.innerHTML = [0, 1, 2].map((k) => `<i class="${k < run.lives ? 'on' : ''}"></i>`).join('')
  lives.setAttribute('aria-label', `남은 안전모 ${run.lives}개`)
  app.querySelector('.fi-score').textContent = `${run.score}점`
  app.querySelectorAll('.fi-dots li').forEach((li, k) => {
    const s = run.stats[k]
    li.className = s ? (s.win ? 'win' : 'lose') : k === run.i ? 'now' : ''
  })
}

function drawFrame(g) {
  const job = JOBS[run.def.job]
  if (run.phase === 'intro') {
    const k = Math.min(1, run.phaseT / 0.25)
    const grd = g.createLinearGradient(0, 0, W, H)
    grd.addColorStop(0, '#0b1d2c'); grd.addColorStop(1, '#173a52')
    g.fillStyle = grd; g.fillRect(0, 0, W, H)
    g.strokeStyle = '#ffffff0d'; g.lineWidth = 1
    for (let x = 0; x <= W; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke() }
    for (let y = 0; y <= H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }
    const rays = run.t * 0.4
    g.save(); g.translate(W / 2, 400)
    for (let r = 0; r < 14; r += 1) { g.rotate(Math.PI * 2 / 14); g.fillStyle = r % 2 ? '#ffffff06' : '#ffffff0c'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 700, rays, rays + 0.2); g.fill() }
    g.restore()
    g.save(); g.translate(W / 2, H / 2); g.rotate(-0.06)
    g.fillStyle = job.color
    g.fillRect(-W, -140, W * 2, 280 * k)
    g.fillStyle = '#00000014'
    for (let x = -W; x < W; x += 36) { g.beginPath(); g.moveTo(x, -140); g.lineTo(x + 18, -140); g.lineTo(x + 18 - 140, 140 * k * 2 - 140); g.lineTo(x - 140, 140 * k * 2 - 140); g.fill() }
    g.fillStyle = '#ffffff55'; g.fillRect(-W, -140, W * 2, 4)
    g.fillStyle = '#00000033'; g.fillRect(-W, -140 + 280 * k - 4, W * 2, 4)
    g.restore()
    const stage = Math.floor(run.i / 4)
    text(g, `${run.i + 1} / ${run.order.length}${stage > 0 || run.bonusLevel ? ` · 속도 ${'▲'.repeat(Math.min(4, stage + run.bonusLevel))}` : ''}`, W / 2, 190, { size: 22, color: '#ffffffaa' })
    text(g, job.name, W / 2, 340, { size: 30, color: C.ink })
    const s = 1 + (1 - k) * 0.8
    g.save(); g.translate(W / 2, 410); g.scale(s, s)
    text(g, run.def.verb, 0, 0, { size: run.def.verb.length > 9 ? 46 : 58, weight: 900, color: '#fff', stroke: C.ink })
    g.restore()
    wrapLine(g, job.line, 600)
    text(g, '탭하면 바로 시작 · Space', W / 2, 700, { size: 16, weight: 600, color: '#ffffff77' })
    return
  }
  g.save()
  if (run.shake > 0) g.translate((Math.random() - 0.5) * 18 * run.shake, (Math.random() - 0.5) * 12 * run.shake)
  run.game.draw(g, run.t)
  g.restore()
  // 상단 직무 띠
  g.fillStyle = '#0b1d2cdd'; g.fillRect(0, 0, W, 86)
  g.fillStyle = job.color; g.fillRect(0, 82, W, 4)
  text(g, job.name, 22, 30, { size: 17, color: job.color, align: 'left' })
  text(g, run.def.verb, 22, 60, { size: 26, weight: 900, color: '#fff', align: 'left' })
  // 타이머 (항적)
  const frac = Math.max(0, run.timeLeft / run.timeMax)
  g.fillStyle = '#0b1d2caa'; g.fillRect(0, H - 22, W, 22)
  g.fillStyle = frac < 0.3 ? C.red : run.def.survive ? C.mint : C.amber
  g.fillRect(0, H - 22, W * frac, 22)
  g.fillStyle = '#ffffff55'; g.fillRect(0, H - 22, W * frac, 5)
  if (run.def.survive && run.phase === 'play') text(g, '끝까지 버티면 성공', W - 12, H - 11, { size: 13, color: '#0b1d2c', align: 'right' })
  if (run.phase === 'result') {
    const k = Math.min(1, run.phaseT / 0.18)
    g.fillStyle = run.result.win ? '#0b2d1ecc' : '#3a0d14cc'
    g.fillRect(0, 0, W, H)
    g.save(); g.translate(W / 2, 330); g.scale(0.6 + k * 0.4, 0.6 + k * 0.4); g.rotate(-0.05)
    text(g, run.result.win ? '성공!' : '아쉬워요!', 0, 0, { size: 84, weight: 900, color: run.result.win ? C.green : C.red, stroke: C.ink })
    g.restore()
    text(g, run.result.win ? `+${run.result.points}점` : `안전모 -1 · 남은 ${run.lives}개`, W / 2, 420, { size: 26, color: '#fff' })
    g.fillStyle = '#ffffff12'
    g.beginPath(); g.roundRect(50, 480, 500, 150, 18); g.fill()
    text(g, `이 일을 하는 사람 · ${job.name}`, W / 2, 516, { size: 18, color: job.color })
    wrapLine(g, job.line, 566, 22, '#eef6fa')
  }
  drawFx(g)
}

function wrapLine(g, str, y, size = 18, color = '#d6e6ef') {
  g.font = `600 ${size}px ${FONT}`
  const words = str.split(' ')
  const lines = []
  let cur = ''
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w
    if (g.measureText(t).width > 470 && cur) { lines.push(cur); cur = w } else cur = t
  }
  if (cur) lines.push(cur)
  g.save()
  lines.forEach((line, k) => text(g, line, W / 2, y + (k - (lines.length - 1) / 2) * (size + 8), { size, weight: 600, color }))
  g.restore()
}

// ---------- 결과 ----------
function finish() {
  const stats = run.stats
  window.__lastStats = stats.filter((s) => !s.win).map((s) => s.game)
  const bonus = run.bonusLevel
  const outOfLives = run.lives <= 0 && run.i < run.order.length
  stopLoop()
  window.onresize = null
  const result = computeResult(stats, player.major)
  const prevBest = save.best
  save = writeSave(storage, save, result, stats)
  lastRunCleared = result.cleared
  resultScreen(result, stats, prevBest, bonus, outOfLives)
}

function resultScreen(result, stats, prevBest, bonus, allOut) {
  const type = result.type
  const major = MAJORS.find((m) => m.id === player.major)
  const newBest = result.score > prevBest
  app.innerHTML = `
    <section class="fi-result">
      <article class="fi-type" style="--c:${type.color}">
        <span class="fi-eyebrow">${esc(player.name || '인턴')}님의 직무 유형</span>
        <h1><small>${type.name}형</small>${type.persona}</h1>
        <p>${type.detail}</p>
        <dl class="fi-stats">
          <div><dt>점수</dt><dd>${result.score}${newBest ? '<em>최고 기록!</em>' : ''}</dd></div>
          <div><dt>성공</dt><dd>${result.cleared} / ${result.played}</dd></div>
          <div><dt>체험 직무</dt><dd>${save.unlocked.length} / 9</dd></div>
        </dl>
        ${allOut ? `<p class="fi-warn">안전모를 모두 잃어 ${result.played}번째 미션에서 멈췄어요. 다시 하면 남은 직무도 만날 수 있어요.</p>` : ''}
        ${bonus ? '<p class="fi-warn ok">2회차 속도로 플레이했어요.</p>' : ''}
      </article>

      <section class="fi-top" aria-labelledby="fi-top-title">
        <h2 id="fi-top-title">나와 잘 맞는 직무 TOP 3</h2>
        <div class="fi-top-grid">${result.top.map((id, k) => {
          const job = JOBS[id]
          const match = job.majors.includes(player.major)
          return `<article style="--c:${job.color}"><span class="fi-rank">${k + 1}</span><h3>${job.name}</h3><p>${job.line}</p>
            <p class="fi-majors-line">관련 전공 · ${job.majors.map((m) => MAJORS.find((x) => x.id === m).name).join(', ')}${match ? ' <b>✓ 내 전공</b>' : ''}</p></article>`
        }).join('')}</div>
        <p class="fi-major-note">${result.majorMatch.length ? `${major.name} 전공과 바로 이어지는 직무가 TOP 3에 ${result.majorMatch.length}개 있어요.` : `${major.name} 전공이어도 괜찮아요. 함정 한 척에는 다양한 전공이 모여 일해요.`}</p>
      </section>

      <section class="fi-bars" aria-labelledby="fi-bars-title">
        <h2 id="fi-bars-title">직무별 손맛</h2>
        <ul>${JOB_IDS.map((id) => {
          const job = JOBS[id]
          const v = Math.round(result.affinity[id] * 100)
          const played = stats.some((s) => s.job === id)
          return `<li style="--c:${job.color}"><span>${job.name}</span><i><b style="width:${v}%"></b></i><em>${played ? v : '—'}</em></li>`
        }).join('')}</ul>
        <p class="fi-note">성공하면 100점, 빨리 끝낼수록 최대 50점이 더해져요. 막대는 직무별 평균을 150점 만점에 견준 값이에요.</p>
      </section>

      <section class="fi-cert" aria-labelledby="fi-cert-title">
        <h2 id="fi-cert-title">수료증</h2>
        <canvas id="fi-cert" width="1080" height="1350" aria-label="번개 인턴십 수료증 미리보기"></canvas>
        <div class="fi-cert-actions">
          <label class="fi-name">이름<input id="fi-cert-name" maxlength="12" value="${esc(player.name)}" placeholder="이름 입력"></label>
          <button type="button" class="fi-btn" id="fi-save">이미지로 저장</button>
          <button type="button" class="fi-btn ghost" id="fi-share" hidden>공유하기</button>
        </div>
      </section>

      ${factsBlock()}

      <section class="fi-next">
        <h2>다음 단계</h2>
        <p>이 게임의 미니게임은 실제 업무를 아주 짧게 줄인 체험이에요. 직무와 채용 공고는 HD현대 공식 채용 페이지에서 확인할 수 있어요.</p>
        <div class="fi-next-actions">
          <button type="button" class="fi-cta" id="fi-again">${result.cleared >= 10 ? '2회차 도전 (속도 UP)' : '다시 도전하기'}</button>
          <button type="button" class="fi-btn ghost" id="fi-home">처음 화면</button>
          <a class="fi-btn ghost" href="./hub.html">게임 센터</a>
        </div>
      </section>
    </section>`
  const certCanvas = app.querySelector('#fi-cert')
  const nameInput = app.querySelector('#fi-cert-name')
  const paint = () => drawCertificate(certCanvas, { name: nameInput.value.trim() || '인턴', result })
  paint()
  nameInput.addEventListener('input', () => { player.name = nameInput.value.trim(); paint() })
  app.querySelector('#fi-save').addEventListener('click', () => {
    const a = document.createElement('a')
    a.href = certCanvas.toDataURL('image/png')
    a.download = `번개인턴십-수료증-${result.score}.png`
    a.click()
  })
  const share = app.querySelector('#fi-share')
  if (navigator.share && navigator.canShare) {
    share.hidden = false
    share.addEventListener('click', () => certCanvas.toBlob(async (blob) => {
      const file = new File([blob], 'flash-intern.png', { type: 'image/png' })
      const data = { title: '번개 인턴십 수료증', text: `나는 함정사업부 '${type.persona}'(${type.name}형)! ${result.score}점`, files: [file] }
      try { if (navigator.canShare(data)) await navigator.share(data) } catch { /* 취소 */ }
    }))
  }
  app.querySelector('#fi-again').addEventListener('click', () => runScreen(result.cleared >= 10 ? bonus + 1 : 0))
  app.querySelector('#fi-home').addEventListener('click', titleScreen)
  app.querySelector('.fi-type h1').focus?.()
  window.scrollTo(0, 0)
}

function drawCertificate(canvas, { name, result }) {
  const g = canvas.getContext('2d')
  const w = canvas.width, h = canvas.height
  const type = result.type
  const grd = g.createLinearGradient(0, 0, 0, h)
  grd.addColorStop(0, '#0b1d2c'); grd.addColorStop(1, '#14405c')
  g.fillStyle = grd; g.fillRect(0, 0, w, h)
  g.strokeStyle = '#ffffff10'; g.lineWidth = 2
  for (let x = 0; x < w; x += 54) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
  for (let y = 0; y < h; y += 54) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
  g.strokeStyle = type.color; g.lineWidth = 6
  g.strokeRect(40, 40, w - 80, h - 80)
  g.lineWidth = 2; g.strokeRect(58, 58, w - 116, h - 116)
  const T = (s, x, y, size, color = '#fff', weight = 800, align = 'center') => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y) }
  T('함정사업부 대학생 직무 체험', w / 2, 150, 34, '#9fc3d6', 700)
  T('번개 인턴십 수료증', w / 2, 225, 76, '#fff', 900)
  T(`${name} 님`, w / 2, 350, 64, type.color, 900)
  T('위 사람은 함정 한 척의 수주부터 인도까지 이어지는', w / 2, 440, 32, '#d6e6ef', 600)
  T('아홉 가지 직무를 번개처럼 체험하였기에 이 증서를 드립니다.', w / 2, 488, 32, '#d6e6ef', 600)
  g.fillStyle = '#ffffff10'; g.beginPath(); g.roundRect(120, 560, w - 240, 300, 28); g.fill()
  T('나의 직무 유형', w / 2, 615, 30, '#9fc3d6', 700)
  T(type.persona, w / 2, 700, 84, '#fff', 900)
  T(`${type.name}형`, w / 2, 790, 40, type.color, 800)
  T(`점수 ${result.score}  ·  성공 ${result.cleared}/${result.played}`, w / 2, 930, 38, '#fff', 800)
  T(`추천 직무  ${result.top.map((id) => JOBS[id].name).join(' · ')}`, w / 2, 995, 32, '#d6e6ef', 700)
  g.save(); g.beginPath(); g.rect(60, 1060, w - 120, 230); g.clip()
  const wg = g.createLinearGradient(0, 1150, 0, 1290)
  wg.addColorStop(0, '#1f6f95'); wg.addColorStop(1, '#0b3550')
  g.fillStyle = wg; g.fillRect(60, 1150, w - 120, 140)
  shipSide(g, 'destroyer', w / 2 + 60, 1152, 1.5)
  bowWave(g, w / 2 + 60, 1152, 1.5)
  shipSide(g, 'sub', w / 2 - 180, 1232, 0.9)
  waterFront(g, 1152, 0, { alpha: 0.45, to: 1290, width: w })
  g.restore()
  const d = new Date()
  T(`${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.  ·  채용 홍보용 가상 체험`, w / 2, 1255, 26, '#ffffffcc', 600)
}

titleScreen()
