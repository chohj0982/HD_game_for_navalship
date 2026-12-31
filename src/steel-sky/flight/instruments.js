// 계기: 주비행계기(PFD), 항법계기(ND), 엔진계기(EICAS), 바깥 시점과 전투기의 앞유리 계기(HUD)
import { APT, angle, bearing } from './nav.js'
const FT = 0.3048, KT = 0.514444, D = 180 / Math.PI
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const FONT = '"IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', MONO = '"B612 Mono","SF Mono",Menlo,Consolas,monospace'
const GRN = '#38f07a', MAG = '#ff6bf0', CYN = '#4fe3ff', WHT = '#f2f5f4', AMB = '#ffb02e', RED = '#ff4433'

/** 비행기 상태를 계기에 쓸 값으로 */
export function readout(f, ap) {
  const c = f.c, on = ap.on || ap.athr
  const vs = f.flap <= 1 ? c.vs?.[0] + (c.vs?.[1] - c.vs?.[0]) * f.flap : c.vs[1] + (c.vs[2] - c.vs[1]) * (f.flap - 1)
  let loc = null, gs = null, d = null
  const r = ap.route?.arr
  if (r) { const dx = f.p.x - r.x, dz = f.p.z - r.z, al = -(dx * Math.sin(r.hdg) - dz * Math.cos(r.hdg)), xt = dx * Math.cos(r.hdg) + dz * Math.sin(r.hdg); d = Math.hypot(dx, dz) / 1852; if (al > -200 && al < 40000 && Math.abs(xt) < 6000) { loc = clamp(-Math.atan2(xt, al + 2500) * D / 1.25, -2, 2); gs = al > 300 ? clamp((Math.atan2(f.p.y - f.c.h - r.el, al + 300) * D - 3) / -0.35, -2, 2) : null } }
  return { ias: f.ias, alt: f.p.y / FT, vs: f.v.y / FT * 60, hdg: f.hdg * D, trk: f.track * D, pitch: f.pitch, bank: f.bank, ra: f.agl / FT, mach: f.mach, gs: f.gs / KT, loc, gsDev: gs, stall: c.heli ? 0 : vs * 1.07, vmo: c.heli ? c.vne / KT : f.gear > 0.5 && c.fbw !== 'fighter' ? 270 : c.vmo, spd: on ? ap.spd : null, altSel: ap.on ? (ap.ver === 'vnav' ? ap.route?.cruise / FT : ap.sel.alt) : null, hdgSel: ap.on && ap.lat === 'hdg' ? ap.sel.hdg * D : null, dme: d }
}
const PH = { takeoff: '이륙', climb: '상승', cruise: '순항', descent: '하강', approach: '착륙 접근', land: '착륙 활주', nav: '순항', manual: '' }
export const fma = (ap) => [ap.athr ? (ap.phase === 'takeoff' ? '이륙 추력' : ap.phase === 'land' ? '감속' : '속도') : '', ap.on ? ({ hdg: '방위', nav: ap.ver === 'gs' || ap.ver === 'flare' ? '활주로 유도' : '항법' }[ap.lat] ?? '') : '', ap.on ? ({ alt: '고도', vs: '상승률', vnav: '경로 고도', gs: '강하각', flare: '착지' }[ap.ver] ?? '') : '']

