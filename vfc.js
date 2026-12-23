// ================= VFC (variabilité de la fréquence cardiaque) des joueurs NM3 =================
// Données de santé, dans des collections à part :
//  - vfc/<joueur>~<saison>        : { j, saison, mesures: { 'AAAA-MM-JJ': { r, fc, bc, ec, mo } }, etal: [{ du }], fixes: [{ du, ref, s }] }
//    r = RMSSD (ms), fc = FC de repos (bpm), bc = battements corrigés (%), ec = mesure écartée, mo = motif
//    lisible par le propriétaire et par les personnes qui ont le droit « vfcLire »
//  - vfc/_reglages~<saison>       : { j: '', saison, joueurs: [ids], groupes: [{ id, nom, j: [ids] }], seuils: [{ du, s }] }
//  - vfc_prive/<joueur>~<saison>  : { j, saison, mesures: { 'AAAA-MM-JJ': { sd, pn, lf, hf } } } : propriétaire seulement (règles Firestore)
// Ces données ne sont pas dans la sauvegarde générale : elles ont leur propre fichier (VFC › Réglages).

// ---------- calculs (sans DOM, utilisables aussi hors de l'appli) ----------
export const SEUILS = [10, -10, -15, -20]; // hausse, vigilance, alerte significative, alerte majeure (% d'écart)
const JOUR = 864e5;
export const versN = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / JOUR);
export const versIso = n => new Date(n * JOUR).toISOString().slice(0, 10);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const saisonDe = iso => { const a = +iso.slice(0, 4), d = +iso.slice(5, 7) >= 7 ? a : a - 1; return `${d}-${d + 1}`; }; // du 1er juillet au 30 juin
const fini = x => typeof x === 'number' && isFinite(x);
const moy = L => L.length ? L.reduce((a, x) => a + x, 0) / L.length : null;
// niveau d'un écart : 3 = alerte majeure, 2 = significative, 1 = vigilance, 0 = normal, -1 = hausse
export const niveau = (x, s = SEUILS) => x == null ? null : x <= s[3] ? 3 : x <= s[2] ? 2 : x <= s[1] ? 1 : x >= s[0] ? -1 : 0;
// statut du joueur : la plus forte des deux baisses ; une baisse l'emporte sur une hausse
export const statut = (a, b) => { const L = [a, b].filter(x => x != null); if (!L.length) return null; const mx = Math.max(...L); return mx > 0 ? mx : Math.min(...L); };
// écart écrit sans décimale, sauf si l'arrondi ferait changer de couleur (−9,6 % n'est pas −10 %)
export function ecartTxt(x, s = SEUILS) {
  if (x == null) return '–'; let r = Math.round(x), t;
  if (niveau(r, s) === niveau(x, s)) t = String(Math.abs(r)); else { r = Math.trunc(x * 10) / 10; t = Math.abs(r).toFixed(1).replace('.', ','); }
  return (r > 0 ? '+' : r < 0 ? '−' : '') + t + ' %';
}
export const seuilsOk = s => Array.isArray(s) && s.length === 4 && s.every(fini) && s[0] > 0 && s[1] < 0 && s[2] < s[1] && s[3] < s[2] && s[3] > -100;
// seuils communs en vigueur un jour donné (chaque changement est daté : les anciennes alertes gardent leurs seuils)
export const seuilsAu = (L, iso) => { let s = SEUILS; for (const x of [...(L || [])].filter(x => x && seuilsOk(x.s)).sort((a, b) => (a.du || '').localeCompare(b.du || ''))) if ((x.du || '') <= iso) s = x.s; return s; };
export const MIN7 = 4, MIN_ETAL = 8, MIN28 = 16; // nombre minimum de mesures : sur 7 jours, pour l'étalonnage (14 jours), pour la référence mobile (28 jours)

// série jour par jour, de la première mesure de la saison à la dernière (ou à « fin »)
// v = RMSSD retenu ; m7 = moyenne 7 jours (4 mesures minimum) ; jour = écart (%) avec les 7 jours précédents ;
// ref = référence ; fond = écart (%) de la moyenne 7 jours avec la référence ; s = seuils du jour ; mode = 'etal' | 'mobile' | 'fixe'
export function serie(doc, seuils = [], fin = null) {
  const M = doc?.mesures || {}, dates = Object.keys(M).filter(d => ISO.test(d) && M[d]).sort();
  const bons = dates.filter(d => !M[d].ec && fini(M[d].r) && M[d].r > 0); if (!bons.length) return [];
  const d0 = versN(bons[0]), d1 = Math.max(versN(bons[bons.length - 1]), fin ? versN(fin) : 0);
  const V = new Map(bons.map(d => [versN(d), M[d].r]));
  const fen = (a, b) => { const L = []; for (let n = a; n <= b; n++) if (V.has(n)) L.push(V.get(n)); return L; };
  // étalonnages et bandes fixes, dans l'ordre ; le premier étalonnage commence à la première mesure de la saison
  const ev = [...(doc.etal || []).filter(x => x && ISO.test(x.du || '')).map(x => ({ n: versN(x.du), etal: true })), ...(doc.fixes || []).filter(x => x && ISO.test(x.du || '') && fini(x.ref) && x.ref > 0).map(x => ({ n: versN(x.du), ref: x.ref, s: seuilsOk(x.s) ? x.s : null }))].sort((a, b) => a.n - b.n || (a.etal ? -1 : 1));
  let ph = { n: d0, etal: true }, i = 0, ref = null, base = null, sF = null, out = [];
  for (let n = d0; n <= d1; n++) {
    while (i < ev.length && ev[i].n <= n) { const e = ev[i++]; if (e.etal && e.n <= d0) continue; ph = e; base = null; }
    const iso = versIso(n), sC = seuilsAu(seuils, iso), k = n - ph.n; let mode;
    if (!ph.etal) { ref = ph.ref; sF = ph.s; mode = 'fixe'; }
    else {
      if (base == null && k >= 14) { const L = fen(ph.n, k === 14 ? n - 1 : n); if (L.length >= MIN_ETAL) { base = moy(L); ref = base; sF = null; } }
      if (base != null && k >= 34) { const L = fen(n - 34, n - 7); if (L.length >= MIN28) ref = moy(L); } // les 4 semaines qui précèdent la semaine en cours
      mode = base == null ? 'etal' : 'mobile'; // pendant un nouvel étalonnage, l'ancienne référence reste en place
    }
    const s = sF || sC, w = fen(n - 6, n), p = fen(n - 7, n - 1), v = V.get(n) ?? null;
    const m7 = w.length >= MIN7 ? moy(w) : null, jour = v != null && p.length >= MIN7 ? 100 * (v / moy(p) - 1) : null, fond = m7 != null && ref ? 100 * (m7 / ref - 1) : null;
    out.push({ n, d: iso, v, m7, ref, jour, fond, s, mode, k, nj: niveau(jour, s), nf: niveau(fond, s), nb7: w.length });
  }
  return out;
}
// état du joueur à sa dernière mesure retenue
export function etat(doc, seuils) { const S = serie(doc, seuils); if (!S.length) return null; const x = S[S.length - 1]; return { ...x, S, st: statut(x.nj, x.nf) }; }
// groupe : moyenne des écarts individuels (jamais la moyenne des valeurs brutes : un absent ne crée pas de fausse variation)
export function serieGroupe(series) {
  const J = new Map(); for (const S of series) for (const x of S) { const g = J.get(x.n) || { n: x.n, d: x.d, j: [], f: [] }; if (x.jour != null) g.j.push(x.jour); if (x.fond != null) g.f.push(x.fond); J.set(x.n, g); }
  return [...J.values()].sort((a, b) => a.n - b.n).map(g => ({ n: g.n, d: g.d, jour: moy(g.j), fond: moy(g.f), nbJ: g.j.length, nbF: g.f.length }));
}

