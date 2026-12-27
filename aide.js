import { majTel, tableauxTel } from './tel.js';
import { esc } from './outils.js';
// Aides d'affichage, appliquées après chaque dessin de la page :
// tri des tableaux par clic sur l'en-tête, titres de colonnes qui restent visibles, légendes repliées derrière « ? Légende »,
// explications des calculs (« ? » à côté des chiffres calculés), affichage confortable ou compact (retenu sur l'appareil).

// ---------- explications des calculs : [titre, calcul, ce que ça montre] ----------
const D = {
  eval: ['Éval (évaluation)', 'Points + rebonds offensifs + rebonds défensifs + ballons gagnés + fautes provoquées − balles perdues − tirs ratés (2 et 3 pts) − lancers francs ratés. Sans les passes décisives ni les contres.', 'La contribution globale en un seul chiffre : ce qui aide l’équipe compte en plus, ce qui la pénalise compte en moins. Plus c’est haut, mieux c’est.'],
  er: ['Eff · Efficiency Rating', 'Points + rebonds + passes décisives + contres + ballons gagnés − balles perdues − tirs ratés − lancers francs ratés. Les fautes ne comptent pas. Remplace « Éval » dès que les passes et les contres sont tagués dans tous les matchs ; les deux notes sont dans l’onglet Analyse.', 'La contribution globale en un seul chiffre, passes et contres compris.'],
  poss: ['Possessions', 'Nombre d’attaques notées dans Donkidunk (une action « Attaque » = une possession).', 'Le nombre de fois où l’équipe a eu le ballon. Sert de base aux calculs « par possession ».'],
  rendOff: ['Rendement offensif', 'Points marqués ÷ possessions. Vidéo partielle : seulement les points notés sur les quart-temps filmés, comme les possessions (le score affiché reste le score officiel). Saison : total des points ÷ total des possessions, sur les matchs dont les possessions sont connues.', 'Combien l’équipe marque en moyenne à chaque attaque. 1,00 = 100 points pour 100 attaques.'],
  rendDef: ['Rendement défensif', 'Points encaissés ÷ possessions de l’adversaire. Vidéo partielle : seulement les points encaissés notés sur les quart-temps filmés. Saison : totaux, comme le rendement offensif.', 'Combien l’adversaire marque à chaque attaque. Plus c’est bas, meilleure est la défense.'],
  rd: ['Rebonds défensifs (%)', 'Nos rebonds défensifs ÷ (nos rebonds défensifs + rebonds offensifs de l’adversaire). Saison : totaux de la période (pas la moyenne des % de chaque match).', 'La part des tirs ratés par l’adversaire que l’équipe récupère.'],
  ro: ['Rebonds offensifs (%)', 'Nos rebonds offensifs ÷ nos rebonds possibles : tirs ratés (2 et 3 pts) + derniers lancers francs ratés d’une série (un rebond pris après un lancer franc raté compte). Saison : totaux de la période.', 'La part de nos tirs ratés que l’équipe reprend.'],
  bgpb: ['Rendement BG / TO', 'Ballons gagnés ÷ balles perdues. Saison : totaux des matchs où les deux sont connus.', '1,00 = autant de ballons gagnés que perdus. Au-dessus de 1, l’équipe gagne plus de ballons qu’elle n’en perd.'],
  pbPoss: ['Balles perdues par possession', 'Balles perdues ÷ possessions (saison : matchs où les deux sont connus).', 'La part des attaques qui se terminent par une perte de balle (0,20 = une attaque sur cinq).'],
  fp: ['Fautes provoquées', 'Équipe : fautes de l’adversaire sur la feuille de match. Joueur : tag « Faute » ou lancers francs obtenus sur nos attaques (une par action), plus les ballons gagnés de type « Faute offensive ».', 'L’agressivité vers le panier : chaque faute provoquée rapproche l’adversaire des pénalités.'],
  jro: ['Marqués en jeu rapide', 'Points marqués sur les attaques « Transition » et « Surnombre ». Sa part : par rapport aux points marqués des mêmes matchs (vidéo partielle : de la partie filmée).', 'Ce que rapporte le jeu rapide, et sa part dans les points marqués.'],
  jrd: ['Encaissés sur jeu rapide', 'Points encaissés sur les attaques adverses qui ne sont pas du jeu placé. Sa part : par rapport aux points encaissés des mêmes matchs (ceux qui ont le détail des actions ; vidéo partielle : la partie filmée).', 'Ce que l’adversaire marque en contre-attaque.'],
  c2: ['Encaissés en 2e chance', 'Points encaissés juste après un rebond offensif de l’adversaire. Sa part : par rapport aux points encaissés des mêmes matchs.', 'Ce que coûtent les rebonds défensifs manqués.'],
  pct: ['Pourcentage aux tirs', 'Tirs réussis ÷ tirs tentés.', 'L’adresse. Calculé seulement si les tentatives sont connues.'],
  min: ['Minutes', 'Temps de jeu tiré de la feuille de match e-Marque.', 'Le temps passé sur le terrain.'],
  ppp: ['Points par possession', 'Points marqués ÷ possessions notées.', 'L’efficacité de l’attaque : 1,00 = 1 point par attaque en moyenne.'],
  topp: ['TO / poss. · balles perdues par possession', 'Balles perdues ÷ possessions notées. NM3 : seulement les possessions des matchs où le détail est noté (les matchs « plays seulement » ne comptent pas).', 'La part des attaques perdues : plus c’est bas, mieux c’est.'],
  fpp: ['Fautes provoquées par possession', 'Fautes provoquées ÷ possessions des matchs où le détail des possessions est noté (les matchs « plays seulement » ne comptent pas, ni dans les fautes ni dans les possessions).', 'Avec quelle fréquence l’attaque provoque une faute.'],
  avec: ['Avec / sans chaque joueur', 'Points par possession quand le joueur est sur le terrain, moins points par possession quand il n’y est pas (seulement les possessions où le cinq est noté). Couleur seulement si les deux côtés ont au moins N possessions.', 'L’effet du joueur sur l’efficacité de l’attaque. Ce n’est que l’attaque (la défense n’est pas notée) et seulement les possessions notées : à lire sur plusieurs matchs, pas sur un seul.'],
  poss3: ['% poss.', 'Part des possessions du tableau (ligne principale), ou de sa ligne principale (sous-ligne).', 'Ce qui a été le plus joué.'],
  ro1: ['RO · rebonds offensifs', 'Rebonds pris sur nos tirs ratés.', ''], rd1: ['RD · rebonds défensifs', 'Rebonds pris sur les tirs ratés de l’adversaire.', ''],
  bg1: ['BG · ballons gagnés', 'Interceptions et pertes de balle provoquées chez l’adversaire.', ''], pb1: ['TO · balles perdues', 'Ballons perdus en attaque (sur les possessions notées).', ''],
  pd1: ['PD · passes décisives', 'Passes qui amènent un panier marqué. Le passeur est tagué par son numéro de maillot. « – » : match sans ce tag. Comptées dans l’Eff, pas dans l’éval.', ''], ct1: ['CT · contres', 'Tirs adverses contrés. Le contreur est tagué par son numéro de maillot. « – » : match sans ce tag. Comptés dans l’Eff, pas dans l’éval.', ''],
  // tableaux « Défense » : les mêmes colonnes parlent de l'adversaire
  pppD: ['Pts / poss. · en défense', 'Points encaissés ÷ possessions de l’adversaire.', 'Combien l’adversaire marque à chaque attaque : plus c’est bas, meilleure est la défense.'],
  pbD: ['TO · balles perdues par l’adversaire', 'Ballons perdus par l’adversaire sur ses attaques face à cette défense.', 'Plus c’est haut, plus la défense provoque de pertes.'],
  pbpD: ['TO / poss. · en défense', 'Balles perdues par l’adversaire ÷ ses possessions.', 'Plus c’est haut, plus la défense provoque de pertes.'],
  ptsD: ['Pts · en défense', 'Points encaissés.', ''], faD: ['Fautes · en défense', 'Fautes provoquées par l’adversaire sur ses attaques (tag « Faute » ou lancers francs obtenus).', '']
};
// textes de la page qui reçoivent un « ? » (texte exact d'un élément sans enfant)
const LIBELLES = { 'Éval': 'eval', 'Eff': 'er', 'Efficiency Rating': 'er', 'Possessions': 'poss', 'Rendement offensif': 'rendOff', 'Rendement défensif': 'rendDef', 'Rebonds défensifs': 'rd', 'Rebonds offensifs': 'ro',
  'Rendement BG / TO': 'bgpb', 'Balles perdues par possession': 'pbPoss', 'Fautes provoquées': 'fp', 'marqués en jeu rapide': 'jro', 'dont encaissés sur jeu rapide': 'jrd', 'dont encaissés en 2e chance': 'c2',
  'Avec / sans chaque joueur': 'avec' };
