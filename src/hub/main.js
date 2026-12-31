// 함정사업부 게임 센터: 수상함 편(공동개발자)과 잠수함 편 게임을 한 화면에서 고르고, 통합 기록을 보여 준다.
import './styles.css'
import shipyard from '../assets/shipyard.webp'
import { SUB_CLASSES } from '../submarine/classes.js'
import { subSprite } from '../deep-dive/sub-sprite.js'
import { readProfile } from './profile.js'

const games = {
  surface: [
    { href: './index.html', title: '첫 출항까지', kind: '네 단계 직무 체험', text: '선주 요구 → 도면 퍼즐 → 크레인 블록 탑재 → 시운전 보고까지 한 척을 완성해요.', time: '6~8분' },
    { href: './shipyard.html', title: '조선소 블록 탑재', kind: '3D 조선소 · 블록에서 출항까지', text: '블록에 장비를 미리 넣고, 골리앗 크레인으로 블록을 뒤집어 도크에 쌓은 뒤 진수·안벽의장까지 한 척을 완성해요.', time: '4~6분' },
    { href: './dock-jump.html', title: '도크 점프', kind: '조선소 타임어택', text: '두 번의 점프로 조선소를 가로질러 작업물을 전달하고, 모은 부품으로 함정을 꾸며요.', time: '1분' },
  ],
  sub: [
    { href: './sub-mission.html', title: '첫 잠항까지', kind: '잠수함 설계 5개 분야', text: '선체·종합·전무장·기장·선장설계 중 하나를 맡아 링 블록 조립과 잠항 시운전까지 가요.', time: '6~8분' },
    { href: './deep-dive.html', title: '딥 다이브', kind: '잠항 러너 + 작전 시뮬레이터', text: '변온층과 탐지음을 피해 잠항하고, 직접 꾸민 잠수함으로 정찰 작전을 펼쳐요.', time: '1~5분' },
    { href: './submarine.html', title: '3D 잠수함 도크', kind: '3D 함형 관찰', text: '가상 HDS급 잠수함을 수중·도크·구획 보기로 돌려 보며 선체 구조를 살펴요.', time: '자유' },
    { href: './seafloor.html', title: '한반도 해저지형 지도', kind: '게임 맵 원본 · 2D/3D', text: '얕은 황해부터 7,000m 해구까지, 다섯 바다의 해저지형과 단면을 보고 실제 해역 작전으로 이어가요.', time: '자유' },
  ],
}

const fmt = (seconds) => (seconds === null ? '—' : `${seconds.toFixed(2)}초`)

function chips(have, total, empty) {
  const filled = have.map((name) => `<li class="chip on">${name}</li>`)
  const blank = Array.from({ length: Math.max(0, total - have.length) }, () => `<li class="chip">${empty}</li>`)
  return `<ul class="chips">${[...filled, ...blank].join('')}</ul>`
}

function card(game, side) {
  return `<a class="game-card ${side}" href="${game.href}">
    <span class="game-kind">${game.kind}</span>
    <strong>${game.title}</strong>
    <span class="game-text">${game.text}</span>
    <span class="game-foot"><em>${game.time}</em><b aria-hidden="true">→</b></span>
  </a>`
}

