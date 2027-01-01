// ===== U13M Espoir (sélection de l'Oise) : troisième équipe, à la charte Oise Basketball =====
// Trois pages : Matchs, Joueurs, TIC (la saison). Données à part : o13_matchs et o13_joueurs.
// Statistiques : dnk.js (lecture du fichier Donkidunk), oicalc.js (calculs), oivues.js (écrans et images).
import * as V from './oivues.js';
import { cleE } from './oicalc.js';
import { ouvrir, decoupage, changerCamp, ajouterRebond } from './oiedit.js';
// génération de la sélection (la sélection U13 travaille sur une année civile, pas sur une saison) : chaque joueur et chaque match en porte le numéro
let H = null; const D = () => H.st.o13; export const GEN = '2014';
export function init(h, outils) { H = h; V.init(h, outils);
  document.addEventListener('toggle', e => { if (e.target.matches?.('details.oi-sc')) H.st.o13det = e.target.open; }, true);
  document.addEventListener('input', e => { if (e.target.matches?.('input[data-o13sc]')) taper(e.target); });
  document.addEventListener('change', e => { if (e.target.matches?.('input[data-o13sc]')) noterScore(e.target); });
  document.addEventListener('change', e => { const t = e.target; if (t.matches?.('#app select[data-o13s]')) { (H.st.o13tab = H.st.o13tab || {})[t.dataset.o13s] = t.value; H.render(); document.querySelector(`#app select[data-o13s="${t.dataset.o13s}"]`)?.focus({ preventScroll: true }); return; } if (!t.matches?.('input[data-o13dnk]')) return; const m = tous().find(x => x.id === t.dataset.o13dnk), f = t.files[0]; t.value = ''; if (m && f && H.canEdit()) V.importer(f, m, x => { garder({ ...m, ...x }); H.render(); }); }); }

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
// ----- scores officiels : fichier tic.json du site (scores et départements seulement), relu à l'ouverture et au retour dans l'appli -----
// scores : { n° : « 42-35 » } dans l'ordre de la rencontre du planning ; rangs : { B: [1er, 2e, 3e] } seulement si une égalité à trois a été départagée
const FIX = { 3: ['A', 'Seine-Maritime', 'Mayotte'], 9: ['A', 'Eure', 'Mayotte'], 15: ['A', 'Seine-Maritime', 'Eure'], 4: ['B', 'Aisne', 'Réunion'], 10: ['B', 'Oise', 'Aisne'], 22: ['B', 'Oise', 'Réunion'], 12: ['C', 'Pas-de-Calais', 'Orne'], 18: ['C', 'Somme', 'Orne'], 24: ['C', 'Pas-de-Calais', 'Somme'], 6: ['D', 'Nord', 'Manche'], 16: ['D', 'Calvados', 'Manche'], 21: ['D', 'Nord', 'Calvados'] };
const KO = { 25: ['1A', '2B'], 26: ['1B', '2A'], 31: ['1C', '2D'], 32: ['1D', '2C'], 29: ['3A', '3B'], 35: ['3C', '3D'], 41: ['3A', '3C'], 47: ['3B', '3D'], 50: ['3A', '3D'], 52: ['3B', '3C'], 37: ['P25', 'P31'], 38: ['P26', 'P32'], 43: ['V25', 'V31'], 44: ['V26', 'V32'], 54: ['V37', 'V38'], 56: ['P37', 'P38'], 58: ['P43', 'P44'], 60: ['V43', 'V44'] };
const CLE = 'o13-tic'; let OFF = { scores: {}, rangs: {} }, luA = 0;
const propre = d => { const o = { maj: typeof d?.maj === 'string' ? d.maj.slice(0, 40) : '', scores: {}, rangs: {} };
  for (const [k, v] of Object.entries(d?.scores || {})) if ((FIX[k] || KO[k]) && /^\d{1,3}-\d{1,3}$/.test(v)) o.scores[k] = v.split('-').map(Number);
  for (const [q, L] of Object.entries(d?.rangs || {})) if (POULES[q] && Array.isArray(L) && L.length === 3 && POULES[q].every(x => L.includes(x))) o.rangs[q] = L;
  return o; };
