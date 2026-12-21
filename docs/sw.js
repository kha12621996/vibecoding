// Hallenkick – Service Worker: speichert alle Spieldateien, damit das Spiel offline läuft.
// Bei einer neuen Version CACHE hochzählen, dann werden die Dateien neu geladen.
const CACHE = 'hallenkick-v14';
const FILES = [
  './', './index.html', './game.css', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './cover.webp',
  './engine.js', './update.js', './ai.js', './render.js', './names.js', './clubs.js',
  './menu.js', './credits.js', './league.js', './stats.js', './subs.js', './cup.js', './editor.js', './keys.js', './music.js', './install.js', './input.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Spieldateien aus dem Speicher, sonst aus dem Netz (Schriften werden beim ersten Laden mitgespeichert)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    const url = new URL(e.request.url);
    if (res.ok || res.type === 'opaque') {
      if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
    }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
