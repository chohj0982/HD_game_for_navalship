// 게임 전체가 함께 쓰는 설정: 그래픽, 소리, 조작 감도, 키와 게임패드 단추. 다른 모드는 addTab()으로 자기 항목을 더한다
const KEY = 'steel-sky-settings'
import { gpu } from './device.js'

export const LEVELS = ['가볍게', '보통', '높음', '최고']
const pct = (id, name, def, min, max, step = 5, note) => ({ id, name, type: 'range', def, min, max, step, unit: '%', note })
const flag = (id, name, def, note) => ({ id, name, type: 'toggle', def, note })
const GFX = [
  { id: 'gq', name: '그래픽 품질', type: 'select', def: 'auto', options: [['auto', '자동'], ...LEVELS.map((n, i) => [String(i), n])], note: () => `자동은 기기에 맞춰 골라요. 지금은 '${LEVELS[S.q]}'이에요. 최고는 외장 그래픽카드가 있는 컴퓨터에 알맞아요.` },
  pct('res', '해상도', 100, 50, 200, 10), flag('auto', '느려지면 화질 자동으로 낮추기', true),
  pct('bright', '밝기', 100, 70, 140), pct('shake', '화면 흔들림', 100, 0, 100, 10), flag('fps', '초당 화면 수 보이기', false),
  { id: 'side', name: '편 구분 색', type: 'select', def: 'red', options: [['red', '파랑과 빨강'], ['yellow', '파랑과 노랑 (색약용)']] },
  pct('ui', '글자와 단추 크기', 100, 80, 140, 10),
]
const SND = [pct('master', '전체 음량', 80, 0, 100), pct('fight', '전투 소리', 100, 0, 100), pct('amb', '엔진과 배경 소리', 100, 0, 100), pct('menu', '알림과 단추 소리', 100, 0, 100), flag('lag', '먼 소리 늦게 들리기', true, '실제처럼 340 m마다 1초씩 늦게 들려요.')]
const CTL = [
  pct('pan', '화면 이동 속도', 100, 30, 250, 10), pct('rot', '화면 회전 감도', 100, 30, 250, 10), pct('zoom', '확대 속도', 100, 30, 250, 10),
  flag('invert', '위아래 시점 뒤집기', false), flag('edge', '마우스를 화면 끝에 대면 이동', false),
  pct('dead', '게임패드 스틱 무시 범위', 15, 5, 40), flag('rumble', '게임패드 진동', true),
]
/** 전장 지휘 동작. key: 키보드, pad: 표준 게임패드 단추 번호 */
export const ACTIONS = [
  ['up', '앞으로 이동', 'KeyW'], ['down', '뒤로 이동', 'KeyS'], ['left', '왼쪽 이동', 'KeyA'], ['right', '오른쪽 이동', 'KeyD'],
  ['rotL', '왼쪽으로 돌기', 'KeyQ'], ['rotR', '오른쪽으로 돌기', 'KeyE'], ['zoomIn', '가까이', 'Equal', 7], ['zoomOut', '멀리', 'Minus', 6],
  ['pick', '고르기 / 무기 배치', null, 0], ['order', '이동·공격 명령', null, 2],
  ['ground', '지상 전체 고르기', 'KeyG', 14], ['fleet', '함대 전체 고르기', 'KeyB', 15], ['same', '같은 무기 모두 고르기', 'KeyT', 10],
  ['stop', '정지', 'KeyH', 11], ['home', '항공기 귀환', 'KeyR'], ['follow', '따라가기', 'KeyF', 3], ['chase', '추격 시점', 'KeyC'], ['drive', '부대 직접 조종', 'Enter'], ['works', '기지 시설 열기', 'KeyV'],
  ['tab', '육군·해군·공군 카드 바꾸기', 'Tab', 12], ['prev', '이전 무기 카드', 'Comma', 4], ['next', '다음 무기 카드', 'Period', 5],
  ['speed', '배속 바꾸기', 'KeyX', 13], ['pause', '멈추고 명령하기', 'Space', 8], ['back', '취소·뒤로', null, 1], ['menu', '메뉴', null, 9],
].map(([id, name, key = null, pad = null]) => ({ id, name, key, pad }))
export const PAD_NAMES = ['A (✕)', 'B (○)', 'X (□)', 'Y (△)', 'LB (L1)', 'RB (R1)', 'LT (L2)', 'RT (R2)', '보기 (공유)', '메뉴 (옵션)', '왼쪽 스틱 누르기', '오른쪽 스틱 누르기', '십자 위', '십자 아래', '십자 왼쪽', '십자 오른쪽', '홈']
const KEYNAME = { Space: '스페이스바', Tab: 'Tab', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Equal: '=', Minus: '-', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Enter: 'Enter', Backspace: '지우기', ShiftLeft: '왼쪽 Shift', ShiftRight: '오른쪽 Shift', ControlLeft: '왼쪽 Ctrl', ControlRight: '오른쪽 Ctrl', AltLeft: '왼쪽 Alt', AltRight: '오른쪽 Alt', PageUp: 'PgUp', PageDown: 'PgDn', CapsLock: 'Caps' }
export const keyName = (c) => (!c ? '없음' : KEYNAME[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, '숫자판 '))

