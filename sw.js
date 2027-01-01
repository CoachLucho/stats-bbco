// Service worker : l'appli fonctionne hors ligne une fois installée.
// Deux réserves sur l'appareil :
//  - VERSION : le code de l'appli, renouvelé à chaque version (l'appli démarre tout de suite avec cette copie ;
//    une nouvelle version s'installe en arrière-plan et un bandeau propose « Mettre à jour ») ;
//  - FIXES : les fichiers qui ne changent (presque) jamais (polices, images, morceaux de Firebase, lecteur PDF, zip),
//    gardés d'une version à l'autre. Le lecteur PDF, le zip et l'alphabet des PDF e-Marque (glyphs.json) ne sont téléchargés
//    qu'à leur première utilisation (ensuite gardés, hors ligne aussi).
// La page d'accueil n'est téléchargée qu'une fois par version : la même copie sert pour « ./ » et « index.html ».
const VERSION = 'stats-bbco-1.6.14';
// empreintes des fichiers de l'appli, écrites par outils/version.py : un fichier dont l'empreinte n'a pas changé est repris
// de la version d'avant sans être retéléchargé. Si EMPREINTES_DE ne correspond pas à VERSION (numéro changé à la main), tout est retéléchargé.
const EMPREINTES_DE = 'stats-bbco-1.6.14';
const EMPREINTES = {'index.html':'c2837667d525','app.js':'cd7b838897ce','outils.js':'844383134971','aide.js':'d5928403dd4a','tel.js':'f4c749152cf7','stats.js':'08bf13492d7d','analyse.js':'4730f3011f9a','cards.js':'ef2062fc1d0c','emarque.js':'9f146ff63d3a','calffbb.js':'b1755125c2ac','nm3.js':'37e001ebdcba','tirs.js':'e7ae2e059184','vfc.js':'828897d692c1','accord.js':'00223fea1bf4','oise.js':'933b5cabed8b','oivues.js':'26cad123ca84','oiedit.js':'fc88546b91e7','oicalc.js':'66933193e422','dnk.js':'3de6f5ba5a22','entrainement.js':'10aa696d7767','acces.js':'920ac0fae36d','vecocr.js':'e5b0083efe97','manifest.webmanifest':'b86647a97376'};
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
  // chaque fichier est demandé avec « ?v=<empreinte> » (ou « ?v=<version> ») : le cache de GitHub Pages ne peut pas renvoyer une ancienne copie
  // (sinon index.html peut être à jour et app.js ou cards.js encore de la version précédente)
  const c = await caches.open(VERSION), E = EMPREINTES_DE === VERSION ? EMPREINTES : {};
  // copies des versions d'avant, avec leurs empreintes : un fichier inchangé est recopié de là
  const avant = []; for (const k of await caches.keys()) if (k !== VERSION && k !== FIXES && k.startsWith('stats-bbco-')) { const a = await caches.open(k), r = await a.match('empreintes'); if (r) avant.push([a, await r.json().catch(() => ({}))]); }
  // « empreintes » de chaque réserve : celles du contenu réellement gardé (calculées ici), jamais celles annoncées
  const R = {}, emp = async r => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
  await Promise.all(CORE.map(async u => {
    let res = null; const h = E[u];
    if (h) for (const [a, e] of avant) if (e[u] === h && (res = await a.match(u))) break;
    if (!res) { res = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + (h || VERSION), { cache: 'reload' }); if (!res.ok) throw new Error(u + ' : ' + res.status); }
    R[u] = await emp(res);
    if (u === 'index.html') await c.put('./', res.clone()); await c.put(u, res);
  }));
  await c.put('empreintes', new Response(JSON.stringify(R), { headers: { 'Content-Type': 'application/json' } }));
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
