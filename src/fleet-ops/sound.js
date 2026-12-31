// 짧은 효과음(WebAudio 합성, 외부 음원 없음). 기본은 꺼짐 — 부스 소음 환경을 고려.
let ctx = null
let on = false
try {
  on = localStorage.getItem('fleet-ops-sound') === '1'
} catch { /* 무시 */ }

export const soundOn = () => on
export function setSound(value) {
  on = value
  try {
    localStorage.setItem('fleet-ops-sound', value ? '1' : '0')
  } catch { /* 무시 */ }
  if (on) sfx('ui')
}

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function tone({ f0, f1 = f0, dur = 0.12, type = 'sine', gain = 0.12, delay = 0 }) {
  const a = audio()
  const t = a.currentTime + delay
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function noise({ dur = 0.4, gain = 0.2, freq = 800, delay = 0 }) {
  const a = audio()
  const t = a.currentTime + delay
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
  const src = a.createBufferSource()
  src.buffer = buf
  const filter = a.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = freq
  const g = a.createGain()
  g.gain.value = gain
  src.connect(filter).connect(g).connect(a.destination)
  src.start(t)
}

export function sfx(name) {
  if (!on) return
  try {
    switch (name) {
      case 'horn': tone({ f0: 110, f1: 104, dur: 1.4, type: 'sawtooth', gain: 0.07 }); tone({ f0: 165, f1: 158, dur: 1.4, type: 'triangle', gain: 0.05 }); break
      case 'ui': tone({ f0: 660, f1: 880, dur: 0.06, type: 'triangle', gain: 0.06 }); break
      case 'build': tone({ f0: 300, f1: 520, dur: 0.1, type: 'square', gain: 0.04 }); tone({ f0: 780, dur: 0.08, type: 'triangle', gain: 0.05, delay: 0.07 }); break
      case 'lock': tone({ f0: 1200, dur: 0.05, type: 'square', gain: 0.04 }); tone({ f0: 1200, dur: 0.05, type: 'square', gain: 0.04, delay: 0.09 }); break
      case 'move': noise({ dur: 0.5, gain: 0.08, freq: 400 }); break
      case 'launch': noise({ dur: 0.7, gain: 0.18, freq: 1800 }); tone({ f0: 180, f1: 60, dur: 0.4, type: 'sawtooth', gain: 0.05 }); break
      case 'torpedo': noise({ dur: 0.9, gain: 0.12, freq: 600 }); tone({ f0: 90, f1: 140, dur: 0.8, gain: 0.08 }); break
      case 'hit': noise({ dur: 0.8, gain: 0.3, freq: 500 }); break
      case 'kill': noise({ dur: 1.4, gain: 0.35, freq: 350 }); tone({ f0: 120, f1: 40, dur: 1.0, type: 'sawtooth', gain: 0.06 }); break
      case 'skill': [523, 659, 784].forEach((f, i) => tone({ f0: f, dur: 0.12, type: 'triangle', gain: 0.06, delay: i * 0.07 })); break
      case 'win': [523, 659, 784, 1046].forEach((f, i) => tone({ f0: f, dur: 0.22, type: 'triangle', gain: 0.07, delay: i * 0.12 })); break
      case 'lose': [392, 330, 262].forEach((f, i) => tone({ f0: f, dur: 0.3, type: 'triangle', gain: 0.06, delay: i * 0.16 })); break
      default: break
    }
  } catch { /* 오디오 불가 */ }
}
