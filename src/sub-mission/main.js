import '../styles.css'
import './styles.css'
import { chanceCapacity, chanceHints, chanceShield, equipment, history, owner, stages, stories, themes } from './missions.js'
import { designSummary, stageScore, trialFor } from './review.js'
import { mountRequirements } from './workbenches.js'
import { mountDesign } from './design.js'
import { mountAssembly } from './production.js'
import { mountTrial } from './trial.js'
import { mountCompletedHull } from './crane-art.js'
import { SUB_CLASSES } from '../submarine/classes.js'
import { subSprite } from '../deep-dive/sub-sprite.js'
import { onAction, refresh } from '../ui.js'

const app = document.querySelector('#app')
const guide = document.querySelector('#guide')
const restart = document.querySelector('#restart')
const modules = [mountRequirements, mountDesign, mountAssembly, mountTrial]

const badgeKey = 'sub-mission-badges-v1'
let badges = readBadges()

function readBadges() {
  try {
    const saved = JSON.parse(localStorage.getItem(badgeKey))
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}

function saveBadges() {
  try { localStorage.setItem(badgeKey, JSON.stringify(badges)) } catch {}
}

// 별 평가(퍼즐 게임의 3별 방식): 한 번에 통과 ★★★, 보완 1~2회 ★★, 그 이상 ★
export function starsFor(revisions) {
  return revisions === 0 ? 3 : revisions <= 2 ? 2 : 1
}

export function rankFor(stars) {
  return stars >= 12 ? '수석 설계자' : stars >= 9 ? '책임 설계자' : stars >= 6 ? '설계 엔지니어' : '설계 인턴'
}

const starText = (count, max = 3) => '★'.repeat(count) + '☆'.repeat(max - count)

let run = null
let voyage = 0
let stage = 0
let dispose = () => {}

function moveToTop() {
  window.scrollTo(0, 0)
  app.querySelector('h1')?.focus({ preventScroll: true })
}

function showLaunch() {
  dispose()
  dispose = () => {}
  run = null
  app.dataset.screen = 'launch'
  let selected = null
  let device = null
  app.innerHTML = `
    <section class="launch-hero">
      <div class="launch-copy">
        <p class="overline">잠수함 한 척이 완성되기까지</p>
        <h1 tabindex="-1">설계실에서<br>첫 잠항까지</h1>
        <p>잠수함 설계 다섯 분야 중 하나를 맡아 요구를 정리하고, 링 블록을 조립하고, 잠항 시운전에서 직접 확인하세요.</p>
      </div>
      <canvas class="hero-sub" width="1600" height="712" aria-hidden="true"></canvas>
      <ol class="hero-route" role="list" aria-label="네 가지 미션">
        ${stages.map(({ label }, index) => `<li><span>${index + 1}</span>${label}</li>`).join('')}
      </ol>
    </section>
    <section class="launch-select" aria-labelledby="select-title">
      <div class="select-heading">
        <div><h2 id="select-title">어떤 설계 분야를 맡을까요?</h2><p>한 분야로 네 미션을 이어갑니다. 다섯 분야를 모두 마치면 잠수함 설계팀이 완성돼요.</p></div>
        <span class="team-progress" aria-label="설계팀 도감">설계팀 도감 <b>${Object.keys(badges).length} / ${Object.keys(themes).length}</b>${Object.keys(badges).length === Object.keys(themes).length ? ' · 완성!' : ''}</span>
        <span class="duration">한 판 약 6~8분 목표</span>
      </div>
      <div class="launch-controls"></div>
    </section>
  `
  const controls = app.querySelector('.launch-controls')
  paintHeroSub(app.querySelector('.hero-sub'))

  function paint() {
    refresh(controls, `
      <div class="theme-list" role="group" aria-label="소재 선택">
        ${Object.entries(themes).map(([key, theme]) => `
          <button class="theme-card ${theme.accent}" type="button" data-action="theme" data-key="theme-${key}"
            data-value="${key}" aria-pressed="${selected === key}">
            <span class="theme-art theme-${key}" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="theme-content"><span class="theme-role">${theme.role}설계 ${badges[key] ? `<b class="best-stars" aria-label="최고 별 ${badges[key].stars}개">${starText(Math.round(badges[key].stars / 4))}</b>` : ''}</span><strong>${theme.name}</strong><span>${theme.help}</span></span>
            <span class="theme-arrow" aria-hidden="true">${selected === key ? '✓' : '↗'}</span>
          </button>
        `).join('')}
      </div>
      ${selected === 'electric' ? `
        <div class="equipment-picker"><strong id="equipment-heading">전무장 장비 선택</strong>
          <div class="compact-options" role="group" aria-labelledby="equipment-heading">
            ${Object.entries(equipment).map(([id, item]) => `
              <button type="button" class="choice-button" data-action="device" data-key="device-${id}" data-value="${id}" aria-pressed="${device === id}">${item.name}</button>
            `).join('')}
          </div>
        </div>` : ''}
      <div class="launch-actions">
        <span class="subtle">${selected ? (selected === 'electric' && device ? equipment[device].name : themes[selected].role) : '설계 분야를 선택하세요'}</span>
        <button type="button" class="button primary launch-start" data-action="start" data-key="start"
          ${!selected || (selected === 'electric' && !device) ? 'disabled' : ''}>기본설계 시작 <span aria-hidden="true">→</span></button>
      </div>
    `)
  }
  onAction(controls, ({ action, value }) => {
    if (action === 'theme') {
      selected = value
      paint()
    } else if (action === 'device') {
      device = value
      paint()
    } else {
      start(selected, device)
    }
  })
  paint()
}

function paintHeroSub(canvas) {
  const sprite = subSprite(SUB_CLASSES.k3000, { view: 'hero', width: 1600, height: 712 })
  if (sprite) canvas.getContext('2d').drawImage(sprite.canvas, 0, 0)
  else canvas.hidden = true
}

function start(theme, device) {
  voyage += 1
  run = { theme, device: theme === 'electric' ? device : null, voyage, startedAt: Date.now(), scores: {}, stars: {}, chance: 0, chanceUsed: {} }
  stage = 0
  showStage()
}

function progressMarkup() {
  return `<ol class="stage-track" role="list" aria-label="미션 진행">
    ${stages.map(({ label }, index) => `
      <li data-state="${run[stages[index].id] ? 'done' : index === stage ? 'current' : 'waiting'}" ${index === stage ? 'aria-current="step"' : ''}>
        <span class="stage-number" aria-hidden="true">${run[stages[index].id] ? '✓' : index + 1}</span>
        <strong>${label}</strong>
      </li>`).join('')}
  </ol>`
}

function themeName() {
  return run.device ? `전무장 · ${equipment[run.device].name}` : `${themes[run.theme].role}설계`
}

function updateWorkCard(card) {
  const entries = [
    run.requirements && ['선주 요구', run.requirements.agreed.slice(0, 2).join(' · ')],
    run.design && ['확정 도면', designSummary(run)],
    run.assembly && ['조립 기록', `${run.assembly.orientation} · 정밀 안착 ${run.assembly.precise}/3`],
  ].filter(Boolean)
  card.hidden = entries.length === 0
  card.querySelector('dl').innerHTML = entries.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')
}

function chanceMarkup() {
  return `<button type="button" class="chance-button" data-key="chance" aria-label="사수 찬스. 별 ${chanceCapacity}개로 차요.">
    <span aria-hidden="true">🎓</span> 사수 찬스 <span class="chance-pips" aria-hidden="true">${'<i></i>'.repeat(chanceCapacity)}</span></button>`
}

function refreshChance() {
  const button = app.querySelector('.chance-button')
  if (!button) return
  const current = stages[stage]
  const used = run.chanceUsed[current?.id]
  button.querySelectorAll('.chance-pips i').forEach((pip, index) => { pip.dataset.on = String(index < run.chance) })
  button.dataset.state = used ? 'used' : run.chance >= chanceCapacity ? 'ready' : 'charging'
  button.disabled = Boolean(used) || run.chance < chanceCapacity || Boolean(run[current?.id])
}

function storyMarkup() {
  const story = stories[run.theme]
  return `<aside class="owner-letter" aria-label="선주 사연">
    <span class="letter-stamp" aria-hidden="true">의뢰</span>
    <div><p class="letter-from">${owner.name} · ${story.from}</p>
      <p class="letter-text">“${story.text}”</p>
      <p class="letter-ship">건조 대상: ${owner.ship}</p></div>
  </aside>`
}

function showStage() {
  dispose()
  app.dataset.screen = 'mission'
  const theme = themes[run.theme]
  const current = stages[stage]
  const goals = ['요청 카드를 알맞은 칸에 놓으세요', theme.designTitle, '두 접합판 위에 세 층을 쌓으세요', '잠항 중 두 단서를 모아 사수에게 보고하세요']
  app.innerHTML = `
    <div class="progress-wrap">${progressMarkup()}</div>
    <div class="mission-heading">
      <h1 id="stage-title" tabindex="-1">${goals[stage]}</h1>
      <div class="mission-context">
        <span class="role-tag">${themeName()}</span>
        ${chanceMarkup()}
        <details class="work-card" hidden><summary>작업 카드</summary><dl></dl></details>
      </div>
    </div>
    ${stage === 0 ? storyMarkup() : ''}
    <div id="work-area"></div><div id="completion" hidden></div>
  `
  const root = app.querySelector('#work-area')
  const completion = app.querySelector('#completion')
  const workCard = app.querySelector('.work-card')
  updateWorkCard(workCard)
  const finish = (record, revisions, { title }) => {
    if (run[current.id]) return
    run[current.id] = record
    const counted = run.chanceUsed[current.id] ? Math.max(0, revisions - chanceShield) : revisions
    run.scores[current.id] = stageScore(counted)
    run.stars[current.id] = starsFor(counted)
    run.chance = Math.min(chanceCapacity, run.chance + run.stars[current.id])
    refreshChance()
    updateWorkCard(workCard)
    app.querySelector('.progress-wrap').innerHTML = progressMarkup()
    completion.hidden = false
    const nextLabel = ['상세설계로', '생산설계로', '시운전으로', '인도 기록 보기'][stage]
    completion.innerHTML = `<strong>${title} <span class="stage-stars" aria-label="별 ${run.stars[current.id]}개">${starText(run.stars[current.id])}</span></strong>
      <button type="button" class="button primary">${nextLabel} <span aria-hidden="true">→</span></button>`
    const next = completion.querySelector('button')
    next.addEventListener('click', () => {
      stage += 1
      if (stage === 3 && !run.launched) showCeremony()
      else if (stage < stages.length) showStage()
      else showResult()
    }, { once: true })
    next.focus()
  }
  app.querySelector('.chance-button')?.addEventListener('click', () => {
    if (run.chance < chanceCapacity || run.chanceUsed[current.id] || run[current.id]) return
    run.chance = 0
    run.chanceUsed[current.id] = true
    const hint = current.id === 'design' ? chanceHints.design[run.theme] : chanceHints[current.id]
    const aside = document.createElement('aside')
    aside.className = 'chance-hint'
    aside.setAttribute('role', 'status')
    aside.innerHTML = `<span class="chance-face" aria-hidden="true">사</span><div><strong>사수 찬스 · 이번 단계 보완 ${chanceShield}회까지 감점 없음</strong><p>“${hint}”</p></div>`
    root.before(aside)
    refreshChance()
  })
  dispose = modules[stage]({ root, run, finish }) ?? (() => {})
  refreshChance()
  moveToTop()
}

// 생산설계와 시운전 사이의 진수식: 대모가 손도끼로 진수줄을 끊는 해군 전통을 짧게 체험한다.
function showCeremony() {
  dispose()
  dispose = () => {}
  app.dataset.screen = 'mission'
  const fact = history[(run.voyage - 1) % history.length]
  let cuts = 0
  let timer = 0
  app.innerHTML = `
    <div class="progress-wrap">${progressMarkup()}</div>
    <div class="mission-heading"><h1 id="stage-title" tabindex="-1">진수식 · 처음으로 물에 띄워요</h1>
      <div class="mission-context"><span class="role-tag">${themeName()}</span></div></div>
    <section class="bench launch-bench">
      <div class="launch-stage" data-state="ready">
        <div class="launch-sky" aria-hidden="true"></div>
        <div class="launch-flags" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
        <canvas class="launch-sub" width="1400" height="420" role="img" aria-label="${owner.ship}이 진수대 위에 놓여 있어요"></canvas>
        <div class="launch-cradle" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="launch-rope" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="launch-water" aria-hidden="true"></div>
        <div class="launch-splash" aria-hidden="true"></div>
      </div>
      <p class="launch-note" role="status">대모가 손도끼로 진수줄을 끊으면 함이 처음으로 물에 떠요. 아기의 탯줄을 끊듯 새 함에 생명을 불어넣는다는 뜻이에요. 줄은 세 가닥이에요.</p>
      <div class="bench-actions launch-actions">
        <button type="button" class="button primary" data-action="cut" data-key="cut">🪓 진수줄 끊기 <small>0 / 3</small></button>
      </div>
      <aside class="history-card" hidden>
        <span class="history-year">${fact.year}</span>
        <div><strong>알고 있나요? · 한국 잠수함 이야기</strong><p>${fact.text}</p>
          <p class="history-next">진수는 끝이 아니라 시작이에요. 물에 뜬 뒤 시운전으로 성능을 확인하고, 해군이 인수하는 취역식을 거쳐야 정식 함정이 돼요.</p></div>
      </aside>
    </section>`
  const stageEl = app.querySelector('.launch-stage')
  const canvas = app.querySelector('.launch-sub')
  const sprite = subSprite(SUB_CLASSES.k3000, { view: 'side', width: canvas.width, height: canvas.height })
  if (sprite) canvas.getContext('2d').drawImage(sprite.canvas, 0, 0)
  const actions = app.querySelector('.launch-actions')
  const note = app.querySelector('.launch-note')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const stop = onAction(actions, ({ action }) => {
    if (action === 'cut' && cuts < 3) {
      cuts += 1
      stageEl.dataset.cuts = String(cuts)
      actions.querySelector('small').textContent = `${cuts} / 3`
      if (cuts < 3) {
        note.textContent = cuts === 1 ? '첫 가닥이 끊어졌어요! 한 번 더.' : '마지막 한 가닥!'
        return
      }
      stageEl.dataset.state = 'launching'
      note.textContent = '진수줄이 끊어졌어요! 도크에 바닷물이 차오르며 함이 천천히 떠올라요…'
      actions.innerHTML = ''
      timer = setTimeout(() => {
        stageEl.dataset.state = 'afloat'
        run.launched = true
        note.textContent = `진수 완료! ${owner.ship}이 처음으로 물에 떴어요. 이제 시운전에서 잠항 성능을 확인해요.`
        app.querySelector('.history-card').hidden = false
        actions.innerHTML = '<button type="button" class="button primary" data-action="next" data-key="next">시운전으로 <span aria-hidden="true">→</span></button>'
        actions.querySelector('button').focus()
      }, reduce ? 200 : 2600)
    }
    if (action === 'next') showStage()
  })
  dispose = () => { clearTimeout(timer); stop() }
  moveToTop()
}

function showResult() {
  dispose()
  dispose = () => {}
  app.dataset.screen = 'result'
  const total = Object.values(run.scores).reduce((sum, value) => sum + value, 0)
  const stars = Object.values(run.stars).reduce((sum, value) => sum + value, 0)
  const rank = rankFor(stars)
  const before = badges[run.theme]
  const firstClear = !before
  const calm = Boolean(run.incident?.ok) || Boolean(before?.calm)
  if (!before || stars > before.stars || (stars === before.stars && total > before.total)) badges[run.theme] = { stars, total, rank, calm }
  else badges[run.theme].calm = calm
  saveBadges()
  const teamDone = Object.keys(badges).length
  const teamComplete = teamDone === Object.keys(themes).length
  const seconds = Math.floor((Date.now() - run.startedAt) / 1000)
  const detail = [
    run.requirements.agreed.slice(0, 2).join(' · '),
    designSummary(run),
    `${run.assembly.cards.join(' → ')} · ${run.assembly.orientation} · 정밀 안착 ${run.assembly.precise}/3`,
    `${run.trial.facts.join(' · ')} · ${run.trial.judgment === 'normal' ? '정상' : '이상'} 보고`,
  ]
  const lessons = [
    '선주의 요구를 검토해 충족할 기능과 협의가 더 필요한 조건을 정합니다.',
    themes[run.theme].lesson,
    '원통 링 블록 안에 갑판과 설비를 먼저 앉히는 선행 의장 순서를 정하고, 하중의 균형과 접합부를 확인합니다.',
    trialFor(run).response,
  ]
  app.innerHTML = `
    <div class="progress-wrap">${progressMarkup()}</div>
    <section class="debrief-head">
      <div class="debrief-summary">
        <div><p class="overline">복귀 · 보고 접수</p><h1 tabindex="-1">인도 기록을 완성했어요</h1>
          <p>${themeName()} · ${Math.floor(seconds / 60)}분 ${seconds % 60}초</p></div>
        <div class="score-tile"><span>설계품질</span><strong>${total}<small>%</small></strong><em class="rank-stars" aria-label="별 ${stars}개 / 12">${'★'.repeat(stars)}${'☆'.repeat(12 - stars)}</em><b class="rank-title">${rank}</b></div>
      </div>
      <div class="debrief-badges">
      ${run.incident ? `<div class="incident-medal" data-ok="${run.incident.ok}"><b aria-hidden="true">${run.incident.ok ? '🎖' : '📋'}</b><span>${run.incident.ok ? '침착한 대응 메달' : '돌발 상황 복기'} · ${run.incident.title}</span></div>` : ''}
      <div class="team-banner" role="status">${firstClear ? `새 도감 등록 · ${themes[run.theme].role}설계` : '도감 기록 갱신 확인'} · 설계팀 ${teamDone} / ${Object.keys(themes).length}${teamComplete ? ' · <strong>잠수함 설계팀 완성!</strong>' : ''}</div>
      </div>
      <canvas class="result-sub" width="1600" height="712" aria-hidden="true"></canvas>
      <canvas class="completed-hull" role="img" aria-label="직접 조립한 세 층의 완성 모형. ${run.assembly.orientation}."></canvas>
    </section>
    <section class="bench debrief-record" aria-labelledby="record-title">
      <div class="bench-heading"><h2 id="record-title">나의 작업 일지</h2><span class="context-label">단계별 25점</span></div>
      <ol class="debrief-list">
        ${stages.map(({ id, label }, index) => `<li><span class="record-number" aria-hidden="true">${index + 1}</span>
          <div><strong>${label}</strong><p>${detail[index]}</p><p class="job-lesson">${lessons[index]}</p></div><span class="record-score">${run.scores[id]}점<small>${starText(run.stars[id])}</small></span></li>`).join('')}
      </ol>
      <p class="subtle">보완이 필요했던 검토마다 2점, 단계별 최대 10점까지 반영했습니다.</p>
      <div class="debrief-actions">
        <button class="button secondary" type="button" data-action="different">다른 분야 선택</button>
        <button class="button primary" type="button" data-action="again">같은 분야 다시 플레이</button>
      </div>
    </section>
  `
  onAction(app.querySelector('.debrief-actions'), ({ action }) => {
    if (action === 'again') start(run.theme, run.device)
    else {
      showLaunch()
      moveToTop()
    }
  })
  paintHeroSub(app.querySelector('.result-sub'))
  dispose = mountCompletedHull(app.querySelector('.completed-hull'), run)
  moveToTop()
}

document.querySelector('#guide-control').addEventListener('click', () => guide.showModal())
document.querySelector('#home-control').addEventListener('click', (event) => {
  event.preventDefault()
  if (run && stage < stages.length) {
    restart.returnValue = ''
    restart.showModal()
  } else {
    showLaunch()
    moveToTop()
  }
})
restart.addEventListener('close', () => {
  if (restart.returnValue === 'restart') {
    showLaunch()
    moveToTop()
  }
})

showLaunch()
