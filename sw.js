/* OEDAŞ web — çevrimdışı açılış.
   Yalnızca uygulamanın kendi dosyaları saklanır; dış servisler (harita karoları, adres, hava, Drive) saklanmaz.
   Strateji: önce ağ (her zaman güncel sürüm), ağ yoksa önbellek. Önbellek adı sürüme bağlıdır. */
const CACHE = 'oedas-4.16';
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./apple-touch-icon.png", "./icon-192.png", "./geo.js?v=4.16", "./ios-shim.js?v=4.16", "./qr.js?v=4.16", "./js/00-giris.js?v=4.16", "./js/01-cekirdek.js?v=4.16", "./js/02-konum.js?v=4.16", "./js/03-harita.js?v=4.16", "./js/04-noktalar.js?v=4.16", "./js/05-araclar.js?v=4.16", "./js/06-tur.js?v=4.16", "./js/07-v40.js?v=4.16", "./js/08-v41.js?v=4.16", "./js/09-v42.js?v=4.16", "./js/10-v45.js?v=4.16", "./js/11-v46.js?v=4.16", "./js/12-v47.js?v=4.16", "./js/13-v48.js?v=4.16", "./js/14-v411.js?v=4.16", "./js/15-senkron.js?v=4.16", "./js/16-sade.js?v=4.16", "./js/99-baslangic.js?v=4.16"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('oedas-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // dış servislere dokunma
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
