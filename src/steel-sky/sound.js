// 전장 소리(WebAudio 합성, 외부 음원 없음)
import { cfg } from './settings.js'

let ctx = null, out = null, bus = null, fight = null, bell = null, noiseBuf = null
export const soundOn = () => cfg.master > 0
const MENU = new Set(['ui', 'order', 'call', 'alarm', 'cap', 'lost', 'win', 'lose'])

function audio() {
  if (!ctx) {
    const C = window.AudioContext ?? window.webkitAudioContext
    if (!C) return null
    ctx = new C()
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5
    out = ctx.createGain(); out.gain.value = 0.75; out.connect(comp).connect(ctx.destination)
    fight = ctx.createGain(); bell = ctx.createGain(); fight.connect(out); bell.connect(out)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

function noise({ dur, gain, f0, f1 = f0, type = 'lowpass', q = 0.7, delay = 0, attack = 0.003 }) {
  const t = ctx.currentTime + delay
  const s = ctx.createBufferSource(); s.buffer = noiseBuf
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur)
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 1.5, dur + 0.05)
}
function tone({ f0, f1 = f0, dur, gain, type = 'sine', delay = 0 }) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur)
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02)
}

const last = {}
const GAP = { gun: 0.07, shell: 0.05, hit: 0.05, dirt: 0.08, boom: 0.06, missile: 0.09, rocket: 0.07, arc: 0.07, kill: 0.1 }
/** near: 0(아주 멀다)~1(바로 옆) */
export function sfx(name, near = 1) {
  if (!cfg.master || near < 0.03 || document.hidden || !cfg[MENU.has(name) ? 'menu' : 'fight']) return
  if (!audio()) return
  out.gain.value = 0.94 * cfg.master / 100; fight.gain.value = cfg.fight / 100; bell.gain.value = cfg.menu / 100
  bus = MENU.has(name) ? bell : fight
  const now = ctx.currentTime
  if (now - (last[name] ?? -9) < (GAP[name] ?? 0)) return
  last[name] = now
  const k = near, lp = 300 + 5200 * near * near // 멀수록 먹먹하게
  if (name === 'shell') { noise({ dur: 0.5, gain: 0.8 * k, f0: lp, f1: 90 }); tone({ f0: 120, f1: 32, dur: 0.38, gain: 0.7 * k }) } else if (name === 'gun') { for (let i = 0; i < 3; i += 1) noise({ dur: 0.06, gain: 0.26 * k, f0: lp * 0.9, f1: 300, delay: i * 0.065 }) } else if (name === 'arc') { noise({ dur: 0.9, gain: 0.8 * k, f0: lp * 0.7, f1: 60 }); tone({ f0: 88, f1: 24, dur: 0.6, gain: 0.8 * k }) } else if (name === 'missile') noise({ dur: 1.3, gain: 0.38 * k, f0: 500 + lp * 0.5, f1: 260, type: 'bandpass', q: 0.8, attack: 0.04 }); else if (name === 'rocket') noise({ dur: 1.0, gain: 0.5 * k, f0: 900, f1: 200, type: 'bandpass', q: 0.6, attack: 0.02 }); else if (name === 'hit') { noise({ dur: 0.35, gain: 0.6 * k, f0: lp, f1: 140 }); tone({ f0: 420, f1: 90, dur: 0.12, gain: 0.2 * k, type: 'triangle' }) } else if (name === 'dirt') noise({ dur: 0.4, gain: 0.4 * k, f0: lp * 0.4, f1: 70 }); else if (name === 'boom') { noise({ dur: 1.4, gain: 0.85 * k, f0: lp * 0.6, f1: 45 }); tone({ f0: 70, f1: 20, dur: 0.8, gain: 0.8 * k }) } else if (name === 'kill') { noise({ dur: 2.2, gain: 0.95 * k, f0: lp * 0.7, f1: 40 }); tone({ f0: 60, f1: 18, dur: 1.2, gain: 0.9 * k }); noise({ dur: 0.7, gain: 0.3 * k, f0: 2600, f1: 500, delay: 0.25, type: 'bandpass' }) } else if (name === 'ui') tone({ f0: 620, f1: 540, dur: 0.05, gain: 0.07, type: 'triangle' }); else if (name === 'order') { tone({ f0: 480, dur: 0.05, gain: 0.07, type: 'square' }); tone({ f0: 640, dur: 0.06, gain: 0.06, type: 'square', delay: 0.06 }) } else if (name === 'call') { noise({ dur: 0.12, gain: 0.07, f0: 1800, type: 'bandpass', q: 3 }); tone({ f0: 760, dur: 0.07, gain: 0.05, type: 'square', delay: 0.12 }) } else if (name === 'alarm') [0, 0.42, 0.84].forEach((d) => tone({ f0: 520, f1: 880, dur: 0.36, gain: 0.09, type: 'sawtooth', delay: d })); else if (name === 'cap') [523, 659, 784].forEach((f, i) => tone({ f0: f, dur: 0.22, gain: 0.1, type: 'triangle', delay: i * 0.1 })); else if (name === 'lost') [440, 349].forEach((f, i) => tone({ f0: f, dur: 0.28, gain: 0.1, type: 'triangle', delay: i * 0.15 })); else if (name === 'win') [392, 523, 659, 784, 1046].forEach((f, i) => tone({ f0: f, dur: 0.4, gain: 0.12, type: 'triangle', delay: i * 0.13 })); else if (name === 'lose') [392, 330, 262].forEach((f, i) => tone({ f0: f, dur: 0.5, gain: 0.12, type: 'triangle', delay: i * 0.22 }))
}
