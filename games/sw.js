/* ⚡ 와글링월드게임 (Waggling World Games) · 가벼운 Service Worker (v12)
   - v12: 🌼 와글링 색깔 구역 퍼즐 카드(게임 9종) 반영 · 새 화면이 바로 보이도록 캐시 이름을 올림
   - v11: 🪁 와글링 가족 윷놀이 카드(게임 8종) 반영 · 새 화면이 바로 보이도록 캐시 이름을 올림
   - v10: 📷 QR 생성기(qr.js)도 함께 캐시 — 인터넷이 끊겨도 QR 그림은 그대로 보임
   - 홈 화면 설치 요건 충족 + 인터넷이 끊겨도 게임방 껍데기만 열리도록 캐시
   - 이 앱 폴더(/games/) 밖의 요청은 절대 가로채지 않음 → 루트 허브·다른 앱과 충돌 없음
   - 캐시 정리도 이 앱 것(watt-games-*)만 지움 → 루트 허브·다른 앱의 오프라인 캐시는 그대로
   - 외부(다른 사이트·유튜브·날씨 API) 요청은 절대 가로채지 않음 · 개인정보 0%
   - 화면(index.html)은 항상 네트워크 우선 → 새 버전이 바로 반영됨 */

const CACHE = 'watt-games-v12';
const CACHE_PREFIX = 'watt-games-';
const SHELL = [
  './',
  './index.html',
  './qr.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

/* 이 서비스 워커가 맡은 폴더(보통 /games/) — 등록 범위에서 계산해서
   다른 앱·루트 허브 주소는 손대지 않도록 한다 */
function scopePath() {
  try {
    const p = new URL(self.registration.scope).pathname;
    return p.charAt(p.length - 1) === '/' ? p : p + '/';
  } catch (e) { return '/games/'; }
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
    /* 이 앱의 옛 캐시(watt-games-v1~v11)만 정리 — 다른 앱 캐시는 남겨 둔다 */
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
  if (url.origin !== self.location.origin) return;   // 외부 요청은 그대로 통과
  if (!isAppUrl(url)) return;                        // games/ 밖(루트 허브·다른 앱)은 건드리지 않음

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
               new Response('와글링월드게임 · 인터넷이 없어 열지 못했어요. / Waggling World Games · offline.', {
                 status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
               });
      }
    })());
    return;
  }

  // 아이콘·매니페스트·QR 생성기 같은 정적 파일: 캐시 우선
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