// TIC 2026 terminé (finales le 31/12/2026) : les scores officiels sont gardés ici une fois pour toutes, l'appli ne relit plus tic.json
const FINAL = {"maj":"2026-12-31T11:41:00+01:00","scores":{"3":"81-14","4":"36-34","6":"45-25","9":"49-19","10":"81-10","12":"76-7","15":"47-16","16":"44-27","18":"59-12","21":"55-36","22":"55-28","24":"45-33","25":"47-24","26":"49-26","29":"23-46","31":"44-37","32":"40-27","35":"11-62","37":"34-50","38":"38-33","41":"45-41","43":"47-32","44":"37-31","47":"34-45","50":"15-61","52":"70-12","54":"37-31","56":"50-26","58":"20-66","60":"41-37"},"rangs":{}};
export async function lireScores() { if (!luA) { luA = Date.now(); OFF = propre(FINAL); try { localStorage.removeItem(CLE); } catch { } } return 'pareil'; }
// Réglages › Résultats TIC : l'appli ne peut pas lire elle-même la page des organisateurs (claude.ai refuse la lecture depuis un autre site) ; elle relit les scores officiels publiés avec elle
export function corpsResultats() { const br = H.st.o13br || {}, nb = [...Object.keys(FIX), ...Object.keys(KO)].filter(k => affiche(k)).length;
  const li = k => { const m = matchO(k), [a, b] = m ? (m.p.cote ? [m.adversaire, 'Oise'] : ['Oise', m.adversaire]) : FIX[k] ? FIX[k].slice(1) : KO[k].map(equipe); if (!a || !b || (m && !m.p.connu)) return '';
    const v = br[k] || affiche(k) || ['', ''], c = i => `<input type="number" inputmode="numeric" min="0" max="250" data-o13sc="${k}" data-i="${i}" value="${H.esc(v[i] ?? '')}" aria-label="Score ${H.esc(i ? b : a)}">`;
    return `<div class="r${a === 'Oise' || b === 'Oise' ? ' o' : ''}"><span>${H.esc(a)}</span>${c(0)}<i>-</i>${c(1)}<span>${H.esc(b)}</span></div>`; };
  const g = (t, L) => { const h = L.map(li).join(''); return h ? `<div class="oi-g">${t}</div>${h}` : ''; }, po = q => Object.keys(FIX).filter(k => FIX[k][0] === q);
  const d = new Date(OFF.maj || NaN), q = isNaN(d) ? '' : ` · mis à jour le ${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Paris' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', 'h')}`;
  return `<p class="mut" style="margin:0 0 10px">Le TIC est terminé : les scores officiels, recopiés de la page des organisateurs (dernière mise à jour le 31/12/2026 à 11h41), sont gardés dans l’appli. « Corriger un score à la main » est un secours : un score tapé passe avant celui des organisateurs, et vider les deux cases l’efface.</p><p class="oi-al">${nb ? `${nb} score${nb > 1 ? 's' : ''}${q}` : 'Aucun score pour l’instant'}</p><details class="oi-sc"${H.st.o13det ? ' open' : ''}><summary>Corriger un score à la main</summary>${g('Poule B', po('B'))}${g('Poule A', po('A'))}${g('Phase finale', Object.keys(KO))}${g('Poule C', po('C'))}${g('Poule D', po('D'))}</details>`; }
// scores tapés par l'entraîneur (Réglages › Résultats TIC) : un seul document, à part des matchs ; ils passent avant les scores officiels
const SC = 'tic26-scores', lesM = () => D().matchs.filter(m => m.id !== SC), saisie = () => { const o = {}; for (const [k, v] of Object.entries(D().matchs.find(m => m.id === SC)?.scores || {})) if ((FIX[k] || KO[k]) && Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) o[k] = v; return o; };
const pub = k => saisie()[k] || OFF.scores[k];
const matchO = k => PROG[k] && parcours().find(m => m.p.k === +k), affiche = k => { const m = matchO(k); return m ? (m.nous != null && m.eux != null ? (m.p.cote ? [m.eux, m.nous] : [m.nous, m.eux]) : null) : pub(k); };
function taper(t) { const k = t.dataset.o13sc, br = H.st.o13br = H.st.o13br || {}, v = [...document.querySelectorAll(`input[data-o13sc="${k}"]`)].map(x => x.value.trim() === '' ? '' : Math.max(0, Math.min(250, n(x.value) ?? 0))); br[k] = v; return [k, v, br]; }
function noterScore(t) { const [k, v, br] = taper(t); if (!H.canEdit() || (v[0] === '') !== (v[1] === '')) return; delete br[k]; const w = v[0] === '' ? null : v, a = affiche(k); if (String(a || '') === String(w || '')) return;
  const m = matchO(k); if (m) garder({ ...m, nous: w ? w[m.p.cote] : null, eux: w ? w[1 - m.p.cote] : null, p: { ...m.p, off: false } });
  else { const s = saisie(); if (w) s[k] = w; else delete s[k]; const x = { id: SC, generation: GEN, scores: s }; D().matchs = [...lesM(), x]; H.ecrire('o13_matchs/' + SC, x); }
  V.toast(w ? 'Score enregistré' : 'Score effacé'); }
