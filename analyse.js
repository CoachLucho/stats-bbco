// ===== Onglet « Analyse » : statistiques avancées (match et saison), les mêmes formules pour les U18, les U13 et la NM3 =====
import { esc } from './outils.js';
const nn = v => v != null && isFinite(v), div = (a, b) => nn(a) && nn(b) && b > 0 ? a / b : null;
// z : { m2, a2, m3, a3, lfm, lfa, pb, pd } ; pd null = passes décisives non taguées (stat inconnue, pas zéro)
export function indices(z) {
  if (!z || !nn(z.a2) || !nn(z.a3)) return { fga: null, fgm: null, efg: null, ts: null, fta: null, ast: null, astr: null, tor: null };
  const fga = z.a2 + z.a3, fgm = z.m2 + z.m3, pts = 2 * z.m2 + 3 * z.m3 + (z.lfm || 0), lf = nn(z.lfa), act = nn(z.pd) && nn(z.pb) && lf ? fga + .44 * z.lfa + z.pd + z.pb : null;
  return { fga, fgm, efg: div(fgm + .5 * z.m3, fga), ts: lf ? div(.5 * pts, fga + .44 * z.lfa) : null, fta: lf ? div(z.lfa, fga) : null, ast: div(z.pd, fgm), astr: div(z.pd, act), tor: div(act == null ? null : z.pb, act) };
}
// rebonds : ro / nos tirs ratés, rd / tirs ratés adverses (mêmes bases que les RO % et RD % de l'appli)
export const rebonds = (ro, roB, rd, rdB) => ({ orr: div(ro, roB), drr: div(rd, rdB), trr: nn(ro) && nn(rd) && nn(roB) && nn(rdB) ? div(ro + rd, roB + rdB) : null });
export const winRatio = (p, c) => p > 0 && c >= 0 ? 1 / (1 + (c / p) ** 14) : null;

// ---------- affichage ----------
const V = v => v.replace('.', ','), PC = v => nn(v) ? Math.round(100 * v) + ' %' : '–', R2 = v => nn(v) ? V(v.toFixed(2)) : '–', C1 = v => nn(v) ? V((100 * v).toFixed(1)) : '–', N1 = v => nn(v) ? V((Math.round(v * 10) / 10).toString()).replace('-', '−') : '–';
const leg = h => `<div class="leg-w t-leg"><button class="leg-b" type="button" aria-label="Explication">?</button><div hidden><ul class="leg-l">${h.map(x => `<li>${x}</li>`).join('')}</ul></div></div>`;
const bloc = (t, aide, corps, sous = '') => `<section class="an-b"><div class="an-h"><h3>${t}</h3>${sous ? `<span>${sous}</span>` : ''}${aide.length ? leg(aide) : ''}</div>${corps}</section>`;
const xb = (c, v) => `<span class="xb ${c || ''}">${v}</span>`;
const AIDE = {
  efg: '<b>eFG %</b> : (tirs réussis + 0,5 × 3 pts réussis) ÷ tirs tentés. Un 3 pts compte comme 1,5 panier.', ts: '<b>TS %</b> : points ÷ (2 × (tirs tentés + 0,44 × LF tentés)). L’adresse avec les lancers francs.', fta: '<b>FTA rate</b> : LF tentés ÷ tirs tentés. 0,30 = 3 lancers francs pour 10 tirs.',
  ast: '<b>Assist %</b> : passes décisives ÷ paniers réussis.', astr: '<b>Assist Ratio</b> : passes décisives ÷ (tirs + 0,44 × LF + passes + balles perdues).', tor: '<b>TO Ratio</b> : balles perdues ÷ (tirs + 0,44 × LF + passes + balles perdues). Plus c’est bas, mieux c’est.', pbp: '<b>TO / poss.</b> : balles perdues ÷ possessions.',
  orr: '<b>ORR</b> : nos rebonds offensifs ÷ nos tirs ratés (le RO % de l’appli).', drr: '<b>DRR</b> : nos rebonds défensifs ÷ tirs ratés adverses récupérés par l’une des deux équipes (le RD % de l’appli).', trr: '<b>TRR</b> : tous nos rebonds ÷ tous les rebonds possibles. Il dépend aussi du nombre de tirs ratés de chaque côté.',
  off: '<b>OFF EFF</b> : points marqués pour 100 possessions.', def: '<b>DEF EFF</b> : points encaissés pour 100 possessions adverses. Plus c’est bas, mieux c’est.', net: '<b>Net rating</b> : OFF EFF − DEF EFF. Au-dessus de 0, l’équipe domine.', poss: 'Une attaque après un rebond offensif compte comme une nouvelle possession : ces chiffres se comparent entre vos matchs, pas avec ceux d’autres équipes.',
  win: '<b>Win ratio</b> : points marqués¹⁴ ÷ (marqués¹⁴ + encaissés¹⁴). La formule ne compte pas les victoires : elle estime la part de matchs gagnés d’après les points de toute la période.', nt: '« – » : passes décisives non taguées, ou tirs tentés inconnus (match sans CSV).',
  ev: '<b>Éval</b> : avec les fautes provoquées, sans les passes décisives ni les contres.', er: '<b>Eff</b> (Efficiency Rating) : avec les passes décisives et les contres, sans les fautes.' };
