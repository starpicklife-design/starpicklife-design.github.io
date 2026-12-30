/* 와글링 여행기록 · 가벼운 Service Worker
   - 홈 화면 설치 요건을 채우고, 인터넷이 끊겨도 관광지 목록이 열리도록 앱 껍데기만 캐시
   - 외부(다른 사이트) 요청은 절대 건드리지 않음 · 개인정보 0%
   - index.html은 항상 네트워크 우선 → 새 버전이 바로 반영됨
   - 내 사진·메모는 이 폰의 localStorage에만 있고 서버로 가지 않음
   - v4 (2026-11-28): 지역 16·명소 53 · 내 여행지 추가/수정 · 여러 권 책장·폰 앨범 · 표지 꾸미기 · A4 3공(108mm) 앨범 인쇄
   - v5 (2026-12-12): 내 여행지 추가 — 장소 이름에 지역명이 들어가면 지역 자동 지정, 사진 찍기·앨범 고르기 버튼
   - v6 (2026-12-12): 내 여행지 추가 — 📍 내 위치 버튼(현재 위치로 지역 지정 · 역지오코딩 + 시·군 최근접 대비)
   - v7 (2026-12-12): 이름 변경 — 와글링 한국여행 → 와글링 여행기록 (주소 /tour/·저장된 기록 그대로)
   - v8 (2026-12-12): 🔍 사진 속 글자 읽기(사진을 넣으면 장소 이름·지역 자동, Tesseract.js CDN) · 📒 내 여행기록(최신순 모아 보기)
     → jsdelivr·tessdata 같은 바깥 CDN 요청은 서비스워커가 가로채지 않고 그대로 네트워크로 보냅니다.
   - v9 (2026-12-12): 📸 사진을 여러 장(최대 6장) — 대표+N장 배지 · 상세 좌우 갤러리·크게 보기 · 앨범/인쇄 격자 (옛 사진 한 장 기록 그대로)
   - v10 (2026-12-13): 📄 PDF 저장 — 인쇄 창 없이 .pdf 파일 바로 받기(jsPDF + html2canvas, 첫 클릭에만 CDN에서 받아 옴)
     → 바깥 CDN 요청은 아래 fetch에서 그대로 통과시키므로 캐시에 섞이지 않습니다.
   - v11 (2026-12-31): 📌 갈 곳(앞으로 방문할 곳) 메모 — 사진 찍기·앨범 여러 장(온디바이스 OCR) · 앨범 글자 붙여넣기 자동 정리
     (월별 📍1월 : / 번호 ① 지역 | 장소명 · 주소·운영시간·@계정·수상·추천월) · 중복 병합 · 여러 곳 한 번에 담기
     · ✅ 다녀왔어요 → 내 기록으로 · 슬림 알약 토스트(1.2초/되돌리기 2.5초)
     → 새 저장소 키 wagle-korea-travel:plans (기존 favs·mine·photos·notes·books·stamps는 그대로)
   - v12 (2026-12-31): 📸 사진 넣으면 '장소 이름만' 뽑기 — 사진 OCR 전처리(2배 이하 업스케일·빨간 이모지 제거·회색조·명암 보강)
     · 체크리스트 기본 '간단 보기(장소만)' + 상세 보기 토글 · 원본 글자 칸은 접힌 영역(원본 글자 보기 / 직접 고치기) 안으로
     · 사진 OCR은 기본 '장소만 담기'(상세 내용 체크박스로 주소·메모·수상도 저장) · 직접 붙여넣기 버튼
     · OCR 잡음(상태바·수상·설계·해시태그·날짜·서술 문장) 장소명 누수 차단 · 이름 정리 · 월 머리글 보정 */

const CACHE = 'wagle-korea-travel-v12';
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

  /* 다른 사이트(cdn.jsdelivr.net의 Tesseract.js, tessdata.projectnaptha.com의 한글 학습데이터,
     지도·날씨 등) 요청은 가로채지 않고 브라우저가 그대로 가져가게 둔다.
     → 캐시에 섞이지 않고, OCR 라이브러리를 못 받아도 앱 자체는 그대로 열린다. */
  if (url.origin !== self.location.origin) return;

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
               new Response('와글링 여행기록 · 인터넷이 없어 열지 못했어요. / Wagling Travel Log · offline.', {
                 status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
               });
      }
    })());
    return;
  }

  if (/\.(png|svg|webp|jpe?g|webmanifest|ico|json|js)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (e) {
        return new Response('', { status: 504, statusText: 'offline' });
      }
    })());
  }
});