const idT = k => 'tic26-' + k, doc = k => D().matchs.find(m => m.id === idT(k));
// score d'une rencontre, dans l'ordre du planning : match de l'Oise saisi par l'entraîneur, sinon score tapé, sinon score officiel
const scP = k => { const d = PROG[k] && doc(k); return d && d.nous != null && d.eux != null ? (+k === 25 || +k === 29 ? [d.eux, d.nous] : [d.nous, d.eux]) : pub(k); };
function bilanPoule(q) { const B = Object.fromEntries(POULES[q].map(x => [x, { v: 0, d: 0 }]));
  for (const [k, [p, a, b]] of Object.entries(FIX)) { const x = p === q && scP(k); if (!x || x[0] === x[1]) continue; B[x[0] > x[1] ? a : b].v++; B[x[0] > x[1] ? b : a].d++; }
  return B; }
// rang certain : 2 victoires = 1er, 2 défaites = 3e, 1 partout = 2e si un autre a 2 victoires ou 2 défaites ; égalité à trois : ordre de l'organisateur
function rangsPoule(q) { const B = bilanPoule(q), R = [null, null, null];
  for (const x of POULES[q]) { if (B[x].v === 2) R[0] = x; else if (B[x].d === 2) R[2] = x; }
  if (R[0] && R[2]) R[1] = POULES[q].find(x => x !== R[0] && x !== R[2]);
  return R[0] || R[2] ? R : OFF.rangs[q] || R; }
function equipe(ref) { const t = ref[0], k = ref.slice(1); if (t !== 'V' && t !== 'P') return rangsPoule(k)[+t - 1];
  const x = scP(k); if (!x || x[0] === x[1]) return null; return equipe(KO[k][(x[0] > x[1]) === (t === 'V') ? 0 : 1]); }
const prevu = (k, avant) => { const [j, heure, g, etape, adv, det] = PROG[k], autre = { 44: 43, 43: 44, 38: 37, 37: 38 }[avant];
  const cote = k === 25 || k === 29 || avant === 44 || avant === 38 ? 1 : 0, off = pub(k), d = doc(k); // place de l'Oise dans la rencontre
  const gen = adv || `${k === 60 || k === 54 ? 'Vainqueur' : 'Perdant'} du n° ${autre}`, nom = FIX[k] ? null : equipe(KO[k][1 - cote]);
  const mien = d?.adversaire && d.adversaire !== gen ? d.adversaire : '', sais = d?.nous != null && d?.eux != null;
  return { id: idT(k), date: `2026-12-${j}`, heure, lieu: `Gymnase ${g}, ${G[g]}`, tournoi: TOURNOI, ...(d || {}), adversaire: mien || nom || gen,
    nous: sais ? d.nous : off ? off[cote] : null, eux: sais ? d.eux : off ? off[1 - cote] : null, p: { k, etape, det: mien || nom ? '' : det || '', off: !sais && !!off, auto: !mien, cote, connu: !!(mien || nom || FIX[k]) } }; };
// match à enregistrer : un score ou un adversaire officiel n'est pas recopié, il suivra une correction de l'organisateur
function garder(m) { const { p, ...y } = m; if (p?.off) y.nous = y.eux = null; if (p?.auto) y.adversaire = ''; y.generation = y.generation || GEN; delete y.saison; D().matchs = [...D().matchs.filter(z => z.id !== y.id), y]; H.ecrire('o13_matchs/' + y.id, y); }
// après l'affichage d'une page : images à dessiner
// bilan TIC : seulement les matchs du tournoi (programme, ou match ajouté à la main entre le 28 et le 30 décembre) ; un match de préparation reste à part
const duTic = m => !!m.p || (m.date >= '2026-12-28' && m.date <= '2026-12-30');
const pourJ = () => [tous().filter(duTic), tous().filter(m => !duTic(m))];
export function apres(v, id) { if (v === 'p') { V.dessinerJ(D().joueurs.find(j => j.id === id), ...pourJ()); return; } const m = v === 'o' ? tous().find(x => x.id === id) : null; if (m ? V.aStats(m) : v === 'saison') V.dessiner(m, tous().filter(duTic)); }
const joue = m => m.nous != null && m.eux != null;
const issue = m => !joue(m) ? '' : m.nous > m.eux ? 'v' : m.nous < m.eux ? 'd' : 'n';
const parDate = (a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.heure || '').localeCompare(b.heure || '');
const jour = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }); };
const sem = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? 'date ?' : x.toLocaleDateString('fr-FR', { weekday: 'long' }); };
const moy = (L, f) => L.length ? (L.reduce((s, m) => s + f(m), 0) / L.length).toFixed(1).replace(/\.0$/, '').replace('.', ',') : '–';
const ajout = (act, l) => H.canEdit() ? `<button class="oi-b mini" data-act="${act}">＋ ${l}</button>` : '';
// classement de la poule : choisi à la main, sinon calculé dès qu'il est certain
function rang() { const r = doc(22)?.rang; if (r) return { r, sur: false }; const i = rangsPoule('B').indexOf('Oise'); return i < 0 ? { r: null } : { r: i + 1, sur: true }; }
const vd = b => [b.v && `${b.v} victoire${b.v > 1 ? 's' : ''}`, b.d && `${b.d} défaite${b.d > 1 ? 's' : ''}`].filter(Boolean).join(', ');
const majTxt = () => { const d = new Date(OFF.maj || NaN); return isNaN(d) || !Object.keys(OFF.scores).length ? '' : `<p class="oi-maj">Scores officiels relevés le ${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}</p>`; };
function parcours() { const L = [prevu(10), prevu(22)], { r } = rang();
  if (r === 3) L.push(...[29, 47, 52].map(k => prevu(k)));
  else if (r) for (let k = r === 1 ? 26 : 25, a = null; k;) { const m = prevu(k, a); L.push(m); a = k; k = { v: PROG[k][6], d: PROG[k][7] }[issue(m)]; }
  return L; }
