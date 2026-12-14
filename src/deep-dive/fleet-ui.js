// 나의 잠수함 디자인. 공동개발자의 함정 설계실(src/dock-jump/fleet-ui.js)과 같은 조작(부품 고르기 → 도면 위치 → 장착)을 잠수함에 맞췄다.
import { assemblyAreas, collectedSubs, findSub, installPart, spotFor, subPlans, subStats } from './fleet.js'
import { paintSubPart, paintSubPlan, stationPoint } from './fleet-art.js'

const statNames = [['quiet', '정숙'], ['sonar', '청음'], ['battery', '축전지'], ['move', '기동']]

export function statBars(stats) {
  const max = { quiet: 5, sonar: 6, battery: 160, move: 3 }
  return `<dl class="sub-stats">${statNames.map(([id, label]) => `
    <div><dt>${label}</dt><dd><span style="--fill:${Math.min(100, stats[id] / max[id] * 100)}%"></span><b>${stats[id]}${id === 'move' ? '칸' : ''}</b></dd></div>`).join('')}</dl>`
}

export function mountFleetDesigner(app, save, onInstall, writeSave) {
  const panel = document.createElement('section')
  panel.className = 'fleet'
  panel.setAttribute('aria-labelledby', 'fleet-title')
  app.replaceChildren(panel)

  let sub = findSub(save.sub)
  const owned = () => save.fleet[sub.id]
  const tail = () => save.tails[sub.id] ?? sub.cls.tail
  const nextPart = () => sub.parts.find((candidate) => !owned().includes(candidate.id))
  let part = nextPart() ?? sub.parts[0]
  let station = ''
  let fitted = ''
  let drag = null

  function updatePlacement() {
    const installed = owned().includes(part.id)
    const matches = station === part.id
    const shortfall = Math.max(0, part.cost - save.bolts)
    const ready = part.id === 'pressure' || owned().includes('pressure')
    const area = assemblyAreas.find(({ id }) => id === part.area)
    const status = panel.querySelector('.fit-status')
    const board = panel.querySelector('.ship-plan')
    const buy = panel.querySelector('[data-fit]')
    paintSubPlan(board.querySelector('canvas'), sub, { installed: owned(), preview: matches && !installed ? part.id : '', tail: tail() })
    for (const pin of board.querySelectorAll('[data-station]')) {
      const id = pin.dataset.station
      pin.dataset.fitState = id === station ? (matches ? 'match' : 'miss') : (owned().includes(id) ? 'installed' : '')
      pin.setAttribute('aria-pressed', String(id === station))
    }
    if (buy) buy.disabled = !matches || !ready || shortfall > 0
    status.dataset.state = installed || matches ? 'match' : station ? 'miss' : ''
    if (installed) status.textContent = fitted && !nextPart() ? `${sub.short} 컬렉션에 등록했어요!` : `${part.name} 장착 완료`
    else if (!station) status.textContent = '부품을 끌어 놓거나 도면에서 장착 위치를 고르세요.'
    else if (!matches) status.textContent = `${spotFor(sub, area.stations.find(({ id }) => id === station)).label}에는 맞지 않아요. ${part.clue}`
    else if (!ready) status.textContent = '위치 확인. 압력선체를 먼저 장착하세요.'
    else if (shortfall) status.textContent = `위치 확인. 부품이 ${shortfall}개 더 필요해요.`
    else status.textContent = `위치 확인. 장착 후 부품 ${save.bolts - part.cost}개가 남아요.`
  }

  function draw(focus = '') {
    const area = assemblyAreas.find(({ id }) => id === part.area)
    const assembled = owned().includes(part.id)
    const completed = !nextPart()
    const stats = subStats(sub, owned(), tail())
    panel.style.setProperty('--ship-accent', sub.tint)
    panel.innerHTML = `
      <header class="fleet-header">
        <div>
          <p>잠수함 컬렉션 <strong>${collectedSubs(save.fleet)} / ${subPlans.length}척</strong></p>
          <h1 id="fleet-title" tabindex="-1">나의 잠수함 디자인</h1>
        </div>
        <div class="fleet-navigation">
          <span class="wallet fleet-wallet" aria-label="보유 부품 ${save.bolts}개"><i aria-hidden="true"></i> ${save.bolts}</span>
          <button class="utility" type="button" data-action="ops">작전 시뮬레이터</button>
          <button class="utility" type="button" data-action="hub">메인으로</button>
        </div>
      </header>
      <div class="fleet-lineup" role="group" aria-label="잠수함 컬렉션">
        ${subPlans.map((candidate) => {
          const count = save.fleet[candidate.id].length
          return `<button class="fleet-tile" type="button" data-sub="${candidate.id}" aria-pressed="${candidate.id === sub.id}" style="--tile-accent: ${candidate.tint}">
            <canvas width="280" height="92" aria-hidden="true"></canvas>
            <span class="tile-name">${candidate.short}</span>
            <small>${count === candidate.parts.length ? '✓ 수집 완료' : `${count} / ${candidate.parts.length} 장착`}</small>
          </button>`
        }).join('')}
      </div>
      <div class="fleet-workspace">
        <section class="plan-panel" aria-labelledby="plan-name">
          <div class="plan-heading">
            <h2 id="plan-name" tabindex="-1">${sub.name}</h2>
            <span>${completed ? '✓ 수집 완료' : `${owned().length} / ${sub.parts.length} 장착`}</span>
          </div>
          <p class="plan-summary">${sub.summary}</p>
          <div class="ship-plan sub-plan" data-fitted="${fitted ? 'true' : 'false'}">
            <canvas width="1280" height="460" aria-hidden="true"></canvas>
            <div class="ship-stations" role="group" aria-label="${area.name} 장착 위치">
              ${area.stations.map((spot) => {
                const point = stationPoint(sub, spot, tail())
                return `<button class="ship-station" type="button" data-station="${spot.id}" aria-pressed="false"
                  style="--pin-x: ${point.x * 100}%; --pin-y: ${point.y * 100}%">
                  <span class="station-aim" aria-hidden="true"><i></i></span><span class="station-name">${spotFor(sub, spot).label}</span>
                </button>`
              }).join('')}
            </div>
          </div>
          <div class="plan-legend"><span>선미</span><span>가상 함 · 총 ${sub.total} 부품</span><span>선수</span></div>
          <div class="tail-pick" role="group" aria-label="선미 타 형식">
            <span>선미 타</span>
            <button class="utility" type="button" data-tail="plus" aria-pressed="${tail() === 'plus'}">十자타 · 정숙 +1</button>
            <button class="utility" type="button" data-tail="x" aria-pressed="${tail() === 'x'}">X타 · 기동 +1</button>
          </div>
          ${statBars(stats)}
        </section>
        <section class="fit-panel" aria-labelledby="fit-name">
          <div class="fit-feature">
            <div class="fit-piece" ${assembled ? '' : 'data-piece'} aria-hidden="true"><canvas width="184" height="138"></canvas></div>
            <div>
              <p class="fit-area">${area.name}</p>
              <h2 id="fit-name">${part.name}</h2>
              <p class="fit-role">${part.role}</p>
            </div>
          </div>
          <p class="fit-status" role="status" aria-atomic="true"></p>
          ${assembled ? (!completed ? '<button class="utility" type="button" data-next-part>다음 부품 →</button>' : '')
            : `<button class="primary fit-buy" type="button" data-fit disabled>${part.cost} 부품으로 장착 <span aria-hidden="true">＋</span></button>`}
          ${!assembled && save.bolts < part.cost ? '<button class="utility fit-earn" type="button" data-action="start">부품 모으러 잠항하기 →</button>' : ''}
        </section>
      </div>
      <section class="parts-panel" aria-label="구성요소">
        <div class="area-tabs" role="group" aria-label="잠수함 구역">
          ${assemblyAreas.map((candidate) => {
            const count = candidate.stations.filter((spot) => owned().includes(spot.id)).length
            return `<button class="utility" type="button" data-area="${candidate.id}" aria-pressed="${candidate.id === area.id}">${candidate.name} <small>${count} / ${candidate.stations.length}</small></button>`
          }).join('')}
        </div>
        <div class="parts-tray" role="group" aria-label="${area.name} 부품">
          ${sub.parts.filter((candidate) => candidate.area === area.id).map((candidate) => `
            <button class="part-card" type="button" data-part="${candidate.id}" aria-pressed="${candidate.id === part.id}">
              <canvas width="130" height="80" aria-hidden="true"></canvas>
              <span><strong>${candidate.name}</strong><small>${owned().includes(candidate.id) ? '✓ 장착' : `${candidate.cost} 부품`}</small></span>
            </button>`).join('')}
        </div>
      </section>
      <canvas class="drag-preview" width="184" height="138" aria-hidden="true" hidden></canvas>
    `
    for (const tile of panel.querySelectorAll('[data-sub]')) {
      const candidate = findSub(tile.dataset.sub)
      paintSubPlan(tile.querySelector('canvas'), candidate, { installed: save.fleet[candidate.id], tail: save.tails[candidate.id] ?? candidate.cls.tail })
    }
    for (const card of panel.querySelectorAll('[data-part]')) paintSubPart(card.querySelector('canvas'), sub, card.dataset.part, tail())
    paintSubPart(panel.querySelector('.fit-piece canvas'), sub, part.id, tail())
    updatePlacement()
    if (focus) panel.querySelector(focus)?.focus({ preventScroll: true })
  }

  function choosePart(candidate, focus) {
    part = candidate
    station = ''
    fitted = ''
    draw(focus)
  }

  function place(id) {
    if (owned().includes(part.id)) {
      choosePart(sub.parts.find((item) => item.id === id), `[data-station="${id}"]`)
      return
    }
    station = id
    updatePlacement()
  }

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button || button.disabled) return
    const { sub: subId, area, part: partId, station: stationId, tail: tailId } = button.dataset
    if (subId) {
      sub = findSub(subId)
      save.sub = sub.id
      writeSave()
      choosePart(nextPart() ?? sub.parts[0], `[data-sub="${subId}"]`)
    } else if (tailId) {
      save.tails[sub.id] = tailId
      writeSave()
      draw(`[data-tail="${tailId}"]`)
    } else if (area) {
      const matches = sub.parts.filter((candidate) => candidate.area === area)
      choosePart(matches.find((item) => !owned().includes(item.id)) ?? matches[0], `[data-area="${area}"]`)
    } else if (partId) {
      choosePart(sub.parts.find((candidate) => candidate.id === partId), `[data-part="${partId}"]`)
    } else if (stationId) {
      place(stationId)
    } else if (button.hasAttribute('data-fit') && installPart(save, sub.id, part.id, station)) {
      fitted = part.id
      onInstall(!nextPart())
      draw(nextPart() ? '[data-next-part]' : '#plan-name')
    } else if (button.hasAttribute('data-next-part')) {
      const candidate = nextPart()
      if (candidate) choosePart(candidate, `[data-part="${candidate.id}"]`)
    }
  })

  panel.addEventListener('pointerdown', (event) => {
    const piece = event.target.closest('[data-piece]')
    if (!piece || !event.isPrimary || event.button !== 0) return
    piece.setPointerCapture(event.pointerId)
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, ghost: panel.querySelector('.drag-preview'), active: false, target: null }
  })
  panel.addEventListener('touchstart', (event) => {
    if (event.cancelable && event.target.closest('[data-piece]')) event.preventDefault()
  }, { passive: false })
  panel.addEventListener('pointermove', (event) => {
    if (drag?.pointer !== event.pointerId) return
    if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return
    if (!drag.active) {
      drag.active = true
      drag.ghost.hidden = false
      paintSubPart(drag.ghost, sub, part.id, tail())
    }
    drag.ghost.style.left = `${event.clientX}px`
    drag.ghost.style.top = `${event.clientY}px`
    drag.target?.removeAttribute('data-hover')
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-station]')
    drag.target = panel.contains(target) ? target : null
    if (drag.target) drag.target.dataset.hover = 'true'
  })
  function endDrag(event) {
    if (drag?.pointer !== event.pointerId) return
    const stationId = drag.target?.dataset.station
    drag.ghost.hidden = true
    drag.target?.removeAttribute('data-hover')
    drag = null
    if (event.type === 'pointerup' && stationId) place(stationId)
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) panel.addEventListener(type, endDrag)

  draw()
}
