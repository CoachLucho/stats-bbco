// ================= Équipe NM3 =================
import { lev } from './outils.js';
import * as ANA from './analyse.js';
import * as TIR from './tirs.js';
// Analyse des plays (systèmes) et des cinq joueurs sur le terrain, d'après le CSV Donkidunk.
// Une ligne du CSV = une possession offensive : bouton = play, tags = résultat + un tag « cinq » (ex. « AB / Cd / Ef / Gh / Ij »).
// Données dans des collections à part : nm3_joueurs, nm3_matchs, nm3_cal, et le document config/nm3.

// ---------- calculs (sans DOM, utilisables aussi hors de l'appli) ----------
export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const estCinq = tag => /\//.test(tag || '');
export const acronymes = tag => String(tag || '').split('/').map(x => x.trim()).filter(Boolean);
export function role(tag) {
  const n = norm(tag);
  if (/^2pts?marqu/.test(n)) return 'r2m'; if (/^2pts?rat/.test(n)) return 'r2r';
  if (/^3pts?marqu/.test(n)) return 'r3m'; if (/^3pts?rat/.test(n)) return 'r3r';
  if (/^pertedeballe|^perte$/.test(n)) return 'perte'; if (/^fautes?$/.test(n)) return 'faute';
  let x = /^lf([123])marqu/.exec(n); if (x) return 'lf' + x[1] + 'm'; x = /^lf([123])rat/.exec(n); if (x) return 'lf' + x[1] + 'r';
  if (estCinq(tag)) return 'cinq';
  return '';
}
// nom de play : fautes de frappe corrigées (« Tansition » → « Transition ») d'après la liste des plays connus
export const PLAYS = ['Transition', 'Corne', 'Fist', 'Chest', 'RJ Fond', 'RJ Côté', 'Tete 2/3', 'Zone 3/2', '2'];
export function canonPlay(b) { const n = norm(b); if (!n) return b; const ex = PLAYS.find(p => norm(p) === n); if (ex) return ex; if (n.length >= 4) { const c = PLAYS.filter(p => norm(p).length >= 4 && lev(norm(p), n) <= 1); if (c.length === 1) return c[0]; } return b; }
export const vide = () => ({ poss: 0, m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, to: 0, f: 0, pts: 0, tx: 0, tax: 0, pnd: 0 });
// tx / tax : tirs marqués / pris sans détail 2 ou 3 pts ; pnd : possessions sans détail (match « plays seulement ») : ni 2/3 pts, ni LF, ni balles perdues, ni fautes
export const tirsM = a => a.m2 + a.m3 + (a.tx || 0), tirsA = a => a.a2 + a.a3 + (a.tax || 0), possDet = a => a.poss - (a.pnd || 0);
export function ajoute(a, b) { for (const k in b) if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; return a; }
// une possession : points, tirs, lancers francs, perte, faute provoquée (une seule par possession : tag « Fautes » ou lancers francs obtenus)
export function possession(ev) {
  const r = ev.t.map(role), o = vide(); o.poss = 1;
  if (r.includes('r2m')) { o.m2 = 1; o.a2 = 1; } else if (r.includes('r2r')) o.a2 = 1;
  if (r.includes('r3m')) { o.m3 = 1; o.a3 = 1; } else if (r.includes('r3r')) o.a3 = 1;
  for (const x of r) if (/^lf\dm$/.test(x)) { o.lfm++; o.lfa++; } else if (/^lf\dr$/.test(x)) o.lfa++;
  if (r.includes('perte')) o.to = 1;
  if (r.includes('faute') || o.lfa) o.f = 1;
  o.pts = 2 * o.m2 + 3 * o.m3 + o.lfm;
  return o;
}
// ---------- direct : fusion d'un nouvel export Donkidunk avec ce qui est déjà importé ----------
// Les exports n'ont pas d'heure : on compare les actions (play, résultat, cinq) et on cherche où le
// dernier fichier s'arrêtait. Export cumulé (tout depuis le début) → on garde le nouveau, corrections
// comprises ; export qui recommence plus loin → on ajoute ce qui manque ; fichier plus ancien → rien.
export function signature(ev, choix) {
  const res = ev.t.filter(t => !estCinq(t)).map(norm).sort().join(',');
  const cinq = ev.t.filter(estCinq).map(t => acronymes(t).map(a => choix[norm(a)] || norm(a)).sort().join('+')).sort().join(';');
  return norm(canonPlay(ev.b)) + '|' + res + '|' + cinq;
}
export function fusion(A, B, sA, sB) {
  const nA = A.length, nB = B.length;
  if (!nA) return { mode: 'nouveau', events: B, nouveaux: nB, corriges: 0 };
  if (!nB) return { mode: 'ancien', events: A, nouveaux: 0, corriges: 0 };
  const ega = (i, j) => sA[i] === sB[j];
  // fin du dernier import retrouvée dans le nouveau fichier (3 dernières actions à la suite)
  const k = Math.min(3, nA), fins = [];
  for (let j = k - 1; j < nB; j++) { let ok = true; for (let x = 0; x < k; x++) if (!ega(nA - 1 - x, j - x)) { ok = false; break; } if (ok) fins.push(j); }
  if (fins.length) {
    const j = fins.includes(nA - 1) ? nA - 1 : fins.reduce((a, b) => Math.abs(b - (nA - 1)) < Math.abs(a - (nA - 1)) ? b : a);
    const avant = Math.max(0, nA - 1 - j), events = [...A.slice(0, avant), ...B];
    let corriges = 0; for (let i = 0; i <= j; i++) { const a = i + nA - 1 - j; if (a >= 0 && a < nA && !ega(a, i)) corriges++; }
    const nouveaux = nB - 1 - j;
    return { mode: nouveaux ? (avant ? 'suite' : 'cumul') : 'identique', events, nouveaux, corriges };
  }
  // fichier plus ancien : il est le début de ce qui est déjà là
  let pre = 0; while (pre < Math.min(nA, nB) && ega(pre, pre)) pre++;
  if (nB <= nA && pre === nB) return { mode: 'ancien', events: A, nouveaux: 0, corriges: 0 };
  // même match retouché dans Donkidunk (actions modifiées ou supprimées) : la majorité des actions concordent
  let eq = 0; for (let i = 0; i < Math.min(nA, nB); i++) if (ega(i, i)) eq++;
  if (eq / Math.min(nA, nB) >= 0.6) return { mode: 'cumul', events: B, nouveaux: Math.max(0, nB - nA), corriges: Math.min(nA, nB) - eq };
  return { mode: 'aucun', events: null, nouveaux: nB, corriges: 0 };
}

// clé d'un cinq : identifiants triés (le même cinq écrit dans un autre ordre donne la même clé)
export const cleCinq = ids => [...ids].sort().join('+');
// objets rangés par nom de play, de cinq ou de joueur : sans prototype (un play nommé « __proto__ » ou « constructor » ne casse rien)
const D0 = () => Object.create(null);
// stats d'un match : équipe, par cinq, par play, par play et par cinq
export function statsMatch(m) {
  const tot = vide(), cinq = D0(), play = D0(), pc = D0(), sans = [], multi = [];
  // match saisi « plays seulement » (tableau par play : possessions, tirs pris, tirs marqués, points) : pas de cinq
  if (Array.isArray(m.parPlay)) { for (const x of m.parPlay) { const o = { ...vide(), poss: x.poss || 0, tx: x.marques || 0, tax: x.tirs || 0, pts: x.pts || 0, pnd: x.poss || 0 }; ajoute(tot, o); ajoute(play[x.play] = play[x.play] || vide(), o); } return { tot, cinq, play, pc, sans, multi, parPlay: true }; }
  (m.events || []).forEach((ev, i) => {
    const o = possession(ev); ajoute(tot, o);
    const p = ev.b || '?'; ajoute(play[p] = play[p] || vide(), o);
    const tags = ev.t.filter(estCinq);
    if (!tags.length) { sans.push(i); return; }
    if (tags.length > 1) multi.push(i);
    const ids = (m.cinqs || {})[tags[0]]; if (!ids || !ids.length) { sans.push(i); return; }
    const k = cleCinq(ids);
    cinq[k] = cinq[k] || { ...vide(), ids: [...ids] }; ajoute(cinq[k], o);
    pc[p] = pc[p] || D0(); pc[p][k] = pc[p][k] || { ...vide(), ids: [...ids] }; ajoute(pc[p][k], o);
  });
  return { tot, cinq, play, pc, sans, multi };
}
// cumul de plusieurs matchs ; filtre par play (p) ou par cinq (k)
export function cumul(ms, p = '', k = '', J = []) {
  const tot = vide(), cinq = D0(), play = D0();
  for (const m of ms) {
    const s = m.stats; if (!s) continue;
    // joueurs choisis : seulement les possessions où ils sont tous sur le terrain
    if (!k && J.length) { for (const [pp, L] of Object.entries(s.pc)) { if (p && pp !== p) continue; for (const [kk, a] of Object.entries(L)) { const ids = s.cinq[kk]?.ids || a.ids || []; if (!J.every(j => ids.includes(j))) continue; ajoute(tot, a); ajoute(play[pp] = play[pp] || vide(), a); cinq[kk] = cinq[kk] || { ...vide(), ids }; ajoute(cinq[kk], a); } } continue; }
    if (k) { for (const [pp, L] of Object.entries(s.pc)) { if (p && pp !== p) continue; const a = L[k]; if (!a) continue; ajoute(tot, a); ajoute(play[pp] = play[pp] || vide(), a); } continue; }
    const src = p ? (s.pc[p] || {}) : s.cinq;
    for (const [kk, a] of Object.entries(src)) { cinq[kk] = cinq[kk] || { ...vide(), ids: a.ids }; ajoute(cinq[kk], a); }
    if (p) { if (s.play[p]) { ajoute(tot, s.play[p]); ajoute(play[p] = play[p] || vide(), s.play[p]); } }
    else { ajoute(tot, s.tot); for (const [pp, a] of Object.entries(s.play)) ajoute(play[pp] = play[pp] || vide(), a); }
  }
  return { tot, cinq, play };
}
// reconnaissance d'une abréviation : alias déjà confirmé, sinon début du prénom, sinon début d'un mot du nom, sinon lettres dans l'ordre
export function resoudre(acr, joueurs) {
  const a = norm(acr); if (!a) return { id: null, sur: false, cands: [] };
  const al = joueurs.filter(j => (j.alias || []).some(x => norm(x) === a));
  if (al.length === 1) return { id: al[0].id, sur: true, cands: [al[0].id] };
  const mots = j => norm(j.nom || '') ? String(j.nom).split(/[\s-]+/).map(norm).filter(Boolean) : [];
  const sousSeq = (s, w) => { if (!w || w[0] !== s[0]) return false; let i = 0; for (const ch of w) if (ch === s[i]) i++; return i === s.length; };
  const niveaux = [j => norm(j.prenom).startsWith(a), j => mots(j).some(w => w.startsWith(a)), j => sousSeq(a, norm(j.prenom)) || mots(j).some(w => sousSeq(a, w))];
  for (const f of niveaux) { const c = joueurs.filter(f); if (c.length === 1) return { id: c[0].id, sur: false, cands: [c[0].id] }; if (c.length > 1) return { id: null, sur: false, cands: c.map(j => j.id) }; }
  return { id: null, sur: false, cands: [] };
}
// lit un fichier Donkidunk (déjà converti en { cols, events }) : abréviations rencontrées et cinq par colonne
export function analyse(cols, events, joueurs) {
  const tagsCinq = cols.filter(estCinq), acr = {};
  for (const t of tagsCinq) for (const a of acronymes(t)) { const k = norm(a); acr[k] = acr[k] || { brut: new Set(), n: 0 }; acr[k].brut.add(a); }
  for (const ev of events) for (const t of ev.t.filter(estCinq)) for (const a of acronymes(t)) acr[norm(a)].n++;
  const L = Object.entries(acr).map(([k, v]) => { const brut = [...v.brut]; const r = resoudre(brut[0], joueurs); return { k, brut, n: v.n, ...r, choix: r.id }; }).sort((x, y) => y.n - x.n);
  return { tagsCinq, acr: L };
}
export const cinqsDepuis = (tagsCinq, choix) => Object.fromEntries(tagsCinq.map(t => [t, [...new Set(acronymes(t).map(a => choix[norm(a)]).filter(Boolean))]]));