function horizon(g, R, w, h, k) {
  // R.pitch·bank로 하늘과 땅
  g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip()
  g.rotate(-R.bank); const y = R.pitch * D * k
  g.fillStyle = '#1f7ad1'; g.fillRect(-w, -h * 4 + y, w * 2, h * 4); g.fillStyle = '#7a4c22'; g.fillRect(-w, y, w * 2, h * 4)
  g.strokeStyle = WHT; g.fillStyle = WHT; g.lineWidth = h * 0.006; g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke()
  g.font = `600 ${h * 0.042}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  const c = Math.round(R.pitch * D / 10) * 10
  g.beginPath(); g.rect(-w * 0.4, -h * 0.34, w * 0.8, h * 0.68); g.clip()
  for (let p = c - 30; p <= c + 30; p += 2.5) { if (!p || Math.abs(p) > 90) continue; const q = y - p * k, big = p % 10 === 0, l = w * (big ? 0.13 : p % 5 === 0 ? 0.07 : 0.035); g.beginPath(); g.moveTo(-l, q); g.lineTo(l, q); g.stroke(); if (big) { g.fillText(Math.abs(p), -l - h * 0.05, q); g.fillText(Math.abs(p), l + h * 0.05, q) } }
  g.restore()
}

function tape(g, x, y, w, h, v, { step, big, px, right, sel, stall, vmo, col = WHT, bg = 'rgba(40,44,50,.92)', fmt = (q) => q }) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
  g.fillStyle = bg; g.fillRect(x, y, w, h)
  const m = y + h / 2, s = right ? x : x + w, d = right ? 1 : -1
  if (stall) { const t = m + (v - stall) * px; g.fillStyle = RED; g.fillRect(right ? x : x + w - w * 0.09, t, w * 0.09, h * 2) }
  if (vmo) { const t = m + (v - vmo) * px; g.fillStyle = RED; g.fillRect(right ? x : x + w - w * 0.09, t - h * 2, w * 0.09, h * 2) }
  g.strokeStyle = g.fillStyle = col; g.lineWidth = Math.max(1, w * 0.02); g.font = `600 ${w * (right ? 0.235 : 0.27)}px ${MONO}`; g.textAlign = right ? 'left' : 'right'; g.textBaseline = 'middle'
  const a = Math.floor((v - h / 2 / px) / step) * step
  for (let q = a; q < v + h / 2 / px + step; q += step) { if (q < 0 && step < 50) continue; const t = m + (v - q) * px, b = Math.abs(q % big) < 1e-6; g.beginPath(); g.moveTo(s, t); g.lineTo(s + d * w * (b ? 0.16 : 0.1), t); g.stroke(); if (b) g.fillText(fmt(q), s + d * w * 0.24, t) }
  if (sel != null) { const t = clamp(m + (v - sel) * px, y + 2, y + h - 2); g.fillStyle = MAG; g.beginPath(); g.moveTo(s, t); g.lineTo(s + d * w * 0.2, t - w * 0.13); g.lineTo(s + d * w * 0.2, t + w * 0.13); g.fill() }
  g.restore()
}
function box(g, x, y, w, h, t, col = WHT, size = h * 0.66, al = 'center') { g.fillStyle = '#05070a'; g.strokeStyle = col; g.lineWidth = Math.max(1, h * 0.05); g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); g.fillStyle = col; g.font = `700 ${size}px ${MONO}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, al === 'center' ? x + w / 2 : x + w - h * 0.15, y + h * 0.54) }
const deg3 = (v) => String((Math.round(v) % 360 + 360) % 360).padStart(3, '0')

