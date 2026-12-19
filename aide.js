// Aides d'affichage, appliquées après chaque dessin de la page :
// tri des tableaux par clic sur l'en-tête, titres de colonnes qui restent visibles, légendes repliées derrière « ? Légende »,
// explications des calculs (« ? » à côté des chiffres calculés), affichage confortable ou compact (retenu sur l'appareil).
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- explications des calculs : [titre, calcul, ce que ça montre] ----------
const D = {
  eval: ['Éval (évaluation)', 'Points + fautes provoquées + rebonds offensifs + rebonds défensifs + ballons gagnés − balles perdues − tirs ratés (2 et 3 pts) − lancers francs ratés.', 'La contribution globale en un seul chiffre : ce qui aide l’équipe compte en plus, ce qui la pénalise compte en moins. Plus c’est haut, mieux c’est.'],
  poss: ['Possessions', 'Nombre d’attaques notées dans Donkidunk (une action « Attaque » = une possession).', 'Le nombre de fois où l’équipe a eu le ballon. Sert de base aux calculs « par possession ».'],
  rendOff: ['Rendement offensif', 'Points marqués ÷ possessions.', 'Combien l’équipe marque en moyenne à chaque attaque. 1,00 = 100 points pour 100 attaques.'],
  rendDef: ['Rendement défensif', 'Points encaissés ÷ possessions de l’adversaire.', 'Combien l’adversaire marque à chaque attaque. Plus c’est bas, meilleure est la défense.'],
  rd: ['Rebonds défensifs (%)', 'Nos rebonds défensifs ÷ (nos rebonds défensifs + rebonds offensifs de l’adversaire).', 'La part des tirs ratés par l’adversaire que l’équipe récupère.'],
  ro: ['Rebonds offensifs (%)', 'Nos rebonds offensifs ÷ nos tirs ratés (2 et 3 pts).', 'La part de nos tirs ratés que l’équipe reprend.'],
  bgpb: ['Rendement BG / PB', 'Ballons gagnés ÷ balles perdues.', '1,00 = autant de ballons gagnés que perdus. Au-dessus de 1, l’équipe gagne plus de ballons qu’elle n’en perd.'],
  pbPoss: ['Balles perdues par possession', 'Balles perdues ÷ possessions.', 'La part des attaques qui se terminent par une perte de balle (0,20 = une attaque sur cinq).'],
  fp: ['Fautes provoquées', 'Équipe : fautes de l’adversaire sur la feuille de match. Joueur : tag « Faute » ou lancers francs obtenus sur nos attaques (une par action).', 'L’agressivité vers le panier : chaque faute provoquée rapproche l’adversaire des pénalités.'],
  jro: ['Marqués en jeu rapide', 'Points marqués sur les attaques « Transition » et « Surnombre ».', 'Ce que rapporte le jeu rapide, et sa part dans les points marqués.'],
  jrd: ['Encaissés sur jeu rapide', 'Points encaissés sur les attaques adverses qui ne sont pas du jeu placé.', 'Ce que l’adversaire marque en contre-attaque.'],
  c2: ['Encaissés en 2e chance', 'Points encaissés juste après un rebond offensif de l’adversaire.', 'Ce que coûtent les rebonds défensifs manqués.'],
  pct: ['Pourcentage aux tirs', 'Tirs réussis ÷ tirs tentés.', 'L’adresse. Calculé seulement si les tentatives sont connues.'],
  min: ['Minutes', 'Temps de jeu tiré de la feuille de match e-Marque.', 'Le temps passé sur le terrain.'],
  ppp: ['Points par possession', 'Points marqués ÷ possessions notées.', 'L’efficacité de l’attaque : 1,00 = 1 point par attaque en moyenne.'],
  topp: ['Pertes par possession', 'Balles perdues ÷ possessions notées (sans les matchs « plays seulement »).', 'La part des attaques perdues : plus c’est bas, mieux c’est.'],
  fpp: ['Fautes provoquées par possession', 'Fautes provoquées ÷ possessions notées.', 'Avec quelle fréquence l’attaque provoque une faute.'],
  avec: ['Avec / sans chaque joueur', 'Points par possession quand le joueur est sur le terrain, moins points par possession quand il n’y est pas (seulement les possessions où le cinq est noté). Couleur seulement si les deux côtés ont au moins N possessions.', 'L’effet du joueur sur l’efficacité de l’attaque. Ce n’est que l’attaque (la défense n’est pas notée) et seulement les possessions notées : à lire sur plusieurs matchs, pas sur un seul.'],
  poss3: ['% poss.', 'Part des possessions du tableau (ligne principale), ou de sa ligne principale (sous-ligne).', 'Ce qui a été le plus joué.'],
  ro1: ['RO · rebonds offensifs', 'Rebonds pris sur nos tirs ratés.', ''], rd1: ['RD · rebonds défensifs', 'Rebonds pris sur les tirs ratés de l’adversaire.', ''],
  bg1: ['BG · ballons gagnés', 'Interceptions et pertes de balle provoquées chez l’adversaire.', ''], pb1: ['PB · balles perdues', 'Pertes de balle en attaque.', ''],
  to1: ['TO · pertes de balle', 'Balles perdues sur les possessions notées.', '']
};
// textes de la page qui reçoivent un « ? » (texte exact d'un élément sans enfant)
const LIBELLES = { 'Éval': 'eval', 'Possessions': 'poss', 'Rendement offensif': 'rendOff', 'Rendement défensif': 'rendDef', 'Rebonds défensifs': 'rd', 'Rebonds offensifs': 'ro',
  'Rendement BG / PB': 'bgpb', 'Balles perdues par possession': 'pbPoss', 'Fautes provoquées': 'fp', 'marqués en jeu rapide': 'jro', 'dont encaissés sur jeu rapide': 'jrd', 'dont encaissés en 2e chance': 'c2',
  'Avec / sans chaque joueur': 'avec' };