// en-têtes de tableau → explication ajoutée à la légende du tableau
const ENTETES = { 'ÉVAL': 'eval', 'EVAL': 'eval', 'EFF': 'er', 'MIN': 'min', 'FP': 'fp', 'RO': 'ro1', 'RD': 'rd1', 'BG': 'bg1', 'TO': 'pb1', 'PD': 'pd1', 'CT': 'ct1', 'PTS / POSS.': 'ppp', 'TO / POSS.': 'topp', 'FAUTES / POSS.': 'fpp',
  '% 2 PTS': 'pct', '% 3 PTS': 'pct', '% LF': 'pct', '%': 'pct', '% POSS.': 'poss3', 'PTS/POSS AVEC': 'ppp', 'TO/POSS AVEC': 'topp' };
const ENTETES_DEF = { 'PTS / POSS.': 'pppD', 'TO': 'pbD', 'TO / POSS.': 'pbpD', 'PTS': 'ptsD', 'FAUTES': 'faD' };
const ligneDef = k => { const [t, c, s] = D[k]; return `<li><b>${esc(t)}</b> : ${esc(c)}${s ? ` <span class="mut">${esc(s)}</span>` : ''}</li>`; };

// ---------- bulle (légende ou explication) ----------
let bulle = null;
function fermerBulle() { if (bulle) { bulle.remove(); bulle = null; } }
function ouvrirBulle(btn, html, larg = 400) {
  fermerBulle(); bulle = document.createElement('div'); bulle.className = 'bulle'; bulle.innerHTML = html; document.body.append(bulle);
  // dans la partie visible de l'écran, au-dessus du bouton de préférence, jamais sur la bande noire du bas
  const r = btn.getBoundingClientRect(), w = Math.min(larg, innerWidth - 16); bulle.style.width = w + 'px';
  const pied = document.querySelector('footer')?.getBoundingClientRect(), bas = Math.min(innerHeight, pied && pied.top > 0 ? pied.top : innerHeight) - 8;
  bulle.style.maxHeight = Math.max(120, bas - 8) + 'px';
  let x = btn.tagName === 'TH' ? r.left + r.width / 2 - w / 2 : r.right - w; x = Math.max(8, Math.min(x, innerWidth - w - 8));
  const h = bulle.offsetHeight;
  let y = r.top - h - 6;                       // au-dessus
  if (y < 8) y = r.bottom + 6;                 // sinon en dessous
  if (y + h > bas) y = Math.max(8, bas - h);   // sinon calée dans la zone visible
  bulle.style.left = x + 'px'; bulle.style.top = y + 'px';
}
addEventListener('scroll', () => { if (bulle) fermerBulle(); }, { passive: true });
document.addEventListener('click', e => {
  const b = e.target.closest('.leg-b, .def-b');
  if (b) { e.preventDefault(); e.stopPropagation(); if (bulle && bulle._src === b) { fermerBulle(); return; }
    const html = b.classList.contains('def-b') ? `<ul>${ligneDef(b.dataset.def)}</ul>` : b.nextElementSibling?.innerHTML || '';
    ouvrirBulle(b, html); bulle._src = b; return; }
  if (bulle && !e.target.closest('.bulle')) fermerBulle();
  if (e.target.closest('#b-compact')) { basculerCompact(); return; }
  if (e.target.closest('#b-theme')) { basculerTheme(); return; }
  const th = e.target.closest('table.tri-ok > thead th');
  if (th && appuiFait) { appuiFait = false; return; } // appui long = explication, pas de tri
  if (th) { if (bulle?._src === th) fermerBulle(); trier(th); }
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape') fermerBulle(); });
// ---------- clavier : lignes et cases cliquables (Entrée ou Espace = le même clic) ----------
const CLIQUABLES = '#app tr[data-act], #app tr[data-go], #app tr[data-ev], #app tr[data-n3ev], #app .issue.clic, #app [data-act]:not(button, a, input, select, textarea, label, option, summary, details, form, tr, .t-voile, [data-entf])';
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ' || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target; if (!(t instanceof Element) || t.matches('button, a, input, select, textarea, summary, [contenteditable]')) return;
  const th = t.closest('table.tri-ok > thead th');
  if (th === t) { e.preventDefault(); trier(th); return; }
  if (t.matches(CLIQUABLES) && t.getAttribute('tabindex') === '0') { e.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }
});
function clavier(app) {
  for (const el of app.querySelectorAll(CLIQUABLES.replace(/#app /g, ''))) {
    if (el.closest('button, a') || el.hasAttribute('tabindex')) continue;
    el.tabIndex = 0; if (el.tagName !== 'TR') el.setAttribute('role', 'button');
  }
}
let largeur = innerWidth; addEventListener('resize', () => { if (innerWidth !== largeur) { largeur = innerWidth; fermerBulle(); } });

// ---------- abréviations des titres de colonnes ----------
const defTh = th => { const t = th.textContent.trim().toUpperCase(); return (th.closest('table.tab-def') && ENTETES_DEF[t]) || ENTETES[t]; };
let survol = 0, appui = 0, appuiFait = false;
document.addEventListener('mouseover', e => {
  const th = e.target.closest?.('#app thead th'); clearTimeout(survol);
  if (!th || !defTh(th) || dernierDoigt > Date.now() - 800) return; // au doigt : c'est l'appui long qui ouvre
  survol = setTimeout(() => { if (th.matches(':hover')) { ouvrirBulle(th, `<ul>${ligneDef(defTh(th))}</ul>`, 320); bulle.classList.add('bulle-p'); bulle._src = th; } }, 350);
});
document.addEventListener('mouseout', e => { const th = e.target.closest?.('#app thead th'); if (th && bulle?._src === th && !th.contains(e.relatedTarget)) fermerBulle(); });
// appui long au doigt ou au stylet : téléphone, tablette et ordinateur à écran tactile
let dernierDoigt = 0, x0 = 0, y0 = 0;
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return; dernierDoigt = Date.now();
  const th = e.target.closest?.('#app thead th'); appuiFait = false; clearTimeout(appui); if (!th || !defTh(th)) return;
  x0 = e.clientX; y0 = e.clientY;
  appui = setTimeout(() => { appuiFait = true; ouvrirBulle(th, `<ul>${ligneDef(defTh(th))}</ul>`, 320); bulle.classList.add('bulle-p'); bulle._src = th; }, 500);
}, { passive: true });
document.addEventListener('pointerup', () => clearTimeout(appui), { passive: true });
document.addEventListener('pointercancel', () => clearTimeout(appui), { passive: true });
document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clearTimeout(appui); }, { passive: true });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('#app thead th') && appuiFait) e.preventDefault(); });

