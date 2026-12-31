import { oval, stroke } from './canvas-shapes.js'
import { planHeight, planWidth, shipPlans, starterShip } from './fleet.js'
import { paintShipPlan } from './fleet-art.js'

const ships = [starterShip, ...shipPlans]
const guide = {
  ulsan: {
    type: '수상함 · 호위함',
    mission: '울산함은 호위 임무를 살펴보는 기본 함정이에요. 호위함은 함께 항해하는 배의 주변을 살피고 항로를 지켜요.',
    design: '다른 함정과 대형을 유지하려면 앞 배와의 거리, 속도, 항로를 함께 확인해야 해요.',
    parts: [
      { id: 'bridge', at: [196, 109], pin: [140, 62] },
      { id: 'radar', at: [267, 47], pin: [320, 32] },
      { id: 'drive', at: [466, 211], pin: [494, 182] },
    ],
  },
  opv: {
    type: '수상함 · 원해 순찰',
    mission: 'OPV는 Offshore Patrol Vessel의 약자예요. 먼바다를 순찰하고 선박의 안전을 확인하거나 수색·구조를 지원해요.',
    design: '구조 작업에는 요청을 주고받는 통신 장비와 작은 배를 바다로 내릴 수 있는 작업 공간이 필요해요.',
    parts: [
      { id: 'aft', at: [431, 137], pin: [482, 206] },
      { id: 'radio', at: [421, 65], pin: [470, 39] },
      { id: 'shell', at: [135, 172], pin: [104, 104] },
    ],
  },
  frigate: {
    type: '수상함 · 해상 호위',
    mission: '호위함은 함정이나 수송선과 함께 항해해요. 주변 선박과 해상 상황을 살피고 필요한 정보를 다른 배와 나눠요.',
    design: '헬기가 이륙하고 착함하는 비행갑판은 평평해야 해요. 접근 경로에 다른 갑판 설비가 들어가지 않도록 배치해요.',
    parts: [
      { id: 'aft', at: [426, 146], pin: [493, 101] },
      { id: 'bridge', at: [200, 104], pin: [145, 65] },
      { id: 'radar', at: [267, 47], pin: [320, 30] },
    ],
  },
  destroyer: {
    type: '수상함 · 함대 운용',
    mission: '구축함은 함대와 함께 넓은 해역을 이동하며 주변을 감시하고 다른 함정과 상황을 공유해요.',
    design: '비행갑판은 헬기가 뜨고 내리는 자리예요. 격납고는 헬기를 해풍에서 보호하고 점검하는 공간이에요.',
    parts: [
      { id: 'aft', at: [443, 136], pin: [509, 109] },
      { id: 'radio', at: [421, 62], pin: [365, 31] },
      { id: 'bulkheads', at: [260, 183], pin: [225, 213] },
    ],
  },
  hds1500: {
    type: '잠수함 · 수중 항해',
    mission: '잠수함은 수면 아래를 이동해요. 물속에서는 소나로 주변의 소리를 듣고 항해에 필요한 정보를 얻어요.',
    design: '압력선체가 물의 압력으로부터 내부를 보호해요. 선체 안은 격벽으로 나눠 사람과 장비가 쓰는 공간을 구분해요.',
    parts: [
      { id: 'radar', at: [125, 158], pin: [86, 108] },
      { id: 'bulkheads', at: [308, 181], pin: [278, 213] },
      { id: 'aft', at: [431, 128], pin: [480, 95] },
    ],
  },
  hds3000: {
    type: '잠수함 · 상부 장비',
    mission: '잠수함은 수면 가까이에서 상부 마스트를 올려 주변을 살피거나 다른 곳과 연락해요. 도면에서 마스트가 모여 있는 부분을 찾아보세요.',
    design: '상부탑은 마스트를 받치는 구조예요. 마스트마다 관측, 통신처럼 맡은 역할이 달라요.',
    parts: [
      { id: 'bridge', at: [247, 99], pin: [351, 114] },
      { id: 'lights', at: [223, 68], pin: [166, 49] },
      { id: 'radio', at: [265, 55], pin: [304, 32] },
    ],
  },
}

