const VERSION = 'v10';
// 同じドメイン（foggydock.github.io）の他のアプリとキャッシュの置き場が共通なので、消すのはこの接頭辞の古い版だけにする
const CACHE_PREFIX = 'tetris-';
const CACHE   = CACHE_PREFIX + VERSION;

const url   = path => new URL(path, self.location).toString();
const INDEX = url('index.html');
// 画面と同じ版の部品を使うため、ゲームの計算部分も毎回ネットから最新を取る（古い保存版と混ざると止まる）
const LOGIC = url('game-logic.js');
const ASSETS = ['index.html', 'game-logic.js', 'manifest.json',
                'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].map(url);

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  if (!ASSETS.includes(req.url) && req.url !== url('./')) return;

  const isHTML = req.url === INDEX || req.url === url('./');

  if (isHTML || req.url === LOGIC) {
    const key = isHTML ? INDEX : LOGIC;
    e.respondWith((async () => {
      try {
        const res = await fetch(req.url, { cache: 'reload' });
        if (res && res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)));
        }
        if (!res.ok) return (await (await caches.open(CACHE)).match(key)) || res;
        return res;
      } catch (err) {
        return (await (await caches.open(CACHE)).match(key)) || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const hit = await (await caches.open(CACHE)).match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res && res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)));
    }
    return res;
  })());
});
