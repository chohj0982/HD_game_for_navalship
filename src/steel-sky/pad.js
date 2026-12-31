// 게임패드: 전장에서는 동작으로, 메뉴에서는 화살표 이동과 누르기로 바꿔 준다
import { cfg, padAction, padCapture, settingsOpen, closeSettings } from './settings.js'

const was = [], rep = { t: 0, d: null }
let on = false
export const padOn = () => on
addEventListener('gamepaddisconnected', () => { on = false; document.body.classList.remove('pad') })

const dead = (v) => { const d = cfg.dead / 100, a = Math.abs(v); return a < d ? 0 : Math.sign(v) * ((a - d) / (1 - d)) ** 1.6 }
export function rumble(k = 0.5, ms = 160) {
  if (!on || !cfg.rumble) return
  for (const p of navigator.getGamepads?.() ?? []) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * 0.6) })?.catch?.(() => {})
}

const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.disabled }
/** 지금 초점에서 그 방향으로 가장 가까운 단추 */
function move(root, dx, dy) {
  const l = [...root.querySelectorAll('button,select,input,a[href]')].filter(seen), a = document.activeElement
  if (!l.length) return
  if (!root.contains(a) || !l.includes(a)) return l[0].focus()
  if (a.type === 'range' && dx) { a.value = Number(a.value) + dx * Number(a.step || 1); a.dispatchEvent(new Event('input', { bubbles: true })); return }
  const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
  let b = null, s = 1e9
  for (const e of l) {
    if (e === a) continue
    const q = e.getBoundingClientRect(), ex = dx ? q.left + q.width / 2 - x : Math.max(q.left - x, x - q.right, 0), ey = dy ? q.top + q.height / 2 - y : Math.max(q.top - y, y - q.bottom, 0)
    const f = dx * ex + dy * ey; if (f < 4) continue
    const o = f + Math.abs(dx ? ey : ex) * 2.6; if (o < s) { s = o; b = e }
  }
  if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }
}
function press(root) {
  const a = document.activeElement
  if (!root.contains(a)) return move(root, 0, 1)
  if (a.tagName === 'SELECT') { a.selectedIndex = (a.selectedIndex + 1) % a.options.length; a.dispatchEvent(new Event('change', { bubbles: true })) } else a.click()
}

/** 매 화면마다 부른다. battle: { axis(lx,ly,rx,ry,dt), act(id,down), held(Set) } */
export function pollPad(dt, { root, battle, back }) {
  const p = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected && q.buttons.length >= 10)
  if (!p) return
  const now = p.buttons.map((b) => b.pressed || b.value > 0.4), hit = now.map((v, i) => v && !was[i])
  const ax = p.axes.map(dead), any = hit.some(Boolean) || ax.some((v) => Math.abs(v) > 0.3)
  if (any && !on) { on = true; document.body.classList.add('pad') }
  const up = was.map((v, i) => v && !now[i]); now.forEach((v, i) => { was[i] = v })
  if (!on) return
  const i = hit.indexOf(true)
  if (i >= 0 && padCapture(i)) return
  if (battle && !settingsOpen()) {
    battle.axis(ax[0] ?? 0, ax[1] ?? 0, ax[2] ?? 0, ax[3] ?? 0, dt)
    hit.forEach((v, k) => { if (v) { const a = padAction(k); if (a) battle.act(a, true) } }); up.forEach((v, k) => { if (v) { const a = padAction(k); if (a) battle.act(a, false) } })
    return
  }
  const r = root()
  const dx = (now[15] || ax[0] > 0.5 ? 1 : 0) - (now[14] || ax[0] < -0.5 ? 1 : 0), dy = (now[13] || ax[1] > 0.5 ? 1 : 0) - (now[12] || ax[1] < -0.5 ? 1 : 0)
  if (!dx && !dy) rep.d = null
  else if (rep.d !== `${dx}${dy}`) { rep.d = `${dx}${dy}`; rep.t = 0.4; move(r, dx, dx ? 0 : dy) } else if ((rep.t -= dt) < 0) { rep.t = 0.11; move(r, dx, dx ? 0 : dy) }
  if (hit[0]) press(r)
  if (hit[1]) { if (settingsOpen()) closeSettings(); else back?.() }
  if (Math.abs(ax[3] ?? 0) > 0.2) (r.querySelector('.body') ?? r).scrollBy(0, ax[3] * dt * 900)
}
