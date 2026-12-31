// 작전 시뮬레이터 화면: 출동 준비(함·작전 고르기) → 턴제 지도 → 작전 평가
import { findSub, subPlans, subStats } from './fleet.js'
import { paintSubPlan } from './fleet-art.js'
import { statBars } from './fleet-ui.js'
import { act, canAttack, cols, detectRange, distance, findMission, isDeepWater, isLand, isShoal, missions, newOps, previewDetection, reachable, rows, seabedAt, signature, sonarRange } from './ops.js'
import { paintRelief } from '../seafloor/paint.js'
import { subSprite } from './sub-sprite.js'

function unlockedMission(save, mission) {
  return mission.id === 'patrol' || Boolean(save.ops?.patrol?.success)
}

export function mountOpsPrep(app, save, { onLaunch, writeSave }) {
  let mission = findMission(save.opsMission)
  if (!unlockedMission(save, mission)) mission = missions[0]
  let sub = findSub(save.sub)
  const draw = () => {
    const tail = save.tails[sub.id] ?? sub.cls.tail
    const stats = subStats(sub, save.fleet[sub.id], tail)
    app.innerHTML = `
      <section class="ops-prep" style="--ship-accent:${sub.tint}" aria-labelledby="ops-title">
        <header class="fleet-header">
          <div><p>전략 모드 · 턴제</p><h1 id="ops-title" tabindex="-1">작전 시뮬레이터</h1></div>
          <div class="fleet-navigation">
            <button class="utility" type="button" data-action="design">잠수함 디자인</button>
            <button class="utility" type="button" data-action="hub">메인으로</button>
          </div>
        </header>
        <p class="ops-intro">설계실에서 장착한 모듈이 그대로 능력치가 돼요. 조용히 움직이고, 소나로 듣고, 잠망경으로 관측한 뒤 돌아오세요. 가상 훈련 해역이며 실제 전술과 제원은 쓰지 않았어요.</p>
        <div class="ops-columns">
          <section class="plan-panel">
            <div class="section-head"><h2>출동할 잠수함</h2><span>${save.fleet[sub.id].length} / ${sub.parts.length} 모듈</span></div>
            <div class="fleet-lineup ops-lineup" role="group" aria-label="출동할 잠수함">
              ${subPlans.map((candidate) => `<button class="fleet-tile" type="button" data-pick-sub="${candidate.id}" aria-pressed="${candidate.id === sub.id}" style="--tile-accent:${candidate.tint}">
                <canvas width="280" height="92" aria-hidden="true"></canvas><span class="tile-name">${candidate.short}</span>
                <small>${save.fleet[candidate.id].length} / ${candidate.parts.length} 모듈</small></button>`).join('')}
            </div>
            ${statBars(stats)}
            <ul class="ops-legend">
              <li><b>정숙</b> 높을수록 대항 함정의 탐지 거리가 줄어요(흡음 타일·추진기·十자타).</li>
              <li><b>청음</b> 대항 함정 위치가 보이는 거리예요(선수 소나).</li>
              <li><b>축전지</b> 이동할수록 줄어요. 스노클로 채우지만 시끄러워요.</li>
              <li><b>기동</b> 한 턴에 움직일 수 있는 칸 수(세일 수평타·X타). ${stats.periscope ? '잠망경 마스트가 있어 옆 칸 정찰점도 관측해요.' : '잠망경 마스트를 달면 옆 칸 정찰점도 관측해요.'}</li>
            </ul>
          </section>
          <section class="route-panel">
            <div class="section-head"><h2>작전</h2><span>최고 평가</span></div>
            <div class="route-picker">
              ${missions.map((candidate) => {
                const open = unlockedMission(save, candidate)
                const best = save.ops?.[candidate.id]
                return `<button class="route-card" type="button" data-mission="${candidate.id}" aria-pressed="${candidate.id === mission.id}" ${open ? '' : 'disabled'}>
                  ${candidate.real ? `<canvas class="route-art sea-art" width="160" height="112" data-sea-thumb="${candidate.id}" aria-hidden="true"></canvas>` : '<span class="route-art ops-art" aria-hidden="true"><i></i><i></i><b></b></span>'}
                  <span><strong>${candidate.title}</strong><small>${open ? candidate.brief : '해역 정찰 훈련 성공 후 열려요'}</small></span>
                  <span class="route-time" ${candidate.sea ? `style="--sea:${candidate.sea.color}" data-sea` : ''}>${best ? `${best.grade} · ${best.score}` : candidate.rank}</span></button>`
              }).join('')}
            </div>
            <button class="primary ops-launch" type="button" data-launch>${sub.short} 출동 <span aria-hidden="true">→</span></button>
          </section>
        </div>
      </section>`
    for (const thumb of app.querySelectorAll('[data-sea-thumb]')) paintRelief(thumb, findMission(thumb.dataset.seaThumb).real)
    for (const tile of app.querySelectorAll('[data-pick-sub]')) {
      const candidate = findSub(tile.dataset.pickSub)
      paintSubPlan(tile.querySelector('canvas'), candidate, { installed: save.fleet[candidate.id], tail: save.tails[candidate.id] ?? candidate.cls.tail })
    }
  }
  app.onclick = (event) => {
    const button = event.target.closest('button')
    if (!button || button.disabled) return
    if (button.dataset.pickSub) {
      sub = findSub(button.dataset.pickSub)
      save.sub = sub.id
      writeSave()
      draw()
    } else if (button.dataset.mission) {
      mission = findMission(button.dataset.mission)
      save.opsMission = mission.id
      writeSave()
      draw()
    } else if (button.hasAttribute('data-launch')) {
      onLaunch(sub, mission)
    }
  }
  draw()
  app.querySelector('h1').focus({ preventScroll: true })
}

