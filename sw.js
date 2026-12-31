// Service worker : l'appli fonctionne hors ligne une fois installée.
// Deux réserves sur l'appareil :
//  - VERSION : le code de l'appli, renouvelé à chaque version (l'appli démarre tout de suite avec cette copie ;
//    une nouvelle version s'installe en arrière-plan et un bandeau propose « Mettre à jour ») ;
//  - FIXES : les fichiers qui ne changent (presque) jamais (polices, images, morceaux de Firebase, lecteur PDF, zip),
//    gardés d'une version à l'autre. Le lecteur PDF, le zip et l'alphabet des PDF e-Marque (glyphs.json) ne sont téléchargés
//    qu'à leur première utilisation (ensuite gardés, hors ligne aussi).
// La page d'accueil n'est téléchargée qu'une fois par version : la même copie sert pour « ./ » et « index.html ».
const VERSION = 'stats-bbco-1.6.12';
const FIXES = 'stats-bbco-fixes';
const CORE = ['index.html', 'app.js', 'outils.js', 'aide.js', 'tel.js', 'stats.js', 'analyse.js', 'cards.js', 'emarque.js', 'calffbb.js', 'nm3.js', 'tirs.js', 'vfc.js', 'accord.js', 'oise.js', 'oivues.js', 'oiedit.js', 'oicalc.js', 'dnk.js', 'entrainement.js', 'acces.js', 'vecocr.js', 'manifest.webmanifest'];
const STABLES = ['img/bbco.png', 'img/donkidunk.png', 'img/u18.png', 'img/u18-detoure.png', 'img/entete.svg', 'img/oise.png', 'img/entete-oise.svg', 'img/ballon-oise.svg', 'img/fond-carte.jpg', 'img/fond-match.jpg', 'img/icone-192.png', 'img/icone-512.png',
  'fonts/RobotoCondensed-ExtraBold.woff', 'fonts/LiberationSans-Regular.woff', 'fonts/LiberationSans-Bold.woff', 'fonts/LiberationSansNarrow-Regular.woff', 'fonts/LiberationSansNarrow-Bold.woff',
  'fonts/Barlow-Condensed-500.woff', 'fonts/Barlow-Condensed-600.woff', 'fonts/Barlow-Condensed-700.woff', 'fonts/Barlow-SemiCondensed-500.woff', 'fonts/Barlow-SemiCondensed-700.woff'];
const A_LA_DEMANDE = /\/(pdf\.min\.js|pdf\.worker\.min\.js|jszip\.min\.js|glyphs\.json)$/;
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CDN = [FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js'];
const estFixe = u => u.href.startsWith(FB) || A_LA_DEMANDE.test(u.pathname) || /\/(fonts|img)\//.test(u.pathname);

self.addEventListener('install', e => e.waitUntil((async () => {
  // chaque fichier est demandé avec « ?v=<version> » : le cache de GitHub Pages ne peut pas renvoyer une ancienne copie
  // (sinon index.html peut être à jour et app.js ou cards.js encore de la version précédente)
  const c = await caches.open(VERSION);
  await Promise.all(CORE.map(async u => { const res = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + VERSION, { cache: 'reload' }); if (!res.ok) throw new Error(u + ' : ' + res.status); if (u === 'index.html') await c.put('./', res.clone()); await c.put(u, res); }));
  const f = await caches.open(FIXES);
  for (const u of [...STABLES, ...CDN]) if (!(await f.match(u))) await fetch(u, u.startsWith('http') ? { mode: 'cors' } : {}).then(r => r.ok && f.put(u, r)).catch(() => { });
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION && k !== FIXES) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin && !u.href.startsWith(FB)) return; // Firestore, connexion Google : toujours par le réseau
  if (u.pathname.endsWith('/tic.json')) return; // scores du TIC : jamais gardés en cache ici, l'appli garde elle-même la dernière copie
  e.respondWith((async () => {
    if (estFixe(u)) {
      // copie gardée d'abord ; mise à jour discrète en arrière-plan (sauf Firebase, dont l'adresse change avec sa version)
      const f = await caches.open(FIXES), hit = await f.match(r, { ignoreSearch: true });
      const maj = fetch(r).then(res => { if (res.ok) f.put(r, res.clone()); return res; });
      if (hit) { if (!u.href.startsWith(FB)) e.waitUntil(maj.catch(() => { })); return hit; }
      return maj;
    }
    // code de l'appli : la copie de cette version d'abord (démarrage immédiat), sinon le réseau
    const c = await caches.open(VERSION);
    const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match('index.html') : null);
    if (hit) return hit;
    try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; }
    catch (err) { return Response.error(); }
  })());
});
