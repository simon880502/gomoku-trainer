const CACHE = 'gomoku-trainer-v13';
const FILES = ['./', 'index.html', 'style.css?v=13', 'app.js?v=13', 'engine.js?v=13', 'games.js?v=13', 'data.js?v=13', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// 先網路後快取：更新後馬上看到新版，離線時用快取
self.addEventListener('fetch', e => {
  // 只處理同源 GET；api.github.com 等外部請求直接走網路，不快取
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
