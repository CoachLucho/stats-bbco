// ===== U13M Espoir (sélection de l'Oise) : troisième équipe, à la charte Oise Basketball =====
// Trois pages : Matchs, Joueurs, TIC (la saison). Données à part : o13_matchs et o13_joueurs.
// Les statistiques seront ajoutées plus tard (différentes des deux autres équipes).
let H = null; const D = () => H.st.o13, SAISON = '2026-2027';
export function init(h) { H = h; }
const n = v => { const x = parseInt(v, 10); return isNaN(x) ? null : x; };
// ----- programme du TIC U13 zone Nord (garçons, Oise = poule B), d'après le planning officiel -----
const G = { 1: 'Dourges', 2: 'Dourges', 3: 'Oignies', 4: 'Oignies', 5: 'Courrières', 6: 'Carvin' }, TOURNOI = 'TIC zone Nord';
const POULES = { A: ['Seine-Maritime', 'Eure', 'Mayotte'], B: ['Oise', 'Aisne', 'Réunion'], C: ['Pas-de-Calais', 'Somme', 'Orne'], D: ['Nord', 'Calvados', 'Manche'] };
const ou = L => L.slice(0, -1).join(', ') + ' ou ' + L.at(-1);
// n° : [jour de décembre, heure, gymnase, étape, adversaire, précision, suite si victoire, suite si défaite]
const PROG = {
  10: [28, '15:30', 4, 'Poule B', 'Aisne'], 22: [28, '18:00', 4, 'Poule B', 'Réunion'],
  26: [29, '09:15', 2, 'Quart de finale', '2e de la poule A', ou(POULES.A), 44, 38], 25: [29, '09:15', 1, 'Quart de finale', '1er de la poule A', ou(POULES.A), 43, 37],
  29: [29, '09:15', 5, 'Places 9 à 12', '3e de la poule A', ou(POULES.A)], 47: [29, '16:30', 5, 'Places 9 à 12', '3e de la poule D', ou(POULES.D)], 52: [30, '09:15', 6, 'Places 9 à 12', '3e de la poule C', ou(POULES.C)],
  44: [29, '16:30', 2, 'Demi-finale', 'Vainqueur du n° 32', '1er poule D – 2e poule C', 60, 58], 43: [29, '16:30', 1, 'Demi-finale', 'Vainqueur du n° 31', '1er poule C – 2e poule D', 60, 58],
  38: [29, '15:00', 2, 'Places 5 à 8', 'Perdant du n° 32', '1er poule D – 2e poule C', 54, 56], 37: [29, '15:00', 1, 'Places 5 à 8', 'Perdant du n° 31', '1er poule C – 2e poule D', 54, 56],
  60: [30, '15:00', 1, 'Finale'], 58: [30, '11:30', 1, 'Match pour la 3e place'], 54: [30, '10:30', 3, 'Match pour la 5e place'], 56: [30, '10:30', 5, 'Match pour la 7e place'] };
const idT = k => 'tic26-' + k, doc = k => D().matchs.find(m => m.id === idT(k));
const prevu = (k, avant) => { const [j, heure, g, etape, adv, det] = PROG[k], autre = { 44: 43, 43: 44, 38: 37, 37: 38 }[avant];
  const p = { k, etape, det: det || '' }, base = { id: idT(k), date: `2026-12-${j}`, heure, lieu: `Gymnase ${g}, ${G[g]}`, tournoi: TOURNOI, adversaire: adv || `${k === 60 || k === 54 ? 'Vainqueur' : 'Perdant'} du n° ${autre}`, nous: null, eux: null }, d = doc(k);
  if (d?.adversaire && d.adversaire !== base.adversaire) p.det = '';
  return { ...base, ...(d || {}), adversaire: d?.adversaire || base.adversaire, p }; };
const joue = m => m.nous != null && m.eux != null;
const issue = m => !joue(m) ? '' : m.nous > m.eux ? 'v' : m.nous < m.eux ? 'd' : 'n';
const parDate = (a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.heure || '').localeCompare(b.heure || '');
const jour = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }); };
const sem = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? 'date ?' : x.toLocaleDateString('fr-FR', { weekday: 'long' }); };
const moy = (L, f) => L.length ? (L.reduce((s, m) => s + f(m), 0) / L.length).toFixed(1).replace(/\.0$/, '').replace('.', ',') : '–';
const ajout = (act, l) => H.canEdit() ? `<button class="oi-b mini" data-act="${act}">＋ ${l}</button>` : '';
// classement de la poule : choisi à la main, sinon certain après 2 victoires (1er) ou 2 défaites (3e)
function rang() { const r = doc(22)?.rang; if (r) return { r, sur: false }; const x = [10, 22].map(k => doc(k) ? issue(doc(k)) : '').join(''); return x === 'vv' ? { r: 1, sur: true } : x === 'dd' ? { r: 3, sur: true } : { r: null }; }
function parcours() { const L = [prevu(10), prevu(22)], { r } = rang();
  if (r === 3) L.push(...[29, 47, 52].map(k => prevu(k)));
  else if (r) for (let k = r === 1 ? 26 : 25, a = null; k;) { const m = prevu(k, a); L.push(m); a = k; k = { v: PROG[k][6], d: PROG[k][7] }[issue(m)]; }
  return L; }
