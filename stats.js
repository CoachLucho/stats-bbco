// Moteur de calcul : CSV Donkidunk -> statistiques match -> agrégats saison
export const ROLES = {
  r2m: '2 pts marqué', r2r: '2 pts raté', r3m: '3 pts marqué', r3r: '3 pts raté', perte: 'Perte de balle',
  faute: 'Faute', lf1m: 'LF1 marqué', lf1r: 'LF1 raté', lf2m: 'LF2 marqué', lf2r: 'LF2 raté', lf3m: 'LF3 marqué', lf3r: 'LF3 raté',
  adv0: '0 pt (vide / 2e chance)', adv1: '1 pt 2e chance', adv2: '2 pts 2e chance', adv3: '3 pts 2e chance',
  to: 'Type de perte', sysA: "Système d'attaque", sysD: 'Système de défense',
  pd: 'Passe décisive', ct: 'Contre', num: 'Numéro de maillot (passeur ou contreur)', ign: 'Ignorer'
};
export const DEFAULT_ROLES = {
  '2pts Marqué': 'r2m', '2pts Raté': 'r2r', '3pts Marqué': 'r3m', '3pts Raté': 'r3r', 'Perte de balle': 'perte',
  'Faute': 'faute', 'LF1 Marqué': 'lf1m', 'LF1 Raté': 'lf1r', 'LF2 Marqué': 'lf2m', 'LF2 Raté': 'lf2r', 'LF3 Marqué': 'lf3m', 'LF3 Raté': 'lf3r',
  '0pts': 'adv0', '1pts': 'adv1', '2pts': 'adv2', '3pts': 'adv3',
  'Arrêt / Départ': 'to', 'Autre': 'to', 'Faute offensive': 'to', 'Dribble': 'to', 'Transmition': 'to',
  'Over': 'sysA', 'Away': 'sysA', 'Opposite': 'sysA', 'Chin': 'sysA', 'Early': 'sysA', '4': 'sysA', 'Côté': 'sysA', 'Fond': 'sysA',
  '1-3-1': 'sysD', 'passe décisive': 'pd', 'contre': 'ct', 'à montrer': 'ign'
};
export const BOUTONS_JEU = ['Jeu placé', 'Transition', 'Surnombre'];
export const PHASES = ['P1', 'P2', 'P3', 'PF'];
export const CODES = ['A1', 'A2', 'A3', 'A4', 'A5', 'R1', 'R2', 'R3', 'R4', 'R5', '1/2 F', 'F'];
export const CODES_COUPE = ['T1', 'T2', 'T3', 'T4', 'T5', '1/8', '1/4', '1/2', 'F'];
// clé de tri : date si connue, sinon ordre phase / journée
export const cle = m => m.date ? m.date : `0-${m.competition === 'COUPE' ? 9 : PHASES.indexOf(m.phase)}-${String(Math.max(0, (m.competition === 'COUPE' ? CODES_COUPE : CODES).indexOf(m.code))).padStart(2, '0')}`;
export const tri = (a, b) => cle(a).localeCompare(cle(b));

// ---------- CSV ----------
export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const lines = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';') { row.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) lines.push(row); row = []; }
    else f += ch;
  }
  row.push(f); if (row.some(x => x !== '')) lines.push(row);
  const head = lines[0].map(s => s.trim());
  const cols = head.slice(2);
  const events = lines.slice(1).map(r => ({ c: r[0].trim(), b: r[1].trim(), t: cols.filter((c, k) => String(r[k + 2]).trim() === '1') }));
  return { cols, events };
}
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export { norm };

