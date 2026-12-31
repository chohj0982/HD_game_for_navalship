// 동시에 나는 소리 수를 지키는 줄. 부대가 수백이어도 가까운 큰 소리가 남고, 나머지는 '멀리서 싸우는 소리'로 합쳐진다
export const LIMIT = { phone: 14, tablet: 18, pc: 26 }
const FAM = { small: 0.26, ac: 0.22, gat: 0.18, cannon: 0.3, how: 0.26, big: 0.3, msl: 0.26, rkt: 0.22, exp: 0.34, hit: 0.2, dirt: 0.2, flare: 0.12 }
export class Queue {
  constructor(max) { this.max = max; this.wait = []; this.live = []; this.heat = 0; this.dropped = 0 }
  /** e: { at, end, v(들리는 크기), p, fam, pan } */
  push(e) {
    this.heat = Math.min(12, this.heat + e.v * 0.35 + 0.02)
    if (e.v < 0.012) { this.dropped += 1; return false }
    // 거의 동시에 비슷한 쪽에서 나는 같은 소리는 하나로 키운다
    for (let i = this.wait.length - 1; i >= 0; i -= 1) { const w = this.wait[i]; if (w.fam === e.fam && Math.abs(w.at - e.at) < 0.045 && Math.abs(w.pan - e.pan) < 0.45) { w.v = Math.min(Math.max(w.v, e.v) * 1.5, Math.hypot(w.v, e.v)); return false } }
    if (this.wait.length >= this.max * 5) { let k = 0; for (let i = 1; i < this.wait.length; i += 1) if (this.rank(this.wait[i]) < this.rank(this.wait[k])) k = i; if (this.rank(this.wait[k]) >= this.rank(e)) { this.dropped += 1; return false } this.wait.splice(k, 1); this.dropped += 1 }
    this.wait.push(e); return true
  }
  rank(e) { return e.v * (0.6 + e.p * 0.25) }
  /** 지금 낼 소리들과 끊을 소리들 */
  pump(now, ahead = 0.06) {
    this.live = this.live.filter((e) => e.end > now)
    const go = [], stop = []
    const due = this.wait.filter((e) => e.at <= now + ahead); if (!due.length) return { go, stop }
    this.wait = this.wait.filter((e) => e.at > now + ahead); due.sort((a, b) => this.rank(b) - this.rank(a))
    const calm = 1 / (1 + Math.max(0, this.heat - 2.5) * 0.11) // 싸움이 커질수록 작은 소리를 눌러 큰 소리가 또렷하게 남는다
    for (const e of due) {
      if (e.at < now - 0.5) { this.dropped += 1; continue } // 화면이 멈췄다 돌아온 뒤 밀린 소리는 버린다
      const cap = Math.max(2, Math.round(this.max * (FAM[e.fam] ?? 0.25))), same = this.live.filter((q) => q.fam === e.fam)
      const pool = same.length >= cap ? same : this.live.length >= this.max ? this.live : null
      if (pool) { // 오래되어 작아진 소리부터 자리를 내준다
        let w = null, wr = Infinity
        for (const q of pool) { const r = this.rank(q) * Math.max(0.05, (q.end - now) / Math.max(0.1, q.end - q.at)) ** 1.5; if (r < wr) { wr = r; w = q } }
        if (wr >= this.rank(e)) { this.dropped += 1; continue }
        this.live.splice(this.live.indexOf(w), 1); stop.push(w)
      }
      e.v *= e.p >= 5 ? Math.sqrt(calm) : calm; this.live.push(e); go.push(e)
    }
    return { go, stop }
  }
  cool(dt) { this.heat *= Math.exp(-dt / 2.6) }
  clear() { const l = this.live; this.wait = []; this.live = []; this.heat = 0; return l }
}
/** 엔진 소리 자리 고르기: 크게 들리는 순서로 max개, 같은 종류는 per개까지. 못 들어간 부대의 힘은 같은 종류의 가장 큰 소리에 보탠다 */
export function choose(list, max, per, held) {
  const a = [...list].sort((x, y) => y.v * (held?.has(y.key) ? 1.25 : 1) - x.v * (held?.has(x.key) ? 1.25 : 1)), n = {}, out = [], rest = {}
  for (const e of a) { if (out.length < max && (n[e.id] ?? 0) < per && e.v > 0.008) { n[e.id] = (n[e.id] ?? 0) + 1; out.push({ ...e }) } else rest[e.id] = (rest[e.id] ?? 0) + e.v * e.v }
  const done = new Set()
  for (const e of out) if (!done.has(e.id)) { done.add(e.id); if (rest[e.id]) e.v = Math.min(e.v * 1.7 + 0.02, Math.hypot(e.v, Math.sqrt(rest[e.id]))) }
  return out
}
