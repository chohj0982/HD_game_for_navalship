// 소리 기관: 오디오 문맥 하나, 소리 자료, 음량 갈래, 이어지는 소리. 전장과 비행이 함께 쓴다
import { cfg, onSetting } from '../settings.js'
import { KIND, LEAN } from '../device.js'
import { FILE, INFO } from './bank.js'

export const PHONE = KIND === 'phone'
let x = null, bus = null
const buf = new Map(), busy = new Map()
export const soundOn = () => cfg.master > 0

/** 아이폰은 화면을 누른 뒤에만 소리를 낼 수 있어서, 누를 때마다 깨워 본다 */
const wake = () => { if (x && soundOn() && !document.hidden && x.state !== 'running' && x.state !== 'closed') x.resume().catch(() => {}) }
export function audio() {
  if (x) { wake(); return x }
  if (!soundOn()) return null
  const AC = window.AudioContext ?? window.webkitAudioContext; if (!AC) return null
  try { x = new AC({ latencyHint: 'interactive' }) } catch { return null }
  const g = (v, to) => { const n = x.createGain(); n.gain.value = v; n.connect(to); return n }
  const lim = x.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.22; lim.connect(x.destination)
  let last = lim
  if (LEAN) { const hp = x.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 75; hp.connect(lim); last = hp } // 작은 스피커가 못 내는 저음은 덜어 내야 찌그러지지 않는다
  const master = g(0, last), fight = g(1, master), duck = g(1, master), amb = g(1, duck), small = g(1, duck), menu = g(1, master), fly = g(1, master)
  bus = { master, fight, duck, amb, small, menu, fly }
  levels()
  for (const e of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, wake, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) x.suspend().catch(() => {}); else wake() })
  return x
}
function levels() {
  if (!x) return
  const t = x.currentTime, S = (n, v) => n.gain.setTargetAtTime(v, t, 0.05)
  S(bus.master, 0.9 * cfg.master / 100); S(bus.fight, cfg.fight / 100); S(bus.small, cfg.fight / 100); S(bus.menu, cfg.menu / 100); S(bus.amb, cfg.amb / 100)
}
onSetting(levels)
export const ctx = () => x
export const out = () => bus
/** 큰 폭발이 나면 엔진과 총소리를 잠깐 눌러 폭발이 묻히지 않게 한다 */
export function duck(k) { if (!x) return; const p = bus.duck.gain, t = x.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(1 - 0.6 * Math.min(1, k), t, 0.012); p.setTargetAtTime(1, t + 0.16 + k * 0.2, 0.35) }

// ---- 자료 ----
const raw = (url) => { const b = atob(url.slice(url.indexOf(',') + 1)), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i += 1) a[i] = b.charCodeAt(i); return a.buffer }
/** 24 kHz로 구운 소리라 48 kHz로 풀면 메모리만 두 배가 된다. 휴대폰과 태블릿에서는 다시 반으로 줄인다 */
function half(b) { if (!LEAN || b.sampleRate < 44000) return b; const s = b.getChannelData(0), n = s.length >> 1, o = x.createBuffer(1, n, b.sampleRate / 2), d = o.getChannelData(0); for (let i = 0; i < n; i += 1) d[i] = (s[i * 2] + s[i * 2 + 1]) / 2; return o }
export function load(id) {
  if (buf.has(id)) return Promise.resolve(buf.get(id))
  if (busy.has(id)) return busy.get(id)
  if (!x || !FILE[id]) return Promise.resolve(null)
  const p = new Promise((ok, no) => { const r = x.decodeAudioData(raw(FILE[id]), ok, no); r?.then?.(ok, no) }).then((b) => { b = half(b); buf.set(id, b); return b }, () => null).finally(() => busy.delete(id))
  busy.set(id, p); return p
}
/** 한꺼번에 풀면 화면이 끊기니 두 개씩 */
export async function loadAll(ids) { const q = [...ids]; await Promise.all([0, 1].map(async () => { while (q.length) await load(q.shift()) })) }
export const get = (id) => buf.get(id)
export const lengthOf = (id) => (Array.isArray(INFO[id]) ? INFO[id][0] : INFO[id])
export const memory = () => { let n = 0; for (const b of buf.values()) n += b.length * 4; return n }

export function panner(v = 0) { if (!x.createStereoPanner) return null; const p = x.createStereoPanner(); p.pan.value = v; return p }
export const chain = (...n) => { const l = n.filter(Boolean); for (let i = 0; i + 1 < l.length; i += 1) l[i].connect(l[i + 1]); return l[0] }

/** 한 번 나는 소리. 돌려준 함수로 일찍 끊는다 */
export function shot(id, { at = 0, v = 1, cut = 12000, pan = 0, rate = 1, to = bus?.fight } = {}) {
  const b = buf.get(id); if (!b || !x) return null
  const s = x.createBufferSource(), g = x.createGain(), t = Math.max(x.currentTime, at); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v
  let f = null; if (cut < 10500) { f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.3 }
  const p = Math.abs(pan) > 0.03 ? panner(pan) : null
  chain(s, f, g, p, to); s.start(t); s.onended = () => { (p ?? g).disconnect() }
  return () => { const n = x.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.02); try { s.stop(n + 0.12) } catch { /* 이미 끝남 */ } }
}
/** 이어지는 소리 하나 */
export class Loop {
  constructor(id, to, { cut = 12000, pan = false } = {}) {
    this.id = id; this.g = x.createGain(); this.g.gain.value = 0; this.f = x.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = cut; this.f.Q.value = 0.3; this.p = pan ? panner() : null
    chain(this.f, this.g, this.p, to); this.end = this.p ?? this.g; this.v = 0; this.rate = 1
    load(id).then((b) => { if (!b || this.dead) return; const s = this.s = x.createBufferSource(), L = lengthOf(id); s.buffer = b; s.loop = true; s.loopStart = 0.3; s.loopEnd = 0.3 + L; s.playbackRate.value = this.rate; s.connect(this.f); s.start(0, 0.3 + Math.random() * L) })
  }
  set(v, { rate, cut, pan, tau = 0.12 } = {}) {
    const t = x.currentTime; this.v = v; this.g.gain.setTargetAtTime(v, t, tau)
    if (rate) { this.rate = rate; this.s?.playbackRate.setTargetAtTime(rate, t, tau) }
    if (cut) this.f.frequency.setTargetAtTime(cut, t, tau)
    if (pan != null && this.p) this.p.pan.setTargetAtTime(pan, t, tau)
  }
  stop(fade = 0.15) { if (this.dead) return; this.dead = true; const t = x.currentTime; this.g.gain.setTargetAtTime(0, t, fade); setTimeout(() => { try { this.s?.stop() } catch { /* 없음 */ } this.end.disconnect() }, fade * 5000) }
}
