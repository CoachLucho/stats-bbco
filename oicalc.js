// ===== U13M Espoir : calcul des statistiques à partir des actions Donkidunk =====
// Attaque et Défense : une action = une possession (aussi après un rebond offensif, comme en U18).
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export { norm };
export const FORMES = [['S', 'Surnombre'], ['T', 'Transition'], ['J', 'Jeu placé']];
const ROLE = { '2PTSMARQUE': 'r2m', '2PTSRATE': 'r2r', '3PTSMARQUE': 'r3m', '3PTSRATE': 'r3r', LF1MARQUE: 'l1m', LF1RATE: 'l1r', LF2MARQUE: 'l2m', LF2RATE: 'l2r', LF3MARQUE: 'l3m', LF3RATE: 'l3r', FAUTE: 'fte',
  CONTRE: 'ct', PASSEDECISIVE: 'pd', INTERCEPTION: 'int', VIOLATION: 'vio', FAUTEOFFENSIVE: 'fof', FAUTESOFFENSIVES: 'fof', FAUTEOFF: 'fof', MAINFORTE: 'mf' };
// sens d'un tag : résultat, numéro de maillot (4 à 15…) ou prénom d'un joueur
export function sens(tag, J) { const k = norm(tag); if (ROLE[k]) return { r: ROLE[k] }; if (/^\d{1,2}$/.test(k)) return { n: +k };
  const j = J.find(j => [j.prenom, j.donki].some(x => x && norm(x) === k)) || J.find(j => norm((j.prenom || '') + (j.nom || '')) === k); if (j) return { j: j.id };
  // « par + prénom » (auteur choisi dans l'appli), ou numéro suivi du début du prénom (« numéro + 2 ou 3 lettres ») : le prénom décide, le numéro peut changer d'un match à l'autre
  const q = /^(?:\d{1,2}|PAR)([A-Z]{2,})$/.exec(k); if (q) { const x = J.find(j => [j.prenom, j.donki].some(x => x && norm(x) === q[1])); if (x) return { q: x.id }; const a = l => J.filter(j => [j.prenom, j.donki].some(x => x && norm(x).startsWith(l))), L = [a(q[1]), a(q[1].slice(0, 2))].find(l => l.length === 1); return L ? { q: L[0].id } : null; }
  return null; }
export const camp = c => { const k = norm(c); return k === 'ATTAQUE' ? 'A' : k === 'DEFENSE' ? 'D' : k === 'REBOND' ? 'R' : /^(PERIODE|CINQ|5|REPERE|GROUPE|ROTATION)/.test(k) ? 'P' : ''; };
// ----- les cinq (demande du coach, 28/12/2026) : 10 joueurs, deux cinq fixes, puis des rotations sur les 4 dernières minutes -----
// repère posé dans Donkidunk : « 5 n°1 », « 5 n°2 », « Rotation », ou « new » = changement de mi-temps
export const GROUPES = [['1', '5 n° 1'], ['2', '5 n° 2'], ['R', 'Rotations']];
function repere(x) { for (const t of [x.b, ...(x.t || [])]) { const k = norm(t); if (/MITEMPS|PERIODE|PROLONG|^MT|^NEW$/.test(k)) return 'mt'; if (/ROTA|MELANGE|DERNIERES/.test(k)) return 'R';
    if (/^(LE)?(1ER|PREMIER)|^(5|CINQ|GROUPE|EQUIPE)*(N|NO|NUMERO)?(1|A)$/.test(k)) return '1'; if (/^(LE)?(2E|2ND|DEUXIEME|SECOND)|^(5|CINQ|GROUPE|EQUIPE)*(N|NO|NUMERO)?(2|B)$/.test(k)) return '2'; }
  return /^PERIODE/.test(norm(x.c)) ? 'mt' : ''; }
