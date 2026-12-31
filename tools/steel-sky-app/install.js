// 홈 화면에 설치하는 판에만 들어가는 안내. 게임 코드와는 따로 돈다
(function () {
  if (!('serviceWorker' in navigator)) return
  var bar, ask, done = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  function show(html, ok) {
    if (!bar) { bar = document.createElement('div'); bar.className = 'inst'; bar.setAttribute('role', 'status'); document.body.appendChild(bar) }
    bar.innerHTML = '<p></p><button type="button">' + (ok || '닫기') + '</button>'; bar.querySelector('p').textContent = html
    bar.querySelector('button').onclick = function () { if (ask) { ask.prompt(); ask = null } bar.remove(); bar = null }
  }
  var css = document.createElement('style')
  css.textContent = '.inst{position:fixed;z-index:60;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:520px;margin:auto;display:flex;gap:12px;align-items:center;padding:12px 14px;background:#ece6d2;color:#1b1d15;border-radius:6px;font:500 15px/1.45 "IBM Plex Sans KR",sans-serif}.inst p{flex:1;margin:0}.inst button{min-height:44px;padding:0 16px;border:0;border-radius:4px;background:#1b1d15;color:#fff;font:inherit}body:not([data-screen=title]) .inst{display:none}'
  document.head.appendChild(css)
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; show('휴대폰에 설치하면 인터넷 없이도 바로 켜져요.', '설치') })
  navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready }).then(function () {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist()
    if (ios && !done) show('저장이 끝났어요. 공유 단추를 누르고 "홈 화면에 추가"를 고르면 앱처럼 켜져요.')
  }).catch(function () {})
})()
