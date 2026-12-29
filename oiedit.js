// ===== U13M Espoir : corriger, ajouter ou supprimer une action dans l'appli (même principe que les événements U18) =====
// Une action corrigée garde sa version d'origine (av), une action ajoutée est marquée (aj), une action supprimée est notée dans m.suppr :
// un nouvel import du même .dnk remet ces corrections, sauf si l'action a été changée entre-temps dans Donkidunk (le fichier passe alors avant).
import { sens, camp, forme, cleE } from './oicalc.js';
const ROLES = { r2m: '2pts Marqué', r2r: '2pts Raté', r3m: '3pts Marqué', r3r: '3pts Raté', l1m: 'LF1 Marqué', l1r: 'LF1 Raté', l2m: 'LF2 Marqué', l2r: 'LF2 Raté', l3m: 'LF3 Marqué', l3r: 'LF3 Raté', fte: 'Faute', int: 'Interception', vio: 'Violation', fof: 'Fautes offensives', pd: 'passe décisive', ct: 'contre', mf: 'main forte' };
const LIB = { r2m: '2 pts marqué', r2r: '2 pts raté', r3m: '3 pts marqué', r3r: '3 pts raté', l1m: 'LF1 marqué', l1r: 'LF1 raté', l2m: 'LF2 marqué', l2r: 'LF2 raté', l3m: 'LF3 marqué', l3r: 'LF3 raté', fte: 'Faute', int: 'Interception', vio: 'Violation', fof: 'Faute offensive', pd: 'Passe décisive', ct: 'Contre', mf: 'Main forte' };
const TIRS = ['r2m', 'r2r', 'r3m', 'r3r'], LFS = ['l1m', 'l1r', 'l2m', 'l2r', 'l3m', 'l3r'], TO = ['int', 'vio', 'fof'];
// tags qui s'excluent : un seul résultat de tir, un seul type de perte, un lancer ne peut pas être marqué et raté
const EXCLUS = [TIRS, TO, ['l1m', 'l1r'], ['l2m', 'l2r'], ['l3m', 'l3r']];
const CATS = [['A', 'Attaque'], ['D', 'Défense'], ['R', 'Rebond']], BTS = { A: [['S', 'Surnombre'], ['T', 'Transition'], ['J', 'Jeu placé']], R: [['O', 'Off'], ['D', 'Def'], ['A', 'Off adv']] }; BTS.D = BTS.A;
const temps = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lireTemps = t => { const m = /^(?:(\d+)[:h])?(\d{1,3})[:.]([0-5]?\d)$/.exec(t.trim()); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : null; };
const btR = b => ({ OFF: 'O', DEF: 'D', OFFADV: 'A' })[String(b || '').toUpperCase().replace(/[^A-Z]/g, '')] || '';
// remet une action à sa place selon le moment de la vidéo
export function placer(L, x) { const k = L.findIndex(y => y.s > x.s); return k < 0 ? [...L, x] : [...L.slice(0, k), x, ...L.slice(k)]; }

export function ouvrir({ m, i, def, reb, J, esc, toast, garder }) {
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
  const liste = (k, l, L, v) => `<label>${l}<select data-l="${k}">${L.map(([x, t]) => `<option value="${x}"${x === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const rs = L => L.map(r => chip('r', r, LIB[r], has(r))).join(''), js = () => JV.map(j => chip('j', j.id, j.prenom || '?', a.t.some(t => se(t).j === j.id))).join(''), as = r => JV.map(j => chip('a', r + '|' + j.id, j.prenom || '?', has(r) && a.t.some(t => auteur(t, j)))).join('');
  let heure = a.s != null ? temps(a.s) : '';
  const draw = () => {
    const G = a.c === 'R' ? [['Joueurs', js()]] : a.c === 'A' ? [['Résultat', rs(TIRS)], ['Fautes et LF', rs(['fte', ...LFS])], ['Joueurs', js()], ['TO (balle perdue)', rs(TO)], ['Passe décisive de', rs(['pd']) + as('pd')]]
      : [['Résultat (tir adverse)', rs(TIRS)], ['Fautes et LF', rs(['fte', ...LFS])], ['Joueurs (qui gagne le ballon)', js()], ['TO (ballon gagné)', rs(TO)], ['Contre de', rs(['ct']) + as('ct')], ['Drive et passe adverses', rs(['mf', 'pd'])]];
    const vus = a.c === 'R' ? [] : a.c === 'A' ? [...TIRS, 'fte', ...LFS, ...TO, 'pd'] : [...TIRS, 'fte', ...LFS, ...TO, 'ct', 'mf', 'pd'], ar = a.c === 'A' ? 'pd' : a.c === 'D' ? 'ct' : '';
    const reste = [...new Set([...a.t.filter(t => { const s = sens(t, J); return !s || (s.r ? !vus.includes(s.r) : estAut(t) ? !(ar && has(ar) && J.some(j => auteur(t, j))) : false); }), ...plus])];
    if (reste.length) G.push(['Joueur en plus et autres tags', reste.map(t => chip('t', t, t, a.t.includes(t))).join('')]);
    const y = dlg.querySelector('.oe-c')?.scrollTop || 0;
    dlg.innerHTML = `<div class="oe"><h3>${!old ? 'Nouvelle action' : old.s == null ? 'Modifier l’action' : 'Action de ' + temps(old.s)}</h3><div class="oe-c"><div class="oe-s">${liste('c', 'Catégorie', CATS, a.c)}${liste('b', 'Bouton', BTS[a.c], a.b)}${csv ? '' : `<label class="oe-t">Vidéo<input id="oe-s" inputmode="text" autocomplete="off" placeholder="12:34" value="${esc(heure)}"></label>`}</div>
      ${G.map(([t, h]) => `<p>${t}</p><div class="chips">${h}</div>`).join('')}</div>
      <div class="oe-b"><button type="button" class="oi-b" id="oe-ok">Valider</button><button type="button" class="ghost" id="oe-x">Annuler</button>${old && !csv ? '<button type="button" class="ghost" id="oe-d">Supprimer</button>' : ''}</div></div>`;
    dlg.querySelector('.oe-c').scrollTop = y;
    dlg.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const { k, v } = b.dataset; if (k === 'r') role(v);
      else if (k === 'j') { const on = a.t.some(t => se(t).j === v); ote(t => se(t).j != null); if (!on) a.t.push(nomJ(J.find(j => j.id === v))); }
      else if (k === 'a') { const [r, id] = v.split('|'), j = J.find(x => x.id === id), on = has(r) && a.t.some(t => auteur(t, j)); ote(estAut); if (!on) { if (!has(r)) a.t.push(nomR(r)); a.t.push('par ' + j.prenom); } }
      else if (a.t.includes(v)) ote(t => t === v); else a.t.push(v);
      draw(); });
    dlg.querySelectorAll('[data-l]').forEach(x => x.onchange = () => { const v = x.value; if (x.dataset.l === 'b') a.b = v; else { const r = (v === 'R') !== (a.c === 'R'); a.c = v; if (r) a.b = v === 'R' ? 'O' : 'J'; draw(); dlg.querySelector('[data-l=c]').focus(); } });
    const h = dlg.querySelector('#oe-s'); if (h) h.oninput = () => { heure = h.value; };
    dlg.querySelector('#oe-x').onclick = () => dlg.close();
    dlg.querySelector('#oe-ok').onclick = valider;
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
