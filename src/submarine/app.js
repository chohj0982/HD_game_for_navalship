import './styles.css'
import { LESSONS, SUB_CLASSES } from './classes.js'
import { SubScene } from './scene.js'

const state = { cls: 'n', tail: null, mode: 'dive', bands: false, view: 'hero', panel: 'spec' }

const app = document.querySelector('#app')
app.innerHTML = `
  <canvas id="sub-canvas" aria-label="잠수함 3D 모델, 끌어서 돌리고 두 손가락으로 확대"></canvas>
  <div id="sub-labels" aria-hidden="true"></div>
  <header class="sub-head">
    <p class="eyebrow">수중함 편 · 3D 함형 검토</p>
    <h1 id="sub-title"></h1>
    <p id="sub-tag" class="tag"></p>
  </header>
  <section class="sub-panel" aria-label="함형 설정">
    <div class="row" role="group" aria-label="함급">
      <button data-cls="x">첨단 HDS-X급</button>
      <button data-cls="n">원자력 HDS-N급</button>
      <button data-cls="k3000">3,000톤급 HDS-3000급</button>
      <button data-cls="k1800">1,800톤급 HDS-1800급</button>
    </div>
    <div class="row" role="group" aria-label="선미 타 형식">
      <button data-tail="plus">十자타</button>
      <button data-tail="x">X타</button>
    </div>
    <div class="row" role="group" aria-label="장면">
      <button data-mode="dive">수중 잠항</button>
      <button data-mode="dock">도크 검토</button>
      <button data-mode="compare">나란히 비교</button>
    </div>
    <div class="row views" role="group" aria-label="시점">
      <button data-view="hero">전경</button>
      <button data-view="side">측면</button>
      <button data-view="bow">선수</button>
      <button data-view="stern">선미</button>
      <button data-view="top">위</button>
    </div>
    <div class="row">
      <button data-toggle="bands" aria-pressed="false">구획 보기</button>
      <button data-panel="lessons" aria-pressed="false">3,000톤급에서 배운 점</button>
      <button id="sub-shot" class="accent">고화질 저장</button>
    </div>
    <div id="sub-info" class="info"></div>
    <p class="note">교육용 가상 함정입니다. 공개 기사·백과 수준의 개요만 반영했고, <b>가정</b> 표시 값은 게임 설정입니다.</p>
  </section>
`

const labels = document.querySelector('#sub-labels')
const labelEls = new Map()
function drawLabels(list) {
  const seen = new Set()
  for (const item of list) {
    seen.add(item.key)
    let el = labelEls.get(item.key)
    if (!el) {
      el = document.createElement('span')
      el.className = `sub-label ${item.kind}`
      labels.append(el)
      labelEls.set(item.key, el)
    }
    if (el.textContent !== item.text) el.textContent = item.text
    if (item.color) el.style.setProperty('--c', item.color)
    el.style.transform = `translate(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px) translate(-50%, -100%)`
    el.style.opacity = item.visible ? '1' : '0'
  }
  for (const [key, el] of labelEls) {
    if (!seen.has(key)) {
      el.remove()
      labelEls.delete(key)
    }
  }
}

const canvas = document.querySelector('#sub-canvas')
const scene = new SubScene(canvas, { onLabels: drawLabels })

function render() {
  const cls = SUB_CLASSES[state.cls]
  const tail = state.tail || cls.tail
  const compare = state.mode === 'compare'
  document.body.className = `mode-${state.mode}`
  document.querySelector('#sub-title').textContent = compare ? '함급 4종 비교' : cls.name
  document.querySelector('#sub-tag').textContent = compare ? '1,800톤급부터 첨단까지 같은 축척 · 선수를 맞춰 비교' : cls.tagline
  for (const b of app.querySelectorAll('[data-cls]')) b.setAttribute('aria-pressed', String(b.dataset.cls === state.cls))
  for (const b of app.querySelectorAll('[data-tail]')) {
    b.setAttribute('aria-pressed', String(b.dataset.tail === tail))
    b.disabled = compare
  }
  for (const b of app.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode))
  for (const b of app.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === state.view))
  app.querySelector('[data-toggle="bands"]').setAttribute('aria-pressed', String(state.bands))
  app.querySelector('[data-panel="lessons"]').setAttribute('aria-pressed', String(state.panel === 'lessons'))
  const info = document.querySelector('#sub-info')
  if (state.panel === 'lessons') {
    info.innerHTML = `<ol class="lessons">${LESSONS.map(([h, t]) => `<li><b>${h}</b> ${t}</li>`).join('')}</ol>`
  } else {
    const list = compare ? [SUB_CLASSES.x, SUB_CLASSES.n, SUB_CLASSES.k3000, SUB_CLASSES.k1800] : [cls]
    info.innerHTML = list
      .map(
        (c) => `<dl class="stats"><dt class="cap">${c.short}</dt>${c.stats
          .map(([k, v, assumed]) => `<div><dt>${k}</dt><dd>${v}${assumed ? ' <em>가정</em>' : ''}</dd></div>`)
          .join('')}<div><dt>선미 타</dt><dd>${(compare ? c.tail : tail) === 'x' ? 'X타 · 구동기 4' : '十자타 · 구동기 2'} <em>선택</em></dd></div></dl>`,
      )
      .join('')
  }
}

function apply(rebuild = true) {
  render()
  if (rebuild) scene.setConfig({ cls: state.cls, tail: state.tail, mode: state.mode, bands: state.bands })
}

app.addEventListener('click', (event) => {
  const b = event.target.closest('button')
  if (!b) return
  if (b.dataset.cls) {
    state.cls = b.dataset.cls
    state.tail = null
    if (state.mode === 'compare') state.mode = 'dock'
    apply()
  } else if (b.dataset.tail) {
    state.tail = b.dataset.tail
    apply()
  } else if (b.dataset.mode) {
    state.mode = b.dataset.mode
    apply()
  } else if (b.dataset.view) {
    state.view = b.dataset.view
    scene.view(state.view)
    render()
  } else if (b.dataset.toggle === 'bands') {
    state.bands = !state.bands
    apply()
  } else if (b.dataset.panel) {
    state.panel = state.panel === 'lessons' ? 'spec' : 'lessons'
    render()
  } else if (b.id === 'sub-shot') {
    const url = scene.snapshot(Math.max(2, Math.min(3, 3840 / canvas.clientWidth)))
    const a = document.createElement('a')
    a.href = url
    a.download = `${state.mode === 'compare' ? 'compare' : state.cls}-${state.mode}-${state.view}.png`
    a.click()
  }
})

const params = new URLSearchParams(location.search)
if (SUB_CLASSES[params.get('cls')]) state.cls = params.get('cls')
if (['dive', 'dock', 'compare'].includes(params.get('mode'))) state.mode = params.get('mode')
if (['plus', 'x'].includes(params.get('tail'))) state.tail = params.get('tail')
if (params.get('bands') === '1') state.bands = true
if (params.get('view')) state.view = params.get('view')
scene.lastView = state.view
apply()
if (params.get('still') !== '1') scene.start()
window.__subScene = scene
