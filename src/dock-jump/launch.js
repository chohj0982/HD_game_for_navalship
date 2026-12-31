import { launchTimeline, mountLaunchScene } from './launch-art.js'

const phases = [
  { start: launchTimeline.reveal, id: 'revealed', label: '진수 완료' },
  { start: launchTimeline.water, id: 'afloat', label: '착수', cue: 'splash' },
  { start: launchTimeline.lower, id: 'lowering', label: '선체 하강' },
  { start: 0, id: 'transit', label: '크레인 이송', cue: 'launch' },
]

export function showLaunch(panel, ship, { onEquip, onCue, returnFocus = '#plan-name' }) {
  const dialog = document.createElement('dialog')
  dialog.className = 'launch-dialog'
  dialog.setAttribute('aria-labelledby', 'launch-heading')
  dialog.style.setProperty('--launch-tint', ship.tint)
  dialog.innerHTML = `
    <header class="launch-heading">
      <h2 id="launch-heading">진수식</h2>
      <span class="launch-status" role="status">크레인 이송</span>
    </header>
    <div class="launch-stage">
      <canvas class="launch-scene" aria-hidden="true"></canvas>
      <div class="launch-nameplate" hidden>
        <span>${ship.designation || '수상함'}</span>
        <h3 id="launch-name" tabindex="-1">${ship.name}</h3>
      </div>
    </div>
    <div class="launch-footer">
      <div class="launch-outcome" inert>
        <p class="launch-reward"><strong>${ship.ultimate.name}</strong><span>${ship.ultimate.description}</span></p>
        <form class="launch-actions" method="dialog">
          <button class="utility" type="submit" value="keep">컬렉션으로</button>
          <button class="primary" type="submit" value="equip">함정 장착 <span aria-hidden="true">✓</span></button>
        </form>
      </div>
      <div class="launch-player">
        <div class="launch-progress" aria-hidden="true"></div>
        <button class="utility launch-skip" type="button" autofocus>연출 건너뛰기 <span aria-hidden="true">››</span></button>
      </div>
    </div>`

  const paint = mountLaunchScene(dialog.querySelector('canvas'), ship)
  const status = dialog.querySelector('.launch-status')
  const nameplate = dialog.querySelector('.launch-nameplate')
  const outcome = dialog.querySelector('.launch-outcome')
  const player = dialog.querySelector('.launch-player')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let frame
  let currentPhase

  function render(time, instant = false) {
    const phase = phases.find(({ start }) => time >= start)
    if (phase !== currentPhase) {
      currentPhase = phase
      dialog.dataset.phase = phase.id
      status.textContent = phase.label
      if (phase.id === 'revealed') {
        if (instant) dialog.dataset.instant = 'true'
        nameplate.hidden = false
        outcome.inert = false
        player.hidden = true
        dialog.setAttribute('aria-labelledby', 'launch-name')
        nameplate.querySelector('h3').focus({ preventScroll: true })
        if (!reduced) onCue(ship.submarine ? 'sub-reveal' : 'ship-reveal')
      } else if (phase.cue) onCue(phase.cue)
    }
    dialog.style.setProperty('--launch-progress', `${Math.min(100, time / launchTimeline.reveal * 100)}%`)
    paint(instant ? launchTimeline.reveal + .57 : time)
  }

  player.querySelector('button').addEventListener('click', () => {
    cancelAnimationFrame(frame)
    render(launchTimeline.end, true)
  })
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame)
    dialog.remove()
    if (dialog.returnValue === 'equip') onEquip()
    else panel.querySelector(returnFocus)?.focus({ preventScroll: true })
  }, { once: true })

  panel.append(dialog)
  dialog.showModal()
  const started = performance.now()
  function draw(now) {
    if (!dialog.open || !dialog.isConnected) return
    const time = Math.max(0, Math.min((now - started) / 1000, launchTimeline.end))
    render(time)
    if (time < launchTimeline.end) frame = requestAnimationFrame(draw)
  }
  if (reduced) render(launchTimeline.end, true)
  else draw(started)
}