const tous = () => { const T = parcours(), vus = new Set(T.map(m => m.id)); return [...T, ...lesM().filter(m => !vus.has(m.id))].sort(parDate); };
const h_ = h => (h || '').replace(':', 'h');
const court = k => { const [j, h, g] = PROG[k]; return `${{ 28: 'lun.', 29: 'mar.', 30: 'mer.' }[j]} ${h_(h)} · gym. ${g}`; };
function carteRang() { const { r, sur } = rang(), ed = H.canEdit();
  const L = [[1, '1er', 'Quart de finale', court(26), 'contre le 2e de la poule A'], [2, '2e', 'Quart de finale', court(25), 'contre le 1er de la poule A'], [3, '3e', 'Places 9 à 12', court(29), 'puis 2 autres matchs']];
  return `<div class="oi-k"><p>Classement de la poule B${sur ? ` <small>${vd(bilanPoule('B').Oise)}</small>` : ed && !r ? ' <small>à choisir lundi soir</small>' : ''}</p><div>${L.map(([k, l, a, b, c]) => `<${ed ? `button data-act="o13r" data-r="${k}"` : 'div'} class="${r === k ? 'on' : ''}"><b>${l}</b><span>${a}<small>${b}<br>${c}</small></span></${ed ? 'button' : 'div'}>`).join('')}</div></div>`; }
// ----- matchs d'adversaires à aller voir : ceux qui peuvent décider du prochain match de l'Oise, à un moment et un endroit accessibles -----
// [n°, jour, heure, gymnase, dispo (libre / joue / meme), pourquoi] ; les gymnases 3 et 4 sont dans le même complexe à Oignies
const VOIR = {
  0: [[4, 28, '14:15', 4, 'libre', 'Vos deux adversaires du jour, dans votre gymnase'], [3, 28, '14:15', 3, 'meme', 'Poule A : votre adversaire de mardi en viendra'],
    [9, 28, '15:30', 3, 'joue', 'Poule A : votre adversaire de mardi en viendra'], [15, 28, '16:45', 3, 'libre', 'Poule A, entre vos deux matchs, même complexe']],
  1: [[32, 29, '10:30', 2, 'libre', 'Votre adversaire suivant, juste après votre quart'], [31, 29, '10:30', 1, 'meme', 'Adversaires possibles mercredi']],
  2: [[31, 29, '10:30', 1, 'libre', 'Votre adversaire suivant, juste après votre quart'], [32, 29, '10:30', 2, 'meme', 'Adversaires possibles mercredi']],
  3: [[35, 29, '10:30', 5, 'libre', 'Vos deux prochains adversaires, même gymnase'], [41, 29, '15:00', 5, 'libre', 'Le 3e de la poule C, votre adversaire de mercredi']] };