// sans bouton par cinq : cinq « new » dans un match du TIC = 4', 8', mi-temps, 2', 6'
const PLAN = [[1, '1'], [1, '2'], [1, '1'], [2, '1'], [2, '2'], [2, 'R']];
// proposition des deux cinq : chaque joueur va là où il a le plus d'actions notées (hors rotations) ; les cinq validés au match d'avant départagent les cas serrés
export function proposer(L, J, avant) { const n = {}; for (const e of L.E) if (e.g === '1' || e.g === '2') for (const id of new Set([...e.pl, ...e.qui])) (n[id] = n[id] || [0, 0])[+e.g - 1]++;
  const Q = J.filter(j => !j.renfort || n[j.id]).map(j => { const [a, b] = n[j.id] = n[j.id] || [0, 0]; return { id: j.id, v: a - b + (avant?.[1]?.includes(j.id) ? 1.5 : avant?.[2]?.includes(j.id) ? -1.5 : 0) }; }).sort((x, y) => y.v - x.v);
  const k = Math.min(5, Math.ceil(Q.length / 2)), ids = l => l.map(x => x.id); return { 1: ids(Q.slice(0, k)), 2: ids(Q.slice(Math.max(k, Q.length - 5)).reverse()), 0: ids(Q.slice(k, Math.max(k, Q.length - 5))), n }; }
// part du match regardée : 0 = tout, 1 ou 2 = mi-temps, « g1 » = un cinq, « s3 » = une séquence
export const dans = (e, per) => !per || (typeof per === 'number' ? e.per === per : per[0] === 'g' ? e.g === per.slice(1) : e.seq === +per.slice(1));
export const forme = b => { const k = norm(b); return k === 'SURNOMBRE' ? 'S' : k === 'TRANSITION' ? 'T' : k === 'JEUPLACE' ? 'J' : ''; };
const Z = () => ({ n: 0, pts: 0, m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, pb: 0, int: 0, vio: 0, fof: 0, fp: 0, pan: 0, fau: 0, rat: 0, per: 0, vid: 0 });
const ZJ = () => ({ pts: 0, m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, ro: 0, rd: 0, pd: 0, ct: 0, bg: 0, pb: 0, fp: 0 });
const tirs = (o, e) => { o.pts += e.pts; o.m2 += e.m2; o.a2 += e.a2; o.m3 += e.m3; o.a3 += e.a3; o.lfm += e.lfm; o.lfa += e.lfa; };
const poss = (o, e) => { o.n++; tirs(o, e); if (e.to) { o.pb++; o[e.to]++; } o.fp += e.fp; o[e.res]++; };
export const evalJ = s => s.pts + s.ro + s.rd + s.pd + s.ct + s.bg - s.pb - (s.a2 - s.m2) - (s.a3 - s.m3) - (s.lfa - s.lfm);

// lecture de chaque action, avec la mi-temps ; « période / new » en tout début de match ne compte pas comme un changement
export const cleE = e => `${e.x.c}:${e.x.b}:${Math.round(e.s ?? e.i)}`;
// découpage corrigé par l'entraîneur (dec : [{ a (1re action), s (moment), per, g }]) : il passe avant les repères de Donkidunk
export const passages = L => { const P = []; for (const e of L.E) { let p = P.at(-1); if (!p || p.seq !== e.seq) P.push(p = { a: cleE(e), s: e.s ?? e.i, per: e.per, g: e.g || '', seq: e.seq, i: e.i }); } return P; };
function decouper(out, dec) { const D = dec.map((d, n) => { let k = n ? out.findIndex(e => cleE(e) === d.a) : 0; if (k < 0) k = out.findIndex(e => (e.s ?? e.i) >= d.s - .05); return { ...d, k: k < 0 ? out.length : k }; }).sort((a, b) => a.k - b.k); let n = 0, seq = 0, c = '';
  out.forEach((e, k) => { while (n < D.length - 1 && D[n + 1].k <= k) n++; e.per = D[n].per; e.g = D[n].g || ''; e.seq = c === e.per + e.g ? seq : (c = e.per + e.g, ++seq); }); return Math.max(1, ...out.map(e => e.per)); }
