// 조작 입력: 키보드, 마우스, 게임패드, 터치 스틱, 휴대폰 기울이기를 하나의 조종간 값으로 모은다.
import { FLIGHT_KEYS, flightSettings as set } from './settings.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const HOLD = new Set(['down', 'up', 'left', 'right', 'yawL', 'yawR', 'thrUp', 'thrDn', 'brake'])
// 표준 게임패드: 버튼 번호 → 동작
const PAD = { 0: 'brake', 1: 'gear', 2: 'spoil', 3: 'view', 8: 'map', 9: 'pause', 10: 'cockpit', 12: 'ap', 13: 'nav', 14: 'flapUp', 15: 'flapDn' }

export class Input {
  /** act(id): 눌렀을 때 한 번 일어나는 동작, look(dx,dy), zoom(k) */
  constructor(canvas, { act, look, zoom }) {
    this.canvas = canvas; this.act = act; this.look = look; this.zoom = zoom
    this.down = new Set(); this.kx = 0; this.ky = 0; this.kr = 0
    this.stick = null // 터치 스틱 {x,y}
    this.rud = null; this.mouse = { x: 0, y: 0, on: false }; this.dragS = null
    this.touchBrake = false; this.padWas = []; this.pads = false; this.tilt = null; this.last = 'key'; this.enabled = true
    this.ptr = new Map()
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)) }
    this.off = []
    on(window, 'keydown', (e) => {
      if (this.capture) { e.preventDefault(); e.stopPropagation(); const c = this.capture; this.capture = null; c(e.code); return }
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return
      const k = FLIGHT_KEYS.find((q) => set.key(q.id) === e.code)
      if (!k) return
      if (!this.enabled && k.id !== 'pause') return
      e.preventDefault()
      this.last = 'key'
      if (HOLD.has(k.id)) this.down.add(k.id); else if (!e.repeat) this.act(k.id)
    })
    on(window, 'keyup', (e) => { const k = FLIGHT_KEYS.find((q) => set.key(q.id) === e.code); if (k) this.down.delete(k.id) })
    on(window, 'blur', () => { this.down.clear(); this.ptr.clear(); this.dragS = null })
    on(canvas, 'pointerdown', (e) => {
      if (!this.enabled) return
      canvas.setPointerCapture?.(e.pointerId)
      const steer = e.pointerType === 'mouse' && e.button === 0 && set.get('steer') === 'drag'
      this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, steer })
    })
    on(canvas, 'pointermove', (e) => {
      if (e.pointerType === 'mouse') { const r = canvas.getBoundingClientRect(), m = Math.min(r.width, r.height) * 0.42; this.mouse.x = clamp((e.clientX - r.left - r.width / 2) / m, -1, 1); this.mouse.y = clamp((e.clientY - r.top - r.height / 2) / m, -1, 1); this.mouse.on = true }
      const p = this.ptr.get(e.pointerId); if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      if (this.ptr.size === 2 && !p.steer) { const [a, b] = [...this.ptr.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y); if (d0 > 10) this.zoom(d0 / d1); return }
      p.x = e.clientX; p.y = e.clientY
      if (p.steer) this.dragS = { x: clamp((p.x - p.x0) / 150, -1, 1), y: clamp((p.y - p.y0) / 150, -1, 1) }; else this.look(dx * 0.005 * set.get('look'), dy * 0.005 * set.get('look'))
    })
    const up = (e) => { const p = this.ptr.get(e.pointerId); if (p?.steer) this.dragS = null; this.ptr.delete(e.pointerId) }
    on(canvas, 'pointerup', up); on(canvas, 'pointercancel', up)
    on(canvas, 'wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0014)) }, { passive: false })
    on(canvas, 'contextmenu', (e) => e.preventDefault())
    on(window, 'deviceorientation', (e) => { if (e.beta == null) return; const a = (screen.orientation?.angle ?? window.orientation ?? 0); const g = a === 90 ? { x: e.beta, y: -e.gamma } : a === 270 || a === -90 ? { x: -e.beta, y: e.gamma } : { x: e.gamma, y: e.beta }; this.tiltRaw = g })
  }
  /** 기울이기 시작: 지금 든 자세를 가운데로 삼는다 */
  async startTilt() { try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { if (await DeviceOrientationEvent.requestPermission() !== 'granted') return false } } catch { return false } this.tilt0 = null; return typeof DeviceOrientationEvent !== 'undefined' }

  /** 매 프레임: 조종간 값 {x(오른쪽+), y(당김+), r, thr(변화), brake} */
  read(dt) {
    const d = this.down, has = (k) => (d.has(k) ? 1 : 0)
    const go = (v, t) => { const k = t === 0 ? 5.5 : Math.sign(t) !== Math.sign(v) && v ? 9 : 2.6; return v + clamp(t - v, -dt * k, dt * k) }
    this.kx = go(this.kx, has('right') - has('left')); this.ky = go(this.ky, has('up') - has('down')); this.kr = go(this.kr, has('yawR') - has('yawL'))
    const soft = set.get('soft'), curve = (v) => v * (1 - soft) + v * v * v * soft
    let x = this.kx * 0.85, y = this.ky * 0.8 * (set.get('invert') ? -1 : 1), r = this.kr, thr = has('thrUp') - has('thrDn'), brake = has('brake') || this.touchBrake ? 1 : 0
    const inv = set.get('invert') ? -1 : 1, mode = set.get('steer')
    const dz = (v, z) => (Math.abs(v) < z ? 0 : (v - Math.sign(v) * z) / (1 - z))
    if (this.enabled) {
      if (mode === 'point' && this.mouse.on && this.ptr.size === 0 && matchMedia('(pointer:fine)').matches) { x += curve(dz(this.mouse.x, 0.05)); y += curve(dz(this.mouse.y, 0.05)) * inv }
      if (this.dragS) { x += curve(this.dragS.x); y += curve(this.dragS.y) * inv }
      if (this.stick) { x += curve(this.stick.x); y += curve(this.stick.y) * inv }
      if (this.rud != null) r += this.rud
      if (set.get('tilt') && this.tiltRaw) { this.tilt0 ??= { ...this.tiltRaw }; x += curve(clamp((this.tiltRaw.x - this.tilt0.x) / 28, -1, 1)); y += curve(clamp((this.tiltRaw.y - this.tilt0.y) / 24, -1, 1)) * inv }
    }
    // 게임패드
    const g = [...(navigator.getGamepads?.() ?? [])].find((q) => q && q.connected && q.axes.length >= 2)
    this.pads = !!g
    if (g) {
      const z = set.get('dead'), a = g.axes.map((v) => dz(v, z)), b = (i) => g.buttons[i]?.value ?? 0
      if (this.enabled) {
        x += curve(a[0]); y += curve(a[1]) * inv; r += b(5) - b(4); thr += b(7) - b(6); if (b(0) > 0.5) brake = 1
        if (a[2] || a[3]) this.look((a[2] ?? 0) * dt * -2.2, (a[3] ?? 0) * dt * -1.6)
        if (Math.abs(a[0]) + Math.abs(a[1]) > 0.1) this.last = 'pad'
      }
      g.buttons.forEach((q, i) => { if (q.pressed && !this.padWas[i] && PAD[i] && PAD[i] !== 'brake' && (this.enabled || PAD[i] === 'pause')) { this.last = 'pad'; this.act(PAD[i]) } this.padWas[i] = q.pressed })
    }
    const s = set.get('sens')
    return { x: clamp(x * s, -1, 1), y: clamp(y * s, -1, 1), r: clamp(r, -1, 1), thr: clamp(thr, -1, 1), brake }
  }
  dispose() { this.off.forEach((f) => f()) }
}