// ---------- affichage ----------
let H = null;
export function init(h) { H = h; ecouter(); }
const Z = () => H.st.vfc;
const esc = s => H.esc(s), ed = () => H.canEdit();
const TEL = () => matchMedia('(max-width: 700px)').matches;
const auj = () => new Date().toLocaleDateString('fr-CA');
const cle = (j, s = H.saison()) => `${j}~${s}`;
const regl = () => Z().docs['_reglages~' + H.saison()] || {};
const doc = j => Z().docs[cle(j)] || {};
const prive = j => Z().prive[cle(j)] || {};
const eff = () => H.st.n3.joueurs;
const jN = id => eff().find(j => j.id === id);
const nom = id => { const j = jN(id); return j ? String(j.prenom || j.nom || '?').split(' ')[0] : '?'; };
const nomEntier = id => { const j = jN(id); return j ? [j.prenom, j.nom].filter(Boolean).join(' ') : '?'; };
const suivis = () => (regl().joueurs || []).filter(jN);
const groupes = () => (regl().groupes || []).filter(g => g && g.id);
const n1 = x => x == null ? '–' : (Math.round(x * 10) / 10).toLocaleString('fr-FR');
const n0 = x => x == null ? '–' : Math.round(x).toLocaleString('fr-FR');
const dCourt = iso => new Date(iso + 'T12:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
const dLong = iso => { const e = versN(auj()) - versN(iso); return e === 0 ? 'Ce matin' : e === 1 ? 'Hier' : new Date(iso + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' }); };
const COUL = { '3': 'n3', '2': 'n2', '1': 'n1', '0': 'n0', '-1': 'nv' };
const LIB = { '3': 'Alerte majeure', '2': 'Alerte significative', '1': 'Vigilance modérée', '0': 'Normal', '-1': 'Hausse à vérifier' };
const FAIRE = {
  '3': 'Priorité staff : échange individuel avec le joueur, bilan médical ou kiné, allègement majeur ou repos préventif.',
  '2': 'Moduler le volume d’impacts (sauts, sprints) et insister sur la récupération.',
  '1': 'Discussion informelle : ressenti physique et psychologique, sommeil, hydratation, nutrition.',
  '0': 'Séance normale. Aucune restriction, intensité et volume conformes au plan.',
  '-1': 'Disponibilité élevée : plein feu vert si le joueur se sent bien. Si grande léthargie, vérifier l’hyperactivité parasympathique.' };
const pill = st => st == null ? '<span class="vf-p n0">Étalonnage</span>' : `<span class="vf-p ${COUL[st]}">${LIB[st]}</span>`;
const pt = st => `<i class="vf-pt ${st == null ? 'n0' : COUL[st]}"></i>`;
const CAD = '<svg class="vf-cad" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"/></svg>';
const SEUL = `<span class="vf-seul">${CAD}Vous seul</span>`;
const leg = html => `<div class="leg-w t-leg"><button class="leg-b" type="button" aria-label="Légende">?</button><div hidden>${html}</div></div>`;
const carre = (c, t) => `<li class="vf-lc"><i class="${c}"></i>${t}</li>`;
const pc = x => (x > 0 ? '+' : '−') + n1(Math.abs(x)) + ' %';
const bandesLeg = s => `<ul class="leg-l vf-ll">${carre('nv', `${pc(s[0])} ou plus`)}${carre('blanc', `entre ${pc(s[1])} et ${pc(s[0])}`)}${carre('n1', `${pc(s[1])} à ${pc(s[2])}`)}${carre('n2', `${pc(s[2])} à ${pc(s[3])}`)}${carre('n3', `${pc(s[3])} ou moins`)}</ul>`;
const legCourbe = s => leg(`<b>Bandes : écart avec la référence du joueur</b>${bandesLeg(s)}<ul class="leg-l"><li><b>Trait épais</b> : moyenne 7 jours (4 mesures minimum).</li><li><b>Tirets gris</b> : référence.</li><li><b>Points</b> : mesure du matin, colorée d’après ses 7 jours précédents. Un point jaune peut donc tomber dans une autre bande.</li><li><b>Pointillés rouges</b> : matchs, avec les minutes jouées dessous.</li><li>Pas de bandes pendant l’étalonnage.</li><li>Touchez la courbe pour lire une mesure.</li></ul>`);

// matchs joués de la saison, avec les minutes d'un joueur (null = inconnues)
function matchs(j) {
  const s = H.saison(), de = x => (x.saison || '2026-2027') === s, a = auj(), D = new Map();
  for (const c of H.st.n3.cal.filter(de)) if (ISO.test(c.date || '') && c.date <= a) D.set(c.date, { d: c.date, adv: c.adversaire, sec: null });
  for (const m of H.st.n3.matchs.filter(de)) if (ISO.test(m.date || '') && m.date <= a) { const x = j ? m.indiv?.[j]?.sec : null; D.set(m.date, { d: m.date, adv: m.adversaire || D.get(m.date)?.adv, sec: fini(x) ? x : null }); }
  return [...D.values()].sort((x, y) => x.d.localeCompare(y.d));
}
const PER = { '28': '4 sem.', '56': '8 sem.', 'tout': 'Saison' };
const fenetre = S => { const p = Z().per || '56'; return p === 'tout' ? S : S.slice(-+p); };
const rond = (x, y, r) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
function ligne(P, X, Y) { let d = '', on = false; for (const [n, y] of P) { if (y == null) { on = false; continue; } d += (on ? 'L' : 'M') + X(n).toFixed(1) + ' ' + Y(y).toFixed(1); on = true; } return d; }
// dates sous une courbe : un repère toutes les 1, 2 ou 4 semaines selon la largeur
function dates(n0_, n1_, X, y, pas) { let h = ''; for (let n = n1_; n >= n0_; n -= pas) { const x = X(n); h = `<text x="${x.toFixed(1)}" y="${y}" text-anchor="${n === n1_ ? 'end' : 'middle'}">${dCourt(versIso(n))}</text>` + h; } return h; }

// grande courbe du RMSSD : bandes, référence, moyenne 7 jours, mesures, matchs et minutes
function courbe(j, S0) {
  const S = fenetre(S0), tel = TEL(), w = tel ? 342 : 792, l = tel ? 28 : 34, r = 10, t = 8, h1 = tel ? 214 : 270, hd = 18, hb = 58, h = t + h1 + hd + hb;
  const a = S[0].n, b = Math.max(S[S.length - 1].n, a + 13), X = n => l + (w - l - r) * (n - a) / (b - a);
  const vals = S.flatMap(x => [x.v, x.m7]).filter(fini), avec = S.filter(x => x.ref);
  const lo = Math.min(...vals, ...avec.map(x => x.ref * (1 + (x.s[3] - 4) / 100))) - .5, hi = Math.max(...vals, ...avec.map(x => x.ref * (1 + (x.s[0] + 4) / 100))) + .5;
  const Y = y => t + h1 * (hi - y) / (hi - lo), cl = y => Math.min(t + h1, Math.max(t, y)), dx = (X(a + 1) - X(a)) / 2;
  // bandes : un morceau par suite de jours qui ont une référence ; marche nette quand la référence ou les seuils changent d'un coup (nouvel étalonnage, bandes fixes)
  const suites = []; let cur = null;
  for (const x of S) { if (!x.ref) { cur = null; continue; } const p = cur && cur[cur.length - 1]; if (!cur || p.mode !== x.mode || p.s.join() !== x.s.join() || (x.mode === 'fixe' && p.ref !== x.ref)) { cur = []; suites.push(cur); } cur.push(x); }
  const bande = (L, g1, g2) => { let u = '', d = ''; const P = L.map(x => [X(x.n), x]); P.unshift([Math.max(l, P[0][0] - dx), P[0][1]]); P.push([Math.min(w - r, P[P.length - 1][0] + dx), P[P.length - 1][1]]);
    for (const [x, q] of P) { u += (u ? 'L' : 'M') + x.toFixed(1) + ' ' + (g1 == null ? t : cl(Y(q.ref * (1 + q.s[g1] / 100)))).toFixed(1); d = 'L' + x.toFixed(1) + ' ' + (g2 == null ? t + h1 : cl(Y(q.ref * (1 + q.s[g2] / 100)))).toFixed(1) + d; } return u + d + 'Z'; };
  const B = [['nv', null, 0], ['n1', 1, 2], ['n2', 2, 3], ['n3', 3, null]].map(([c, g1, g2]) => `<path class="b ${c}" d="${suites.map(L => bande(L, g1, g2)).join('')}"/>`).join('');
  const pas = hi - lo > 60 ? 20 : hi - lo > 32 ? 10 : 5; let gr = '', gy = ''; for (let y = Math.ceil(lo / pas) * pas; y <= hi; y += pas) { gr += `M${l} ${Y(y).toFixed(1)}H${w - r}`; gy += `<text x="0" y="${(Y(y) + 4).toFixed(1)}">${y}</text>`; }
  const R = b - a > 90 ? 2 : tel ? 3 : 4, P = { n0: '', n1: '', n2: '', n3: '', nv: '' }; for (const x of S) if (x.v != null) P[x.nj == null ? 'n0' : COUL[x.nj]] += rond(X(x.n), Y(x.v), R);
  const Ms = matchs(j).map(m => ({ ...m, n: versN(m.d) })).filter(m => m.n >= a && m.n <= b), yb = t + h1 + hd + hb - 16, lb = Math.min(tel ? 14 : 18, Math.max(4, dx * 5));
  const mt = Ms.map(m => `M${X(m.n).toFixed(1)} ${t}V${t + h1}`).join(''), bars = Ms.filter(m => m.sec > 0).map(m => { const H_ = Math.max(2, 38 * Math.min(1, m.sec / 2400)); return `M${(X(m.n) - lb / 2).toFixed(1)} ${yb}v${(-H_).toFixed(1)}h${lb.toFixed(1)}v${H_.toFixed(1)}z`; }).join('');
  const lm = Ms.length * (tel ? 26 : 30) <= w - l ? Ms.map(m => `<text x="${X(m.n).toFixed(1)}" y="${yb + 13}" text-anchor="middle">${m.sec == null ? '–' : Math.round(m.sec / 60) + '’'}</text>`).join('') : '';
  const ax = suites.length ? X(suites[0][0].n) : w - r, et = !avec.length || ax - l > 74 ? `<text class="et" x="${l + 4}" y="${t + 12}">Étalonnage</text>` : '';
  const x = S.find(q => q.n === Z().pick) , pk = x ? `<path class="vf-pk" d="M${X(x.n).toFixed(1)} ${t}V${t + h1}"/>` : '';
  return `<svg class="vf-g" viewBox="0 0 ${w} ${h}" data-vfg="${a}|${b}|${l}|${w - r}|${w}" role="img" aria-label="RMSSD de ${esc(nom(j))}, moyenne 7 jours et matchs">${B}<path class="gr" d="${gr}"/><path class="mt" d="${mt}"/><path class="rf" d="${suites.map(L => ligne(L.map(q => [q.n, q.ref]), X, Y)).join('')}"/><path class="p n0" d="${P.n0}"/><path class="m7" d="${ligne(S.map(q => [q.n, q.m7]), X, Y)}"/>${['n1', 'n2', 'n3', 'nv'].map(c => `<path class="p ${c}" d="${P[c]}"/>`).join('')}${pk}<path class="ba" d="${bars}"/>${gy}${et}${dates(a, b, X, t + h1 + 14, b - a > 130 ? 28 : b - a > 60 || (tel && b - a > 40) ? 14 : 7)}${lm}</svg>`;
}
function lecture(j, S0) { // mesure touchée sur la courbe
  const x = fenetre(S0).find(q => q.n === Z().pick); if (!x) return '';
  const m = matchs(j).find(q => q.d === x.d);
  return `<p class="vf-lu"><b>${esc(dLong(x.d))}</b> · ${x.v != null ? n1(x.v) + ' ms' : 'pas de mesure'}${x.jour != null ? ` · jour ${ecartTxt(x.jour, x.s)}` : ''}${x.m7 != null ? ` · moyenne 7 j ${n1(x.m7)}` : ''}${x.fond != null ? ` · fond ${ecartTxt(x.fond, x.s)}` : ''}${m ? ` · match${m.adv ? ' ' + esc(m.adv) : ''}${m.sec != null ? ' ' + Math.round(m.sec / 60) + ' min' : ''}` : ''}</p>`;
}
// autres indices : propriétaire seulement, sans couleur d'alerte
const IND = [['sd', 'SDNN', 'ms'], ['pn', 'pNN50', '%'], ['lf', 'LF', 'ms²'], ['hf', 'HF', 'ms²']];
function indices(j, S0) {
  if (!ed()) return ''; const S = fenetre(S0), M = prive(j).mesures || {}, pub = doc(j).mesures || {}, tel = TEL();
  if (!Object.values(M).some(x => x && IND.some(([k]) => fini(x[k])))) return '';
  const a = S[0].n, b = Math.max(S[S.length - 1].n, a + 13), w = tel ? 342 : 278, h = 86, l = 36, r = 6, t = 8, bs = 8, X = n => l + (w - l - r) * (n - a) / (b - a);
  const val = (k, n) => { const d = versIso(n), x = M[d]?.[k]; return fini(x) && !pub[d]?.ec ? x : null; }; // une mesure écartée l'est aussi pour les autres indices
  const Ms = matchs(null).map(m => versN(m.d)).filter(n => n >= a && n <= b);
  const bloc = IND.map(([k, lab, u]) => {
    const V = S.map(q => [q.n, val(k, q.n)]), ok = V.filter(x => x[1] != null); if (!ok.length) return '';
    const m7 = S.map(q => { const L = []; for (let n = q.n - 6; n <= q.n; n++) { const v = val(k, n); if (v != null) L.push(v); } return [q.n, L.length >= MIN7 ? moy(L) : null]; });
    const lo = Math.min(...ok.map(x => x[1])), hi = Math.max(...ok.map(x => x[1])), Y = y => hi === lo ? h / 2 : t + (h - t - bs) * (hi - y) / (hi - lo), der = ok[ok.length - 1];
    return `<div class="vf-ind"><div class="vf-it"><b>${lab}</b><span class="vf-v">${k === 'pn' ? n1(der[1]) : n0(der[1])}<small> ${u}</small></span></div><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${lab}, tendance"><path class="gr" d="M${l} ${t}H${w - r}M${l} ${h - bs}H${w - r}"/><path class="mt" d="${Ms.map(n => `M${X(n).toFixed(1)} ${t}V${h - bs}`).join('')}"/><path class="p n0" d="${ok.map(([n, y]) => rond(X(n), Y(y), 1.7)).join('')}"/><path class="mi" d="${ligne(m7, X, Y)}"/><text x="0" y="${t + 5}">${n0(hi)}</text>${hi === lo ? '' : `<text x="0" y="${h - bs + 3}">${n0(lo)}</text>`}</svg></div>`;
  }).join('');
  return `<section class="vf-c vf-ix"><div class="vf-ct"><h3>Autres indices</h3>${SEUL}${leg('<ul class="leg-l"><li>À titre indicatif, sans alerte.</li><li><b>SDNN</b> : variabilité totale.</li><li><b>pNN50</b> : part des battements qui s’écartent de plus de 50 ms du précédent.</li><li><b>LF</b> : variations lentes. Avec la respiration 5 s / 5 s, c’est lui qui traduit l’activité parasympathique.</li><li><b>HF</b> : variations rapides, peu parlantes avec ce protocole.</li><li>Trait : moyenne 7 jours.</li></ul>')}</div><div class="vf-ig">${bloc}</div></section>`;
}
function derniers(j, S) {
  const M = doc(j).mesures || {}, P = new Map(S.map(x => [x.d, x])), L = Object.keys(M).filter(d => ISO.test(d) && M[d]).sort().reverse(), vu = Z().tout === j ? L : L.slice(0, 5);
  return `<div class="vf-l"><div class="vf-lt"><span>Mesure</span><span>RMSSD</span><span>Écart</span><span>FC</span><span>Corrigés</span></div>${vu.map(d => { const m = M[d], x = P.get(d);
    return `<div class="vf-lr${m.ec ? ' ec' : ''}"><span>${esc(dLong(d))}</span><b>${m.ec ? 'écartée' : n1(m.r) + ' ms'}</b><span>${m.ec ? (m.mo ? `<small>${esc(m.mo)}</small>` : '') : `<em class="vf-e ${x?.nj ? COUL[x.nj] : ''}">${ecartTxt(x?.jour ?? null, x?.s)}</em>`}</span><span>${m.fc ?? '–'}</span><span>${m.bc != null ? n1(m.bc) + ' %' : '–'}</span></div>`; }).join('')}${L.length > 5 ? `<button class="vf-plus" data-act="vfcTout" data-k="${esc(j)}">${Z().tout === j ? 'Voir moins' : `Voir les ${L.length} mesures`}</button>` : ''}</div>`;
}
const segPer = () => `<span class="seg2 vf-per">${Object.entries(PER).map(([k, l]) => `<button class="${(Z().per || '56') === k ? 'on' : ''}" data-act="vfcPer" data-k="${k}">${l}</button>`).join('')}</span>`;
const tuiles = e => `<div class="vf-2"><div class="vf-c"><b>Jour</b><p>${pt(e.nj)}<span>${ecartTxt(e.jour, e.s)}</span></p><small>${e.jour == null ? '4 mesures sur les 7 jours précédents nécessaires' : 'vs ses 7 jours précédents'}</small></div><div class="vf-c"><b>Fond</b><p>${pt(e.nf)}<span>${ecartTxt(e.fond, e.s)}</span></p><small>${e.fond != null ? `moyenne 7 j vs référence ${n1(e.ref)} ms` : e.ref ? `il faut ${MIN7} mesures sur 7 jours (${e.nb7} pour l’instant)` : etalTxt(e)}</small></div></div>`;
const etalTxt = e => e.k < 14 ? `étalonnage : jour ${e.k + 1} sur 14` : `étalonnage : ${MIN_ETAL} mesures nécessaires`;
const etats = () => Object.fromEntries(suivis().map(j => [j, etat(doc(j), regl().seuils)]));
const retard = e => { const d = versN(auj()) - e.n; return d > 0 ? `<span class="vf-dt">${esc(dLong(e.d))}</span>` : ''; };

function vCourbes() {
  const L = suivis(), E = etats(); if (!L.includes(Z().j)) Z().j = L[0]; const j = Z().j, e = E[j], tel = TEL();
  const faire = e ? `<div class="vf-f"><b>Recommandation</b><p>${e.st == null ? 'Étalonnage en cours : pas encore de statut. Continuer les mesures chaque matin.' : FAIRE[e.st]}</p></div>` : '';
  const vide = `<div class="vf-c vf-vide"><p>Aucune mesure pour ${esc(nom(j))} cette saison.</p>${ed() ? `<button data-act="vfcSaisir" data-k="${esc(j)}">Saisir une mesure</button>` : ''}</div>`;
  const graphe = e ? `<section class="vf-c"><div class="vf-ct">${tel ? '<span class="vf-lab">RMSSD (ms)</span>' : `<h3>${esc(nom(j))}</h3>${pill(e.st)}${retard(e)}`}<span class="grow"></span>${segPer()}${tel ? '' : legCourbe(e.s)}</div>${courbe(j, e.S)}${lecture(j, e.S)}<p class="vf-cap">${tel ? '' : 'RMSSD en ms · '}Minutes jouées à chaque match${fenetre(e.S).length && matchs(j).some(m => m.sec == null && m.d >= fenetre(e.S)[0].d && m.d <= e.d) ? ' (– : inconnues)' : ''}</p></section>` : vide;
  if (tel) return `<div class="vf-js" style="--n:${Math.min(4, L.length)}">${L.map(k => `<button class="${k === j ? 'on' : ''}" data-act="vfcJ" data-k="${esc(k)}">${pt(E[k]?.st)}${esc(nom(k))}</button>`).join('')}</div>
    ${e ? `<div class="vf-h"><span class="vf-gros">${n1(e.v)}<small> ms</small></span><span class="vf-hs">${pill(e.st)}${retard(e)}</span><span class="grow"></span>${legCourbe(e.s)}</div>` : ''}${graphe}${e ? tuiles(e) + faire + derniers(j, e.S) + indices(j, e.S) : ''}`;
  return `<div class="vf-pc"><div class="vf-g1">${L.map(k => { const x = E[k]; return `<button class="vf-k ${k === j ? 'on' : ''}" data-act="vfcJ" data-k="${esc(k)}"><span class="vf-kn"><b>${esc(nom(k))}</b>${x ? pill(x.st) : '<span class="vf-p n0">Aucune mesure</span>'}</span>${x ? `<span class="vf-ke">jour <b>${ecartTxt(x.jour, x.s)}</b><br>fond <b>${ecartTxt(x.fond, x.s)}</b></span><span class="vf-kv">${n1(x.v)}</span>` : ''}</button>`; }).join('')}${faire}</div><div class="vf-g2">${graphe}${e ? tuiles(e) : ''}</div></div>${e ? derniers(j, e.S) + indices(j, e.S) : ''}`;
}

function vGroupes() {
  const L = suivis(), s = seuilsAu(regl().seuils, auj()), tel = TEL(), G = [{ id: '*', nom: 'Équipe', j: L }, ...groupes().map(g => ({ ...g, j: (g.j || []).filter(x => L.includes(x)) }))].filter(g => g.j.length);
  const der = L.map(j => { const S = serie(doc(j), regl().seuils); return S.length ? S[S.length - 1].d : ''; }).sort().pop();
  if (!der) return '<div class="vf-c vf-vide"><p>Aucune mesure cette saison.</p></div>';
  const w = tel ? 342 : 560, h = 150, l = 30, r = 8, t = 4, bs = 20, lo = Math.min(-30, s[3] - 8), hi = Math.max(20, s[0] + 8), Y = y => t + (h - t - bs) * (hi - Math.max(lo, Math.min(hi, y))) / (hi - lo);
  const cartes = G.map(g => {
    const S = fenetre(serieGroupe(g.j.map(j => serie(doc(j), regl().seuils, der)))), x = S[S.length - 1]; if (!x) return '';
    const a = S[0].n, b = Math.max(x.n, a + 13), X = n => l + (w - l - r) * (n - a) / (b - a), R = (p, q) => `M${l} ${Y(p).toFixed(1)}H${w - r}V${Y(q).toFixed(1)}H${l}Z`;
    const Ms = matchs(null).map(m => versN(m.d)).filter(n => n >= a && n <= b);
    return `<section class="vf-c"><div class="vf-gt"><div class="grow"><h3>${esc(g.nom)}</h3><small>${g.j.map(k => esc(nom(k))).join(', ')}</small></div><div><small>Jour</small><b>${ecartTxt(x.jour, s)}</b><small>${x.nbJ} sur ${g.j.length}</small></div><div><small>Fond</small><b>${ecartTxt(x.fond, s)}</b><small>${x.nbF} sur ${g.j.length}</small></div></div>
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Écart moyen du groupe ${esc(g.nom)}"><path class="b nv" d="${R(hi, s[0])}"/><path class="b n1" d="${R(s[1], s[2])}"/><path class="b n2" d="${R(s[2], s[3])}"/><path class="b n3" d="${R(s[3], lo)}"/><path class="mt" d="${Ms.map(n => `M${X(n).toFixed(1)} ${t}V${h - bs}`).join('')}"/><path class="rf" d="M${l} ${Y(0).toFixed(1)}H${w - r}"/><path class="p n0" d="${S.filter(q => q.jour != null).map(q => rond(X(q.n), Y(q.jour), 2)).join('')}"/><path class="m7" d="${ligne(S.map(q => [q.n, q.fond]), X, Y)}"/>${[s[0], 0, s[1], s[3]].map(v => `<text x="0" y="${(Y(v) + 4).toFixed(1)}">${v > 0 ? '+' : v < 0 ? '−' : ''}${n0(Math.abs(v))}</text>`).join('')}${dates(a, b, X, h - 5, b - a > 130 ? 28 : b - a > 60 || (tel && b - a > 40) ? 14 : 7)}</svg></section>`;
  }).join('');
  return `<div class="vf-h"><h2 class="grow">Groupes</h2>${segPer()}${leg(`<b>Bandes : écart moyen avec les références</b>${bandesLeg(s)}<ul class="leg-l"><li><b>Trait épais</b> : tendance de fond (moyenne des écarts de chaque joueur).</li><li><b>Points</b> : écart moyen du jour.</li><li><b>Pointillés rouges</b> : matchs.</li></ul>`)}</div><div class="vf-gg">${cartes}</div><p class="vf-note">Tendance indicative, à prendre avec des pincettes : seules les valeurs par joueur sont fiables.</p>`;
}

// ---------- saisie (propriétaire) ----------
const MOTIFS = ['Endormissement', 'Envie d’aller aux toilettes', 'Trop de battements corrigés', 'Capteur mal placé', 'Autre'];
const CH = { r: ['RMSSD', 'ms', 1, 400], fc: ['FC de repos', 'bpm', 25, 150], bc: ['Battements corrigés', '%', 0, 100], sd: ['SDNN', 'ms', 1, 500], pn: ['pNN50', '%', 0, 100], lf: ['LF', 'ms²', 0, 100000], hf: ['HF', 'ms²', 0, 100000] };
const PUB = ['r', 'fc', 'bc'], PRI = ['sd', 'pn', 'lf', 'hf'];
const dateS = () => { const d = Z().date; return d && d <= auj() ? d : auj(); };
function brouillon(j, d) { // ce qui est affiché dans les cases : la frappe en cours, sinon la mesure enregistrée
  const k = j + '|' + d; if (Z().br?.k === k) return Z().br;
  const m = doc(j).mesures?.[d] || {}, p = prive(j).mesures?.[d] || {}, v = {}; for (const c of PUB) v[c] = m[c] ?? ''; for (const c of PRI) v[c] = p[c] ?? '';
  for (const c in v) v[c] = String(v[c]).replace('.', ','); return Z().br = { k, v, ec: !!m.ec, mo: m.mo || '' };
}
function vSaisie() {
  const L = suivis(), d = dateS(), M = j => doc(j).mesures?.[d]; let ouv = Z().ouv; if (ouv === undefined || (ouv && !L.includes(ouv))) ouv = Z().ouv = L.find(j => !M(j)) || null;
  const champ = (b, c, gros) => `<label class="vf-i${gros ? ' g' : ''}">${CH[c][0]}<span><input data-vfi="${c}" inputmode="decimal" autocomplete="off" value="${esc(b.v[c])}" ${gros && b.ec ? 'placeholder="facultatif"' : ''}>${CH[c][1]}</span></label>`;
  const cartes = L.map(j => { const m = M(j);
    if (j !== ouv) return `<button class="vf-s" data-act="vfcOuv" data-k="${esc(j)}"><b>${esc(nom(j))}</b><span class="vf-p ${m ? 'n0' : 'n1'}">${m ? (m.ec ? 'Mesure écartée' : n1(m.r) + ' ms') : 'À saisir'}</span></button>`;
    const b = brouillon(j, d), suiv = L.find(k => k !== j && !M(k));
    return `<section class="vf-c vf-so"><div class="vf-ct"><h3>${esc(nom(j))}</h3><span class="grow"></span>${m ? `<button class="mini ghost" data-act="vfcDel" data-k="${esc(j)}">Effacer</button>` : ''}</div>
    ${champ(b, 'r', true)}<div class="vf-2">${champ(b, 'fc')}${champ(b, 'bc')}</div>
    <div class="vf-sep"><div class="vf-ct"><h4>Autres indices, facultatifs</h4><span class="grow"></span>${SEUL}</div><div class="vf-2">${PRI.map(c => champ(b, c)).join('')}</div></div>
    <div class="vf-sep"><label class="vf-ch"><input type="checkbox" data-vfec ${b.ec ? 'checked' : ''}>Mesure écartée</label>${b.ec ? `<label class="vf-i">Motif<select data-vfmo><option value="">Non précisé</option>${[...MOTIFS, ...(b.mo && !MOTIFS.includes(b.mo) ? [b.mo] : [])].map(x => `<option ${x === b.mo ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><p class="vf-note">Gardée dans la liste, mais comptée dans aucun calcul.</p>` : ''}</div>
    <button data-act="vfcOk" data-k="${esc(j)}">Enregistrer${suiv ? ` et passer à ${esc(nom(suiv))}` : ''}</button></section>`; }).join('');
  return `<div class="vf-sa"><div class="vf-da"><button data-act="vfcDate" data-k="-1" aria-label="Jour précédent">‹</button><label><b>${esc(dLong(d))}</b><input type="date" data-vfd value="${d}" max="${auj()}" aria-label="Choisir la date"></label><button data-act="vfcDate" data-k="1" aria-label="Jour suivant" ${d >= auj() ? 'disabled' : ''}>›</button></div>${cartes}</div>`;
}
const lireNb = s => { const t = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.'); return t === '' ? null : /^\d+(\.\d+)?$/.test(t) ? +t : NaN; };
function pret() { if (Z().pret && Z().pretP) return true; H.toast('Mesures pas encore reçues : attendez la connexion à Internet'); return false; } // jamais d'écriture avant d'avoir lu ce qui existe déjà
function enregistrer(j) {
  if (!pret()) return; const d = dateS(), b = brouillon(j, d), v = {};
  for (const c in CH) { const x = lireNb(b.v[c]), [lab, u, a, z] = CH[c]; if (x == null) { v[c] = null; continue; } if (isNaN(x) || x < a || x > z) { H.toast(`${lab} : nombre attendu entre ${a} et ${z.toLocaleString('fr-FR')} ${u}`); return; } v[c] = x; }
  if (v.r == null && !b.ec) { H.toast('RMSSD obligatoire (ou cochez « Mesure écartée »)'); return; }
  if (saisonDe(d) !== H.saison()) { H.toast(`Cette date est dans la saison ${saisonDe(d)} : changez de saison en haut de l’écran`); return; }
  if (!b.ec) { // faute de frappe probable : très loin des 7 jours précédents
    const n = versN(d), L = []; for (let i = n - 7; i < n; i++) { const m = doc(j).mesures?.[versIso(i)]; if (m && !m.ec && fini(m.r)) L.push(m.r); }
    if (L.length >= 3 && Math.abs(v.r / moy(L) - 1) > .6 && !confirm(`${n1(v.r)} ms, alors que la moyenne des derniers jours est de ${n1(moy(L))} ms.\n\nC’est bien la bonne valeur ?`)) return;
  }
  const P = PRI.some(c => v[c] != null), exP = prive(j).mesures?.[d];
  H.fusionner('vfc/' + cle(j), { j, saison: H.saison(), mesures: { [d]: { r: v.r, fc: v.fc, bc: v.bc, ec: b.ec, mo: b.ec ? b.mo : '' } } });
  if (P || exP) H.fusionner('vfc_prive/' + cle(j), { j, saison: H.saison(), mesures: { [d]: { sd: v.sd, pn: v.pn, lf: v.lf, hf: v.hf } } });
  Z().br = null; Z().ouv = suivis().find(k => !doc(k).mesures?.[d]) || null; Z().j = j; H.render(); H.toast(`${nom(j)} : mesure enregistrée`);
  if (Z().ouv) scrollTo(0, 0);
}
function supprimer(j) {
  const d = dateS(); if (!pret() || !confirm(`Effacer la mesure de ${nom(j)} du ${dCourt(d)} ?`)) return;
  H.fusionner('vfc/' + cle(j), { mesures: { [d]: null } }); if (prive(j).mesures?.[d]) H.fusionner('vfc_prive/' + cle(j), { mesures: { [d]: null } });
  Z().br = null; H.render(); H.toast('Mesure effacée');
}

// ---------- réglages (propriétaire) ----------
function saveRegl(x) { if (!pret()) return false; H.fusionner('vfc/_reglages~' + H.saison(), { j: '', saison: H.saison(), joueurs: regl().joueurs || [], groupes: regl().groupes || [], seuils: regl().seuils || [], ...x }); return true; }
const inS = (s, p) => `<div class="vf-4">${[['Hausse', 0], ['Vigilance', 1], ['Significative', 2], ['Majeure', 3]].map(([l, i]) => `<label class="vf-i">${l}<span><input id="${p}${i}" inputmode="decimal" value="${String(s[i]).replace('.', ',')}">%</span></label>`).join('')}</div>`;
const lireS = p => { const s = [0, 1, 2, 3].map(i => { const t = String(document.getElementById(p + i)?.value || '').trim().replace(/[−–]/g, '-').replace(',', '.'); return t === '' ? NaN : +t; }); return seuilsOk(s) ? s : null; };
const ERR_S = 'Seuils à revoir : une hausse positive, puis trois baisses négatives de plus en plus fortes (ex. 10, −10, −15, −20)';
const txtS = s => s.map(x => (x > 0 ? '+' : '−') + n1(Math.abs(x))).join(' / ') + ' %';
function vReglages() {
  const R = regl(), J = R.joueurs || [], G = groupes(), E = etats(), fiche = Z().fiche;
  const tous = [...eff()].sort((a, b) => (a.num ?? 999) - (b.num ?? 999));
  let h = `<section class="vf-c"><h3>Joueurs suivis</h3><div class="vf-ck">${tous.map(j => `<label class="vf-ch"><input type="checkbox" data-vfj="${esc(j.id)}" ${J.includes(j.id) ? 'checked' : ''}>${esc(nomEntier(j.id))}</label>`).join('') || '<p class="mut">Aucun joueur dans l’effectif NM3.</p>'}</div><p class="vf-note">Décocher un joueur le retire de l’affichage. Ses mesures sont gardées.</p></section>`;
  if (J.length) h += `<section class="vf-c"><h3>Groupes</h3>${G.map(g => `<div class="vf-gr"><input data-vfgn="${esc(g.id)}" value="${esc(g.nom)}" aria-label="Nom du groupe"><div class="vf-ck">${suivis().map(j => `<label class="vf-ch"><input type="checkbox" data-vfgj="${esc(g.id)}|${esc(j)}" ${(g.j || []).includes(j) ? 'checked' : ''}>${esc(nom(j))}</label>`).join('')}</div><button class="mini ghost" data-act="vfcGDel" data-k="${esc(g.id)}">Supprimer</button></div>`).join('')}<button class="mini" data-act="vfcGAdd">Ajouter un groupe</button></section>`;
  if (J.length) h += `<section class="vf-c"><div class="vf-ct"><h3>Référence et bandes</h3><span class="grow"></span>${leg('<ul class="leg-l"><li><b>Bandes mobiles (provisoires)</b> : référence = moyenne des 14 premiers jours, puis, à partir du 35e jour, moyenne des 4 semaines qui précèdent la semaine en cours.</li><li><b>Bandes fixes</b> : vous validez une référence, et des seuils propres au joueur si besoin. Les bandes ne bougent plus.</li><li><b>Nouvel étalonnage</b> : 14 jours de mesures. Les anciennes bandes restent pendant ce temps, puis la nouvelle référence prend la suite. À faire au moins une fois par saison.</li><li>Chaque changement est daté : les anciennes mesures gardent leurs anciennes bandes.</li></ul>')}</div>${suivis().map(j => { const e = E[j], D = doc(j);
    const etatR = !e ? 'aucune mesure' : e.mode === 'fixe' ? `fixe à ${n1(e.ref)} ms` : e.mode === 'mobile' ? `mobile, ${n1(e.ref)} ms aujourd’hui` : etalTxt(e) + (e.ref ? ` (en attendant : ${n1(e.ref)} ms)` : '');
    const H_ = [...(D.etal || []).map((x, i) => ({ du: x.du, t: 'Nouvel étalonnage', k: 'etal|' + i })), ...(D.fixes || []).map((x, i) => ({ du: x.du, t: `Bandes fixes : ${n1(x.ref)} ms${x.s ? ', seuils ' + txtS(x.s) : ''}`, k: 'fixes|' + i }))].sort((a, b) => a.du.localeCompare(b.du));
    return `<div class="vf-rj"><button class="vf-s" data-act="vfcFiche" data-k="${esc(j)}" aria-expanded="${fiche === j}"><b>${esc(nom(j))}</b><small>${etatR}</small></button>${fiche === j ? `<div class="vf-rf">${H_.map(x => `<div class="vf-hi"><span>${dCourt(x.du)} · ${esc(x.t)}</span><button class="mini ghost" data-act="vfcEvDel" data-j="${esc(j)}" data-k="${x.k}">Retirer</button></div>`).join('')}
      ${e ? `<h4>Fixer les bandes</h4><div class="vf-2"><label class="vf-i">Référence<span><input id="vfRef" inputmode="decimal" value="${e.ref ? n1(e.ref).replace(/\s/g, '') : ''}">ms</span></label><label class="vf-i">À partir du<span><input id="vfDu" type="date" value="${auj()}" max="${auj()}"></span></label></div>${inS(e.s, 'vfS')}<button data-act="vfcFixer" data-k="${esc(j)}">Fixer les bandes de ${esc(nom(j))}</button>
      <h4>Nouvel étalonnage</h4><div class="vf-2"><label class="vf-i">Commence le<span><input id="vfEt" type="date" value="${auj()}"></span></label></div><button class="ghost" data-act="vfcEtal" data-k="${esc(j)}">Lancer un étalonnage</button>` : '<p class="vf-note">Le premier étalonnage commence tout seul à la première mesure de la saison.</p>'}</div>` : ''}</div>`; }).join('')}</section>`;
  if (J.length) { const S = [...(R.seuils || [])].sort((a, b) => a.du.localeCompare(b.du)), s = seuilsAu(R.seuils, auj());
    h += `<section class="vf-c"><h3>Seuils communs</h3><p class="vf-note">Ils servent aux joueurs qui n’ont pas leurs propres seuils, et aux groupes. En cours : ${txtS(s)}.</p>${S.map((x, i) => `<div class="vf-hi"><span>depuis le ${dCourt(x.du)} · ${txtS(x.s)}</span><button class="mini ghost" data-act="vfcSDel" data-k="${esc(x.du)}">Retirer</button></div>`).join('')}${inS(s, 'vfC')}<div class="vf-2"><label class="vf-i">À partir du<span><input id="vfCd" type="date" value="${auj()}"></span></label></div><button class="ghost" data-act="vfcSeuils">Changer les seuils communs</button></section>`; }
  h += `<section class="vf-c"><h3>Information et accord des joueurs</h3><p class="vf-note">Le texte à faire lire et signer à chaque joueur avant ses premières mesures : à quoi sert le suivi, qui voit quoi, ses droits, son accord.</p><button data-act="vfcTab" data-k="accord">Ouvrir le texte</button></section>`;
  h += `<section class="vf-c"><h3>Sauvegarde de la VFC</h3><p class="vf-note">Ce sont des données de santé : elles ne sont pas dans la sauvegarde générale de l’appli. Gardez ce fichier pour vous, ne l’envoyez à personne.</p><div class="vf-bt"><button data-act="vfcSauve">Télécharger</button><label class="btn-up ghost-up">Restaurer<input type="file" accept=".json,application/json" data-vfrest hidden></label></div></section>`;
  return h;
}
function sauver() {
  const data = { type: 'vfc', version: 1, exporte: new Date().toISOString(), vfc: Z().docs, vfc_prive: Z().prive };
  const u = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `sauvegarde-vfc-${auj()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
function restaurer(f) {
  if (!pret()) return;
  f.text().then(t => { const d = JSON.parse(t); if (d.type !== 'vfc') { H.toast('Ce fichier n’est pas une sauvegarde de la VFC'); return; }
    const L = ['vfc', 'vfc_prive'].flatMap(c => Object.entries(d[c] || {}).filter(([k, v]) => /^[\w-]+~\d{4}-\d{4}$/.test(k) && v && typeof v === 'object').map(([k, v]) => [c + '/' + k, v]));
    if (!L.length || !confirm(`Restaurer cette sauvegarde (${L.length} élément(s)) ? Chaque joueur reprend les mesures du fichier ; celles saisies depuis sont remplacées.`)) return;
    for (const [k, v] of L) H.ecrire(k, v); H.toast('Sauvegarde de la VFC restaurée'); H.render(); }).catch(() => H.toast('Fichier illisible'));
}

// ---------- information et accord des joueurs (propriétaire) ----------
let AC = null; const chargerAccord = () => AC ? Promise.resolve(AC) : import('./accord.js').then(m => AC = m);
function vAccord() {
  if (!AC) { chargerAccord().then(() => H.render(), () => H.toast('Texte indisponible : rechargez la page')); return '<p class="mut">Chargement…</p>'; }
  const a = regl().accord || {}, n = AC.manque(a);
  return `<div class="vf-h"><button class="mini ghost" data-act="vfcTab" data-k="reglages">‹ Réglages</button><h2 class="grow">Accord des joueurs</h2></div>
  <section class="vf-c"><div class="vf-ct"><h3>Cases à compléter</h3><span class="grow"></span><span id="vfAcN">${pastAccord(n)}</span></div>${AC.CHAMPS.map(([k, l, ex]) => `<label class="vf-i">${l}<span><input data-vfac="${k}" maxlength="200" autocomplete="off" value="${esc(a[k] || '')}" placeholder="${esc(ex || 'facultatif')}"></span></label>`).join('')}<p class="vf-note">Gardées pour la saison ${esc(H.saison())}. Elles ne sont pas dans le code public de l’appli.</p></section>
  <section class="vf-c"><p class="vf-note"><b>Brouillon à faire relire par le club avant toute signature.</b> Si un joueur a un contrat avec le club, son accord pourrait ne pas être jugé libre : posez d’abord la question.</p><div class="vf-bt"><button data-act="vfcAcPdf">Télécharger le PDF</button><button class="ghost" data-act="vfcAcEnv">Partager</button></div></section>
  <section class="vf-c vf-ac">${AC.html(a, H.saison(), esc)}</section>`;
}
const pastAccord = n => `<span class="vf-p ${n ? 'n1' : 'nv'}">${n ? n + ' à remplir' : 'Tout est rempli'}</span>`;
// pendant la saisie : seuls le compteur et le texte changent (la case suivante garde le curseur)
function majAccord(a) { const t = document.querySelector('.vf-ac'), p = document.getElementById('vfAcN'); if (t) t.innerHTML = AC.html(a, H.saison(), esc); if (p) p.innerHTML = pastAccord(AC.manque(a)); }
async function pdfAccord(partager) {
  const a = regl().accord || {}, n = AC.manque(a);
  if (n && !confirm(`Il reste ${n} case${n > 1 ? 's' : ''} à compléter : ${n > 1 ? 'elles apparaîtront' : 'elle apparaîtra'} entre crochets dans le PDF.\n\nContinuer ?`)) return;
  H.toast('Préparation…');
  try {
    const nomF = `Suivi VFC - information et accord ${H.saison()}.pdf`, f = new File([await H.pdfDe(await AC.pages(a, H.saison()))], nomF, { type: 'application/pdf' });
    if (partager && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: 'Suivi VFC : information et accord' }); } catch (e) { if (e.name !== 'AbortError') H.toast('Partage refusé par l’appareil'); } return; }
    H.enregistrer(f, nomF); H.toast(partager ? 'Partage direct indisponible ici : le PDF est téléchargé' : 'PDF téléchargé');
  } catch (e) { console.error(e); H.toast('Le PDF n’a pas pu être préparé'); }
}

// ---------- notice ----------
const p_ = t => `<p>${t}</p>`;
function vNotice() {
  const s = seuilsAu(regl().seuils, auj()), ouv = Z().not ?? 3;
  const se = (c, t, n, d, a) => `<div class="vf-se ${c}"><div><b>${n}</b><b>${t}</b></div><p>${d}</p><p><b>À faire :</b> ${a}</p></div>`;
  const G = groupes();
  const S = [
    ['La VFC et le RMSSD', p_('<b>VFC</b> (variabilité de la fréquence cardiaque) : micro-variations de durée, en millisecondes, entre deux battements du cœur. Un cœur sain au repos ne bat pas comme un métronome : plus les intervalles varient, plus le système nerveux autonome est souple et capable de s’adapter.') + p_('Elle dépend de beaucoup de choses : stress quotidien (travail, vie familiale, déplacements), stress physique de l’entraînement, état psychologique, hygiène de vie (sommeil, hydratation, nutrition).') + p_('Une VFC élevée traduit en général une bonne récupération. Une VFC très basse signale une fatigue accumulée, un manque de sommeil, un stress important ou un début d’infection.') + p_('<b>RMSSD</b> (Root Mean Square of Successive Differences) : indicateur standard de la VFC au repos. Il reflète l’activité parasympathique, « le frein » qui pilote la récupération et la régénération.') + p_('Le RMSSD est propre à chaque joueur. Ce qui compte, c’est sa variation par rapport à sa propre référence. 50 peut être un bon chiffre pour l’un et mauvais pour un autre.')],
    ['La mesure du matin', p_('Chaque matin au réveil, vessie vide, allongé au calme, sans aucune activité parallèle, avec le capteur thoracique Polar H10.') + p_('5 minutes, en respirant 5 secondes à l’inspiration et 5 secondes à l’expiration. La première minute sert d’adaptation : seules les 4 suivantes sont analysées. Le joueur envoie ses données par mail dans la foulée.') + p_('La valeur à saisir est celle de Kubios. Le réglage de correction des battements doit rester le même pour tous les joueurs et toute la saison.') + p_('<b>FC de repos</b> : fréquence cardiaque moyenne pendant la mesure. <b>Battements corrigés</b> : part des battements que Kubios a dû corriger. C’est un contrôle de qualité, pas un signe de forme.') + p_('Écarter la mesure si le test est faussé : endormissement, envie d’aller aux toilettes…')],
    ['Jour et Fond', p_('<b>Jour</b> : mesure du matin par rapport à la moyenne des 7 jours précédents. C’est la fatigue aiguë : match intense la veille, sommeil raccourci, déplacement, repas tardif. Elle est plus sensible aux facteurs parasites (beaucoup de café ou de Red Bull la veille…), mais plus représentative de l’état du jour. Si la baisse est isolée : adapter l’échauffement individuel, moduler le temps de jeu ou l’intensité des séquences explosives.') + p_('<b>Fond</b> : moyenne 7 jours par rapport à la référence du joueur. C’est la tendance chronique : elle repère une fatigue qui s’installe, ou une montée en puissance. Plus fiable, mais un peu décalée dans le temps.') + p_(`Il faut au moins ${MIN7} mesures sur 7 jours pour calculer l’un et l’autre.`) + p_(`<b>Référence</b> : moyenne des 14 premiers jours (${MIN_ETAL} mesures minimum), puis, à partir du 35e jour, moyenne des 4 semaines qui précèdent la semaine en cours. Les bandes de couleurs bougent donc avec le joueur. C’est provisoire : une fois sa référence validée, ses bandes sont fixes, jusqu’au prochain étalonnage.`)],
    ['Seuils et couleurs', p_('Les mêmes seuils servent pour Jour et pour Fond. Le statut du joueur suit la plus forte des deux baisses.') + se('nv', `${pc(s[0])} ou plus`, LIB['-1'], 'Bonne régénération et disponibilité élevée, ou hyperactivité parasympathique si le joueur est très léthargique.', 'plein feu vert si le joueur se sent bien.') + se('blanc', `${pc(s[1])} à ${pc(s[0])}`, LIB['0'], 'Fluctuations physiologiques naturelles.', 'séance normale, aucune restriction.') + se('n1', `${pc(s[1])} à ${pc(s[2])}`, LIB['1'], 'Fatigue légère, stress ou sommeil légèrement perturbé.', 'discussion informelle, vérifier le ressenti, le sommeil, l’hydratation et la nutrition.') + se('n2', `${pc(s[2])} à ${pc(s[3])}`, LIB['2'], 'Fatigue marquée ou stress physiologique important (dette de sommeil, charge lourde, récupération incomplète).', 'moduler les impacts (sauts, sprints), insister sur la récupération.') + se('n3', `${pc(s[3])} ou moins`, LIB['3'], 'Forte perturbation du système nerveux autonome.', 'échange individuel, bilan médical ou kiné, allègement majeur ou repos préventif.') + p_('Un joueur peut avoir ses propres seuils : ses bandes les montrent.') + p_('Une baisse n’est pas forcément mauvaise : la fatigue est une conséquence normale de l’entraînement, nécessaire à la progression. Le but est de savoir si elle est prévue et contrôlée, ou trop importante.')],
    ...(ed() ? [['Autres indices', p_('À titre indicatif seulement, sans alerte. Vous êtes la seule personne à les voir.') + p_('<b>SDNN</b> : variabilité totale. Il dépend de la durée de la mesure : toujours analyser les mêmes 4 minutes.') + p_('<b>pNN50</b> : part des battements qui s’écartent de plus de 50 ms du précédent. Proche du RMSSD.') + p_('<b>LF</b> : variations lentes. Avec la respiration 5 s / 5 s, c’est lui qui traduit l’activité parasympathique.') + p_('<b>HF</b> : variations rapides, peu parlantes avec ce protocole.'), SEUL]] : []),
    ['Les groupes', (G.length ? p_(`Équipe (tous les joueurs suivis), ${G.map(g => `<b>${esc(g.nom)}</b>`).join(', ')}.`) : '') + p_('Un groupe est la moyenne des écarts de chaque joueur, jamais celle des valeurs brutes : l’absence d’un joueur un matin ne crée pas de fausse variation.') + p_('Il ne s’agit que d’une tendance indicative, à prendre avec des pincettes.')]];
  return `<div class="vf-h"><h2 class="grow">Notice</h2></div>${S.map(([t, c, x], i) => `<div class="vf-n"><button data-act="vfcNot" data-k="${i}" aria-expanded="${i === ouv}"><span>${t}</span>${x || ''}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i === ouv ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg></button>${i === ouv ? `<div>${c}</div>` : ''}</div>`).join('')}`;
}

export function vVfc() {
  const z = Z(), T = [['courbes', 'Courbes'], ...(ed() ? [['saisie', 'Saisie']] : []), ['groupes', 'Groupes'], ['notice', 'Notice'], ...(ed() ? [['reglages', 'Réglages']] : [])];
  if (!z.pret) return '<p class="mut">Chargement de la VFC…</p>';
  const L = suivis(); let tab = T.some(x => x[0] === z.tab) || (z.tab === 'accord' && ed()) ? z.tab : 'courbes';
  const nav = `<div class="vf-t" role="tablist">${T.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab || (k === 'reglages' && tab === 'accord') ? 'on' : ''}" data-act="vfcTab" data-k="${k}">${l}</button>`).join('')}</div>`;
  let c;
  if (!L.length && (tab === 'courbes' || tab === 'saisie' || tab === 'groupes')) c = ed() ? '<div class="vf-c vf-vide"><h3>Suivi VFC</h3><p>Choisissez d’abord les joueurs suivis cette saison, puis vos groupes.</p><button data-act="vfcTab" data-k="reglages">Choisir les joueurs</button></div>' : '<div class="vf-c vf-vide"><p>Aucun joueur suivi cette saison.</p></div>';
  else c = { courbes: vCourbes, saisie: vSaisie, groupes: vGroupes, notice: vNotice, reglages: vReglages, accord: vAccord }[tab]();
  return `<div class="vf">${nav}${c}</div>`;
}

export function clic(d) {
  const z = Z(), k = d.k;
  switch (d.act) {
    case 'vfcTab': z.tab = k; z.br = null; z.ouv = undefined; H.render(); scrollTo(0, 0); return true;
    case 'vfcJ': z.j = k; z.pick = null; H.render(); return true;
    case 'vfcPer': z.per = k; z.pick = null; H.render(); return true;
    case 'vfcTout': z.tout = z.tout === k ? null : k; H.render(); return true;
    case 'vfcNot': z.not = (z.not ?? 3) === +k ? -1 : +k; H.render(); return true;
  }
  if (!ed()) return false;
  switch (d.act) {
    case 'vfcSaisir': z.tab = 'saisie'; z.ouv = k; H.render(); return true;
    case 'vfcOuv': z.ouv = k; z.br = null; H.render(); return true;
    case 'vfcDate': { const n = versN(dateS()) + +k; if (versIso(n) <= auj()) { z.date = versIso(n); z.br = null; z.ouv = undefined; H.render(); } return true; }
    case 'vfcOk': enregistrer(k); return true;
    case 'vfcDel': supprimer(k); return true;
    case 'vfcFiche': z.fiche = z.fiche === k ? null : k; H.render(); return true;
    case 'vfcGAdd': if (saveRegl({ groupes: [...groupes(), { id: 'g' + Date.now().toString(36), nom: 'Nouveau groupe', j: [] }] })) H.render(); return true;
    case 'vfcGDel': { const g = groupes().find(x => x.id === k); if (g && confirm(`Supprimer le groupe « ${g.nom} » ?`) && saveRegl({ groupes: groupes().filter(x => x.id !== k) })) H.render(); return true; }
    case 'vfcFixer': { const ref = lireNb(document.getElementById('vfRef')?.value), du = document.getElementById('vfDu')?.value, s = lireS('vfS');
      if (!ref || ref < 1 || ref > 400) { H.toast('Référence attendue entre 1 et 400 ms'); return true; } if (!s) { H.toast(ERR_S); return true; } if (!ISO.test(du || '') || saisonDe(du) !== H.saison()) { H.toast('Choisissez une date de cette saison'); return true; }
      if (!pret() || !confirm(`Fixer les bandes de ${nom(k)} à ${n1(ref)} ms (seuils ${txtS(s)}) à partir du ${dCourt(du)} ?\n\nElles ne bougeront plus jusqu’au prochain étalonnage.`)) return true;
      H.fusionner('vfc/' + cle(k), { j: k, saison: H.saison(), fixes: [...(doc(k).fixes || []).filter(x => x.du !== du), { du, ref, s }] }); H.render(); H.toast('Bandes fixées'); return true; }
    case 'vfcEtal': { const du = document.getElementById('vfEt')?.value; if (!ISO.test(du || '') || saisonDe(du) !== H.saison()) { H.toast('Choisissez une date de cette saison'); return true; }
      if (!pret() || !confirm(`Lancer un nouvel étalonnage de ${nom(k)} à partir du ${dCourt(du)} ?\n\nLes bandes actuelles restent pendant 14 jours, puis la nouvelle référence prend la suite.`)) return true;
      H.fusionner('vfc/' + cle(k), { j: k, saison: H.saison(), etal: [...(doc(k).etal || []).filter(x => x.du !== du), { du }] }); H.render(); H.toast('Étalonnage prévu'); return true; }
    case 'vfcEvDel': { const [c, i] = k.split('|'); if (!['etal', 'fixes'].includes(c) || !pret() || !confirm('Retirer cette ligne ? Les bandes seront recalculées.')) return true; H.fusionner('vfc/' + cle(d.j), { [c]: (doc(d.j)[c] || []).filter((_, n) => n !== +i) }); H.render(); return true; }
    case 'vfcSeuils': { const s = lireS('vfC'), du = document.getElementById('vfCd')?.value; if (!s) { H.toast(ERR_S); return true; } if (!ISO.test(du || '')) { H.toast('Choisissez une date'); return true; }
      if (saveRegl({ seuils: [...(regl().seuils || []).filter(x => x.du !== du), { du, s }] })) { H.render(); H.toast('Seuils communs changés'); } return true; }
    case 'vfcSDel': if (confirm('Retirer ces seuils ?') && saveRegl({ seuils: (regl().seuils || []).filter(x => x.du !== k) })) H.render(); return true;
    case 'vfcSauve': sauver(); return true;
    case 'vfcAcPdf': pdfAccord(false); return true;
    case 'vfcAcEnv': pdfAccord(true); return true;
  }
  return false;
}
export function change(d, t) {
  if (!ed()) return false; const z = Z();
  if (d.vfd !== undefined) { if (ISO.test(t.value) && t.value <= auj()) { z.date = t.value; z.br = null; z.ouv = undefined; } t.blur(); H.render(); return true; }
  if (d.vfec !== undefined) { if (z.br) z.br.ec = t.checked; t.blur(); H.render(); return true; }
  if (d.vfmo !== undefined) { if (z.br) z.br.mo = t.value; return true; }
  if (d.vfi !== undefined) return true;
  if (d.vfac !== undefined) { const a = { ...(regl().accord || {}), [d.vfac]: t.value.replace(/\s+/g, ' ').trim().slice(0, 200) }; if (saveRegl({ accord: a })) majAccord(a); return true; }
  if (d.vfj !== undefined) { const L = regl().joueurs || []; if (saveRegl({ joueurs: t.checked ? [...new Set([...L, d.vfj])] : L.filter(x => x !== d.vfj) })) { t.blur(); H.render(); } return true; }
  if (d.vfgn !== undefined) { const v = t.value.trim(); if (v && saveRegl({ groupes: groupes().map(g => g.id === d.vfgn ? { ...g, nom: v.slice(0, 40) } : g) })) { t.blur(); H.render(); } return true; }
  if (d.vfgj !== undefined) { const [g0, j] = d.vfgj.split('|'); if (saveRegl({ groupes: groupes().map(g => g.id !== g0 ? g : { ...g, j: t.checked ? [...new Set([...(g.j || []), j])] : (g.j || []).filter(x => x !== j) }) })) { t.blur(); H.render(); } return true; }
  if (d.vfrest !== undefined) { if (t.files[0]) restaurer(t.files[0]); t.value = ''; return true; }
  return false;
}
function ecouter() {
  document.addEventListener('input', e => { const c = e.target.dataset?.vfi; if (c && Z().br) Z().br.v[c] = e.target.value; });
  // toucher la courbe : la mesure la plus proche s'affiche dessous
  document.addEventListener('click', e => { const g = e.target.closest?.('svg.vf-g'); if (!g) return; const [a, b, l, r, w] = g.dataset.vfg.split('|').map(Number), R = g.getBoundingClientRect();
    const n = Math.round(a + (b - a) * ((e.clientX - R.left) * w / R.width - l) / (r - l)), e0 = etat(doc(Z().j), regl().seuils); if (!e0) return;
    const L = e0.S.filter(x => x.v != null && x.n >= a && x.n <= b); if (!L.length) return; const x = L.reduce((p, q) => Math.abs(q.n - n) < Math.abs(p.n - n) ? q : p); Z().pick = Z().pick === x.n ? null : x.n; H.render(); });
}