export function lire(events, J, liens, tic, dec) {
  const out = [], inconnus = {}; let per = 1, vu = false;
  const deb = (events || []).findIndex(x => /^[ADR]$/.test(camp(x.c))), RP = (events || []).map((x, i) => camp(x.c) === 'P' ? [repere(x), i > deb] : null), nomme = RP.some(r => r && /^[12R]$/.test(r[0])), news = RP.filter(r => r && r[0] === 'mt' && r[1]).length;
  const auto = !!tic && !nomme && news >= 5; let g = nomme || auto ? '1' : '', seq = 0, nw = 0, cle = '';
  (events || []).forEach((x, i) => { const c = camp(x.c); if (c === 'P') { const r = RP[i][0]; if (!r) inconnus[x.c + ' › ' + x.b] = (inconnus[x.c + ' › ' + x.b] || 0) + 1; else if (r !== 'mt') g = r; else if (vu) { if (auto) [per, g] = PLAN[++nw] || [nw - 3, '']; else per++; } return; }
    const R = {}, pl = [], nums = [], qui = [], hors = []; for (const t of x.t || []) { const s = sens(t, J); if (!s) { inconnus[t] = (inconnus[t] || 0) + 1; hors.push(t); continue; } if (s.r) R[s.r] = 1; else if (s.j) { if (!pl.includes(s.j)) pl.push(s.j); } else if (s.q) { if (!qui.includes(s.q)) qui.push(s.q); } else if (!nums.includes(s.n)) nums.push(s.n); }
    const b = c === 'R' ? { OFF: 'O', DEF: 'D', OFFADV: 'A' }[norm(x.b)] || '' : c && forme(x.b);
    if (!b) { inconnus[x.c + ' › ' + x.b] = (inconnus[x.c + ' › ' + x.b] || 0) + 1; return; } vu = true;
    const lfm = (R.l1m || 0) + (R.l2m || 0) + (R.l3m || 0), lfa = lfm + (R.l1r || 0) + (R.l2r || 0) + (R.l3r || 0), m2 = R.r2m || 0, m3 = R.r3m || 0, to = R.int ? 'int' : R.vio ? 'vio' : R.fof ? 'fof' : '';
    const der = R.l3m || R.l3r ? R.l3r : R.l2m || R.l2r ? R.l2r : R.l1r; // dernier lancer franc raté : un rebond est possible
    const fp = R.fte || lfa ? 1 : 0;
    out.push({ i, x, c, b, R, pl, nums, qui, hors, per, g, seq: cle === per + g ? seq : (cle = per + g, ++seq), s: x.s, m2, m3, a2: m2 || R.r2r ? 1 : 0, a3: m3 || R.r3r ? 1 : 0, lfm, lfa, pts: 2 * m2 + 3 * m3 + lfm, to, fp, lfr: der ? 1 : 0,
      res: to ? 'per' : m2 || m3 ? 'pan' : fp ? 'fau' : R.r2r || R.r3r ? 'rat' : 'vid' }); });
  const main = !!dec?.length && !!out.length; if (main) per = decouper(out, dec);
  for (let p = 1; p <= per; p++) enchainer(out.filter(e => e.per === p), liens);
  return { E: out, inconnus, periodes: per, cinq: main ? out.some(e => e.g) : !!(nomme || auto), news: tic && !nomme && !main ? news : 0 };
}
// ----- enchaînement des actions d'une mi-temps, avec la logique du jeu plutôt que le seul ordre des clics (règles du coach, 26/12/2026) -----
// Possessions (attaque et défense) d'un côté, rebonds de l'autre. Chaque rebond est rattaché au tir raté qui le précède dans le jeu, même s'il a été
// cliqué un peu trop tôt ou un peu trop tard ; l'action d'avant ou d'après se lit ensuite de possession en possession.
// e.pre : possession d'avant ; e.reb : rebond pris sur ce tir raté ; e.tir : tir raté d'un rebond ; e.av / e.ap : action montrée avant un surnombre / après un rebond offensif
// Décalage de clic accepté, d'après les réglages du panneau (27/12/2026) : Surnombre et Transition se cliquent à la FIN de l'action, Jeu placé au DÉBUT, le rebond et
// l'action qui le suit au même moment. Un rebond ne peut donc être cliqué qu'une ou deux secondes du mauvais côté d'une action, pas plus.
const PROCHE = 2, rate = e => e.lfa ? !!e.lfr : !e.to && !e.m2 && !e.m3 && !!(e.R.r2r || e.R.r3r); // le dernier tir ou lancer est raté : un rebond est possible
const CIBLE = { O: 'A', D: 'D', A: 'D' }, SUITE = { O: 'A', D: 'A', A: 'D' }; // rebond : camp du tir raté, camp de l'action qui suit
function enchainer(L, liens) {
  L.forEach((e, k) => { e.k = k; e.pre = e.reb = e.tir = e.av = e.ap = e.force = e.prop = e.choix = null; });
  const P = L.filter(e => e.c !== 'R'), R = L.filter(e => e.c === 'R'), garde = e => e.res === 'vid' || (e.res === 'fau' && !e.lfa); // ballon sorti ou faute sans lancer : la même équipe garde le ballon
  // deux clics inversés : « attaque, attaque, défense, défense » à moins de 8 s, sans rebond offensif ni faute pour l'expliquer
  for (let i = 1; i < P.length - 1; i++) { const [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2]], dt = c.s - b.s;
    if (a.c === b.c && c.c !== b.c && (!d || d.c === c.c) && dt > 0 && dt <= PROCHE && !garde(a) && !(d && garde(c))
      && !R.some(r => (r.b === 'O' || r.b === 'A') && CIBLE[r.b] === a.c && r.k > a.k && r.k <= c.k + 1) && !(d && R.some(r => (r.b === 'O' || r.b === 'A') && CIBLE[r.b] === c.c && r.k > b.k && r.k < d.k))) { P[i] = c; P[i + 1] = b; i++; } }
  P.forEach((e, i) => { e.o = i; e.pre = P[i - 1] || null; });
  // chaque rebond va au tir raté le plus vraisemblable : la possession d'avant, sinon l'avant-dernière ou la suivante si les clics sont proches
  // (les rebonds gardent leur ordre et un tir raté n'a qu'un rebond : on garde l'ensemble de rattachements le plus simple)
  let voies = new Map([[-1, { v: 0, l: [] }]]);
  for (const r of R) { const q = P.filter(e => e.k < r.k).reduce((m, e) => Math.max(m, e.o), -1), C = [];
    for (const [i, base] of [[q, 0], [q - 1, 3], [q + 1, 3]]) { const e = P[i]; if (!e || e.c !== CIBLE[r.b] || !rate(e)) continue;
      const ecart = i === q ? 0 : i < q ? Math.abs(r.s - P[q].s) : Math.abs(e.s - r.s); if (i === q || ecart <= (i < q ? (P[q].b === 'J' ? 2 : 1) : (e.b === 'J' ? 1 : 2))) C.push([i, base + ecart / 10 + (P[i + 1] && P[i + 1].c === SUITE[r.b] ? 0 : 6)]); }
    const suite = new Map(), mets = (i, v, l) => { if (!suite.has(i) || suite.get(i).v > v) suite.set(i, { v, l }); };
    for (const [d, { v, l }] of voies) { mets(d, v + 20, l); for (const [i, c] of C) if (i > d) mets(i, v + c, [...l, [r, P[i]]]); }
    voies = suite; }
  for (const [r, e] of [...voies.values()].reduce((x, y) => y.v < x.v ? y : x).l) { r.tir = e; e.reb = r; }
  for (const r of R) { const n = r.tir ? P[r.tir.o + 1] : P.find(e => e.k > r.k); r.ap = n && n.c === SUITE[r.b] ? n : null; }
  // rebond sans tir raté retrouvé, noté entre deux possessions : il explique quand même la suivante
  for (const e of P) { const a = e.pre; e.libre = a && !a.reb ? R.filter(r => !r.tir && r.k > a.k && r.k < e.k && SUITE[r.b] === e.c).pop() || null : null; const x = a?.reb || e.libre; e.av = x && SUITE[x.b] === e.c ? x : a; }
  // action d'avant choisie par l'entraîneur dans « À vérifier » : elle passe avant la déduction
  if (liens) for (const e of P) { const v = liens['av:' + cleE(e)]; if (v) { e.choix = L.find(x => x !== e && cleE(x) === v) || null; if (e.choix) e.av = e.choix; } }
  for (const e of P) if (sansRien(e)) e.av = e.pre.av; // action montrée avant : celle d'avant l'action sans tir ni perte
  // rebond offensif sans action derrière : lien choisi par l'entraîneur, sinon les actions proches du bon camp sont proposées dans « À vérifier »
  const pris = new Set(R.map(r => r.ap).filter(Boolean));
  for (const r of R) if (r.b !== 'D' && !r.ap) { const v = liens?.[cleE(r)], a = v && P.find(e => cleE(e) === v && e.c === SUITE[r.b]);
    if (a) { r.ap = a; a.force = a.av = r; pris.add(a); continue; }
    // l'action qui suit est notée dans le mauvais camp (aucun joueur, cliquée au même moment que le rebond) : l'appli propose de la changer de camp
    r.camp = P.find(e => e.c !== SUITE[r.b] && e !== r.tir && !e.pl.length && !e.hors.length && e.k > r.k - 2 && Math.abs(e.s - r.s) <= PROCHE && e.res !== 'per') || null;
    r.prop = P.filter(e => e.c === SUITE[r.b] && e !== r.tir && !pris.has(e) && e.s - r.s <= 14 && r.s - e.s <= PROCHE).sort((x, y) => Math.abs(x.s - r.s) - Math.abs(y.s - r.s)).slice(0, 2); }
}
// ce qui s'est passé juste avant une action (en attaque : la nôtre ; en défense : celle de l'adversaire)
export const CAUSES = {
  A: { rd: 'Rebond défensif', int: 'Interception', vio: 'Violation adverse', fof: 'Faute offensive adverse', pan: 'Panier encaissé', ro: 'Rebond offensif', rat: 'Tir adverse raté, rebond non noté', fau: 'Faute', deb: 'Début de période', aut: 'Action d’avant pas claire' },
  D: { rat: 'Rebond défensif adverse', int: 'Ballon intercepté', vio: 'Notre violation', fof: 'Notre faute offensive', pan: 'Panier marqué', ro: 'Rebond offensif adverse', fau: 'Faute', deb: 'Début de période', aut: 'Action d’avant pas claire' } };