// ---------- tri par en-tête ----------
const tri = {}; let triHash = '';
const valeur = td => {
  if (td?.dataset.tri != null) { const v = parseFloat(td.dataset.tri.replace(',', '.')); return isNaN(v) ? null : v; }
  let s = td.textContent.replace(/\u2212/g, '-').replace(/\s+/g, ' ').trim();
  if (td.classList.contains('nom')) return s.replace(/^\d+\s*/, '').toLowerCase();
  if (!s || s === '–' || s === '-' || s === '—') return null;
  let m = s.match(/^(-?\d+):(\d\d)/); if (m) return +m[1] * 60 + +m[2];
  m = s.replace(/\s/g, '').match(/^[+-]?\d+(?:[.,]\d+)?/); if (m) return parseFloat(m[0].replace(',', '.'));
  return s.toLowerCase();
};
const epingle = tr => tr.classList.contains('tot') || /^(Équipe|Total|Moyenne|Adversaire)\b/i.test(tr.cells[0]?.textContent.trim() || '') || /^(Équipe|Total)\b/i.test(tr.cells[1]?.textContent.trim() || '');
function triable(t) {
  if (t.closest('#dlg, .bulle') || t.matches('.ev, .acc-t, .rg-ph, .pman-t, .n3-acr, .ent-arbre, .ent-ex, .ent-s, .no-tri')) return false;
  if (!t.tHead || t.tHead.rows.length !== 1 || !t.tBodies[0]) return false;
  const n = t.tHead.rows[0].cells.length, rows = [...t.tBodies[0].rows];
  if (rows.length < 3) return false;
  return rows.every(r => r.cells.length === n && ![...r.cells].some(c => c.rowSpan > 1 || c.colSpan > 1) && !/\b(enf|parent|niv|sec|evo-r|abs-r|ent-sl|cv-)/.test(r.className));
}
function appliquer(t) {
  const k = t.dataset.trik, s = tri[k], ths = [...t.tHead.rows[0].cells];
  ths.forEach((th, i) => { const asc = !!s && s.c === i && s.d > 0, desc = !!s && s.c === i && s.d < 0; th.classList.toggle('tri-asc', asc); th.classList.toggle('tri-desc', desc); th.title = 'Cliquer pour trier'; th.tabIndex = 0; th.setAttribute('aria-sort', asc ? 'ascending' : desc ? 'descending' : 'none'); });
  if (!s) return;
  const tb = t.tBodies[0], rows = [...tb.rows], fixes = rows.filter(epingle), L = rows.filter(r => !fixes.includes(r));
  L.forEach((r, i) => r._o = r._o ?? i);
  L.sort((a, b) => {
    const va = valeur(a.cells[s.c]), vb = valeur(b.cells[s.c]);
    if (va == null && vb == null) return a._o - b._o; if (va == null) return 1; if (vb == null) return -1;
    const na = typeof va === 'number', nb = typeof vb === 'number';
    if (na !== nb) return na ? -1 : 1;
    return (na ? (va - vb) : va.localeCompare(vb, 'fr')) * s.d || a._o - b._o;
  });
  for (const r of [...L, ...fixes]) tb.append(r);
  L.forEach(r => r.cells[s.c]?.classList.add('tri-col'));
}
function trier(th) {
  const t = th.closest('table'), i = [...th.parentNode.cells].indexOf(th), k = t.dataset.trik; if (!k) return;
  // 1er clic : du plus grand au plus petit (noms : de A à Z) ; 2e clic : l'inverse ; 3e clic : ordre d'origine ; puis on recommence
  const L = [...t.tBodies[0].rows].filter(r => !epingle(r)), texte = L.length && typeof valeur(L[0].cells[i]) === 'string', d1 = texte ? 1 : -1;
  const s = tri[k]; if (!s || s.c !== i) tri[k] = { c: i, d: d1 }; else if (s.d === d1) tri[k] = { c: i, d: -d1 }; else delete tri[k];
  [...t.tBodies[0].rows].forEach(r => [...r.cells].forEach(c => c.classList.remove('tri-col')));
  if (!tri[k]) { const tb = t.tBodies[0], rows = [...tb.rows]; rows.filter(r => r._o != null).sort((a, b) => a._o - b._o).concat(rows.filter(epingle)).forEach(r => tb.append(r)); }
  appliquer(t);
}

