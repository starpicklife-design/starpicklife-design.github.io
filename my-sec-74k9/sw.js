/* 🛡️ 나만의 정보보안 · 가벼운 Service Worker
   - 홈 화면 설치 요건(매니페스트 + 아이콘 + fetch 핸들러) 충족
   - 화면은 항상 네트워크 우선 → 고친 내용이 바로 반영됨, 인터넷이 끊기면 캐시된 화면으로 열림
   - 이 폴더(/my-sec-74k9/) 밖의 주소와 다른 사이트 요청은 절대 가로채지 않음
   - 학습 기록(오답·메모)은 localStorage 에만 있고 여기로 오지 않음 */

const CACHE = 'my-sec-74k9-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => { /* 일부 파일이 없어도 설치는 계속 */ })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    try { await self.clients.claim(); } catch (e) {}
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;              /* 외부 요청은 그대로 통과 */
  if (url.pathname.indexOf('/my-sec-74k9/') === -1) return;    /* 이 앱 폴더 밖은 건드리지 않음 */

  /* 화면 열기: 네트워크 우선, 실패하면 캐시된 화면 */
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put('./index.html', fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (e) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) ||
               (await cache.match('./')) ||
               new Response('나만의 정보보안 · 인터넷이 없어 열지 못했어요.', {
                 status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
               });
      }
    })());
    return;
  }

  /* 아이콘·매니페스트 같은 정적 파일: 캐시 우선 */
  if (/\.(png|svg|webp|jpe?g|ico|json|webmanifest)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    })());
  }
});