// pas comptées dans « ce qui se passe juste avant » (demande du coach, 27/12/2026) : actions d'avant pas claires, tant qu'il ne les a pas réglées dans « À vérifier »
export const HORS = { A: ['aut', 'rat'], D: ['aut'] };
// Attaque : on regarde la dernière défense. Tir marqué, ou dernier lancer marqué = panier encaissé ; perte = ballon gagné ; tir ou dernier lancer raté = on va chercher le rebond.
// Défense : même chose avec notre dernière attaque ; notre tir raté sans rebond offensif de notre part = forcément un rebond défensif adverse, même s'il n'est pas tagué.
// Même équipe deux fois de suite : la première a fini sur une faute sans lancer = « Faute » ; la première n'a eu ni tir ni perte = on remonte à ce qu'il y avait avant elle (règle du coach, 27/12/2026).
const sansRien = e => !!e.pre && !e.choix && !e.force && !e.libre && e.pre.c === e.c && e.pre.res === 'vid';
export function cause(e, vus = new Set()) { if (vus.has(e)) return 'aut'; vus.add(e); if (e.choix) { const x = e.choix; // choisie à la main
    if (x.c === 'R') return SUITE[x.b] !== e.c ? 'aut' : x.b === 'D' ? 'rd' : 'ro';
    if (x.c === e.c) return rate(x) ? 'ro' : x.res === 'vid' ? cause(x, vus) : x.res === 'fau' ? 'fau' : 'aut'; if (x.res === 'per') return x.to; if (rate(x)) return e.c === 'A' ? 'rd' : 'rat'; return x.m2 || x.m3 || x.lfa ? 'pan' : x.res === 'fau' ? 'fau' : 'aut'; }
  const a = e.pre; if (!a) return 'deb';
  const r = e.force || a.reb || e.libre; if (r && SUITE[r.b] === e.c) return r.b === 'D' ? 'rd' : 'ro';
  if (a.c === e.c) return a.res === 'vid' ? cause(a, vus) : a.res === 'fau' && !a.lfa ? 'fau' : 'aut'; // même camp deux fois de suite sans rebond offensif : sinon, un oubli
  if (r) return 'aut'; // rebond offensif noté, mais l'action qui devait suivre manque
  if (a.res === 'per') return a.to; if (rate(a)) return 'rat'; return a.m2 || a.m3 || a.lfa ? 'pan' : 'aut'; }