const tuiles = L => `<div class="an-k n${L.filter(Boolean).length}">${L.filter(Boolean).map(([l, v, s, c]) => `<div class="${c || ''}"><p>${l}</p><b>${v}</b><small>${s}</small></div>`).join('')}</div>`;
// face à face : [sigle, nom, nous, eux, format, sens] ; le meilleur des deux en jaune
const duel = (L, nous, eux) => `<table class="an-d no-tri"><thead><tr><th></th><th>${nous}</th>${eux ? `<th>${eux}</th>` : ''}</tr></thead><tbody>${L.map(([s, n, a, b, F, sg = 1, N]) => { const c = nn(a) && nn(b) && F(a) !== F(b) ? (a - b) * sg : 0; return `<tr><td><b>${s}</b><small>${n}</small></td><td>${xb(eux && c > 0 ? 'best' : '', F(a))}${N ? `<small>${N[0]}</small>` : ''}</td>${eux ? `<td>${xb(c < 0 ? 'best' : '', F(b))}${N ? `<small>${N[1]}</small>` : ''}</td>` : ''}</tr>`; }).join('')}</tbody></table>`;
// rebonds en nombre ([ro, base, rd, base], facultatif), et pourquoi le total peut dire le contraire des deux autres lignes
const nbReb = N => { if (!N) return {}; const [o, ob, d, db] = N, f = (a, b) => `${N1(a)}/${N1(b)}`; return { o: [f(o, ob), f(db - d, db)], d: [f(d, db), f(ob - o, ob)], t: [f(o + d, ob + db), f(ob + db - o - d, ob + db)] }; };
const motReb = (r, N) => { if (!N || !nn(r.trr) || !nn(r.orr) || !nn(r.drr)) return ''; const g = r.orr - (1 - r.drr), t = r.trr - .5; if (g * t >= 0 || PC(r.orr) === PC(1 - r.drr) || PC(r.trr) === '50 %') return ''; const [, a, , b] = N, n = `${N1(a)} contre ${N1(b)}`;
  return `<p class="an-m">${g > 0 ? `On gagne le rebond sous chaque panier, mais pas au total : il y a plus de rebonds à prendre après nos tirs ratés (${n}), et sous un panier la défense en prend le plus souvent davantage que l’attaque.` : `On perd le rebond sous chaque panier, mais pas au total : il y a plus de rebonds à prendre après les tirs ratés adverses (${N1(b)} contre ${N1(a)}), et sous un panier la défense en prend le plus souvent davantage que l’attaque.`}</p>`; };