export function drawPFD(g, w, h, f, ap, R) {
  g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h)
  const u = Math.min(w, h) / 100
  g.save(); g.translate(w * 0.47, h * 0.5); horizon(g, R, w * 0.52, h * 0.62, h * 0.0125)
  // 기울기 눈금
  g.strokeStyle = g.fillStyle = WHT; g.lineWidth = u * 0.5; const r = h * 0.29
  for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const q = a / D; g.beginPath(); g.moveTo(Math.sin(q) * r, -Math.cos(q) * r); g.lineTo(Math.sin(q) * (r - u * (a % 30 ? 2 : 3.4)), -Math.cos(q) * (r - u * (a % 30 ? 2 : 3.4))); g.stroke() }
  g.save(); g.rotate(clamp(-R.bank, -1.2, 1.2)); g.fillStyle = Math.abs(R.bank) > 0.6 ? AMB : WHT; g.beginPath(); g.moveTo(0, -r + u * 3.6); g.lineTo(-u * 2, -r + u * 7); g.lineTo(u * 2, -r + u * 7); g.fill(); g.restore()
  // 기준 비행기
  g.strokeStyle = '#000'; g.lineWidth = u * 2.6; const sym = () => { g.beginPath(); g.moveTo(-u * 20, 0); g.lineTo(-u * 9, 0); g.lineTo(-u * 9, u * 3); g.moveTo(u * 20, 0); g.lineTo(u * 9, 0); g.lineTo(u * 9, u * 3); g.stroke() }; sym(); g.strokeStyle = '#ffe14a'; g.lineWidth = u * 1.4; sym(); g.fillStyle = '#ffe14a'; g.fillRect(-u, -u, u * 2, u * 2)
  // 지시선
  if (ap.on && f.ap?.n != null && !f.wow) { g.strokeStyle = MAG; g.lineWidth = u * 1.1; const x = clamp((f.ap.p ?? 0) * 160 * u * 0.6, -u * 12, u * 12), y = clamp(-(f.ap.n ?? 0) * 60 * u, -u * 12, u * 12); g.beginPath(); g.moveTo(x, -u * 13); g.lineTo(x, u * 13); g.moveTo(-u * 13, y); g.lineTo(u * 13, y); g.stroke() }
  // 활주로 유도 편차
  if (R.loc != null) { g.strokeStyle = WHT; g.lineWidth = u * 0.5; for (const k of [-2, -1, 1, 2]) { g.beginPath(); g.arc(k * u * 8, h * 0.29, u * 1.1, 0, 7); g.stroke(); if (R.gsDev != null) { g.beginPath(); g.arc(w * 0.235, k * u * 8, u * 1.1, 0, 7); g.stroke() } } const dia = (x, y) => { g.fillStyle = MAG; g.beginPath(); g.moveTo(x - u * 2, y); g.lineTo(x, y - u * 2.4); g.lineTo(x + u * 2, y); g.lineTo(x, y + u * 2.4); g.fill() }; dia(R.loc * u * 8, h * 0.29); if (R.gsDev != null) dia(w * 0.235, R.gsDev * u * 8) }
  if (R.ra < 2500 && R.ra > -20) { g.fillStyle = R.ra < 200 ? AMB : GRN; g.font = `700 ${u * 7}px ${MONO}`; g.textAlign = 'center'; g.fillText(Math.max(0, R.ra < 50 ? Math.round(R.ra) : Math.round(R.ra / 10) * 10), 0, h * 0.25) }
  g.restore()
  tape(g, w * 0.02, h * 0.15, w * 0.17, h * 0.7, R.ias, { step: 10, big: 20, px: h * 0.0062, sel: R.spd, stall: R.stall, vmo: R.vmo }); box(g, w * 0.0, h * 0.455, w * 0.175, h * 0.09, Math.round(R.ias), R.ias < R.stall && !f.wow ? RED : WHT)
  tape(g, w * 0.755, h * 0.15, w * 0.17, h * 0.7, R.alt, { step: 100, big: 200, px: h * 0.00068, right: true, sel: R.altSel }); box(g, w * 0.765, h * 0.455, w * 0.21, h * 0.09, Math.round(R.alt / 10) * 10, WHT, h * 0.055)
  // 상승률
  g.strokeStyle = WHT; g.lineWidth = u; const vy = clamp(R.vs / 6000, -1, 1); const yy = h * 0.5 - Math.sign(vy) * Math.sqrt(Math.abs(vy)) * h * 0.3; g.beginPath(); g.moveTo(w, h * 0.5); g.lineTo(w * 0.945, yy); g.stroke(); if (Math.abs(R.vs) > 150) { g.font = `600 ${u * 4.6}px ${MONO}`; g.fillStyle = WHT; g.textAlign = 'right'; g.fillText(Math.abs(Math.round(R.vs / 100) * 100), w * 0.995, vy > 0 ? h * 0.12 : h * 0.89) }
  // 위 모드 줄
  const F = fma(ap); g.fillStyle = '#12161c'; g.fillRect(w * 0.2, 0, w * 0.55, h * 0.1); g.font = `600 ${u * 5}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = GRN; F.forEach((t, i) => g.fillText(t, w * (0.29 + i * 0.185), h * 0.052)); g.fillStyle = ap.on ? GRN : '#7c868f'; g.font = `700 ${u * 4.6}px ${MONO}`; g.fillText(ap.on ? 'AP1' : '수동', w * 0.47, h * 0.145)
  g.textAlign = 'left'; g.fillStyle = MAG; g.font = `700 ${u * 5.4}px ${MONO}`; if (R.spd) g.fillText(Math.round(R.spd), w * 0.03, h * 0.1); if (R.altSel) { g.textAlign = 'right'; g.fillText(Math.round(R.altSel / 100) * 100, w * 0.93, h * 0.1) }
  g.fillStyle = WHT; g.textAlign = 'left'; g.font = `600 ${u * 4.6}px ${MONO}`; if (R.mach > 0.4) g.fillText(R.mach.toFixed(2).slice(1) + ' M', w * 0.02, h * 0.91)
  // 아래 방위 띠
  g.save(); g.beginPath(); g.rect(w * 0.21, h * 0.87, w * 0.52, h * 0.13); g.clip(); g.fillStyle = 'rgba(40,44,50,.92)'; g.fillRect(w * 0.21, h * 0.87, w * 0.52, h * 0.13); strip(g, w * 0.47, h * 0.89, w * 0.52, h * 0.1, R, u, WHT); g.restore()
}
function strip(g, cx, y, w, h, R, u, col) {
  g.strokeStyle = g.fillStyle = col; g.lineWidth = Math.max(1, u * 0.5); g.textAlign = 'center'; g.textBaseline = 'top'; g.font = `600 ${h * 0.42}px ${MONO}`; const k = w / 60
  for (let a = Math.floor((R.hdg - 32) / 5) * 5; a <= R.hdg + 32; a += 5) { const x = cx + (a - R.hdg) * k, t = a % 10 === 0; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h * (t ? 0.3 : 0.17)); g.stroke(); if (t) { const q = ((a % 360) + 360) % 360; g.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[q] ?? String(q / 10).padStart(2, '0'), x, y + h * 0.4) } }
  if (R.hdgSel != null) { const x = cx + clamp(angle((R.hdgSel - R.hdg) / D) * D, -30, 30) * k; g.fillStyle = MAG; g.fillRect(x - h * 0.14, y, h * 0.28, h * 0.16) }
  g.fillStyle = col; g.beginPath(); g.moveTo(cx, y + h * 0.08); g.lineTo(cx - h * 0.12, y - h * 0.14); g.lineTo(cx + h * 0.12, y - h * 0.14); g.fill()
}

export function drawND(g, w, h, f, ap, R, range = 40000, bg = '#04060a') {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h) }
  const u = Math.min(w, h) / 100, cx = w / 2, cy = h * 0.8, r = h * 0.66, k = r / range, H = f.track
  g.save(); g.translate(cx, cy)
  g.strokeStyle = WHT; g.fillStyle = WHT; g.lineWidth = u * 0.5; g.beginPath(); g.arc(0, 0, r, -Math.PI * 0.86, -Math.PI * 0.14); g.stroke(); g.setLineDash([u * 2, u * 2]); g.strokeStyle = '#7e8893'; g.beginPath(); g.arc(0, 0, r / 2, -Math.PI, 0); g.stroke(); g.setLineDash([])
  g.font = `600 ${u * 4.6}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = WHT
  for (let a = 0; a < 360; a += 10) { const q = angle(a / D - H); if (Math.abs(q) > 1.15) continue; const s = Math.sin(q), c = -Math.cos(q); g.beginPath(); g.moveTo(s * r, c * r); g.lineTo(s * (r - u * 2.6), c * (r - u * 2.6)); g.stroke(); if (a % 30 === 0) g.fillText(a / 10, s * (r - u * 6), c * (r - u * 6)) }
  g.fillStyle = '#9aa4ae'; g.fillText(Math.round(range / 2 / 1852), -r / 2 - u * 4, -u * 2)
  const P = (x, z) => { const dx = x - f.p.x, dz = z - f.p.z, s = Math.sin(H), c = Math.cos(H); return [(dx * c + dz * s) * k, (-dx * s + dz * c) * k] }
  g.save(); g.beginPath(); g.rect(-cx, -r * 1.02, w, h * 1.1); g.clip()
  for (const a of Object.values(APT)) { const [x, y] = P(a.x, a.z); if (Math.hypot(x, y) > r * 1.05) continue; g.strokeStyle = CYN; g.fillStyle = CYN; g.beginPath(); g.arc(x, y, u * 1.8, 0, 7); g.stroke(); g.font = `600 ${u * 4}px ${MONO}`; g.textAlign = 'left'; g.fillText(a.id, x + u * 3, y + u * 3); g.strokeStyle = WHT; g.lineWidth = u * 0.8; for (const q of a.rwy) { const A = P(a.x + q.p[0], a.z + q.p[1]), B = P(a.x + q.p[2], a.z + q.p[3]); g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke() } g.lineWidth = u * 0.5 }
  if (ap.route) {
    const W = ap.route.wps; g.strokeStyle = MAG; g.lineWidth = u * 0.9; g.beginPath(); g.moveTo(...P(ap.from?.x ?? f.p.x, ap.from?.z ?? f.p.z)); for (let i = ap.leg; i < W.length; i += 1) g.lineTo(...P(W[i].x, W[i].z)); g.stroke()
    W.forEach((q, i) => { if (i < ap.leg) return; const [x, y] = P(q.x, q.z); g.strokeStyle = i === ap.leg ? MAG : WHT; g.fillStyle = g.strokeStyle; g.lineWidth = u * 0.7; g.beginPath(); g.moveTo(x, y - u * 2); g.lineTo(x + u * 2, y); g.lineTo(x, y + u * 2); g.lineTo(x - u * 2, y); g.closePath(); g.stroke(); g.font = `500 ${u * 3.8}px ${FONT}`; g.textAlign = 'left'; if (Math.hypot(x, y) < r) g.fillText(q.n, x + u * 3, y - u * 2) })
  }
  g.restore()
  g.strokeStyle = WHT; g.lineWidth = u * 0.8; g.beginPath(); g.moveTo(0, -u * 5); g.lineTo(0, u * 4); g.moveTo(-u * 5, 0); g.lineTo(u * 5, 0); g.moveTo(-u * 2, u * 4); g.lineTo(u * 2, u * 4); g.stroke()
  g.restore()
  box(g, cx - u * 9, u * 1, u * 18, u * 8, deg3(f.track * D), WHT, u * 6)
  g.font = `600 ${u * 4.4}px ${MONO}`; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = WHT; g.fillText(`GS ${Math.round(R.gs)}`, u * 2, u * 2); g.fillText(`TAS ${Math.round(f.V / KT)}`, u * 2, u * 8)
  const W = ap.wp; if (W) { const d = Math.hypot(W.x - f.p.x, W.z - f.p.z); g.textAlign = 'right'; g.fillStyle = MAG; g.font = `600 ${u * 4.4}px ${FONT}`; g.fillText(W.n, w - u * 2, u * 2); g.fillText(`${(d / 1852).toFixed(1)} NM`, w - u * 2, u * 8); if (f.gs > 30) { const s = d / f.gs; g.fillText(`${Math.floor(s / 60)}분 ${String(Math.floor(s % 60)).padStart(2, '0')}초`, w - u * 2, u * 14) } }
}