// ---------- titres de colonnes qui restent visibles ----------
function entetes() {
  for (const t of document.querySelectorAll('#app table.tri-ok, #app table.fixe-ok')) {
    const th = t.tHead; if (!th) continue; const r = t.getBoundingClientRect(), h = th.offsetHeight;
    const dy = r.top < 0 && r.bottom > h * 2 ? Math.min(-r.top, r.height - h * 2) : 0;
    th.style.transform = dy > 0 ? `translateY(${dy}px)` : ''; th.classList.toggle('flotte', dy > 0);
  }
}
let rafE = 0; addEventListener('scroll', () => { if (!rafE) rafE = requestAnimationFrame(() => { rafE = 0; entetes(); }); }, { passive: true });

// ---------- légendes repliées et « ? » sur les chiffres calculés ----------
const phrases = html => html.split(/(?<=[.;:])\s+(?=(?:<[^>]+>\s*)*[A-ZÀ-ÖØ-ÞÉ«★])/).map(x => x.trim()).filter(Boolean);
function plier(app) {
  for (const p of app.querySelectorAll('p.leg-ext')) {
    const w = document.createElement('div'); w.className = 'leg-w';
    // explications des colonnes du tableau qui précède la légende
    w.innerHTML = `<button class="leg-b" type="button">? Légende</button><div hidden><ul class="leg-l">${phrases(p.innerHTML).map(x => `<li>${x}</li>`).join('')}</ul></div>`;
    p.replaceWith(w);
  }
  // « ? » à côté des libellés de chiffres calculés
  for (const el of app.querySelectorAll('span, b, div, h3, h4, .lab')) {
    if (el.children.length || el.closest('button, select, table, .bulle, .leg-w, #dlg')) continue;
    const k = LIBELLES[el.textContent.trim()]; if (!k) continue;
    el.insertAdjacentHTML('beforeend', `<button class="def-b" type="button" data-def="${k}" title="Comment c’est calculé">?</button>`);
  }
}

