// 전차, 장갑차, 자주포, 다연장로켓을 직접 몬다. 규칙은 drive-sim.js, 여기는 화면과 조작
import './drive.css'
import { cfg } from './settings.js'
import { wrap, clamp, sight, ground } from './drive-sim.js'

// ---- 화면과 조작 ----
const WHY = { ammo: '탄약이 없어요. 기지나 우리 거점에서 멈추면 채워져요', far: '너무 멀어요', near: '너무 가까워요', stop: '멈춰야 쏠 수 있어요', turn: '포탑이 돌아가는 중이에요', none: '하늘의 적을 겨누세요', lock: '적을 조준점에 맞추어야 쏠 수 있어요', shoal: '물이 얕아 어뢰가 지나가지 못해요' }

export class Drive {
  constructor(hud, u) {
    this.hud = hud; this.sim = hud.sim; this.world = hud.world; this.u = u; this.t = 0; this.zoom = false; this.keys = new Set(); this.stick = [0, 0]; this.pad = [0, 0]; this.hits = []; this.kills = 0
    this.yaw = u.h + u.tur; this.pitch = -0.04; this.off = new AbortController()
    const W = this.world, C = W.cam
    this.old = { x: C.x, z: C.z, d: C.d, pitch: C.pitch, yaw: C.yaw, fov: W.camera.fov }
    this.foot = u.cls === 'inf'; this.ship = u.sea
    const main = this.foot ? 0 : this.ship ? Math.max(0, u.w.findIndex((w) => w.q.kind === 'shell')) : u.w.reduce((b, w, i) => (w.q.kind !== 'gun' && u.w[b].q.kind === 'gun' ? i : b), 0)
    u.man = { f: 0, s: 0, x: u.x + 100, z: u.z, y: u.y, lock: null, fire: false, w: main }
    W.follow = u.id; W.chase = false; W.man = this
    const e = this.el = document.createElement('div'); e.className = 'drive'
    e.innerHTML = `<div class="ret"><i></i><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" pathLength="100"/></svg><b></b></div><div class="scope" hidden></div><div class="gunp" hidden></div><p class="dmsg" role="status"></p>
      <div class="dpan"><h3>${u.d.name}</h3><div class="dhp"><i></i></div><p><b class="kmh">0</b> ${u.sea ? '노트' : 'km/h'}<span class="wn"></span></p></div>
      <div class="dbtn"><button data-d="zoom">조준경</button><button data-d="next">무기 바꾸기</button><button data-d="exit">지휘로 돌아가기</button></div>
      ${hud.touch ? '<div class="djoy" role="application" aria-label="이동 조종간"><i></i></div><button class="dfire" aria-label="발사">발사</button>' : ''}`
    hud.root.appendChild(e); document.body.classList.add('driving'); hud.control.setSpeed(1)
    const s = { signal: this.off.signal }, V = hud.view
    e.querySelector('.dbtn').addEventListener('click', (ev) => { const k = ev.target.closest('button')?.dataset.d; if (k === 'zoom') this.setZoom(!this.zoom); if (k === 'next') this.next(); if (k === 'exit') hud.driveStop() }, s)
    // 마우스: 화면을 누르면 커서를 붙잡고, 붙잡을 수 없는 곳에서는 움직인 만큼 돌린다
    addEventListener('mousemove', (ev) => { if (hud.ui.querySelector('.menu') || (ev.sourceCapabilities?.firesTouchEvents)) return; this.edge = document.pointerLockElement ? null : [ev.clientX, ev.clientY]; if (!hud.touch || document.pointerLockElement) this.look(ev.movementX, ev.movementY, 0.0022) }, s)
    addEventListener('mouseup', (ev) => { if (ev.button === 0) this.held = false; if (ev.button === 2) this.setZoom(false) }, s)
    addEventListener('blur', () => { this.keys.clear(); this.held = false }, s)
    V.addEventListener('pointerdown', (ev) => { ev.stopImmediatePropagation(); if (ev.pointerType === 'mouse') { if (ev.button === 0) { this.held = true; if (!document.pointerLockElement) V.requestPointerLock?.()?.catch?.(() => {}) } if (ev.button === 2) this.setZoom(true) } else { this.aimId = ev.pointerId; this.aimAt = [ev.clientX, ev.clientY] } }, { ...s, capture: true })
    V.addEventListener('pointermove', (ev) => { ev.stopImmediatePropagation(); if (ev.pointerId === this.aimId) { this.look(ev.clientX - this.aimAt[0], ev.clientY - this.aimAt[1], 0.0045); this.aimAt = [ev.clientX, ev.clientY] } }, { ...s, capture: true })
    for (const k of ['pointerup', 'pointercancel']) V.addEventListener(k, (ev) => { ev.stopImmediatePropagation(); if (ev.pointerId === this.aimId) this.aimId = null }, { ...s, capture: true })
    V.addEventListener('wheel', (ev) => { ev.stopImmediatePropagation(); ev.preventDefault(); this.setZoom(ev.deltaY < 0) }, { ...s, capture: true, passive: false })
    const J = e.querySelector('.djoy'), F = e.querySelector('.dfire')
    if (J) {
      const mv = (ev) => { const r = J.getBoundingClientRect(), R = r.width / 2; let x = (ev.clientX - r.left - R) / R, y = (ev.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } this.stick = [Math.abs(x) < 0.16 ? 0 : x, Math.abs(y) < 0.16 ? 0 : -y]; J.firstElementChild.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)` }
      J.addEventListener('pointerdown', (ev) => { J.setPointerCapture(ev.pointerId); mv(ev) }, s); J.addEventListener('pointermove', (ev) => { if (J.hasPointerCapture(ev.pointerId)) mv(ev) }, s)
      for (const k of ['pointerup', 'pointercancel']) J.addEventListener(k, () => { this.stick = [0, 0]; J.firstElementChild.style.transform = '' }, s)
      // 발사 단추를 누른 채 끌면 조준도 된다
      F.addEventListener('pointerdown', (ev) => { F.setPointerCapture(ev.pointerId); this.held = true; this.fAt = [ev.clientX, ev.clientY] }, s)
      F.addEventListener('pointermove', (ev) => { if (!F.hasPointerCapture(ev.pointerId)) return; this.look(ev.clientX - this.fAt[0], ev.clientY - this.fAt[1], 0.0045); this.fAt = [ev.clientX, ev.clientY] }, s)
      for (const k of ['pointerup', 'pointercancel']) F.addEventListener(k, () => { this.held = false }, s)
    }
    this.say(hud.touch ? '왼쪽 조종간으로 움직이고, 화면을 끌어 겨누세요' : 'WASD로 움직이고 마우스로 겨눠요. Q로 무기를 바꿔요. 왼쪽 단추 발사, 오른쪽 단추 조준경, Esc 나가기', 6)
  }

  say(t, s = 2.5) { this.msg = t; this.msgT = this.t + s }
  look(dx, dy, k) { const z = this.zoom ? 0.3 : 1; this.yaw = wrap(this.yaw + dx * k * z * cfg.rot / 100); this.pitch = clamp(this.pitch - dy * k * z * cfg.rot / 100 * (cfg.invert ? -1 : 1), -0.5, 0.62) }
  setZoom(v) { if (v === this.zoom) return; this.zoom = v; this.el.querySelector('.scope').hidden = !v; this.el.querySelector('[data-d=zoom]').setAttribute('aria-pressed', v) }
  next() { const u = this.u, L = u.w.map((w, i) => i).filter((i) => u.w[i].ammo > 0); if (L.length < 2) return this.say('쓸 수 있는 무기가 하나예요'); u.man.w = L[(L.indexOf(u.man.w) + 1) % L.length]; this.say(u.w[u.man.w].q.name) }

  /** 키보드. 처리했으면 true */
  key(code, down, repeat) {
    if (!down) { this.keys.delete(code); return true }
    if (code === 'Escape' || code === 'KeyF') { if (!repeat) this.hud.driveStop(); return true }
    if (code === 'KeyQ' && !repeat) this.next()
    if (code === 'ShiftLeft' && !repeat) this.setZoom(!this.zoom)
    this.keys.add(code); return true
  }

  /** 게임패드: 왼쪽 스틱 이동, 오른쪽 스틱 조준, A·RT 발사, X·LT 조준경, RB 무기 바꾸기, B 나가기 */
  axis(lx, ly, rx, ry, dt) { this.pad = [lx, -ly]; if (rx || ry) this.look(rx * dt * 900, ry * dt * 700, 0.0022) }
  act(a, down) {
    if (a === 'pick' || a === 'zoomIn') { this.held = down; return true }
    if (!down) return true
    if (a === 'back') this.hud.driveStop(); else if (a === 'order' || a === 'zoomOut') this.setZoom(!this.zoom); else if (a === 'next' || a === 'prev') this.next(); else if (a === 'menu') return false
    return true
  }

  /** 카메라: 평소에는 차 뒤쪽 위, 조준경에서는 포탑 위 */
  view(cam) {
    const v = this.world.units.get(this.u.id); if (!v) return
    const c = Math.cos(this.pitch), d = [Math.cos(this.yaw) * c, Math.sin(this.pitch), Math.sin(this.yaw) * c], m = this.sim.map
    let X = v.x, Z = v.z, Y = v.y, back = this.zoom ? -1.5 : 19, up = this.zoom ? 4.6 : 7.4, side = this.zoom ? 0 : 1.6
    if (this.foot) { const q = v.men?.[0]; if (q) { X = q.x; Z = q.z; Y = q.y } back = this.zoom ? 0 : 7.5; up = this.zoom ? 2.5 : 3.7; side = this.zoom ? 0 : 1.5 }
    if (this.ship) { const L = this.u.d.len, h = this.u.h; Y = 0; back = this.zoom ? 0 : L * 0.82; up = this.zoom ? 24 : L * 0.2 + 9; if (this.zoom) { X += Math.cos(h) * L * 0.2; Z += Math.sin(h) * L * 0.2 } }
    let x = X - d[0] * back - d[2] * side, z = Z - d[2] * back + d[0] * side, y = Y + up - d[1] * back * 0.6
    y = Math.max(y, m.surf(x, z) + 1.6)
    const q = this.world.shake * (this.zoom ? 0.12 : 0.3) * cfg.shake / 100, R = () => (Math.random() - 0.5) * q
    cam.position.set(x + R(), y + R(), z + R()); cam.lookAt(cam.position.x + d[0] * 100, cam.position.y + d[1] * 100, cam.position.z + d[2] * 100)
    const f = this.zoom ? 13 : this.old.fov + 8; if (Math.abs(cam.fov - f) > 0.05) { cam.fov += (f - cam.fov) * 0.3 } cam.near = 0.7
    this.o = [x, y, z]; this.d = d
  }

  event(e) {
    if (e.k === 'land' && e.uid === this.u.id && e.hit) this.hits.push({ t: this.t, k: 0 })
    if (e.k === 'kill' && e.by === this.u.id) { this.kills += 1; this.hits.push({ t: this.t, k: 1 }); this.say(`격파! 이번 조종에서 ${this.kills}대`, 2.5) }
  }

  frame(dt) {
    const { u, sim, world, el } = this, n = u.man
    this.t += dt
    if (!u.alive || !n) { this.hud.say(`${u.d.name}, 버티지 못했어요. 다른 차량을 골라 다시 몰아 보세요`, 1); return this.hud.driveStop() }
    const K = this.keys, k = (a, b) => (K.has(a) || K.has(b) ? 1 : 0)
    const f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + this.stick[1] + this.pad[1], s = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.stick[0] + this.pad[0]
    n.f = clamp(f, -1, 1); n.s = clamp(s, -1, 1); n.yaw = this.yaw; n.fire = Boolean(this.held || K.has('Space'))
    if (this.edge && !this.hud.touch) { const [x, y] = this.edge, E = 26; this.look((x > this.hud.w - E) * 9 - (x < E) * 9, (y > this.hud.h - E) * 5 - (y < E) * 5, 0.0022) }
    if (this.o) {
      const W = u.w[n.w], t = sight(sim, u, W, this.o, this.d), g = ground(sim.map, this.o, this.d, this.ship ? 2600 : 1500); n.lock = t?.id ?? null; n.x = g[0]; n.y = g[1]; n.z = g[2]
      const dist = Math.hypot((t?.x ?? g[0]) - u.x, (t?.z ?? g[2]) - u.z), load = W.burst > 0 ? 0 : clamp(1 - W.cd / (W.full ?? W.q.reload), 0, 1), ret = el.querySelector('.ret')
      ret.classList.toggle('on', Boolean(t)); ret.classList.toggle('no', Boolean(n.why) && n.why !== 'turn')
      ret.querySelector('circle').style.strokeDasharray = `${load * 100} 100`
      ret.querySelector('b').textContent = `${t ? `${t.d?.name ?? (t.bld ? '적 시설' : '적 사령부')} · ` : ''}${Math.round(dist)} m`
      // 포신이 실제로 가리키는 곳
      const a = u.h + u.tur, r = Math.max(30, dist), p = world.project(u.x + Math.cos(a) * r, (n.at?.y ?? g[1]) + 1, u.z + Math.sin(a) * r), G = el.querySelector('.gunp'); G.hidden = !p.ok || this.foot || (u.sea && W.q.kind !== 'shell') || (n.off ?? 0) < 0.02; if (!G.hidden) G.style.transform = `translate(${p.x}px,${p.y}px)`
      if (n.fire && n.why && n.why !== 'turn' && this.t > this.msgT - 1.5) this.say(WHY[n.why], 1.6)
      el.querySelector('.wn').textContent = `${W.q.name} ${W.ammo}`; el.querySelector('.kmh').textContent = Math.round(Math.abs(u.v) * (u.sea ? 2.5 : 3.6))
      const h = u.hp / u.max, B = el.querySelector('.dhp i'); B.style.width = `${h * 100}%`; B.style.background = h > 0.5 ? '#7ec850' : h > 0.25 ? '#ffc53d' : '#ff6d5a'
    }
    this.hits = this.hits.filter((q) => this.t - q.t < 0.35); const H = this.hits.at(-1); el.querySelector('.ret').dataset.hit = H ? (H.k ? 'kill' : 'hit') : ''
    const M = el.querySelector('.dmsg'); M.textContent = this.t < (this.msgT ?? 0) ? this.msg : ''
  }

  stop() {
    this.off.abort(); this.el.remove(); document.body.classList.remove('driving'); if (document.pointerLockElement) document.exitPointerLock()
    const W = this.world, u = this.u, C = W.cam; u.man = null; W.man = null; W.follow = null; W.camera.fov = this.old.fov
    Object.assign(C, { x: u.x, z: u.z, d: 260, pitch: 0.7, yaw: this.old.yaw }); Object.assign(W.cur, { x: u.x, z: u.z })
  }
}
