// ===== U13M Espoir : corriger, ajouter ou supprimer une action dans l'appli (même principe que les événements U18) =====
// Une action corrigée garde sa version d'origine (av), une action ajoutée est marquée (aj), une action supprimée est notée dans m.suppr :
// un nouvel import du même .dnk remet ces corrections, sauf si l'action a été changée entre-temps dans Donkidunk (le fichier passe alors avant).
import { sens, camp, forme, cleE, passages, GROUPES } from './oicalc.js';
const ROLES = { r2m: '2pts Marqué', r2r: '2pts Raté', r3m: '3pts Marqué', r3r: '3pts Raté', l1m: 'LF1 Marqué', l1r: 'LF1 Raté', l2m: 'LF2 Marqué', l2r: 'LF2 Raté', l3m: 'LF3 Marqué', l3r: 'LF3 Raté', fte: 'Faute', int: 'Interception', vio: 'Violation', fof: 'Fautes offensives', pd: 'passe décisive', ct: 'contre', mf: 'main forte' };
const LIB = { r2m: '2 pts marqué', r2r: '2 pts raté', r3m: '3 pts marqué', r3r: '3 pts raté', l1m: 'LF1 marqué', l1r: 'LF1 raté', l2m: 'LF2 marqué', l2r: 'LF2 raté', l3m: 'LF3 marqué', l3r: 'LF3 raté', fte: 'Faute', int: 'Interception', vio: 'Violation', fof: 'Faute offensive', pd: 'Passe décisive', ct: 'Contre', mf: 'Main forte' };
const TIRS = ['r2m', 'r2r', 'r3m', 'r3r'], LFS = ['l1m', 'l1r', 'l2m', 'l2r', 'l3m', 'l3r'], TO = ['int', 'vio', 'fof'];
// tags qui s'excluent : un seul résultat de tir, un seul type de perte, un lancer ne peut pas être marqué et raté
const EXCLUS = [TIRS, TO, ['l1m', 'l1r'], ['l2m', 'l2r'], ['l3m', 'l3r']];
const CATS = [['A', 'Attaque'], ['D', 'Défense'], ['R', 'Rebond']], BTS = { A: [['S', 'Surnombre'], ['T', 'Transition'], ['J', 'Jeu placé']], R: [['O', 'Off'], ['D', 'Def'], ['A', 'Off adv']] }; BTS.D = BTS.A;
const LB = { O: 'Offensif', D: 'Défensif', A: 'Offensif adverse' };
const temps = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lireTemps = t => { const m = /^(?:(\d+)[:h])?(\d{1,3})[:.]([0-5]?\d)$/.exec(t.trim()); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : null; };
const btR = b => ({ OFF: 'O', DEF: 'D', OFFADV: 'A' })[String(b || '').toUpperCase().replace(/[^A-Z]/g, '')] || '';
// remet une action à sa place selon le moment de la vidéo
export function placer(L, x) { const k = L.findIndex(y => y.s > x.s); return k < 0 ? [...L, x] : [...L.slice(0, k), x, ...L.slice(k)]; }

