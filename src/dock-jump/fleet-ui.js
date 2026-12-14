import { collectedShips, equipShip, findShip, installPart, planHeight, planWidth, shipPlans } from './fleet.js'
import { paintShipPart, paintShipPlan } from './fleet-art.js'
import { showLaunch } from './launch.js'

export function mountFleetDesigner(app, save, onInstall, writeSave, onLaunchCue) {
  const panel = document.createElement('section')
  panel.className = 'fleet'
  panel.setAttribute('aria-labelledby', 'fleet-title')
  app.replaceChildren(panel)

  let ship = findShip(save.shipPlan)
  const owned = () => save.fleet[ship.id]
  const nextPart = () => ship.parts.find((candidate) => !owned().includes(candidate.id))
  let part = nextPart() ?? ship.parts[0]
  let station = ''
  let fitted = ''
  let drag = null

  function updatePlacement() {
    const installed = owned().includes(part.id)
    const matches = station === part.id
    const shortfall = Math.max(0, part.cost - save.bolts)
    const ready = part.id === 'shell' || owned().includes('shell')
    const area = ship.areas.find(({ id }) => id === part.area)
    const status = panel.querySelector('.fit-status')
    const board = panel.querySelector('.ship-plan')
    const buy = panel.querySelector('[data-fit]')
    const matchingPart = matches && !installed ? part.id : ''
    paintShipPlan(board.querySelector('canvas'), ship, { installed: owned(), preview: matchingPart, cutaway: part.id === 'bulkheads' })
    for (const pin of board.querySelectorAll('[data-station]')) {
      const id = pin.dataset.station
      pin.dataset.fitState = id === station ? (matches ? 'match' : 'miss') : (owned().includes(id) ? 'installed' : '')
      pin.setAttribute('aria-pressed', String(id === station))
    }
    if (buy) buy.disabled = !matches || !ready || shortfall > 0

    status.dataset.state = installed || matches ? 'match' : station ? 'miss' : ''
    if (installed) {
      status.textContent = fitted && !nextPart() ? `${ship.name} 컬렉션에 등록했어요!` : `${part.name} 장착 완료`
    } else if (!station) {
      status.textContent = '부품을 끌어 놓거나 도면에서 장착 위치를 고르세요.'
    } else if (!matches) {
      const location = area.stations.find(({ id }) => id === station)
      status.textContent = `${location.label}에는 맞지 않아요. ${part.clue}`
    } else if (!ready) {
      status.textContent = '위치 확인. 선체 골격을 먼저 장착하세요.'
    } else if (shortfall) {
      status.textContent = `위치 확인. 부품이 ${shortfall}개 더 필요해요.`
    } else {
      status.textContent = `위치 확인. 장착 후 부품 ${save.bolts - part.cost}개가 남아요.`
    }
  }

  function draw(focus = '') {
    const area = ship.areas.find(({ id }) => id === part.area)
    const assembled = owned().includes(part.id)
    const completed = !nextPart()
    const equipped = save.equippedShip === ship.id
    panel.style.setProperty('--ship-accent', ship.tint)
    panel.innerHTML = `
      <header class="fleet-header">
        <div>
          <p>함정 컬렉션 <strong>${collectedShips(save.fleet)} / ${shipPlans.length}척</strong></p>
          <h1 id="fleet-title" tabindex="-1">나의 함정 디자인</h1>
        </div>
        <div class="fleet-navigation">
          <span class="wallet fleet-wallet" aria-label="보유 부품 ${save.bolts}개"><i aria-hidden="true"></i> ${save.bolts}</span>
          <button class="utility" type="button" data-action="hub">메인으로</button>
        </div>
      </header>
      <div class="fleet-lineup" role="group" aria-label="함정 컬렉션">
        ${shipPlans.map((candidate) => {
          const count = save.fleet[candidate.id].length
          return `<button class="fleet-tile" type="button" data-ship="${candidate.id}" aria-pressed="${candidate.id === ship.id}"
            style="--tile-accent: ${candidate.tint}">
            <canvas width="280" height="92" aria-hidden="true"></canvas>
            <span class="tile-name">${candidate.name}</span>
            <small>${save.equippedShip === candidate.id ? '장착 중' : count === candidate.parts.length ? '✓ 수집 완료' : `${count} / ${candidate.parts.length} 조립`}</small>
          </button>`
        }).join('')}
      </div>
      <div class="fleet-workspace">
        <section class="plan-panel" aria-labelledby="plan-name">
          <div class="plan-heading">
            <h2 id="plan-name" tabindex="-1">${ship.name}${ship.designation ? ` <span>${ship.designation}</span>` : ''}</h2>
            <span>${completed ? '✓ 수집 완료' : `${owned().length} / ${ship.parts.length} 장착`}</span>
          </div>
          <div class="plan-intro">
            <p class="plan-summary">${ship.summary}</p>
            <button class="utility" type="button" data-action="guide" data-guide-ship="${ship.id}">함정 도감 <span aria-hidden="true">↗</span></button>
          </div>
          <div class="ship-plan" data-fitted="${fitted ? 'true' : 'false'}">
            <canvas width="${planWidth * 2}" height="${planHeight * 2}" aria-hidden="true"></canvas>
            <div class="ship-stations" role="group" aria-label="${area.name} 장착 위치">
              ${area.stations.map((spot) => `
                <button class="ship-station" type="button" data-station="${spot.id}" aria-pressed="false"
                  style="--pin-x: ${spot.x / planWidth * 100}%; --pin-y: ${spot.y / planHeight * 100}%">
                  <span class="station-aim" aria-hidden="true"><i></i></span><span class="station-name">${spot.label}</span>
                </button>`).join('')}
            </div>
          </div>
          <div class="plan-legend"><span>선수</span><span>총 ${ship.total} 부품</span><span>선미</span></div>
          <div class="ship-power">
            <div><strong>${ship.ultimate.name}</strong><p>${ship.ultimate.description}</p></div>
            <button type="button" class="utility" data-equip aria-pressed="${equipped}" ${completed ? '' : 'disabled'}>
              ${equipped ? '장착 중' : completed ? '함정 장착' : '완성 후 장착'}
            </button>
          </div>
        </section>
        <section class="fit-panel" aria-labelledby="fit-name">
          <div class="fit-feature">
            <div class="fit-piece" ${assembled ? '' : 'data-piece'} aria-hidden="true">
              <canvas width="184" height="138"></canvas>
            </div>
            <div>
              <p class="fit-area">${area.name}</p>
              <h2 id="fit-name">${part.name}</h2>
              <p class="fit-role">${part.role}</p>
            </div>
          </div>
          <p class="fit-status" role="status" aria-atomic="true"></p>
          ${completed ? '<button class="utility launch-replay" type="button" data-launch-replay>진수식 다시 보기 <span aria-hidden="true">↻</span></button>' : ''}
          ${assembled ? (!completed ? '<button class="utility" type="button" data-next-part>다음 부품 →</button>' : '')
            : `<button class="primary fit-buy" type="button" data-fit disabled>${part.cost} 부품으로 장착 <span aria-hidden="true">＋</span></button>`}
          ${!assembled && save.bolts < part.cost ? '<button class="utility fit-earn" type="button" data-action="start">부품 모으러 달리기 →</button>' : ''}
        </section>
      </div>
      <section class="parts-panel" aria-label="구성요소">
        <div class="area-tabs" role="group" aria-label="함정 구역">
          ${ship.areas.map((candidate) => {
            const count = candidate.stations.filter((spot) => owned().includes(spot.id)).length
            return `<button class="utility" type="button" data-area="${candidate.id}" aria-pressed="${candidate.id === area.id}">
              ${candidate.name} <small>${count} / ${candidate.stations.length}</small>
            </button>`
          }).join('')}
        </div>
        <div class="parts-tray" role="group" aria-label="${area.name} 부품">
          ${ship.parts.filter((candidate) => candidate.area === area.id).map((candidate) => `
            <button class="part-card" type="button" data-part="${candidate.id}" aria-pressed="${candidate.id === part.id}">
              <canvas width="130" height="80" aria-hidden="true"></canvas>
              <span><strong>${candidate.name}</strong><small>${owned().includes(candidate.id) ? '✓ 장착' : `${candidate.cost} 부품`}</small></span>
            </button>
          `).join('')}
        </div>
      </section>
      <canvas class="drag-preview" width="184" height="138" aria-hidden="true" hidden></canvas>
    `
    for (const tile of panel.querySelectorAll('[data-ship]')) {
      paintShipPlan(tile.querySelector('canvas'), findShip(tile.dataset.ship), { miniature: true })
    }
    for (const card of panel.querySelectorAll('[data-part]')) {
      paintShipPart(card.querySelector('canvas'), ship, card.dataset.part)
    }
    paintShipPart(panel.querySelector('.fit-piece canvas'), ship, part.id)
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
      const candidate = ship.parts.find((item) => item.id === id)
      choosePart(candidate, `[data-station="${id}"]`)
      return
    }
    station = id
    updatePlacement()
    const buy = panel.querySelector('[data-fit]:enabled')
    if (buy) requestAnimationFrame(() => {
      if (buy.isConnected && !buy.disabled && buy.getBoundingClientRect().bottom > window.innerHeight - 10) {
        buy.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      }
    })
  }

  function openLaunch(returnFocus) {
    showLaunch(panel, ship, {
      onCue: onLaunchCue,
      onEquip: () => {
        if (save.equippedShip !== ship.id && equipShip(save, ship.id)) writeSave()
        draw('[data-equip]')
      },
      returnFocus,
    })
  }

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button || button.disabled) return
    const { ship: shipId, area, part: partId, station: stationId } = button.dataset
    if (shipId) {
      ship = findShip(shipId)
      save.shipPlan = ship.id
      writeSave()
      choosePart(nextPart() ?? ship.parts[0], `[data-ship="${shipId}"]`)
    } else if (button.hasAttribute('data-equip')) {
      if (save.equippedShip !== ship.id && equipShip(save, ship.id)) {
        writeSave()
        draw('[data-equip]')
      }
    } else if (button.hasAttribute('data-launch-replay') && !nextPart()) {
      openLaunch('[data-launch-replay]')
    } else if (area) {
      const matches = ship.parts.filter((candidate) => candidate.area === area)
      const candidate = matches.find((item) => !owned().includes(item.id)) ?? matches[0]
      choosePart(candidate, `[data-area="${area}"]`)
    } else if (partId) {
      choosePart(ship.parts.find((candidate) => candidate.id === partId), `[data-part="${partId}"]`)
    } else if (stationId) {
      place(stationId)
    } else if (button.hasAttribute('data-fit') && installPart(save, ship.id, part.id, station)) {
      fitted = part.id
      const completed = !nextPart()
      onInstall(completed)
      draw(completed ? '#plan-name' : '[data-next-part]')
      if (completed) openLaunch('#plan-name')
    } else if (button.hasAttribute('data-next-part')) {
      const candidate = nextPart()
      if (candidate) choosePart(candidate, `[data-part="${candidate.id}"]`)
    }
  })

  panel.addEventListener('pointerdown', (event) => {
    const piece = event.target.closest('[data-piece]')
    if (!piece || !event.isPrimary || event.button !== 0) return
    piece.setPointerCapture(event.pointerId)
    const ghost = panel.querySelector('.drag-preview')
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, ghost, active: false, target: null }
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
      paintShipPart(drag.ghost, ship, part.id)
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
