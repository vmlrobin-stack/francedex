/* Bourgade — service worker : jeu utilisable hors ligne après une première visite.
   Page : réseau d'abord (toujours la dernière version), copie de secours hors ligne.
   Données data/ : réseau d'abord aussi, copie de secours hors ligne. Les images restent gérées par le cache du navigateur. */
const V = 'bourgade-v5';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin && (r.mode === 'navigate' || u.pathname.endsWith('.html'))) {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V + '-page').then(x => x.put(r, c)); return res; }).catch(() => caches.match(r)));
  } else if (u.origin === location.origin && u.pathname.includes('/data/')) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V + '-data').then(x => x.put(r, c)); } return res; }).catch(() => caches.match(r)));

  }
});
