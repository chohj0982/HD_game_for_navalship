// 전투 화면: 부대 표지, 작은 지도, 증원 카드, 선택과 명령(마우스·터치·키보드)
import { UNITS, CLASSES } from './data.js'
import { HALF, SIZE } from './terrain.js'
import { badge, SIDE_COL, classIcon } from './icons.js'
import { sfx } from './sound.js'
import { cfg, ACTIONS, PAD_NAMES, actionOf, keyOf, keyName, padOf } from './settings.js'
import { padOn } from './pad.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
const LETTER = 'ABCDEFG'

export class Hud {
  constructor(o) {
    Object.assign(this, o)
    this.sel = new Set(); this.arm = null; this.box = null; this.hover = null; this.multi = false
    this.keys = new Set(); this.ptr = new Map(); this.t = 0; this.pings = []
    this.g = this.over.getContext('2d')
    this.off = new AbortController()
    this.dom(); this.map(); this.bind()
    this.steps = this.first ? this.lesson() : []
    this.hint(this.steps[0]?.text ?? this.sim.op.tip, this.steps.length ? 0 : 9)
  }

  $(q) { return this.root.querySelector(q) }
  dispose() { this.off.abort(); this.root.remove(); this.g.clearRect(0, 0, this.over.width, this.over.height) }

  dom() {
    const { sim } = this, deck = sim.sides[0].deck
    this.ui.innerHTML = ''
    const r = this.root = document.createElement('div'); r.className = 'hud'
    r.innerHTML = `<div class="top"><button id="pause">일시정지</button><div class="score"></div><button id="speed">1배속</button></div>
      <ol class="feed" aria-live="polite"></ol><p class="hint" hidden></p>
      <canvas class="mini" width="320" height="320" aria-label="작전 지도"></canvas>
      <div class="info" hidden></div>
      <div class="tools"><button id="box" aria-pressed="false">묶음 선택</button><button id="all">지상 전체</button>${sim.map.sea ? '<button id="fleet">함대 전체</button>' : ''}</div>
      <div class="cards"><div class="pts"><b></b><span>보급</span></div>${deck.length > 10 ? `<div class="tabs" role="group" aria-label="카드 묶음">${[['land', '육군'], ['sea', '해군'], ['air', '공군']].filter(([k]) => deck.some((id) => UNITS[id].dom === k)).map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join('')}</div>` : ''}<div class="row">${deck.map((id, i) => `<button data-id="${id}" title="${UNITS[id].name}: ${CLASSES[UNITS[id].cls].tip}"><img alt="" data-th="${id}" src="${this.thumbs.get(id) ?? classIcon(UNITS[id].cls)}"><b>${UNITS[id].name.split(' ').slice(0, 2).join(' ')}</b><em>${UNITS[id].cost}</em><kbd>${(i + 1) % 10}</kbd><i></i></button>`).join('')}</div></div>
      <div class="tip" hidden></div><p class="alarm" hidden role="alert"></p>`
    this.ui.append(r)
    this.mini = this.$('.mini'); this.mg = this.mini.getContext('2d')
    this.cards = [...r.querySelectorAll('.cards .row button')]
    this.shown = this.cards
    const tabs = r.querySelector('.tabs')
    if (tabs) { this.tab(sim.op.sea === 'west' ? 'sea' : 'land'); tabs.onclick = (e) => { const b = e.target.closest('button'); if (b) { sfx('ui'); this.tab(b.dataset.tab) } } }
  }

