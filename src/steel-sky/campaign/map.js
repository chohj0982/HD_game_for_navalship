// 세계 지도 그리기(2D 캔버스). 좌우로 이어지는 지도, 끌기·확대·누르기. WebGL을 쓰지 않아 휴대폰 메모리를 아낀다.
import { VIEW, ARCS } from './world-data.js'
import { REGIONS, NATIONS_ALL, count, km } from './war.js'
import url from './world.webp'

const mil = (la) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * la * Math.PI / 180)) * 180 / Math.PI
const H = VIEW.y1 - VIEW.y0
export const px = (lon, lat) => [lon + 180, VIEW.y1 - mil(lat)]
export const COL = { me: '#4a9dff', ally: '#37c0a4', foe: '#ff5f4c', them: '#ff9147', none: '#8f927f', sel: '#fff3c4' }

let shapes = null
function decode() {
  if (shapes) return shapes
  const s = atob(ARCS), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) b[i] = s.charCodeAt(i)
  let p = 0; const vi = () => { let n = 0, k = 1, q; do { q = b[p]; p += 1; n += (q & 127) * k; k *= 128 } while (q > 127); return n & 1 ? -(n + 1) / 2 : n / 2 }
  const arcs = [], n = vi()
  for (let i = 0; i < n; i += 1) { const m = vi(), a = new Float32Array(m * 2); let x = 0, y = 0; for (let j = 0; j < m; j += 1) { x += vi(); y += vi(); a[j * 2] = x * VIEW.sx + VIEW.ox + 180; a[j * 2 + 1] = VIEW.y1 - (y * VIEW.sy + VIEW.oy) } arcs.push({ a, l: -1, r: -1 }) }
  const regs = REGIONS.map((_, id) => {
    const path = new Path2D(), box = [1e9, 1e9, -1e9, -1e9], rings = vi()
    for (let r = 0; r < rings; r += 1) {
      const m = vi(); let first = true
      for (let j = 0; j < m; j += 1) {
        const q = vi(), arc = arcs[q >= 0 ? q : ~q], a = arc.a, len = a.length / 2
        if (arc.l < 0) arc.l = id; else if (arc.l !== id) arc.r = id
        for (let k = first ? 0 : 1; k < len; k += 1) { const t = (q >= 0 ? k : len - 1 - k) * 2, x = a[t], y = a[t + 1]; if (first) { path.moveTo(x, y); first = false } else path.lineTo(x, y); if (x < box[0]) box[0] = x; if (x > box[2]) box[2] = x; if (y < box[1]) box[1] = y; if (y > box[3]) box[3] = y }
      }
      path.closePath()
    }
    return { path, box, some: rings > 0 }
  })
  for (const q of arcs) { q.path = new Path2D(); const a = q.a; q.path.moveTo(a[0], a[1]); let x0 = a[0], x1 = a[0], y0 = a[1], y1 = a[1]; for (let i = 2; i < a.length; i += 2) { q.path.lineTo(a[i], a[i + 1]); x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]) } q.box = [x0, y0, x1, y1]; q.a = null }
  shapes = { arcs, regs }; return shapes
}
const at = REGIONS.map((r) => px(r.lon, r.lat))
const SEAS = [['동해', 135, 39.6, 7], ['서해', 123.3, 36.2, 11], ['남해', 127.6, 33.9, 22], ['동중국해', 125.2, 29.4, 9], ['남중국해', 114, 14, 6], ['태평양', 165, 12, 0], ['태평양', -140, 5, 0], ['대서양', -38, 28, 0], ['대서양', -14, -25, 0], ['인도양', 78, -20, 0], ['지중해', 18, 35.2, 7], ['흑해', 34.5, 43.2, 10], ['북해', 3.2, 56.4, 10], ['발트해', 19.4, 57.6, 13], ['페르시아만', 51.4, 27.1, 14], ['홍해', 38, 20.3, 12], ['오호츠크해', 149, 54, 6], ['베링해', -178, 58, 6], ['북극해', 60, 76, 4], ['카리브해', -75, 15, 7], ['멕시코만', -90, 25, 7]]
const ISLES = [['울릉도', 130.87, 37.5], ['독도', 131.87, 37.24]]

