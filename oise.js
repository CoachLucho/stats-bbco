// ===== U13M Espoir (sélection de l'Oise) : troisième équipe, à la charte Oise Basketball =====
// Trois pages : Matchs, Joueurs, TIC (la saison). Données à part : o13_matchs et o13_joueurs.
// Les statistiques seront ajoutées plus tard (différentes des deux autres équipes).
let H = null; const D = () => H.st.o13, SAISON = '2026-2027';
export function init(h) { H = h; }
const n = v => { const x = parseInt(v, 10); return isNaN(x) ? null : x; };
const joue = m => m.nous != null && m.eux != null;
const issue = m => !joue(m) ? '' : m.nous > m.eux ? 'v' : m.nous < m.eux ? 'd' : 'n';
const parDate = (a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.heure || '').localeCompare(b.heure || '');
const jour = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }); };
const sem = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? 'date ?' : x.toLocaleDateString('fr-FR', { weekday: 'long' }); };
const moy = (L, f) => L.length ? (L.reduce((s, m) => s + f(m), 0) / L.length).toFixed(1).replace(/\.0$/, '').replace('.', ',') : '–';
const ajout = (act, l) => H.canEdit() ? `<button class="oi-b mini" data-act="${act}">＋ ${l}</button>` : '';
function bandeau(M) {
  const J = M.filter(joue), v = J.filter(m => issue(m) === 'v').length, d = J.filter(m => issue(m) === 'd').length;
  return `<div class="oi-r"><div><p>Bilan</p><b><i>${v}V</i> ${d}D</b></div><div><p>Pts marqués</p><b>${moy(J, m => m.nous)}</b></div><div><p>Pts encaissés</p><b>${moy(J, m => m.eux)}</b></div></div>`;
}
const ligne = m => `<a class="oi-m ${issue(m)}" href="#o-${H.esc(m.id)}"><span class="dt">${H.esc(m.date ? jour(m.date) : '–')}<small>${H.esc(sem(m.date))}</small></span><span class="ad"><b>${H.esc(m.adversaire || 'Adversaire ?')}</b><small>${H.esc([m.heure, m.lieu].filter(Boolean).join(' · '))}</small></span><span class="sc">${joue(m) ? `<i>${+m.nous}</i> - ${+m.eux}<small>${{ v: 'Victoire', d: 'Défaite', n: 'Égalité' }[issue(m)]}</small>` : '<small>à venir</small>'}</span></a>`;
const vide = (t, p) => `<div class="oi-v"><b>${t}</b><p>${p}</p></div>`;
const statsPlusTard = () => vide('Statistiques', 'Elles s’afficheront ici une fois leur liste définie.');
export function vMatchs() {
  const M = [...D().matchs].sort(parDate), g = [...new Set(M.map(m => m.tournoi || ''))];
  return `<div class="oi-h"><h2>Matchs</h2>${ajout('o13m', 'Match')}</div>` + (M.length ? g.map(t => `<div class="oi-g">${H.esc(t || 'Autres matchs')}</div>${M.filter(m => (m.tournoi || '') === t).map(ligne).join('')}`).join('') : vide('Aucun match', H.canEdit() ? 'Ajoutez le premier avec « ＋ Match ».' : 'Aucun match enregistré pour l’instant.'));
}
export function vMatch(id) {
  const m = D().matchs.find(x => x.id === id); if (!m) return vMatchs();
  return `<div class="oi-t"><a href="#matchs">‹ Matchs</a><div class="l"><b>U13M Espoir</b><span>${joue(m) ? `<i>${+m.nous}</i> - ${+m.eux}` : 'à venir'}</span><b>${H.esc(m.adversaire || 'Adversaire ?')}</b></div><p>${H.esc([m.tournoi, m.date ? H.frDate(m.date) : '', m.heure, m.lieu].filter(Boolean).join(' · '))}</p></div>` + statsPlusTard()
    + (H.canEdit() ? `<div class="row" style="gap:8px;margin-top:14px"><button class="oi-b mini" data-act="o13m" data-id="${H.esc(m.id)}">Modifier</button><button class="oi-b ghost mini" data-act="o13mx" data-id="${H.esc(m.id)}">Supprimer</button></div>` : '');
}
export function vJoueurs() {
  const J = [...D().joueurs].sort((a, b) => (a.num ?? 999) - (b.num ?? 999)), ed = H.canEdit();
  return `<div class="oi-h"><h2>Joueurs${J.length ? `<small>${J.length} joueur${J.length > 1 ? 's' : ''}</small>` : ''}</h2>${ajout('o13j', 'Joueur')}</div>` + (J.length ? `<div class="oi-j">${J.map(j => `<${ed ? `button data-act="o13j" data-id="${H.esc(j.id)}"` : 'div'} class="oi-c"><span class="oi-p" style="display:block"><span>${j.num == null ? '–' : +j.num}</span></span><b>${H.esc(j.prenom || '')}</b><em>${H.esc(j.nom || '')}</em><small>${H.esc(j.club || '')}</small></${ed ? 'button' : 'div'}>`).join('')}</div>` : vide('Aucun joueur', ed ? 'Ajoutez le premier avec « ＋ Joueur ».' : 'Aucun joueur enregistré pour l’instant.'));
}
export function vTIC() {
  const M = [...D().matchs].sort(parDate);
  return `<div class="oi-h"><h2>TIC<small>Tournoi inter-comités · saison ${SAISON}</small></h2></div>${bandeau(M)}<div class="oi-g">Résultats</div>${M.filter(joue).map(ligne).join('') || vide('Aucun match joué', 'Le bilan se remplit avec les scores des matchs.')}<div class="oi-g">Statistiques</div>${statsPlusTard()}`;
}
function fenetre(titre, champs, coll, x) {
  const dlg = document.getElementById('dlg');
  dlg.innerHTML = `<h3>${titre}</h3><form class="oi-f">${champs.map(([k, l, t, w]) => `<label class="${w ? 'w' : ''}">${l}<input name="${k}" type="${t || 'text'}" ${t === 'number' ? 'min="0" max="250" inputmode="numeric"' : ''} value="${H.esc(x[k] ?? '')}"></label>`).join('')}<div class="row w" style="gap:8px;margin-top:6px"><button type="submit" class="oi-b">Enregistrer</button><button type="button" class="ghost" data-x>Annuler</button>${coll === 'joueurs' && x.id ? '<button type="button" class="ghost" data-s>Supprimer</button>' : ''}</div></form>`;
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  const s = dlg.querySelector('[data-s]'); if (s) s.onclick = () => { if (!confirm('Supprimer ce joueur ?')) return; H.effacer('o13_joueurs/' + x.id); D().joueurs = D().joueurs.filter(j => j.id !== x.id); dlg.close(); H.render(); };
  dlg.querySelector('form').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), y = { ...x, id: x.id || (coll === 'joueurs' ? 'oj-' : 'om-') + Date.now().toString(36), saison: x.saison || SAISON };
    for (const [k, , t] of champs) y[k] = t === 'number' ? n(f.get(k)) : String(f.get(k) || '').trim();
    D()[coll] = [...D()[coll].filter(z => z.id !== y.id), y]; H.ecrire(`o13_${coll}/${y.id}`, y); dlg.close(); H.render(); };
  dlg.showModal();
}
export function clic(d) {
  if (!H.canEdit()) return true;
  if (d.act === 'o13j') fenetre(d.id ? 'Modifier le joueur' : 'Nouveau joueur', [['prenom', 'Prénom'], ['nom', 'Nom'], ['num', 'Numéro', 'number'], ['club', 'Club']], 'joueurs', D().joueurs.find(j => j.id === d.id) || {});
  else if (d.act === 'o13m') fenetre(d.id ? 'Modifier le match' : 'Nouveau match', [['adversaire', 'Adversaire (comité)', 'text', 1], ['tournoi', 'Tournoi ou journée', 'text', 1], ['date', 'Date', 'date'], ['heure', 'Heure', 'time'], ['lieu', 'Lieu', 'text', 1], ['nous', 'Score Oise', 'number'], ['eux', 'Score adversaire', 'number']], 'matchs', D().matchs.find(m => m.id === d.id) || {});
  else if (d.act === 'o13mx') { if (confirm('Supprimer ce match ?')) { H.effacer('o13_matchs/' + d.id); D().matchs = D().matchs.filter(m => m.id !== d.id); location.hash = 'matchs'; H.render(); } }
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