  /** 카드가 많을 때 육·해·공으로 나눠 보여 준다 */
  tab(k) {
    this.shown = this.cards.filter((c) => UNITS[c.dataset.id].dom === k)
    this.cards.forEach((c) => { c.hidden = !this.shown.includes(c) })
    this.shown.forEach((c, i) => { c.querySelector('kbd').textContent = i < 10 ? (i + 1) % 10 : '' })
    this.root.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === k)); this.tabK = k
  }

  /** 지형을 위에서 본 그림 */
  map() {
    const N = 160, c = document.createElement('canvas'); c.width = c.height = N
    const g = c.getContext('2d'), im = g.createImageData(N, N), m = this.sim.map, snow = this.world.snow
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
      const x = (i + 0.5) / N * SIZE - HALF, z = (j + 0.5) / N * SIZE - HALF
      const n = m.normal(x, z, 12), l = 0.62 + (n[0] * -0.5 + n[2] * -0.5) * 1.5 + m.height(x, z) * 0.0012
      let q = snow ? [205, 212, 218] : [112, 116, 78]
      const f = m.forest(x, z), rd = m.roadAt(x, z)
      q = q.map((v, k) => v + ((snow ? [96, 112, 104] : [52, 68, 42])[k] - v) * Math.min(1, f * 0.9))
      q = q.map((v, k) => v + ([182, 158, 122][k] - v) * rd * 0.85)
      if (m.sea) { const h = m.height(x, z); if (h < -0.3) { const d = Math.min(1, -h / 16); q = [74 - d * 48, 128 - d * 66, 140 - d * 52]; im.data.set([q[0], q[1], q[2], 255], (j * N + i) * 4); continue } if (h < 2.4) q = [196, 178, 134] }
      const k = (j * N + i) * 4; for (let s = 0; s < 3; s += 1) im.data[k + s] = clamp(q[s] * l * 1.25, 0, 255); im.data[k + 3] = 255
    }
    g.putImageData(im, 0, 0); this.base = c
  }

  resize(w, h) { const pr = Math.min(2, devicePixelRatio || 1); this.w = w; this.h = h; this.pr = pr; this.over.width = w * pr; this.over.height = h * pr; if (w < 700) this.world.cam.d = Math.max(this.world.cam.d, 330) }

  lesson() {
    const mine = () => this.sim.units.filter((u) => u.alive && u.side === 0)
    const T = this.touch
    return [
      { text: `아래 카드에서 무기를 고른 뒤, 보낼 땅을 ${T ? '누르세요' : '클릭하세요'}. 보급이 되는 만큼 부를 수 있어요.`, ok: () => mine().length > 0 },
      { text: `부대가 기지에서 나왔어요. 부대 표지를 ${T ? '눌러' : '클릭하거나 끌어서'} 골라 보세요.`, ok: () => this.sel.size > 0 },
      { text: `고른 부대를 흰 원 안 거점으로 보내세요. ${T ? '땅을 누르면' : '땅을 오른쪽 클릭하면'} 이동하며 싸워요.`, ok: () => mine().some((u) => u.order || u.path.length) },
      { text: '원 안에 우리 부대만 있으면 거점이 파랗게 바뀌고 점수가 올라요. 보병전투차는 두 배 빨라요.', ok: () => this.sim.zones.some((z) => z.own === 0) },
      { text: '거점을 하나 얻었어요. 적을 먼저 찾으려면 무인기, 멀리서 때리려면 자주포를 불러 보세요.', ok: () => this.t - this.stepT > 12 },
    ]
  }
  hint(text, secs = 0) { const p = this.$('.hint'); p.textContent = text; p.hidden = !text; this.hintT = secs ? this.t + secs : Infinity; this.stepT = this.t }

  say(text, side) {
    const f = this.$('.feed'), li = document.createElement('li'); li.textContent = text; li.className = side ? 'bad' : side === 0 ? 'good' : ''
    f.append(li); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => li.remove(), 6500)
  }

  events(list) {
    const { sim } = this
    for (const e of list) {
      if (e.k === 'cap') { const i = sim.zones.findIndex((z) => z.name === e.z); this.say(`거점 ${LETTER[i]}, ${e.side ? '적이 차지했어요' : '우리가 차지했어요'}`, e.side) } else if (e.k === 'neutral' && e.side) { const i = sim.zones.findIndex((z) => z.name === e.z); this.say(`거점 ${LETTER[i]}, 뺏기고 있어요`, 1) } else if (e.k === 'kill') {
        const v = this.names?.get(e.u)
        if (v && e.side === 0) { this.say(`${v.name} 손실`, 1); this.pings.push({ x: v.x, z: v.z, t: 0 }) } else if (v?.vis) this.say(`적 ${v.name} 격파`, 0)
      } else if (e.k === 'wave') { if (!e.side) this.say('상륙정이 해변으로 출발했어요', 0); else this.say('적 상륙정이 다가와요', 1) } else if (e.k === 'drop') { const v = sim.obj(e.u); if (v && !e.side) this.say(`${v.d.name}, 헬기에서 내렸어요`, 0) } else if (e.k === 'land-unit') { const v = sim.obj(e.u); if (v && !e.side) this.say(`${v.d.name} 상륙`, 0) } else if (e.k === 'tbm' && e.side) { this.alarm(`탄도미사일 접근 ${Math.round(e.T)}초`); this.pings.push({ x: e.x, z: e.z, t: 0 }); sfx('alarm') } else if (e.k === 'intercept' && e.kind !== 'asm') this.say(e.side ? `적이 ${e.kind === 'tbm' ? '탄도' : '순항'}미사일을 요격했어요` : `${e.kind === 'tbm' ? '탄도' : '순항'}미사일 요격 성공`, e.side ? 1 : 0)
      else if (e.k === 'rtb') { const v = this.names?.get(e.u); if (v) this.say(`${v.name}, 임무를 마치고 돌아가요`) }
    }
    this.names = new Map(sim.units.map((u) => [u.id, { name: u.d.name, x: u.x, z: u.z, vis: u.vis }]))
  }

  alarm(text) { const a = this.$('.alarm'); a.textContent = text; a.hidden = false; this.alarmT = this.t + 5 }

  // ---- 명령 ----
  picked() { return this.sim.units.filter((u) => u.alive && this.sel.has(u.id)) }

  at(px, py, side) {
    let b = null, s = this.touch ? 34 : 24
    for (const v of this.world.units.values()) {
      const u = v.u
      if (!u.alive || !u.vis || (side !== undefined && u.side !== side) || u.exit) continue
      const p = v.scr; if (!p?.ok) continue
      const d = Math.min(Math.hypot(p.x - px, p.y - py), Math.hypot(p.bx - px, p.by - py))
      if (d < s) { s = d; b = u }
    }
    return b
  }

  order(px, py, quick) {
    const us = this.picked(); if (!us.length) return
    const foe = this.at(px, py, 1)
    if (foe) { for (const u of us) if (u.w.some((w) => this.sim.canHit(w.q, foe))) this.sim.orderAttack(u, foe); else this.sim.orderMove(u, foe.x, foe.z, true); this.world.mark(foe.x, foe.z, 0xff6a50); sfx('order'); return }
    const p = this.world.pick(px, py)
    if (p) this.send(us, p.x, p.z, !quick)
  }

  send(us, x, z, fight = true) {
    // 진행 방향에 가로로 늘어선 대형
    const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cz = us.reduce((s, u) => s + u.z, 0) / us.length
    const a = Math.atan2(z - cz, x - cx), sx = -Math.sin(a), sz = Math.cos(a)
    us.filter((u) => u.sea).forEach((u, i, l) => { const c = i - (l.length - 1) / 2; this.sim.orderMove(u, x + sx * c * 150, z + sz * c * 150, fight) })
    const land = us.filter((u) => !u.air && !u.sea).sort((p, q) => (p.x * sx + p.z * sz) - (q.x * sx + q.z * sz)), per = Math.min(5, Math.ceil(Math.sqrt(land.length * 2)))
    land.forEach((u, i) => { const r = Math.floor(i / per), n = Math.min(per, land.length - r * per), c = i % per - (n - 1) / 2; const back = r * 30 + (u.cls === 'spg' || u.cls === 'mlrs' || u.cls === 'sam' ? 0 : 0); this.sim.orderMove(u, x + sx * c * 28 - Math.cos(a) * back, z + sz * c * 28 - Math.sin(a) * back, fight) })
    us.filter((u) => u.air).forEach((u, i) => this.sim.orderMove(u, x + sx * i * 40, z + sz * i * 40, true))
    this.world.mark(x, z, fight ? 0x7fd0ff : 0xd8f5a0); sfx('order')
  }

  call(id, x, z) {
    const why = this.sim.canCall(0, id)
    if (why) return this.say(why === 'points' ? '보급이 모자라요' : why === 'cool' ? '아직 준비 중이에요' : why === 'sea' ? '이 전장에는 바다가 없어요' : '부대가 가득 찼어요')
    if (x === undefined && UNITS[id].dom === 'sea') { const E = this.sim.zones.find((q) => q.sea); x = E.x - 120; z = E.z }
    if (x === undefined) { const own = this.sim.zones.filter((q) => q.own === 0).sort((a, b) => b.x - a.x)[0] ?? this.sim.zones.slice().sort((a, b) => a.x - b.x)[0]; x = own.x - 60; z = own.z }
    const u = this.sim.call(0, id, x, z)
    if (u) { sfx('call'); this.world.mark(x, z, 0x7fd0ff) }
    if (this.sim.canCall(0, id)) this.setArm(null)
  }
  setArm(id) { this.arm = id; this.cards.forEach((c) => c.setAttribute('aria-pressed', c.dataset.id === id)); document.body.classList.toggle('arming', Boolean(id)) }

  select(list, add) { if (!add) this.sel.clear(); for (const u of list) if (add && this.sel.has(u.id)) this.sel.delete(u.id); else this.sel.add(u.id); if (this.sel.size) sfx('ui'); this.panel(true) }

  followOne(chase) { const w = this.world; if (w.follow) { w.follow = null; w.chase = false; w.cam.d = Math.max(w.cam.d, 260); w.cam.pitch = 0.62 } else { const u = this.picked()[0]; if (!u) return this.say('따라갈 부대를 먼저 고르세요'); w.follow = u.id; w.chase = chase; w.cam.d = u.sea ? Math.max(60, u.d.len * 1.15) : u.jet ? 62 : 46; w.cam.pitch = 0.24 } this.panel(true) }

  // ---- 입력 ----
  bind() {
    const signal = this.off.signal, el = this.view, C = this.world.cam
    const on = (t, k, f, o = {}) => t.addEventListener(k, f, { signal, ...o })
    this.$('#pause').onclick = () => this.menu(true)
    this.$('#speed').onclick = () => { const s = { 1: 2, 2: 3, 3: 1 }[this.control.speed]; this.control.setSpeed(s); this.$('#speed').textContent = `${s}배속` }
    this.$('#all').onclick = () => this.select(this.sim.units.filter((u) => u.alive && u.side === 0 && !u.air && !u.sea))
    if (this.$('#fleet')) this.$('#fleet').onclick = () => this.select(this.sim.units.filter((u) => u.alive && u.side === 0 && u.sea && u.cls !== 'craft'))
    this.$('#box').onclick = () => { this.multi = !this.multi; this.$('#box').setAttribute('aria-pressed', this.multi) }
    this.$('.cards .row').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.id; if (this.arm === id) { this.setArm(null); this.call(id) } else { sfx('ui'); this.setArm(id); this.hint(`${UNITS[id].name}: 보낼 땅을 ${this.touch ? '누르세요' : '클릭하세요'}. 카드를 한 번 더 누르면 앞 거점으로 바로 가요.`, 5) } }

    const mini = (e) => { const r = this.mini.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * SIZE - HALF, (e.clientY - r.top) / r.height * SIZE - HALF] }
    on(this.mini, 'pointerdown', (e) => { e.preventDefault(); const [x, z] = mini(e); if (this.arm) return this.call(this.arm, x, z); if (e.button === 2) { const us = this.picked(); if (us.length) this.send(us, x, z, !e.shiftKey); return } this.mini.setPointerCapture(e.pointerId); this.drag = true; this.world.follow = null; C.x = x; C.z = z })
    on(this.mini, 'pointermove', (e) => { if (!this.drag) return; const [x, z] = mini(e); C.x = x; C.z = z })
    on(this.mini, 'pointerup', () => { this.drag = false })
    on(this.mini, 'contextmenu', (e) => e.preventDefault())
    on(el, 'contextmenu', (e) => e.preventDefault())

    on(el, 'pointerdown', (e) => {
      el.setPointerCapture(e.pointerId)
      this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, t: performance.now(), type: e.pointerType })
      if (this.ptr.size === 2) { this.box = null; const [a, b] = [...this.ptr.values()]; a.dead = b.dead = true; this.pinch = { l: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), y: (a.y + b.y) / 2 } }
    })
    on(el, 'pointermove', (e) => {
      const p = this.ptr.get(e.pointerId)
      this.mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null
      if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY
      if (this.ptr.size >= 2) {
        const [a, b] = [...this.ptr.values()], l = Math.hypot(a.x - b.x, a.y - b.y), g = Math.atan2(b.y - a.y, b.x - a.x), y = (a.y + b.y) / 2
        C.d = clamp(C.d * this.pinch.l / Math.max(20, l), 34, 1500); let q = g - this.pinch.a; if (q > 3) q -= 6.283; if (q < -3) q += 6.283
        C.yaw -= q; C.pitch = clamp(C.pitch + (y - this.pinch.y) * 0.003, 0.12, 1.45); this.pinch = { l, a: g, y }; return
      }
      const far = Math.hypot(p.x - p.x0, p.y - p.y0) > (p.type === 'mouse' ? 5 : 11)
      if (far) p.moved = true
      if (!p.moved || p.dead) return
      const boxing = p.type === 'mouse' ? p.b === 0 && !this.world.follow : this.multi
      if (boxing) this.box = [p.x0, p.y0, p.x, p.y]
      else if (p.b === 1 || this.world.follow) { C.yaw += dx * 0.005 * cfg.rot / 100; C.pitch = clamp(C.pitch + dy * 0.004 * cfg.rot / 100 * (cfg.invert ? -1 : 1), 0.1, 1.45); this.world.chase = false } else this.pan(-dx, -dy)
    })
    const up = (e) => {
      const p = this.ptr.get(e.pointerId); if (!p) return
      this.ptr.delete(e.pointerId)
      if (this.box) { const [a, b, c, d] = this.box; this.box = null; if (e.type === 'pointercancel') return; const x0 = Math.min(a, c), x1 = Math.max(a, c), y0 = Math.min(b, d), y1 = Math.max(b, d); const l = []; for (const v of this.world.units.values()) if (v.u.side === 0 && v.u.alive && !v.u.exit && v.scr?.ok && v.scr.bx > x0 && v.scr.bx < x1 && v.scr.by > y0 && v.scr.by < y1) l.push(v.u); this.select(l, e.shiftKey); if (this.multi) this.$('#box').click(); return }
      if (p.moved || p.dead || e.type === 'pointercancel') return
      this.tap(p.x, p.y, p.b, p.type !== 'mouse', e.shiftKey)
    }
    on(el, 'pointerup', up); on(el, 'pointercancel', up)
    on(el, 'wheel', (e) => { e.preventDefault(); C.d = clamp(C.d * Math.exp(clamp(e.deltaY, -120, 120) * 0.0014 * cfg.zoom / 100), this.world.follow ? 20 : 34, 1500) }, { passive: false })
    on(window, 'keydown', (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return
      if (this.ui.querySelector('.menu,.result')) { if (e.code === 'Escape' && this.ui.querySelector('.menu')) this.menu(false); return }
      if (document.querySelector('.setup')) return
      const k = e.code
      if (/^Digit/.test(k)) return this.shown[(Number(k[5]) + 9) % 10]?.click()
      if (k === 'Escape') return this.act('back', true)
      const a = actionOf(k)
      if (a) { if (['Tab', 'Space'].includes(k) || /^(Alt|F\d)/.test(k)) e.preventDefault(); if (!e.repeat) this.act(a, true) } else this.keys.add(k)
    })
    this.pad = { act: (a, d) => this.act(a, d, true), axis: (...v) => this.axis(...v) }
    on(window, 'keyup', (e) => { this.keys.delete(e.code); const a = actionOf(e.code); if (a) this.keys.delete(a) }); on(window, 'blur', () => this.keys.clear())
  }

  /** 키보드와 게임패드가 함께 쓰는 동작 */
  act(a, down, pad) {
    if (!down) return this.keys.delete(a)
    const mine = (f) => this.sim.units.filter((u) => u.alive && u.side === 0 && f(u)), cx = this.w / 2, cy = this.h / 2
    switch (a) {
      case 'pick': return this.tap(cx, cy, 0, false, false)
      case 'order': return this.sel.size ? this.order(cx, cy) : this.say('먼저 부대를 고르세요')
      case 'ground': return this.$('#all').click()
      case 'fleet': return this.$('#fleet')?.click()
      case 'same': { const t = new Set(this.picked().map((u) => u.type)); if (t.size) this.select(mine((u) => t.has(u.type))); return }
      case 'stop': return this.picked().forEach((u) => this.sim.orderStop(u))
      case 'home': return this.picked().forEach((u) => this.sim.orderReturn(u))
      case 'follow': return this.followOne(false)
      case 'chase': return this.followOne(true)
      case 'tab': { if (!this.tabK) return; const t = [...this.root.querySelectorAll('.tabs button')].map((b) => b.dataset.tab); this.setArm(null); return this.tab(t[(t.indexOf(this.tabK) + 1) % t.length]) }
      case 'prev': case 'next': { const n = this.shown.length, i = this.shown.findIndex((c) => c.dataset.id === this.arm), c = this.shown[i < 0 ? (a === 'next' ? 0 : n - 1) : (i + (a === 'next' ? 1 : n - 1)) % n]; if (!c) return; sfx('ui'); this.setArm(c.dataset.id); c.scrollIntoView({ block: 'nearest', inline: 'center' }); return this.hint(`${UNITS[this.arm].name} · 보급 ${UNITS[this.arm].cost}. ${pad ? '조준점을 보낼 땅에 맞추고 고르기 단추를 누르세요.' : '보낼 땅을 클릭하세요.'}`, 5) }
      case 'speed': return this.$('#speed').click()
      case 'pause': this.control.pause(); return this.hint(this.control.paused ? `멈췄어요. 멈춘 동안에도 명령할 수 있어요. ${pad ? PAD_NAMES[padOf('pause')] ?? '' : keyName(keyOf('pause'))} 단추로 이어 가요.` : '', 0)
      case 'back': if (this.arm) this.setArm(null); else if (this.world.follow) this.followOne(); else if (this.sel.size) this.select([]); else if (!pad) this.menu(true); return
      case 'menu': return this.menu(true)
      default: return this.keys.add(a)
    }
  }

  /** 게임패드 스틱: 왼쪽은 이동, 오른쪽은 회전과 각도 */
  axis(lx, ly, rx, ry, dt) {
    const C = this.world.cam, r = cfg.rot / 100
    if (lx || ly) this.pan(lx * dt * 700 * cfg.pan / 100, ly * dt * 600 * cfg.pan / 100)
    if (rx || ry) { C.yaw += rx * dt * 1.9 * r; C.pitch = clamp(C.pitch + ry * dt * 1.1 * r * (cfg.invert ? -1 : 1), 0.1, 1.45); if (rx) this.world.chase = false }
  }

  pan(dx, dy) { const C = this.world.cam, k = C.d * 0.0016 / 1, c = Math.cos(C.yaw), s = Math.sin(C.yaw); const f = -dy * k / Math.max(0.45, Math.sin(C.pitch)), r = dx * k; this.world.follow = null; this.world.chase = false; C.x += c * f - s * r; C.z += s * f + c * r }

  tap(x, y, b, touch, shift) {
    if (this.arm) { if (b === 2) return this.setArm(null); const p = this.world.pick(x, y); if (p) this.call(this.arm, p.x, p.z); return }
    if (b === 2) return this.order(x, y, shift)
    if (b !== 0) return
    const mine = this.at(x, y, 0)
    if (mine) {
      const now = performance.now()
      if (this.lastTap?.id === mine.id && now - this.lastTap.t < 380) this.select(this.sim.units.filter((u) => u.alive && u.side === 0 && u.type === mine.type))
      else this.select([mine], shift)
      this.lastTap = { id: mine.id, t: now }
      return
    }
    if (touch && this.sel.size) return this.order(x, y)
    if (!touch) this.select([])
  }

  menu(open) {
    this.ui.querySelector('.menu')?.remove()
    this.control.pause(open)
    if (!open) return
    const m = document.createElement('section'); m.className = 'menu'; m.role = 'dialog'
    const K = (a) => keyName(keyOf(a)), P = (a) => PAD_NAMES[padOf(a)] ?? '없음'
    const keys = padOn()
      ? [['이동 · 회전과 각도', '왼쪽 스틱 · 오른쪽 스틱'], ...['pick', 'order', 'back', 'zoomIn', 'zoomOut', 'prev', 'next', 'tab', 'ground', 'fleet', 'follow', 'stop', 'pause'].map((a) => [ACTIONS.find((q) => q.id === a).name, P(a)])]
      : this.touch
        ? [['부대 고르기', '부대 표지를 누르기, 두 번 누르면 같은 무기 모두'], ['이동·공격', '부대를 고른 뒤 땅이나 적을 누르기'], ['지도 움직이기', '한 손가락으로 끌기'], ['확대·회전·각도', '두 손가락으로 벌리기, 돌리기, 위아래로 밀기'], ['여러 부대', '묶음 선택을 켜고 끌기']]
        : [['부대 고르기', '클릭, 끌어서 묶기, 두 번 클릭하면 같은 무기 모두'], ['이동하며 공격', '오른쪽 클릭 (Shift를 누르면 멈추지 않고 이동)'], ['지도 움직이기', `${['up', 'left', 'down', 'right'].map(K).join(' ')}, 화살표, 오른쪽 버튼으로 끌기`], ['회전·각도', `${K('rotL')}, ${K('rotR')} 또는 가운데 버튼으로 끌기`], ['확대', `휠 또는 ${K('zoomIn')}, ${K('zoomOut')}`], ['무기 부르기', '숫자 1~0 다음 땅 클릭'], ['따라가기 · 추격 시점', `${K('follow')} · ${K('chase')}`], ['정지 · 항공기 귀환', `${K('stop')} · ${K('home')}`], ['지상 전체 · 함대 전체', `${K('ground')} · ${K('fleet')}`], ['육군·해군·공군 카드', K('tab')], ['잠깐 멈추고 명령', K('pause')]]
    m.innerHTML = `<div><h2>잠깐 멈춤</h2><dl>${keys.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="go"><button class="main" id="m-go">계속하기</button><button id="m-s">설정</button><button id="m-re">처음부터</button><button id="m-out">작전 나가기</button></div></div>`
    this.ui.append(m)
    const q = (i) => m.querySelector(i)
    q('#m-go').onclick = () => this.menu(false); q('#m-go').focus()
    q('#m-s').onclick = () => this.control.setup({ onClose: () => { if (m.isConnected) this.menu(true) } })
    q('#m-re').onclick = () => { this.menu(false); this.control.restart() }; q('#m-out').onclick = () => { this.menu(false); this.control.quit() }
  }

  // ---- 매 프레임 ----
  frame(dt) {
    this.t += dt
    const C = this.world.cam, K = this.keys
    const k = (a, b) => (K.has(a) || K.has(b) ? 1 : 0), E = cfg.edge && this.mouse && !this.ptr.size && document.hasFocus() ? this.mouse : null
    const px = k('right', 'ArrowRight') - k('left', 'ArrowLeft') + (E ? (E[0] > this.w - 6) - (E[0] < 6) : 0), py = k('down', 'ArrowDown') - k('up', 'ArrowUp') + (E ? (E[1] > this.h - 6) - (E[1] < 6) : 0)
    if (px || py) this.pan(px * dt * 620 * cfg.pan / 100, py * dt * 520 * cfg.pan / 100)
    C.yaw += (k('rotR') - k('rotL')) * dt * 1.2 * cfg.rot / 100
    const z = k('zoomOut') - k('zoomIn'); if (z) C.d = clamp(C.d * Math.exp(z * dt * 1.5 * cfg.zoom / 100), this.world.follow ? 20 : 34, 1500)
    for (const id of this.sel) { const u = this.sim.byId?.get(id) ?? this.sim.units.find((q) => q.id === id); if (!u || !u.alive || u.exit) this.sel.delete(id) }
    const st = this.steps[0]
    if (st?.ok()) { this.steps.shift(); this.hint(this.steps[0]?.text ?? '') } else if (this.t > this.hintT) this.hint(this.steps[0]?.text ?? '')
    if (this.alarmT && this.t > this.alarmT) { this.alarmT = 0; this.$('.alarm').hidden = true }
    this.draw(dt)
    if (this.t > (this.uiT ?? 0)) { this.uiT = this.t + 0.2; this.status(); this.panel(); this.miniMap() }
  }

  status() {
    const { sim } = this, s = sim.sides[0], op = sim.op
    const time = mmss(op.time - sim.t)
    const zs = sim.zones.map((z, i) => `<i class="z${z.own}${z.contested ? ' hot' : ''}">${LETTER[i]}</i>`).join('')
    let h
    if (sim.scored) h = `<b class="us">${Math.floor(sim.sides[0].score)}</b><span class="bar"><i style="width:${Math.min(100, sim.sides[0].score / op.goal * 100)}%"></i></span><span class="mid">${zs}<time>${time}</time></span><span class="bar foe"><i style="width:${Math.min(100, sim.sides[1].score / op.goal * 100)}%"></i></span><b class="them">${Math.floor(sim.sides[1].score)}</b>`
    else if (op.kind === 'strike') h = `<b class="them">방공 진지 ${sim.sitesLeft ?? op.sites}/${op.sites}</b><span class="mid"><time>${time}</time></span>`
    else if (op.kind === 'landing') h = `<b class="us">남은 땅 ${sim.sitesLeft ?? 4}</b><span class="mid">${zs}<time>${time}</time></span>`
    else h = `<b class="us">사령부</b><span class="bar"><i style="width:${Math.max(0, sim.hq.hp / sim.hq.max * 100)}%"></i></span><span class="mid">${zs}<time>${time}</time></span>`
    if (h !== this.sh) this.$('.score').innerHTML = this.sh = h
    this.$('.pts b').textContent = Math.floor(s.points)
    for (const c of this.cards) {
      const id = c.dataset.id, d = UNITS[id], cd = Math.max(0, (s.cool[id] ?? 0) - sim.t) / (d.dom === 'air' ? 22 : d.dom === 'sea' ? 30 : d.cls === 'tbm' ? 40 : 7)
      c.classList.toggle('no', s.points < d.cost); c.lastElementChild.style.height = `${Math.max(cd * 100, s.points < d.cost ? (1 - s.points / d.cost) * 100 : 0)}%`
    }
  }

  panel(force) {
    const box = this.$('.info'), us = this.picked()
    document.body.classList.toggle('picked', us.length > 0)
    if (!us.length) { box.hidden = true; this.ph = ''; return }
    const u = us[0], one = us.length === 1
    const air = us.some((q) => q.air), fol = this.world.follow
    const count = {}; us.forEach((q) => { count[q.d.name] = (count[q.d.name] ?? 0) + 1 })
    const head = one ? `<b>${u.d.name}</b><span>${CLASSES[u.cls].name} · 내구 ${Math.ceil(u.hp / u.max * 100)}%</span><ul>${u.w.filter((w) => w.q.ammo > 0).map((w) => `<li>${w.q.name}<em>${w.ammo}</em></li>`).join('')}${u.air ? `<li>연료<em>${mmss(u.fuel)}</em></li>` : ''}${u.cls === 'lhd' ? `<li>${u.far ? '해변에 더 가까이' : '상륙 부대'}<em>${u.waves}/${u.d.waves}</em></li>` : ''}</ul>` : `<b>부대 ${us.length}개</b><ul>${Object.entries(count).slice(0, 5).map(([k, n]) => `<li>${k}<em>${n}</em></li>`).join('')}</ul>`
    const btn = `<div><button data-a="stop">정지</button>${air ? '<button data-a="home">귀환</button>' : ''}<button data-a="follow">${fol ? '전체 보기' : '따라가기'}</button><button data-a="none">해제</button></div>`
    const h = head + btn
    if (h === this.ph && !force) return
    this.ph = h
    if (!this.infoOn) { this.infoOn = true; box.addEventListener('pointerup', (e) => { const a = e.target.closest('button')?.dataset.a; if (!a) return; if (a === 'stop') this.picked().forEach((q) => this.sim.orderStop(q)); if (a === 'home') this.picked().forEach((q) => this.sim.orderReturn(q)); if (a === 'follow') this.followOne(true); if (a === 'none') { if (this.world.follow) this.followOne(); this.select([]) } sfx('ui') }, { signal: this.off.signal }) }
    box.innerHTML = h; box.hidden = false
  }

  draw() {
    const { g, world, sim, pr } = this
    if (!pr) return
    g.setTransform(pr, 0, 0, pr, 0, 0); g.clearRect(0, 0, this.w, this.h)
    const close = world.follow && world.cam.d < 90
    g.textAlign = 'center'; g.textBaseline = 'middle'
    // 거점
    sim.zones.forEach((z, i) => {
      const p = world.project(z.x, sim.map.surf(z.x, z.z) + 34, z.z)
      if (!p.ok || p.x < -40 || p.x > this.w + 40 || close) return
      const col = z.own < 0 ? '#ece6d2' : SIDE_COL[z.own], R = 15
      g.beginPath(); g.arc(p.x, p.y, R, 0, 7); g.fillStyle = 'rgba(17,20,14,.78)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(236,230,210,.28)'; g.stroke()
      const pc = z.own >= 0 ? z.own : z.cap ?? 0
      g.beginPath(); g.arc(p.x, p.y, R, -Math.PI / 2, -Math.PI / 2 + 6.283 * z.prog); g.strokeStyle = z.contested && Math.sin(this.t * 9) > 0 ? '#ffd257' : z.prog ? SIDE_COL[pc] : col; g.stroke()
      g.fillStyle = col; g.font = '700 15px "IBM Plex Sans KR",sans-serif'; g.fillText(LETTER[i], p.x, p.y + 1)
    })
    // 경로
    for (const u of this.picked()) if (u.path.length) { const e = u.path[u.path.length - 1], a = world.units.get(u.id)?.scr, b = world.project(e[0], sim.map.surf(e[0], e[1]) + 1, e[1]); if (a?.ok && b.ok) { g.setLineDash([5, 6]); g.lineWidth = 1.4; g.strokeStyle = 'rgba(140,208,255,.6)'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]) } }
    // 부대 표지
    const small = this.w < 700, S = small ? 11 : 12.5
    const vs = [...world.units.values()].filter((v) => v.u.alive && v.x !== undefined)
    const placed = []
    for (const v of vs) {
      const u = v.u, up = u.sub ? 14 : u.sea ? (u.cls === 'craft' ? 14 : 38) : (u.air ? 9 : 8) * 1.5
      const q = world.project(v.x, v.y + 1.5, v.z); v.scr = q
      const t = world.project(v.x, v.y + up, v.z); q.bx = t.x; q.by = t.y - S - 5
      q.ok = q.ok && t.x > -30 && t.x < this.w + 30 && t.y > -30 && t.y < this.h + 30
      if (!q.ok || v.show < 0.3) continue
      for (const o of placed) if (Math.abs(o.bx - q.bx) < S * 1.7 && Math.abs(o.by - q.by) < S * 1.25) q.by = o.by - S * 1.3
      placed.push(q)
      if (close) continue
      const sel = this.sel.has(u.id)
      g.globalAlpha = v.show
      badge(g, q.bx, q.by, S, u.side, u.cls, { sel })
      const w = S * 1.76, k = u.hp / u.max, y = q.by + S * (u.side ? 0.95 : 0.76)
      if (k < 0.995 || sel) { g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(q.bx - w / 2, y, w, 3.5); g.fillStyle = k > 0.55 ? '#9ad65c' : k > 0.28 ? '#ffc53d' : '#ff5a46'; g.fillRect(q.bx - w / 2, y, w * k, 3.5) }
      g.globalAlpha = 1
    }
    // 화면 밖 전투 알림
    this.pings = this.pings.filter((p) => { p.t += 0.016; return p.t < 4 })
    if (this.box) { const [a, b, c, d] = this.box; g.fillStyle = 'rgba(87,178,255,.13)'; g.strokeStyle = '#8fd0ff'; g.lineWidth = 1.4; g.fillRect(a, b, c - a, d - b); g.strokeRect(a, b, c - a, d - b) }
    if (padOn()) { // 게임패드 조준점
      const x = this.w / 2, y = this.h / 2, f = this.at(x, y), c = f ? SIDE_COL[f.side] : this.arm ? '#ff8a3d' : '#ece6d2'
      g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.55)'; for (const w of [4, 2]) { g.lineWidth = w; if (w === 2) g.strokeStyle = c; g.beginPath(); g.arc(x, y, 15, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * 11, y + b * 11); g.lineTo(x + a * 22, y + b * 22) } g.stroke() }
    }
    // 마우스 설명
    const tip = this.$('.tip'), h = this.mouse && !this.box && !close ? this.at(...this.mouse) : null
    document.body.classList.toggle('aim', Boolean(h?.side === 1 && this.sel.size))
    if (h) { if (this.hover !== h) { this.hover = h; tip.innerHTML = `<b>${h.side ? '적 ' : ''}${h.d.name}</b><span>${CLASSES[h.cls].name} · 내구 ${Math.ceil(h.hp / h.max * 100)}%</span><p>${CLASSES[h.cls].tip}</p>` } tip.hidden = false; tip.style.transform = `translate(${Math.min(this.w - 270, this.mouse[0] + 18)}px,${Math.max(10, Math.min(this.h - 300, this.mouse[1] + 16))}px)` } else if (this.hover) { this.hover = null; tip.hidden = true }
  }

  miniMap() {
    const { mg: g, sim, world } = this, N = 320, X = (v) => (v + HALF) / SIZE * N
    g.drawImage(this.base, 0, 0, N, N)
    sim.zones.forEach((z, i) => { const c = z.own < 0 ? '#ece6d2' : SIDE_COL[z.own]; g.beginPath(); g.arc(X(z.x), X(z.z), z.r / SIZE * N, 0, 7); g.globalAlpha = 0.35; g.fillStyle = c; g.fill(); g.globalAlpha = 1; g.lineWidth = 2.5; g.strokeStyle = c; g.stroke(); g.fillStyle = '#fff'; g.font = '700 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(LETTER[i], X(z.x), X(z.z)) })
    sim.map.bases.forEach((b, s) => { if (b.sea) return; g.fillStyle = SIDE_COL[s]; g.fillRect(X(b.x) - 6, X(b.z) - 6, 12, 12); g.strokeStyle = '#11140e'; g.lineWidth = 2; g.strokeRect(X(b.x) - 6, X(b.z) - 6, 12, 12) })
    for (const u of sim.units) { if (!u.alive || !u.vis) continue; const x = clamp(X(u.x), 5, N - 5), z = clamp(X(u.z), 5, N - 5); g.fillStyle = this.sel.has(u.id) ? '#fff' : SIDE_COL[u.side]; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.5; if (u.air) { g.save(); g.translate(x, z); g.rotate(u.h); g.beginPath(); g.moveTo(8, 0); g.lineTo(-6, 6); g.lineTo(-3, 0); g.lineTo(-6, -6); g.closePath(); g.fill(); g.stroke(); g.restore() } else if (u.sea && u.cls !== 'craft') { g.save(); g.translate(x, z); g.rotate(u.h); g.beginPath(); g.moveTo(11, 0); g.lineTo(3, 4); g.lineTo(-9, 4); g.lineTo(-9, -4); g.lineTo(3, -4); g.closePath(); g.fill(); g.stroke(); g.restore() } else { g.beginPath(); g.arc(x, z, 4.8, 0, 7); g.fill(); g.stroke() } }
    for (const p of this.pings) { g.beginPath(); g.arc(X(p.x), X(p.z), 6 + (p.t % 1) * 16, 0, 7); g.strokeStyle = '#ff5a46'; g.lineWidth = 2.5; g.stroke() }
    const c = world.cur, l = clamp(c.d * 0.62, 60, 900) / SIZE * N; g.save(); g.translate(X(c.x), X(c.z)); g.rotate(c.yaw); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-l * 0.55, -l * 0.42); g.lineTo(l * 0.8, -l * 0.85); g.lineTo(l * 0.8, l * 0.85); g.lineTo(-l * 0.55, l * 0.42); g.closePath(); g.stroke(); g.restore()
  }
}
