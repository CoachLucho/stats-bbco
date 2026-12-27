// ===== Version téléphone : barre d'onglets en bas + volet « Plus » (seulement sur écran étroit) =====
const ICO = {"Matchs": "<g transform=\"translate(12 2.8) scale(0.2778) translate(-12 -12)\"><circle cx=\"12\" cy=\"12\" r=\"9\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1.3\"/><path d=\"M12 3v18M3 12h18M5.6 5.6c2.6 3.6 2.6 9.2 0 12.8M18.4 5.6c-2.6 3.6-2.6 9.2 0 12.8\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1\"/></g><circle cx=\"5.6\" cy=\"7.8999999999999995\" r=\"1.45\"/><path d=\"M6.2 9.7L6.9 13.9M6.2 9.7L10.1 6.4M6.2 9.7L3.4 11.7M6.9 13.9L8.6 15.9L6.8 18.5M6.9 13.9L6.0 16.6L3.9 18.1\"/><circle cx=\"18.4\" cy=\"9.6\" r=\"1.45\"/><path d=\"M17.8 11.4L17.1 15.6M17.8 11.4L13.9 7.1M17.8 11.4L20.6 13.4M17.1 15.6L15.4 17.6L17.2 20.2M17.1 15.6L18.0 18.3L20.1 19.8\"/><g class=\"t\"><path d=\"M3.5 22.5h4M16.5 22.5h4\"/></g>", "Saison": "<rect x=\"2.5\" y=\"1.5\" width=\"19\" height=\"8.5\" rx=\"1\"/><g stroke-width=\"1.9\"><path d=\"M6.5 8.5V6.7M9.5 8.5V4.5M12.5 8.5V6.1M15.5 8.5V3.6M18.5 8.5V5.6\"/></g><ellipse cx=\"12\" cy=\"12.2\" rx=\"6.2\" ry=\"1.5\"/><path d=\"M5.9 12.6l2.4 9h7.4l2.4-9\"/>", "Comparer": "<path d=\"M12 9.0V20M8 20.5h8\"/><path d=\"M4 11.3l16-3\"/><path d=\"M4 11.3l-2.4 5.5a2.6 2.6 0 0 0 4.8 0zM20 8.3l-2.4 5.5a2.6 2.6 0 0 0 4.8 0z\"/><g transform=\"translate(12 3.9) scale(0.3556) translate(-12 -12)\"><circle cx=\"12\" cy=\"12\" r=\"9\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1.3\"/><path d=\"M12 3v18M3 12h18M5.6 5.6c2.6 3.6 2.6 9.2 0 12.8M18.4 5.6c-2.6 3.6-2.6 9.2 0 12.8\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1\"/></g>", "Joueurs": "<g transform=\"translate(12 8) scale(0.4667) translate(-12 -12)\"><circle cx=\"12\" cy=\"12\" r=\"9\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1.3\"/><path d=\"M12 3v18M3 12h18M5.6 5.6c2.6 3.6 2.6 9.2 0 12.8M18.4 5.6c-2.6 3.6-2.6 9.2 0 12.8\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1\"/></g><path d=\"M4 21c1-4 4-6 8-6s7 2 8 6\"/>", "Plus": "<g transform=\"translate(4.2 12) scale(0.3222) translate(-12 -12)\"><circle cx=\"12\" cy=\"12\" r=\"9\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1.2\"/><path d=\"M12 3v18M3 12h18M5.6 5.6c2.6 3.6 2.6 9.2 0 12.8M18.4 5.6c-2.6 3.6-2.6 9.2 0 12.8\" vector-effect=\"non-scaling-stroke\" stroke-width=\"0.8\"/></g><g transform=\"translate(12 12) scale(0.3222) translate(-12 -12)\"><circle cx=\"12\" cy=\"12\" r=\"9\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1.2\"/><path d=\"M12 3v18M3 12h18M5.6 5.6c2.6 3.6 2.6 9.2 0 12.8M18.4 5.6c-2.6 3.6-2.6 9.2 0 12.8\" vector-effect=\"non-scaling-stroke\" stroke-width=\"0.8\"/></g><g transform=\"translate(19.8 12) scale(0.3222) translate(-12 -12)\"><circle cx=\"12\" cy=\"12\" r=\"9\" vector-effect=\"non-scaling-stroke\" stroke-width=\"1.2\"/><path d=\"M12 3v18M3 12h18M5.6 5.6c2.6 3.6 2.6 9.2 0 12.8M18.4 5.6c-2.6 3.6-2.6 9.2 0 12.8\" vector-effect=\"non-scaling-stroke\" stroke-width=\"0.8\"/></g>"};
ICO.TIC = ICO.Saison;
ICO.VFC = '<path d="M2 13h4.5l2-6 3.5 12 3-9 1.5 3H22"/>';
const TEL = () => matchMedia('(max-width: 700px)').matches;
const BAS = [['matchs', 'Matchs'], ['saison', 'Saison'], ['comparer', 'Comparer'], ['vfc', 'VFC'], ['joueurs', 'Joueurs']];
let plusOuvert = false;
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
function lienNav(k) { return document.querySelector(`#nav a[href="#${k}"]`); }
function badge(a) { const b = a?.querySelector('.badge'); return b ? `<span class="tb-badge">${b.textContent}</span>` : ''; }
export function majTel() {
  document.documentElement.classList.toggle('tel', TEL());
  document.documentElement.classList.toggle('tel-m', TEL() && /^#[mnop]-/.test(location.hash));
  // bouton rond « + » dans l'en-tête : importer un match (si la personne en a le droit)
  const imp = lienNav('import'), hin = document.querySelector('header .in');
  let pl = document.getElementById('t-imp');
  if (hin && !pl) { pl = document.createElement('a'); pl.id = 't-imp'; pl.href = '#import'; pl.setAttribute('aria-label', 'Importer un match'); pl.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'; hin.appendChild(pl); }
  if (pl) pl.hidden = !TEL() || !imp || imp.hidden || document.getElementById('nav')?.hidden;
  let bar = document.getElementById('tabbar');
  const nav = document.getElementById('nav');
  if (!TEL() || !nav || nav.hidden) { if (bar) bar.hidden = true; fermerPlus(); return; }
  if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.setAttribute('aria-label', 'Navigation'); document.body.appendChild(bar);
    bar.addEventListener('click', e => { const b = e.target.closest('[data-plus]'); if (b) { e.preventDefault(); plusOuvert ? fermerPlus() : ouvrirPlus(); } else fermerPlus(); }); }
  bar.hidden = false;
  const actif = [...nav.querySelectorAll('a')].find(a => a.classList.contains('on'))?.getAttribute('href').slice(1);
  const dansBas = BAS.filter(([k]) => { const a = lienNav(k); return a && !a.hidden; });
  const plusActif = !dansBas.some(([k]) => k === actif);
  const autresBadge = [...nav.querySelectorAll('a')].filter(a => !a.hidden && !BAS.some(([k]) => a.getAttribute('href') === '#' + k)).some(a => a.querySelector('.badge'));
  bar.innerHTML = dansBas.map(([k, l]) => `<a href="#${k}" class="${actif === k ? 'on' : ''}"${actif === k ? ' aria-current="page"' : ''}>${svg(l)}<span>${k === 'saison' ? lienNav(k).textContent : l}</span>${badge(lienNav(k))}</a>`).join('') +
    `<a href="#" data-plus role="button" aria-expanded="${plusOuvert}" aria-controls="plus-volet" class="${plusActif || plusOuvert ? 'on' : ''}"${plusActif ? ' aria-current="page"' : ''}>${svg('Plus')}<span>Plus</span>${autresBadge ? '<span class="tb-badge pt">•</span>' : ''}</a>`;
  if (plusOuvert) ouvrirPlus();
  compacterFiltres();
}
function ouvrirPlus() {
  plusOuvert = true;
  let v = document.getElementById('plus-volet');
  if (!v) { v = document.createElement('div'); v.id = 'plus-volet'; document.body.appendChild(v);
    v.addEventListener('click', e => {
      if (e.target === v || e.target.closest('[data-fermer]')) { fermerPlus(); return; }
      const t = e.target.closest('[data-clic]'); if (t) { document.getElementById(t.dataset.clic)?.click(); ouvrirPlus(); return; }
      if (e.target.closest('a[href]')) fermerPlus();
    }); }
  const nav = document.getElementById('nav');
  const liens = [...nav.querySelectorAll('a')].filter(a => !a.hidden && !BAS.some(([k]) => a.getAttribute('href') === '#' + k));
  const txt = id => document.getElementById(id)?.textContent || '';
  const pied = document.querySelector('footer');
  const version = (pied?.textContent.match(/v\d+\.\d+\.\d+/) || [''])[0];
  v.innerHTML = `<div class="pv-f"><div class="pv-poignee"></div><div class="pv-t"><b>Plus</b><button class="pv-x" data-fermer aria-label="Fermer">×</button></div>
    <p class="pv-g">Pages</p><div class="pv-l">${liens.map(a => `<a href="${a.getAttribute('href')}" class="${a.classList.contains('on') ? 'on' : ''}">${a.innerHTML}</a>`).join('')}<a href="#compte">Mon compte</a></div>
    <p class="pv-g">Affichage sur cet appareil</p><div class="pv-o">
      <button data-clic="b-theme">${txt('b-theme')}</button><button data-clic="b-compact">${txt('b-compact')}</button></div>
    <p class="pv-e">${txt('etat')}${version ? ' · ' + version : ''}</p></div>`;
  v.hidden = false; const bp = document.getElementById('tabbar')?.querySelector('[data-plus]'); bp?.classList.add('on'); bp?.setAttribute('aria-expanded', 'true');
}
function fermerPlus() { plusOuvert = false; const v = document.getElementById('plus-volet'); if (v) v.hidden = true; document.getElementById('tabbar')?.querySelector('[data-plus]')?.setAttribute('aria-expanded', 'false'); }
addEventListener('hashchange', fermerPlus);
matchMedia('(max-width: 700px)').addEventListener('change', majTel);

// ===== filtres en pastilles sur le téléphone, pour les pages qui ont des rangées de puces (.selj) =====
// Les choix faits deviennent de petites pastilles (× pour retirer) ; « ＋ Filtres » ouvre un volet avec toutes les puces.
const voletsOuverts = new Set();
const txtChip = b => b.textContent.replace(/\s+/g, ' ').trim();
function pastillesDe(s) {
  const tb = s.querySelector('.tabs'); if (tb) { const on = tb.querySelector('button.on'); return on ? [{ l: txtChip(on) }] : []; }
  const out = [], sel = s.querySelector('select');
  if (sel) { if (sel.value) out.push({ l: sel.selectedOptions[0]?.textContent.split(' · ')[0] || 'Cinq', x: () => { sel.value = ''; sel.dispatchEvent(new Event('change', { bubbles: true })); } }); return out; }
  const grp = [...s.querySelectorAll('.chips')];
  for (const g of grp) {
    const on = [...g.querySelectorAll('.chip.on')];
    if (!on.length) continue;
    // rangée de préréglages (Toute la saison, Victoires…) : elle résume la rangée suivante
    const tout = on.find(b => /^Tou(s|te)\b/.test(txtChip(b)));
    if (tout) { out.push({ l: txtChip(tout) }); return out; }
    if (on.length > 4) { out.push({ l: `${on.length} ${(s.querySelector('.lab')?.textContent || 'choix').toLowerCase()}` }); }
    else on.forEach(b => out.push({ l: txtChip(b).replace(/\s+[VD]$/, ''), x: () => b.click() }));
    if (grp.length > 1 && g === grp[0]) return out; // un préréglage choisi : la liste des matchs est déjà résumée
  }
  return out;
}
function compacterFiltres() {
  const app = document.getElementById('app'); if (!app) return;
  if (!TEL()) return;
  const zones = app.querySelectorAll('.cmp-cote').length ? [...app.querySelectorAll('.cmp-cote')] : [app];
  // rangées de périodes (onglets « Phase 1 / Phase 2 / Toute la saison ») : traitées comme un filtre à un seul choix
  app.querySelectorAll('.tabs.per').forEach(tb => { if (tb.closest('.selj')) return; const w = document.createElement('div'); w.className = 'selj'; w.innerHTML = '<span class="lab">Période</span>'; tb.before(w); w.appendChild(tb); });
  zones.forEach((z, iz) => {
    const S = [...z.querySelectorAll('.selj')].filter(s => !s.closest('.t-volet') && !s.closest('.tf-cache'));
    if (!S.length) return;
    const cle = location.hash + '|' + iz;
    const P = S.flatMap(pastillesDe);
    const barre = document.createElement('div'); barre.className = 'tf tf-auto';
    barre.innerHTML = `<div class="tf-l">${P.map((p, i) => `<button class="tf-p${p.x ? '' : ' fixe'}" data-i="${i}"${p.x ? ` aria-label="Retirer le filtre ${p.l.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}"` : ''}>${p.l.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}${p.x ? '<i aria-hidden="true">×</i>' : ''}</button>`).join('') || '<span class="tf-tout">Tout</span>'}<button class="tf-plus">＋ Filtres</button></div>`;
    barre.querySelectorAll('.tf-p').forEach(b => { const p = P[+b.dataset.i]; if (p.x) b.addEventListener('click', e => { e.preventDefault(); p.x(); }); else b.addEventListener('click', () => ouvrir()); });
    // les rangées d'origine vont dans un volet (cachées tant qu'il est fermé)
    const cache = document.createElement('div'); cache.className = 'tf-cache t-voile'; cache.hidden = true;
    cache.innerHTML = '<div class="t-volet"><div class="pv-poignee"></div><div class="pv-t"><b>Filtres</b><button class="pv-x" type="button" aria-label="Fermer">×</button></div><div class="tf-corps"></div><div class="tf-b"><button type="button" class="tf-ok">Voir</button></div></div>';
    S[0].before(barre); barre.after(cache);
    const corps = cache.querySelector('.tf-corps'); S.forEach(s => corps.appendChild(s));
    const ouvrir = () => { cache.hidden = false; voletsOuverts.add(cle); };
    const fermer = () => { cache.hidden = true; voletsOuverts.delete(cle); };
    barre.querySelector('.tf-plus').addEventListener('click', ouvrir);
    cache.addEventListener('click', e => { if (e.target === cache || e.target.closest('.pv-x, .tf-ok')) fermer(); });
    if (voletsOuverts.has(cle)) cache.hidden = false;
  });
}

// ===== grands tableaux de stats sur le téléphone =====
// Au lieu d'un tableau de 13 à 16 colonnes qui glisse, 3 petites vues qui tiennent dans l'écran (Efficacité / Tirs / Pertes et fautes).
// Le tableau d'origine n'est pas recalculé : on cache des colonnes et on met chaque % sous ses tirs.
const VUES_EFF = [['e', 'Efficacité', ['Poss.', '% poss.', 'Pts', 'Pts / poss.', 'Matchs', 'Éval', 'Min']], ['t', 'Tirs', ['Tirs', '2 pts', '3 pts', 'LF']], ['p', 'Pertes et fautes', ['TO', 'TO / poss.', 'Fautes', 'Fautes / poss.']]];
// NM3 : balles perdues par possession aussi dans « Efficacité » (comme avant)
const VUES_N3 = [['e', 'Efficacité', ['Poss.', '% poss.', 'Pts', 'Pts / poss.', 'TO / poss.', 'Matchs', 'Éval', 'Min']], ['t', 'Tirs', ['Tirs', '2 pts', '3 pts', 'LF']], ['p', 'Pertes et fautes', ['TO', 'Fautes', 'Fautes / poss.']]];
const VUES_J = [['e', 'Général', ['MJ', 'Pts', 'Eff', 'Min', 'Fautes']], ['t', 'Tirs', ['Tirs', '3 pts', 'LF']], ['p', 'Autres stats', ['Reb', 'Passes', 'Int.', 'Contres', 'TO', 'FP']]];
let vueTab = 'e';
function appliquerVue(app) {
  app.querySelectorAll('table.tv').forEach(t => { const V = t._vues.find(v => v[0] === vueTab) || t._vues[0]; let n = 0;
    [...t.tHead.rows[0].cells].forEach((th, i) => { const vu = i === 0 || V[2].includes(th.dataset.l); if (vu && i) n++; [...t.rows].forEach(r => { if (r.cells[i]) r.cells[i].hidden = !vu; }); });
    t.style.setProperty('--n', n); });
  app.querySelectorAll('.tv-seg button').forEach(b => { const on = b.dataset.v === vueTab || (!b.parentNode.querySelector(`[data-v="${vueTab}"]`) && b === b.parentNode.firstElementChild); b.classList.toggle('on', on); });
}
export function tableauxTel(app) {
  if (!TEL()) return; let prem = true;
  app.querySelectorAll('.n3-t > table, table.ft').forEach(t => {
    if (t.closest('details') || !t.tHead || t.tHead.rows.length !== 1 || t.classList.contains('tv')) return;
    const ths = [...t.tHead.rows[0].cells], lab = ths.map(th => th.textContent.trim()), lignes = [...t.tBodies[0].rows];
    ths.forEach((th, i) => {
      th.dataset.l = lab[i];
      if (i > 1 && /^%( (2|3) pts| LF)?$/.test(lab[i])) { th.dataset.l = '~'; // le pourcentage passe sous « réussis/tentés »
        lignes.forEach(r => { const a = r.cells[i - 1], p = r.cells[i]; if (!a || !p) return; const s = document.createElement('span'); s.className = 'tv-p'; s.innerHTML = p.innerHTML; a.dataset.tri = p.textContent.replace(/[^\d,.-]/g, ''); a.append(s); }); }
      else if (i && lignes.length && lignes.every(r => /^[–-]?$/.test((r.cells[i]?.textContent || '').trim()))) th.dataset.l = '~'; // colonne entièrement vide
    });
    const base = lab.includes('Pts / poss.') ? (t.closest('.n3-t') ? VUES_N3 : VUES_EFF) : VUES_J;
    t._vues = base.map(v => [v[0], v[1], v[2].filter(l => ths.some(th => th.dataset.l === l))]).filter(v => v[2].length);
    if (!t._vues.length) return;
    t.querySelector('colgroup')?.remove(); t.classList.add('tv'); if (/^Cinq/.test(lab[0])) t.classList.add('tv-2l');
    if (prem && t._vues.length > 1) { prem = false; const s = document.createElement('div'); s.className = 'seg2 t-seg tv-seg'; s.innerHTML = t._vues.map(v => `<button type="button" data-v="${v[0]}">${v[1]}</button>`).join('');
      s.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { vueTab = b.dataset.v; appliquerVue(app); } });
      (t.closest('.grp') || t.parentNode).before(s); }
  });
  appliquerVue(app);
}
