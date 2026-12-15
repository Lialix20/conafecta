const CACHE = 'conafecta-v2';
const SHELL = ['/', '/index.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const esTesela = url.hostname.endsWith('tile.openstreetmap.org');
  const esLecturaApi = url.pathname === '/api/sectores' || url.pathname === '/api/acciones';

  if (esTesela) {            // cache primero
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); return res;
    })));
  } else if (esLecturaApi || url.origin === location.origin && !url.pathname.startsWith('/api/')) {
    e.respondWith(fetch(req).then((res) => {   // red primero, caché de respaldo
      const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); return res;
    }).catch(() => caches.match(req)));
  }
});