const DEF = Object.fromEntries([...GFX, ...SND, ...CTL].map((o) => [o.id, o.def]))
const S = { ...DEF, keys: {}, pads: {} }
// 실제로 쓰는 단계. 자동이면 기기에 맞춘 값(느리면 app.js가 한 단계씩 낮춘다)
Object.defineProperty(S, 'q', { get: () => (S.gq === 'auto' ? gpu.auto : Number(S.gq)) })
try {
  const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  if (s) for (const k of Object.keys(S)) if (typeof s[k] === typeof S[k]) S[k] = s[k]
  if (!s && localStorage.getItem('steel-sky-sound') === '0') S.master = 0
} catch { /* 저장소 없음 */ }
const subs = new Set()
const keep = (id) => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* 저장소 없음 */ } for (const f of subs) f(id) }

export const cfg = S
export const set = (id, v) => { S[id] = v; keep(id) }
export const onSetting = (f) => { subs.add(f); return () => subs.delete(f) }
export const keyOf = (a) => (a in S.keys ? S.keys[a] : ACTIONS.find((q) => q.id === a)?.key)
export const padOf = (a) => (a in S.pads ? S.pads[a] : ACTIONS.find((q) => q.id === a)?.pad)
export const actionOf = (code) => ACTIONS.find((a) => keyOf(a.id) === code)?.id
export const padAction = (i) => ACTIONS.find((a) => padOf(a.id) === i)?.id
/** 이미 쓰는 키면 서로 맞바꾼다 */
export function bind(kind, id, v) {
  const at = kind === 'pads' ? padOf : keyOf, old = at(id), other = ACTIONS.find((a) => a.id !== id && at(a.id) === v)
  if (other) S[kind][other.id] = old ?? null
  S[kind][id] = v; keep('keys')
  return other?.name
}

// ---- 화면 ----
const own = { get: (id) => S[id], set, key: keyOf, bind: (a, c) => bind('keys', a, c) }
const TABS = [
  { id: 'gfx', name: '그래픽', items: GFX, store: own }, { id: 'snd', name: '소리', items: SND, store: own }, { id: 'ctl', name: '감도', items: CTL, store: own },
  { id: 'key', name: '키보드', keys: ACTIONS.filter((a) => !['pick', 'order', 'back', 'menu'].includes(a.id)), store: own, text: '바꿀 칸을 누른 다음 새 키를 누르세요. 숫자 1~0은 무기 카드, 화살표는 이동, Esc는 취소와 메뉴로 정해져 있어요.' },
  { id: 'pad', name: '게임패드', pads: ACTIONS.filter((a) => !['up', 'down', 'left', 'right', 'rotL', 'rotR'].includes(a.id)), store: own, text: '왼쪽 스틱은 이동, 오른쪽 스틱은 회전과 각도예요. 화면 가운데 조준점으로 고르고 명령해요.' },
]
/** 다른 모드(비행 등)가 자기 탭을 더한다. store: {get,set,key?,bind,reset} */
export const addTab = (t) => { const i = TABS.findIndex((q) => q.id === t.id); if (i >= 0) TABS[i] = t; else TABS.push(t) }