// ---------- affichage ----------
let H = null; // fonctions de l'appli (esc, toast, ecrire…) fournies par app.js
export function init(h) { H = h; }
const N = () => H.st.n3;
// saison choisie dans l'appli (menu Saison, comme les U18) ; un match ou une ligne du calendrier sans saison est de 2026-2027 (même règle que les U18)
const SAISON_1 = '2026-2027';
const saison = () => (H.saison && H.saison()) || SAISON_1;
const deSaison = x => (x.saison || SAISON_1) === saison();
const MS = () => N().matchs.filter(deSaison), CAL = () => N().cal.filter(deSaison);
const jN = id => N().joueurs.find(j => j.id === id);
const court = id => { const j = jN(id); return j ? (j.prenom || '').split(' ')[0] : '?'; };
const nomCinq = ids => [...ids].sort((a, b) => (jN(a)?.num ?? 999) - (jN(b)?.num ?? 999)).map(court).join(' · ');
const auj = () => new Date().toLocaleDateString('fr-CA');
const ratio = (a, b) => b ? a / b : null;
const f2 = x => x == null ? '–' : x.toFixed(2).replace('.', ',');
const pcT = (m, a) => a ? Math.round(100 * m / a) + ' %' : '–';
const aPoss = m => !!(m.stats && m.stats.tot.poss);
const aIndiv = m => !!(m.indiv && Object.keys(m.indiv).length);
const matchsAnalyses = () => MS().filter(m => m.stats && (aPoss(m) || aIndiv(m) || TIR.aCarte(m))).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
// ---------- stats joueurs d'un match (posts du club, feuilles de stats…) : m.indiv = { idJoueur: { pts, reb, pd, int, ctr, ev, tm, ta, t3m, t3a, lfm, lfa, mvp } }
const IND = [['pts', 'Pts'], ['reb', 'Reb'], ['ro', 'RO'], ['rd', 'RD'], ['pd', 'Passes'], ['int', 'Int.'], ['ctr', 'Contres'], ['to', 'TO'], ['fp', 'FP'], ['ev', 'Eff'], ['sec', 'Min'], ['fte', 'Fautes']];
// Eff (Efficiency Rating) : même calcul que les U18 et les U13, dès que toutes les stats du joueur sont connues ; sinon la note publiée par le club (x.ev), qui suit la même formule
const erN3 = x => [x.pts, x.reb, x.pd, x.int, x.ctr, x.to, x.tm, x.ta, x.lfm, x.lfa].some(v => v == null) ? null : x.pts + x.reb + x.pd + x.int + x.ctr - x.to - (x.ta - x.tm) - (x.lfa - x.lfm);
const statInd = (x, k) => k === 'ev' ? erN3(x) ?? x.ev : x[k];
const LEG_ER = '<b>Eff</b> (Efficiency Rating) = points + rebonds + passes + interceptions + contres − tirs ratés − lancers francs ratés − TO. Les fautes ne comptent pas. <b>TO</b> : balles perdues. <b>FP</b> : fautes provoquées.';
const SANS_COULEUR = ['sec', 'fte', 'to', 'ro', 'rd']; // minutes et fautes commises : pas de « meilleur »
// arrondi à la seconde avant de séparer minutes et secondes (119,6 s = 2:00, pas 1:60)
export const mmss = v => { if (v == null) return ''; const t = Math.round(v); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const valInd = (k, v, moy) => v == null ? v : k === 'sec' ? mmss(v) : moy ? v.toFixed(1).replace('.', ',') : v;
const INDR = [['t', 'Tirs'], ['t3', '3 pts'], ['lf', 'LF']];
// réussis/tentés ; tentatives inconnues (feuille de match) : « 7/– »
const fr = (x, k) => x[k + 'a'] != null ? `${x[k + 'm'] ?? 0}/${x[k + 'a']}` : x[k + 'm'] != null ? `${x[k + 'm']}/–` : '';
const res = m => m.score && m.score.nous != null && m.score.eux != null ? (m.score.nous > m.score.eux ? 'V' : m.score.nous < m.score.eux ? 'D' : 'N') : '';
// logos des adversaires (Réglages NM3) : clé = nom du club sans le numéro d'équipe (« - 1 », « - 2 »)
export const cleAdv = a => norm(String(a || '').replace(/\s*-\s*\d+\s*$/, ''));
const initiales = a => String(a || '?').replace(/\s*-\s*\d+\s*$/, '').replace(/^(IE|AL|AS|CJF|GCO|ASPTT)\s*-?\s*/i, '').split(/[\s'’-]+/).filter(w => w.length > 2 || /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const logoAdv = (a, t = 26) => { const u = (N().cfg.logos || {})[cleAdv(a)]; return u ? `<span class="n3-logo" style="width:${t}px;height:${t}px"><img src="${esc(u)}" alt=""></span>` : `<span class="n3-logo vide" style="width:${t}px;height:${t}px;font-size:${Math.round(t * .38)}px">${esc(initiales(a))}</span>`; };

// couleurs : meilleur en jaune, moins bon en rouge, parmi les lignes assez fournies
function extremes(vals, sens) {
  const ok = vals.filter(v => v != null); if (ok.length < 2) return () => '';
  const max = Math.max(...ok), min = Math.min(...ok); if (max === min) return () => '';
  const best = sens > 0 ? max : min, worst = sens > 0 ? min : max;
  return v => v == null ? '' : v === best ? 'best' : v === worst ? 'worst' : '';
}
const POSS_MIN = 1;
// pastilles : valeur brute de chaque ligne, sans ajustement ; jaune = meilleure, rouge = moins bonne de la colonne.
// Les remises en jeu (RJ Fond, RJ Côté) ne sont pas un choix de jeu : leurs lignes n'ont pas de pastille.
// colonnes colorées : [numérateur, dénominateur (1 pour un nombre brut)], sens (1 = plus c'est haut mieux c'est)
const COLS_EFF = {
  ppp: [a => [a.pts, a.poss], 1], top: [a => [a.to, possDet(a)], -1], fpp: [a => [a.f, possDet(a)], 1],
  p2: [a => [a.m2, a.a2], 1], p3: [a => [a.m3, a.a3], 1], pt: [a => [tirsM(a), tirsA(a)], 1], plf: [a => [a.lfm, a.lfa], 1],
  pts: [a => [a.pts, 1], 1], poss: [a => [a.poss, 1], 1], to: [a => [a.to, possDet(a) ? 1 : 0], -1], f: [a => [a.f, possDet(a) ? 1 : 0], 1]
};
const estRJ = p => /^RJ\b/i.test(String(p || ''));
const valCol = (k, a) => { if (!a || a.poss < POSS_MIN) return null; const [n, d] = COLS_EFF[k][0](a); return d > 0 ? n / d : null; };
function couleurs(lignes) {
  const C = {};
  for (const [k, [, sens]] of Object.entries(COLS_EFF)) { const ex = extremes(lignes.map(l => l.rj ? null : valCol(k, l.a)), sens); C[k] = l => l.rj ? '' : ex(valCol(k, l.a)); }
  return C;
}
// classement des cinq, joueurs, groupes et plays : points par possession, puis pertes par possession (moins = mieux), puis nombre de possessions
const ppp = a => ratio(a.pts, a.poss) ?? -1, tpp = a => ratio(a.to, possDet(a)) ?? 9;
const classe = (x, y) => (ppp(y) - ppp(x)) || (tpp(x) - tpp(y)) || (y.poss - x.poss);
// tableau d'efficacité (même colonnes que l'Excel « Efficacité play ») ; lignes = [{ lab, a, sous }]
function tableEff(lignes, total, titreCol) {
  const C = couleurs(lignes);
  // ★ seuil simple : meilleure ligne parmi celles d'au moins N possessions (5 % des possessions du tableau, 3 minimum), remises en jeu exclues
  const totP = lignes.reduce((x, l) => x + (l.a?.poss || 0), 0), N = Math.max(3, Math.round(totP * 0.05));
  const elig = lignes.filter(l => !l.rj && l.a && l.a.poss >= N).sort((x, y) => classe(x.a, y.a)), etoile = elig.length >= 2 ? elig[0] : null;
  const xb = (e, v) => `<span class="xb ${e || ''}">${v}</span>`;
  const nd = [...lignes.map(l => l.a), total].some(a => a && a.pnd);
  const ligne = (l, tot) => { const a = l.a, g = (k, v) => tot ? v : xb(C[k](l), v), rien = a.pnd && a.pnd === a.poss, D = v => rien ? '<span class="mut">–</span>' : v;
    return `<tr${tot ? ' class="tot"' : ''}><td class="nom">${l === etoile ? `<span class="etoile" title="Meilleur parmi les lignes d’au moins ${N} possessions">★</span> ` : ''}${l.lab}${l.sous ? `<div class="mut" style="font:400 12px 'Sans'">${l.sous}</div>` : ''}</td>
    <td>${D(a.m2 + '/' + a.a2)}</td><td class="pc2">${D(g('p2', pcT(a.m2, a.a2)))}</td>
    <td>${D(a.m3 + '/' + a.a3)}</td><td class="pc2">${D(g('p3', pcT(a.m3, a.a3)))}</td>
    <td>${tirsM(a)}/${tirsA(a)}</td><td class="pc2">${g('pt', pcT(tirsM(a), tirsA(a)))}</td>
    <td>${D(a.lfm + '/' + a.lfa)}</td><td class="pc2">${D(g('plf', pcT(a.lfm, a.lfa)))}</td>
    <td>${D(g('to', a.to))}</td><td>${D(g('f', a.f))}</td><td class="big">${g('pts', a.pts)}</td><td>${g('poss', a.poss)}</td>
    <td class="big">${g('ppp', f2(ratio(a.pts, a.poss)))}</td><td>${D(g('top', f2(ratio(a.to, possDet(a)))))}</td><td>${D(g('fpp', f2(ratio(a.f, possDet(a)))))}</td></tr>`; };
  return `<div class="deco scroll serre n3-t"><table><thead><tr><th class="g">${titreCol}</th><th>2 pts</th><th>%</th><th>3 pts</th><th>%</th><th>Tirs</th><th>%</th><th>LF</th><th>%</th><th>TO</th><th>Fautes</th><th>Pts</th><th>Poss.</th><th>Pts / poss.</th><th>TO / poss.</th><th>Fautes / poss.</th></tr></thead>
  <tbody>${lignes.map(l => ligne(l)).join('')}${total ? ligne({ lab: 'Total', a: total }, true) : ''}</tbody></table></div>
  <p class="mut leg-ext">Possessions = actions notées. Points = 2 pts + 3 pts + lancers francs marqués. Fautes = fautes provoquées (tag « Fautes » ou lancers francs obtenus, une par possession). <span class="xb best">Jaune</span> meilleur, <span class="xb worst">rouge</span> moins bon de chaque colonne (valeur brute, même sur une seule possession). Les remises en jeu (RJ Fond, RJ Côté) n’ont pas de pastille : ce n’est pas un choix de jeu.${etoile ? ` <span class="etoile">★</span> = meilleure ligne parmi celles d’au moins ${N} possessions (5 % des ${totP} possessions du tableau, 3 minimum) : points par possession, puis moins de pertes, puis plus de possessions.` : ''}${nd ? ' <b>Match « plays seulement »</b> (tableau par play, sans détail) : compté dans les possessions, les tirs et les points, pas dans 2 pts, 3 pts, LF, balles perdues (TO) et fautes ; TO / poss. et fautes / poss. calculés sans ses possessions.' : ''}</p>`;
}
// ---------- lecture rapide : ce qui ressort, en quelques lignes ----------
export function lectureRapide(cinq, play, marques) { // marques : points réellement marqués (score), pour montrer la part notée
  const L = Object.values(cinq || {}); if (!L.length) return '';
  const T = L.reduce((x, a) => ajoute(x, a), vide()); if (T.poss < 6) return '';
  const moins = (A, B) => { const o = vide(); for (const k in o) o[k] = (A[k] || 0) - (B[k] || 0); return o; };
  const fmtA = a => `<b>${f2(ratio(a.pts, a.poss))}</b> pt/poss · ${f2(ratio(a.to, possDet(a)))} perte/poss · ${a.poss} poss`;
  const sans = off => ` <span class="mut">(sans : ${f2(ratio(off.pts, off.poss))} pt/poss · ${f2(ratio(off.to, possDet(off)))} perte/poss)</span>`;
  const N = Math.max(3, Math.round(T.poss * 0.05)), lignes = [], tel = { g: {} };
  // cinq : le meilleur et le moins bon parmi ceux d'au moins N possessions (seuil annoncé dans la légende ;
  // un cinq d'une seule possession à 3 points n'est jamais « meilleur cinq »)
  const tous = [...L].sort(classe), assez = tous.filter(a => a.poss >= N);
  if (tous.length >= 2) {
    tel.cinq = assez[0] || null; tel.cinqM = assez.length >= 2 ? assez[assez.length - 1] : null;
    if (assez.length) lignes.push(`<div class="lr-l"><span class="xb best">Meilleur cinq (≥ ${N} poss)</span> ${esc(nomCinq(assez[0].ids))} : ${fmtA(assez[0])}</div>`);
    if (assez.length >= 2) lignes.push(`<div class="lr-l"><span class="xb worst">Cinq le moins efficace (≥ ${N} poss)</span> ${esc(nomCinq(assez[assez.length - 1].ids))} : ${fmtA(assez[assez.length - 1])}</div>`);
  }
  // chaque joueur : avec lui sur le terrain / sans lui
  const ids = [...new Set(L.flatMap(a => a.ids))];
  const J = ids.map(j => { const on = L.filter(a => a.ids.includes(j)).reduce((x, a) => ajoute(x, a), vide()); return { j, on, off: moins(T, on) }; })
    .map(x => ({ ...x, d: { ppp: ratio(x.on.pts, x.on.poss) - (ratio(x.off.pts, x.off.poss) ?? 0), top: (ratio(x.on.to, possDet(x.on)) ?? 0) - (ratio(x.off.to, possDet(x.off)) ?? 0), fpp: (ratio(x.on.f, possDet(x.on)) ?? 0) - (ratio(x.off.f, possDet(x.off)) ?? 0), pt: ((ratio(tirsM(x.on), tirsA(x.on)) ?? 0) - (ratio(tirsM(x.off), tirsA(x.off)) ?? 0)) } }));
  const Jok = J.filter(x => x.on.poss >= N && x.off.poss >= N).sort((x, y) => classe(x.on, y.on));
  if (Jok.length) tel.j = Jok[0];
  if (Jok.length) { const x = Jok[0]; lignes.push(`<div class="lr-l"><span class="xb best">Meilleur joueur (≥ ${N} poss)</span> ${esc(court(x.j))} sur le terrain : ${fmtA(x.on)}${sans(x.off)}</div>`); }
  // groupes de 3 et 2 joueurs ensemble sur le terrain
  const min = Math.max(5, Math.round(T.poss * 0.12));
  for (const taille of [3, 2]) {
    const G = D0();
    for (const a of L) { const ids2 = [...a.ids].sort(); const rec = (i, pris) => { if (pris.length === taille) { const k = pris.join('+'); (G[k] = G[k] || { ...vide(), ids: pris }); ajoute(G[k], a); return; } for (let j = i; j < ids2.length; j++) rec(j + 1, [...pris, ids2[j]]); }; rec(0, []); }
    const gs = Object.values(G).filter(g => g.poss >= min && T.poss - g.poss >= 1).sort(classe);
    if (gs.length) tel.g[taille] = gs[0];
    if (gs.length) { const g = gs[0]; lignes.push(`<div class="lr-l"><span class="xb best">Meilleur ${taille === 3 ? 'trio' : 'duo'} (≥ ${min} poss)</span> ${esc(g.ids.map(court).join(' + '))} ensemble : ${fmtA(g)}${sans(moins(T, g))}</div>`); }
  }
  const sg = v => (v >= 0.005 ? '+' : v <= -0.005 ? '−' : '') + f2(Math.abs(v));
  const assezJ = x => x.on.poss >= N && x.off.poss >= N; // seuil simple : couleur seulement si « avec » et « sans » ont chacun au moins N possessions
  const chip = x => `<span class="xb ${!assezJ(x) ? 'peu' : x.d.ppp >= 0.1 ? 'best' : x.d.ppp <= -0.1 ? 'worst' : ''}" title="${x.on.poss} poss avec, ${x.off.poss} sans${assezJ(x) ? '' : ` : moins de ${N} d’un côté, pas de couleur`}">${esc(court(x.j))} ${sg(x.d.ppp)}${x.d.top >= 0.05 ? ' · plus de pertes' : x.d.top <= -0.05 ? ' · moins de pertes' : ''}</span>`;
  const Js = J.filter(x => x.off.poss >= 1).sort((x, y) => (y.d.ppp - x.d.ppp) || (x.d.top - y.d.top) || (y.on.poss - x.on.poss));
  if (Js.length) lignes.push(`<div class="lr-l"><span class="lab">Avec / sans chaque joueur</span> <span class="lr-ch">${Js.map(chip).join(' ')}</span> <span class="mut">(points par possession avec lui moins sans lui ; jaune ≥ +0,10, rouge ≤ −0,10, seulement si « avec » et « sans » ont chacun au moins ${N} possessions, sinon en gris ; « plus de pertes » / « moins de pertes » : au moins 0,05 perte par possession de plus ou de moins quand il est sur le terrain)</span></div>`);
  // plays (sans les remises en jeu) : le meilleur et le moins bon parmi ceux joués au moins N fois (seuil de la légende)
  const ps = Object.entries(play || {}).filter(([p, a]) => !estRJ(p) && a.poss >= 1).map(([p, a]) => ({ p, a })).sort((x, y) => classe(x.a, y.a)), psN = ps.filter(x => x.a.poss >= N);
  if (ps.length >= 2) { tel.pB = psN[0] || null; tel.pM = psN.length >= 2 ? psN[psN.length - 1] : null; }
  if (ps.length >= 2 && psN.length) {
    lignes.push(`<div class="lr-l"><span class="xb best">Meilleur play (joué ≥ ${N} fois)</span> ${esc(psN[0].p)} : ${fmtA(psN[0].a)}${psN.length >= 2 ? ` · <span class="xb worst">Le moins efficace (≥ ${N})</span> ${esc(psN[psN.length - 1].p)} : ${fmtA(psN[psN.length - 1].a)}` : ''}</div>`);
  }
  const det = Js.length ? `<details class="lr-d"><summary>Détail avec / sans chaque joueur</summary><div class="deco scroll serre n3-t"><table><thead><tr><th class="g">Joueur</th><th>Poss. avec</th><th>Pts/poss avec</th><th>sans</th><th>TO/poss avec</th><th>sans</th><th>Fautes/poss avec</th><th>sans</th><th>% tirs avec</th><th>sans</th></tr></thead><tbody>${Js.map(x => {
    const c = (v, bon) => !assezJ(x) || Math.abs(v) < bon ? '' : (v > 0) ? 'best' : 'worst';
    return `<tr><td class="nom">${esc(court(x.j))}</td><td>${x.on.poss}</td><td class="big"><span class="xb ${c(x.d.ppp, 0.1)}">${f2(ratio(x.on.pts, x.on.poss))}</span></td><td>${f2(ratio(x.off.pts, x.off.poss))}</td>
    <td><span class="xb ${c(-x.d.top, 0.05)}">${f2(ratio(x.on.to, possDet(x.on)))}</span></td><td>${f2(ratio(x.off.to, possDet(x.off)))}</td>
    <td><span class="xb ${c(x.d.fpp, 0.05)}">${f2(ratio(x.on.f, possDet(x.on)))}</span></td><td>${f2(ratio(x.off.f, possDet(x.off)))}</td>
    <td><span class="xb ${c(x.d.pt, 0.08)}">${pcT(tirsM(x.on), tirsA(x.on))}</span></td><td>${pcT(tirsM(x.off), tirsA(x.off))}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="mut leg-ext">« Avec » = possessions où le joueur est sur le terrain, « sans » = les autres possessions (cinq noté). Écart brut, sans ajustement. <span class="xb best">Jaune</span> : au moins +0,10 pt/poss, −0,05 perte/poss, +0,05 faute provoquée/poss ou +8 points de % aux tirs avec lui ; <span class="xb worst">rouge</span> : l’inverse.</p></details>` : '';
  if (!lignes.length) return '';
  if (TELN()) {
    // téléphone : avec lui / sans lui en barres, puis les meilleurs ensemble, puis les plays
    const mx = Math.max(0.05, ...Js.map(x => Math.abs(x.d.ppp)));
    const barres = Js.map(x => { const v = x.d.ppp, w = Math.round(50 * Math.abs(v) / mx), c = !assezJ(x) ? 'gris' : v >= 0.1 ? 'best' : v <= -0.1 ? 'worst' : v >= 0 ? 'clair' : 'rose';
      return `<div class="tn-b"><span>${esc(court(x.j))}</span><u>${v >= 0 ? `<s class="${c}" style="left:50%;width:${w}%"></s>` : `<s class="${c}" style="right:50%;width:${w}%"></s>`}</u><b class="${c}">${sg(v)}</b></div>`; }).join('');
    const ens = (lab, ids, a, off) => `<div class="tn-e"><span class="xb best">${lab}</span><div class="tn-n"><b>${esc(ids.map(court).join(' + '))}</b><small>${a.poss} poss ensemble</small></div><div class="tn-v"><b>${f2(ratio(a.pts, a.poss))}</b> <small>pt/poss</small>${off ? `<small>sans : ${f2(ratio(off.pts, off.poss))} · TO / poss ${f2(ratio(a.to, possDet(a)))}</small>` : ''}</div></div>`;
    const E = [tel.g[3] && ens('Trio', tel.g[3].ids, tel.g[3], moins(T, tel.g[3])), tel.g[2] && ens('Duo', tel.g[2].ids, tel.g[2], moins(T, tel.g[2])), tel.j && ens('Joueur', [tel.j.j], tel.j.on, tel.j.off), tel.cinq && ens('Cinq', tel.cinq.ids, tel.cinq, moins(T, tel.cinq))].filter(Boolean).join('');
    const P = (lab, cl, x) => x ? `<div class="tn-p"><span class="xb ${cl}">${lab}</span><b>${esc(x.p)}</b><span>${f2(ratio(x.a.pts, x.a.poss))} · ${x.a.poss} poss</span></div>` : '';
    return `${Js.length ? `<div class="card tn-c"><p class="tn-h"><b>Avec lui sur le terrain</b><small>écart pt / poss</small></p>${barres}<details class="lr-d"><summary>Pertes, fautes et % aux tirs avec / sans</summary>${det.replace(/^<details class="lr-d"><summary>[^<]*<\/summary>/, '').replace(/<\/details>$/, '')}</details></div>` : ''}
      ${E ? `<div class="card tn-c"><p class="tn-h"><b>Meilleurs ensemble</b><small>pts par possession</small></p>${E}</div>` : ''}
      ${tel.pB ? `<div class="card tn-c">${P('Meilleur play', 'best', tel.pB)}${P('Moins efficace', 'worst', tel.pM)}</div>` : ''}
      <p class="mut leg-ext">${T.poss} possessions avec cinq noté · ${T.pts} pts notés${marques ? ` sur ${marques} marqués (${Math.round(100 * T.pts / marques)} %)` : ''}. Avec lui : points par possession avec lui sur le terrain moins sans lui ; jaune ≥ +0,10, rouge ≤ −0,10, gris si moins de ${N} possessions d’un côté. Trio et duo : au moins ${min} possessions ensemble ; joueur, cinq et play : au moins ${N}. Classement : points par possession, puis moins de pertes, puis plus de possessions.</p>`;
  }
  return `<div class="card lr"><h3>Lecture rapide <span class="mut" style="font:400 12px 'Sans'">${T.poss} possessions avec cinq noté · ${T.pts} pts notés${marques ? ` sur ${marques} marqués (${Math.round(100 * T.pts / marques)} %)` : ''}</span></h3>${lignes.join('')}${det}
  <p class="mut leg-ext" style="margin-top:6px">Classement : points par possession, puis à égalité moins de pertes par possession, puis plus de possessions. Valeurs brutes, sans ajustement. Seuils : cinq, joueur et play ≥ ${N} possessions (5 % du total, 3 minimum) ; trio et duo ≥ ${min} possessions ensemble (12 %, 5 minimum).</p></div>`;
}
const lignesCinq = (cinq) => Object.entries(cinq).sort((x, y) => y[1].poss - x[1].poss || (y[1].pts - x[1].pts)).map(([k, a]) => ({ lab: esc(nomCinq(a.ids)), a, k }));
const ordrePlays = ['Transition', 'Corne', 'Fist', 'Chest', 'RJ Fond', 'RJ Côté', 'Tete 2/3', 'Zone 3/2', '2'];
const triPlays = ps => [...ps].sort((a, b) => { const i = ordrePlays.indexOf(a), j = ordrePlays.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b); });
const lignesPlay = play => triPlays(Object.keys(play)).map(p => ({ lab: esc(p), a: play[p], rj: estRJ(p) }));
const esc = s => H.esc(s);
// boutons « joueur sur le terrain » et menu des cinq (match, saison, comparer)
function barreJoueurs(cinqs, sel, act, extra = '') {
  const js = [...new Set(Object.values(cinqs).flatMap(c => c.ids || []))].map(jN).filter(Boolean).sort((a, b) => (a.num ?? 999) - (b.num ?? 999));
  return js.length ? `<div class="selj"><span class="lab">Joueur sur le terrain</span><div class="chips">${js.map(j => `<button class="chip ${sel.includes(j.id) ? 'on' : ''}" data-act="${act}" data-k="${esc(j.id)}" ${extra}>${esc(court(j.id))}</button>`).join('')}${sel.length ? `<button class="chip" data-act="${act}" data-k="" ${extra}>✕ Tous</button>` : ''}</div>${sel.length ? `<span class="mut">cinq avec ${sel.map(court).map(esc).join(' et ')}</span>` : ''}</div>` : '';
}
function menuCinq(cinqs, ks, k, sel, attr) {
  return ks.length ? `<div class="selj"><span class="lab">Cinq</span><select ${attr} style="min-width:320px;max-width:100%"><option value="">${sel.length ? `Tous les cinq avec ${esc(sel.map(court).join(' et '))} (${ks.length})` : `Tous les cinq (${ks.length})`}</option>${ks.map(x => `<option value="${esc(x)}" ${x === k ? 'selected' : ''}>${esc(nomCinq(cinqs[x].ids))} · ${cinqs[x].poss} poss.</option>`).join('')}</select></div>` : '';
}
const togJ = (L, k) => !k ? [] : (L || []).includes(k) ? L.filter(x => x !== k) : [...(L || []), k];
const chips = (vals, cur, act, extra = '') => `<div class="chips">${vals.map(([k, l]) => `<button class="chip ${cur === k ? 'on' : ''}" data-act="${act}" data-k="${esc(k)}" ${extra}>${l}</button>`).join('')}</div>`;

// ---------- vue : matchs ----------
export function vMatchs() {
  const ed = H.peut('csvNM3'), a = auj(), ms = MS();
  const cal = [...CAL()].sort((x, y) => (x.date || '').localeCompare(y.date || ''));
  if (!cal.length && !ms.length) return `<div class="card"><h2>NM3 BBCO</h2><p>Aucune donnée NM3 pour l’instant. ${ed ? 'Restaurez le fichier de départ NM3 dans Réglages › Sauvegarde, puis importez vos CSV Donkidunk.' : ''}</p></div>`;
  const prochain = cal.find(c => c.date >= a && !ms.some(m => m.id === c.id && aPoss(m))), direct = ms.find(m => m.enCours);
  const rows = cal.map(c => {
    const m = ms.find(x => x.id === c.id), sc = c.score || m?.score, r = sc && sc.nous != null ? (sc.nous > sc.eux ? 'V' : sc.nous < sc.eux ? 'D' : 'N') : '';
    const titre = `<td><b>${esc(c.journee)}</b> ${logoAdv(c.adversaire)} ${esc(c.adversaire)} <span class="mut">${esc(H.frDate(c.date))}${c.heure && !sc ? ' · ' + esc(c.heure) : ''}</span></td><td><span class="mut">${c.domicile ? 'Domicile' : 'Extérieur'}</span></td><td>${r ? `<b class="${r === 'V' ? 'ok' : r === 'D' ? 'bad' : ''}">${r}</b> ${sc.nous} - ${sc.eux}` : '<span class="mut">–</span>'}</td>`;
    if (m && m.stats && (aPoss(m) || m.parPlay || aIndiv(m)) || (c.date && c.date <= a)) {
      const cv = couverture(m), t = m?.stats?.tot, go = m ? ` style="cursor:pointer" data-go="n-${esc(m.id)}"` : '';
      const det = [t && t.poss ? `${+t.poss} poss. · ${f2(ratio(t.pts, t.poss))} pt / poss.` : '', m && aIndiv(m) && cv.k !== 'j' ? '+ stats joueurs' : ''].filter(Boolean).join(' · ');
      const act = !m || !aPoss(m) && !m.parPlay ? (ed ? `<button class="mini" data-act="n3imp" data-id="${esc(c.id)}">Importer</button>${m ? '' : ` <button class="mini ghost" data-go="n-${esc(c.id)}">Stats joueurs</button>`}${c.date === a ? ` <button class="mini" data-go="n-${esc(c.id)}">Direct</button>` : ''}` : '') : m.stats.sans.length ? `<span class="pill">${m.stats.sans.length} sans cinq</span>` : '';
      const aT = m && peutDecider() && aTraiterN3(m).length ? ` <span class="pill or" title="Temps de jeu ou joueur à vérifier">À traiter</span>` : '';
      return `<tr class="cv-${cv.k}${cv.k === 'r' ? ' manque' : ''}"${go}>${titre}<td class="cov-c">${pillCouv(cv, false)}<div class="mut cov-d">${esc(cv.det)}${det ? ' · ' + det : ''}</div></td><td class="cov-a">${act}${aT}</td></tr>`;
    }
    return `<tr class="avenir">${titre}<td>${c === prochain ? '<span class="pill">Prochain match</span>' : '<span class="mut">À venir</span>'}</td><td></td></tr>`;
  }).join('');
  return `<div class="row" style="margin-bottom:14px"><h2 class="grow">Matchs NM3</h2>${ed ? '<button onclick="location.hash=\'import\'">Importer un match</button>' : ''}</div>
  ${prochain ? `<div class="bloc"><span class="lab" style="color:#fff">Prochain match</span>${logoAdv(prochain.adversaire, 30)}<span class="pill">${esc(H.frDate(prochain.date))}${prochain.heure ? ' · ' + esc(prochain.heure) : ''} · ${esc(prochain.adversaire)} · ${prochain.domicile ? 'domicile' : 'extérieur'}</span>${ed && prochain.date === a && !direct ? `<span class="grow"></span><button data-go="n-${esc(prochain.id)}">Direct : premier CSV</button>` : ''}</div>` : ''}
  ${direct ? `<div class="direct vif" style="cursor:pointer" data-go="n-${esc(direct.id)}"><span class="dot"></span><div class="grow"><b>Direct</b><span>${esc(direct.journee)} · ${esc(direct.adversaire)} · mis à jour à ${esc(direct.maj || '')} · ${(direct.events || []).length} actions</span></div><button>Ouvrir</button></div>` : ''}
  ${bilanCouv(cal, a)}<div class="card scroll" style="padding:0"><table class="n3-liste"><tbody>${rows}</tbody></table></div>`;
}
function bilanCouv(cal, a) {
  const joues = cal.filter(c => c.date && c.date < a); if (!joues.length) return '';
  const g = { c: [], p: [], j: [], r: [] }; for (const c of joues) g[couverture(MS().find(m => m.id === c.id)).k].push(c.journee);
  const L = [['c', 'complet', 'complets'], ['p', 'en morceaux', 'en morceaux'], ['j', 'stats joueurs seulement', 'stats joueurs seulement'], ['r', 'sans donnée', 'sans donnée']].filter(([k]) => g[k].length);
  return `<div class="card cov-bilan"><b>${joues.length} match${joues.length > 1 ? 's' : ''} joué${joues.length > 1 ? 's' : ''}</b>${L.map(([k, l1, l2]) => `<span><span class="cov ${k}">${g[k].length} ${g[k].length > 1 ? l2 : l1}</span> <span class="mut cov-d">${g[k].join(', ')}</span></span>`).join('')}</div>`;
}

// ce qu'on a d'un match joué : match complet, morceaux (vidéo partielle, plays seulement), stats joueurs seulement, rien
const QTL = ['QT1', 'QT2', 'QT3', 'QT4', 'Prol.'];
export function couverture(m) {
  if (m && m.enCours && aPoss(m)) return { k: 'p', lab: 'En direct', det: `mis à jour à ${m.maj || '?'} · ${(m.events || []).length} actions` };
  if (m && aPoss(m) && !m.partiel && !m.parPlay) return { k: 'c', lab: 'Match complet', det: 'tout le match tagué' };
  if (m && m.parPlay) return { k: 'p', lab: 'Morceaux', det: 'plays seulement (ni cinq, ni joueurs)' };
  if (m && aPoss(m) && m.partiel) return { k: 'p', lab: 'Morceaux', det: (m.partiel.qt?.length ? m.partiel.qt.map(q => QTL[q - 1]).join(', ') + ' seulement' : 'vidéo partielle') + (m.partiel.note ? ' · ' + m.partiel.note : '') };
  if (m && aIndiv(m)) return { k: 'j', lab: 'Stats joueurs seulement', det: 'pas de CSV Donkidunk' };
  return { k: 'r', lab: 'Aucune donnée', det: 'ni CSV, ni stats' };
}
const pillCouv = (cv, det = true) => `<span class="cov ${cv.k}">${cv.lab}</span>${det ? ` <span class="mut cov-d">${esc(cv.det)}</span>` : ''}`;

// ---------- vue : un match ----------
function enteteTel(m, s, sc) {
  const ec = sc.nous != null && sc.eux != null ? sc.nous - sc.eux : null, cv = couverture(m.virtuel ? null : m);
  return `<div class="t-mh"><a class="t-ret" href="#matchs" aria-label="Retour aux matchs"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span>NM3 · ${esc(m.journee || '')} · ${esc(H.frDate(m.date))} · ${m.domicile ? 'domicile' : 'extérieur'}</span></a>
   <div class="t-sco"><div><b>BBCO</b><small>NM3</small></div><p>${sc.nous != null ? `<span style="color:${ec > 0 ? '#7fe0a4' : ec < 0 ? '#ff8a8f' : '#fff'}">${sc.nous}</span> <i>-</i> ${sc.eux}` : '–'}</p><div style="text-align:right"><b>${esc(m.adversaire || '')}</b><small class="${ec > 0 ? 'g' : ec < 0 ? 'p' : ''}">${ec == null ? '' : ec > 0 ? 'Victoire +' + ec : ec < 0 ? 'Défaite ' + ec : 'Égalité'}</small></div></div>
   ${(m.qt || []).some(Boolean) ? `<div class="t-qt">${m.qt.map((q, i) => q ? `<span class="qt qt2"><span class="qh qa"><i>Q${i + 1}</i><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${q.n ?? '–'}</b></span><span class="qh qd">-<b>${q.e ?? '–'}</b></span></span>` : '<span></span>').join('')}</div>` : ''}
   <p class="tn-cov"><span class="cov ${cv.k}">${cv.lab}</span>${s.tot.poss ? ` ${f2(ratio(s.tot.pts, s.tot.poss))} pt/poss · ${+s.tot.poss} possessions` : ''}</p></div>`;
}
const TELN = () => matchMedia('(max-width: 700px)').matches;
export function vMatch(id) {
  const n = N(); let m = n.matchs.find(x => x.id === id);
  if (!m) { const c = n.cal.find(x => x.id === id); if (!c || !(H.peut('csvNM3') || H.peut('statsNM3'))) return `<p>Match introuvable. <a href="#matchs">Retour</a></p>`; m = nouveauMatch(c); m.virtuel = true; }
  if (!m.stats) m.stats = statsMatch(m);
  const s = m.stats, sc = m.score || {}, pp = !!s.parPlay, sp = !aPoss(m) && !pp;
  const tabs = [...(pp || sp ? [] : [['cinq', 'Cinq sur le terrain']]), ...(sp ? [] : [['plays', 'Plays']]), ...(pp || sp ? [] : [['analyse', 'Analyse']]), ...((aIndiv(m) || H.peut('statsNM3') || peutFeuille()) && !H.masque('n3joueurs') ? [['joueurs', 'Joueurs']] : []), ...((pp || sp) && anaJ([m]) ? [['analyse', 'Analyse']] : []), ...(TIR.aCarte(m) && !H.masque('n3joueurs') ? [['carte', 'Carte']] : []), ...(pp || sp ? [] : [['events', 'Événements']]), ...(H.canEdit() && !m.virtuel ? [['infos', 'Infos']] : []), ...(peutDecider() && !m.virtuel && (m.minutesFeuille?.total || aIndiv(m)) ? [['traiter', `À traiter${aTraiterN3(m).length ? ` (${aTraiterN3(m).length})` : ''}`]] : [])];
  if (TELN() && !pp && aPoss(m) && lectureRapide(s.cinq, s.play)) tabs.unshift(['ressort', 'Ce qui ressort']);
  const tab = tabs.some(([k]) => k === n.tab[id]) ? n.tab[id] : tabs[0][0];
  let h = TELN() ? enteteTel(m, s, sc) + (tab === 'infos' || !tabs.some(([k]) => k === 'infos') ? barreDirect(m) : '') + `<div class="t-ong">${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="n3tab" data-k="${k}" data-id="${esc(id)}">${l}</button>`).join('')}</div>` : `<p><a class="retour" href="#matchs">← Matchs</a></p><div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">NM3 · ${esc(m.journee || '')} · ${esc(H.frDate(m.date))} · ${m.domicile ? 'domicile' : 'extérieur'}</span><h2 class="n3-h2">BBCO – ${logoAdv(m.adversaire, 44)} ${esc(m.adversaire || '')}</h2><div style="margin:4px 0 2px">${(cv => `<span class="cov ${cv.k}">${cv.lab}</span> <span class="cov-d" style="color:#ddd">${esc(cv.det)}</span>`)(couverture(m.virtuel ? null : m))}</div>${(m.qt || []).some(Boolean) ? `<div class="n3-qt">${m.qt.map((q, i) => q ? `<span class="pill"><small>QT${i + 1}</small> ${q.n ?? '–'}-${q.e ?? '–'}</span>` : '').join(' ')}${m.fautesAdv != null ? ` <span class="mut" style="color:#ccc">· ${m.fautesAdv} fautes adverses</span>` : ''}</div>` : ''}
   ${s.tot.poss ? `<span class="mut" style="color:#ccc">${+s.tot.poss} possessions · ${+s.tot.pts} pts notés · ${f2(ratio(s.tot.pts, s.tot.poss))} pt / possession</span>` : ''}</div>
   ${sc.nous != null ? `<div class="score"><span style="color:${sc.nous > sc.eux ? '#7fe0a4' : sc.nous < sc.eux ? '#ff8a8f' : '#fff'}">${sc.nous}</span> - ${sc.eux}</div>` : ''}</div>
   ${barreDirect(m)}
   <div class="tabs">${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="n3tab" data-k="${k}" data-id="${esc(id)}">${l}</button>`).join('')}</div>`;
  if (tab === 'ressort') return h + lectureRapide(s.cinq, s.play, m.partiel ? null : sc.nous);
  if (pp) h += `<div class="issue">Match saisi d’après un tableau par play (possessions, tirs pris, tirs marqués, points) : pas de cinq, ni de détail 2 pts / 3 pts, LF, pertes ou fautes.</div>`;
  if (s.sans.length && TELN()) h += `<div class="tn-sans"><span>${s.sans.length} possession${s.sans.length > 1 ? 's' : ''} sans cinq noté</span>${legN(`<li>Ligne${s.sans.length > 1 ? 's' : ''} ${s.sans.slice(0, 12).map(i => i + 2).join(', ')}${s.sans.length > 12 ? '…' : ''} du CSV.</li><li>Comptées dans le total et les plays, pas dans les cinq.</li>`)}</div>`;
  else if (s.sans.length) h += `<div class="issue">${s.sans.length} possession(s) sans cinq noté (ligne${s.sans.length > 1 ? 's' : ''} ${s.sans.slice(0, 12).map(i => i + 2).join(', ')}${s.sans.length > 12 ? '…' : ''} du CSV) : comptée(s) dans le total et les plays, pas dans les cinq.</div>`;
  if (s.multi.length) h += `<div class="issue">${s.multi.length} possession(s) avec deux cinq notés (lignes ${s.multi.slice(0, 12).map(i => i + 2).join(', ')}) : seul le premier est compté.</div>`;
  if (['cinq', 'plays', 'joueurs'].includes(tab) && !pp && !TELN()) h += lectureRapide(s.cinq, s.play, m.partiel ? null : sc.nous);
  const plays = triPlays(Object.keys(s.play));
  // filtre par joueur (cinq où il est sur le terrain), commun aux onglets Cinq et Plays
  const avecJ = (ids, sel) => sel.every(j => (ids || []).includes(j));
  const selJ = (n.tab[id + ':j'] || []).filter(j => Object.values(s.cinq).some(c => c.ids.includes(j)));
  const barreJ = () => barreJoueurs(s.cinq, selJ, 'n3joueur', `data-id="${esc(id)}"`);
  if (tab === 'cinq') {
    const p = plays.includes(n.tab[id + ':p']) ? n.tab[id + ':p'] : '';
    const src = Object.fromEntries(Object.entries(p ? (s.pc[p] || {}) : s.cinq).filter(([k]) => avecJ(s.cinq[k]?.ids, selJ))), tot = selJ.length ? Object.values(src).reduce((a, x) => ajoute(a, x), vide()) : p ? s.play[p] : s.tot;
    h += `<div class="selj"><span class="lab">Play</span>${chips([['', 'Tous les plays'], ...plays.map(x => [x, esc(x)])], p, 'n3play', `data-id="${esc(id)}"`)}</div>` + barreJ();
    h += Object.keys(src).length ? tableEff(lignesCinq(src), tot, p ? `Cinq · ${esc(p)}` : 'Cinq sur le terrain') : '<p class="mut">Aucun cinq avec ce joueur sur ce play.</p>';
  }
  if (tab === 'plays') {
    const ks = Object.keys(s.cinq).filter(k => avecJ(s.cinq[k].ids, selJ)).sort((a, b) => s.cinq[b].poss - s.cinq[a].poss), k = ks.includes(n.tab[id + ':k']) ? n.tab[id + ':k'] : '';
    h += barreJ();
    h += menuCinq(s.cinq, ks, k, selJ, `data-n3cinqsel="${esc(id)}"`);
    let lignes, tot;
    if (k) { const play = {}; for (const [pp, L] of Object.entries(s.pc)) if (L[k]) play[pp] = L[k]; lignes = lignesPlay(play); tot = s.cinq[k]; }
    else if (selJ.length) { const play = {}; for (const [pp, L] of Object.entries(s.pc)) for (const [kk, a] of Object.entries(L)) if (ks.includes(kk)) ajoute(play[pp] = play[pp] || vide(), a); lignes = lignesPlay(play); tot = Object.values(play).reduce((a, x) => ajoute(a, x), vide()); }
    else { lignes = lignesPlay(s.play); tot = s.tot; }
    h += tableEff(lignes, tot, k ? 'Play · ce cinq' : selJ.length ? `Play · ${esc(selJ.map(court).join(' + '))} sur le terrain` : 'Play');
  }
  if (tab === 'analyse') h += ongletAnalyse(pp ? null : s, [m]);
  if (tab === 'events') h += eventsHtml(m);
  if (tab === 'joueurs') h += joueursHtml(m);
  if (tab === 'carte') h += carteMatch(m);
  if (tab === 'infos') h += infosHtml(m);
  if (tab === 'traiter') h += traiterHtml(m);
  return h;
}
const clsRes = r => ({ r2m: 't-ok', r3m: 't-ok', r2r: 't-rate', r3r: 't-rate', perte: 't-perte', faute: 't-faute' })[r] || (/^lf\dm$/.test(r) ? 't-lfok' : /^lf\dr$/.test(r) ? 't-lfrate' : '');
function eventsHtml(m) {
  const n = N(), F = n.tab[m.id + ':ef'] || {}, plays = triPlays([...new Set(m.events.map(e => e.b))]), ed = H.peut('evNM3');
  const idsDe = e => { const tc = e.t.filter(estCinq); return tc.length ? (m.cinqs || {})[tc[0]] || [] : []; };
  const joueurs = [...new Set(m.events.flatMap(idsDe))].map(jN).filter(Boolean).sort((a, b) => (a.num ?? 999) - (b.num ?? 999));
  const L = m.events.map((e, i) => ({ e, i })).filter(({ e }) => (!F.b || e.b === F.b) && (!F.j || idsDe(e).includes(F.j)) && (!F.g || (F.g === 'sans' ? !e.t.some(estCinq) : e.t.some(t => !estCinq(t) && clsRes(role(t)) === F.g))));
  const opt = (v, cur, lab = v) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(lab)}</option>`, actif = F.b || F.j || F.g;
  return `<div class="card"><div class="row filtres-ev">
    <label>Play<br><select data-n3evf="b" data-id="${esc(m.id)}"><option value="">Tous</option>${plays.map(p => opt(p, F.b)).join('')}</select></label>
    <label>Joueur sur le terrain<br><select data-n3evf="j" data-id="${esc(m.id)}"><option value="">Tous</option>${joueurs.map(j => opt(j.id, F.j, court(j.id))).join('')}</select></label>
    ${actif ? `<button class="ghost" data-act="n3evx" data-id="${esc(m.id)}">Effacer les filtres</button>` : ''}<span class="grow"></span>${ed ? `<button class="ghost" data-act="n3evAdd" data-id="${esc(m.id)}">Ajouter</button>` : ''}</div>
  <p class="mut">${L.length} possession(s)${actif ? ' sur ' + m.events.length : ''}.${ed ? ' Touchez une ligne pour la modifier' : ''} (numéro = ligne du CSV).</p>
  <div class="legende leg-f"><span class="lab">Filtrer par tag :</span>${[['t-ok', 'Tir réussi'], ['t-rate', 'Tir raté'], ['t-lfok', 'LF réussi'], ['t-lfrate', 'LF raté'], ['t-perte', 'Perte de balle'], ['t-faute', 'Faute'], ['sans', 'Sans cinq']].map(([k, l]) => `<button type="button" class="tag ${k === 'sans' ? 't-j' : k}${F.g === k ? ' on' : F.g ? ' off' : ''}" data-act="n3evg" data-k="${k}" data-id="${esc(m.id)}">${l}</button>`).join('')}</div>
  <div class="scroll"><table class="ev n3-ev"><thead><tr><th>Ligne</th><th>Catégorie</th><th>Play</th><th>Tags</th></tr></thead><tbody>${L.map(({ e, i }) => {
    const ids = idsDe(e), res = e.t.filter(t => !estCinq(t));
    return `<tr class="r-att" ${ed ? `data-n3ev="${i}" data-id="${esc(m.id)}" style="cursor:pointer"` : ''}><td>${i + 2}</td><td><span class="cat c-att">${esc(e.c || 'Play')}</span></td><td><span class="btn-ev">${esc(e.b)}</span></td>
    <td>${res.map(t => `<span class="tag ${clsRes(role(t))}">${esc(t)}</span>`).join('') || '<span class="mut">sans tir</span>'} ${ids.length ? ids.map(id => `<span class="tag t-j">${esc(court(id))}</span>`).join('') : '<span class="tag t-perte" style="opacity:.6">aucun cinq</span>'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}
// panneau d'édition d'une possession (comme dans les U18) : play, résultat, lancers francs, cinq sur le terrain
function ouvrirPossession(m, i) {
  const n = N(), nouv = i < 0, e = nouv ? { c: 'Play', b: triPlays([...new Set(m.events.map(x => x.b))])[0] || PLAYS[0], t: [] } : JSON.parse(JSON.stringify(m.events[i]));
  const res = [...new Set([...(m.cols || []).filter(c => !estCinq(c)), '2 pts marqué', '2 pts raté', '3 pts marqué', '3 pts raté', 'Perte de balle', 'Fautes'])];
  const lf = res.filter(t => /^lf/i.test(norm(t))).sort(), tirs = res.filter(t => !/^lf/i.test(norm(t)));
  const tc0 = e.t.find(estCinq); let ids = tc0 ? [...((m.cinqs || {})[tc0] || [])] : [];
  const joueurs = [...n.joueurs].sort((a, b) => (a.num ?? 999) - (b.num ?? 999)), plays = triPlays([...new Set([...PLAYS, ...m.events.map(x => x.b)])]);
  const dlg = document.querySelector('#dlg');
  const draw = () => {
    dlg.innerHTML = `<h3>${nouv ? 'Nouvelle possession' : 'Ligne ' + (i + 2)}</h3>
    <p class="lab" style="margin:12px 0 4px">Play</p><div class="chips">${plays.map(p => `<button class="chip ${e.b === p ? 'on' : ''}" data-n3pb="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    <p class="lab" style="margin:12px 0 4px">Résultat</p><div class="chips">${tirs.map(t => `<button class="chip ${e.t.includes(t) ? 'on' : ''}" data-n3chip="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    ${lf.length ? `<p class="lab" style="margin:12px 0 4px">Lancers francs</p><div class="chips">${lf.map(t => `<button class="chip ${e.t.includes(t) ? 'on' : ''}" data-n3chip="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    <p class="lab" style="margin:12px 0 4px">Cinq sur le terrain <span class="mut">(${ids.length}/5)</span></p><div class="chips">${joueurs.map(j => `<button class="chip ${ids.includes(j.id) ? 'on' : ''}" data-n3pj="${esc(j.id)}">${j.num != null ? '#' + esc(j.num) + ' ' : ''}${esc(court(j.id))}</button>`).join('')}</div>
    <div class="row" style="margin-top:16px"><button id="n3ev-ok">Valider</button><button class="ghost" id="n3ev-x">Annuler</button>${nouv ? '' : '<button class="noir" id="n3ev-del">Supprimer</button>'}</div>`;
    dlg.querySelectorAll('[data-n3pb]').forEach(b => b.onclick = () => { e.b = b.dataset.n3pb; draw(); });
    dlg.querySelectorAll('[data-n3chip]').forEach(b => b.onclick = () => { const t = b.dataset.n3chip, r = role(t);
      if (e.t.includes(t)) e.t = e.t.filter(x => x !== t);
      else { // contraires : marqué / raté du même tir ou du même lancer franc
        const base = r && r.replace(/[mr]$/, ''); e.t = [...e.t.filter(x => !(base && role(x) && role(x) !== r && role(x).replace(/[mr]$/, '') === base)), t]; }
      draw(); });
    dlg.querySelectorAll('[data-n3pj]').forEach(b => b.onclick = () => { const j = b.dataset.n3pj; if (ids.includes(j)) ids = ids.filter(x => x !== j); else if (ids.length < 5) ids.push(j); else { H.toast('Déjà 5 joueurs : retirez-en un'); return; } draw(); });
    dlg.querySelector('#n3ev-x').onclick = () => dlg.close();
    dlg.querySelector('#n3ev-ok').onclick = () => {
      if (ids.length && ids.length !== 5) { H.toast(`Choisissez 5 joueurs (${ids.length} pour l’instant), ou aucun`); return; }
      let tag = '';
      if (ids.length) { // tag de cinq : celui du match s'il existe déjà, sinon un nouveau avec les abréviations retenues
        const cle = cleCinq(ids); tag = Object.entries(m.cinqs || {}).find(([, v]) => v.length === 5 && cleCinq(v) === cle)?.[0];
        if (!tag) { const ab = id => { const k = Object.entries(m.acr || {}).find(([, v]) => v === id)?.[0]; const j = jN(id); return (j?.alias || []).find(a => k && norm(a) === k) || (j?.alias || [])[0] || court(id); };
          tag = ids.map(ab).join(' / '); m.cinqs = { ...(m.cinqs || {}), [tag]: [...ids] }; m.acr = { ...(m.acr || {}) }; for (const id of ids) m.acr[norm(ab(id))] = id; } }
      e.t = [...e.t.filter(t => !estCinq(t)), ...(tag ? [tag] : [])];
      for (const t of e.t) if (!(m.cols || []).includes(t)) m.cols = [...(m.cols || []), t];
      if (nouv) m.events.push(e); else m.events[i] = e;
      dlg.close(); m.stats = statsMatch(m); sauveMatch(m); H.toast(nouv ? 'Possession ajoutée' : 'Possession modifiée'); H.render(); };
    const del = dlg.querySelector('#n3ev-del'); if (del) del.onclick = () => { if (!confirm('Supprimer cette possession ?')) return; m.events.splice(i, 1); dlg.close(); m.stats = statsMatch(m); sauveMatch(m); H.toast('Possession supprimée'); H.render(); };
  };
  draw(); dlg.showModal();
}
// barre « direct » : ajouter l'export Donkidunk du moment (carton, temps mort, mi-temps…), même sans Internet
function barreDirect(m) {
  if (!H.peut('csvNM3') || m.parPlay) return '';
  const n = N(), fu = n.fusion && n.fusion.calId === m.id ? n.fusion : null, vif = m.enCours || m.date === auj() || m.virtuel;
  const inp = lab => `<label class="${vif ? '' : 'ghost'} btn-file">${lab}<input type="file" accept=".csv,.xlsx,.xls,text/csv" data-n3maj="${esc(m.id)}" hidden></label>`;
  let h = `<div class="direct ${vif ? 'vif' : ''}">${vif ? `<span class="dot"></span><div class="grow"><b>Direct</b><span>${m.enCours ? `mis à jour à ${esc(m.maj || '')} · ${(m.events || []).length} actions` : 'donnez l’export Donkidunk à chaque arrêt de jeu'}${navigator.onLine ? '' : ' · hors ligne : enregistré sur l’appareil, envoyé au retour d’Internet'}</span></div>${inp(m.enCours || aPoss(m) ? 'Nouveau CSV' : 'Premier CSV')}${m.enCours ? `<button class="ghost" data-act="n3finDirect" data-id="${esc(m.id)}">Match terminé</button>` : ''}`
    : `<span class="mut grow">Nouvel export Donkidunk de ce match ? Seules les actions nouvelles ou corrigées sont prises.</span>${inp('Mettre à jour (CSV)')}`}</div>`;
  if (fu) h += `<div class="card" style="border:2px solid #ffd43b"><b>« ${esc(fu.fichier)} » n’a aucune action en commun avec les ${fu.nA} actions déjà importées.</b><p class="mut">Nouvelle vidéo (par exemple un nouveau quart-temps) : ajoutez-le à la suite. Autre version du match entier : remplacez.</p><div class="row"><button data-act="n3fus" data-k="suite" data-id="${esc(m.id)}">Ajouter à la suite (${fu.events.length} actions)</button><button class="ghost" data-act="n3fus" data-k="remplacer" data-id="${esc(m.id)}">Remplacer tout</button><button class="ghost" data-act="n3fus" data-k="" data-id="${esc(m.id)}">Annuler</button></div></div>`;
  return h;
}
function nouveauMatch(c) { return { id: c.id, saison: saison(), journee: c.journee, date: c.date, adversaire: c.adversaire, domicile: c.domicile, score: c.score || null, events: [], cols: [] }; }
const sauveMatch = m => { const { stats, virtuel, ...sauve } = m; H.ecrire('nm3_matchs/' + m.id, sauve); };
const legN = html => `<div class="leg-w t-leg"><button class="leg-b" type="button" aria-label="Légende">?</button><div hidden><ul class="leg-l">${html}</ul></div></div>`;
const btnFeuille = m => TELN() ? `<div class="tn-fe"><span><b>Feuille de match</b><small>${m.feuille ? `importée le ${esc(H.frDate(m.feuille.le))}` : 'pas encore importée'}</small></span><label class="btn-file ghost">${m.feuille ? 'Réimporter' : 'Importer (PDF)'}<input type="file" accept=".pdf,application/pdf" multiple data-n3feuille="${esc(m.id)}" hidden></label></div>` : `<div class="row" style="margin-bottom:10px;align-items:center"><span class="mut grow">${m.feuille ? `Feuille de match importée le ${esc(H.frDate(m.feuille.le))}.` : 'Résumé et feuille de match e-Marque : points, tirs réussis, LF, minutes et fautes de chaque joueur, remplis tout seuls.'}</span><label class="btn-file ghost">${m.feuille ? 'Réimporter la feuille (PDF)' : 'Importer la feuille de match (PDF)'}<input type="file" accept=".pdf,application/pdf" multiple data-n3feuille="${esc(m.id)}" hidden></label></div>`;
function joueursHtml(m) {
  const n = N(), ed = H.peut('statsNM3'), modif = ed && (n.tab[m.id + ':ed'] || !aIndiv(m)), I = m.indiv || {};
  const J = [...n.joueurs].sort((a, b) => (a.num ?? 999) - (b.num ?? 999));
  const nomJ = j => `${j.num != null ? '<span class="mut">#' + esc(j.num) + '</span> ' : ''}<b>${esc(j.prenom)}</b> ${esc(j.nom || '')}`;
  if (modif) return `${peutFeuille() ? btnFeuille(m) : ''}<div class="card"><div class="row"><h3 class="grow" style="margin:0">Stats des joueurs</h3>${aIndiv(m) ? `<button class="mini" data-act="n3indOk" data-id="${esc(m.id)}">Terminé</button>` : ''}</div>
    <p class="mut">Saisissez ce que vous avez (post du club, feuille de stats…) ; une case vide = stat inconnue, elle ne compte pas dans les moyennes. Tirs, 3 pts et LF : « réussis/tentés », par exemple 7/9.</p>
    <div class="scroll"><table class="n3-ind"><thead><tr><th class="g">Joueur</th>${IND.map(([k, l]) => `<th>${k === 'ev' ? 'Eff club' : l}</th>`).join('')}${INDR.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${J.map(j => { const x = I[j.id] || {};
      return `<tr><td class="g">${nomJ(j)}</td>${IND.map(([k]) => `<td><input inputmode="numeric" data-n3ind="${k}" data-id="${esc(m.id)}" data-j="${esc(j.id)}" value="${k === 'sec' ? mmss(x.sec) : x[k] ?? ''}"${k === 'sec' ? ' placeholder="mm:ss"' : ''}></td>`).join('')}${INDR.map(([k]) => `<td><input data-n3ind="${k}" data-id="${esc(m.id)}" data-j="${esc(j.id)}" value="${fr(x, k)}" placeholder="–"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
    <p class="mut" style="margin-bottom:0">Source : <input data-n3ind="src" data-id="${esc(m.id)}" value="${esc(m.indivSrc || '')}" placeholder="ex. Instagram du club" style="width:280px"></p></div>`;
  const L = J.filter(j => I[j.id]).map(j => ({ j, x: I[j.id] })).sort((a, b) => (b.x.pts ?? -1) - (a.x.pts ?? -1) || (statInd(b.x, 'ev') ?? -1) - (statInd(a.x, 'ev') ?? -1));
  const Vf = peutDecider() ? verifsN3(m) : {};
  const cols = [...IND, ...INDR].filter(([k]) => L.some(({ x }) => x[k] != null || x[k + 'a'] != null || x[k + 'm'] != null));
  const best = Object.fromEntries(IND.filter(([k]) => !SANS_COULEUR.includes(k)).map(([k]) => [k, Math.max(...L.map(({ x }) => statInd(x, k) ?? -1))]));
  if (!L.length) return `${peutFeuille() ? btnFeuille(m) : ''}<div class="card"><p class="mut" style="margin:0">Aucune stat de joueur pour ce match.</p></div>`;
  return `${peutFeuille() ? btnFeuille(m) : ''}<div class="row" style="margin-bottom:8px"><p class="mut grow" style="margin:0">${TELN() ? `${L.length} joueurs${m.indivSrc ? ' · ' + esc(m.indivSrc) : ''}` : `${L.length} joueur(s)${m.indivSrc ? ' · source : ' + esc(m.indivSrc) : ''} · une case vide = stat non communiquée.`}</p>${ed ? `<button class="mini ghost" data-act="n3indEd" data-id="${esc(m.id)}">Modifier</button>` : ''}</div>
  <div class="deco scroll serre n3-t"><table><thead><tr><th class="g">Joueur</th>${cols.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${L.map(({ j, x }) => `<tr><td class="nom">${esc(j.prenom)} ${esc(j.nom || '')}${Vf[j.id] ? ` <span class="leg-w n3-vf"><button class="leg-b" type="button" aria-label="À vérifier">!</button><span hidden><b>À vérifier</b><br>${esc(Vf[j.id])}</span></span>` : ''}</td>${cols.map(([k]) => { const r = INDR.some(y => y[0] === k); const v = r ? fr(x, k) : valInd(k, statInd(x, k)); return `<td class="${k === 'pts' || k === 'ev' ? 'big' : ''}">${v == null || v === '' ? '<span class="mut">–</span>' : !r && L.length > 1 && v === best[k] && v > 0 ? `<span class="xb best">${v}</span>` : v}${r && x[k + 'a'] ? ` <small class="mut">${pcT(x[k + 'm'] || 0, x[k + 'a'])}</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>${cols.some(([k]) => k === 'ev') ? `<p class="mut leg-ext">${LEG_ER}</p>` : ''}`;
}
// ---------- feuille de match et résumé e-Marque (même lecture que les U18) ----------
// la feuille de match fait foi pour les tirs et lancers réussis. Tentatives connues par un fichier de stats : un panier ajouté ou retiré
// au joueur compte aussi dans ses tirs tentés (ses tirs ratés ne changent pas) ; lancers : tentatives gardées. Renvoie vrai si quelque chose a changé.
function calerTirs(x, r) {
  let ch = false;
  for (const k of ['t', 't3', 'lf']) { const v = r[k + 'm'], a = x[k + 'a'], av = x[k + 'm']; if (v == null) continue;
    x[k + 'm'] = v; if (a == null || (av ?? 0) === v) continue;
    x[k + 'a'] = Math.max(v, k === 'lf' ? a : a + v - (av ?? 0)); ch = true; }
  if (x.ta != null && x.t3a != null) x.ta = Math.max(x.ta, x.t3a + (x.tm || 0) - (x.t3m || 0));
  return ch;
}
// droit d'importer une feuille de match : elle change aussi le score, les quart-temps et les minutes, ce que la base n'accepte pas
// d'une personne qui a seulement « Saisir les stats des joueurs »
const peutFeuille = () => H.canEdit() || H.peut('csvNM3');
// carte des paniers : chaque terrain du PDF est rendu à son joueur par le nom ; terrain sans joueur reconnu : signalé
function poserTirs(m, Po) {
  const n = N(), kw = norm(H.st.cfg?.motCle || 'BEAUVAIS'), j = {}, adv = [], perdus = []; let nb = 0, eq = null;
  const pareil = (t, x) => { t = norm(t.replace(/\?/g, '0')); if (!x) return false; for (let i = 0; i + x.length <= t.length; i++) { let ok = true; for (let k = 0; k < x.length && ok; k++) ok = t[i + k] === x[k] || t[i + k] === '0'; if (ok) return true; } return false; };
  for (const b of Po.blocs) { const equipe = pareil(b.titre.slice(0, 8), 'equipe'), nous = pareil(b.titre, kw), nom = b.titre.split(/\s-\s?/)[0];
    if (!nous) { if (equipe) adv.push(...b.pos); continue; } if (equipe) { eq = b.pos.length / 2; continue; }
    const q = n.joueurs.find(p => norm(p.nom) && pareil(nom, norm(p.nom))); if (!q) { if (b.pos.length) perdus.push(nom); continue; }
    if (b.pos.length) { j[q.id] = b.pos; nb += b.pos.length / 2; } }
  if (!nb && !eq) return 'positions de tirs : aucun panier lu';
  m.tirs = { le: new Date().toISOString().slice(0, 10), j, adv };
  return `carte des paniers : ${nb} panier${nb > 1 ? 's' : ''}${perdus.length ? ` (joueur non reconnu : ${perdus.join(', ')})` : ''}`;
}
export async function importerFeuille(id, files, lu = null) {
  const n = N(); let m = n.matchs.find(x => x.id === id);
  if (!m) { const c = n.cal.find(x => x.id === id); if (!c) return; m = nouveauMatch(c); n.matchs.push(m); }
  let R = null, Fe = null, Po = null;
  if (lu) ({ R, Fe, Po } = lu);
  else { H.toast('Lecture des PDF…'); try { ({ R, Fe, Po } = await H.lirePdfs(files)); } catch (e) { console.error(e); H.toast('Lecture impossible : ' + (e.message || e)); return; } }
  if (!R && !Fe && !Po) { H.toast('PDF non reconnu : il faut le résumé, la feuille de match ou les positions de tirs e-Marque'); return; }
  const carte = Po ? poserTirs(m, Po) : '';
  if (!R && !Fe) { sauveMatch(m); H.render(); H.toast(carte); return; }
  const kw = norm(H.st.cfg?.motCle || 'BEAUVAIS');
  // équipe A = locaux ; on se repère au nom du club, sinon au lieu du match
  const nousA = R ? (norm(R.equipeA).includes(kw) ? true : norm(R.equipeB).includes(kw) ? false : !!m.domicile) : !!m.domicile;
  const nous = R ? (nousA ? R.locaux : R.visiteurs) : null, eux = R ? (nousA ? R.visiteurs : R.locaux) : null, fait = [], inconnus = [];
  if (nous?.total?.pts != null && eux?.total?.pts != null) { m.score = { nous: nous.total.pts, eux: eux.total.pts }; fait.push(`score ${m.score.nous}-${m.score.eux}`); }
  if (Fe?.qt?.some(Boolean)) { m.qt = Fe.qt.map(q => q ? { n: nousA ? q.a : q.b, e: nousA ? q.b : q.a } : null); fait.push('quart-temps'); }
  if (eux?.total?.fautes != null) { m.fautesAdv = eux.total.fautes; m.fautesNous = nous.total.fautes ?? null; fait.push('fautes'); }
  // temps de jeu (même règle que les U18) : accepté tout seul si le total de l'équipe est plausible (200 min, + 25 par prolongation,
  // à la tolérance des Réglages près : 190 à 210 min) ; sinon tâche « Temps de jeu » dans À traiter, où l'entraîneur décide
  // (compter quand même / ne pas compter). Les minutes de la feuille sont gardées à part (minutesFeuille.sec) pour appliquer sa décision.
  const totSec = nous?.joueurs?.length ? (nous.total?.sec || nous.joueurs.reduce((a, p) => a + (p.sec || 0), 0)) : 0;
  // prolongations : la feuille les cumule sur une seule ligne, leur nombre n'y est pas écrit. Estimation d'après la courbe du score du résumé,
  // que l'entraîneur confirme dans « À traiter » (m.prolChoix, gardé après un réimport)
  const estim = H.nbProl(R, Fe), prol = estim && m.prolChoix ? m.prolChoix : estim, tol = (H.st.cfg?.tolMin ?? 10) * 60, att = 12000 + 1500 * prol;
  const minOk = totSec > 0 && Math.abs(totSec - att) <= tol, avant = m.minutesFeuille;
  // décision de l'entraîneur gardée quand la même feuille est réimportée (même total) ; une autre feuille (autre total) la remet en question
  // minutes saisies ou corrigées à la main (« manuel ») : toujours gardées
  const garde = !!avant && (m.minutesChoix === 'manuel' || (!totSec && !!m.minutesStats));
  if (!garde && m.minutesChoix && (!avant || avant.total !== totSec)) delete m.minutesChoix;
  if (nous?.joueurs?.length && !garde) m.minutesFeuille = { total: totSec, attendu: att, tol, ok: minOk, prol, sec: {} };
  if (nous?.joueurs?.length) {
    const I = m.indiv = { ...(m.indiv || {}) }, pasEntres = [], cales = []; let k = 0;
    for (const p of nous.joueurs) {
      // lettre mal lue sur le PDF (« ? ») : elle peut correspondre à n'importe quelle lettre du nom
      const a = norm(p.nom.replace(/\?/g, '0')), dans = x => { if (!x) return false; if (a.includes(x)) return true; for (let i = 0; i + x.length <= a.length; i++) { let ok = true; for (let k = 0; k < x.length && ok; k++) ok = a[i + k] === x[k] || a[i + k] === '0'; if (ok) return true; } return false; };
      const j = n.joueurs.find(j => j.num != null && +j.num === p.num && (!norm(j.nom) || dans(norm(j.nom)) || dans(norm(j.prenom))))
        || n.joueurs.find(j => norm(j.nom) && dans(norm(j.nom))); // jamais le numéro seul : un autre joueur peut le porter
      if (!j) { inconnus.push(`#${p.num} ${p.nom}`); continue; }
      // pas entré en jeu (ni minute, ni point, ni tir, ni faute sur la feuille) : ce match ne compte pas pour lui ; une ligne vide d'un ancien import est retirée
      if (!p.sec && !p.pts && !p.tirs && !p.lf && !p.fautes) { pasEntres.push(j.prenom); if (I[j.id] && !Object.entries(I[j.id]).some(([c, v]) => c !== 'sec' && +v)) delete I[j.id]; continue; }
      const x = I[j.id] = { ...(I[j.id] || {}) }; k++;
      x.pts = p.pts; if (p.sec != null && !garde) m.minutesFeuille.sec[j.id] = p.sec; if (p.fautes != null) x.fte = p.fautes;
      if (calerTirs(x, { tm: p.tirs, t3m: p.p3, lfm: p.lf })) cales.push(j.prenom);
    }
    appliquerMinutes(m, avant);
    fait.push(`${k} joueur(s)`); if (cales.length) fait.push(`tirs corrigés d’après la feuille : ${cales.join(', ')}`); if (pasEntres.length) fait.push(`pas entré${pasEntres.length > 1 ? 's' : ''} en jeu : ${pasEntres.join(', ')}`); if (garde) fait.push(m.minutesChoix === 'manuel' ? 'vos minutes saisies sont gardées' : 'pas de temps de jeu sur le résumé, minutes des stats gardées'); else if (!minOk) fait.push(!totSec ? 'pas de temps de jeu sur le résumé' : m.minutesChoix ? `temps de jeu hors bornes (${Math.round(totSec / 60)} min) : ${m.minutesChoix === 'compter' ? 'compté' : 'pas compté'}, comme décidé` : `temps de jeu hors bornes (${Math.round(totSec / 60)} min) : à traiter`);
    m.indivSrc = !m.indivSrc ? 'feuille de match e-Marque' : /feuille/.test(m.indivSrc) ? m.indivSrc : m.indivSrc + ' + feuille de match';
  }
  m.feuille = { le: new Date().toISOString().slice(0, 10), rencontre: R?.rencontre || Fe?.rencontre || '' };
  m.stats = statsMatch(m); sauveMatch(m); H.render();
  H.toast(`Feuille de match : ${fait.join(', ') || 'rien de lisible'}${carte ? ` · ${carte}` : ''}`);
  if (inconnus.length) setTimeout(() => alert(`Joueurs de la feuille non reconnus dans l’effectif NM3 (ajoutez-les ou vérifiez leur numéro dans Réglages › Effectif, puis réimportez) :\n\n${inconnus.join('\n')}`), 300);
}
// ---------- temps de jeu de la feuille : décision de l'entraîneur (comme les U18) ----------
const bornesN3 = f => [f.attendu - (f.tol ?? (H.st.cfg?.tolMin ?? 10) * 60), f.attendu + (f.tol ?? (H.st.cfg?.tolMin ?? 10) * 60)];
// minutes comptées : total dans les bornes, ou « compter quand même »
export const minutesOKN3 = m => { const f = m.minutesFeuille; if (m.minutesChoix === 'stats' && m.minutesStats) return true; if (!f || !f.total) return false; if (['compter', 'manuel'].includes(m.minutesChoix)) return true; if (m.minutesChoix === 'ignorer') return false; return !!f.ok; };
// minutes de la feuille mises dans les stats des joueurs (ou retirées), selon minutesOKN3 ; une minute saisie à la main (différente de la feuille) n'est pas touchée
const secMin = m => (m.minutesChoix === 'stats' && m.minutesStats?.sec) || m.minutesFeuille?.sec || {};
// minutes du fichier de stats proposées à la place de celles de la feuille e-Marque quand celles-ci sont hors bornes
const propStats = m => { const f = m.minutesFeuille, s = m.minutesStats; return m.feuille && f?.total && !f.ok && s?.total && m.minutesChoix !== 'manuel' ? s : null; };
function appliquerMinutes(m, avant) {
  const f = m.minutesFeuille; if (!f || !f.sec) return;
  // « stats » : l'entraîneur a préféré les minutes du fichier de stats (m.minutesStats) à celles de la feuille
  const ok = minutesOKN3(m), src = secMin(m), I = m.indiv = { ...(m.indiv || {}) }, deFeuille = (id, v) => [f.sec[id], avant?.sec?.[id], m.minutesStats?.sec?.[id]].includes(v);
  for (const [id, x0] of Object.entries(I)) { const x = { ...x0 };
    if (ok && src[id] != null) x.sec = src[id];
    else if ((!ok || m.minutesChoix === 'stats') && x.sec != null && deFeuille(id, x.sec)) delete x.sec;
    I[id] = x; }
}
// tâches « À traiter » d'un match NM3 : temps de jeu hors bornes, tant que l'entraîneur n'a pas décidé
export function aTraiterN3(m) {
  const f = m && m.minutesFeuille, out = [];
  if (f?.prol && m.feuille && !m.prolChoix) out.push({ k: 'prol', msg: 'Match avec prolongation : combien de prolongations ?' });
  if (f && f.total && !f.ok && !m.minutesChoix) { const [a, b] = bornesN3(f); out.push({ k: 'minutes', msg: `Temps de jeu hors bornes${m.feuille ? ' sur la feuille de match' : ''} : total ${mmss(f.total)} (attendu entre ${mmss(a)} et ${mmss(b)}${f.prol ? `, ${f.prol} prolongation${f.prol > 1 ? 's' : ''}` : ''})`,
    // vu sur deux feuilles NM3 de 2026 : e-Marque compte 10 min par prolongation au lieu de 5
    aide: f.prol && m.feuille && Math.abs(f.total - f.attendu - 1500 * f.prol) <= (b - a) / 2 ? `e-Marque semble avoir compté ${f.prol > 1 ? 'chaque' : 'la'} prolongation 10 min au lieu de 5.</li><li>Il y aurait donc 5:00 de trop${f.prol > 1 ? ' par prolongation' : ''} pour les cinq joueurs qui l’ont finie.` : '' }); }
  // ligne d'un joueur à vérifier : signalée par le fichier de stats (note), jusqu'à « C'est bon » ; une note différente rouvre la tâche
  for (const [j, msg] of Object.entries(verifsN3(m))) out.push({ k: 'verif', j, msg });
  return out;
}
const verifsN3 = m => Object.fromEntries(Object.entries(m?.verifs || {}).filter(([j, t]) => t && jN(j) && m.verifsOK?.[j] !== t));
export const nbATraiter = () => MS().filter(m => aTraiterN3(m).length).length;
const peutDecider = () => H.canEdit() || H.peut('csvNM3');
function traiterHtml(m) {
  const f = m.minutesFeuille, T = aTraiterN3(m), L = T.filter(x => x.k === 'minutes'), Pr = f?.prol && m.feuille, Vf = T.filter(x => x.k === 'verif'), I = m.indiv || {}, sec = secMin(m), ps = propStats(m), prisS = m.minutesChoix === 'stats' && m.minutesStats, mn = id => sec[id] ?? (prisS ? null : I[id]?.sec), att = f?.attendu ?? 12000, [a, b] = bornesN3({ attendu: att, tol: f?.tol });
  let h = T.length ? '' : '<div class="issue ok">Rien à traiter sur ce match.</div>';
  if (Vf.length) h += `<div class="card"><h3>Joueur${Vf.length > 1 ? 's' : ''} à vérifier <span class="pill">${Vf.length}</span></h3>${Vf.map(x => `<div class="issue bad" style="margin:10px 0 0"><b>${esc(jN(x.j).prenom)} ${esc(jN(x.j).nom || '')}</b><br>${esc(x.msg)}${peutDecider() ? `<div class="row" style="margin-top:8px"><button class="mini" data-act="n3verifOK" data-id="${esc(m.id)}" data-j="${esc(x.j)}">C’est bon</button></div>` : ''}</div>`).join('')}</div>`;
  if (Pr) h += `<div class="card"><div class="row"><h3 class="grow" style="margin:0">Prolongation${m.prolChoix ? '' : ' <span class="pill">1</span>'}</h3>${legN('<li>La feuille de match met toutes les prolongations sur une seule ligne : leur nombre n’y est pas écrit.</li><li>L’estimation vient de la courbe du score, 2e page du résumé.</li><li>Votre réponse fixe le temps de jeu attendu : 200 min, plus 25 par prolongation.</li>')}</div>
    <p class="mut">Combien de prolongations ont été jouées ? ${m.prolChoix ? '' : `Estimation : ${esc(f.prol)}.`}</p>${peutDecider() ? `<div class="row">${[1, 2, 3].map(k => `<button class="mini ${m.prolChoix === k ? '' : 'ghost'}" data-act="n3prol" data-k="${k}" data-id="${esc(m.id)}">${k}</button>`).join('')}</div>` : ''}</div>`;
  const J = N().joueurs.filter(j => I[j.id] || sec[j.id] != null).sort((x, y) => (x.num ?? 999) - (y.num ?? 999)), tot = J.reduce((s, j) => s + (mn(j.id) || 0), 0), hors = f?.total && !f.ok, ok = minutesOKN3(m);
  h += `<div class="card"><h3>Temps de jeu${L.length ? ' <span class="pill">1</span>' : ''}</h3>${L.length ? `<div class="issue bad" style="margin:10px 0">${L.map(x => `${esc(x.msg)}${x.aide ? ' ' + legN(`<li>${x.aide}</li>`) : ''}`).join('<br>')}</div>` : ''}
    <p class="mut">${!f?.total && !tot ? 'Aucune minute connue pour ce match.' : prisS ? `Minutes des stats retenues dans le suivi (feuille de match : ${mmss(f?.total)}, hors bornes).` : ok || (!f && tot) ? 'Minutes retenues dans le suivi.' : 'Minutes non retenues pour l’instant.'} Bornes acceptées : ${mmss(a)} à ${mmss(b)}${att > 12000 ? ' (' + (f?.prol > 1 ? f.prol + ' prolongations comprises' : 'prolongation comprise') + ')' : ''}.</p>
    ${ps ? `<div class="issue ${ps.ok ? 'ok' : ''}" style="margin:0 0 10px"><b>Temps de jeu des stats</b> : total ${mmss(ps.total)}, ${ps.ok ? 'dans les bornes' : 'hors bornes aussi'}.${peutDecider() && !prisS ? `<div class="row" style="margin-top:8px"><button class="mini" data-act="n3minChoix" data-k="stats" data-id="${esc(m.id)}">Prendre les temps de jeu des stats</button></div>` : ''}</div>` : ''}
    ${hors && m.minutesChoix !== 'manuel' && peutDecider() ? `<div class="row" style="margin-bottom:10px">${[...(Object.keys(f.sec || {}).length ? [['compter', ps ? 'Compter la feuille quand même' : 'Compter quand même']] : []), ['ignorer', 'Ne pas compter']].map(([k, l]) => `<button class="mini ${m.minutesChoix === k ? '' : 'ghost'}" data-act="n3minChoix" data-k="${k}" data-id="${esc(m.id)}">${l}</button>`).join('')}</div>` : ''}
    <div class="grid2">${J.map(j => `<label class="row"><span class="grow">${esc(j.prenom)} ${esc(j.nom || '')}${ps ? `<small class="mut" style="display:block">${prisS ? `feuille : ${f.sec?.[j.id] != null ? mmss(f.sec[j.id]) : '–'}` : `stats : ${ps.sec[j.id] != null ? mmss(ps.sec[j.id]) : '–'}`}</small>` : ''}</span><input data-min="${esc(j.id)}" value="${mn(j.id) != null ? mmss(mn(j.id)) : ''}" placeholder="mm:ss" size="6"></label>`).join('')}</div>
    <div class="row" style="margin-top:10px"><span class="grow">Total saisi : <b id="mintot">${mmss(tot) || '0:00'}</b></span>${peutDecider() ? `<button data-act="n3minSauve" data-id="${esc(m.id)}">Enregistrer ces minutes</button>` : ''}</div></div>`;
  return h;
}
// minutes corrigées à la main dans « À traiter » : retenues telles quelles, même si une feuille est importée ensuite
function minutesManuelles(m) {
  const sec = {}; let faux = 0; document.querySelectorAll('#app [data-min]').forEach(i => { const v = i.value.trim(), r = v.match(/^(\d{1,2}):([0-5]\d)$/); if (r) sec[i.dataset.min] = +r[1] * 60 + +r[2]; else if (v) faux++; });
  if (faux) { H.toast('Minutes : écrivez mm:ss, par exemple 23:51'); return; }
  const total = Object.values(sec).reduce((a, b) => a + b, 0), f = m.minutesFeuille || {}, attendu = f.attendu ?? 12000, tol = f.tol ?? (H.st.cfg?.tolMin ?? 10) * 60;
  m.minutesFeuille = { ...f, sec, total, attendu, tol, ok: Math.abs(total - attendu) <= tol }; m.minutesChoix = 'manuel';
  const I = m.indiv = { ...(m.indiv || {}) }; for (const id of new Set([...Object.keys(I), ...Object.keys(sec)])) { const x = { ...(I[id] || {}) }; if (sec[id] != null) x.sec = sec[id]; else delete x.sec; I[id] = x; }
  m.stats = statsMatch(m); sauveMatch(m); H.toast('Minutes enregistrées'); H.render();
}
function infosHtml(m) {
  const sc = m.score || {}, ev = m.events || [], A = analyse(m.cols || [...new Set(ev.flatMap(e => e.t))], ev, N().joueurs);
  for (const x of A.acr) { x.choix = (m.acr || {})[x.k] || x.choix; x.sur = !!(m.acr || {})[x.k]; }
  const fe = m.feuille, carteF = peutFeuille() ? `<div class="card"><h3>Feuille de match e-Marque</h3><p class="mut">Résumé, feuille de match et positions de tirs (PDF) : score, quart-temps, fautes de chaque équipe, et pour chaque joueur points, tirs réussis, 3 pts et LF réussis, minutes et fautes. Les tentatives ne sont pas sur ces documents : les % restent vides et ces tirs ne comptent pas dans les moyennes de réussite. Les rebonds, passes, etc. déjà saisis sont gardés.${fe ? ` <b>Importée le ${esc(H.frDate(fe.le))}${fe.rencontre ? ' · rencontre n° ' + esc(fe.rencontre) : ''}.</b>` : ''}</p><label class="btn-file">${fe ? 'Remplacer par d’autres PDF' : 'Choisir les PDF du match'}<input type="file" accept=".pdf,application/pdf" multiple data-n3feuille="${esc(m.id)}" hidden></label></div>` : '';
  return carteF + `<div class="card"><h3>Score officiel</h3><div class="row"><label>BBCO<br><input type="number" min="0" data-n3score="nous" data-id="${esc(m.id)}" value="${sc.nous ?? ''}" style="width:90px"></label><label>${esc(m.adversaire || 'Adversaire')}<br><input type="number" min="0" data-n3score="eux" data-id="${esc(m.id)}" value="${sc.eux ?? ''}" style="width:90px"></label></div></div>
  ${m.parPlay || !aPoss(m) ? '' : `<div class="card"><h3>Abréviations des joueurs</h3><p class="mut">Corrigez un joueur si l’abréviation a été mal reconnue : tous les cinq du match sont mis à jour.</p>${tableAcr(A.acr, 'n3acrM', m.id)}</div>`}
  ${aPoss(m) ? H.partielHtml(m, 'NM3') : ''}<div class="card" style="margin-top:16px"><h3>Fichier</h3><p class="mut">${m.fichier ? esc(m.fichier) + (m.parPlay ? ' (tableau par play)' : '') + ' · importé le ' + esc(H.frDate(m.importe || '')) : 'Pas de CSV Donkidunk : stats des joueurs seulement.'}</p>${(m.imports || []).length > 1 ? `<p class="mut" style="margin-top:0">Fichiers successifs : ${m.imports.map(x => `${esc(x.heure)} ${esc(x.fichier)} (${x.mode === 'nouveau' ? esc(x.actions) + ' actions' : x.mode === 'remplace' ? 'remplacé, ' + esc(x.actions) : '+' + esc(x.nouveaux)}${x.corriges ? ', ' + esc(x.corriges) + ' corrigées' : ''})`).join(' · ')}</p>` : ''}<button class="ghost" data-act="n3del" data-id="${esc(m.id)}">Supprimer les stats de ce match</button></div>`;
}
function tableAcr(L, attr, mid = '', uid = '') {
  const J = [...N().joueurs].sort((a, b) => (a.num ?? 999) - (b.num ?? 999));
  return `<div class="scroll"><table class="n3-acr"><thead><tr><th class="g">Abréviation</th><th>Possessions</th><th class="g">Joueur</th><th class="g">État</th></tr></thead><tbody>${L.map(x => {
    const etat = x.sur ? '<span class="ok">Confirmée</span>' : x.choix ? (x.cands?.length === 1 && x.choix === x.cands[0] ? '<span class="pill or">Trouvée automatiquement : à vérifier</span>' : '<span class="ok">Choisie</span>') : `<span class="pill">À choisir${x.cands?.length > 1 ? ' (' + esc(x.cands.map(court).join(' ou ')) + ' ?)' : ''}</span>`;
    return `<tr><td><b>${esc(x.brut.join(' / '))}</b></td><td>${+x.n}</td><td><select data-${attr}="${esc(x.k)}" ${mid ? `data-id="${esc(mid)}"` : ''} ${uid ? `data-uid="${esc(uid)}"` : ''}><option value="">— choisir —</option>${J.map(j => `<option value="${esc(j.id)}" ${x.choix === j.id ? 'selected' : ''}>${j.num != null ? '#' + esc(j.num) + ' ' : ''}${esc(j.prenom)} ${esc(j.nom || '')}</option>`).join('')}</select></td><td>${etat}</td></tr>`; }).join('')}</tbody></table></div>`;
}

// ---------- vue : importer (même présentation que l'import U18 : fichiers réunis, puis vérification) ----------
const pret = d => d.calId && d.acr.every(x => x.choix && x.sur);
const choixDe = d => Object.fromEntries(d.acr.map(x => [x.k, x.choix]));
const libCal = c => `${c.journee} · ${c.adversaire}`;
export function vImport() {
  const n = N(), L = n.lot || [], cib = n.cible && n.cal.find(x => x.id === n.cible);
  let h = `<h2 style="margin-bottom:12px">Importer</h2>${cib ? `<div class="bloc"><span class="lab" style="color:#fff">Match à importer</span><span class="pill">${esc(libCal(cib))} · ${esc(H.frDate(cib.date))}</span><span class="grow"></span><button class="mini ghost" data-act="n3cibleX" style="background:transparent;color:#fff;border-color:#fff">Autre match</button></div>` : ''}`;
  if (!n.joueurs.length) return h + `<div class="card"><p>L’effectif NM3 est vide : restaurez le fichier NM3 (Réglages › Sauvegarde) ou ajoutez les joueurs dans Réglages › Effectif.</p></div>`;
  if (TELN()) h = h.replace('<h2 style="margin-bottom:12px">Importer</h2>', `<div class="tn-t"><h2>Importer un match</h2>${legN('<li>Un ou plusieurs matchs, en une ou plusieurs fois.</li><li>Chaque fichier est rangé avec son match grâce à son nom (date « jj.mm.aa » ou adversaire) ; sinon, choisissez le match dans la liste.</li><li>Les abréviations des joueurs sont reconnues seules ; les nouvelles sont à vérifier avant d’enregistrer.</li>')}</div>`) + `<label class="t-drop"><svg class="ict" viewBox="0 0 24 24"><path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 16v2.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V16"/></svg><b>${L.length ? 'Ajouter des fichiers' : 'Choisir les fichiers'}</b><small>${L.length ? `${L.length} fichier(s) déjà réunis` : 'CSV Donkidunk, Excel, feuilles de match (PDF)<br>un ou plusieurs matchs d’un coup'}</small><span class="tf-l" style="justify-content:center;margin-top:8px"><span class="tf-p fixe">.csv</span><span class="tf-p fixe">.xlsx</span><span class="tf-p fixe">.pdf</span></span><input type="file" accept=".csv,text/csv,.xlsx,.xlsm,.pdf,application/pdf" multiple data-n3file hidden></label>`;
  else h += `<div class="card"><h3 style="margin-top:0">Importer un match</h3>
  <p class="mut" style="margin-top:0">Un ou plusieurs matchs, en une ou plusieurs fois : CSV Donkidunk ou Excel de chaque match (onglet « Export »). Chaque fichier est rangé avec son match du calendrier grâce à son nom (date « jj.mm.aa » ou nom de l’adversaire) ; sinon, choisissez le match dans la liste. Les abréviations des joueurs sont reconnues seules ; celles qui sont nouvelles sont à vérifier avant d’enregistrer.</p>
  <label class="drop"><span class="lab">${L.length ? `${L.length} fichier(s) déjà réunis` : 'Fichiers du match'}</span><br><b>${L.length ? 'Ajouter des fichiers' : 'Choisir les fichiers'} (.csv, .xlsx, feuilles de match .pdf)</b><br><input type="file" accept=".csv,text/csv,.xlsx,.xlsm,.pdf,application/pdf" multiple data-n3file></label></div>`;
  const cur = L.find(d => d.uid === n.cur);
  if (cur) return h + `<p><button class="ghost mini" data-act="n3retour">← Retour à la liste des fichiers</button></p>` + vDraft(cur);
  if (L.length) h += vLot(L);
  return h;
}
function vLot(L) {
  const n = N(), cal = [...CAL()].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const lignes = L.map(d => {
    const ap = statsMatch({ events: d.events, cinqs: cinqsDepuis(d.tagsCinq, choixDe(d)) }), c = n.cal.find(x => x.id === d.calId);
    const aVoir = d.acr.filter(x => x.choix && !x.sur).length, manque = d.acr.filter(x => !x.choix).length;
    return `<tr><td class="nom">${esc(d.fichier)}<small>${d.events.length} possessions · ${ap.tot.pts} pts notés${c?.score ? ` · score officiel BBCO ${c.score.nous}` : ''}</small></td>
    <td><select data-n3cal="${esc(d.uid)}"><option value="">— choisir le match —</option>${cal.map(x => `<option value="${esc(x.id)}" ${x.id === d.calId ? 'selected' : ''}>${esc(x.journee)} · ${esc(H.frDate(x.date))} · ${esc(x.adversaire)}${n.matchs.some(m => m.id === x.id) ? ' (déjà importé)' : ''}</option>`).join('')}</select>${d.calId && n.matchs.some(m => m.id === d.calId) ? '<small style="color:var(--rouge)">les stats de ce match seront remplacées</small>' : ''}</td>
    <td>${manque ? `<b style="color:var(--rouge)">${manque} à choisir</b>` : aVoir ? `<b style="color:#b07a00">${aVoir} à vérifier</b>` : '<span class="ok">✓ toutes confirmées</span>'}</td>
    <td><button class="mini ghost" data-act="n3voir" data-k="${esc(d.uid)}">Voir / vérifier</button> <button class="mini ghost" data-act="n3lotX" data-k="${esc(d.uid)}">Retirer</button></td></tr>`;
  }).join('');
  const nP = L.filter(pret).length;
  return `<div class="card"><div class="row" style="align-items:center"><h3 style="margin:0" class="grow">Fichiers réunis</h3><span class="mut">${L.length} fichier(s)</span><button class="mini ghost" data-act="n3vider">Vider la liste</button></div>
  <p class="mut" style="margin:6px 0 12px">Un fichier est prêt quand son match est choisi et que toutes ses abréviations sont confirmées. Les nouvelles abréviations se vérifient avec « Voir / vérifier ».</p>
  <div class="deco scroll n3-lot"><table style="font:500 15px 'Sans'"><thead><tr><th class="g">Fichier</th><th class="g">Match</th><th>Joueurs</th><th></th></tr></thead><tbody>${lignes}</tbody></table></div>
  <div class="row" style="margin-top:12px"><button data-act="n3saveTout" ${nP ? '' : 'disabled'}>Enregistrer les ${nP} match(s) prêt(s)</button><span class="mut grow">${L.length - nP ? `${L.length - nP} fichier(s) à vérifier avant de pouvoir les enregistrer.` : ''}</span></div></div>`;
}
function vDraft(d) {
  const n = N(), cal = [...CAL()].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const ch = choixDe(d), manque = d.acr.filter(x => !x.choix), apercu = statsMatch({ events: d.events, cinqs: cinqsDepuis(d.tagsCinq, ch) });
  const mauvais = d.tagsCinq.filter(t => (cinqsDepuis([t], ch)[t] || []).length !== 5 && acronymes(t).every(a => ch[norm(a)]));
  const c = cal.find(x => x.id === d.calId), deja = d.calId && n.matchs.some(m => m.id === d.calId);
  return `<div class="card"><h3>1. Match · <span class="mut" style="font-weight:400">${esc(d.fichier)}</span></h3>
    <select data-n3cal="${esc(d.uid)}"><option value="">— choisir le match —</option>${cal.map(x => `<option value="${esc(x.id)}" ${x.id === d.calId ? 'selected' : ''}>${esc(x.journee)} · ${esc(H.frDate(x.date))} · ${esc(x.adversaire)}${n.matchs.some(m => m.id === x.id) ? ' (déjà importé)' : ''}</option>`).join('')}</select>
    ${d.calAuto && c ? '<span class="mut"> reconnu d’après le nom du fichier</span>' : ''}${deja ? '<p class="issue">Ce match a déjà des stats : elles seront remplacées.</p>' : ''}
    <p class="mut">${d.events.length} possessions · ${apercu.tot.pts} pts notés${c?.score ? ` · score officiel BBCO ${c.score.nous}` : ''} · ${d.tagsCinq.length} cinq différents · plays : ${triPlays(Object.keys(apercu.play)).map(esc).join(', ')}</p></div>
  <div class="card"><h3>2. Joueurs : vérifiez chaque abréviation</h3>${tableAcr(d.acr, 'n3acr', '', d.uid)}
    ${mauvais.length ? `<div class="issue">Cinq sans 5 joueurs différents : ${mauvais.map(esc).join(' ; ')}. Vérifiez les abréviations.</div>` : ''}</div>
  <div class="card"><h3>3. Cinq reconnus</h3><div class="scroll"><table><tbody>${d.tagsCinq.map(t => { const ids = cinqsDepuis([t], ch)[t]; return `<tr><td class="mut">${esc(t)}</td><td>→</td><td><b>${ids.length === 5 ? esc(nomCinq(ids)) : `<span style="color:var(--rouge)">${esc(ids.map(court).join(' · ') || '?')} (${ids.length} joueur${ids.length > 1 ? 's' : ''})</span>`}</b></td></tr>`; }).join('')}</tbody></table></div></div>
  <div class="row"><button data-act="n3save" data-k="${esc(d.uid)}" ${manque.length || !d.calId ? 'disabled' : ''}>Valider les joueurs et enregistrer</button><button class="ghost" data-act="n3retour">Retour à la liste</button>${manque.length ? `<span class="mut">${manque.length} abréviation(s) à choisir</span>` : !d.calId ? '<span class="mut">Choisissez le match</span>' : ''}</div>`;
}
// match deviné d'après le nom du fichier : date (10.10.26) puis adversaire
function devinerMatch(nom, pris = []) {
  const cal = CAL(), s = norm(nom.replace(/\.(csv|xlsx|xlsm)$/i, ''));
  const md = /(\d{1,2})[._-](\d{1,2})[._-](\d{2,4})/.exec(nom);
  if (md) { const y = md[3].length === 2 ? '20' + md[3] : md[3], iso = `${y}-${md[2].padStart(2, '0')}-${md[1].padStart(2, '0')}`; const c = cal.find(x => x.date === iso); if (c) return c.id; }
  const mots = c => String(c.adversaire || '').split(/[\s'’-]+/).map(norm).filter(w => w.length >= 5 && !['basket', 'sporting', 'entente', 'metropole', 'club'].includes(w));
  const c = cal.filter(x => mots(x).some(w => s.includes(w))).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const libre = c.filter(x => x.date < auj() && !pris.includes(x.id) && !MS().some(m => m.id === x.id));
  return (libre[0] || c.find(x => x.date < auj()) || c[0])?.id || '';
}
// résumés et feuilles de match e-Marque déposés dans Importer : reliés au match du calendrier NM3 par leur date
async function lirePdfsImport(pdfs) {
  const groupes = new Map(), perdus = [];
  for (const f of pdfs) {
    H.toast(`Lecture de ${f.name}…`);
    let lu; try { lu = await H.lirePdfs([f]); } catch (e) { perdus.push(`${f.name} (illisible)`); continue; }
    if (!lu.R && !lu.Fe && !lu.Po) { perdus.push(`${f.name} (ni résumé, ni feuille, ni positions de tirs e-Marque)`); continue; }
    const d = String(lu.R?.date || lu.Fe?.date || lu.Po?.date || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    const iso = d ? `${d[3].length === 2 ? '20' + d[3] : d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : '';
    const c = iso && CAL().find(x => x.date === iso); if (!c) { perdus.push(`${f.name} (aucun match NM3 le ${iso || 'jour indiqué'})`); continue; }
    const g = groupes.get(c.id) || { R: null, Fe: null, Po: null, files: [] }; if (lu.R) g.R = lu.R; if (lu.Po) g.Po = lu.Po; if (lu.Fe) g.Fe = lu.Fe; g.files.push(f); groupes.set(c.id, g);
  }
  for (const [id, g] of groupes) await importerFeuille(id, g.files, { R: g.R, Fe: g.Fe, Po: g.Po });
  if (perdus.length) setTimeout(() => alert(`PDF non utilisés :\n\n${perdus.join('\n')}`), 400);
}
export async function lireFichiers(files) {
  const pdfs = files.filter(f => /\.pdf$/i.test(f.name)); files = files.filter(f => !/\.pdf$/i.test(f.name));
  if (pdfs.length) await lirePdfsImport(pdfs);
  if (!files.length) return;
  const n = N(); n.lot = n.lot || []; const seul = files.length === 1 ? n.cible : null;
  for (const file of files) {
    try {
      const txt = /\.xls[xm]$/i.test(file.name) ? await H.xlsxVersCsv(file) : await file.text();
      const { cols, events } = H.parseCSV(txt); events.forEach(e => { e.b = canonPlay(e.b); });
      if (!cols.some(estCinq)) { H.toast(`${file.name} : aucun tag de cinq (« AB / Cd / … »)`); continue; }
      const A = analyse(cols, events, n.joueurs), calId = seul || devinerMatch(file.name, n.lot.map(d => d.calId));
      n.lot = n.lot.filter(d => d.fichier !== file.name);
      n.lot.push({ uid: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), fichier: file.name, cols, events, tagsCinq: A.tagsCinq, acr: A.acr, calId, calAuto: !!calId && !seul });
    } catch (e) { console.error(e); H.toast(`${file.name} : fichier illisible`); }
  }
  n.cible = null; n.cur = n.lot.length === 1 && !pret(n.lot[0]) ? n.lot[0].uid : null;
  location.hash = 'import'; H.render();
}
// direct : nouveau CSV pour ce match → enregistré tout de suite si toutes les abréviations sont connues, sinon vérification
export async function majDirect(id, file) {
  const n = N();
  try {
    const txt = /\.xls[xm]$/i.test(file.name) ? await H.xlsxVersCsv(file) : await file.text();
    const { cols, events } = H.parseCSV(txt); events.forEach(e => { e.b = canonPlay(e.b); });
    if (!cols.some(estCinq)) { H.toast(`${file.name} : aucun tag de cinq (« AB / Cd / … »)`); return; }
    const m = n.matchs.find(x => x.id === id), A = analyse(cols, events, n.joueurs);
    // abréviations déjà validées pour ce match : reprises telles quelles
    for (const x of A.acr) if (m?.acr?.[x.k]) { x.choix = m.acr[x.k]; x.sur = true; }
    const d = { uid: 'f' + Date.now().toString(36), fichier: file.name, cols, events, tagsCinq: A.tagsCinq, acr: A.acr, calId: id, direct: true };
    if (pret(d)) { enregistrer(d); return; }
    n.lot = [...(n.lot || []).filter(x => x.calId !== id), d]; n.cur = d.uid; location.hash = 'import'; H.render();
    H.toast('Nouvelle abréviation : vérifiez-la puis enregistrez');
  } catch (e) { console.error(e); H.toast(`${file.name} : fichier illisible`); }
}
function enregistrer(d, seul = true) {
  const n = N(), c = n.cal.find(x => x.id === d.calId); if (!c) return;
  const ch = choixDe(d);
  // abréviations confirmées : ajoutées aux alias des joueurs pour les prochains imports
  for (const x of d.acr) { const j = jN(x.choix); if (!j) continue; const al = new Set(j.alias || []); let modif = false; for (const b of x.brut) if (![...al].some(a => norm(a) === norm(b))) { al.add(b); modif = true; } if (modif) { j.alias = [...al]; H.ecrire('nm3_joueurs/' + j.id, j); } }
  const av = n.matchs.find(x => x.id === c.id) || {};
  // match déjà importé (direct) : on fusionne au lieu de remplacer, sauf choix contraire (d.forcer : 'suite' | 'remplacer')
  let events = d.events, acr = ch, F = null;
  if ((av.events || []).length && !av.parPlay) {
    acr = { ...(av.acr || {}), ...ch };
    F = d.forcer === 'remplacer' ? { mode: 'remplace', events: d.events, nouveaux: d.events.length, corriges: 0 }
      : d.forcer === 'suite' ? { mode: 'suite', events: [...av.events, ...d.events], nouveaux: d.events.length, corriges: 0 }
      : fusion(av.events, d.events, av.events.map(e => signature(e, acr)), d.events.map(e => signature(e, acr)));
    if (F.mode === 'aucun') { n.fusion = { ...d, nA: av.events.length }; n.lot = (n.lot || []).filter(x => x.uid !== d.uid); n.cur = null; location.hash = 'n-' + c.id; H.render(); return; }
    if (F.mode === 'ancien' || F.mode === 'identique') { n.lot = (n.lot || []).filter(x => x.uid !== d.uid); n.cur = null; n.fusion = null; if (seul) { H.toast(F.mode === 'ancien' ? `${d.fichier} : fichier plus ancien que celui déjà importé, rien à mettre à jour` : `${d.fichier} : aucune action nouvelle`); location.hash = 'n-' + c.id; H.render(); } return; }
    events = F.events;
  }
  const cols = [...new Set([...(F && F.mode !== 'remplace' ? av.cols || [] : []), ...d.cols])], tagsCinq = [...new Set(events.flatMap(e => e.t.filter(estCinq)))];
  const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const hist = [...(F ? av.imports || [] : []), { fichier: d.fichier, jour: auj(), heure, actions: events.length, nouveaux: F ? F.nouveaux : events.length, corriges: F ? F.corriges : 0, mode: F ? F.mode : 'nouveau' }].slice(-30);
  const m = { id: c.id, saison: av.saison || saison(), journee: c.journee, date: c.date, adversaire: c.adversaire, domicile: c.domicile, score: av.score || c.score || null, fichier: d.fichier, importe: auj(), cols, events, acr, cinqs: cinqsDepuis(tagsCinq, acr), imports: hist, ...(d.direct || av.enCours && F ? { enCours: true, maj: heure } : {}), ...(av.indiv ? { indiv: av.indiv, indivSrc: av.indivSrc || '' } : {}), ...(av.partiel ? { partiel: av.partiel } : {}),
    // feuille de match et décisions déjà prises (temps de jeu) : gardées quand le CSV est réimporté
    ...Object.fromEntries(['feuille', 'qt', 'fautesAdv', 'fautesNous', 'minutesFeuille', 'minutesStats', 'minutesChoix', 'prolChoix', 'verifs', 'verifsOK', 'tirs'].filter(k => av[k] != null).map(k => [k, av[k]])) };
  H.ecrire('nm3_matchs/' + m.id, m); m.stats = statsMatch(m); n.fusion = null;
  const i = n.matchs.findIndex(x => x.id === m.id); if (i >= 0) n.matchs[i] = m; else n.matchs.push(m);
  n.lot = (n.lot || []).filter(x => x.uid !== d.uid); n.cur = null;
  if (seul) { H.toast(!F ? `Match enregistré · ${events.length} actions` : F.mode === 'remplace' ? `Actions remplacées · ${events.length} actions` : `+${F.nouveaux} action${F.nouveaux > 1 ? 's' : ''} · total ${events.length}${F.corriges ? ` · ${F.corriges} corrigée${F.corriges > 1 ? 's' : ''}` : ''}`); if (!n.lot.length) location.hash = 'n-' + m.id; else H.render(); }
}

// ---------- sélection de matchs (saison et comparer) ----------
const PRESETS = [['tout', 'Toute la saison'], ['aller', 'Matchs aller'], ['retour', 'Matchs retour'], ['V', 'Victoires'], ['D', 'Défaites'], ['dom', 'Domicile'], ['ext', 'Extérieur']];
function preset(k) { const ms = matchsAnalyses(), J = m => +String(m.journee || '').replace(/\D/g, '') || 0;
  return ms.filter(m => k === 'tout' || (k === 'aller' && J(m) <= 13) || (k === 'retour' && J(m) > 13) || (k === 'dom' && m.domicile) || (k === 'ext' && !m.domicile) || ((k === 'V' || k === 'D') && res(m) === k)).map(m => m.id); }
function barreSel(cote, ids) {
  const ms = matchsAnalyses();
  return `<div class="selj"><span class="lab">${cote ? 'Sélection ' + cote : 'Matchs'}</span><div class="chips">${PRESETS.map(([k, l]) => { const p = preset(k); const on = p.length && p.length === ids.length && p.every(x => ids.includes(x)); return `<button class="chip ${on ? 'on' : ''}" data-act="n3pre" data-s="${cote}" data-k="${k}">${l}</button>`; }).join('')}</div>
  <div class="chips">${ms.map(m => `<button class="chip ${ids.includes(m.id) ? 'on' : ''}" data-act="n3sel" data-s="${cote}" data-id="${esc(m.id)}">${esc(m.journee)} ${esc(court2(m.adversaire))} <small class="${res(m) === 'V' ? 'ok' : 'bad'}">${res(m)}</small></button>`).join('')}</div></div>`;
}
const court2 = a => String(a || '').replace(/^(IE|AL|AS|CJF|GCO|ASPTT|C')\s*-?\s*/i, '').split(/\s+-\s+|\s+/).slice(0, 2).join(' ');
// stats joueurs cumulées sur des matchs : par joueur et par stat, total et nombre de matchs où elle est connue
function cumulIndiv(ms) {
  const R = D0();
  for (const m of ms) for (const [id, x] of Object.entries(m.indiv || {})) {
    const r = R[id] = R[id] || { id, n: 0, mvp: 0, s: {}, c: {} }; r.n++; if (x.mvp) r.mvp++;
    for (const [k] of IND) if (statInd(x, k) != null) { r.s[k] = (r.s[k] || 0) + statInd(x, k); r.c[k] = (r.c[k] || 0) + 1; }
    for (const [k] of INDR) if (x[k + 'a'] != null) { r.s[k + 'm'] = (r.s[k + 'm'] || 0) + (x[k + 'm'] || 0); r.s[k + 'a'] = (r.s[k + 'a'] || 0) + x[k + 'a']; }
  }
  return Object.values(R);
}
function saisonJoueurs(sel) {
  const n = N(), tot = n.tab.sJ === 'tot', ms = sel.filter(aIndiv), L = cumulIndiv(ms).filter(r => jN(r.id));
  if (!L.length) return '<div class="card"><p class="mut" style="margin:0">Aucune stat de joueur dans ces matchs.</p></div>';
  const val = (r, k) => r.c[k] ? (tot ? r.s[k] : r.s[k] / r.c[k]) : null, fmt = v => v == null ? '–' : tot ? String(v) : v.toFixed(1).replace('.', ',');
  const C = Object.fromEntries(IND.map(([k]) => [k, SANS_COULEUR.includes(k) ? () => '' : extremes(L.map(r => (tot || r.c[k] >= 2) ? val(r, k) : null), 1)]));
  L.sort((a, b) => (val(b, 'pts') ?? -1) - (val(a, 'pts') ?? -1));
  const cols = INDR.filter(([k]) => L.some(r => r.s[k + 'a'])), IN = IND.filter(([k]) => !['ro', 'rd', 'to', 'fp'].includes(k) || L.some(r => r.c[k]));
  return `<div class="row barre-sel" style="margin:0 0 10px"><span class="seg2">${[['moy', 'Moyennes'], ['tot', 'Totaux']].map(([k, l]) => `<button class="${(tot ? 'tot' : 'moy') === k ? 'on' : ''}" data-act="n3sj" data-k="${k}">${l}</button>`).join('')}</span><span class="mut">${ms.length} match(s) avec des stats de joueurs</span></div>
  <div class="deco scroll serre n3-t"><table><thead><tr><th class="g">Joueur</th><th title="Matchs avec des stats du joueur">MJ</th>${IN.map(([, l]) => `<th>${l}</th>`).join('')}${cols.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${L.map(r => { const j = jN(r.id);
    return `<tr><td class="nom">${esc(j.prenom)} ${esc(j.nom || '')}</td><td>${r.n}</td>${IN.map(([k]) => { const v = val(r, k); return `<td class="${k === 'pts' || k === 'ev' ? 'big' : ''}">${v == null ? '<span class="mut">–</span>' : `<span class="xb ${C[k](v)}">${k === 'sec' ? mmss(v) : fmt(v)}</span>`}${!tot && r.c[k] && r.c[k] < r.n ? ` <small class="mut">(${r.c[k]})</small>` : ''}</td>`; }).join('')}${cols.map(([k]) => `<td>${r.s[k + 'a'] ? `${r.s[k + 'm']}/${r.s[k + 'a']} <small class="mut">${pcT(r.s[k + 'm'], r.s[k + 'a'])}</small>` : '<span class="mut">–</span>'}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
  <p class="mut leg-ext">Stats communiquées par le club (posts, feuilles de stats) : tous les joueurs ne sont pas donnés à chaque match. Moyenne de chaque stat sur les matchs où elle est connue ; entre parenthèses, ce nombre de matchs quand il est plus petit que « MJ » (matchs avec des stats du joueur). ${LEG_ER} <span class="xb best">Jaune</span> meilleur, <span class="xb worst">rouge</span> moins bon (moyennes : joueurs avec au moins 2 matchs pour cette stat).</p>`;
}
const idsSel = cote => { const n = N(), k = cote ? 'cmp' + cote : 'sel'; if (!Array.isArray(n[k])) n[k] = preset('tout'); return n[k].filter(id => matchsAnalyses().some(m => m.id === id)); };

// ---------- analyse : adresse avancée et efficacité, par play et par cinq (l'attaque seulement : ni rebonds, ni défense, ni passes notés) ----------
// joueurs : totaux des matchs où leurs tirs et leurs lancers tentés sont connus (fichiers de stats), passes et TO compris
function anaJ(ms) {
  if (H.masque('n3joueurs')) return '';
  const K = [['a2', x => x.ta - x.t3a], ['m2', x => x.tm - x.t3m], ['a3', x => x.t3a], ['m3', x => x.t3m], ['lfa', x => x.lfa], ['lfm', x => x.lfm], ['pb', x => x.to], ['pd', x => x.pd]], Z = () => Object.fromEntries(K.map(([k]) => [k, 0]));
  const ok = x => [x.ta, x.tm, x.t3a, x.t3m, x.lfa, x.lfm, x.to, x.pd].every(v => v != null), R = D0(), T = Z(), pl = (o, x) => { for (const [k, f] of K) o[k] += f(x); }, M = new Set(); let eT = 0;
  // Eff : le même que dans le tableau Joueurs (détaillé, sinon celui communiqué par le club), sur tous les matchs où il est connu ; le nombre de matchs est affiché
  const effs = {}; let nT = 0;
  for (const m of ms) { const E = Object.entries(m.indiv || {}).filter(([id]) => jN(id)), v = E.map(([id, x]) => [id, statInd(x, 'ev')]);
    for (const [id, e] of v) if (e != null && !isNaN(e)) (effs[id] = effs[id] || []).push(+e);
    if (v.length && v.every(([, e]) => e != null && !isNaN(e))) { eT += v.reduce((a, [, e]) => a + +e, 0); nT++; } }
  for (const m of ms) for (const [id, x] of Object.entries(m.indiv || {})) { if (!jN(id) || !ok(x)) continue; const r = R[id] = R[id] || { z: Z(), n: 0 }; r.n++; pl(r.z, x); pl(T, x); M.add(m.id); }
  const moyE = L => L?.length ? L.reduce((a, b) => a + b, 0) / L.length : null;
  const n = M.size, seul = ms.length === 1, L = Object.entries(R).map(([id, r]) => ({ nom: jN(id).prenom, z: r.z, moy: r.n, er: moyE(effs[id]), ner: seul ? 0 : effs[id]?.length || 0, min: 3 * Math.max(1, Math.ceil(r.n / 2)) })).sort((a, b) => (b.er ?? -99) - (a.er ?? -99));
  if (!L.length) return '';
  const x = ANA.indices(T), F = ANA.fmt;
  return ANA.passes([['Assist %', F.PC(x.ast), 'paniers sur une passe'], ['Assist Ratio', F.PC(x.astr), 'actions finies par une passe'], ['TO Ratio', F.PC(x.tor), 'actions perdues']], seul ? '' : `sur ${n} match${n > 1 ? 's' : ''}`)
    + ANA.tableau('Joueurs', L, { moy: !seul, vue: H.st.tab.anaC, act: k => `data-act="ptab" data-v="anaC" data-k="${k}"`, sans: ['off', 'poss', 'ev'], minTxt: seul ? 'au moins 3' : 'au moins 3 par tranche de 2 matchs', sous: seul ? '' : 'moyennes par match', total: { nom: 'Équipe', z: T, moy: n, er: nT ? eT / nT : null, ner: seul ? 0 : nT } });
}
function ongletAnalyse(s, ms) {
  const jo = anaJ(ms); if (!s?.tot.poss && jo) return `<div class="an-j">${jo}</div>`;
  const z = a => ({ m2: a.m2, a2: a.a2, m3: a.m3, a3: a.a3, lfm: a.lfm, lfa: a.lfa, pb: a.to, pd: null }), T = s.tot, x = ANA.indices(z(T)), F = ANA.fmt, off = a => ratio(a.pts, a.poss);
  if (!T.poss) return '<p class="mut">Aucune possession notée.</p>';
  const o = { sans: ['t', 'ev', 'er', 'astr', 'tor'], total: { nom: 'Total', z: z(T), poss: T.poss, off: off(T) } }, L = l => l.map(q => ({ nom: q.nom, z: z(q.a), poss: q.a.poss, off: off(q.a), min: 3, hors: q.rj })), v = H.st.tab.anaN === 'c' ? 'c' : jo && H.st.tab.anaN === 'j' ? 'j' : 'p';
  const P = triPlays(Object.keys(s.play)).map(p => ({ nom: p, a: s.play[p], rj: estRJ(p) })), C = Object.values(s.cinq).sort((p, q) => q.poss - p.poss).map(a => ({ nom: nomCinq(a.ids), a }));
  return ANA.seule([['OFF EFF', F.C1(off(T)), 'pts pour 100 poss.'], ['eFG %', F.PC(x.efg), 'adresse, 3 pts pondérés'], ['TS %', F.PC(x.ts), 'adresse avec les LF'], ['FTA rate', F.R2(x.fta), 'LF tentés par tir'], ['TO / poss.', F.R2(ratio(T.to, possDet(T))), 'pertes par possession']])
    + `<div class="an-n ${v}"><div class="seg2 t-seg">${[['p', 'Par play'], ['c', 'Par cinq'], ...(jo ? [['j', 'Joueurs']] : [])].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-act="ptab" data-v="anaN" data-k="${k}">${l}</button>`).join('')}</div><div>${ANA.tableau('Par play', L(P), { ...o, col: 'Play' })}</div><div>${ANA.tableau('Par cinq', L(C), { ...o, col: 'Cinq', large: true })}</div>${jo ? `<div class="an-j">${jo}</div>` : ''}</div>`;
}

// ---------- vue : saison ----------
// ---------- carte des paniers (PDF « positions de tirs réussis » de la feuille de match) ----------
const legCarte = '<li>Paniers <b>réussis</b> seulement : la feuille de match ne donne pas les tirs ratés, donc pas de pourcentage.</li><li>Positions posées à la main par la table de marque : bonnes à 3 pts, approximatives près du cercle.</li><li>Le panier est en haut ; gauche et droite comme sur l’image.</li>';
const jCarte = ms => N().joueurs.map(j => [j, TIR.paniers(ms, j.id).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
const pan = L => `${L.length} panier${L.length > 1 ? 's' : ''}`;
const bloc = (titre, L, points) => `<div class="card ct-c"><div class="row"><h3 class="grow">${titre} <small>${pan(L)}</small></h3>${legN(legCarte)}</div>${TIR.terrain(L, points)}${TIR.legende(points)}</div>`;
function carteMatch(m) { const n = N(), J = jCarte([m]), id = J.some(([j]) => j.id === n.tab[m.id + ':c']) ? n.tab[m.id + ':c'] : '', L = TIR.paniers([m], id);
  return `<div class="ct-j">${chips([['', 'Équipe'], ...J.map(([j, k]) => [j.id, `${esc(j.prenom)} <small>${k}</small>`])], id, 'n3carte', `data-id="${esc(m.id)}"`)}</div><div class="ct-g">${bloc(id ? esc(jN(id).prenom) : 'Équipe', L, true)}<div class="card">${TIR.tableZones(L)}</div></div>`; }
function carteSaison(sel) { const n = N(), ms = sel.filter(TIR.aCarte), sans = sel.filter(m => !TIR.aCarte(m)), v = ['j', 'm'].includes(n.tab.sC) ? n.tab.sC : 'e', J = jCarte(ms);
  const seg = `<div class="seg2 n3-sv ct-s">${[['e', 'Équipe'], ['j', 'Joueur'], ['m', 'Match à match']].map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-act="n3cs" data-k="${k}">${l}</button>`).join('')}</div>`, note = sans.length ? `<p class="mut ct-n">Sans carte : ${sans.map(m => esc(m.journee || '')).join(', ')} (PDF des positions de tirs pas importé).</p>` : '';
  if (!ms.length) return seg + note;
  const id = v === 'e' ? '' : J.some(([j]) => j.id === n.tab.sCj) ? n.tab.sCj : v === 'j' ? J[0]?.[0].id || '' : '', L = TIR.paniers(ms, id), nom = id ? esc(jN(id).prenom) : 'Équipe';
  const choix = v === 'e' ? '' : `<div class="ct-j">${chips([...(v === 'm' ? [['', 'Équipe']] : []), ...J.map(([j, k]) => [j.id, `${esc(j.prenom)} <small>${k}</small>`])], id, 'n3cj2')}</div>`;
  if (v !== 'm') return seg + choix + `<div class="ct-g">${bloc(nom, L, false)}<div class="card">${TIR.tableZones(L)}</div></div>` + note;
  return seg + choix + `<div class="row ct-t"><span class="grow">${TIR.legende(true)}</span>${legN(legCarte)}</div><div class="ct-m">${ms.map(m => { const P = TIR.paniers([m], id); return `<a class="card ct-c" href="#n-${esc(m.id)}"><h3>${esc(m.journee || '')} · ${esc(m.adversaire || '')} <small>${pan(P)}</small></h3>${TIR.terrain(P, true)}</a>`; }).join('')}</div>` + note; }
export function vSaison() {
  const n = N(), ms = matchsAnalyses();
  if (!ms.length) return `<div class="card"><h2>Saison NM3</h2><p>Aucun match importé pour l’instant.</p></div>`;
  const ids = idsSel(''), sel = ms.filter(m => ids.includes(m.id)), vue = (H.masque('n3joueurs') ? ['plays', 'analyse'] : ['plays', 'joueurs', 'analyse', ...(ms.some(TIR.aCarte) ? ['carte'] : [])]).includes(n.tab.sV) ? n.tab.sV : 'cinq';
  let h = `<h2 style="margin-bottom:12px">Saison NM3 · ${sel.length} match(s)</h2>${barreSel('', ids)}
  <div class="row barre-sel" style="margin:12px 0"><span class="seg2 n3-sv">${[['cinq', TELN() ? 'Cinq' : 'Cinq sur le terrain'], ['plays', 'Plays'], ...(H.masque('n3joueurs') ? [] : [['joueurs', 'Joueurs']]), ['analyse', 'Analyse'], ...(!H.masque('n3joueurs') && ms.some(TIR.aCarte) ? [['carte', 'Carte']] : [])].map(([k, l]) => `<button class="${vue === k ? 'on' : ''}" data-act="n3sv" data-k="${k}">${l}</button>`).join('')}</span></div>`;
  if (!sel.length) return h + '<p class="mut">Choisissez au moins un match.</p>';
  if (vue === 'joueurs') return h + saisonJoueurs(sel);
  if (vue === 'carte') return h + carteSaison(sel);
  if (vue === 'analyse') return h + ongletAnalyse(cumul(sel), sel);
  const sansCsv = sel.filter(m => !aPoss(m) && !m.parPlay);
  if (sansCsv.length) h += `<p class="mut" style="margin:0 0 10px">${sansCsv.map(m => esc(m.journee)).join(', ')} : stats des joueurs seulement (pas de CSV), pas dans ce tableau.</p>`;
  const tout = cumul(sel), plays = triPlays(Object.keys(tout.play));
  const avecCinq = sel.filter(m => aPoss(m) && !m.partiel), marques = avecCinq.length === sel.filter(m => aPoss(m)).length ? avecCinq.reduce((x, m) => x + (m.score?.nous ?? NaN), 0) : NaN;
  h += lectureRapide(tout.cinq, tout.play, Number.isFinite(marques) ? marques : null);
  const J = (n.tab.sJo || []).filter(j => Object.values(tout.cinq).some(c => c.ids.includes(j))), libJ = J.length ? ` · ${esc(J.map(court).join(' + '))} sur le terrain` : '';
  if (vue === 'cinq') {
    const p = plays.includes(n.tab.sP) ? n.tab.sP : '', c = cumul(sel, p, '', J);
    h += `<div class="selj"><span class="lab">Play</span>${chips([['', 'Tous les plays'], ...plays.map(x => [x, esc(x)])], p, 'n3sp')}</div>` + barreJoueurs(tout.cinq, J, 'n3sjo');
    h += Object.keys(c.cinq).length ? tableEff(lignesCinq(c.cinq), c.tot, (p ? `Cinq · ${esc(p)}` : 'Cinq sur le terrain') + libJ) : '<p class="mut">Aucun cinq avec ce joueur sur ce play.</p>';
  } else {
    const cj = cumul(sel, '', '', J), ks = Object.keys(J.length ? cj.cinq : tout.cinq).sort((a, b) => tout.cinq[b].poss - tout.cinq[a].poss), k = ks.includes(n.tab.sK) ? n.tab.sK : '';
    const c = k ? cumul(sel, '', k) : J.length ? cj : tout;
    h += barreJoueurs(tout.cinq, J, 'n3sjo') + menuCinq(tout.cinq, ks, k, J, 'data-n3sksel="1"') + tableEff(lignesPlay(c.play), c.tot, k ? 'Play · ce cinq' : 'Play' + libJ);
  }
  return h;
}

// ---------- vue : comparer ----------
// ---------- vue : comparer (conditions A contre conditions B, cumulables : matchs, plays, joueurs sur le terrain, cinq précis) ----------
// statistiques d'un ensemble de matchs selon les conditions { P: plays, J: joueurs sur le terrain, K: cinq précis }
export function filtrer(ms, c = {}) {
  const P = c.P || [], J = c.J || [], K = c.K || '', tot = vide(), play = D0(), cinq = D0(), okP = pp => !P.length || P.includes(pp);
  for (const m of ms) {
    const s = m.stats; if (!s) continue;
    if (!J.length && !K) { for (const [pp, a] of Object.entries(s.play)) if (okP(pp)) { ajoute(tot, a); ajoute(play[pp] = play[pp] || vide(), a); } }
    for (const [pp, L] of Object.entries(s.pc)) { if (!okP(pp)) continue; for (const [kk, a] of Object.entries(L)) { const ids = s.cinq[kk]?.ids || a.ids || [];
      if (K && kk !== K) continue; if (!J.every(j => ids.includes(j))) continue;
      if (J.length || K) { ajoute(tot, a); ajoute(play[pp] = play[pp] || vide(), a); }
      cinq[kk] = cinq[kk] || { ...vide(), ids }; ajoute(cinq[kk], a); } }
  }
  return { tot, play, cinq };
}
const condVide = () => ({ P: [], J: [], K: '' });
function libCond(c, nb) { const L = [`${nb} match${nb > 1 ? 's' : ''}`]; if (c.P?.length) L.push(c.P.join(' + ')); if (c.K) L.push('cinq ' + nomCinq(c.K.split('+'))); else if (c.J?.length) L.push('avec ' + c.J.map(court).join(' et ')); return L.join(' · '); }
function blocConditions(cote, c, ms) {
  const tous = filtrer(ms), plays = triPlays(Object.keys(tous.play)), J = c.J || [];
  const ks = Object.keys(filtrer(ms, { P: c.P, J }).cinq).sort((x, y) => (tous.cinq[y]?.poss || 0) - (tous.cinq[x]?.poss || 0));
  return `<div class="cond-n3"><div class="selj"><span class="lab">Plays ${cote}</span><div class="chips"><button class="chip ${!c.P?.length ? 'on' : ''}" data-act="n3cp" data-s="${cote}" data-k="">Tous</button>${plays.map(p => `<button class="chip ${c.P?.includes(p) ? 'on' : ''}" data-act="n3cp" data-s="${cote}" data-k="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
    ${barreJoueurs(tous.cinq, J, 'n3cj', `data-s="${cote}"`)}${menuCinq(tous.cinq, ks, c.K, J, `data-n3ck="${cote}"`)}</div>`;
}
export function vComparer() {
  const n = N(), ms = matchsAnalyses();
  if (!ms.length) return `<div class="card"><h2>Comparer</h2><p>Aucun match importé pour l’instant.</p></div>`;
  const C = n.tab.cmp = n.tab.cmp || { A: condVide(), B: condVide() };
  const A = idsSel('A'), B = idsSel('B'), vue = ['total', 'cinq'].includes(n.tab.cV) ? n.tab.cV : 'plays';
  const mA = ms.filter(m => A.includes(m.id)), mB = ms.filter(m => B.includes(m.id)), cA = filtrer(mA, C.A), cB = filtrer(mB, C.B);
  let h = `<h2 style="margin-bottom:12px">Comparer · NM3</h2>
  <div class="cmp-cote"><div class="cmp-tete"><b>A</b><span class="mut">${esc(libCond(C.A, mA.length))}</span><span class="grow"></span><button class="mini ghost" data-act="n3ccopie" data-k="A">Copier A → B</button></div>${barreSel('A', A)}${blocConditions('A', C.A, mA)}</div>
  <div class="cmp-cote"><div class="cmp-tete"><b>B</b><span class="mut">${esc(libCond(C.B, mB.length))}</span><span class="grow"></span><button class="mini ghost" data-act="n3ccopie" data-k="B">Copier B → A</button></div>${barreSel('B', B)}${blocConditions('B', C.B, mB)}</div>
  <div class="row barre-sel" style="margin:12px 0"><span class="lab">Détail</span><span class="seg2">${[['total', 'A contre B'], ['plays', 'Par play'], ['cinq', 'Par cinq']].map(([k, l]) => `<button class="${vue === k ? 'on' : ''}" data-act="n3cv" data-k="${k}">${l}</button>`).join('')}</span></div>`;
  const src = vue === 'plays' ? [cA.play, cB.play] : vue === 'cinq' ? [cA.cinq, cB.cinq] : [{}, {}];
  let cles = [...new Set([...Object.keys(src[0]), ...Object.keys(src[1])])];
  cles = vue === 'plays' ? triPlays(cles) : cles.sort((x, y) => ((src[0][y]?.poss || 0) + (src[1][y]?.poss || 0)) - ((src[0][x]?.poss || 0) + (src[1][x]?.poss || 0)));
  const lab = k => vue === 'plays' ? esc(k) : esc(nomCinq((src[0][k] || src[1][k]).ids));
  const cell = (a, b, f, fmt, sens) => { const va = a?.poss ? f(a) : null, vb = b?.poss ? f(b) : null; const ea = sens !== 0 && va != null && vb != null && va !== vb && ((va > vb) === (sens > 0)) && a.poss >= POSS_MIN && b.poss >= POSS_MIN; const eb = sens !== 0 && va != null && vb != null && va !== vb && !ea && a.poss >= POSS_MIN && b.poss >= POSS_MIN;
    return `<td>${va == null ? '–' : `<span class="xb ${ea ? 'best' : ''}">${fmt(va)}</span>`}</td><td>${vb == null ? '–' : `<span class="xb ${eb ? 'best' : ''}">${fmt(vb)}</span>`}</td>`; };
  const pc = x => Math.round(100 * x) + ' %';
  const ligne = (l, a, b, tot) => `<tr${tot ? ' class="tot"' : ''}><td class="nom">${l}</td><td>${a?.poss || '–'}</td><td>${b?.poss || '–'}</td>${cell(a, b, x => ratio(x.pts, x.poss), f2, 1)}${cell(a, b, x => possDet(x) ? ratio(x.to, possDet(x)) : null, f2, -1)}${cell(a, b, x => tirsA(x) ? tirsM(x) / tirsA(x) : null, pc, 1)}${cell(a, b, x => x.a3 ? x.m3 / x.a3 : null, pc, 1)}${cell(a, b, x => x.lfa ? x.lfm / x.lfa : null, pc, 1)}${cell(a, b, x => x.pts, x => x, 0)}</tr>`;
  if (TELN()) {
    // téléphone : une carte par play (ou par cinq), A et B côte à côte pour chaque mesure
    const mes = [['Pts / poss', x => ratio(x.pts, x.poss), f2, 1], ['TO / poss', x => possDet(x) ? ratio(x.to, possDet(x)) : null, f2, -1], ['% tirs', x => tirsA(x) ? tirsM(x) / tirsA(x) : null, pc, 1], ['% 3 pts', x => x.a3 ? x.m3 / x.a3 : null, pc, 1]];
    const carte = (l, a, b, tot) => `<div class="tn-cmp${tot ? ' tot' : ''}"><p><b>${l}</b><small>A ${a?.poss || 0} poss · B ${b?.poss || 0} poss</small></p><div>${mes.map(([lm, f, fmt, sens]) => { const va = a?.poss ? f(a) : null, vb = b?.poss ? f(b) : null, ok = va != null && vb != null && va !== vb && a.poss >= POSS_MIN && b.poss >= POSS_MIN, bA = ok && (va > vb) === (sens > 0);
      return `<span><small>${lm}</small><em class="${ok && bA ? 'best' : ''}">A ${va == null ? '–' : fmt(va)}</em><em class="${ok && !bA ? 'best' : ''}">B ${vb == null ? '–' : fmt(vb)}</em></span>`; }).join('')}</div></div>`;
    h += `<div class="card tn-c">${cles.map(k => carte(lab(k), src[0][k], src[1][k])).join('')}${carte(vue === 'total' ? 'A contre B' : 'Total', cA.tot, cB.tot, true)}</div><p class="mut leg-ext">A : ${esc(libCond(C.A, mA.length))} · B : ${esc(libCond(C.B, mB.length))}. <span class="xb best">Jaune</span> : la meilleure des deux, quand les deux ont au moins ${POSS_MIN} possessions.</p>`;
    return h;
  }
  h += `<div class="deco scroll serre n3-t"><table><thead><tr><th class="g" rowspan="2">${vue === 'plays' ? 'Play' : vue === 'cinq' ? 'Cinq sur le terrain' : 'Comparaison'}</th><th colspan="2">Poss.</th><th colspan="2">Pts / poss.</th><th colspan="2">TO / poss.</th><th colspan="2">% tirs</th><th colspan="2">% 3 pts</th><th colspan="2">% LF</th><th colspan="2">Pts</th></tr><tr>${'<th>A</th><th>B</th>'.repeat(7)}</tr></thead>
  <tbody>${cles.map(k => ligne(lab(k), src[0][k], src[1][k])).join('')}${ligne(vue === 'total' ? 'A contre B' : 'Total', cA.tot, cB.tot, true)}</tbody></table></div>
  <p class="mut leg-ext">A : ${esc(libCond(C.A, mA.length))} · B : ${esc(libCond(C.B, mB.length))}. Les conditions se cumulent (matchs, plays, joueurs sur le terrain, cinq précis) ; par exemple Corne contre Fist, un cinq contre un autre, ou le même play avec et sans un joueur. <span class="xb best">Jaune</span> : la meilleure des deux, quand les deux ont au moins ${POSS_MIN} possessions.${ms.some(m => m.parPlay && (A.includes(m.id) || B.includes(m.id))) ? ' Match « plays seulement » : compté seulement sans condition de joueur ou de cinq.' : ''}</p>`;
  return h;
}

// ---------- réglages NM3 (affichés dans la page Réglages commune, onglets « Effectif » et « Logos des adversaires ») ----------
export const nbJoueurs = () => N().joueurs.length;
export function corpsEffectif() {
  const J = [...N().joueurs].sort((a, b) => (a.num ?? 999) - (b.num ?? 999)), ed = H.canEdit();
  return `<p class="mut" style="margin:0 0 10px">Les abréviations servent à reconnaître les joueurs dans les tags de cinq (« AB / Cd / Ef / Gh / Ij »). Elles s’ajoutent toutes seules quand vous validez un import ; séparez-les par des virgules.</p>
   <div class="scroll"><table class="n3-ef no-tri"><thead><tr><th>N°</th><th class="g">Prénom</th><th class="g">Nom</th><th class="g">Abréviations</th></tr></thead><tbody>${J.map(j => `<tr><td><input type="number" style="width:70px" data-n3j="num" data-id="${esc(j.id)}" value="${esc(j.num ?? '')}" ${ed ? '' : 'disabled'}></td><td><input data-n3j="prenom" data-id="${esc(j.id)}" value="${esc(j.prenom || '')}" ${ed ? '' : 'disabled'}></td><td><input data-n3j="nom" data-id="${esc(j.id)}" value="${esc(j.nom || '')}" ${ed ? '' : 'disabled'}></td><td><input style="width:220px" data-n3j="alias" data-id="${esc(j.id)}" value="${esc((j.alias || []).join(', '))}" ${ed ? '' : 'disabled'}></td></tr>`).join('')}</tbody></table></div>
   ${ed ? '<div class="row" style="margin-top:10px"><button class="mini" data-act="n3addj">+ Ajouter un joueur</button></div>' : ''}`;
}
export function corpsLogos() {
  const n = N();
  return `<p class="mut" style="margin:0 0 10px">Les logos viennent de la capture du calendrier FFBB, donc en petite taille. Remplacez-les par une image plus nette si vous en avez une (logo trouvé sur le site ou les réseaux du club).</p>
   <div class="n3-logos">${[...new Map(n.cal.map(c => [cleAdv(c.adversaire), c.adversaire])).values()].sort((a, b) => a.localeCompare(b)).map(a => { const k = cleAdv(a), u = (n.cfg.logos || {})[k];
     return `<div class="n3-lg">${logoAdv(a, 48)}<span class="grow">${esc(a.replace(/\s*-\s*\d+\s*$/, ''))}</span>${H.canEdit() ? `<label class="btn-up mini">${u ? 'Changer' : 'Ajouter'}<input type="file" accept="image/*" data-n3logo="${esc(k)}" hidden></label>${u ? `<button class="mini ghost" data-act="n3logoX" data-k="${esc(k)}">Retirer</button>` : ''}` : ''}</div>`; }).join('') || '<p class="mut">Aucun adversaire : restaurez d’abord le calendrier NM3.</p>'}</div>`;
}

// ---------- interactions ----------
// fichier « stats des joueurs » : { type: 'nm3-joueurs', source, matchs: [{ id, date, joueurs: { idJoueur: { pts, reb, ro, rd… } } }] }
// complète les stats des joueurs de chaque match, sans toucher aux actions Donkidunk, à la feuille e-Marque ni au score
export function completerJoueurs(d) {
  const n = N(), CL = new Set([...IND.map(([k]) => k), ...INDR.flatMap(([k]) => [k + 'm', k + 'a'])]); let nm = 0; const rate = [];
  for (const q of d.matchs || []) {
    let m = n.matchs.find(x => x.id === q.id); if (!m) { const c = n.cal.find(x => x.id === q.id); if (c) { m = nouveauMatch(c); n.matchs.push(m); } }
    if (!m || (q.date && m.date && q.date !== m.date)) { rate.push(q.id); continue; }
    const I = m.indiv = { ...(m.indiv || {}) };
    for (const [id, y] of Object.entries(q.joueurs || {})) { if (!jN(id)) { rate.push(`${q.id} ${id}`); continue; } const x = { ...(I[id] || {}) }, av = I[id]; for (const [k, v] of Object.entries(y)) if (CL.has(k) && Number.isFinite(v) && k !== 'sec' && !(m.feuille && ['pts', 'fte'].includes(k) && x[k] != null)) x[k] = v; I[id] = x;
      // feuille de match déjà importée : ses paniers réussis restent la référence (s'ils donnent bien les points du joueur)
      if (m.feuille && av && av.tm != null && av.pts === 2 * (av.tm - (av.t3m || 0)) + 3 * (av.t3m || 0) + (av.lfm || 0)) calerTirs(x, { tm: av.tm, t3m: av.t3m, lfm: av.lfm });
      // note du fichier sur ce joueur (ligne déduite, stats manquantes…) : tâche dans « À traiter »
      const nt = typeof y.note === 'string' ? y.note.trim().slice(0, 400) : '', V = { ...(m.verifs || {}) }; if (nt) V[id] = nt; else delete V[id];
      if (Object.keys(V).length) m.verifs = V; else delete m.verifs; }
    // minutes : gardées à part et contrôlées comme celles d'une feuille e-Marque (bornes, décision dans « À traiter ») ; la feuille e-Marque et les minutes saisies à la main passent avant
    const sec = Object.fromEntries(Object.entries(q.joueurs || {}).filter(([id, y]) => jN(id) && y.sec != null).map(([id, y]) => [id, y.sec])), total = Object.values(sec).reduce((a, b) => a + b, 0);
    if (total) { const avant = m.minutesFeuille, prolN = m.prolChoix || q.prol || 0, attendu = 12000 + 1500 * prolN, tol = (H.st.cfg?.tolMin ?? 10) * 60, T = { total, attendu, tol, ok: Math.abs(total - attendu) <= tol, sec, ...(prolN ? { prol: prolN } : {}) }; m.minutesStats = { ...T };
      if ((!m.feuille || !avant?.total) && m.minutesChoix !== 'manuel') { if (avant && avant.total !== total) delete m.minutesChoix; m.minutesFeuille = T; }
      if (m.minutesChoix !== 'manuel') appliquerMinutes(m, avant); }
    // carte des paniers du fichier (positions lues dans les PDF « positiontir »)
    if (q.tirs?.j) { const nums = L => Array.isArray(L) ? L.map(Number).filter(Number.isFinite) : []; m.tirs = { le: String(q.tirs.le || '').slice(0, 10), j: Object.fromEntries(Object.entries(q.tirs.j).filter(([id]) => jN(id)).map(([id, L]) => [id, nums(L)])), adv: nums(q.tirs.adv) }; }
    if (d.source && !(m.indivSrc || '').includes(d.source)) m.indivSrc = m.indivSrc ? `${m.indivSrc} + ${d.source}` : d.source;
    m.stats = statsMatch(m); sauveMatch(m); nm++;
  }
  H.toast(`Stats des joueurs complétées : ${nm} match${nm > 1 ? 's' : ''}${rate.length ? ` · non reconnus : ${rate.join(', ')}` : ''}`); H.render();
}
export function ouvrirLigne(id, i) { const m = N().matchs.find(x => x.id === id); if (m && H.peut('evNM3')) ouvrirPossession(m, +i); }
export function clic(d) {
  const n = N();
  switch (d.act) {
    case 'n3tab': n.tab[d.id] = d.k; H.render(); return true;
    case 'n3play': n.tab[d.id + ':p'] = d.k; H.render(); return true;
    case 'n3sjo': n.tab.sJo = togJ(n.tab.sJo, d.k); n.tab.sK = ''; H.render(); return true;
    case 'n3cp': { const c = n.tab.cmp[d.s]; c.P = !d.k ? [] : c.P.includes(d.k) ? c.P.filter(x => x !== d.k) : [...c.P, d.k]; c.K = ''; H.render(); return true; }
    case 'n3cj': { const c = n.tab.cmp[d.s]; c.J = togJ(c.J, d.k); c.K = ''; H.render(); return true; }
    case 'n3ccopie': { const de = d.k, vers = de === 'A' ? 'B' : 'A'; n.tab.cmp[vers] = JSON.parse(JSON.stringify(n.tab.cmp[de])); if (Array.isArray(n['cmp' + de])) n['cmp' + vers] = [...n['cmp' + de]]; H.render(); return true; }
    case 'n3joueur': { const L = n.tab[d.id + ':j'] || []; n.tab[d.id + ':j'] = !d.k ? [] : L.includes(d.k) ? L.filter(x => x !== d.k) : [...L, d.k]; n.tab[d.id + ':k'] = ''; H.render(); return true; }
    case 'n3evg': { const F = n.tab[d.id + ':ef'] = { ...(n.tab[d.id + ':ef'] || {}) }; F.g = F.g === d.k ? '' : d.k; H.render(); return true; }
    case 'n3evx': n.tab[d.id + ':ef'] = {}; H.render(); return true;
    case 'n3evAdd': { const m = n.matchs.find(x => x.id === d.id); if (m) ouvrirPossession(m, -1); return true; }
    case 'n3sv': n.tab.sV = d.k; H.render(); return true;
    case 'n3carte': n.tab[d.id + ':c'] = d.k; H.render(); document.querySelector('.ct-j .on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); return true;
    case 'n3cs': n.tab.sC = d.k; H.render(); return true;
    case 'n3cj2': n.tab.sCj = d.k; H.render(); document.querySelector('.ct-j .on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); return true;
    case 'n3sj': n.tab.sJ = d.k; H.render(); return true;
    case 'n3fus': { const fu = n.fusion; n.fusion = null; if (fu && d.k) enregistrer({ ...fu, forcer: d.k }); else H.render(); return true; }
    case 'n3finDirect': { const m = n.matchs.find(x => x.id === d.id); if (m) { delete m.enCours; sauveMatch(m); H.toast('Direct terminé'); H.render(); } return true; }
    case 'n3indEd': n.tab[d.id + ':ed'] = true; H.render(); return true;
    case 'n3indOk': n.tab[d.id + ':ed'] = false; H.render(); return true;
    case 'n3minSauve': { const m = n.matchs.find(x => x.id === d.id); if (m && peutDecider()) minutesManuelles(m); return true; }
    case 'n3minChoix': { const m = n.matchs.find(x => x.id === d.id); if (!m || !peutDecider()) return true; const avant = m.minutesFeuille && { ...m.minutesFeuille };
      m.minutesChoix = d.k; appliquerMinutes(m, avant); m.stats = statsMatch(m); sauveMatch(m); H.toast(d.k === 'stats' ? 'Temps de jeu des stats retenus' : d.k === 'compter' ? 'Minutes comptées' : 'Minutes non comptées'); H.render(); return true; }
    case 'n3prol': { const m = n.matchs.find(x => x.id === d.id), f = m?.minutesFeuille; if (!f || !peutDecider() || ![1, 2, 3].includes(+d.k)) return true;
      const avant = { ...f }, cal = x => { const attendu = 12000 + 1500 * +d.k, tol = x.tol ?? (H.st.cfg?.tolMin ?? 10) * 60; return { ...x, prol: +d.k, attendu, ok: x.total > 0 && Math.abs(x.total - attendu) <= tol }; };
      m.prolChoix = +d.k; m.minutesFeuille = cal(f); if (m.minutesStats) m.minutesStats = cal(m.minutesStats);
      if (m.minutesChoix !== 'manuel') appliquerMinutes(m, avant); m.stats = statsMatch(m); sauveMatch(m); H.toast(`${d.k} prolongation${+d.k > 1 ? 's' : ''} : ${m.minutesFeuille.attendu / 60} min attendues`); H.render(); return true; }
    case 'n3verifOK': { const m = n.matchs.find(x => x.id === d.id); if (!m || !peutDecider() || !m.verifs?.[d.j]) return true; m.verifsOK = { ...(m.verifsOK || {}), [d.j]: m.verifs[d.j] }; m.stats = statsMatch(m); sauveMatch(m); H.toast('Joueur vérifié'); H.render(); return true; }
    case 'n3cv': n.tab.cV = d.k; H.render(); return true;
    case 'n3sp': n.tab.sP = d.k; H.render(); return true;
    case 'n3pre': n[d.s ? 'cmp' + d.s : 'sel'] = preset(d.k); H.render(); return true;
    case 'n3sel': { const k = d.s ? 'cmp' + d.s : 'sel', L = idsSel(d.s); n[k] = L.includes(d.id) ? L.filter(x => x !== d.id) : [...L, d.id]; H.render(); return true; }
    case 'n3imp': n.cible = d.id; location.hash = 'import'; H.render(); return true;
    case 'n3cibleX': n.cible = null; H.render(); return true;
    case 'n3voir': n.cur = d.k; H.render(); scrollTo(0, 0); return true;
    case 'n3retour': n.cur = null; H.render(); return true;
    case 'n3lotX': n.lot = (n.lot || []).filter(x => x.uid !== d.k); if (n.cur === d.k) n.cur = null; H.render(); return true;
    case 'n3vider': n.lot = []; n.cur = null; H.render(); return true;
    case 'n3save': { const x = (n.lot || []).find(y => y.uid === d.k); if (x) enregistrer(x); return true; }
    case 'n3saveTout': { const P = (n.lot || []).filter(pret); P.forEach(x => enregistrer(x, false)); H.toast(`${P.length} match(s) enregistré(s)`); H.render(); return true; }
    case 'n3del': if (confirm('Supprimer les stats de ce match ?')) { H.effacer('nm3_matchs/' + d.id); n.matchs = n.matchs.filter(m => m.id !== d.id); location.hash = 'matchs'; } return true;
    case 'n3logoX': { const L = { ...(n.cfg.logos || {}) }; delete L[d.k]; n.cfg = { ...n.cfg, logos: L }; H.ecrire('config/nm3', n.cfg); H.render(); return true; }
    case 'n3addj': { const id = 'n3-' + Date.now().toString(36), j = { id, prenom: 'Nouveau', nom: '', num: null, alias: [] }; n.joueurs.push(j); H.ecrire('nm3_joueurs/' + id, j); H.render(); return true; }
  }
  return false;
}
export async function change(d, t) {
  const n = N();
  if (d.n3file !== undefined && t.files.length) { await lireFichiers([...t.files]); t.value = ''; return true; }
  if (d.n3logo !== undefined && t.files[0]) { try { let u = await H.compresse(t.files[0], 200, 'image/webp', .9); if (!u.startsWith('data:image/webp')) u = await H.compresse(t.files[0], 200, 'image/png'); n.cfg = { ...n.cfg, logos: { ...(n.cfg.logos || {}), [d.n3logo]: u } }; H.ecrire('config/nm3', n.cfg); t.value = ''; t.blur(); H.render(); H.toast('Logo enregistré'); } catch (e) { H.toast('Image illisible'); } return true; }
  if (d.n3cal !== undefined) { const x = (n.lot || []).find(y => y.uid === d.n3cal); if (x) { x.calId = t.value; x.calAuto = false; } t.blur(); H.render(); return true; }
  if (d.n3acr !== undefined) { const dr = (n.lot || []).find(y => y.uid === d.uid), x = dr?.acr.find(a => a.k === d.n3acr); if (x) { x.choix = t.value || null; x.sur = !!t.value; x.verifie = true; } t.blur(); H.render(); return true; }
  if (d.n3acrm !== undefined) { // correction d'une abréviation sur un match enregistré
    const m = n.matchs.find(x => x.id === d.id); if (!m || !t.value) return true;
    m.acr = { ...(m.acr || {}), [d.n3acrm]: t.value }; m.cinqs = cinqsDepuis(Object.keys(m.cinqs || {}), m.acr);
    const j = jN(t.value); if (j) { const brut = Object.keys(m.cinqs).flatMap(acronymes).filter(a => norm(a) === d.n3acrm); const al = new Set(j.alias || []); for (const b of brut) if (![...al].some(a => norm(a) === norm(b))) al.add(b); j.alias = [...al]; H.ecrire('nm3_joueurs/' + j.id, j); }
    const { stats, ...sauve } = m; H.ecrire('nm3_matchs/' + m.id, sauve); m.stats = statsMatch(m); t.blur(); H.render(); H.toast('Cinq mis à jour'); return true;
  }
  if (d.n3sksel !== undefined) { n.tab.sK = t.value; H.render(); return true; }
  if (d.n3ck !== undefined) { n.tab.cmp[d.n3ck].K = t.value; H.render(); return true; }
  if (d.n3cinqsel !== undefined) { n.tab[d.n3cinqsel + ':k'] = t.value; H.render(); return true; }
  if (d.n3evf !== undefined) { const F = n.tab[d.id + ':ef'] = { ...(n.tab[d.id + ':ef'] || {}) }; F[d.n3evf] = t.value; H.render(); return true; }
  if (d.n3feuille !== undefined) { if (!peutFeuille()) return true; const fs = [...(t.files || [])]; t.value = ''; if (fs.length) await importerFeuille(d.n3feuille, fs); return true; }
  if (d.n3maj !== undefined) { const f = t.files && t.files[0]; t.value = ''; if (f) await majDirect(d.n3maj, f); return true; }
  if (d.n3ind !== undefined) {
    let m = n.matchs.find(x => x.id === d.id);
    if (!m) { const c = n.cal.find(x => x.id === d.id); if (!c) return true; m = nouveauMatch(c); n.matchs.push(m); }
    if (d.n3ind === 'src') { m.indivSrc = t.value.trim(); sauveMatch(m); return true; }
    const I = m.indiv = { ...(m.indiv || {}) }, x = I[d.j] = { ...(I[d.j] || {}) }, k = d.n3ind, v = t.value.trim();
    if (k === 'mvp') { if (t.checked) x.mvp = true; else delete x.mvp; }
    else if (INDR.some(y => y[0] === k)) { delete x[k + 'm']; delete x[k + 'a']; const r = v.match(/^(\d+)\s*\/\s*(\d+)$/), r2 = v.match(/^(\d+)\s*(?:\/\s*[–-]?)?$/); if (r) { x[k + 'm'] = +r[1]; x[k + 'a'] = +r[2]; } else if (r2) x[k + 'm'] = +r2[1]; else if (v) { H.toast('Écrivez réussis/tentés, par exemple 7/9'); } }
    else if (k === 'sec') { const r = v.match(/^(\d{1,2}):(\d{2})$/); if (v === '') delete x.sec; else if (r) x.sec = +r[1] * 60 + +r[2]; else { H.toast('Minutes : écrivez mm:ss, par exemple 23:51'); t.value = mmss(x.sec); return true; } }
    else { if (v === '') delete x[k]; else if (/^\d+$/.test(v)) x[k] = +v; else { H.toast('Nombre attendu'); t.value = x[k] ?? ''; return true; } }
    if (!Object.keys(x).length) delete I[d.j];
    n.tab[m.id + ':ed'] = true; m.stats = statsMatch(m); sauveMatch(m); return true;
  }
  if (d.n3score !== undefined) { const m = n.matchs.find(x => x.id === d.id); if (!m) return true; m.score = { ...(m.score || {}), [d.n3score]: t.value === '' ? null : +t.value }; const { stats, ...sauve } = m; H.ecrire('nm3_matchs/' + m.id, sauve); return true; }
  if (d.n3j !== undefined) { const j = jN(d.id); if (!j) return true; if (d.n3j === 'num') j.num = t.value === '' ? null : +t.value; else if (d.n3j === 'alias') j.alias = t.value.split(',').map(x => x.trim()).filter(Boolean); else j[d.n3j] = t.value.trim(); H.ecrire('nm3_joueurs/' + j.id, j); return true; }
  return false;
}