const nomRef = x => equipe(x) || `${{ 1: '1er', 2: '2e', 3: '3e' }[x[0]]} poule ${x[1]}`;
function aVoir() {
  const r = rang().r || 0, L = VOIR[r].filter(([k, j, h]) => !scP(k) && Date.now() < Date.parse(`2026-12-${j}T${h}:00+01:00`) + 75 * 6e4); if (!L.length) return '';
  return `<div class="oi-g">À aller voir ${r ? 'mardi' : 'lundi'}</div><div class="oi-w">${L.map(([k, , h, g, c, t]) => { const [a, b] = FIX[k] ? FIX[k].slice(1) : KO[k].map(nomRef);
    return `<div class="${c === 'libre' ? 'on' : ''}"><b class="h">${h_(h)}</b><span><b>${H.esc(a)} – ${H.esc(b)}</b><small>Gymnase ${g}, ${G[g]}<br>${t}</small></span><em>${{ libre: 'Libre', joue: 'Vous jouez', meme: 'Même heure' }[c]}</em></div>`; }).join('')}</div>`;
}
function bandeau(M) {
  const J = M.filter(joue), v = J.filter(m => issue(m) === 'v').length, d = J.filter(m => issue(m) === 'd').length;
  return `<div class="oi-r"><div><p>Bilan</p><b><i>${v}V</i> ${d}D</b></div><div><p>Pts marqués</p><b>${moy(J, m => m.nous)}</b></div><div><p>Pts encaissés</p><b>${moy(J, m => m.eux)}</b></div></div>`;
}
const ligne = m => `<a class="oi-m ${issue(m)}" href="#o-${H.esc(m.id)}"><span class="dt">${H.esc(m.date ? jour(m.date) : '–')}<small>${H.esc(sem(m.date))}</small></span><span class="ad"><b>${H.esc(m.adversaire || 'Adversaire ?')}</b><small>${H.esc([h_(m.heure), m.lieu].filter(Boolean).join(' · '))}${m.p ? `<br>${H.esc([m.p.etape, m.p.det].filter(Boolean).join(' · '))}` : ''}</small></span><span class="sc">${joue(m) ? `<i>${+m.nous}</i> - ${+m.eux}<small>${{ v: 'Victoire', d: 'Défaite', n: 'Égalité' }[issue(m)]}</small>` : V.aStats(m) ? (([a, b]) => `<i>${a}</i> - ${b}<small>points notés</small>`)(V.ptsNotes(m)) : '<small>à venir</small>'}</span></a>`;
const vide = (t, p) => `<div class="oi-v"><b>${t}</b><p>${p}</p></div>`;
export function vMatchs() {
  const T = parcours(), vus = new Set(T.map(m => m.id)), M = lesM().filter(m => !vus.has(m.id)).sort(parDate), g = [...new Set(M.map(m => m.tournoi || ''))];
  const lundi = T.slice(0, 2), suite = T.slice(2), tic = `<div class="oi-g">${TOURNOI} · poule B</div>${lundi.map(ligne).join('')}${rang().r ? '' : aVoir()}${carteRang()}${suite.length ? `<div class="oi-g">${rang().r === 3 ? 'Places 9 à 12' : 'Phase finale'}</div>${suite.map(ligne).join('')}${aVoir()}` : ''}`;
  return `<div class="oi-h"><h2>Matchs</h2>${ajout('o13m', 'Match')}</div>` + majTxt() + tic + (M.length ? g.map(t => `<div class="oi-g">${H.esc(t || 'Autres matchs')}</div>${M.filter(m => (m.tournoi || '') === t).map(ligne).join('')}`).join('') : '');
}
export function vMatch(id) {
  const m = tous().find(x => x.id === id); if (!m) return vMatchs();
  const st = V.aStats(m), sc = joue(m) ? [+m.nous, +m.eux] : st ? V.ptsNotes(m) : null, e = joue(m) && sc[0] - sc[1], fin = !sc ? '' : !joue(m) ? 'points notés' : e ? `${e > 0 ? 'Victoire +' : 'Défaite −'}${Math.abs(e)}` : 'Égalité';
  const infos = H.canEdit() ? `<div class="row" style="gap:8px;margin-top:14px"><button class="oi-b mini" data-act="o13m" data-id="${H.esc(m.id)}">Modifier le match</button>${m.p && !doc(m.p.k) ? '' : `<button class="oi-b ghost mini" data-act="o13mx" data-id="${H.esc(m.id)}">${m.p ? 'Effacer la saisie' : 'Supprimer'}</button>`}</div>` : '';
  return `<div class="oi-t"><a href="#matchs" aria-label="Retour aux matchs"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span>${H.esc([m.p ? m.p.etape : m.tournoi, m.date ? `${sem(m.date).slice(0, 3)}. ${jour(m.date)}` : '', h_(m.heure), m.lieu].filter(Boolean).join(' · '))}</span></a><div class="l"><b>Oise</b><span>${sc ? `<i>${sc[0]}</i> - ${sc[1]}<small>${fin}</small>` : 'à venir'}</span><b>${H.esc(m.adversaire || 'Adversaire ?')}</b></div>${st ? V.mitemps(m) : ''}</div>` + V.vStats(m, infos);
}
// Réglages › Effectif : la liste avec le numéro et le nom dans Donkidunk ; une ligne ouvre la fiche du joueur
const triJ = () => [...D().joueurs].sort((a, b) => (a.renfort ? 1 : 0) - (b.renfort ? 1 : 0) || (a.num ?? 999) - (b.num ?? 999));
export const nbJoueurs = () => { const r = D().joueurs.filter(j => j.renfort).length, n = D().joueurs.length - r; return `${n} joueur${n > 1 ? 's' : ''}${r ? ` + ${r} renfort${r > 1 ? 's' : ''}` : ''}`; };
export function corpsEffectif() { const J = triJ(), sans = J.filter(j => j.num == null).length;
  return `<p class="mut" style="margin:0 0 10px">Le numéro de maillot sert à attribuer les passes décisives et les contres. Le nom dans Donkidunk n’est utile que s’il est différent du prénom.</p>${sans ? `<p class="oi-al">${sans} joueur${sans > 1 ? 's' : ''} sans numéro.</p>` : ''}<div class="oi-ef">${J.map(j => `<button data-act="o13j" data-id="${H.esc(j.id)}"><b>${j.num == null ? '–' : +j.num}</b><span>${H.esc([j.prenom, j.nom].filter(Boolean).join(' '))}<small>${H.esc([j.renfort ? 'Renfort, hors TIC' : '', `Donkidunk : ${j.donki || j.prenom || ''}`].filter(Boolean).join(' · '))}</small></span><i>Modifier</i></button>`).join('')}</div><div class="row" style="margin-top:12px">${ajout('o13j', 'Joueur')}</div>`; }
