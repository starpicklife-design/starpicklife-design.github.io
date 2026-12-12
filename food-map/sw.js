/* 와글링 맛집 지도 · 가벼운 Service Worker
   - 홈 화면 설치 요건을 채우고, 인터넷이 끊겨도 내 맛집 목록·지도 틀은 열리도록 앱 껍데기만 캐시
   - 외부(오픈스트리트맵 타일·날씨 API) 요청은 절대 가로채지 않음 · 개인정보 0%
   - index.html 은 항상 네트워크 우선 → 새 버전이 바로 반영됨
   - 내 맛집·사진은 이 폰의 localStorage 에만 있고 서버로 가지 않음
   - v1 (2026-12-10): 지도 보기·목록·기록(사진 압축)·네이버/카카오 길찾기·추천 카드
   - v2 (2026-12-11): 기본 '예시' 맛집 4건·자동 시드 제거 → 처음 열면 빈 상태(예시 0건)
   - v3 (2026-12-11): 맛집 기록 맨 위 '🔍 상호명 검색' — 오픈스트리트맵(Photon→Nominatim)에서 가게를 찾아 이름·주소·지도 핀 자동 채움
     · 저장된 맛집 검색은 여러 단어 모두 맞는 것만(상호명+동네) · 새 맛집 저장하면 지도가 그 자리로
   - v4 (2026-12-12): 맛집 사진을 여러 장(최대 6장) — 앨범에서 한 번에 고르기·사진마다 ✕ 빼기·크게 넘겨 보기
     · 📍 내 위치를 누르면 좌표와 함께 도로명 주소까지 자동으로 채움(Nominatim→BigDataCloud)
     · 📤 이 맛집 보내기(#share= 링크) · 📤 목록 보내기/받기(.json, 사진 포함)
   - v5 (2026-12-12): 📜 보낸 기록 — 맛집을 보낼 때마다 날짜·시각·방식·이름·동네가 이 폰에 쌓이고,
     목록의 ‘📜 보낸 기록 (N)’에서 다시 보내기·맛집 보기·기록 지우기 · 상세에 ‘보낸 기록 N회’ 표시
     · 받은 링크로 저장한 맛집에는 ‘📥 받은 맛집 · 받은 날’ 배지 */

const CACHE = 'wagle-food-map-v5';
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
  if (url.origin !== self.location.origin) return; /* 지도 타일·날씨는 그대로 통과 */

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
               new Response('와글링 맛집 지도 · 인터넷이 없어 열지 못했어요. / Wagling Food Map · offline.', {
                 status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
               });
      }
    })());
    return;
  }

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
