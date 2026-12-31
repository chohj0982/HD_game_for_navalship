// 비행 조종 설정과 키 배치. 공용 설정 화면이 이 목록을 그대로 그려 쓴다.
const KEY = 'steel-sky-flight'
export const FLIGHT_SETTINGS = [
  { id: 'steer', group: '조종 방식', name: '마우스 조종', type: 'select', options: [['off', '끔(키보드로 조종)'], ['point', '마우스 위치로 조종'], ['drag', '끌어서 조종']], def: 'off', note: '비행 중 Y 키로도 바꿀 수 있어요.' },
  { id: 'tilt', group: '조종 방식', name: '휴대폰 기울여 조종', type: 'toggle', def: false },
  { id: 'lefty', group: '조종 방식', name: '스틱을 왼쪽에 두기', type: 'toggle', def: false },
  { id: 'sens', group: '감도', name: '스틱 감도', type: 'range', min: 0.4, max: 1.6, step: 0.05, def: 1 },
  { id: 'soft', group: '감도', name: '가운데 부드러움', type: 'range', min: 0, max: 0.8, step: 0.05, def: 0.35 },
  { id: 'look', group: '감도', name: '둘러보기 속도', type: 'range', min: 0.3, max: 2, step: 0.1, def: 1 },
  { id: 'dead', group: '감도', name: '게임패드 가운데 여유', type: 'range', min: 0, max: 0.3, step: 0.01, def: 0.1 },
  { id: 'invert', group: '감도', name: '위아래 뒤집기', type: 'toggle', def: false, note: '켜면 위쪽 화살표가 기수 올림이 돼요.' },
  { id: 'copilot', group: '도움', name: '부기장이 플랩과 바퀴 맡기', type: 'toggle', def: true, note: '오토파일럿으로 날 때 부기장이 알아서 조작해요.' },
  { id: 'coach', group: '도움', name: '할 일 안내', type: 'toggle', def: true },
  { id: 'gates', group: '도움', name: '하늘길 고리 보이기', type: 'toggle', def: true },
  { id: 'damage', group: '도움', name: '추락하면 끝내기', type: 'toggle', def: true, note: '끄면 부딪혀도 그 자리 위에서 이어 날아요.' },
  { id: 'fov', group: '화면', name: '시야각', type: 'range', min: 40, max: 85, step: 1, def: 58 },
  { id: 'shake', group: '화면', name: '화면 흔들림', type: 'toggle', def: true },
  { id: 'bloom', group: '화면', name: '빛 번짐', type: 'toggle', def: true },
  { id: 'flow', group: '화면', name: '공기 흐름 효과', type: 'toggle', def: true, note: '응결 구름, 와류, 비행운, 아지랑이를 그려요.' },
  { id: 'hud', group: '화면', name: '바깥 시점 계기 표시', type: 'toggle', def: true },
  { id: 'real', group: '화면', name: '실제 항공사 도장', type: 'toggle', def: !globalThis.OPEN_EDITION, note: '끄면 가상 항공사 도장으로 바뀌어요.' },
  { id: 'anyLiv', group: '화면', name: '모든 항공사 도장 고르기', type: 'toggle', def: false, note: '끄면 그 기종을 실제로 운항하는 항공사만 보여요.' },
  { id: 'engineVol', group: '소리', name: '엔진 소리', type: 'range', min: 0, max: 1, step: 0.05, def: 0.6 },
  { id: 'voice', group: '소리', name: '고도 읽어 주기', type: 'toggle', def: true },
]
export const FLIGHT_KEYS = [
  ['down', '기수 내리기', 'ArrowUp'], ['up', '기수 올리기', 'ArrowDown'], ['left', '왼쪽으로 기울이기', 'ArrowLeft'], ['right', '오른쪽으로 기울이기', 'ArrowRight'],
  ['yawL', '방향타 왼쪽', 'KeyA'], ['yawR', '방향타 오른쪽', 'KeyD'], ['thrUp', '추력 올리기', 'KeyW'], ['thrDn', '추력 내리기', 'KeyS'],
  ['gear', '바퀴 올리기·내리기', 'KeyG'], ['flapDn', '플랩 더 내리기', 'KeyF'], ['flapUp', '플랩 올리기', 'KeyR'], ['brake', '바퀴 브레이크', 'Space'], ['spoil', '스피드브레이크', 'KeyB'], ['rev', '역추력', 'KeyT'], ['ab', '에프터버너', 'KeyE'],
  ['ap', '오토파일럿', 'KeyZ'], ['nav', '자동항법', 'KeyN'], ['athr', '자동 추력', 'KeyK'], ['steer', '마우스 조종 바꾸기', 'KeyY'],
  ['view', '시점 바꾸기', 'KeyV'], ['cockpit', '조종석 보기', 'KeyC'], ['map', '지도', 'KeyM'], ['panel', '자동조종 패널', 'KeyP'], ['fast', '시간 빠르게', 'Period'], ['slow', '시간 느리게', 'Comma'], ['pause', '일시정지', 'Escape'],
].map(([id, name, code]) => ({ id, name, code }))

const S = { v: {}, k: {} }
try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s) { Object.assign(S.v, s.v); Object.assign(S.k, s.k) } } catch { /* 저장소 없음 */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* 저장소 없음 */ } }
const subs = new Set()
const DEF = Object.fromEntries(FLIGHT_SETTINGS.map((s) => [s.id, s.def])), KDEF = Object.fromEntries(FLIGHT_KEYS.map((k) => [k.id, k.code]))
export const flightSettings = {
  get: (id) => S.v[id] ?? DEF[id],
  set(id, v) { S.v[id] = v; keep(); subs.forEach((f) => f(id, v)) },
  key: (id) => S.k[id] ?? KDEF[id],
  /** 같은 키를 쓰던 동작과 자리를 맞바꾼다 */
  bind(id, code) { const o = FLIGHT_KEYS.find((k) => k.id !== id && this.key(k.id) === code); if (o) S.k[o.id] = this.key(id); S.k[id] = code; keep(); subs.forEach((f) => f('keys')) },
  reset() { S.v = {}; S.k = {}; keep(); subs.forEach((f) => f('all')) },
  on(f) { subs.add(f); return () => subs.delete(f) },
}
const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: '스페이스', Escape: 'Esc', Period: '.', Comma: ',', Slash: '/', ShiftLeft: '왼쪽 Shift', ShiftRight: '오른쪽 Shift', ControlLeft: '왼쪽 Ctrl', Tab: 'Tab', Enter: 'Enter', Backspace: '지우기' }
export const keyName = (c) => NAMES[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, '숫자판 ')
