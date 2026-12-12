/* 와글링 재난·지진 알리미 · 가벼운 Service Worker (로컬 시제품)
   - 홈 화면 설치 요건을 채우고, 인터넷이 끊겨도 앱 화면·행동요령이 열리도록 앱 껍데기만 캐시
   - 외부(USGS 지진 API·Open-Meteo 날씨·공식 사이트) 요청은 절대 가로채지 않음
   - index.html 은 네트워크 우선 → 새 버전이 바로 반영됨
   - 알림·푸시는 보내지 않음 (이 앱은 알림 앱이 아님)
   - v1 (2026-12-12): 실시간 지진(USGS)·내 지역 날씨(Open-Meteo)·공식 바로가기·행동요령·119 */

const CACHE = 'wagle-disaster-alert-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL).catch(() => { /* 일부가 없어도 설치는 계속 */ });
  })());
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
  /* 같은 앱 폴더 안의 파일만 다룬다 (허브·다른 앱·외부 API 는 그대로 지나감) */
  if (url.origin !== location.origin) return;
  if (!url.pathname.includes('/disaster-alert/')) return;

  const isDoc = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isDoc) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        const cache = await caches.open(CACHE);
        cache.put('./index.html', fresh.clone()).catch(() => {});
        return fresh;
      } catch (e) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (e) {
      return hit || Response.error();
    }
  })());
});