export function vJoueurs() {
  const nR = D().joueurs.filter(j => j.renfort).length, J = [...D().joueurs].sort((a, b) => (a.renfort ? 1 : 0) - (b.renfort ? 1 : 0) || (a.num ?? 999) - (b.num ?? 999));
  return `<div class="oi-h"><h2>Joueurs${J.length ? `<small>${J.length - nR} joueur${J.length - nR > 1 ? 's' : ''}${nR ? ` + ${nR} renfort${nR > 1 ? 's' : ''}` : ''}</small>` : ''}</h2></div>` + (J.length ? `<div class="oi-j">${J.map(j => `<a href="#p-${H.esc(j.id)}" class="oi-c"><span class="oi-p" style="display:block"><span>${j.num == null ? '–' : +j.num}</span></span><b>${H.esc(j.prenom || '')}</b><em>${H.esc(j.nom || '')}</em><small>${H.esc(j.renfort ? 'Renfort, hors TIC' : j.club || '')}</small>${j.taille ? `<i>${H.esc(j.taille)}</i>` : ''}</a>`).join('')}</div>` : vide('Aucun joueur', H.canEdit() ? 'Ajoutez le premier dans Réglages, Effectif.' : 'Aucun joueur enregistré pour l’instant.'));
}
// page d'un joueur : ses statistiques (sa fiche se modifie dans Réglages › Effectif)
export function vJoueur(id) { const j = D().joueurs.find(x => x.id === id); if (!j) return vJoueurs(); const [t, h] = pourJ();
  return `<div class="oi-t oj-h"><a href="#joueurs" aria-label="Retour aux joueurs"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span>Joueurs</span></a><div class="oj-n"><span class="oi-p"><span>${j.num == null ? '–' : +j.num}</span></span><div><b>${H.esc(j.prenom || '')}</b><em>${H.esc(j.nom || '')}</em><small>${H.esc([j.renfort ? 'Renfort, hors TIC' : j.club, j.taille].filter(Boolean).join(' · '))}</small></div></div>${V.boites(t, h)}</div>` + V.vJoueur(j, t, h); }
