// 비행 소리(WebAudio 합성): 엔진·바람·경고음·고도 읽기
import { soundOn } from '../sound.js'
import { cfg } from '../settings.js'
import { flightSettings as set } from './settings.js'
export class FlightAudio {
  constructor(craft) { this.c = craft; this.said = 0 }
  start() {
    if (this.x || !soundOn()) return
    const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return
    const x = this.x = new C(), n = x.createBuffer(1, x.sampleRate * 4, x.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1
    this.nb = n
    this.out = x.createGain(); this.out.gain.value = 0.7; const k = x.createDynamicsCompressor(); this.out.connect(k).connect(x.destination)
    const loop = (type, f, q = 0.7) => { const s = x.createBufferSource(); s.buffer = n; s.loop = true; const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = x.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random() * 3); return { b, g } }
    const osc = (type, f) => { const o = x.createOscillator(); o.type = type; o.frequency.value = f; const g = x.createGain(); g.gain.value = 0; o.connect(g).connect(this.out); o.start(); return { o, g } }
    this.roar = loop('lowpass', 200); this.hiss = loop('bandpass', 1800, 0.5); this.wind = loop('bandpass', 700, 0.4); this.roll = loop('lowpass', 90)
    this.w1 = osc('sine', 300); this.w2 = osc('triangle', 610); this.buzz = osc('sawtooth', 60)
    if (this.c.heli || this.c.prop) { const l = x.createOscillator(), g = x.createGain(); l.type = 'sawtooth'; l.frequency.value = this.c.heli ? 19 : 68; g.gain.value = 0.35; l.connect(g).connect(this.roar.g.gain); l.start(); this.lfo = { l, g } }
  }
  frame(f, { inside, near = 1, paused }) {
    const x = this.x; if (!x) return
    if (x.state === 'suspended') x.resume().catch(() => {})
    const t = x.currentTime, on = !paused && soundOn() && !document.hidden, S = (p, v) => p.setTargetAtTime(v, t, 0.09)
    S(this.out.gain, on ? 0.94 * cfg.master / 100 : 0)
    const n = f.n1, v = set.get('engineVol') * near, i = inside ? 0.55 : 1, ab = f.abl ?? 0
    S(this.roar.g.gain, v * i * (0.12 + n * n * 0.75 + ab * 0.6)); S(this.roar.b.frequency, (inside ? 130 : 220) + n * n * (inside ? 260 : 900) + ab * 500)
    S(this.hiss.g.gain, v * i * n * 0.09 * (f.c.heli ? 0.4 : 1)); S(this.hiss.b.frequency, 900 + n * 2200)
    const jet = !f.c.prop && !f.c.heli
    S(this.w1.o.frequency, 180 + n * (f.c.ab ? 900 : 520)); S(this.w1.g.gain, v * i * 0.035 * (jet ? 0.4 + n : 0.2)); S(this.w2.o.frequency, 420 + n * 1350); S(this.w2.g.gain, v * i * 0.012 * (jet ? 1 : 0.3))
    S(this.buzz.o.frequency, f.c.heli ? 21 : f.c.prop ? 68 : 40 + n * 60); S(this.buzz.g.gain, v * i * (jet ? 0.012 * n : 0.09 * (0.4 + n)))
    const q = Math.min(1, f.ias / 380)
    S(this.wind.g.gain, 0.32 * q * q * (inside ? 0.8 : 1) + f.gear * q * 0.1 + f.spoil * q * 0.18); S(this.wind.b.frequency, 350 + q * 900)
    S(this.roll.g.gain, f.wow ? Math.min(1, f.gs / 60) * 0.9 : 0)
  }
  beep(list, vol = 0.12) { const x = this.x; if (!x || !soundOn()) return; let t = x.currentTime; for (const [hz, dur, gap = 0] of list) { const o = x.createOscillator(), g = x.createGain(); o.frequency.value = hz; o.type = 'triangle'; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02); t += dur + gap } }
  /** 소닉붐: 앞뒤 충격파가 잇달아 지나가는 두 번의 폭음 */
  boom(k = 1, gap = 0.09) {
    const x = this.x; if (!x || !soundOn()) return
    for (const [d, g0] of [[0, 1], [gap, 0.85]]) { const t = x.currentTime + d, s = x.createBufferSource(); s.buffer = this.nb; const b = x.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(2600, t); b.frequency.exponentialRampToValueAtTime(90, t + 0.22); const g = x.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(2.2 * k * g0, t + 0.004); g.gain.exponentialRampToValueAtTime(0.02, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.8); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random(), 2); const o = x.createOscillator(), h = x.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(24, t + 0.3); h.gain.setValueAtTime(1.3 * k * g0, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.45); o.connect(h).connect(this.out); o.start(t); o.stop(t + 0.5) }
  }
  thump(k = 1) { const x = this.x; if (!x || !soundOn()) return; const t = x.currentTime, s = x.createBufferSource(); s.buffer = this.nb; const b = x.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(700, t); b.frequency.exponentialRampToValueAtTime(70, t + 0.4); const g = x.createGain(); g.gain.setValueAtTime(k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); s.connect(b).connect(g).connect(this.out); s.start(t, 0, 0.6) }
  say(t) { if (!set.get('voice') || !soundOn() || !window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 1.25; u.pitch = 0.8; u.volume = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u) } catch { /* 말하기 없음 */ } }
  dispose() { try { speechSynthesis?.cancel() } catch { /* 없음 */ } this.x?.close().catch(() => {}); this.x = null }
}
