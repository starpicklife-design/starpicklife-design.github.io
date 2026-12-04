/* 그림 짝 맞추기 (Wagle Picture Match) · 가벼운 Service Worker
   - 홈 화면 설치 요건 충족 + 인터넷이 끊겨도 게임 껍데기만 열리도록 캐시
   - 외부(다른 사이트·날씨 API) 요청은 절대 가로채지 않음 · 개인정보 0%
   - 화면(index.html)은 항상 네트워크 우선 → 새 버전이 바로 반영됨 */

const CACHE = 'wagle-match-v2';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

/* 카드 그림(3D 캐릭터) — 오프라인에서도 그림이 그대로 보이도록 미리 담아 둡니다 */
const CARDS = [
  './assets/mimi.webp',
  './assets/theo.webp',
  './assets/temi.webp',
  './assets/wattmic.webp',
  './assets/fireric.webp',
  './assets/rescuedic.webp',
  './assets/dandy.webp',
  './assets/polar.webp',
  './assets/acorn.webp',
  './assets/lamb.webp'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(
        SHELL.concat(CARDS).map((url) => cache.add(url).catch(() => {}))
      ))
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
  if (url.origin !== self.location.origin) return; // 외부 요청은 그대로 통과

  // 화면 열기: 네트워크 우선, 실패하면 캐시된 화면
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
               new Response('그림 짝 맞추기 · 인터넷이 없어 게임을 열지 못했어요. / Picture Match · offline, the game could not be opened.', {
                 status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
               });
      }
    })());
    return;
  }

  // 아이콘·매니페스트 같은 정적 파일: 캐시 우선
  if (/\.(png|svg|webp|jpe?g|webmanifest|ico|json)$/i.test(url.pathname)) {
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