export function calc(L, J, per = 0) {
  const T = { matchs: 1, att: Z(), def: Z(), fa: { S: Z(), T: Z(), J: Z() }, fd: { S: Z(), T: Z(), J: Z() }, avA: { S: {}, T: {}, J: {} }, avD: { S: {}, T: {}, J: {} }, roA: { nb: 0, ...Z() }, roD: { nb: 0, ...Z() }, fRoA: { S: Z(), T: Z(), J: Z() }, fRoD: { S: Z(), T: Z(), J: Z() }, mf: Z(), mfT: Z(), mfP: Z(), smf: Z(), mfF: { S: Z(), T: Z(), J: Z() }, jf: { S: {}, T: {}, J: {} }, rd: 0, lfrA: 0, lfrD: 0, ct: 0, pd: 0, J: {} };
  const parNum = Object.fromEntries(J.filter(j => j.num != null).map(j => [+j.num, j.id])), g = id => (T.J[id] = T.J[id] || ZJ());
  for (const e of L.E) { if (!dans(e, per)) continue;
    if (e.c === 'A') { poss(T.att, e); if (e.b) poss(T.fa[e.b], e); T.lfrA += e.lfr; if (e.b) { const k = cause(e), q = T.avA[e.b]; poss(q[k] = q[k] || Z(), e); }
      for (const id of e.pl) { const o = g(id); tirs(o, e); if (e.to) o.pb++; o.fp += e.fp; if (e.b) { const q = T.jf[e.b]; poss(q[id] = q[id] || Z(), e); } }
      if (e.R.pd) { T.pd++; const p = e.qui[0] || e.nums.map(n => parNum[n]).find(Boolean); if (p) g(p).pd++; } }
    else if (e.c === 'D') { poss(T.def, e); if (e.b) poss(T.fd[e.b], e); T.lfrD += e.lfr; if (e.b) { const k = cause(e), q = T.avD[e.b]; poss(q[k] = q[k] || Z(), e); }
      // drive main forte : avec « passe décisive », le drive a créé la passe et le tir est celui d'un coéquipier (mfP) ; sinon le driveur finit lui-même (mfT)
      if (e.R.mf) poss(e.R.pd ? T.mfP : T.mfT, e);
      poss(e.R.mf ? T.mf : T.smf, e); if (e.R.mf && e.b) poss(T.mfF[e.b], e);
      // ballon gagné : interception, violation ou faute offensive adverse ; la faute offensive compte aussi comme une faute provoquée
      if (e.to) for (const id of e.pl) { const o = g(id); o.bg++; if (e.to === 'fof') o.fp++; }
      if (e.R.ct) { T.ct++; const p = e.qui[0] || e.nums.map(n => parNum[n]).find(Boolean) || (!e.nums.length && !e.hors.length && !e.to && e.pl.length === 1 ? e.pl[0] : null); if (p) g(p).ct++; } }
    else if (e.b === 'D') { T.rd++; for (const id of e.pl) g(id).rd++; } else { const O = e.b === 'O', q = O ? T.roA : T.roD; q.nb++; if (O) for (const id of e.pl) g(id).ro++; if (e.ap) { poss(q, e.ap); if (e.ap.b) poss((O ? T.fRoA : T.fRoD)[e.ap.b], e.ap); } } }
  return T;
}
// addition de plusieurs matchs
export function somme(L) { const add = (a, b) => { for (const k in b) if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; else a[k] = add(a[k] || {}, b[k]); return a; };
  const T = L.reduce(add, {}); if (L.length) for (const id in T.J) T.J[id].mj = L.filter(x => x.J[id]).length; return T; }

