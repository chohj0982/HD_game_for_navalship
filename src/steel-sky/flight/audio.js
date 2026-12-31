// 비행 소리: 엔진(앞은 팬 소리, 뒤는 배기 소리), 에프터버너, 프로펠러와 회전날개, 바람, 바퀴, 소닉붐, 경고음
// 바깥에서는 소리가 거리만큼 늦게 와서 지나갈 때 높낮이가 저절로 바뀌고(도플러), 조종석 안에서는 벽에 막혀 낮게 들린다
import { audio, ctx, out, soundOn, loadAll, shot, Loop, panner } from '../audio/core.js'
import { C, airCut } from '../audio/pick.js'
import { flightSettings as set } from './settings.js'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k
/** 초당 날개가 지나가는 횟수를 13 Hz 녹음에 맞춘 빠르기 */
const ROTOR = { ah64: 19.3, uh60: 17.2, kuh: 17.9, ch47: 11.3, ka52: 15.5 }
/** 기종별 엔진 소리 짜임. roar 배기, saw 큰 팬의 톱질 소리, whine 압축기의 높은 소리, size 엔진 크기에 따른 음 높이 */
export function voiceOf(c) {
  if (c.heli) return { kind: 'heli', rate: Math.min(1.6, (ROTOR[c.id] ?? 17) / 13) }
  if (c.prop) return { kind: 'prop', main: c.id === 'mq9' ? 'buzz_l' : 'prop_l', g: c.id === 'mq9' ? 0.5 : 1 }
  if (c.fbw === 'fighter' || c.nMax > 5) return { kind: 'jet', roar: 1, saw: 0, whine: 0.5, size: 1.05 }
  const big = clamp(((c.thrust ?? 25e4) / (/748|388|17/.test(c.id) ? 4 : 2) - 1e5) / 4e5, 0, 1) // 엔진 하나의 추력
  return { kind: 'fan', roar: 0.8, saw: 0.5, whine: 0.3, size: mix(1.12, 0.78, big) }
}

