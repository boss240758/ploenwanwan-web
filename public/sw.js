/**
 * Service Worker ของแอป "เพลินวันวาน" (Milestone 2 — Allowlist Static Cache v2)
 * - จำกัด Scope อยู่ที่ '/' และรองรับเฉพาะคำขอภายในโดเมนตัวเอง (same-origin)
 * - อัปเดตเวอร์ชันแคชเป็น v2 และลบแคชรุ่นเก่า (v1) ออกอัตโนมัติ
 */

const CACHE_VERSION = 'ploenwanwan-static-v2';

const STATIC_ASSET_LIST = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/css/fonts.css',
  '/css/tokens.css',
  '/css/base.css',
  '/css/components.css',
  '/assets/icons/icon.svg',
  '/assets/icons/icon-maskable.svg',
  '/assets/fonts/sarabun-400-thai.woff2',
  '/assets/fonts/sarabun-400-latin.woff2',
  '/assets/fonts/sarabun-700-thai.woff2',
  '/assets/fonts/sarabun-700-latin.woff2',
  '/js/config.js',
  '/js/main.js',
  '/js/security/trusted-types.js',
  '/js/security/dom.js',
  '/js/security/validators.js',
  '/js/services/storage.js',
  '/js/services/speech.js',
  '/js/services/audio.js',
  '/js/services/art-renderer.js',
  '/js/data/culture.js',
  '/js/data/m2-content.js',
  '/js/views/home.js',
  '/js/views/art.js',
  '/js/views/game.js',
  '/js/views/verify.js'
];

const STATIC_ASSET_SET = new Set(STATIC_ASSET_LIST);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_ASSET_LIST))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') {
    return;
  }

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin || url.search !== '') {
    return;
  }

  if (!STATIC_ASSET_SET.has(url.pathname)) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(url.pathname).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(req).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            cache.put(url.pathname, networkResponse.clone());
          }
          return networkResponse;
        });
      })
    )
  );
});