const tous = () => { const T = parcours(), vus = new Set(T.map(m => m.id)); return [...T, ...D().matchs.filter(m => !vus.has(m.id))].sort(parDate); };
const h_ = h => (h || '').replace(':', 'h');
const court = k => { const [j, h, g] = PROG[k]; return `${{ 28: 'lun.', 29: 'mar.', 30: 'mer.' }[j]} ${h_(h)} · gym. ${g}`; };
function carteRang() { const { r, sur } = rang(), ed = H.canEdit();
  const L = [[1, '1er', 'Quart de finale', court(26), 'contre le 2e de la poule A'], [2, '2e', 'Quart de finale', court(25), 'contre le 1er de la poule A'], [3, '3e', 'Places 9 à 12', court(29), 'puis 2 autres matchs']];
  return `<div class="oi-k"><p>Classement de la poule B${sur ? ` <small>${r === 1 ? '2 victoires' : '2 défaites'}</small>` : ed && !r ? ' <small>à choisir lundi soir</small>' : ''}</p><div>${L.map(([k, l, a, b, c]) => `<${ed ? `button data-act="o13r" data-r="${k}"` : 'div'} class="${r === k ? 'on' : ''}"><b>${l}</b><span>${a}<small>${b}<br>${c}</small></span></${ed ? 'button' : 'div'}>`).join('')}</div></div>`; }