// ----- à vérifier : clé stable (type, bouton, seconde de la vidéo), pour retenir « c'est normal » même après un nouvel import -----
export const TYPES = { tag: 'Tags non reconnus', tir: 'Deux résultats de tir', perte: 'Types de perte', nom: 'Actions sans joueur', noms: 'Deux prénoms sur une action', num: 'Contre ou passe : numéro à vérifier', suite: 'Rebonds offensifs sans action derrière', avant: 'Action d’avant à vérifier', mt: 'Mi-temps et cinq', score: 'Score' };
// tag qui ressemble à un prénom (lettres seulement) : on peut créer le joueur
export const prenomTag = t => !t.includes('›') && /^\p{L}[\p{L} '’-]{2,}$/u.test(t.trim());
export function aVerifier(m, L, J) {
  const out = [], nom = id => J.find(j => j.id === id)?.prenom || '?', num = n => J.filter(j => +j.num === n && j.num != null);
  const p = (k, e, msg, c, plus) => out.push({ ...plus, k, cle: e ? `${k}:${e.x.c}:${e.x.b}:${Math.round(e.s ?? e.i)}` : `${k}:${c ?? msg.slice(0, 60)}`, e, msg }), sansJ = {};
  for (const [t, n] of Object.entries(L.inconnus)) p('tag', null, `« ${t} » (${n} action${n > 1 ? 's' : ''}) : ni un bouton connu, ni le prénom d’un joueur${prenomTag(t) ? '. Joueur en plus ? Créez-le : il aura ses propres stats' : ''}`, t);
  for (const n of new Set(J.map(j => j.num).filter(x => x != null))) if (num(+n).length > 1) p('num', null, `Le numéro ${n} est donné à ${num(+n).map(j => j.prenom).join(' et ')}`);
  // une seule tâche par problème : l'action d'avant n'est pas redemandée quand elle dépend déjà d'un autre point de la liste
  const camps = new Set(L.E.map(e => e.camp).filter(Boolean)), type = e => e.c === 'D' && e.pl.length && !e.to && !e.R.ct, deja = e => camps.has(e) || !!e.pre && (camps.has(e.pre) || type(e.pre) || (e.pre.reb && e.pre.reb.b !== 'D' && !e.pre.reb.ap));
  for (const e of L.E) { const R = e.R;
    if (e.c === 'R') { if (e.b !== 'A' && !e.pl.length && !e.hors.length) p('nom', e, 'Rebond sans joueur'); if (e.b !== 'D' && !e.ap) p('suite', e, e.b === 'O' ? 'Notre rebond offensif n’est pas suivi d’une action d’attaque' : 'Le rebond offensif adverse n’est pas suivi d’une action de défense'); if (e.pl.length > 1) p('noms', e, `${e.pl.map(nom).join(' et ')} : le rebond compte pour chacun`); continue; }
    if ((R.r2m || 0) + (R.r2r || 0) + (R.r3m || 0) + (R.r3r || 0) > 1) p('tir', e, 'Plusieurs résultats de tir sur la même action');
    if ((R.int || 0) + (R.vio || 0) + (R.fof || 0) > 1) p('perte', e, 'Plusieurs types de perte sur la même action');
    { const c = e.choix || deja(e) || sansRien(e) ? '' : cause(e), a = e.pre, At = e.c === 'A', av = (msg, oubli) => p('avant', e, msg, null, { oubli });
      if (c === 'rat' && At) av(`${a.lfa ? 'Dernier lancer franc adverse' : 'Tir adverse'} raté, puis notre attaque : le rebond défensif n’est pas noté`, 'D');
      else if (c === 'aut') { if (a.c === e.c) rate(a) ? av(`${At ? 'Deux attaques' : 'Deux défenses'} de suite après un tir raté : rebond offensif${At ? '' : ' adverse'} oublié ?`, At ? 'O' : 'A') : av(`${At ? 'Deux attaques' : 'Deux défenses'} de suite : il manque sûrement une ${At ? 'défense' : 'attaque'} entre les deux`);
        else av(a.reb ? 'Un rebond offensif est noté, mais pas l’action qui l’a suivi' : a.res === 'fau' ? `Une faute ${At ? 'en défense' : 'en attaque'} sans lancer franc, puis le ballon change de camp` : `Une ${At ? 'défense' : 'attaque'} sans tir ni perte, puis le ballon change de camp`); } }
    if (type(e)) p('perte', e, `${e.pl.map(nom).join(' et ')} : ballon gagné sans le type (interception, violation ou faute offensive)`);
    if (e.pl.length > 1) p('noms', e, `${e.pl.map(nom).join(' et ')} : l’action compte pour chacun`);
    if (!e.pl.length && !e.hors.length && !camps.has(e) && (e.c === 'A' ? e.res !== 'vid' : R.int)) p('nom', e, e.c === 'A' ? 'Attaque sans joueur' : 'Interception sans joueur');
    // passe décisive en défense : celle de l'adversaire, sans numéro de maillot
    const pd = R.pd && e.c === 'A';
    if (e.qui.length || e.hors.length) { if (e.qui.length > 1) p('num', e, `${pd ? 'Passe décisive' : 'Contre'} : plusieurs joueurs (${e.qui.map(nom).join(', ')})`); else if (pd && e.pl.length === 1 && e.qui[0] === e.pl[0]) p('num', e, `${nom(e.pl[0])} est à la fois marqueur et passeur`); }
    else if (pd || (R.ct && e.c === 'D')) { const q = pd ? 'Passe décisive' : 'Contre';
      if (!e.nums.length) { if (pd || e.pl.length !== 1 || e.to) p('num', e, `${q} sans numéro de maillot`); } else if (e.nums.length > 1) p('num', e, `${q} avec plusieurs numéros (${e.nums.join(', ')})`); else if (!num(e.nums[0]).length) sansJ[e.nums[0]] = (sansJ[e.nums[0]] || 0) + 1;
      else if (pd && e.pl.length === 1 && num(e.nums[0])[0].id === e.pl[0]) p('num', e, `${nom(e.pl[0])} est à la fois marqueur et passeur`);
      if (pd && !e.m2 && !e.m3) p('num', e, 'Passe décisive sans panier marqué'); }
    else if (e.nums.length && !R.pd) p('num', e, `Numéro ${e.nums.join(', ')} sans contre ni passe décisive`); }
  for (const [n, q] of Object.entries(sansJ)) p('num', null, `Le n° ${n} n’est donné à aucun joueur (${q} contre${q > 1 ? 's' : ''} ou passe${q > 1 ? 's' : ''}) : ajoutez-le dans Réglages, Effectif`, 'n' + n);
  if (L.news === 3 || L.news === 4) p('mt', null, `${L.news} repères « new » : il en faut 1 (mi-temps), ou 5 pour les stats par cinq (4 min, 8 min, mi-temps, 2 min, 6 min)`);
  if (L.E.length && L.periodes === 1 && m.p) p('mt', null, 'Le changement de mi-temps n’est pas signalé : tout est compté en 1re mi-temps');
  const T = calc(L, J); if (m.nous != null && m.eux != null && (T.att.pts !== +m.nous || T.def.pts !== +m.eux)) p('score', null, `Points notés : ${T.att.pts} - ${T.def.pts}. Score du match : ${+m.nous} - ${+m.eux}`);
  return out.map(x => ({ ...x, ok: !!m.normal?.[x.cle] }));
}
