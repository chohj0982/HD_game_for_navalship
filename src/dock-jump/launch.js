import { oval, polygon, round, stroke } from './canvas-shapes.js'
import { makeShipSprite, paintShipSprite } from './fleet-art.js'

const contactTime = 1.68
const ceremonyTime = 3.4
const width = 640
const height = 278
const waterline = 188
const flags = ['#ffc879', '#9ce7ac', '#85dbf4', '#eaf4e6']
const ease = (t) => {
  const progress = Math.max(0, Math.min(1, t))
  return progress * progress * (3 - 2 * progress)
}

function paintLaunch(ctx, sprite, tint, time, reduce) {
  const lower = ease((time - .38) / (contactTime - .38))
  const afloat = ease((time - contactTime) / (ceremonyTime - contactTime))
  const x = 293 + 63 * afloat
  const keel = 143 + 59 * lower + (reduce ? 0 : Math.sin(time * 6) * 1.8 * afloat)
  const sky = ctx.createLinearGradient(0, 0, 0, waterline)
  sky.addColorStop(0, '#18576c')
  sky.addColorStop(.65, '#559eaa')
  sky.addColorStop(1, '#b6d7bb')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, waterline)
  oval(ctx, 504, 56, 32, 32, '#f8e9b98c')
  oval(ctx, 504, 56, 26, 26, '#fff2c4')
  polygon(ctx, [[0, 147], [61, 128], [119, 142], [184, 116], [253, 142], [358, 115], [411, 148], [514, 125], [561, 138], [640, 116], [640, 200], [0, 200]], '#558b94')
  polygon(ctx, [[0, 161], [88, 158], [161, 170], [336, 159], [440, 170], [532, 154], [640, 161], [640, 200], [0, 200]], '#396d80')
  for (let i = 0; i < 13; i += 1) {
    const shedX = i * 51 - 18
    const roof = 165 - (i % 4) * 4
    polygon(ctx, [[shedX, waterline], [shedX, roof + 5], [shedX + 42, roof], [shedX + 48, roof + 7], [shedX + 48, waterline]], '#305a6c')
    stroke(ctx, [[shedX + 7, roof + 10], [shedX + 37, roof + 9]], '#9bd4c98a', 2)
  }
  const sea = ctx.createLinearGradient(0, waterline, 0, height)
  sea.addColorStop(0, '#3c899e')
  sea.addColorStop(.48, '#266779')
  sea.addColorStop(1, '#173f58')
  ctx.fillStyle = sea
  ctx.fillRect(0, waterline, width, height - waterline)
  for (let i = 0; i < 25; i += 1) {
    const y = waterline + 3 + (i * 29 % 88)
    const streak = (i * 71 + (reduce ? 0 : time * (15 + i % 4))) % 662 - 29
    stroke(ctx, [[streak, y], [streak + 11 + i % 5 * 7, y]], i % 3 ? '#94dedb56' : '#203d547a', i % 4 ? 1.5 : 2.8)
  }

  round(ctx, 0, 187, 101, 17, 3, '#27475a')
  round(ctx, 0, 184, 108, 8, 3, '#88b1ab')
  stroke(ctx, [[12, 183], [36, 56], [51, 53], [32, 183]], '#9a5f31', 9)
  stroke(ctx, [[18, 183], [41, 48], [431, 48]], '#e09550', 10)
  stroke(ctx, [[39, 52], [430, 52], [430, 40], [45, 40]], '#ffc279', 3)
  for (let span = 50; span < 411; span += 28) stroke(ctx, [[span, 50], [span + 15, 40], [span + 26, 50]], '#ba6e3d', 1.8)
  round(ctx, 38, 57, 28, 15, 3, '#d28d52')
  round(ctx, 43, 60, 19, 7, 1.5, '#294f62')
  round(ctx, 199, 47, 183, 10, 3, '#335365')
  if (time < contactTime + .26) {
    const hook = keel - 31 - 30 * ease((time - contactTime) / .26)
    for (const cable of [210, 367]) {
      stroke(ctx, [[cable, 57], [cable, hook]], '#193b4e', 2.4)
      round(ctx, cable - 6, hook - 1, 12, 6, 2, '#f4b563')
    }
  }
  for (const post of [20, 73]) {
    round(ctx, post, 177, 11, 8, 2, '#345367')
    oval(ctx, post + 4, 192, 3, 5, '#d9a56b')
  }

  if (lower > .75) oval(ctx, x, waterline + 12, 180 * lower, 15, '#8cd9cd52')
  paintShipSprite(ctx, sprite, x, keel, 385, .035 * (1 - lower) - .018 * Math.sin(afloat * Math.PI))
  if (time >= contactTime) {
    const since = time - contactTime
    const spray = reduce ? .32 : since
    stroke(ctx, [[x - 166 - afloat * 38, waterline + 2], [x - 112, waterline - 2], [x - 22, waterline + 5], [x + 90, waterline + 4], [x + 168, waterline - 2]], '#defff0c9', 2.8)
    for (let i = 0; i < 12; i += 1) {
      const distance = 48 + i * 11 + spray * 28
      const arc = Math.max(0, Math.sin(spray * 4 + i * .13)) * (13 + i % 4 * 8)
      ctx.globalAlpha = Math.max(0, 1 - spray / .85)
      oval(ctx, x + (i % 2 ? distance : -distance), waterline - arc, 2 + i % 3, 1.7, '#e6ffff')
    }
    ctx.globalAlpha = 1
    const celebration = reduce ? .86 : since
    for (let i = 0; i < 35; i += 1) {
      const side = i % 2 ? -1 : 1
      const rise = (62 + i % 9 * 15) * celebration - 48 * celebration ** 2
      const confettiX = width / 2 + side * (130 + i % 13 * 11 - celebration * (28 + i % 6 * 7))
      const y = 155 - rise - i % 8 * 8
      ctx.save()
      ctx.translate(confettiX, y)
      ctx.rotate(i * .63 + celebration * 2)
      ctx.fillStyle = i % 5 ? flags[i % flags.length] : tint
      ctx.fillRect(-2, -3, 4, 6 + i % 3)
      ctx.restore()
    }
  }
  const pennants = [[0, 240], [42, 250], [84, 257], [126, 260], [168, 261], [208, 260]]
  stroke(ctx, pennants, '#bdddcf88', 1.5)
  pennants.slice(0, -1).forEach(([px, py], index) => {
    polygon(ctx, [[px + 5, py + 1], [px + 25, py + 6], [px + 12, py + 20]], flags[index % flags.length])
  })
}