// ---------- affichage confortable / compact (retenu sur l'appareil) ----------
const LSK = 'bbco-compact';
export const compact = () => { try { return localStorage.getItem(LSK) === '1'; } catch (e) { return false; } };
export function basculerCompact() { try { localStorage.setItem(LSK, compact() ? '0' : '1'); } catch (e) { } document.body.classList.toggle('compact', compact()); majBoutonCompact(); }
function majBoutonCompact() { const b = document.querySelector('#b-compact'); if (b) b.textContent = compact() ? 'Affichage : compact' : 'Affichage : confortable'; }

// ---------- mode clair / sombre (retenu sur l'appareil) ----------
const LST = 'bbco-theme';
export const sombre = () => { try { return localStorage.getItem(LST) === 'sombre'; } catch (e) { return false; } };
function appliquerTheme() { document.documentElement.classList.toggle('sombre', sombre()); const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = sombre() ? '#121212' : '#b5121b'; const b = document.querySelector('#b-theme'); if (b) { b.textContent = sombre() ? 'Mode clair' : 'Mode sombre'; b.title = sombre() ? 'Passer en mode clair (choix gardé sur cet appareil)' : 'Passer en mode sombre (choix gardé sur cet appareil)'; } }
export function basculerTheme() { try { localStorage.setItem(LST, sombre() ? 'clair' : 'sombre'); } catch (e) { } appliquerTheme(); }

// ---------- après chaque dessin de la page ----------
export function apresRendu(app) {
  fermerBulle();
  document.body.classList.toggle('compact', compact()); majBoutonCompact(); appliquerTheme(); majTel();
  if (location.hash !== triHash) { for (const k in tri) delete tri[k]; triHash = location.hash; }
  plier(app); tableauxTel(app); clavier(app);
  let n = 0;
  for (const t of app.querySelectorAll('table')) {
    if (t.matches('.os-j')) continue; // tableaux U13M : leur propre tri
    if (triable(t)) {
      const sig = [...t.tHead.rows[0].cells].map(c => c.textContent.trim()).join('|');
      t.dataset.trik = (n++) + '|' + sig; t.classList.add('tri-ok'); appliquer(t);
    } else if (t.tHead && !t.closest('#dlg') && !t.matches('.acc-t')) t.classList.add('fixe-ok');
  }
  entetes();
}
