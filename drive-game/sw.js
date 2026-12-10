/* 🚗 와글링 운전연습 (Wagle Drive Practice) · 가벼운 Service Worker (v3)
   - 홈 화면 설치 요건 충족 + 인터넷이 끊겨도 앱 껍데기(화면)만 열리도록 캐시
   - 이 앱 폴더(/drive-game/) 밖의 요청은 절대 가로채지 않음 → 루트 허브·다른 앱과 충돌 없음
   - 캐시 정리도 이 앱 것(watt-drive-*)만 지움 → 다른 앱의 오프라인 캐시는 그대로
   - 외부(날씨 API 등) 요청은 절대 가로채지 않음 · 개인정보 0%
   - 화면(index.html)은 항상 네트워크 우선 → 새 버전이 바로 반영됨 */

const CACHE = 'watt-drive-v3';
const CACHE_PREFIX = 'watt-drive-';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

/* 이 서비스 워커가 맡은 폴더 — 등록 범위에서 계산해서 다른 앱 주소는 손대지 않는다 */
function scopePath() {
  try {
    const p = new URL(self.registration.scope).pathname;
    return p.charAt(p.length - 1) === '/' ? p : p + '/';
  } catch (e) { return '/drive-game/'; }
}

function isAppUrl(url) {
  const base = scopePath();
  return url.origin === self.location.origin && url.pathname.indexOf(base) === 0;
}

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
    await Promise.all(
      keys
        .filter((k) => k !== CACHE && k.indexOf(CACHE_PREFIX) === 0)
        .map((k) => caches.delete(k))
    );
    try { await self.clients.claim(); } catch (e) {}
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;   // 외부 요청(날씨 API)은 그대로 통과
  if (!isAppUrl(url)) return;                        // 이 앱 폴더 밖은 건드리지 않음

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
               new Response('와글링 운전연습 · 인터넷이 없어 열지 못했어요. / Wagle Drive Practice · offline.',
                 { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  // 아이콘·매니페스트 같은 정적 파일: 캐시 우선
  if (/\.(png|svg|webp|jpe?g|webmanifest|ico|json|js)$/i.test(url.pathname)) {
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
