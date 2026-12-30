/* 와글링 가계부 · 가벼운 Service Worker (v8)
   - v8(2026-12-30): 🔁 자동이체 탭 통합(예전 ‘와글링 자동이체’ 기록을 그대로 이어받아 autopay.items.v1 공유) — 새 화면이 바로 반영되게 캐시 이름을 올렸어요
   - v7(2026-12-30): 🛒 와글링 쇼핑 연결 띠 추가(영수증·카드내역으로 품목까지 정리) — 새 화면이 바로 반영되게 캐시 이름을 올렸어요
   - v6(2026-12-27): 🔔 다가오는 교체·점검 — 예정 주행거리가 1,000km 넘게 남은 날짜 알림 항목은 '주행거리 참고'로 차분하게 표시
   - v5(2026-12-27): 🚗 차계부 탭 추가(배터리 교체·엔진오일·타이어 등 차량 기록 · waglingCar.v1 별도 저장) — 새 화면이 바로 반영되게 캐시 이름을 올렸어요
   - v4(2026-12-11): 🖨️ 인쇄·PDF 저장(A4) 추가
   - 홈 화면 설치 요건(매니페스트 + 아이콘 + fetch 핸들러) 충족
   - 화면(index.html)은 항상 네트워크 우선 → 새 버전이 바로 반영됨
   - 인터넷이 끊겨도 마지막으로 열었던 화면이 뜨도록 껍데기만 캐시
   - 내역·문자는 브라우저(localStorage)에만 있고, 어떤 요청도 다른 곳으로 보내지 않음 */

const CACHE = 'wagle-ledger-v8-autopay1';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})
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
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/card/')) return;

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
        return (await cache.match('./index.html')) || (await cache.match('./')) ||
          new Response('와글링 가계부 · 인터넷이 없어 화면을 열지 못했어요.', {
            status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
      }
    })());
    return;
  }

  if (/\.(png|svg|json|webmanifest|ico)$/i.test(url.pathname)) {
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
