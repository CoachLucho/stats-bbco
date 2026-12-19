// Service worker : l'appli fonctionne hors ligne une fois installée.
const VERSION = 'stats-bbco-1.3.8';
const CORE = ['./', 'index.html', 'app.js', 'stats.js', 'cards.js', 'emarque.js', 'calffbb.js', 'nm3.js', 'entrainement.js', 'acces.js', 'vecocr.js', 'glyphs.json', 'pdf.min.js', 'pdf.worker.min.js', 'jszip.min.js', 'manifest.webmanifest',
  'img/bbco.png', 'img/u18.png', 'img/u18-detoure.png', 'img/entete.svg', 'img/fond-carte.jpg', 'img/fond-match.jpg', 'img/icone-192.png', 'img/icone-512.png',
  'fonts/RobotoCondensed-ExtraBold.woff', 'fonts/LiberationSans-Regular.woff', 'fonts/LiberationSans-Bold.woff', 'fonts/LiberationSansNarrow-Regular.woff', 'fonts/LiberationSansNarrow-Bold.woff'];
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CDN = [FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION); await c.addAll(CORE);
  await Promise.all(CDN.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => { })));
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const local = u.origin === location.origin, cdn = u.href.startsWith(FB);
  if (!local && !cdn) return; // Firestore, connexion Google : toujours par le réseau
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    if (cdn) { const hit = await c.match(r); if (hit) return hit; const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; }
    // fichiers de l'appli : d'abord le réseau (toujours la dernière version), sinon la copie locale (hors ligne)
    try {
      const res = await Promise.race([fetch(r, { cache: 'no-cache' }), new Promise((_, rej) => setTimeout(() => rej('lent'), 4000))]);
      if (res.ok) c.put(r, res.clone()); return res;
    } catch (err) {
      const hit = await c.match(r, { ignoreSearch: true }); if (hit) return hit;
      return r.mode === 'navigate' ? (await c.match('index.html')) || Response.error() : Response.error();
    }
  })());
});