const joues = q => Object.entries(FIX).some(([k, f]) => f[0] === q && scP(k));
const ordre = (q, L) => { const R = rangsPoule(q); return R.every(Boolean) ? R : L; };
export function vTIC() {
  const M = tous().filter(duTic), bout = (k, l, c = '') => `<div class="${c}"><b>${l}</b><small>${court(k)}</small></div>`;
  const quart = (r, k, [d, c]) => `<div class="oi-a"><h4>${r} de poule</h4>${bout(k, 'Quart de finale')}<div class="f"><i>Si victoire</i>${bout(d, 'Demi-finale')}<div class="g">${bout(60, 'Finale', 'or')}${bout(58, '3e place')}</div></div><div class="f"><i>Si défaite</i>${bout(c, 'Places 5 à 8')}<div class="g">${bout(54, '5e place')}${bout(56, '7e place')}</div></div></div>`;
  const chemins = `<div class="oi-as">${quart('1er', 26, [44, 38])}${quart('2e', 25, [43, 37])}<div class="oi-a"><h4>3e de poule</h4>${[[29, 'Contre le 3e A'], [47, 'Contre le 3e D'], [52, 'Contre le 3e C']].map(([k, l]) => bout(k, l)).join('')}<p>Places 9 à 12, selon le classement de ces 3 matchs.</p></div></div>`;
  const poules = `<div class="oi-ps">${Object.entries(POULES).map(([k, L]) => `<div class="${k === 'B' ? 'on' : ''}"><b>Poule ${k}</b>${ordre(k, L).map(x => `<span${x === 'Oise' ? ' class="o"' : ''}>${x}${joues(k) ? `<em>${bilanPoule(k)[x].v}V ${bilanPoule(k)[x].d}D</em>` : ''}</span>`).join('')}</div>`).join('')}</div>`;
  const tournoi = `<div class="oi-g">Résultats</div>${M.filter(joue).map(ligne).join('') || vide('Aucun match joué', 'Le bilan se remplit avec les scores des matchs.')}<div class="oi-g">Chemin selon le classement</div>${chemins}<div class="oi-g">Poules garçons</div>${poules}`;
  return `<div class="oi-h"><h2>TIC<small>Zone Nord · 28 au 30 décembre 2026</small></h2></div>${majTxt()}${bandeau(M)}${V.vCumul(M, tournoi)}`;
}
function fenetre(titre, champs, coll, x) {
  const dlg = document.getElementById('dlg');
  dlg.innerHTML = `<h3>${titre}</h3><form class="oi-f">${champs.map(([k, l, t, w]) => t === 'checkbox' ? `<label class="w cc"><input type="checkbox" name="${k}" ${x[k] ? 'checked' : ''}> ${l}</label>` : `<label class="${w ? 'w' : ''}">${l}<input name="${k}" type="${t || 'text'}" ${t === 'number' ? 'min="0" max="250" inputmode="numeric"' : ''} value="${H.esc(x[k] ?? '')}"></label>`).join('')}<div class="row w" style="gap:8px;margin-top:6px"><button type="submit" class="oi-b">Enregistrer</button><button type="button" class="ghost" data-x>Annuler</button>${coll === 'joueurs' && x.id ? '<button type="button" class="ghost" data-s>Supprimer</button>' : ''}</div></form>`;
  dlg.querySelector('[data-x]').onclick = () => dlg.close();
  const s = dlg.querySelector('[data-s]'); if (s) s.onclick = () => { if (!confirm('Supprimer ce joueur ?')) return; H.effacer('o13_joueurs/' + x.id); D().joueurs = D().joueurs.filter(j => j.id !== x.id); dlg.close(); H.render(); };
  dlg.querySelector('form').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), y = { ...x, id: x.id || (coll === 'joueurs' ? 'oj-' : 'om-') + Date.now().toString(36), generation: x.generation || GEN };
    for (const [k, , t] of champs) y[k] = t === 'checkbox' ? (f.get(k) ? 1 : '') : t === 'number' ? n(f.get(k)) : String(f.get(k) || '').trim();
    // un score ou un adversaire officiel laissé tel quel n'est pas recopié : il suivra une correction de l'organisateur
    if (x.p?.off && y.nous === x.nous && y.eux === x.eux) y.nous = y.eux = null;
    if (x.p?.auto && y.adversaire === x.adversaire) y.adversaire = '';
    delete y.p;
    D()[coll] = [...D()[coll].filter(z => z.id !== y.id), y]; H.ecrire(`o13_${coll}/${y.id}`, y); dlg.close(); H.render(); };
  dlg.showModal();
}
// correction des mi-temps et des cinq d'un match
const decoupe = (m, o) => decoupage({ ...V.pourDecoupage(m), m, ...o, esc: H.esc, toast: V.toast, garder: x => { garder(x); H.render(); } });
export function clic(d, el, ev) {
  if (el?.classList.contains('t-voile') && ev.target.closest('.t-volet')) return true; // toucher le fond du volet ne le ferme pas
  // réglages d'affichage des statistiques : pour tous ceux qui voient l'équipe
  if (d.act === 'o13t') { const t = H.st.o13tab = H.st.o13tab || {}; if (d.k === 'f' && el?.closest('.os-f')) t.cote = el.closest('.os-f').classList.contains('d') ? 'D' : 'A'; if (d.k === 'ex') V.effacerE(); else { if (d.k === 'ek' && d.v) V.effacerE(); if (d.k === 'o') t.ek = ''; t[d.k] = d.v; } const x = document.querySelector('.os-o')?.scrollLeft || 0; H.render(); const b = document.querySelector('.os-o'); if (b) { b.scrollLeft = x; if (d.k === 'o' || d.k === 'jo') b.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); } return true; }
  if (d.act === 'o13im') { H.partagerImages([...document.querySelectorAll('canvas[data-o13]')]); return true; }
  if (!H.canEdit()) return true;
  if (d.act === 'o13j') fenetre(d.id ? 'Modifier le joueur' : 'Nouveau joueur', [['prenom', 'Prénom'], ['nom', 'Nom'], ['num', 'Numéro', 'number'], ['taille', 'Taille (ex. 1m68)'], ['club', 'Club', 'text', 1], ['donki', 'Nom dans Donkidunk, s’il est différent du prénom', 'text', 1], ['renfort', 'Renfort : pas dans la liste du TIC', 'checkbox', 1]], 'joueurs', D().joueurs.find(j => j.id === d.id) || {});
  else if (d.act === 'o13m') fenetre(d.id ? 'Modifier le match' : 'Nouveau match', [['adversaire', 'Adversaire (comité)', 'text', 1], ['tournoi', 'Tournoi ou journée', 'text', 1], ['date', 'Date', 'date'], ['heure', 'Heure', 'time'], ['lieu', 'Lieu', 'text', 1], ['nous', 'Score Oise', 'number'], ['eux', 'Score adversaire', 'number']], 'matchs', tous().find(m => m.id === d.id) || {});
  else if (d.act === 'o13ok') { const m = tous().find(x => x.id === d.id); if (m) { garder({ ...m, normal: d.c ? { ...m.normal, [d.c]: 1 } : {}, ...(d.c || !m.liens ? {} : { liens: {} }) }); H.render(); } }
  else if (d.act === 'o13lien') { let m = tous().find(x => x.id === d.id), v = d.v; if (!m || !d.c || !v) return true;
    // action choisie notée dans le mauvais camp : on la change de camp, avec son accord
    if (d.x) { const a = m.actions?.[+d.i]; if (!a) return true; const def = /^att/i.test(a.c); if (!confirm(`Cette action est notée en ${def ? 'attaque' : 'défense'}. La passer en ${def ? 'défense' : 'attaque'} ?`)) return true; m = changerCamp(m, +d.i); const y = m.actions[+d.i]; v = cleE({ x: y, s: y.s, i: +d.i }); }
    garder({ ...m, liens: { ...m.liens, [d.c]: v } }); H.render(); V.toast('Action choisie'); }
  else if (d.act === 'o13cq') { const m = tous().find(x => x.id === d.id); if (m) { V.clicCinq(d, m, garder); H.render(); } }
  else if (d.act === 'o13reb') { const m = tous().find(x => x.id === d.id), j = D().joueurs.find(x => x.id === d.j); if (m && ['O', 'A', 'D'].includes(d.b) && Number.isFinite(+d.s) && (j || d.b === 'A')) { garder(ajouterRebond(m, d.b, +d.s, j, D().joueurs)); H.render(); V.toast(j ? `Rebond ajouté : ${j.prenom}` : 'Rebond adverse ajouté'); } }
  else if (d.act === 'o13ev') { const m = tous().find(x => x.id === d.id), i = +d.i; if (m && (i < 0 || m.actions?.[i])) ouvrir({ m, i, def: d.c ? { c: d.c, b: 'J', s: +d.s } : null, reb: d.r, J: D().joueurs, esc: H.esc, toast: V.toast, garder: x => { garder(x); H.render(); }, couper: k => decoupe(m, { i: k }) }); }
  else if (d.act === 'o13dec') { const m = tous().find(x => x.id === d.id); if (m) decoupe(m, { q: d.q }); }
  // joueur en plus trouvé dans les tags d'un match : créé avec son prénom ; hors du TIC, c'est un renfort (pas dans la liste du tournoi)
  else if (d.act === 'o13cree') { const m = tous().find(x => x.id === d.id), p = String(d.t || '').trim().toLowerCase().replace(/(^|[ '’-])\p{L}/gu, x => x.toUpperCase()); if (m && p && !D().joueurs.some(j => (j.prenom || '').toLowerCase() === p.toLowerCase())) { const j = { id: 'oj-' + Date.now().toString(36), prenom: p, nom: '', num: null, taille: '', club: '', donki: '', renfort: m.p ? '' : 1, generation: GEN }; D().joueurs = [...D().joueurs, j]; H.ecrire('o13_joueurs/' + j.id, j); H.render(); V.toast(`${p} ajouté : ses actions ont maintenant leurs stats`); } }
  else if (d.act === 'o13r') { const { p, ...m } = prevu(22), v = +d.r; if (p.off) m.nous = m.eux = null; m.rang = doc(22)?.rang === v ? null : v; m.generation = GEN; delete m.saison; D().matchs = [...D().matchs.filter(z => z.id !== m.id), m]; H.ecrire('o13_matchs/' + m.id, m); H.render(); }
  else if (d.act === 'o13mx') { if (confirm(d.id.startsWith('tic26-') ? 'Effacer la saisie de ce match (score et statistiques) ? Il revient comme dans le programme.' : 'Supprimer ce match ?')) { H.effacer('o13_matchs/' + d.id); D().matchs = D().matchs.filter(m => m.id !== d.id); location.hash = 'matchs'; H.render(); } }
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
