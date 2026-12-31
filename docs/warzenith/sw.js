// 워제니스: 한 번 열면 기기에 저장해 두고 인터넷 없이도 켜지게 한다. 1305bef0df9c은 만들 때 바뀐다
const NAME = 'warzenith-VERSION', FILES = ['./', 'fonts.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'fonts/black.woff2', 'fonts/plex-400.woff2', 'fonts/plex-500.woff2', 'fonts/plex-700.woff2']
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('warzenith-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith(caches.open(NAME).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)))
})
