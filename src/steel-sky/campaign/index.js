// 세계 전면전 화면. startCampaign({ ui, onExit, onBattle, sound }) 하나로 시작한다.
//  onBattle(req) → Promise<{ win, stars, … } | null>. 전투 화면이 ui를 비워도 되고, 끝나면 여기서 다시 그린다. null이면 참모가 대신 싸운다.
import './campaign.css'
import { War, KINDS, KEYS, BLD, BKEYS, SCALE, LEVEL, STAGES, WEEKS, NATIONS_ALL, REGIONS, byCode, count, stageNations, sidesFor, zonesOf, km } from './war.js'
import { WorldMap, COL } from './map.js'
import { request, outcome, known } from './battle.js'

const SAVE = 'steel-sky-war-v1', PREF = 'steel-sky-war-set'
const get = (k) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
const put = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k) } catch { /* 저장소 없음 */ } }
const num = (n) => Math.round(n).toLocaleString('ko-KR'), pct = (x) => `${Math.round(x * 100)}%`
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? a : b) }

export function startCampaign({ ui, onExit, onBattle, sound = () => {} }) {
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
  const S = { screen: 'setup', war: null, sel: null, part: 1, mode: null, order: {}, where: 'front', dlg: null, busy: false, set: { me: 'kr', foe: 'ru', stage: 'duel', scale: 'big', level: 'mid', guard: false, ...get(PREF) }, sides: null }
  if (!byCode[S.set.me]) S.set.me = 'kr'
  if (!byCode[S.set.foe] || S.set.foe === S.set.me) S.set.foe = S.set.me === 'us' ? 'cn' : 'us'
  if (!STAGES[S.set.stage]) S.set.stage = 'duel'
  let root, map, off, dead = false
  const $ = (q, r = root) => r.querySelector(q)
  const W = () => S.war, me = () => S.war.nat[S.war.me], mine = () => me().side

  function mount() {
    off?.abort(); map?.dispose(); off = new AbortController()
    ui.innerHTML = '<section class="war"><canvas class="wmap" tabindex="0" role="application" aria-label="세계 지도. 끌어서 옮기고 두 손가락이나 휠로 확대해요."></canvas><div class="whud"></div></section>'
    root = $('.war', ui); map = new WorldMap($('.wmap'), { onTap: tap, reduce })
    addEventListener('resize', size, { signal: off.signal }); addEventListener('keydown', key, { signal: off.signal })
    size(); draw()
  }
  const wide = () => root.clientWidth > 860
  function size() {
    if (!root) return
    map.resize(root.clientWidth, root.clientHeight); pads()
  }
  function pads() { const p = $('.wside'), w = p && p.offsetWidth < root.clientWidth - 40, set = S.screen === 'setup'; map.pad = [set ? 0 : wide() ? 64 : 96, w && !set ? p.offsetWidth : 0, !w && p ? p.offsetHeight : wide() ? 0 : 76, w && set ? p.offsetWidth : 0] }
  function quit() { dead = true; off.abort(); map.dispose(); ui.innerHTML = ''; onExit?.() }
  const hud = () => $('.whud')
  function draw() { S.screen === 'setup' ? drawSetup() : drawWar() }

  // ---- 시작 화면 ----
  const setSides = () => { const { me: a, foe: b, stage } = S.set, i = byCode[a].i, j = byCode[b].i, set = stageNations(stage, i, j); S.sides = sidesFor(i, j, set); return set }
  function drawSetup() {
    const s = S.set, set = S.sides ? stageNations(s.stage, byCode[s.me].i, byCode[s.foe].i) : setSides(), saved = get(SAVE)
    const opt = (v, not) => { const f = (l) => l.filter((n) => n.code !== not).map((n) => `<option value="${n.code}" ${n.code === v ? 'selected' : ''}>${n.name}</option>`).join(''); const all = [...NATIONS_ALL].sort((a, b) => a.name.localeCompare(b.name, 'ko')); return `<optgroup label="실제 장비 자료가 있는 나라">${f(all.filter((n) => known(n.code)))}</optgroup><optgroup label="다른 나라 (공용 장비)">${f(all.filter((n) => !known(n.code)))}</optgroup>` }
    const seg = (id, o, v) => `<div class="seg" role="group">${Object.entries(o).map(([k, q]) => `<button data-${id}="${k}" aria-pressed="${k === v}">${q.name}</button>`).join('')}</div>`
    const list = [...set].filter((i) => i !== byCode[s.me].i && i !== byCode[s.foe].i).map((i) => NATIONS_ALL[i]).sort((a, b) => b.gdp - a.gdp)
    const old = saved && War.load(saved)
    hud().innerHTML = `<div class="wside setup-war"><header><button data-do="exit">처음으로</button><h2>세계 전면전</h2></header>
      ${old && !old.over ? `<button class="main" data-do="load">이어 하기: ${NATIONS_ALL[old.me].name} 대 ${NATIONS_ALL[old.foe].name}, ${old.week}주차</button>` : ''}
      <div class="pair"><label>우리 나라<select id="w-me">${opt(s.me)}</select></label><label>상대 나라<select id="w-foe">${opt(s.foe, s.me)}</select></label></div>
      <div class="stages">${Object.entries(STAGES).map(([k, q]) => `<button data-stage="${k}" aria-pressed="${k === s.stage}"><b>${q.name}<em>${q.time}</em></b><span>${q.text}</span></button>`).join('')}</div>
      <h4>병력 규모</h4>${seg('scale', SCALE, s.scale)}
      <h4>난이도</h4>${seg('level', LEVEL, s.level)}
      ${s.stage === 'duel' ? '' : `<details ${S.open ? 'open' : ''}><summary>편 가르기 (${list.length}개 나라)</summary><p>공개된 동맹 관계를 기본값으로 둔 가상 설정이에요. 눌러서 바꿔요. 중립국은 전쟁이 이어지면 밀리는 쪽에 붙어요.</p><div class="sides">${list.map((n) => { const v = S.sides.get(n.i); return `<button data-side="${n.i}" class="${v === 0 ? 'us' : v === 1 ? 'them' : ''}">${n.name}<small>${v === 0 ? '우리 편' : v === 1 ? '상대 편' : '중립'}</small></button>` }).join('')}</div></details>`}
      <button class="main start" data-do="start">전쟁 시작</button>
      <small>가상 전쟁이에요. 나라의 힘은 인구와 경제 규모로 어림한 게임용 값이고, 시설 위치도 도시 규모로 정한 가상 배치예요. 지도 자료: Natural Earth, 고도: AWS Terrain Tiles(SRTM, ETOPO1 등).</small></div>`
    map.war = null; map.sel = null; map.mark = null
    const a = byCode[s.me].i, b = byCode[s.foe].i
    map.paint = (id) => { const n = REGIONS[id].nat; return n === a ? [COL.me, 0.68] : n === b ? [COL.foe, 0.64] : !set.has(n) ? ['#0c0f0b', 0.5] : S.sides.get(n) === 0 ? [COL.ally, 0.5] : S.sides.get(n) === 1 ? [COL.them, 0.5] : [COL.none, 0.25] }
    map.dirty = true; pads()
    $('#w-me').onchange = (e) => { s.me = e.target.value; if (s.foe === s.me) s.foe = s.me === 'us' ? 'cn' : 'us'; reset(true) }
    $('#w-foe').onchange = (e) => { s.foe = e.target.value; reset(true) }
    const reset = (go) => { put(PREF, s); setSides(); keepScroll(drawSetup); if (go) frame() }
    hud().onclick = (e) => {
      const b2 = e.target.closest('button'); if (!b2) return; const d = b2.dataset; sound('ui')
      if (d.stage) { s.stage = d.stage; reset(true) } else if (d.scale) { s.scale = d.scale; reset() } else if (d.level) { s.level = d.level; reset() }
      else if (d.side) { const i = +d.side, v = S.sides.get(i); S.sides.set(i, v === 0 ? 1 : v === 1 ? -1 : 0); S.open = true; keepScroll(drawSetup) }
      else if (d.do === 'exit') quit()
      else if (d.do === 'load') begin(old)
      else if (d.do === 'start') begin(new War({ me: byCode[s.me].i, foe: byCode[s.foe].i, stage: s.stage, scale: s.scale, level: s.level, sides: S.sides, seed: Math.floor(Math.random() * 1e6) }), true)
    }
    if (!S.framed) { S.framed = true; frame() }
  }
  function frame() { const s = S.set; if (s.stage === 'world') map.look(REGIONS[capOf(byCode[s.me].i)].lon, 25, map.min); else if (!map.fit([...byCode[s.me].regs, ...byCode[s.foe].regs].filter((r) => REGIONS[r].pop > 0.2 || REGIONS[r].cap), 40)) { const c = REGIONS[capOf(byCode[s.me].i)]; map.look(c.lon, c.lat, map.min * 1.3) } }
  const capOf = (i) => NATIONS_ALL[i].regs.find((r) => REGIONS[r].cap)
  function keepScroll(f) { const y = $('.wside')?.scrollTop ?? 0, sx = $('.wside .wbody')?.scrollTop ?? 0; f(); if ($('.wside')) $('.wside').scrollTop = y; if ($('.wside .wbody')) $('.wside .wbody').scrollTop = sx }

  function begin(w, fresh) {
    S.war = w; S.screen = 'war'; S.sel = null; S.mode = null; S.order = {}; S.dlg = null; map.paint = null; map.war = w; keep(); drawWar(); sound('call')
    const near = w.regs(w.me).filter((r) => [...w.land[r.id], ...w.sea[r.id].map((q) => q.to)].some((q) => w.hostile(mine(), q)))
    map.fit((near.length ? near : w.regs(w.me)).map((r) => r.id).concat(capOf(w.me)), 34)
    if (fresh && !get(PREF)?.seen) { S.set.seen = true; put(PREF, S.set); S.dlg = 'help'; drawDlg() }
  }
  const keep = () => put(SAVE, S.war && !S.war.over ? S.war.dump() : null)

  // ---- 전쟁 화면 ----
  function drawWar() {
    const w = W(), n = me(), o = w.income(w.me), sh = w.share(), sup = o.sup - o.use
    const res = [['병력', n.men, o.men], ['장비', n.gear, o.gear], ['보급', n.sup, sup]]
    hud().innerHTML = `<div class="wtop"><div class="who"><b>${NATIONS_ALL[w.me].name}</b><span>${w.week}주차</span></div>
      <div class="shr" role="img" aria-label="우리 편 땅 ${pct(sh)}"><i style="width:${sh * 100}%"></i><span>우리 편 ${pct(sh)}</span></div>
      <dl>${res.map(([k, v, d]) => `<div class="${k === '보급' && (v < 0 || d < 0) ? 'low' : ''}"><dt>${k}</dt><dd>${num(Math.max(0, v))}<small>${d >= 0 ? '+' : ''}${num(d)}</small></dd></div>`).join('')}</dl>
      <button data-do="menu" aria-label="메뉴">메뉴</button></div>
      <div class="zoom"><button data-do="in" aria-label="확대">+</button><button data-do="out" aria-label="축소">−</button><button data-do="home" aria-label="우리 수도로">★</button></div>
      <div class="wside" hidden></div>
      <nav class="wbar"><button data-do="make">대량 편성</button><button data-do="staff" title="뒤에 있는 부대를 전선으로 보내고, 이길 만한 곳을 공격해요">참모에게 맡기기</button><button class="main" data-do="next">다음 주</button></nav><div class="wdlg" hidden></div><div class="wnews" role="status"></div>`
    hud().onclick = click
    hud().onchange = (e) => { if (e.target.id === 'w-where') S.where = e.target.value === 'front' ? 'front' : +e.target.value; if (e.target.id === 'w-guard') { S.set.guard = e.target.checked; put(PREF, S.set) } }
    drawSide(); drawDlg(); map.dirty = true
  }
  const armyRow = (a, f) => `<ul class="army">${KEYS.filter((k) => a[k]).map((k) => `<li><b>${a[k]}</b><span>${KINDS[k].name}${f && f[k] < a[k] ? `<small>쉬는 중 ${a[k] - f[k]}</small>` : ''}</span></li>`).join('') || '<li><span>부대 없음</span></li>'}</ul>`
  const partSeg = () => `<div class="seg" role="group" aria-label="투입할 양">${[[1, '전부'], [0.67, '3분의 2'], [0.34, '3분의 1']].map(([v, t]) => `<button data-part="${v}" aria-pressed="${S.part === v}">${t}</button>`).join('')}</div>`

  function drawSide() {
    const el = $('.wside'), w = W(); map.sel = S.sel; map.mark = null
    if (S.sel === null) { el.hidden = true; el.innerHTML = ''; pads(); map.dirty = true; return }
    const id = S.sel, r = REGIONS[id], q = w.reg[id], own = NATIONS_ALL[q.own], my = q.own === w.me, side = w.nat[q.own].side, foe = w.hostile(mine(), id)
    const tag = !q.on ? '전장 밖' : my ? '우리 땅' : side < 0 ? '중립' : foe ? '적' : '동맹'
    const head = `<header><h3>${r.name}${r.cap ? '<em>수도</em>' : ''}</h3><span class="tag ${my ? 'us' : foe ? 'them' : ''}">${own.name} · ${tag}</span><button data-do="close" aria-label="닫기">닫기</button></header>`
    let body = ''
    if (!q.on) body = '<p>이번 전쟁에 들어가지 않는 나라예요.</p>'
    else if (S.mode?.k === 'move') {
      const ok = w.route(w.me, S.mode.from); map.mark = [...ok].filter((i) => w.reg[i].own === w.me)
      body = `<p>${josa(REGIONS[S.mode.from].name, '에서', '에서')} 보낼 곳을 지도에서 눌러 주세요. 하얗게 보이는 우리 땅이면 어디든 한 주 만에 가요.</p>${partSeg()}<button data-do="cancel">그만두기</button>`
    } else if (S.mode?.k === 'air') {
      map.mark = w.airTargets(w.me, S.mode.from)
      body = `<p>공습할 적 지역을 눌러 주세요. 부대와 시설을 부수지만 땅을 빼앗지는 못해요. 적 포병·방공과 항공이 많으면 손실이 커요.</p><button data-do="cancel">그만두기</button>`
    } else if (my) {
      const f = w.free(id), can = count(f)
      body = `${q.cut ? '<p class="warn">포위됐어요. 수도와 이어진 길을 뚫지 못하면 부대가 줄어들어요.</p>' : ''}<p class="cap">주둔 ${count(q.army)}/${w.cap(id)}</p>${armyRow(q.army, f)}
        <div class="go"><button data-do="move" ${can ? '' : 'disabled'}>부대 보내기</button><button data-do="air" ${w.airTargets(w.me, id).length ? '' : 'disabled'}>공습</button></div>
        <h4>시설</h4><ul class="bld">${BKEYS.map((b) => { const no = w.canBuild(w.me, id, b); return `<li><div><b>${BLD[b].name}</b><i class="lv" aria-label="${q.bld[b]}단계">${[1, 2, 3].map((k) => `<u class="${k <= q.bld[b] ? 'on' : q.job === b && k === q.bld[b] + 1 ? 'job' : ''}"></u>`).join('')}</i><span>${BLD[b].gives}</span></div><button data-build="${b}" ${no ? `disabled title="${no}"` : ''}>${q.job === b ? '짓는 중' : q.bld[b] >= 3 ? '최고' : `${q.bld[b] ? '키우기' : '짓기'}<small>장비 ${w.bldCost(id, b)}</small>`}</button></li>` }).join('')}</ul>`
    } else if (foe || side < 0) {
      const p = w.plan(w.me, id, S.part), src = w.sources(w.me, id)
      map.mark = src.map((s) => s.from)
      const rough = r.win[2] - r.win[1]
      body = `<p class="cap">${foe ? '적' : '중립국'} 부대 ${count(q.army)} · ${rough > 900 ? '험한 산악' : rough > 350 ? '산과 언덕' : '평지'}${q.bld.base ? ` · 군사기지 ${q.bld.base}단계` : ''}${q.cut ? ' · 포위됨' : ''}</p>${armyRow(q.army)}`
      if (side < 0) body += '<p class="warn">중립국을 공격하면 상대 편으로 참전해요.</p>'
      if (!src.length) body += '<p>아직 닿지 않아요. 맞닿은 땅을 먼저 차지하거나, 바다 건너라면 함대가 있는 항구에서 공격할 수 있어요.</p>'
      else if (!p) body += '<p>둘레에 움직일 수 있는 우리 부대가 없어요. 뒤쪽 부대를 보내 두고 다음 주에 공격하세요.</p>'
      else {
        const low = p.ratio < 0.4
        body += `<h4>공격 부대 ${count(p.sum)}</h4><p class="from">${p.list.map((s) => `${REGIONS[s.from].name}${s.sea ? '(바다로)' : ''}`).join(', ')}</p>${partSeg()}
          <div class="odds ${p.odds > 0.65 ? 'good' : p.odds < 0.35 ? 'bad' : ''}"><span>승산 ${pct(Math.min(0.99, Math.max(0.01, p.odds)))}</span><i style="width:${p.odds * 100}%"></i></div>
          <div class="go">${onBattle ? `<button class="main" data-do="direct" ${low ? 'disabled' : ''}>직접 지휘 (3D 전투)</button>` : ''}<button data-do="auto" ${onBattle ? '' : 'class="main"'}>바로 결과 보기</button></div>${low && onBattle ? '<small>병력이 너무 모자라 직접 지휘할 수 없어요.</small>' : onBattle ? '<small>직접 지휘해 이기면 승산과 관계없이 땅을 얻고, 별이 많을수록 손실이 줄어요.</small>' : ''}`
      }
    } else body = `<p>동맹이 지키는 땅이에요. 우리 부대가 지나갈 수 있어요.</p>${armyRow(q.army)}`
    el.innerHTML = `${head}<div class="wbody">${body}</div>`; el.hidden = false; pads(); map.dirty = true
  }

  function drawDlg() {
    const el = $('.wdlg'), w = W(), d = S.dlg; el.hidden = !d; if (d) $('.wnews').classList.remove('on'); if (!d) { el.innerHTML = ''; return }
    let h = ''
    if (d === 'make') {
      const inc = w.income(w.me), n = me(), O = S.order; let men = 0, gear = 0; const use = { camp: 0, plant: 0 }
      for (const k of KEYS) { const c = O[k] ?? 0; men += c * KINDS[k].men; gear += c * KINDS[k].gear; use[KINDS[k].by] += c }
      const left = (k) => { const q = KINDS[k]; return w.canMake(w.me, k, inc) ? Math.max(0, Math.floor(Math.min((n.men - men) / q.men, (n.gear - gear) / q.gear, inc[q.by] - n.made[q.by] - use[q.by]))) : 0 }
      const total = KEYS.reduce((a, k) => a + (O[k] ?? 0), 0), all = w.regs(w.me).reduce((a, r) => { for (const k of KEYS) a[k] = (a[k] ?? 0) + r.army[k]; return a }, {})
      h = `<header><h3>대량 편성</h3><button data-do="shut">닫기</button></header>
        <p class="cap">남은 병력 ${num(n.men - men)} · 장비 ${num(n.gear - gear)} · 훈련소 한도 ${use.camp + n.made.camp}/${inc.camp} · 군수공장 한도 ${use.plant + n.made.plant}/${inc.plant}</p>
        <ul class="mk">${KEYS.map((k) => { const l = left(k), c = O[k] ?? 0; return `<li><div><b>${KINDS[k].name}</b><span>병력 ${KINDS[k].men}, 장비 ${KINDS[k].gear} · 보유 ${all[k]}</span></div><button data-add="${k}" data-n="-5" ${c ? '' : 'disabled'} aria-label="${KINDS[k].name} 5 줄이기">−5</button><output>${c}</output><button data-add="${k}" data-n="5" ${l ? '' : 'disabled'} aria-label="${KINDS[k].name} 5 늘리기">+5</button><button data-add="${k}" data-n="9999" ${l ? '' : 'disabled'} aria-label="${KINDS[k].name} 최대로">최대</button></li>` }).join('')}</ul>
        <label>배치<select id="w-where"><option value="front">전선에 나눠 배치</option>${w.regs(w.me).map((r) => `<option value="${r.id}" ${S.where === r.id ? 'selected' : ''}>${REGIONS[r.id].name}</option>`).join('')}</select></label>
        <div class="go"><button data-do="even">고르게 가득 채우기</button><button class="main" data-do="order" ${total ? '' : 'disabled'}>${total ? `${total}개 부대 편성` : '편성할 수를 정하세요'}</button></div>
        <small>새 부대는 다음 주부터 싸워요. 항공은 군사기지가 있는 곳, 함대는 군사기지가 있는 항구에 배치돼요. 한도는 훈련소와 군수공장을 키우면 늘어요.</small>`
    } else if (d === 'menu') {
      h = `<header><h3>메뉴</h3><button data-do="shut">닫기</button></header><label class="tick"><input type="checkbox" id="w-guard" ${S.set.guard ? 'checked' : ''} ${onBattle ? '' : 'disabled'}>큰 방어전은 직접 지휘할지 물어보기</label>
        <h4>소식</h4><ul class="news">${w.log.slice(-14).reverse().map((l) => `<li class="${l.tone}"><button data-at="${l.at ?? ''}"><small>${l.week}주차</small>${l.text}</button></li>`).join('') || '<li>아직 소식이 없어요.</li>'}</ul>
        <div class="go"><button data-do="help">하는 법</button><button data-do="give">새 전쟁 고르기</button><button data-do="exit">저장하고 나가기</button></div>`
    } else if (d === 'help') {
      h = `<header><h3>하는 법</h3><button data-do="shut">닫기</button></header><ol class="how"><li><b>붉은 땅을 눌러 공격하세요.</b> 맞닿은 우리 부대가 함께 나서고 승산이 나와요. 3D 전투로 직접 지휘할 수도 있어요.</li><li><b>대량 편성으로 한꺼번에 뽑으세요.</b> 훈련소는 보병, 군수공장은 기갑·포병·항공·함대의 한도를 늘려요.</li><li><b>우리 땅을 눌러 시설을 키우세요.</b> 보급창이 모자라면 보급이 바닥나 부대가 약해져요.</li><li><b>다음 주를 누르면</b> 모든 나라가 움직여요. 바쁘면 참모에게 맡기세요.</li></ol>
        <p>${w.stage === 'duel' ? '상대 수도를 잡고 본토의 절반 넘게 차지하면 이겨요.' : '상대 나라를 항복시키고 상대 편을 절반 아래로 줄이면 이겨요.'} ${WEEKS}주가 지나면 휴전하고, 우리 편 땅이 처음보다 넓어졌는지로 승패를 가려요. 우리 수도와 본토 절반을 잃으면 져요.</p><button class="main" data-do="shut">시작하기</button>`
    } else if (d.k === 'guard') {
      const p = d.p
      h = `<h3>${REGIONS[p.to].name} 방어전</h3><p>${NATIONS_ALL[p.i].name} 부대 ${count(p.sum)}개가 우리 부대 ${count(w.reg[p.to].army)}개를 공격해요. 지킬 가능성은 ${pct(1 - p.odds)}예요.</p><div class="go"><button class="main" data-do="guard-yes">직접 지휘</button><button data-do="guard-no">참모에게 맡기기</button></div>`
    } else if (d.k === 'end') {
      const win = w.over === 'win', out = w.nat.filter((n) => n.out).length
      h = `<h2>${win ? '전쟁에서 이겼어요' : '전쟁에서 졌어요'}</h2><p>${win ? (w.nat[w.foe].out ? `${josa(NATIONS_ALL[w.foe].name, '이', '가')} 항복했어요.` : '휴전할 때까지 우리 편 땅을 지키고 넓혔어요.') : me().out ? '수도와 본토 절반을 잃었어요. 국경 군사기지와 보급창을 먼저 키우고, 이길 만한 곳부터 공격해 보세요.' : '휴전할 때 우리 편 땅이 처음보다 줄었어요. 수도와 보급창이 있는 지역부터 노려 보세요.'}</p><dl class="sum"><div><dt>걸린 시간</dt><dd>${w.week}주</dd></div><div><dt>우리 땅</dt><dd>${w.regs(w.me).length}곳</dd></div><div><dt>항복한 나라</dt><dd>${out}</dd></div></dl><div class="go"><button class="main" data-do="give">새 전쟁 고르기</button><button data-do="shut">지도 둘러보기</button><button data-do="exit">나가기</button></div>`
    }
    el.innerHTML = `<div role="dialog" aria-modal="true">${h}</div>`; $('.main:not(:disabled),button', el)?.focus({ preventScroll: true })
  }

  // ---- 조작 ----
  function tap(id) {
    if (S.screen !== 'war' || S.busy || S.dlg) return
    const w = W()
    if (S.mode && id !== null) {
      const { k, from } = S.mode
      if (k === 'move' && w.reg[id].own === w.me && id !== from) { const f = w.free(from), t = {}; for (const q of KEYS) t[q] = Math.round(f[q] * S.part); const n = w.route(w.me, from).has(id) ? w.move(w.me, from, id, t) : 0; S.mode = null; S.sel = id; flush(); news(n ? `${REGIONS[id].name}에 ${n}개 부대를 보냈어요. 다음 주부터 움직일 수 있어요.` : '그곳으로 이어진 길이 없어요.'); refresh(); return }
      if (k === 'air' && w.hostile(mine(), id)) { const r = w.strike(w.me, from, id); if (r) { S.mode = null; S.sel = id; flush(); sound('boom'); news(`${REGIONS[id].name} 공습: 적 ${r.kill}개 부대 격파${r.hit ? `, ${BLD[r.hit].name} 파괴` : ''}, 우리 항공 ${r.lost}개 손실`); refresh() } else news('항공 부대가 닿지 않는 곳이에요.'); return }
    }
    S.mode = null; S.sel = id; sound('ui'); drawSide()
    if (id !== null && !wide()) { const [, y] = map.to(...pt(id)); if (y > map.h - map.pad[2] - 30 || y < map.pad[0]) map.look(REGIONS[id].lon, REGIONS[id].lat, map.z, 300) }
  }
  const pt = (id) => { const c = map.chips.find((q) => q.id === id); return c ? [(c.x - map.w / 2) / map.z + map.x, (c.y - map.h / 2) / map.z + map.y] : [map.x, map.y] }
  const refresh = () => { keep(); const open = S.dlg; drawWar(); if (open) drawDlg() }
  const flush = () => { map.play(W().fx); W().fx = [] }
  let newsT = 0
  function news(text) { const n = $('.wnews'); if (!n) return; n.textContent = text; n.classList.add('on'); clearTimeout(newsT); newsT = setTimeout(() => n.classList.remove('on'), 3600) }
  const over = () => { if (W().over && !S.ended) { S.ended = true; keep(); S.dlg = { k: 'end' }; sound(W().over === 'win' ? 'win' : 'lose'); drawWar() } }

  async function click(e) {
    if (e.target.classList.contains('wdlg') && typeof S.dlg === 'string') { S.dlg = null; return drawDlg() }
    const b = e.target.closest('button'); if (!b || b.disabled) return
    const d = b.dataset, w = W(); if (S.busy && !String(d.do).startsWith('guard')) return
    sound('ui')
    if (d.part) { S.part = +d.part; return keepScroll(drawSide) }
    if (d.build) { if (w.build(w.me, S.sel, d.build)) news(`${REGIONS[S.sel].name}에 ${josa(BLD[d.build].name, '을', '를')} 짓기 시작했어요. 다음 주에 완성돼요.`); keep(); const y = $('.wbody').scrollTop; drawWar(); $('.wbody').scrollTop = y; return }
    if (d.add) { const k = d.add, n = me(), inc = w.income(w.me), O = S.order; let m = 0, g = 0; const u = { camp: 0, plant: 0 }; for (const q of KEYS) if (q !== k) { m += (O[q] ?? 0) * KINDS[q].men; g += (O[q] ?? 0) * KINDS[q].gear; u[KINDS[q].by] += O[q] ?? 0 } const q = KINDS[k], max = Math.max(0, Math.floor(Math.min((n.men - m) / q.men, (n.gear - g) / q.gear, inc[q.by] - n.made[q.by] - u[q.by]))); O[k] = Math.max(0, Math.min(max, (O[k] ?? 0) + +d.n)); const at = `[data-add="${k}"][data-n="${d.n}"]`; drawDlg(); $(at)?.focus({ preventScroll: true }); return }
    if (d.at !== undefined) { if (d.at) { S.dlg = null; S.sel = +d.at; drawWar(); map.look(REGIONS[S.sel].lon, REGIONS[S.sel].lat, Math.max(map.z, 14)) } return }
    switch (d.do) {
      case 'close': S.sel = null; S.mode = null; return drawSide()
      case 'cancel': S.mode = null; return drawSide()
      case 'move': case 'air': S.mode = { k: d.do, from: S.sel }; return drawSide()
      case 'in': return map.zoom(1.5)
      case 'out': return map.zoom(1 / 1.5)
      case 'home': { const c = REGIONS[capOf(w.me)]; return map.look(c.lon, c.lat, Math.max(map.z, 16)) }
      case 'make': case 'menu': case 'help': if (d.do === 'make') S.where = S.sel !== null && w.reg[S.sel].own === w.me ? S.where : 'front'; S.dlg = d.do; return drawDlg()
      case 'shut': S.dlg = null; return drawDlg()
      case 'even': S.order = w.even(w.me); return drawDlg()
      case 'order': { const n = w.make(w.me, S.order, S.where); S.order = {}; S.dlg = null; refresh(); return news(`${n}개 부대를 편성했어요. 다음 주부터 싸울 수 있어요.`) }
      case 'auto': return attack(false)
      case 'direct': return attack(true)
      case 'staff': return staff()
      case 'next': return next()
      case 'give': S.war = null; S.ended = false; S.screen = 'setup'; S.dlg = null; S.framed = false; S.sides = null; put(SAVE, null); return drawSetup()
      case 'exit': keep(); return quit()
      case 'guard-yes': case 'guard-no': { const f = S.ask; S.ask = null; S.dlg = null; drawDlg(); return f?.(d.do === 'guard-yes') }
    }
  }
  function key(e) { if (e.key === 'Escape' && S.screen === 'war') { if (typeof S.dlg === 'string') { S.dlg = null; drawDlg() } else if (S.mode) { S.mode = null; drawSide() } else if (S.sel !== null) { S.sel = null; drawSide() } } }

  /** 3D 전투를 치르고 돌아와 화면을 다시 만든다 */
  async function direct(p) {
    let req = null, res = null
    const v = { x: map.x, y: map.y, z: map.z }
    try { req = await request(W(), p); keep(); res = await onBattle(req) } catch (e) { console.error(e) }
    if (dead) return undefined
    mount(); map.war = W(); Object.assign(map, v); map.clamp(); drawWar()
    if (!res) news('전투를 끝내지 않아 참모가 대신 싸웠어요.')
    return outcome(req, res)
  }
  function report(o) { const l = count(o.lossA), d = count(o.lossD), nm = REGIONS[o.to].name; return o.i === W().me ? (o.win ? `${josa(nm, '을', '를')} 차지했어요. 우리 손실 ${l}, 적 손실 ${d}` : `${nm} 공격에 실패했어요. 우리 손실 ${l}, 적 손실 ${d}`) : o.win ? `${josa(nm, '을', '를')} 빼앗겼어요. 우리 손실 ${d}` : `${josa(nm, '을', '를')} 지켰어요. 적 손실 ${l}` }
  async function attack(hand) {
    const w = W(), p = w.plan(w.me, S.sel, S.part); if (!p) return
    S.busy = true; const r = hand ? await direct(p) : null; if (r === undefined) return
    const o = w.fight(p, r); S.busy = false; flush(); sound(o.win ? 'win' : 'boom'); S.mode = null; refresh(); news(report(o)); over()
  }
  function staff() {
    const w = W(), n0 = w.log.length, u = w.regs(w.me).length
    for (const _ of w.act(w.me)) { /* 우리 차례에는 물어볼 싸움이 없다 */ }
    flush(); refresh(); const g = w.regs(w.me).length - u, f = w.log.slice(n0).filter((l) => / 공격 실패/.test(l.text)).length
    news(g || f ? `참모 보고: 새로 차지한 땅 ${Math.max(0, g)}곳${f ? `, 실패한 공격 ${f}번` : ''}` : '참모 보고: 부대를 전선으로 옮기고 새로 편성했어요. 지금은 이길 만한 공격이 없어요.'); over()
  }
  async function next() {
    const w = W(); S.busy = true; S.sel = null; S.mode = null; drawSide(); const n0 = w.log.length, it = w.endWeek(); let q = it.next()
    while (!q.done) {
      const p = q.value; let r = null
      if (S.set.guard && onBattle && p.ratio > 0.55 && p.ratio < 2.6 && count(w.reg[p.to].army) >= 3) { map.look(REGIONS[p.to].lon, REGIONS[p.to].lat, Math.max(map.z, 14)); S.dlg = { k: 'guard', p }; drawDlg(); if (await new Promise((ok) => { S.ask = ok })) { r = await direct(p); if (r === undefined) return } }
      q = it.next(r)
    }
    if (dead) return
    S.busy = false; flush(); refresh()
    const l = w.log.slice(n0), big = l.filter((x) => x.big), bad = l.filter((x) => !x.big && x.tone === 'bad'), good = l.filter((x) => !x.big && x.tone === 'good')
    news([...big.slice(0, 2).map((x) => x.text), bad.length ? `${bad[0].text}${bad.length > 1 ? ` 외 ${bad.length - 1}건` : ''}` : good.length ? `${good[0].text}${good.length > 1 ? ` 외 ${good.length - 1}건` : ''}` : ''].filter(Boolean).join(' · ') || `${w.week}주차가 됐어요. 조용한 한 주였어요.`); over()
  }

  mount()
  return { resize: size, dispose: quit, state: S, get map() { return map } }
}
