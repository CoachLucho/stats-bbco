// Entraînement U18 : séances lues dans le Word (ou les PDF) de l'entraîneur, temps passé par thématique.
// Chaque exercice reçoit une thématique proposée automatiquement ; l'entraîneur la valide une fois et elle
// est retenue pour toutes les séances où l'exercice revient (même principe que les abréviations NM3).
let H = null; // fonctions de l'appli (esc, toast, ecrire…) fournies par app.js
export function init(h) { H = h; }
const E = () => H.st.ent;
const esc = s => H.esc(s);

// ---------- thématiques ----------
export const THEMES_DEFAUT = [
  { id: 'tech', nom: 'Technique', coul: '#1f6fd1', enf: [
    { id: '1c1', nom: '1c1' },
    { id: 'adr', nom: 'Adresse', enf: [{ id: 'adr-meca', nom: 'Mécanique' }, { id: 'adr-cercle', nom: 'Proche du cercle' }, { id: 'adr-mi', nom: 'Mi-distance' }, { id: 'adr-3', nom: '3 pts' }, { id: 'adr-prof', nom: 'Par profil' }] },
    { id: 'reb', nom: 'Rebond', enf: [{ id: 'reb-tag', nom: 'Tag' }, { id: 'reb-box', nom: 'Box out' }] },
    { id: 'ais', nom: 'Aisance', enf: [{ id: 'ais-dri', nom: 'Dribble' }, { id: 'ais-pas', nom: 'Passe' }] }] },
  { id: 'orga', nom: 'Organisation collective', coul: '#c8102e', enf: [
    { id: 'off', nom: 'Offensive', enf: [{ id: 'off-rel', nom: 'Relance' }, { id: 'off-pri', nom: 'Princeton' }, { id: 'off-pnr', nom: 'Pick and roll' }, { id: 'off-game', nom: 'Game' }] },
    { id: 'def', nom: 'Défensive', enf: [{ id: 'def-rep', nom: 'Replis' }, { id: 'def-pnr', nom: 'Pick and roll' }, { id: 'def-haut', nom: 'Défense à hauteur' }, { id: 'def-rnj', nom: 'Run and jump' }, { id: 'def-131', nom: '1-3-1' }] }] },
  { id: 'pp', nom: 'Préparation physique', coul: '#2e9e5b' }];