// rôle d'une colonne : config des tags + alias des joueurs
// valeur propre d'un objet rangé par nom de tag (jamais « constructor », « __proto__ »… hérités) ; seulement un texte
export const propre = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) && typeof o[k] === 'string' ? o[k] : undefined;
// rôles des tags d'un match, sans prototype (un tag nommé « constructor » ne trouve jamais un rôle hérité) ; seulement des textes (ou null)
export const rolesSurs = r => Object.assign(Object.create(null), Object.fromEntries(Object.entries(r && typeof r === 'object' ? r : {}).filter(([, v]) => typeof v === 'string' || v === null)));
export function roleOf(col, cfg, joueurs) {
  const r = propre(cfg.roles, col) || propre(DEFAULT_ROLES, col);
  if (r) return r;
  if (/fautes?\s*off/i.test(col)) return 'to'; // « Faute offensive » (et ses variantes d'écriture) : type de perte adverse
  const n = norm(col);
  const j = joueurs.find(j => (j.alias || []).some(a => norm(a) === n));
  if (j) return 'j:' + j.id;
  // passe décisive, contre, et numéro de maillot du passeur ou du contreur (« 7 », « n°7 », « #7 »)
  if (/^(PASSES?DECISIVES?|ASSISTS?|PD)$/.test(n)) return 'pd'; if (/^(CONTRES?|BLOCKS?|CT)$/.test(n)) return 'ct';
  return /^(n\s*°?|#)?\s*\d{1,2}$/i.test(col.trim()) ? 'num' : null;
}

// ---------- passes décisives et contres (v1.5.4) ----------
// Une action peut porter deux joueurs : le marqueur est tagué par son nom, le passeur (ou le contreur) par son NUMÉRO DE MAILLOT.
// numéro → joueur : d'abord la feuille de match (numéros de ce match), sinon les numéros de l'effectif gardés à l'import (m.nums)
export const joueurNum = (m, n) => (Array.isArray(m.officiel?.joueurs) ? m.officiel.joueurs : []).find(p => p && p.id && p.num != null && +p.num === n)?.id || propre(m.nums, String(n)) || null;
// lecture d'une action : { quoi: 'pd' | 'ct' | '', nums, sys } ; une passe compte en attaque, un contre en défense.
// Un système d'attaque peut s'appeler comme un numéro (« 4 ») : sur une passe ou un contre sans autre numéro, ce tag est le numéro du joueur.
export function passeContre(e, roles) {
  const T = Array.isArray(e?.t) ? e.t : [], a = r => T.some(t => propre(roles, t) === r), quoi = e?.c === 'Attaque' && a('pd') ? 'pd' : e?.c === 'Défense' && a('ct') ? 'ct' : '';
  const n = t => +(/\d+/.exec(t) || [])[0]; let nums = [...new Set(T.filter(t => propre(roles, t) === 'num').map(n))], sys = T.filter(t => propre(roles, t) === 'sysA');
  if (quoi && !nums.length) { const i = sys.findIndex(t => /^\d{1,2}$/.test(t)); if (i >= 0) { nums = [n(sys[i])]; sys = sys.filter((_, k) => k !== i); } }
  return { quoi, nums, sys };
}
const nomsDe = (e, roles) => [...new Set(e.t.map(t => propre(roles, t)).filter(r => r?.startsWith('j:')).map(r => r.slice(2)))];
// joueur du contre ou de la passe : son numéro ; pour un contre sans numéro ni perte, le seul joueur nommé sur l'action
function auteurPC(m, e, roles, x) { if (x.nums.length) return joueurNum(m, x.nums[0]); const J = nomsDe(e, roles); return x.quoi === 'ct' && J.length === 1 && !e.t.some(t => ['perte', 'to'].includes(propre(roles, t))) ? J[0] : null; }
// contrôles : { i, type: 'passe', msg } pour une action, { type: 'numero', n, nb, msg } pour un numéro inconnu
export function controlesPC(m) {
  const roles = rolesSurs(m.roles), out = [], inc = {}; if (!Array.isArray(m.events)) return out;
  m.events.forEach((e, i) => { if (!e || !Array.isArray(e.t)) return; const x = passeContre(e, roles), p = msg => out.push({ i, type: 'passe', msg });
    if (!x.quoi) { if (e.t.some(t => propre(roles, t) === 'num') && !e.t.some(t => ['pd', 'ct'].includes(propre(roles, t)))) p(`Numéro ${x.nums.join(', ')} sans passe décisive ni contre`); return; }
    const q = x.quoi === 'pd' ? 'Passe décisive' : 'Contre', id = auteurPC(m, e, roles, x);
    if (x.nums.length > 1) p(`${q} avec plusieurs numéros (${x.nums.join(', ')}) : seul le premier compte`);
    else if (!x.nums.length && !id) p(`${q} sans numéro de maillot`); else if (!id) inc[x.nums[0]] = (inc[x.nums[0]] || 0) + 1;
    if (x.quoi === 'pd') { if (!e.t.some(t => ['r2m', 'r3m'].includes(propre(roles, t)))) p('Passe décisive sans panier marqué'); const J = nomsDe(e, roles); if (id && J.length === 1 && J[0] === id) p('Le même joueur est marqueur et passeur'); } });
  for (const [n, nb] of Object.entries(inc)) out.push({ type: 'numero', n: +n, nb, msg: `Le n° ${n} n’est donné à aucun joueur sur ce match (${nb} passe${nb > 1 ? 's' : ''} ou contre${nb > 1 ? 's' : ''})` });
  return out;
}

// ---------- contrôles sur les événements ----------
export function controles(events, roles) {
  roles = rolesSurs(roles); if (!Array.isArray(events)) return [];
  const has = (e, r) => e.t.some(x => roles[x] === r);
  const out = [];
  events.forEach((e, i) => {
    if (!e || !Array.isArray(e.t)) return;
    if (e.c === 'Attaque' || e.c === 'Défense') {
      const tirsRates = (has(e, 'r2r') ? 1 : 0) + (has(e, 'r3r') ? 1 : 0), tirsMarques = (has(e, 'r2m') ? 1 : 0) + (has(e, 'r3m') ? 1 : 0);
      if (tirsRates + tirsMarques > 1) out.push({ i, type: 'tir', msg: 'Plusieurs résultats de tir sur la même possession' });
      if (has(e, 'perte') && !has(e, 'to')) out.push({ i, type: 'perteSansType', msg: 'Perte de balle sans type de perte' });
      const types = e.t.filter(x => roles[x] === 'to');
      if (types.length > 1) out.push({ i, type: 'deuxTypes', msg: `${types.length} types de perte sur la même action (${types.join(' + ')}) : un seul est possible` });
      if (!has(e, 'perte') && has(e, 'to')) out.push({ i, type: 'typeSansPerte', msg: 'Type de perte sans « Perte de balle » : perte ajoutée' });
    }
    // action qui doit avoir un joueur : tir, lancer franc ou balle perdue en attaque, ballon gagné en défense, rebond off/déf
    if (!e.t.some(x => roles[x]?.startsWith('j:'))) {
      const quoi = [];
      if (e.c === 'Attaque') { for (const x of e.t) if (['r2m', 'r2r', 'r3m', 'r3r', 'lf1m', 'lf1r', 'lf2m', 'lf2r', 'lf3m', 'lf3r', 'perte'].includes(roles[x])) quoi.push(x); }
      else if (e.c === 'Défense') { if (has(e, 'perte')) quoi.push('ballon gagné'); }
      else if (e.c === 'Rebond' && (e.b === 'Def' || e.b === 'Off')) quoi.push(e.b === 'Def' ? 'rebond défensif' : 'rebond offensif');
      if (quoi.length) out.push({ i, type: 'sansJoueur', msg: `Aucun joueur sur : ${quoi.join(', ')}` });
    }
    if (!e.t.length) out.push({ i, type: 'vide', msg: 'Événement sans aucun tag (compté comme possession vide)' });
  });
  return out;
}
// correction automatique : type de perte sans perte -> on ajoute la perte
export function autoCorrige(events, roles) {
  const perteCol = Object.keys(roles).find(k => roles[k] === 'perte') || 'Perte de balle';
  let n = 0;
  for (const e of events) if ((e.c === 'Attaque' || e.c === 'Défense') && !e.t.some(x => roles[x] === 'perte') && e.t.some(x => roles[x] === 'to')) { e.t.push(perteCol); n++; }
  return n;
}

// ---------- statistiques d'un match ----------
const Z = () => ({ m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, bg: 0, pb: 0, rd: 0, ro: 0, fp: 0, pd: 0, ct: 0 });
export const ptsOf = s => 2 * s.m2 + 3 * s.m3 + s.lfm;
// Éval (U18) : avec les fautes provoquées, sans les passes décisives ni les contres (choix de l'entraîneur, 27/12/2026 ; de la v1.5.4 à la v1.5.8 les fautes n'y étaient plus)
// matchs repris de l'Excel : note recalculée à la lecture, avec leurs points enregistrés
export function noteExcel(m) {
  const st = m?.stats, n = s => { if (s && s.ev != null && ['pts', 'fp', 'ro', 'rd', 'pb', 'bg', 'lfm', 'lfa', 'm2', 'm3', 'a2', 'a3'].every(k => s[k] != null)) { s.ev = s.pts - ptsOf(s) + evalOf(s); delete s.evb; } };
  if (st) { n(st.equipe); Object.values(st.joueurs || {}).forEach(n); } return m;
}
// Efficiency Rating (Eff) : avec les passes décisives et les contres, sans les fautes ; null si le match n'a pas ces deux boutons
export const erOf = s => s.pd == null || s.ct == null || s.ev == null ? null : s.ev - (s.fp || 0) + s.pd + s.ct;
// Dans les vues de saison, une seule note pour tous les matchs : l'éval, sauf si TOUS les matchs analysés ont les passes et les contres (alors Eff partout)
export const MODE = { er: false };
export function reglerER(ms) {
  const L = ms.filter(m => m.stats?.equipe?.ev != null); MODE.er = L.length > 0 && L.every(m => m.stats.equipe.er != null);
  for (const m of ms) for (const s of [m.stats?.equipe, ...Object.values(m.stats?.joueurs || {})]) { if (!s || (!MODE.er && s.evb === undefined)) continue; if (s.evb === undefined) s.evb = s.ev ?? null; s.ev = MODE.er ? s.er ?? null : s.evb; }
}
export const evalOf = s => ptsOf(s) + (s.fp || 0) + s.ro + s.rd - s.pb + s.bg + (s.lfm - s.lfa) + (s.m2 + s.m3 - s.a2 - s.a3);
function forme() { return { m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, to: 0, fautes: 0, poss: 0 }; }
function addShot(o, rr) {
  if (rr.r2m) { o.m2++; o.a2++; } if (rr.r2r) o.a2++; if (rr.r3m) { o.m3++; o.a3++; } if (rr.r3r) o.a3++;
  o.lfm += (rr.lf1m || 0) + (rr.lf2m || 0) + (rr.lf3m || 0);
  o.lfa += (rr.lf1m || 0) + (rr.lf2m || 0) + (rr.lf3m || 0) + (rr.lf1r || 0) + (rr.lf2r || 0) + (rr.lf3r || 0);
}
export const TIRS = ['m2', 'a2', 'm3', 'a3', 'lfm', 'lfa'];
export function statsMatch(m) {
  const roles = rolesSurs(m.roles), D = () => Object.create(null); // objets rangés par nom de tag ou de joueur : sans prototype (un tag « constructor » ne casse rien)
  const J = D(), eq = Z(), adv = Z(); let poss = 0, possDef = 0, roAdv = 0, pts2c = 0, ptsJR = 0, lfReb = 0;
  const att = D(), def = D(), attSys = D(), defSys = D(), toPB = D(), toBG = D(), toJ = D(), jpSans = forme(), play = forme(), defInd = D(), defZone = D();
  const ajoute = (g, rr, foul) => { addShot(g, rr); g.poss++; if (rr.perte) g.to++; g.fautes += foul; };
  const jl = id => (J[id] = J[id] || Z());
  for (const e of Array.isArray(m.events) ? m.events : []) { if (!e) continue;
    // pl : joueurs de l'action, chacun une seule fois (un joueur tagué sous deux noms Donkidunk ne compte pas double)
    const rr = {}, pl = [], sysA = [], sysD = [], tos = [];
    for (const t of Array.isArray(e.t) ? e.t : []) { const r = propre(roles, t); if (!r) continue; if (r.startsWith('j:')) { if (!pl.includes(r.slice(2))) pl.push(r.slice(2)); } else if (r === 'sysA') sysA.push(t); else if (r === 'sysD') sysD.push(t); else if (r === 'to') tos.push(t); else rr[r] = 1; }
    const pc = passeContre(e, roles); if (pc.quoi) { sysA.splice(0, sysA.length, ...pc.sys); eq[pc.quoi]++; const id = auteurPC(m, e, roles, pc); if (id) jl(id)[pc.quoi]++; }
    const foul = rr.faute || rr.lf1m || rr.lf1r || rr.lf2m || rr.lf2r || rr.lf3m || rr.lf3r ? 1 : 0;
    if (e.c === 'Attaque') {
      poss++;
      addShot(eq, rr); if (rr.perte) eq.pb++; eq.fp += foul; if (lfRebondable(rr)) lfReb++;
      for (const id of pl) { const s = jl(id); addShot(s, rr); if (rr.perte) s.pb++; s.fp += foul; }
      const f = att[e.b] = att[e.b] || forme(); addShot(f, rr); f.poss++; if (rr.perte) f.to++; f.fautes += foul;
      // systèmes d'attaque (plays) : seulement les tags de rôle « système d'attaque »
      for (const s of sysA) ajoute(attSys[s] = attSys[s] || forme(), rr, foul);
      if (sysA.length) ajoute(play, rr, foul); else if (e.b === 'Jeu placé') ajoute(jpSans, rr, foul);
      if (rr.perte) for (const t of tos) { toPB[t] = (toPB[t] || 0) + 1; for (const id of pl) { const o = toJ[id] = toJ[id] || { pb: D(), bg: D() }; o.pb[t] = (o.pb[t] || 0) + 1; } }
    } else if (e.c === 'Défense') {
      possDef++;
      // faute offensive adverse : toujours un ballon gagné (même sans le tag « Perte de balle »), et une faute provoquée (plus bas)
      if (tos.some(t => /fautes?\s*off/i.test(t))) rr.perte = 1;
      addShot(adv, rr); if (rr.perte) { adv.pb++; eq.bg++; } adv.fp += foul;
      for (const id of pl) { const s = jl(id); if (rr.perte) s.bg++; }
      // type de perte « Faute offensive » sur un ballon gagné : faute provoquée pour l'équipe et pour le joueur de l'action
      if (tos.some(t => /fautes?\s*off/i.test(t))) { eq.fp++; for (const id of pl) jl(id).fp++; }
      const f = def[e.b] = def[e.b] || forme(); addShot(f, rr); f.poss++; if (rr.perte) f.to++; f.fautes += foul;
      // défenses de zone : seulement les tags de rôle « système de défense » (ex. 1-3-1)
      for (const s of sysD) ajoute(defSys[s] = defSys[s] || forme(), rr, foul);
      // chaque forme de jeu adverse est séparée en défense de zone (1-3-1…) et individuelle (tout le reste)
      const part = sysD.length ? defZone : defInd; ajoute(part[e.b] = part[e.b] || forme(), rr, foul);
      if (rr.perte) for (const t of tos) { toBG[t] = (toBG[t] || 0) + 1; for (const id of pl) { const o = toJ[id] = toJ[id] || { pb: D(), bg: D() }; o.bg[t] = (o.bg[t] || 0) + 1; } }
      if (e.b !== 'Jeu placé') ptsJR += ptsOf({ ...Z(), ...countShot(rr) });
    } else if (e.c === 'Rebond') {
      if (e.b === 'Def') { eq.rd++; for (const id of pl) jl(id).rd++; }
      else if (e.b === 'Off') { eq.ro++; for (const id of pl) jl(id).ro++; }
      else { roAdv++; pts2c += rr.adv1 ? 1 : rr.adv2 ? 2 : rr.adv3 ? 3 : 0; }
    }
  }
  // corrections de points et de tirs reprises de l'Excel du match (onglet Récap) : écarts par joueur ;
  // le total équipe des tirs devient alors la somme des joueurs, comme dans l'Excel
  if (m.corrTirs) {
    for (const [id, c] of Object.entries(m.corrTirs)) { const s = jl(id); for (const k of TIRS) if (c[k]) s[k] = Math.max(0, s[k] + c[k]); }
    for (const k of TIRS) eq[k] = Object.values(J).reduce((a, s) => a + (s[k] || 0), 0);
  }
  // match sans bouton « passe décisive » (ou « contre ») dans Donkidunk : stat inconnue (–), pas zéro
  const suivi = Object.values(roles); for (const k of ['pd', 'ct']) if (!suivi.includes(k)) { eq[k] = null; for (const s of Object.values(J)) s[k] = null; }
  const off = m.officiel || {};
  const joueurs = D();
  const ids = new Set([...Object.keys(J), ...(m.presents || [])]);
  for (const id of ids) {
    const s = J[id] || { ...Z(), pd: eq.pd == null ? null : 0, ct: eq.ct == null ? null : 0 };
    const sec = m.minutesOK && m.minutes ? (m.minutes[id] ?? null) : null;
    joueurs[id] = { ...s, pts: ptsOf(s), ev: evalOf(s), sec }; joueurs[id].er = erOf(joueurs[id]);
  }
  const fpTags = eq.fp;
  if (off.fautesAdv != null) eq.fp = off.fautesAdv; // la feuille fait foi sur le total
  const ptsTags = ptsOf(eq), ptsAdvTags = ptsOf(adv);
  // rebonds offensifs possibles : nos tirs ratés (2 et 3 pts) + nos derniers lancers francs ratés (un rebond pris après un LF raté compte)
  const roDen = eq.a2 + eq.a3 - eq.m2 - eq.m3 + lfReb;
  // vidéo partielle (m.partiel : quart-temps filmés) : les possessions ne couvrent que la partie filmée. Les calculs par possession
  // (rendements, pour 100 possessions, fautes par possession…) prennent donc les points et les fautes notés dans les tags (ptsR, ptsAdvR, fpR) ;
  // le score affiché reste le score officiel (pts, ptsAdv).
  const partiel = !!m.partiel;
  const equipe = {
    ...eq, ptsTags, ptsAdvTags,
    pts: off.ptsNous ?? ptsTags, ptsAdv: off.ptsEux ?? ptsAdvTags,
    poss, possDef, roAdv, pts2c, ptsJR, fpTags, lfReb, roDen,
    rdPct: eq.rd + roAdv ? eq.rd / (eq.rd + roAdv) : null,
    roPct: roDen ? eq.ro / roDen : null
  };
  equipe.ptsR = partiel ? ptsTags : equipe.pts; equipe.ptsAdvR = partiel ? ptsAdvTags : equipe.ptsAdv; equipe.fpR = partiel ? fpTags : eq.fp;
  // Éval de l'équipe : points notés dans les tags, donc fautes provoquées de la même partie du match (en vidéo partielle, celles des quart-temps filmés)
  equipe.ev = ptsTags + equipe.fpR + eq.ro + eq.rd - eq.pb + eq.bg + (eq.lfm - eq.lfa) + (eq.m2 + eq.m3 - eq.a2 - eq.a3);
  equipe.er = erOf({ ...equipe, fp: equipe.fpR });
  return { joueurs, equipe, formes: { att, def, attSys, defSys, jpSans, play, defInd, defZone }, to: { pb: toPB, bg: toBG, j: toJ } };
}
function countShot(rr) { const o = Z(); addShot(o, rr); return o; }
// Lancer franc « rebondable » : le dernier lancer de la série, quand il est raté (un rebond offensif peut suivre).
// Les tags LF1, LF2, LF3 numérotent les lancers d'une série (LF1 = 1er lancer : il y en a un par faute, comme dans l'Excel
// « fautes provoquées = Faute + LF1M + LF1R ») : le dernier lancer est celui au plus grand numéro présent sur l'action.
// Hypothèses : une action ne porte qu'une série de lancers ; une série dont le dernier lancer est tagué à la fois marqué et raté
// compte pour un lancer raté ; une faute technique (lancer sans rebond) n'est pas reconnaissable et compte comme les autres.
export function lfRebondable(rr) {
  const n = rr.lf3m || rr.lf3r ? 3 : rr.lf2m || rr.lf2r ? 2 : rr.lf1m || rr.lf1r ? 1 : 0;
  return n ? !!rr['lf' + n + 'r'] : false;
}

// points pour les calculs par possession : ceux de la partie filmée en vidéo partielle (ptsR), sinon le score officiel
export const ptsRend = e => e.ptsR ?? e.pts, ptsAdvRend = e => e.ptsAdvR ?? e.ptsAdv, fpRend = e => e.fpR ?? e.fp;
export const rendOffM = e => e && e.poss ? ptsRend(e) / e.poss : null;
export const rendDefM = e => { const p = e && (e.possDef || e.poss); return p ? ptsAdvRend(e) / p : null; };
// dénominateurs des % de rebonds d'un match : comptés (statsMatch), sinon retrouvés à partir du % (matchs repris de l'Excel)
export const denRD = e => e.roAdv != null && e.rd != null ? e.rd + e.roAdv : e.rdPct > 0 && e.rd != null ? e.rd / e.rdPct : null;
export const denRO = e => e.roDen != null ? e.roDen : e.roPct > 0 && e.ro != null ? e.ro / e.roPct : null;

// ---------- saison ----------
export const SUMK = ['m2', 'a2', 'm3', 'a3', 'lfm', 'lfa', 'bg', 'pb', 'rd', 'ro', 'fp', 'pd', 'ct'];
// une valeur compte si elle est connue ; un tir réussi ne compte que si les tentatives sont connues (sinon les % seraient faussés).
// Les matchs « feuille » (sans CSV) n'ont que les tirs réussis : leurs points comptent, pas leurs tirs.
const PAIRE = { m2: 'a2', m3: 'a3', lfm: 'lfa' };
const connu = (s, k) => s[PAIRE[k] || k] != null && s[k] != null;
const complet = s => s.a2 != null && s.rd != null && s.pb != null;
// a joué : présent au match, sauf s'il n'a aucune action notée et que ses minutes valent 0 ou sont inconnues (pas entré en jeu : même règle qu'en NM3)
export const aJoue = s => !!s && (s.sec > 0 || (s.pts || 0) > 0 || SUMK.some(k => (s[k] || 0) > 0));
export function aggJoueur(matchs, id) {
  const tot = Z(), nk = Z(), evT = Z(); let n = 0, nMin = 0, sec = 0, pts = 0, nEv = 0; const lignes = [];
  const effN = {}, effD = {}; const addE = (k, v, t) => { effN[k] = (effN[k] || 0) + v; effD[k] = (effD[k] || 0) + t; }; // efficacité : stat ÷ minutes des matchs où les deux sont connues
  for (const m of matchs) {
    const s = m.stats && m.stats.joueurs && m.stats.joueurs[id];
    if (!aJoue(s)) continue;
    n++; SUMK.forEach(k => { if (connu(s, k)) { tot[k] += s[k] || 0; nk[k]++; } });
    pts += s.pts ?? ptsOf(s);
    if (complet(s) && (!MODE.er || s.er != null)) { nEv++; SUMK.forEach(k => evT[k] += s[k] || 0); }
    if (s.sec != null) { nMin++; sec += s.sec; }
    if (s.sec > 0) { SUMK.forEach(k => { if (connu(s, k)) addE(k, s[k] || 0, s.sec); }); addE('pts', s.pts ?? ptsOf(s), s.sec); if (s.ev != null) addE('ev', s.ev, s.sec); }
    lignes.push({ m, s });
  }
  const avg = {}; SUMK.forEach(k => avg[k] = nk[k] ? tot[k] / nk[k] : (n ? null : 0));
  return { n, nk, tot, avg, pts: n ? pts / n : 0, ptsTot: pts, ev: nEv ? (evalOf(evT) + (MODE.er ? evT.pd + evT.ct - evT.fp : 0)) / nEv : (n ? null : 0), nEv, effN, effD, sec: nMin ? sec / nMin : null, nMin, lignes };
}
export function aggEquipe(matchs) {
  const n = matchs.length; const tot = Z(), nk = Z(); let pts = 0, ptsAdv = 0, ptsP = 0, ptsAdvP = 0, poss = 0, possDef = 0, nPoss = 0, v = 0, d = 0, ev = 0, nEv = 0;
  const jr = [], c2 = [], advJR = [], adv2c = [];
  // % de rebonds : totaux de la période (RD ÷ (RD + RO adverses), RO ÷ rebonds offensifs possibles), pas une moyenne des % de chaque match
  let rdN = 0, rdD = 0, roN = 0, roD = 0, bgS = 0, pbS = 0;
  for (const m of matchs) {
    const e = m.stats.equipe; SUMK.forEach(k => { if (connu(e, k)) { tot[k] += e[k] || 0; nk[k]++; } });
    pts += e.pts; ptsAdv += e.ptsAdv;
    // rendements : seulement les matchs dont les possessions sont connues et non nulles (un match à 0 possession ne gonfle pas le rendement)
    if (e.poss) { nPoss++; ptsP += ptsRend(e); ptsAdvP += ptsAdvRend(e); poss += e.poss; possDef += e.possDef || e.poss; }
    if (e.ev != null) { nEv++; ev += e.ev; }
    if (e.rdPct != null) { const dn = denRD(e); if (dn) { rdN += e.rd; rdD += dn; } }
    if (e.roPct != null) { const dn = denRO(e); if (dn) { roN += e.ro; roD += dn; } }
    // part des encaissés sur jeu rapide / en 2e chance : mêmes matchs en haut et en bas de la division
    if (e.ptsJR != null) { jr.push(e.ptsJR); advJR.push(ptsAdvRend(e)); } if (e.pts2c != null) { c2.push(e.pts2c); adv2c.push(ptsAdvRend(e)); }
    // BG / TO : seulement les matchs où les deux sont connus
    if (e.bg != null && e.pb != null) { bgS += e.bg; pbS += e.pb; }
    if (e.pts > e.ptsAdv) v++; else if (e.pts < e.ptsAdv) d++;
  }
  const avg = {}; SUMK.forEach(k => avg[k] = nk[k] ? tot[k] / nk[k] : (n ? null : 0));
  // pour 100 possessions : seulement les matchs dont les possessions sont connues (marqués et stats offensives / possessions ;
  // encaissés / possessions adverses) ; vidéo partielle : points et fautes de la partie filmée
  const p100 = {}; { const sP = Z(), nP = Z(); let pO = 0, pD = 0, pM = 0, pA = 0, jrA = 0, c2A = 0, pDjr = 0, pDc2 = 0, evS = 0, pEv = 0, aJR = 0, a2c = 0;
    for (const m of matchs) { const e = m.stats.equipe; if (!e.poss) continue; const pd = e.possDef || e.poss;
      SUMK.forEach(k => { if (connu(e, k)) { sP[k] += (k === 'fp' ? fpRend(e) : e[k]) || 0; nP[k] += e.poss; } });
      pO += e.poss; pD += pd; pM += ptsRend(e); pA += ptsAdvRend(e);
      if (e.ptsJR != null) { jrA += e.ptsJR; aJR += ptsAdvRend(e); pDjr += pd; } if (e.pts2c != null) { c2A += e.pts2c; a2c += ptsAdvRend(e); pDc2 += pd; } if (e.ev != null) { evS += e.ev; pEv += e.poss; } }
    SUMK.forEach(k => p100[k] = nP[k] ? 100 * sP[k] / nP[k] : null);
    p100.pts = pO ? 100 * pM / pO : null; p100.ptsAdv = pD ? 100 * pA / pD : null; p100.ptsJR = pDjr ? 100 * jrA / pDjr : null; p100.pts2c = pDc2 ? 100 * c2A / pDc2 : null; p100.ev = pEv ? 100 * evS / pEv : null;
    p100.ptsAdvJR = pDjr ? 100 * aJR / pDjr : null; p100.ptsAdv2c = pDc2 ? 100 * a2c / pDc2 : null; }
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  // pertes par possession : seulement sur les matchs où les deux sont connus
  let pbP = 0, pbD = 0; for (const m of matchs) { const e = m.stats.equipe; if (e.poss && e.pb != null) { pbP += e.pb; pbD += e.poss; } }
  return {
    n, nk, v, d, tot, avg, pts: n ? pts / n : 0, ptsAdv: n ? ptsAdv / n : 0, poss: nPoss ? poss / nPoss : (n ? null : 0),
    rendOff: poss ? ptsP / poss : null, rendDef: possDef ? ptsAdvP / possDef : null,
    pbPoss: pbD ? pbP / pbD : null, bgPb: pbS ? bgS / pbS : null,
    rdPct: rdD ? rdN / rdD : null, roPct: roD ? roN / roD : null, ptsJR: mean(jr), pts2c: mean(c2), ptsAdvJR: mean(advJR), ptsAdv2c: mean(adv2c),
    ev: nEv ? ev / nEv : (n ? null : 0), nEv, nPoss, nJR: jr.length, n2c: c2.length, p100
  };
}
// cumul des formes de jeu / systèmes sur plusieurs matchs (ceux qui ont le détail des événements)
export function aggFormes(matchs) {
  const ms = matchs.filter(m => m.stats?.formes && m.source !== 'excel');
  const D = () => Object.create(null); // rangés par nom de forme de jeu ou de système : sans prototype
  const out = { att: D(), def: D(), attSys: D(), defSys: D(), defInd: D(), defZone: D(), jpSans: {}, play: {}, n: ms.length, poss: 0, possDef: 0, ms };
  for (const m of ms) {
    out.poss += m.stats.equipe.poss || 0; out.possDef += m.stats.equipe.possDef || m.stats.equipe.poss || 0;
    for (const g of ['jpSans', 'play']) for (const x in m.stats.formes[g] || {}) out[g][x] = (out[g][x] || 0) + (m.stats.formes[g][x] || 0);
    for (const g of ['att', 'def', 'attSys', 'defSys', 'defInd', 'defZone']) for (const [k, f] of Object.entries(m.stats.formes[g] || {})) {
      const o = out[g][k] || (out[g][k] = {}); for (const x in f) o[x] = (o[x] || 0) + (f[x] || 0);
    }
  }
  return out;
}
// regroupements des systèmes d'attaque (modifiables plus tard dans la configuration)
export const GROUPES_SYS = { 'Touche': ['Fond', 'Côté'], 'Pick and roll': ['Early', 'Over', 'Away'], 'Cross screen big': ['Opposite', 'Chin'] };
const somme = fs => { const t = {}; for (const f of fs) for (const x in f) t[x] = (t[x] || 0) + (f[x] || 0); return t; };
// arbre des formes de jeu : lignes principales, avec leurs sous-lignes (enfants) dépliables
export function arbreFormes(F, def) {
  const base = (def ? F.def : F.att) || {}; if (!Object.keys(base).length) return [];
  const keys = Object.keys(base).sort((a, b) => a === 'Jeu placé' ? -1 : b === 'Jeu placé' ? 1 : base[b].poss - base[a].poss);
  return keys.map(k => {
    let enfants = [];
    if (def) { if (F.defZone?.[k]?.poss) enfants = [['Individuelle', F.defInd?.[k]], ['Zone', F.defZone[k]]]; }
    else if (k === 'Jeu placé') enfants = [['Pas de play', F.jpSans], ['Play', F.play]];
    enfants = enfants.filter(([, f]) => f?.poss).map(([l, f]) => ({ k: l, f }));
    return { k, f: base[k], enfants };
  });
}
export function arbreSys(obj, groupes) {
  obj = obj || {}; const pris = new Set(), out = [];
  for (const [g, membres] of Object.entries(groupes || {})) {
    const enfants = membres.filter(k => obj[k]?.poss).map(k => ({ k, f: obj[k] })).sort((a, b) => b.f.poss - a.f.poss);
    if (!enfants.length) continue; enfants.forEach(e => pris.add(e.k));
    out.push({ k: g, f: somme(enfants.map(e => e.f)), enfants });
  }
  for (const k of Object.keys(obj)) if (!pris.has(k)) out.push({ k, f: obj[k], enfants: [] });
  return out.sort((a, b) => b.f.poss - a.f.poss);
}
export const progression = (avant, apres) => (avant == null || apres == null || avant === 0) ? null : (apres - avant) / Math.abs(avant);