export function showShipGuide(parent, shipId) {
  if (parent.querySelector('.ship-guide[open]')) return
  const dialog = document.createElement('dialog')
  dialog.className = 'ship-guide'
  dialog.setAttribute('aria-labelledby', 'ship-guide-title')
  dialog.innerHTML = `
    <header class="guide-header">
      <h2 id="ship-guide-title">함정 도감</h2>
      <form method="dialog"><button class="utility" autofocus>닫기</button></form>
    </header>
    <div class="guide-fleet" role="group" aria-label="살펴볼 함정">
      ${ships.map((ship) => `<button class="utility" type="button" data-guide-choice="${ship.id}" aria-pressed="false"
        style="--entry-tint: ${ship.tint}">${ship.name}</button>`).join('')}
    </div>
    <section class="guide-profile" aria-labelledby="guide-name"></section>`
  parent.append(dialog)
  const profile = dialog.querySelector('.guide-profile')
  const choices = [...dialog.querySelectorAll('[data-guide-choice]')]
  let ship
  let spots
  let diagram
  let partName
  let partRole
  let partButtons

  function showPart(id) {
    const part = spots.find((spot) => spot.id === id)
    paintShipPlan(diagram, ship, { preview: id, cutaway: id === 'bulkheads' })
    const context = diagram.getContext('2d')
    context.save()
    context.scale(diagram.width / planWidth, diagram.height / planHeight)
    for (const { id: key, at, pin } of spots) {
      const ink = id === key ? ship.tint : '#a2c4d2aa'
      stroke(context, [pin, at], ink, id === key ? 2 : 1.2)
      oval(context, ...at, 3.8, 3.8, ink)
    }
    context.restore()
    partName.textContent = part.name
    partRole.textContent = part.role
    for (const button of partButtons) button.setAttribute('aria-pressed', String(button.dataset.guidePart === id))
  }

  function showShip(id) {
    ship = ships.find((entry) => entry.id === id) ?? starterShip
    const story = guide[ship.id]
    spots = story.parts.map((spot) => ({ ...ship.parts.find((part) => part.id === spot.id), ...spot }))
    dialog.style.setProperty('--guide-tint', ship.tint)
    for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.guideChoice === ship.id))
    profile.innerHTML = `
      <div class="guide-copy">
        <p class="guide-type">${story.type}</p>
        <h3 id="guide-name">${ship.name}</h3>
        <p>${story.mission}</p>
      </div>
      <div class="guide-explore">
        <figure class="guide-figure">
          <canvas width="${planWidth * 2}" height="${planHeight * 2}" aria-hidden="true"></canvas>
          <figcaption>게임 도면</figcaption>
          ${spots.map((part, index) => `<button class="guide-pin" type="button" data-guide-part="${part.id}" aria-label="도면 ${index + 1}번 ${part.name}"
            style="--pin-x: ${part.pin[0] / planWidth * 100}%; --pin-y: ${part.pin[1] / planHeight * 100}%"><span>${index + 1}</span></button>`).join('')}
        </figure>
        <div class="guide-parts" role="group" aria-label="주요 구성요소">
          ${spots.map((part, index) => `<button class="utility" type="button" data-guide-part="${part.id}"><b aria-hidden="true">${index + 1}</b>${part.name}</button>`).join('')}
        </div>
        <dl class="guide-part-copy" aria-live="polite" aria-atomic="true"><dt></dt><dd></dd></dl>
      </div>
      <p class="guide-design"><strong>설계 포인트</strong>${story.design}</p>`
    diagram = profile.querySelector('canvas')
    partName = profile.querySelector('dt')
    partRole = profile.querySelector('dd')
    partButtons = [...profile.querySelectorAll('[data-guide-part]')]
    showPart(spots[0].id)
  }

  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    const choice = button?.dataset.guideChoice
    const part = button?.dataset.guidePart
    if (choice && choice !== ship.id) showShip(choice)
    if (part) showPart(part)
  })
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  showShip(shipId)
  dialog.showModal()
}
