// 어떤 무기가 어떤 소리를 내는지 고른다. 화면이나 WebAudio 없이도 시험할 수 있는 순수 함수만 둔다
/** id: 소리, g: 크기, r: 이 거리(m)까지 거의 줄지 않음, p: 겹칠 때 남길 차례(클수록 먼저), fam: 묶음, rate: 빠르기, sub: 뒤이어 나는 소리 */
const s = (id, g, r, p, fam, rate = 1, more) => ({ id, g, r, p, fam, rate, ...more })

const cal = (name) => { const m = /(\d+(?:\.\d+)?)\s*mm/.exec(name); return m ? Number(m[1]) : 0 }
const ROTARY = /팰렁스|골키퍼|CIWS|AK-630|팔라시|카시탄|H\/PJ-11|M61|JM61|회전|근접방어체계/
/** 총과 기관포 종류 */
export function gunKind(q) {
  const n = q.name, c = cal(n)
  if (/7연장/.test(n)) return 'gau'
  if (ROTARY.test(n) || q.gap <= 0.045) return 'gat'
  if (c >= 20) return 'ac'
  if (c >= 12) return 'hmg'
  if (/소총|카빈|보총/.test(n)) return 'rifle'
  return 'lmg'
}
const GUN = { rifle: s('rifle', 0.34, 55, 1, 'small'), lmg: s('lmg', 0.4, 65, 1.1, 'small'), hmg: s('hmg', 0.5, 85, 1.4, 'small'), ac: s('ac', 0.62, 120, 2, 'ac'), gat: s('gat', 0.62, 130, 2.6, 'gat'), gau: s('gau', 0.85, 170, 3, 'gat') }

/** 발사음. n: 이번 연사에서 남은 발수 */
export function fireSound(q, { n = 0, cls = '', cold = false } = {}) {
  const k = q.kind, c = cal(q.name)
  if (k === 'gun') {
    const kind = gunKind(q), left = (q.salvo ?? 1) - 1 - n
    // 소리 하나에 세 발(회전포는 한 연사)이 들어 있다
    if (kind === 'gat' || kind === 'gau' ? left % 10 : left % 3) return null
    // 녹음한 발사 간격(0.09~0.16초)을 그 무기의 연사 속도에 맞춘다
    const base = { rifle: 0.1, lmg: 0.085, hmg: 0.09, ac: 0.16 }[kind], rate = base ? Math.min(1.35, Math.max(0.72, base / (q.gap || base))) : 1
    return { ...GUN[kind], rate }
  }
  if (k === 'shell') return c >= 200 ? s('big', 1.15, 520, 7, 'big', 1) : cls === 'dd' || cls === 'lhd' ? s('naval', 0.85, 260, 4, 'cannon', c < 90 ? 1.22 : 1) : s('tank', c < 110 ? 0.75 : 0.95, 240, 4.2, 'cannon', c < 110 ? 1.15 : 1, { alt: 'tank2' })
  if (k === 'arc') return s('how', 0.95, 330, 4.5, 'how', c >= 165 ? 0.9 : 1)
  if (k === 'bomb') return null
  if (k === 'torp') return s('torp', 0.5, 90, 2.4, 'msl')
  if (cold) return s('cold', 0.62, 120, 3, 'msl')
  if (k === 'tbm') return s('tbm', 1.05, 480, 6.5, 'big')
  if (k === 'cruise' || k === 'asm') return s('vls', 0.8, 260, 4.6, 'msl', cls === 'dd' ? 1 : 1.12)
  if (k === 'sam') return s('vls', 0.78, 260, 4.4, 'msl', cls === 'dd' ? 1.18 : 1.1)
  if (k === 'rocket') return s('rkt', 0.78, 260, 3.6, 'rkt', c >= 290 ? 0.8 : 1)
  return s('msl', 0.6, 150, 3, 'msl', k === 'atgm' ? 1.12 : 1)
}

/** 착탄음. e: { kind, q, hit, water, sea, air, tc } */
export function landSound(e) {
  const k = e.kind
  if (k === 'gun') return null
  if (k === 'torp') return s('under', 1, 380, 5, 'big')
  if (e.air) return s('air', 0.75, 260, 3.4, 'exp')
  if (e.water && !e.sea) return s('splash', k === 'shell' ? 0.45 : 0.62, 130, 1.8, 'dirt', k === 'bomb' || k === 'tbm' ? 0.75 : 1)
  if (k === 'shell') {
    if (cal(e.q?.name ?? '') >= 200) return s('exl', 1, 420, 6, 'big')
    if (e.hit && ['tank', 'ifv', 'spg'].includes(e.tc)) return s('clang', 0.72, 150, 3.4, 'hit')
    return e.hit ? s('exs', 0.75, 200, 3, 'exp') : s('dirt', 0.6, 130, 2, 'dirt', 1, { sub: s('exs', 0.45, 160, 1.6, 'exp') })
  }
  if (k === 'tbm' || k === 'cruise' || (k === 'bomb' && e.q?.dmg >= 150)) return s('exl', k === 'tbm' ? 1.2 : 1.05, 480, 6.6, 'big', k === 'tbm' ? 0.88 : 1.05)
  if (k === 'atgm' || k === 'agm' || k === 'aam') return s('exs', 0.85, 230, 3.4, 'exp', 0.92)
  return s('exm', 0.95, 320, 4.2, 'exp', k === 'arc' ? 1.05 : 0.95, { alt: 'exm2' })
}