export function drawEng(g, w, h, f, ap) {
  g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h)
  const c = f.c, n = c.heli || c.prop ? 2 : Math.max(1, Math.round((c.thrust / (c.id === 'a388' || c.id === 'b748' ? 300e3 : 1e9)) || 2)), N = c.id === 'a388' || c.id === 'b748' || c.id === 'c17' || c.id === 'c130' ? 4 : ['f16', 'f35', 'mq9'].includes(c.id) ? 1 : Math.min(n, 2) || 2, u = Math.min(w, h) / 100
  const r = Math.min(w / N * 0.34, h * 0.15)
  for (let i = 0; i < N; i += 1) for (let j = 0; j < 2; j += 1) {
    const x = w * (i + 0.5) / N, y = h * (0.21 + j * 0.31), v = j ? 0.3 + f.n1 * 0.62 : 0.2 + f.n1 * 0.8, a0 = -0.1
    g.strokeStyle = WHT; g.lineWidth = u * 0.8; g.beginPath(); g.arc(x, y, r, a0, a0 + 3.7); g.stroke(); g.strokeStyle = RED; g.beginPath(); g.arc(x, y, r * 1.04, a0 + 3.5, a0 + 3.7); g.stroke()
    g.fillStyle = 'rgba(180,190,200,.25)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.95, a0, a0 + 3.6 * v); g.fill(); g.strokeStyle = WHT; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a0 + 3.6 * v) * r, y + Math.sin(a0 + 3.6 * v) * r); g.stroke()
    box(g, x + r * 0.02, y - r * 0.72, r * 1.15, r * 0.5, j ? Math.round(300 + 560 * f.n1) : (v * 100).toFixed(1), WHT, r * 0.4)
  }
  g.fillStyle = CYN; g.font = `600 ${u * 4.2}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.heli || c.prop ? '토크 %' : 'N1 %', w / 2, h * 0.055); g.fillText('EGT ℃', w / 2, h * 0.375)
  if (f.in.rev && f.wow) { g.fillStyle = GRN; g.fillText('역추력', w / 2, h * 0.3) }
  // 플랩·바퀴
  g.textAlign = 'left'; g.font = `600 ${u * 5}px ${FONT}`; g.fillStyle = WHT
  const y = h * 0.7; if (!c.heli) { g.fillText('플랩', w * 0.06, y); g.strokeStyle = '#8b959e'; g.lineWidth = u * 0.8; g.strokeRect(w * 0.24, y - u * 2.4, w * 0.34, u * 5); g.fillStyle = Math.abs(f.flap - f.in.flap) > 0.05 ? AMB : GRN; g.fillRect(w * 0.24, y - u * 2.4, w * 0.34 * f.flap / 2, u * 5); g.fillText(c.flapNames?.[Math.round(f.in.flap)] ?? '', w * 0.62, y) }
  g.fillStyle = WHT; g.fillText('바퀴', w * 0.06, y + u * 11); for (let i = 0; i < 3; i += 1) { const x = w * (0.28 + i * 0.12), Y = y + u * (i === 1 ? 9.5 : 12); if (f.gear < 0.02) { g.strokeStyle = '#5c666f'; g.strokeRect(x - u * 3, Y - u * 2.4, u * 6, u * 5) } else { g.fillStyle = f.gear > 0.98 ? GRN : AMB; g.fillRect(x - u * 3, Y - u * 2.4, u * 6, u * 5) } }
  if (f.spoil > 0.05) { g.fillStyle = AMB; g.fillText('스피드브레이크', w * 0.06, y + u * 21) }
  const warn = f.stall ? '실속' : f.agl < 300 && f.gear < 0.5 && f.ias < (c.vref ?? 0) * 1.25 && f.v.y < -1 && !c.heli ? '바퀴를 내리세요' : ''
  if (warn) { g.fillStyle = RED; g.textAlign = 'right'; g.fillText(warn, w * 0.96, y + u * 21) }
}

/** 화면 위 계기. mode: 'out' 바깥 시점, 'hud' 전투기 앞유리(proj: 방향→화면) */
export function drawOverlay(g, w, h, f, ap, R, { mode, proj, compact, top = 0, bot = 0 }) {
  g.clearRect(0, 0, w, h)
  const s = compact ? 0.74 : 1, col = mode === 'hud' ? '#5dff8f' : WHT
  const cy = compact ? h * 0.44 : h * 0.46, H = Math.min(compact ? 150 : 270, h * 0.46), W = 62 * s, gap = Math.min(w * (compact ? 0.205 : 0.2), 330) * (w > h ? 1 : 1.35)
  const lx = w / 2 - gap - W, rx = w / 2 + gap
  g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 3
  const bg = 'rgba(8,14,18,.5)'
  tape(g, lx, cy - H / 2, W, H, R.ias, { step: 10, big: 20, px: 2.1 * s, sel: R.spd, stall: R.stall, vmo: R.vmo, col, bg })
  tape(g, rx, cy - H / 2, W * 1.3, H, R.alt, { step: 100, big: 200, px: 0.24 * s, right: true, sel: R.altSel, col, bg })
  g.shadowBlur = 0
  box(g, lx - 8 * s, cy - 15 * s, W + 2, 30 * s, Math.round(R.ias), R.ias < R.stall && !f.wow ? RED : col, 21 * s); box(g, rx + 4, cy - 15 * s, W * 1.3 + 8 * s, 30 * s, Math.round(R.alt / 10) * 10, col, 20 * s)
  g.shadowBlur = 3
  g.fillStyle = col; g.font = `600 ${12.5 * s}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillText('노트', lx + W, cy - H / 2 - 10 * s); g.textAlign = 'left'; g.fillText('피트', rx, cy - H / 2 - 10 * s)
  g.font = `600 ${13 * s}px ${MONO}`; g.textAlign = 'right'; g.fillText(R.mach > 0.45 ? `M ${R.mach.toFixed(2)}` : `GS ${Math.round(R.gs)}`, lx + W, cy + H / 2 + 12 * s); g.fillText(f.nz.toFixed(1) + ' G', lx + W, cy + H / 2 + 29 * s)
  g.textAlign = 'left'; g.fillText((R.vs > 0 ? '▲' : R.vs < -50 ? '▼' : ' ') + Math.abs(Math.round(R.vs / 50) * 50), rx, cy + H / 2 + 12 * s); if (R.ra < 2500) { g.fillStyle = R.ra < 100 && !f.wow ? AMB : col; g.fillText('땅 ' + Math.max(0, Math.round(R.ra)), rx, cy + H / 2 + 29 * s) }
  g.fillStyle = col
  const sw = Math.min(330 * s, w * 0.42); g.save(); g.beginPath(); g.rect(w / 2 - sw / 2, top, sw, 40 * s); g.clip(); strip(g, w / 2, top + 8, sw, 27 * s, R, 1.6, col); g.restore()
  // 자세
  if (proj) {
    g.strokeStyle = col; g.lineWidth = mode === 'hud' ? 1.6 : 1.2; g.globalAlpha = mode === 'hud' ? 1 : 0.62
    const A = proj
    g.save(); g.beginPath(); g.rect(lx + W + 14, cy - H * 0.62, rx - lx - W - 28, H * 1.24); g.clip()
    const c = Math.round(R.pitch * D / 5) * 5
    for (let p = c - 25; p <= c + 25; p += 5) { if (Math.abs(p) > 85) continue; const a = A(-0.055 * (p ? 1 : 3.4), p / D), b = A(0.055 * (p ? 1 : 3.4), p / D); if (!a || !b) continue; const m = 0.32; g.setLineDash(p < 0 ? [6, 4] : []); g.beginPath(); g.moveTo(...a); g.lineTo(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m); g.moveTo(b[0] + (a[0] - b[0]) * m, b[1] + (a[1] - b[1]) * m); g.lineTo(...b); g.stroke(); if (p && mode === 'hud') { g.font = `600 ${11 * s}px ${MONO}`; g.textAlign = 'right'; g.fillText(p, a[0] - 4, a[1]) } }
    g.setLineDash([]); g.globalAlpha = 1
    // 진행 방향 표시(실제로 날아가는 곳)
    if (f.gs > 20) { const v = Math.atan2(f.v.y, f.gs), q = A(angle(f.track - f.hdg), v); if (q) { g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 7 * s, 0, 7); g.moveTo(q[0] - 7 * s, q[1]); g.lineTo(q[0] - 18 * s, q[1]); g.moveTo(q[0] + 7 * s, q[1]); g.lineTo(q[0] + 18 * s, q[1]); g.moveTo(q[0], q[1] - 7 * s); g.lineTo(q[0], q[1] - 14 * s); g.stroke() } }
    g.restore()
  }
  if (R.loc != null && !f.wow) { const X = w / 2, Y = cy + H * 0.62, u = 15 * s; g.strokeStyle = col; g.lineWidth = 1.2; for (const k of [-2, -1, 1, 2]) { g.beginPath(); g.arc(X + k * u, Y, 2.6, 0, 7); g.stroke(); if (R.gsDev != null) { g.beginPath(); g.arc(rx - 14, cy + k * u, 2.6, 0, 7); g.stroke() } } const dia = (x, y) => { g.fillStyle = MAG; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x, y - 6); g.lineTo(x + 5, y); g.lineTo(x, y + 6); g.fill() }; dia(X + R.loc * u, Y); if (R.gsDev != null) dia(rx - 14, cy + R.gsDev * u) }
  g.shadowBlur = 0
}
export { bearing, deg3 }
