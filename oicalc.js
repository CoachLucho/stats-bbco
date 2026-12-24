// ===== U13M Espoir : calcul des statistiques à partir des actions Donkidunk =====
// Attaque et Défense : une action = une possession (aussi après un rebond offensif, comme en U18).
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export { norm };
export const FORMES = [['S', 'Surnombre'], ['T', 'Transition'], ['J', 'Jeu placé']];
const ROLE = { '2PTSMARQUE': 'r2m', '2PTSRATE': 'r2r', '3PTSMARQUE': 'r3m', '3PTSRATE': 'r3r', LF1MARQUE: 'l1m', LF1RATE: 'l1r', LF2MARQUE: 'l2m', LF2RATE: 'l2r', LF3MARQUE: 'l3m', LF3RATE: 'l3r', FAUTE: 'fte',
  CONTRE: 'ct', PASSEDECISIVE: 'pd', INTERCEPTION: 'int', VIOLATION: 'vio', FAUTEOFFENSIVE: 'fof', FAUTESOFFENSIVES: 'fof', FAUTEOFF: 'fof', MAINFORTE: 'mf' };
// sens d'un tag : résultat, numéro de maillot (4 à 15…) ou prénom d'un joueur
function sens(tag, J) { const k = norm(tag); if (ROLE[k]) return { r: ROLE[k] }; if (/^\d{1,2}$/.test(k)) return { n: +k };
  const j = J.find(j => [j.prenom, j.donki].some(x => x && norm(x) === k)) || J.find(j => norm((j.prenom || '') + (j.nom || '')) === k); return j ? { j: j.id } : null; }
const camp = c => { const k = norm(c); return k === 'ATTAQUE' ? 'A' : k === 'DEFENSE' ? 'D' : k === 'REBOND' ? 'R' : /^PERIODE/.test(k) ? 'P' : ''; };
const forme = b => { const k = norm(b); return k === 'SURNOMBRE' ? 'S' : k === 'TRANSITION' ? 'T' : k === 'JEUPLACE' ? 'J' : ''; };
const Z = () => ({ n: 0, pts: 0, m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, pb: 0, int: 0, vio: 0, fof: 0, fp: 0, pan: 0, fau: 0, rat: 0, per: 0, vid: 0 });
const ZJ = () => ({ pts: 0, m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, ro: 0, rd: 0, pd: 0, ct: 0, bg: 0, pb: 0, fp: 0 });
const tirs = (o, e) => { o.pts += e.pts; o.m2 += e.m2; o.a2 += e.a2; o.m3 += e.m3; o.a3 += e.a3; o.lfm += e.lfm; o.lfa += e.lfa; };
const poss = (o, e) => { o.n++; tirs(o, e); if (e.to) { o.pb++; o[e.to]++; } o.fp += e.fp; o[e.res]++; };
export const evalJ = s => s.pts + s.ro + s.rd + s.pd + s.ct + s.bg + s.fp - s.pb - (s.a2 - s.m2) - (s.a3 - s.m3) - (s.lfa - s.lfm);

// lecture de chaque action, avec la mi-temps ; « période / new » en tout début de match ne compte pas comme un changement
export function lire(events, J) {
  const out = [], inconnus = {}; let per = 1, vu = false;
  (events || []).forEach((x, i) => { const c = camp(x.c); if (c === 'P') { if (vu) per++; return; }
    const R = {}, pl = [], nums = []; for (const t of x.t || []) { const s = sens(t, J); if (!s) { inconnus[t] = (inconnus[t] || 0) + 1; continue; } if (s.r) R[s.r] = 1; else if (s.j) { if (!pl.includes(s.j)) pl.push(s.j); } else if (!nums.includes(s.n)) nums.push(s.n); }
    const b = c === 'R' ? { OFF: 'O', DEF: 'D', OFFADV: 'A' }[norm(x.b)] || '' : c && forme(x.b);
    if (!b) { inconnus[x.c + ' › ' + x.b] = (inconnus[x.c + ' › ' + x.b] || 0) + 1; return; } vu = true;
    const lfm = (R.l1m || 0) + (R.l2m || 0) + (R.l3m || 0), lfa = lfm + (R.l1r || 0) + (R.l2r || 0) + (R.l3r || 0), m2 = R.r2m || 0, m3 = R.r3m || 0, to = R.int ? 'int' : R.vio ? 'vio' : R.fof ? 'fof' : '';
    const der = R.l3m || R.l3r ? R.l3r : R.l2m || R.l2r ? R.l2r : R.l1r; // dernier lancer franc raté : un rebond est possible
    const fp = R.fte || lfa ? 1 : 0;
    out.push({ i, x, c, b, R, pl, nums, per, s: x.s, m2, m3, a2: m2 || R.r2r ? 1 : 0, a3: m3 || R.r3r ? 1 : 0, lfm, lfa, pts: 2 * m2 + 3 * m3 + lfm, to, fp, lfr: der ? 1 : 0,
      res: to ? 'per' : m2 || m3 ? 'pan' : fp ? 'fau' : R.r2r || R.r3r ? 'rat' : 'vid' }); });
  // action d'avant et action d'après, dans la même mi-temps
  out.forEach((e, k) => { const a = out[k - 1], b = out[k + 1]; e.av = a && a.per === e.per ? a : null; e.ap = b && b.per === e.per ? b : null; });
  return { E: out, inconnus, periodes: per };
}
// ce qui s'est passé juste avant une action (en attaque : la nôtre ; en défense : celle de l'adversaire)
export const CAUSES = {
  A: { rd: 'Rebond défensif', int: 'Interception', vio: 'Violation adverse', fof: 'Faute offensive adverse', pan: 'Panier encaissé', fau: 'Faute ou lancers francs', ct: 'Contre', rat: 'Tir adverse raté, sans rebond noté', ro: 'Rebond offensif', deb: 'Début de mi-temps', aut: 'Autre' },
  D: { rat: 'Notre tir raté', int: 'Ballon intercepté', vio: 'Notre violation', fof: 'Notre faute offensive', pan: 'Panier marqué', fau: 'Faute ou lancers francs', ro: 'Rebond offensif adverse', deb: 'Début de mi-temps', aut: 'Autre' } };
