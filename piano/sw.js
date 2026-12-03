/* 와글링 피아노 · 가벼운 Service Worker (v9 · 아래 탭 바가 안드로이드 하단 내비게이션 바에 가려지지 않게 고정)
   - 홈 화면 설치 요건(매니페스트 + 아이콘 + fetch 핸들러) 충족
   - 화면(index.html)은 항상 네트워크 우선 → 새 버전이 바로 반영됨
   - 인터넷이 끊겨도 마지막으로 열었던 화면이 뜨도록 껍데기만 캐시
   - 실제 악기 소리(그랜드피아노·실로폰·오르간·기타·플루트·바이올린) 녹음은
     한 번 받으면 기기에 저장해 두어 다음부터는 바로 울린다(오프라인에서도 소리 남)
   - 그 밖의 다른 사이트 요청은 절대 건드리지 않음 · 개인정보 0% */

const CACHE = 'wagle-piano-v9';
const SNDCACHE = 'wagle-piano-snd-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];
/* 실제 악기 녹음을 내려받는 곳 (Salamander 그랜드피아노 · MusyngKite 사운드폰트) */
const SND_HOSTS = ['tonejs.github.io', 'cdn.jsdelivr.net'];
const SND_PATH = /(salamander|\/audio\/|MusyngKite|midi-js-soundfonts)/i;
const SND_MAX = 240;   // 저장 개수 상한(넘으면 오래된 것부터 정리)

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k !== SNDCACHE).map((k) => caches.delete(k)));
    try { await self.clients.claim(); } catch (e) {}
  })());
});

async function trimSoundCache() {
  try {
    const cache = await caches.open(SNDCACHE);
    const keys = await cache.keys();
    if (keys.length > SND_MAX) {
      await Promise.all(keys.slice(0, keys.length - SND_MAX).map((k) => cache.delete(k)));
    }
  } catch (e) {}
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  if (url.origin !== self.location.origin) {
    /* 다른 사이트: 악기 녹음만 조용히 저장 (그 외에는 손대지 않음) */
    if (SND_HOSTS.indexOf(url.hostname) >= 0 && SND_PATH.test(url.pathname)) {
      event.respondWith((async () => {
        const cache = await caches.open(SNDCACHE);
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res && (res.ok || res.type === 'opaque')) {
            cache.put(req, res.clone()).catch(() => {});
            trimSoundCache();
          }
          return res;
        } catch (e) {
          return new Response('', { status: 504, statusText: 'offline' });
        }
      })());
    }
    return;
  }

  if (!url.pathname.startsWith('/piano/')) return;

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
          new Response('와글링 피아노 · 인터넷이 없어 화면을 열지 못했어요. / Wagling Piano · offline.', {
            status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
      }
    })());
    return;
  }

  if (/\.(png|svg|webmanifest|ico|json)$/i.test(url.pathname)) {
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