const COULEURS = ['#1f6fd1', '#c8102e', '#2e9e5b', '#e08a00', '#7b3fbf', '#00838f', '#8d6e63'];
const NC = { id: '_nc', nom: 'Non classé', coul: '#a3a3a3' };
const themes = () => E().cfg.themes || THEMES_DEFAUT;
// index : id → { n (nœud), p (parent), f (famille), prof, chemin }
function index() {
  const I = {};
  const va = (L, p, f, prof, ch) => L.forEach((n, i) => { const fam = f || n; I[n.id] = { n, p, f: fam, prof, chemin: [...ch, n.nom], ordre: i }; va(n.enf || [], n, fam, prof + 1, [...ch, n.nom]); });
  va(themes(), null, null, 0, []); return I;
}
const couleurFam = (f, i) => f.coul || COULEURS[i % COULEURS.length];
const rgb = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c); if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; } const r = /(\d+),\s*(\d+),\s*(\d+)/.exec(c); return r ? [+r[1], +r[2], +r[3]] : [136, 136, 136]; };
// k > 0 : vers le blanc ; k < 0 : vers le noir
const melange = (c, k) => { const [r, g, b] = rgb(c), m = x => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k)); return `rgb(${m(r)},${m(g)},${m(b)})`; };
const hsl = c => { const m = /hsl\((-?\d+),(\d+)%,(\d+)%\)/.exec(c); if (m) return [+m[1], m[2] / 100, m[3] / 100]; let [r, g, b] = rgb(c).map(x => x / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, sa = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, sa, l]; };
const texteSur = c => { const m = /hsl\((-?\d+),(\d+)%,(\d+)%\)/.exec(c); if (m) return +m[3] > 58 ? '#222' : '#fff'; return texteSurRgb(c); };
const texteSurRgb = c => { const [r, g, b] = rgb(c); return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#222' : '#fff'; };
function couleur(id, I = index()) {
  if (id === '_nc') return NC.coul; const x = I[id]; if (!x) return NC.coul;
  const fi = themes().indexOf(x.f), base = couleurFam(x.f, fi); if (x.prof === 0) return base;
  // frères : teinte qui glisse autour de celle du parent et clarté du foncé au clair, pour bien les distinguer
  const fr = (x.p.enf || []), k = fr.indexOf(x.n), n = fr.length, [h, sa, l] = hsl(couleur(x.p.id, I)), t = n < 2 ? 0.5 : k / (n - 1);
  return `hsl(${Math.round(h + (x.prof === 1 ? 36 : 24) * (t - 0.5))},${Math.round(Math.max(35, sa * 100))}%,${Math.round((0.3 + 0.38 * t) * 100)}%)`;
}
const nomTheme = (id, I = index()) => id === '_nc' ? NC.nom : I[id] ? I[id].chemin.join(' › ') : '(thème supprimé)';

// ---------- lecture des séances ----------
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9+½/-]+/g, ' ').replace(/\s+/g, ' ').trim();
const RE_DUREE = /^(.{2,70}?)\s+(\d{1,3})\s*[’'′`]\s*(?:[–—-]\s*(\d{1,2})\s*[hH]\s*(\d{0,2}[0Oo]?))?\s*$/;
const RE_LABEL = /^(Description|Objectif|Evolution|Évolution|Focus|Consignes?|Variantes?|Matériel|But)\s*:/i;
export const cleExo = titre => norm(String(titre).replace(/\s+\d{1,3}\s*[’'′`].*$/, ''));
// lignes de texte → séances : une date seule (jj/mm/aa) ouvre une séance, « Titre 10’ » ouvre un exercice
export function lireSeances(lignes) {
  const S = []; let s = null, ex = null;
  for (const brut of lignes) {
    const t = brut.replace(/\s+/g, ' ').trim(); if (!t) continue;
    const d = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(t);
    if (d) { const an = d[3].length === 2 ? 2000 + +d[3] : +d[3]; s = { date: `${an}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`, objectif: '', exos: [] }; S.push(s); ex = null; continue; }
    if (!s) continue;
    const o = /^Objectif de s[ée]ance\s*:\s*(.*)$/i.exec(t); if (o) { s.objectif = o[1].trim(); continue; }
    const l = RE_LABEL.exec(t);
    if (l) { if (ex) { const k = norm(l[1]).startsWith('desc') ? 'desc' : norm(l[1]).startsWith('obj') ? 'obj' : norm(l[1]).startsWith('evo') ? 'evo' : norm(l[1]).startsWith('focus') ? 'focus' : 'desc'; ex[k] = (ex[k] ? ex[k] + ' ' : '') + t.slice(l[0].length).trim(); ex._der = k; } continue; }
    const m = RE_DUREE.exec(t);
    if (m && !/^\d+\s*:/.test(t)) { ex = { titre: m[1].replace(/\s*[–—-]\s*$/, '').trim(), duree: +m[2], desc: '', obj: '', evo: '', focus: '' }; s.exos.push(ex); continue; }
    if (ex && ex._der && t.length < 160 && !/^[?¿]/.test(t)) ex[ex._der] += ' ' + t; // suite d'une description sur plusieurs lignes
  }
  S.forEach(x => x.exos.forEach(e => { delete e._der; e.cle = cleExo(e.titre); }));
  // même date deux fois dans le fichier : deuxième séance du jour
  const vu = {}; for (const x of S) { vu[x.date] = (vu[x.date] || 0) + 1; x.id = vu[x.date] > 1 ? `${x.date}-${vu[x.date]}` : x.date; }
  return S.filter(x => x.exos.length);
}
async function lignesDocx(file) {
  const Z = await H.zipLib(), z = await Z.loadAsync(await file.arrayBuffer()), xml = await z.file('word/document.xml').async('string');
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', L = [];
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  for (const el of body.children) {
    if (el.localName !== 'p') continue; // tableaux (composition de l'équipe) ignorés
    let t = ''; for (const r of el.getElementsByTagNameNS(W, '*')) { if (r.localName === 't') t += r.textContent; else if (r.localName === 'tab') t += ' '; else if (r.localName === 'br') t += '\n'; }
    L.push(...t.split('\n'));
  }
  return L;
}
let pdfjs = null;
async function lignesPdf(file) {
  if (!pdfjs) { pdfjs = await import('./pdf.min.js'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.js', import.meta.url).href; }
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise, L = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent(), rangs = [];
    for (const it of tc.items) { if (!it.str.trim()) continue; const y = Math.round(it.transform[5]); let r = rangs.find(z => Math.abs(z.y - y) <= 2); if (!r) rangs.push(r = { y, it: [] }); r.it.push(it); }
    rangs.sort((a, b) => b.y - a.y).forEach(r => L.push(r.it.sort((a, b) => a.transform[4] - b.transform[4]).map(i => i.str).join(' ')));
  }
  return L;
}

// ---------- thématique proposée (à valider) ----------
const REGLES = [
  [/mecanique de tir/, 'adr-meca'], [/tir en course/, 'adr-cercle'], [/tir par profil/, 'adr-prof'], [/\b3 ?pts\b|trois points/, 'adr-3'], [/mi ?distance/, 'adr-mi'],
  [/(repetition|routine|concours) de tir|routine tir|jungle shoot|\blf\b|lancers? francs?|\btir\b|shoot/, 'adr'],
  [/close out|1c1|travail de pied/, '1c1'],
  [/box ?out/, 'reb-box'], [/\btag\b|\btg\b|rebond def/, 'reb-tag'], [/rebond|\brb\b/, 'reb'],
  [/drib|drible/, 'ais-dri'], [/passe/, 'ais-pas'],
  [/step out/, 'def-pnr'], [/pick and roll|\bpnr\b/, 'off-pnr'], [/run n jump|run and jump|\brnj\b/, 'def-rnj'], [/1-3-1|131/, 'def-131'],
  [/rappelle? def|repli/, 'def-rep'], [/defense a hauteur|pression/, 'def-haut'],
  [/princeton|\bover\b|\baway\b|\bopposite\b|3 options|organisation off|\bplay\b|touche|rappelle? off/, 'off-pri'],
  [/relance|surnombre|3c2|3\+1c4|dans la course|monkey|transition/, 'off-rel'],
  [/jeux? dirige|jeux? diriger|\b[345]c[345]\b|5c4\+1|tout terrain|1\/2 terrain|½ terrain/, 'off-game'],
  [/defen|\bdef\b|shell|intervall?e|oppose/, 'def'],
  [/mobilite|abdos|\bpp\b|rsa|cardio|sprint|relaxation|burpees|renfo|gainage|activation|etirement/, 'pp']];
export function proposer(ex) {
  const pris = []; let t = ' ' + norm(ex.titre) + ' ';
  for (const [re, id] of REGLES) { const g = new RegExp(re.source, 'g'); if (g.test(t)) { if (!pris.includes(id)) pris.push(id); t = t.replace(new RegExp(re.source, 'g'), ' '); } }
  if (!pris.length) { const d = norm(ex.desc + ' ' + ex.obj); for (const [re, id] of REGLES) if (re.test(d)) { pris.push(id); break; } }
  // un thème et son sous-thème : on garde le plus précis
  const I = index(), L = pris.filter(id => I[id] && !pris.some(o => o !== id && I[o] && estSous(o, id, I)));
  return L.length ? L.map(t => ({ t, p: +(1 / L.length).toFixed(4) })) : [];
}
const estSous = (a, b, I) => { let x = I[a]?.p; while (x) { if (x.id === b) return true; x = I[x.id]?.p; } return false; };

// ---------- import ----------
export async function importer(files) {
  const e = E(), connus = e.cfg.connus || {}, res = { nouv: 0, maj: 0, pareil: 0, err: [] };
  const toutes = [];
  for (const f of files) {
    try { const L = /\.pdf$/i.test(f.name) ? await lignesPdf(f) : await lignesDocx(f); const S = lireSeances(L); if (!S.length) res.err.push(f.name); S.forEach(s => { s.fichier = f.name; toutes.push(s); }); }
    catch (er) { console.error(er); res.err.push(f.name); }
  }
  // un PDF d'une seule séance redonne une séance déjà lue dans le Word : même date, mêmes exercices → identique
  for (const s of toutes) {
    const ex = e.seances.find(x => x.id === s.id);
    s.exos.forEach((x, i) => { const k = connus[x.cle], av = ex?.exos.find(y => y.cle === x.cle && y.perso); x.th = av ? av.th : k ? k : proposer(x); x.ok = !!(av || k); if (av) x.perso = true; if (ex?.exos[i]?.cle === x.cle && ex.exos[i].exclu) x.exclu = true; });
    const sig = z => JSON.stringify(z.exos.map(x => [x.titre, x.duree]));
    if (ex && sig(ex) === sig(s) && ex.objectif === s.objectif) { res.pareil++; continue; }
    const doc = { id: s.id, date: ex?.dateCorrigee ? ex.date : s.date, objectif: s.objectif, exos: s.exos, fichier: s.fichier, importe: new Date().toLocaleDateString('fr-CA'), saison: saisonDe(s.date), ...(ex?.dateCorrigee ? { dateCorrigee: true } : {}) };
    H.ecrire('seances/' + doc.id, doc); const i = e.seances.findIndex(x => x.id === doc.id); if (i >= 0) e.seances[i] = doc; else e.seances.push(doc);
    if (ex) res.maj++; else res.nouv++;
  }
  const av = aValider().length;
  H.toast(`${res.nouv} séance(s) ajoutée(s)${res.maj ? ` · ${res.maj} mise(s) à jour` : ''}${res.pareil ? ` · ${res.pareil} déjà là` : ''}${av ? ` · ${av} exercice(s) à valider` : ''}${res.err.length ? ` · illisible : ${res.err.join(', ')}` : ''}`);
  if (av) e.tab = 'valider'; H.render();
}
export const saisonDe = d => { const [a, m] = (d || '').split('-').map(Number); return m >= 8 ? `${a}-${a + 1}` : `${a - 1}-${a}`; };

// ---------- calculs ----------
const seancesSaison = () => E().seances.filter(s => (s.saison || saisonDe(s.date)) === H.saison()).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
const dureeSeance = s => s.exos.reduce((t, x) => t + (x.exclu ? 0 : x.duree || 0), 0);
function minutesPar(ss) { // minutes attribuées directement à chaque thème (sans cumul)
  const M = {}; for (const s of ss) for (const x of s.exos) { if (x.exclu) continue; const th = x.th?.length ? x.th : [{ t: '_nc', p: 1 }]; const tot = th.reduce((a, y) => a + (y.p || 0), 0) || 1; for (const y of th) M[y.t] = (M[y.t] || 0) + (x.duree || 0) * (y.p || 0) / tot; }
  return M;
}
const cumul = (n, M) => (M[n.id] || 0) + (n.enf || []).reduce((t, c) => t + cumul(c, M), 0);
// découpage d'un niveau : enfants du nœud (ou familles), + « sans précision » si du temps est donné au nœud lui-même
function decoupe(noeud, M, I) {
  const L = (noeud ? noeud.enf || [] : themes()).map(n => ({ id: n.id, nom: n.nom, min: cumul(n, M), coul: couleur(n.id, I), enf: !!(n.enf || []).length }));
  if (noeud && M[noeud.id]) L.push({ id: noeud.id + ':direct', nom: `${noeud.nom} (sans précision)`, min: M[noeud.id], coul: '#8f8f8f', enf: false });
  if (!noeud && M._nc) L.push({ id: '_nc', nom: NC.nom, min: M._nc, coul: NC.coul, enf: false });
  for (const id of Object.keys(M)) if (id !== '_nc' && !I[id] && !noeud) L.push({ id, nom: '(thème supprimé)', min: M[id], coul: '#666', enf: false });
  return L.filter(x => x.min > 0.01);
}
const hm = min => { const m = Math.round(min); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`; };
const lundi = d => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toLocaleDateString('fr-CA'); };
function aValider() { // exercices proposés, pas encore validés, regroupés par exercice
  const G = {};
  for (const s of E().seances) for (const x of s.exos) if (!x.ok && !x.exclu) { const g = G[x.cle] = G[x.cle] || { cle: x.cle, titre: x.titre, n: 0, min: 0, th: x.th, ex: x, dates: [] }; g.n++; g.min += x.duree || 0; g.dates.push(s.date); }
  return Object.values(G).sort((a, b) => b.min - a.min);
}
export const nbAValider = () => aValider().length;

// ---------- graphiques (SVG) ----------
function donut(L, tot, actif) {
  const R = 110, r = 64, cx = 130, cy = 130; let a0 = -Math.PI / 2, h = '';
  const arc = (a, b, R) => [Math.cos(a) * R + cx, Math.sin(a) * R + cy, Math.cos(b) * R + cx, Math.sin(b) * R + cy];
  if (L.length === 1) h = `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${L[0].coul}" stroke-width="${R - r}" data-act="entNoeud" data-k="${L[0].enf ? L[0].id : ''}"/>`;
  else for (const x of L) {
    const a1 = a0 + 2 * Math.PI * x.min / tot, g = a1 - a0 > Math.PI ? 1 : 0, [x0, y0, x1, y1] = arc(a0, a1, R), [x2, y2, x3, y3] = arc(a1, a0, r);
    h += `<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 ${g} 1 ${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} A${r},${r} 0 ${g} 0 ${x3.toFixed(1)},${y3.toFixed(1)} Z" fill="${x.coul}" stroke="#fff" stroke-width="2" ${x.enf ? `data-act="entNoeud" data-k="${esc(x.id)}" style="cursor:pointer"` : ''}><title>${esc(x.nom)} : ${hm(x.min)} (${Math.round(100 * x.min / tot)} %)</title></path>`;
    const am = (a0 + a1) / 2; if (a1 - a0 > 0.32) h += `<text x="${(Math.cos(am) * (R + r) / 2 + cx).toFixed(1)}" y="${(Math.sin(am) * (R + r) / 2 + cy + 5).toFixed(1)}" text-anchor="middle" class="d-pct" fill="${texteSur(x.coul)}" pointer-events="none">${Math.round(100 * x.min / tot)}%</text>`;
    a0 = a1;
  }
  return `<svg viewBox="0 0 260 260" class="ent-donut">${h}<text x="130" y="124" text-anchor="middle" class="d-tot" pointer-events="none">${hm(tot)}</text><text x="130" y="146" text-anchor="middle" class="d-lab" pointer-events="none" style="font-size:${Math.min(11, Math.floor(118 / Math.max(1, actif.length) * 1.7))}px">${esc(actif)}</text></svg>`;
}
function histo(sem, cles, couls, noms) {
  const W = 760, Hh = 250, g = 44, b = 30, n = sem.length; if (!n) return '';
  const max = Math.max(...sem.map(s => s.tot), 1), pas = max > 300 ? 60 : max > 120 ? 30 : 15, haut = Math.ceil(max / pas) * pas, bw = Math.min(46, (W - g - 10) / n * 0.7);
  let h = ''; for (let v = 0; v <= haut; v += pas) { const y = Hh - b - (Hh - b - 16) * v / haut; h += `<line x1="${g}" x2="${W}" y1="${y}" y2="${y}" stroke="#eee"/><text x="${g - 6}" y="${y + 4}" text-anchor="end" class="h-ax">${hm(v)}</text>`; }
  sem.forEach((s, i) => {
    const x = g + (W - g - 10) * (i + 0.5) / n - bw / 2; let y = Hh - b;
    for (const k of cles) { const v = s.par[k] || 0; if (!v) continue; const hh = (Hh - b - 16) * v / haut; y -= hh; h += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" fill="${couls[k]}"><title>Semaine du ${H.frDate(s.lundi).slice(0, 5)} · ${esc(noms[k])} : ${hm(v)}</title></rect>`; }
    h += `<text x="${(x + bw / 2).toFixed(1)}" y="${Hh - b + 16}" text-anchor="middle" class="h-ax">${H.frDate(s.lundi).slice(0, 5)}</text>`;
    if (s.tot) h += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" class="h-v">${hm(s.tot)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${Hh}" class="ent-histo">${h}</svg>`;
}

// ---------- vues ----------
export function vEntrainement() {
  const e = E(), ed = H.canEdit(), av = aValider();
  const tabs = [['bilan', 'Bilan'], ['seances', 'Séances'], ...(ed ? [['valider', `À valider${av.length ? ` (${av.length})` : ''}`], ['themes', 'Thématiques']] : [])];
  const tab = tabs.some(([k]) => k === e.tab) ? e.tab : 'bilan';
  const ss = seancesSaison(), tot = ss.reduce((t, s) => t + dureeSeance(s), 0);
  let h = `<div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">${esc(H.equipe())} · saison ${esc(H.saison())}</span><h2>Entraînement</h2></div>
    <div class="stat"><b>${ss.length}</b><span>séances</span></div><div class="stat"><b>${hm(tot)}</b><span>d’entraînement</span></div>${ed ? `<label class="btn-file">Importer des séances<input type="file" accept=".docx,.pdf" multiple data-entfile hidden></label>` : ''}</div>
  <div class="tabs">${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="entTab" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (!e.seances.length) return h + `<div class="card"><h3>Aucune séance pour l’instant</h3><p>Importez votre document Word des séances (ou les PDF) : chaque exercice est lu avec sa durée, et une thématique vous est proposée. Vous la validez une fois ; elle est ensuite retenue pour toutes les séances où l’exercice revient.</p></div>`;
  if (av.length && tab !== 'valider' && ed) h += `<div class="issue" style="margin-bottom:12px"><b>${av.length} exercice(s) à valider</b> : leur temps est compté avec la thématique proposée en attendant. <button class="mini" data-act="entTab" data-k="valider">Valider</button></div>`;
  if (tab === 'bilan') h += bilan(ss);
  if (tab === 'seances') h += vSeances(ss);
  if (tab === 'valider') h += vValider(av);
  if (tab === 'themes') h += vThemes();
  return h;
}
function filtrees(ss) {
  const f = E().f || {}; return ss.filter(s => (!f.du || s.date >= f.du) && (!f.au || s.date <= f.au) && (!f.mois?.length || f.mois.includes(s.date.slice(0, 7))));
}
function bilan(toutes) {
  const e = E(), f = e.f = e.f || {}, I = index(), ss = filtrees(toutes), M = minutesPar(ss);
  const mois = [...new Set(toutes.map(s => s.date.slice(0, 7)))], nomMois = k => new Date(k + '-15').toLocaleDateString('fr-FR', { month: 'long' });
  let h = `<div class="selj"><span class="lab">Période</span><span class="chips"><button class="chip ${!f.mois?.length && !f.du && !f.au ? 'on' : ''}" data-act="entMois" data-k="">Toute la saison</button>${mois.map(k => `<button class="chip ${f.mois?.includes(k) ? 'on' : ''}" data-act="entMois" data-k="${k}">${nomMois(k)}</button>`).join('')}</span>
    <label class="mut">du <input type="date" data-entf="du" value="${esc(f.du || '')}"></label><label class="mut">au <input type="date" data-entf="au" value="${esc(f.au || '')}"></label></div>`;
  if (!ss.length) return h + '<p class="mut">Aucune séance sur cette période.</p>';
  const noeud = f.noeud && I[f.noeud] ? I[f.noeud].n : null, L = decoupe(noeud, M, I), tot = L.reduce((t, x) => t + x.min, 0);
  const fil = noeud ? [{ id: '', nom: 'Toutes les thématiques' }, ...I[noeud.id].chemin.map((nom, k, a) => { let x = I[noeud.id]; for (let j = a.length - 1; j > k; j--) x = I[x.p.id]; return { id: x.n.id, nom }; })] : [];
  const totS = ss.reduce((t, s) => t + dureeSeance(s), 0);
  h += `<div class="ent-tiles"><div><b>${ss.length}</b><span>séance${ss.length > 1 ? 's' : ''}</span></div><div><b>${hm(totS)}</b><span>au total</span></div><div><b>${hm(totS / ss.length)}</b><span>par séance</span></div>${noeud ? `<div><b>${hm(tot)}</b><span>${esc(noeud.nom)} · ${Math.round(100 * tot / totS)} % du temps</span></div>` : ''}</div>`;
  if (fil.length) h += `<p class="ent-fil">${fil.map((x, k) => k === fil.length - 1 ? `<b>${esc(x.nom)}</b>` : `<a href="javascript:void 0" data-act="entNoeud" data-k="${esc(x.id)}">${esc(x.nom)}</a>`).join(' › ')}</p>`;
  // camembert + tableau
  h += `<div class="ent-g"><div class="card ent-c">${donut(L, tot, noeud ? noeud.nom : 'au total')}<p class="mut" style="text-align:center;margin:4px 0 0">Touchez une part pour voir son détail.</p></div>
  <div class="card ent-t"><table><thead><tr><th class="g">${noeud ? esc(noeud.nom) : 'Thématique'}</th><th>Temps</th><th>%</th><th class="g" style="width:40%"></th></tr></thead><tbody>${L.sort((a, b) => b.min - a.min).map(x => `<tr ${x.enf ? `data-act="entNoeud" data-k="${esc(x.id)}" style="cursor:pointer"` : ''}><td class="nom"><span class="pastille" style="background:${x.coul}"></span>${esc(x.nom)}${x.enf ? ' <span class="mut">›</span>' : ''}</td><td class="big">${hm(x.min)}</td><td>${Math.round(100 * x.min / tot)} %</td><td><div class="barre"><i style="width:${(100 * x.min / Math.max(...L.map(y => y.min))).toFixed(1)}%;background:${x.coul}"></i></div></td></tr>`).join('')}</tbody></table></div></div>`;
  // semaines
  const sem = {}; for (const s of ss) { const k = lundi(s.date), Ms = minutesPar([s]), Ls = decoupe(noeud, Ms, I); const o = sem[k] = sem[k] || { lundi: k, par: {}, tot: 0 }; for (const x of Ls) { o.par[x.id] = (o.par[x.id] || 0) + x.min; o.tot += x.min; } }
  const S = Object.values(sem).sort((a, b) => a.lundi.localeCompare(b.lundi)), couls = Object.fromEntries(L.map(x => [x.id, x.coul])), noms = Object.fromEntries(L.map(x => [x.id, x.nom]));
  h += `<div class="card"><h3>Semaine par semaine${noeud ? ' · ' + esc(noeud.nom) : ''}</h3><div class="ent-leg">${L.map(x => `<span><i style="background:${x.coul}"></i>${esc(x.nom)}</span>`).join('')}</div>${histo(S, L.map(x => x.id), couls, noms)}</div>`;
  // détail complet (tous niveaux)
  const lig = (n, prof) => { const v = cumul(n, M); if (v < 0.01) return ''; return `<tr class="niv${prof}"><td class="nom" style="padding-left:${10 + prof * 18}px"><span class="pastille" style="background:${couleur(n.id, I)}"></span>${esc(n.nom)}</td><td>${hm(v)}</td><td>${Math.round(100 * v / totS)} %</td></tr>` + (M[n.id] && (n.enf || []).length ? `<tr class="niv${prof + 1}"><td class="nom mut" style="padding-left:${28 + prof * 18}px">sans précision</td><td class="mut">${hm(M[n.id])}</td><td class="mut">${Math.round(100 * M[n.id] / totS)} %</td></tr>` : '') + (n.enf || []).map(c => lig(c, prof + 1)).join(''); };
  h += `<details class="card"><summary style="cursor:pointer"><b>Détail de toutes les thématiques</b></summary><table class="ent-arbre"><thead><tr><th class="g">Thématique</th><th>Temps</th><th>% du total</th></tr></thead><tbody>${themes().map(n => lig(n, 0)).join('')}${M._nc ? `<tr><td class="nom"><span class="pastille" style="background:${NC.coul}"></span>Non classé</td><td>${hm(M._nc)}</td><td>${Math.round(100 * M._nc / totS)} %</td></tr>` : ''}</tbody></table></details>`;
  return h;
}
function chipsTh(th, I) { return (th?.length ? th : [{ t: '_nc', p: 1 }]).map(y => `<span class="th-chip" style="border-color:${couleur(y.t, I)}"><i style="background:${couleur(y.t, I)}"></i>${esc(nomTheme(y.t, I))}${th?.length > 1 ? ` <small>${Math.round(100 * y.p)} %</small>` : ''}</span>`).join(' '); }
function optionsTh(sel, I, vide = '— thématique —') {
  const o = (n, prof) => `<option value="${esc(n.id)}" ${sel === n.id ? 'selected' : ''}>${'\u00a0\u00a0\u00a0'.repeat(prof)}${esc(n.nom)}</option>` + (n.enf || []).map(c => o(c, prof + 1)).join('');
  return `<option value="">${vide}</option>${themes().map(n => o(n, 0)).join('')}`;
}
function vSeances(ss) {
  const e = E(), I = index(), ed = H.canEdit(), ouv = e.ouv;
  return `<div class="card scroll" style="padding:0"><table class="ent-s"><tbody>${[...ss].reverse().map(s => {
    const d = dureeSeance(s), M = minutesPar([s]), L = decoupe(null, M, I), nv = s.exos.filter(x => !x.ok && !x.exclu).length;
    const tete = `<tr class="ent-sl ${ouv === s.id ? 'on' : ''}" data-act="entOuv" data-k="${esc(s.id)}" style="cursor:pointer"><td class="nom">${esc(H.frDate(s.date))}${s.id !== s.date ? ' <small class="mut">(2e séance)</small>' : ''}<small>${esc(s.objectif || '')}</small></td><td class="big">${hm(d)}</td><td style="width:42%"><div class="barre-s">${L.map(x => `<i style="width:${(100 * x.min / d).toFixed(1)}%;background:${x.coul}" title="${esc(x.nom)} : ${hm(x.min)}"></i>`).join('')}</div></td><td>${nv ? `<span class="pill">${nv} à valider</span>` : '<span class="ok">✓</span>'}</td></tr>`;
    if (ouv !== s.id) return tete;
    const dbl = s.exos.filter((x, i) => i && x.cle === s.exos[i - 1].cle && x.duree === s.exos[i - 1].duree).length;
    return tete + `<tr><td colspan="4" style="background:#faf7f7;padding:12px 14px">
      ${ed ? `<div class="row" style="margin-bottom:8px"><label class="mut">Date <input type="date" data-entdate="${esc(s.id)}" value="${esc(s.date)}"></label><span class="grow"></span><button class="mini ghost" data-act="entSuppr" data-k="${esc(s.id)}">Supprimer la séance</button></div>` : ''}
      ${dbl ? `<div class="issue" style="margin:0 0 8px">Le même exercice est écrit ${dbl + 1} fois de suite : si c’est une copie en trop dans le Word, décochez « compté » sur les lignes en double.</div>` : ''}
      <table class="ent-ex"><thead><tr><th class="g">Exercice</th><th>Durée</th><th class="g">Thématique</th>${ed ? '<th>Compté</th>' : ''}</tr></thead><tbody>${s.exos.map((x, i) => `<tr class="${x.exclu ? 'exclu' : ''}"><td class="nom">${esc(x.titre)}${x.desc ? `<small>${esc(x.desc)}</small>` : ''}${x.focus ? `<small><b>Focus :</b> ${esc(x.focus)}</small>` : ''}</td>
        <td>${ed ? `<input class="in-t" inputmode="numeric" data-entduree="${esc(s.id)}|${i}" value="${x.duree}" style="width:52px"> min` : x.duree + ' min'}</td>
        <td>${chipsTh(x.th, I)}${x.ok ? '' : ' <span class="pill">proposé</span>'}${ed ? `<div style="margin-top:4px"><select data-entth="${esc(s.id)}|${i}">${optionsTh('', I, 'Changer pour cette séance seulement…')}</select></div>` : ''}</td>
        ${ed ? `<td><input type="checkbox" data-entexclu="${esc(s.id)}|${i}" ${x.exclu ? '' : 'checked'}></td>` : ''}</tr>`).join('')}</tbody></table>
      <p class="mut" style="margin:8px 0 0">${esc(s.fichier || '')}</p></td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function vValider(av) {
  const I = index(), e = E(), conn = Object.keys(e.cfg.connus || {}).length;
  if (!av.length) return `<div class="issue ok">Tous les exercices sont validés.${conn ? ` ${conn} exercice(s) connus : ils seront reconnus automatiquement dans les prochaines séances.` : ''}</div>${conn ? vConnus(I) : ''}`;
  const pret = av.filter(g => g.th?.length).length;
  let h = `<div class="row" style="margin-bottom:10px"><p class="mut grow" style="margin:0">Chaque exercice est regroupé avec toutes les séances où il revient. Vérifiez la thématique proposée, corrigez-la si besoin, puis validez : elle sera retenue pour les prochaines séances. Un exercice peut compter pour deux thématiques (temps partagé).</p>${pret ? `<button data-act="entValTout">Valider les ${pret} propositions</button>` : ''}</div>`;
  h += av.map(g => { const th = g.th || [], k = esc(g.cle);
    return `<div class="card ent-v"><div class="row" style="align-items:flex-start"><div class="grow"><b>${esc(g.titre)}</b> <span class="mut">· ${g.n} fois · ${hm(g.min)}</span> <span style="margin-left:6px">${chipsTh(th, I)}</span>${g.ex.desc ? `<p class="mut" style="margin:4px 0 0">${esc(g.ex.desc)}</p>` : ''}${g.ex.obj ? `<p class="mut" style="margin:2px 0 0"><b>Objectif :</b> ${esc(g.ex.obj)}</p>` : ''}</div></div>
    <div class="row ent-vs"><label>Thématique<br><select data-entv="${k}|0">${optionsTh(th[0]?.t || '', I)}</select></label>
      <label>2e thématique (facultatif)<br><select data-entv="${k}|1">${optionsTh(th[1]?.t || '', I, '— aucune —')}</select></label>
      ${th[1] ? `<label>Part de la 1re<br><select data-entvp="${k}">${[25, 33, 50, 67, 75].map(p => `<option value="${p}" ${Math.round(100 * th[0].p) === p ? 'selected' : ''}>${p} %</option>`).join('')}</select></label>` : ''}
      <span class="grow"></span><button ${th.length ? '' : 'disabled'} data-act="entVal" data-k="${k}">Valider</button></div></div>`; }).join('');
  return h + (conn ? vConnus(I) : '');
}
function vConnus(I) {
  const C = E().cfg.connus || {}, L = Object.entries(C).sort((a, b) => a[0].localeCompare(b[0]));
  return `<details class="card"><summary style="cursor:pointer"><b>Exercices déjà validés (${L.length})</b> <span class="mut">· reconnus automatiquement à chaque import</span></summary><table class="ent-ex"><tbody>${L.map(([k, th]) => `<tr><td class="nom">${esc(titreDe(k))}</td><td>${chipsTh(th, I)}</td><td><button class="mini ghost" data-act="entOublie" data-k="${esc(k)}">Revoir</button></td></tr>`).join('')}</tbody></table></details>`;
}
const titreDe = cle => { for (const s of E().seances) for (const x of s.exos) if (x.cle === cle) return x.titre; return cle; };
function vThemes() {
  const I = index(), M = minutesPar(E().seances);
  const lig = (n, prof, freres, i) => `<div class="th-l" style="margin-left:${prof * 26}px"><span class="pastille" style="background:${couleur(n.id, I)}"></span>${prof === 0 ? `<input type="color" data-entcoul="${esc(n.id)}" value="${esc(couleurFam(n, themes().indexOf(n)))}" title="Couleur de la famille">` : ''}
    <input class="in-t" data-entnom="${esc(n.id)}" value="${esc(n.nom)}"><span class="mut">${hm(cumul(n, M))}</span><span class="grow"></span>
    <button class="mini ghost" data-act="entMonte" data-k="${esc(n.id)}" ${i ? '' : 'disabled'} title="Monter">↑</button><button class="mini ghost" data-act="entDesc" data-k="${esc(n.id)}" ${i < freres - 1 ? '' : 'disabled'} title="Descendre">↓</button>
    <button class="mini ghost" data-act="entAjout" data-k="${esc(n.id)}">+ sous-thème</button><button class="mini ghost" data-act="entSupTh" data-k="${esc(n.id)}">Supprimer</button></div>` + (n.enf || []).map((c, j) => lig(c, prof + 1, n.enf.length, j)).join('');
  return `<div class="card"><h3>Thématiques</h3><p class="mut">Renommez, ajoutez, déplacez ou supprimez comme vous voulez : les séances déjà comptées suivent. Le temps d’un thème supprimé revient au thème du dessus (ou à « Non classé »).</p>
    ${themes().map((n, i) => lig(n, 0, themes().length, i)).join('')}<div class="row" style="margin-top:12px"><button class="ghost" data-act="entAjout" data-k="">+ grande famille</button>${E().cfg.themes ? '<button class="mini ghost" data-act="entDefaut">Revenir au classement de départ</button>' : ''}</div></div>`;
}

// ---------- modifications ----------
const sauveCfg = () => H.ecrire('config/entrainement', E().cfg);
const sauveSeance = s => H.ecrire('seances/' + s.id, s);
function arbre() { if (!E().cfg.themes) E().cfg.themes = JSON.parse(JSON.stringify(THEMES_DEFAUT)); return E().cfg.themes; }
function trouve(id, L = arbre(), p = null) { for (const n of L) { if (n.id === id) return { n, L, p }; const r = trouve(id, n.enf || [], n); if (r) return r; } return null; }
function valider(cle, th) {
  const e = E(); e.cfg.connus = { ...(e.cfg.connus || {}), [cle]: th }; sauveCfg();
  for (const s of e.seances) { let ch = false; for (const x of s.exos) if (x.cle === cle && !x.perso) { x.th = th; x.ok = true; ch = true; } if (ch) sauveSeance(s); }
}
export function clic(d) {
  const e = E(), I = index();
  switch (d.act) {
    case 'entTab': e.tab = d.k; H.render(); return true;
    case 'entNoeud': e.f = { ...(e.f || {}), noeud: d.k && !d.k.includes(':') ? d.k : '' }; H.render(); return true;
    case 'entMois': { const f = e.f = e.f || {}; f.du = f.au = ''; f.mois = !d.k ? [] : f.mois?.includes(d.k) ? f.mois.filter(x => x !== d.k) : [...(f.mois || []), d.k]; H.render(); return true; }
    case 'entOuv': e.ouv = e.ouv === d.k ? '' : d.k; H.render(); return true;
    case 'entVal': { const g = aValider().find(x => x.cle === d.k); if (g?.th?.length) { valider(g.cle, g.th); H.toast(`« ${g.titre} » validé`); H.render(); } return true; }
    case 'entValTout': { const L = aValider().filter(g => g.th?.length); for (const g of L) valider(g.cle, g.th); H.toast(`${L.length} exercice(s) validé(s)`); H.render(); return true; }
    case 'entOublie': { const C = { ...(e.cfg.connus || {}) }; delete C[d.k]; e.cfg.connus = C; sauveCfg(); for (const s of e.seances) { let ch = false; for (const x of s.exos) if (x.cle === d.k && !x.perso) { x.ok = false; ch = true; } if (ch) sauveSeance(s); } e.tab = 'valider'; H.render(); return true; }
    case 'entSuppr': { if (!confirm('Supprimer cette séance ?')) return true; H.effacer('seances/' + d.k); e.seances = e.seances.filter(s => s.id !== d.k); e.ouv = ''; H.render(); return true; }
    case 'entAjout': { const T = arbre(), n = { id: 't' + Date.now().toString(36), nom: d.k ? 'Nouveau sous-thème' : 'Nouvelle famille' }; if (!d.k) { n.coul = COULEURS[T.length % COULEURS.length]; T.push(n); } else { const r = trouve(d.k); (r.n.enf = r.n.enf || []).push(n); } sauveCfg(); H.render(); setTimeout(() => { const i = document.querySelector(`[data-entnom="${n.id}"]`); if (i) { i.focus(); i.select(); } }, 50); return true; }
    case 'entMonte': case 'entDesc': { const r = trouve(d.k); if (!r) return true; const i = r.L.indexOf(r.n), j = i + (d.act === 'entMonte' ? -1 : 1); if (j < 0 || j >= r.L.length) return true; [r.L[i], r.L[j]] = [r.L[j], r.L[i]]; sauveCfg(); H.render(); return true; }
    case 'entSupTh': {
      const r = trouve(d.k); if (!r) return true; const M = minutesPar(e.seances), v = cumul(r.n, M), vers = r.p ? r.p.id : '_nc';
      if (!confirm(`Supprimer « ${r.n.nom} »${(r.n.enf || []).length ? ' et ses sous-thèmes' : ''} ?${v ? `\n${hm(v)} d’exercices passeront dans « ${r.p ? r.p.nom : 'Non classé'} ».` : ''}`)) return true;
      const ids = []; (function va(n) { ids.push(n.id); (n.enf || []).forEach(va); })(r.n); r.L.splice(r.L.indexOf(r.n), 1);
      const remap = th => { const o = []; for (const y of th || []) { const t = ids.includes(y.t) ? vers : y.t, ex = o.find(z => z.t === t); if (ex) ex.p += y.p; else o.push({ t, p: y.p }); } return o.filter(y => y.t !== '_nc'); };
      e.cfg.connus = Object.fromEntries(Object.entries(e.cfg.connus || {}).map(([k, th]) => [k, remap(th)]));
      sauveCfg(); for (const s of e.seances) if (s.exos.some(x => (x.th || []).some(y => ids.includes(y.t)))) { s.exos.forEach(x => { x.th = remap(x.th); }); sauveSeance(s); }
      H.render(); return true; }
    case 'entDefaut': { if (!confirm('Revenir au classement de départ ? Les thèmes ajoutés seront retirés (leur temps passera en « Non classé »).')) return true; e.cfg.themes = null; delete e.cfg.themes; sauveCfg(); H.render(); return true; }
  }
  return false;
}
export async function change(d, t) {
  const e = E(), I = index();
  if (d.entfile !== undefined) { const fs = [...t.files]; t.value = ''; if (fs.length) await importer(fs); return true; }
  if (d.entf !== undefined) { const f = e.f = e.f || {}; f[d.entf] = t.value; f.mois = []; H.render(); return true; }
  if (d.entnom !== undefined) { const r = trouve(d.entnom); if (r && t.value.trim()) { r.n.nom = t.value.trim(); sauveCfg(); } return true; }
  if (d.entcoul !== undefined) { const r = trouve(d.entcoul); if (r) { r.n.coul = t.value; sauveCfg(); H.render(); } return true; }
  if (d.entv !== undefined) { // proposition modifiée avant validation (toutes les occurrences de l'exercice)
    const [cle, k] = d.entv.split('|'), g = aValider().find(x => x.cle === cle); if (!g) return true;
    let th = [...(g.th || [])]; if (k === '0') th[0] = t.value ? { t: t.value, p: th[1] ? th[0]?.p || 0.5 : 1 } : null; else th[1] = t.value ? { t: t.value, p: 0 } : null;
    th = th.filter(Boolean); if (th.length === 2) { const p = th[0].p && th[0].p < 1 ? th[0].p : 0.5; th[0].p = p; th[1].p = +(1 - p).toFixed(4); } else if (th.length === 1) th[0].p = 1;
    for (const s of e.seances) { let ch = false; for (const x of s.exos) if (x.cle === cle && !x.ok) { x.th = th; ch = true; } if (ch) sauveSeance(s); }
    H.render(); return true; }
  if (d.entvp !== undefined) { const g = aValider().find(x => x.cle === d.entvp); if (!g || g.th.length < 2) return true; const p = +t.value / 100, th = [{ t: g.th[0].t, p }, { t: g.th[1].t, p: +(1 - p).toFixed(4) }];
    for (const s of e.seances) { let ch = false; for (const x of s.exos) if (x.cle === d.entvp && !x.ok) { x.th = th; ch = true; } if (ch) sauveSeance(s); } H.render(); return true; }
  const ref = v => { const [sid, i] = v.split('|'); const s = e.seances.find(x => x.id === sid); return s ? [s, s.exos[+i]] : []; };
  if (d.entth !== undefined) { const [s, x] = ref(d.entth); if (x && t.value) { x.th = [{ t: t.value, p: 1 }]; x.ok = true; x.perso = true; sauveSeance(s); H.render(); } return true; }
  if (d.entduree !== undefined) { const [s, x] = ref(d.entduree); const v = +t.value; if (x && v >= 0 && v < 300) { x.duree = v; sauveSeance(s); H.render(); } else H.toast('Durée en minutes'); return true; }
  if (d.entexclu !== undefined) { const [s, x] = ref(d.entexclu); if (x) { if (t.checked) delete x.exclu; else x.exclu = true; sauveSeance(s); H.render(); } return true; }
  if (d.entdate !== undefined) { const s = e.seances.find(x => x.id === d.entdate); if (s && t.value) { s.date = t.value; s.dateCorrigee = true; s.saison = saisonDe(t.value); sauveSeance(s); H.render(); } return true; }
  return false;
}