// en-têtes de tableau → explication ajoutée à la légende du tableau
const ENTETES = { 'ÉVAL': 'eval', 'EVAL': 'eval', 'MIN': 'min', 'FP': 'fp', 'RO': 'ro1', 'RD': 'rd1', 'BG': 'bg1', 'PB': 'pb1', 'TO': 'to1', 'PTS / POSS.': 'ppp', 'TO / POSS.': 'topp', 'FAUTES / POSS.': 'fpp',
  '% 2 PTS': 'pct', '% 3 PTS': 'pct', '% LF': 'pct', '%': 'pct', '% POSS.': 'poss3', 'PTS/POSS AVEC': 'ppp', 'TO/POSS AVEC': 'topp' };
const ligneDef = k => { const [t, c, s] = D[k]; return `<li><b>${esc(t)}</b> : ${esc(c)}${s ? ` <span class="mut">${esc(s)}</span>` : ''}</li>`; };

// ---------- bulle (légende ou explication) ----------
let bulle = null;
function fermerBulle() { if (bulle) { bulle.remove(); bulle = null; } }
function ouvrirBulle(btn, html) {
  fermerBulle(); bulle = document.createElement('div'); bulle.className = 'bulle'; bulle.innerHTML = html; document.body.append(bulle);
  const r = btn.getBoundingClientRect(), w = Math.min(560, innerWidth - 16); bulle.style.width = w + 'px';
  let x = r.right + scrollX - w; if (x < scrollX + 8) x = scrollX + 8; bulle.style.left = x + 'px'; bulle.style.top = (r.bottom + scrollY + 6) + 'px';
}
document.addEventListener('click', e => {
  const b = e.target.closest('.leg-b, .def-b');
  if (b) { e.preventDefault(); e.stopPropagation(); if (bulle && bulle._src === b) { fermerBulle(); return; }
    const html = b.classList.contains('def-b') ? `<ul>${ligneDef(b.dataset.def)}</ul>` : b.nextElementSibling?.innerHTML || '';
    ouvrirBulle(b, html); bulle._src = b; return; }
  if (bulle && !e.target.closest('.bulle')) fermerBulle();
  if (e.target.closest('#b-compact')) { basculerCompact(); return; }
  const th = e.target.closest('table.tri-ok > thead th'); if (th && !document.documentElement.classList.contains('vue-fiches')) trier(th);
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape') fermerBulle(); });
let largeur = innerWidth; addEventListener('resize', () => { if (innerWidth !== largeur) { largeur = innerWidth; fermerBulle(); } });

// ---------- tri par en-tête ----------
const tri = {}; let triHash = '';
const valeur = td => {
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
  ths.forEach((th, i) => { th.classList.toggle('tri-asc', !!s && s.c === i && s.d > 0); th.classList.toggle('tri-desc', !!s && s.c === i && s.d < 0); th.title = 'Cliquer pour trier'; });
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
  const L = [...t.tBodies[0].rows].filter(r => !epingle(r)), texte = L.length && typeof valeur(L[0].cells[i]) === 'string';
  const s = tri[k]; tri[k] = s && s.c === i ? { c: i, d: -s.d } : { c: i, d: texte ? 1 : -1 };
  [...t.tBodies[0].rows].forEach(r => [...r.cells].forEach(c => c.classList.remove('tri-col')));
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
  const tables = [...app.querySelectorAll('table')];
  for (const p of app.querySelectorAll('p.leg-ext')) {
    const w = document.createElement('div'); w.className = 'leg-w';
    // explications des colonnes du tableau qui précède la légende
    let t = p.previousElementSibling; while (t && !t.matches('table') && !t.querySelector?.('table')) t = t.previousElementSibling;
    const tab = t?.matches('table') ? t : t?.querySelector('table'); const defs = tab ? colonnes(tab) : [];
    w.innerHTML = `<button class="leg-b" type="button">? Légende${defs.length ? ' et calculs' : ''}</button><div hidden><b class="bulle-t">Légende</b><ul>${phrases(p.innerHTML).map(x => `<li>${x}</li>`).join('')}</ul>${defs.length ? `<b class="bulle-t">Calculs</b><ul>${defs.map(ligneDef).join('')}</ul>` : ''}</div>`;
    p.replaceWith(w); if (tab) tab.dataset.legende = 1;
  }
  // tableau avec des colonnes calculées mais sans légende : bouton « ? Calculs »
  for (const t of tables) {
    if (t.dataset.legende || t.closest('#dlg, .bulle') || t.matches('.ev, .acc-t')) continue; const defs = colonnes(t); if (!defs.length) continue;
    const bloc = t.closest('.scroll, .deco') || t; if (bloc.nextElementSibling?.classList.contains('leg-w')) continue;
    const w = document.createElement('div'); w.className = 'leg-w'; w.innerHTML = `<button class="leg-b" type="button">? Calculs</button><div hidden><b class="bulle-t">Calculs</b><ul>${defs.map(ligneDef).join('')}</ul></div>`;
    bloc.after(w); t.dataset.legende = 1;
  }
  // « ? » à côté des libellés de chiffres calculés
  for (const el of app.querySelectorAll('span, b, div, h3, h4, .lab')) {
    if (el.children.length || el.closest('button, select, table, .bulle, .leg-w, #dlg')) continue;
    const k = LIBELLES[el.textContent.trim()]; if (!k) continue;
    el.insertAdjacentHTML('beforeend', `<button class="def-b" type="button" data-def="${k}" title="Comment c’est calculé">?</button>`);
  }
}
const colonnes = t => { const ks = []; for (const th of t.tHead?.rows[0]?.cells || []) { const k = ENTETES[th.textContent.trim().toUpperCase()]; if (k && !ks.includes(k)) ks.push(k); } return ks; };

// ---------- affichage confortable / compact (retenu sur l'appareil) ----------
const LSK = 'bbco-compact';
export const compact = () => { try { return localStorage.getItem(LSK) === '1'; } catch (e) { return false; } };
export function basculerCompact() { try { localStorage.setItem(LSK, compact() ? '0' : '1'); } catch (e) { } document.body.classList.toggle('compact', compact()); majBoutonCompact(); }
function majBoutonCompact() { const b = document.querySelector('#b-compact'); if (b) b.textContent = compact() ? 'Affichage : compact' : 'Affichage : confortable'; }

// ---------- après chaque dessin de la page ----------
export function apresRendu(app) {
  fermerBulle();
  document.body.classList.toggle('compact', compact()); majBoutonCompact();
  if (location.hash !== triHash) { for (const k in tri) delete tri[k]; triHash = location.hash; }
  plier(app);
  let n = 0;
  for (const t of app.querySelectorAll('table')) {
    if (triable(t)) {
      const sig = [...t.tHead.rows[0].cells].map(c => c.textContent.trim()).join('|');
      t.dataset.trik = (n++) + '|' + sig; t.classList.add('tri-ok'); appliquer(t);
    } else if (t.tHead && !t.closest('#dlg') && !t.matches('.acc-t')) t.classList.add('fixe-ok');
  }
  entetes();
}