const num = (v) => String(Math.round(v * 100) / 100)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
let tab = 'gfx', live = null
export const settingsOpen = () => Boolean(live)
export function closeSettings() { live?.close() }
export function openSettings({ note = '', onClose, start } = {}) {
  live?.close()
  if (start) tab = start
  const el = document.createElement('section'), off = new AbortController(), from = document.activeElement
  el.className = 'setup'; el.role = 'dialog'; el.ariaLabel = '설정'
  let wait = null // 새 키를 기다리는 칸
  const val = (t, o) => t.store.get(o.id) ?? o.def ?? o.default
  const row = (t, o) => {
    const v = val(t, o), id = `s-${t.id}-${o.id}`, n = `<label for="${id}">${esc(o.name)}${o.note ? `<small>${esc(typeof o.note === 'function' ? o.note() : o.note)}</small>` : ''}</label>`
    if (o.type === 'toggle') return `<div class="opt">${n}<button id="${id}" role="switch" aria-checked="${Boolean(v)}" data-t="${o.id}"><i></i>${v ? '켬' : '끔'}</button></div>`
    if (o.type === 'select') { const l = o.options.map((q) => (Array.isArray(q) ? q : typeof q === 'object' ? [q.id ?? q.value, q.name ?? q.label] : [q, q])); return `<div class="opt">${n}<div class="seg" id="${id}" role="group" aria-label="${esc(o.name)}">${l.map(([k, m]) => `<button data-s="${o.id}" data-v="${esc(k)}" aria-pressed="${String(k) === String(v)}">${esc(m)}</button>`).join('')}</div></div>` }
    return `<div class="opt">${n}<div class="rng"><input type="range" id="${id}" data-r="${o.id}" min="${o.min}" max="${o.max}" step="${o.step ?? 1}" value="${v}"><output>${num(v)}${o.unit ?? ''}</output></div></div>`
  }
  const draw = () => {
    const t = TABS.find((q) => q.id === tab) ?? TABS[0]
    let last = ''
    el.innerHTML = `<div><header><h2>설정</h2><button id="set-x" class="main">닫기</button></header>
      <nav role="tablist">${TABS.map((q) => `<button role="tab" data-tab="${q.id}" aria-selected="${q === t}">${esc(q.name)}</button>`).join('')}</nav>
      <div class="body">${t.id === 'gfx' && note ? `<p>${esc(note)}</p>` : ''}${t.text ? `<p>${esc(t.text)}</p>` : ''}
      ${(t.items ?? []).map((o) => { const g = o.group && o.group !== last ? `<h3>${esc(last = o.group)}</h3>` : ''; return g + row(t, o) }).join('')}
      ${t.keys ? `<div class="keys">${t.keys.map((a) => `<div><span>${esc(a.name)}</span><button data-k="${a.id}">${esc(keyName((t.store.key ?? ((i) => t.store.get(i)))(a.id) ?? a.key))}</button></div>`).join('')}</div>` : ''}
      ${t.pads ? `<div class="keys">${t.pads.map((a) => `<div><span>${esc(a.name)}</span><button data-p="${a.id}">${padOf(a.id) == null ? '없음' : PAD_NAMES[padOf(a.id)] ?? `단추 ${padOf(a.id)}`}</button></div>`).join('')}</div>` : ''}
      <button id="set-r">${esc(t.name)} 설정을 처음 값으로</button></div></div>`
  }
  const cur = () => TABS.find((q) => q.id === tab)
  const redraw = (sel) => { const y = el.querySelector('.body')?.scrollTop; draw(); el.querySelector('.body').scrollTop = y ?? 0; if (sel) el.querySelector(sel)?.focus({ preventScroll: true }) }
  const close = () => { if (!live) return; live = null; off.abort(); el.remove(); from?.focus?.({ preventScroll: true }); onClose?.() }
  el.addEventListener('input', (e) => { const o = cur().items?.find((q) => q.id === e.target.dataset.r); if (!o) return; const v = Number(e.target.value); e.target.nextElementSibling.textContent = num(v) + (o.unit ?? ''); cur().store.set(o.id, v) })
  el.addEventListener('click', (e) => {
    if (e.target === el) return close()
    const b = e.target.closest('button'); if (!b) return
    const d = b.dataset, t = cur()
    if (b.id === 'set-x') return close()
    if (d.tab) { tab = d.tab; wait = null; draw(); el.querySelector(`[data-tab="${tab}"]`).focus() } else if (d.t) { t.store.set(d.t, !val(t, t.items.find((o) => o.id === d.t))); redraw(`[data-t="${d.t}"]`) } else if (d.s) { const o = t.items.find((q) => q.id === d.s), vs = o.options.map((q) => (Array.isArray(q) ? q[0] : typeof q === 'object' ? q.id ?? q.value : q)); t.store.set(d.s, vs.find((q) => String(q) === d.v)); redraw(`[data-s="${d.s}"][data-v="${d.v}"]`) } else if (d.k || d.p) { redraw(); wait = { k: d.k, p: d.p }; const n = el.querySelector(d.k ? `[data-k="${d.k}"]` : `[data-p="${d.p}"]`); n.textContent = d.k ? '새 키를 누르세요' : '단추를 누르세요'; n.classList.add('wait'); n.focus() } else if (b.id === 'set-r') {
      if (t.store.reset) t.store.reset(); else { for (const o of t.items ?? []) S[o.id] = o.def; if (t.keys) S.keys = {}; if (t.pads) S.pads = {}; keep('all') }
      redraw('#set-r')
    }
  })
  addEventListener('keydown', (e) => {
    if (wait?.k) {
      e.preventDefault(); e.stopImmediatePropagation()
      const k = wait.k; wait = null
      if (e.code !== 'Escape' && (cur().free || !/^(Digit|Arrow|F\d)/.test(e.code))) cur().store.bind(k, e.code)
      return redraw(`[data-k="${k}"]`)
    }
    if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (wait) { wait = null; return redraw() } close() }
  }, { capture: true, signal: off.signal })
  live = { close, el, /** 게임패드 단추를 기다리는 중이면 받는다 */ pad(i) { if (!wait?.p) return false; const p = wait.p; wait = null; bind('pads', p, i); redraw(`[data-p="${p}"]`); return true } }
  draw(); document.body.append(el); el.querySelector('[role=tab][aria-selected=true]').focus()
  return live
}
export const padCapture = (i) => live?.pad(i) ?? false