export class WorldMap {
  constructor(canvas, { onTap, reduce = false } = {}) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.onTap = onTap; this.reduce = reduce
    this.s = decode(); this.x = 307; this.y = 60; this.z = 8; this.pad = [0, 0, 0, 0]
    this.war = null; this.sel = null; this.mark = null; this.fx = []; this.dirty = true; this.chips = []; this.paint = null
    this.im = new Image(); this.im.src = url; this.im.decode().then(() => { this.dirty = true }, () => {})
    this.bind(); this.alive = true
    const loop = (t) => { if (!this.alive) return; requestAnimationFrame(loop); this.tick(t) }
    requestAnimationFrame(loop)
  }
  dispose() { this.alive = false; this.off.abort(); this.c.width = this.c.height = 0 }

  resize(w, h, dpr = Math.min(2, devicePixelRatio || 1)) {
    this.w = w; this.h = h; this.r = dpr; this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); this.min = Math.max(h / H, w / 360); this.clamp()
  }
  clamp() { this.z = Math.min(95, Math.max(this.min, this.z)); const v = this.h / this.z / 2; this.y = Math.min(H - v, Math.max(v, this.y)); this.x = ((this.x % 360) + 360) % 360; this.dirty = true }
  /** 화면을 가리는 패널을 뺀 자리의 가운데로 옮긴다 */
  look(lon, lat, z = this.z, ms = 500) {
    let [x, y] = px(lon, lat); z = Math.min(95, Math.max(this.min, z)); const [t, r, b, l] = this.pad; x += (r - l) / 2 / z; y += (b - t) / 2 / z
    let dx = x - this.x; dx -= Math.round(dx / 360) * 360
    if (this.reduce || !ms) { this.x += dx; this.y = y; this.z = z; this.clamp(); return }
    this.fly = { t: 0, ms, x0: this.x, y0: this.y, z0: this.z, dx, y1: y, z1: z }
  }
  /** 여러 지역이 다 보이게. 너무 넓어 한 화면에 안 들어오면 false */
  fit(ids, max = 60) {
    const p = ids.map((i) => at[i]), x0 = p[0][0], X = p.map((q) => q[0] - Math.round((q[0] - x0) / 360) * 360), Y = p.map((q) => q[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y), [t, r, u, l] = this.pad
    const z = Math.min(max, (this.w - l - r) / (b - a + 5), (this.h - t - u) / (d - c + 5)); const y = (c + d) / 2
    if (z < this.min * 0.8) return false
    this.look((a + b) / 2 - 180, imil(VIEW.y1 - y), z); return true
  }

  bind() {
    const c = this.c, P = new Map(); this.off = new AbortController(); const o = { signal: this.off.signal }; let moved = 0, d0 = 0
    const pos = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
    const zoom = (k, x, y) => { this.fly = null; const z = Math.min(95, Math.max(this.min, this.z * k)); this.x += (x - this.w / 2) * (1 / this.z - 1 / z); this.y += (y - this.h / 2) * (1 / this.z - 1 / z); this.z = z; this.clamp() }
    this.zoom = (k) => zoom(k, this.w / 2, this.h / 2)
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, pos(e)); this.fly = null; if (P.size === 1) moved = 0; else { moved = 99; const [a, b] = [...P.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]) } }, o)
    c.addEventListener('pointermove', (e) => {
      const q = P.get(e.pointerId); if (!q) return; const n = pos(e)
      if (P.size === 1) { moved += Math.hypot(n[0] - q[0], n[1] - q[1]); if (moved > 7) { this.x -= (n[0] - q[0]) / this.z; this.y -= (n[1] - q[1]) / this.z; this.clamp() } }
      P.set(e.pointerId, n)
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) zoom(d / d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); d0 = d }
    }, o)
    const up = (e) => { const q = P.get(e.pointerId); P.delete(e.pointerId); if (q && e.type === 'pointerup' && moved <= 7) this.onTap?.(this.pick(q[0], q[1])) }
    c.addEventListener('pointerup', up, o); c.addEventListener('pointercancel', up, o)
    c.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = pos(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), x, y) }, { ...o, passive: false })
    c.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { this.x += k[0] * 90 / this.z; this.y += k[1] * 90 / this.z; this.clamp(); e.preventDefault() } else if (e.key === '+' || e.key === '=') this.zoom(1.3); else if (e.key === '-') this.zoom(1 / 1.3); else if (e.key === 'Enter') this.onTap?.(this.pick(this.w / 2, this.h / 2)) }, o)
  }
  /** 화면 점 → 지역. 숫자표를 먼저, 다음은 땅 모양(작은 땅 먼저) */
  pick(x, y) {
    const hit = this.chips.filter((q) => Math.abs(q.x - x) < q.w / 2 + 8 && Math.abs(q.y - y) < 20).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
    if (hit) return hit.id
    const X = (((x - this.w / 2) / this.z + this.x) % 360 + 360) % 360, Y = (y - this.h / 2) / this.z + this.y; let best = null
    this.g.setTransform(1, 0, 0, 1, 0, 0)
    for (let i = 0; i < this.s.regs.length; i += 1) { const r = this.s.regs[i]; for (const k of [X, X + 360]) if (r.some && k >= r.box[0] && k <= r.box[2] && Y >= r.box[1] && Y <= r.box[3] && (best === null || REGIONS[i].area < REGIONS[best].area) && this.g.isPointInPath(r.path, k, Y)) best = i }
    if (best === null) { let d = 14; for (let i = 0; i < at.length; i += 1) { const [a, b] = this.to(...at[i]), q = Math.hypot(a - x, b - y); if (q < d) { d = q; best = i } } }
    return best
  }
  to(X, Y) { let d = X - this.x; d -= Math.round(d / 360) * 360; return [d * this.z + this.w / 2, (Y - this.y) * this.z + this.h / 2] }

  play(list) { const t = performance.now(); let i = 0, mv = 0; for (const f of list) { if (f.k === 'move' && (f.side !== this.mySide() || (mv += 1) > 8)) continue; this.fx.push({ ...f, t0: t + Math.min(i * 45, 900) }); i += 1 } this.dirty = true }
  mySide() { return this.war?.nat[this.war.me].side }
  tick(t) {
    if (this.fly) {
      const f = this.fly; f.t0 ??= t; const k = Math.min(1, (t - f.t0) / f.ms), e = k * k * (3 - 2 * k)
      this.x = f.x0 + f.dx * e; this.y = f.y0 + (f.y1 - f.y0) * e; this.z = f.z0 * (f.z1 / f.z0) ** e; if (k >= 1) this.fly = null; this.clamp()
    }
    if (this.fx.length) { this.fx = this.fx.filter((f) => t - f.t0 < 1300); this.dirty = true }
    if (!this.dirty || !this.w || document.hidden) return
    this.dirty = false; this.draw(t)
  }

  color(id) {
    if (this.paint) return this.paint(id)
    const w = this.war; if (!w) return null
    const r = w.reg[id]; if (!r.on) return ['#0c0f0b', 0.5]
    const s = w.nat[r.own].side, mine = this.mySide()
    if (s < 0) return [COL.none, 0.3]
    return r.own === w.me ? [COL.me, 0.62] : s === mine ? [COL.ally, 0.52] : r.own === w.foe ? [COL.foe, 0.6] : [COL.them, 0.52]
  }

  draw(t) {
    const { g, w, h, z, r } = this, { arcs, regs } = this.s, war = this.war, L = this.x - w / z / 2, T = this.y - h / z / 2, R = L + w / z, B = T + h / z
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d2431'; g.fillRect(0, 0, this.c.width, this.c.height)
    const ks = [-360, 0, 360].filter((k) => 375 + k > L && k < R), near = Math.min(1, Math.max(0, (z - 9) / 22))
    const hue = regs.map((_, i) => this.color(i))
    const owner = (i) => (war ? war.reg[i].own : REGIONS[i].nat), sideOf = (i) => (war && war.reg[i].on ? war.nat[war.reg[i].own].side : -2)
    // 날짜변경선을 넘는 땅이 이웃 그림에 덮이지 않게 바탕을 먼저 다 깐다
    if (this.im.complete && this.im.naturalWidth) for (const k of ks) { g.setTransform(z * r, 0, 0, z * r, (k - L) * z * r, -T * z * r); g.imageSmoothingQuality = 'high'; g.drawImage(this.im, 0, 0, 360, H) }
    for (const k of ks) {
      g.setTransform(z * r, 0, 0, z * r, (k - L) * z * r, -T * z * r)
      const vis = (b) => b[2] + k > L && b[0] + k < R && b[3] > T && b[1] < B
      // 가까이서는 그림의 흐린 해안을 땅 모양으로 덮는다
      for (let i = 0; i < regs.length; i += 1) {
        const q = regs[i]; if (!q.some || !vis(q.box)) continue
        if (near) { g.globalAlpha = near * 0.5; g.fillStyle = '#6f7050'; g.fill(q.path) }
        const c = hue[i]; if (c) { g.globalAlpha = Math.min(1, c[1] * (1 - near * 0.12)); g.fillStyle = c[0]; g.fill(q.path) }
        if (war?.reg[i].cut) { g.globalAlpha = 0.35; g.fillStyle = '#000'; g.fill(q.path) }
      }
      g.lineJoin = 'round'; g.globalAlpha = 1
      const thin = new Path2D(), nat = new Path2D(), hot = new Path2D()
      for (const a of arcs) if (vis(a.box)) { const coast = a.r < 0; if (coast) { if (z > 10) thin.addPath(a.path) } else if (sideOf(a.l) >= 0 && sideOf(a.r) >= 0 && sideOf(a.l) !== sideOf(a.r)) hot.addPath(a.path); else if (owner(a.l) !== owner(a.r)) nat.addPath(a.path); else if (z > 6) thin.addPath(a.path) }
      g.strokeStyle = 'rgba(12,16,10,.5)'; g.lineWidth = 0.8 / z; g.stroke(thin)
      g.strokeStyle = 'rgba(10,13,9,.85)'; g.lineWidth = (z > 14 ? 2 : 1.1) / z; g.stroke(nat)
      if (this.mark) { g.globalAlpha = 0.34; g.fillStyle = '#fff'; for (const i of this.mark) if (vis(regs[i].box)) g.fill(regs[i].path); g.globalAlpha = 1 }
      g.strokeStyle = '#1a0d06'; g.lineWidth = 5 / z; g.stroke(hot); g.strokeStyle = '#ffd23f'; g.lineWidth = 2.4 / z; g.stroke(hot)
      if (this.sel !== null && regs[this.sel].some) { g.strokeStyle = '#1a1d14'; g.lineWidth = 6 / z; g.stroke(regs[this.sel].path); g.strokeStyle = COL.sel; g.lineWidth = 3 / z; g.stroke(regs[this.sel].path) }
    }
    g.setTransform(r, 0, 0, r, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'
    const F = '"IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', inside = (x, y, m = 40) => x > -m && y > -m && x < w + m && y < h + m
    g.fillStyle = 'rgba(190,220,228,.72)'
    for (const [n, lon, lat, min] of SEAS) if (z >= min) { const [x, y] = this.to(...px(lon, lat)); if (inside(x, y)) { g.font = `italic 500 ${Math.min(19, 11 + z * 0.35)}px ${F}`; g.fillText(n, x, y) } }
    if (z > 24) for (const [n, lon, lat] of ISLES) { const [x, y] = this.to(...px(lon, lat)), home = REGIONS.findIndex((q) => q.name === '경북'); if (!inside(x, y)) continue; g.fillStyle = '#10130d'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = hue[home]?.[0] ?? '#d8d3bd'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.fillStyle = '#ece6d2'; g.font = `500 12px ${F}`; g.fillText(n, x, y - 13) }
    this.drawChips(F, inside, hue)
    this.drawFx(t)
  }

  /** 지역마다 부대 수. 겹치면 큰 부대와 수도를 남긴다 */
  drawChips(F, inside, hue) {
    const { g, z, war } = this, used = [], out = []; this.chips = out
    const free = (x, y, a, b) => !used.some((q) => Math.abs(q[0] - x) < (q[2] + a) / 2 && Math.abs(q[1] - y) < (q[3] + b) / 2)
    if (!war) {
      const l = NATIONS_ALL.map((n) => ({ n, c: REGIONS[n.regs.find((r) => REGIONS[r].cap)] })).sort((a, b) => b.n.gdp - a.n.gdp)
      g.font = `500 12px ${F}`
      for (const { n, c } of l) { const [x, y] = this.to(...at[c.id]), m = g.measureText(n.name).width + 8; if (!inside(x, y) || !free(x, y, m, 18)) continue; used.push([x, y, m, 18]); g.lineWidth = 3; g.strokeStyle = 'rgba(10,13,9,.8)'; g.strokeText(n.name, x, y); g.fillStyle = '#ece6d2'; g.fillText(n.name, x, y) }
      return
    }
    const list = REGIONS.filter((r) => war.reg[r.id].on).map((r) => { const q = war.reg[r.id], [x, y] = this.to(...at[r.id]); return { r, q, x, y, n: count(q.army), side: war.nat[q.own].side } }).filter((q) => inside(q.x, q.y))
    list.sort((a, b) => (b.r.id === this.sel) - (a.r.id === this.sel) || (b.q.own === war.me) - (a.q.own === war.me) || b.r.cap - a.r.cap || b.n - a.n)
    for (const c of list) {
      const own = c.q.own === war.me, small = z < 7 && !c.r.cap && !own; if (small) continue
      g.font = `700 13px ${F}`; const txt = String(c.n), m = Math.max(26, g.measureText(txt).width + 14 + (c.r.cap ? 13 : 0)), name = z > 20
      if (!free(c.x, c.y, m + 2, name ? 34 : 20)) continue
      used.push([c.x, c.y, m, name ? 34 : 20]); out.push({ id: c.r.id, x: c.x, y: c.y, w: m })
      g.globalAlpha = c.side < 0 ? 0.75 : 1
      g.fillStyle = '#12150e'; g.beginPath(); g.roundRect(c.x - m / 2, c.y - 10, m, 20, 3); g.fill(); g.fillStyle = hue[c.r.id]?.[0] ?? '#888'; g.fillRect(c.x - m / 2, c.y + 7, m, 3)
      if (this.sel === c.r.id) { g.strokeStyle = COL.sel; g.lineWidth = 2; g.strokeRect(c.x - m / 2 - 2, c.y - 12, m + 4, 24) }
      let tx = c.x; if (c.r.cap) { star(g, c.x - m / 2 + 11, c.y - 1.5, 5.5); tx += 6.5 }
      g.fillStyle = '#f5f0de'; g.fillText(txt, tx, c.y - 1); g.globalAlpha = 1
      if (name) { g.font = `500 12px ${F}`; g.lineWidth = 3; g.strokeStyle = 'rgba(10,13,9,.85)'; g.strokeText(c.r.name, c.x, c.y + 19); g.fillText(c.r.name, c.x, c.y + 19) }
    }
  }

  drawFx(t) {
    const { g } = this, my = this.mySide()
    for (const f of this.fx) {
      const k = (t - f.t0) / 1000; if (k < 0) continue
      const [x0, y0] = this.to(...at[f.from]); let [x1, y1] = this.to(...at[f.to]); if (Math.abs(x1 - x0) > 180 * this.z) continue
      const go = Math.min(1, k / 0.5), fade = Math.max(0, 1 - Math.max(0, k - 0.7) / 0.6), mx = (x0 + x1) / 2 - (y1 - y0) * 0.16, my2 = (y0 + y1) / 2 + (x1 - x0) * 0.16, col = f.side === my ? '#bfe0ff' : '#ffc2b4'
      g.globalAlpha = fade; g.strokeStyle = col; g.lineWidth = f.k === 'move' ? 1.5 : 3; g.setLineDash(f.k === 'air' || f.sea ? [7, 5] : []); g.beginPath(); g.moveTo(x0, y0)
      for (let q = 1; q <= 14; q += 1) { const u = q / 14 * go, v = 1 - u; g.lineTo(v * v * x0 + 2 * v * u * mx + u * u * x1, v * v * y0 + 2 * v * u * my2 + u * u * y1) } g.stroke(); g.setLineDash([])
      if (k > 0.45 && f.k !== 'move') { const e = Math.min(1, (k - 0.45) / 0.45); g.strokeStyle = f.k === 'air' ? '#fff' : f.win ? '#ffd23f' : '#c9c4b0'; g.lineWidth = 4 * (1 - e) + 0.5; g.beginPath(); g.arc(x1, y1, 6 + e * 26, 0, 7); g.stroke() }
      g.globalAlpha = 1
    }
  }
}
const imil = (y) => (2.5 * (Math.atan(Math.exp(0.8 * y * Math.PI / 180)) - Math.PI / 4)) * 180 / Math.PI
function star(g, x, y, r) { g.fillStyle = '#ffd23f'; g.beginPath(); for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.fill() }
export { km }