// d : { n (nous), a (adversaire, ou null), reb, off, def (points par possession), pbp, pbpA, win, nom, notes }
export function equipe(d) {
  const n = indices(d.n), a = d.a ? indices(d.a) : null, A = k => a ? a[k] : null, r = d.reb || {}, inv = v => nn(v) ? 1 - v : null, net = nn(d.off) && nn(d.def) ? 100 * (d.off - d.def) : null, nr = nbReb(r.nb);
  const eux = a ? 'Adversaire' : '', nom = d.nom || 'BBCO';
  return `<div class="an"><div class="an-l">${bloc('Niveau de l’équipe', [AIDE.off, AIDE.def, AIDE.net, ...(nn(d.win) ? [AIDE.win] : []), AIDE.poss], tuiles([['OFF EFF', C1(d.off), 'pts marqués pour 100 poss.'], ['DEF EFF', C1(d.def), 'pts encaissés pour 100 poss.'], ['Net rating', (net > 0 ? '+' : '') + N1(net), 'différence', net > 0 ? 'g' : net < 0 ? 'p' : ''], nn(d.win) && ['Win ratio', d.win < .1 || d.win > .9 ? V((100 * d.win).toFixed(1)) + ' %' : PC(d.win), 'théorique, d’après les points']]))}</div>
  ${bloc('Adresse', [AIDE.efg, AIDE.ts, AIDE.fta], duel([['eFG %', 'adresse, 3 pts pondérés', n.efg, A('efg'), PC], ['TS %', 'adresse avec les LF', n.ts, A('ts'), PC], ['FTA rate', 'LF tentés par tir', n.fta, A('fta'), R2]], nom, eux), d.noteTirs || '')}
  ${bloc('Rebonds', [AIDE.orr, AIDE.drr, AIDE.trr], duel([['ORR', 'rebonds offensifs', r.orr, inv(r.drr), PC, 1, nr.o], ['DRR', 'rebonds défensifs', r.drr, inv(r.orr), PC, 1, nr.d], ['TRR', 'tous les rebonds', r.trr, inv(r.trr), PC, 1, nr.t]], nom, eux) + motReb(r, r.nb))}
  ${bloc('Ballon', [AIDE.ast, AIDE.astr, AIDE.tor, AIDE.pbp, AIDE.nt], duel([['Assist %', 'paniers sur une passe', d.np ? indices(d.np).ast : n.ast, null, PC], ['Assist Ratio', 'actions finies par une passe', d.np ? indices(d.np).astr : n.astr, null, PC], ['TO Ratio', 'actions perdues', d.np ? indices(d.np).tor : n.tor, null, PC, -1], ['TO / poss.', 'pertes par possession', d.pbp, d.pbpA, R2, -1]], nom, eux), d.notePasses || '')}</div>`;
}
// tableau : lignes [{ nom, lien, z, ev, er, ner, cl }], colonnes sans aucune valeur retirées ; sur téléphone, deux petites vues
const COLS = [['poss', 'Poss.', 'a', N1], ['t', 'Tirs', 'a'], ['efg', 'eFG %', 'a', PC, 1], ['ts', 'TS %', 'a', PC, 1], ['fta', 'FTA rate', 'a', R2, 1], ['off', 'OFF EFF', 'a', C1, 1], ['ev', 'Éval', 'b', N1, 1], ['er', 'Eff', 'b', N1, 1], ['astr', 'Assist Ratio', 'b', PC, 1], ['tor', 'TO Ratio', 'b', PC, -1]];
// np : les mêmes totaux, seulement sur les matchs où les passes sont taguées
const val = l => { const x = indices(l.z), p = l.np ? indices(l.np) : x; return { ...x, astr: p.astr, tor: p.tor, ev: l.ev, er: l.er, off: l.off, poss: l.poss }; };
export function tableau(titre, L, o = {}) {
  const T = L.map(l => ({ ...l, x: val(l) })); if (!T.length) return '';
  const ok = (l, k) => ['ev', 'er'].includes(k) || (l.x.fga || 0) >= (l.min ?? 3), C = COLS.filter(c => !(o.sans || []).includes(c[0]) && (c[0] === 't' || T.some(l => nn(l.x[c[0]]))));
  const cl = {}; for (const [k, , , , sg] of C) if (sg) { const v = T.filter(l => !l.hors && ok(l, k) && nn(l.x[k])).map(l => l.x[k] * sg), M = Math.max(...v), m = Math.min(...v); cl[k] = l => l.hors || !ok(l, k) || !nn(l.x[k]) || v.length < 2 || M === m ? '' : l.x[k] * sg === M && v.filter(x => x === M).length < 3 ? 'best' : l.x[k] * sg === m && v.filter(x => x === m).length < 3 ? 'worst' : ''; }
  const deux = C.filter(c => c[2] === 'b').length > 1, vue = deux && o.vue === 'b' ? 'b' : 'a', cc = c => deux ? `v-${c[2]}` : '';
  const cel = (l, x, [k, , , F], tot) => k === 't' ? (nn(x.fga) ? `${o.moy ? N1(x.fgm / l.moy) + '/' + N1(x.fga / l.moy) : x.fgm + '/' + x.fga}` : '–') : xb(tot || !cl[k] ? '' : cl[k](l), F(x[k])) + (k === 'er' && l.ner ? ` <small>(${l.ner})</small>` : '');
  const tot = o.total && { ...o.total, x: val(o.total) };
  const aide = [AIDE.efg, AIDE.ts, AIDE.fta, ...(C.some(c => c[0] === 'off') ? [AIDE.off] : []), ...(C.some(c => c[0] === 'ev') ? [AIDE.ev] : []), ...(C.some(c => c[0] === 'er') ? [AIDE.er + (T.some(l => l.ner) ? ' Entre parenthèses : le nombre de matchs où ils sont tagués.' : '')] : []), ...(C.some(c => c[0] === 'astr') ? [AIDE.astr, AIDE.tor] : []), `Couleurs : <span class="xb best">meilleur</span> et <span class="xb worst">moins bon</span>, seulement avec assez de tirs (${o.minTxt || 'au moins 3'}).`];
  return `<div class="an an-t v${vue}${deux ? ' an-2' : ''}${o.large ? ' an-lg' : ''}">${bloc(titre, aide, `${deux && o.act ? `<div class="t-sous an-s">${[['a', 'Adresse'], ['b', 'Ballon et note']].map(([k, l]) => `<button class="${vue === k ? 'on' : ''}" ${o.act(k)}>${l}</button>`).join('')}</div>` : ''}<div class="an-w"><table><thead><tr><th>${o.col || 'Joueur'}</th>${C.map(c => `<th class="${cc(c)}">${c[1]}</th>`).join('')}</tr></thead><tbody>${T.map(l => `<tr><td>${l.lien ? `<a href="${esc(l.lien)}">${esc(l.nom)}</a>` : esc(l.nom)}</td>${C.map(c => `<td class="${cc(c)}">${cel(l, l.x, c)}</td>`).join('')}</tr>`).join('')}</tbody>${tot ? `<tfoot><tr><td>${tot.nom || 'Équipe'}</td>${C.map(c => `<td class="${cc(c)}">${cel(tot, tot.x, c, 1)}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`, o.sous || '')}</div>`;
}
export const seule = (d, aide) => `<div class="an"><div class="an-l">${bloc('En attaque', aide || [AIDE.off, AIDE.efg, AIDE.ts, AIDE.fta, AIDE.pbp, AIDE.poss], tuiles(d))}</div></div>`;
export const passes = (d, sous) => `<div class="an"><div class="an-l">${bloc('Passes et TO', [AIDE.ast, AIDE.astr, AIDE.tor], tuiles(d), sous)}</div></div>`;
// un joueur, comparé à son équipe
export const joueur = (nom, z, eq) => { const a = indices(z), b = indices(eq); return `<div class="an">${bloc('Adresse', [AIDE.efg, AIDE.ts, AIDE.fta], duel([['eFG %', 'adresse, 3 pts pondérés', a.efg, b.efg, PC], ['TS %', 'adresse avec les LF', a.ts, b.ts, PC], ['FTA rate', 'LF tentés par tir', a.fta, b.fta, R2]], esc(nom), 'Équipe'))}${bloc('Ballon', [AIDE.astr, AIDE.tor], duel([['Assist Ratio', 'actions finies par une passe', a.astr, b.astr, PC], ['TO Ratio', 'actions perdues', a.tor, b.tor, PC, -1]], esc(nom), 'Équipe'))}</div>`; };
export const fmt = { PC, R2, C1, N1 };