export function cause(e) { const a = e.av; if (!a) return 'deb'; const D = e.c === 'D';
  if (a.c === 'R') return D ? (a.b === 'A' ? 'ro' : 'aut') : a.b === 'D' ? 'rd' : a.b === 'O' ? 'ro' : 'aut';
  if (a.c === e.c) return a.res === 'fau' ? 'fau' : 'aut'; // même camp deux fois de suite : remise en jeu après une faute, sinon un oubli
  if (a.res === 'per') return a.to; if (a.res === 'rat') return !D && a.R.ct ? 'ct' : 'rat'; return a.res === 'vid' ? 'aut' : a.res; }

export function calc(L, J, per = 0) {
  const T = { matchs: 1, att: Z(), def: Z(), fa: { S: Z(), T: Z(), J: Z() }, fd: { S: Z(), T: Z(), J: Z() }, avA: { S: {}, T: {}, J: {} }, avD: { S: {}, T: {}, J: {} }, roA: { nb: 0, ...Z() }, roD: { nb: 0, ...Z() }, fRoA: { S: Z(), T: Z(), J: Z() }, fRoD: { S: Z(), T: Z(), J: Z() }, mf: Z(), smf: Z(), mfF: { S: Z(), T: Z(), J: Z() }, jf: { S: {}, T: {}, J: {} }, rd: 0, lfrA: 0, lfrD: 0, ct: 0, pd: 0, J: {} };
  const parNum = Object.fromEntries(J.filter(j => j.num != null).map(j => [+j.num, j.id])), g = id => (T.J[id] = T.J[id] || ZJ());
  for (const e of L.E) { if (per && e.per !== per) continue;
    if (e.c === 'A') { poss(T.att, e); if (e.b) poss(T.fa[e.b], e); T.lfrA += e.lfr; if (e.b) { const k = cause(e), q = T.avA[e.b]; poss(q[k] = q[k] || Z(), e); }
      if (e.av?.c === 'R' && e.av.b === 'O') { poss(T.roA, e); if (e.b) poss(T.fRoA[e.b], e); }
      for (const id of e.pl) { const o = g(id); tirs(o, e); if (e.to) o.pb++; o.fp += e.fp; if (e.b) { const q = T.jf[e.b]; poss(q[id] = q[id] || Z(), e); } }
      if (e.R.pd) { T.pd++; const p = e.nums.map(n => parNum[n]).find(Boolean); if (p) g(p).pd++; } }
    else if (e.c === 'D') { poss(T.def, e); if (e.b) poss(T.fd[e.b], e); T.lfrD += e.lfr; if (e.b) { const k = cause(e), q = T.avD[e.b]; poss(q[k] = q[k] || Z(), e); }
      if (e.av?.c === 'R' && e.av.b === 'A') { poss(T.roD, e); if (e.b) poss(T.fRoD[e.b], e); }
      poss(e.R.mf ? T.mf : T.smf, e); if (e.R.mf && e.b) poss(T.mfF[e.b], e);
      // ballon gagné : interception, violation ou faute offensive adverse ; la faute offensive compte aussi comme une faute provoquée
      if (e.to) for (const id of e.pl) { const o = g(id); o.bg++; if (e.to === 'fof') o.fp++; }
      if (e.R.ct) { T.ct++; const p = e.nums.map(n => parNum[n]).find(Boolean) || (!e.nums.length && !e.to && e.pl.length === 1 ? e.pl[0] : null); if (p) g(p).ct++; } }
    else if (e.b === 'D') { T.rd++; for (const id of e.pl) g(id).rd++; } else if (e.b === 'O') { T.roA.nb++; for (const id of e.pl) g(id).ro++; } else if (e.b === 'A') T.roD.nb++; }
  return T;
}
// addition de plusieurs matchs
export function somme(L) { const add = (a, b) => { for (const k in b) if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; else a[k] = add(a[k] || {}, b[k]); return a; };
  const T = L.reduce(add, {}); if (L.length) for (const id in T.J) T.J[id].mj = L.filter(x => x.J[id]).length; return T; }

