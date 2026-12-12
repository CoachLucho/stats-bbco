// Lecture d'un calendrier de la ligue (PDF FFBB « Calendrier de la poule : … »).
// Entrée : pages = [[{ s, x, y, w }]] (texte du PDF, y mesuré depuis le haut de la page).
// Sortie : { poule, equipes, matchs: [{ code, date, heure, domicile, adversaire, rencontre }] } pour l'équipe dont le nom contient motCle.

const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const reDate = /^(\d{2})\/(\d{2})\/(\d{2,4})$/;
const iso = d => { const m = reDate.exec(d); if (!m) return ''; const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2]}-${m[1]}`; };

// regroupe les morceaux de texte en lignes, puis en cellules (écart horizontal important = nouvelle cellule)
function lignes(items) {
  const L = [];
  for (const it of items.filter(i => i.s && i.s.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    let l = L.find(l => Math.abs(l.y - it.y) < 2.5);
    if (!l) { l = { y: it.y, items: [] }; L.push(l); }
    l.items.push(it);
  }
  for (const l of L) {
    l.items.sort((a, b) => a.x - b.x);
    const cells = [];
    for (const it of l.items) {
      const c = cells[cells.length - 1];
      if (c && it.x - (c.x + c.w) < 1.5) { c.s += (it.x - (c.x + c.w) > 1 && !c.s.endsWith(' ') ? ' ' : '') + it.s; c.w = it.x + it.w - c.x; }
      else cells.push({ s: it.s, x: it.x, w: it.w });
    }
    for (const c of cells) c.s = c.s.replace(/\s+/g, ' ').trim();
    l.cells = cells.filter(c => c.s);
  }
  return L.sort((a, b) => a.y - b.y);
}

export function parseCalendrier(pages, motCle = 'BEAUVAIS') {
  if (pages.some(items => /Retour\s*:\s*rencontre/i.test(items.map(i => i.s).join(' ')))) {
    const r = parseParJournee(pages, motCle); if (r.poule) return r;
  }
  const K = norm(motCle);
  const poules = new Map(); let cur = null;
  const poule = nom => { if (!poules.has(nom)) poules.set(nom, { nom, equipes: [], rows: [] }); return poules.get(nom); };
  for (const items of pages) {
    const L = lignes(items);
    const rows = [], wraps = [];
    for (const l of L) {
      const txt = l.cells.map(c => c.s).join(' ');
      let m = /Calendrier de la poule\s*:\s*(.+)$/i.exec(txt); if (m) { cur = poule(m[1].trim()); continue; }
      m = /^Poule\d*\s*:\s*(.+)$/i.exec(txt); if (m) { cur = poule(m[1].trim()); continue; }
      if (!cur) continue;
      const c0 = l.cells[0];
      if (c0 && /^\d{1,2}$/.test(c0.s) && l.cells.length >= 2 && !l.cells.some(c => reDate.test(c.s))) { cur.equipes.push(l.cells.slice(1).map(c => c.s).join(' ')); continue; }
      const dc = l.cells.find(c => reDate.test(c.s.split(' ')[0]));
      if (dc && dc === c0) {
        // morceaux : date, heure, …, n° aller, équipe recevante, équipe visiteuse, n° retour, …, heure, date retour
        const toks = l.cells.flatMap(c => {
          const parts = c.s.split(' '); if (parts.every(p => /^(\d{2}\/\d{2}\/\d{2,4}|\d{1,2}[:h]\d{2}|\d{3,6}|\.{2,})$/.test(p) || /^\d{2}[:h]\d{2}\d{2}\/\d{2}\/\d{2}$/.test(p))) {
            let x = c.x; const step = c.w / Math.max(1, c.s.length);
            return parts.map(p => { const t = { s: p, x, w: p.length * step }; x += (p.length + 1) * step; return t; });
          }
          return [c];
        });
        const nums = toks.filter(t => /^\d{3,6}$/.test(t.s));
        if (nums.length < 2) continue;
        const nA = nums[0], nR = nums[nums.length - 1], mid = (nA.x + nR.x) / 2;
        const noms = toks.filter(t => t.x > nA.x + nA.w - 1 && t.x < nR.x - 1 && !/^\d{3,6}$/.test(t.s));
        const dom = noms.filter(t => t.x < mid).map(t => t.s).join(' '), ext = noms.filter(t => t.x >= mid).map(t => t.s).join(' ');
        const apres = toks.filter(t => t.x > nR.x).map(t => t.s).join(' ').replace(/(\d{2}[:h]\d{2})(\d{2}\/)/, '$1 $2');
        const hR = (apres.match(/\d{1,2}[:h]\d{2}/) || [''])[0].replace('h', ':'), dR = (apres.match(/\d{2}\/\d{2}\/\d{2,4}/) || [''])[0];
        const hA = (toks.find(t => /^\d{1,2}[:h]\d{2}$/.test(t.s) && t.x < nA.x) || { s: '' }).s.replace('h', ':');
        rows.push({ y: l.y, dateA: iso(toks[0].s), heureA: hA, nA: nA.s, nR: nR.s, mid, x0: nA.x + nA.w, x1: nR.x, dom: { s: dom, haut: [], bas: [] }, ext: { s: ext, haut: [], bas: [] }, dateR: iso(dR), heureR: hR, poule: cur });
      } else wraps.push(l);
    }
    // noms d'équipe trop longs : écrits sur deux lignes, au-dessus et au-dessous de la ligne du match
    for (const w of wraps) for (const c of w.cells) {
      const r = rows.filter(r => c.x > r.x0 - 1 && c.x < r.x1 && Math.abs(r.y - w.y) < 8)
        .map(r => ({ r, col: c.x < r.mid ? r.dom : r.ext, d: Math.abs(r.y - w.y) })).filter(o => !o.col.s).sort((a, b) => a.d - b.d)[0];
      if (r) (w.y < r.r.y ? r.col.haut : r.col.bas).push(c.s);
    }
    for (const r of rows) for (const col of [r.dom, r.ext]) if (!col.s) col.s = [...col.haut, ...col.bas].reduce((a, b) => a ? (a.endsWith('-') ? a + b : a + ' ' + b) : b, '');
    for (const r of rows) r.poule.rows.push(r);
  }
  // la poule de l'équipe
  const P = [...poules.values()].find(p => p.rows.some(r => norm(r.dom.s).includes(K) || norm(r.ext.s).includes(K)) || p.equipes.some(e => norm(e).includes(K)));
  if (!P) return { poule: null, equipes: [], matchs: [], poules: [...poules.keys()] };
  const equipes = P.equipes.length ? P.equipes : [...new Set(P.rows.flatMap(r => [r.dom.s, r.ext.s]).filter(Boolean))];
  const proche = s => { // nom complet de l'équipe la plus proche (noms coupés, abrégés…)
    const S = norm(s); if (!S) return ''; let best = s, sc = 0;
    for (const e of equipes) { const E = norm(e); if (E === S) return e; const mots = S.split(' '); const n = mots.filter(m => m.length > 1 && E.split(' ').includes(m)).length / Math.max(mots.length, 1); if (n > sc) { sc = n; best = e; } }
    return sc >= 0.5 ? best : s;
  };
  const parJ = Math.max(1, Math.floor(equipes.length / 2));
  const matchs = [];
  P.rows.forEach((r, i) => {
    const j = Math.floor(i / parJ) + 1;
    let d = proche(r.dom.s), e = proche(r.ext.s);
    const nous = x => norm(x).includes(K);
    if (!nous(d) && !nous(e)) return;
    // nom manquant : l'équipe de la journée qui ne joue pas ailleurs
    if (!d || !e) {
      const jour = P.rows.slice((j - 1) * parJ, j * parJ).flatMap(x => [proche(x.dom.s), proche(x.ext.s)]).filter(Boolean);
      const reste = equipes.filter(t => !jour.includes(t)); if (reste.length === 1) { if (!d) d = reste[0]; else e = reste[0]; }
    }
    const dom = nous(d), adv = dom ? e : d;
    matchs.push({ code: 'A' + j, date: r.dateA, heure: r.heureA, domicile: dom, adversaire: adv, rencontre: r.nA });
    if (r.dateR || r.nR) matchs.push({ code: 'R' + j, date: r.dateR, heure: r.heureR, domicile: !dom, adversaire: adv, rencontre: r.nR });
  });
  matchs.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  return { poule: P.nom, equipes, matchs, poules: [...poules.keys()] };
}

// nom affiché : déjà choisi auparavant, sinon repris du calendrier existant, sinon nom de la ligue en minuscules
export function nomCourt(complet, dejaVus = {}, anciens = []) {
  if (dejaVus[complet]) return dejaVus[complet];
  const C = norm(complet).split(' ');
  for (const a of anciens) { const mots = norm(a).split(' ').filter(m => m.length >= 4); if (mots.length && mots.every(m => C.includes(m))) return a; }
  const petits = new Set(['DE', 'DU', 'DES', 'LA', 'LE', 'LES', 'ET', 'SUR']);
  return complet.toLowerCase().split(/(\s+|-)/).map((m, i) => /^(bc|bcm|abc|ascc|us|as|asc|sc|jf|esm|essm|ctc|ie|bco|cs|usm|uso|sco)$/i.test(m) ? m.toUpperCase() : petits.has(m.toUpperCase()) && i ? m : m.charAt(0).toUpperCase() + m.slice(1)).join('');
}

// ---- 2e format de la ligue : « Calendrier de poule » par journée, avec heure, dérogation et salle (aller et retour)
function parseParJournee(pages, motCle) {
  const K = norm(motCle), poules = new Map();
  for (const items0 of pages) {
    const items = items0.filter(i => i.s && i.s.trim()).map(i => ({ ...i, s: i.s.trim() }));
    const ligneTxt = items.slice().sort((a, b) => a.y - b.y || a.x - b.x).map(i => i.s).join(' ');
    const mp = /Calendrier de la poule\s*:\s*(\S+)/i.exec(ligneTxt); if (!mp) continue;
    const P = poules.get(mp[1]) || { nom: mp[1], rows: [] }; poules.set(mp[1], P);
    const hx = items.find(i => i.s === 'Heure')?.x ?? 400, dx = items.find(i => i.s === 'Date')?.x ?? 340, bx = items.find(i => /^Rencontre/.test(i.s))?.x ?? 160;
    // journées : « Journée 1 du 07/11/2026 »
    const J = items.filter(i => /^Journ[ée]e/.test(i.s)).map(i => { const l = items.filter(x => Math.abs(x.y - i.y) < 3).sort((a, b) => a.x - b.x).map(x => x.s).join(' '); const m = /Journ[ée]e\s*(\d+)\s*du\s*(\d{2}\/\d{2}\/\d{4})/.exec(l); return m ? { y: i.y, n: +m[1], date: m[2] } : null; }).filter(Boolean).sort((a, b) => a.y - b.y);
    const nums = items.filter(i => /^\d{3,6}$/.test(i.s) && i.x < bx - 40);
    for (const N of nums) {
      const j = J.filter(x => x.y < N.y).pop(); if (!j) continue;
      const pres = (y, f) => items.filter(i => Math.abs(i.y - y) <= f);
      const bloc = pres(N.y, 9).filter(i => !/^Retour/.test(i.s) && i !== N);
      const nomDe = (x0, x1) => bloc.filter(i => i.x >= x0 && i.x < x1 && !/^\d{2}[:h]\d{2}$/.test(i.s) && !/^\d{2}\/\d{2}\/\d{4}$/.test(i.s)).sort((a, b) => a.y - b.y || a.x - b.x).map(i => i.s).reduce((a, b) => a ? (a.endsWith('-') ? a + b : a + ' ' + b) : b, '');
      const eqA = nomDe(N.x + 5, bx), eqB = nomDe(bx, dx - 15);
      const surLigne = y => { const L = pres(y, 6), h = L.find(i => /^\d{1,2}[:h]\d{2}$/.test(i.s) && i.x > dx); return { heure: h ? h.s.replace('h', ':') : '', salle: h ? L.filter(i => i.x > h.x + h.w + 2).sort((a, b) => a.x - b.x).map(i => i.s).join(' ') : '', derog: (pres(y, 9).find(i => /^\d{2}\/\d{2}\/\d{4}$/.test(i.s) && i.x >= dx - 25 && i.x < hx) || {}).s || '' }; };
      const yA = (bloc.find(i => /^\d{1,2}[:h]\d{2}$/.test(i.s)) || N).y, A = surLigne(yA);
      const ret = items.filter(i => i.y > N.y + 5 && i.y < N.y + 40).sort((a, b) => a.y - b.y).find(i => /Retour/.test(i.s));
      let R = null;
      if (ret) { const l = items.filter(x => Math.abs(x.y - ret.y) < 3).sort((a, b) => a.x - b.x).map(x => x.s).join(' '), m = /rencontre\s*n°\s*(\d+)\s*le\s*(\d{2}\/\d{2}\/\d{4})/i.exec(l); if (m) R = { n: m[1], date: m[2], ...surLigne(ret.y) }; }
      P.rows.push({ j: j.n, nA: N.s, dateA: iso(A.derog || j.date), heureA: A.heure, salleA: A.salle, dom: eqA, ext: eqB, nR: R?.n || '', dateR: R ? iso(R.derog || R.date) : '', heureR: R?.heure || '', salleR: R?.salle || '' });
    }
  }
  const Pk = [...poules.values()].find(p => p.rows.some(r => norm(r.dom).includes(K) || norm(r.ext).includes(K)));
  if (!Pk) return { poule: null, equipes: [], matchs: [], poules: [...poules.keys()] };
  const equipes = [...new Set(Pk.rows.flatMap(r => [r.dom, r.ext]).filter(Boolean))];
  const matchs = [];
  for (const r of Pk.rows) {
    const nous = x => norm(x).includes(K); if (!nous(r.dom) && !nous(r.ext)) continue;
    const dom = nous(r.dom), adv = dom ? r.ext : r.dom;
    matchs.push({ code: 'A' + r.j, date: r.dateA, heure: r.heureA, domicile: dom, adversaire: adv, rencontre: r.nA, salle: r.salleA });
    if (r.nR) matchs.push({ code: 'R' + r.j, date: r.dateR, heure: r.heureR, domicile: !dom, adversaire: adv, rencontre: r.nR, salle: r.salleR });
  }
  matchs.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  return { poule: Pk.nom, equipes, matchs, poules: [...poules.keys()] };
}
