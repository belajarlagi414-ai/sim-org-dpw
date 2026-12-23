/* Service worker: aset statis cache-dulu + segarkan di latar; navigasi jaringan-dulu; API GAS TIDAK pernah di-cache. */
const VERSI = 'simorg-v1.2.0';
const ASET = ['./', './index.html', './css/app.css?v=1.2.0', './js/ikon.js?v=1.2.0', './js/inti.js?v=1.2.0', './js/hal-utama.js?v=1.2.0',
  './js/hal-keuangan.js?v=1.2.0', './js/hal-organisasi.js?v=1.2.0', './js/hal-admin.js?v=1.2.0', './js/demo.js?v=1.2.0', './manifest.json', './img/logo.png', './img/icon-192.png', './img/favicon.png',
  './fonts/outfit-400.woff2', './fonts/outfit-500.woff2', './fonts/outfit-600.woff2', './fonts/outfit-700.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSI).then((c) => c.addAll(ASET)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSI).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;          // GAS & Drive: langsung ke jaringan
  if (/\/js\/config\.js$/.test(url.pathname)) { e.respondWith(fetch(req).then((r) => { const salin = r.clone(); caches.open(VERSI).then((c) => c.put(req, salin)); return r; }).catch(() => caches.match(req))); return; }   // alamat server selalu yang terbaru
  if (req.mode === 'navigate') { e.respondWith(fetch(req).then((r) => { const salin = r.clone(); caches.open(VERSI).then((c) => c.put('./index.html', salin)); return r; }).catch(() => caches.match('./index.html'))); return; }
  e.respondWith(caches.match(req).then((hit) => {
    const jaringan = fetch(req).then((r) => { if (r.ok) { const salin = r.clone(); caches.open(VERSI).then((c) => c.put(req, salin)); } return r; }).catch(() => hit);
    return hit || jaringan;
  }));
});
