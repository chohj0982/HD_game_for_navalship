// 게임 소리의 문. 단추와 알림은 여기서 바로 만들고, 전장 소리는 audio/battle.js, 비행 소리는 flight/audio.js가 맡는다
import { cfg } from './settings.js'
import { audio, out, soundOn } from './audio/core.js'
export { soundOn } from './audio/core.js'
export { hear, battleSound, stopBattle, warmBattle } from './audio/battle.js'

let ctx = null, bus = null, noiseBuf = null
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

/** 단추와 알림 소리 */
export function sfx(name) {
  if (!soundOn() || !cfg.menu || document.hidden) return
  ctx = audio(); if (!ctx) return
  bus = out().menu
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1 }
  if (name === 'ui') tone({ f0: 620, f1: 540, dur: 0.05, gain: 0.07, type: 'triangle' }); else if (name === 'order') { tone({ f0: 480, dur: 0.05, gain: 0.07, type: 'square' }); tone({ f0: 640, dur: 0.06, gain: 0.06, type: 'square', delay: 0.06 }) } else if (name === 'call') { noise({ dur: 0.12, gain: 0.07, f0: 1800, type: 'bandpass', q: 3 }); tone({ f0: 760, dur: 0.07, gain: 0.05, type: 'square', delay: 0.12 }) } else if (name === 'alarm') [0, 0.42, 0.84].forEach((d) => tone({ f0: 520, f1: 880, dur: 0.36, gain: 0.09, type: 'sawtooth', delay: d })); else if (name === 'cap') [523, 659, 784].forEach((f, i) => tone({ f0: f, dur: 0.22, gain: 0.1, type: 'triangle', delay: i * 0.1 })); else if (name === 'lost') [440, 349].forEach((f, i) => tone({ f0: f, dur: 0.28, gain: 0.1, type: 'triangle', delay: i * 0.15 })); else if (name === 'win') [392, 523, 659, 784, 1046].forEach((f, i) => tone({ f0: f, dur: 0.4, gain: 0.12, type: 'triangle', delay: i * 0.13 })); else if (name === 'lose') [392, 330, 262].forEach((f, i) => tone({ f0: f, dur: 0.5, gain: 0.12, type: 'triangle', delay: i * 0.22 }))
}
