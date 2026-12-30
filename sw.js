/* 와글링 첫 화면(모음 페이지) · 가벼운 Service Worker (v24)
   - v24: 📞 「와글링 전화부」 카드 이름을 「와글링 전화부 (한국)」으로 바꿈(119·112·공공기관 한국 번호 기준) · 새 화면이 바로 보이도록 캐시 이름을 올림
   - v23: 와글링 여행기록 카드 소개를 갱신(관광지 53곳 · 내 기록 · 📌 갈 곳 메모) · 새 화면이 바로 보이도록 캐시 이름을 올림
   - v22: 🔁 와글링 자동이체 카드를 없애고 「와글링 가계부」 카드로 합침(생활 24 · 전체 41) · 새 화면이 바로 보이도록 캐시 이름을 올림
   - v21: 🛍️ 와글링 쇼핑(shopping) 카드 반영(생활 25 · 전체 42) · 새 화면이 바로 보이도록 캐시 이름을 올림
   - v20: 🌼 와글링 색깔 구역 퍼즐(color-puzzle) 카드 반영 · 새 화면이 바로 보이도록 캐시 이름을 올림
   - 홈 화면 설치 요건(매니페스트 + 아이콘 + fetch 핸들러) 충족
   - 첫 화면(index.html)은 항상 네트워크 우선 → 새 버전이 바로 반영됨
   - 아이콘·매니페스트는 캐시 우선 → 인터넷이 느리거나 끊겨도 열림
   - 이 폴더(첫 화면) 밖의 주소(/games/, /menu/, /fit/ 등 각 앱)는 절대 건드리지 않음
     → 각 앱은 자기 sw.js 를 그대로 쓴다
   - 캐시 정리도 이 앱 것(wagling-portal-*)만 지움 → 독립 앱(/games/ 등)의 오프라인 캐시는 그대로
   - 외부(다른 사이트) 요청도 그대로 통과 · 개인정보 0% */

const CACHE = 'wagling-portal-v24-krphone1';
const CACHE_PREFIX = 'wagling-portal-';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];
const ROOT_FILES = [
  '', 'index.html', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'
];

function scopePath() {
  try { return new URL(self.registration.scope).pathname; } catch (e) { return '/'; }
}

function isPortalUrl(url) {
  const base = scopePath();               /* 예: /starpicklife-design.github.io/ */
  if (url.pathname.indexOf(base) !== 0) return false;
  const rest = url.pathname.slice(base.length);   /* '' · 'index.html' · 'menu/' … */
  return ROOT_FILES.indexOf(rest) !== -1;         /* 첫 화면 파일만 */
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => { /* 일부 파일이 없어도 설치는 계속 */ })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    /* 첫 화면의 옛 캐시만 정리 — /games/ 등 독립 앱 캐시는 손대지 않는다 */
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
  if (url.origin !== self.location.origin) return;   /* 외부 요청은 그대로 통과 */
  if (!isPortalUrl(url)) return;                     /* 각 앱(/menu/ 등)은 손대지 않음 */

  const isPage = req.mode === 'navigate' || /(^|\/)($|index\.html$)/.test(url.pathname.slice(scopePath().length));

  if (isPage) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put(req, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (e) {
        const cached = await caches.match(req);
        return cached || caches.match('./index.html') ||
          new Response('와글링월드 · 인터넷이 없어 화면을 열지 못했어요. / Waggling World · offline.', {
            status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (e) {
      return caches.match('./index.html');
    }
  })());
});