export class FlightAudio {
  constructor(craft) { this.c = craft; this.vo = voiceOf(craft); this.r = 0; this.was = 0; this.abl = 0 }
  start() {
    if (this.x || !soundOn()) return
    const x = this.x = audio(); if (!x) return
    const o = out(), v = this.vo
    this.all = x.createGain(); this.all.gain.value = 0; this.all.connect(o.fly)
    // 바깥으로 퍼지는 소리는 한 줄기로 모아 거리만큼 늦추고, 높은 소리를 깎고, 좌우를 정한다
    this.lag = x.createDelay(5); this.air = x.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 9000; this.air.Q.value = 0.3; this.far = x.createGain(); this.pan = panner()
    this.lag.connect(this.air); this.air.connect(this.far); if (this.pan) { this.far.connect(this.pan); this.pan.connect(this.all) } else this.far.connect(this.all)
    const L = this.L = {}
    if (v.kind === 'heli') { L.rotor = new Loop('heli_l', this.lag); L.in = new Loop('heliin_l', this.all); L.whine = new Loop('whine_l', this.lag) } else if (v.kind === 'prop') { L.prop = new Loop(v.main, this.lag); L.whine = new Loop('whine_l', this.lag) } else { L.roar = new Loop('jet_l', this.lag); L.whine = new Loop('whine_l', this.lag); if (v.saw) L.saw = new Loop('saw_l', this.lag); if (this.c.ab || v.kind === 'jet') L.ab = new Loop('after_l', this.lag) }
    L.wind = new Loop('wind_l', this.all); L.rush = new Loop('jet_l', this.all); L.roll = new Loop('roll_l', this.all); L.rain = null
    loadAll(['thump', 'screech', 'boom2', 'exl', 'exm', 'cold'])
  }
  /** f: 비행 상태, cam: 기체를 원점으로 한 카메라 자리, right: 화면 오른쪽 방향 */
  frame(f, { inside, near = 1, paused, cam, right, hush, warp = 1, dt = 1 / 60, rain = 0 }) {
    if (!this.x) { if (soundOn()) this.start(); if (!this.x) return }
    if (this.x.state !== 'running') return // 아이폰에서 화면을 누르기 전
    const x = this.x, L = this.L, v = this.vo, t = x.currentTime, S = (p, q, k = 0.09) => p.setTargetAtTime(q, t, k)
    S(this.all.gain, !paused && soundOn() && !document.hidden ? 1 : 0, 0.06)
    const n = clamp(f.n1 ?? 0, 0, 1.05), eng = set.get('engineVol') / 0.6, ab = clamp(f.abl ?? 0, 0, 1), r = inside || !cam ? 0 : cam.length()
    // ---- 거리와 방향 ----
    const q = f.q, d = r || 1; let front = 0
    if (r) { const nx = 1 - 2 * (q.y * q.y + q.z * q.z), ny = 2 * (q.x * q.y + q.w * q.z), nz = 2 * (q.x * q.z - q.w * q.y); front = (cam.x * nx + cam.y * ny + cam.z * nz) / d } // 1이면 기수 앞, -1이면 꼬리 뒤
    const jump = inside !== this.in || Math.abs(r - this.r) > 60 + 400 * dt; this.in = inside
    const lag = warp > 1 ? 0.01 : Math.min(4.8, r / C)
    if (jump) { this.lag.delayTime.cancelScheduledValues(t); this.lag.delayTime.setValueAtTime(lag, t); this.r = r; this.was = lag } else { const m = 0.92 * dt, l = clamp(lag, this.was - m, this.was + m); this.lag.delayTime.cancelScheduledValues(t); this.lag.delayTime.setValueAtTime(this.was, t); this.lag.delayTime.linearRampToValueAtTime(l, t + Math.max(0.008, dt)); this.was = l; this.r = r }
    const ref = v.kind === 'jet' ? 170 + ab * 130 : v.kind === 'fan' ? 90 + this.c.L * 1.2 : 120, fall = inside ? 1 : hush ? 0 : r ? 1.15 / (1 + (r / ref) ** 1.15) : near // 제트기는 멀리서도 크게 들린다
    S(this.far.gain, fall * eng, jump ? 0.02 : 0.06); S(this.air.frequency, inside ? (v.kind === 'heli' ? 900 : v.kind === 'prop' ? 520 : v.kind === 'jet' ? 620 : 430) : airCut(r) * (v.kind === 'heli' ? 0.8 : 1), 0.06)
    if (this.pan) S(this.pan.pan, inside || !right || !r ? 0 : clamp(-(cam.x * right.x + cam.y * right.y + cam.z * right.z) / (d + 30), -0.85, 0.85), 0.08)
    // ---- 엔진 ---- (느린 변화라 초당 25번이면 충분하다)
    if ((this.wait = (this.wait ?? 0) - dt) > 0 && !jump) return; this.wait = 0.04
    const ahead = Math.max(0, front), rear = Math.max(0, -front), io = inside ? 0.5 : 1
    if (v.kind === 'heli') {
      const run = clamp(f.over ? 0 : 0.25 + n, 0, 1), fast = clamp((f.ias ?? 0) / 150, 0, 1)
      L.rotor.set(inside ? 0.12 : 0.85 * run * (0.8 + fast * 0.35), { rate: v.rate * (0.9 + run * 0.1) }); L.in.set(inside ? 0.75 * run * eng : 0, { rate: 0.95 + run * 0.06 }); L.whine.set((inside ? 0.12 : 0.05) * run, { rate: 0.72 + n * 0.14 })
    } else if (v.kind === 'prop') {
      L.prop.set(v.g * io * (0.28 + n * 0.75), { rate: this.c.id === 'mq9' ? 0.7 + n * 0.4 : 0.94 + n * 0.07 }); L.whine.set(0.05 * io * (0.3 + n), { rate: 0.55 + n * 0.3 })
    } else {
      L.roar.set(v.roar * io * (0.17 + n ** 2.2 * 0.88) * (0.55 + rear * 0.6 + (r ? 0 : 0.35)), { rate: (0.62 + n * 0.45) * v.size, cut: 900 + n * n * 9000 })
      L.whine.set(v.whine * (inside ? 0.3 : 0.12 + ahead * 0.5) * (0.25 + n * 0.75), { rate: (0.3 + n * 0.78) * v.size })
      L.saw?.set(v.saw * clamp((n - 0.72) / 0.25, 0, 1) * (inside ? 0.25 : 0.12 + ahead * 0.6), { rate: (0.5 + n * 0.55) * v.size })
      L.ab?.set((ab * 1.05 + clamp((n - 0.75) / 0.3, 0, 1) * 0.3) * io * (0.6 + rear * 0.6), { rate: 0.94 + ab * 0.08 })
      if (ab > 0.05 && this.abl <= 0.05) this.one('exl', 0.5 * fall * io * eng, { rate: 1.5, cut: inside ? 420 : 2200 }) // 점화할 때의 둔한 울림
      this.abl = ab
    }
    // ---- 바람, 바퀴 ----
    const w = clamp(f.ias / 380, 0, 1.3), out1 = inside ? 1 : r ? clamp(40 / (r + 10), 0, 0.7) : 0.6
    L.rush.set(out1 * (w * w * 0.5 + (f.gear ?? 0) * w * 0.22 + (f.spoil ?? 0) * w * 0.3 + (f.stall ? 0.25 : 0)), { rate: 0.8 + w * 0.5, cut: (inside ? 1100 : 2600) + w * 2800 })
    L.wind.set(inside ? 0.05 + w * 0.16 : 0.1 + clamp((f.agl ?? 0) / 3000, 0, 1) * 0.06, { rate: 0.85 + w * 0.4, cut: inside ? 700 : 2200 })
    const gs = clamp((f.gs ?? 0) / 70, 0, 1); L.roll.set(f.wow && !this.c.heli ? out1 * gs * (f.gnd?.kind === 'pave' ? 0.55 : 0.95) : 0, { rate: 0.55 + gs * 0.75, cut: inside ? 1400 : 4000, tau: 0.05 })
    if (rain && !L.rain) L.rain = new Loop('rain_l', this.all); L.rain?.set(rain * 0.4, { cut: inside ? 2400 : 9000 })
  }
  one(id, v, o = {}) { if (this.x && soundOn()) shot(id, { v, to: this.all, ...o }) }
  beep(list, vol = 0.12) { const x = this.x; if (!x || !soundOn()) return; let t = x.currentTime; for (const [hz, dur, gap = 0] of list) { const o = x.createOscillator(), g = x.createGain(); o.frequency.value = hz; o.type = 'triangle'; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.all); o.start(t); o.stop(t + dur + 0.02); t += dur + gap } }
  /** 소닉붐: 앞뒤 충격파가 잇달아 지나가는 두 번의 폭음. gap은 기체 길이에 따른 사이 시간(녹음은 0.11초) */
  boom(k = 1, gap = 0.09) { this.one('boom2', 1.3 * k, { rate: clamp(0.11 / gap, 0.7, 1.7), cut: 2500 + 8000 * k }) }
  thump(k = 1) { this.one('thump', k, { rate: 1.15 - k * 0.3 }) }
  /** 바퀴가 땅에 닿는 소리 */
  touch(k = 1, skid = false) { this.thump(k); if (skid && this.c.main) this.one('screech', 0.25 + k * 0.3, { cut: this.in ? 1500 : 9000, rate: 0.9 + Math.random() * 0.2 }) }
  crash() { this.one('exl', 1); this.one('exm', 0.6, { at: ctx().currentTime + 0.5 }) }
  say(t) { if (!set.get('voice') || !soundOn() || !window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 1.25; u.pitch = 0.8; u.volume = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u) } catch { /* 말하기 없음 */ } }
  dispose() { try { speechSynthesis?.cancel() } catch { /* 없음 */ } if (!this.x) return; for (const l of Object.values(this.L)) l?.stop(0.1); const a = this.all; a.gain.setTargetAtTime(0, this.x.currentTime, 0.08); setTimeout(() => a.disconnect(), 700); this.x = null }
}