/** 이름으로만 부르는 소리(잔해 유폭, 격침 등) */
const NAMED = {
  shell: s('tank', 0.95, 240, 4, 'cannon', 1, { alt: 'tank2' }), gun: GUN.hmg, arc: s('how', 0.95, 330, 4.4, 'how'), missile: s('msl', 0.7, 200, 3.2, 'msl'), rocket: s('rkt', 0.78, 260, 3.4, 'rkt'),
  hit: s('exs', 0.55, 170, 2.2, 'exp', 1.15), dirt: s('dirt', 0.6, 130, 1.8, 'dirt'), boom: s('exm', 0.95, 320, 4.4, 'exp', 1, { alt: 'exm2' }), kill: s('exl', 0.95, 360, 5.4, 'big', 1.2), flare: s('flare', 0.45, 120, 1.7, 'flare'), sonic: s('boom2', 1, 500, 7, 'big'),
}
export function pick(name, info) {
  if (info?.fire) return fireSound(info.fire, info)
  if (info?.land) return landSound(info.land)
  if (info?.troop) return null // 보병은 쓰러지는 소리를 내지 않는다
  return NAMED[name] ?? null
}

// ---- 거리 ----
export const C = 340 // 소리 빠르기(m/s). 전장의 1은 약 1 m
/** 거리에 따른 크기. r까지는 거의 그대로, 그 뒤로 거리에 반비례 */
export const loud = (d, r) => (d <= r * 0.25 ? 1 : 1 / (1 + ((d - r * 0.25) / r) ** 1.25))
/** 공기가 높은 소리부터 먹는다: 가까우면 11 kHz, 1 km면 약 1.7 kHz */
export const airCut = (d) => Math.max(260, 11500 / (1 + (d / 210) ** 1.15))
export const delayOf = (d, max = 4) => Math.min(max, d / C)

/** 엔진 소리 종류와 빠르기. 헬기는 날개가 지나가는 박자(초당 회전수×날개 수)를 13 Hz 녹음에 맞춘다 */
const ROTOR = { ah64: 19.3, uh60: 17.2, kuh: 17.9, ch47: 11.3, ka52: 15.5, md500: 22 }
export const WHEEL = new Set(['himars', 'chunmoo', 'vbci', 'btr80a', 'caesar', 'pantsir', 'msam', 'patriot', 's400', 'hq9', 'sampt', 'thaad', 'arrow3', 'smerch', 'phl03', 'kn09', 'kn25', 'pongae5', 'hyunmoo', 'iskander', 'df21', 'lora', 'kn23', 'irondome', 'avenger', 'mfr', 'tpq53', 'nebo', 'gm200', 'krasukha', 'hemtt', 'k711', 'ural', 'k808', 'stryker', 'boxer', 'type16', 'ztl11', 'evo105', 'kooryong', 'bastion', 'nmesis'])
export function engineOf(type, cls) {
  if (cls === 'heli' || cls === 'thel') return { id: 'heli_l', g: 0.62, r: 150, rate: Math.min(1.7, (ROTOR[type] ?? 17) / 13), idle: 1, top: 1.03 }
  if (cls === 'fighter' || cls === 'strike') return type === 'tu95' ? { id: 'prop_l', g: 0.8, r: 240, rate: 0.8, idle: 1, top: 1 } : ['b2', 'a10', 'b52', 'h6k'].includes(type) ? { id: 'jet_l', g: 0.6, r: 170, rate: type === 'b2' ? 0.8 : 1.05, idle: 1, top: 1 } : { id: 'after_l', g: 0.72, r: 230, rate: 1, idle: 1, top: 1 }
  if (type === 'sr71') return { id: 'after_l', g: 0.72, r: 260, rate: 0.9, idle: 1, top: 1 }
  if (['p3c', 'e2d', 'kj500', 'c130j', 'a400m'].includes(type)) return { id: 'prop_l', g: 0.6, r: 170, rate: type === 'e2d' ? 1.05 : 0.95, idle: 1, top: 1 }
  if (cls === 'recon' || cls === 'support' || ['rq4', 'saet4', 'rq170', 'wz7'].includes(type)) return { id: 'jet_l', g: cls === 'recon' ? 0.55 : 0.38, r: 170, rate: 0.85, idle: 1, top: 1 }
  if (cls === 'uav') return { id: 'buzz_l', g: 0.3, r: 70, rate: 1, idle: 1, top: 1 }
  if (cls === 'craft') return { id: 'prop_l', g: 0.6, r: 130, rate: 0.92, idle: 0.7, top: 1.1 }
  if (cls === 'dd' || cls === 'lhd' || cls === 'cv' || cls === 'sub') return { id: 'ship_l', g: cls === 'sub' ? 0.16 : 0.42, r: 120, rate: cls === 'lhd' || cls === 'cv' ? 0.85 : 1, idle: 0.75, top: 1.1 }
  if (cls === 'inf') return null
  return WHEEL.has(type) ? { id: 'wheel_l', g: 0.36, r: 60, rate: 0.9, idle: 0.62, top: 1.3 } : { id: 'tank_l', g: 0.46, r: 75, rate: cls === 'tank' ? 0.92 : 1.05, idle: 0.55, top: 1.25 }
}