export function showLaunch(panel, ship, onEquip, onSplash) {
  const dialog = document.createElement('dialog')
  dialog.className = 'launch-dialog'
  dialog.setAttribute('aria-labelledby', 'launch-name')
  dialog.style.setProperty('--launch-tint', ship.tint)
  dialog.innerHTML = `
    <header class="launch-heading"><div><p>진수식</p><h2 id="launch-name">${ship.name}</h2></div>
      <span class="launch-status" role="status">건조 완료</span>
    </header>
    <canvas class="launch-scene" width="1280" height="556" aria-label="크레인이 완성한 함정을 물에 내리는 진수식"></canvas>
    <div class="launch-reward"><strong>${ship.ultimate.name}</strong><span>${ship.ultimate.description}</span></div>
    <form class="launch-actions" method="dialog">
      <button class="utility" value="keep" autofocus>컬렉션으로</button>
      <button class="primary" value="equip">함정 장착 <span aria-hidden="true">✓</span></button>
    </form>`
  panel.append(dialog)
  dialog.showModal()

  const context = dialog.querySelector('canvas').getContext('2d')
  context.scale(2, 2)
  const sprite = makeShipSprite(ship)
  const status = dialog.querySelector('.launch-status')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const start = performance.now()
  let frame
  let launched = false
  function draw(now) {
    if (!dialog.open || !dialog.isConnected) return
    const time = reduce ? ceremonyTime : Math.max(0, Math.min((now - start) / 1000, ceremonyTime))
    if (!launched && time >= contactTime) {
      launched = true
      status.textContent = '진수 완료'
      dialog.dataset.launched = 'true'
      if (!reduce) onSplash()
    }
    paintLaunch(context, sprite, ship.tint, time, reduce)
    if (time < ceremonyTime) frame = requestAnimationFrame(draw)
  }
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame)
    dialog.remove()
    if (dialog.returnValue === 'equip') onEquip()
    else panel.querySelector('#plan-name')?.focus({ preventScroll: true })
  }, { once: true })
  draw(start)
}
