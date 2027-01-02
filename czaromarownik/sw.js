importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js');
// Czaromarownik – service worker: działa offline po pierwszym otwarciu
const VERSION = 'bj-demo-8';
const CORE = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png',
  './ill/bylica.jpg','./ill/czosnek.jpg','./ill/dzika_roza.jpg','./ill/dziurawiec.jpg','./ill/glog.jpg','./ill/jalowiec.jpg','./ill/kalina.jpg','./ill/konwalia.jpg','./ill/krwawnik.jpg','./ill/macierzanka.jpg','./ill/mak.jpg','./ill/melisa.jpg','./ill/mieta.jpg','./ill/mniszek.jpg','./ill/nagietek.jpg','./ill/pokrzywa.jpg','./ill/rumianek.jpg','./ill/szalwia.jpg','./ill/tatarak.jpg','./ill/wrzos.jpg','./img/drewno.jpg','./img/kot_siedzi.png','./img/kot_skok.png','./img/scena.jpg','./img/ramki/jesien_dol.webp','./img/ramki/jesien_gora.webp','./img/ramki/klips.webp','./img/ramki/ksiezyc.webp','./img/ramki/lato_dol.webp','./img/ramki/lato_gora.webp','./img/ramki/papier.jpg','./img/ramki/przerywnik.webp','./img/ramki/wiosna_dol.webp','./img/ramki/wiosna_gora.webp','./img/ramki/zima_dol.webp','./img/ramki/zima_gora.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Czcionki Google: cache-first, zapisywane przy pierwszej wizycie
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      try { const res = await fetch(req); c.put(req, res.clone()); return res; } catch (_) { return Response.error(); }
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/strona/')) return; // strona sprzedażowa: bez pamięci podręcznej aplikacji
  // Strona: najpierw sieć (świeża wersja), offline z pamięci
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { caches.open(VERSION).then(c => c.put('./index.html', res.clone())); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // Reszta: z pamięci, w tle odświeżana
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok) caches.open(VERSION).then(c => c.put(req, res.clone())); return res; }).catch(() => hit);
    return hit || net;
  }));
});