export function ouvrir({ m, i, def, reb, J, esc, toast, garder, couper }) {
  const JV = J.filter(j => !j.renfort || !m.p || (m.actions[i]?.t || []).some(t => sens(t, J)?.j === j.id)); // un renfort n'est pas proposé dans un match du TIC
  const old = i >= 0 ? m.actions[i] : null, dlg = document.getElementById('dlg'), se = t => sens(t, J) || {}, csv = !!m.csv;
  const c0 = old ? camp(old.c) : def?.c || 'A', a = { c: 'ADR'.includes(c0) && c0 ? c0 : 'A', b: old ? (c0 === 'R' ? btR(old.b) : forme(old.b)) : def?.b || 'J', t: [...(old?.t || [])], s: old ? old.s : def?.s ?? null };
  if (!BTS[a.c].some(([k]) => k === a.b)) a.b = BTS[a.c][0][0];
  const tous = m.actions.flatMap(x => x.t || []), nomR = r => tous.find(t => se(t).r === r) || ROLES[r], nomJ = j => tous.find(t => se(t).j === j.id) || j.donki || j.prenom;
  const plus = [...new Set(tous.filter(t => !sens(t, J)))]; // joueur en plus, ou tag inconnu
  const auteur = (t, j) => { const s = se(t); return s.q === j.id || (s.n != null && j.num != null && s.n === +j.num); }, estAut = t => se(t).q != null || se(t).n != null;
  const has = r => a.t.some(t => se(t).r === r), ote = f => { a.t = a.t.filter(t => !f(t)); };
  const role = r => { const on = has(r), g = EXCLUS.find(x => x.includes(r)) || [r]; ote(t => g.includes(se(t).r)); if (!on) a.t.push(nomR(r)); if (on && (r === 'pd' || r === 'ct')) ote(estAut); };
  const chip = (k, v, l, on) => `<button type="button" class="chip ${on ? 'on' : ''}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
  const rs = L => L.map(r => chip('r', r, LIB[r], has(r))).join(''), js = () => JV.map(j => chip('j', j.id, j.prenom || '?', a.t.some(t => se(t).j === j.id))).join(''), as = r => JV.map(j => chip('a', r + '|' + j.id, j.prenom || '?', has(r) && a.t.some(t => auteur(t, j)))).join('');
  let heure = a.s != null ? temps(a.s) : '';
  const draw = () => {
    const G = a.c === 'R' ? [['Joueur', js()]] : a.c === 'A' ? [['Joueur', js()], ['Tir', rs(TIRS)], ['Faute et lancers francs', rs(['fte', ...LFS])], ['Balle perdue', rs(TO)], ['Passe décisive de', rs(['pd']) + as('pd')]]
      : [['Tir adverse', rs(TIRS)], ['Faute et lancers francs', rs(['fte', ...LFS])], ['Ballon gagné', rs(TO)], ['Joueur qui gagne le ballon', js()], ['Contre de', rs(['ct']) + as('ct')], ['Drive et passe adverses', rs(['mf', 'pd'])]];
    const vus = a.c === 'R' ? [] : a.c === 'A' ? [...TIRS, 'fte', ...LFS, ...TO, 'pd'] : [...TIRS, 'fte', ...LFS, ...TO, 'ct', 'mf', 'pd'], ar = a.c === 'A' ? 'pd' : a.c === 'D' ? 'ct' : '';
    const reste = [...new Set([...a.t.filter(t => { const s = sens(t, J); return !s || (s.r ? !vus.includes(s.r) : estAut(t) ? !(ar && has(ar) && J.some(j => auteur(t, j))) : false); }), ...plus])];
    if (reste.length) G.push(['Joueur en plus et autres tags', reste.map(t => chip('t', t, t, a.t.includes(t))).join('')]);
    const y = dlg.querySelector('.oe-c')?.scrollTop || 0;
    dlg.innerHTML = `<div class="oe"><h3>${old ? 'Modifier l’action' : 'Nouvelle action'}</h3><div class="oe-c"><div class="oe-s">${CATS.map(([k, l]) => chip('c', k, l, a.c === k)).join('')}</div><div class="oe-s">${BTS[a.c].map(([k, l]) => chip('b', k, a.c === 'R' ? LB[k] : l, a.b === k)).join('')}</div>
      ${csv ? '' : `<label class="oe-t">Moment de la vidéo <input id="oe-s" inputmode="text" autocomplete="off" placeholder="12:34" value="${esc(heure)}"></label>`}
      ${G.map(([t, h]) => `<p>${t}</p><div class="chips">${h}</div>`).join('')}${old && couper ? '<p>Mi-temps et cinq</p><button type="button" class="ghost oe-l" id="oe-cut">Nouvelle mi-temps ou nouveau cinq à partir d’ici</button>' : ''}</div>
      <div class="oe-b"><button type="button" class="oi-b" id="oe-ok">Valider</button><button type="button" class="ghost" id="oe-x">Annuler</button>${old && !csv ? '<button type="button" class="ghost" id="oe-d">Supprimer</button>' : ''}</div></div>`;
    dlg.querySelector('.oe-c').scrollTop = y;
    dlg.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const { k, v } = b.dataset; if (k === 'c') { if (a.c !== v) { const r = (v === 'R') !== (a.c === 'R'); a.c = v; if (r) a.b = v === 'R' ? 'O' : 'J'; } } else if (k === 'b') a.b = v; else if (k === 'r') role(v);
      else if (k === 'j') { const on = a.t.some(t => se(t).j === v); ote(t => se(t).j != null); if (!on) a.t.push(nomJ(J.find(j => j.id === v))); }
      else if (k === 'a') { const [r, id] = v.split('|'), j = J.find(x => x.id === id), on = has(r) && a.t.some(t => auteur(t, j)); ote(estAut); if (!on) { if (!has(r)) a.t.push(nomR(r)); a.t.push('par ' + j.prenom); } }
      else if (a.t.includes(v)) ote(t => t === v); else a.t.push(v);
      draw(); });
    const h = dlg.querySelector('#oe-s'); if (h) h.oninput = () => { heure = h.value; };
    dlg.querySelector('#oe-x').onclick = () => dlg.close();
    dlg.querySelector('#oe-ok').onclick = valider; const ct = dlg.querySelector('#oe-cut'); if (ct) ct.onclick = () => couper(i);
    const d = dlg.querySelector('#oe-d'); if (d) d.onclick = () => { if (!confirm('Supprimer cette action ?')) return; const o = old.av || old; garder({ ...m, actions: m.actions.filter((_, k) => k !== i), ...(old.aj ? {} : { suppr: [...(m.suppr || []), { c: o.c, b: o.b, t: o.t || [], s: o.s }] }) }); dlg.close(); toast('Action supprimée'); };
  };
  const valider = () => {
    let s = a.s; if (!csv && (!old || heure !== temps(a.s))) { s = lireTemps(heure); if (s == null) { toast('Indiquez le moment de la vidéo, par exemple 12:34'); dlg.querySelector('#oe-s').focus(); return; } }
    const c = m.actions.find(x => camp(x.c) === a.c)?.c || CATS.find(x => x[0] === a.c)[1], bt = x => a.c === 'R' ? btR(x.b) : forme(x.b), b = m.actions.find(x => camp(x.c) === a.c && bt(x) === a.b)?.b || BTS[a.c].find(x => x[0] === a.b)[1];
    const x = { c, b, t: a.t, ...(s == null ? {} : { s }) };
    if (old && x.c === old.c && x.b === old.b && x.s === old.s && JSON.stringify(x.t) === JSON.stringify(old.t || [])) { dlg.close(); return; }
    if (!old || old.aj) x.aj = 1; else x.av = old.av || { c: old.c, b: old.b, t: old.t || [], ...(old.s == null ? {} : { s: old.s }) };
    const L = !old ? placer(m.actions, x) : x.s === old.s ? m.actions.map((y, k) => k === i ? x : y) : placer(m.actions.filter((_, k) => k !== i), x);
    const cle = (y, k) => cleE({ x: y, s: y.s, i: k }), n = cle(x, i), liens = old ? suivre(m.liens, cle(old, i), n) : { ...m.liens }; if (!old && reb) liens[reb] = n;
    garder({ ...m, actions: L, ...(Object.keys(liens).length || m.liens ? { liens } : {}) }); dlg.close(); toast(old ? 'Action modifiée' : 'Action ajoutée');
  };
  draw(); if (!dlg.open) dlg.showModal();
}

const btDe = (x, c) => c === 'R' ? btR(x.b) : forme(x.b);
// noms de catégorie et de bouton comme dans le fichier du match
const noms = (m, c, b) => ({ c: m.actions.find(x => camp(x.c) === c)?.c || CATS.find(x => x[0] === c)[1], b: m.actions.find(x => camp(x.c) === c && btDe(x, c) === b)?.b || BTS[c].find(x => x[0] === b)[1] });
// un choix de l'entraîneur suit l'action quand sa catégorie, son bouton ou son moment change
const suivre = (liens, o, n) => Object.fromEntries(Object.entries(liens || {}).map(([k, v]) => [k === o ? n : k === 'av:' + o ? 'av:' + n : k, v === o ? n : v]));
// rebond oublié : ajouté au bon moment, avec celui qui l'a pris
export function ajouterRebond(m, b, s, j, J) { const t = j ? [m.actions.flatMap(x => x.t || []).find(t => sens(t, J)?.j === j.id) || j.donki || j.prenom] : [], x = { ...noms(m, 'R', b), t, s, aj: 1 }; const k = m.actions.findIndex(y => y.s >= s && camp(y.c) !== 'P' && y.s > s - .05); return { ...m, actions: k < 0 ? [...m.actions, x] : [...m.actions.slice(0, k), x, ...m.actions.slice(k)] }; }
// change une action de camp (attaque ↔ défense), en gardant sa version d'origine
export function changerCamp(m, i) { const o = m.actions[i], v = camp(o.c) === 'A' ? 'D' : 'A', c = m.actions.find(x => camp(x.c) === v)?.c || CATS.find(x => x[0] === v)[1];
  const x = { ...o, c, ...(o.aj ? {} : { av: o.av || { c: o.c, b: o.b, t: o.t || [], ...(o.s == null ? {} : { s: o.s }) } }) }; const cle = y => cleE({ x: y, s: y.s, i }); return { ...m, actions: m.actions.map((y, k) => k === i ? x : y), ...(m.liens ? { liens: suivre(m.liens, cle(o), cle(x)) } : {}) }; }
// nouvel import du même match : remet les corrections faites dans l'appli
export function recaler(events, m) {
  const A = m.actions || [], S = m.suppr || [], N = A.filter(x => x.av || x.aj).length + S.length; if (!N) return { events, n: 0, perdues: 0, suppr: [] };
  const K = x => [x.c, x.b, x.s, [...(x.t || [])].sort().join('|')].join('~'), dispo = new Map(); events.forEach(x => { const k = K(x); dispo.set(k, (dispo.get(k) || 0) + 1); });
  const orig = [...A.filter(x => !x.aj).map(x => x.av || x), ...S];
  if (events.some(x => x.s == null) || orig.filter(x => dispo.has(K(x))).length < orig.length / 2) return { events, n: 0, perdues: N, suppr: [] }; // autre match, ou CSV
  let L = [...events], n = 0, perdues = 0; const suppr = [], prend = o => { const k = L.findIndex(x => !x.av && !x.aj && K(x) === K(o)); if (k < 0) { perdues++; return false; } L.splice(k, 1); n++; return true; };
  for (const o of S) if (prend(o)) suppr.push(o);
  for (const x of A) if (x.av && prend(x.av)) L = placer(L, x);
  for (const x of A) if (x.aj) { if (L.some(y => y.c === x.c && y.b === x.b && Math.abs(y.s - x.s) <= 3)) perdues++; else { L = placer(L, x); n++; } }
  return { events: L, n, perdues, suppr };
}
// Import « drives et passes seulement » (demandes du coach, 01/01/2027) : le fichier n'apporte que les tags oubliés, « main forte » (défense) et
// « passe décisive » (attaque, avec le numéro du passeur ; défense, sans numéro). Tout le reste du match garde ce qui a été corrigé dans l'appli.
export function ajouterTags(events, m, J) {
  const role = t => sens(t, J)?.r, aut = t => { const s = sens(t, J); return s ? s.n != null || s.q != null : /^\d{1,2}\s?\p{L}{2,}$/u.test(t.trim()); }, /* passeur : numéro, ou numéro et début du prénom */ a = (t, r) => (t || []).some(x => role(x) === r), signe = t => (t || []).some(aut), panier = t => a(t, 'r2m') || a(t, 'r3m');
  const att = x => camp(x.c) === 'A', cle = x => [...(x.t || [])].filter(t => !(role(t) === 'mf' || role(t) === 'pd' || (att(x) && aut(t)))).sort().join('|');
  const A = m.actions || [], S = m.suppr || [], O = [...A.map((x, k) => ({ o: x.av || x, k, aj: x.aj })), ...S.map((o, q) => ({ o, q }))], F = events.filter(x => /^[ADR]$/.test(camp(x.c))), lie = new Map(), pris = new Set();
  // chaque action du fichier retrouve la sienne : même moment et mêmes tags, puis même moment, puis même contenu à 3 secondes près
  const passe = f => { for (const x of F) { if (lie.has(x)) continue; const C = O.filter(y => !pris.has(y) && f(x, y)).sort((y, z) => Math.abs(y.o.s - x.s) - Math.abs(z.o.s - x.s)); if (C[0]) { lie.set(x, C[0]); pris.add(C[0]); } } }, ici = (x, y) => Math.abs(y.o.s - x.s) <= .05;
  if (!m.csv && events.every(x => x.s != null)) passe((x, y) => !y.aj && x.c === y.o.c && x.b === y.o.b && ici(x, y) && cle(x) === cle(y.o));
  if (lie.size < O.length / 2) return { autre: true };
  passe((x, y) => !y.aj && x.c === y.o.c && ici(x, y)); passe((x, y) => x.c === y.o.c && x.b === y.o.b && cle(x) === cle(y.o) && Math.abs(y.o.s - x.s) <= 3);
  // tags du fichier qui manquent à une action (o : sa version de Donkidunk au dernier import)
  const manque = (x, o) => x.t.filter(t => role(t) === 'mf' ? !att(x) && !a(o.t, 'mf') : role(t) === 'pd' ? !a(o.t, 'pd') : att(x) && a(x.t, 'pd') && aut(t) && !signe(o.t));
  const N = [...A], NS = [...S], ajouts = [], sans = [], deja = { mf: 0, pd: 0 };
  for (const x of F) { const c = camp(x.c), mf = c === 'D' && a(x.t, 'mf'), pd = c !== 'R' && a(x.t, 'pd'); if (!mf && !pd) continue;
    const y = lie.get(x), q = mf ? 'drive' : 'passe'; if (!y) { sans.push({ s: x.s, q, p: 'action absente de l’appli' }); continue; }
    if (y.q != null) { NS[y.q] = { ...y.o, t: [...(y.o.t || []), ...manque(x, y.o)] }; continue; } // action supprimée dans l'appli : elle le reste
    const z = A[y.k]; if (mf && a(z.t, 'mf')) deja.mf++; if (pd && a(z.t, 'pd')) deja.pd++;
    // un tag que le fichier avait déjà et qui a été retiré à la main dans l'appli ne revient pas
    const M = manque(x, y.o), plus = M.filter(t => aut(t) ? !signe(z.t) : !a(z.t, role(t))); if (!plus.length) continue;
    if (camp(z.c) !== c) { sans.push({ s: x.s, q, p: `action mise en ${camp(z.c) === 'A' ? 'attaque' : camp(z.c) === 'D' ? 'défense' : 'rebond'} dans l’appli` }); continue; }
    if (c === 'A' && panier(x.t) && !panier(z.t)) { sans.push({ s: x.s, q, p: 'plus de panier marqué dans l’appli' }); continue; }
    N[y.k] = { ...z, t: [...(z.t || []), ...plus], ...(z.av ? { av: { ...z.av, t: [...(z.av.t || []), ...M] } } : {}) };
    ajouts.push({ s: x.s, c, mf: plus.some(t => role(t) === 'mf'), pd: plus.some(t => role(t) === 'pd'), num: !plus.some(t => role(t)) }); }
  return { actions: N, suppr: NS, ajouts, deja, sans, corriges: A.filter(x => x.av || x.aj).length + S.length };
}
// ----- mi-temps et cinq : l'entraîneur corrige le découpage du match (gardé dans m.dec, avant les repères de Donkidunk) -----
// i : action à partir de laquelle un changement est ajouté ; q : passage touché dans la liste
export function decoupage({ m, L, i, q, nomMT, nbPer, esc, toast, garder }) {
  const dlg = document.getElementById('dlg'), csv = L.E.every(e => e.s == null), pos = e => e.s ?? e.i, ecrit = s => s == null ? '' : csv ? String(s + 1) : temps(s), lu = t => csv ? (/^\d+$/.test(t.trim()) ? +t - 1 : null) : lireTemps(t);
  let R = passages(L).map(p => ({ a: p.a, s: p.s, per: p.per, g: p.g, on: p.seq === +q }));
  // première action à partir d'un moment : c'est elle qui ouvre le passage
  const caler = r => { const e = L.E.find(e => pos(e) >= r.s - (csv ? 0 : .5)); r.a = e ? cleE(e) : ''; };
  const ajoute = r => { const p = R.filter(x => x.s != null && x.s <= r.s).at(-1) || R[0]; R.forEach(x => { x.on = false; }); R.push({ per: p.per, g: p.g === '1' ? '2' : p.g ? '1' : '', on: true, ...r }); };
  if (i != null) { const e = L.E.find(e => e.i === i), p = e && R.find(r => r.a === cleE(e)); if (p) { R.forEach(x => { x.on = false; }); p.on = true; } else if (e) ajoute({ a: cleE(e), s: pos(e) }); }
  const range = () => { const p0 = R[0]; R = [p0, ...R.slice(1).sort((a, b) => (a.s ?? 1e9) - (b.s ?? 1e9))]; };
  // nombre d'actions et score de chaque passage, pour comparer avec la feuille ou le tableau de marque
  const bilan = k => { const deb = r => { const n = L.E.findIndex(e => cleE(e) === r.a); return n < 0 ? L.E.length : n; }, a = k ? deb(R[k]) : 0, n = R.slice(k + 1).find(r => r.s != null), X = R[k].s == null ? [] : L.E.slice(a, n ? deb(n) : undefined), S = c => X.filter(e => e.c === c).reduce((t, e) => t + e.pts, 0); return { n: X.length, t: X.length ? `${X.length} action${X.length > 1 ? 's' : ''} · ${S('A')} - ${S('D')}` : 'Aucune action' }; };
  const op = (v, l, c) => `<option value="${v}"${String(v) === String(c) ? ' selected' : ''}>${l}</option>`;
  const draw = () => { range(); const y = dlg.querySelector('.oe-c')?.scrollTop || 0;
    dlg.innerHTML = `<div class="oe od"><h3>Mi-temps et cinq</h3><div class="oe-c"><p class="od-a">Chaque ligne dit ce qui commence à ce moment de la ${csv ? 'liste (numéro de l’action)' : 'vidéo'}. Corrigez le moment, la mi-temps ou le cinq.</p>
      ${R.map((r, k) => `<div class="od-l${r.on ? ' on' : ''}" data-n="${k}">${k ? `<input data-t inputmode="text" autocomplete="off" aria-label="À partir de" placeholder="${csv ? '45' : '12:34'}" value="${esc(ecrit(r.s))}">` : '<b>Début</b>'}<select data-p aria-label="Mi-temps">${Array.from({ length: nbPer }, (_, n) => op(n + 1, nomMT(n + 1).replace('mi-temps', 'MT'), r.per)).join('')}</select><select data-g aria-label="Cinq">${GROUPES.map(([g, l]) => op(g, l, r.g)).join('')}${op('', 'Sans cinq', r.g)}</select>${k ? '<button type="button" data-x aria-label="Retirer ce changement">×</button>' : '<i></i>'}<small>${bilan(k).t}</small></div>`).join('')}
      <div class="od-b"><button type="button" class="ghost oe-l" data-plus>Ajouter un changement</button>${m.dec ? '<button type="button" class="ghost oe-l" data-dnk>Reprendre les repères de Donkidunk</button>' : ''}</div></div>
      <div class="oe-b"><button type="button" class="oi-b" data-ok>Valider</button><button type="button" class="ghost" data-non>Annuler</button></div></div>`;
    dlg.querySelector('.oe-c').scrollTop = y;
    dlg.querySelectorAll('.od-l').forEach(l => { const r = R[+l.dataset.n], t = l.querySelector('[data-t]'), x = l.querySelector('[data-x]');
      l.querySelector('[data-p]').onchange = e => { r.per = +e.target.value; }; l.querySelector('[data-g]').onchange = e => { r.g = e.target.value; };
      if (t) t.onchange = () => { const v = lu(t.value); if (v == null) { toast(csv ? 'Indiquez le numéro de l’action' : 'Indiquez le moment de la vidéo, par exemple 12:34'); t.value = ecrit(r.s); return; } r.s = v; caler(r); draw(); };
      if (x) x.onclick = () => { R = R.filter(y => y !== r); draw(); }; });
    dlg.querySelector('[data-plus]').onclick = () => { ajoute({ a: '', s: null }); draw(); const T = dlg.querySelectorAll('[data-t]'); T[T.length - 1]?.focus(); };
    const d = dlg.querySelector('[data-dnk]'); if (d) d.onclick = () => { if (!confirm('Effacer votre découpage et reprendre les repères posés dans Donkidunk ?')) return; const { dec, ...z } = m; garder(z); dlg.close(); toast('Repères de Donkidunk repris'); };
    dlg.querySelector('[data-non]').onclick = () => dlg.close();
    dlg.querySelector('[data-ok]').onclick = () => { if (R.some(r => r.s == null)) { toast('Indiquez le moment du nouveau changement, ou retirez-le avec ×'); return; }
      const D = R.filter((r, k) => !k || bilan(k).n).filter((r, k, T) => !k || r.per !== T[k - 1].per || r.g !== T[k - 1].g).map(({ a, s, per, g }) => ({ a, s, per, g })); garder({ ...m, dec: D }); dlg.close(); toast('Mi-temps et cinq corrigés'); }; };
  draw(); if (!dlg.open) dlg.showModal(); dlg.querySelector('.od-l.on')?.scrollIntoView({ block: 'center' });
}