export function mountOps(app, save, sub, mission, { onFinish, reduce }) {
  const tail = save.tails[sub.id] ?? sub.cls.tail
  const stats = subStats(sub, save.fleet[sub.id], tail)
  const ops = newOps(mission, stats)
  const topSprite = subSprite(sub.cls, { view: 'top', tail, width: 300, height: 300 })
  let selected = null
  let heading = 0
  let frame = 0
  let flash = 0

  // 첫 턴 전에 청음 범위의 함정을 표시
  for (const enemy of ops.enemies) enemy.seen = distance(enemy.pos, ops.pos) <= sonarRange(ops)

  app.innerHTML = `
    <section class="ops" style="--ship-accent:${sub.tint}" aria-labelledby="ops-run-title">
      <header class="ops-top">
        <div><p>${sub.short} · ${tail === 'x' ? 'X타' : '十자타'}</p><h1 id="ops-run-title" tabindex="-1">${mission.title}</h1></div>
        <dl class="ops-hud">
          <div><dt>턴</dt><dd data-turn></dd></div>
          <div><dt>축전지</dt><dd><span class="ops-battery" data-battery></span></dd></div>
          <div><dt>경보</dt><dd class="ops-alerts" data-alerts></dd></div>
          <div><dt>정찰</dt><dd data-observed></dd></div>
        </dl>
      </header>
      <div class="ops-body">
        <div class="ops-map-frame">
          <canvas class="ops-map" aria-label="작전 지도. 칸을 눌러 이동할 곳을 고르고, 한 번 더 누르면 이동해요."></canvas>
          <div class="ops-result" role="dialog" aria-modal="true" aria-labelledby="ops-result-title" hidden></div>
        </div>
        <aside class="ops-side">
          <div class="ops-depth" role="group" aria-label="심도">
            <button class="utility" type="button" data-depth="deep">깊게 · 변온층 아래</button>
            <button class="utility" type="button" data-depth="shallow">잠망경 심도</button>
          </div>
          ${mission.real ? `<p class="ops-seabed" data-seabed style="--sea:${mission.sea.color}"></p>` : ''}
          <p class="ops-preview" role="status" aria-live="polite"></p>
          <div class="ops-actions">
            <button class="primary" type="button" data-confirm disabled>이동 확정 <span aria-hidden="true">→</span></button>
            <button class="utility" type="button" data-op="listen">정지 청음 <small>소음 최소 · 청음 +1</small></button>
            <button class="utility" type="button" data-op="snorkel">스노클 충전 <small>축전지 +35 · 매우 시끄러움</small></button>
            <button class="utility" type="button" data-op="attack">모의 공격 <small>훈련 표적 2칸 안</small></button>
          </div>
          <ol class="ops-log" aria-label="작전 기록"></ol>
          <button class="utility ops-quit" type="button" data-action="ops">작전 중단</button>
        </aside>
      </div>
    </section>`

  const canvas = app.querySelector('.ops-map')
  const ctx = canvas.getContext('2d')
  const preview = app.querySelector('.ops-preview')
  const confirm = app.querySelector('[data-confirm]')
  let size = { width: 1, height: 1, ratio: 1 }
  const resize = () => {
    const bounds = canvas.getBoundingClientRect()
    const ratio = Math.min(2, devicePixelRatio || 1)
    size = { width: Math.max(1, bounds.width), height: Math.max(1, bounds.height), ratio }
    canvas.width = Math.round(size.width * ratio)
    canvas.height = Math.round(size.height * ratio)
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  function currentAction() {
    if (!selected) return { type: 'hold' }
    const steps = reachable(ops).get(`${selected.c},${selected.r}`)
    return { type: 'move', to: selected, steps }
  }

  function updatePanel() {
    app.querySelector('[data-turn]').textContent = `${ops.turn} / ${mission.turns}`
    const battery = app.querySelector('[data-battery]')
    battery.style.setProperty('--fill', `${ops.battery / stats.battery * 100}%`)
    battery.textContent = `${ops.battery}`
    battery.dataset.low = String(ops.battery < 25)
    app.querySelector('[data-alerts]').innerHTML = [0, 1, 2].map((i) => `<i data-on="${i < ops.alerts}"></i>`).join('')
    app.querySelector('[data-observed]').textContent = `${ops.observed.length} / ${mission.objectives.length}`
    for (const button of app.querySelectorAll('[data-depth]')) button.setAttribute('aria-pressed', String(button.dataset.depth === ops.depth))
    const shoalHere = isShoal(mission, ops.pos.c, ops.pos.r)
    app.querySelector('[data-depth="deep"]').disabled = shoalHere || ops.done
    const seabed = app.querySelector('[data-seabed]')
    if (seabed) {
      const d = seabedAt(mission, ops.pos.c, ops.pos.r)
      seabed.innerHTML = `<b>현재 칸 수심 약 ${d.toLocaleString()}m</b> · ${shoalHere ? '얕은 바다: 깊게 잠항 불가' : isDeepWater(mission, ops.pos.c, ops.pos.r) ? '깊은 바다: 깊게 잠항하면 소음 −1' : '대륙붕: 보통'}`
    }
    app.querySelector('[data-op="snorkel"]').disabled = ops.depth !== 'shallow' || ops.done
    app.querySelector('[data-op="attack"]').disabled = !canAttack(ops) || ops.done
    app.querySelector('[data-op="listen"]').disabled = ops.done
    const action = currentAction()
    confirm.disabled = !selected || ops.done
    const sig = signature(ops, action)
    const risky = previewDetection(ops, action, selected ?? ops.pos)
    const unknown = ops.enemies.filter((enemy) => !enemy.seen).length
    if (ops.done) preview.textContent = ''
    else if (selected) {
      const dest = seabedAt(mission, selected.c, selected.r)
      const destNote = dest == null ? '' : ` · 도착 수심 약 ${dest.toLocaleString()}m${isShoal(mission, selected.c, selected.r) && ops.depth === 'deep' ? '(얕아서 부상)' : ''}`
      preview.innerHTML = `<b>${action.steps}칸 이동</b> · 축전지 −${[1, 4, 8, 13][action.steps]} · 소음 ${Math.max(0, sig + 2)}${destNote}<br>${risky.length ? `<span class="warn">보이는 함정 ${risky.length}척의 탐지 범위 안이에요</span>` : '보이는 함정에게는 들키지 않을 것 같아요'}${unknown ? ` · 안 보이는 함정 ${unknown}척` : ''}`
    } else {
      preview.innerHTML = `이동할 칸을 누르세요. 멀리 갈수록, 얕을수록 시끄러워요.${ops.depth === 'shallow' ? '<br>잠망경 심도: 정찰점을 관측할 수 있지만 탐지 거리 +1' : '<br>깊은 심도: 조용하지만 정찰점 관측은 못 해요'}`
    }
    const log = app.querySelector('.ops-log')
    log.innerHTML = ops.log.slice(-5).reverse().map((entry) => `<li><b>${entry.turn ? `T${entry.turn}` : '시작'}</b> ${entry.text}</li>`).join('')
  }

  function cellGeometry() {
    const pad = 6
    const cell = Math.min((size.width - pad * 2) / cols, (size.height - pad * 2) / rows)
    const ox = (size.width - cell * cols) / 2
    const oy = (size.height - cell * rows) / 2
    return { cell, ox, oy }
  }

  function drawShip(x, y, s, color, angle = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(s * .55, 0); ctx.lineTo(s * .2, -s * .16); ctx.lineTo(-s * .45, -s * .14); ctx.lineTo(-s * .45, s * .14); ctx.lineTo(s * .2, s * .16)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.45)'
    ctx.fillRect(-s * .12, -s * .07, s * .22, s * .14)
    ctx.restore()
  }

  // 실제 해역: 공개 수심 음영 해도를 지도 바탕으로 한 번만 그려 둔다.
  let relief = null
  if (mission.real) {
    relief = document.createElement('canvas')
    relief.width = cols * 64
    relief.height = rows * 64
    paintRelief(relief, mission.real)
  }

  function render(time) {
    const { width, height, ratio } = size
    const { cell, ox, oy } = cellGeometry()
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const sea = ctx.createLinearGradient(0, 0, width, height)
    sea.addColorStop(0, '#0f4a68'); sea.addColorStop(1, '#082a40')
    ctx.fillStyle = sea
    ctx.fillRect(0, 0, width, height)
    if (relief) {
      ctx.drawImage(relief, ox, oy, cell * cols, cell * rows)
      ctx.fillStyle = 'rgba(4,22,36,.28)'
      ctx.fillRect(ox, oy, cell * cols, cell * rows)
    }
    const center = (c, r) => [ox + (c + .5) * cell, oy + (r + .5) * cell]
    const reach = ops.done ? new Map() : reachable(ops)
    for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows; r += 1) {
      const x = ox + c * cell
      const y = oy + r * cell
      if (relief && isLand(mission, c, r)) {
        ctx.fillStyle = 'rgba(52,72,48,.55)'
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2)
        ctx.strokeStyle = 'rgba(20,30,20,.5)'
        ctx.strokeRect(x + .5, y + .5, cell - 1, cell - 1)
        continue
      }
      if (relief && isShoal(mission, c, r)) {
        // 얕은 바다: 사선 무늬(깊게 잠항 불가)
        ctx.save()
        ctx.beginPath(); ctx.rect(x, y, cell, cell); ctx.clip()
        ctx.strokeStyle = 'rgba(255,240,200,.22)'
        ctx.lineWidth = 1
        for (let k = -cell; k < cell; k += cell / 5) { ctx.beginPath(); ctx.moveTo(x + k, y + cell); ctx.lineTo(x + k + cell, y); ctx.stroke() }
        ctx.restore()
      }
      if (isLand(mission, c, r)) {
        ctx.fillStyle = '#4f6b4a'
        ctx.beginPath(); ctx.roundRect(x + 3, y + 3, cell - 6, cell - 6, cell * .3); ctx.fill()
        ctx.fillStyle = '#6f8c5f'
        ctx.beginPath(); ctx.roundRect(x + cell * .2, y + cell * .2, cell * .5, cell * .45, cell * .2); ctx.fill()
        continue
      }
      ctx.strokeStyle = 'rgba(160,220,240,.12)'
      ctx.strokeRect(x, y, cell, cell)
      const steps = reach.get(`${c},${r}`)
      if (steps) {
        ctx.fillStyle = `rgba(127,227,199,${.2 - steps * .04})`
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2)
      }
    }
    // 출발·귀환 지점
    const [hx, hy] = center(mission.start.c, mission.start.r)
    ctx.strokeStyle = '#ffd38f'
    ctx.lineWidth = 2
    ctx.setLineDash([4, 4])
    ctx.strokeRect(hx - cell * .4, hy - cell * .4, cell * .8, cell * .8)
    ctx.setLineDash([])
    ctx.fillStyle = '#ffd38f'
    ctx.font = `800 ${Math.max(9, cell * .18)}px system-ui`
    ctx.fillText('귀환', hx - cell * .38, hy - cell * .26)
    // 실제 해역 지명(섬은 흰색, 해저 지형은 하늘색 기울임)
    if (mission.real) {
      const r0 = mission.real
      // 격자보다 작은 섬: 칸 안에 작은 섬 모양
      for (const isl of mission.islands.filter((i) => i.unresolved)) {
        const [x, y] = center(isl.c, isl.r)
        const k = isl.tiny ? .16 : .28
        ctx.fillStyle = '#6f8c5f'
        ctx.beginPath(); ctx.ellipse(x, y + cell * .08, cell * k * 1.2, cell * k, -.3, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#9bb27a'
        ctx.beginPath(); ctx.ellipse(x - cell * k * .2, y + cell * .04, cell * k * .6, cell * k * .45, -.3, 0, Math.PI * 2); ctx.fill()
      }
      ctx.textAlign = 'center'
      for (const f of mission.labels) {
        const isl = mission.islands.find((i) => i.name === f.name)
        let x = ox + ((f.lon - r0.west) / (r0.east - r0.west)) * cell * cols
        let y = oy + ((r0.north - f.lat) / (r0.north - r0.south)) * cell * rows
        if (isl) [x, y] = center(isl.c, isl.r)
        const under = f.kind !== 'island'
        ctx.font = `${under ? 'italic 600' : '800'} ${Math.max(10, cell * .2)}px system-ui`
        ctx.lineWidth = 3
        ctx.strokeStyle = 'rgba(2,16,26,.8)'
        const ly = y - cell * (isl ? .18 : .4)
        ctx.strokeText(f.name, x, ly)
        ctx.fillStyle = under ? 'rgba(190,232,255,.85)' : '#fff'
        ctx.fillText(f.name, x, ly)
      }
      ctx.textAlign = 'start'
    }
    // 정찰점
    for (const objective of mission.objectives) {
      const [x, y] = center(objective.c, objective.r)
      const done = ops.observed.includes(objective.label)
      ctx.fillStyle = done ? '#7cf2c6' : '#ffd166'
      ctx.beginPath(); ctx.moveTo(x, y - cell * .28); ctx.lineTo(x + cell * .22, y); ctx.lineTo(x, y + cell * .28); ctx.lineTo(x - cell * .22, y); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#16303f'
      ctx.font = `900 ${cell * .24}px system-ui`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(done ? '✓' : objective.label, x, y + 1)
      ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'
    }
    // 훈련 표적
    {
      const [x, y] = center(ops.target.pos.c, ops.target.pos.r)
      drawShip(x, y, cell * .8, ops.attacked ? '#7d8a6a' : '#e8c25a', Math.PI / 2)
      ctx.fillStyle = '#ffe9a8'
      ctx.font = `700 ${Math.max(8, cell * .15)}px system-ui`
      ctx.fillText('훈련 표적', x - cell * .36, y + cell * .46)
    }
    // 대항 함정
    const action = currentAction()
    const sig = signature(ops, action)
    const at = selected ?? ops.pos
    for (const enemy of ops.enemies) {
      if (enemy.seen || ops.done) {
        const [x, y] = center(enemy.pos.c, enemy.pos.r)
        const range = detectRange(enemy, sig)
        const danger = distance(enemy.pos, at) <= range
        ctx.fillStyle = danger ? 'rgba(255,100,90,.16)' : 'rgba(255,170,120,.07)'
        ctx.strokeStyle = danger ? 'rgba(255,110,90,.8)' : 'rgba(255,170,120,.35)'
        ctx.lineWidth = danger ? 2 : 1
        ctx.beginPath()
        ctx.rect(x - (range + .5) * cell, y - (range + .5) * cell, (range * 2 + 1) * cell, (range * 2 + 1) * cell)
        ctx.fill(); ctx.stroke()
        drawShip(x, y, cell * .78, enemy.hunt ? '#ff7a6a' : '#b9c3cc', Math.PI / 2 + Math.sin(time / 900 + x) * .05)
        if (enemy.hunt) {
          ctx.fillStyle = '#ffb0a3'
          ctx.font = `800 ${Math.max(8, cell * .15)}px system-ui`
          ctx.fillText('추적 중', x - cell * .3, y - cell * .38)
        }
      } else if (enemy.ghost) {
        const [x, y] = center(enemy.ghost.c, enemy.ghost.r)
        ctx.fillStyle = 'rgba(200,215,225,.35)'
        ctx.font = `900 ${cell * .4}px system-ui`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText('?', x, y)
        ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'
      }
    }
    // 청음 범위
    const [px, py] = center(ops.pos.c, ops.pos.r)
    const sonar = sonarRange(ops)
    ctx.strokeStyle = 'rgba(127,227,199,.35)'
    ctx.setLineDash([3, 6])
    ctx.strokeRect(px - (sonar + .5) * cell, py - (sonar + .5) * cell, (sonar * 2 + 1) * cell, (sonar * 2 + 1) * cell)
    ctx.setLineDash([])
    if (!reduce) {
      const pulse = (time / 1400) % 1
      ctx.strokeStyle = `rgba(127,227,199,${.4 * (1 - pulse)})`
      ctx.beginPath(); ctx.arc(px, py, cell * (.4 + pulse * sonar), 0, Math.PI * 2); ctx.stroke()
    }
    // 선택한 칸
    if (selected) {
      const [sx, sy] = center(selected.c, selected.r)
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2.5
      ctx.strokeRect(sx - cell * .45, sy - cell * .45, cell * .9, cell * .9)
      ctx.strokeStyle = 'rgba(255,255,255,.5)'
      ctx.setLineDash([4, 5])
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx, sy); ctx.stroke()
      ctx.setLineDash([])
    }
    // 내 잠수함(3D 함형을 위에서 본 그림)
    const halo = ctx.createRadialGradient(px, py, 0, px, py, cell * .55)
    halo.addColorStop(0, 'rgba(127,227,199,.45)')
    halo.addColorStop(1, 'rgba(127,227,199,0)')
    ctx.fillStyle = halo
    ctx.beginPath(); ctx.arc(px, py, cell * .55, 0, Math.PI * 2); ctx.fill()
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(heading)
    ctx.globalAlpha = ops.depth === 'deep' ? .78 : 1
    if (topSprite) {
      const { canvas: image, bounds } = topSprite
      const k = cell * 1.3 / (bounds.bowX - bounds.sternX)
      ctx.drawImage(image, -image.width / 2 * k, -image.height / 2 * k, image.width * k, image.height * k)
    } else {
      ctx.fillStyle = '#4a545e'
      ctx.beginPath(); ctx.ellipse(0, 0, cell * .5, cell * .1, 0, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
    if (ops.depth === 'shallow') {
      ctx.strokeStyle = 'rgba(255,255,255,.75)'
      ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.arc(px, py, cell * .14, 0, Math.PI * 2); ctx.stroke()
    }
    if (flash > time) {
      ctx.fillStyle = `rgba(255,80,70,${(flash - time) / 900 * .35})`
      ctx.fillRect(0, 0, width, height)
    }
    if (!ops.done) frame = requestAnimationFrame(render)
  }

  function showResult() {
    const { result } = ops
    const best = save.ops[mission.id]
    const isBest = !best || result.score > best.score
    if (isBest) save.ops[mission.id] = { score: result.score, grade: result.grade, success: result.outcome === 'success' || Boolean(best?.success) }
    else if (result.outcome === 'success') best.success = true
    save.bolts += result.reward
    onFinish()
    const layer = app.querySelector('.ops-result')
    layer.hidden = false
    layer.innerHTML = `
      <div class="job-card ops-card">
        <p>${result.outcome === 'success' ? '작전 성공' : result.outcome === 'caught' ? '탐지되어 훈련 종료' : '시간 초과'}</p>
        <h2 id="ops-result-title" tabindex="-1"><span class="grade" data-grade="${result.grade}">${result.grade}</span> ${result.score}점</h2>
        <dl class="run-stats">
          <div><dt>정찰</dt><dd>${ops.observed.length} / ${mission.objectives.length}</dd></div>
          <div><dt>모의 공격</dt><dd>${ops.attacked ? '성공' : '—'}</dd></div>
          <div><dt>경보</dt><dd>${ops.alerts}회</dd></div>
          <div><dt>보상</dt><dd>+${result.reward} 부품</dd></div>
        </dl>
        <p class="ops-tip">${tipFor(ops)}</p>
        <div class="job-options">
          <button class="primary" type="button" data-action="ops-again">다시 출동 ↻</button>
          <button class="utility" type="button" data-action="design">모듈 보강하기</button>
          <button class="utility" type="button" data-action="ops">작전 고르기</button>
        </div>
      </div>`
    layer.querySelector('h2').focus({ preventScroll: true })
  }

  function perform(action) {
    const before = ops.pos
    if (!act(ops, action)) return
    if (action.type === 'move') heading = Math.atan2(ops.pos.r - before.r, ops.pos.c - before.c)
    if (ops.lastDetect.length) flash = performance.now() + 900
    selected = null
    updatePanel()
    if (ops.done) {
      cancelAnimationFrame(frame)
      render(performance.now())
      showResult()
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (ops.done) return
    const bounds = canvas.getBoundingClientRect()
    const { cell, ox, oy } = cellGeometry()
    const c = Math.floor((event.clientX - bounds.left - ox) / cell)
    const r = Math.floor((event.clientY - bounds.top - oy) / cell)
    const steps = reachable(ops).get(`${c},${r}`)
    if (!steps) {
      selected = null
    } else if (selected && selected.c === c && selected.r === r) {
      perform({ type: 'move', to: { c, r } })
      return
    } else selected = { c, r }
    updatePanel()
  })

  app.onclick = (event) => {
    const button = event.target.closest('button')
    if (!button || button.disabled) return
    if (button.dataset.depth) {
      act(ops, { type: 'depth', depth: button.dataset.depth })
      updatePanel()
    } else if (button.hasAttribute('data-confirm') && selected) perform({ type: 'move', to: selected })
    else if (button.dataset.op) perform({ type: button.dataset.op })
  }

  updatePanel()
  frame = requestAnimationFrame(render)
  app.querySelector('h1').focus({ preventScroll: true })
  return {
    close() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      app.onclick = null
    },
    ops,
  }
}

function tipFor(ops) {
  if (ops.alerts >= 2) return '경보가 많았어요. 깊은 심도에서 한 칸씩 움직이거나, 설계실에서 흡음 타일·추진기를 달아 정숙을 올려 보세요.'
  if (ops.observed.length < ops.mission.objectives.length) return '정찰점은 잠망경 심도에서만 관측돼요. 잠망경 마스트를 달면 옆 칸에서도 관측할 수 있어요.'
  if (ops.battery < 20) return '축전지가 빠듯했어요. 축전지 구획을 달거나 안전한 곳에서 스노클로 미리 충전하세요.'
  return '좋은 작전이었어요. X타와 세일 수평타로 기동을 올리면 더 적은 턴에 끝낼 수 있어요.'
}