function bandeau(M) {
  const J = M.filter(joue), v = J.filter(m => issue(m) === 'v').length, d = J.filter(m => issue(m) === 'd').length;
  return `<div class="oi-r"><div><p>Bilan</p><b><i>${v}V</i> ${d}D</b></div><div><p>Pts marqués</p><b>${moy(J, m => m.nous)}</b></div><div><p>Pts encaissés</p><b>${moy(J, m => m.eux)}</b></div></div>`;
}
const ligne = m => `<a class="oi-m ${issue(m)}" href="#o-${H.esc(m.id)}"><span class="dt">${H.esc(m.date ? jour(m.date) : '–')}<small>${H.esc(sem(m.date))}</small></span><span class="ad"><b>${H.esc(m.adversaire || 'Adversaire ?')}</b><small>${H.esc([h_(m.heure), m.lieu].filter(Boolean).join(' · '))}${m.p ? `<br>${H.esc([m.p.etape, m.p.det].filter(Boolean).join(' · '))}` : ''}</small></span><span class="sc">${joue(m) ? `<i>${+m.nous}</i> - ${+m.eux}<small>${{ v: 'Victoire', d: 'Défaite', n: 'Égalité' }[issue(m)]}</small>` : '<small>à venir</small>'}</span></a>`;
const vide = (t, p) => `<div class="oi-v"><b>${t}</b><p>${p}</p></div>`;
const statsPlusTard = () => vide('Statistiques', 'Elles s’afficheront ici une fois leur liste définie.');
export function vMatchs() {
  const T = parcours(), vus = new Set(T.map(m => m.id)), M = D().matchs.filter(m => !vus.has(m.id)).sort(parDate), g = [...new Set(M.map(m => m.tournoi || ''))];
  const lundi = T.slice(0, 2), suite = T.slice(2), tic = `<div class="oi-g">${TOURNOI} · poule B</div>${lundi.map(ligne).join('')}${carteRang()}${suite.length ? `<div class="oi-g">${rang().r === 3 ? 'Places 9 à 12' : 'Phase finale'}</div>${suite.map(ligne).join('')}` : ''}`;
  return `<div class="oi-h"><h2>Matchs</h2>${ajout('o13m', 'Match')}</div>` + tic + (M.length ? g.map(t => `<div class="oi-g">${H.esc(t || 'Autres matchs')}</div>${M.filter(m => (m.tournoi || '') === t).map(ligne).join('')}`).join('') : '');
}
export function vMatch(id) {
  const m = tous().find(x => x.id === id); if (!m) return vMatchs();
  return `<div class="oi-t"><a href="#matchs">‹ Matchs</a><div class="l"><b>U13M Espoir</b><span>${joue(m) ? `<i>${+m.nous}</i> - ${+m.eux}` : 'à venir'}</span><b>${H.esc(m.adversaire || 'Adversaire ?')}</b></div><p>${H.esc([m.p ? m.p.etape : m.tournoi, m.date ? H.frDate(m.date) : '', h_(m.heure), m.lieu].filter(Boolean).join(' · '))}</p></div>` + statsPlusTard()
    + (H.canEdit() ? `<div class="row" style="gap:8px;margin-top:14px"><button class="oi-b mini" data-act="o13m" data-id="${H.esc(m.id)}">Modifier</button>${m.p && !doc(m.p.k) ? '' : `<button class="oi-b ghost mini" data-act="o13mx" data-id="${H.esc(m.id)}">${m.p ? 'Effacer la saisie' : 'Supprimer'}</button>`}</div>` : '');
}
export function vJoueurs() {
  const J = [...D().joueurs].sort((a, b) => (a.num ?? 999) - (b.num ?? 999)), ed = H.canEdit();
  return `<div class="oi-h"><h2>Joueurs${J.length ? `<small>${J.length} joueur${J.length > 1 ? 's' : ''}</small>` : ''}</h2>${ajout('o13j', 'Joueur')}</div>` + (J.length ? `<div class="oi-j">${J.map(j => `<${ed ? `button data-act="o13j" data-id="${H.esc(j.id)}"` : 'div'} class="oi-c"><span class="oi-p" style="display:block"><span>${j.num == null ? '–' : +j.num}</span></span><b>${H.esc(j.prenom || '')}</b><em>${H.esc(j.nom || '')}</em><small>${H.esc(j.club || '')}</small>${j.taille ? `<i>${H.esc(j.taille)}</i>` : ''}</${ed ? 'button' : 'div'}>`).join('')}</div>` : vide('Aucun joueur', ed ? 'Ajoutez le premier avec « ＋ Joueur ».' : 'Aucun joueur enregistré pour l’instant.'));
}
export function vTIC() {
  const M = tous(), bout = (k, l, c = '') => `<div class="${c}"><b>${l}</b><small>${court(k)}</small></div>`;
  const quart = (r, k, [d, c]) => `<div class="oi-a"><h4>${r} de poule</h4>${bout(k, 'Quart de finale')}<div class="f"><i>Si victoire</i>${bout(d, 'Demi-finale')}<div class="g">${bout(60, 'Finale', 'or')}${bout(58, '3e place')}</div></div><div class="f"><i>Si défaite</i>${bout(c, 'Places 5 à 8')}<div class="g">${bout(54, '5e place')}${bout(56, '7e place')}</div></div></div>`;
  const chemins = `<div class="oi-as">${quart('1er', 26, [44, 38])}${quart('2e', 25, [43, 37])}<div class="oi-a"><h4>3e de poule</h4>${[[29, 'Contre le 3e A'], [47, 'Contre le 3e D'], [52, 'Contre le 3e C']].map(([k, l]) => bout(k, l)).join('')}<p>Places 9 à 12, selon le classement de ces 3 matchs.</p></div></div>`;
  const poules = `<div class="oi-ps">${Object.entries(POULES).map(([k, L]) => `<div class="${k === 'B' ? 'on' : ''}"><b>Poule ${k}</b>${L.map(x => `<span${x === 'Oise' ? ' class="o"' : ''}>${x}</span>`).join('')}</div>`).join('')}</div>`;
  return `<div class="oi-h"><h2>TIC<small>Zone Nord · 28 au 30 décembre 2026</small></h2></div>${bandeau(M)}<div class="oi-g">Résultats</div>${M.filter(joue).map(ligne).join('') || vide('Aucun match joué', 'Le bilan se remplit avec les scores des matchs.')}<div class="oi-g">Chemin selon le classement</div>${chemins}<div class="oi-g">Poules garçons</div>${poules}<div class="oi-g">Statistiques</div>${statsPlusTard()}`;
}
function fenetre(titre, champs, coll, x) {
  const dlg = document.getElementById('dlg');
  dlg.innerHTML = `<h3>${titre}</h3><form class="oi-f">${champs.map(([k, l, t, w]) => `<label class="${w ? 'w' : ''}">${l}<input name="${k}" type="${t || 'text'}" ${t === 'number' ? 'min="0" max="250" inputmode="numeric"' : ''} value="${H.esc(x[k] ?? '')}"></label>`).join('')}<div class="row w" style="gap:8px;margin-top:6px"><button type="submit" class="oi-b">Enregistrer</button><button type="button" class="ghost" data-x>Annuler</button>${coll === 'joueurs' && x.id ? '<button type="button" class="ghost" data-s>Supprimer</button>' : ''}</div></form>`;
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  const s = dlg.querySelector('[data-s]'); if (s) s.onclick = () => { if (!confirm('Supprimer ce joueur ?')) return; H.effacer('o13_joueurs/' + x.id); D().joueurs = D().joueurs.filter(j => j.id !== x.id); dlg.close(); H.render(); };
  dlg.querySelector('form').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), y = { ...x, id: x.id || (coll === 'joueurs' ? 'oj-' : 'om-') + Date.now().toString(36), saison: x.saison || SAISON };
    for (const [k, , t] of champs) y[k] = t === 'number' ? n(f.get(k)) : String(f.get(k) || '').trim();
    delete y.p;
    D()[coll] = [...D()[coll].filter(z => z.id !== y.id), y]; H.ecrire(`o13_${coll}/${y.id}`, y); dlg.close(); H.render(); };
  dlg.showModal();
}
export function clic(d) {
  if (!H.canEdit()) return true;
  if (d.act === 'o13j') fenetre(d.id ? 'Modifier le joueur' : 'Nouveau joueur', [['prenom', 'Prénom'], ['nom', 'Nom'], ['num', 'Numéro', 'number'], ['taille', 'Taille (ex. 1m68)'], ['club', 'Club', 'text', 1]], 'joueurs', D().joueurs.find(j => j.id === d.id) || {});
  else if (d.act === 'o13m') fenetre(d.id ? 'Modifier le match' : 'Nouveau match', [['adversaire', 'Adversaire (comité)', 'text', 1], ['tournoi', 'Tournoi ou journée', 'text', 1], ['date', 'Date', 'date'], ['heure', 'Heure', 'time'], ['lieu', 'Lieu', 'text', 1], ['nous', 'Score Oise', 'number'], ['eux', 'Score adversaire', 'number']], 'matchs', tous().find(m => m.id === d.id) || {});
  else if (d.act === 'o13r') { const { p, ...m } = prevu(22), v = +d.r; m.rang = doc(22)?.rang === v ? null : v; m.saison = SAISON; D().matchs = [...D().matchs.filter(z => z.id !== m.id), m]; H.ecrire('o13_matchs/' + m.id, m); H.render(); }
  else if (d.act === 'o13mx') { if (confirm(d.id.startsWith('tic26-') ? 'Effacer la saisie de ce match ? Il revient comme dans le programme.' : 'Supprimer ce match ?')) { H.effacer('o13_matchs/' + d.id); D().matchs = D().matchs.filter(m => m.id !== d.id); location.hash = 'matchs'; H.render(); } }
  return true;
}
// habillage : logo, titres, couleur de la barre du téléphone et polices Barlow (libres, proches de la DIN 1451 du comité)
const ff = (n, f, w) => `@font-face{font-family:"${n}";src:url(fonts/${f}.woff) format('woff')${w ? ';font-weight:' + w : ''}}`;
const POLICES = ff('Cond', 'Barlow-Condensed-600') + ff('Narrow', 'Barlow-Condensed-500', 400) + ff('Narrow', 'Barlow-Condensed-700', 700) + ff('Sans', 'Barlow-SemiCondensed-500', 400) + ff('Sans', 'Barlow-SemiCondensed-700', 700);
export function habiller(oui) {
  const h = document.documentElement; if (h.classList.contains('oise') === oui) return; h.classList.toggle('oise', oui);
  let s = document.getElementById('oise-pol'); if (oui && !s) { s = document.createElement('style'); s.id = 'oise-pol'; s.textContent = POLICES; document.head.append(s); } else if (!oui) s?.remove();
  const im = document.querySelector('header .logo img'); if (im) { im.src = oui ? 'img/oise.png' : 'img/bbco.png'; im.alt = oui ? 'Oise Basketball' : 'BBCO'; }
  const c = document.querySelector('.nomclub'); if (c) c.textContent = oui ? 'Comité de l’Oise' : 'Beauvais Basket Club Oise';
  const f = document.getElementById('f-club'); if (f) f.textContent = oui ? 'Oise Basketball · Comité de l’Oise' : 'Beauvais Basket Club Oise · BBCO';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oui ? '#000000' : '#b5121b');
}