// ----- à vérifier : clé stable (type, bouton, seconde de la vidéo), pour retenir « c'est normal » même après un nouvel import -----
export const TYPES = { tag: 'Tags non reconnus', tir: 'Deux résultats de tir', perte: 'Deux types de perte', vide: 'Actions sans résultat', nom: 'Actions sans joueur', noms: 'Deux prénoms sur une action', num: 'Contre ou passe : numéro à vérifier', suite: 'Rebonds offensifs sans action derrière', mt: 'Mi-temps', score: 'Score' };
export function aVerifier(m, L, J) {
  const out = [], nom = id => J.find(j => j.id === id)?.prenom || '?', num = n => J.filter(j => +j.num === n && j.num != null);
  const p = (k, e, msg, c) => out.push({ k, cle: e ? `${k}:${e.x.c}:${e.x.b}:${Math.round(e.s ?? e.i)}` : `${k}:${c ?? msg.slice(0, 60)}`, e, msg }), sansJ = {};
  for (const [t, n] of Object.entries(L.inconnus)) p('tag', null, `« ${t} » (${n} action${n > 1 ? 's' : ''}) : ni un bouton connu, ni le prénom d’un joueur`, t);
  for (const n of new Set(J.map(j => j.num).filter(x => x != null))) if (num(+n).length > 1) p('num', null, `Le numéro ${n} est donné à ${num(+n).map(j => j.prenom).join(' et ')}`);
  for (const e of L.E) { const R = e.R;
    if (e.c === 'R') { if (e.b !== 'A' && !e.pl.length) p('nom', e, 'Rebond sans joueur'); if (e.b !== 'D' && !(e.ap && e.ap.c === (e.b === 'O' ? 'A' : 'D'))) p('suite', e, e.b === 'O' ? 'Notre rebond offensif n’est pas suivi d’une action d’attaque' : 'Le rebond offensif adverse n’est pas suivi d’une action de défense'); if (e.pl.length > 1) p('noms', e, `${e.pl.map(nom).join(' et ')} : le rebond compte pour chacun`); continue; }
    if ((R.r2m || 0) + (R.r2r || 0) + (R.r3m || 0) + (R.r3r || 0) > 1) p('tir', e, 'Plusieurs résultats de tir sur la même action');
    if ((R.int || 0) + (R.vio || 0) + (R.fof || 0) > 1) p('perte', e, 'Plusieurs types de perte sur la même action');
    if (e.res === 'vid') p('vide', e, 'Ni tir, ni perte, ni faute');
    if (e.pl.length > 1) p('noms', e, `${e.pl.map(nom).join(' et ')} : l’action compte pour chacun`);
    if (!e.pl.length && (e.c === 'A' ? e.res !== 'vid' : R.int)) p('nom', e, e.c === 'A' ? 'Attaque sans joueur' : 'Interception sans joueur');
    if (R.pd || (R.ct && e.c === 'D')) { const q = R.pd ? 'Passe décisive' : 'Contre';
      if (!e.nums.length) { if (R.pd || e.pl.length !== 1 || e.to) p('num', e, `${q} sans numéro de maillot`); } else if (e.nums.length > 1) p('num', e, `${q} avec plusieurs numéros (${e.nums.join(', ')})`); else if (!num(e.nums[0]).length) sansJ[e.nums[0]] = (sansJ[e.nums[0]] || 0) + 1;
      else if (R.pd && e.pl.length === 1 && num(e.nums[0])[0].id === e.pl[0]) p('num', e, `${nom(e.pl[0])} est à la fois marqueur et passeur`);
      if (R.pd && !e.m2 && !e.m3) p('num', e, 'Passe décisive sans panier marqué'); }
    else if (e.nums.length) p('num', e, `Numéro ${e.nums.join(', ')} sans contre ni passe décisive`); }
  for (const [n, q] of Object.entries(sansJ)) p('num', null, `Le n° ${n} n’est donné à aucun joueur (${q} contre${q > 1 ? 's' : ''} ou passe${q > 1 ? 's' : ''}) : ajoutez-le dans la page Joueurs`, 'n' + n);
  if (L.E.length && L.periodes === 1) p('mt', null, 'Le changement de mi-temps n’est pas signalé : tout est compté en 1re mi-temps');
  const T = calc(L, J); if (m.nous != null && m.eux != null && (T.att.pts !== +m.nous || T.def.pts !== +m.eux)) p('score', null, `Points notés : ${T.att.pts} - ${T.def.pts}. Score du match : ${+m.nous} - ${+m.eux}`);
  return out.map(x => ({ ...x, ok: !!m.normal?.[x.cle] }));
}