function render() {
  const p = readProfile(window.localStorage)
  const percent = Math.round(p.points / p.maxPoints * 100)
  const toNext = p.nextRank ? `다음 직급 <b>${p.nextRank.name}</b>까지 ${p.nextRank.at - p.points}점` : '최고 직급 달성!'
  document.querySelector('#hub').innerHTML = `
    <header class="hub-top">
      <span class="hub-brand"><i aria-hidden="true"></i>함정사업부 <strong>게임 센터</strong></span>
      <span class="hub-rank" aria-label="현재 직급">${p.rank}</span>
    </header>
    <section class="hub-hero" aria-labelledby="hub-title">
      <h1 id="hub-title">어떤 함정을 만들어 볼까요?</h1>
      <p>물 위를 지키는 수상함, 물속을 지키는 잠수함. 설계실에서 시운전까지, 두 길 모두 같은 기록에 쌓여요.</p>
    </section>
    <section class="hub-fleet hub-start" aria-labelledby="start-title">
      <a class="game-card fleet" href="./flash-intern.html">
        <span class="game-kind">처음이라면 여기부터 · 대학생 직무 체험</span>
        <strong id="start-title">번개 인턴십</strong>
        <span class="game-text">5초짜리 미니게임 12개로 기본설계부터 시운전까지 9개 직무를 맛보고, 나에게 맞는 직무 유형과 수료증을 받아요.</span>
        <span class="game-foot"><em>약 2분</em><b aria-hidden="true">→</b></span>
      </a>
    </section>
    <section class="hub-split">
      <article class="side surface" style="--photo: url(${shipyard})" aria-labelledby="surface-title">
        <div class="side-head">
          <span class="side-tag">수상함 편</span>
          <h2 id="surface-title">물 위에서 바다를 지키는 배</h2>
          <p>함교·마스트·레이더가 높이 서고, 헬기 갑판과 함포를 갖춘 수상함을 블록부터 쌓아 올려요.</p>
        </div>
        <div class="cards">${games.surface.map((game) => card(game, 'surface')).join('')}</div>
      </article>
      <article class="side sub" aria-labelledby="sub-title">
        <canvas class="side-sub" width="1600" height="712" aria-hidden="true"></canvas>
        <div class="side-head">
          <span class="side-tag">잠수함 편</span>
          <h2 id="sub-title">물속에서 조용히 지키는 배</h2>
          <p>둥근 압력선체가 수압을 견디고, 축전지로 조용히 움직여요. 소리를 줄이는 것이 설계의 핵심이에요.</p>
        </div>
        <div class="cards">${games.sub.map((game) => card(game, 'sub')).join('')}</div>
      </article>
    </section>
    <section class="hub-fleet" aria-labelledby="fleet-title">
      <a class="game-card fleet" href="./fleet-ops.html">
        <span class="game-kind">수상함 + 잠수함 함대 · 3D 전략 시뮬레이션</span>
        <strong id="fleet-title">오션 커맨드</strong>
        <span class="game-text">구축함·호위함·잠수함을 예산 안에서 설계해 한 함대로 묶고, 가상 해역 '청해'의 5장 캠페인을 턴제로 지휘해요.</span>
        <span class="game-foot"><em>3~8분</em><b aria-hidden="true">→</b></span>
      </a>
    </section>
    <section class="hub-fleet" aria-labelledby="steel-title">
      <a class="game-card fleet" href="./steel-sky.html">
        <span class="game-kind">육상 + 공중 + 우주 정찰 · 3D 실시간 전략</span>
        <strong id="steel-title">강철과 하늘</strong>
        <span class="game-text">전 세계 전차·항공기·항공모함과 정찰위성을 지휘해 세계 전면전 지도를 누비고, 부대를 직접 조종해 전장에 뛰어들어요.</span>
        <span class="game-foot"><em>2분~</em><b aria-hidden="true">→</b></span>
      </a>
    </section>
    <section class="hub-archive" aria-labelledby="archive-title">
      <h2 id="archive-title">이전 시제품 보관함</h2>
      <p>처음 기획 단계에서 만든 시제품이에요. 지금 게임들의 출발점이라 함께 보관해요.</p>
      <div class="archive-links">
        <a href="./legacy/pipe-trial.html"><strong>내 배 만들기 · 배관 시제품</strong><span>세면실 급수·밸브 점검구 요구에서 시운전 보고까지 (첫 인계 시제품)</span></a>
        <a href="./legacy/overhaul.html"><strong>함정사업부 직무 탐험 · 창정비</strong><span>설계·생산·품질 미션과 3D 함정 업그레이드 슬롯 창정비 미션</span></a>
      </div>
    </section>
    <section class="hub-compare" aria-labelledby="compare-title">
      <h2 id="compare-title">수상함과 잠수함, 무엇이 다를까요?</h2>
      <div class="compare-grid" role="table" aria-label="수상함과 잠수함 비교">
        <div role="row" class="compare-head"><span role="columnheader">구분</span><span role="columnheader">수상함</span><span role="columnheader">잠수함</span></div>
        <div role="row"><span role="rowheader">선체</span><span role="cell">물 위에 뜨는 형태, 파도를 가르는 날렵한 선수</span><span role="cell">수압을 견디는 원통형 압력선체와 둥근 선수</span></div>
        <div role="row"><span role="rowheader">균형</span><span role="cell">수면 위 복원성(옆으로 기울었다 돌아오는 힘)</span><span role="cell">물속 트림·중성 부력을 탱크로 맞춤</span></div>
        <div role="row"><span role="rowheader">눈과 귀</span><span role="cell">높은 마스트의 레이더</span><span role="cell">선수 소나로 소리를 들음, 잠망경은 수면 가까이에서만</span></div>
        <div role="row"><span role="rowheader">생산</span><span role="cell">평평한 블록을 도크에서 쌓아 탑재</span><span role="cell">원통 링 블록 안에 설비를 먼저 앉히고 이어 붙임</span></div>
        <div role="row"><span role="rowheader">시운전</span><span role="cell">속력·조종·장비 시험</span><span role="cell">잠항·부상, 심도 유지, 소음(정숙성) 시험</span></div>
      </div>
    </section>
    <section class="hub-profile" aria-labelledby="profile-title">
      <div class="profile-head">
        <h2 id="profile-title">나의 함정 기록</h2>
        <span>${p.points} / ${p.maxPoints}점 · ${toNext}</span>
      </div>
      <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${p.maxPoints}" aria-valuenow="${p.points}" aria-label="통합 진행도"><i style="width: ${percent}%"></i></div>
      <div class="collections">
        <div class="collection"><h3>수상함 컬렉션 <small>${p.surface.have.length} / ${p.surface.total}</small></h3>${chips(p.surface.have, p.surface.total, '도크 점프에서 완성')}</div>
        <div class="collection"><h3>잠수함 컬렉션 <small>${p.subs.have.length} / ${p.subs.total}</small></h3>${chips(p.subs.have, p.subs.total, '딥 다이브에서 완성')}</div>
        <div class="collection"><h3>잠수함 설계팀 <small>${p.team.have.length} / ${p.team.total} · ★${p.team.stars}${p.team.calm ? ` · 🎖${p.team.calm}` : ''}</small></h3>${chips(p.team.have, p.team.total, '첫 잠항까지에서 합류')}</div>
      </div>
      <div class="records">
        <div><h3>도크 점프 최고 기록</h3><ul>${p.dockTimes.map(({ title, time, target }) => `<li><span>${title}</span><b class="${time !== null && time <= target ? 'beat' : ''}">${fmt(time)}</b></li>`).join('')}</ul></div>
        <div><h3>딥 다이브 최고 기록</h3><ul>${p.diveTimes.map(({ title, time, target }) => `<li><span>${title}</span><b class="${time !== null && time <= target ? 'beat' : ''}">${fmt(time)}</b></li>`).join('')}</ul></div>
      </div>
      <p class="score-rule">컬렉션 1척·설계 분야 1개마다 2점, 코스 완주 1점, 목표 기록 달성·침착한 대응 메달 1점이 더해져요. 기록은 이 기기의 브라우저에만 저장돼요.</p>
    </section>
    <footer class="hub-foot">채용·홍보용 가상 직무 체험 · 함명과 수치는 모두 게임용 가정이며 실제 함정 제원이 아니에요.</footer>
  `
  const canvas = document.querySelector('.side-sub')
  const sprite = subSprite(SUB_CLASSES.x, { view: 'hero', width: canvas.width, height: canvas.height, fov: 30 })
  if (sprite) canvas.getContext('2d').drawImage(sprite.canvas, 0, 0)
  else canvas.hidden = true
}

render()
window.addEventListener('pageshow', (event) => { if (event.persisted) render() })
