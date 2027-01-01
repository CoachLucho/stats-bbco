import * as ANA from './analyse.js';
import * as S from './stats.js';
import { esc, pctMin, extremes, lev, chargerPdf } from './outils.js';
// équipes NM3 et U13M Espoir : leur code n'est chargé que pour les personnes qui voient ces équipes (démarrage plus léger) ; en attendant, des remplaçants vides
const enAttente = o => new Proxy(o, { get: (x, k) => k in x ? x[k] : k === 'then' ? undefined : () => '' });
let N3 = enAttente({ nbATraiter: () => 0, nbJoueurs: () => 0, clic: () => false, change: async () => false }), O13 = enAttente({ nbJoueurs: () => 0, clic: () => false, lireScores: async () => 'pareil' });
import * as TIR from './tirs.js';
import * as ACC from './acces.js';
import * as AIDE from './aide.js';
import { drawTeam, drawPlayer, drawPlayerPertes, drawMatch, drawSystemes, drawOrga, orgaH, OW, mmss, W, H, MW, MH } from './cards.js';

// ---------------- configuration ----------------
const FIREBASE = {
  apiKey: 'AIzaSyDhajFF4ZlOiAYSHtADEvuCq4x9koDpt2k', authDomain: 'stats-bbco.firebaseapp.com', projectId: 'stats-bbco',
  storageBucket: 'stats-bbco.firebasestorage.app', messagingSenderId: '636663575373', appId: '1:636663575373:web:2280774d9055dbe2a4fd04'
};
// propriétaire reconnu par l'identifiant de son compte (son adresse e-mail n'apparaît plus dans le code public)
const PROPRIO_UID = '0pq736z34KeOJvKlblvrfu9wotx2';
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const DEF_CFG = { equipe: 'U18MR BBCO', categorie: 'U18', categorieEquipe: 'U18MA', saison: '2026-2027', motCle: 'BEAUVAIS', tolMin: 10, roles: {}, logos: {} };
const RAISONS = ['Blessure', 'Malade', 'Scolaire', 'Personnel', 'Non convoqué', 'Sélection / autre équipe', 'Autre'];
// motifs d'absence : modifiables dans Réglages › Motifs d'absence, ou en ajoutant un « nouveau motif » depuis une absence
const raisons = () => Array.isArray(st.cfg.raisons) && st.cfg.raisons.length ? st.cfg.raisons : RAISONS;
const optsRaisons = cur => [...raisons(), ...(cur && !raisons().includes(cur) ? [cur] : [])].map(r => `<option value="${esc(r)}" ${cur === r ? 'selected' : ''}>${esc(r)}</option>`).join('') + '<option value="__new">+ Nouveau motif…</option>';
// blessures : précisées quand le motif est une blessure (liste enrichie avec « + Autre blessure… »)
const BLESSURES = ['Cheville (entorse)', 'Genou', 'Cuisse / ischio-jambiers', 'Mollet / tendon d’Achille', 'Dos / lombaires', 'Épaule', 'Main / doigt / poignet', 'Commotion / choc à la tête', 'Autre'];
const blessures = () => Array.isArray(st.cfg.blessures) && st.cfg.blessures.length ? st.cfg.blessures : BLESSURES;
const estBlessure = r => /bless/i.test(r || '');
const optsBlessures = cur => [...blessures(), ...(cur && !blessures().includes(cur) ? [cur] : [])].map(b => `<option value="${esc(b)}" ${cur === b ? 'selected' : ''}>${esc(b)}</option>`).join('') + '<option value="__new">+ Autre blessure…</option>';
const usageRaison = r => st.matchs.reduce((n, m) => n + Object.values(m.absences || {}).filter(a => a.raison === r).length, 0);

const $ = s => document.querySelector(s);
const app = $('#app');
// sécurité : un champ censé contenir un chiffre (score, stats, minutes…) qui contient autre chose devient vide (null) dès la lecture
// de la base ; un texte glissé là par quelqu'un qui a un droit de modification ne peut donc jamais être affiché comme du code de page.
// (un nombre écrit en texte, ex. « 12 », est gardé tel quel : sans danger, et les données déjà enregistrées ne changent pas)
const chiffre = v => v == null || typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && /^\s*-?\d+([.,]\d+)?\s*$/.test(v)) ? v : null;
const nbProfond = o => Array.isArray(o) ? o.map(nbProfond) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, nbProfond(v)])) : chiffre(o);
const nbCles = (o, L) => { if (o && typeof o === 'object') for (const k of L) if (k in o) o[k] = chiffre(o[k]); return o; };
const qtSur = q => Array.isArray(q) ? q.map(x => x && typeof x === 'object' && !Array.isArray(x) ? nbCles({ ...x }, ['n', 'e']) : null) : q;
function assainirMatch(m) { // match U18 lu dans la base
  if (m.saison != null && typeof m.saison !== 'string') m.saison = String(m.saison);
  if (m.roles != null) m.roles = S.rolesSurs(m.roles); // rôles des tags : un tag nommé « constructor » ou « __proto__ » ne casse plus rien
  const o = m.officiel;
  if (o && typeof o === 'object') {
    nbCles(o, ['ptsNous', 'ptsEux', 'fautesAdv']); if ('qt' in o) o.qt = qtSur(o.qt);
    for (const k of ['nous', 'eux']) if (o[k] && typeof o[k] === 'object') o[k] = nbProfond(o[k]);
    if (Array.isArray(o.joueurs)) o.joueurs = o.joueurs.map(p => p && typeof p === 'object' ? nbCles({ ...p }, ['pts', 'sec', 'fautes', 'p3', 'p2i', 'p2e', 'lf']) : p);
  }
  for (const k of ['pertesMan', 'minutes', 'stats']) if (m[k] && typeof m[k] === 'object') m[k] = nbProfond(m[k]);
  return nbCles(m, ['minutesTotal', 'minutesAttendu']);
}
function assainirN3(m) { // match NM3 (ou ligne du calendrier NM3) lu dans la base
  if (m.score && typeof m.score === 'object') m.score = nbCles({ ...m.score }, ['nous', 'eux']); else if (m.score != null) m.score = null;
  if ('qt' in m) m.qt = qtSur(m.qt);
  nbCles(m, ['fautesAdv', 'fautesNous']);
  if (m.indiv && typeof m.indiv === 'object') m.indiv = nbProfond(m.indiv);
  // temps de jeu (feuille, fichier de stats) : que des nombres (une valeur glissée à la place d'un chiffre ne s'affiche jamais telle quelle)
  for (const k of ['minutesFeuille', 'minutesStats']) if (m[k] != null) m[k] = typeof m[k] === 'object' && !Array.isArray(m[k]) ? nbProfond(m[k]) : null;
  nbCles(m, ['prolChoix']);
  return m;
}
// U13M Espoir : une valeur d'un type inattendu (un mot à la place d'un score ou d'un rang) est ignorée au lieu de bloquer la page
function assainirO13(c, x) {
  const txt = k => { if (x[k] != null && typeof x[k] !== 'string') x[k] = typeof x[k] === 'number' ? String(x[k]) : ''; };
  if (c === 'joueurs') { ['prenom', 'nom', 'club', 'taille', 'donki', 'generation'].forEach(txt); return nbCles(x, ['num']); }
  ['adversaire', 'date', 'heure', 'lieu', 'tournoi', 'saison', 'generation', 'fichier', 'src'].forEach(txt); nbCles(x, ['nous', 'eux']);
  if ('rang' in x && ![1, 2, 3].includes(x.rang)) x.rang = null;
  if ('actions' in x && !Array.isArray(x.actions)) x.actions = [];
  if ('p' in x) x.p = x.p && typeof x.p === 'object' && !Array.isArray(x.p) ? nbCles({ ...x.p }, ['cote', 'k']) : null;
  if (x.scores != null) x.scores = x.scores && typeof x.scores === 'object' && !Array.isArray(x.scores) ? x.scores : {};
  return x;
}
function assainirSeance(s) { // séance d'entraînement lue dans la base
  for (const k of ['date', 'saison']) if (s[k] != null && typeof s[k] !== 'string') s[k] = String(s[k]);
  if (Array.isArray(s.exos)) s.exos = s.exos.map(x => x && typeof x === 'object' && 'duree' in x ? { ...x, duree: chiffre(x.duree) } : x);
  if (Array.isArray(s.page)) s.page = s.page.map(p => p && typeof p === 'object' ? nbCles('k' in p && !/^[\w-]*$/.test(String(p.k)) ? { ...p, k: '' } : { ...p }, ['sp']) : p);
  return s;
}
// réglages d'Entraînement : une couleur de thème n'est gardée que si c'est vraiment une couleur (#rrggbb, rgb(), hsl())
const couleurSure = c => typeof c === 'string' && /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%-]{1,60}\))$/i.test(c.trim()) ? c.trim() : undefined;
function assainirEnt(cfg) {
  const net = L => Array.isArray(L) ? L.map(n => { if (!n || typeof n !== 'object') return n; const x = { ...n }; if ('coul' in x) { const c = couleurSure(x.coul); if (c) x.coul = c; else delete x.coul; } if (x.enf) x.enf = net(x.enf); return x; }) : L;
  if (cfg && Array.isArray(cfg.themes)) cfg.themes = net(cfg.themes);
  return cfg;
}
// objet rangé par des noms choisis par l'utilisateur (tags, thèmes) : sans prototype, un nom comme « constructor » ou « __proto__ » ne casse rien
const dico = () => Object.create(null);
const n1 = x => (x == null || isNaN(x)) ? '–' : (Math.round(x * 10) / 10).toLocaleString('fr-FR');
const pct = (m, a) => a ? Math.round(100 * m / a) + ' %' : '–';
const clone = o => JSON.parse(JSON.stringify(o));
// ---------------- saisons ----------------
// Les données sans champ « saison » appartiennent à la saison 2026-2027 (première saison de l'appli).
// Les joueurs sont communs à toutes les saisons : j.saisons = saisons où il est dans l'effectif,
// j.nums / j.actifs = numéro et statut actif propres à une saison (sinon j.num / j.actif).
const SAISON_1 = '2026-2027';
const saisonDe = x => x.saison || SAISON_1;
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

const st = { cfg: { ...DEF_CFG }, joueurs: [], matchs: [], cal: [], user: undefined, role: null, comp: 'ALL', saison: LS.get('saison', null), all: { j: [], m: [], c: [] }, tab: {}, draft: null, files: null, cmp: { mode: 'sel', A: [], B: [], j: '', adv: '', met: 'pts', evo: true }, loaded: { cfg: 0, j: 0, m: 0, c: 0 } };
// équipe affichée : U18 (par défaut) ou NM3 (module nm3.js, données à part)
st.eq = ['NM3', 'U13'].includes(LS.get('equipe', 'U18')) ? LS.get('equipe', 'U18') : 'U18';
st.o13 = { joueurs: [], matchs: [] }; // U13M Espoir (module oise.js)
st.n3 = { cfg: {}, joueurs: [], matchs: [], cal: [], tab: {}, imp: null };
st.vfc = { docs: {}, prive: {}, pret: false, pretP: false, tab: 'courbes' }; // VFC des joueurs NM3 (module vfc.js) : données de santé, à part
st.ent = { cfg: {}, seances: [], tab: 'bilan' }; // entraînement U18 : séances et thématiques
st.moi = null; st.maDemande = null; // accès de la personne connectée (fiche acces/<email>)
// lien d'invitation personnel (?inv=code) : gardé sur l'appareil jusqu'à l'envoi de la demande d'accès
try { const q = new URLSearchParams(location.search).get('inv'); if (q) { localStorage.setItem('bbco-inv', q.replace(/[^a-z0-9]/gi, '')); history.replaceState(null, '', location.pathname + location.hash); } } catch (e) { }
st.acc = { personnes: [], profils: [], demandes: [], journal: [], invitations: [], tab: null, ouvert: null, profil: null }; // page Accès du propriétaire
const estNM3 = () => st.eq === 'NM3';
const estU13 = () => st.eq === 'U13';
// consultant : droit « tout » donné par le propriétaire ; il modifie et supprime tout sauf les accès, et chaque changement va dans le journal
const plein = () => st.role === 'membre' && (st.moi?.droits || []).includes('tout');
const canEdit = () => st.role === 'proprio' || plein();
// ---- droits d'une personne (fiche d'accès) ; le propriétaire a tout ----
const membre = () => st.role === 'membre';
const DROIT_EQ = Object.fromEntries(ACC.DROITS.map(([k, , e]) => [k, e]));
const voitEquipe = e => st.role === 'proprio' || (membre() && (st.moi?.equipes || []).includes(e));
const peut = dr => st.role === 'proprio' || (membre() && (plein() || (st.moi?.droits || []).includes(dr)) && voitEquipe(DROIT_EQ[dr]) && !(dr === 'seances' && verrou('entrainement')));
const masque = o => membre() && (st.moi?.masques || []).includes(o);
const verrou = v => membre() && (st.moi?.verrous || []).includes(v);
const saisonsMoi = () => membre() ? (st.moi?.saisons || []) : [];
const restreintJ = () => membre() && !!st.moi?.restreintJ;
const voitJoueur = (id, eq = 'U18') => !restreintJ() || (st.moi?.[eq === 'NM3' ? 'joueursNM3' : 'joueursU18'] || []).includes(id);
const voitVfc = () => peut('vfcLire'); // VFC (données de santé) : le propriétaire et les personnes à qui il a donné ce droit
const peutEv = () => peut('evU18') || peut('csvU18');
const peutImporter = () => estU13() ? false : estNM3() ? peut('csvNM3') : peut('csvU18') || peut('emarqueU18');
const monMail = () => (st.user?.email || '').toLowerCase();
const nomJ = j => j ? `${j.prenom || ''} ${j.nom || ''}`.trim() : restreintJ() ? 'Autre joueur' : 'Joueur inconnu';
const jById = id => st.joueurs.find(j => j.id === id) || jAutre(id);
// joueur d'une autre saison que celle affichée (comparaisons entre saisons) : numéro de sa dernière saison
const jAutre = id => { const j = st.all.j.find(x => x.id === id); if (!j) return undefined; const ns = Object.keys(j.nums || {}).sort(); return { ...j, num: ns.length ? j.nums[ns[ns.length - 1]] : j.num }; };
const tousJoueurs = () => [...st.joueurs, ...st.all.j.filter(j => !st.joueurs.some(x => x.id === j.id)).map(j => jAutre(j.id))];
const msSaison = s => st.all.m.filter(m => saisonDe(m) === s).sort(S.tri);
const saisonCourte = s => esc(String(s ?? '').replace(/^20(\d\d)-20(\d\d)$/, '$1-$2'));
const isoDate = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s || ''); if (!m) return /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : ''; const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; };
const frDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (s || ''); };
const compOf = m => m.competition || 'REG';
// noms des phases et compétitions : modifiables dans Réglages › Phases (nom complet + acronyme)
const PH_DEF = { P1: ['Phase 1 Régional', 'P1R'], P2: ['Phase 2 Régional 2', 'P2R2'], P3: ['Phase 3 Régional 3', 'P3R3'], PF: ['Phase finale', 'PF'], COUPE: ["Coupe de l'Oise", 'Coupe'], CHAMP: ['Championnat', 'Champ.'] };
const phN = (k, s) => (cfgS(false, s).phases?.[k]?.nom || '').trim() || PH_DEF[k]?.[0] || 'Phase ' + (k || '?');
const phA = (k, s) => (cfgS(false, s).phases?.[k]?.acr || '').trim() || PH_DEF[k]?.[1] || k || '?';
// liste des phases du championnat, dans l'ordre : modifiable (ajout, suppression, ordre) dans Réglages › Phases
const PH_LISTE = ['P1', 'P2', 'P3', 'PF'];
function syncPhases() { const cs = cfgS(); const L = Array.isArray(cs.phasesListe) && cs.phasesListe.length ? cs.phasesListe : PH_LISTE; if (L.join() !== S.PHASES.join()) S.PHASES.splice(0, S.PHASES.length, ...L); }
const usagePh = k => ({ m: st.matchs.filter(m => compOf(m) === 'REG' && m.phase === k).length, c: st.cal.filter(c => (c.competition || 'REG') === 'REG' && c.phase === k).length });
const optsPh = v => S.PHASES.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${esc(phA(x))} · ${esc(phN(x))}</option>`).join('');
const libCode = m => compOf(m) === 'COUPE' ? `${phA('COUPE', saisonDe(m))} ${m.code}` : `${m.code} ${phA(m.phase, saisonDe(m))}`;
const libMatch = m => `${libCode(m)}${m.adversaire ? ' · ' + m.adversaire : ''}`;
const filtre = ms => st.comp === 'ALL' ? ms : ms.filter(m => compOf(m) === st.comp);
function toast(t) { document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), Math.min(9000, Math.max(2800, String(t).length * 55))); }

// ---------------- Firebase ----------------
let A = null, U = null, F = null, auth = null, db = null;
async function initFirebase() {
  try { [A, U, F] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]); }
  catch (e) { app.innerHTML = `<div class="card login"><h2>Connexion nécessaire</h2><p>Le premier lancement de l’appli doit se faire avec Internet. Ensuite, elle fonctionnera hors ligne.</p></div>`; return; }
  const fa = A.initializeApp(FIREBASE);
  // session gardée sur l'appareil (IndexedDB) : on reste connecté tant qu'on ne se déconnecte pas
  try { auth = U.initializeAuth(fa, { persistence: [U.indexedDBLocalPersistence, U.browserLocalPersistence], popupRedirectResolver: U.browserPopupRedirectResolver }); }
  catch (e) { auth = U.getAuth(fa); }
  try { db = F.initializeFirestore(fa, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch (e) { db = F.getFirestore(fa); }
  U.getRedirectResult(auth).catch(e => toast('Connexion Google : ' + msgAuth(e)));
  U.onAuthStateChanged(auth, u => { st.user = u; if (u) demarrer(u); else { st.role = null; render(); } });
}
let subs = [];
// journal des modifications (page Accès › Journal du propriétaire) : lu seulement pendant qu'il est affiché, 300 dernières lignes
let subJournal = null;
function suivreJournal(oui) {
  if (oui && !subJournal && canEdit() && db) {
    // consultant : seulement ses propres lignes (la base refuse les autres) ; triées ici, pour ne pas demander d'index en plus à Firebase
    const P = st.role === 'proprio', q = P ? F.query(F.collection(db, 'journal'), F.orderBy('quand', 'desc'), F.limit(300)) : F.query(F.collection(db, 'journal'), F.where('qui', '==', monMail()));
    subJournal = F.onSnapshot(q,
      s => { st.acc.journal = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => String(b.quand ?? '').localeCompare(String(a.quand ?? ''))).slice(0, 300); st.acc.journalLu = true; sched(); }, e => { console.warn('journal', e); st.acc.journalLu = true; sched(); });
  } else if (!oui && subJournal) { subJournal(); subJournal = null; st.acc.journal = []; st.acc.journalLu = false; }
}
function saisonsConnues() { const L = new Set([SAISON_1, ...(st.cfg.saisons || []), ...st.all.m.map(saisonDe), ...st.all.c.map(saisonDe), ...(st.n3.matchs || []).map(saisonDe), ...(st.n3.cal || []).map(saisonDe)]); if (st.cfg.saison) L.add(st.cfg.saison); const M = saisonsMoi(); return [...L].filter(x => !M.length || M.includes(x)).sort().reverse(); }
const saisonActive = () => { const L = saisonsConnues(); return st.saison && L.includes(st.saison) ? st.saison : L.includes(st.cfg.saison || SAISON_1) || !L.length ? (st.cfg.saison || SAISON_1) : L[0]; };
const dansSaison = (j, s) => (j.saisons && j.saisons.length ? j.saisons : [SAISON_1]).includes(s);
function filtrerSaison() {
  const s = saisonActive();
  st.matchs = st.all.m.filter(m => saisonDe(m) === s).sort(S.tri);
  st.cal = st.all.c.filter(c => saisonDe(c) === s).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  st.joueurs = st.all.j.filter(j => dansSaison(j, s) && voitJoueur(j.id)).map(j => ({ ...j, num: j.nums?.[s] ?? j.num, actif: j.actifs?.[s] ?? j.actif })).sort((a, b) => (a.num ?? 99) - (b.num ?? 99));
}
// réglages propres à une saison (phases et leurs noms) : à la racine pour 2026-2027, dans parSaison pour les autres
function cfgS(ecr, s = saisonActive()) { if (s === SAISON_1) return st.cfg; if (!st.cfg.parSaison) st.cfg.parSaison = {}; if (!st.cfg.parSaison[s] && ecr) st.cfg.parSaison[s] = {}; return st.cfg.parSaison[s] || {}; }
function changerSaison(s) { st.saison = s; LS.set('saison', s); st.cmp.A = []; st.cmp.B = []; st.cmp.sA = st.cmp.sB = null; st.tab = {}; filtrerSaison(); st.menuS = false; render(); toast('Saison ' + s); }
// ---------------- connexion et abonnements selon l'accès ----------------
let subsData = [], sigAcces = '';
let jetonData = 0; // change à chaque nouvel abonnement : un chargement de module arrivé trop tard ne s'abonne pas
function stopData() { jetonData++; subsData.forEach(f => f()); subsData = []; }
function demarrer(u) {
  subs.forEach(f => f()); subs = []; stopData(); suivreJournal(false); sigAcces = ''; st.moi = null; st.maDemande = null; st.maDemandeLu = false; st.demandeAuto = false; demarrer.co = 0; demarrer.auto = 0;
  const mail = (u.email || '').toLowerCase();
  if (u.uid === PROPRIO_UID) { st.role = 'proprio'; abonnerDonnees(); abonnerProprio(); render(); return; }
  // compte e-mail + mot de passe : il faut d'abord confirmer l'adresse (sinon n'importe qui pourrait prendre l'adresse de quelqu'un)
  if (!u.emailVerified) { st.role = 'verif'; render(); return; }
  st.role = null; render();
  subs.push(F.onSnapshot(F.doc(db, 'acces', mail), async s => {
    if (s.exists()) {
      const a = s.data();
      if (a.actif === false) { st.role = 'suspendu'; stopData(); sigAcces = ''; render(); return; }
      st.moi = a; st.role = 'membre';
      if (!a.equipes?.includes(st.eq) && a.equipes?.length) { st.eq = a.equipes[0]; LS.set('equipe', st.eq); }
      const sig = JSON.stringify([a.equipes, a.saisons, a.verrous, a.restreintJ, a.joueursU18, a.joueursNM3, (a.droits || []).includes('vfcLire'), (a.droits || []).includes('tout')]);
      if (sig !== sigAcces) { sigAcces = sig; abonnerDonnees(); }
      if (!demarrer.co) { demarrer.co = 1; F.setDoc(F.doc(db, 'acces', mail), { derniereCo: new Date().toISOString() }, { merge: true }).catch(() => { }); }
      render(); return;
    }
    // accès automatique préparé par le propriétaire pour cette adresse : la fiche est copiée telle quelle (une seule tentative)
    if (!demarrer.auto) { demarrer.auto = 1; try { const ia = await F.getDoc(F.doc(db, 'invitAuto', mail)); if (ia.exists() && ia.data().fiche) { await F.setDoc(F.doc(db, 'acces', mail), ia.data().fiche); return; } } catch (e) { console.warn('accès automatique', e); } }
    stopData(); sigAcces = ''; st.moi = null; st.role = 'attente'; render();
  }, e => { st.role = 'refuse'; render(); }));
  subs.push(F.onSnapshot(F.doc(db, 'demandes', mail), s => { st.maDemande = s.exists() ? s.data() : null; st.maDemandeLu = true; if (st.role === 'attente') render(); }, () => { }));
}
// requête limitée aux saisons autorisées (la base refuse le reste)
function parSaisons(coll) { const M = saisonsMoi(); return M.length ? F.query(F.collection(db, coll), F.where('saison', 'in', M.slice(0, 10))) : F.collection(db, coll); }
// documents lus et préparés (stats calculées) gardés d'une réception à l'autre : seuls les documents ajoutés ou modifiés
// depuis la réception précédente sont relus et recalculés (sans docChanges, tout est recalculé comme avant)
function parDoc(lire) {
  const cache = new Map();
  return s => {
    const ch = typeof s.docChanges === 'function' ? s.docChanges() : null;
    if (!ch) cache.clear(); else for (const c of ch) cache.delete(c.doc.id);
    const L = s.docs.map(d => { let x = cache.get(d.id); if (!x) { x = lire(d); cache.set(d.id, x); } return x; });
    if (cache.size > L.length) { const ids = new Set(s.docs.map(d => d.id)); for (const k of cache.keys()) if (!ids.has(k)) cache.delete(k); }
    return L;
  };
}
function abonnerDonnees() {
  stopData(); const P = st.role === 'proprio';
  const err = e => { if (e.code === 'permission-denied') { console.warn('accès refusé', e); } else console.warn(e); };
  st.loaded = { cfg: 0, j: 0, m: 0, c: 0 };
  if (voitEquipe('U18')) {
    subsData.push(F.onSnapshot(F.doc(db, 'config', 'main'), suivi('config/main', s => { st.cfg = { ...DEF_CFG, ...(s.exists() ? s.data() : {}) }; st.loaded.cfg = 1; filtrerSaison(); sched(); }), err));
    subsData.push(F.onSnapshot(F.collection(db, 'joueurs'), suivi('joueurs', s => { st.all.j = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(j => voitJoueur(j.id)); filtrerSaison(); st.loaded.j = 1; sched(); }), err));
    // accès limité à certains joueurs : le filtre est appliqué à chaque réception sur une copie (le match gardé d'une réception à l'autre reste complet)
    const lireM = parDoc(d => { const m = assainirMatch({ ...d.data(), id: d.id }); if (m.source !== 'excel' && m.events) try { m.stats = S.statsMatch(m); } catch (e) { } else if (m.source === 'excel') try { S.noteExcel(m); } catch (e) { } return m; });
    const limiterJ = m => !restreintJ() || !m.stats?.joueurs ? m : { ...m, _tousJ: Object.values(m.stats.joueurs), stats: { ...m.stats, joueurs: Object.fromEntries(Object.entries(m.stats.joueurs).filter(([k]) => voitJoueur(k))) } };
    subsData.push(F.onSnapshot(parSaisons('matchs'), suivi('matchs', s => { st.all.m = lireM(s).map(limiterJ); filtrerSaison(); st.loaded.m = 1; st.sync = s.metadata.hasPendingWrites ? 'envoi' : s.metadata.fromCache ? 'local' : 'ok'; if (P && !s.metadata.fromCache) completerSaisons('matchs', s); sched(); }), e => { st.loaded.m = 1; err(e); sched(); }));
    subsData.push(F.onSnapshot(parSaisons('calendrier'), suivi('calendrier', s => { st.all.c = s.docs.map(d => { const c = { ...d.data(), id: d.id }; if (c.saison != null && typeof c.saison !== 'string') c.saison = String(c.saison); return c; }); filtrerSaison(); st.loaded.c = 1; if (P && !s.metadata.fromCache) completerSaisons('calendrier', s); sched(); }), err));
    if (!verrou('entrainement')) {
      subsData.push(F.onSnapshot(F.doc(db, 'config', 'entrainement'), suivi('config/entrainement', s => { st.ent.cfg = assainirEnt(s.exists() ? s.data() : {}); ajoutTravailPied(s); sched(); }), err));
      subsData.push(F.onSnapshot(parSaisons('seances'), suivi('seances', s => { st.ent.seances = s.docs.map(d => assainirSeance({ ...d.data(), id: d.id })); if (P && !s.metadata.fromCache) completerSaisons('seances', s); sched(); }), err));
    } else { st.ent.cfg = {}; st.ent.seances = []; }
  } else { st.all = { j: [], m: [], c: [] }; filtrerSaison(); st.loaded = { cfg: 1, j: 1, m: 1, c: 1 }; }
  if (voitEquipe('NM3')) { const jt = jetonData; chargerN3().then(() => { if (jt !== jetonData) return;
    subsData.push(F.onSnapshot(F.doc(db, 'config', 'nm3'), suivi('config/nm3', s => { st.n3.cfg = s.exists() ? s.data() : {}; sched(); }), err));
    subsData.push(F.onSnapshot(F.collection(db, 'nm3_joueurs'), suivi('nm3_joueurs', s => { st.n3.joueurs = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(j => voitJoueur(j.id, 'NM3')); sched(); }), err));
    subsData.push(F.onSnapshot(F.collection(db, 'nm3_cal'), suivi('nm3_cal', s => { st.n3.cal = s.docs.map(d => assainirN3({ ...d.data(), id: d.id })); sched(); }), err));
    subsData.push(F.onSnapshot(F.collection(db, 'nm3_matchs'), suivi('nm3_matchs', (lireN => s => { st.n3.matchs = lireN(s); sched(); })(parDoc(d => { const m = assainirN3({ ...d.data(), id: d.id }); if (restreintJ()) { delete m.tirs; if (m.indiv) m.indiv = Object.fromEntries(Object.entries(m.indiv).filter(([k]) => voitJoueur(k, 'NM3'))); } try { m.stats = N3.statsMatch(m); } catch (e) { console.warn(e); try { m.stats = N3.statsMatch({ ...m, events: [] }); } catch (e2) { m.stats = null; } } return m; }))), err));
  }).catch(e => console.warn('NM3', e));
  } else { st.n3.cfg = {}; st.n3.joueurs = []; st.n3.cal = []; st.n3.matchs = []; }
  abonnerVfc(P, err);
  if (voitEquipe('U13')) { const jt = jetonData; chargerO13().then(() => { if (jt !== jetonData) return; for (const c of ['joueurs', 'matchs']) subsData.push(F.onSnapshot(F.collection(db, 'o13_' + c), suivi('o13_' + c, s => { st.o13[c] = s.docs.map(d => assainirO13(c, { ...d.data(), id: d.id })).filter(x => (x.generation || O13.GEN) === O13.GEN); /* génération affichée (les documents d'avant n'ont pas ce champ : génération 2014) */ sched(); }), err)); }).catch(e => console.warn('U13', e)); }
  else st.o13 = { joueurs: [], matchs: [] };
}
// VFC : lue seulement par le propriétaire et les personnes autorisées (les règles Firestore refusent les autres) ;
// les autres indices (vfc_prive) ne sont demandés que par le propriétaire.
// pret : reçu du serveur, ou déjà gardé sur l'appareil ; avant cela, aucune saisie n'est enregistrée (elle pourrait passer à côté de l'existant)
function abonnerVfc(P, err) {
  P = P || plein();
  const Z = st.vfc; Object.assign(Z, { docs: {}, prive: {}, pret: false, pretP: !P, br: null }); if (!voitEquipe('NM3') || !voitVfc()) return;
  const recu = (cible, ok) => s => { const D = Object.fromEntries(s.docs.map(d => [d.id, VFCassainir(d.data())])); if (cible === 'docs' && restreintJ()) Z.docs = { ...Object.fromEntries(Object.entries(Z.docs).filter(([k]) => k.startsWith('_'))), ...D }; else Z[cible] = D; if (!s.metadata.fromCache || s.docs.length) Z[ok] = true; if (Z[ok]) sched(); };
  if (P) {
    subsData.push(F.onSnapshot(F.collection(db, 'vfc'), { includeMetadataChanges: true }, suivi('vfc', recu('docs', 'pret')), err));
    subsData.push(F.onSnapshot(F.collection(db, 'vfc_prive'), { includeMetadataChanges: true }, suivi('vfc_prive', recu('prive', 'pretP')), err));
    return;
  }
  if (!restreintJ()) { subsData.push(F.onSnapshot(parSaisons('vfc'), { includeMetadataChanges: true }, recu('docs', 'pret'), err)); return; }
  // personne limitée à certains joueurs : seulement leurs documents (la base refuse les autres)
  const js = (st.moi?.joueursNM3 || []).slice(0, 10), M = saisonsMoi().slice(0, 3); if (!js.length) { Z.pret = true; return; }
  subsData.push(F.onSnapshot(F.query(F.collection(db, 'vfc'), F.where('j', 'in', js), ...(M.length ? [F.where('saison', 'in', M)] : [])), { includeMetadataChanges: true }, recu('docs', 'pret'), err));
  for (const s of M.length ? M : [st.cfg.saison || SAISON_1]) subsData.push(F.onSnapshot(F.doc(db, 'vfc', '_reglages~' + s), x => { if (x.exists()) { Z.docs = { ...Z.docs, [x.id]: VFCassainir(x.data()) }; sched(); } }, err));
}
const VFCassainir = x => { const o = { ...x }; for (const k of ['joueurs', 'groupes', 'seuils', 'etal', 'fixes']) if (k in o && !Array.isArray(o[k])) o[k] = []; for (const k of ['seuils', 'etal', 'fixes']) if (o[k]) o[k] = o[k].filter(e => e && typeof e === 'object' && typeof e.du === 'string'); if (o.mesures && typeof o.mesures === 'object') o.mesures = Object.fromEntries(Object.entries(o.mesures).map(([d, m]) => [d, m && typeof m === 'object' ? nbCles({ ...m }, ['r', 'fc', 'bc', 'sd', 'pn', 'lf', 'hf']) : null])); else o.mesures = {}; if ('accord' in o && (!o.accord || typeof o.accord !== 'object')) o.accord = {}; return o; };
// documents écrits avant les saisons : on leur ajoute le champ saison, sinon les personnes limitées à une saison ne les verraient pas
const dejaComplete = new Set();
function completerSaisons(coll, s) {
  if (dejaComplete.has(coll)) return; dejaComplete.add(coll);
  for (const d of s.docs) if (!d.data().saison) F.setDoc(F.doc(db, coll, d.id), { saison: SAISON_1 }, { merge: true }).catch(() => { });
}
const rgP = p => { const i = ACC.PROFILS_DEPART.findIndex(x => x.id === p.id); return i < 0 ? 99 : i; };
function abonnerProprio() {
  const A = st.acc; let profOK = false, cfgOK = false;
  // profil « Consultant » (demandé le 27/12/2026) : ajouté une seule fois aux profils déjà enregistrés ; s'il est supprimé ensuite, il ne revient pas
  const profilConsultant = () => { if (!profOK || !cfgOK || A.cfgAcces.consultant) return; const p = ACC.PROFILS_DEPART.find(x => x.id === 'consultant'); A.cfgAcces = { ...A.cfgAcces, consultant: 1 };
    if (!A.profils.some(x => x.id === p.id)) F.setDoc(F.doc(db, 'profils', p.id), p).catch(() => { });
    F.setDoc(F.doc(db, 'config', 'acces'), { consultant: 1 }, { merge: true }).catch(() => { }); };
  subs.push(F.onSnapshot(F.collection(db, 'acces'), suivi('acces', s => { A.personnes = s.docs.map(d => ({ ...d.data(), email: d.id })); if (!s.metadata.fromCache) ACC.rapprocherAuto(); sched(); }), () => { }));
  subs.push(F.onSnapshot(F.collection(db, 'profils'), suivi('profils', s => { A.profils = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => rgP(a) - rgP(b) || (a.nom || '').localeCompare(b.nom || ''));
    if (!s.metadata.fromCache && !s.docs.length && !profOK) for (const p of ACC.PROFILS_DEPART) F.setDoc(F.doc(db, 'profils', p.id), p).catch(() => { });
    if (!s.metadata.fromCache) profOK = true; profilConsultant(); sched(); }), () => { }));
  subs.push(F.onSnapshot(F.doc(db, 'config', 'acces'), suivi('config/acces', s => { A.cfgAcces = s.exists() ? s.data() : {}; A.msg = A.cfgAcces.msg || null; if (!s.metadata?.fromCache) cfgOK = true; profilConsultant(); sched(); }), () => { }));
  subs.push(F.onSnapshot(F.collection(db, 'invitations'), suivi('invitations', s => { A.invitations = s.docs.map(d => ({ ...d.data(), id: d.id })); if (!s.metadata.fromCache) ACC.rapprocherAuto(); sched(); }), () => { }));
  subs.push(F.onSnapshot(F.collection(db, 'demandes'), s => { A.demandes = s.docs.map(d => ({ ...d.data(), email: d.id })).sort((a, b) => String(a.le ?? '').localeCompare(String(b.le ?? ''))); sched(); }, () => { }));
}
// déconnexion : on efface aussi les données gardées sur l'appareil (ordinateur partagé), sauf si des modifications faites sans Internet ne sont pas encore envoyées
async function deconnecter() {
  let envoye = true;
  try { envoye = await Promise.race([F.waitForPendingWrites(db).then(() => true), new Promise(r => setTimeout(() => r(false), 3000))]); } catch (e) { }
  if (!envoye && !confirm('Des modifications faites sans Internet ne sont pas encore envoyées. Si vous vous déconnectez maintenant, elles seront perdues.\n\nConnectez-vous d’abord à Internet et attendez « Synchronisé ».\n\nSe déconnecter quand même ?')) return;
  try { await U.signOut(auth); } catch (e) { }
  // sélection de joueurs gardée sur l'appareil : effacée ; l'adresse e-mail reste (pas besoin de la retaper), comme le thème, la saison et l'équipe
  try { localStorage.removeItem('bbco-selJ'); } catch (e) { }
  try { await F.terminate(db); } catch (e) { }
  // l'effacement échoue quand l'appli est ouverte dans une autre fenêtre ou un autre onglet : on le dit, et on réessaie quand ils sont fermés
  for (;;) {
    try { await Promise.race([F.clearIndexedDbPersistence(db), new Promise((_, non) => setTimeout(() => non(new Error('délai dépassé')), 5000))]); break; }
    catch (e) { console.warn('effacement des données locales', e); }
    if (!confirm('Vous êtes déconnecté, mais les données gardées sur cet appareil n’ont pas pu être effacées, car l’appli est ouverte dans une autre fenêtre ou un autre onglet.\n\nFermez ces fenêtres ou onglets, puis touchez OK pour réessayer.\n\n(Annuler : laisser ces données sur l’appareil.)')) break;
  }
  location.hash = ''; location.reload();
}
const MSG_AUTH = {
  'auth/invalid-credential': 'e-mail ou mot de passe incorrect', 'auth/wrong-password': 'mot de passe incorrect', 'auth/user-not-found': 'aucun compte pour cet e-mail',
  'auth/invalid-email': 'adresse e-mail invalide', 'auth/too-many-requests': 'trop d’essais, réessayez dans quelques minutes', 'auth/network-request-failed': 'pas de connexion Internet',
  'auth/weak-password': 'mot de passe trop court (8 caractères minimum)', 'auth/password-does-not-meet-requirements': 'mot de passe trop court (8 caractères minimum)', 'auth/operation-not-allowed': 'la connexion par e-mail n’est pas encore activée dans Firebase',
  'auth/popup-closed-by-user': 'fenêtre Google fermée avant la fin', 'auth/popup-blocked': 'fenêtre Google bloquée par le navigateur',
  'auth/requires-recent-login': 'reconnectez-vous avec Google puis recommencez', 'auth/credential-already-in-use': 'ce mot de passe est déjà lié à un autre compte',
  'auth/email-already-in-use': 'un compte existe déjà avec cet e-mail', 'auth/missing-email': 'saisissez l’e-mail'
};
const msgAuth = e => MSG_AUTH[e?.code] || e?.code || e?.message || String(e);
async function connexion() {
  const p = new U.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { await U.signInWithPopup(auth, p); }
  catch (e) {
    // la redirection ne sert que si la fenêtre est impossible ; sur téléphone elle échoue souvent (stockage bloqué)
    if (/popup-blocked|operation-not-supported/.test(e.code || '')) { try { await U.signInWithRedirect(auth, p); } catch (e2) { toast('Connexion impossible : ' + msgAuth(e2)); } }
    else if (e.code !== 'auth/cancelled-popup-request') toast('Connexion Google impossible : ' + msgAuth(e) + '. Utilisez l’e-mail et le mot de passe.');
  }
}
async function connexionMail() {
  const mail = $('#lg-mail').value.trim(), pwd = $('#lg-pwd').value;
  if (!mail || !pwd) { toast('Saisissez l’e-mail et le mot de passe'); return; }
  try { localStorage.setItem('bbco-mail', mail); } catch (e) { }
  try { await U.signInWithEmailAndPassword(auth, mail, pwd); } catch (e) { toast('Connexion impossible : ' + msgAuth(e)); }
}
// nouvelle personne : compte e-mail + mot de passe, puis confirmation de l'adresse
async function creerCompte() {
  const mail = $('#sg-mail').value.trim().toLowerCase(), a = $('#sg-p1').value, b = $('#sg-p2').value, prenom = $('#sg-pr').value.trim(), nom = $('#sg-nom').value.trim(), message = $('#sg-msg').value.trim();
  if (!prenom || !nom) { toast('Indiquez votre prénom et votre nom'); return; }
  try { localStorage.setItem('bbco-qui', JSON.stringify({ email: mail, prenom, nom, message })); } catch (e) { }
  if (a.length < 8) { toast('Mot de passe : 8 caractères minimum'); return; } if (a !== b) { toast('Les deux mots de passe sont différents'); return; }
  try { localStorage.setItem('bbco-mail', mail); } catch (e) { }
  try { const c = await U.createUserWithEmailAndPassword(auth, mail, a); st.creer = false; st.envoiKo = ''; U.updateProfile(c.user, { displayName: prenom + ' ' + nom }).catch(() => { }); await envoyerConfirmation(c.user).catch(e => { st.envoiKo = msgAuth(e); render(); }); }
  catch (e) { toast(e.code === 'auth/email-already-in-use' ? 'Un compte existe déjà avec cet e-mail : connectez-vous (ou « Mot de passe oublié »)' : 'Création impossible : ' + msgAuth(e)); }
}
const envoyerConfirmation = u => U.sendEmailVerification(u, { url: location.origin + location.pathname });
// retour dans l'appli après avoir touché le lien de l'e-mail : l'adresse est vérifiée toute seule
let verifEn = false;
async function verifieSeul() { const u = auth?.currentUser; if (verifEn || document.hidden || st.role !== 'verif' || !u) return; verifEn = true; try { await u.reload(); if (auth.currentUser?.emailVerified) { await auth.currentUser.getIdToken(true); demarrer(auth.currentUser); } } catch (e) { } verifEn = false; }
document.addEventListener('visibilitychange', verifieSeul); window.addEventListener('focus', verifieSeul);
async function verifie() {
  const u = auth.currentUser; if (!u) return;
  try { await u.reload(); if (!auth.currentUser.emailVerified) { toast('Adresse pas encore confirmée : touchez le lien de l’e-mail reçu'); return; } await auth.currentUser.getIdToken(true); demarrer(auth.currentUser); }
  catch (e) { toast('Impossible : ' + msgAuth(e)); }
}
async function oubli() {
  const mail = $('#lg-mail').value.trim(); if (!mail) { toast('Saisissez d’abord votre e-mail'); return; }
  try { await U.sendPasswordResetEmail(auth, mail); toast('E-mail envoyé à ' + mail + ' : suivez le lien pour choisir un mot de passe'); } catch (e) { toast('Envoi impossible : ' + msgAuth(e)); }
}
async function definirMdp() {
  const a = $('#mdp1').value, b = $('#mdp2').value, u = auth.currentUser;
  if (a.length < 8) { toast('8 caractères minimum'); return; } if (a !== b) { toast('Les deux mots de passe sont différents'); return; }
  const aMdp = u.providerData.some(x => x.providerId === 'password');
  const faire = () => aMdp ? U.updatePassword(u, a) : U.linkWithCredential(u, U.EmailAuthProvider.credential(u.email, a));
  try { await faire(); }
  catch (e) {
    if (e.code !== 'auth/requires-recent-login') { toast('Impossible : ' + msgAuth(e)); return; }
    try { const p = new U.GoogleAuthProvider(); p.setCustomParameters({ login_hint: u.email }); await U.reauthenticateWithPopup(u, p); await faire(); }
    catch (e2) { toast('Impossible : ' + msgAuth(e2)); return; }
  }
  await u.reload(); toast('Mot de passe enregistré : utilisez-le sur votre téléphone'); render();
}
function monAcces() {
  const m = st.moi || {}, D = Object.fromEntries(ACC.DROITS.map(([k, l, e]) => [k, e ? `${l} (${e})` : l.replace(/^T/, 't')]));
  const joueurs = m.restreintJ ? [...(m.joueursU18 || []).map(id => nomJ(st.all.j.find(j => j.id === id))), ...(m.joueursNM3 || []).map(id => { const j = st.n3.joueurs.find(x => x.id === id); return j ? nomJ(j) : ''; })].filter(Boolean) : null;
  return `<ul class="acc-moi"><li>Équipes : <b>${esc((m.equipes || []).join(' et ') || 'aucune')}</b></li><li>Saisons : <b>${esc((m.saisons || []).join(', ') || 'toutes')}</b></li>
  ${joueurs ? `<li>Joueurs : <b>${esc(joueurs.join(', ') || 'aucun')}</b> (statistiques collectives de l’équipe visibles)</li>` : ''}
  <li>${(m.droits || []).length ? 'Vous pouvez : ' + (m.droits || []).map(k => esc(D[k] || k)).join(' ; ') + '. Vos modifications sont enregistrées à votre nom.' : 'Consultation seulement.'}</li></ul>
  <p class="mut">Pour l’utiliser sans Internet : <a href="#installer">installez l’appli</a> et ouvrez une fois chaque page avec Internet.</p>`;
}
function vCompte() {
  const u = auth.currentUser; const prov = (u?.providerData || []).map(x => x.providerId);
  if (TELV()) {
    const mdp = prov.includes('password'), clair = !document.documentElement.classList.contains('sombre'), serre = document.body.classList.contains('compact');
    const seg = (id, a, b, onA) => `<div class="seg2 t-seg t-seg-c">${[[a, onA], [b, !onA]].map(([l, on]) => `<button class="${on ? 'on' : ''}" ${on ? '' : `data-act="telClic" data-id="${id}"`}>${l}</button>`).join('')}</div>`;
    return `<p class="t-titre">Mon compte</p>
    <div class="t-per t-cpt"><div><p class="t-lab">Connecté</p><b>${esc(u?.email || '')}</b><small>${st.role === 'proprio' ? 'Accès complet (propriétaire)' : esc([st.moi?.prenom, st.moi?.nom].filter(Boolean).join(' ') || 'Accès personnalisé')} · ${[prov.includes('google.com') ? 'Google' : '', mdp ? 'mot de passe' : ''].filter(Boolean).join(' + ') || '—'}</small></div></div>
    ${membre() ? `<div class="card">${monAcces()}</div>` : ''}
    <details class="t-liste t-mdp"><summary class="t-li"><span class="t-ic">${ict('cle')}</span><span class="t-lt"><b>${mdp ? 'Changer le mot de passe' : 'Créer un mot de passe'}</b><small>pour se connecter sans Google sur ce téléphone</small></span><i class="t-chev">›</i></summary>
     <div style="padding:4px 12px 12px"><label>Mot de passe<br><input id="mdp1" type="password" autocomplete="new-password" minlength="8"></label><label>Confirmation<br><input id="mdp2" type="password" autocomplete="new-password" minlength="6"></label><button data-act="mdp" style="width:100%;margin-top:8px">Enregistrer</button></div></details>
    <p class="pv-g">Affichage sur ce téléphone</p>
    <div class="t-c t-aff"><div><span>Mode</span>${seg('b-theme', 'Clair', 'Sombre', clair)}</div><div><span>Lignes</span>${seg('b-compact', 'Confort', 'Serrées', !serre)}</div></div>
    <p class="mut" style="margin:4px 2px">${esc(document.getElementById('etat')?.textContent || '')} · ${esc((document.querySelector('footer')?.textContent.match(/v\d+\.\d+\.\d+/) || [''])[0])}</p>
    <button class="ghost t-out" data-act="logout">Se déconnecter</button>`;
  }
  return `<h2 style="margin-bottom:12px">Mon compte</h2>
  <div class="card"><p><b>${esc(u?.email)}</b> · ${st.role === 'proprio' ? 'accès complet (propriétaire)' : esc([st.moi?.prenom, st.moi?.nom].filter(Boolean).join(' ') || 'accès personnalisé')}</p>${membre() ? monAcces() : ''}
   <p class="mut">Connexion possible avec : ${[prov.includes('google.com') ? 'Google' : '', prov.includes('password') ? 'e-mail et mot de passe' : ''].filter(Boolean).join(' et ') || '—'}. Vous restez connecté sur cet appareil tant que vous ne cliquez pas sur « Se déconnecter ».</p></div>
  <div class="card"><h3>${prov.includes('password') ? 'Changer le mot de passe' : 'Créer un mot de passe pour le téléphone'}</h3>
   <p class="mut">La connexion Google peut échouer sur téléphone, surtout dans l’appli installée. Avec ce mot de passe, vous vous connectez partout avec <b>${esc(u?.email)}</b>, une seule fois par appareil.</p>
   <div class="row"><label>Mot de passe<br><input id="mdp1" type="password" autocomplete="new-password" minlength="8"></label><label>Confirmation<br><input id="mdp2" type="password" autocomplete="new-password" minlength="6"></label><button data-act="mdp">Enregistrer</button></div></div>
  <div class="row"><span class="grow"></span><button class="ghost" data-act="logout">Se déconnecter</button></div>`;
}
// écritures : on n'attend pas le serveur (hors ligne, elles partent plus tard)
// ---- annuler / rétablir (Ctrl+Z, Ctrl+Y) ----
// miroir : dernier instantané reçu de chaque document ; .data() redonne une copie neuve, donc l'état d'avant la modification
const miroir = {};
// demandé par l'entraîneur (18/12, rappelé le 20/12) : 30 min de travail de pied (pied-cheville) ajoutées à toutes les séances
// entre les vacances de la Toussaint (reprise le 02/11/2026) et celles de Noël (à partir du 19/12/2026).
// Ajouté une seule fois, par le compte du propriétaire ; ensuite modifiable ou supprimable dans Entraînement › Séances.
function ajoutTravailPied(s) {
  if (st.role !== 'proprio' || !s.exists() || s.metadata?.fromCache || st.ent.cfg.reglePied) return;
  const T = JSON.stringify(st.ent.cfg.themes || []), th = T.includes('"tmxsr8q0r"') ? 'tmxsr8q0r' : 'pp';
  const R = [...(st.ent.cfg.regles || [])];
  if (!R.some(r => r.id === 'r-pied-toussaint-noel')) R.push({ id: 'r-pied-toussaint-noel', titre: 'Travail de pied (pied-cheville)', duree: 30, du: '2026-11-02', au: '2026-12-18', th: [{ t: th, p: 1 }] });
  st.ent.cfg = { ...st.ent.cfg, regles: R, reglePied: 1 }; ecrire('config/entrainement', st.ent.cfg);
}
function suivi(chemin, cb) { return s => {
  if (s.docs) { const vus = new Set(); for (const d of s.docs) { miroir[chemin + '/' + d.id] = d; vus.add(chemin + '/' + d.id); } for (const k of Object.keys(miroir)) if (k.startsWith(chemin + '/') && !vus.has(k)) delete miroir[k]; }
  else if (s.exists()) miroir[chemin] = s; else delete miroir[chemin];
  cb(s);
}; }
const histo = { annul: [], retab: [] };
// une action de l'utilisateur peut écrire plusieurs documents (match + joueurs…) : écritures rapprochées = une seule étape
function noter(chemin, apres) {
  const avant = miroir[chemin] ? clone(miroir[chemin].data()) : null, now = Date.now(), der = histo.annul[histo.annul.length - 1];
  let g = der && now - der.t < 700 ? der : null; if (!g) { g = { t: now, ops: [] }; histo.annul.push(g); }
  const ex = g.ops.find(o => o.chemin === chemin); if (ex) ex.apres = apres; else g.ops.push({ chemin, avant, apres });
  g.t = now; if (histo.annul.length > 60) histo.annul.shift(); histo.retab = []; majHisto();
}
function appliquer(ops, sens) {
  for (const o of sens === 'annul' ? [...ops].reverse() : ops) { const [c, id] = o.chemin.split('/'), v = sens === 'annul' ? o.avant : o.apres, ref = F.doc(db, c, id);
    if (plein()) { const w = v == null ? null : clone(v), av = miroir[o.chemin] ? clone(miroir[o.chemin].data()) : null; if (w) { w.modifiePar = monMail(); w.modifieLe = new Date().toISOString(); } ecrireNote(o.chemin, w, sens === 'annul' ? 'annulé' : 'rétabli', av); continue; }
    (v == null ? F.deleteDoc(ref) : F.setDoc(ref, clone(v))).catch(e => toast('Échec : ' + e.code)); }
}
const libEtape = g => { const cs = [...new Set(g.ops.map(o => o.chemin.split('/')[0]))]; const L = { matchs: 'match', nm3_matchs: 'match NM3', joueurs: 'joueur', nm3_joueurs: 'joueur NM3', calendrier: 'calendrier', nm3_cal: 'calendrier NM3', o13_matchs: 'match U13M', o13_joueurs: 'joueur U13M', seances: 'séance', schemas: 'schéma', vfc: 'VFC', vfc_prive: 'VFC (autres indices)', config: 'réglages' }; return cs.map(c => L[c] || c).join(', ') + (g.ops.length > 1 ? ` (${g.ops.length} éléments)` : ''); };
function annuler() { if (!canEdit()) return; const g = histo.annul.pop(); if (!g) { toast('Rien à annuler'); return; } appliquer(g.ops, 'annul'); histo.retab.push(g); majHisto(); toast('Annulé : ' + libEtape(g)); }
function retablir() { if (!canEdit()) return; const g = histo.retab.pop(); if (!g) { toast('Rien à rétablir'); return; } appliquer(g.ops, 'retab'); g.t = 0; histo.annul.push(g); majHisto(); toast('Rétabli : ' + libEtape(g)); }
function majHisto() { const a = $('#h-annul'), r = $('#h-retab'), z = $('footer .histo'); if (z) z.hidden = !st.user || !canEdit(); if (a) { a.disabled = !histo.annul.length; a.title = histo.annul.length ? 'Annuler (Ctrl+Z) : ' + libEtape(histo.annul[histo.annul.length - 1]) : 'Rien à annuler'; } if (r) { r.disabled = !histo.retab.length; r.title = histo.retab.length ? 'Rétablir (Ctrl+Y) : ' + libEtape(histo.retab[histo.retab.length - 1]) : 'Rien à rétablir'; } }
// flèches ← → : match précédent / suivant (page d'un match, U18 ou NM3), sauf pendant la saisie dans une case
document.addEventListener('keydown', e => {
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  if ($('#dlg')?.open) return;
  const [v, id] = route(); if (v !== 'm' && v !== 'n') return;
  const L = v === 'm' ? st.matchs.map(m => m.id) : [...(st.n3.matchs || [])].filter(m => !m.virtuel && saisonDe(m) === saisonActive()).sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(m => m.id);
  const i = L.indexOf(id), j = i + (e.key === 'ArrowRight' ? 1 : -1); if (i < 0 || j < 0 || j >= L.length) return;
  e.preventDefault(); location.hash = v + '-' + L[j]; scrollTo(0, 0);
});
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = (e.key || '').toLowerCase();
  if (k !== 'z' && k !== 'y') return;
  // dans une case de texte, Ctrl+Z annule la frappe (comportement normal du navigateur)
  const t = e.target; if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' && !/^(checkbox|radio|file|button|submit|color|range)$/i.test(t.type))) return;
  if ($('#dlg')?.open) return;
  e.preventDefault(); if (k === 'z' && !e.shiftKey) annuler(); else retablir();
});
// qui peut écrire quoi (la base applique les mêmes règles : firestore.rules)
const RESERVE = ['acces', 'profils', 'invitations', 'invitAuto', 'demandes', 'journal']; // gestion des accès : propriétaire seul
function autorise(chemin) {
  if (st.role === 'proprio') return true; if (!membre()) return false; const c = chemin.split('/')[0];
  if (plein()) return !RESERVE.includes(c) && chemin !== 'config/acces';
  if (c === 'matchs') return peut('csvU18') || peut('emarqueU18') || peut('evU18');
  if (c === 'joueurs') return peut('csvU18') && !!miroir[chemin]; // seulement les alias (colonnes du CSV) ; ajouter un joueur : propriétaire
  if (c === 'nm3_matchs') return peut('csvNM3') || peut('evNM3') || peut('statsNM3');
  if (c === 'nm3_joueurs') return peut('csvNM3'); // seulement les acronymes
  if (c === 'seances' || c === 'schemas' || chemin === 'config/entrainement') return peut('seances');
  return false;
}
function ecrire(chemin, data) {
  if (!autorise(chemin)) { if (!membre() || !chemin.startsWith('config/')) toast('Vous n’avez pas le droit de modifier ceci'); return; }
  const [c, id] = chemin.split('/');
  if ((c === 'matchs' || c === 'calendrier' || c === 'seances') && data && !data.saison) data.saison = saisonActive();
  if (membre()) { data.modifiePar = monMail(); data.modifieLe = new Date().toISOString(); }
  const v = clone(data); const avant = miroir[chemin] ? clone(miroir[chemin].data()) : null;
  if (canEdit()) noter(chemin, v);
  if (plein()) { ecrireNote(chemin, v, avant ? 'modifié' : 'ajouté', avant); return; }
  F.setDoc(F.doc(db, c, id), v).catch(e => toast('Échec de l’enregistrement : ' + (e.code === 'permission-denied' ? 'modification non autorisée' : e.code)));
  if (membre()) journaliser(chemin, avant ? 'modifié' : 'ajouté', avant, v);
}
// VFC : n'écrit que les champs donnés (les autres mesures du document ne sont jamais touchées, même si l'appareil n'est pas à jour)
function fusionner(chemin, data) {
  if (!canEdit()) { toast('Vous n’avez pas le droit de modifier ceci'); return; }
  const [c, id] = chemin.split('/'), v = clone(data), loc = c === 'vfc_prive' ? st.vfc.prive : st.vfc.docs, av = miroir[chemin] ? clone(miroir[chemin].data()) : null;
  if (plein()) { v.modifiePar = monMail(); v.modifieLe = new Date().toISOString(); }
  const uni = o => ({ ...(o || {}), ...v, ...(v.mesures ? { mesures: { ...(o?.mesures || {}), ...v.mesures } } : {}) });
  noter(chemin, uni(loc[id] || av)); loc[id] = VFCassainir(uni(loc[id] || av));
  if (plein()) { ecrireNote(chemin, v, av ? 'modifié' : 'ajouté', av, uni(av)); return; }
  F.setDoc(F.doc(db, c, id), v, { merge: true }).catch(e => toast('Échec de l’enregistrement : ' + (e.code === 'permission-denied' ? 'modification non autorisée' : e.code)));
}
function effacer(chemin) { if (!canEdit()) return; const [c, id] = chemin.split('/'); noter(chemin, null);
  if (plein()) { if (!autorise(chemin)) return; ecrireNote(chemin, null, 'supprimé', miroir[chemin] ? clone(miroir[chemin].data()) : null); return; }
  F.deleteDoc(F.doc(db, c, id)).catch(e => toast('Suppression impossible : ' + e.code)); }
// journal des modifications faites par d'autres que le propriétaire (lui seul le lit)
// avant : seulement les champs modifiés, avec leur valeur d'avant ; absents : champs qui n'existaient pas avant (Annuler les retire) ; v: 2 = ce format
// consultant : la modification et sa ligne de journal partent ensemble (l'une ne passe jamais sans l'autre) ; v null = suppression ; fusion : document complet après une écriture partielle
function ecrireNote(chemin, v, action, avant, fusion) {
  const [c, id] = chemin.split('/'), ref = F.doc(db, c, id), b = F.writeBatch(db), [j, ligne] = ligneJournal(chemin, action, avant, fusion || v);
  if (v == null) b.delete(ref); else if (fusion) b.set(ref, v, { merge: true }); else b.set(ref, v);
  b.set(F.doc(db, 'journal', j), ligne);
  b.commit().catch(e => toast((v == null ? 'Suppression impossible : ' : 'Échec de l’enregistrement : ') + (e.code === 'permission-denied' ? 'modification non autorisée' : e.code)));
}
function journaliser(chemin, action, avant, apres) { const [id, ligne] = ligneJournal(chemin, action, avant, apres); F.setDoc(F.doc(db, 'journal', id), ligne).catch(e => console.warn('journal', e)); }
function ligneJournal(chemin, action, avant, apres) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const diff = [...new Set([...Object.keys(avant || {}), ...Object.keys(apres || {})])].filter(k => !['modifiePar', 'modifieLe'].includes(k) && JSON.stringify(avant?.[k]) !== JSON.stringify(apres?.[k]));
  const cles = diff.filter(k => k !== 'stats'); // stats : recalculées, pas affichées dans la liste des champs
  const nom = [st.moi?.prenom, st.moi?.nom].filter(Boolean).join(' ');
  const a = k => Object.prototype.hasOwnProperty.call(avant, k), av = avant ? Object.fromEntries(diff.filter(a).map(k => [k, avant[k]])) : null, absents = avant ? diff.filter(k => !a(k)) : [];
  return [id, { qui: monMail(), nom, quand: new Date().toISOString(), chemin, action, champs: cles.slice(0, 50), avant: av, absents: absents.slice(0, 200), v: 2 }];
}
function saveMatch(m) {
  if (m.source === 'feuille') { m.minutesOK = minutesOK(m); m.stats = statsFeuille(m); }
  else if (m.source !== 'excel') { m.minutesOK = minutesOK(m); m.stats = S.statsMatch(m); }
  const i = st.matchs.findIndex(x => x.id === m.id); if (i >= 0) st.matchs[i] = m; else st.matchs.push(m); st.matchs.sort(S.tri);
  ecrire('matchs/' + m.id, m);
}
function saveJoueur(j) {
  const s = saisonActive(), base = st.all.j.find(x => x.id === j.id), d = { ...j };
  d.saisons = [...new Set([...(base?.saisons?.length ? base.saisons : base ? [SAISON_1] : []), s])];
  if (s !== SAISON_1) { // numéro et statut de cette saison, sans toucher à ceux des autres saisons
    d.nums = { ...(base?.nums || {}), [s]: j.num ?? null }; d.actifs = { ...(base?.actifs || {}), [s]: j.actif !== false };
    d.num = base ? base.num ?? null : j.num ?? null; d.actif = base ? base.actif : j.actif;
  }
  const i = st.all.j.findIndex(x => x.id === j.id); if (i >= 0) st.all.j[i] = d; else st.all.j.push(d);
  ecrire('joueurs/' + j.id, d);
}
// nom lisible d'un document pour le journal : adversaire du match, nom du joueur… (sinon son identifiant)
function nomDoc(chemin, avant) {
  const [c, id] = String(chemin ?? '').split('/'), L = { matchs: st.all.m, calendrier: st.all.c, joueurs: st.all.j, nm3_matchs: st.n3.matchs, nm3_cal: st.n3.cal, nm3_joueurs: st.n3.joueurs, o13_matchs: st.o13.matchs, o13_joueurs: st.o13.joueurs }[c];
  if (c === 'config') return { main: 'U18', nm3: 'NM3', entrainement: 'Entraînement' }[id] || id; if (id === 'tic26-scores') return 'Scores du TIC';
  if (c === 'vfc' || c === 'vfc_prive') { const j = st.n3.joueurs.find(x => String(id).startsWith(x.id)); return j ? nomJ(j) : 'réglages'; }
  const d = (L || []).find(x => x.id === id) || (avant && typeof avant === 'object' ? avant : null); return (d && (d.adversaire || d.equipeAdv || [d.prenom, d.nom].filter(Boolean).join(' ') || d.titre)) || id;
}
const saveCfg = () => ecrire('config/main', st.cfg);
const lireDoc = async chemin => { const [c, id] = chemin.split('/'); const x = await F.getDoc(F.doc(db, c, id)); return x.exists() ? x.data() : null; };
ACC.init({ st, esc, toast, frDate, ecrire, effacer, lireDoc, nomDoc, proprio: () => st.role === 'proprio', moi: () => ({ ...(st.moi || {}), email: monMail() }), marquerAnnule: id => F.setDoc(F.doc(db, 'journal', id), { annule: new Date().toISOString() }, { merge: true }).catch(e => console.warn('journal', e)), render: () => render(), user: () => auth?.currentUser, saisonCourante: () => st.cfg.saison || SAISON_1,
  saisonsConnues: () => saisonsConnues(), joueurs: () => ({ U18: [...st.all.j].sort((a, b) => (a.nums?.[saisonActive()] ?? a.num ?? 999) - (b.nums?.[saisonActive()] ?? b.num ?? 999)), NM3: [...st.n3.joueurs].sort((a, b) => (a.num ?? 999) - (b.num ?? 999)) }),
  motDePasse: e => U.sendPasswordResetEmail(auth, e).then(() => toast('E-mail envoyé à ' + e + ' : il choisit lui-même son nouveau mot de passe'), er => toast('Envoi impossible : ' + msgAuth(er))),
  ecrireDemande: (e, d) => F.setDoc(F.doc(db, 'demandes', e), d) });
// modules des fonctions plus rares, chargés à part : Entraînement, lecture des PDF e-Marque et du calendrier de la ligue.
// L'appli s'affiche sans les attendre ; ils sont chargés juste après, dès que la page est calme (déjà sur l'appareil, hors ligne aussi).
let ENT = null, E = null, CAL = null;
const chargerEnt = () => ENT ? Promise.resolve(ENT) : import('./entrainement.js').then(m => { if (!ENT) { m.init({ st, esc, toast, canEdit, peut, ecrire, effacer, render: () => render(), frDate, zipLib: () => zipLib(), saison: () => saisonActive(), equipe: () => st.cfg.equipe || 'U18', lireDoc: async chemin => { const [c, id] = chemin.split('/'); const x = await F.getDoc(F.doc(db, c, id)); return x.exists() ? x.data() : null; } }); ENT = m; } return ENT; });
let VFC = null;
const chargerVfc = () => VFC ? Promise.resolve(VFC) : import('./vfc.js').then(m => { if (!VFC) { m.init({ st, esc, toast, canEdit, ecrire, fusionner, enregistrer, pdfDe, render: () => render(), saison: () => saisonActive() }); VFC = m; } return VFC; });
const chargerEmarque = async () => E || (E = await import('./emarque.js'));
const chargerCal = async () => CAL || (CAL = await import('./calffbb.js'));
(f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 1500))(() => { chargerEnt().catch(e => console.warn('entrainement.js', e)); chargerEmarque().catch(() => { }); chargerCal().catch(() => { }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && estU13()) O13.lireScores(); });
let n3Pret = null, o13Pret = null;
function chargerN3() { return n3Pret = n3Pret || import('./nm3.js').then(m => { m.init({ st, saison: () => saisonActive(), lirePdfs: f => lirePdfs(f), nbProl: (R, Fe) => E.nbProlongations(R, Fe), esc, toast, canEdit, peut, masque, ecrire, effacer, render: () => render(), frDate, partielHtml: (m, e) => partielHtml(m, e), libPartiel: p => libPartiel(p), xlsxVersCsv: f => xlsxVersCsv(f), parseCSV: S.parseCSV, compresse: (...a) => compresse(...a) }); N3 = m; sched(); return m; }); }
function chargerO13() { return o13Pret = o13Pret || import('./oise.js').then(m => { m.init({ st, esc, canEdit, ecrire, effacer, render: () => render(), frDate, partagerImages: L => imagesSansZip(L, 'U13M Espoir') }, { toast }); O13 = m; sched(); return m; }); }

// ---------------- rendu ----------------
function sched() {
  const a = document.activeElement;
  if (a && app.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) { st.pending = true; return; }
  clearTimeout(sched.t); sched.t = setTimeout(render, 30);
}
app.addEventListener('focusout', () => setTimeout(() => { if (st.pending && !app.contains(document.activeElement)) { st.pending = false; render(); } }, 0));
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
function route() { const h = location.hash.slice(1) || 'matchs'; const i = h.indexOf('-'); return i > 0 && ['m', 'j', 'n', 'o', 'p'].includes(h.slice(0, i)) ? [h.slice(0, i), h.slice(i + 1)] : [h, null]; }
// après chaque dessin : tri des tableaux, titres fixes, légendes repliées, explications des calculs ; puis fin de l'écran de chargement
function render() { st.acc.voitJournal = false; renderInner(); suivreJournal(st.acc.voitJournal); try { AIDE.apresRendu(app); } catch (e) { console.warn('aide', e); } finChargement(); }
function finChargement() {
  const sp = document.getElementById('splash'); if (!sp || sp.dataset.fin) return;
  if (/^(Chargement|Vérification de l’accès)/.test(app.textContent.trim())) return;
  sp.dataset.fin = 1; sp.classList.add('fini'); setTimeout(() => sp.remove(), 450);
}
function renderInner() {
  syncPhases();
  const [v, id] = route();
  const connecte = st.user && (st.role === 'proprio' || st.role === 'membre');
  if (connecte && !voitEquipe(st.eq)) { const e = ['U18', 'NM3', 'U13'].find(voitEquipe); if (e) st.eq = e; }
  O13.habiller(estU13()); if (estU13()) O13.lireScores();
  $('#nav').hidden = !connecte;
  document.querySelectorAll('#nav a').forEach(a => { const k = a.getAttribute('href').slice(1); a.hidden = (a.hasAttribute('data-edit') && !canEdit()) || (a.hasAttribute('data-vfc') && !(estNM3() && voitVfc())) || (a.hasAttribute('data-imp') && !peutImporter()) || (estNM3() && a.hasAttribute('data-u18')) || (estU13() && (a.hasAttribute('data-pas13') || (a.hasAttribute('data-u18') && !a.hasAttribute('data-u13')))) || ongletCache(k); a.classList.toggle('on', a.getAttribute('href') === '#' + (v === 'm' || v === 'n' || v === 'o' ? 'matchs' : v === 'j' || v === 'p' ? 'joueurs' : v)); });
  const nb = canEdit() && st.eq === 'U18' ? st.matchs.filter(m => aTraiter(m).length).length : estNM3() && (canEdit() || peut('csvNM3')) ? N3.nbATraiter() : 0; // nombre de matchs qui ont quelque chose à traiter
  const a0 = $('#nav a[href="#matchs"]'); a0.innerHTML = 'Matchs' + (nb ? `<span class="badge" title="${nb} match${nb > 1 ? 's' : ''} à traiter">${nb}</span>` : '');
  $('#nav a[href="#saison"]').textContent = estU13() ? 'TIC' : 'Saison';
  const nd = canEdit() ? st.acc.demandes.length : 0, ar = $('#nav a[href="#reglages"]'); if (ar) ar.innerHTML = 'Réglages' + (nd ? `<span class="badge" title="Demandes d’accès">${nd}</span>` : '');
  $('#hp').innerHTML = `<span class="sais-w eq-w"><span class="pill blanc eq-b" role="button" tabindex="0" data-act="equipeMenu" title="Changer d’équipe">${esc(estU13() ? 'U13M Espoir' : estNM3() ? 'NM3 BBCO' : st.cfg.equipe)} <i class="sais-f">▾</i></span>${st.menuE ? `<span class="sais-m">${[['U18', st.cfg.equipe || 'U18MR BBCO'], ['NM3', 'NM3 BBCO'], ['U13', 'U13M Espoir']].filter(([k]) => !connecte || voitEquipe(k)).map(([k, l]) => `<button class="${st.eq === k ? 'on' : ''}" data-act="equipeGo" data-k="${k}">${esc(l)}</button>`).join('')}</span>` : ''}</span>${estU13() ? '<span class="pill noir">Saison 2026-2027</span>' : `<span class="sais-w"><span class="pill noir sais-b" role="button" tabindex="0" data-act="saisonMenu" title="Changer de saison">Saison ${esc(saisonActive())} <i class="sais-f">▾</i></span>${st.menuS ? `<span class="sais-m">${saisonsConnues().map(x => `<button class="${x === saisonActive() ? 'on' : ''}" data-act="saisonGo" data-k="${esc(x)}">Saison ${esc(x)}${x === (st.cfg.saison || SAISON_1) ? ' <small>en cours</small>' : ''}</button>`).join('')}${canEdit() ? '<button class="sais-n" data-act="saisonNew">+ Nouvelle saison</button>' : ''}</span>` : ''}</span>`}${st.role === 'lecteur' ? '<span class="pill or">Lecture seule</span>' : ''}`;
  { const h1 = document.querySelector('header h1, h1'); if (h1) h1.textContent = estU13() ? 'U13M Espoir' : estNM3() ? 'Stats NM3' : 'Stats U18'; }
  majHisto(); $('#etat').textContent = !st.user ? '' : !navigator.onLine ? 'Hors ligne · données locales' : st.sync === 'envoi' ? 'Synchronisation…' : 'Synchronisé';
  if (st.user === undefined) { app.innerHTML = '<p class="mut">Chargement…</p>'; return; }
  if (v === 'installer') { app.innerHTML = ACC.vInstaller(); return; }
  if (!st.user) { let mail = ''; try { mail = localStorage.getItem('bbco-mail') || ''; } catch (e) { }
    if (st.creer) { app.innerHTML = `<div class="card login"><h2>Créer mon compte</h2><p>Avec votre adresse e-mail habituelle (Gmail ou non). Un e-mail vous sera envoyé pour confirmer l’adresse ; votre demande d’accès partira ensuite vers l’entraîneur, qui la valide.</p>
      <form id="sg" style="gap:10px;display:flex;flex-direction:column;margin:12px 0"><div class="row" style="gap:10px"><label class="grow">Prénom<br><input id="sg-pr" autocomplete="given-name" required style="width:100%"></label><label class="grow">Nom<br><input id="sg-nom" autocomplete="family-name" required style="width:100%"></label></div>
      <label>Qui êtes-vous ? (facultatif)<br><input id="sg-msg" placeholder="ex. parent d’un joueur, kiné, adjoint NM3…" style="width:100%"></label><label>E-mail<br><input id="sg-mail" type="email" autocomplete="username" required style="width:100%"></label>
      <label>Mot de passe (8 caractères minimum)<br><input id="sg-p1" type="password" autocomplete="new-password" minlength="8" required style="width:100%"></label><label>Confirmation<br><input id="sg-p2" type="password" autocomplete="new-password" minlength="6" required style="width:100%"></label>
      <button type="submit">Créer mon compte</button></form><button class="ghost" data-act="creerX" style="width:100%">J’ai déjà un compte : me connecter</button></div>`;
      $('#sg').onsubmit = ev => { ev.preventDefault(); creerCompte(); }; return; }
    app.innerHTML = `<div class="card login"><h2>Connexion</h2><p>Vous ne vous connectez qu’une fois par appareil : la session est ensuite gardée.</p>
    <form id="lg" class="col" style="gap:10px;display:flex;flex-direction:column;margin:12px 0"><label>E-mail<br><input id="lg-mail" type="email" autocomplete="username" value="${esc(mail)}" style="width:100%"></label>${mail ? '<a role="button" tabindex="0" class="mut" data-act="oublierMail" style="align-self:flex-start;margin-top:-4px;font-size:13px;text-decoration:underline;cursor:pointer">Oublier mon adresse sur cet appareil</a>' : ''}<label>Mot de passe<br><input id="lg-pwd" type="password" autocomplete="current-password" style="width:100%"></label>
    <button type="submit">Se connecter</button><button type="button" class="mini ghost" data-act="oubli" style="align-self:flex-start">Mot de passe oublié ?</button></form>
    <p class="mut" style="text-align:center">ou</p><button class="ghost" data-act="login" style="width:100%">Se connecter avec Google</button>
    <p style="margin-top:14px;text-align:center">Première fois ? <button class="mini" data-act="creer">Créer mon compte</button></p>
    <p class="mut" style="text-align:center;margin-top:8px"><a href="#installer">Installer l’appli sur cet appareil</a></p></div>`;
    $('#lg').onsubmit = ev => { ev.preventDefault(); connexionMail(); }; return; }
  if (st.role === 'verif') { app.innerHTML = ACC.vDemande('verif'); return; }
  if (st.role === 'attente' && st.maDemandeLu && !st.maDemande && !st.demandeAuto) { const q = ACC.quiSuisJe(); if (q.saisi && q.prenom && q.nom) { st.demandeAuto = true; ACC.envoyerDemande(q); } }
  if (st.role === 'attente') { app.innerHTML = ACC.vDemande(); const f = $('#dm'); if (f) f.onsubmit = ev => { ev.preventDefault(); ACC.envoyerDemande(); }; return; }
  if (st.role === 'suspendu') { app.innerHTML = `<div class="card login"><h2>Accès suspendu</h2><p>L’accès du compte ${esc(st.user.email)} est suspendu. Contactez l’entraîneur.</p><button class="ghost" data-act="logout">Changer de compte</button></div>`; return; }
  if (st.role === 'refuse') { app.innerHTML = `<div class="card login"><h2>Accès non autorisé</h2><p>Le compte ${esc(st.user.email)} n’a pas accès à ces statistiques. Demandez à l’entraîneur de vous ajouter.</p><button class="ghost" data-act="logout">Changer de compte</button></div>`; return; }
  if (!st.role) { app.innerHTML = '<p class="mut">Vérification de l’accès…</p>'; return; }
  if (membre() && !(st.moi.equipes || []).length) { app.innerHTML = `<div class="card login"><h2>Aucune équipe</h2><p>Votre accès ne comprend encore aucune équipe. Contactez l’entraîneur.</p><button class="ghost" data-act="logout">Se déconnecter</button></div>`; return; }
  // on attend les données principales pour dessiner la page une seule fois (sinon elle « saute » à chaque paquet reçu)
  if (!st.attenteMax) st.attenteMax = Date.now() + 5000;
  if (!st.loaded.m || (!(st.loaded.j && st.loaded.cfg && st.loaded.c) && Date.now() < st.attenteMax)) { setTimeout(sched, 600); app.innerHTML = '<p class="mut">Chargement des données…</p>'; return; }
  if (estU13()) { const V = { matchs: O13.vMatchs, joueurs: O13.vJoueurs, saison: O13.vTIC, o: O13.vMatch, p: O13.vJoueur, compte: vCompte, ...(canEdit() ? { reglages: () => `<div class="o13rg">${vReglages()}</div>` } : {}) }; const x = app.dataset.p === location.hash && app.querySelector('.os-o')?.scrollLeft || 0; app.innerHTML = (V[v] || O13.vMatchs)(id); app.dataset.p = location.hash; const b = x && app.querySelector('.os-o'); if (b) b.scrollLeft = x; O13.apres(v, id); return; } // la barre d'onglets garde sa place
  if (estNM3()) { const V = { matchs: N3.vMatchs, import: N3.vImport, saison: N3.vSaison, comparer: N3.vComparer, reglages: vReglages, compte: vCompte, n: N3.vMatch, ...(voitVfc() ? { vfc: () => VFC ? VFC.vVfc() : (chargerVfc().then(() => render(), e => { console.warn(e); toast('Onglet VFC indisponible : rechargez la page'); }), '<p class="mut">Chargement…</p>') } : {}) };
    const v3 = (v === 'reglages' && !canEdit()) || (v === 'import' && !peut('csvNM3')) || ongletCache(v) ? premierOnglet() : v;
    app.innerHTML = (V[v3] || V[premierOnglet()] || N3.vMatchs)(id); return; }
  const views = { matchs: vMatchs, import: vImport, saison: vSaison, comparer: vComparer, joueurs: vJoueurs, bilans: vBilans, calendrier: vCalendrier, entrainement: id => ENT ? ENT.vEntrainement(id) : (chargerEnt().then(() => render(), e => { console.warn(e); toast('Onglet Entraînement indisponible : rechargez la page'); }), '<p class="mut">Chargement…</p>'), reglages: vReglages, compte: vCompte, m: vMatch, j: vJoueur };
  const bloque = (v === 'reglages' && !canEdit()) || (v === 'import' && !peutImporter()) || ongletCache(v) || (v === 'j' && !voitJoueur(id)) || (v === 'entrainement' && verrou('entrainement'));
  const fn = bloque ? views[premierOnglet()] : views[v] || views[premierOnglet()];
  // note de la saison : la même pour tous les matchs montrés ; dans Comparer, toutes les saisons peuvent être choisies
  S.reglerER(v === 'comparer' ? st.all.m : st.matchs);
  const page = fn(bloque ? null : id); app.innerHTML = S.MODE.er ? page.replace(/Éval(?![a-zà-ÿ])|(?<=<\/b> )éval(?=<)/g, 'Eff') : page;
  if (v === 'bilans') drawBilans();
  if (v === 'calendrier' && st.tab.calV === 'orga' && st.tab.orgaImg) dessinerOrga();
  if (v === 'm' && (st.tab[id] || 'synthese') === 'visuel') drawVisuelMatch(id);
  if (v === 'm' && st.tab[id] === 'events') setTimeout(() => evEditor(st.matchs.find(x => x.id === id), false), 0);
}

// onglets masqués pour la personne connectée (Réglages › Accès)
const CLE_ONGLET = { U18: { matchs: 'matchs', m: 'matchs', saison: 'saison', comparer: 'comparer', joueurs: 'joueurs', j: 'joueurs', bilans: 'bilans', calendrier: 'calendrier', entrainement: 'entrainement' }, U13: { matchs: 'o13matchs', joueurs: 'o13joueurs', saison: 'o13tic' }, NM3: { matchs: 'n3matchs', n: 'n3matchs', saison: 'n3saison', comparer: 'n3comparer' } };
function ongletCache(v) { if (!membre()) return false; const k = CLE_ONGLET[st.eq][v]; return !!k && (masque(k) || (k === 'entrainement' && verrou('entrainement'))); }
const premierOnglet = () => ['matchs', 'saison', 'comparer', 'joueurs', 'bilans', 'calendrier', 'entrainement'].find(x => CLE_ONGLET[st.eq][x] && !ongletCache(x)) || 'compte';

// ---------------- minutes ----------------
function bornes(m) { const att = m.minutesAttendu || 12000; const t = (st.cfg.tolMin ?? 10) * 60; return [att - t, att + t]; }
function minutesOK(m) {
  if (!m.minutes || !Object.keys(m.minutes).length) return false;
  if (m.minutesChoix === 'compter' || m.minutesChoix === 'manuel') return true;
  if (m.minutesChoix === 'ignorer') return false;
  const [a, b] = bornes(m); return m.minutesTotal >= a && m.minutesTotal <= b;
}

// ---------------- à traiter ----------------
// tâches « À traiter » : chacune a une clé stable ; on peut en ignorer une, un type sur un match, ou un type sur tous les matchs
const TYPES_TACHE = { csv: 'CSV Donkidunk manquant', score: 'Écart de score avec la feuille', fp: 'Écart de fautes provoquées avec la feuille', tir: 'Tirs à vérifier', sansJoueur: 'Actions sans joueur', deuxJoueurs: 'Actions avec plusieurs joueurs', perteSansType: 'Pertes de balle sans type', deuxTypes: 'Pertes avec plusieurs types', minutes: 'Temps de jeu', absence: 'Raisons d’absence', passe: 'Passes et contres à vérifier', numero: 'Numéros de maillot inconnus' };
const ORDRE_TACHE = Object.keys(TYPES_TACHE);
// pertes de balle sans type : toujours à traiter (on peut ignorer une ligne précise, pas tout le type) ; les autres tâches s'ignorent aussi par type
const TACHE_TOUJOURS = ['perteSansType'];
const TACHES_EV = ['tir', 'perteSansType', 'deuxTypes', 'sansJoueur', 'deuxJoueurs', 'passe']; // tâches liées à une action (ligne du CSV)
// passes décisives et contres : colonnes affichées seulement si un match au moins les a (sinon, rien ne change à l'écran)
const PDCT = ['pd', 'ct'], aPC = ms => (ms || []).some(m => PDCT.some(k => m.stats?.equipe?.[k] != null)), dispo = k => !PDCT.includes(k) || aPC(st.matchs);
// note d'un joueur sur UN match : « Éval » sans les passes ni les contres, « Eff » (Efficiency Rating) quand le match les a
const noteM = m => m.stats?.equipe?.er != null ? ['er', 'Eff'] : ['ev', 'Éval'];
// numéros de maillot de l'effectif, gardés avec le match à l'import (un numéro porté par deux joueurs n'est pas gardé)
const numsEffectif = () => { const o = {}, x = {}; for (const j of st.joueurs) if (j.num != null && j.num !== '') { const n = String(+j.num); x[n] = (x[n] || 0) + 1; o[n] = j.id; } return Object.fromEntries(Object.entries(o).filter(([n]) => x[n] === 1)); };
const ignoree = (m, x) => !!((!TACHE_TOUJOURS.includes(x.k) && (st.cfg.ignTypes?.[x.k] || m.ignTypes?.[x.k])) || m.ignores?.[x.key]);
function aTraiter(m, tout = false) {
  const out = [];
  if (m.source === 'feuille') {
    out.push({ k: 'csv', key: 'csv', msg: 'Stats tirées de la feuille de match et du résumé seulement (points, tirs réussis, minutes, fautes provoquées par l’équipe). Importez le CSV Donkidunk pour avoir toutes les stats : il remplacera ces données.' });
    if (!m.minutesChoix && m.minutes && Object.keys(m.minutes).length && !minutesOK(m)) out.push({ k: 'minutes', key: 'minutes', msg: `Temps de jeu hors bornes : total ${mmss(m.minutesTotal)} (attendu entre ${mmss(bornes(m)[0])} et ${mmss(bornes(m)[1])})` });
  }
  if (m.source !== 'excel' && m.events) {
    for (const c of S.controles(m.events, m.roles || {})) if (c.type === 'tir' || c.type === 'perteSansType' || c.type === 'deuxTypes' || c.type === 'sansJoueur') out.push({ k: c.type, key: c.type + ':' + c.i, i: c.i, msg: c.msg });
    for (const c of S.controlesPC(m)) out.push(c.type === 'numero' ? { k: 'numero', key: 'numero:' + c.n, n: c.n, msg: c.msg } : { k: 'passe', key: 'passe:' + c.i + ':' + c.msg.slice(0, 24), i: c.i, msg: c.msg });
    // une action avec 2 joueurs ou plus compte pour chacun (somme des joueurs > total de l'équipe)
    m.events.forEach((ev, i) => { const R = m.roles || {}, ids = [...new Set(ev.t.filter(t => R[t]?.startsWith('j:')).map(t => R[t]))];
      if (ids.length > 1 && ['Attaque', 'Défense', 'Rebond'].includes(ev.c)) out.push({ k: 'deuxJoueurs', key: 'deuxJoueurs:' + i, i, msg: `${ids.length} joueurs sur la même action (${ids.map(r => nomJ(jById(r.slice(2))) || r.slice(2)).join(' + ')}) : elle compte pour chacun` }); });
    const e = m.stats?.equipe, o = m.officiel || {};
    if (e && o.fautesAdv != null && e.fpTags != null && e.fpTags !== o.fautesAdv && !m.partiel) out.push({ k: 'fp', key: 'fp', cands: e.fpTags < o.fautesAdv ? candidatsFP(m) : [], msg: `Fautes provoquées : ${e.fpTags} dans les tags (fautes et lancers francs obtenus en attaque), ${o.fautesAdv} sur la feuille de match (fautes de l’adversaire).${e.fpTags < o.fautesAdv ? ' Il en manque peut-être sur des fautes offensives adverses (passage en force…) notées seulement comme ballons gagnés : à vérifier à la vidéo.' : ' Il y en a plus dans les tags que sur la feuille.'}` });
    const ecartAccepte = m.ecartOk && (!m.ecartSig || m.ecartSig === sigEcart(m));
    if (e && o.ptsNous != null && !ecartAccepte && m.partiel) { // vidéo partielle : score comparé sur les quart-temps filmés seulement
      const qs = (m.partiel.qt || []).map(q => o.qt?.[q - 1]);
      if (qs.length && qs.every(Boolean)) { const n = qs.reduce((a, q) => a + q.n, 0), x = qs.reduce((a, q) => a + q.e, 0), lib = m.partiel.qt.map(q => QT_LIB[q - 1]).join(' + ');
        if (e.ptsTags !== n) out.push({ k: 'score', key: 'score:nous', msg: `Score BBCO sur ${lib} : ${e.ptsTags} pts dans les tags, ${n} sur la feuille` });
        if (e.ptsAdvTags !== x) out.push({ k: 'score', key: 'score:eux', msg: `Score adverse sur ${lib} : ${e.ptsAdvTags} pts dans les tags, ${x} sur la feuille` }); }
    } else if (e && o.ptsNous != null && !ecartAccepte) {
      if (e.ptsTags !== o.ptsNous) out.push({ k: 'score', key: 'score:nous', msg: `Score BBCO : ${e.ptsTags} pts dans les tags, ${o.ptsNous} sur la feuille` });
      if (e.ptsAdvTags !== o.ptsEux) out.push({ k: 'score', key: 'score:eux', msg: `Score adverse : ${e.ptsAdvTags} pts dans les tags, ${o.ptsEux} sur la feuille` });
    }
    if (!m.minutesChoix) {
      if (!m.minutes || !Object.keys(m.minutes).length) out.push({ k: 'minutes', key: 'minutes', msg: 'Temps de jeu non renseigné' });
      else if (!minutesOK(m)) out.push({ k: 'minutes', key: 'minutes', msg: `Temps de jeu hors bornes : total ${mmss(m.minutesTotal)} (attendu entre ${mmss(bornes(m)[0])} et ${mmss(bornes(m)[1])})` });
    }
  }
  for (const [id, a] of Object.entries(m.absences || {})) if (!a.raison) out.push({ k: 'absence', key: 'absence:' + id, id, msg: `Absence de ${nomJ(jById(id))} : raison à préciser` });
  if (tout) { for (const x of out) x.ign = ignoree(m, x); return out; }
  return out.filter(x => !ignoree(m, x));
}

// actions à revoir pour une faute provoquée manquante : ballons gagnés de type « Autre » (ou sans type si le match n'en a pas)
function candidatsFP(m) {
  const R = m.roles || {}, aTypes = Object.values(R).includes('to'), out = [];
  m.events.forEach((ev, i) => { if (ev.c !== 'Défense') return; const tos = ev.t.filter(t => R[t] === 'to'); if (!ev.t.some(t => R[t] === 'perte') && !tos.length) return;
    if (tos.some(t => /fautes?\s*off/i.test(t))) return; // déjà notée « Faute offensive » : elle compte comme faute provoquée
    if (tos.some(t => /autre/i.test(t)) || (!aTypes && !tos.length)) out.push(i); });
  return out;
}
// documents du match : ceux qu'on a (en gris), ceux qui manquent et les minutes non comptées (pastilles jaunes)
function docsMatch(m, horsCal) {
  const o = m.officiel || {}, res = Array.isArray(o.joueurs) && o.joueurs.length > 0, feu = Array.isArray(o.qt) && o.qt.some(Boolean), csv = m.source === 'csv';
  const ont = m.source === 'excel' ? ['Repris de l’Excel'] : [csv && 'CSV', res && 'résumé', feu && 'feuille'].filter(Boolean);
  const manque = [m.source !== 'excel' && !csv && 'CSV manquant', !res && 'Résumé manquant', !feu && 'Feuille manquante'].filter(Boolean);
  if (res && m.minutes && Object.keys(m.minutes).length && !minutesOK(m)) manque.push('Minutes non comptées');
  if (m.partiel) manque.push('Vidéo partielle');
  const txt = ont.join(' + ').replace(/^./, x => x.toUpperCase()) + (horsCal ? ' · hors calendrier' : '');
  return `<span class="docs-m">${txt ? `<span>${esc(txt)}</span>` : ''}${manque.map(x => `<span class="doc-a">${esc(x)}</span>`).join('')}</span>`;
}
// ---------------- vue : matchs ----------------
// ===================== VERSION TÉLÉPHONE (écran ≤ 700 px) =====================
// Pages propres au téléphone ; l'ordinateur garde ses pages telles quelles.
// icônes au trait (style de la barre du bas), pour les listes du téléphone
const ICT = {
  ballon: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6c2.6 3.6 2.6 9.2 0 12.8M18.4 5.6c-2.6 3.6-2.6 9.2 0 12.8"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15.5" r="2.5"/>',
  coeur: '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/><path d="M6.5 13h3l1.5-3 2 5 1.5-2h3"/>',
  pansement: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M10.3 10.3l3.4 3.4M9.5 12.5h.01M12 15h.01M12 9h.01M14.5 11.5h.01"/>',
  gens: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.6-3.4 3-5.3 6-5.3s5.4 1.9 6 5.3"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.4c2.6-.2 4.5 1.4 5 4.1"/>',
  disque: '<path d="M4 5a1 1 0 0 1 1-1h11.5L20 7.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M8 4v5h7V4M7.5 20v-6h9v6"/>',
  oeil: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/><path d="M4 20L20 4"/>',
  bouclier: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/>',
  cle: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  tel: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M12 7.5v7M9 11.5l3 3 3-3M10.5 18.5h3"/>',
  lieu: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>',
  heure: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  auto: '<path d="M4 16v-3.5l1.8-4.5A2 2 0 0 1 7.7 6.8h8.6a2 2 0 0 1 1.9 1.2L20 12.5V16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 12.5h16"/><circle cx="7.5" cy="17.5" r="1.6"/><circle cx="16.5" cy="17.5" r="1.6"/>',
  envoi: '<path d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>'
};
const ict = (k, cls = '') => `<svg class="ict ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICT[k]}</svg>`;
const TELV = () => matchMedia('(max-width: 700px)').matches;
// --- filtres compacts : pastilles choisies (× pour retirer) + « ＋ Filtres » qui ouvre un volet par familles ---
// familles : [{ k, lab, opts: [[valeur, libellé], …] }] ; choix gardés dans st.tf[cle][famille] (liste de valeurs)
function filtresTel(cle, familles, nb) {
  st.tf = st.tf || {};
  const F = st.tf[cle] || (st.tf[cle] = {});
  const ch = familles.flatMap(f => (F[f.k] || []).map(v => [f.k, v, (f.opts.find(o => o[0] === v) || [, v])[1]]));
  let h = `<div class="tf"><div class="tf-l">${ch.length ? ch.map(([k, v, l]) => `<button class="tf-p" data-act="telFx" data-c="${cle}" data-f="${k}" data-v="${esc(v)}" aria-label="Retirer le filtre ${esc(l)}">${esc(l)}<i aria-hidden="true">×</i></button>`).join('') : '<span class="tf-tout">Tout</span>'}<button class="tf-plus" data-act="telFo" data-c="${cle}">＋ Filtres</button></div></div>`;
  if (st.tfo === cle) h += `<div class="t-voile" data-act="telFf"><div class="t-volet" data-stop="1"><div class="pv-poignee"></div><div class="pv-t"><b>Filtres</b><button class="pv-x" data-act="telFf" aria-label="Fermer">×</button></div>
    ${familles.filter(f => f.opts.length).map(f => `<p class="pv-g">${esc(f.lab)}</p><div class="tf-o">${f.opts.map(([v, l]) => `<button class="${(F[f.k] || []).includes(v) ? 'on' : ''}" data-act="telFt" data-c="${cle}" data-f="${f.k}" data-v="${esc(v)}"${f.un ? ' data-un="1"' : ''}>${esc(l)}</button>`).join('')}</div>`).join('')}
    <div class="tf-b"><button class="ghost" data-act="telFr" data-c="${cle}">Tout effacer</button><button data-act="telFf">${nb == null ? 'Voir' : `Voir ${nb} résultat${nb > 1 ? 's' : ''}`}</button></div></div></div>`;
  return h;
}
const passeTF = (cle, k, v) => { const L = st.tf?.[cle]?.[k]; return !L || !L.length || L.includes(v); };
// légende derrière un petit « ? » (bulle blanche, comme sur l'ordinateur)
const legTel = html => `<div class="leg-w t-leg"><button class="leg-b" type="button" aria-label="Légende">?</button><div hidden><ul class="leg-l">${html}</ul></div></div>`;
const nomCourt = j => j ? `${(j.prenom || '').split(/[\s-]+/)[0]} ${(j.nom || '').slice(0, 1)}${j.nom ? '.' : ''}`.trim() : 'Autre joueur';
// --- liste des matchs ---
function vMatchsTel() {
  const auj = new Date().toLocaleDateString('fr-CA'), ed = canEdit();
  const lies = new Set(), L = [];
  for (const c of st.cal) {
    const m = st.matchs.find(x => x.calId === c.id) || st.matchs.find(x => !x.calId && x.id === matchId(c.competition || 'REG', c.phase, c.code));
    if (m) lies.add(m.id);
    L.push({ c, m, comp: c.competition || 'REG', phase: c.phase, date: c.date || m?.date || '' });
  }
  for (const m of st.matchs) if (!lies.has(m.id)) L.push({ m, comp: compOf(m), phase: m.phase, date: m.date || '' });
  const grpK = l => l.comp === 'COUPE' ? 'COUPE' : l.phase;
  const dom = l => l.c ? l.c.domicile : l.m?.domicile;
  const res = l => { const e = l.m?.stats?.equipe; return !e ? 'X' : e.pts > e.ptsAdv ? 'V' : e.pts < e.ptsAdv ? 'D' : 'N'; };
  const grs = [...new Set(L.map(grpK))].sort((a, b) => (a === 'COUPE' ? 90 : S.PHASES.indexOf(a)) - (b === 'COUPE' ? 90 : S.PHASES.indexOf(b)));
  const fam = [{ k: 'ph', lab: 'Phase et compétition', opts: grs.map(g => [g, phN(g)]) }, { k: 'lieu', lab: 'Lieu', opts: [['D', 'Domicile'], ['E', 'Extérieur']] },
    { k: 'res', lab: 'Résultat', opts: [['V', 'Victoires'], ['D', 'Défaites'], ['X', 'Pas encore joué']] },
    { k: 'adv', lab: 'Adversaire', opts: [...new Set(L.map(l => l.m?.adversaire || l.c?.adversaire).filter(Boolean))].sort().map(a => [a, a]) }];
  const ok = l => passeTF('mt', 'ph', grpK(l)) && passeTF('mt', 'lieu', dom(l) ? 'D' : dom(l) === false ? 'E' : '?') && passeTF('mt', 'res', res(l)) && passeTF('mt', 'adv', l.m?.adversaire || l.c?.adversaire);
  const V = L.filter(ok);
  if (!L.length) return `<div class="card"><h2>Aucun match</h2><p>${ed ? 'Ajoutez le calendrier ou importez un match (menu Plus).' : 'Aucun match enregistré pour l’instant.'}</p></div>`;
  const joues = V.filter(l => l.m?.stats?.equipe), nv = joues.filter(l => res(l) === 'V').length, nd = joues.filter(l => res(l) === 'D').length;
  const prochain = L.filter(l => !l.m && l.date >= auj).sort((x, y) => x.date.localeCompare(y.date))[0];
  const jour = d => { const x = new Date(d + 'T12:00'); return isNaN(x) ? frDate(d) : x.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' }); };
  const pc = prochain?.c;
  let h = `<div class="t-cartes"><div class="t-bilan"><p class="t-lab">Bilan</p><p class="t-vd"><span>${nv}V</span> <span class="d">${nd}D</span></p></div>
    ${pc ? `<div class="t-pro"><p class="t-lab">Prochain match</p><b>${esc(jour(prochain.date))}${pc.heure ? ' · ' + esc(pc.heure) : ''}</b><span>${esc(pc.adversaire || '')} · ${pc.domicile ? 'domicile' : 'extérieur'} · ${esc(pc.code || '')}</span></div>` : ''}</div>`;
  h += filtresTel('mt', fam, V.length);
  // du plus récent au plus ancien, groupés par phase (la dernière phase en haut)
  const ordre = [...grs].reverse(), avenir = l => !l.m && !(l.date && l.date < auj);
  const ligneTel = l => {
      const { m, c } = l, code = (m || c).code, adv = m?.adversaire || c?.adversaire || 'adversaire ?', d = dom(l), lieu = d ? 'Domicile' : d === false ? 'Extérieur' : '';
      const dd = l.date ? frDate(l.date).slice(0, 5) : '';
      if (m) { const e = m.stats?.equipe || {}, r = res(l), t = ed ? aTraiter(m).length : 0;
        return `<a class="t-m" href="#m-${esc(m.id)}"><span class="t-code"><b>${esc(code)}</b><span>${dd}</span></span><span class="t-adv"><b>${esc(adv)}</b><span>${[lieu, m.source === 'feuille' ? 'feuille seule' : m.source === 'excel' ? 'Excel' : 'CSV'].filter(Boolean).join(' · ')}${t ? ` · <em>${t} à traiter</em>` : ''}</span></span><span class="t-sc ${r === 'V' ? 'v' : r === 'D' ? 'd' : ''}">${e.pts ?? '–'}-${e.ptsAdv ?? '–'}</span></a>`; }
      const manque = l.date && l.date < auj, pro = l === prochain;
      return `<div class="t-m ${manque ? 'manque' : 'avenir'}"><span class="t-code"><b>${esc(code)}</b><span>${dd}</span></span><span class="t-adv"><b>${esc(adv)}</b><span>${[lieu, c?.heure, avenir(l) && l.comp === 'COUPE' ? phN('COUPE') : ''].filter(Boolean).join(' · ')}</span></span>${manque ? (ed ? `<button class="mini" data-act="impCal" data-id="${esc(c.id)}">Importer</button>` : '<span class="t-av">sans stats</span>') : `<span class="t-av${pro ? ' pro' : ''}">${pro ? 'Prochain' : 'À venir'}</span>`}</div>`;
  };
  // matchs joués d'abord (du plus récent au plus ancien, par phase), puis les matchs à venir par date
  const AV = V.filter(avenir).sort((x, y) => (x.date || '9').localeCompare(y.date || '9'));
  const corpsL = ordre.map(g => { const LG = V.filter(l => grpK(l) === g && !avenir(l)).sort((x, y) => (y.date || '').localeCompare(x.date || '')); return LG.length ? `<div class="t-sep">${esc(phN(g))}</div>` + LG.map(ligneTel).join('') : ''; }).join('')
    + (AV.length ? `<div class="t-sep">À venir</div>` + AV.map(ligneTel).join('') : '');
  h += `<div class="t-liste">${corpsL || '<p class="mut" style="padding:14px">Aucun match pour ces filtres.</p>'}</div>`;
  return h;
}
// --- page d'un match ---
function enteteMatchTel(m) {
  const e = m.stats.equipe, o = m.officiel || {}, ec = e.pts - e.ptsAdv, dt = m.date ? new Date(m.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '';
  return `<div class="t-mh"><a class="t-ret" href="#matchs" aria-label="Retour aux matchs"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span>${esc(compOf(m) === 'COUPE' ? phN('COUPE') : phN(m.phase))} · ${esc(m.code || '')} · ${esc(dt)}${m.domicile != null ? ' · ' + (m.domicile ? 'domicile' : 'extérieur') : ''}</span></a>
   <div class="t-sco"><div><b>BBCO</b><small>${esc(st.cfg.equipe || 'U18')}</small></div><p><span style="color:${ec > 0 ? '#7fe0a4' : ec < 0 ? '#ff8a8f' : '#fff'}">${e.pts}</span> <i>-</i> ${e.ptsAdv}</p><div style="text-align:right"><b>${esc(m.adversaire || 'adversaire ?')}</b><small class="${ec > 0 ? 'g' : ec < 0 ? 'p' : ''}">${ec > 0 ? 'Victoire +' + ec : ec < 0 ? 'Défaite ' + ec : 'Égalité'}</small></div></div>
   ${m.partiel ? `<span class="pill or">${esc(libPartiel(m.partiel))}</span>` : ''}
   ${o.qt ? `<div class="t-qt">${o.qt.map((q, i) => q ? `<span class="qt qt2"><span class="qh qa ${q.n >= qtObj('off') ? 'qok' : 'qko'}"><i>Q${i + 1}</i><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${q.n}</b></span><span class="qh qd ${q.e <= qtObj('def') ? 'qok' : 'qko'}">-<b>${q.e}</b></span></span>` : '<span></span>').join('')}</div>` : ''}</div>`;
}
function vMatchTel(id) {
  const m = st.matchs.find(x => x.id === id); if (!m) return `<p>Match introuvable. <a href="#matchs">Retour</a></p>`;
  const tab = st.tab[id] || 'synthese', tr = canEdit() ? aTraiter(m) : [];
  const tabs = [['synthese', 'Synthèse'], ['joueurs', 'Joueurs'], ['analyse', 'Analyse'], ...(m.source === 'excel' ? [] : m.source === 'feuille' ? [['pertes', 'Pertes']] : [['formes', 'Formes de jeu'], ['pertes', 'Pertes']]), ...(restreintJ() ? [] : [['visuel', 'Visuel'], ...(m.source === 'excel' || m.source === 'feuille' ? [] : [['events', 'Événements']])]), ...(canEdit() ? [['traiter', `À traiter${tr.length ? ' (' + tr.length + ')' : ''}`], ['infos', 'Infos']] : [])];
  let h = enteteMatchTel(m) + `<div class="t-ong">${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="tab" data-k="${k}" data-id="${esc(id)}">${l}</button>`).join('')}</div><div class="t-corps">`;
  if (tab === 'synthese') h += synthTel(m);
  else if (tab === 'joueurs') h += joueursMatchTel(m);
  else h += vMatch(id, true);
  return h + '</div>';
}
function synthTel(m) {
  const e = m.stats.equipe, L = objectifsMatch(m), O = Object.fromEntries(L.map(o => [o.k, o])), nOk = L.filter(o => o.ok).length, nMes = L.filter(o => o.ok != null).length;
  const mk = k => marqueObj(O[k]), v = x => x == null ? '–' : x, pct = (k, p) => p == null ? '–' : fmtObj(100 * p, 1, O[k]?.fin);
  const c = (lab, corps) => `<div class="t-c"><p class="t-lab">${lab}</p>${corps}</div>`;
  const big = (x, s) => `<p class="t-v">${x}${s ? ` <small>${s}</small>` : ''}</p>`, mid = (x, s) => `<p class="t-v t-v2">${x}${s ? ` <small>${s}</small>` : ''}</p>`;
  const jro = valeursObj(m).jro;
  let h = `<button class="t-cdp" data-act="telRecap" data-id="${esc(m.id)}"><span>Cœur de perf</span><b>${nOk} / ${nMes} atteints <i>›</i></b></button><div class="t-grille">`;
  h += c('Points', big(v(e.pts), 'marqués') + mk('off') + mid(v(e.ptsAdv), 'encaissés') + mk('def'));
  h += c('Jeu rapide', jro == null && e.ptsJR == null ? '<p class="mut">Pas de formes de jeu pour ce match.</p>' : big(v(jro), 'marqués') + mk('jro') + mid(v(e.ptsJR), 'encaissés') + mk('jrd'));
  h += c('Rebonds', big(pct('rd', e.rdPct), 'déf.') + mk('rd') + mid(pct('ro', e.roPct), 'off.') + mk('ro'));
  h += c('Ballons', big(v(e.bg), 'BG') + mk('bg') + mid(v(e.pb), 'TO') + mk('pb'));
  h += c('Lancers francs', big(`${v(e.lfm)}/${v(e.lfa)}`, e.lfa ? pctT(e.lfm, e.lfa) : '') + mk('lfa') + mk('lfp'));
  h += c('Fautes provoquées', big(v(e.fp)) + mk('fp') + (e.poss ? `<p class="t-pp">${n2(S.rendOffM(e))} pt/poss · ${e.poss} poss.</p>` : ''));
  if (e.pd != null || e.ct != null) h += `<div class="t-c t-pc2"><p class="t-lab">Passes et contres</p>${big(v(e.pd), 'passes déc.')}${big(v(e.ct), e.ct > 1 ? 'contres' : 'contre')}</div>`;
  h += '</div>';
  // meilleurs du match : les deux meilleures évaluations
  const [kN, lN] = noteM(m), J = Object.entries(m.stats.joueurs).filter(([, s]) => s[kN] != null).sort((a, b) => b[1][kN] - a[1][kN]).slice(0, 2);
  if (J.length) h += `<div class="t-c t-best"><p class="t-lab">Meilleurs du match</p>${J.map(([id, s], i) => `<a class="t-bl" href="#j-${esc(id)}"><b>${esc(nomJ(jById(id)))}</b><span>${v(s.pts)} pts · ${s.ro == null && s.rd == null ? '–' : (s.ro || 0) + (s.rd || 0)} reb.</span><span class="xb ${i ? 't-gris' : 'best'}">${lN} ${s[kN]}</span></a>`).join('')}</div>`;
  h += `<details class="t-det"><summary>Toutes les statistiques de l’équipe</summary>${synthEquipe(m)}</details>`;
  if (st.telRecap === m.id) h += recapTel(L, nOk, nMes);
  return h;
}
function recapTel(L, nOk, nMes) {
  const gs = [...new Set(L.map(o => o.g))];
  return `<div class="t-voile" data-act="telRecapX"><div class="t-volet" data-stop="1"><div class="pv-poignee"></div><div class="pv-t"><b>Cœur de perf</b><span class="t-rc"><em>${nOk} atteint${nOk > 1 ? 's' : ''}</em> · <i>${nMes - nOk} raté${nMes - nOk > 1 ? 's' : ''}</i></span></div>
  ${gs.map(g => `<p class="pv-g">${esc(g)}</p>${L.filter(o => o.g === g).map(o => `<div class="t-ro ${o.ok == null ? 'na' : o.ok ? 'ok' : 'ko'}"><i></i><span>${esc(o.lab)}</span><b>${fmtObj(o.v, o.pc, o.fin)}</b><small>${o.sens === 'min' ? '≥' : '≤'} ${o.c}${o.pc ? ' %' : ''}${o.ecart ? ' · ' + o.ecart : ''}</small></div>`).join('')}`).join('')}
  <button class="ghost" data-act="telRecapX" style="width:100%;margin-top:14px">Fermer</button></div></div>`;
}
// --- tableau des joueurs d'un match, en onglets ---
const ONG_J = [['ess', 'Essentiel'], ['tirs', 'Tirs'], ['reb', 'Rebonds'], ['bal', 'Ballons'], ['fau', 'Fautes']];
function joueursMatchTel(m) {
  const o = st.tab.tjO || 'ess', ec = st.tab.tjE === 'ecart', ouv = st.tab.tjL;
  const rows = Object.entries(m.stats.joueurs).map(([id, s]) => ({ id, j: jById(id), s, reb: s.ro == null && s.rd == null ? null : (s.ro || 0) + (s.rd || 0) }));
  const [kN, lN] = ec ? ['ev', 'Éval'] : noteM(m);
  rows.sort((a, b) => o === 'fau' ? (b.s.fp ?? -1) - (a.s.fp ?? -1) : (b.s[kN] ?? -99) - (a.s[kN] ?? -99));
  const col = (f, sens) => { const g = extremes(rows.map(r => f(r)), sens); return r => g(f(r)); };
  const pM = (km, ka, n) => r => pctMin(r.s[km], r.s[ka], n);
  const X = (cls, x) => cls ? xb(cls, x) : x, V = x => x == null ? '–' : x;
  // colonnes : [titre, valeur affichée, couleur (meilleur / moins bon), clé d'écart à la moyenne]
  const p20 = r => r.s.sec && r.s.fp != null ? r.s.fp * 1200 / r.s.sec : null;
  const pc = aPC([m]), pcC = pc ? [['PD', r => V(r.s.pd), col(r => r.s.pd, 1), 'pd'], ['CT', r => V(r.s.ct), col(r => r.s.ct, 1), 'ct']] : [];
  const C = {
    ess: [['Min', r => r.s.sec == null ? '–' : mmss(r.s.sec), null, 'sec', 'mn'], ['Pts', r => V(r.s.pts), col(r => r.s.pts, 1), 'pts'], ['Reb', r => V(r.reb), col(r => r.reb, 1), null], ['BG', r => V(r.s.bg), col(r => r.s.bg, 1), 'bg'], ['TO', r => V(r.s.pb), col(r => r.s.pb, -1), 'pb'], [lN, r => V(r.s[kN]), col(r => r.s[kN], 1), 'ev']],
    tirs: [['2 pts', r => `${V(r.s.m2)}/${V(r.s.a2)}`], ['%', r => r.s.a2 == null ? '–' : pctT(r.s.m2, r.s.a2), col(pM('m2', 'a2', MIN_TIRS[2]), 1), 'p2'], ['3 pts', r => `${V(r.s.m3)}/${V(r.s.a3)}`], ['%', r => r.s.a3 == null ? '–' : pctT(r.s.m3, r.s.a3), col(pM('m3', 'a3', MIN_TIRS[3]), 1), 'p3'], ['LF', r => `${V(r.s.lfm)}/${V(r.s.lfa)}`], ['%', r => r.s.lfa == null ? '–' : pctT(r.s.lfm, r.s.lfa), col(pM('lfm', 'lfa', MIN_TIRS.lf), 1), 'plf']],
    reb: [['Off.', r => V(r.s.ro), col(r => r.s.ro, 1), 'ro'], ['Déf.', r => V(r.s.rd), col(r => r.s.rd, 1), 'rd'], ['Total', r => V(r.reb), col(r => r.reb, 1)], ['Min', r => r.s.sec == null ? '–' : mmss(r.s.sec), null, null, 'mn']],
    bal: pc ? [...pcC, ['BG', r => V(r.s.bg), col(r => r.s.bg, 1), 'bg'], ['TO', r => V(r.s.pb), col(r => r.s.pb, -1), 'pb'], ['Bilan', r => r.s.bg == null || r.s.pb == null ? '–' : (r.s.bg - r.s.pb > 0 ? '+' : '') + (r.s.bg - r.s.pb)]] : [['Gagnés', r => V(r.s.bg), col(r => r.s.bg, 1), 'bg'], ['Perdus', r => V(r.s.pb), col(r => r.s.pb, -1), 'pb'], ['Bilan', r => r.s.bg == null || r.s.pb == null ? '–' : (r.s.bg - r.s.pb > 0 ? '+' : '') + (r.s.bg - r.s.pb), col(r => r.s.bg == null || r.s.pb == null ? null : r.s.bg - r.s.pb, 1)], ['Min', r => r.s.sec == null ? '–' : mmss(r.s.sec), null, null, 'mn']],
    fau: [['Fautes prov.', r => V(r.s.fp), null, 'fp'], ['Pour 20 min', r => p20(r) == null ? '–' : p20(r).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), col(r => r.s.sec >= MIN_EFF_M ? p20(r) : null, 1)], ['Min', r => r.s.sec == null ? '–' : mmss(r.s.sec), null, null, 'mn']]
  }[o];
  const tete = `<div class="seg2 t-seg">${[['match', 'Le match'], ['ecart', 'Écart à sa moyenne']].map(([k, l]) => `<button class="${(ec ? 'ecart' : 'match') === k ? 'on' : ''}" data-act="ptab" data-v="tjE" data-k="${k}">${l}</button>`).join('')}</div>
   <div class="t-sous">${ONG_J.map(([k, l]) => `<button class="${o === k ? 'on' : ''}" data-act="ptab" data-v="tjO" data-k="${k}">${l}</button>`).join('')}</div>`;
  const cellule = (r, c, E) => {
    const [, f, cl, ke, cls] = c, e = ke ? E(ke) : null;
    if (ec) return ke ? `<td${titreEcart(e)}>${e ? `<span class="dl${e.net ? (e.bon ? ' g' : ' b') : ''}">${fmtEcart(e)}</span>` : '<span class="dl">–</span>'}</td>` : `<td class="t-gr">${f(r)}</td>`;
    return `<td class="${cls || ''}${e && e.net ? (e.bon ? ' ec-g' : ' ec-b') : ''}"${titreEcart(e)}>${X(cl ? cl(r) : '', f(r))}</td>`;
  };
  const detail = r => { const s = r.s, p = (a, b) => a == null || !b ? '' : ` (${pctT(a, b)})`;
    return `<tr class="t-dt"><td colspan="${C.length + 1}"><dl><dt>Tirs</dt><dd>2 pts <b>${V(s.m2)}/${V(s.a2)}</b>${p(s.m2, s.a2)} · 3 pts <b>${V(s.m3)}/${V(s.a3)}</b>${p(s.m3, s.a3)} · LF <b>${V(s.lfm)}/${V(s.lfa)}</b>${p(s.lfm, s.lfa)}</dd>
      <dt>Rebonds</dt><dd><b>${V(s.ro)}</b> off. · <b>${V(s.rd)}</b> déf. · <b>${V(r.reb)}</b> au total</dd><dt>Ballons</dt><dd><b>${V(s.bg)}</b> gagnés · <b>${V(s.pb)}</b> perdus</dd>${pc ? `<dt>Passes</dt><dd><b>${V(s.pd)}</b> décisive${s.pd > 1 ? 's' : ''} · <b>${V(s.ct)}</b> contre${s.ct > 1 ? 's' : ''}</dd>` : ''}
      <dt>Fautes</dt><dd><b>${V(s.fp)}</b> provoquée${s.fp > 1 ? 's' : ''}</dd><dt>Bilan</dt><dd><b>${V(s.pts)}</b> pts · ${lN} <b>${V(s[kN])}</b>${s.sec ? ` · ${mmss(s.sec)} jouées` : ''}</dd></dl><a href="#j-${esc(r.id)}">Fiche du joueur ›</a></td></tr>`; };
  const corps = rows.map(r => { const mo = moyAutres(r.id, m), E = k => ecartStat(k, r.s, mo);
    return `<tr class="t-jl${ouv === r.id ? ' ouv' : ''}" data-act="ptab" data-v="tjL" data-k="${ouv === r.id ? '' : esc(r.id)}"><td class="t-nom">${esc(nomCourt(r.j))}</td>${C.map(c => cellule(r, c, E)).join('')}</tr>${ouv === r.id ? detail(r) : ''}`; }).join('');
  // ligne Équipe : stats de l'équipe du match (comme la Synthèse et l'ordinateur), minutes = somme des joueurs
  const t = totEquipe(rows.map(r => r.s), { ...m.stats.equipe, sec: undefined }, ['m2', 'a2', 'm3', 'a3', 'lfm', 'lfa', 'ro', 'rd', 'bg', 'pb', 'fp', 'pd', 'ct', 'pts', 'ev', 'er', 'sec']);
  const tr = { s: t, reb: t.ro == null && t.rd == null ? null : (t.ro || 0) + (t.rd || 0) };
  const tot = ec ? '' : `<tr class="tot"><td class="t-nom">Équipe</td>${C.map(([n, f]) => `<td>${n === 'Min' || n === 'Pour 20 min' ? '' : f(tr)}</td>`).join('')}</tr>`;
  const leg = ec ? 'Écart avec sa moyenne sur ses autres matchs joués de la saison. <span class="xb t-g">Vert</span> mieux que d’habitude, <span class="xb t-b">rose</span> moins bien (seuils dans Réglages). Couleur seulement si la moyenne repose sur au moins 3 autres matchs ; pour les %, seulement s’il a assez tiré.' :
    '<span class="xb best">Jaune</span> meilleur du match, <span class="xb worst">rouge</span> moins bon (tirs : 3 tentatives minimum à 2 pts, 2 à 3 pts et aux LF). Case <span class="ec-g">verte</span> : mieux que sa moyenne, <span class="ec-b">rose</span> : moins bien. Touchez un joueur pour voir toutes ses stats.';
  return tete + `<div class="t-tab"><table class="t-t"><thead><tr><th class="t-nom">Joueur</th>${C.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${corps}${tot}</tbody></table></div>` + legTel(phrasesTel(leg));
}
const phrasesTel = html => html.split(/(?<=\.)\s+(?=[A-ZÉ<])/).map(x => `<li>${x}</li>`).join('');

// --- Saison sur le téléphone ---
function vSaisonTel() {
  const ps = periodes(); if (!ps.length) return `<div class="card"><p>Aucun match importé pour l’instant.</p></div>`;
  st.tf = st.tf || {}; const F = st.tf.sai || (st.tf.sai = {});
  // période : un seul choix (sans choix = toute la saison) ; elle suit l'onglet de période de l'ordinateur
  if (F.per?.length && !ps.some(p => p.k === F.per[0])) F.per = [];
  const cur = ps.find(p => p.k === F.per?.[0]) || ps.find(p => p.k === 'SAISON') || ps[ps.length - 1];
  const tous = cur.ms.slice().sort(S.tri);
  const res = m => { const e = m.stats?.equipe; return !e ? 'X' : e.pts > e.ptsAdv ? 'V' : e.pts < e.ptsAdv ? 'D' : 'N'; };
  const fam = [{ k: 'per', lab: 'Période', un: 1, opts: ps.filter(p => p.k !== 'SAISON').map(p => [p.k, p.lab]) }, { k: 'lieu', lab: 'Lieu', opts: [['D', 'Domicile'], ['E', 'Extérieur']] },
    { k: 'res', lab: 'Résultat', opts: [['V', 'Victoires'], ['D', 'Défaites']] }, { k: 'adv', lab: 'Adversaire', opts: [...new Set(tous.map(m => m.adversaire).filter(Boolean))].sort().map(a => [a, a]) }];
  const ms = tous.filter(m => passeTF('sai', 'lieu', m.domicile ? 'D' : m.domicile === false ? 'E' : '?') && passeTF('sai', 'res', res(m)) && passeTF('sai', 'adv', m.adversaire));
  const vue = ['synthese', 'joueurs', 'analyse', 'qt', 'formes', 'pertes'].includes(st.tab.saisonV) ? st.tab.saisonV : 'synthese';
  let h = filtresTel('sai', fam, ms.length);
  if (!ms.length) return h + '<p class="mut">Aucun match pour ces filtres.</p>';
  const e = S.aggEquipe(ms);
  h += `<div class="t-per"><div><p class="t-lab">${esc(cur.lab)} · ${e.n} match${e.n > 1 ? 's' : ''}</p><p class="t-vd"><span>${e.v}V</span> <span class="d">${e.d}D</span></p></div><div style="text-align:right"><p class="t-lab">Moyenne</p><b>${n1(e.pts)} - ${n1(e.ptsAdv)}</b></div></div>`;
  h += `<div class="t-ong">${[['synthese', 'Synthèse'], ['joueurs', 'Joueurs'], ['analyse', 'Analyse'], ['qt', 'Quart-temps'], ['formes', 'Formes de jeu'], ['pertes', 'Pertes']].map(([k, l]) => `<button class="${k === vue ? 'on' : ''}" data-act="ptab" data-v="saisonV" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (vue === 'synthese') h += coeurTel(objPeriode(ms)) + `<details class="t-det"><summary>Toutes les statistiques de l’équipe</summary>${synthSaison(ms, e, null)}</details>`;
  if (vue === 'joueurs') h += classementsTel(ms);
  if (vue === 'qt') h += qtTel(ms);
  if (vue === 'analyse') h += analyseU18(ms);
  if (vue === 'formes') h += formesSaison(ms);
  if (vue === 'pertes') h += pertesSaison(ms, e);
  return h;
}
function coeurTel(L) {
  const { mes, G } = coeurGroupes(L); if (!mes.length) return '<p class="mut">Pas encore de match pour calculer le cœur de perf.</p>';
  let h = `<div class="t-cdps"><p class="t-cdps-h"><span>Cœur de perf · en moyenne</span><b>${mes.filter(o => o.ok).length} / ${mes.length} atteints</b></p><div class="t-cdps-g">${G.map(g => { const l = L.filter(o => o.g === g && o.t); return `<div><span>${esc(g)}</span><b>${l.filter(o => o.ok).length} / ${l.length}</b> <small>atteints</small></div>`; }).join('')}</div></div>`;
  h += G.map(g => `<p class="pv-g">${esc(g)}</p>${L.filter(o => o.g === g && o.t).map(o => `<div class="t-ro t-ros ${o.ok ? 'ok' : 'ko'}"><i></i><span>${esc(o.lab)}<small>${o.sens === 'min' ? '≥' : '≤'} ${o.c}${o.pc ? ' %' : ''} · ${esc(o.ecart.replace(' pts', ''))}</small></span><span class="t-ros-d"><b>${fmtObj(o.v, o.pc, Math.max(1, o.fin))}</b><small>${o.n}/${o.t} matchs<u><s style="width:${Math.round(100 * o.n / o.t)}%"></s></u></small></span></div>`).join('')}`).join('');
  return h + legTel('<li>Pastille selon la moyenne de la période : bleu objectif atteint, orange raté.</li><li>À droite : dans combien de matchs l’objectif a été atteint.</li>');
}
// --- classements des joueurs, une stat par carte ---
const STATS_TEL = [
  ['Général', [['pts', 'Points'], ['ev', 'Éval'], ['sec', 'Minutes'], ['mj', 'Matchs joués']]],
  ['Tirs', [['m2', '2 pts réussis'], ['p2', '% 2 pts'], ['m3', '3 pts réussis'], ['p3', '% 3 pts'], ['lfm', 'LF réussis'], ['plf', '% LF']]],
  ['Rebonds', [['reb', 'Rebonds'], ['ro', 'Reb. off.'], ['rd', 'Reb. déf.']]],
  ['Ballons', [['bg', 'Ballons gagnés'], ['pb', 'Balles perdues'], ['pd', 'Passes décisives'], ['ct', 'Contres']]],
  ['Fautes', [['fp', 'Fautes provoquées'], ['fc', 'Fautes commises']]]];
const LAB_ST = Object.fromEntries(STATS_TEL.flatMap(([, l]) => l));
function classementsTel(ms) {
  const ch = st.tab.telSt || ['pts', 'ev'], eff = st.tab.telBase === '20', base = 20;
  const pcK = { p2: ['m2', 'a2', 2], p3: ['m3', 'a3', 3], plf: ['lfm', 'lfa', 'lf'] };
  const rows = st.joueurs.map(j => ({ j, id: j.id, a: S.aggJoueur(ms, j.id), e: eff ? effJoueur(ms, j.id, base) : null })).filter(r => r.a.n);
  const FC = id => { const v = ms.map(m => (m.officiel?.joueurs || []).find(x => x.id === id)?.fautes).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  // valeur (moyenne par match, ou pour 20 min de jeu) ; pourcentages : [%, réussis, tentés]
  const val = (r, k) => {
    if (pcK[k]) { const [m, a] = pcK[k], A = r.a.tot[a]; return A ? [100 * r.a.tot[m] / A, r.a.tot[m], A] : null; }
    if (k === 'mj') return r.a.n; if (k === 'fc') return FC(r.id);
    if (eff) { if (r.e.sec < 40 * 60) return null; return k === 'sec' ? null : k === 'reb' ? (r.e.v('ro') ?? 0) + (r.e.v('rd') ?? 0) : r.e.v(k); }
    if (k === 'sec') return r.a.sec == null ? null : r.a.sec / 60; if (k === 'pts') return r.a.pts; if (k === 'ev') return r.a.ev;
    if (k === 'reb') return r.a.avg.ro == null && r.a.avg.rd == null ? null : (r.a.avg.ro || 0) + (r.a.avg.rd || 0);
    return r.a.avg[k];
  };
  const fmt = (k, v) => v == null ? '–' : Array.isArray(v) ? Math.round(v[0]) + ' %' : k === 'mj' ? v : k === 'sec' ? Math.round(v) + ' min' : n1(v);
  // moyenne sur moins de matchs que ses matchs joués (stat inconnue sur certains matchs) : nombre de matchs de la moyenne
  const dvT = (r, k) => { if (eff || ['mj', 'pts', 'fc'].includes(k)) return ''; const x = k === 'ev' ? r.a.nEv : k === 'sec' ? r.a.nMin : r.a.nk[k === 'reb' ? 'ro' : k]; return x > 0 && x < r.a.n ? `<small>sur ${x} match${x > 1 ? 's' : ''}</small>` : ''; };
  let h = `<div class="tf"><div class="tf-l">${ch.map(k => `<button class="tf-p" data-act="telStX" data-k="${k}" aria-label="Retirer ${esc(LAB_ST[k])}">${esc(LAB_ST[k])}<i aria-hidden="true">×</i></button>`).join('')}<button class="tf-plus" data-act="telStO">＋ Stats</button></div></div>
    <div class="seg2 t-seg t-seg-p">${[['moy', 'Moyenne par match'], ['20', 'Pour 20 min']].map(([k, l]) => `<button class="${(eff ? '20' : 'moy') === k ? 'on' : ''}" data-act="ptab" data-v="telBase" data-k="${k}">${l}</button>`).join('')}</div>`;
  for (const k of ch) {
    const sens = k === 'pb' || k === 'fc' ? -1 : 1, P = pcK[k];
    const mini = r => MIN_TIRS[P[2]] * Math.max(1, Math.ceil(r.a.n / 2));
    let L = rows.map(r => ({ r, v: val(r, k) }));
    const hors = P ? L.filter(x => !x.v || x.v[2] < mini(x.r)) : L.filter(x => x.v == null);
    L = L.filter(x => !hors.includes(x));
    // classement : % puis réussis en cas d'égalité
    L.sort((x, y) => P ? (y.v[0] - x.v[0]) || (y.v[1] - x.v[1]) : sens * (y.v - x.v));
    const num = x => P ? x.v[0] : x.v, mx = Math.max(...L.map(num), 0) || 1, g = extremes(L.map(x => P ? [x.v[0], x.v[1]] : x.v), sens > 0 ? 1 : -1);
    h += `<div class="t-c t-cl"><p class="t-cl-h"><b>${esc(LAB_ST[k])}</b>${P ? `<small>au moins ${MIN_TIRS[P[2]]} tirs par tranche de 2 matchs · égalité : plus de réussis</small>` : k === 'pb' || k === 'fc' ? '<small>du moins au plus</small>' : eff && !['mj', 'fc'].includes(k) ? '<small>à partir de 40 min jouées</small>' : ''}</p>
      ${L.length ? L.map(x => { const c = g(P ? [x.v[0], x.v[1]] : x.v); return `<a class="t-cl-l" href="#j-${esc(x.r.id)}"><span>${esc(nomCourt(x.r.j))}</span><u><s class="${c}" style="width:${Math.max(2, Math.round(100 * num(x) / mx))}%"></s></u><b>${fmt(k, x.v)}${P ? `<small>${x.v[1]}/${x.v[2]}</small>` : dvT(x.r, k)}</b></a>`; }).join('') : '<p class="mut">Pas de valeur sur cette période.</p>'}
      ${hors.length && P ? `<p class="t-cl-n">Pas assez de tirs : ${hors.map(x => `${esc(nomCourt(x.r.j))} ${x.v ? x.v[1] + '/' + x.v[2] : '0/0'}`).join(', ')}</p>` : ''}</div>`;
  }
  if (st.tab.telStO) h += `<div class="t-voile" data-act="telStF"><div class="t-volet" data-stop="1"><div class="pv-poignee"></div><div class="pv-t"><b>Choisir les stats</b><button class="pv-x" data-act="telStR" style="font:700 13px 'Sans'!important;color:#b5121b!important">Tout effacer</button></div>
    ${STATS_TEL.map(([g, l]) => `<p class="pv-g">${g}</p><div class="tf-o">${l.filter(x => dispo(x[0])).map(([k, lab]) => `<button class="${ch.includes(k) ? 'on' : ''}" data-act="telStT" data-k="${k}">${lab}${ch.includes(k) ? ' ✓' : ''}</button>`).join('')}</div>`).join('')}
    <div class="tf-b"><button data-act="telStF">Voir ${ch.length} classement${ch.length > 1 ? 's' : ''}</button></div></div></div>`;
  return h + legTel('<li><span class="xb best">Jaune</span> premier, <span class="xb worst">rouge</span> dernier.</li><li>Touchez un joueur pour ouvrir sa fiche.</li>');
}
// --- quart-temps de la période ---
function qtTel(ms) {
  const A = aggQT(ms); if (!A) return '<p class="mut">Aucun match avec les scores par quart-temps sur cette période.</p>';
  const { L, oO, oD, Q, T } = A, pc = pcQT;
  const carte = (lab, a, cl) => `<div class="t-qc ${cl}"><span>${lab}</span><b>${a}<small> / ${T.t}</small></b><em>${pc(a, T.t)} % des QT</em></div>`;
  let h = `<p class="t-qobj">objectifs : marqués ≥ ${oO} · encaissés ≤ ${oD}</p><div class="t-grille">${carte('Offensif atteint', T.o, 'ok')}${carte('Défensif atteint', T.d, 'ok')}${carte('Les deux', T.od, 'ok2')}${carte('Aucun des deux', T.rien, 'ko')}</div>`;
  // grille : plus la case est foncée, plus c'est fréquent
  const fond = (a, b, coul) => { const f = b ? a / b : 0; return `background:rgba(${coul},${(0.08 + 0.55 * f).toFixed(2)})`; };
  const lig = (lab, k, coul) => `<tr><td class="t-nom">${lab}</td>${Q.map(q => `<td style="${fond(q[k], q.t, coul)}"><b>${q[k]}</b><small>/${q.t}</small></td>`).join('')}</tr>`;
  h += `<p class="t-sect"><span>Par quart-temps</span><small>nombre de matchs</small></p><div class="t-tab t-qg"><table class="t-t"><thead><tr><th></th>${Q.map((q, i) => `<th>QT${i + 1}</th>`).join('')}</tr></thead><tbody>
    ${lig('Offensif', 'o', '24,95,165')}${lig('Défensif', 'd', '24,95,165')}${lig('Les deux', 'od', '24,95,165')}${lig('Aucun', 'rien', '240,160,32')}${lig('Gagnés', 'g', '29,140,70')}
    <tr><td class="t-nom">Moyenne</td>${Q.map(q => q.t ? `<td class="t-qm"><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${n1(q.n / q.t)}</b>-${n1(q.e / q.t)}</td>` : '<td>–</td>').join('')}</tr></tbody></table></div>`;
  h += legTel('<li>Plus la case est foncée, plus c’est fréquent.</li><li><span class="xb t-lb">Bleu</span> objectif atteint (offensif, défensif ou les deux), <span class="xb t-lo">orange</span> aucun des deux, <span class="xb t-lv">vert</span> quart-temps gagné.</li><li>Moyenne : chiffre vert, quart-temps gagné en moyenne ; rouge, perdu.</li>');
  const pil = (q, i) => q ? `<span class="qt qt2 qtl"><span class="qh qa ${q.n >= oO ? 'qok' : 'qko'}"><i>Q${i + 1}</i><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${q.n}</b></span><span class="qh qd ${q.e <= oD ? 'qok' : 'qko'}">-<b>${q.e}</b></span></span>` : '<span></span>';
  h += `<p class="t-sect"><span>Match par match</span><small>${L.length} match${L.length > 1 ? 's' : ''}</small></p><div class="t-c t-mpm">${L.slice().reverse().map(m => { const q = m.officiel.qt.slice(0, 4), e = m.stats.equipe, nq = q.filter(Boolean).length;
    return `<a class="t-mq" href="#m-${esc(m.id)}"><p><b>${esc(libCode(m))} · ${esc(m.adversaire || '')}</b><small>${esc(frDate(m.date).slice(0, 5))}</small><em class="${e.pts > e.ptsAdv ? 'g' : e.pts < e.ptsAdv ? 'p' : ''}">${e.pts > e.ptsAdv ? 'V' : e.pts < e.ptsAdv ? 'D' : 'N'} ${e.pts}-${e.ptsAdv}</em></p><div class="t-qt">${[0, 1, 2, 3].map(i => pil(q[i], i)).join('')}</div><small>offensif ${q.filter(x => x && x.n >= oO).length}/${nq} · défensif ${q.filter(x => x && x.e <= oD).length}/${nq}</small></a>`; }).join('')}</div>`;
  return h;
}

function vMatchs() {
  if (TELV()) return vMatchsTel();
  // tout le calendrier connu (joués et à jouer) + les matchs enregistrés hors calendrier
  const auj = new Date().toLocaleDateString('fr-CA'), ed = canEdit();
  const cal = st.cal.filter(c => st.comp === 'ALL' || (c.competition || 'REG') === st.comp);
  const lies = new Set(), lignes = [];
  for (const c of cal) {
    const m = st.matchs.find(x => x.calId === c.id) || st.matchs.find(x => !x.calId && x.id === matchId(c.competition || 'REG', c.phase, c.code));
    if (m) lies.add(m.id);
    lignes.push({ c, m, comp: c.competition || 'REG', phase: c.phase, date: c.date || m?.date || '' });
  }
  for (const m of filtre(st.matchs)) if (!lies.has(m.id)) lignes.push({ m, comp: compOf(m), phase: m.phase, date: m.date || '' });
  if (!lignes.length) return `<div class="card"><h2>Aucun match</h2><p>${ed ? 'Ajoutez le calendrier, importez un match, ou restaurez une sauvegarde dans Réglages.' : 'Aucun match enregistré pour l’instant.'}</p>${ed ? '<button onclick="location.hash=\'import\'">Importer un match</button>' : ''}</div>`;
  const ordreG = l => l.comp === 'COUPE' ? 90 : Math.max(0, S.PHASES.indexOf(l.phase));
  lignes.sort((x, y) => ordreG(x) - ordreG(y) || (x.date || '9').localeCompare(y.date || '9') || S.tri(x.m || x.c, y.m || y.c));
  const prochain = lignes.filter(l => !l.m && l.date >= auj).sort((x, y) => x.date.localeCompare(y.date))[0];
  let grp = '', nManq = 0;
  const rows = lignes.map((l, i) => {
    const { c, m } = l, g = l.comp === 'COUPE' ? phN('COUPE') : phN(l.phase);
    const head = g !== grp ? (grp = g, `<tr><th colspan="5">${esc(g)}</th></tr>`) : '';
    const code = (m || c).code, adv = (m?.adversaire || c?.adversaire) || 'adversaire ?';
    const lieu = c ? `<span class="mut">${c.domicile ? 'Domicile' : c.domicile === false ? 'Extérieur' : ''}</span>` : '';
    const titre = `<td><b>${esc(code)}</b> · ${esc(adv)} <span class="mut">${esc(frDate(l.date))}${c?.heure && !m ? ' · ' + esc(c.heure) : ''}</span></td>`;
    if (m) {
      const e = m.stats?.equipe || {}; const res = e.pts > e.ptsAdv ? 'V' : e.pts < e.ptsAdv ? 'D' : 'N';
      const t = ed ? aTraiter(m).length : 0;
      return head + `<tr style="cursor:pointer" data-go="m-${esc(m.id)}">${titre}<td>${lieu}</td><td><b class="${res === 'V' ? 'ok' : res === 'D' ? 'bad' : ''}">${res}</b> ${e.pts ?? '–'} - ${e.ptsAdv ?? '–'}</td><td class="mut">${docsMatch(m, !c)}</td><td>${t ? `<span class="pill">${t} à traiter</span>` : '<span class="ok">✓</span>'}</td></tr>`;
    }
    if (l.date && l.date < auj) {
      nManq++;
      return head + `<tr class="manque">${titre}<td>${lieu}</td><td class="mut">–</td><td><b style="color:var(--rouge)">Joué · statistiques manquantes</b></td><td>${ed ? `<button class="mini" data-act="impCal" data-id="${esc(c.id)}">Importer</button>` : ''}</td></tr>`;
    }
    const pro = prochain && l === prochain;
    return head + `<tr class="avenir">${titre}<td>${lieu}</td><td class="mut">–</td><td>${pro ? '<span class="pill">Prochain match</span>' : '<span class="mut">À venir</span>'}</td><td></td></tr>`;
  }).join('');
  const nInc = ed ? Object.keys(tagsInconnus(st.all.m)).length : 0;
  return (nInc ? `<div class="issue bad" style="margin-bottom:12px"><b>${nInc} tag(s) Donkidunk non reconnu(s)</b> dans les matchs enregistrés (orthographe changée, nouveau play…). <button class="mini" data-act="allerTags">Les régler (Réglages › Tags Donkidunk)</button></div>` : '') + `<div class="row" style="margin-bottom:14px"><h2 class="grow">Matchs</h2>${ed ? '<button onclick="location.hash=\'import\'">Importer un match</button>' : ''}</div>
  ${prochain ? `<div class="bloc"><span class="lab" style="color:#fff">Prochain match</span><span class="pill">${esc(frDate(prochain.date))}${prochain.c?.heure ? ' · ' + esc(prochain.c.heure) : ''} · ${esc(prochain.c?.adversaire || '')} · ${prochain.c?.domicile ? 'domicile' : 'extérieur'}</span></div>` : ''}
  ${ed && nManq ? `<p class="mut" style="margin:-4px 0 12px">${nManq} match(s) joué(s) sans statistiques : bouton « Importer » sur la ligne, ou onglet Importer pour en faire plusieurs d’un coup.</p>` : ''}
  <div class="card scroll" style="padding:0"><table><tbody>${rows}</tbody></table></div>`;
}

// ---------------- vue : import ----------------
function vImport() {
  const f = st.files || {}, nb = st.lot?.fichiers.length;
  const cib = f.cible && st.cal.find(x => x.id === f.cible);
  let h = `<h2 style="margin-bottom:12px">Importer</h2>${cib ? `<div class="bloc"><span class="lab" style="color:#fff">Match à importer</span><span class="pill">${esc(libCal(cib))} · ${esc(frDate(cib.date))}</span><span class="grow"></span><button class="mini ghost" data-act="cibleX" style="background:transparent;color:#fff;border-color:#fff">Autre match</button></div>` : ''}`;
  h += `<div class="card"><h3 style="margin-top:0">Importer un match</h3>
  <p class="mut" style="margin-top:0">Un ou plusieurs matchs, en une ou plusieurs fois, depuis un ou plusieurs dossiers : CSV Donkidunk ou Excel de chaque match, résumés et feuilles de match (PDF). Chaque sélection s’ajoute aux précédentes et chaque fichier est rangé avec son match grâce au calendrier : le nom du CSV / Excel (« …vs_Adversaire_jj.mm.aa… »), le numéro de rencontre et la date des PDF. Sans CSV, le résumé (avec ou sans la feuille) suffit pour un premier jeu de stats : points, tirs réussis, minutes, score par quart-temps. Le CSV, s’il arrive plus tard, les remplace.${cib ? ` Ici, un CSV / Excel sans date dans son nom ira sur ${esc(libCal(cib))}.` : ''}</p>
  <label class="drop"><span class="lab">${nb ? `${nb} fichier(s) déjà réunis` : 'Fichiers du match'}</span><br><b>${nb ? 'Ajouter des fichiers' : 'Choisir les fichiers'} (.csv, .xlsx, .pdf)</b><br><input type="file" accept="${[peut('csvU18') ? '.csv,text/csv,.xlsx,.xlsm' : '', peut('emarqueU18') ? '.pdf,application/pdf' : ''].filter(Boolean).join(',')}" multiple data-lotin></label>${canEdit() ? '' : `<p class="mut" style="margin:8px 0 0">Vous pouvez importer : ${[peut('csvU18') ? 'les CSV Donkidunk et Excel des matchs' : '', peut('emarqueU18') ? 'les feuilles et résumés de match (PDF)' : ''].filter(Boolean).join(' et ')}.</p>`}</div>`;
  if (TELV() && !cib) {
    // téléphone : une grande zone pour choisir les fichiers, les explications derrière « ? »
    const acc = [peut('csvU18') ? '.csv,text/csv,.xlsx,.xlsm' : '', peut('emarqueU18') ? '.pdf,application/pdf' : ''].filter(Boolean).join(',');
    h = `<div class="t-fl" style="align-items:center"><p class="t-titre" style="flex:1">Importer</p>${legTel('<li>Un ou plusieurs matchs d’un coup : CSV Donkidunk ou Excel de chaque match, résumés et feuilles de match (PDF).</li><li>Chaque fichier est rangé avec son match grâce au calendrier (nom du fichier, numéro de rencontre, date).</li><li>Sans CSV, le résumé (avec ou sans la feuille) suffit pour un premier jeu de stats.</li>')}</div>
    <label class="t-drop">${ict('envoi')}<b>${nb ? 'Ajouter des fichiers' : 'Choisir les fichiers'}</b><small>${nb ? `${nb} fichier(s) déjà réunis` : 'CSV Donkidunk, Excel, résumé et feuille de match (PDF)<br>un ou plusieurs matchs d’un coup'}</small><span class="tf-l" style="justify-content:center;margin-top:8px"><span class="tf-p fixe">.csv</span><span class="tf-p fixe">.xlsx</span><span class="tf-p fixe">.pdf</span></span><input type="file" accept="${acc}" multiple data-lotin hidden></label>`;
  }
  if (st.busy) h += `<div class="card"><p>${esc(st.busy)}</p></div>`;
  if (st.lot && !st.draft && !st.busy) h += vLot();
  if (st.draft) h += (st.lot ? `<p><button class="ghost mini" data-act="lotRetour">← Retour à la liste des fichiers</button></p>` : '') + vDraft(st.draft);
  if (!st.draft && canEdit()) h += TELV() && !st.tab.calImpO ? `<div class="t-liste" style="margin-top:10px"><button class="t-li" data-act="ptab" data-v="calImpO" data-k="1"><span class="t-ic">${ict('cal')}</span><span class="t-lt"><b>Importer un calendrier (PDF)</b><small>celui de la ligue ou du comité</small></span><i class="t-chev">›</i></button><button class="t-li" data-act="telEntS"><span class="t-ic">${ict('ballon')}</span><span class="t-lt"><b>Importer des séances d’entraînement</b><small>Word ou PDF, dans Entraînement › Séances</small></span><i class="t-chev">›</i></button></div>` : vCalImport();
  return h;
}
// ---------------- import d'un calendrier (PDF de la ligue) ----------------
function vCalImport() {
  const I = st.calImp;
  let h = `<div class="card"><h3 style="margin-top:0">Importer un calendrier</h3>
  <p class="mut" style="margin-top:0">PDF du calendrier envoyé par la ligue (« Calendrier de la poule : … »), même s’il contient toutes les poules : la poule de ${esc(st.cfg.motCle || 'BEAUVAIS')} est retrouvée seule, avec les matchs aller et retour, dates, heures, lieux et numéros de rencontre.</p>
  <label class="drop"><span class="lab">Calendrier</span><br><b>${I?.fichier ? esc(I.fichier) : 'Choisir le PDF du calendrier'}</b><br><input type="file" accept=".pdf,application/pdf" data-calin></label>`;
  if (I?.erreur) h += `<div class="issue bad" style="margin-top:12px">${esc(I.erreur)}</div>`;
  if (I?.matchs?.length) {
    const nOk = I.matchs.filter(x => x.ok).length;
    h += `<div class="row" style="margin:14px 0 8px;align-items:end"><span class="grow"><b>Poule ${esc(I.poule)}</b> · ${I.equipes.length} équipes · ${I.matchs.length} matchs de BBCO</span>
      <label>Compétition<br><select data-calcomp><option value="REG" ${I.comp !== 'COUPE' ? 'selected' : ''}>Championnat régional</option><option value="COUPE" ${I.comp === 'COUPE' ? 'selected' : ''}>${esc(phN('COUPE'))}</option></select></label>
      <label>Phase<br><select data-calphase>${optsPh(I.phase)}</select></label></div>
    <div class="deco scroll"><table style="font:500 15px 'Sans'"><thead><tr><th></th><th>Journée</th><th>Date</th><th>Heure</th><th>Lieu</th><th class="g">Adversaire (nom affiché)</th><th>Rencontre · salle</th><th class="g">Dans l’appli</th></tr></thead><tbody>
    ${I.matchs.map((x, i) => { const ex = calExistant(x, I); const diff = ex && (ex.date !== x.date || (ex.heure || '') !== (x.heure || '') || ex.domicile !== x.domicile || String(ex.rencontre || '') !== String(x.rencontre) || (x.salle && (ex.salle || '') !== x.salle));
      return `<tr><td><input type="checkbox" data-calok="${i}" ${x.ok ? 'checked' : ''}></td><td><b>${esc(x.code)}</b></td><td>${esc(frDate(x.date))}</td><td>${esc(x.heure || '')}</td><td>${x.domicile ? 'Domicile' : 'Extérieur'}</td>
      <td class="nom"><input data-calnom="${esc(x.complet)}" value="${esc(I.noms[x.complet] || '')}" style="width:100%;min-width:160px"><small>${esc(x.complet)}</small></td><td>${esc(x.rencontre || '')}${x.salle ? `<small style="display:block" class="mut">${esc(x.salle)}</small>` : ''}</td>
      <td class="g">${!ex ? 'nouveau' : diff ? (ex.date === x.date && (ex.heure || '') === (x.heure || '') ? `<b style="color:var(--rouge)">${x.salle && !ex.salle ? 'salle ajoutée' : 'mis à jour'}</b>` : `<b style="color:var(--rouge)">mis à jour</b> <small class="mut">(avant : ${esc(frDate(ex.date))}${ex.heure ? ' ' + esc(ex.heure) : ''})</small>`) : '<span class="mut">déjà au calendrier</span>'}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="mut" style="margin:8px 0">Vérifiez la phase et les noms affichés (modifiables, gardés pour les prochains calendriers). Un match déjà au calendrier est mis à jour sans perdre ses statistiques.</p>
    <div class="row"><button data-act="calImpSave" ${nOk ? '' : 'disabled'}>Ajouter au calendrier (${nOk} match${nOk > 1 ? 's' : ''})</button><button class="ghost" data-act="calImpX">Annuler</button></div>`;
  }
  return h + `</div>`;
}
const calExistant = (x, I) => st.cal.find(c => x.rencontre && String(c.rencontre || '') === String(x.rencontre))
  || st.cal.find(c => (c.competition || 'REG') === I.comp && c.phase === I.phase && c.code === x.code);
async function lireCalendrier(file) {
  st.calImp = { fichier: file.name }; st.busy = 'Lecture du calendrier…'; render();
  try {
    const pdfjs = await chargerPdf(), CAL = await chargerCal();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, pages = [];
    for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent(); pages.push(tc.items.map(it => ({ s: it.str, x: it.transform[4], y: vp.height - it.transform[5], w: it.width }))); }
    const R = CAL.parseCalendrier(pages, st.cfg.motCle || 'BEAUVAIS');
    if (!R.poule || !R.matchs.length) st.calImp.erreur = R.poules.length ? `Aucune poule avec ${st.cfg.motCle || 'BEAUVAIS'} dans ce calendrier (${R.poules.length} poule(s) lue(s)).` : 'Ce PDF ne ressemble pas à un calendrier de la ligue (« Calendrier de la poule : … »).';
    else {
      // phase : celle des matchs déjà connus (mêmes n° de rencontre), sinon la phase suivant la dernière du calendrier
      const connu = st.cal.find(c => R.matchs.some(x => x.rencontre && String(c.rencontre || '') === String(x.rencontre)));
      const der = Math.max(-1, ...st.cal.filter(c => (c.competition || 'REG') === 'REG').map(c => S.PHASES.indexOf(c.phase)));
      const phase = connu?.phase || S.PHASES[Math.min(S.PHASES.length - 1, der + 1)] || 'P1';
      const anciens = [...new Set([...st.cal, ...st.matchs].map(c => c.adversaire).filter(Boolean))].sort((a, b) => a.length - b.length), noms = {};
      for (const x of R.matchs) { x.complet = x.adversaire; x.ok = true; noms[x.complet] = noms[x.complet] || CAL.nomCourt(x.complet, st.cfg.nomsEquipes || {}, anciens); }
      Object.assign(st.calImp, { poule: R.poule, equipes: R.equipes, matchs: R.matchs, noms, phase, comp: 'REG' });
      for (const x of R.matchs) { const ex = calExistant(x, st.calImp); x.ok = !(ex && ex.date === x.date && (ex.heure || '') === (x.heure || '') && ex.domicile === x.domicile && String(ex.rencontre || '') === String(x.rencontre) && (!x.salle || (ex.salle || '') === x.salle)); }
    }
  } catch (e) { console.error(e); st.calImp.erreur = 'Lecture impossible : ' + (e.message || e); }
  st.busy = null; render();
}
function enregistrerCalendrier() {
  const I = st.calImp; if (!I) return; let n = 0, maj = 0;
  for (const x of I.matchs.filter(x => x.ok)) {
    const ex = calExistant(x, I), adv = (I.noms[x.complet] || x.complet).trim();
    const c = { ...(ex || {}), id: ex?.id || `${x.date}-${I.comp === 'COUPE' ? 'coupe' : I.phase}-${x.code}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-'), date: x.date, heure: x.heure || '', competition: I.comp, phase: I.comp === 'COUPE' ? 'COUPE' : I.phase, code: x.code, adversaire: adv, domicile: x.domicile, rencontre: x.rencontre || '', equipeLigue: x.complet, ...(x.salle ? { salle: x.salle } : {}) };
    ecrire('calendrier/' + c.id, c);
    const k = st.cal.findIndex(y => y.id === c.id); if (k >= 0) st.cal[k] = c; else st.cal.push(c);
    lierCalendrier(c); ex ? maj++ : n++;
  }
  st.cal.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  st.cfg.nomsEquipes = { ...(st.cfg.nomsEquipes || {}), ...I.noms }; saveCfg();
  st.calImp = null; render(); toast(`Calendrier : ${n} match(s) ajouté(s)${maj ? `, ${maj} mis à jour` : ''}`);
}
function vDraftFeuille(m) {
  m.minutesTotal = Object.values(m.minutes || {}).reduce((a, b) => a + (b || 0), 0);
  m.minutesOK = minutesOK(m); m.stats = statsFeuille(m);
  const o = m.officiel || {}, exist = st.matchs.find(x => x.id === m.id), [b1, b2] = bornes(m), inB = m.minutesTotal >= b1 && m.minutesTotal <= b2;
  const jOpts = st.joueurs.map(j => `<option value="${j.id}">${esc(nomJ(j))}</option>`).join('');
  let h = `<div class="bloc"><div class="grow"><h3>${esc(libCode(m))} · ${esc(m.adversaire || 'adversaire ?')}</h3><span class="lab" style="color:#ddd">${esc(frDate(m.date))} · feuille de match et résumé, sans CSV</span></div><div class="score">${o.ptsNous ?? '?'}<span style="opacity:.6"> - </span>${o.ptsEux ?? '?'}</div></div>
  ${champsAdvDate(m)}
  <h3 style="margin:18px 0 8px">Contrôles</h3>
  <div class="issue"><b>Pas de CSV Donkidunk pour ce match.</b> Les stats viennent de la feuille de match et du résumé : score, score par quart-temps, les fautes provoquées par l’équipe (fautes adverses), et par joueur les points, les tirs réussis (2 pts, 3 pts, lancers francs) et le temps de jeu. Les tirs tentés, rebonds, ballons perdus et gagnés, fautes provoquées par joueur, formes de jeu et l’évaluation resteront vides : ils ne comptent pas dans les moyennes de la saison. <b>Si vous importez le CSV plus tard, il remplacera ces données.</b></div>`;
  h += `<div class="issue ok"><b>Score</b> : ${o.ptsNous ?? '?'} - ${o.ptsEux ?? '?'}${(o.qt || []).some(Boolean) ? ` · ${(o.qt || []).map((q, i) => `QT${i + 1} ${q ? q.n + '-' + q.e : '?'}`).join(' · ')}` : ' · score par quart-temps inconnu (feuille de match absente)'}</div>`;
  h += `<div class="issue ${inB ? 'ok' : 'bad'}"><b>Temps de jeu</b> : total ${mmss(m.minutesTotal)}. ${inB ? 'Dans les bornes : retenu.' : `Hors bornes (${mmss(b1)} à ${mmss(b2)}). À vous de décider :`}
   ${inB ? '' : `<div class="row" style="margin-top:8px">${[['compter', 'Compter quand même'], ['ignorer', 'Ne pas compter']].map(([k, l]) => `<button class="mini ${m.minutesChoix === k ? '' : 'ghost'}" data-act="minChoix" data-k="${k}">${l}</button>`).join('')}</div>`}</div>`;
  const nonMap = (o.joueurs || []).filter(p => !p.id);
  if (nonMap.length) h += `<div class="issue bad"><b>Joueurs du résumé non reconnus</b>${nonMap.map(p => `<div class="row" style="margin-top:6px"><span class="grow">n°${esc(p.num)} ${esc(p.nom)}</span><select data-map="${esc(p.num)}"><option value="">Pas dans l’effectif</option>${jOpts}</select></div>`).join('')}</div>`;
  h += `<div class="deco scroll" style="margin:10px 0"><table class="serre"><thead><tr><th>#</th><th class="g">Joueur</th><th>Min</th><th>Pts</th><th>2 pts</th><th>3 pts</th><th>LF</th><th>Fautes</th></tr></thead><tbody>${(o.joueurs || []).map(p => `<tr><td>${esc(p.num ?? '')}</td><td class="nom">${p.id ? esc(nomJ(jById(p.id))) : `<span class="mut">${esc(p.nom)}</span>`}</td><td>${p.sec != null ? mmss(p.sec) : '–'}</td><td><b>${p.pts ?? '–'}</b></td><td>${(p.p2i || 0) + (p.p2e || 0)}</td><td>${p.p3 ?? 0}</td><td>${p.lf ?? 0}</td><td>${p.fautes ?? '–'}</td></tr>`).join('')}</tbody></table></div>`;
  const abs = Object.keys(m.absences || {});
  if (abs.length) h += `<div class="issue"><b>Absents</b> : ${abs.map(id => esc(nomJ(jById(id)))).join(', ')}. Raisons à préciser plus tard.</div>`;
  if (exist) h += `<div class="issue bad">Ce match existe déjà (${esc(libMatch(exist))}) : il sera remplacé.</div>`;
  h += `<div class="row" style="margin:16px 0"><button data-act="saveDraft">Enregistrer le match</button></div>`;
  return h;
}
// brouillon d'import : adversaire et date modifiables (match avec ou sans CSV)
const champsAdvDate = m => `<div class="card row"><label class="grow">Adversaire<br><input id="d-adv" value="${esc(m.adversaire || '')}" style="width:100%"></label><label>Date<br><input id="d-date" type="date" value="${esc(m.date || '')}"></label></div>`;
function vDraft(m) {
  if (m.source === 'feuille') return vDraftFeuille(m);
  m.minutesOK = minutesOK(m); m.stats = S.statsMatch(m);
  const e = m.stats.equipe, o = m.officiel || {};
  const exist = st.matchs.find(x => x.id === m.id);
  const unk = m.cols.filter(c => !roleTag(m, c));
  let h = `<div class="bloc"><div class="grow"><h3>${esc(libCode(m))} · ${esc(m.adversaire || 'adversaire ?')}</h3><span class="lab" style="color:#ddd">${esc(frDate(m.date))} · ${m.events.length} événements · ${e.poss} possessions</span></div>${m.calId ? '<span class="pill">Reconnu dans le calendrier</span>' : '<span class="pill or">Hors calendrier</span>'}</div>
  ${champsAdvDate(m)}
  <h3 style="margin:18px 0 8px">Contrôles</h3>`;
  if (unk.length) h += blocTagsInconnus(tagsInconnus([m]), 'Tags inconnus dans le CSV.');
  if (m.autoFix) h += `<div class="issue ok">${m.autoFix} type(s) de perte posé(s) sans « Perte de balle » : la perte a été comptée automatiquement.</div>`;
  h += issuesHtml(m);
  if (m.fusion) h += `<div class="issue ok"><b>${m.fusion === 'suivi' ? 'Match déjà présent dans le suivi annuel' : 'Match déjà enregistré'}</b> : score officiel, minutes et absences conservés. Les événements, formes de jeu et systèmes de cet Excel vont compléter le match.</div>`;
  if (o.ptsNous != null && !o.joueurs) { const okS = e.ptsTags === o.ptsNous && e.ptsAdvTags === o.ptsEux; h += `<div class="issue ${okS ? 'ok' : 'bad'}"><b>Score</b> : tags ${e.ptsTags} - ${e.ptsAdvTags}, score officiel ${o.ptsNous} - ${o.ptsEux}. ${okS ? 'Identique.' : 'Écart à corriger dans les événements ou à accepter plus tard.'}</div>`; }
  else if (o.ptsNous != null) {
    const okS = e.ptsTags === o.ptsNous && e.ptsAdvTags === o.ptsEux;
    h += `<div class="issue ${okS ? 'ok' : 'bad'}"><b>Score</b> : tags ${e.ptsTags} - ${e.ptsAdvTags}, feuille ${o.ptsNous} - ${o.ptsEux}. ${okS ? 'Identique.' : 'Écart à corriger dans les événements (bouton ci-dessous) ou à accepter plus tard.'}</div>`;
    const dif = (o.joueurs || []).filter(p => p.id && m.stats.joueurs[p.id] && m.stats.joueurs[p.id].pts !== p.pts);
    h += `<div class="issue ${dif.length ? '' : 'ok'}"><b>Points par joueur</b> : ${dif.length ? dif.map(p => `${esc(nomJ(jById(p.id)))} ${m.stats.joueurs[p.id].pts} (CSV) / ${p.pts} (feuille)`).join(' · ') + '. Votre CSV fait foi.' : 'identiques à la feuille.'}</div>`;
    h += `<div class="issue ok"><b>Fautes provoquées</b> : ${e.fpTags} dans les tags, ${o.fautesAdv} fautes adverses sur la feuille. Total équipe retenu : ${o.fautesAdv}.</div>`;
    const [b1, b2] = bornes(m); const inB = m.minutesTotal >= b1 && m.minutesTotal <= b2;
    h += `<div class="issue ${inB ? 'ok' : 'bad'}"><b>Temps de jeu</b> : total ${mmss(m.minutesTotal)}. ${inB ? 'Dans les bornes : retenu.' : `Hors bornes (${mmss(b1)} à ${mmss(b2)}). À vous de décider :`}
     ${inB ? '' : `<div class="row" style="margin-top:8px">${[['compter', 'Compter quand même'], ['ignorer', 'Ne pas compter'], ['manuel', 'Je saisirai les minutes']].map(([k, l]) => `<button class="mini ${m.minutesChoix === k ? '' : 'ghost'}" data-act="minChoix" data-k="${k}">${l}</button>`).join('')}</div>`}</div>`;
    const nonMap = (o.joueurs || []).filter(p => !p.id);
    if (nonMap.length) h += `<div class="issue bad"><b>Joueurs de la feuille non reconnus</b>${nonMap.map(p => `<div class="row" style="margin-top:6px"><span class="grow">n°${esc(p.num)} ${esc(p.nom)}</span><select data-map="${esc(p.num)}"><option value="">Pas dans l’effectif</option>${st.joueurs.map(j => `<option value="${j.id}">${esc(nomJ(j))}</option>`).join('')}</select></div>`).join('')}</div>`;
    h += `<div class="issue ok"><b>Score par quart-temps</b> : ${(o.qt || []).map((q, i) => `QT${i + 1} ${q ? q.n + '-' + q.e : '?'}`).join(' · ')}</div>`;
  } else if (!m.fusion) h += `<div class="issue">Sans PDF officiel : score de la feuille, minutes et fautes adverses non contrôlés.</div>`;
  const abs = Object.keys(m.absences || {});
  if (abs.length) h += `<div class="issue"><b>Absents</b> : ${abs.map(id => esc(nomJ(jById(id)))).join(', ')}. Raisons à préciser plus tard.</div>`;
  if (exist && !m.fusion) h += `<div class="issue bad">Ce match existe déjà (${esc(libMatch(exist))}) : il sera remplacé.</div>`;
  h += `<div class="row" style="margin:16px 0"><button data-act="saveDraft" ${unk.length ? 'disabled' : ''}>Enregistrer le match</button><button class="ghost" data-act="evDraft">Voir / corriger les événements</button></div><div id="evzone"></div>`;
  return h;
}
function issuesHtml(m, items, ign = false) {
  items = items || aTraiter(m).filter(x => TACHES_EV.includes(x.k));
  const roles = m.roles || {};
  const jCols = Object.keys(m.roles || {}).filter(k => m.roles[k]?.startsWith('j:')).map(k => ({ k, j: jById(m.roles[k].slice(2)) }));
  // joueurs du match sans colonne dans le CSV (aucun tag à leur nom) : proposés aussi, la colonne est créée au choix
  const avecCol = new Set(jCols.map(c => c.j?.id));
  for (const id of m.presents || []) if (!avecCol.has(id) && jById(id)) jCols.push({ k: '+' + id, j: jById(id) });
  jCols.sort((a, b) => (a.j?.num ?? 99) - (b.j?.num ?? 99));
  const typeCols = typesPerte(m);
  const enreg = st.matchs.includes(m);
  return items.map(x => {
    const ev = m.events[x.i]; if (!ev) return '';
    let act = '';
    if (!ign && x.k === 'tir') act = ev.t.filter(t => ['r2m', 'r2r', 'r3m', 'r3r'].includes(roles[t])).map(t => `<button class="mini" data-act="keepShot" data-i="${x.i}" data-t="${esc(t)}">Garder « ${esc(t)} »</button>`).join(' ');
    if (!ign && x.k === 'perteSansType') act = `<select data-totype="${x.i}"><option value="">Type de perte…</option>${typeCols.map(t => `<option>${esc(t)}</option>`).join('')}</select>`;
    if (!ign && x.k === 'deuxTypes') act = ev.t.filter(t => roles[t] === 'to').map(t => `<button class="mini" data-act="keepT" data-i="${x.i}" data-t="${esc(t)}">Garder « ${esc(t)} »</button>`).join(' ');
    if (!ign && x.k === 'deuxJoueurs') act = ev.t.filter(t => roles[t]?.startsWith('j:')).map(t => `<button class="mini" data-act="keepJ" data-i="${x.i}" data-t="${esc(t)}">Garder seulement « ${esc(t)} »</button>`).join(' ');
    if (!ign && x.k === 'sansJoueur') act = `<select data-tojoueur="${x.i}"><option value="">Joueur…</option>${jCols.map(c => `<option value="${esc(c.k)}">${c.j ? esc((c.j.num != null ? '#' + c.j.num + ' ' : '') + nomJ(c.j)) : esc(c.k)}</option>`).join('')}</select>`;
    const b = enreg && x.k !== 'fpCand' ? btnIgn(m, x, ign) : '';
    return `<div class="issue ${ign ? 'ignoree' : 'bad'} clic" data-ev="${x.i}" data-draft="${enreg ? '' : 1}" title="Toucher pour modifier l’action (même panneau que dans Événements)"><b>Ligne ${x.i + 2}</b> (${esc(ev.c)} · ${esc(ev.b)}) : ${esc(x.msg)}<div class="ev" style="margin:6px 0">${ev.t.map(t => `<span class="tag ${tagCls(t)}">${esc(t)}</span>`).join(' ')}</div><div class="row">${act}<span class="grow"></span>${b}</div></div>`;
  }).join('');
}
const btnIgn = (m, x, ign) => ign ? (st.cfg.ignTypes?.[x.k] || m.ignTypes?.[x.k] ? '' : `<button class="mini ghost" data-act="ignX" data-key="${esc(x.key)}" data-on="0" data-id="${esc(m.id)}">Rétablir</button>`)
  : `<button class="mini ghost" data-act="ignX" data-key="${esc(x.key)}" data-on="1" data-id="${esc(m.id)}">Ignorer</button>`;

// ---- lecture des fichiers ----
let glyphLib = null;
async function readPdf(file) {
  const pdfjs = await chargerPdf(); await chargerEmarque();
  if (!glyphLib) glyphLib = await (await fetch(new URL('./glyphs.json', import.meta.url))).json();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const p1 = await doc.getPage(1), ol1 = await p1.getOperatorList(), rows = E.readPage(ol1, pdfjs.OPS, glyphLib);
  // « Positions de tirs réussis » : un terrain par joueur, sur plusieurs pages
  const tete = TIR.enTete(rows); if (tete.ok) { const B = TIR.lirePage(ol1, pdfjs.OPS, rows, p1.view[3]); for (let i = 2; i <= doc.numPages; i++) { const p = await doc.getPage(i), ol = await p.getOperatorList(); B.push(...TIR.lirePage(ol, pdfjs.OPS, E.readPage(ol, pdfjs.OPS, glyphLib), p.view[3])); } rows.tirs = { date: tete.date, blocs: B }; return rows; }
  // résumé avec des points en prolongation : la courbe de la 2e page dit combien de prolongations ont été jouées
  if (doc.numPages > 1 && rows.some(r => /^TotalProlong/.test(r.w[0].text.replace(/ /g, '')) && r.w.slice(1).some(w => /^[1-9]\d*$/.test(w.text)))) try { const ol = await (await doc.getPage(2)).getOperatorList(); rows.fin = E.finCourbe(ol, pdfjs.OPS, E.readPage(ol, pdfjs.OPS, glyphLib)); } catch (e) { console.warn('courbe du résumé illisible', e); }
  return rows;
}
function matchNom(nom) {
  const [last, first] = nom.split(','); const L = S.norm(last), Fn = S.norm(first || '');
  let best = null, sc = 0;
  for (const j of st.joueurs) {
    const jn = S.norm(j.nom), jp = S.norm(j.prenom); let s = 0;
    if (jn && jn === L) s += 3; else if (jn && L && (L.includes(jn) || jn.includes(L))) s += 2;
    if (jp && Fn && (jp === Fn || Fn.startsWith(jp) || jp.startsWith(Fn))) s += 2;
    if (s > sc) { sc = s; best = j; }
  }
  return sc >= 3 ? best.id : null;
}
function chercheCal(date, adv, renc) {
  if (renc) { const r = st.cal.find(c => c.rencontre && String(c.rencontre) === String(renc)); if (r) return r; }
  const A = S.norm(adv), d0 = date ? new Date(date) : null;
  let best = null, sc = 0;
  for (const c of st.cal) {
    let s = 0;
    if (date && c.date === date) s += 3; else if (d0 && c.date && Math.abs(new Date(c.date) - d0) <= 3 * 864e5) s += 1;
    const C = S.norm(c.adversaire); if (A && C && (A.includes(C) || C.includes(A))) s += 2;
    if (s > sc) { sc = s; best = c; }
  }
  return sc >= 3 ? best : null;
}
const matchId = (comp, phase, code) => (saisonActive() === SAISON_1 ? '' : 's' + saisonActive().replace(/\D/g, '').replace(/^20(\d\d)20(\d\d)$/, '$1$2') + '-') + (comp === 'COUPE' ? 'coupe-' + code : phase + '-' + code).toLowerCase().replace(/[^a-z0-9]+/g, '-');
// nom de fichier « …vs_Boves_21.11.26… » → adversaire et date
function depuisNom(nom) {
  const r = /vs[\s_-]+(.+?)[\s_-]+(\d{1,2})[._-](\d{1,2})[._-](\d{2,4})/i.exec(nom || ''); if (!r) return null;
  const y = r[4].length === 2 ? '20' + r[4] : r[4];
  return { adv: r[1].replace(/[_-]+/g, ' ').trim(), date: `${y}-${r[3].padStart(2, '0')}-${r[2].padStart(2, '0')}` };
}
// un match déjà enregistré (souvent issu du suivi annuel) : on garde score officiel, minutes, absences
// décisions prises sur un match (temps de jeu accepté ou refusé, écart de score accepté, tâches ignorées, minutes saisies à la main) :
// gardées quand le match est réimporté ou mis à jour, tant qu'elles portent sur les mêmes données
const sigEv = ev => ev ? `${ev.c}|${ev.b}|${(ev.t || []).join(',')}` : '';
const sigEcart = m => { const e = m.stats?.equipe || {}, o = m.officiel || {}; return `${e.ptsTags}-${e.ptsAdvTags}/${o.ptsNous}-${o.ptsEux}`; };
function garderDecisions(m, ex) {
  if (!ex) return;
  if (ex.ignTypes) m.ignTypes = { ...ex.ignTypes };
  // temps de jeu : minutes saisies à la main reprises telles quelles ; « compter » / « ne pas compter » gardé si le total n'a pas changé
  if (ex.minutesChoix === 'manuel' && ex.minutes && Object.keys(ex.minutes).length) { m.minutes = { ...ex.minutes }; m.minutesTotal = ex.minutesTotal; m.minutesChoix = 'manuel'; }
  else if (ex.minutesChoix && !m.minutesChoix && (m.minutesTotal == null || m.minutesTotal === ex.minutesTotal)) m.minutesChoix = ex.minutesChoix;
  // écart de score accepté : reste accepté (revérifié à l'affichage si les points notés changent)
  if (ex.ecartOk) { m.ecartOk = true; m.ecartSig = ex.ecartSig || sigEcart(ex); }
  // tâches ignorées une par une : les lignes du CSV sont retrouvées par leur contenu (leur numéro peut changer)
  if (ex.ignores) {
    const out = {}, pris = new Set();
    for (const key of Object.keys(ex.ignores)) {
      const [k, i] = key.split(':');
      if (i == null || !/^\d+$/.test(i) || !m.events || !ex.events) { out[key] = 1; continue; }
      const s = sigEv(ex.events[+i]); if (!s) continue;
      let best = -1; m.events.forEach((ev, j) => { if (!pris.has(j) && sigEv(ev) === s && (best < 0 || Math.abs(j - i) < Math.abs(best - i))) best = j; });
      if (best >= 0) { pris.add(best); out[k + ':' + best] = 1; }
    }
    if (Object.keys(out).length) m.ignores = out;
  }
}
function reprendre(m, ex) {
  m.fusion = ex.source === 'excel' ? 'suivi' : 'match';
  m.date = ex.date || m.date; m.adversaire = ex.adversaire || m.adversaire; m.domicile = ex.domicile; m.rencontre = ex.rencontre; m.calId = ex.calId || m.calId;
  const eq = ex.stats?.equipe || {};
  m.officiel = { ...(ex.officiel || {}) };
  if (m.officiel.ptsNous == null && eq.pts != null) { m.officiel.ptsNous = eq.pts; m.officiel.ptsEux = eq.ptsAdv; }
  if (ex.minutes) { m.minutes = { ...ex.minutes }; m.minutesTotal = ex.minutesTotal; m.minutesAttendu = ex.minutesAttendu; m.minutesChoix = ex.minutesChoix; }
  else {
    m.minutes = {}; for (const [id, js] of Object.entries(ex.stats?.joueurs || {})) if (js.sec != null) m.minutes[id] = js.sec;
    m.minutesTotal = Object.values(m.minutes).reduce((a, b) => a + b, 0); m.minutesAttendu = 12000; m.minutesChoix = ex.minutesOK ? 'compter' : 'ignorer';
  }
  if (ex.presents?.length) m.presents = [...new Set([...ex.presents, ...m.presents])];
  m.absences = { ...(ex.absences || {}) }; for (const id of m.presents) delete m.absences[id];
}
// lecture d'un classeur Excel : feuille « Export » (événements corrigés) → texte CSV
let jszip = null;
function zipLib() {
  if (jszip) return jszip;
  return jszip = new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = new URL('./jszip.min.js', import.meta.url).href; sc.onload = () => ok(window.JSZip); sc.onerror = () => { jszip = null; ko(new Error('JSZip introuvable')); }; document.head.append(sc); });
}
async function xlsxVersCsv(file) {
  const Z = await zipLib(); const z = await Z.loadAsync(await file.arrayBuffer());
  const xml = async p => { const f = z.file(p); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null; };
  const wb = await xml('xl/workbook.xml'), rels = await xml('xl/_rels/workbook.xml.rels'), ss = await xml('xl/sharedStrings.xml');
  const shared = ss ? [...ss.getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const cible = {}; for (const r of rels.getElementsByTagName('Relationship')) cible[r.getAttribute('Id')] = r.getAttribute('Target');
  const feuilles = [...wb.getElementsByTagName('sheet')].map(sh => ({ nom: sh.getAttribute('name'), chemin: 'xl/' + cible[sh.getAttribute('r:id')].replace(/^\/?xl\//, '').replace(/^\//, '') }));
  const col = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const lire = async ch => {
    const d = await xml(ch); if (!d) return [];
    return [...d.getElementsByTagName('row')].map(row => { const out = []; for (const c of row.getElementsByTagName('c')) {
      const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      out[col(c.getAttribute('r'))] = t === 's' ? shared[+v] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent).join('') : v;
    } return out; });
  };
  const estEntete = r => S.norm(String(r?.[0] ?? '')) === S.norm('catégorie');
  const ordre = [...feuilles.filter(f => S.norm(f.nom) === 'export'), ...feuilles.filter(f => S.norm(f.nom) !== 'export')];
  for (const f of ordre) {
    const rows = await lire(f.chemin); const i = rows.findIndex(estEntete); if (i < 0) continue;
    const head = rows[i], n = head.length, q = x => '"' + String(x ?? '').replace(/"/g, '""') + '"';
    return rows.slice(i).filter(r => r && r[0]).map(r => Array.from({ length: n }, (_, k) => q(r[k] ?? (k > 1 ? '0' : ''))).join(',')).join('\n');
  }
  throw new Error('aucune feuille avec les événements (colonne « catégorie ») dans ce classeur');
}
// construit le brouillon d'un match à partir d'un CSV / Excel et, si fournis, du résumé (R) et de la feuille (Fe) déjà lus
async function construireMatch(csvFile, R, Fe, def = {}) {
  const { cols, events } = S.parseCSV(/\.xls[xm]$/i.test(csvFile.name) ? await xlsxVersCsv(csvFile) : await csvFile.text());
  const roles = dico(); for (const c of cols) roles[c] = S.roleOf(c, st.cfg, st.joueurs);
  const m = { competition: def.comp || 'REG', phase: def.comp === 'COUPE' ? 'COUPE' : (def.phase || 'P2'), code: def.code || 'A1', adversaire: '', date: '', source: 'csv', cols, roles, events, officiel: {}, minutes: null, presents: [], absences: {} };
  m.nums = numsEffectif();
  m.autoFix = S.autoCorrige(m.events, roles);
  let side = 'A';
  if (R) {
    const kw = S.norm(st.cfg.motCle || 'BEAUVAIS');
    side = S.norm(R.equipeB).includes(kw) && !S.norm(R.equipeA).includes(kw) ? 'B' : 'A';
    const nous = side === 'A' ? R.locaux : R.visiteurs, eux = side === 'A' ? R.visiteurs : R.locaux;
    m.adversaire = (side === 'A' ? R.equipeB : R.equipeA).replace(/\?/g, '').replace(/\s+/g, ' ').trim();
    m.date = isoDate(R.date); m.rencontre = R.rencontre; m.domicile = side === 'A';
    const js = nous.joueurs.map(p => ({ ...p, id: matchNom(p.nom) }));
    m.minutesAttendu = 12000 + 1500 * E.nbProlongations(R, Fe);
    m.minutesTotal = js.reduce((s, p) => s + (p.sec || 0), 0);
    m.minutes = {}; js.forEach(p => { if (p.id) m.minutes[p.id] = p.sec; });
    m.officiel = { ptsNous: nous.total?.pts ?? null, ptsEux: eux.total?.pts ?? null, fautesAdv: eux.total?.fautes ?? null, joueurs: js.map(({ num, nom, id, pts, sec, fautes }) => ({ num, nom, id, pts, sec, fautes })) };
    m.presents = js.filter(p => p.id).map(p => p.id);
  } else {
    const ids = new Set(); for (const e of events) for (const t of e.t) if (roles[t]?.startsWith('j:')) ids.add(roles[t].slice(2));
    m.presents = [...ids];
  }
  if (!R) { const n = depuisNom(csvFile.name); if (n) { m.date = n.date; m.adversaire = n.adv; } if (Fe?.date && !m.date) m.date = isoDate(Fe.date); if (Fe?.rencontre) m.rencontre = Fe.rencontre; }
  if (Fe) {
    // côté de BBCO sur la feuille : celui du résumé s'il existe, sinon d'après le calendrier (domicile = équipe A)
    if (!R) { const c0 = chercheCal(m.date, m.adversaire, m.rencontre); if (c0 && c0.domicile === false) side = 'B'; }
    m.officiel.qt = Fe.qt.map(q => q && q.a != null ? (side === 'B' ? { n: q.b, e: q.a } : { n: q.a, e: q.b }) : null);
  }
  const c = chercheCal(m.date, m.adversaire, m.rencontre) || (def.cible ? st.cal.find(x => x.id === def.cible) : null);
  if (c) { if (!m.date) m.date = c.date; m.calId = c.id; m.competition = c.competition || 'REG'; m.phase = m.competition === 'COUPE' ? 'COUPE' : c.phase; m.code = c.code; if (!m.adversaire) m.adversaire = c.adversaire; else m.adversaire = c.adversaire || m.adversaire; if (m.domicile == null && c.domicile != null) m.domicile = c.domicile; }
  m.id = matchId(m.competition, m.phase, m.code);
  const ex = st.matchs.find(x => x.id === m.id);
  if (ex && !R) { const qt = m.officiel.qt; reprendre(m, ex); if (qt) m.officiel.qt = qt; }
  else {
    for (const j of st.joueurs) if (j.actif !== false && !m.presents.includes(j.id)) m.absences[j.id] = { raison: ex?.absences?.[j.id]?.raison || '' };
  }
  garderDecisions(m, ex);
  return m;
}
// ---------------- match sans CSV : stats tirées du résumé (et de la feuille) ----------------
// Le résumé donne, par joueur : points, tirs réussis (3 pts, 2 pts int. / ext.), lancers francs réussis, fautes commises, temps de jeu.
// Les fautes provoquées par joueur ne sont pas connues ; pour l'équipe, ce sont les fautes de l'adversaire.
// Les tentatives, rebonds, ballons perdus / gagnés ne sont pas connus : ils restent vides (null) et ne comptent pas
// dans les moyennes de la saison. Si le CSV arrive plus tard, il remplace ces données (règles habituelles).
const ligneF = p => ({ m2: (p.p2i || 0) + (p.p2e || 0), a2: null, m3: p.p3 || 0, a3: null, lfm: p.lf || 0, lfa: null, bg: null, pb: null, rd: null, ro: null, fp: null });
function statsFeuille(m) {
  const o = m.officiel || {}, joueurs = {};
  for (const p of o.joueurs || []) if (p.id) joueurs[p.id] = { ...ligneF(p), pts: p.pts ?? null, ev: null, sec: m.minutesOK && m.minutes ? (m.minutes[p.id] ?? null) : null };
  for (const id of m.presents || []) if (!joueurs[id]) joueurs[id] = { ...ligneF({}), pts: 0, ev: null, sec: null };
  const t = o.nous || {}, eq = { ...ligneF(t), fp: o.fautesAdv ?? null }; // fautes provoquées = fautes de l'adversaire
  const equipe = { ...eq, pts: o.ptsNous ?? t.pts ?? null, ptsAdv: o.ptsEux ?? null, ptsTags: o.ptsNous ?? null, ptsAdvTags: o.ptsEux ?? null, ptsJR: null, pts2c: null, poss: null, possDef: null, rdPct: null, roPct: null, ev: null, fpTags: null };
  // balles perdues saisies à la main par joueur et par type (match sans CSV) : la saisie couvre tout le match, un joueur sans ligne = 0
  if (m.pertesMan) {
    const to = { pb: {}, bg: {}, j: {} }; let tot = 0;
    for (const id of Object.keys(joueurs)) joueurs[id].pb = 0;
    for (const [id, T] of Object.entries(m.pertesMan)) {
      if (!joueurs[id]) joueurs[id] = { ...ligneF({}), pts: 0, ev: null, sec: null };
      const n = Object.values(T).reduce((a, v) => a + (+v || 0), 0); joueurs[id].pb = n; tot += n; to.j[id] = { pb: {}, bg: {} };
      for (const [k, v] of Object.entries(T)) if (+v) { to.pb[k] = (to.pb[k] || 0) + +v; to.j[id].pb[k] = +v; }
    }
    equipe.pb = tot; return { joueurs, equipe, to };
  }
  return { joueurs, equipe };
}
function construireFeuille(R, Fe, def = {}) {
  const kw = S.norm(st.cfg.motCle || 'BEAUVAIS');
  const side = S.norm(R.equipeB).includes(kw) && !S.norm(R.equipeA).includes(kw) ? 'B' : 'A';
  const nous = side === 'A' ? R.locaux : R.visiteurs, eux = side === 'A' ? R.visiteurs : R.locaux;
  const m = { competition: def.comp || 'REG', phase: def.comp === 'COUPE' ? 'COUPE' : (def.phase || 'P2'), code: def.code || 'A1', source: 'feuille', presents: [], absences: {} };
  m.adversaire = (side === 'A' ? R.equipeB : R.equipeA).replace(/\?/g, '').replace(/\s+/g, ' ').trim();
  m.date = isoDate(R.date); m.rencontre = R.rencontre; m.domicile = side === 'A';
  const js = nous.joueurs.map(p => ({ ...p, id: matchNom(p.nom) }));
  m.minutesAttendu = 12000 + 1500 * E.nbProlongations(R, Fe);
  m.minutes = {}; js.forEach(p => { if (p.id && p.sec != null) m.minutes[p.id] = p.sec; });
  m.minutesTotal = Object.values(m.minutes).reduce((a, b) => a + b, 0);
  const T = nous.total || {};
  m.officiel = { ptsNous: T.pts ?? null, ptsEux: eux.total?.pts ?? null, fautesAdv: eux.total?.fautes ?? null, nous: { pts: T.pts, p3: T.p3, p2i: T.p2i, p2e: T.p2e, lf: T.lf, fautes: T.fautes },
    joueurs: js.map(({ num, nom, id, pts, sec, fautes, p3, p2i, p2e, lf }) => ({ num, nom, id, pts, sec, fautes, p3, p2i, p2e, lf })) };
  if (Fe) m.officiel.qt = Fe.qt.map(q => q && q.a != null ? (side === 'B' ? { n: q.b, e: q.a } : { n: q.a, e: q.b }) : null);
  m.presents = js.filter(p => p.id).map(p => p.id);
  const c = chercheCal(m.date, m.adversaire, m.rencontre) || (def.cible ? st.cal.find(x => x.id === def.cible) : null);
  if (c) { m.calId = c.id; m.competition = c.competition || 'REG'; m.phase = m.competition === 'COUPE' ? 'COUPE' : c.phase; m.code = c.code; m.adversaire = c.adversaire || m.adversaire; if (!m.date) m.date = c.date; }
  m.id = matchId(m.competition, m.phase, m.code);
  const ex = st.matchs.find(x => x.id === m.id);
  for (const j of st.joueurs) if (j.actif !== false && !m.presents.includes(j.id)) m.absences[j.id] = { raison: ex?.absences?.[j.id]?.raison || '' };
  garderDecisions(m, ex);
  m.minutesOK = minutesOK(m); m.stats = statsFeuille(m);
  return m;
}
async function lirePdfs(files) {
  let R = null, Fe = null, Po = null;
  for (const p of files || []) {
    const rows = await readPdf(p); if (rows.tirs) { Po = rows.tirs; continue; } const words = rows.flatMap(r => r.w.map(w => w.text.replace(/ /g, '')));
    if (words.includes('LOCAUX')) R = E.parseResume(rows); else if (words.some(w => /^RÉSULTATS/.test(w))) Fe = E.parseFeuille(rows);
  }
  return { R, Fe, Po };
}
// ---------------- import groupé : plusieurs matchs d'un coup ----------------
// chaque fichier est relié à un match du calendrier : CSV / Excel par son nom (« vs_Adversaire_jj.mm.aa »),
// résumé et feuille par leur numéro de rencontre et leur date
// raccourci « Importer le CSV » d'un match sans CSV : le fichier part dans Importer, rattaché à ce match même si son nom ne le désigne pas
async function importerCsvPour(m, f) {
  const cal = st.cal.find(c => c.id === m.calId) || chercheCal(m.date, m.adversaire);
  st.lot = null; st.draft = null; st.files = cal ? { cible: cal.id } : null;
  location.hash = 'import'; scrollTo(0, 0);
  if (!cal) { toast('Match introuvable dans le calendrier : ajoutez aussi son résumé'); }
  await analyserLot([f]);
}
async function analyserLot(nouveaux) {
  // les sélections s'accumulent : chaque nouvel envoi s'ajoute aux fichiers déjà choisis (même dossier ou non)
  const L = st.lot || (st.lot = { fichiers: [], items: [], seuls: [], cache: new Map() });
  const kf = f => f.name + '|' + f.size;
  let ajout = 0, doublons = 0;
  for (const f of nouveaux) { if (L.fichiers.some(x => kf(x) === kf(f))) doublons++; else { L.fichiers.push(f); ajout++; } }
  st.draft = null;
  const files = L.fichiers, anciens = L.items, seuls = []; L.seuls = seuls;
  const groupes = new Map(), seul = (f, raison) => seuls.push({ nom: f.name, raison });
  const cle = (cal, alt) => cal ? cal.id : alt;
  const groupe = k => { if (!groupes.has(k)) groupes.set(k, { k, csv: null, R: null, Fe: null, pdfs: [] }); return groupes.get(k); };
  let n = 0;
  for (const f of files) {
    n++;
    try {
      if (/\.pdf$/i.test(f.name)) {
        let lu = L.cache.get(kf(f));
        if (!lu) {
          st.busy = `Lecture ${n} / ${files.length} : ${f.name}`; render();
          const rows = await readPdf(f); const words = rows.flatMap(r => r.w.map(w => w.text.replace(/ /g, '')));
          lu = words.includes('LOCAUX') ? { R: E.parseResume(rows) } : words.some(w => /^RÉSULTATS/.test(w)) ? { Fe: E.parseFeuille(rows) } : {};
          L.cache.set(kf(f), lu);
        }
        if (lu.R) {
          const R = lu.R, kw = S.norm(st.cfg.motCle || 'BEAUVAIS');
          const adv = S.norm(R.equipeB).includes(kw) && !S.norm(R.equipeA).includes(kw) ? R.equipeA : R.equipeB;
          const cal = chercheCal(isoDate(R.date), adv.replace(/\?/g, ''), R.rencontre);
          const g = groupe(cle(cal, 'r' + (R.rencontre || R.date))); if (g.R) { seul(f, 'deuxième résumé pour le même match'); continue; } g.R = R; g.pdfs.push(f); g.cal = g.cal || cal;
        } else if (lu.Fe) {
          const Fe = lu.Fe, cal = chercheCal(Fe.date ? isoDate(Fe.date) : '', '', Fe.rencontre);
          const g = groupe(cle(cal, 'r' + (Fe.rencontre || Fe.date))); if (g.Fe) { seul(f, 'deuxième feuille pour le même match'); continue; } g.Fe = Fe; g.pdfs.push(f); g.cal = g.cal || cal;
        } else seul(f, 'PDF non reconnu (ni résumé, ni feuille de match)');
      } else if (/\.(csv|xlsx|xlsm)$/i.test(f.name)) {
        const nm = depuisNom(f.name), cible = st.files?.cible && st.cal.find(x => x.id === st.files.cible);
        let cal = nm ? chercheCal(nm.date, nm.adv) : null;
        if (!cal && cible && !groupes.get(cible.id)?.csv) cal = cible;
        if (!cal) { seul(f, nm ? `aucun match du calendrier le ${frDate(nm.date)} contre « ${nm.adv} »` : 'nom de fichier sans « vs_Adversaire_jj.mm.aa »'); continue; }
        const g = groupe(cal.id); if (g.csv) { seul(f, 'deuxième CSV / Excel pour le même match'); continue; } g.csv = f; g.cal = cal;
      } else seul(f, 'type de fichier non pris en charge');
    } catch (e) { console.error(e); seul(f, 'lecture impossible : ' + (e.message || e)); }
  }
  // un résumé / une feuille rangés sous leur numéro de rencontre avant que le calendrier ne les reconnaisse : on les rapproche
  for (const g of [...groupes.values()]) if (!g.cal && !g.csv) {
    const rc = g.R?.rencontre || g.Fe?.rencontre, cible = [...groupes.values()].find(x => x !== g && x.cal && (x.R?.rencontre === rc || x.Fe?.rencontre === rc || String(x.cal.rencontre || '') === String(rc)));
    if (cible) { cible.R = cible.R || g.R; cible.Fe = cible.Fe || g.Fe; cible.pdfs.push(...g.pdfs); groupes.delete(g.k); }
  }
  // un match dont les fichiers n'ont pas changé garde son analyse (corrections, case cochée, « Enregistré »)
  const sig = (csv, pdfs) => [csv, ...pdfs].filter(Boolean).map(kf).sort().join('/');
  const items = [];
  for (const g of groupes.values()) {
    if (!g.csv) {
      // pas de CSV : si le résumé est là, on fait les stats avec le résumé et la feuille ; le CSV, s'il arrive plus tard, les remplacera
      if (!g.R) { for (const p of g.pdfs) seul(p, `en attente du résumé ou du CSV / Excel de ${g.cal ? libCal(g.cal) : 'ce match'}`); continue; }
      const sF = sig(null, g.pdfs), avF = anciens.find(it => it.sig === sF); if (avF) { items.push(avF); continue; }
      try {
        const m = construireFeuille(g.R, g.Fe, g.cal ? { comp: g.cal.competition || 'REG', phase: g.cal.phase, code: g.cal.code, cible: g.cal.id } : {});
        const ex = st.matchs.find(x => x.id === m.id);
        if (ex && ex.source !== 'feuille') { for (const p of g.pdfs) seul(p, `${libMatch(ex)} a déjà ses stats complètes (${ex.source === 'excel' ? 'suivi annuel' : 'CSV'}) : feuille et résumé seuls ne les remplacent pas`); continue; }
        items.push({ m, sig: sF, csv: null, pdfs: g.pdfs, R: true, Fe: !!g.Fe, ok: true, feuille: true, etat: (ex ? 'remplace le match déjà importé' : 'nouveau') + ' · sans CSV : stats de la feuille' });
      } catch (e) { console.error(e); seul(g.pdfs[0], 'analyse impossible : ' + (e.message || e)); }
      continue;
    }
    const s = sig(g.csv, g.pdfs), avant = anciens.find(it => it.sig === s);
    if (avant) { items.push(avant); continue; }
    const deja = anciens.find(it => it.m.calId && it.m.calId === g.cal?.id);
    st.busy = `Analyse : ${g.cal ? libCal(g.cal) : g.csv.name}`; render();
    try {
      const m = await construireMatch(g.csv, g.R, g.Fe, g.cal ? { comp: g.cal.competition || 'REG', phase: g.cal.phase, code: g.cal.code, cible: g.cal.id } : {}); m.minutesOK = minutesOK(m); m.stats = S.statsMatch(m);
      const ex = st.matchs.find(x => x.id === m.id), etat = ex ? (ex.source === 'excel' ? 'complète le match du suivi annuel' : ex.source === 'feuille' ? 'remplace les stats de la feuille par celles du CSV' : 'remplace le match déjà importé') : 'nouveau';
      items.push({ m, sig: s, csv: g.csv, pdfs: g.pdfs, R: !!g.R, Fe: !!g.Fe, ok: true, etat: deja ? etat + ' · complété par les nouveaux fichiers' : etat });
    } catch (e) { console.error(e); seul(g.csv, 'analyse impossible : ' + (e.message || e)); }
  }
  L.items = items.sort((a, b) => S.tri(a.m, b.m));
  st.busy = null; render();
  if (nouveaux.length) toast(`${ajout} fichier(s) ajouté(s)${doublons ? ` · ${doublons} déjà présent(s)` : ''} · ${files.length} au total`);
}
const libCal = c => `${c.competition === 'COUPE' ? phA('COUPE') + ' ' + c.code : c.code + ' ' + phA(c.phase)} · ${c.adversaire || ''}`;
function vLot() {
  const L = st.lot; if (!L) return '';
  const lignes = L.items.map((it, i) => {
    const m = it.m, e = m.stats.equipe, o = m.officiel || {};
    const nT = aTraiter(m).length, score = o.ptsNous != null ? `${e.ptsTags}-${e.ptsAdvTags} <span class="mut">(feuille ${o.ptsNous}-${o.ptsEux})</span>` : `${e.ptsTags}-${e.ptsAdvTags}`;
    const okScore = o.ptsNous == null || (e.ptsTags === o.ptsNous && e.ptsAdvTags === o.ptsEux);
    return `<tr class="${it.saved ? 'tot' : ''}"><td><input type="checkbox" data-lot="${i}" ${it.ok && !it.saved ? 'checked' : ''} ${it.saved ? 'disabled' : ''}></td><td class="nom">${esc(libMatch(m))}<small>${frDate(m.date)} · ${esc(it.etat)}</small></td>
    <td>${[['CSV', !it.feuille], ['Résumé', it.R], ['Feuille', it.Fe]].map(([l, v]) => `<span class="pill ${v ? '' : 'mut'}" style="${v ? '' : 'opacity:.45'}">${v ? '✓' : '–'} ${l}</span>`).join(' ')}</td>
    <td style="color:${okScore ? 'inherit' : 'var(--rouge)'}">${score}</td><td>${nT ? `<b style="color:var(--rouge)">${nT}</b>` : '0'}</td>
    <td>${it.saved ? '<b>Enregistré</b>' : `<button class="mini ghost" data-act="lotVoir" data-i="${i}">Voir / corriger</button>`}</td></tr>`;
  }).join('');
  const nSel = L.items.filter(it => it.ok && !it.saved).length;
  return blocTagsInconnus(tagsInconnus(L.items.filter(it => !it.saved).map(it => it.m)), 'Tags inconnus dans ces CSV.') + `<div class="card"><div class="row" style="align-items:center"><h3 style="margin:0" class="grow">Fichiers réunis</h3><span class="mut">${L.fichiers.length} fichier(s) réunis</span><button class="mini ghost" data-act="lotVider">Vider la liste</button></div>
  <p class="mut" style="margin:6px 0 12px">Vous pouvez ajouter d’autres fichiers (d’un autre dossier) avec « Ajouter des fichiers » : ils s’ajoutent à cette liste et chaque fichier rejoint son match.</p>
  ${L.items.length ? `<div class="deco scroll"><table style="font:500 15px 'Sans'"><thead><tr><th></th><th class="g">Match</th><th>Fichiers trouvés</th><th>Score (tags)</th><th>À traiter</th><th></th></tr></thead><tbody>${lignes}</tbody></table></div>
  <div class="row" style="margin-top:12px"><button data-act="lotSave" ${nSel ? '' : 'disabled'}>Enregistrer les ${nSel} match(s) coché(s)</button><span class="mut grow">Les points « À traiter » (écart de score, tirs en double, pertes sans type, minutes…) restent à régler ensuite dans chaque match, onglet « À traiter ».</span></div>` : '<p class="mut">Aucun match complet trouvé.</p>'}
  ${L.seuls.length ? `<h4 style="margin:16px 0 6px">Fichiers non utilisés</h4><ul class="mut" style="margin:0">${L.seuls.map(s => `<li><b>${esc(s.nom)}</b> : ${esc(s.raison)}</li>`).join('')}</ul>` : ''}</div>`;
}
// ---------------- tags du CSV que rien ne reconnaît (orthographe changée dans Donkidunk, nouveau play…) ----------------
// ce à quoi le tag ressemble le plus : un nom de joueur (alias ou prénom) ou un tag connu
function suggestionTag(tag) {
  const n = S.norm(tag); if (!n) return null; let best = null;
  const essai = (cand, role, lib) => { const c = S.norm(cand); if (!c) return; const d = lev(n, c), lim = Math.max(1, Math.floor(Math.min(n.length, c.length) / 4)), inc = n.length >= 3 && c.length >= 3 && (c.startsWith(n) || n.startsWith(c));
    if ((d <= lim || inc) && (!best || d < best.d)) best = { d, role, lib, cand }; };
  const js = [...st.joueurs, ...st.all.j.filter(j => !st.joueurs.some(x => x.id === j.id))];
  for (const j of js) for (const a of [...(j.alias || []), j.prenom].filter(Boolean)) essai(a, 'j:' + j.id, nomJ(j));
  for (const [k, r] of Object.entries({ ...S.DEFAULT_ROLES, ...(st.cfg.roles || {}) })) if (r && r !== 'ign') essai(k, r, S.ROLES[r] || r);
  return best;
}
const roleTag = (m, c) => S.propre(m.roles, c) || S.roleOf(c, st.cfg, st.joueurs);
// tags sans signification dans une liste de matchs : { tag: { n: actions, ms: [ids] } }
function tagsInconnus(ms) {
  const R = dico();
  for (const m of ms) for (const c of Array.isArray(m.cols) ? m.cols : []) if (!roleTag(m, c)) { const x = R[c] || (R[c] = { n: 0, ms: [] }); x.ms.push(m.id); x.n += (Array.isArray(m.events) ? m.events : []).filter(e => Array.isArray(e?.t) && e.t.includes(c)).length; }
  return R;
}
function blocTagsInconnus(R, titre) {
  const L = Object.keys(R).sort((a, b) => R[b].n - R[a].n); if (!L.length) return '';
  const jOpts = [...st.joueurs].map(j => `<option value="j:${j.id}">${esc(nomJ(j))}</option>`).join('');
  const rOpts = Object.entries(S.ROLES).map(([r, l]) => `<option value="${r}">${esc(l)}</option>`).join('');
  return `<div class="issue bad tag-inc"><b>${titre}</b> Donkidunk a envoyé des tags que l’appli ne connaît pas : sans signification, leurs actions comptent « sans joueur » ou ne comptent pas. Dites ce que c’est une fois, c’est retenu pour tous les matchs (déjà enregistrés et à venir).
  ${L.map(c => { const x = R[c], sg = suggestionTag(c); return `<div class="row tag-l"><div class="grow"><b>« ${esc(c)} »</b> <span class="mut">${x.n} action(s)${x.ms.length > 1 ? ` · ${x.ms.length} matchs` : ''}</span>
    <div class="mut">${sg ? (sg.role.startsWith('j:') ? `Ressemble au joueur ${esc(sg.lib)}${(jById(sg.role.slice(2))?.alias || []).length ? `, connu jusqu’ici sous « ${esc(jById(sg.role.slice(2)).alias.join(' », « '))} »` : ''} : orthographe changée dans Donkidunk ?` : `Ressemble au tag « ${esc(sg.cand)} » (${esc(sg.lib)}) : orthographe changée dans Donkidunk ?`) : 'Aucun joueur ni tag de ce nom : nouveau joueur, nouveau play, nouvelle défense… ?'}</div></div>
    ${sg ? `<button class="mini" data-act="tagOk" data-k="${esc(c)}" data-r="${esc(sg.role)}">Oui : ${esc(sg.lib)}</button>` : ''}
    <select data-tagfix="${esc(c)}"><option value="">${sg ? 'Autre…' : 'Choisir…'}</option><optgroup label="Joueur de l’effectif">${jOpts}</optgroup><option value="new">Nouveau joueur</option><optgroup label="Tag">${rOpts}</optgroup></select></div>`; }).join('')}</div>`;
}
// donne une signification au tag partout : réglages (ou alias du joueur), brouillons d'import, matchs enregistrés
// nouveau joueur créé depuis un tag du CSV (le tag devient son prénom et son alias)
function joueurDuTag(col) { const j = { id: (S.norm(col).toLowerCase() || 'j') + Date.now().toString(36).slice(-3), prenom: col, nom: '', num: null, alias: [col], actif: true }; st.joueurs.push(j); saveJoueur(j); return j; }
function attribuerTag(col, v) {
  let role = v;
  if (v === 'new') { const j = joueurDuTag(col); role = 'j:' + j.id; }
  else if (v.startsWith('j:')) { const base = st.all.j.find(x => x.id === v.slice(2)); if (base && !(base.alias || []).some(a => S.norm(a) === S.norm(col))) { const j = { ...jById(base.id) }; j.alias = [...(j.alias || []), col]; saveJoueur(j); } }
  else { st.cfg.roles = { ...(st.cfg.roles || {}), [col]: v }; saveCfg(); }
  const maj = m => { m.roles = { ...(m.roles || {}), [col]: role }; if (m.source !== 'excel' && m.events) try { if (m.source !== 'feuille') m.minutesOK = minutesOK(m); m.stats = S.statsMatch(m); } catch (e) { } };
  if (st.draft?.cols?.includes(col)) maj(st.draft);
  for (const it of st.lot?.items || []) if (it.m.cols?.includes(col)) maj(it.m);
  let n = 0; for (const m0 of st.all.m) if (m0.cols?.includes(col) && m0.roles?.[col] !== role) { const m = clone(m0); maj(m); ecrire('matchs/' + m.id, m); n++; }
  render(); toast(`« ${col} » = ${role.startsWith('j:') ? nomJ(jById(role.slice(2))) : S.ROLES[role] || role}${n ? ` · ${n} match(s) enregistré(s) mis à jour` : ''}`);
}
// ---------------- vue : match ----------------
function vMatch(id, corps) {
  if (TELV() && !corps) return vMatchTel(id);
  const m = st.matchs.find(x => x.id === id); if (!m) return `<p>Match introuvable. <a href="#matchs">Retour</a></p>`;
  const tab = st.tab[id] || 'synthese';
  const e = m.stats.equipe, o = m.officiel || {};
  const tr = canEdit() ? aTraiter(m) : [];
  const tabs = [['synthese', 'Synthèse'], ['joueurs', 'Joueurs'], ['analyse', 'Analyse'], ...(m.source === 'excel' ? [] : m.source === 'feuille' ? [['pertes', 'Pertes de balle']] : [['formes', 'Formes de jeu'], ['pertes', 'Pertes de balle']]), ...(restreintJ() ? [] : [['visuel', 'Visuel à partager'], ...(m.source === 'excel' || m.source === 'feuille' ? [] : [['events', 'Événements']])]), ...(canEdit() ? [['traiter', `À traiter${tr.length ? ' (' + tr.length + ')' : ''}`], ['infos', 'Infos']] : [])];
  let h = `<p><a class="retour" href="#matchs">← Matchs</a></p><div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">${esc(compOf(m) === 'COUPE' ? phN('COUPE') : phN(m.phase))} · ${esc(libCode(m))} · ${esc(frDate(m.date))}</span><h2>BBCO – ${esc(m.adversaire || 'adversaire ?')}</h2>${m.partiel ? `<span class="pill or">${esc(libPartiel(m.partiel))}</span>` : ''}
   ${o.qt ? `<div class="row" style="gap:6px;margin-top:6px">${o.qt.map((q, i) => q ? `<span class="qt qt2"><span class="qh qa ${q.n >= qtObj('off') ? 'qok' : 'qko'}" title="Objectif marqués ≥ ${qtObj('off')}"><i>QT${i + 1}</i><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${q.n}</b></span><span class="qh qd ${q.e <= qtObj('def') ? 'qok' : 'qko'}" title="Objectif encaissés ≤ ${qtObj('def')}">-<b>${q.e}</b></span></span>` : '').join('')}</div>` : ''}</div>
   <div class="score"><span style="color:${e.pts > e.ptsAdv ? '#7fe0a4' : e.pts < e.ptsAdv ? '#ff8a8f' : '#fff'}">${e.pts}</span> - ${e.ptsAdv}</div></div>
   <div class="tabs">${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="tab" data-k="${k}" data-id="${esc(id)}">${l}</button>`).join('')}</div>`;
  if (corps) h = ''; // téléphone : l'en-tête et les onglets sont dessinés par vMatchTel
  if (tab === 'synthese') h += synthEquipe(m);
  if (tab === 'joueurs') h += (m.corrTirs ? `<p class="mut" style="margin:0 0 8px">Points et tirs corrigés d’après l’Excel du match : ${Object.keys(m.corrTirs).map(i => esc(jById(i)?.prenom || i)).join(', ')}.</p>` : '') + tableJoueursMatch(m);
  if (tab === 'analyse') h += analyseU18([m], m);
  if (tab === 'formes') h += formesHtml(m);
  if (tab === 'pertes') h += pertesHtml(m);
  if (tab === 'visuel') h += paquet('#vis canvas', `Match ${libMatch(m)}`, 'Tout le match en une fois') + '<div id="vis">' + [['cv-match', 'Match', MW, MH, `Match ${libMatch(m)}`], ...(m.source === 'excel' || m.source === 'feuille' ? [] : [['cv-sys', 'Formes de jeu et systèmes (attaque et défense)', MW, MH, `Formes de jeu ${libMatch(m)}`]])].map(([idc, t, w, hh, nom]) => `<div class="card" style="margin-bottom:16px"><h3>${t}</h3><canvas id="${idc}" data-nom="${esc(nom)}" width="${w}" height="${hh}" style="width:100%;border-radius:8px;margin-top:8px"></canvas><div class="row" style="margin-top:12px"><button data-act="dl" data-cv="${idc}" data-nom="${esc(nom)}">Télécharger l’image</button><button class="ghost" data-act="share" data-cv="${idc}" data-nom="${esc(nom)}">Partager</button></div></div>`).join('') + '</div>';
  if (tab === 'events') h += `<div id="evzone"></div>`;
  if (tab === 'traiter') h += traiterHtml(m);
  if (tab === 'infos') h += infosHtml(m);
  return h;
}
const n2 = x => (x == null || isNaN(x)) ? '–' : x.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const barre = (f, coul) => f == null || isNaN(f) ? '' : `<div class="barre"><i style="width:${Math.max(0, Math.min(100, f * 100)).toFixed(1)}%${coul ? ';background:' + coul : ''}"></i></div>`;
const li = (lab, val, sous, bar) => `<div class="li"><div class="grow"><span class="lb">${lab}</span>${sous ? `<small>${sous}</small>` : ''}${bar || ''}</div><b class="vl">${val}</b></div>`;
const grp = (titre, corps, extra, cls) => `<section class="grp ${cls || ''}"><h4><span>${titre}</span>${extra ? `<span>${extra}</span>` : ''}</h4>${corps}</section>`;
// d : valeurs (match = totaux, saison = moyennes) ; f : format des nombres ; nt : remarques (écarts, évolutions)
function synthBlocs(d, f, nt = {}, ob = {}) {
  const O = k => ob[k] || '';
  // part des points : rapportée aux points des mêmes matchs (et, en vidéo partielle, de la même partie filmée) que le chiffre du haut
  const ecart = d.pts - d.ptsAdv, part = (x, ref) => ref && x != null ? x / ref : null;
  const dont = (lab, x, k, ok, ref = d.ptsAdv) => `<div class="dont"><div class="row"><span class="grow">dont ${lab}</span><b>${f(x)}</b><span class="mut">${x != null && ref ? Math.round(100 * x / ref) + ' %' : ''}</span></div>${barre(part(x, ref), '#141414')}${nt[k] ? `<small>${nt[k]}</small>` : ''}${O(ok)}</div>`;
  const refM = d.refJRo ?? d.pts;
  const dontM = d.ptsJRo == null ? '' : `<div class="dont"><div class="row"><span class="grow">marqués en jeu rapide</span><b>${f(d.ptsJRo)}</b><span class="mut">${refM ? Math.round(100 * d.ptsJRo / refM) + ' %' : ''}</span></div>${barre(refM ? d.ptsJRo / refM : null)}${O('jro')}</div>`;
  const score = grp('Points', `<div class="duo">
    <div><span class="lab">Marqués</span><b class="gros">${f(d.pts)}</b>${nt.pts ? `<small>${nt.pts}</small>` : ''}${O('off')}</div>
    <div><span class="lab">Encaissés</span><b class="gros tnoir">${f(d.ptsAdv)}</b>${nt.ptsAdv ? `<small>${nt.ptsAdv}</small>` : ''}${O('def')}</div>
    <div class="ec ${ecart > 0 ? 'ok' : ecart < 0 ? 'bad' : ''}">${ecart > 0 ? '+' : ''}${f(ecart)}<small>écart</small></div></div>
    <div class="donts">${dontM}${dont('encaissés sur jeu rapide', d.ptsJR, 'ptsJR', 'jrd', d.refJR ?? d.ptsAdv)}${dont('encaissés en 2e chance', d.pts2c, 'pts2c', null, d.ref2c ?? d.ptsAdv)}</div>`, ob.total || '');
  const tir = ([lab, m, a, p, oa, op]) => `<div class="li"><div class="grow"><div class="row" style="align-items:baseline"><span class="lb grow">${lab}</span><span class="frac">${f(m)}<em>/${f(a)}</em></span></div>${barre(p)}${oa || op ? `<div class="oms">${O(oa)}${O(op)}</div>` : ''}</div><b class="vl">${p == null ? '–' : Math.round(100 * p) + ' %'}</b></div>`;
  const tirs = grp('Tirs', d.tirs.map(tir).join(''), 'réussis / tentés');
  const reb = grp('Rebonds', li('Rebonds défensifs', f(d.rd), d.rdPct != null ? `${pctObjAff(d.rdPct, 'rd')} des rebonds défensifs pris` : '', barre(d.rdPct) + O('rd')) + li('Rebonds offensifs', f(d.ro), d.roPct != null ? `${pctObjAff(d.roPct, 'ro')} des tirs ratés repris` : '', barre(d.roPct) + O('ro')), `Total ${d.rd == null ? '–' : f(d.rd + d.ro)}`);
  const rend = grp('Possessions et rendements', li('Possessions', f(d.poss), nt.poss || '') +
    li('Rendement offensif', n2(d.rendOff), 'points marqués par possession' + (nt.rendOff ? ' · ' + nt.rendOff : '')) +
    li('Rendement défensif', n2(d.rendDef), 'points encaissés par possession adverse' + (nt.rendDef ? ' · ' + nt.rendDef : '')));
  const tot = (d.bg || 0) + (d.pb || 0);
  const pertes = grp('Balles perdues et ballons gagnés', `<div class="bgpb"><div class="row"><span><b>${f(d.bg)}</b> gagnés</span><span class="grow"></span><span><b class="tnoir">${f(d.pb)}</b> perdus</span></div>${d.bg == null ? '' : `<div class="barre double"><i style="width:${tot ? (100 * d.bg / tot).toFixed(1) : 50}%"></i></div>`}${ob.bg || ob.pb ? `<div class="row oms" style="justify-content:space-between">${O('bg')}${O('pb')}</div>` : ''}</div>` +
    li('Rendement BG / TO', n2(d.bgPb), 'ballons gagnés pour 1 balle perdue' + (nt.bgPb ? ' · ' + nt.bgPb : '')) +
    li('Balles perdues par possession', n2(d.pbPoss), (nt.pb || '') + (nt.bg ? (nt.pb ? ' · ' : '') + nt.bg : '')));
  const plus = grp('Actions supplémentaires', li('Fautes provoquées', f(d.fp), nt.fp || '', O('fp')) + li(d.er == null ? 'Éval' : 'Eff', f(d.er ?? d.ev), 'évaluation collective' + (nt.ev ? ' · ' + nt.ev : '')) + (d.pd == null && d.ct == null ? '' : li('Passes décisives', f(d.pd), '') + li('Contres', f(d.ct), '')));
  return `<div class="synth">${score}${tirs}${reb}${rend}${pertes}${plus}</div>`;
}
// ===== Objectifs du match (seuils modifiables dans Réglages) =====
// sens « min » : il faut au moins la cible ; « max » : au plus la cible. pct : valeur en pourcentage.
const OBJ_DEF = [
  ['Agressivité', 'fp', 'Fautes provoquées', 'min', 18], ['Agressivité', 'lfa', 'LF tentés', 'min', 20], ['Agressivité', 'lfp', 'LF réussis', 'min', 60, 1],
  ['Contrôle du rebond', 'rd', 'Rebonds déf.', 'min', 75, 1], ['Contrôle du rebond', 'ro', 'Rebonds off.', 'min', 40, 1],
  ['Contrôle du ballon', 'bg', 'Ballons gagnés', 'min', 25], ['Contrôle du ballon', 'pb', 'Balles perdues', 'max', 25],
  ['Adresse', 'jrd', 'Jeu rapide encaissé', 'max', 16], ['Adresse', 'jro', 'Jeu rapide marqué', 'min', 20], ['Adresse', 'def', 'Points encaissés', 'max', 65], ['Adresse', 'off', 'Points marqués', 'min', 75]
];
const OBJ_QT = { off: 19, def: 16 };
const qtObj = k => { const v = st.cfg.objectifs?.[k === 'off' ? 'qtOff' : 'qtDef']; return v == null || v === '' ? OBJ_QT[k] : +v; };
// pastille bleue (objectif atteint) ou orange (raté) autour d'une valeur
const objCls = (k, v) => { if (v == null || isNaN(v)) return ''; const o = OBJ_DEF.find(x => x[1] === k), c = cibleObj(k); return (o[3] === 'min' ? v >= c : v <= c) ? 'obok' : 'obko'; };
const cibleObj = k => { const v = st.cfg.objectifs?.[k]; return v == null || v === '' ? OBJ_DEF.find(o => o[1] === k)[4] : +v; };
function valeursObj(m) {
  const e = m.stats.equipe, F = m.stats.formes, pof = f => f ? S.ptsOf({ ...f }) : 0;
  return { fp: e.fp, lfa: e.lfa, lfp: e.lfa ? 100 * e.lfm / e.lfa : null, rd: e.rdPct != null ? 100 * e.rdPct : null, ro: e.roPct != null ? 100 * e.roPct : null,
    bg: e.bg, pb: e.pb, jrd: e.ptsJR ?? null, jro: F?.att ? pof(F.att.Transition) + pof(F.att.Surnombre) : null, def: e.ptsAdv, off: e.pts };
}
function objectifsMatch(m) {
  const V = valeursObj(m);
  return OBJ_DEF.map(([g, k, lab, sens, , pc]) => {
    const c = cibleObj(k), v = V[k] == null || isNaN(V[k]) ? null : V[k];
    const ok = v == null ? null : sens === 'min' ? v >= c : v <= c;
    const ratio = v == null ? 0 : sens === 'min' ? (c ? Math.min(1, v / c) : 1) : (v ? Math.min(1, c / v) : 1);
    const { fin, ecart } = ecartObj(v, c, pc, 0);
    return { g, k, lab, sens, pc, c, v, ok, ratio, fin, ecart };
  });
}
// arrondi trompeur (39,6 % affiché « 40 % · pile », 74,96 % affiché « 75 % · pile » alors que l'objectif est raté) :
// autant de décimales qu'il faut (jusqu'à 3) pour que la valeur affichée et l'écart ne tombent pas pile sur la cible.
// fin = nombre de décimales (0 = arrondi habituel) ; d0 = décimales de départ (1 pour les moyennes de la saison)
const decObj = (v, c, d0 = 0) => { let d = d0; while (d < 3 && v !== c && (Math.round((v - c) * 10 ** d) === 0 || Math.round(v * 10 ** d) / 10 ** d === c)) d++; return d; };
const nDec = (x, d) => d ? x.toFixed(d).replace('.', ',') : String(Math.round(x));
function ecartObj(v, c, pc, d0) {
  if (v == null) return { fin: 0, ecart: '' };
  const fin = decObj(v, c, d0), d = Math.round((v - c) * 10 ** fin) / 10 ** fin;
  return { fin, ecart: d === 0 ? 'pile' : (d > 0 ? '+' : '−') + String(Math.abs(d)).replace('.', ',') + (pc ? ' pts' : '') };
}
// fin : décimales (true = 1) ; sans décimale demandée, un nombre (non %) garde une décimale
const fmtObj = (v, pc, fin) => { if (v == null) return '–'; const d = fin === true ? 1 : +fin || 0; return pc ? nDec(v, d) + ' %' : d > 1 ? nDec(v, d) : String(Math.round(v * 10) / 10).replace('.', ','); };
// pourcentage (0 à 1) lié à un objectif : des décimales si l'arrondi tombe pile sur la cible sans l'atteindre
const pctObjAff = (p, k) => { const v = 100 * p, c = cibleObj(k); return nDec(v, decObj(v, c)) + ' %'; };
function marqueObj(o) {
  if (!o) return ''; const etat = o.ok == null ? 'na' : o.ok ? 'ok' : 'ko';
  return `<span class="om ${etat}"><i></i>${o.sens === 'min' ? '≥' : '≤'} ${o.c}${o.pc ? ' %' : ''}${o.ecart ? ` · <b>${o.ecart}</b>` : ''}</span>`;
}
function synthEquipe(m) {
  const e = m.stats.equipe, fr = x => x == null ? '–' : String(x);
  const ecTags = (o, t) => t != null && t !== o ? `${t} dans les tags` : '';
  const L = objectifsMatch(m), ob = Object.fromEntries(L.map(o => [o.k, marqueObj(o)])), nOk = L.filter(o => o.ok).length, nMes = L.filter(o => o.ok != null).length;
  ob.total = `cœur de perf ${nOk} / ${nMes}`;
  return synthBlocs({
    pts: e.pts, ptsAdv: e.ptsAdv, ptsJR: e.ptsJR, ptsJRo: valeursObj(m).jro, pts2c: e.pts2c, poss: e.poss,
    rendOff: S.rendOffM(e), rendDef: S.rendDefM(e), refJR: S.ptsAdvRend(e), ref2c: S.ptsAdvRend(e), refJRo: S.ptsRend(e),
    tirs: [['2 points', e.m2, e.a2, e.a2 ? e.m2 / e.a2 : null], ['3 points', e.m3, e.a3, e.a3 ? e.m3 / e.a3 : null], ['Lancers francs', e.lfm, e.lfa, e.lfa ? e.lfm / e.lfa : null, 'lfa', 'lfp']],
    rd: e.rd, ro: e.ro, rdPct: e.rdPct, roPct: e.roPct, bg: e.bg, pb: e.pb, pbPoss: e.poss ? e.pb / e.poss : null, bgPb: e.pb ? e.bg / e.pb : null, fp: e.fp, pd: e.pd, ct: e.ct, ev: e.ev, er: e.er
  }, fr, { pts: ecTags(e.pts, e.ptsTags), ptsAdv: ecTags(e.ptsAdv, e.ptsAdvTags), fp: ecTags(e.fp, e.fpTags), poss: [e.possDef && e.possDef !== e.poss ? `${e.possDef} possessions adverses` : '', m.partiel && e.poss ? 'quart-temps filmés seulement' : ''].filter(Boolean).join(' · '),
    rendOff: m.partiel && e.poss ? `vidéo partielle : ${e.ptsR} pts notés sur les quart-temps filmés` : '', rendDef: m.partiel && e.poss ? `vidéo partielle : ${e.ptsAdvR} pts encaissés notés` : '' }, ob);
}
const xb = (e, html, extra = '') => `<span class="xb ${e || ''} ${extra}">${html}</span>`;
// tirs : « réussis / tentés » et pourcentage dans deux colonnes ; le jaune / rouge porte sur le pourcentage
const pctT = pct; // même calcul que pct (nom gardé là où un « pct » local le masque)
// tentatives inconnues (match sans CSV : feuille et résumé seulement) : les réussis s'affichent, les tentés et le % sont « – »
const tirTd = (m, a, e) => `<td>${xb('', `${m ?? '–'}/${a ?? '–'}`, 'fr')}</td><td class="pc2">${a == null ? '–' : xb(e, pctT(m, a), 'fr')}</td>`;
// meilleur (jaune) / moins bon (rouge) d'une colonne ; sens +1 : plus grand = mieux, -1 : plus petit = mieux
// une valeur peut être [pourcentage, tentatives] : à pourcentage égal, celui qui a le plus tiré est départagé
// (0/4 est moins bon que 0/2, 3/3 meilleur que 2/2) ; 3 ex æquo ou plus : pas de couleur
const MIN_TIRS = { 2: 3, 3: 2, lf: 2 }; // tentatives minimum pour être classé au pourcentage
const LEG_EXT = `<p class="mut leg-ext">% poss. : part des possessions du tableau pour une ligne principale, part de sa ligne principale pour une sous-ligne. <span class="xb best">Jaune</span> meilleur (ou forme la plus jouée) · <span class="xb worst">Rouge</span> moins bon (ou la moins jouée). Tirs classés au pourcentage (3 tentatives minimum à 2 pts, 2 à 3 pts et aux LF) ; à pourcentage égal, celui qui a le plus tiré. À partir de 3 ex æquo, pas de couleur.</p>`;
// ligne Équipe : stats de l'équipe du match (score et fautes provoquées de la feuille, comme dans la Synthèse : un objectif a la même
// couleur partout) ; une stat absente des stats d'équipe = somme des joueurs ; une stat inconnue reste « – » (jamais 0)
const totEquipe = (ss, eq, K) => { const t = {}; for (const k of K) { const somme = ss.reduce((a, s) => s[k] == null ? a : (a || 0) + s[k], null); t[k] = eq && eq[k] !== undefined ? eq[k] : somme; } return t; };
function ligneEquipe(ss, eq, pc) {
  const K = ['m2', 'a2', 'm3', 'a3', 'lfm', 'lfa', 'ro', 'rd', 'bg', 'pb', 'fp', 'pd', 'ct', 'pts', 'ev', 'er'], t = totEquipe(ss, eq, K);
  const sec = ss.some(s => s.sec != null) ? ss.reduce((a, s) => a + (s.sec || 0), 0) : null;
  const O = (k, v, aff = v) => v == null ? '–' : xb(objCls(k, v), aff);
  return `<tr class="tot"><td></td><td class="nom">Équipe</td><td>${sec == null ? '–' : Math.round(sec / 60) + ' min'}</td><td class="big">${O('off', t.pts)}</td>${tirTd(t.m2, t.a2)}${tirTd(t.m3, t.a3)}<td>${t.lfa == null ? xb('', `${t.lfm ?? '–'}/–`, 'fr') : xb(objCls('lfa', t.lfa), `${t.lfm}/${t.lfa}`, 'fr')}</td><td class="pc2">${t.lfa == null ? '–' : xb(objCls('lfp', t.lfa ? 100 * t.lfm / t.lfa : null), pctT(t.lfm, t.lfa), 'fr')}</td><td>${t.ro ?? '–'}</td><td>${t.rd ?? '–'}</td>${pc ? `<td>${t.pd ?? '–'}</td><td>${t.ct ?? '–'}</td>` : ''}<td>${O('bg', t.bg)}</td><td>${O('pb', t.pb)}</td><td>${O('fp', t.fp)}</td><td class="big">${(eq?.er != null ? t.er : t.ev) ?? '–'}</td></tr>`;
}
// onglet Joueurs d'un match : valeurs du match, ou efficacité (stats ramenées à 10, 20 ou 40 min de jeu, même base que dans Saison)
const MIN_EFF_M = 10 * 60; // couleurs de l'efficacité : seulement les joueurs ayant joué au moins 10 min
const effMatch = () => st.tab.mjMode === 'eff';
const ecartMatch = () => st.tab.mjMode === 'ecart';
// écart à sa moyenne : seuils réglables (Réglages > Objectifs) ; en dessous, l'écart n'est pas coloré
const ECM_DEF = { pts: 4, ev: 5, min: 5, n: 2, pct: 10 };
const seuilEcm = k => { const v = st.cfg.ecartMoy?.[k]; return v == null || v === '' ? ECM_DEF[k] : +v; };
// moyenne d'un joueur sur ses autres matchs joués de la saison (stat connue seulement ; minutes validées ou non) ; % = réussis / tentés cumulés,
// seulement s'il a assez tiré (même minimum que pour un match, par tranche de 2 matchs : 3 tirs à 2 pts, 2 à 3 pts, 2 LF)
const ECM_MIN_MATCHS = 3; // pas de couleur si la moyenne repose sur moins de 3 autres matchs
function moyAutres(id, m) {
  const L = st.matchs.filter(x => x.id !== m.id && S.aJoue(x.stats?.joueurs?.[id])), o = { n: L.length };
  for (const k of ['sec', 'pts', 'ro', 'rd', 'bg', 'pb', 'fp', 'pd', 'ct', 'ev']) { const v = L.map(x => x.stats.joueurs[id][k]).filter(v => v != null); o[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; o['n_' + k] = v.length; }
  for (const [km, ka, kp, mt] of [['m2', 'a2', 'p2', 2], ['m3', 'a3', 'p3', 3], ['lfm', 'lfa', 'plf', 'lf']]) { const v = L.map(x => x.stats.joueurs[id]).filter(s => s[ka] != null && s[km] != null), A = v.reduce((a, s) => a + s[ka], 0);
    o[kp] = A && A >= MIN_TIRS[mt] * Math.max(1, Math.ceil(v.length / 2)) ? 100 * v.reduce((a, s) => a + s[km], 0) / A : null; o['n_' + kp] = v.length; }
  return o;
}
// écart d'une stat : { d (écart), net (assez grand pour être coloré), bon (mieux que d'habitude), moy, nb }
function ecartStat(k, s, mo) {
  const P = { p2: ['m2', 'a2', 3], p3: ['m3', 'a3', 2], plf: ['lfm', 'lfa', 2] }[k];
  let v; if (P) { if (s[P[1]] == null || s[P[1]] < P[2]) return null; v = 100 * s[P[0]] / s[P[1]]; } else v = s[k];
  const a = mo[k]; if (v == null || a == null) return null;
  const d = v - a, seuil = P ? seuilEcm('pct') : k === 'sec' ? seuilEcm('min') * 60 : ['pts', 'ev'].includes(k) ? seuilEcm(k) : seuilEcm('n');
  // écart comparé au seuil sans arrondi (9,5 n'atteint pas un seuil de 10), et seulement sur une moyenne d'au moins 3 autres matchs
  const nb = mo['n_' + k];
  return { d, net: nb >= ECM_MIN_MATCHS && Math.abs(d) >= seuil && Math.abs(d) > 0, bon: k === 'pb' ? d < 0 : d > 0, moy: a, nb, pc: !!P, k };
}
const fmtEcart = e => { if (Math.abs(e.d) < (e.k === 'sec' ? 30 : 0.05)) return '='; const sg = e.d > 0 ? '+' : '−', a = Math.abs(e.d); return sg + (e.k === 'sec' ? Math.round(a / 60) + '’' : e.pc ? Math.round(a) : n1(a)); };
const fmtMoyE = e => e.k === 'sec' ? mmss(e.moy) : e.pc ? Math.round(e.moy) + ' %' : n1(e.moy);
const titreEcart = e => e ? ` title="Sa moyenne : ${fmtMoyE(e)} (${e.nb} match${e.nb > 1 ? 's' : ''}) · écart ${fmtEcart(e)}${e.pc ? ' pts' : ''}"` : '';
function barreJoueursMatch() {
  return `<div class="row" style="align-items:center;gap:8px;margin:0 0 12px;flex-wrap:wrap"><span class="seg2">${[['val', 'Valeurs du match'], ['ecart', 'Écart à sa moyenne'], ['eff', 'Efficacité']].map(([k, l]) => `<button class="${(effMatch() ? 'eff' : ecartMatch() ? 'ecart' : 'val') === k ? 'on' : ''}" data-act="ptab" data-v="mjMode" data-k="${k}">${l}</button>`).join('')}</span>${effMatch() ? `<span class="seg2 eff-b">${[10, 20, 40].map(b => `<button class="${baseEff() === b ? 'on' : ''}" data-act="ptab" data-v="effBase" data-k="${b}">/ ${b} min</button>`).join('')}</span>` : ''}</div>`;
}
const K_EFF = ['pts', 'm2', 'a2', 'm3', 'a3', 'lfm', 'lfa', 'ro', 'rd', 'bg', 'pb', 'fp', 'pd', 'ct', 'ev', 'er'];
function effLigne(s, b) {
  if (!s.sec) return { ...Object.fromEntries(K_EFF.map(k => [k, null])), sec: s.sec, _brut: s };
  const f = b * 60 / s.sec, o = { ...s, _brut: s, _ok: s.sec >= MIN_EFF_M };
  for (const k of K_EFF) o[k] = s[k] == null ? null : s[k] * f;
  return o;
}
// ligne d'un joueur (valeurs du match ou écarts) : cases teintées selon l'écart à sa moyenne
function ligneEcart(j, id, s, m, C, ec) {
  const mo = moyAutres(id, m), E = k => ecartStat(k, s, mo);
  const cls = e => e && e.net ? (e.bon ? ' ec-g' : ' ec-b') : '';
  const td = (k, html, extra = '') => { const e = E(k); if (ec) return `<td class="${extra}"${titreEcart(e)}>${e ? `<span class="dl${e.net ? (e.bon ? ' g' : ' b') : ''}">${fmtEcart(e)}</span>` : '<span class="dl">–</span>'}</td>`; return `<td class="${extra}${cls(e)}"${titreEcart(e)}>${html}</td>`; };
  const tir = (km, ka, kp, e) => ec ? `<td class="ec-t">${s[km] ?? '–'}/${s[ka] ?? '–'}</td>${td(kp, '', 'pc2')}` : `<td>${xb('', `${s[km] ?? '–'}/${s[ka] ?? '–'}`, 'fr')}</td>${td(kp, s[ka] == null ? '–' : xb(e, pctT(s[km], s[ka]), 'fr'), 'pc2')}`;
  const V = x => x == null ? '–' : x;
  return `<tr><td><span class="num">${esc(j?.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(id)}">${esc(nomJ(j))}</a></td>${td('sec', xb(C.min(s), s.sec == null ? '–' : mmss(s.sec)))}${td('pts', xb(C.pts(s), V(s.pts)), 'big')}${tir('m2', 'a2', 'p2', C.p2(s))}${tir('m3', 'a3', 'p3', C.p3(s))}${tir('lfm', 'lfa', 'plf', C.lf(s))}${td('ro', xb(C.ro(s), V(s.ro)))}${td('rd', xb(C.rd(s), V(s.rd)))}${aPC([m]) ? td('pd', xb(C.pd(s), V(s.pd))) + td('ct', xb(C.ct(s), V(s.ct))) : ''}${td('bg', xb(C.bg(s), V(s.bg)))}${td('pb', xb(C.pb(s), V(s.pb)))}${td('fp', xb(C.fp(s), V(s.fp)))}${td('ev', xb(C.ev(s), V(s[noteM(m)[0]])), 'big')}</tr>`;
}
function tableJoueursMatch(m) {
  const eff = effMatch(), ec = ecartMatch(), b = baseEff(), V = x => x == null ? '–' : eff ? n1(x) : x;
  const rows = Object.entries(m.stats.joueurs).map(([id, s]) => ({ j: jById(id), id, s: eff ? effLigne(s, b) : s })).sort((a, b_) => (a.j?.num ?? 999) - (b_.j?.num ?? 999));
  const col = (f, sens) => { const g = extremes(rows.map(r => eff && !r.s._ok ? null : f(r.s)), sens); return s => eff && !s._ok ? '' : g(f(s)); };
  // pourcentages : le temps de jeu n'y change rien, couleurs calculées sur les tirs réels du match (comme en valeurs du match)
  const colP = (f, sens) => { const B = r => r._brut || r, g = extremes(rows.map(r => f(B(r.s))), sens); return s => g(f(B(s))); };
  const [kN, lN] = ec ? ['ev', 'Éval'] : noteM(m);
  const C = {
    min: col(s => s.sec, 1), pts: col(s => s.pts, 1), p2: colP(s => pctMin(s.m2, s.a2, MIN_TIRS[2]), 1), p3: colP(s => pctMin(s.m3, s.a3, MIN_TIRS[3]), 1), lf: colP(s => pctMin(s.lfm, s.lfa, MIN_TIRS.lf), 1),
    ro: col(s => s.ro, 1), rd: col(s => s.rd, 1), bg: col(s => s.bg, 1), pb: col(s => s.pb, -1), fp: col(s => s.fp, 1), pd: col(s => s.pd, 1), ct: col(s => s.ct, 1), ev: col(s => s[kN], 1)
  };
  // tirs : réussis/tentés ramenés au temps de jeu en efficacité ; le pourcentage reste celui du match (connu même sans minutes)
  const T = (s, km, ka, e) => { if (!eff) return tirTd(s[km], s[ka], e); const B = s._brut || s; return `<td>${s[km] == null || s[ka] == null ? '–' : xb('', `${n1(s[km])}/${n1(s[ka])}`, 'fr')}</td><td class="pc2">${xb(e, pctT(B[km], B[ka]), 'fr')}</td>`; };
  const pc = aPC([m]), thPC = pc ? '<th>PD</th><th>CT</th>' : '';
  return barreJoueursMatch() + `<div class="deco scroll serre${pc ? ' avpc' : ''}${eff ? ' mj-eff' : ''}${ec ? ' mj-ec' : ''}"><table><thead><tr><th>#</th><th class="g">Joueur</th><th>Min</th><th>Pts</th><th>2 pts</th><th>% 2 pts</th><th>3 pts</th><th>% 3 pts</th><th>LF</th><th>% LF</th><th>RO</th><th>RD</th>${thPC}<th>BG</th><th>TO</th><th>FP</th><th>${lN}</th></tr></thead><tbody>${rows.map(({ j, id, s }) => eff ? `<tr${eff && !s._ok ? ' class="peu"' : ''}><td><span class="num">${esc(j?.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(id)}">${esc(nomJ(j))}</a></td><td>${xb(eff ? '' : C.min(s), s.sec == null ? '–' : mmss(s.sec))}</td><td class="big">${xb(C.pts(s), V(s.pts))}</td>${T(s, 'm2', 'a2', C.p2(s))}${T(s, 'm3', 'a3', C.p3(s))}${T(s, 'lfm', 'lfa', C.lf(s))}<td>${xb(C.ro(s), V(s.ro))}</td><td>${xb(C.rd(s), V(s.rd))}</td>${pc ? `<td>${xb(C.pd(s), V(s.pd))}</td><td>${xb(C.ct(s), V(s.ct))}</td>` : ''}<td>${xb(C.bg(s), V(s.bg))}</td><td>${xb(C.pb(s), V(s.pb))}</td><td>${xb(C.fp(s), V(s.fp))}</td><td class="big">${xb(C.ev(s), V(s[kN]))}</td></tr>` : ligneEcart(j, id, s, m, C, ec)).join('')}${eff ? '' : ligneEquipe(m._tousJ || rows.map(r => r.s), m.stats.equipe, pc)}</tbody></table></div>${eff ? `<p class="mut leg-ext">Efficacité : chaque statistique du match ramenée à ${b} min de jeu (ex. 6 pts en 15 min = ${n1(6 * b / 15)} pts / ${b} min). Les pourcentages ne changent pas. Couleurs seulement entre joueurs ayant joué au moins ${MIN_EFF_M / 60} min (les autres en gris) ; « – » : temps de jeu inconnu.</p>` : ''}
  ${LEG_EXT.replace('</p>', ' Ligne Équipe : <span class="xb obok">bleu</span> objectif du match atteint, <span class="xb obko">orange</span> raté. Touchez un nom pour ouvrir la fiche du joueur.</p>')}
  ${eff ? '' : `<p class="mut">Comparé à sa moyenne sur ses autres matchs joués de la saison (minutes validées ou non) : <span class="ec-g">case verte</span> mieux que d’habitude, <span class="ec-b">case rose</span> moins bien (pour les balles perdues, en perdre plus est en rose). Coloré à partir de ${seuilEcm('pts')} pts, ${seuilEcm('ev')} d’Éval, ${seuilEcm('min')} min, ${seuilEcm('n')} rebonds, ballons, pertes ou fautes, ${seuilEcm('pct')} points de % (seuils dans Réglages). Pas de couleur si sa moyenne repose sur moins de 3 autres matchs ; pour les %, il faut aussi assez de tirs sur ces matchs (3 à 2 pts, 2 à 3 pts, 2 LF, par tranche de 2 matchs). Survolez une case pour voir sa moyenne.</p>`}`;
}
// tableaux dépliables : une ligne avec sous-lignes s'ouvre d'un clic ; le jaune / rouge compare les lignes principales,
// et à l'intérieur d'un groupe ouvert, les sous-lignes entre elles
const ouvert = new Set();
const groupesSys = () => st.cfg.groupesSys || S.GROUPES_SYS;
function formeTable(id, titre, arbre, totalPoss, def, total, div = 1) {
  if (!arbre.length) return '';
  const F = x => div > 1 ? n1((x || 0) / div) : x, tdT = (m, a, e) => `<td>${xb('', `${F(m)}/${F(a)}`, 'fr')}</td><td class="pc2">${xb(e, pctT(m, a), 'fr')}</td>`;
  const sg = def ? -1 : 1, rp = f => f.poss ? S.ptsOf({ ...f }) / f.poss : 0;
  const M = { poss: [f => f.poss, 1], p2: [f => pctMin(f.m2, f.a2, MIN_TIRS[2]), sg], p3: [f => pctMin(f.m3, f.a3, MIN_TIRS[3]), sg], lf: [f => pctMin(f.lfm, f.lfa, MIN_TIRS.lf), sg], pb: [f => f.to, -sg], fa: [f => f.fautes, sg], pts: [f => S.ptsOf({ ...f }), sg], rp: [rp, sg], pbp: [f => f.poss ? f.to / f.poss : null, -sg] };
  const classe = rows => { const E = {}; for (const k in M) { const [fn, sens] = M[k]; const g = extremes(rows.map(l => fn(l.f)), sens); E[k] = l => g(fn(l.f)); } return E; };
  const Eh = classe(arbre), totTab = arbre.reduce((t, l) => t + (l.f.poss || 0), 0);
  const ligne = (l, E, cl, attrs = '', chev = '', ref = totTab) => { const f = l.f, r = rp(f); return `<tr class="${cl}"${attrs}><td class="nom">${chev}${esc(l.k)}</td><td>${xb(E.poss(l), F(f.poss), 'fr')}</td><td class="pc">${pct(f.poss, ref)}</td>${tdT(f.m2, f.a2, E.p2(l))}${tdT(f.m3, f.a3, E.p3(l))}${tdT(f.lfm, f.lfa, E.lf(l))}<td>${xb(E.pb(l), F(f.to))}</td><td>${xb(E.fa(l), F(f.fautes))}</td><td class="big">${xb(E.pts(l), F(S.ptsOf({ ...f })))}</td><td class="big">${xb(E.rp(l), n2(r))}</td><td>${xb(E.pbp(l), n2(f.poss ? f.to / f.poss : 0))}</td></tr>`; };
  const vide = { poss: () => '', p2: () => '', p3: () => '', lf: () => '', pb: () => '', fa: () => '', pts: () => '', rp: () => '', pbp: () => '' };
  let corps = '';
  for (const l of arbre) {
    if (!l.enfants?.length) { corps += ligne(l, Eh, ''); continue; }
    const cle = id + '|' + l.k, o = ouvert.has(cle);
    corps += ligne(l, Eh, 'parent' + (o ? ' ouvert' : ''), ` data-act="deplie" data-g="${esc(cle)}" title="Cliquer pour ${o ? 'replier' : 'déplier'}"`, `<span class="chev">${o ? '▾' : '▸'}</span>`);
    if (o) { const Ee = classe(l.enfants); l.enfants.forEach((e, i) => { corps += ligne(e, Ee, 'enf' + (i === l.enfants.length - 1 ? ' dernier' : ''), '', '', l.f.poss); }); }
  }
  if (total && arbre.length > 1) corps += ligne({ k: 'Total', f: arbre.reduce((t, l) => { for (const x in l.f) t[x] = (t[x] || 0) + (l.f[x] || 0); return t; }, {}) }, vide, 'tot');
  return `<section class="grp" style="margin-bottom:16px"><h4><span>${titre}</span><span>${def ? 'points encaissés' : 'points marqués'}${div > 1 ? ' · moyenne par match' : ''}</span></h4><div class="deco plat scroll"><table class="fixe ft${def ? ' tab-def' : ''}"><colgroup>${[150, 70, 58, 106, 70, 106, 70, 106, 70, 60, 62, 72, 82, 82].map(w => `<col style="width:${w}px">`).join('')}</colgroup><thead><tr><th class="g">${def ? 'Forme / défense' : 'Forme / système'}</th><th>Poss.</th><th>% poss.</th><th>2 pts</th><th>% 2 pts</th><th>3 pts</th><th>% 3 pts</th><th>LF</th><th>% LF</th><th>TO</th><th>Fautes</th><th>Pts</th><th>Pts / poss.</th><th>TO / poss.</th></tr></thead><tbody>${corps}</tbody></table></div></section>`;
}
// suivi annuel : points par possession match par match (jaune = meilleur match de la ligne, rouge = moins bon)
function suiviFormes(id, titre, ms, def, sys) {
  const arbreDe = F => sys ? S.arbreSys(def ? F.defSys : F.attSys, def ? {} : groupesSys()) : S.arbreFormes(F, def);
  const A = arbreDe(S.aggFormes(ms)); if (!A.length) return '';
  const aplat = arbre => { const o = {}; for (const l of arbre) { o[l.k] = l.f; for (const e of l.enfants || []) o[l.k + '|' + e.k] = e.f; } return o; };
  const tot = aplat(A), parMatch = ms.map(m => aplat(arbreDe(m.stats.formes)));
  const rp = f => f && f.poss ? S.ptsOf({ ...f }) / f.poss : null;
  const ligne = (cle, lab, cl, attrs = '', chev = '') => {
    const ext = extremes(parMatch.map(pm => rp(pm[cle])), def ? -1 : 1);
    return `<tr class="${cl}"${attrs}><td class="nom">${chev}${esc(lab)}</td>${parMatch.map(pm => { const f = pm[cle], r = rp(f); if (r == null) return '<td class="mut">–</td>'; return `<td>${xb(ext(r), n2(r), 'fr')}<small>${f.poss} poss.</small></td>`; }).join('')}<td class="big">${n2(rp(tot[cle]))}<small>${tot[cle].poss} poss.</small></td></tr>`;
  };
  let corps = '';
  for (const l of A) {
    if (!l.enfants?.length) { corps += ligne(l.k, l.k, ''); continue; }
    const cle = id + '|' + l.k, o = ouvert.has(cle);
    corps += ligne(l.k, l.k, 'parent' + (o ? ' ouvert' : ''), ` data-act="deplie" data-g="${esc(cle)}"`, `<span class="chev">${o ? '▾' : '▸'}</span>`);
    if (o) l.enfants.forEach((e, i) => { corps += ligne(l.k + '|' + e.k, e.k, 'enf' + (i === l.enfants.length - 1 ? ' dernier' : '')); });
  }
  return `<section class="grp" style="margin-bottom:16px"><h4><span>${titre}</span><span>points ${def ? 'encaissés' : 'marqués'} par possession</span></h4><div class="deco plat scroll"><table><thead><tr><th class="g">${def ? 'Forme / défense' : 'Forme / système'}</th>${ms.map(m => `<th><a href="#m-${esc(m.id)}" style="color:inherit">${esc(m.code || '')}${m.phase && m.phase !== 'COUPE' ? ' ' + esc(m.phase) : ''}</a><small style="display:block;font-weight:400;letter-spacing:0;text-transform:none">${esc((m.adversaire || '').replace(/^(US|ASCC|BC|SC)\s+/i, '').split(' ')[0])}</small></th>`).join('')}<th>Période</th></tr></thead><tbody>${corps}</tbody></table></div></section>`;
}
const NOTE_DEPLIE = ' Les lignes marquées ▸ se déplient d’un clic : le jaune / rouge compare alors les sous-lignes entre elles.';
function formesSaison(ms) {
  const A = S.aggFormes(ms); if (!A.n) return `<div class="issue" style="margin-top:16px"><b>Formes de jeu</b> : aucun match de cette période n'a le détail des événements. Importez l'Excel (ou le CSV) de chaque ancien match dans « Importer » pour les ajouter.</div>`;
  const manq = ms.length - A.n, gs = groupesSys(), moy = modeMT() === 'moy', dv = moy ? A.n : 1, lab = moy ? 'moyenne par match' : 'cumul';
  const T = [['af', 'Attaque · formes de jeu'], ['as', 'Attaque · systèmes'], ['df', 'Défense · formes de jeu'], ['ds', 'Défense · systèmes']];
  const k = T.some(x => x[0] === st.tab.saisonF) ? st.tab.saisonF : 'af';
  const mT = (i, L) => `<div class="seg2 t-seg">${L.map(([c, l]) => `<button class="${c === k ? 'on' : c[i] === k[i] ? 'on' : ''}" data-act="ptab" data-v="saisonF" data-k="${c}">${l}</button>`).join('')}</div>`;
  if (TELV()) { const s = k[1], d = k[0];
    const selT = `<div class="t-2seg">${mT(0, [['a' + s, 'Attaque'], ['d' + s, 'Défense']])}${mT(1, [[d + 'f', 'Formes'], [d + 's', 'Systèmes']])}</div><div class="t-fl"><div class="seg2 t-seg" style="flex:1;margin:0">${[['moy', 'Moyenne par match'], ['tot', 'Totaux']].map(([c, l]) => `<button class="${modeMT() === c ? 'on' : ''}" data-act="ptab" data-v="saisonM" data-k="${c}">${l}</button>`).join('')}</div>${legTel(`<li>${A.n} match(s) analysé(s)${manq ? ` sur ${ms.length} : ${manq} sans le détail des événements (importez leur Excel pour les ajouter)` : ''}.</li><li><span class="xb best">Jaune</span> meilleur, <span class="xb worst">rouge</span> moins bon de chaque colonne. En défense, le meilleur est ce qui fait le moins de dégâts.</li><li>Les lignes marquées ▸ se déplient au toucher.</li>`)}</div>`;
    return selT + ({ af: () => formeTable('s-af', 'Attaque · formes de jeu', S.arbreFormes(A, false), A.poss, false, true, dv) + suiviFormes('s-af2', 'Match par match', A.ms, false, false), as: () => formeTable('s-as', 'Attaque · systèmes', S.arbreSys(A.attSys, gs), A.poss, false, false, dv) + suiviFormes('s-as2', 'Match par match', A.ms, false, true),
      df: () => formeTable('s-df', 'Défense · formes de jeu adverses', S.arbreFormes(A, true), A.possDef, true, true, dv) + suiviFormes('s-df2', 'Match par match', A.ms, true, false), ds: () => formeTable('s-ds', 'Défense · systèmes (zones)', S.arbreSys(A.defSys, {}), A.possDef, true, false, dv) + suiviFormes('s-ds2', 'Match par match', A.ms, true, true) })[k](); }
  const sel = `<div class="row barre-sel" style="align-items:center;gap:8px;margin:0 0 12px;flex-wrap:wrap"><span class="seg2">${T.map(([c, l]) => `<button class="${c === k ? 'on' : ''}" data-act="ptab" data-v="saisonF" data-k="${c}">${l}</button>`).join('')}</span><span class="grow"></span>${segMT()}</div>`;
  const tab = {
    af: () => formeTable('s-af', 'Attaque · formes de jeu · ' + lab, S.arbreFormes(A, false), A.poss, false, true, dv) + suiviFormes('s-af2', 'Attaque · formes de jeu · match par match', A.ms, false, false),
    as: () => formeTable('s-as', 'Attaque · systèmes (plays) · ' + lab, S.arbreSys(A.attSys, gs), A.poss, false, false, dv) + suiviFormes('s-as2', 'Attaque · systèmes · match par match', A.ms, false, true),
    df: () => formeTable('s-df', "Défense · formes de jeu de l'adversaire · " + lab, S.arbreFormes(A, true), A.possDef, true, true, dv) + suiviFormes('s-df2', "Défense · formes de jeu de l'adversaire · match par match", A.ms, true, false),
    ds: () => formeTable('s-ds', 'Défense · systèmes (zones) · ' + lab, S.arbreSys(A.defSys, {}), A.possDef, true, false, dv) + suiviFormes('s-ds2', 'Défense · systèmes · match par match', A.ms, true, true)
  }[k]();
  return sel + `<p class="mut" style="margin:0 0 8px">${A.n} match(s) analysé(s)${manq ? ` sur ${ms.length} : ${manq} match(s) sans le détail des événements (importez leur Excel pour les ajouter)` : ''}.</p>` + tab + LEG_EXT.replace('</p>', NOTE_DEPLIE + '</p>');
}
// bascule « Moyennes par match / Totaux » des sous-onglets de la saison
// moyennes par match, totaux, ou (tableau des joueurs seulement) efficacité : stats rapportées au temps de jeu
const modeMT = eff => st.tab.saisonM === 'tot' ? 'tot' : eff && st.tab.saisonM === 'eff' ? 'eff' : 'moy';
const baseEff = () => [10, 20, 40].includes(+st.tab.effBase) ? +st.tab.effBase : 20;
const segMT = eff => `<span class="seg2">${[['moy', 'Moyennes par match'], ['tot', 'Totaux'], ...(eff ? [['eff', 'Efficacité']] : [])].map(([k, l]) => `<button class="${modeMT(eff) === k ? 'on' : ''}" data-act="ptab" data-v="saisonM" data-k="${k}">${l}</button>`).join('')}</span>${eff && modeMT(eff) === 'eff' ? `<span class="seg2 eff-b">${[10, 20, 40].map(b => `<button class="${baseEff() === b ? 'on' : ''}" data-act="ptab" data-v="effBase" data-k="${b}">/ ${b} min</button>`).join('')}</span>` : ''}`;
// efficacité d'un joueur : chaque stat divisée par le temps de jeu des matchs où elle est connue ET où ses minutes sont connues, ramenée à « base » minutes
const PAIRE_E = { m2: 'a2', m3: 'a3', lfm: 'lfa' };
function effJoueur(ms, id, base) {
  const num = {}, den = {}; let sec = 0, n = 0;
  const add = (k, v, t) => { num[k] = (num[k] || 0) + v; den[k] = (den[k] || 0) + t; };
  for (const m of ms) { const s = m.stats?.joueurs?.[id]; if (!s || !(s.sec > 0)) continue;
    n++; sec += s.sec;
    for (const k of S.SUMK) if (s[k] != null && s[PAIRE_E[k] || k] != null) add(k, s[k], s.sec);
    add('pts', s.pts ?? S.ptsOf(s), s.sec); if (s.ev != null) add('ev', s.ev, s.sec); }
  return { n, sec, v: k => den[k] ? num[k] / den[k] * base * 60 : null, num, den };
}
const basculeMT = (txt = '') => `<div class="row" style="align-items:center;margin:0 0 12px"><span class="mut grow">${txt}</span>${segMT()}</div>`;
function formesHtml(m) {
  const Fm = m.stats.formes, e = m.stats.equipe, gs = groupesSys();
  return LEG_EXT.replace('</p>', ' En défense, le meilleur est ce qui fait le moins de dégâts (moins de points encaissés, plus de pertes adverses).' + NOTE_DEPLIE + '</p>') +
    formeTable('af', 'Attaque · formes de jeu', S.arbreFormes(Fm, false), e.poss, false, true) + formeTable('as', 'Attaque · systèmes (plays)', S.arbreSys(Fm.attSys, gs), e.poss, false, false) +
    formeTable('df', "Défense · formes de jeu de l'adversaire", S.arbreFormes(Fm, true), e.possDef, true, true) + formeTable('ds', 'Défense · systèmes (zones)', S.arbreSys(Fm.defSys, {}), e.possDef, true, false);
}
const COUL = ['#b5121b', '#141414', '#e9bd6c', '#8a8a8a', '#7d0a14', '#d9a98f', '#4a4a4a'];
function camembert(titre, sous, data, types, obj, div = 1, centre = null) {
  const tot = data.reduce((s, d) => s + d.v, 0);
  if (!tot) return `<div class="card camb"><h3>${titre}</h3><p class="mut">Aucun type saisi${centre != null ? ` (total : ${centre})` : ''}.</p></div>`;
  const R = 118, cx = 120, cy = 120; let a0 = -Math.PI / 2, parts = '', labels = '';
  for (const d of data) {
    if (!d.v) continue; const f = d.v / tot, a1 = a0 + f * 2 * Math.PI, col = COUL[types.indexOf(d.lab) % COUL.length];
    if (f >= .999) parts += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${col}"/>`;
    else parts += `<path d="M${cx} ${cy} L${(cx + R * Math.cos(a0)).toFixed(2)} ${(cy + R * Math.sin(a0)).toFixed(2)} A${R} ${R} 0 ${f > .5 ? 1 : 0} 1 ${(cx + R * Math.cos(a1)).toFixed(2)} ${(cy + R * Math.sin(a1)).toFixed(2)} Z" fill="${col}" stroke="#fff" stroke-width="2"/>`;
    if (f >= .07) { const am = (a0 + a1) / 2; labels += `<text x="${(cx + R * .67 * Math.cos(am)).toFixed(1)}" y="${(cy + R * .67 * Math.sin(am) + 7).toFixed(1)}" text-anchor="middle" font-family="Cond" font-size="21" fill="${col === '#e9bd6c' ? '#141414' : '#fff'}">${Math.round(f * 100)}%</text>`; }
    a0 = a1;
  }
  const leg = data.filter(d => d.v).map(d => `<div class="row camb-l" style="gap:8px;margin:6px 0;font-size:15px"><span style="width:14px;height:14px;border-radius:4px;background:${COUL[types.indexOf(d.lab) % COUL.length]};flex:none"></span><span>${esc(d.lab)}</span></div>`).join('');
  return `<div class="card camb"><h3>${titre}</h3><p class="mut" style="margin:2px 0 4px">${sous}</p>
  <div class="row" style="align-items:center;gap:16px;flex-wrap:nowrap"><svg viewBox="0 0 240 240" style="width:min(68%,320px);height:auto;flex:none" role="img" aria-label="${titre}">${parts}<circle cx="${cx}" cy="${cy}" r="${R * .4}" fill="#fff"/><text x="${cx}" y="${cy + (obj ? 4 : 12)}" text-anchor="middle" font-family="Cond" font-size="38" fill="#141414">${centre ?? (div > 1 ? n1(tot / div) : tot)}</text>${obj && obj.ok != null ? (() => { const okk = obj.ok, w = 14 + 7 * (obj.ecart || '').length, x0 = cx - w / 2; return `<circle cx="${x0 + 6}" cy="${cy + 21}" r="6" fill="${okk ? '#185FA5' : '#fff'}" stroke="${okk ? '#185FA5' : '#EF9F27'}" stroke-width="2.5"/>${okk ? `<path d="M${x0 + 3} ${cy + 21} l2.2 2.4 l4 -4.6" stroke="#fff" stroke-width="2" fill="none"/>` : ''}<text x="${x0 + 15}" y="${cy + 26}" font-family="Sans" font-weight="700" font-size="13" fill="${okk ? '#185FA5' : '#BA7517'}">${esc(obj.ecart)}</text>`; })() : ''}${labels}</svg><div>${leg}</div></div></div>`;
}
function tablePertes(titre, o, types, div = 1, tout = null, moy = false) {
  const tot = Object.values(o).reduce((s, x) => s + x, 0), F = x => div > 1 ? n1(x / div) : x;
  return `<div class="deco compact"><table><thead><tr><th class="g">${titre}</th><th>${moy || div > 1 ? 'Par match' : 'Nombre'}</th><th>%</th></tr></thead><tbody>${types.map(k => `<tr><td class="nom">${esc(k)}</td><td>${F(o[k] || 0)}</td><td>${pct(o[k] || 0, tot)}</td></tr>`).join('')}<tr class="tot"><td class="nom">Total type connu</td><td>${F(tot)}</td><td>${tout ? `<span title="part des ${titre.toLowerCase()} dont le type est connu">${TELV() ? pct(Math.min(tot, tout), tout) : pct(tot, tout) + ' du total'}</span>` : ''}</td></tr></tbody></table></div>`;
}
// t : pertes par type ; tout : nombres totaux (tous types, connus ou non) ; div : diviseur (moyenne par match)
function pertesVue(t, tout, ob, suffixe = '', div = 1, divC = div, moy = false, qui = '') {
  const ordre = ['Arrêt / Départ', 'Transmition', 'Dribble', 'Autre'];
  const types = [...new Set([...ordre, ...Object.keys(t.pb), ...Object.keys(t.bg)])].filter(k => t.pb[k] || t.bg[k] || ordre.includes(k));
  const ser = o => types.map(k => ({ lab: k, v: o[k] || 0 }));
  const C = x => divC > 1 ? n1(x / divC) : x;
  return `<div class="pertes"><div>${camembert('Balles perdues', (qui ? `Pertes de ${qui} selon leur type` : 'Pertes de BBCO selon leur type') + suffixe, ser(t.pb), types, ob.pb, div, C(tout.pb))}${tablePertes('Balles perdues', t.pb, types, div, tout.pb, moy)}</div>
  <div>${camembert('Ballons gagnés', (qui ? `Pertes adverses provoquées par ${qui}, selon leur type` : 'Pertes adverses provoquées, selon leur type') + suffixe, ser(t.bg), types, ob.bg, div, C(tout.bg))}${tablePertes('Ballons gagnés', t.bg, types, div, tout.bg, moy)}</div></div>`;
}
const TYPES_PM = ['Arrêt / Départ', 'Dribble', 'Transmition', 'Autre'];
function saisiePertes(m) {
  const P = m.pertesMan || {}, o = m.officiel || {}, numF = id => (o.joueurs || []).find(p => p.id === id)?.num;
  const ids = [...new Set([...(m.presents || []), ...Object.keys(P)])].sort((a, b) => (numF(a) ?? jById(a)?.num ?? 99) - (numF(b) ?? jById(b)?.num ?? 99));
  const som = id => TYPES_PM.reduce((a, k) => a + (+(P[id]?.[k]) || 0), 0), col = k => ids.reduce((a, id) => a + (+(P[id]?.[k]) || 0), 0), tot = ids.reduce((a, id) => a + som(id), 0);
  const ed = canEdit();
  return `<section class="grp pman-s" style="margin-bottom:16px"><h4><span>Balles perdues saisies à la main</span><span>match sans CSV</span></h4><div class="cmp-in">
    <p class="mut" style="margin:0 0 8px">Nombre de balles perdues de chaque joueur, par type. Un joueur laissé vide compte pour 0 dès qu’une case est remplie. Les ballons gagnés restent inconnus sur ce match.</p>
    <div class="deco scroll serre"><table class="pman-t"><thead><tr><th>#</th><th class="g">Joueur</th>${TYPES_PM.map(k => `<th>${esc(k)}</th>`).join('')}<th>Total</th></tr></thead><tbody>
    ${ids.map(id => `<tr><td><span class="num">${esc(numF(id) ?? jById(id)?.num ?? '')}</span></td><td class="nom">${esc(jById(id) ? nomJ(jById(id)) : id)}</td>${TYPES_PM.map(k => `<td>${ed ? `<input type="number" min="0" step="1" inputmode="numeric" data-pman="${esc(m.id)}|${esc(id)}|${esc(k)}" value="${esc(P[id]?.[k] || '')}">` : esc(P[id]?.[k] || '')}</td>`).join('')}<td><b data-pmt="${esc(id)}">${Object.keys(P).length ? som(id) : '–'}</b></td></tr>`).join('')}
    <tr class="tot"><td></td><td class="nom">Total</td>${TYPES_PM.map(k => `<td><b data-pmc="${esc(k)}">${col(k)}</b></td>`).join('')}<td><b data-pmT>${tot}</b></td></tr></tbody></table></div>
    ${ed && Object.keys(P).length ? `<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="mini ghost" data-act="pmanClr" data-id="${esc(m.id)}">Effacer la saisie</button></div>` : ''}</div></section>`;
}
function pertesHtml(m) {
  if (m.source === 'feuille') return saisiePertes(m) + (m.stats?.to ? pertesHtmlT(m) : '<p class="mut">Les graphiques apparaissent dès que les balles perdues sont saisies.</p>');
  return pertesHtmlT(m);
}
function pertesHtmlT(m) {
  const ob = Object.fromEntries(objectifsMatch(m).filter(o => o.k === 'bg' || o.k === 'pb').map(o => [o.k, o]));
  const t = m.stats.to, e = m.stats.equipe, som = o => Object.values(o).reduce((s, x) => s + x, 0);
  const manq = (e.pb || 0) - som(t.pb), manqBG = (e.bg || 0) - som(t.bg);
  const note = manq > 0 || manqBG > 0 ? `<div class="issue">${[manq > 0 ? manq + ' balle(s) perdue(s)' : '', manqBG > 0 ? manqBG + ' ballon(s) gagné(s)' : ''].filter(Boolean).join(' et ')} sans type : comptés au centre des graphiques, mais pas dans les pourcentages. Précisez le type dans « À traiter ».</div>` : '';
  if (modePertes() === 'j') {
    const ids = idsPertes([m]), P = pertesJ([m], ids), mq = P.pb - som(P.t.pb), mqBG = P.bg - som(P.t.bg);
    const noteJ = mq > 0 || mqBG > 0 ? `<div class="issue">${[mq > 0 ? mq + ' balle(s) perdue(s)' : '', mqBG > 0 ? mqBG + ' ballon(s) gagné(s)' : ''].filter(Boolean).join(' et ')} de ${esc(quiPertes(ids))} sans type : comptés au centre des graphiques, mais pas dans les pourcentages.</div>` : '';
    return barrePertes([m]) + noteJ + pertesVue(P.t, { pb: P.pb, bg: P.bg }, {}, '', 1, 1, false, esc(quiPertes(ids)));
  }
  return barrePertes([m]) + note + pertesVue(t, { pb: e.pb || 0, bg: e.bg || 0 }, ob);
}
// pertes par joueur : équipe ou joueurs choisis (même groupe que dans Saison › Joueurs et Comparer ; aucun choisi = tous les joueurs)
const modePertes = () => st.tab.pertesQ === 'j' ? 'j' : 'eq';
const idsPertes = ms => st.joueurs.filter(j => retenu(j.id) && ms.some(m => m.stats?.joueurs?.[j.id])).sort((x, y) => (x.num ?? 999) - (y.num ?? 999)).map(j => j.id);
const quiPertes = ids => !selJ.size ? 'tous les joueurs' : ids.length <= 3 ? ids.map(id => (jById(id)?.prenom || id).split(' ')[0]).join(', ') : ids.length + ' joueurs choisis';
function barrePertes(ms) {
  const j = modePertes() === 'j';
  return `<div class="row" style="align-items:center;gap:8px;margin:0 0 12px;flex-wrap:wrap"><span class="seg2">${[['eq', 'Équipe'], ['j', 'Par joueur']].map(([k, l]) => `<button class="${modePertes() === k ? 'on' : ''}" data-act="ptab" data-v="pertesQ" data-k="${k}">${l}</button>`).join('')}</span>${j ? '<span class="mut">Un joueur ou un groupe : touchez les noms.</span>' : ''}</div>${j ? barreSelJ(ms, 'Joueurs choisis') : ''}`;
}
// types de pertes (matchs avec types saisis) et totaux (tous les matchs où la stat est connue) des joueurs ids
function pertesJ(ms, ids) {
  const t = { pb: {}, bg: {} }; let pb = 0, bg = 0, nC = 0, nT = 0;
  const add = (o, x) => { for (const [k, v] of Object.entries(x || {})) o[k] = (o[k] || 0) + v; };
  for (const m of ms) {
    const joue = ids.filter(id => m.stats?.joueurs?.[id]); if (!joue.length) continue;
    const S_ = joue.map(id => m.stats.joueurs[id]);
    if (S_.some(s => s.pb != null)) { nC++; for (const s of S_) { pb += s.pb || 0; bg += s.bg || 0; } }
    const tj = m.source !== 'excel' && m.stats?.to;
    if (tj && Object.values({ ...tj.pb, ...tj.bg }).some(v => v > 0)) { nT++; for (const id of joue) { add(t.pb, tj.j?.[id]?.pb); add(t.bg, tj.j?.[id]?.bg); } }
  }
  return { t, pb, bg, nC, nT };
}
function traiterHtml(m) {
  const tout = aTraiter(m, true), actifs = tout.filter(x => !x.ign), ign = tout.filter(x => x.ign);
  let h = actifs.length ? `<p class="mut" style="margin-top:0">Chaque tâche peut être ignorée une par une, par type sur ce match, ou par type sur tous les matchs (ex. pertes sans type jamais renseignées dans Donkidunk). Les tâches ignorées ne sont plus comptées ; elles restent visibles en bas de page et peuvent être rétablies.</p>`
    : `<div class="issue ok">Rien à traiter sur ce match.</div>`;
  if (TELV() && actifs.length) h = h.replace(/^<p class="mut"[^>]*>([\s\S]*?)<\/p>/, (_, t) => legTel(phrasesTel(t)));
  for (const k of ORDRE_TACHE) {
    const L = actifs.filter(x => x.k === k); if (!L.length) continue;
    h += `<div class="card tache"><div class="row" style="align-items:center"><h3 class="grow" style="margin:0">${esc(TYPES_TACHE[k])} <span class="pill">${L.length}</span></h3>
      ${TACHE_TOUJOURS.includes(k) ? '<span class="mut">à renseigner dans Événements ou ici, ligne par ligne</span>' : `<button class="mini ghost" data-act="ignType" data-k="${k}" data-on="1" data-id="${esc(m.id)}">${L.length > 1 ? `Ignorer les ${L.length} sur ce match` : 'Ignorer sur ce match'}</button>
      <button class="mini ghost" data-act="ignTypeTous" data-k="${k}" data-on="1">Ignorer sur tous les matchs</button>`}${TACHES_EV.includes(k) ? `<button class="mini" data-act="tacheEv" data-k="${k}" data-id="${esc(m.id)}">Ouvrir dans Événements</button>` : ''}</div>`;
    if (TACHES_EV.includes(k)) {
      const corps = issuesHtml(m, L);
      h += L.length > 10 ? `<details style="margin-top:10px"><summary class="mut" style="cursor:pointer">Afficher les ${L.length} lignes une par une</summary>${corps}</details>` : `<div style="margin-top:10px">${corps}</div>`;
    } else if (k === 'numero') h += `<div style="margin-top:10px">${L.map(x => `<div class="issue bad"><div class="row"><span class="grow">${esc(x.msg)}</span>${canEdit() ? `<select data-numj="${esc(m.id)}|${x.n}" aria-label="Joueur du n° ${x.n}"><option value="">C’est…</option>${st.joueurs.map(j => `<option value="${esc(j.id)}">${esc(nomJ(j))}</option>`).join('')}</select>` : ''}${btnIgn(m, x, false)}</div></div>`).join('')}</div>`;
    else if (k === 'fp') { const x = L[0], cs = x.cands || [];
      h += `<div class="issue bad" style="margin-top:10px">${esc(x.msg)}</div>${cs.length ? `<p class="mut" style="margin:10px 0 4px">${cs.length} ballon${cs.length > 1 ? 's' : ''} gagné${cs.length > 1 ? 's' : ''} ${Object.values(m.roles || {}).includes('to') ? 'de type « Autre »' : 'sans type'} à revoir à la vidéo (faute offensive adverse ?). Touchez une ligne pour l’ouvrir.</p>${issuesHtml(m, cs.map(i => ({ k: 'fpCand', key: 'fpCand:' + i, i, msg: 'ballon gagné : faute offensive adverse ?' })))}` : ''}`;
    } else if (k === 'score') h += `<div class="issue bad" style="margin-top:10px">${L.map(x => esc(x.msg)).join('<br>')}<div class="row" style="margin-top:8px"><button class="mini" data-act="tab" data-k="events" data-id="${esc(m.id)}">Corriger dans les événements</button><button class="mini ghost" data-act="ecartOk" data-id="${esc(m.id)}">Accepter l’écart</button></div></div>`;
    else h += `<div style="margin-top:10px">${L.map(x => `<div class="issue bad"><div class="row"><span class="grow">${esc(x.msg)}</span>${k === 'csv' && canEdit() ? `<button class="mini" data-act="csvPour" data-id="${esc(m.id)}">Importer le CSV</button>` : ''}${btnIgn(m, x, false)}</div></div>`).join('')}${k === 'minutes' ? '<p class="mut" style="margin:6px 0 0">À corriger dans « Temps de jeu » ci-dessous.</p>' : k === 'absence' ? '<p class="mut" style="margin:6px 0 0">À préciser dans « Absences » ci-dessous.</p>' : ''}</div>`;
    h += `</div>`;
  }
  if (m.source !== 'excel') {
    const ids = m.presents?.length ? m.presents : Object.keys(m.stats.joueurs);
    const tot = ids.reduce((s, id) => s + (m.minutes?.[id] || 0), 0);
    const [b1, b2] = bornes(m);
    h += `<div class="card"><h3>Temps de jeu</h3><p class="mut">${m.minutesOK ? 'Minutes retenues dans le suivi.' : 'Minutes non retenues pour l’instant.'} Bornes acceptées : ${mmss(b1)} à ${mmss(b2)}.</p>
    ${m.minutes && Object.keys(m.minutes).length && !(m.minutesTotal >= b1 && m.minutesTotal <= b2) ? `<div class="row" style="margin-bottom:10px">${[['compter', 'Compter quand même'], ['ignorer', 'Ne pas compter']].map(([k, l]) => `<button class="mini ${m.minutesChoix === k ? '' : 'ghost'}" data-act="minChoixM" data-k="${k}" data-id="${esc(m.id)}">${l}</button>`).join('')}</div>` : ''}
    <div class="grid2">${ids.map(id => `<label class="row"><span class="grow">${esc(nomJ(jById(id)))}</span><input data-min="${esc(id)}" value="${m.minutes?.[id] != null ? mmss(m.minutes[id]) : ''}" placeholder="mm:ss" size="6"></label>`).join('')}</div>
    <div class="row" style="margin-top:10px"><span class="grow">Total saisi : <b id="mintot">${mmss(tot)}</b></span><button data-act="saveMin" data-id="${esc(m.id)}">Enregistrer ces minutes</button></div></div>`;
  }
  const abs = Object.entries(m.absences || {});
  if (abs.length) h += `<div class="card"><h3>Absences</h3>${abs.map(([id, a]) => absLine(m.id, id, a)).join('')}</div>`;
  if (ign.length) {
    h += `<details class="card ignorees"><summary style="cursor:pointer"><b>Tâches ignorées (${ign.length})</b></summary>`;
    for (const k of ORDRE_TACHE) {
      const L = ign.filter(x => x.k === k); if (!L.length) continue;
      const glob = st.cfg.ignTypes?.[k], loc = m.ignTypes?.[k];
      h += `<div class="row" style="align-items:center;margin:14px 0 6px"><b class="grow">${esc(TYPES_TACHE[k])} (${L.length})${glob ? ' <span class="mut">· ignoré sur tous les matchs</span>' : loc ? ' <span class="mut">· ignoré sur ce match</span>' : ''}</b>
        ${glob ? `<button class="mini ghost" data-act="ignTypeTous" data-k="${k}" data-on="0">Rétablir sur tous les matchs</button>` : `<button class="mini ghost" data-act="ignType" data-k="${k}" data-on="0" data-id="${esc(m.id)}">Tout rétablir sur ce match</button>`}</div>`;
      h += k === 'tir' || k === 'perteSansType' || k === 'deuxTypes' || k === 'sansJoueur' ? `<details><summary class="mut" style="cursor:pointer">Voir les lignes</summary>${issuesHtml(m, L, true)}</details>`
        : L.map(x => `<div class="issue ignoree"><div class="row"><span class="grow">${esc(x.msg)}</span>${btnIgn(m, x, true)}</div></div>`).join('');
    }
    h += `</details>`;
  }
  return h;
}
function absLine(mid, id, a) {
  if (!canEdit()) return `<div class="row" style="margin:6px 0"><span class="grow">${esc(nomJ(jById(id)))}</span><span class="mut">${esc(a.raison || 'raison non précisée')}${a.note ? ' · ' + esc(a.note) : ''}</span></div>`;
  return `<div class="row" style="margin:8px 0"><span class="grow">${esc(nomJ(jById(id)))}</span><select data-abs="${esc(mid)}|${esc(id)}"><option value="">Raison à préciser</option>${optsRaisons(a.raison)}</select><input data-absnote="${esc(mid)}|${esc(id)}" value="${esc(a.note || '')}" placeholder="Précision (facultatif)"></div>`;
}
// vidéo partielle : le CSV ne couvre qu'une partie du match (quart-temps filmés + précision libre) ; commun U18 et NM3
const QT_LIB = ['QT1', 'QT2', 'QT3', 'QT4', 'Prol.'];
const libPartiel = p => p ? `Vidéo partielle${p.qt?.length ? ' : ' + p.qt.map(q => QT_LIB[q - 1]).join(', ') : ''}${p.note ? ' · ' + p.note : ''}` : '';
function partielHtml(m, eq = 'U18') {
  const p = m.partiel, at = `data-id="${esc(m.id)}" data-eq="${eq}"`;
  return `<section class="grp" style="margin-top:16px"><h4><span>Vidéo du match</span><span>${p ? 'une partie du match' : 'tout le match'}</span></h4><div class="cmp-in">
   <p class="mut" style="margin:0 0 10px">Si le CSV ne couvre pas tout le match (vidéo incomplète), précisez la partie filmée : elle s’affiche sur le match${eq === 'U18' ? ', et l’écart de score avec la feuille n’est vérifié que sur les quart-temps filmés' : ''}.</p>
   <div class="row" style="align-items:center;gap:10px;flex-wrap:wrap"><span class="seg2">${[['0', 'Tout le match'], ['1', 'Une partie du match']].map(([k, l]) => `<button class="${(p ? '1' : '0') === k ? 'on' : ''}" data-act="partielOn" data-k="${k}" ${at}>${l}</button>`).join('')}</span>
   ${p ? `<span class="lab">Quart-temps filmés</span><span class="chips">${QT_LIB.map((l, i) => `<button class="chip ${p.qt?.includes(i + 1) ? 'on' : ''}" data-act="partielQt" data-q="${i + 1}" ${at}>${l}</button>`).join('')}</span>` : ''}</div>
   ${p ? `<label style="display:block;margin-top:10px">Précision (facultatif)<br><input data-partielnote ${at} value="${esc(p.note || '')}" placeholder="ex. du début du QT2 à 4:30 du QT3" style="width:100%;max-width:520px"></label>` : ''}</div></section>`;
}
function matchPartiel(d) { return d.eq === 'NM3' ? st.n3.matchs.find(x => x.id === d.id) : st.matchs.find(x => x.id === d.id); }
function savePartiel(m, eq) { if (eq === 'NM3') { const { stats, ...sauve } = m; ecrire('nm3_matchs/' + m.id, sauve); } else saveMatch(m); }
function infosHtml(m) {
  const c = compOf(m);
  return `<div class="card"><div class="row">
  <label>Compétition<br><select id="mi-comp"><option value="REG" ${c === 'REG' ? 'selected' : ''}>Championnat régional</option><option value="COUPE" ${c === 'COUPE' ? 'selected' : ''}>${esc(phN('COUPE'))}</option></select></label>
  <label>Phase<br><select id="mi-phase">${optsPh(m.phase)}</select></label><label>Journée / tour<br><input id="mi-code" list="codes2" value="${esc(m.code)}" size="6"><datalist id="codes2">${[...S.CODES, ...S.CODES_COUPE].map(x => `<option>${x}</option>`).join('')}</datalist></label>
  <label class="grow">Adversaire<br><input id="mi-adv" value="${esc(m.adversaire || '')}" style="width:100%"></label><label>Date<br><input id="mi-date" type="date" value="${esc(m.date || '')}"></label></div>
  ${m.source === 'excel' ? `<div class="row" style="margin-top:10px"><label>Points marqués<br><input id="mi-pts" type="number" value="${m.stats.equipe.pts}"></label><label>Points encaissés<br><input id="mi-adv-pts" type="number" value="${m.stats.equipe.ptsAdv}"></label></div>` : ''}
  <div class="row" style="margin-top:14px"><button data-act="saveInfos" data-id="${esc(m.id)}">Enregistrer</button><button class="ghost" data-act="delMatch" data-id="${esc(m.id)}">Supprimer le match</button></div></div>${m.source !== 'excel' ? partielHtml(m) : ''}${canEdit() ? joueursFeuilleHtml(m) : ''}`;
}
// joueurs inscrits sur le match : retirer un joueur qui n'a pas joué (feuille ou résumé erronés) → il passe dans les absences
function joueursFeuilleHtml(m) {
  const o = m.officiel || {}, numF = id => (o.joueurs || []).find(p => p.id === id)?.num ?? jById(id)?.num ?? '';
  const ids = [...(m.presents || [])].sort((a, b) => (+numF(a) || 99) - (+numF(b) || 99));
  if (!ids.length) return '';
  return `<section class="grp" style="margin-top:16px"><h4><span>Joueurs du match</span><span>${ids.length} joueur(s)</span></h4><div class="cmp-in"><p class="mut" style="margin:0 0 10px">Un joueur inscrit sur la feuille ou le résumé mais qui n’a pas joué : « N’a pas joué » le retire du match (temps de jeu, points, résumé) et le met dans les absences.</p>
    <div class="jf-l">${ids.map(id => `<div class="jf-i"><span class="num">${esc(numF(id))}</span><span class="grow">${esc(jById(id) ? nomJ(jById(id)) : id)}</span><button class="mini ghost" data-act="retirerJ" data-id="${esc(m.id)}" data-j="${esc(id)}">N’a pas joué</button></div>`).join('')}</div></div></section>`;
}
function retirerJoueur(m, id) {
  const s = m.stats?.joueurs?.[id];
  if (m.source === 'csv' && s && S.SUMK.some(k => (s[k] || 0) > 0)) return 'Ce joueur a des actions taguées dans le CSV : retirez d’abord ses tags dans l’éditeur.';
  m.presents = (m.presents || []).filter(x => x !== id);
  if (m.officiel?.joueurs) m.officiel = { ...m.officiel, joueurs: m.officiel.joueurs.filter(p => p.id !== id) };
  if (m.minutes && id in m.minutes) { m.minutes = { ...m.minutes }; delete m.minutes[id]; m.minutesTotal = Object.values(m.minutes).reduce((a, b) => a + (b || 0), 0); }
  if (m.pertesMan?.[id]) { m.pertesMan = { ...m.pertesMan }; delete m.pertesMan[id]; }
  if (m.corrTirs?.[id]) { m.corrTirs = { ...m.corrTirs }; delete m.corrTirs[id]; }
  m.absences = { ...(m.absences || {}), [id]: { raison: m.absences?.[id]?.raison || '' } };
  return '';
}
let tourVisuel = 0;
async function drawVisuelMatch(id) {
  const tour = ++tourVisuel;
  await polices(); const logos = await chargeLogos(); const fondMatch = await img('img/fond-match.jpg');
  if (tour !== tourVisuel) return; // un affichage plus récent a pris le relais
  const m = st.matchs.find(x => x.id === id); const cv = $('#cv-match'); if (!m || !cv) return;
  try {
  const joueurs = Object.entries(m.stats.joueurs).map(([jid, s]) => { const j = jById(jid); return { j, s, nom: j ? `${(j.prenom || '').split(' ')[0]} ${j.nom || ''}`.trim() : jid }; });
  const d = { m, joueurs, logos, cfg: { ...st.cfg, saison: saisonActive() }, adv: m.adversaire, fondMatch, sousTitre: `${compOf(m) === 'COUPE' ? phN('COUPE') : phN(m.phase)} · ${libCode(m)} · ${frDate(m.date)}` };
  d.objectifs = objectifsMatch(m); d.qtOff = qtObj('off'); d.qtDef = qtObj('def'); d.cibles = Object.fromEntries(OBJ_DEF.map(o => [o[1], [o[3], cibleObj(o[1])]]));
  drawMatch(cv.getContext('2d'), d);
  const cs = $('#cv-sys'); if (cs) drawSystemes(cs.getContext('2d'), { ...d, groupes: groupesSys() }, S);
  } catch (e) { console.error(e); toast('Visuel impossible à dessiner : ' + (e.message || e)); }
}

// ---------------- éditeur d'événements ----------------
// types de perte proposés même si le CSV du match n'en a aucune colonne (match tagué sans types) : ceux des réglages + ceux du match
const typesPerte = m => [...new Set([...Object.keys(m.roles || {}).filter(k => m.roles[k] === 'to'), ...Object.entries({ ...S.DEFAULT_ROLES, ...(st.cfg.roles || {}) }).filter(([, r]) => r === 'to').map(([t]) => t)])];
function ajouteCol(m, tag) { if ((m.cols || []).includes(tag)) return; m.cols = [...(m.cols || []), tag]; m.roles = { ...(m.roles || {}), [tag]: S.roleOf(tag, st.cfg, st.joueurs) }; }
const GROUPES = [['Résultat', r => ['r2m', 'r2r', 'r3m', 'r3r', 'perte'].includes(r)], ['Fautes et LF', r => r === 'faute' || /^lf/.test(r || '')], ['Joueurs', r => r?.startsWith('j:')], ['Passes et contres', r => ['pd', 'ct', 'num'].includes(r)], ['Types de perte', r => r === 'to'], ['Systèmes d’attaque', r => r === 'sysA'], ['Systèmes de défense', r => r === 'sysD'], ['Points 2e chance / vide', r => /^adv/.test(r || '')], ['Autres', r => r === 'ign' || !r]];
const BTN = { Attaque: S.BOUTONS_JEU, 'Défense': S.BOUTONS_JEU, Rebond: ['Off', 'Def', 'Off adv'] };
let evF = { c: '', b: '', j: '', t: '', g: '' }; // g : famille de tags (bouton de la légende)
// tags qui s'excluent : un seul résultat de tir par possession, un LF ne peut pas être marqué et raté, une seule valeur de 2e chance
const EXCLUS = [['r2m', 'r2r', 'r3m', 'r3r'], ['lf1m', 'lf1r'], ['lf2m', 'lf2r'], ['lf3m', 'lf3r'], ['adv0', 'adv1', 'adv2', 'adv3']];
const exclus = r => (EXCLUS.find(g => g.includes(r)) || []).filter(x => x !== r);
const catCls = c => ({ Attaque: 'att', 'Défense': 'def', Rebond: 'reb' }[c] || 'aut');
// couleurs du texte reprises des boutons Donkidunk (réussi en vert, raté en bleu)
function tagCls(t) {
  const r = S.roleOf(t, st.cfg, st.joueurs) || '';
  if (r.startsWith('j:')) return 't-j'; if (/^(r2m|r3m)$/.test(r)) return 't-ok'; if (/^(r2r|r3r)$/.test(r)) return 't-rate'; if (/^lf\dm$/.test(r)) return 't-lfok'; if (/^lf\dr$/.test(r)) return 't-lfrate';
  if (r === 'perte') return 't-perte'; if (r === 'to') return 't-to'; if (r === 'faute') return 't-faute'; if (r === 'pd' || r === 'ct') return 't-pc'; if (r === 'num') return 't-num';
  if (r === 'sysD') return 't-sysd'; if (r === 'sysA') return ['Côté', 'Fond'].includes(t) ? 't-sysj' : 't-sys'; if (r.startsWith('adv')) return 't-adv'; if (r === 'ign') return 't-ign'; return '';
}
const btnCls = (c, b) => c === 'Rebond' ? (b === 'Def' ? 'b-def' : b === 'Off adv' ? 'b-adv' : '') : '';
function evEditor(m, draft) {
  const z = $('#evzone'); if (!z || !m) return;
  const role = t => S.propre(m.roles, t) ?? S.roleOf(t, st.cfg, st.joueurs);
  const presents = new Set(m.events.flatMap(e => e.t));
  const tagsDe = fn => m.cols.filter(t => presents.has(t) && fn(role(t)));
  const estJ = r => r?.startsWith('j:');
  const boutons = evF.c ? BTN[evF.c] : [...new Set(m.events.map(e => e.b))];
  if (evF.b && !boutons.includes(evF.b)) evF.b = '';
  // actions à traiter (tirs à vérifier, pertes sans type, actions sans joueur) : bouton « À traiter » ou raccourci depuis l'onglet À traiter
  const TL = TACHES_EV, aT = aTraiter(m).filter(x => TL.includes(x.k)), motif = {};
  for (const x of aT) (motif[x.i] = motif[x.i] || []).push(x.k);
  const tache = evF.k && evF.km === m.id ? new Set(aT.filter(x => evF.k === 'tout' || x.k === evF.k).map(x => x.i)) : null;
  const list = m.events.map((e, i) => ({ e, i })).filter(({ e, i }) => (!tache || tache.has(i)) && (!evF.c || e.c === evF.c) && (!evF.b || e.b === evF.b) && (!evF.j || e.t.includes(evF.j)) && (!evF.t || e.t.includes(evF.t)) && (!evF.g || e.t.some(t => tagCls(t) === evF.g)));
  const opt = (v, cur, lab = v) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(lab)}</option>`;
  const groupesTags = GROUPES.filter(([g]) => g !== 'Joueurs').map(([g, fn]) => { const ts = tagsDe(fn); return ts.length ? `<optgroup label="${esc(g)}">${ts.map(t => opt(t, evF.t)).join('')}</optgroup>` : ''; }).join('');
  const actif = evF.c || evF.b || evF.j || evF.t || evF.g || tache;
  z.innerHTML = `<div class="card"><div class="row filtres-ev">
    <label>Catégorie<br><select id="evf-c"><option value="">Toutes</option>${Object.keys(BTN).map(c => opt(c, evF.c)).join('')}</select></label>
    <label>Bouton<br><select id="evf-b"><option value="">Tous</option>${boutons.map(b => opt(b, evF.b)).join('')}</select></label>
    <label>Joueur<br><select id="evf-j"><option value="">Tous</option>${tagsDe(estJ).map(t => opt(t, evF.j)).join('')}</select></label>
    <label>Tag<br><select id="evf-t"><option value="">Tous</option>${groupesTags}</select></label>
    ${actif ? '<button class="ghost" id="evf-x">Effacer les filtres</button>' : ''}<span class="grow"></span>${canEdit() && (Object.keys(motif).length || tache) ? `<button class="${tache ? '' : 'ghost'}" id="evf-a">À traiter (${Object.keys(motif).length})</button>` : ''}${peutEv() ? `<button class="ghost" data-act="evAdd" data-draft="${draft ? 1 : ''}">Ajouter</button>` : ''}</div>
  ${tache ? `<div class="issue" style="margin:0 0 10px"><b>À traiter : ${evF.k === 'tout' ? TL.filter(k => aT.some(x => x.k === k)).map(k => esc(TYPES_TACHE[k])).join(', ') || 'rien' : esc(TYPES_TACHE[evF.k] || evF.k)}</b> · ${list.length} restante(s). Touchez une ligne pour la corriger ; une fois corrigée, elle disparaît de cette liste. <button class="mini ghost" id="evf-k">Voir tous les événements</button></div>` : ''}
  <p class="mut">${list.length} événement(s)${actif ? ' sur ' + m.events.length : ''}. ${peutEv() ? 'Touchez une ligne pour la modifier ' : ''}(numéro = ligne du CSV).</p>
  <div class="legende leg-f"><span class="lab">Filtrer par tag :</span>${[['t-ok', 'Tir réussi'], ['t-rate', 'Tir raté'], ['t-lfok', 'LF réussi'], ['t-lfrate', 'LF raté'], ['t-perte', 'Perte de balle'], ['t-to', 'Type de perte'], ['t-faute', 'Faute'], ['t-j', 'Joueur'], ...(aPC([m]) ? [['t-pc', 'Passe, contre']] : []), ['t-sys', 'Système'], ['t-sysd', 'Défense 1-3-1'], ['t-adv', 'Rebond off adv']].map(([k, l]) => `<button type="button" class="tag ${k}${evF.g === k ? ' on' : evF.g ? ' off' : ''}" data-evg="${k}" aria-pressed="${evF.g === k}">${l}</button>`).join('')}</div>
  <div class="scroll"><table class="ev"><thead><tr><th>Ligne</th><th>Catégorie</th><th>Bouton</th><th>Tags</th></tr></thead><tbody>${list.map(({ e, i }) => `<tr data-ev="${i}" data-draft="${draft ? 1 : ''}" class="r-${catCls(e.c)}" style="cursor:${peutEv() ? 'pointer' : 'default'}"><td>${i + 2}</td><td><span class="cat c-${catCls(e.c)}">${esc(e.c)}</span></td><td><span class="btn-ev ${btnCls(e.c, e.b)}">${esc(e.b)}</span></td><td>${e.t.map(t => `<span class="tag ${tagCls(t)}">${esc(t)}</span>`).join('')}${tache && motif[i] ? ` <span class="a-trait">${motif[i].map(k => esc(TYPES_TACHE[k])).join(' · ')}</span>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
  for (const k of ['c', 'b', 'j', 't']) $('#evf-' + k).onchange = ev => { evF[k] = ev.target.value; evEditor(m, draft); };
  const x = $('#evf-x'); if (x) x.onclick = () => { evF = { c: '', b: '', j: '', t: '', g: '' }; evEditor(m, draft); };
  const xk = $('#evf-k'); if (xk) xk.onclick = () => { evF.k = ''; evEditor(m, draft); };
  const xa = $('#evf-a'); if (xa) xa.onclick = () => { if (tache) evF.k = ''; else { evF = { c: '', b: '', j: '', t: '', g: '', k: 'tout', km: m.id }; } evEditor(m, draft); };
  z.querySelectorAll('[data-evg]').forEach(b => b.onclick = () => { evF.g = evF.g === b.dataset.evg ? '' : b.dataset.evg; evEditor(m, draft); });
}
function openEvent(m, i, draft) {
  if (!peutEv()) return; // consultation seulement (droit « Corriger les événements »)
  const isNew = i < 0; const e = isNew ? { c: 'Attaque', b: 'Jeu placé', t: [] } : clone(m.events[i]);
  const dlg = $('#dlg');
  const draw = () => {
    dlg.innerHTML = `<h3>${isNew ? 'Nouvel événement' : 'Ligne ' + (i + 2)}</h3>
    <div class="row" style="margin:10px 0"><select id="ev-c">${Object.keys(BTN).map(c => `<option ${e.c === c ? 'selected' : ''}>${c}</option>`).join('')}</select><select id="ev-b">${BTN[e.c].map(b => `<option ${e.b === b ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
    ${GROUPES.map(([g, fn]) => { const cs = g === 'Types de perte' ? [...m.cols.filter(c => fn(m.roles[c])), ...typesPerte(m).filter(t => !m.cols.includes(t))] : m.cols.filter(c => fn(m.roles[c])); return cs.length ? `<p class="lab" style="margin:12px 0 4px">${g}</p><div class="chips">${cs.map(c => `<button class="chip ${e.t.includes(c) ? 'on' : ''}" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''; }).join('')}
    <div class="row" style="margin-top:16px"><button id="ev-ok">Valider</button><button class="ghost" id="ev-x">Annuler</button>${isNew ? '' : '<button class="noir" id="ev-del">Supprimer</button>'}</div>`;
    dlg.querySelector('#ev-c').onchange = x => { e.c = x.target.value; e.b = BTN[e.c][0]; draw(); };
    dlg.querySelector('#ev-b').onchange = x => { e.b = x.target.value; };
    dlg.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { const c = b.dataset.chip; if (e.t.includes(c)) e.t = e.t.filter(x => x !== c); else { const rc = m.roles[c] || S.roleOf(c, st.cfg, st.joueurs), ex = exclus(rc); e.t = [...e.t.filter(x => !ex.includes(m.roles[x] || S.roleOf(x, st.cfg, st.joueurs))), c]; } dlg.querySelectorAll('[data-chip]').forEach(x => x.classList.toggle('on', e.t.includes(x.dataset.chip))); });
    dlg.querySelector('#ev-x').onclick = () => dlg.close();
    dlg.querySelector('#ev-ok').onclick = () => { for (const x of e.t) ajouteCol(m, x); e.t = m.cols.filter(c => e.t.includes(c)); for (const g of EXCLUS) { const pris = e.t.filter(x => g.includes(m.roles[x])); if (pris.length > 1) { toast('Deux résultats contraires : gardez-en un seul'); return; } } if (isNew) m.events.push(e); else m.events[i] = e; dlg.close(); commit(m, draft); };
    const d = dlg.querySelector('#ev-del'); if (d) d.onclick = () => { m.events.splice(i, 1); dlg.close(); commit(m, draft); };
  };
  draw(); dlg.showModal();
}
function commit(m, draft) { if (!draft) { saveMatch(m); toast('Match mis à jour'); } render(); if (draft) setTimeout(() => evEditor(m, true), 0); }

// ---------------- périodes (phases, coupe, saison) ----------------
// sélection faite de phases entières (2 ou plus) : renvoie ces phases, sinon null
function comboPhases(ps, ids) {
  const simples = ps.filter(p => !['SAISON', 'CHAMP'].includes(p.k)); if (!ids.length) return null;
  const pris = simples.filter(p => p.ms.length && p.ms.every(m => ids.includes(m.id)));
  const n = pris.reduce((a, p) => a + p.ms.length, 0);
  return pris.length >= 2 && n === ids.length ? pris : pris.length === 1 && n === ids.length ? pris : null;
}
// périodes d'une saison quelconque (comparaisons entre saisons)
function periodesS(sa) {
  if (sa === saisonActive()) return periodes();
  const ms = msSaison(sa), cs = cfgS(false, sa), L = Array.isArray(cs.phasesListe) && cs.phasesListe.length ? cs.phasesListe : PH_LISTE, out = [];
  for (const p of L) if (ms.some(m => compOf(m) === 'REG' && m.phase === p)) out.push({ k: p, lab: phN(p, sa), ms: ms.filter(m => compOf(m) === 'REG' && m.phase === p) });
  if (ms.some(m => compOf(m) === 'COUPE')) out.push({ k: 'COUPE', lab: phN('COUPE', sa), ms: ms.filter(m => compOf(m) === 'COUPE') });
  if (ms.some(m => compOf(m) === 'COUPE') && ms.some(m => compOf(m) === 'REG')) out.push({ k: 'CHAMP', lab: phN('CHAMP', sa), ms: ms.filter(m => compOf(m) === 'REG') });
  if (ms.length) out.push({ k: 'SAISON', lab: 'Toute la saison', ms });
  return out;
}
function periodes() {
  const ms = filtre(st.matchs); const out = [];
  for (const p of S.PHASES) if (ms.some(m => compOf(m) === 'REG' && m.phase === p)) out.push({ k: p, lab: phN(p), ms: ms.filter(m => compOf(m) === 'REG' && m.phase === p) });
  if (ms.some(m => compOf(m) === 'COUPE')) out.push({ k: 'COUPE', lab: phN('COUPE'), ms: ms.filter(m => compOf(m) === 'COUPE') });
  // championnat sur toutes les phases, sans la coupe : seulement s'il y a les deux
  if (ms.some(m => compOf(m) === 'COUPE') && ms.some(m => compOf(m) === 'REG')) out.push({ k: 'CHAMP', lab: phN('CHAMP'), ms: ms.filter(m => compOf(m) === 'REG') });
  if (ms.length) out.push({ k: 'SAISON', lab: 'Toute la saison', ms });
  return out;
}
const libComp = p => p?.k === 'COUPE' ? phN('COUPE') : p?.k === 'SAISON' && p.ms.some(m => compOf(m) === 'COUPE') ? 'Championnat régional + ' + phA('COUPE') : 'Championnat régional';

// ---------------- onglet Analyse (match : ms = [m] ; saison : les matchs de la période) ----------------
const K_TIR = ['m2', 'a2', 'm3', 'a3', 'lfm', 'lfa', 'pb'];
// totaux des matchs où tous les tirs tentés sont connus (z), et de ceux où les passes sont aussi taguées (np)
function basesAna(L) {
  const Z = () => ({ ...Object.fromEntries(K_TIR.map(k => [k, 0])), pd: null }), z = Z(), np = Z(); let n = 0, nP = 0;
  for (const s of L) { if (!s || K_TIR.some(k => s[k] == null)) continue; n++; for (const k of K_TIR) z[k] += s[k]; if (s.pd != null) { nP++; for (const k of K_TIR) np[k] += s[k]; np.pd = (np.pd || 0) + s.pd; } }
  return { z: n ? z : null, np, n, nP };
}
function analyseU18(ms, m1) {
  const E = ms.map(m => m.stats?.equipe).filter(Boolean), B = basesAna(E), n = E.length, tel = TELV(), vA = tel && st.tab.anaV === 'j' ? 'j' : 'e';
  if (!B.n) return '<p class="mut">Pas de tirs tentés sur ' + (m1 ? 'ce match' : 'cette période') + ' : l’analyse demande le CSV Donkidunk.</p>';
  const nb = x => !m1 && x && x < n ? `sur ${x} match${x > 1 ? 's' : ''}` : '';
  let h = tel ? `<div class="seg2 t-seg">${[['e', 'Équipe'], ['j', 'Joueurs']].map(([k, l]) => `<button class="${vA === k ? 'on' : ''}" data-act="ptab" data-v="anaV" data-k="${k}">${l}</button>`).join('')}</div>` : '';
  if (!tel || vA === 'e') {
    // adversaire : ses tirs notés dans nos actions de défense
    const D = ms.flatMap(m => Object.values(m.stats?.formes?.def || {})), a = D.length ? D.reduce((o, f) => { for (const k of ['m2', 'a2', 'm3', 'a3', 'lfm', 'lfa']) o[k] += f[k] || 0; return o; }, { m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0, pb: null, pd: null }) : null;
    const nD = ms.filter(m => Object.keys(m.stats?.formes?.def || {}).length).length;
    const R = [0, 0, 0, 0], T = [0, 0, 0, 0]; for (const e of E) { const o = S.denRO(e), d = S.denRD(e), okO = o && e.ro != null, okD = d && e.rd != null; if (okO) { R[0] += e.ro; R[1] += o; } if (okD) { R[2] += e.rd; R[3] += d; } if (okO && okD) [e.ro, o, e.rd, d].forEach((x, i) => { T[i] += x; }); }
    const g = S.aggEquipe(ms), P = E.filter(e => e.poss && e.bg != null), pd = P.reduce((x, e) => x + (e.possDef || e.poss), 0);
    h += ANA.equipe({ n: B.z, np: B.nP ? B.np : null, a, reb: { ...ANA.rebonds(...R), trr: ANA.rebonds(...T).trr }, off: g.rendOff, def: g.rendDef, pbp: g.pbPoss, pbpA: pd ? P.reduce((x, e) => x + e.bg, 0) / pd : null,
      win: m1 ? null : ANA.winRatio(g.pts, g.ptsAdv), noteTirs: [nb(B.n), !m1 && a && nD !== B.n ? `adversaire : sur ${nD} match${nD > 1 ? 's' : ''} (ses tirs ne sont notés que dans les matchs importés du CSV Donkidunk)` : ''].filter(Boolean).join(' · '), notePasses: nb(B.nP) });
  }
  if (!tel || vA === 'j') {
    const L = st.joueurs.map(j => { const l = ms.map(m => m.stats?.joueurs?.[j.id]).filter(S.aJoue), b = basesAna(l); if (!b.n) return null;
      const moy = k => { const v = l.map(s => s[k]).filter(x => x != null); return [v.length ? v.reduce((x, y) => x + y, 0) / v.length : null, v.length]; }, [er, ner] = moy('er'), [ev] = moy(S.MODE.er ? 'evb' : 'ev');
      return { nom: tel ? nomCourt(j) : nomJ(j), lien: '#j-' + j.id, z: b.z, np: b.nP ? b.np : null, moy: b.n, ev, er, ner: !m1 && ner < l.length ? ner : 0, min: 3 * Math.max(1, Math.ceil(b.n / 2)), t: ev ?? er ?? -99 }; }).filter(Boolean);
    if (tel) L.sort((x, y) => y.t - x.t);
    const mE = k => { const v = E.map(e => e[k]).filter(x => x != null); return [v.length ? v.reduce((x, y) => x + y, 0) / v.length : null, v.length]; }, [er, ner] = mE('er');
    h += ANA.tableau('Joueurs', L, { moy: !m1, vue: st.tab.anaC, act: k => `data-act="ptab" data-v="anaC" data-k="${k}"`, sans: ['off', 'poss'], minTxt: m1 ? 'au moins 3' : 'au moins 3 par tranche de 2 matchs', sous: m1 ? '' : 'moyennes par match, % sur la période',
      total: { z: B.z, np: B.nP ? B.np : null, moy: B.n, ev: mE(S.MODE.er ? 'evb' : 'ev')[0], er, ner: !m1 && ner < n ? ner : 0 } });
  }
  return h.replace(/Éval/g, '&Eacute;val'); // les deux notes ont chacune leur colonne ici : « Éval » n'y est pas remplacé par « Eff »
}

// ---------------- vue : saison ----------------
// mêmes sous-onglets et mêmes visuels que la page d'un match, en moyennes par match sur la période choisie
function objPeriode(ms) {
  const ok = ms.filter(m => m.stats?.equipe), E = S.aggEquipe(ok);
  // objectifs en % : total de la période (réussis ÷ tentés, rebonds ÷ rebonds possibles), comme le % affiché, pas la moyenne des % de chaque match
  const PC = { lfp: E.tot.lfa ? 100 * E.tot.lfm / E.tot.lfa : null, rd: E.rdPct != null ? 100 * E.rdPct : null, ro: E.roPct != null ? 100 * E.roPct : null };
  return OBJ_DEF.map(([g, k, lab, sens, , pc]) => {
    const r = ok.map(m => objectifsMatch(m).find(o => o.k === k)).filter(o => o.ok != null);
    const c = cibleObj(k), moy = !r.length ? null : pc ? PC[k] ?? null : r.reduce((a, o) => a + o.v, 0) / r.length;
    const okM = moy == null ? null : sens === 'min' ? moy >= c : moy <= c, { fin, ecart } = ecartObj(moy, c, pc, 1);
    return { g, k, lab, sens, pc, c, v: moy, ok: okM, n: r.filter(o => o.ok).length, t: r.length, fin, ecart };
  });
}
// marque d'objectif sur la période : pastille selon la moyenne, écart de la moyenne, matchs où l'objectif a été atteint
const marqueObjP = o => !o || !o.t ? '' : `<span class="om omp ${o.ok ? 'ok' : 'ko'}" title="${o.pc ? 'Période' : 'Moyenne'} ${fmtObj(o.v, o.pc, o.fin)} · objectif atteint dans ${o.n} match(s) sur ${o.t}"><i></i>${o.sens === 'min' ? '≥' : '≤'} ${o.c}${o.pc ? ' %' : ''}${o.ecart ? ` · <b>${o.ecart}</b>` : ''}<em>· ${o.n}/${o.t} matchs</em></span>`;
const moyQT = ms => { const qs = ms.map(m => m.officiel?.qt).filter(q => q?.length); if (!qs.length) return null; return [0, 1, 2, 3].map(i => { const l = qs.map(q => q[i]).filter(Boolean); return l.length ? { n: l.reduce((a, q) => a + q.n, 0) / l.length, e: l.reduce((a, q) => a + q.e, 0) / l.length, k: l.length } : null; }); };
function vSaison() {
  if (TELV()) return vSaisonTel();
  const ps = periodes(); if (!ps.length) return `<div class="card"><p>Aucun match importé pour l’instant.</p></div>`;
  const cur = ps.find(p => p.k === st.tab.saison) || ps[ps.length - 1];
  const regPs = ps.filter(p => S.PHASES.includes(p.k)); const prev = S.PHASES.includes(cur.k) ? regPs[regPs.indexOf(cur) - 1] : null;
  const ms = cur.ms.slice().sort(S.tri), e = S.aggEquipe(ms);
  const vue = ['synthese', 'joueurs', 'analyse', 'formes', 'pertes', 'qt'].includes(st.tab.saisonV) ? st.tab.saisonV : 'synthese';
  const qt = moyQT(ms);
  let h = `<div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">${esc(libComp(cur))} · ${e.n} match(s)${vue === 'synthese' || modeMT() === 'moy' ? ' · moyennes par match' : ' · totaux'}</span><h2>${esc(cur.lab)}</h2>
   ${qt ? `<div class="row" style="gap:6px;margin-top:6px">${qt.map((q, i) => q ? `<span class="qt qt2" title="Moyenne sur ${q.k} match(s)"><span class="qh qa ${q.n >= qtObj('off') ? 'qok' : 'qko'}"><i>QT${i + 1}</i><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${n1(q.n)}</b></span><span class="qh qd ${q.e <= qtObj('def') ? 'qok' : 'qko'}">-<b>${n1(q.e)}</b></span></span>` : '').join('')}</div>` : ''}</div>
   <div class="score" style="text-align:right"><span style="color:${e.v >= e.d ? '#7fe0a4' : '#ff8a8f'}">${e.v}V</span> - ${e.d}D<small style="display:block;font:500 15px 'Sans';letter-spacing:.04em;color:#ccc">${n1(e.pts)} - ${n1(e.ptsAdv)} en moyenne</small></div></div>
  <div class="tabs per">${ps.map(p => `<button class="${p === cur ? 'on' : ''}" data-act="ptab" data-v="saison" data-k="${esc(p.k)}">${esc(p.lab)}</button>`).join('')}</div>
  <div class="tabs">${[['synthese', 'Synthèse'], ['joueurs', 'Joueurs'], ['analyse', 'Analyse'], ['formes', 'Formes de jeu'], ['pertes', 'Pertes de balle'], ['qt', 'Quart-temps']].map(([k, l]) => `<button class="${k === vue ? 'on' : ''}" data-act="ptab" data-v="saisonV" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (vue === 'synthese') h += synthSaison(ms, e, prev);
  if (vue === 'joueurs') h += joueursSaison(ms, prev?.ms);
  if (vue === 'analyse') h += analyseU18(ms);
  if (vue === 'formes') h += formesSaison(ms);
  if (vue === 'pertes') h += pertesSaison(ms, e);
  if (vue === 'qt') h += qtSaison(ms);
  return h;
}
// Cœur de perf de la période : les 11 objectifs rangés par famille (moyenne, écart, matchs où l'objectif est atteint)
// objectifs mesurés de la période (mes) et familles d'objectifs (G), pour l'ordinateur et le téléphone
const coeurGroupes = L => ({ mes: L.filter(o => o.t), G: [...new Set(L.map(o => o.g))] });
function coeurPerf(L) {
  const { mes, G } = coeurGroupes(L); if (!mes.length) return '';
  const lig = o => !o.t ? '' : `<div class="cp-l ${o.ok ? 'ok' : 'ko'}"><i></i><span class="cp-n">${esc(o.lab)}</span><b>${fmtObj(o.v, o.pc, Math.max(1, o.fin))}</b><em>${o.sens === 'min' ? '≥' : '≤'} ${o.c}${o.pc ? ' %' : ''} · ${esc(o.ecart.replace(' pts', ''))}</em><small>${o.n}/${o.t} matchs<u><s style="width:${Math.round(100 * o.n / o.t)}%"></s></u></small></div>`;
  if (TELV()) return ''; // téléphone : déjà affiché juste au-dessus
  return `<section class="grp cp"><h4><span>Cœur de perf</span><span>${mes.filter(o => o.ok).length} / ${mes.length} atteints en moyenne</span></h4><div class="cp-g">${G.map(g => { const l = L.filter(o => o.g === g && o.t); return `<div class="cp-f"><p class="cp-t"><span>${esc(g)}</span><b>${l.filter(o => o.ok).length} / ${l.length}</b></p>${l.map(lig).join('')}</div>`; }).join('')}</div></section>`;
}
// ===== Quart-temps de la période : objectifs par quart-temps (marqués ≥ cible, encaissés ≤ cible), carton par carton
// matchs avec les scores par quart-temps et, par quart-temps (Q) et au total (T) : quart-temps joués (t), objectif offensif (o),
// défensif (d), les deux (od), aucun (rien), gagnés (g), points marqués (n) et encaissés (e) ; null si aucun match (ordinateur et téléphone)
function aggQT(ms) {
  const L = ms.filter(m => m.officiel?.qt?.some(Boolean)).sort(S.tri), oO = qtObj('off'), oD = qtObj('def');
  if (!L.length) return null;
  const Z = () => ({ t: 0, o: 0, d: 0, od: 0, rien: 0, n: 0, e: 0, g: 0 }), Q = [0, 1, 2, 3].map(Z), T = Z();
  for (const m of L) m.officiel.qt.forEach((q, i) => { if (!q || i > 3) return; const o = q.n >= oO, d = q.e <= oD;
    for (const x of [Q[i], T]) { x.t++; x.n += q.n; x.e += q.e; if (o) x.o++; if (d) x.d++; if (o && d) x.od++; if (!o && !d) x.rien++; if (q.n > q.e) x.g++; } });
  return { L, oO, oD, Q, T };
}
const pcQT = (a, b) => b ? Math.round(100 * a / b) : 0;
function qtSaison(ms) {
  const A = aggQT(ms); if (!A) return '<p class="mut">Aucun match avec les scores par quart-temps sur cette période.</p>';
  const { L, oO, oD, Q, T } = A, pc = pcQT;
  const barre = (a, b, cl) => `<div class="qs-b"><b>${a}<small>/${b}</small></b><span class="qs-g"><s class="${cl}" style="width:${pc(a, b)}%"></s></span><em>${pc(a, b)} %</em></div>`;
  const carte = (lab, a, b, cl, sous) => `<div class="qs-c ${cl}"><span>${lab}</span><b>${a}<small> / ${b}</small></b><em>${pc(a, b)} % des quart-temps</em>${sous ? `<small>${sous}</small>` : ''}</div>`;
  const best = (k, inv) => { const v = Q.map(q => q.t ? q[k] / q.t : null), ok = v.filter(x => x != null); const mx = inv ? Math.min(...ok) : Math.max(...ok); return v.indexOf(mx); };
  let h = `<section class="grp"><h4><span>Quart-temps · objectifs</span><span>${L.length} match(s) · ${T.t} quart-temps · marqués ≥ ${oO}, encaissés ≤ ${oD}</span></h4><div class="qs-cartes">
    ${carte('Objectif offensif atteint', T.o, T.t, 'ok', `marqués ≥ ${oO} · meilleur : QT${best('o') + 1}`)}${carte('Objectif défensif atteint', T.d, T.t, 'ok', `encaissés ≤ ${oD} · meilleur : QT${best('d') + 1}`)}${carte('Les deux atteints', T.od, T.t, 'ok2')}${carte('Aucun des deux', T.rien, T.t, 'ko')}${carte('Quart-temps gagnés', T.g, T.t, 'gn', `${n1(T.n / T.t)} - ${n1(T.e / T.t)} en moyenne`)}</div></section>`;
  h += `<section class="grp"><h4><span>Quart-temps par quart-temps</span><span>nombre de matchs où l'objectif est atteint</span></h4><div class="deco plat scroll"><table class="qs-t"><thead><tr><th class="g">Quart-temps</th><th>Objectif offensif</th><th>Objectif défensif</th><th>Les deux</th><th>Aucun</th><th>Moyenne</th><th>Gagnés</th></tr></thead><tbody>${Q.map((q, i) => q.t ? `<tr><td class="nom">QT${i + 1}</td><td>${barre(q.o, q.t, 'ok')}</td><td>${barre(q.d, q.t, 'ok')}</td><td>${barre(q.od, q.t, 'ok')}</td><td>${barre(q.rien, q.t, 'ko')}</td><td><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${n1(q.n / q.t)}</b> - ${n1(q.e / q.t)}</td><td>${q.g} / ${q.t}</td></tr>` : '').join('')}<tr class="tot"><td class="nom">Total</td><td>${barre(T.o, T.t, 'ok')}</td><td>${barre(T.d, T.t, 'ok')}</td><td>${barre(T.od, T.t, 'ok')}</td><td>${barre(T.rien, T.t, 'ko')}</td><td>${n1(T.n / T.t)} - ${n1(T.e / T.t)}</td><td>${T.g} / ${T.t}</td></tr></tbody></table></div></section>`;
  const pil = (q, i) => q ? `<span class="qt qt2 qtl"><span class="qh qa ${q.n >= oO ? 'qok' : 'qko'}"><i>QT${i + 1}</i><b class="${q.n > q.e ? 'g' : q.n < q.e ? 'p' : ''}">${q.n}</b></span><span class="qh qd ${q.e <= oD ? 'qok' : 'qko'}">-<b>${q.e}</b></span></span>` : '<span class="qt qtl qt-vide">–</span>';
  h += `<section class="grp"><h4><span>Match par match</span><span>chaque moitié de carton : bleu objectif atteint, orange raté</span></h4><div class="deco plat scroll"><table class="qs-m"><thead><tr><th class="g">Match</th><th>Score</th><th class="g">Quart-temps</th><th>Offensif</th><th>Défensif</th></tr></thead><tbody>${L.map(m => { const q = m.officiel.qt.slice(0, 4), e = m.stats.equipe, no = q.filter(x => x && x.n >= oO).length, nd = q.filter(x => x && x.e <= oD).length, nq = q.filter(Boolean).length;
    return `<tr><td class="nom"><a href="#m-${esc(m.id)}">${esc(libCode(m))} · ${esc(m.adversaire || '')}</a><small>${esc(frDate(m.date))}</small></td><td><b class="${e.pts > e.ptsAdv ? 'g' : e.pts < e.ptsAdv ? 'p' : ''}">${e.pts > e.ptsAdv ? 'V' : e.pts < e.ptsAdv ? 'D' : 'N'} ${e.pts} - ${e.ptsAdv}</b></td><td class="qs-p">${[0, 1, 2, 3].map(i => pil(q[i], i)).join('')}</td><td>${no} / ${nq}</td><td>${nd} / ${nq}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  return h + `<p class="mut leg-ext">Objectifs par quart-temps (Réglages > Cœur de perf) : offensif = points marqués ≥ ${oO}, défensif = points encaissés ≤ ${oD}. Chiffre vert : quart-temps gagné, rouge : perdu.</p>`;
}
function synthSaison(ms, e, prev) {
  const ep = prev ? S.aggEquipe(prev.ms) : null;
  const pr = (a, b, inv) => { const p = S.progression(a, b); if (p == null) return ''; const good = inv ? p < 0 : p > 0; return `<span class="${good ? 'ok' : 'bad'}">${p > 0 ? '+' : ''}${Math.round(p * 100)} % vs ${prev.k}</span>`; };
  const L = objPeriode(ms), ob = Object.fromEntries(L.map(o => [o.k, marqueObjP(o)])), mes = L.filter(o => o.t);
  ob.total = `cœur de perf ${mes.filter(o => o.ok).length} / ${mes.length} en moyenne`;
  const msJ = ms.filter(m => valeursObj(m).jro != null), jro = msJ.map(m => valeursObj(m).jro), refJRo = msJ.length ? msJ.reduce((a, m) => a + S.ptsRend(m.stats.equipe), 0) / msJ.length : null;
  const p100 = st.tab.saiP100 === 'p100', P = e.p100 || {};
  let h = coeurPerf(L) + `<div class="row" style="align-items:center;gap:8px;margin:0 0 12px;flex-wrap:wrap"><span class="seg2">${[['moy', 'Moyennes par match'], ['p100', 'Pour 100 possessions']].map(([k, l]) => `<button class="${(p100 ? 'p100' : 'moy') === k ? 'on' : ''}" data-act="ptab" data-v="saiP100" data-k="${k}">${l}</button>`).join('')}</span>${p100 ? `<span class="mut">chaque stat de l’équipe pour 100 possessions (encaissés : pour 100 possessions adverses), sur les ${e.nPoss} match(s) dont les possessions sont connues ; pourcentages et rendements inchangés, sans pastilles d’objectifs</span>` : ''}</div>`;
  if (p100) { h += synthBlocs({
    pts: P.pts, ptsAdv: P.ptsAdv, ptsJR: P.ptsJR, ptsJRo: null, pts2c: P.pts2c, refJR: P.ptsAdvJR, ref2c: P.ptsAdv2c, poss: e.nPoss ? 100 : null, rendOff: e.rendOff, rendDef: e.rendDef,
    tirs: [['2 points', P.m2, P.a2, e.tot.a2 ? e.tot.m2 / e.tot.a2 : null], ['3 points', P.m3, P.a3, e.tot.a3 ? e.tot.m3 / e.tot.a3 : null], ['Lancers francs', P.lfm, P.lfa, e.tot.lfa ? e.tot.lfm / e.tot.lfa : null]],
    rd: P.rd, ro: P.ro, rdPct: e.rdPct, roPct: e.roPct, bg: P.bg, pb: P.pb, pbPoss: e.pbPoss, bgPb: e.bgPb, fp: P.fp, pd: P.pd, ct: P.ct, ev: P.ev
  }, n1, {}, { total: 'pour 100 possessions' }); return h; }
  h += synthBlocs({
    pts: e.pts, ptsAdv: e.ptsAdv, ptsJR: e.ptsJR, ptsJRo: jro.length ? jro.reduce((a, x) => a + x, 0) / jro.length : null, pts2c: e.pts2c, refJR: e.ptsAdvJR, ref2c: e.ptsAdv2c, refJRo, poss: e.poss, rendOff: e.rendOff, rendDef: e.rendDef,
    tirs: [['2 points', e.avg.m2, e.avg.a2, e.tot.a2 ? e.tot.m2 / e.tot.a2 : null], ['3 points', e.avg.m3, e.avg.a3, e.tot.a3 ? e.tot.m3 / e.tot.a3 : null], ['Lancers francs', e.avg.lfm, e.avg.lfa, e.tot.lfa ? e.tot.lfm / e.tot.lfa : null, 'lfa', 'lfp']],
    rd: e.avg.rd, ro: e.avg.ro, rdPct: e.rdPct, roPct: e.roPct, bg: e.avg.bg, pb: e.avg.pb, pbPoss: e.pbPoss, bgPb: e.bgPb, fp: e.avg.fp, pd: e.avg.pd, ct: e.avg.ct, ev: e.ev
  }, n1, ep ? { pts: pr(ep.pts, e.pts), ptsAdv: pr(ep.ptsAdv, e.ptsAdv, true), ptsJR: pr(ep.ptsJR, e.ptsJR, true), pts2c: pr(ep.pts2c, e.pts2c, true), rendOff: pr(ep.rendOff, e.rendOff), rendDef: pr(ep.rendDef, e.rendDef, true), bgPb: pr(ep.bgPb, e.bgPb), pb: pr(ep.avg.pb, e.avg.pb, true) && 'TO ' + pr(ep.avg.pb, e.avg.pb, true), bg: pr(ep.avg.bg, e.avg.bg) && 'BG ' + pr(ep.avg.bg, e.avg.bg), fp: pr(ep.avg.fp, e.avg.fp), ev: pr(ep.ev, e.ev) } : {}, ob);
  h += `<p class="mut leg-ext">Moyennes par match. Objectifs : <span class="xb obok">bleu</span> la moyenne atteint l’objectif, <span class="xb obko">orange</span> non ; l’écart est celui de la moyenne, suivi du nombre de matchs où l’objectif a été atteint.${prev ? ` Évolution = (moyenne ${esc(prev.k)} → moyenne actuelle) ÷ moyenne ${esc(prev.k)}.` : ''}</p>`;
  // les matchs de la période, avec leurs objectifs
  const lignes = ms.map(m => {
    const x = m.stats.equipe, Lm = objectifsMatch(m), nO = Lm.filter(o => o.ok).length, tO = Lm.filter(o => o.ok != null).length, q = m.officiel?.qt;
    return `<tr style="cursor:pointer" data-go="m-${esc(m.id)}"><td class="nom">${esc(libCode(m))} · ${esc(m.adversaire || '')}<small>${esc(frDate(m.date))}</small></td>
    <td class="big"><b class="${x.pts > x.ptsAdv ? 'ok' : x.pts < x.ptsAdv ? 'bad' : ''}">${x.pts > x.ptsAdv ? 'V' : x.pts < x.ptsAdv ? 'D' : 'N'}</b> ${x.pts} - ${x.ptsAdv}</td>
    <td>${q?.length ? `<span class="row" style="gap:4px;justify-content:center;flex-wrap:nowrap">${q.map((z, i) => z ? `<span class="qtm"><i>QT${i + 1}</i><b class="${z.n >= qtObj('off') ? 'qok' : 'qko'}">${z.n}</b>-<b class="${z.e <= qtObj('def') ? 'qok' : 'qko'}">${z.e}</b></span>` : '').join('')}</span>` : '<span class="mut">–</span>'}</td>
    <td>${tO ? xb(nO * 2 >= tO ? 'obok' : 'obko', `${nO} / ${tO}`, 'fr') : '–'}</td></tr>`;
  }).join('');
  h += `<section class="grp" style="margin-top:16px"><h4><span>Matchs de la période</span><span>${ms.length} match(s)</span></h4><div class="deco plat scroll"><table><thead><tr><th class="g">Match</th><th>Score</th><th>Quart-temps</th><th>Objectifs atteints</th></tr></thead><tbody>${lignes}</tbody></table></div></section>`;
  return h;
}
function tableJoueursSaison(ms, msPrev) {
  const mode = modeMT(true), tot = mode === 'tot', eff = mode === 'eff', base = baseEff(), MIN_EFF = 40 * 60; // classé en efficacité à partir de 40 min jouées
  const rows = st.joueurs.filter(j => retenu(j.id)).map(j => ({ j, id: j.id, a: S.aggJoueur(ms, j.id), p: msPrev ? S.aggJoueur(msPrev, j.id) : null, e: eff ? effJoueur(ms, j.id, base) : null })).filter(r => r.a.n).sort((x, y) => (x.j.num ?? 999) - (y.j.num ?? 999));
  // V : valeur affichée et classée (moyenne par match joué, total de la période, ou stat pour « base » minutes de jeu)
  const V = (r, k) => eff ? (k === 'sec' ? r.e.sec : r.e.v(k)) : k === 'pts' ? (tot ? r.a.pts * r.a.n : r.a.pts) : k === 'ev' ? (tot ? (r.a.ev ?? 0) * (r.a.nEv ?? r.a.n) : r.a.ev) : k === 'sec' ? (r.a.sec == null ? null : tot ? r.a.sec * r.a.nMin : r.a.sec) : tot ? r.a.tot[k] : r.a.avg[k];
  const nb = x => tot ? (x == null ? '–' : Math.round(x)) : n1(x);
  const mini = (r, k) => MIN_TIRS[k] * Math.max(1, Math.ceil(r.a.n / 2)); // tentatives minimum sur la période pour être classé au pourcentage
  const pc = (r, m, a, k) => pctMin(r.a.tot[m], r.a.tot[a], mini(r, k));
  const col = (f, sens) => { const cl = r => eff && r.e.sec < MIN_EFF ? null : f(r); const g = extremes(rows.map(cl), sens); return r => g(cl(r)); };
  const C = { mj: col(r => r.a.n, 1), min: eff ? () => '' : col(r => V(r, 'sec'), 1), pts: col(r => V(r, 'pts'), 1), p2: col(r => pc(r, 'm2', 'a2', 2), 1), p3: col(r => pc(r, 'm3', 'a3', 3), 1), lf: col(r => pc(r, 'lfm', 'lfa', 'lf'), 1),
    ro: col(r => V(r, 'ro'), 1), rd: col(r => V(r, 'rd'), 1), bg: col(r => V(r, 'bg'), 1), pb: col(r => V(r, 'pb'), -1), fp: col(r => V(r, 'fp'), 1), pd: col(r => V(r, 'pd'), 1), ct: col(r => V(r, 'ct'), 1), ev: col(r => V(r, 'ev'), 1) };
  // fautes commises : d'après la feuille de match (officiel), sur les matchs où elles sont connues
  const FT = id => { const v = ms.map(m => (m.officiel?.joueurs || []).find(x => x.id === id)?.fautes).filter(x => x != null); return v.length ? (tot ? v.reduce((a, b) => a + b, 0) : v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const avPC = aPC(ms), Vp = (r, k) => r.a.nk[k] ? V(r, k) : null;
  const evo = (a, b) => { const p = S.progression(a, b); return p == null ? '' : `<small class="${p > 0 ? 'ok' : 'bad'}">${p > 0 ? '+' : ''}${Math.round(p * 100)} %</small>`; };
  // moyennes par match joué : nombre de matchs de la moyenne quand la stat n'est pas connue sur tous ses matchs (ex. match sans CSV)
  const dv = (r, k) => { if (tot || eff) return ''; const x = k === 'ev' ? r.a.nEv : k === 'sec' ? r.a.nMin : r.a.nk[k]; return x > 0 && x < r.a.n ? ` <small class="mut" title="moyenne sur ${x} match${x > 1 ? 's' : ''}">(${x})</small>` : ''; };
  const tir = (r, m, a, cl) => `<td>${xb('', `${nb(V(r, m))}/${nb(V(r, a))}`, 'fr')}${dv(r, m)}</td><td class="pc2">${xb(cl, pctT(r.a.tot[m], r.a.tot[a]), 'fr')}</td>`;
  const e = S.aggEquipe(ms), t = e.tot, EQ = k => tot ? t[k] : eff ? (e.p100?.[k] ?? null) : e.avg[k]; // équipe en efficacité : pour 100 possessions
  // pastilles d'objectifs : toujours jugées sur la moyenne par match, et reportées telles quelles en totaux
  const oc = k => eff ? '' : objCls(k, { off: e.pts, lfa: e.avg.lfa, lfp: t.lfa ? 100 * t.lfm / t.lfa : null, bg: e.avg.bg, pb: e.avg.pb, fp: e.avg.fp }[k]);
  const tirE = (m, a) => `<td>${xb('', `${nb(EQ(m))}/${nb(EQ(a))}`, 'fr')}</td><td class="pc2">${xb('', pctT(t[m], t[a]), 'fr')}</td>`;
  const ptsE = tot ? e.pts * e.n : eff ? e.p100?.pts ?? null : e.pts, evE = tot ? (e.ev ?? 0) * (e.nEv ?? e.n) : eff ? e.p100?.ev ?? null : e.ev;
  const equipe = `<tr class="tot"><td></td><td class="nom">Équipe</td><td>${e.n}</td><td>–</td><td class="big">${xb(oc('off'), nb(ptsE))}</td>${tirE('m2', 'a2')}${tirE('m3', 'a3')}<td>${xb(oc('lfa'), `${nb(EQ('lfm'))}/${nb(EQ('lfa'))}`, 'fr')}</td><td class="pc2">${xb(oc('lfp'), pctT(t.lfm, t.lfa), 'fr')}</td><td>${nb(EQ('ro'))}</td><td>${nb(EQ('rd'))}</td>${avPC ? PDCT.map(k => `<td>${nb(e.nk[k] ? EQ(k) : null)}</td>`).join('') : ''}<td>${xb(oc('bg'), nb(EQ('bg')))}</td><td>${xb(oc('pb'), nb(EQ('pb')))}</td><td>${xb(oc('fp'), nb(EQ('fp')))}</td><td class="big">${nb(evE)}</td><td>${eff ? '–' : (() => { const v = ms.map(m => (m.officiel?.joueurs || []).reduce((a, x) => x.fautes == null ? a : (a ?? 0) + x.fautes, null)).filter(x => x != null); return v.length ? nb(tot ? v.reduce((a, b) => a + b, 0) : v.reduce((a, b) => a + b, 0) / v.length) : '–'; })()}</td></tr>`;
  const mins = r => { const v = V(r, 'sec'); return v == null ? '–' : tot || eff ? Math.round(v / 60) + ' min' : mmss(v); };
  return `<div class="deco scroll serre sai sai-tot${avPC ? ' avpc' : ''}"><table class="fixe"><colgroup>${(avPC ? [36, 0, 36, 66, 58, 86, 54, 76, 54, 76, 54, 43, 43, 43, 43, 43, 43, 43, 56, 52] : [40, 0, 40, 80, 62, 96, 58, 88, 58, 88, 58, 50, 50, 50, 50, 50, 62, 58]).map(w => w ? `<col style="width:${w}px">` : '<col>').join('')}</colgroup><thead><tr><th>#</th><th class="g">Joueur</th><th>MJ</th><th>Min</th><th>Pts</th><th>2 pts</th><th>% 2 pts</th><th>3 pts</th><th>% 3 pts</th><th>LF</th><th>% LF</th><th>RO</th><th>RD</th>${avPC ? '<th>PD</th><th>CT</th>' : ''}<th>BG</th><th>TO</th><th>FP</th><th>Éval</th><th title="Fautes commises, d’après la feuille de match">Fautes</th></tr></thead><tbody>${rows.map(r => { const { j, id, a, p } = r; return `<tr><td><span class="num">${esc(j.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(id)}">${esc(nomJ(j))}</a></td><td>${xb(C.mj(r), a.n)}</td><td>${xb(C.min(r), mins(r))}${dv(r, 'sec')}</td><td class="big">${xb(C.pts(r), nb(V(r, 'pts')))}${!tot && !eff && p?.n ? evo(p.pts, a.pts) : ''}</td>${tir(r, 'm2', 'a2', C.p2(r))}${tir(r, 'm3', 'a3', C.p3(r))}${tir(r, 'lfm', 'lfa', C.lf(r))}<td>${xb(C.ro(r), nb(V(r, 'ro')))}${dv(r, 'ro')}</td><td>${xb(C.rd(r), nb(V(r, 'rd')))}${dv(r, 'rd')}</td>${avPC ? PDCT.map(k => `<td>${xb(C[k](r), nb(Vp(r, k)))}${dv(r, k)}</td>`).join('') : ''}<td>${xb(C.bg(r), nb(V(r, 'bg')))}${dv(r, 'bg')}</td><td>${xb(C.pb(r), nb(V(r, 'pb')))}${dv(r, 'pb')}</td><td>${xb(C.fp(r), nb(V(r, 'fp')))}${dv(r, 'fp')}</td><td class="big">${xb(C.ev(r), nb(V(r, 'ev')))}${dv(r, 'ev')}${!tot && !eff && p?.n ? evo(p.ev, a.ev) : ''}</td><td>${eff ? '–' : nb(FT(id))}</td></tr>`; }).join('')}${equipe}</tbody></table></div>
  ${LEG_EXT.replace('Tirs classés au pourcentage (3 tentatives minimum à 2 pts, 2 à 3 pts et aux LF)', `${eff ? `Efficacité : chaque stat ramenée à ${base} minutes de jeu (total de la stat ÷ minutes jouées × ${base}), sur les matchs où ses minutes sont connues. Colonne Min : minutes prises en compte. Classement (jaune / rouge) à partir de 40 min jouées. Ligne Équipe : stats de l’équipe pour 100 possessions (matchs dont les possessions sont connues), sans pastilles d’objectifs` : tot ? 'Totaux de la période' : 'Moyennes par match joué (MJ) ; entre parenthèses, le nombre de matchs de la moyenne quand la stat n’est pas connue sur tous ses matchs (match sans CSV…) ; un joueur resté sur le banc (0 min, aucune action) ne compte pas comme ayant joué'} ; pourcentages calculés sur le total de la période, classés à partir d’un minimum de tentatives (3 à 2 pts, 2 à 3 pts et aux LF, par tranche de 2 matchs joués)`).replace('</p>', `${!tot && msPrev ? ' Sous les points et l’éval : évolution par rapport à la phase précédente.' : ''}${eff ? '' : ' Ligne Équipe : <span class="xb obok">bleu</span> la moyenne par match atteint l’objectif du match, <span class="xb obko">orange</span> non (même couleur en totaux).'} Touchez un nom pour ouvrir la fiche du joueur.</p>`)}`;
}
// joueurs retenus pour la comparaison (mémorisés sur l'appareil) ; vide = tous
let selJ = (() => { try { return new Set(JSON.parse(localStorage.getItem('bbco-selJ') || '[]')); } catch (e) { return new Set(); } })();
const garderSelJ = () => { try { localStorage.setItem('bbco-selJ', JSON.stringify([...selJ])); } catch (e) { } };
const retenu = id => !selJ.size || selJ.has(id);
function barreSelJ(ms, titre = 'Joueurs comparés') {
  const J = st.joueurs.filter(j => ms.some(m => m.stats?.joueurs?.[j.id])).sort((x, y) => (x.num ?? 999) - (y.num ?? 999));
  return `<div class="selj"><span class="lab">${titre}</span><span class="chips">${J.map(j => `<button class="chip ${selJ.has(j.id) ? 'on' : ''}" data-act="selJ" data-id="${esc(j.id)}">${esc(j.num ?? '')} ${esc((j.prenom || nomJ(j)).split(' ')[0])}</button>`).join('')}</span><button class="mini ghost" data-act="selJ" data-id="" ${selJ.size ? '' : 'disabled'}>Tous</button><span class="mut">${selJ.size ? `${selJ.size} joueur(s) choisi(s)` : 'Tous les joueurs (touchez des noms pour n’en comparer que certains)'}</span></div>`;
}
function joueursSaison(ms, msPrev) {
  const v = st.tab.saisonJ === 'rep' ? 'rep' : 'tab', une = statPM(v === 'rep');
  const txt = v === 'rep' ? (une ? `Part de chaque joueur dans le total de l’équipe, match par match : ${esc(une[1].toLowerCase())}.` : 'Part de chaque joueur dans le total, comme la feuille « Répartition » du suivi annuel.')
    : une ? `${esc(une[1])} : une colonne par match, puis le total et la moyenne de la période.` : modeMT(true) === 'tot' ? 'Totaux de la période.' : modeMT(true) === 'eff' ? '' : 'Moyennes par match joué.';
  const bar = `<div class="row" style="align-items:center;gap:8px;margin:0 0 10px;flex-wrap:wrap"><span class="seg2">${[['tab', 'Statistiques'], ['rep', 'Répartition']].map(([k, l]) => `<button class="${k === v ? 'on' : ''}" data-act="ptab" data-v="saisonJ" data-k="${k}">${l}</button>`).join('')}</span><span class="mut grow">${txt}</span>${v === 'tab' && !une ? segMT(true) : ''}${choixStatPM(v === 'rep')}</div>`;
  return bar + barreSelJ(ms) + (une ? statParMatch(ms, v === 'rep') : v === 'rep' ? repartition(ms) : tableJoueursSaison(ms, msPrev));
}
// ===== Une stat, tous les joueurs, une colonne par match (+ total et moyenne)
// [clé, libellé, type, sens] ; type : min (temps), pct (réussis / tentés), sinon nombre
const STATS_PM = [['Temps et points', [['sec', 'Temps de jeu', 'min'], ['pts', 'Points']]],
  ['Tirs', [['m2', '2 pts réussis'], ['a2', '2 pts tentés'], ['p2', '% à 2 pts', 'pct', 'm2', 'a2'], ['m3', '3 pts réussis'], ['a3', '3 pts tentés'], ['p3', '% à 3 pts', 'pct', 'm3', 'a3'], ['lfm', 'LF réussis'], ['lfa', 'LF tentés'], ['plf', '% aux LF', 'pct', 'lfm', 'lfa']]],
  ['Rebonds', [['rb', 'Rebonds (total)'], ['rd', 'Rebonds défensifs'], ['ro', 'Rebonds offensifs']]],
  ['Ballons et fautes', [['bg', 'Ballons gagnés'], ['pb', 'Balles perdues', '', '', '', -1], ['pd', 'Passes décisives'], ['ct', 'Contres'], ['fp', 'Fautes provoquées'], ['ev', 'Éval']]]];
// stat choisie pour le détail match par match ('' = toutes les stats, vue habituelle) ; en répartition, pas de pourcentages de réussite
const statPM = rep => { const all = STATS_PM.flatMap(g => g[1]).filter(x => !(rep && x[2] === 'pct')); return all.find(x => x[0] === st.tab.statPM) || null; };
const choixStatPM = rep => `<label class="pm-ch">Une stat par match <select data-statpm><option value="">${rep ? 'Non : vue d’ensemble' : 'Non : toutes les stats'}</option>${STATS_PM.map(([g, L]) => `<optgroup label="${g}">${L.filter(x => !(rep && x[2] === 'pct') && dispo(x[0])).map(x => `<option value="${x[0]}" ${x[0] === statPM(rep)?.[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
// en-tête d'une colonne « match » des tableaux match par match (code, phase, adversaire)
const tetePM = m => `<th class="pm-m"><a href="#m-${esc(m.id)}">${esc(m.code)} ${esc(compOf(m) === 'COUPE' ? phA('COUPE') : phA(m.phase))}<small>${esc((m.adversaire || '').replace(/^(US|SC|BC|AS|ES|JS|CS|ASC|BBC|AL)\s+/i, '').split(/\s+/)[0] || '?')}</small></a></th>`;
function statParMatch(ms, rep = false) {
  const [k, lab, typ, km, ka, sens] = statPM(rep), L = ms.slice().sort(S.tri);
  if (!L.length) return '<p class="mut">Aucun match sur cette période.</p>';
  // valeur brute d'une ligne de stats (joueur ou équipe) : pour un %, le couple [réussis, tentés]
  const val = (x, eq) => { if (!x) return null;
    if (typ === 'pct') return x[ka] == null || x[km] == null ? null : [x[km], x[ka]];
    if (k === 'pts') return x.pts ?? S.ptsOf(x);
    if (k === 'rb') return x.rd == null || x.ro == null ? null : x.rd + x.ro;
    if (k === 'sec') return eq ? null : x.sec ?? null;
    return x[k] ?? null; };
  const aff = v => v == null ? '–' : typ === 'pct' ? (v[1] ? Math.round(100 * v[0] / v[1]) + ' %' : '–') : typ === 'min' ? mmss(v) : n1(v);
  const cmp = v => v == null ? null : typ === 'pct' ? (v[1] >= (k === 'p3' ? MIN_TIRS[3] : k === 'p2' ? MIN_TIRS[2] : MIN_TIRS.lf) ? [v[0] / v[1], v[1]] : null) : v;
  const cumul = vs => { const ok = vs.filter(v => v != null); if (!ok.length) return { t: null, m: null };
    if (typ === 'pct') { const t = ok.reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]); return { t, m: t }; }
    const t = ok.reduce((a, v) => a + v, 0); return { t, m: t / ok.length }; };
  const joueurs = st.joueurs.filter(j => retenu(j.id) && L.some(m => m.stats?.joueurs?.[j.id])).sort((a, b) => (a.num ?? 999) - (b.num ?? 999));
  if (!joueurs.length) return '<p class="mut">Aucun joueur sur cette période.</p>';
  let lignes = joueurs.map(j => { const vs = L.map(m => val(m.stats?.joueurs?.[j.id])); return { j, vs, ...cumul(vs) }; });
  if (rep) return repParMatch(L, lignes, lab, sens, aff);
  const ext = L.map((m, i) => extremes(lignes.map(x => cmp(x.vs[i])), sens || 1));
  const extT = extremes(lignes.map(x => cmp(x.t)), sens || 1), extM = extremes(lignes.map(x => cmp(x.m)), sens || 1);
  const cel = (m, j, v, cl) => { if (!m.stats?.joueurs?.[j.id]) return `<td class="pm-abs" title="${esc(m.absences?.[j.id]?.raison ? 'Absent : ' + m.absences[j.id].raison : 'Pas joué · absence manquante')}">abs.</td>`; return `<td>${v == null ? '–' : xb(cl, aff(v), 'fr')}</td>`; };
  // ligne équipe : stats d'équipe du match (temps de jeu = somme des joueurs)
  const ve = L.map(m => k === 'sec' ? (() => { const xs = Object.values(m.stats?.joueurs || {}).map(s => s.sec).filter(x => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) : null; })() : val(m.stats?.equipe, true));
  const ce = cumul(ve);
  const tete = tetePM;
  let h = `<div class="deco scroll serre sai pm-t"><table><thead><tr><th>#</th><th class="g">Joueur</th>${L.map(tete).join('')}<th class="pm-tot">Total</th><th class="pm-tot">Moy.</th></tr></thead><tbody>
  ${lignes.map(x => `<tr><td><span class="num">${esc(x.j.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(x.j.id)}">${esc(nomJ(x.j))}</a></td>${L.map((m, i) => cel(m, x.j, x.vs[i], ext[i](cmp(x.vs[i])))).join('')}<td class="pm-tot big">${x.t == null ? '–' : xb(extT(cmp(x.t)), aff(x.t), 'fr')}</td><td class="pm-tot">${x.m == null ? '–' : xb(extM(cmp(x.m)), aff(x.m), 'fr')}</td></tr>`).join('')}
  <tr class="tot"><td></td><td class="nom">Équipe</td>${ve.map(v => `<td>${aff(v)}</td>`).join('')}<td class="pm-tot big">${aff(ce.t)}</td><td class="pm-tot">${aff(ce.m)}</td></tr></tbody></table></div>
  <p class="mut leg-ext"><b>${esc(lab)}</b> par match. <span class="xb best">Jaune</span> le meilleur du match, <span class="xb worst">Rouge</span> le moins bon${typ === 'pct' ? ' (classés à partir d’un minimum de tentatives)' : ''}. « abs. » : pas joué (le motif s’affiche en passant dessus). « – » : donnée inconnue pour ce match (par exemple temps de jeu non retenu, ou match sans CSV). Moyenne calculée sur les matchs où la donnée est connue. Touchez un match ou un joueur pour l’ouvrir.</p>`;
  return h;
}
// répartition match par match : part de chaque joueur dans la somme des joueurs de ce match, puis sur la période
function repParMatch(L, lignes, lab, sens) {
  const pos = v => v == null ? null : Math.max(0, v);
  const tot = L.map((m, i) => { const xs = lignes.map(x => pos(x.vs[i])).filter(v => v != null); return xs.length ? xs.reduce((a, b) => a + b, 0) : null; });
  const totP = lignes.reduce((a, x) => a + (x.vs.some(v => v != null) ? x.vs.reduce((b, v) => b + (pos(v) || 0), 0) : 0), 0);
  // la période : seulement les matchs où la donnée est connue
  const part = (x, i) => x.vs[i] == null || !tot[i] ? null : pos(x.vs[i]) / tot[i];
  const partP = x => totP ? x.vs.reduce((b, v) => b + (pos(v) || 0), 0) / totP : null;
  const ext = L.map((m, i) => extremes(lignes.map(x => part(x, i)), sens || 1)), extP = extremes(lignes.map(partP), sens || 1);
  const pc = v => v == null ? '–' : Math.round(100 * v) + ' %';
  const tete = tetePM;
  const fmtT = v => v == null ? '–' : lab === 'Temps de jeu' ? Math.round(v / 60) + ' min' : n1(v);
  return `<div class="deco scroll serre sai pm-t"><table><thead><tr><th>#</th><th class="g">Joueur</th>${L.map(tete).join('')}<th class="pm-tot">Période</th></tr></thead><tbody>
  ${lignes.map(x => `<tr><td><span class="num">${esc(x.j.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(x.j.id)}">${esc(nomJ(x.j))}</a></td>${L.map((m, i) => !m.stats?.joueurs?.[x.j.id] ? `<td class="pm-abs" title="${esc(m.absences?.[x.j.id]?.raison ? 'Absent : ' + m.absences[x.j.id].raison : 'Pas joué · absence manquante')}">abs.</td>` : `<td>${part(x, i) == null ? '–' : xb(ext[i](part(x, i)), pc(part(x, i)), 'fr')}</td>`).join('')}<td class="pm-tot big">${partP(x) == null ? '–' : xb(extP(partP(x)), pc(partP(x)), 'fr')}</td></tr>`).join('')}
  <tr class="tot"><td></td><td class="nom">Total des joueurs</td>${tot.map(v => `<td>${fmtT(v)}</td>`).join('')}<td class="pm-tot big">${fmtT(totP)}</td></tr></tbody></table></div>
  <p class="mut leg-ext"><b>${esc(lab)}</b> : part de chaque joueur dans le total des joueurs ${selJ.size ? 'choisis ' : ''}pour chaque match, puis sur la période. <span class="xb best">Jaune</span> la plus grosse part, <span class="xb worst">Rouge</span> la plus petite${sens < 0 ? ' (inversé pour les balles perdues)' : ''}. « abs. » : pas joué (le motif s’affiche en passant dessus) · « – » : donnée inconnue pour ce match.</p>`;
}
// ===== Répartition : part de chaque joueur dans les totaux (feuille « Répartition » du suivi annuel)
const PAL_J = ['#b5121b', '#141414', '#e9bd6c', '#2f6db5', '#3c9a5f', '#8a8a8a', '#c0612b', '#8e5aa8', '#7d0a14', '#5fb0c9', '#d9a98f', '#a89f3c', '#e07a9b', '#4a4a4a', '#6b4226'];
function repartition(ms) {
  const tous = st.joueurs.map(j => ({ j, a: S.aggJoueur(ms, j.id) })).filter(x => x.a.n).sort((x, y) => (x.j.num ?? 999) - (y.j.num ?? 999));
  tous.forEach((x, i) => { x.col = PAL_J[i % PAL_J.length]; x.prenom = (x.j.prenom || nomJ(x.j)).split(' ')[0]; x.lab = `${x.j.num ?? ''} ${x.prenom}`.trim(); }); // couleur fixe par joueur
  const J = tous.filter(x => retenu(x.j.id));
  if (!J.length) return '<p class="mut">Aucun joueur sur cette période.</p>';
  const T = x => { const t = x.a.tot; return { sec: x.a.sec != null ? x.a.sec * x.a.nMin : 0, m2: t.m2, a2: t.a2, m3: t.m3, a3: t.a3, mt: t.m2 + t.m3, at: t.a2 + t.a3, lfm: t.lfm, lfa: t.lfa, bg: t.bg, pb: t.pb, rd: t.rd, ro: t.ro, rb: t.rd + t.ro, fp: t.fp, pd: t.pd, ct: t.ct, pts: x.a.pts * x.a.n, ev: (x.a.ev ?? 0) * (x.a.nEv ?? x.a.n) }; };
  J.forEach(x => x.t = T(x));
  const S0 = {}; for (const k of Object.keys(J[0].t)) S0[k] = J.reduce((s, x) => s + Math.max(0, x.t[k] || 0), 0);
  const part = (x, k) => S0[k] ? Math.max(0, x.t[k] || 0) / S0[k] : null;
  const ref = selJ.size ? 'des joueurs choisis' : 'de l’équipe';
  // ---- tableau des parts (en %) : jaune la plus grosse part, rouge la plus petite (inversé pour les balles perdues)
  const cols = [['sec', 'Temps<br>de jeu'], ['m2', '2 pts<br>réussis'], ['a2', '2 pts<br>tentés'], ['m3', '3 pts<br>réussis'], ['a3', '3 pts<br>tentés'], ['mt', 'Tirs<br>réussis'], ['at', 'Tirs<br>tentés'], ['lfm', 'LF<br>réussis'], ['lfa', 'LF<br>tentés'], ['bg', 'BG'], ['pb', 'TO', -1], ['rd', 'RD'], ['ro', 'RO'], ['rb', 'Reb.'], ...(aPC(ms) ? [['pd', 'PD'], ['ct', 'CT']] : []), ['fp', 'FP'], ['pts', 'Points'], ['ev', 'Éval']];
  const ext = {}; for (const [k, , sg] of cols) { const g = extremes(J.map(x => part(x, k)), sg || 1); ext[k] = x => g(part(x, k)); }
  let h = `<div class="deco scroll serre sai rep-t"><table class="fixe" style="min-width:1100px"><colgroup><col style="width:38px"><col style="width:150px">${cols.map(() => '<col>').join('')}</colgroup><thead><tr><th>#</th><th class="g">Joueur</th>${cols.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
  ${J.map(x => `<tr><td><span class="num" style="background:${x.col}">${esc(x.j.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(x.j.id)}">${esc(nomJ(x.j))}</a></td>${cols.map(([k]) => { const p = part(x, k); return `<td>${p == null ? '–' : xb(ext[k](x), Math.round(100 * p) + ' %', 'fr')}</td>`; }).join('')}</tr>`).join('')}
  <tr class="tot"><td></td><td class="nom">Total</td>${cols.map(([k]) => `<td>${k === 'sec' ? Math.round(S0[k] / 60) + ' min' : Math.round(S0[k])}</td>`).join('')}</tr></tbody></table></div>
  <p class="mut leg-ext">Part de chaque joueur dans le total ${ref} sur la période (ligne Total : les totaux correspondants). <span class="xb best">Jaune</span> la plus grosse part · <span class="xb worst">Rouge</span> la plus petite ; inversé pour les balles perdues. Temps de jeu : matchs où les minutes sont connues. Éval : parts des évals positives.</p>`;
  // ---- graphiques : un thème à la fois
  const cam = (titre, k) => { const d = J.map(x => ({ x, v: Math.max(0, x.t[k] || 0) })).filter(o => o.v > 0), Sm = d.reduce((s, o) => s + o.v, 0);
    if (!Sm) return `<div class="card rep"><h3>${titre}</h3><p class="mut">Aucune donnée.</p></div>`;
    const R = 100, cx = 110, cy = 110; let a0 = -Math.PI / 2, parts = '', labs = '';
    for (const { x, v } of d) { const f = v / Sm, a1 = a0 + f * 2 * Math.PI;
      parts += f >= .999 ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${x.col}"/>` : `<path d="M${cx} ${cy} L${(cx + R * Math.cos(a0)).toFixed(1)} ${(cy + R * Math.sin(a0)).toFixed(1)} A${R} ${R} 0 ${f > .5 ? 1 : 0} 1 ${(cx + R * Math.cos(a1)).toFixed(1)} ${(cy + R * Math.sin(a1)).toFixed(1)} Z" fill="${x.col}" stroke="#fff" stroke-width="1.5"><title>${esc(nomJ(x.j))} : ${Math.round(f * 100)} %</title></path>`;
      if (f >= .06) { const am = (a0 + a1) / 2, tx = cx + R * .66 * Math.cos(am), ty = cy + R * .66 * Math.sin(am), clair = ['#e9bd6c', '#d9a98f', '#5fb0c9', '#a89f3c'].includes(x.col);
        labs += `<text x="${tx.toFixed(1)}" y="${(ty - 2).toFixed(1)}" text-anchor="middle" font-family="Cond" font-size="15" fill="${clair ? '#141414' : '#fff'}">${esc(x.j.num ?? '')}</text><text x="${tx.toFixed(1)}" y="${(ty + 13).toFixed(1)}" text-anchor="middle" font-family="Sans" font-weight="700" font-size="10.5" fill="${clair ? '#141414' : '#fff'}">${Math.round(f * 100)}%</text>`; }
      a0 = a1; }
    return `<div class="card rep"><h3>${titre}</h3><svg viewBox="0 0 220 220" role="img" aria-label="${esc(titre)}">${parts}${labs}</svg></div>`; };
  const tot = modeMT() === 'tot', aff = (x, k) => tot ? x.t[k] : x.t[k] / x.a.n, fv = v => tot ? Math.round(v) : n1(v);
  const barres = (titre, f, fmtV, signe) => { const d = J.map(x => ({ x, v: f(x) })).filter(o => o.v != null && !isNaN(o.v)); if (!d.length) return `<div class="card rep"><h3>${titre}</h3><p class="mut">Aucune donnée.</p></div>`;
    const mx = Math.max(...d.map(o => Math.abs(o.v)), 1e-9), neg = signe && d.some(o => o.v < 0), x0 = neg ? 50 : 0;
    return `<div class="card rep"><h3>${titre}</h3><div class="barres">${d.map(({ x, v }) => { const w = (neg ? 50 : 100) * Math.abs(v) / mx; return `<div class="bl"><span class="bn">${esc(x.lab)}</span><span class="bt">${neg ? '<i class="axe"></i>' : ''}<i style="left:${v < 0 ? x0 - w : x0}%;width:${w}%;background:${x.col}"></i></span><b>${fmtV(v)}</b></div>`; }).join('')}</div></div>`; };
  const pc = (m, a) => x => x.t[a] ? 100 * x.t[m] / x.t[a] : null, fp = v => Math.round(v) + ' %';
  const G = [
    ['tp', 'Temps de jeu et points', () => [cam('Temps de jeu', 'sec'), cam('Points', 'pts'), barres(tot ? 'Points (total)' : 'Points par match', x => aff(x, 'pts'), fv)]],
    ['2', '2 points', () => [cam('2 pts réussis', 'm2'), cam('2 pts tentés', 'a2'), barres('% à 2 pts', pc('m2', 'a2'), fp)]],
    ['3', '3 points', () => [cam('3 pts réussis', 'm3'), cam('3 pts tentés', 'a3'), barres('% à 3 pts', pc('m3', 'a3'), fp)]],
    ['t', 'Tirs', () => [cam('Tirs réussis', 'mt'), cam('Tirs tentés', 'at'), barres('% aux tirs', pc('mt', 'at'), fp)]],
    ['lf', 'Lancers francs', () => [cam('LF réussis', 'lfm'), cam('LF tentés', 'lfa'), barres('% aux LF', pc('lfm', 'lfa'), fp)]],
    ['bp', 'BG et TO', () => [cam('Ballons gagnés', 'bg'), cam('Balles perdues', 'pb'), barres(tot ? 'BG − TO (total)' : 'BG − TO par match', x => tot ? x.t.bg - x.t.pb : (x.t.bg - x.t.pb) / x.a.n, v => (v > 0 ? '+' : '') + fv(v), true)]],
    ['rb', 'Rebonds', () => [cam('Rebonds défensifs', 'rd'), cam('Rebonds offensifs', 'ro'), barres(tot ? 'Rebonds (total)' : 'Rebonds par match', x => aff(x, 'rb'), fv)]],
    ['fe', 'FP et éval', () => [cam('Fautes provoquées', 'fp'), cam('Éval (part positive)', 'ev'), barres(tot ? 'Éval (total)' : 'Éval par match', x => aff(x, 'ev'), fv, true)]]
  ];
  const g = G.find(x => x[0] === st.tab.saisonG) || G[0];
  h += `<div class="row barre-sel" style="align-items:center;gap:8px;margin:18px 0 10px;flex-wrap:wrap"><span class="seg2">${G.map(([k, l]) => `<button class="${k === g[0] ? 'on' : ''}" data-act="ptab" data-v="saisonG" data-k="${k}">${l}</button>`).join('')}</span><span class="grow"></span>${segMT()}</div>
  <div class="rep-leg">${J.map(x => `<span><i style="background:${x.col}"></i>${esc(x.lab)}</span>`).join('')}</div>
  <section class="grp rep-g"><h4><span>${g[1]}</span><span>parts ${ref}</span></h4><div class="rep-row">${g[2]().join('')}</div></section>
  <p class="mut leg-ext">Le bouton Moyennes / Totaux ne change que les barres (points, BG − TO, rebonds, éval) ; les camemberts et les pourcentages de réussite sont les mêmes dans les deux cas.</p>`;
  return h;
}
const pertesTel = (ms, intro) => barrePertes(ms) + `<div class="t-fl" style="margin-bottom:10px"><div class="seg2 t-seg" style="flex:1;margin:0">${[['moy', 'Moyenne par match'], ['tot', 'Totaux']].map(([c, l]) => `<button class="${modeMT() === c ? 'on' : ''}" data-act="ptab" data-v="saisonM" data-k="${c}">${l}</button>`).join('')}</div>${legTel(phrasesTel(intro.replace(/^<p[^>]*>|<\/p>$/g, '')))}</div>`;
function pertesSaison(ms, e) {
  const tot = modeMT() === 'tot', L = objPeriode(ms), ob = Object.fromEntries(L.filter(o => o.k === 'bg' || o.k === 'pb').map(o => [o.k, o]));
  // types : seulement les matchs où ils ont été saisis ; nombres au centre : tous les matchs de la période
  const typ = ms.filter(m => m.source !== 'excel' && m.stats?.to && Object.values({ ...m.stats.to.pb, ...m.stats.to.bg }).some(v => v > 0));
  const pb = {}, bg = {};
  for (const m of typ) { for (const [k, v] of Object.entries(m.stats.to.pb || {})) pb[k] = (pb[k] || 0) + v; for (const [k, v] of Object.entries(m.stats.to.bg || {})) bg[k] = (bg[k] || 0) + v; }
  const intro = `<p class="mut" style="margin:0 0 10px">Au centre : ${tot ? 'total' : 'moyenne par match'} de toutes les balles perdues / ballons gagnés (${e.n} match(s)), avec l’objectif. Pourcentages et tableaux : types connus, saisis sur ${typ.length} match(s)${typ.length ? ' (' + typ.map(m => esc(libCode(m) + ' ' + (m.adversaire || ''))).join(', ') + ')' : ''}${tot ? '' : ', en moyenne sur ces ' + typ.length + ' match(s) seulement'} ; « du total » : part des pertes de la période dont le type est connu.</p>`;
  if (modePertes() === 'j') {
    const ids = idsPertes(ms), P = pertesJ(ms, ids), qui = quiPertes(ids);
    const introJ = `<p class="mut" style="margin:0 0 10px">${esc(qui.replace(/^./, x => x.toUpperCase()))}. Au centre : ${tot ? 'total' : 'moyenne par match'} de leurs balles perdues / ballons gagnés (${P.nC} match(s) joué(s)). Pourcentages et tableaux : types connus, saisis sur ${P.nT} match(s)${tot ? '' : ', en moyenne sur ces ' + P.nT + ' match(s) seulement'} ; « du total » : part de leurs pertes dont le type est connu.</p>`;
    return (TELV() ? pertesTel(ms, introJ) : barrePertes(ms) + basculeMT() + introJ) + pertesVue(P.t, { pb: P.pb, bg: P.bg }, {}, '', tot ? 1 : Math.max(1, P.nT), tot ? 1 : Math.max(1, P.nC), !tot, esc(qui));
  }
  if (TELV()) return pertesTel(ms, intro) + pertesVue({ pb, bg }, { pb: e.tot.pb, bg: e.tot.bg }, ob, '', tot ? 1 : Math.max(1, typ.length), tot ? 1 : e.n, !tot);
  return barrePertes(ms) + basculeMT() + intro + pertesVue({ pb, bg }, { pb: e.tot.pb, bg: e.tot.bg }, ob, '', tot ? 1 : Math.max(1, typ.length), tot ? 1 : e.n, !tot);
}
// ---------------- vue : comparer ----------------
const MET_J = [['pts', 'Points', a => a.pts], ['ev', 'Éval', a => a.ev], ['sec', 'Minutes', a => a.sec, 0, 0, 1], ['p2', '% 2 pts', a => a.tot.a2 ? a.tot.m2 / a.tot.a2 : null, 0, 1], ['p3', '% 3 pts', a => a.tot.a3 ? a.tot.m3 / a.tot.a3 : null, 0, 1], ['lf', '% LF', a => a.tot.lfa ? a.tot.lfm / a.tot.lfa : null, 0, 1], ['rd', 'Rebonds déf.', a => a.avg.rd], ['ro', 'Rebonds off.', a => a.avg.ro], ['bg', 'Ballons gagnés', a => a.avg.bg], ['pb', 'Balles perdues', a => a.avg.pb, 1], ['fp', 'Fautes provoquées', a => a.avg.fp], ['pd', 'Passes décisives', a => a.avg.pd], ['ct', 'Contres', a => a.avg.ct]];
const fmtV = (v, isPct, isMin) => v == null ? '–' : isPct ? Math.round(v * 100) + ' %' : isMin ? mmss(v) : n1(v);
const advNorm = s => S.norm(s).replace(/BASKETBALL|BASKET|UNIONSPORTIVE|US|BC|CLUB/g, '');
function adversaires(ms) { const m = new Map(); for (const x of ms) if (x.adversaire) { const k = advNorm(x.adversaire); if (!m.has(k)) m.set(k, x.adversaire); } return [...m.entries()]; }
// ===== tableaux comparatifs : statistiques en colonnes, une ligne par sélection / joueur / match
const modeC = () => ['moy', 'tot', 'eff', 'evo'].includes(st.cmp.m) ? st.cmp.m : 'moy';
const baseC = () => [10, 20, 40].includes(+st.cmp.effBase) ? +st.cmp.effBase : 20;
const barreC = () => `<span class="seg2">${[['moy', 'Moyennes'], ['tot', 'Totaux'], ['eff', 'Efficacité'], ['evo', 'Évolution seule']].map(([k, l]) => `<button class="${modeC() === k ? 'on' : ''}" data-act="cm" data-k="${k}">${l}</button>`).join('')}</span>${modeC() === 'eff' ? (st.cmp.vue === 'j' ? `<span class="seg2 eff-b">${[10, 20, 40].map(b => `<button class="${baseC() === b ? 'on' : ''}" data-act="ceffb" data-k="${b}">/ ${b} min</button>`).join('')}</span>` : '<span class="mut">équipe : chaque stat pour 100 possessions</span>') : ''}${modeC() !== 'evo' ? `<button class="mini ${st.cmp.evo ? '' : 'ghost'}" data-act="cevo">${st.cmp.evo ? '✓ ' : ''}Avec l’évolution</button>` : ''}`;
// valeurs d'un agrégat (S.aggJoueur ou S.aggEquipe) : moyenne par match ou total
function valsC(a, tot) {
  if (tot === 'eff') return valsEff(a);
  const n = a.n || 0, t = a.tot, V = { n };
  for (const k of S.SUMK) V[k] = tot ? (PDCT.includes(k) && !a.nk?.[k] ? null : t[k]) : a.avg[k];
  V.pts = tot ? a.pts * n : a.pts; V.ev = tot ? (a.ev ?? 0) * (a.nEv ?? n) : a.ev; if (a.ptsAdv != null) V.ptsAdv = tot ? a.ptsAdv * n : a.ptsAdv;
  V.sec = a.sec == null ? null : tot ? a.sec * (a.nMin || 0) : a.sec;
  V.p2 = t.a2 ? t.m2 / t.a2 : null; V.p3 = t.a3 ? t.m3 / t.a3 : null; V.plf = t.lfa ? t.lfm / t.lfa : null; V.rend = a.rendOff ?? null;
  return V;
}
// efficacité : joueur = stat ÷ ses minutes jouées (matchs où les deux sont connues) × base ; équipe = moyenne par match ramenée à base minutes de match (40 min)
function valsEff(a) {
  const b = baseC(), V = valsC(a, false); V._eff = true;
  if (a.effD) { // joueur
    for (const k of [...S.SUMK, 'pts', 'ev']) V[k] = a.effD[k] ? a.effN[k] / a.effD[k] * b * 60 : null;
    V.sec = a.effD.pts || 0;
  } else { const P = a.p100 || {}; for (const k of [...S.SUMK, 'pts', 'ev', 'ptsAdv']) V[k] = P[k] ?? null; V.sec = null; }
  return V;
}
// colonnes : [clé, libellé, type, sens] ; type : int, min, num, frac (réussis/tentés), pct
const COLS_J = [['n', 'MJ', 'int'], ['sec', 'Min', 'min'], ['pts', 'Pts', 'num'], ['m2|a2', '2 pts', 'frac'], ['p2', '% 2 pts', 'pct'], ['m3|a3', '3 pts', 'frac'], ['p3', '% 3 pts', 'pct'], ['lfm|lfa', 'LF', 'frac'], ['plf', '% LF', 'pct'], ['ro', 'RO', 'num'], ['rd', 'RD', 'num'], ['pd', 'PD', 'num'], ['ct', 'CT', 'num'], ['bg', 'BG', 'num'], ['pb', 'TO', 'num', -1], ['fp', 'FP', 'num'], ['ev', 'Éval', 'num']];
const COLS_E = [['n', 'Matchs', 'int'], ['pts', 'Pts', 'num'], ['ptsAdv', 'Encaissés', 'num', -1], ['m2|a2', '2 pts', 'frac'], ['p2', '% 2 pts', 'pct'], ['m3|a3', '3 pts', 'frac'], ['p3', '% 3 pts', 'pct'], ['lfm|lfa', 'LF', 'frac'], ['plf', '% LF', 'pct'], ['ro', 'RO', 'num'], ['rd', 'RD', 'num'], ['pd', 'PD', 'num'], ['ct', 'CT', 'num'], ['bg', 'BG', 'num'], ['pb', 'TO', 'num', -1], ['fp', 'FP', 'num'], ['ev', 'Éval', 'num']];
function cellC(V, c, tot, cl = '') {
  tot = tot === true;
  const [k, , ty] = c, f = x => x == null || isNaN(x) ? '–' : tot ? Math.round(x) : n1(x);
  if (ty === 'frac') { const [m, a] = k.split('|'); return `<td>${xb(cl, `${f(V[m])}/${f(V[a])}`, 'fr')}</td>`; }
  if (ty === 'pct') return `<td class="pc2">${xb(cl, V[k] == null ? '–' : Math.round(100 * V[k]) + ' %', 'fr')}</td>`;
  if (ty === 'min') return `<td>${xb(cl, V.sec == null ? '–' : tot || V._eff ? Math.round(V.sec / 60) + ' min' : mmss(V.sec), 'fr')}</td>`;
  if (ty === 'int') return `<td>${xb(cl, V[k] ?? '–', 'fr')}</td>`;
  return `<td${k === 'pts' || k === 'ev' ? ' class="big"' : ''}>${xb(cl, f(V[k]), 'fr')}</td>`;
}
// évolution de A vers B (moyennes) : % pour les nombres, différence en points pour les pourcentages, simple différence si la base est ≤ 0
function evoC(A, B, c) {
  const [k, , ty, sg] = c, key = ty === 'frac' ? k.split('|')[0] : k, a = A[key], b = B[key];
  if (a == null || b == null || isNaN(a) || isNaN(b)) return '<td class="mut">–</td>';
  const cl = d => Math.abs(d) < 1e-9 ? '' : ((sg || 1) * d > 0 ? 'ok' : 'bad');
  if (ty === 'pct') { const d = Math.round(100 * (b - a)); return `<td><b class="evo ${cl(d)}">${d > 0 ? '+' : ''}${d} pts</b></td>`; }
  if (ty === 'int' || a <= 0) { const d = b - a; return `<td><b class="evo ${ty === 'int' ? '' : cl(d)}">${d > 0 ? '+' : ''}${ty === 'min' ? Math.round(d / 60) + ' min' : n1(d)}</b></td>`; }
  const p = (b - a) / a; return `<td><b class="evo ${cl(p)}">${p > 0 ? '+' : ''}${Math.round(100 * p)} %</b></td>`;
}
// classes jaune / rouge d'une liste de lignes pour chaque colonne
function extC(Vs, cols) {
  return cols.map(c => { const [k, , ty, sg] = c, f = V => V._eff && V.sec != null && V.sec < 2400 && ty !== 'pct' ? null : ty === 'frac' ? V[k.split('|')[0]] : ty === 'pct' ? (V[k] == null ? null : [V[k], V[{ p2: 'a2', p3: 'a3', plf: 'lfa' }[k]] || 0]) : V[k]; const g = extremes(Vs.map(f), sg || 1); return V => { if (ty === 'int') return ''; const r = g(f(V)); return Vs.length === 2 && r === 'worst' ? '' : r; }; }); // à deux lignes : seulement le jaune
}
// groupes : [{ id, lab, sous, parent (agrégat ou null), enfants: [{ lab, sous, agg }], evo: [aggDébut, aggFin], evoLab }]
function tableC(cle, cols, groupes, titre1, colW) {
  cols = cols.filter(c => dispo(c[0]));
  const m = modeC(), tot = m === 'tot' ? true : m === 'eff' ? 'eff' : false, mv = m === 'eff' ? 'eff' : false, evo = m !== 'evo' && st.cmp.evo;
  const head = `<colgroup><col style="width:${colW || 190}px">${cols.map(c => `<col style="width:${c[2] === 'frac' ? 84 : c[2] === 'pct' ? 66 : c[2] === 'min' ? 76 : c[0] === 'pts' || c[0] === 'ev' ? 66 : c[2] === 'int' ? 52 : 56}px">`).join('')}</colgroup><thead><tr><th class="g">${titre1}</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead>`;
  const lab = (t, sous, chev = '') => `<td class="nom">${chev}${t}${sous ? `<small>${sous}</small>` : ''}</td>`;
  const evoRow = (g, cl = 'evo-r') => { const [a1, a2] = g.evo; const A = valsC(a1, mv), B = valsC(a2, mv); return `<tr class="${cl}">${lab(g.evoLab || 'Évolution', '')}${cols.map(c => evoC(A, B, c)).join('')}</tr>`; };
  let corps = '';
  if (m === 'evo') {
    const L = groupes.every(g => !g.parent) ? groupes.slice(0, 1).map(g => ({ ...g, lab: 'Évolution A → B', sous: '', evoSous: '' })) : groupes.filter(g => g.evo && g.evo[0].n && g.evo[1].n);
    corps = L.map(g => `<tr>${lab(g.lab, g.evoSous || g.sous)}${(() => { const A = valsC(g.evo[0], false), B = valsC(g.evo[1], false); return cols.map(c => evoC(A, B, c)).join(''); })()}</tr>`).join('') || `<tr><td colspan="${cols.length + 1}" class="mut">Pas assez de données pour une évolution.</td></tr>`;
  } else {
    const plats = groupes.every(g => !g.parent);
    if (plats) { // une ligne par élément (ex. Sélection A, Sélection B) puis l'évolution
      const Vs = groupes.map(g => valsC(g.agg, tot)), E = extC(Vs, cols);
      corps = groupes.map((g, i) => `<tr>${lab(g.lab, g.sous)}${cols.map((c, j) => cellC(Vs[i], c, tot, E[j](Vs[i]))).join('')}</tr>`).join('');
      if (evo && groupes.length === 2) corps += evoRow({ evo: [groupes[0].agg, groupes[1].agg], evoLab: 'Évolution A → B' });
    } else {
      const Vp = groupes.map(g => valsC(g.parent, tot)), Ep = extC(Vp, cols);
      groupes.forEach((g, i) => {
        const k = cle + '|' + g.id, o = ouvert.has(k);
        corps += `<tr class="parent${o ? ' ouvert' : ''}" data-act="deplie" data-g="${esc(k)}" title="Cliquer pour ${o ? 'replier' : 'déplier'}">${lab(g.lab, g.sous, `<span class="chev">${o ? '▾' : '▸'}</span>`)}${cols.map((c, j) => cellC(Vp[i], c, tot, Ep[j](Vp[i]))).join('')}</tr>`;
        if (!o && evo) corps += g.evo && g.evo[0].n && g.evo[1].n ? evoRow(g, 'enf dernier evo-r') : `<tr class="enf dernier evo-r">${lab(g.evoLab || 'Évolution', '')}<td colspan="${cols.length}" class="mut">–</td></tr>`;
        if (o) {
          const Vk = g.enfants.map(e => valsC(e.agg, tot)), Ek = extC(Vk, cols);
          g.enfants.forEach((e, n) => { corps += `<tr class="enf${!evo && n === g.enfants.length - 1 ? ' dernier' : ''}">${lab(e.lab, e.sous)}${e.agg.n ? cols.map((c, j) => cellC(Vk[n], c, tot, Ek[j](Vk[n]))).join('') : `<td colspan="${cols.length}" class="mut">absent</td>`}</tr>`; });
          if (evo) corps += g.evo && g.evo[0].n && g.evo[1].n ? evoRow(g, 'enf dernier evo-r') : `<tr class="enf dernier evo-r">${lab(g.evoLab || 'Évolution', '')}<td colspan="${cols.length}" class="mut">–</td></tr>`;
        }
      });
    }
  }
  return `<div class="deco scroll serre sai"><table class="fixe" style="min-width:1100px">${head}<tbody>${corps}</tbody></table></div>`;
}
const toutDeplier = (cle, ids) => `<button class="mini ghost" data-act="cdepl" data-cle="${esc(cle)}" data-ids="${esc(ids.join(','))}">${ids.every(id => ouvert.has(cle + '|' + id)) ? 'Tout replier' : 'Tout déplier'}</button>`;
const legC = () => `<p class="mut leg-ext">${modeC() === 'tot' ? 'Totaux' : modeC() === 'eff' ? `Efficacité : joueurs, chaque stat ramenée à ${baseC()} minutes de jeu (sur les matchs où ses minutes sont connues ; colonne Min = minutes prises en compte, classement à partir de 40 min) ; équipe, chaque stat pour 100 possessions (points encaissés : pour 100 possessions adverses ; matchs dont les possessions sont connues). Les pourcentages ne changent pas` : 'Moyennes par match'}${modeC() === 'evo' ? '' : ' ; <span class="xb best">jaune</span> meilleur, <span class="xb worst">rouge</span> moins bon entre les lignes comparées'}. Évolution (calculée sur les moyennes) : % pour les nombres, différence en points pour les pourcentages, simple différence quand la base est négative ou nulle ; <b class="evo ok">vert</b> progrès, <b class="evo bad">rouge</b> recul (baisse des balles perdues et des points encaissés = progrès).</p>`;
// ===== graphiques de comparaison A / B
const legAB = (la, lb) => `<div class="lg-ab"><span><i class="ba"></i>A · ${esc(la)}</span><span><i class="bb"></i>B · ${esc(lb)}</span></div>`;
function barres2(titre, items, fmt, sous = '') {
  const mx = Math.max(...items.flatMap(i => [Math.abs(i.a ?? 0), Math.abs(i.b ?? 0)]), 1e-9), w = v => v == null || v <= 0 ? 0 : (100 * v / mx).toFixed(1);
  return `<div class="card rep"><h3>${titre}</h3>${sous ? `<p class="mut" style="margin:-4px 0 6px;font-size:12px">${sous}</p>` : ''}${items.map(i => `<div class="b2"><span class="bn">${i.lab}</span><span class="b2t"><i class="ba" style="width:${w(i.a)}%"></i><i class="bb" style="width:${w(i.b)}%"></i></span><span class="b2v"><b class="va">${i.a == null ? '–' : fmt(i.a)}</b><b class="vb">${i.b == null ? '–' : fmt(i.b)}</b></span></div>`).join('')}</div>`;
}
// évolution A → B en barres de part et d'autre de zéro (vert progrès, rouge recul)
function barresEvo(titre, items, sous = '') {
  const L = items.filter(i => i.sep || (i.a != null && i.b != null && !isNaN(i.a) && !isNaN(i.b))).map(i => { if (i.sep) return i; const pc = i.pct || i.a <= 0, v = pc ? i.b - i.a : 100 * (i.b - i.a) / i.a; return { ...i, v, txt: i.pct ? `${v > 0 ? '+' : ''}${Math.round(v)} pts` : pc ? `${v > 0 ? '+' : ''}${n1(v)}` : `${v > 0 ? '+' : ''}${Math.round(v)} %` }; });
  if (!L.some(i => !i.sep)) return `<div class="card rep"><h3>${titre}</h3><p class="mut">Pas de données à comparer.</p></div>`;
  const mx = Math.max(...L.filter(i => !i.sep).map(i => Math.abs(i.v)), 1e-9);
  return `<div class="card rep"><h3>${titre}</h3>${sous ? `<p class="mut" style="margin:-4px 0 6px;font-size:12px">${sous}</p>` : ''}<div class="barres large">${L.map(i => { if (i.sep) return `<div class="bsep">${esc(i.sep)}</div>`; const ww = 50 * Math.abs(i.v) / mx, bon = (i.sg || 1) * i.v > 0; return `<div class="bl"><span class="bn" title="${esc(String(i.lab).replace(/<[^>]+>/g, ''))}">${i.lab}</span><span class="bt"><i class="axe"></i><i style="left:${i.v < 0 ? 50 - ww : 50}%;width:${ww}%;background:${Math.abs(i.v) < 1e-9 ? '#bbb' : bon ? 'var(--ok)' : 'var(--rouge)'}"></i></span><b class="${Math.abs(i.v) < 1e-9 ? '' : bon ? 'ok' : 'bad'}" style="font-size:15px">${i.txt}</b></div>`; }).join('')}</div></div>`;
}
// catalogues de statistiques pour les graphiques (moyennes par match) : [catégorie, [clé, libellé, valeur(agrégat), sens, type]]
// type : pct (sur 100), min (secondes), r2 (2 décimales)
const pcT = (m, a) => x => x.tot?.[a] ? 100 * x.tot[m] / x.tot[a] : null;
const CAT_E = [
  ['Adresse', [['pts', 'Points marqués', e => e.pts], ['p2', '% à 2 pts', pcT('m2', 'a2'), 1, 'pct'], ['p3', '% à 3 pts', pcT('m3', 'a3'), 1, 'pct'], ['plf', '% aux LF', pcT('lfm', 'lfa'), 1, 'pct'], ['a2', '2 pts tentés', e => e.avg.a2], ['a3', '3 pts tentés', e => e.avg.a3], ['lfa', 'LF tentés', e => e.avg.lfa]]],
  ['Défense', [['ptsAdv', 'Points encaissés', e => e.ptsAdv, -1], ['jr', 'Encaissés sur jeu rapide', e => e.ptsJR, -1], ['c2', 'Encaissés en 2e chance', e => e.pts2c, -1]]],
  ['Rebonds', [['rd', 'Rebonds défensifs', e => e.avg.rd], ['rdp', '% des rebonds déf. pris', e => e.rdPct == null ? null : 100 * e.rdPct, 1, 'pct'], ['ro', 'Rebonds offensifs', e => e.avg.ro], ['rop', '% des tirs ratés repris', e => e.roPct == null ? null : 100 * e.roPct, 1, 'pct']]],
  ['Ballons, fautes, éval', [['bg', 'Ballons gagnés', e => e.avg.bg], ['pb', 'Balles perdues', e => e.avg.pb, -1], ['fp', 'Fautes provoquées', e => e.avg.fp], ['pd', 'Passes décisives', e => e.avg.pd], ['ct', 'Contres', e => e.avg.ct], ['ev', 'Éval', e => e.ev]]],
  ['Rendements', [['rof', 'Rendement offensif', e => e.rendOff, 1, 'r2'], ['rdf', 'Rendement défensif', e => e.rendDef, -1, 'r2'], ['bgpb', 'BG pour 1 TO', e => e.bgPb, 1, 'r2'], ['pbp', 'TO par possession', e => e.pbPoss, -1, 'r2']]]
];
const CAT_J = [
  ['Adresse', [['pts', 'Points', a => a.pts], ['p2', '% à 2 pts', pcT('m2', 'a2'), 1, 'pct'], ['p3', '% à 3 pts', pcT('m3', 'a3'), 1, 'pct'], ['plf', '% aux LF', pcT('lfm', 'lfa'), 1, 'pct'], ['a2', '2 pts tentés', a => a.avg.a2], ['a3', '3 pts tentés', a => a.avg.a3], ['lfa', 'LF tentés', a => a.avg.lfa]]],
  ['Rebonds', [['rd', 'Rebonds défensifs', a => a.avg.rd], ['ro', 'Rebonds offensifs', a => a.avg.ro]]],
  ['Ballons, fautes', [['bg', 'Ballons gagnés', a => a.avg.bg], ['pb', 'Balles perdues', a => a.avg.pb, -1], ['fp', 'Fautes provoquées', a => a.avg.fp], ['pd', 'Passes décisives', a => a.avg.pd], ['ct', 'Contres', a => a.avg.ct]]],
  ['Temps et éval', [['sec', 'Minutes', a => a.sec, 1, 'min'], ['ev', 'Éval', a => a.ev]]]
];
const statsDe = CAT => CAT.flatMap(([c, L]) => L.filter(x => dispo(x[0])).map(x => ({ cat: c, k: x[0], lab: x[1], f: x[2], sg: x[3] || 1, ty: x[4] || '' })));
const fmtS = (st_, v) => v == null || isNaN(v) ? '–' : st_.ty === 'pct' ? Math.round(v) + ' %' : st_.ty === 'min' ? mmss(v) : st_.ty === 'r2' ? n2(v) : n1(v);
const valS = (st_, agg) => !agg || !agg.n ? null : st_.f(agg);
// choix des statistiques (plusieurs), rangées par catégorie ; cle : où ranger le choix dans st.cmp
function choixStats(cle, CAT, defaut) {
  CAT = CAT.map(([c, L]) => [c, L.filter(x => dispo(x[0]))]);
  const sel = st.cmp[cle] || (st.cmp[cle] = defaut), tout = statsDe(CAT).map(x => x.k);
  const ouv = (st.cmp.pkO || {})[cle] || CAT[0][0], cat = CAT.find(c => c[0] === ouv) || CAT[0], ks = cat[1].map(x => x[0]);
  const nb = L => L.filter(x => sel.includes(x[0])).length;
  return `<div class="pk"><div class="pk-r"><span class="lab">Stats</span>${CAT.map(([c, L]) => `<button class="chip pcat ${c === cat[0] ? 'open' : ''}" data-act="cpko" data-c="${cle}" data-k="${esc(c)}">${esc(c)}${nb(L) ? ` <b class="nbk">${nb(L)}</b>` : ''}</button>`).join('')}<span class="grow"></span><button class="mini ${tout.every(k => sel.includes(k)) ? '' : 'ghost'}" data-act="cpk" data-c="${cle}" data-ks="${tout.join(',')}">Toutes</button><button class="mini ghost" data-act="cpkx" data-c="${cle}" ${sel.length ? '' : 'disabled'}>Aucune</button></div>
  <div class="pk-r pk-s"><button class="chip pall ${ks.every(k => sel.includes(k)) ? 'on' : ''}" data-act="cpk" data-c="${cle}" data-ks="${ks.join(',')}">Toute la catégorie</button>${cat[1].map(([k, l]) => `<button class="chip ${sel.includes(k) ? 'on' : ''}" data-act="cpk" data-c="${cle}" data-ks="${k}">${esc(l)}</button>`).join('')}</div></div>`;
}
const choisies = (cle, CAT) => statsDe(CAT).filter(x => (st.cmp[cle] || []).includes(x.k));
const segDE = () => `<span class="seg2">${[['d', 'Données'], ['e', 'Évolution']].map(([k, l]) => `<button class="${(st.cmp.gm || 'd') === k ? 'on' : ''}" data-act="cgm" data-k="${k}">${l}</button>`).join('')}</span>`;
// barres A / B, chaque ligne à sa propre échelle (les statistiques n'ont pas la même unité)
function barresAB(titre, items, sous = '') {
  return `<div class="card rep"><h3>${titre}</h3>${sous ? `<p class="mut" style="margin:-4px 0 6px;font-size:12px">${sous}</p>` : ''}${items.map(i => { const mx = Math.max(Math.abs(i.a ?? 0), Math.abs(i.b ?? 0), 1e-9), w = v => v == null || v <= 0 ? 0 : (100 * v / mx).toFixed(1); return `<div class="b2"><span class="bn" title="${esc(String(i.lab).replace(/<[^>]+>/g, ''))}">${i.lab}</span><span class="b2t"><i class="ba" style="width:${w(i.a)}%"></i><i class="bb" style="width:${w(i.b)}%"></i></span><span class="b2v"><b class="va">${i.fa ?? '–'}</b><b class="vb">${i.fb ?? '–'}</b></span></div>`; }).join('')}</div>`;
}
// séries match par match : une petite colonne par match, la valeur au-dessus
function series(titre, matchs, lignes, sous = '') {
  const n = matchs.length, g = `grid-template-columns:repeat(${n},minmax(0,1fr))`;
  return `<div class="card rep"><h3>${titre}</h3>${sous ? `<p class="mut" style="margin:-4px 0 6px;font-size:12px">${sous}</p>` : ''}<div class="spr spr-h"><span></span><span class="spk" style="${g};height:auto">${matchs.map(m => `<i>${esc(m)}</i>`).join('')}</span></div>${lignes.map(l => { const mx = Math.max(...l.v.map(x => Math.abs(x ?? 0)), 1e-9); return `<div class="spr"><span class="bn">${l.lab}</span><span class="spk" style="${g}">${l.v.map((x, i) => x == null ? '<span class="sb"><em class="mut">abs.</em></span>' : `<span class="sb" title="${esc(matchs[i])} : ${esc(l.f(x))}"><em>${esc(l.f(x))}</em><i style="height:${Math.max(0, 100 * x / mx).toFixed(0)}%"></i></span>`).join('')}</span></div>`; }).join('')}</div>`;
}
const evoListe = (L, fa, fb) => { const out = []; let c = ''; for (const x of L) { if (x.cat !== c) { c = x.cat; out.push({ sep: c }); } out.push(evoItem(x, fa(x), fb(x))); } return out; };
const evoItem = (st_, a, b, lab) => ({ lab: lab || esc(st_.lab), a, b, sg: st_.sg, pct: st_.ty === 'pct' });
// Comparer : agrégat (S.aggJoueur ou S.aggEquipe) en moyennes par match, en totaux ou en efficacité (par 10, 20 ou 40 min),
// sans changer sa forme : les vues lisent toujours a.pts, a.avg.x, a.ev, a.sec…; les pourcentages et rendements ne changent pas
const modeCV = () => modeC() === 'evo' ? 'moy' : modeC();
function aggMode(a, mode = modeCV()) {
  if (!a || !a.n || mode === 'moy') return a;
  const n = a.n, joueur = !!a.effD, b = baseC(), o = { ...a, _mode: mode };
  const x = (v, k) => v == null ? null : v * k;
  if (mode === 'tot') {
    o.avg = { ...a.tot };
    o.pts = joueur ? a.ptsTot : x(a.pts, n); o.ev = x(a.ev, a.nEv ?? n); o.sec = joueur ? x(a.sec, a.nMin || 0) : a.sec;
    if (!joueur) { o.ptsAdv = x(a.ptsAdv, n); o.ptsJR = x(a.ptsJR, a.nJR ?? n); o.pts2c = x(a.pts2c, a.n2c ?? n); o.poss = x(a.poss, a.nPoss ?? n); }
    return o;
  }
  // efficacité
  if (joueur) {
    const e = k => a.effD[k] ? a.effN[k] / a.effD[k] * b * 60 : null;
    o.avg = {}; for (const k of S.SUMK) o.avg[k] = e(k); o.pts = e('pts'); o.ev = e('ev'); o.sec = a.sec; o._effMin = (a.effD.pts || 0) / 60;
    return o;
  }
  // équipe : pour 100 possessions (matchs dont les possessions sont connues)
  const P = a.p100 || {}; o.avg = {}; for (const k of S.SUMK) o.avg[k] = P[k] ?? null;
  o.pts = P.pts ?? null; o.ptsAdv = P.ptsAdv ?? null; o.ptsJR = P.ptsJR ?? null; o.pts2c = P.pts2c ?? null; o.ev = P.ev ?? null; o.poss = a.nPoss ? 100 : null;
  return o;
}
const AJ = (ms, id) => aggMode(S.aggJoueur(ms, id)), AE = ms => aggMode(S.aggEquipe(ms));
const libModeC = () => ({ moy: 'moyenne par match', tot: 'total', eff: `pour ${baseC()} min de jeu` })[modeCV()];
const barreMC = () => `<span class="seg2">${[['moy', 'Moyennes'], ['tot', 'Totaux'], ['eff', 'Efficacité']].map(([k, l]) => `<button class="${modeCV() === k ? 'on' : ''}" data-act="cm" data-k="${k}">${l}</button>`).join('')}</span>${modeCV() === 'eff' ? (st.cmp.vue === 'j' ? `<span class="seg2 eff-b">${[10, 20, 40].map(b => `<button class="${baseC() === b ? 'on' : ''}" data-act="ceffb" data-k="${b}">/ ${b} min</button>`).join('')}</span>` : '<span class="mut">équipe : chaque stat pour 100 possessions</span>') : ''}`;
const noteModeC = j => modeCV() === 'tot' ? 'Totaux sur les matchs de chaque sélection où la statistique est connue (un match sans CSV n’a ni rebonds, ni BG/TO, ni tirs tentés) : à comparer avec prudence si A et B n’ont pas le même nombre de matchs.' : modeCV() === 'eff' ? (j ? `Efficacité : statistique ramenée à ${baseC()} min de jeu (sur les matchs où le temps de jeu est connu). Peu fiable sous 40 min jouées.` : `Efficacité de l’équipe : chaque stat pour 100 possessions (points encaissés pour 100 possessions adverses), sur les matchs dont les possessions sont connues.`) : 'Moyennes par match.';
// Comparer sur le téléphone : sélections A et B en pastilles (« ＋ » ouvre un volet), résultats stat par stat en deux barres
// téléphone, Comparer : pastille de la stat choisie et volet pour en choisir une autre
function choixStatJTel(x, k) {
  let h = '';
  h += `<div class="tf"><div class="tf-l"><span class="tf-p fixe">${esc(x.lab)}</span><button class="tf-plus" data-act="ptab" data-v="cmpJsO" data-k="1">＋ Stat</button></div></div>`;
  if (st.tab.cmpJsO) h += `<div class="t-voile" data-act="telCmpJ"><div class="t-volet" data-stop="1"><div class="pv-poignee"></div><div class="pv-t"><b>Choisir la stat</b><button class="pv-x" data-act="telCmpJ" aria-label="Fermer">×</button></div>${CAT_J.map(([c, L]) => `<p class="pv-g">${esc(c)}</p><div class="tf-o">${L.map(([kk, l]) => `<button class="${kk === k ? 'on' : ''}" data-act="telCmpJs" data-k="${kk}">${esc(l)}</button>`).join('')}</div>`).join('')}</div></div>`;
  return h;
}
function comparerTel(o) {
  const C = st.cmp, { vd, nomSel, nomSel0, P_, M_, SS, plusS, saiDe, ps, pVD, mA, mB } = o;
  let h = `<div class="seg2 t-seg t-seg3">${[['sel', 'Deux sélections'], ['vd', 'Victoires / Défaites'], ['adv', 'Même adversaire']].map(([k, l]) => `<button class="${C.mode === k ? 'on' : ''}" data-act="cmode" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (vd) h += `<div class="tabs per">${ps.map(p => `<button class="${p.k === pVD?.k ? 'on' : ''}" data-act="ptab" data-v="cmpVD" data-k="${p.k}">${esc(p.lab)}</button>`).join('')}</div>`;
  const ligneSel = side => `<div class="t-cs"><b class="t-ab ${side === 'B' ? 'b' : ''}">${side}</b><div class="tf-l">${C[side].length ? `<span class="tf-p" ${vd ? '' : `data-act="cclr" data-s="${side}"`}>${esc(nomSel(side))}${vd ? '' : '<i>×</i>'}</span>` : '<span class="tf-tout">aucun match</span>'}${vd ? '' : `<button class="tf-plus" data-act="ptab" data-v="cmpVol" data-k="${side}" aria-label="Ajouter des matchs">＋</button>`}</div><small>${C[side].length} match${C[side].length > 1 ? 's' : ''}</small></div>`;
  h += `<div class="t-c t-csel">${ligneSel('A')}${ligneSel('B')}</div>`;
  const vol = !vd && ['A', 'B'].includes(st.tab.cmpVol) ? st.tab.cmpVol : null;
  if (vol) { const side = vol;
    h += `<div class="t-voile" data-act="telCmpX"><div class="t-volet" data-stop="1"><div class="pv-poignee"></div><div class="pv-t"><b>Sélection ${side}</b><button class="pv-x" data-act="cclr" data-s="${side}" style="font:700 13px 'Sans'!important;color:#b5121b!important">Tout effacer</button></div>
      ${plusS ? `<p class="pv-g">Saison</p><div class="tf-o">${SS.map(x => `<button class="${x === saiDe(side) ? 'on' : ''}" data-act="csais" data-s="${side}" data-k="${esc(x)}">${esc(saisonCourte(x))}</button>`).join('')}</div>` : ''}
      <p class="pv-g">Période</p><div class="tf-o">${P_[side].map(p => `<button class="${nomSel0(side) === p.lab || (!P_[side].some(x => x.lab === nomSel0(side)) && (comboPhases(P_[side], C[side]) || []).some(x => x.k === p.k)) ? 'on' : ''}" data-act="cpre" data-s="${side}" data-k="${p.k}">${esc(p.lab)}</button>`).join('')}</div>
      <p class="pv-g">Adversaire</p><select data-cadvsel="${side}" style="width:100%"><option value="">—</option>${adversaires(M_[side]).map(([k, l]) => `<option value="${esc(k)}" ${nomSel0(side) === 'vs ' + l ? 'selected' : ''}>vs ${esc(l)}</option>`).join('')}</select>
      <p class="pv-g">Ou des matchs précis</p><div class="t-cm">${M_[side].map(m => `<label><input type="checkbox" data-cm="${side}|${esc(m.id)}" ${C[side].includes(m.id) ? 'checked' : ''}><b>${esc(libCode(m))}</b> ${esc(m.adversaire || '')} <span class="mut">${esc(frDate(m.date).slice(0, 5))}</span></label>`).join('')}</div>
      <div class="tf-b"><button data-act="telCmpX">Voir ${C[side].length} match${C[side].length > 1 ? 's' : ''}</button></div></div></div>`; }
  if (!mA.length || !mB.length) return h + `<p class="mut">${vd ? 'Il faut au moins une victoire et une défaite sur cette période.' : 'Choisissez au moins un match dans chaque sélection (touchez « ＋ »).'}</p>`;
  const vue = C.vue === 'j' ? 'j' : 'e', eff = modeCV() === 'eff';
  h += `<div class="seg2 t-seg">${[['e', 'Équipe'], ['j', 'Joueurs']].map(([x, l]) => `<button class="${x === vue ? 'on' : ''}" data-act="cvue" data-k="${x}">${l}</button>`).join('')}</div>
   <div class="t-fl"><div class="seg2 t-seg" style="flex:1;margin:0">${[['moy', 'Moyenne'], ['eff', vue === 'e' ? 'Pour 100 poss.' : `Pour ${baseC()} min`]].map(([k, l]) => `<button class="${(eff ? 'eff' : 'moy') === k ? 'on' : ''}" data-act="cm" data-k="${k}">${l}</button>`).join('')}</div>${legTel(`<li><b>A</b> : ${esc(nomSel('A'))} (${mA.length} match${mA.length > 1 ? 's' : ''}) · <b>B</b> : ${esc(nomSel('B'))} (${mB.length}).</li><li>La meilleure des deux valeurs est en jaune ; à droite, l’écart de B par rapport à A (vert : mieux, rouge : moins bien).</li><li>${eff ? (vue === 'e' ? 'Pour 100 possessions : seulement les matchs dont les possessions sont connues.' : `Pour ${baseC()} min de jeu.`) : 'Moyenne par match.'} Les pourcentages ne changent pas.</li>`)}</div>`;
  const ligne = (lab, a, b, sg, fmt, pct) => { if (a == null && b == null) return ''; const mx = Math.max(Math.abs(a ?? 0), Math.abs(b ?? 0), 1e-9), ok = a != null && b != null && a !== b, aM = ok && (sg > 0 ? a > b : a < b);
    const d = ok ? b - a : null, mieux = d != null && (sg > 0 ? d > 0 : d < 0), ds = d == null ? '' : `B ${d > 0 ? '+' : '−'}${pct ? Math.round(Math.abs(d)) + ' pts' : (Math.abs(d) >= 10 ? Math.round(Math.abs(d)) : n1(Math.abs(d)))}`;
    const bar = (v, best) => `<u><s class="${best ? 'best' : ''}" style="width:${v == null || v <= 0 ? 0 : (100 * v / mx).toFixed(0)}%"></s></u>`;
    return `<div class="t-ab-l"><p><b>${lab}</b><small class="${d == null ? '' : mieux ? 'g' : 'p'}">${ds}</small></p><div><i>A</i>${bar(a, ok && aM)}<em>${pj(a, fmt)}</em></div><div><i class="b">B</i>${bar(b, ok && !aM)}<em>${pj(b, fmt)}</em></div></div>`; };
  const pj = (v, fmt) => v == null && C.vue === 'j' ? '<small class="t-pj">pas joué</small>' : fmt(v);
  if (vue === 'e') {
    const eA = AE(mA), eB = AE(mB);
    for (const [cat, L] of CAT_E) { const lignes = statsDe([[cat, L]]).filter(x => !['a2', 'a3', 'lfa'].includes(x.k)).map(x => ligne(esc(x.lab), valS(x, eA), valS(x, eB), x.sg, v => fmtS(x, v), x.ty === 'pct')).join('');
      if (lignes) h += `<div class="t-c t-abc"><p class="t-lab">${esc(cat)}</p>${lignes}</div>`; }
    return h;
  }
  // joueurs : une stat à la fois (pastille + volet), un joueur par ligne
  const SJ = statsDe(CAT_J), k = SJ.some(x => x.k === st.cmp.telJs) ? st.cmp.telJs : 'pts', x = SJ.find(s => s.k === k);
  h += choixStatJTel(x, k);
  const ids = [...new Set([...mA, ...mB].flatMap(m => Object.keys(m.stats?.joueurs || {})))];
  const R = ids.map(id => ({ j: st.all.j?.find?.(j => j.id === id) || jById(id), a: valS(x, AJ(mA, id)), b: valS(x, AJ(mB, id)) })).filter(r => r.a != null || r.b != null).sort((p, q) => (x.sg > 0 ? -1 : 1) * (((p.b ?? p.a) ?? 0) - ((q.b ?? q.a) ?? 0)));
  return h + `<div class="t-c t-abc">${R.map(r => ligne(esc(nomCourt(r.j)), r.a, r.b, x.sg, v => fmtS(x, v), x.ty === 'pct')).join('') || '<p class="mut">Aucune valeur.</p>'}</div>`;
}
function vComparer() {
  const ms = filtre(st.matchs), C = st.cmp;
  let h = `<div class="tabs">${[['sel', 'Deux sélections'], ['vd', 'Victoires / Défaites'], ['adv', 'Face à un même adversaire']].map(([k, l]) => `<button class="${C.mode === k ? 'on' : ''}" data-act="cmode" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (C.mode === 'adv' && TELV()) { const tout = C.advTout && saisonsConnues().length > 1;
    return `<div class="seg2 t-seg t-seg3">${[['sel', 'Deux sélections'], ['vd', 'Victoires / Défaites'], ['adv', 'Même adversaire']].map(([k, l]) => `<button class="${C.mode === k ? 'on' : ''}" data-act="cmode" data-k="${k}">${l}</button>`).join('')}</div>`
      + (saisonsConnues().length > 1 ? `<div class="seg2 t-seg">${[[0, 'Saison ' + saisonCourte(saisonActive())], [1, 'Toutes les saisons']].map(([x, l]) => `<button class="${+!!tout === x ? "on" : ""}" data-act="cadvT" data-k="${x}">${l}</button>`).join('')}</div>` : '')
      + cmpAdvTel(tout ? st.all.m.slice().sort(S.tri) : ms); }
  if (C.mode === 'adv') { const tout = C.advTout && saisonsConnues().length > 1;
    return h + (saisonsConnues().length > 1 ? `<div class="row cmp-duel"><span class="seg2">${[[0, 'Saison ' + saisonCourte(saisonActive())], [1, 'Toutes les saisons']].map(([x, l]) => `<button class="${+!!tout === x ? "on" : ""}" data-act="cadvT" data-k="${x}">${l}</button>`).join('')}</span><span class="mut">${tout ? 'Les matchs contre ces adversaires sur toutes les saisons (ex. Boves en 2025-2026 et en 2026-2027).' : ''}</span></div>` : '') + vCmpAdv(tout ? st.all.m.slice().sort(S.tri) : ms); }
  const ps = periodes(), vd = C.mode === 'vd';
  // Victoires / Défaites : A = matchs gagnés, B = matchs perdus, sur la période choisie
  const pVD = ps.find(x => x.k === st.tab.cmpVD) || ps[ps.length - 1];
  const gagne = m => m.stats?.equipe && m.stats.equipe.pts > m.stats.equipe.ptsAdv, perdu = m => m.stats?.equipe && m.stats.equipe.pts < m.stats.equipe.ptsAdv;
  if (vd) { C.A = (pVD?.ms || []).filter(gagne).map(m => m.id); C.B = (pVD?.ms || []).filter(perdu).map(m => m.id); }
  // une saison par sélection (Deux sélections) : par défaut la saison affichée
  const SS = saisonsConnues(), plusS = SS.length > 1 && !vd;
  const saiDe = side => vd || !SS.includes(C['s' + side]) ? saisonActive() : C['s' + side];
  const P_ = { A: vd ? ps : periodesS(saiDe('A')), B: vd ? ps : periodesS(saiDe('B')) }, M_ = { A: vd ? ms : msSaison(saiDe('A')), B: vd ? ms : msSaison(saiDe('B')) };
  const diffS = plusS && (saiDe('A') !== saiDe('B') || saiDe('A') !== saisonActive());
  const nomSel0 = side => { if (vd) return side === 'A' ? 'Victoires' : 'Défaites'; const ids = C[side]; if (!ids.length) return 'aucun match'; const eq = L => L.length === ids.length && L.every(id => ids.includes(id));
    const p = P_[side].find(x => eq(x.ms.map(m => m.id))); if (p) return p.lab;
    const cb = comboPhases(P_[side], ids); if (cb) return cb.map(x => x.k === 'COUPE' ? phA('COUPE', saiDe(side)) : phA(x.k, saiDe(side))).join(' + '); const a = adversaires(M_[side]).find(([k]) => eq(M_[side].filter(m => m.adversaire && advNorm(m.adversaire) === k).map(m => m.id))); if (a) return 'vs ' + a[1];
    return ids.length === 1 ? libMatch(st.all.m.find(m => m.id === ids[0]) || { code: '?' }) : ids.length + ' matchs choisis'; };
  const nomSel = side => nomSel0(side) + (diffS && C[side].length ? ' · ' + saisonCourte(saiDe(side)) : '');
  const pick = side => `<section class="grp cmp-sel"><h4><span>Sélection ${side}</span><span>${esc(nomSel(side))} · ${C[side].length} match(s)</span></h4><div class="cmp-in">
    ${plusS ? `<div class="cmp-sai"><span class="lab">Saison</span><span class="seg2">${SS.map(x => `<button class="${x === saiDe(side) ? 'on' : ''}" data-act="csais" data-s="${side}" data-k="${esc(x)}">${saisonCourte(x)}</button>`).join('')}</span></div>` : ''}
    <div class="chips">${P_[side].map(p => `<button class="chip ${nomSel0(side) === p.lab || (!P_[side].some(x => x.lab === nomSel0(side)) && (comboPhases(P_[side], C[side]) || []).some(x => x.k === p.k)) ? 'on' : ''}" data-act="cpre" data-s="${side}" data-k="${p.k}" title="${['SAISON', 'CHAMP'].includes(p.k) ? '' : 'Cliquez sur plusieurs phases pour les combiner'}">${esc(p.lab)}</button>`).join('')}</div>
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
     <label class="grow">Adversaire<br><select data-cadvsel="${side}"><option value="">—</option>${adversaires(M_[side]).map(([k, l]) => `<option value="${esc(k)}" ${nomSel0(side) === 'vs ' + l ? 'selected' : ''}>vs ${esc(l)}</option>`).join('')}</select></label>
     <div class="grow"><span class="lab-f">Matchs</span><details class="dd" ${C.ouvert === side ? 'open' : ''}><summary data-act="cdd" data-s="${side}">${C[side].length ? `${C[side].length} match(s) choisi(s)` : 'Choisir des matchs'}</summary><div class="dd-l">${M_[side].map(m => `<label><input type="checkbox" data-cm="${side}|${esc(m.id)}" ${C[side].includes(m.id) ? 'checked' : ''}> <b>${esc(libCode(m))}</b> ${esc(m.adversaire || '')} <span class="mut">${esc(frDate(m.date))}</span></label>`).join('')}</div></details></div>
     <button class="mini ghost" data-act="cclr" data-s="${side}" style="align-self:flex-end">Vider</button></div></div></section>`;
  if (vd) {
    const nul = (pVD?.ms || []).length - C.A.length - C.B.length;
    const liste = ids => ids.map(id => ms.find(m => m.id === id)).filter(Boolean).sort(S.tri).map(m => `<a class="vd-m" href="#m-${esc(m.id)}">${esc(libCode(m))} · ${esc(m.adversaire || '')} <b>${m.stats.equipe.pts}-${m.stats.equipe.ptsAdv}</b></a>`).join('') || '<span class="mut">aucun</span>';
    h += `<div class="tabs per" style="margin-top:4px">${ps.map(p => `<button class="${p.k === pVD?.k ? 'on' : ''}" data-act="ptab" data-v="cmpVD" data-k="${p.k}">${esc(p.lab)}</button>`).join('')}</div>
    <div class="grid2 cmp-g"><section class="grp cmp-sel vd-v"><h4><span>A · Victoires</span><span>${C.A.length} match(s)</span></h4><div class="cmp-in vd-l">${liste(C.A)}</div></section><section class="grp cmp-sel vd-d"><h4><span>B · Défaites</span><span>${C.B.length} match(s)</span></h4><div class="cmp-in vd-l">${liste(C.B)}</div></section></div>
    ${nul > 0 ? `<p class="mut">${nul} match(s) nul(s) ou sans score, laissé(s) de côté.</p>` : ''}
    ${C.A.length && C.B.length && Math.min(C.A.length, C.B.length) < 3 ? `<div class="issue">Attention : ${Math.min(C.A.length, C.B.length) === C.A.length ? 'les victoires' : 'les défaites'} ne reposent que sur ${Math.min(C.A.length, C.B.length)} match(s). La comparaison sera plus parlante avec davantage de matchs.</div>` : ''}`;
  } else {
    if (plusS) { const [s1, s0] = SS; h += `<div class="row cmp-rac"><span class="lab">Raccourci</span><button class="mini ghost" data-act="cracc" data-a="${esc(s0)}" data-b="${esc(s1)}">Saison ${saisonCourte(s0)} → saison ${saisonCourte(s1)}</button><span class="mut">Choisissez la saison de chaque sélection pour comparer d’une saison à l’autre (équipe, même joueur ou deux joueurs différents).</span></div>`; }
    h += `<div class="grid2 cmp-g">${pick('A')}${pick('B')}</div>`;
  }
  const mA = (vd ? ms : st.all.m).filter(m => C.A.includes(m.id)).sort(S.tri), mB = (vd ? ms : st.all.m).filter(m => C.B.includes(m.id)).sort(S.tri);
  if (TELV()) return comparerTel({ vd, nomSel, nomSel0, P_, M_, SS, plusS, saiDe, ps, pVD, mA, mB, ms });
  if (!mA.length || !mB.length) return h + (vd ? `<p class="mut">Il faut au moins une victoire et une défaite sur cette période pour comparer.</p>` : `<p class="mut">Choisissez au moins un match dans chaque sélection : une phase, un adversaire ou des matchs précis.</p>`);
  const vue = C.vue === 'j' ? 'j' : 'e';
  const tete = (t1) => `<thead><tr><th class="g">${t1}</th><th>A<small class="th2">${esc(nomSel('A'))}</small></th><th>B<small class="th2">${esc(nomSel('B'))}</small></th><th>Évol.</th></tr></thead>`;
  const evo = (a, b, inv) => { if (a != null && b != null && a <= 0) { const d = b - a; return `<td><b class="evo ${Math.abs(d) < .05 ? '' : (inv ? d < 0 : d > 0) ? 'ok' : 'bad'}">${d > 0 ? '+' : ''}${n1(d)}</b></td>`; } const p = S.progression(a, b); if (p == null) return '<td class="mut">–</td>'; const bon = Math.abs(p) < .005 ? '' : (inv ? p < 0 : p > 0) ? 'ok' : 'bad'; return `<td><b class="evo ${bon}">${p > 0 ? '+' : ''}${Math.round(p * 100)} %</b></td>`; };
  // meilleure des deux valeurs en jaune
  const duo = (a, b, inv, f) => { const ok = a != null && b != null && !isNaN(a) && !isNaN(b) && a !== b; const best = ok ? ((inv ? a < b : a > b) ? 'A' : 'B') : ''; return `<td>${xb(best === 'A' ? 'best' : '', f(a), 'fr')}</td><td>${xb(best === 'B' ? 'best' : '', f(b), 'fr')}</td>`; };
  const sousV = (k, opts) => { const v = st.cmp[k] || opts[0][0]; return `<div class="row barre-c"><span class="seg2">${[['e', 'Équipe'], ['j', 'Joueurs']].map(([x, l]) => `<button class="${x === vue ? 'on' : ''}" data-act="cvue" data-k="${x}">${l}</button>`).join('')}</span><span class="seg2">${opts.map(([x, l]) => `<button class="${v === x ? 'on' : ''}" data-act="csub" data-s="${k}" data-k="${x}">${l}</button>`).join('')}</span>${v === 'graph' ? segDE() : ''}<span class="grow"></span>${v === 'tab' ? barreC() : barreMC() + (v === 'graph' ? legAB(nomSel('A'), nomSel('B')) : `<span class="mut">A : ${esc(nomSel('A'))} · B : ${esc(nomSel('B'))}</span>`)}</div>`; };
  const OPT_E = [['theme', 'Par thème'], ['tab', 'Tableau'], ['graph', 'Graphiques']], OPT_J = [['cartes', 'Joueur par joueur'], ['tab', 'Tableau'], ['graph', 'Graphiques']];
  if (vue === 'e' && st.cmp.eqv === 'graph') {
    h += sousV('eqv', OPT_E);
    const eA = AE(mA), eB = AE(mB);
    h += choixStats('gE', CAT_E, CAT_E[0][1].map(x => x[0]));
    const L = choisies('gE', CAT_E); if (!L.length) return h + '<p class="mut">Choisissez au moins une statistique.</p>';
    if ((st.cmp.gm || 'd') === 'd') h += `<div class="rep-row" style="padding:0">${[...new Set(L.map(x => x.cat))].map(c => barresAB(esc(c), L.filter(x => x.cat === c).map(x => { const a = valS(x, eA), b = valS(x, eB); return { lab: esc(x.lab), a, b, fa: fmtS(x, a), fb: fmtS(x, b) }; }))).join('')}</div><p class="mut leg-ext">${noteModeC(0)} Barre noire : A, barre rouge : B ; chaque ligne a sa propre échelle.</p>`;
    else h += `<div class="rep-row" style="padding:0;grid-template-columns:1fr">${barresEvo('Évolution A → B', evoListe(L, x => valS(x, eA), x => valS(x, eB)), '% pour les nombres, points pour les pourcentages ; vert progrès, rouge recul')}</div>`;
    return h;
  }
  if (vue === 'e' && st.cmp.eqv === 'tab') {
    h += sousV('eqv', OPT_E);
    h += tableC('cmpE', COLS_E, [{ lab: 'Sélection A', sous: esc(nomSel('A')), agg: S.aggEquipe(mA) }, { lab: 'Sélection B', sous: esc(nomSel('B')), agg: S.aggEquipe(mB) }].map(g => ({ ...g, evo: [S.aggEquipe(mA), S.aggEquipe(mB)] })), 'Équipe', 170) + legC();
    return h;
  }
  if (vue === 'e') {
    h += sousV('eqv', OPT_E);
    const eA = AE(mA), eB = AE(mB);
    const P = (v, f = n1) => v == null ? '–' : f(v), pc = v => v == null ? '–' : Math.round(v * 100) + ' %';
    const G = [
      ['Bilan', [['Victoires - défaites', null]]],
      ['Points', [['Points marqués', e => e.pts], ['Points encaissés', e => e.ptsAdv, 1], ['Écart', e => e.pts - e.ptsAdv, 0, null, 1], ['Encaissés sur jeu rapide', e => e.ptsJR, 1], ['Encaissés en 2e chance', e => e.pts2c, 1]]],
      ['Tirs', [['% à 2 pts', e => e.tot.a2 ? e.tot.m2 / e.tot.a2 : null, 0, pc], ['% à 3 pts', e => e.tot.a3 ? e.tot.m3 / e.tot.a3 : null, 0, pc], ['% aux LF', e => e.tot.lfa ? e.tot.lfm / e.tot.lfa : null, 0, pc], ['LF tentés', e => e.avg.lfa]]],
      ['Rebonds', [['Rebonds défensifs', e => e.avg.rd], ['% des rebonds défensifs pris', e => e.rdPct, 0, pc], ['Rebonds offensifs', e => e.avg.ro], ['% des tirs ratés repris', e => e.roPct, 0, pc]]],
      ['Possessions et rendements', [['Possessions', e => e.poss], ['Rendement offensif', e => e.rendOff, 0, n2], ['Rendement défensif', e => e.rendDef, 1, n2]]],
      ['Balles perdues et ballons gagnés', [['Ballons gagnés', e => e.avg.bg], ['Balles perdues', e => e.avg.pb, 1], ['Rendement BG / TO', e => e.bgPb, 0, n2], ['Balles perdues par possession', e => e.pbPoss, 1, n2]]],
      ['Actions supplémentaires', [['Fautes provoquées', e => e.avg.fp], ['Éval', e => e.ev], ...(aPC(st.matchs) ? [['Passes décisives', e => e.avg.pd], ['Contres', e => e.avg.ct]] : [])]]
    ];
    let corps = '';
    for (const [g, L] of G) {
      corps += `<tr class="sec"><td colspan="4">${g}</td></tr>`;
      for (const [l, fn, inv, f, dif] of L) {
        if (!fn) { corps += `<tr><td class="nom">${l}</td><td>${xb(eA.v / eA.n > eB.v / eB.n ? 'best' : '', `${eA.v}V - ${eA.d}D`, 'fr')}</td><td>${xb(eB.v / eB.n > eA.v / eA.n ? 'best' : '', `${eB.v}V - ${eB.d}D`, 'fr')}</td><td></td></tr>`; continue; }
        const a = fn(eA), b = fn(eB), d = b - a; corps += `<tr><td class="nom">${l}</td>${duo(a, b, inv, v => P(v, f || n1))}${dif ? `<td><b class="evo ${d > 0 ? 'ok' : d < 0 ? 'bad' : ''}">${d > 0 ? '+' : ''}${n1(d)} pts</b></td>` : evo(a, b, inv)}</tr>`;
      }
    }
    h += `<div class="deco cmp-t"><table class="fixe">${'<colgroup><col style="width:38%"><col><col><col></colgroup>'}${tete('Équipe · ' + (modeCV() === 'eff' ? 'pour 100 possessions' : libModeC()))}<tbody>${corps}</tbody></table></div>`;
  } else {
    const J = joueursDesMatchs(mA.concat(mB));
    const js = (C.js || []).filter(id => J.some(j => j.id === id));
    h += sousV('jv', OPT_J);
    // deux joueurs différents : le joueur A sur la sélection A, le joueur B sur la sélection B (ex. joueur A 26-27 contre joueur B 25-26)
    const duel = C.duel === 1;
    h += `<div class="row cmp-duel"><span class="seg2">${[[0, 'Mêmes joueurs dans A et B'], [1, 'Deux joueurs différents']].map(([x, l]) => `<button class="${+duel === x ? 'on' : ''}" data-act="cduel" data-k="${x}">${l}</button>`).join('')}</span></div>`;
    if (duel) {
      const JA = J.filter(j => mA.some(m => m.stats?.joueurs?.[j.id])), JB = J.filter(j => mB.some(m => m.stats?.joueurs?.[j.id]));
      const idA = JA.some(j => j.id === C.dA) ? C.dA : JA[0]?.id, idB = JB.some(j => j.id === C.dB) ? C.dB : (JB.find(j => j.id !== idA) || JB[0])?.id;
      const opt = (L, v) => L.map(j => `<option value="${esc(j.id)}" ${j.id === v ? 'selected' : ''}>${esc(j.num ?? '')} ${esc(nomJ(j))}</option>`).join('');
      h += `<div class="grid2 cmp-g"><label class="grp cmp-sel duel-c"><h4><span>Joueur A</span><span>sur ${esc(nomSel('A'))}</span></h4><div class="cmp-in"><select data-cduel="A">${opt(JA, idA)}</select></div></label><label class="grp cmp-sel duel-c"><h4><span>Joueur B</span><span>sur ${esc(nomSel('B'))}</span></h4><div class="cmp-in"><select data-cduel="B">${opt(JB, idB)}</select></div></label></div>`;
      if (!idA || !idB) return h + '<p class="mut">Il faut au moins un joueur ayant joué dans chaque sélection.</p>';
      const jA = jById(idA), jB = jById(idB), aA = AJ(mA, idA), aB = AJ(mB, idB), nA = `${esc((jA.prenom || nomJ(jA)).split(' ')[0])} (A)`, nB = `${esc((jB.prenom || nomJ(jB)).split(' ')[0])} (B)`;
      if (st.cmp.jv === 'graph') {
        h += choixStats('gJ', CAT_J, ['pts']);
        const L = choisies('gJ', CAT_J); if (!L.length) return h + '<p class="mut">Choisissez au moins une statistique.</p>';
        const d = (st.cmp.gm || 'd') === 'd';
        h += `<div class="rep-row" style="padding:0;grid-template-columns:1fr">${d ? barresAB(`${nA} contre ${nB}`, L.map(x => { const a = valS(x, aA), b = valS(x, aB); return { lab: esc(x.lab), a, b, fa: fmtS(x, a), fb: fmtS(x, b) }; })) : barresEvo(`De ${nA} à ${nB}`, evoListe(L, x => valS(x, aA), x => valS(x, aB)))}</div>`;
        return h + `<p class="mut leg-ext">${d ? `${noteModeC(1)} Barre noire : ${nA}, barre rouge : ${nB} ; chaque ligne a sa propre échelle.` : `Écart de ${nB} par rapport à ${nA} : % pour les nombres, points pour les pourcentages ; vert : B fait mieux, rouge : B fait moins bien.`}</p>`;
      }
      h += `<div class="cmp-j" style="grid-template-columns:1fr"><div class="deco cmp-t"><table class="fixe"><colgroup><col style="width:36%"><col><col><col></colgroup><thead><tr><th class="g">${libModeC().replace(/^./, c => c.toUpperCase())}</th><th>A · ${esc(jA.num ?? '')} ${esc(nomJ(jA))}<small class="th2">${esc(nomSel('A'))}</small></th><th>B · ${esc(jB.num ?? '')} ${esc(nomJ(jB))}<small class="th2">${esc(nomSel('B'))}</small></th><th>Écart A → B</th></tr></thead><tbody><tr><td class="nom">Matchs joués</td><td>${aA.n}</td><td>${aB.n}</td><td></td></tr>${MET_J.map(([k, l, fn, inv, isP, isM]) => { const a = aA.n ? fn(aA) : null, b = aB.n ? fn(aB) : null; return `<tr><td class="nom">${l}</td>${duo(a, b, inv, v => fmtV(v, isP, isM))}${a != null && b != null ? evo(a, b, inv) : '<td class="mut">–</td>'}</tr>`; }).join('')}</tbody></table></div></div>`;
      return h + `<p class="mut leg-ext"><span class="xb best">Jaune</span> le meilleur des deux joueurs. Écart = (B − A) ÷ A : <b class="evo ok">vert</b> B fait mieux, <b class="evo bad">rouge</b> B fait moins bien.</p>`;
    }
    if (st.cmp.jv === 'graph') {
      h += choixJoueursCmp(J, js);
      h += choixStats('gJ', CAT_J, ['pts']);
      const L = choisies('gJ', CAT_J); if (!L.length) return h + '<p class="mut">Choisissez au moins une statistique.</p>';
      const P = J.filter(j => !js.length || js.includes(j.id)).map(j => ({ j, nom: `${esc(j.num ?? '')} ${esc((j.prenom || nomJ(j)).split(' ')[0])}`, aA: AJ(mA, j.id), aB: AJ(mB, j.id) }));
      const d = (st.cmp.gm || 'd') === 'd';
      if (L.length === 1) { const x = L[0];
        h += `<div class="rep-row" style="padding:0;grid-template-columns:1fr">${d ? barres2(esc(x.lab) + ' · ' + libModeC(), P.map(p => ({ lab: p.nom, a: valS(x, p.aA), b: valS(x, p.aB) })), v => fmtS(x, v)) : barresEvo('Évolution A → B · ' + esc(x.lab), P.map(p => evoItem(x, valS(x, p.aA), valS(x, p.aB), p.nom)))}</div>`;
      } else {
        h += `<div class="rep-row" style="padding:0;grid-template-columns:1fr 1fr">${P.map(p => d ? barresAB(p.nom, L.map(x => { const a = valS(x, p.aA), b = valS(x, p.aB); return { lab: esc(x.lab), a, b, fa: fmtS(x, a), fb: fmtS(x, b) }; })) : barresEvo(p.nom, evoListe(L, x => valS(x, p.aA), x => valS(x, p.aB)))).join('')}</div>`;
      }
      return h + `<p class="mut leg-ext">${d ? noteModeC(1) + ' Barre noire : A, barre rouge : B.' + (L.length > 1 ? ' Une carte par joueur ; chaque ligne a sa propre échelle.' : '') : 'Évolution de A vers B : % pour les nombres, points pour les pourcentages ; vert progrès, rouge recul.'} Joueur absent d’une sélection : pas de barre.</p>`;
    }
    if (st.cmp.jv === 'tab') {
      h += choixJoueursCmp(J, js);
      const Lj = J.filter(j => !js.length || js.includes(j.id)), tous = [...new Set([...mA, ...mB])];
      const G = Lj.map(j => { const aA = S.aggJoueur(mA, j.id), aB = S.aggJoueur(mB, j.id); return { id: j.id, lab: `${esc(j.num ?? '')} ${esc(nomJ(j))}`, sous: 'A et B réunis', parent: S.aggJoueur(tous, j.id), enfants: [{ lab: 'Sélection A', sous: esc(nomSel('A')), agg: aA }, { lab: 'Sélection B', sous: esc(nomSel('B')), agg: aB }], evo: [aA, aB], evoLab: 'Évolution A → B', evoSous: 'A → B' }; });
      h += `<div class="row" style="justify-content:flex-end;margin:-4px 0 8px">${modeC() === 'evo' ? '' : toutDeplier('cmpJ', G.map(g => g.id))}</div>` + tableC('cmpJ', COLS_J, G, 'Joueur') + legC().replace('</p>', ' Touchez un joueur pour voir ses lignes Sélection A et Sélection B.</p>');
      return h;
    }
    h += choixJoueursCmp(J, js, js.length ? 'Détail des joueurs choisis' : 'Résumé de tous les joueurs ; touchez des noms pour le détail');
    if (!js.length) {
      const rows = J.map(j => ({ j, a: AJ(mA, j.id), b: AJ(mB, j.id) }));
      const c = (x, k) => x.n ? (k === 'sec' ? x.sec : x[k]) : null;
      h += `<div class="deco scroll serre"><table><thead><tr><th>#</th><th class="g">Joueur</th><th>MJ A</th><th>MJ B</th><th>Pts A</th><th>Pts B</th><th>Évol.</th><th>Éval A</th><th>Éval B</th><th>Évol.</th><th>Min A</th><th>Min B</th></tr></thead><tbody>${rows.map(({ j, a, b }) => `<tr><td><span class="num">${esc(j.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(j.id)}">${esc(nomJ(j))}</a></td><td>${a.n}</td><td>${b.n}</td>${duo(c(a, 'pts'), c(b, 'pts'), 0, v => v == null ? '–' : n1(v))}${a.n && b.n ? evo(a.pts, b.pts) : '<td class="mut">–</td>'}${duo(c(a, 'ev'), c(b, 'ev'), 0, v => v == null ? '–' : n1(v))}${a.n && b.n ? evo(a.ev, b.ev) : '<td class="mut">–</td>'}${duo(c(a, 'sec'), c(b, 'sec'), 0, v => v == null ? '–' : mmss(v))}</tr>`).join('')}</tbody></table></div>`;
    } else {
      h += `<div class="cmp-j">${js.map(id => { const j = jById(id), aA = AJ(mA, id), aB = AJ(mB, id);
        return `<div class="deco cmp-t"><table class="fixe"><colgroup><col style="width:36%"><col><col><col></colgroup>${tete(`${esc(j?.num ?? '')} ${esc(nomJ(j))}`)}<tbody><tr><td class="nom">Matchs joués</td><td>${aA.n}</td><td>${aB.n}</td><td></td></tr>${MET_J.map(([k, l, fn, inv, isP, isM]) => { const a = aA.n ? fn(aA) : null, b = aB.n ? fn(aB) : null; return `<tr><td class="nom">${l}</td>${duo(a, b, inv, v => fmtV(v, isP, isM))}${a != null && b != null ? evo(a, b, inv) : '<td class="mut">–</td>'}</tr>`; }).join('')}</tbody></table></div>`; }).join('')}</div>`;
    }
  }
  h += `<p class="mut leg-ext">${noteModeC(vue === 'j')} <span class="xb best">Jaune</span> la meilleure des deux sélections. Évolution = (B − A) ÷ A, ou simple différence quand A est négatif ou nul : <b class="evo ok">vert</b> progrès, <b class="evo bad">rouge</b> recul (pour les points encaissés et les balles perdues, une baisse est un progrès).</p>`;
  return h;
}
// Comparer « même adversaire » sur le téléphone : adversaires en pastilles, puis une carte par match (équipe) ou un joueur par ligne
// Même adversaire : adversaires connus, adversaires choisis (le premier au départ) et leurs matchs (ordinateur et téléphone)
function selAdv(ms) {
  const C = st.cmp, advs = adversaires(ms);
  if (!advs.length) return { advs };
  if (!Array.isArray(C.advs)) C.advs = [advs[0][0]];
  C.advs = C.advs.filter(k => advs.some(([x]) => x === k));
  return { advs, sel: ms.filter(m => m.adversaire && C.advs.includes(advNorm(m.adversaire))).sort(S.tri), plusieurs: C.advs.length > 1 };
}
// joueurs qui ont des stats dans au moins un de ces matchs, par numéro
const joueursDesMatchs = sel => tousJoueurs().filter(j => sel.some(m => m.stats?.joueurs?.[j.id])).sort((x, y) => (x.num ?? 999) - (y.num ?? 999));
// Comparer (ordinateur) : pastilles des joueurs à détailler (aucune = tous) ; note = texte à droite
const choixJoueursCmp = (J, js, note = js.length ? js.length + ' joueur(s) choisi(s)' : 'Tous les joueurs') => `<div class="selj"><span class="lab">Joueurs</span><span class="chips">${J.map(j => `<button class="chip ${js.includes(j.id) ? 'on' : ''}" data-act="cjs" data-id="${esc(j.id)}">${esc(j.num ?? '')} ${esc((j.prenom || nomJ(j)).split(' ')[0])}</button>`).join('')}</span><button class="mini ghost" data-act="cjs" data-id="" ${js.length ? '' : 'disabled'}>Tous</button><span class="mut">${note}</span></div>`;
function cmpAdvTel(ms) {
  const C = st.cmp, { advs, sel, plusieurs } = selAdv(ms);
  if (!advs.length) return '<div class="card"><p>Aucun adversaire renseigné pour l’instant.</p></div>';
  let h = `<div class="selj"><span class="lab">Adversaires</span><span class="chips">${advs.map(([k, l]) => `<button class="chip ${C.advs.includes(k) ? 'on' : ''}" data-act="cadvs" data-k="${esc(k)}">${esc(l)}</button>`).join('')}<button class="chip ${C.advs.length === advs.length ? 'on' : ''}" data-act="cadvs" data-k="*">Tous les adversaires</button></span></div>`;
  if (!sel.length) return h + '<p class="mut">Choisissez au moins un adversaire.</p>';
  const vue = st.cmp.advTel === 'j' ? 'j' : 'e';
  h += `<div class="seg2 t-seg">${[['e', 'Équipe'], ['j', 'Joueurs']].map(([k, l]) => `<button class="${vue === k ? 'on' : ''}" data-act="csub" data-s="advTel" data-k="${k}">${l}</button>`).join('')}</div>`;
  // tableau à bandeau noir : une colonne par match (code, résultat), du plus ancien au plus récent
  const plSais = new Set(sel.map(saisonDe)).size > 1, sCourt = s => esc(String(s).slice(2, 4) + '-' + String(s).slice(7, 9));
  const tete = sel.map(m => { const e = m.stats.equipe, r = e.pts > e.ptsAdv ? 'g' : e.pts < e.ptsAdv ? 'p' : 'n';
    return `<th><a href="#m-${esc(m.id)}">${esc(m.code || libCode(m))}</a>${plSais ? `<small class="n">${sCourt(saisonDe(m))}</small>` : ''}<small class="${r}">${r === 'g' ? 'V' : r === 'p' ? 'D' : 'N'} ${e.pts}-${e.ptsAdv}</small>${plusieurs ? `<small class="n">${esc((m.adversaire || '').replace(/^(US|ASCC|BC|SC|AS)\s+/i, '').split(' ')[0])}</small>` : ''}</th>`; }).join('');
  const tab = (nom, lignes) => `<div class="t-tab t-advx"><table class="t-t no-tri"><thead><tr><th class="t-nom">${nom}</th>${tete}</tr></thead><tbody>${lignes}</tbody></table></div>`;
  if (vue === 'e') {
    const E = m => m.stats.equipe, pc = (x, y) => y ? x / y : null, pct = v => Math.round(100 * v) + '%';
    const S9 = [['Pts / poss.', m => S.rendOffM(E(m)), 1, n2], ['% 2 pts', m => pc(E(m).m2, E(m).a2), 1, pct], ['% 3 pts', m => pc(E(m).m3, E(m).a3), 1, pct], ['% LF', m => pc(E(m).lfm, E(m).lfa), 1, pct], ['Reb. déf.', m => E(m).rd, 1, x => x], ['Reb. off.', m => E(m).ro, 1, x => x], ['Ballons gagnés', m => E(m).bg, 1, x => x], ['Balles perdues', m => E(m).pb, -1, x => x], ['Éval', m => E(m).ev, 1, x => x]];
    h += tab('Équipe', S9.map(([l, f, sg, fm]) => { const v = sel.map(f), gg = extremes(v, sg); return `<tr><td class="t-nom">${l}</td>${v.map(y => `<td>${xb(gg(y), y == null ? '–' : fm(y))}</td>`).join('')}</tr>`; }).join(''));
    return h + legTel(`<li>Une colonne par match, du plus ancien au plus récent, avec le score.</li><li><span class="xb best">Jaune</span> le meilleur de ces ${sel.length} matchs, <span class="xb worst">rouge</span> le moins bon.</li><li>Touchez le code d’un match pour l’ouvrir.</li>`);
  }
  // joueurs : une stat à la fois ; une ligne par joueur, une case par match
  const SJ = statsDe(CAT_J), k = SJ.some(x => x.k === st.cmp.telJs) ? st.cmp.telJs : 'pts', x = SJ.find(s => s.k === k);
  h += choixStatJTel(x, k);
  const J = joueursDesMatchs(sel);
  h += tab('Joueur', J.map(j => { const v = sel.map(m => { const ag = S.aggJoueur([m], j.id); return ag.n ? valS(x, ag) : null; }), gg = extremes(v, x.sg);
    return `<tr><td class="t-nom">${esc(nomCourt(j))}</td>${v.map((y, i) => `<td>${sel[i].stats?.joueurs?.[j.id] ? xb(gg(y), fmtS(x, y)) : '<small>abs.</small>'}</td>`).join('')}</tr>`; }).join(''));
  return h + legTel(`<li>Une colonne par match, du plus ancien au plus récent, avec le score.</li><li><span class="xb best">Jaune</span> son meilleur match, <span class="xb worst">rouge</span> son moins bon ; « abs. » : il n’a pas joué.</li>`);
}
function vCmpAdv(ms) {
  const C = st.cmp, { advs, sel, plusieurs } = selAdv(ms);
  if (!advs.length) return `<div class="card"><p>Aucun adversaire renseigné pour l’instant. Les adversaires viennent de la feuille de match ou du calendrier.</p></div>`;
  const tousA = C.advs.length === advs.length;
  const met = MET_J.find(x => x[0] === C.met) || MET_J[0];
  const nomA = tousA ? 'tous les adversaires' : C.advs.map(k => advs.find(([x]) => x === k)[1]).join(', ');
  let h = `<div class="selj"><span class="lab">Adversaires</span><span class="chips">${advs.map(([k, l]) => `<button class="chip ${C.advs.includes(k) ? 'on' : ''}" data-act="cadvs" data-k="${esc(k)}">${esc(l)}</button>`).join('')}</span><button class="mini ${tousA ? '' : 'ghost'}" data-act="cadvs" data-k="*">Tous les adversaires</button><span class="pill noir">${sel.length} match(s)</span><span class="mut">Touchez plusieurs adversaires pour les regrouper.</span></div>`;
  if (!sel.length) return h + '<p class="mut">Choisissez au moins un adversaire.</p>';
  const ex = (f, inv) => { const g = extremes(sel.map(f), inv ? -1 : 1); return m => g(f(m)); };
  const E = m => m.stats.equipe, rp = m => S.rendOffM(E(m)), p2 = m => E(m).a2 ? [E(m).m2 / E(m).a2, E(m).a2] : null, p3 = m => E(m).a3 ? [E(m).m3 / E(m).a3, E(m).a3] : null, plf = m => E(m).lfa ? [E(m).lfm / E(m).lfa, E(m).lfa] : null;
  const X = { rp: ex(rp), p2: ex(p2), p3: ex(p3), lf: ex(plf), rd: ex(m => E(m).rd), ro: ex(m => E(m).ro), bg: ex(m => E(m).bg), pb: ex(m => E(m).pb, 1), ev: ex(m => E(m).ev) };
  h += `<section class="grp" style="margin-bottom:16px"><h4><span>Équipe · match par match</span><span>vs ${esc(nomA)}</span></h4><div class="deco plat scroll"><table><thead><tr><th class="g">Match</th><th>Score</th><th>Pts / poss.</th><th>% 2 pts</th><th>% 3 pts</th><th>% LF</th><th>RD</th><th>RO</th><th>BG</th><th>TO</th><th>Éval</th></tr></thead><tbody>${sel.map(m => { const e = E(m); return `<tr style="cursor:pointer" data-go="m-${esc(m.id)}"><td class="nom">${esc(libCode(m))}${plusieurs ? ' · ' + esc(m.adversaire || '') : ''}<small>${esc(frDate(m.date))}</small></td><td class="big"><b class="${e.pts > e.ptsAdv ? 'ok' : 'bad'}">${e.pts > e.ptsAdv ? 'V' : 'D'}</b> ${e.pts} - ${e.ptsAdv}</td><td>${xb(X.rp(m), n2(rp(m)), 'fr')}</td><td>${xb(X.p2(m), pct(e.m2, e.a2), 'fr')}</td><td>${xb(X.p3(m), pct(e.m3, e.a3), 'fr')}</td><td>${xb(X.lf(m), pct(e.lfm, e.lfa), 'fr')}</td><td>${xb(X.rd(m), e.rd)}</td><td>${xb(X.ro(m), e.ro)}</td><td>${xb(X.bg(m), e.bg)}</td><td>${xb(X.pb(m), e.pb)}</td><td class="big">${xb(X.ev(m), e.ev)}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  const Jadv = joueursDesMatchs(sel);
  const js = (C.js || []).filter(id => Jadv.some(j => j.id === id));
  const av = ['tab', 'graph'].includes(st.cmp.advv) ? st.cmp.advv : 'stat';
  const gaV = st.cmp.ga === 'j' ? 'j' : 'e';
  h += `<div class="row barre-c"><span class="seg2">${[['stat', 'Stat par stat'], ['tab', 'Toutes les stats'], ['graph', 'Graphiques']].map(([v, l]) => `<button class="${av === v ? 'on' : ''}" data-act="csub" data-s="advv" data-k="${v}">${l}</button>`).join('')}</span>${av === 'graph' ? `<span class="seg2">${[['e', 'Équipe'], ['j', 'Joueurs']].map(([k, l]) => `<button class="${gaV === k ? 'on' : ''}" data-act="csub" data-s="ga" data-k="${k}">${l}</button>`).join('')}</span>${segDE()}` : ''}<span class="grow"></span>${av === 'tab' ? barreC() : ''}</div>`;
  if (!(av === 'graph' && gaV === 'e')) h += choixJoueursCmp(Jadv, js);
  if (av === 'graph') {
    const ga = st.cmp.ga === 'j' ? 'j' : 'e', d = (st.cmp.gm || 'd') === 'd', labs = sel.map(m => libCode(m) + (plusieurs ? ' ' + (m.adversaire || '').replace(/^(US|ASCC|BC|SC)\s+/i, '').split(' ')[0] : ''));
    const premier = (L, f) => L.length ? f(L[0]) : null, dernier = (L, f) => L.length ? f(L[L.length - 1]) : null;
    if (ga === 'e') {
      h += choixStats('gEa', CAT_E, ['pts', 'p2', 'p3', 'plf']);
      const L = choisies('gEa', CAT_E); if (!L.length) return h + '<p class="mut">Choisissez au moins une statistique.</p>';
      const aggs = sel.map(m => S.aggEquipe([m]));
      h += d ? `<div class="rep-row" style="padding:0;grid-template-columns:1fr">${series('Équipe · match par match', labs, L.map(x => ({ lab: esc(x.lab), v: aggs.map(a => valS(x, a)), f: v => fmtS(x, v) })))}</div>`
        : `<div class="rep-row" style="padding:0;grid-template-columns:1fr">${barresEvo(`Évolution · ${esc(labs[0])} → ${esc(labs[labs.length - 1])}`, evoListe(L, x => valS(x, aggs[0]), x => valS(x, aggs[aggs.length - 1])), 'du premier au dernier match ; vert progrès, rouge recul')}</div>`;
      return h;
    }
    h += choixStats('gJa', CAT_J, ['pts']);
    const L = choisies('gJa', CAT_J); if (!L.length) return h + '<p class="mut">Choisissez au moins une statistique.</p>';
    const P = Jadv.filter(j => !js.length || js.includes(j.id)).map(j => { const par = sel.map(m => S.aggJoueur([m], j.id)), joues = par.filter(a => a.n); return { nom: `${esc(j.num ?? '')} ${esc((j.prenom || nomJ(j)).split(' ')[0])}`, par, joues }; });
    if (L.length === 1) { const x = L[0];
      h += `<div class="rep-row" style="padding:0;grid-template-columns:1fr">${d ? series(esc(x.lab) + ' · match par match', labs, P.map(p => ({ lab: p.nom, v: p.par.map(a => valS(x, a)), f: v => fmtS(x, v) }))) : barresEvo('Évolution 1er → dernier match joué · ' + esc(x.lab), P.map(p => evoItem(x, premier(p.joues, a => valS(x, a)), dernier(p.joues, a => valS(x, a)), p.nom)))}</div>`;
    } else h += `<div class="rep-row" style="padding:0;grid-template-columns:1fr 1fr">${P.map(p => d ? series(p.nom, labs, L.map(x => ({ lab: esc(x.lab), v: p.par.map(a => valS(x, a)), f: v => fmtS(x, v) }))) : barresEvo(p.nom, evoListe(L, x => premier(p.joues, a => valS(x, a)), x => dernier(p.joues, a => valS(x, a))), 'premier → dernier match joué')).join('')}</div>`;
    return h + `<p class="mut leg-ext">${d ? 'Une colonne par match, la valeur au-dessus ; chaque ligne a sa propre échelle. « abs. » : joueur absent.' : 'Évolution du premier au dernier match joué parmi ces matchs : % pour les nombres, points pour les pourcentages ; vert progrès, rouge recul.'}</p>`;
  }
  if (av === 'tab') {
    const G = Jadv.filter(j => !js.length || js.includes(j.id)).map(j => { const joues = sel.filter(m => m.stats?.joueurs?.[j.id]); return { id: j.id, lab: `${esc(j.num ?? '')} ${esc(nomJ(j))}`, sous: 'tous les matchs', parent: S.aggJoueur(sel, j.id), enfants: sel.map(m => ({ lab: esc(libCode(m)) + (plusieurs ? ' · ' + esc(m.adversaire || '') : ''), sous: esc(frDate(m.date)), agg: S.aggJoueur([m], j.id) })), evo: joues.length > 1 ? [S.aggJoueur([joues[0]], j.id), S.aggJoueur([joues[joues.length - 1]], j.id)] : null, evoLab: 'Évolution 1er → dernier', evoSous: joues.length > 1 ? `${esc(libCode(joues[0]))} → ${esc(libCode(joues[joues.length - 1]))}` : '' }; });
    return h + `<div class="row" style="justify-content:flex-end;margin:-4px 0 8px">${modeC() === 'evo' ? '' : toutDeplier('cmpA', G.map(g => g.id))}</div>` + tableC('cmpA', COLS_J, G, 'Joueur') + legC().replace('(calculée sur les moyennes)', '(du premier au dernier match joué parmi ces matchs)').replace('</p>', ' Touchez un joueur pour voir chaque match.</p>');
  }
  const [k, lab, fn, inv, isP, isM] = met;
  const rows = Jadv.filter(j => !js.length || js.includes(j.id)).map(j => ({ j, v: sel.map(m => { const a = S.aggJoueur([m], j.id); return a.n ? fn(a) : null; }) })).filter(r => r.v.some(x => x != null));
  const exC = sel.map((m, i) => extremes(rows.map(r => r.v[i]), inv ? -1 : 1));
  h += `<div class="row" style="align-items:center;gap:8px;margin:0 0 10px;flex-wrap:wrap"><span class="lab-f">Statistique des joueurs</span><span class="seg2">${MET_J.filter(x => dispo(x[0])).map(([kk, l]) => `<button class="${kk === k ? 'on' : ''}" data-act="cmet" data-k="${kk}">${l}</button>`).join('')}</span></div>
  <section class="grp"><h4><span>Joueurs · ${esc(lab)}</span><span>match par match</span></h4><div class="deco plat scroll serre"><table><thead><tr><th>#</th><th class="g">Joueur</th>${sel.map(m => `<th>${esc(libCode(m))}<small class="th2">${plusieurs ? esc((m.adversaire || '').replace(/^(US|ASCC|BC|SC)\s+/i, '').split(' ')[0]) + ' · ' : ''}${esc(frDate(m.date))}</small></th>`).join('')}<th>1er → dernier</th></tr></thead><tbody>${rows.map(({ j, v }) => { const pres = v.filter(x => x != null); return `<tr><td><span class="num">${esc(j.num ?? '')}</span></td><td class="nom"><a href="#j-${esc(j.id)}">${esc(nomJ(j))}</a></td>${v.map((x, i) => `<td>${x == null ? '<span class="mut">abs.</span>' : xb(exC[i](x), fmtV(x, isP, isM), 'fr')}</td>`).join('')}${pres.length > 1 ? (() => { const p = S.progression(pres[0], pres[pres.length - 1]); return p == null ? '<td class="mut">–</td>' : `<td><b class="evo ${Math.abs(p) < .005 ? '' : (inv ? p < 0 : p > 0) ? 'ok' : 'bad'}">${p > 0 ? '+' : ''}${Math.round(p * 100)} %</b></td>`; })() : '<td class="mut">–</td>'}</tr>`; }).join('')}</tbody></table></div></section>`;
  return h;
}

// ---------------- vue : joueurs ----------------
function vJoueurs() {
  const L = st.joueurs.slice().sort((x, y) => (x.actif === false) - (y.actif === false) || (x.num ?? 999) - (y.num ?? 999));
  const nA = L.filter(j => j.actif !== false).length, ed = canEdit();
  const av = j => j.photo ? `<img class="av" src="${esc(j.photo)}" alt="">` : `<span class="av av-n">${esc(j.num ?? '?')}</span>`;
  let h = `<div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">${esc(st.cfg.equipe || 'BBCO')} · saison ${esc(saisonActive())}</span><h2>Effectif</h2></div><div class="score" style="font-size:44px;text-align:right">${nA}<small style="display:block;font:500 13px 'Sans';letter-spacing:.06em;color:#ccc">joueurs actifs${L.length > nA ? ` · ${L.length - nA} inactif(s)` : ''}</small></div></div>`;
  if (TELV() && !st.tab.telEffEd) return h + `<div class="eff-g">${L.filter(j => j.actif !== false).map(j => `<a class="eff-c" href="#j-${esc(j.id)}">${av(j)}<span class="eff-n"><b>${esc(j.prenom || '')}</b> ${esc(j.nom || '')}</span><span class="num">${esc(j.num ?? '')}</span></a>`).join('')}</div>${ed ? '<button class="ghost" data-act="ptab" data-v="telEffEd" data-k="1" style="width:100%;margin-top:12px">Modifier l’effectif</button>' : ''}`;
  if (TELV() && ed) h += '<button class="ghost" data-act="ptab" data-v="telEffEd" data-k="" style="width:100%;margin-bottom:10px">Terminé</button>';
  if (!ed) return h + `<div class="eff-g">${L.filter(j => j.actif !== false).map(j => `<a class="eff-c" href="#j-${esc(j.id)}">${av(j)}<span class="eff-n"><b>${esc(j.prenom || '')}</b> ${esc(j.nom || '')}</span><span class="num">${esc(j.num ?? '')}</span></a>`).join('')}</div>`;
  h += `<div class="row barre-c"><span class="mut grow">Touchez un champ pour le modifier : c’est enregistré aussitôt. « Noms dans Donkidunk » : le nom du bouton joueur dans le CSV (plusieurs possibles, séparés par des virgules). Un joueur inactif n’est plus compté absent.</span><button data-act="addJ">Ajouter un joueur</button></div>
  <div class="deco scroll eff"><table><colgroup><col style="width:70px"><col style="width:76px"><col style="width:18%"><col style="width:20%"><col><col style="width:90px"><col style="width:130px"></colgroup><thead><tr><th>N°</th><th>Photo</th><th class="g">Prénom</th><th class="g">Nom</th><th class="g">Noms dans Donkidunk</th><th>Actif</th><th></th></tr></thead><tbody>${L.map(j => `<tr class="${j.actif === false ? 'inactif' : ''}">
   <td><input class="in-num" data-jf="${esc(j.id)}|num" value="${esc(j.num ?? '')}" inputmode="numeric" aria-label="Numéro"></td>
   <td><label class="av-up" title="${j.photo ? 'Changer la photo' : 'Ajouter une photo'}">${j.photo ? av(j) : '<span class="av av-v">+</span>'}<span class="ovl">Photo</span><input type="file" accept="image/*" data-photo="${esc(j.id)}" hidden></label></td>
   <td><input class="in-t" data-jf="${esc(j.id)}|prenom" value="${esc(j.prenom || '')}" aria-label="Prénom"></td>
   <td><input class="in-t in-nom" data-jf="${esc(j.id)}|nom" value="${esc(j.nom || '')}" aria-label="Nom"></td>
   <td><input class="in-t" data-jf="${esc(j.id)}|alias" value="${esc((j.alias || []).join(', '))}" placeholder="—" aria-label="Noms dans Donkidunk"></td>
   <td><label class="sw"><input type="checkbox" data-jf="${esc(j.id)}|actif" ${j.actif !== false ? 'checked' : ''}><i></i></label></td>
   <td><a class="btn-fiche" href="#j-${esc(j.id)}">Fiche →</a></td></tr>`).join('')}</tbody></table></div>`;
  return h;
}
// fiche d'un joueur sur le téléphone : en-tête, 5 chiffres clés, période en pastille, onglets Ses matchs / Moyennes / Progression
function joueurTel(j, id, ps, cur) {
  const a = S.aggJoueur(cur.ms, id), t = a.tot || {}, ratio = (bg, pb) => bg == null || !pb ? null : bg / pb;
  const regPs = ps.filter(p => S.PHASES.includes(p.k)), iP = regPs.indexOf(cur), sAv = iP === 0 && cur.k === S.PHASES[0] ? saisonsConnues().filter(s => s < saisonActive()).sort().pop() : null,
    prevP = iP > 0 ? regPs[iP - 1] : sAv && S.aggJoueur(msSaison(sAv), id).n ? { k: saisonCourte(sAv), lab: 'Saison ' + sAv, ms: msSaison(sAv) } : null, pa = prevP ? S.aggJoueur(prevP.ms, id) : null;
  const r = ratio(t.bg, t.pb), vue = ['m', 'moy', 'pro'].includes(st.tab.fjV) ? st.tab.fjV : 'm';
  let h = `<div class="t-fjh"><div class="t-fjp">${j.photo ? `<img src="${esc(j.photo)}" alt="">` : `<span>${esc((j.prenom || '?')[0])}</span>`}<b>${esc(j.num ?? '?')}</b></div><div style="min-width:0"><p class="t-lab">${esc(st.cfg.equipe || '')} · ${esc(saisonActive())}</p><b class="t-fjn">${esc(j.prenom || '')} ${esc(j.nom || '')}</b></div></div>
   <div class="t-k5">${[['Matchs', a.n || 0], ['Pts', a.n ? n1(a.pts) : '–'], ['Éval', a.ev == null ? '–' : n1(a.ev)], ['Min', a.sec == null ? '–' : mmss(a.sec)], ['BG / TO', r == null ? '–' : n2(r)]].map(([l, v], i) => `<div class="t-c${i === 4 ? ' or' : ''}"><p class="t-lab">${l}</p><b>${v}</b></div>`).join('')}</div>
   <div class="tabs per">${ps.map(p => `<button class="${p === cur ? 'on' : ''}" data-act="ptab" data-v="fj" data-k="${p.k}">${esc(p.lab)}</button>`).join('')}</div>
   <div class="t-ong">${[['m', 'Ses matchs'], ['moy', 'Moyennes'], ['pro', 'Progression']].map(([k, l]) => `<button class="${k === vue ? 'on' : ''}" data-act="ptab" data-v="fjV" data-k="${k}">${l}</button>`).join('')}</div>`;
  const nonJ = cur.ms.filter(m => !m.stats?.joueurs?.[id] && m.absences?.[id]);
  // match non joué : motif d'absence (et blessure) modifiables aussi sur le téléphone
  const ligAbsTel = (m, ab) => { const ed = canEdit(), bl = estBlessure(ab.raison);
    const txt = ab.raison ? `Absent · ${esc(ab.raison)}${bl ? (ab.blessure ? ' · ' + esc(ab.blessure) : ' · <b class="abs-manq">blessure à préciser</b>') : ''}` : '<b class="abs-manq">Pas joué · motif à indiquer</b>';
    const choix = ed ? `<div class="t-absc"><select class="abs-sel" data-abs="${esc(m.id)}|${esc(id)}" aria-label="Motif d’absence"><option value="">${ab.raison ? 'Changer le motif…' : 'Indiquer le motif…'}</option>${optsRaisons(ab.raison)}</select>${bl ? `<select class="abs-sel abs-bl" data-bless="${esc(m.id)}|${esc(id)}" aria-label="Quelle blessure"><option value="">${ab.blessure ? 'Changer la blessure…' : 'Quelle blessure ?'}</option>${optsBlessures(ab.blessure)}</select>` : ''}</div>` : '';
    return `<tr class="t-absr"><td colspan="5"><b>${esc(m.code || '')}</b> ${esc(m.adversaire || '')} <small style="color:var(--mut)">${esc(frDate(m.date).slice(0, 5))}</small><span class="t-abst">${txt}</span>${choix}</td></tr>`; };
  if (vue === 'm') {
    const L = (a.lignes || []).slice().sort((x, y) => S.tri(x.m, y.m)).map(x => ({ ...x, r: ratio(x.s.bg, x.s.pb) }));
    const col = (f, sg = 1) => { const g = extremes(L.map(f), sg); return x => g(f(x)); };
    const C = { pts: col(x => S.ptsOf(x.s)), ev: col(x => x.s.ev), r: col(x => x.r) };
    const ab = cur.ms.filter(m => nonJ.includes(m)).map(m => ({ m, abs: m.absences[id] }));
    const tous = [...L.map(x => ({ m: x.m, x })), ...ab].sort((p, q) => S.tri(p.m, q.m));
    h += `<div class="t-tab"><table class="t-t"><thead><tr><th class="t-nom">Match</th><th>Min</th><th>Pts</th><th>Éval</th><th>BG/TO</th></tr></thead><tbody>${tous.map(o => o.x ? `<tr class="t-jl" data-go="m-${esc(o.m.id)}"><td class="t-nom"><b>${esc(o.m.code || '')}</b> ${esc(o.m.adversaire || '')} <small style="color:var(--mut)">${esc(frDate(o.m.date).slice(0, 5))}</small></td><td class="mn">${o.x.s.sec == null ? '–' : mmss(o.x.s.sec)}</td><td>${xb(C.pts(o.x), o.x.s.pts ?? S.ptsOf(o.x.s))}</td><td>${xb(C.ev(o.x), o.x.s.ev ?? '–')}</td><td>${xb(C.r(o.x), o.x.r == null ? '–' : n2(o.x.r))}</td></tr>`
      : ligAbsTel(o.m, o.abs)).join('') || '<tr><td colspan="5" class="mut">Aucun match sur cette période.</td></tr>'}</tbody></table></div>`
      + legTel('<li><span class="xb best">Jaune</span> son meilleur match, <span class="xb worst">rouge</span> son moins bon.</li><li>BG/TO : ballons gagnés pour une balle perdue (plus c’est haut, mieux c’est).</li><li>Touchez un match pour l’ouvrir. Un match non joué affiche son motif d’absence, modifiable ici.</li>');
    return h;
  }
  const V = x => x == null ? '–' : n1(x), P = (m, t_) => t_ ? Math.round(100 * m / t_) + ' %' : '–';
  if (vue === 'moy') {
    if (!a.n) return h + '<p class="mut">Aucun match joué sur cette période.</p>';
    const tiles = [['Points', n1(a.pts)], ['Minutes', a.sec == null ? '–' : mmss(a.sec)], ['Éval', V(a.ev)], ['% à 2 pts', P(t.m2, t.a2)], ['% à 3 pts', P(t.m3, t.a3)], ['% aux LF', P(t.lfm, t.lfa)], ['Reb. off.', V(a.avg.ro)], ['Reb. déf.', V(a.avg.rd)], ['Fautes prov.', V(a.avg.fp)], ['BG', V(a.avg.bg)], ['TO', V(a.avg.pb)], ['BG / TO', r == null ? '–' : n2(r)], ...(a.nk.pd || a.nk.ct ? [['Passes déc.', V(a.avg.pd)], ['Contres', V(a.avg.ct)]] : [])];
    return h + `<div class="t-moy">${tiles.map(([l, v]) => `<div class="t-c"><p class="t-lab">${l}</p><b>${v}</b></div>`).join('')}</div><p class="mut" style="margin:6px 2px">Moyennes par match sur ${a.n} match${a.n > 1 ? 's' : ''} joué${a.n > 1 ? 's' : ''} ; pourcentages sur l’ensemble des tirs.</p>${legTel('<li><b>BG</b> : ballons gagnés.</li><li><b>TO</b> (turnovers) : balles perdues.</li><li><b>BG / TO</b> : ballons gagnés pour une balle perdue.</li>')}`;
  }
  if (!pa?.n || !a.n) return h + `<p class="mut">${prevP ? `Pas de match joué en ${esc(prevP.lab)} pour comparer.` : cur.k === S.PHASES[0] ? 'Pas de stats la saison passée pour comparer la phase 1.' : 'Choisissez une phase dans « ＋ Filtres » : elle est comparée à la phase précédente (la phase 1 à la saison passée).'}</p>`;
  const ta = pa.tot || {}, items = [['Points', pa.pts, a.pts, 1], ['Éval', pa.ev, a.ev, 1], ['Minutes', pa.sec == null ? null : pa.sec / 60, a.sec == null ? null : a.sec / 60, 1], ['% à 2 pts', ta.a2 ? 100 * ta.m2 / ta.a2 : null, t.a2 ? 100 * t.m2 / t.a2 : null, 1, 1], ['% à 3 pts', ta.a3 ? 100 * ta.m3 / ta.a3 : null, t.a3 ? 100 * t.m3 / t.a3 : null, 1, 1], ['% aux LF', ta.lfa ? 100 * ta.lfm / ta.lfa : null, t.lfa ? 100 * t.lfm / t.lfa : null, 1, 1], ['Rebonds', (pa.avg.ro || 0) + (pa.avg.rd || 0), (a.avg.ro || 0) + (a.avg.rd || 0), 1], ['BG', pa.avg.bg, a.avg.bg, 1], ['TO', pa.avg.pb, a.avg.pb, -1], ['BG / TO', ratio(ta.bg, ta.pb), r, 1, 0, 1], ['Fautes prov.', pa.avg.fp, a.avg.fp, 1]];
  const lig = ([lab, x, y, sg, pct, r2]) => { if (x == null && y == null) return ''; const mx = Math.max(Math.abs(x ?? 0), Math.abs(y ?? 0), 1e-9), ok = x != null && y != null && Math.abs(x - y) > 1e-9, d = ok ? y - x : null, mieux = d != null && (sg > 0 ? d > 0 : d < 0), f = v => v == null ? '–' : pct ? Math.round(v) + ' %' : r2 ? n2(v) : n1(v);
    const bar = (v, best) => `<u><s class="${best ? 'best' : ''}" style="width:${v == null || v <= 0 ? 0 : (100 * v / mx).toFixed(0)}%"></s></u>`;
    return `<div class="t-ab-l"><p><b>${lab}</b><small class="${d == null ? '' : mieux ? 'g' : 'p'}">${d == null ? '' : (d > 0 ? '+' : '−') + (pct ? Math.round(Math.abs(d)) + ' pts' : r2 ? n2(Math.abs(d)) : n1(Math.abs(d)))}</small></p><div><i>${esc(prevP.k)}</i>${bar(x, ok && !mieux)}<em>${f(x)}</em></div><div><i class="b">${esc(cur.k)}</i>${bar(y, ok && mieux)}<em>${f(y)}</em></div></div>`; };
  return h + `<div class="t-c t-abc t-pro"><p class="t-lab">${esc(prevP.lab)} → ${esc(cur.lab)} · moyennes par match</p>${items.map(lig).join('')}</div>`;
}
function vJoueur(id) {
  const j = jById(id); if (!j) return `<p>Joueur introuvable. <a href="#joueurs">Retour</a></p>`;
  const ps = periodes().filter(p => S.aggJoueur(p.ms, id).n || p.ms.some(m => m.absences?.[id]));
  const tout = S.aggJoueur(filtre(st.matchs), id);
  let h = `<p><a class="retour" href="#joueurs">← Effectif</a></p><div class="bloc fj-b"><span class="fj-num">${esc(j.num ?? '?')}</span>${j.photo ? `<img class="fj-ph" src="${esc(j.photo)}" alt="">` : ''}<div class="grow"><span class="lab" style="color:#e9bd6c">${esc(st.cfg.equipe || '')} · saison ${esc(saisonActive())}</span><h2>${esc(j.prenom || '')} ${esc(j.nom || '')}</h2></div>
   ${tout.n ? `<div class="fj-k"><div class="fj-mj"><b>${tout.n}</b><span>match${tout.n > 1 ? 's' : ''} joué${tout.n > 1 ? 's' : ''}</span></div><div class="fj-s"><span><b>${n1(tout.pts)}</b> pts / match</span><span><b>${n1(tout.ev)}</b> éval</span></div></div>` : ''}</div>`;
  if (!ps.length) return h + '<p class="mut">Aucun match joué pour ce filtre.</p>';
  const cur = ps.find(p => p.k === st.tab.fj) || ps[ps.length - 1];
  if (TELV()) return joueurTel(j, id, ps, cur);
  h += `<div class="tabs per">${ps.map(p => `<button class="${p === cur ? 'on' : ''}" data-act="ptab" data-v="fj" data-k="${esc(p.k)}">${esc(p.lab)}</button>`).join('')}</div>`;
  const a = S.aggJoueur(cur.ms, id), regPs = ps.filter(p => S.PHASES.includes(p.k)), prevP = S.PHASES.includes(cur.k) ? regPs[regPs.indexOf(cur) - 1] : null, pa = prevP ? S.aggJoueur(prevP.ms, id) : null;
  // matchs de la période où il n'a pas joué : une ligne chacun, avec le motif d'absence
  const nonJ = cur.ms.filter(m => !m.stats?.joueurs?.[id] && m.absences?.[id]);
  const ligAbs = m => { const ab = m.absences?.[id] || {}, ed = canEdit();
    const bl = estBlessure(ab.raison);
    const txt = ab.raison ? `<b>Absent</b> · ${esc(ab.raison)}${bl ? (ab.blessure ? ' · ' + esc(ab.blessure) : ' · <b class="abs-manq">blessure à préciser</b>') : ''}${ab.note ? ' · ' + esc(ab.note) : ''}` : `<b class="abs-manq">Pas joué · absence manquante</b>`;
    const choix = ed ? `<select class="abs-sel" data-abs="${esc(m.id)}|${esc(id)}" aria-label="Motif d’absence"><option value="">${ab.raison ? 'Changer le motif…' : 'Indiquer le motif…'}</option>${optsRaisons(ab.raison)}</select>${bl ? `<select class="abs-sel abs-bl" data-bless="${esc(m.id)}|${esc(id)}" aria-label="Quelle blessure"><option value="">${ab.blessure ? 'Changer la blessure…' : 'Quelle blessure ?'}</option>${optsBlessures(ab.blessure)}</select>` : ''}` : '';
    return `<tr class="abs-r"><td class="nom"><a href="#m-${esc(m.id)}">${esc(libCode(m))} · ${esc(m.adversaire || '')}</a><small>${esc(frDate(m.date))}</small></td><td colspan="${aPC(cur.ms) ? 16 : 14}" class="abs-c"><span class="abs-t">${txt}</span>${choix}</td></tr>`; };
  if (a.n || nonJ.length) {
    const L = a.lignes.slice().sort((x, y) => S.tri(x.m, y.m));
    const col = (f, sg = 1) => { const g = extremes(L.map(f), sg); return x => g(f(x)); };
    const C = { min: col(x => x.s.sec), pts: col(x => S.ptsOf(x.s)), p2: col(x => pctMin(x.s.m2, x.s.a2, MIN_TIRS[2])), p3: col(x => pctMin(x.s.m3, x.s.a3, MIN_TIRS[3])), lf: col(x => pctMin(x.s.lfm, x.s.lfa, MIN_TIRS.lf)), ro: col(x => x.s.ro), rd: col(x => x.s.rd), bg: col(x => x.s.bg), pb: col(x => x.s.pb, -1), fp: col(x => x.s.fp), pd: col(x => x.s.pd), ct: col(x => x.s.ct), ev: col(x => x.s.ev) };
    const pc = aPC(cur.ms), vp = f => pc ? PDCT.map(k => `<td>${f(k)}</td>`).join('') : '';
    const tirD = (m, a_, cl = '', f = x => x) => `<td>${xb('', a_ == null ? (m == null ? '–' : `${f(m)} réussi${m > 1 ? 's' : ''}`) : `${f(m)}/${f(a_)}`, 'fr')}</td><td class="pc2">${xb(cl, pctT(m, a_), 'fr')}</td>`;
    const lig = ({ m, s }) => { const x = { m, s }; return `<tr style="cursor:pointer" data-go="m-${esc(m.id)}"><td class="nom">${esc(libCode(m))} · ${esc(m.adversaire || '')}<small>${esc(frDate(m.date))}</small></td><td>${xb(C.min(x), mmss(s.sec))}</td><td class="big">${xb(C.pts(x), s.pts ?? S.ptsOf(s))}</td>${tirD(s.m2, s.a2, C.p2(x))}${tirD(s.m3, s.a3, C.p3(x))}${tirD(s.lfm, s.lfa, C.lf(x))}${['ro', 'rd', ...(pc ? PDCT : []), 'bg', 'pb', 'fp'].map(k => `<td>${s[k] == null ? '–' : xb(C[k](x), s[k])}</td>`).join('')}<td class="big">${s.ev == null ? '–' : xb(C.ev(x), s.ev)}</td></tr>`; };
    const t = a.tot, moy = `<tr class="tot"><td class="nom">Moyenne<small>${a.n} match(s) joué(s)</small></td><td>${mmss(a.sec)}</td><td class="big">${n1(a.pts)}</td>${tirD(a.avg.m2, a.avg.a2, '', n1).replace(/<td class="pc2">.*?<\/td>/, `<td class="pc2">${pctT(t.m2, t.a2)}</td>`)}${tirD(a.avg.m3, a.avg.a3, '', n1).replace(/<td class="pc2">.*?<\/td>/, `<td class="pc2">${pctT(t.m3, t.a3)}</td>`)}${tirD(a.avg.lfm, a.avg.lfa, '', n1).replace(/<td class="pc2">.*?<\/td>/, `<td class="pc2">${pctT(t.lfm, t.lfa)}</td>`)}<td>${n1(a.avg.ro)}</td><td>${n1(a.avg.rd)}</td>${vp(k => n1(a.avg[k]))}<td>${n1(a.avg.bg)}</td><td>${n1(a.avg.pb)}</td><td>${n1(a.avg.fp)}</td><td class="big">${n1(a.ev)}</td></tr>`;
    const totL = `<tr class="tot"><td class="nom">Total</td><td>${a.sec != null ? Math.round(a.sec * a.nMin / 60) + ' min' : '–'}</td><td class="big">${Math.round(a.pts * a.n)}</td><td>${t.m2}/${t.a2}</td><td class="pc2">${pctT(t.m2, t.a2)}</td><td>${t.m3}/${t.a3}</td><td class="pc2">${pctT(t.m3, t.a3)}</td><td>${t.lfm}/${t.lfa}</td><td class="pc2">${pctT(t.lfm, t.lfa)}</td><td>${t.ro}</td><td>${t.rd}</td>${vp(k => a.nk[k] ? t[k] : '–')}<td>${t.bg}</td><td>${t.pb}</td><td>${t.fp}</td><td class="big">${Math.round((a.ev ?? 0) * (a.nEv ?? a.n))}</td></tr>`;
    const evo = pa?.n ? (() => { const A = valsC(pa, false), B = valsC(a, false); return `<tr class="evo-r"><td class="nom">Évolution vs ${esc(prevP.k)}<small>moyennes</small></td>${COLS_J.filter(c => c[0] !== 'n' && (pc || !PDCT.includes(c[0]))).map(c => evoC(A, B, c)).join('')}</tr>`; })() : '';
    h += `<div class="deco scroll serre sai"><table class="fixe" style="min-width:1100px"><colgroup><col style="width:190px"><col style="width:76px"><col style="width:66px"><col style="width:84px"><col style="width:66px"><col style="width:80px"><col style="width:66px"><col style="width:80px"><col style="width:66px">${'<col style="width:54px">'.repeat(pc ? 7 : 5)}<col style="width:66px"></colgroup><thead><tr><th class="g">Match</th><th>Min</th><th>Pts</th><th>2 pts</th><th>% 2 pts</th><th>3 pts</th><th>% 3 pts</th><th>LF</th><th>% LF</th><th>RO</th><th>RD</th>${pc ? '<th>PD</th><th>CT</th>' : ''}<th>BG</th><th>TO</th><th>FP</th><th>Éval</th></tr></thead><tbody>${[...L.map(x => ({ m: x.m, h: lig(x) })), ...nonJ.map(m => ({ m, h: ligAbs(m) }))].sort((x, y) => S.tri(x.m, y.m)).map(x => x.h).join('')}${a.n ? moy + totL + evo : ''}</tbody></table></div>
    <p class="mut leg-ext"><span class="xb best">Jaune</span> son meilleur match · <span class="xb worst">Rouge</span> son moins bon, colonne par colonne. Touchez un match pour l’ouvrir. Les matchs non joués figurent avec leur motif d’absence.${evo ? ' Évolution : moyennes de cette phase comparées à la phase précédente (vert progrès, rouge recul).' : ''}</p>`;
  } else h += '<p class="mut">Aucun match joué sur cette période.</p>';
  return h;
}

// ---------------- vue : bilans (fiches à télécharger) ----------------
function vBilans() {
  const ps = periodes(); if (!ps.length) return `<div class="card"><p>Aucun match importé pour l’instant.</p></div>`;
  const cur = ps.find(p => p.k === st.tab.bilans) || ps[ps.length - 1];
  return `<div class="tabs per">${ps.map(p => `<button class="${p === cur ? 'on' : ''}" data-act="ptab" data-v="bilans" data-k="${esc(p.k)}">${esc(p.lab)}</button>`).join('')}</div>
  <div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">${esc(libComp(cur))}</span><h3>Fiches · ${esc(cur.lab)}</h3></div></div>
  ${paquet('#cards canvas', `Fiches ${cur.lab}`, 'Toutes les fiches en une fois')}
  ${(() => { const nJ = matchsJoues(cur), m = nJ - cur.ms.length; return m > 0 ? `<div class="issue bad"><b>Données manquantes</b> : ${nJ} match(s) joué(s) d’après le calendrier, ${cur.ms.length} importé(s). Les fiches l’indiquent ; importez les matchs manquants pour les compléter.</div>` : ''; })()}
  ${!st.cfg.logos?.ligue ? `<div class="issue">Ajoutez le logo de la Ligue dans Réglages pour des fiches complètes.</div>` : ''}
  <div class="cards" id="cards"></div>`;
}
const imgCache = {};
function img(src) { if (!src) return Promise.resolve(null); if (!imgCache[src]) imgCache[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); return imgCache[src]; }
async function polices() { try { await Promise.all(['40px Cond', 'bold 30px Sans', '24px Narrow', 'bold 24px Narrow'].map(f => document.fonts.load(f))); } catch (e) { } }
async function chargeLogos() { const L = st.cfg.logos || {}; return { bbco: await img(L.bbco || 'img/bbco.png'), u18: await img(L.u18 || 'img/u18.png'), ligue: await img(L.ligue) }; }
let tourBilans = 0;
// nombre de matchs de la période déjà joués d'après le calendrier (date du jour)
function matchsJoues(p) {
  const auj = new Date().toLocaleDateString('fr-CA');
  const cal = st.cal.filter(c => (st.comp === 'ALL' || (c.competition || 'REG') === st.comp) && c.date && c.date < auj
    && (p.k === 'SAISON' || (p.k === 'COUPE' ? (c.competition || 'REG') === 'COUPE' : (c.competition || 'REG') === 'REG' && (p.k === 'CHAMP' || c.phase === p.k))));
  return cal.length;
}
async function drawBilans() {
  const tour = ++tourBilans;
  await polices(); const logos = await chargeLogos(); const fond = await img('img/fond-carte.jpg');
  if (tour !== tourBilans) return;
  const z = $('#cards'); if (!z) return;
  const ps = periodes(); const cur = ps.find(p => p.k === st.tab.bilans) || ps[ps.length - 1];
  const e = S.aggEquipe(cur.ms); const periode = `${cur.k === 'SAISON' ? 'SAISON' : cur.k === 'CHAMP' ? phN('CHAMP').toUpperCase() : phA(cur.k).toUpperCase()} ${saisonActive()}`;
  // matchs réellement joués d'après le calendrier (date passée), et ceux dont on a les données
  const nJ = matchsJoues(cur), manque = Math.max(0, nJ - cur.ms.length), info = { nJ: Math.max(nJ, cur.ms.length), nImp: cur.ms.length, manque };
  const items = [{ nom: 'Equipe', fn: c => drawTeam(c, { e, logos, cfg: { ...st.cfg, saison: saisonActive() }, periode, fond, ...info }) }];
  // types de pertes des fiches « Balles perdues » : les fautes offensives vont dans « Autre »
  // progression vs la phase précédente (phases du championnat seulement) : flèches vertes / rouges sur les fiches
  // 1re phase : comparée à toute la saison précédente (joueurs et équipe qui ont des données cette saison-là)
  const phs = ps.filter(p => S.PHASES.includes(p.k)), iPh = phs.findIndex(p => p.k === cur.k), sAv = saisonsConnues().filter(s => s < saisonActive()).sort().pop();
  const msAv = iPh === 0 && sAv ? msSaison(sAv) : [], prec = iPh > 0 ? phs[iPh - 1] : msAv.length ? { k: 'SAISON-AV', ms: msAv } : null;
  const pcP = (m, x) => x && m != null ? m / x : null;
  const evol = (x, y, inv) => { if (x == null || y == null || !x || isNaN(x) || isNaN(y)) return null; const p = (y - x) / Math.abs(x); return { p, bon: Math.abs(p) < .01 ? 0 : (inv ? -p : p) > 0 ? 1 : -1 }; };
  const cmpP = (A, B, inv) => A.map((x, i) => Array.isArray(x) ? [evol(x[0], B[i][0]), evol(x[1], B[i][1], true)] : evol(x, B[i], inv[i]));
  // somme de deux moyennes : inconnue (null) si l'une l'est, jamais 0 (pas de fausse flèche)
  const sm2 = (x, y) => x == null || y == null ? null : x + y;
  const vJ = q => [q.sec, q.pts, pcP(q.avg.lfm, q.avg.lfa), pcP(q.avg.m2, q.avg.a2), pcP(q.avg.m3, q.avg.a3), q.ev, sm2(q.avg.ro, q.avg.rd), [q.avg.bg, q.avg.pb], q.avg.fp];
  const vEs = q => [q.pts, q.ptsAdv, pcP(q.avg.lfm, q.avg.lfa), pcP(q.avg.m2, q.avg.a2), pcP(q.avg.m3, q.avg.a3), q.ev, sm2(q.avg.ro, q.avg.rd), [q.avg.bg, q.avg.pb], q.avg.fp];
  const vEb = q => [q.pts, q.ptsAdv, q.ptsJR, q.rendOff, q.rendDef, pcP(q.avg.m2, q.avg.a2), pcP(q.avg.m3, q.avg.a3), pcP(sm2(q.avg.m2, q.avg.m3), sm2(q.avg.a2, q.avg.a3)), pcP(q.avg.lfm, q.avg.lfa), q.ev, sm2(q.avg.ro, q.avg.rd), q.avg.fp, [q.avg.bg, q.avg.pb], q.pbPoss, q.bgPb];
  const ePrec = prec ? S.aggEquipe(prec.ms) : null, refP = !prec ? '' : prec.k === 'SAISON-AV' ? 'saison ' + sAv : ((phN(prec.k).match(/phase\s*\d+/i) || [phN(prec.k)])[0]);
  const progE = ePrec && ePrec.n ? { ref: refP, eb: cmpP(vEb(ePrec), vEb(e), [0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]), es: cmpP(vEs(ePrec), vEs(e), [0, 1, 0, 0, 0, 0, 0, 0, 0]) } : null;
  if (progE) { items[0].fn = c => drawTeam(c, { e, logos, cfg: { ...st.cfg, saison: saisonActive() }, periode, fond, ...info, prog: progE }); }
  const progJ = (id, a) => { if (!progE) return null; const p = S.aggJoueur(prec.ms, id); return { ref: refP, j: p.n ? cmpP(vJ(p), vJ(a), [0, 0, 0, 0, 0, 0, 0, 0, 0]) : null, es: progE.es }; };
  const ordreTo = ['Arrêt / Départ', 'Transmition', 'Dribble', 'Autre'];
  const typesTo = pb => { const o = {}; for (const [k, v] of Object.entries(pb || {})) { const kk = /fautes?\s*off/i.test(k) ? 'Autre' : k; o[kk] = (o[kk] || 0) + v; } return [...new Set([...ordreTo, ...Object.keys(o)])].map((k, i) => ({ lab: k, v: o[k] || 0, coul: COUL[i % COUL.length] })); };
  { // 2e fiche équipe : comment on perd les ballons
    const mT = cur.ms.filter(m => m.source !== 'excel' && m.stats?.to && Object.values({ ...m.stats.to.pb, ...m.stats.to.bg }).some(v => v > 0)), pbT = {};
    for (const m of mT) for (const [k, v] of Object.entries(m.stats.to.pb || {})) pbT[k] = (pbT[k] || 0) + v;
    const mC = cur.ms.filter(m => m.stats?.equipe?.pb != null), tot = mC.reduce((s, m) => s + (m.stats.equipe.pb || 0), 0);
    const pertes = { nT: mT.length, total: tot, parMatch: mC.length ? tot / mC.length : null, types: typesTo(pbT) };
    if (mT.length) items.push({ nom: 'Equipe · pertes', fn: c => drawPlayerPertes(c, { j: null, e, logos, cfg: { ...st.cfg, saison: saisonActive() }, periode, fond, ...info, pertes }) });
  }
  for (const j of st.joueurs) { const a = S.aggJoueur(cur.ms, j.id); if (!a.n) continue; const photo = await img(j.photo); const prog = progJ(j.id, a); items.push({ nom: nomJ(j), fn: c => drawPlayer(c, { j, a, e, logos, photo, cfg: { ...st.cfg, saison: saisonActive() }, periode, fond, ...info, prog }) });
    // 2e fiche : comment il perd les ballons (types saisis dans Donkidunk)
    const P = pertesJ(cur.ms, [j.id]), pertes = { nT: P.nT, total: P.pb, parMatch: P.nC ? P.pb / P.nC : null, types: typesTo(P.t.pb) };
    if (P.nT) items.push({ nom: nomJ(j) + ' · pertes', fn: c => drawPlayerPertes(c, { j, a, e, logos, photo, cfg: { ...st.cfg, saison: saisonActive() }, periode, fond, ...info, pertes }) }); }
  if (tour !== tourBilans || $('#cards') !== z) return; z.innerHTML = '';
  items.forEach((it, k) => {
    const fig = document.createElement('figure'); fig.style.margin = '0';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.id = 'cv-b' + k; cv.dataset.nom = `${cur.lab} ${it.nom}`; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Fiche ' + it.nom);
    it.fn(cv.getContext('2d'));
    const cap = document.createElement('figcaption'); cap.className = 'cap-f';
    cap.innerHTML = `<b class="cap-n" title="${esc(it.nom)}">${esc(it.nom)}</b><div class="cap-b"><button class="mini" data-act="dl" data-cv="${cv.id}">Télécharger</button><button class="mini ghost" data-act="share" data-cv="${cv.id}">Partager</button></div>`;
    fig.append(cv, cap); z.append(fig);
  });
}
const paquet = (sel, nom, titre) => `<div class="card row" style="margin-bottom:16px"><b class="grow">${titre}</b><button data-act="pack" data-k="pdf" data-sel="${esc(sel)}" data-nom="${esc(nom)}">PDF</button><button data-act="pack" data-k="zip" data-sel="${esc(sel)}" data-nom="${esc(nom)}">Images (ZIP)</button><button class="ghost" data-act="pack" data-k="share" data-sel="${esc(sel)}" data-nom="${esc(nom)}">Images sans ZIP</button></div>`;
function enregistrer(b, nom) { const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
// PDF minimal : une page par image (JPEG), largeur A4 (paysage pour les visuels larges)
async function pdfDe(cvs) {
  const enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, ...corps) => { off[n] = len; push(`${n} 0 obj\n`); corps.forEach(push); push('\nendobj\n'); };
  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  const kids = cvs.map((_, i) => 3 + i * 3);
  // liens cliquables (ex. adresse → itinéraire) : un objet /Annot par zone, numérotés après les pages
  let na = 3 + cvs.length * 3; const annots = cvs.map(cv => (cv.__liens || []).map(z => ({ ...z, n: na++ })));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${cvs.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`);
  for (const [i, cv] of cvs.entries()) {
    const jpg = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', .92))).arrayBuffer());
    const pw = cv.width > cv.height ? 842 : 595, ph = +(pw * cv.height / cv.width).toFixed(2), n = 3 + i * 3, cmd = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R${annots[i].length ? ` /Annots [${annots[i].map(a => a.n + ' 0 R').join(' ')}]` : ''} >>`);
    obj(n + 1, `<< /Length ${cmd.length} >>\nstream\n${cmd}\nendstream`);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream');
  }
  for (const [i, cv] of cvs.entries()) { const pw = cv.width > cv.height ? 842 : 595, k = pw / cv.width, ph = +(pw * cv.height / cv.width).toFixed(2);
    for (const a of annots[i]) { const u = String(a.url).replace(/[^\x20-\x7e]/g, ch => encodeURIComponent(ch)).replace(/[\\()]/g, '\\$&'), f = v => v.toFixed(2);
      obj(a.n, `<< /Type /Annot /Subtype /Link /Rect [${f(a.x * k)} ${f(ph - (a.y + a.h) * k)} ${f((a.x + a.w) * k)} ${f(ph - a.y * k)}] /Border [0 0 0] /A << /S /URI /URI (${u}) >> >>`); } }
  const nb = na, x0 = len;
  push(`xref\n0 ${nb}\n0000000000 65535 f \n` + off.slice(1, nb).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  push(`trailer\n<< /Size ${nb} /Root 1 0 R >>\nstartxref\n${x0}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function toutEnUne(k, sel, nom) {
  const cvs = [...document.querySelectorAll(sel)]; if (!cvs.length) { toast('Rien à télécharger pour l’instant'); return; }
  const base = nomFichier(nom).replace(/\.png$/, '');
  toast('Préparation…');
  try {
    if (k === 'pdf') return enregistrer(await pdfDe(cvs), base + '.pdf');
    if (k === 'share') return imagesSansZip(cvs, nom);
    const fichiers = []; for (const cv of cvs) fichiers.push(new File([await blobOf(cv)], nomFichier(cv.dataset.nom || cv.id), { type: 'image/png' }));
    const Z = await zipLib(); const z = new Z(); fichiers.forEach(f => z.file(f.name, f));
    enregistrer(await z.generateAsync({ type: 'blob' }), base + '.zip');
  } catch (e) { console.error(e); toast('Échec : ' + (e.message || e)); }
}
// toutes les images une par une, sans ZIP : au choix toutes les fiches, seulement les fiches stats (avec photo) ou seulement les fiches balles perdues
async function imagesSansZip(cvs, nom) {
  const jpg = cv => new Promise(r => cv.toBlob(r, 'image/jpeg', .95));
  const tous = []; for (const cv of cvs) tous.push({ f: new File([await jpg(cv)], nomFichier(cv.dataset.nom || cv.id).replace(/\.png$/, '.jpg'), { type: 'image/jpeg' }), pertes: / · pertes$/.test(cv.dataset.nom || '') });
  const G = [['tout', 'Toutes les fiches', tous], ['stats', 'Fiches stats avec photo', tous.filter(x => !x.pertes)], ['pertes', 'Fiches balles perdues', tous.filter(x => x.pertes)]].filter(([k, , L]) => L.length && (k === 'tout' || L.length < tous.length));
  const dlg = $('#dlg'), peut = !!(navigator.canShare && navigator.canShare({ files: [tous[0].f] }));
  dlg.innerHTML = `<h3>${peut ? 'Partager' : 'Télécharger'} les fiches</h3><p class="mut">${peut ? 'Choisissez les fiches à envoyer ou à enregistrer dans Photos (WhatsApp, Messages, Instagram…).' : 'Chaque image est téléchargée séparément, sans ZIP. Si le navigateur le demande, autorisez les téléchargements multiples.'}</p>
   <div class="pt-ch">${G.map(([k, l, L], i) => `<button class="${i ? 'ghost' : ''}" data-l="${k}">${l} (${L.length})</button>`).join('')}<button class="ghost" data-l="x">Fermer</button></div>`;
  dlg.querySelectorAll('button[data-l]').forEach(b => b.onclick = async () => { const l = b.dataset.l; if (l === 'x') return dlg.close();
    const L = G.find(g => g[0] === l)[2].map(x => x.f);
    if (!peut) { dlg.close(); for (const f of L) { enregistrer(f, f.name); await new Promise(r => setTimeout(r, 450)); } return; }
    try { await navigator.share({ files: L, title: nom }); dlg.close(); } catch (e) { if (e.name !== 'AbortError') toast('Partage refusé par l’appareil (' + (e.message || e.name) + ')'); } });
  dlg.showModal();
}
// ---- grande vue d'une image (fiche, visuel) : fond sombre, flèches pour passer à la suivante
function ouvrirVue(cv) {
  const liste = [...cv.closest('#cards, #vis')?.querySelectorAll('canvas') || [cv]];
  let i = Math.max(0, liste.indexOf(cv));
  let lb = $('#lb'); if (!lb) { lb = document.createElement('div'); lb.id = 'lb'; lb.className = 'lb'; document.body.append(lb); }
  const nomDe = c => c.dataset.nom || c.closest('figure')?.querySelector('.cap-n')?.textContent || 'image';
  const montrer = () => { const c = liste[i]; lb.innerHTML = `<button class="lb-x" aria-label="Fermer">✕</button>${liste.length > 1 ? '<button class="lb-g" aria-label="Précédente">‹</button><button class="lb-d" aria-label="Suivante">›</button>' : ''}<img src="${c.toDataURL('image/jpeg', .92)}" alt=""><div class="lb-b"><span>${esc(nomDe(c))}${liste.length > 1 ? ` · ${i + 1} / ${liste.length}` : ''}</span><button class="mini" data-lb="dl">Télécharger</button><button class="mini ghost" data-lb="sh">Partager</button></div>`; };
  const fermer = () => { lb.hidden = true; document.removeEventListener('keydown', clav); };
  const aller = d => { i = (i + d + liste.length) % liste.length; montrer(); };
  const clav = e => { if (e.key === 'Escape') fermer(); if (e.key === 'ArrowRight') aller(1); if (e.key === 'ArrowLeft') aller(-1); };
  lb.onclick = e => { const t = e.target; if (t.closest('.lb-x') || t === lb) return fermer(); if (t.closest('.lb-g')) return aller(-1); if (t.closest('.lb-d')) return aller(1);
    if (t.dataset.lb === 'dl') telecharger(liste[i], nomDe(liste[i])); if (t.dataset.lb === 'sh') partager(liste[i], nomDe(liste[i])); };
  let x0 = null; lb.ontouchstart = e => { x0 = e.touches[0].clientX; }; lb.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) aller(dx < 0 ? 1 : -1); x0 = null; };
  document.addEventListener('keydown', clav); montrer(); lb.hidden = false;
}
const nomFichier = s => s.replace(/[^\p{L}\d ._-]/gu, '').replace(/\s+/g, ' ').trim() + '.png';
function blobOf(cv) { return new Promise(r => cv.toBlob(r, 'image/png')); }
async function telecharger(cv, nom) { const b = await blobOf(cv); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = nomFichier(nom); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
async function partager(cv, nom) {
  const b = await blobOf(cv); const f = new File([b], nomFichier(nom), { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: nom }); } catch (e) { } }
  else { toast('Partage direct indisponible ici : l’image est téléchargée'); telecharger(cv, nom); }
}

// ---------------- vue : calendrier ----------------
// ===== Organisation des matchs (pour les parents) =====
// règles : sur place 1h15 avant le match ; départ = sur place − (trajet + 10 min, arrondi aux 5 min au-dessus) ; rendez-vous 15 min avant le départ
const hmn = s => { const m = /^(\d{1,2})[:hH](\d{2})?/.exec(s || ''); return m ? +m[1] * 60 + +(m[2] || 0) : null; };
// durée saisie en heures et minutes : « 1h05 », « 1:05 », « 0h45 », « 45 min » ; un nombre seul compte en minutes
const dureeMin = s => { const t = (s || '').trim().toLowerCase().replace(/\s+/g, ''); if (!t) return null; let m = /^(\d{1,2})[h:](\d{0,2})(min)?$/.exec(t); if (m) return +m[1] * 60 + +(m[2] || 0); m = /^(\d{1,3})(min|mn|m)?$/.exec(t); return m ? +m[1] : null; };
const fhm = n => n == null ? '—' : `${Math.floor(n / 60)}h${String(n % 60).padStart(2, '0')}`;
const titre_ = s => (s || '').toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (a, b, c) => b + c.toUpperCase());
const MOTS_VIDES = new Set(['UNION', 'SPORTIVE', 'SPORTING', 'DE', 'DU', 'DES', 'LA', 'LE', 'LES', 'BASKET', 'BALL', 'BASKETBALL', 'CLUB', 'BC', 'BCO', 'US', 'AS', 'ASC', 'ASCC', 'SC', 'S', 'M', 'U', 'ABC', 'ESC', 'ES', 'IE', 'CTC', 'JF', 'BB', 'BCM', 'USM', 'USO', 'OLYMPIQUE', 'SUR', 'ET', 'ENTENTE', 'ASSOCIATION', 'SPORTS', 'SPORT', 'B', 'C', 'J', 'F', '2', '3']);
const motsDe = x => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(' ');
const villeDevinee = c => { const mots = motsDe(c.equipeLigue || c.adversaire || '').filter(m => m && !MOTS_VIDES.has(m) && !/^\d+$/.test(m)); return titre_(mots.sort((a, b) => b.length - a.length)[0] || ''); };
const cleSalle = n => S.norm(n || '');
function maSalle() {
  const m = st.cfg.maSalle || {}, dom = st.cal.find(c => c.domicile && c.salle);
  return { nom: m.nom || (dom ? titre_(dom.salle) : ''), ville: m.ville || 'Beauvais', adresse: m.adresse || '' };
}
// lien Google Maps : itinéraire vers la salle depuis là où l'on est (salle + adresse, sinon salle + ville)
const lienMaps = o => { const q = [o.salle, o.adresse || o.ville].filter(Boolean).join(', '); return q ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(q) : ''; };
function infoOrga(c) {
  const ms = maSalle(), salle = c.domicile ? (c.salle ? titre_(c.salle) : ms.nom) : titre_(c.salle || ''), I = (st.cfg.sallesInfo || {})[cleSalle(salle)] || {};
  const ville = c.domicile ? ms.ville : (I.ville || villeDevinee(c));
  const match = hmn(c.heure), surPlace = match == null ? null : match - 75;
  let depart = null, rdv = null;
  if (c.domicile) rdv = surPlace;
  else if (surPlace != null && I.min != null) { depart = surPlace - Math.ceil((I.min + 10) / 5) * 5; rdv = depart - 15; }
  const adresse = c.domicile ? ms.adresse : I.adresse || '';
  return { salle, ville, adresse, k: cleSalle(salle), min: c.domicile ? null : I.min ?? null, auto: !!I.auto, peage: c.domicile ? '' : I.peage || '', match, surPlace, depart, rdv, rdvLieu: ms.nom || 'notre salle' };
}
// Organisation (parents) : matchs regroupés par phase (la coupe à part) ; phases choisies dans st.tab.orgaP
const grpOrga = c => (c.competition || 'REG') === 'COUPE' ? 'COUPE' : c.phase;
const calComp = () => st.cal.filter(c => st.comp === 'ALL' || (c.competition || 'REG') === st.comp);
// phases présentes dans ces matchs ; au départ (ou si le choix n'existe plus) : la phase du prochain match, sinon la dernière
function groupesOrga(rows) {
  const groupes = [...new Set(rows.map(grpOrga))].sort((a, b) => (a === 'COUPE' ? 90 : S.PHASES.indexOf(a)) - (b === 'COUPE' ? 90 : S.PHASES.indexOf(b)));
  if (groupes.length && (!Array.isArray(st.tab.orgaP) || !st.tab.orgaP.some(g => groupes.includes(g)))) { const auj = new Date().toLocaleDateString('fr-CA'), pro = rows.filter(c => c.date >= auj).sort((a, b) => a.date.localeCompare(b.date))[0]; st.tab.orgaP = [pro ? grpOrga(pro) : groupes[groupes.length - 1]]; }
  return groupes;
}
// matchs des phases choisies, par date (tableau, image, message et trajets)
const lignesOrga = rows => rows.filter(c => st.tab.orgaP.includes(grpOrga(c))).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
function vOrga(rows) {
  const ed = canEdit();
  const libG = g => phN(g);
  const groupes = groupesOrga(rows);
  if (!groupes.length) return '<div class="card"><p class="mut">Aucun match au calendrier.</p></div>';
  const L = lignesOrga(rows);
  const ms = maSalle();
  let h = `<div class="selj"><span class="lab">Phases</span><span class="chips">${groupes.map(g => `<button class="chip ${st.tab.orgaP.includes(g) ? 'on' : ''}" data-act="orgaP" data-k="${g}">${libG(g)}</button>`).join('')}</span><span class="mut">Touchez plusieurs phases pour les réunir dans un même tableau.</span></div>`;
  h += `<section class="grp" style="margin-bottom:14px"><h4><span>Règles</span><span>calcul automatique</span></h4><div style="padding:10px 14px;font:500 14px 'Sans'">Sur place <b>1h15 avant le match</b> · départ = sur place − (trajet <b>+ 10 min</b>, arrondi aux <b>5 min</b> au-dessus) · rendez-vous <b>15 min avant le départ</b>, à notre salle. À domicile : rendez-vous 1h15 avant le match.</div>
   <div class="row" style="padding:0 14px 12px;gap:12px;align-items:flex-end;flex-wrap:wrap"><label>Notre salle (rendez-vous et départ)<br><input ${ed ? '' : 'disabled'} data-maSalle="nom" value="${esc(ms.nom)}" placeholder="Salle Robert Porte" style="min-width:240px"></label><label>Adresse<br><input ${ed ? '' : 'disabled'} data-maSalle="adresse" value="${esc(ms.adresse)}" placeholder="rue, code postal" style="min-width:260px"></label><label>Ville<br><input ${ed ? '' : 'disabled'} data-maSalle="ville" value="${esc(ms.ville)}" style="min-width:160px"></label><span class="grow"></span>${ed ? `<button class="ghost" data-act="orgaCalc">Calculer trajets et adresses</button>` : ''}<button class="ghost" data-act="orgaTxt">Message pour les parents</button><button data-act="orgaImg">Image pour les parents</button></div></section>`;
  const lig = c => { const o = infoOrga(c), k = cleSalle(o.salle), inp = (attr, v, ph, w) => ed ? `<input class="in-t" ${attr} value="${esc(v ?? '')}" placeholder="${ph}" style="${w ? 'width:' + w : ''}">` : esc(v ?? '–');
    return `<tr><td class="nom">${esc(frDate(c.date))}<small>${esc(c.code || '')}${c.phase && c.phase !== 'COUPE' ? ' ' + esc(c.phase) : ''}</small></td>
    <td><span class="vs ${c.domicile ? 'dom' : 'ext'}">${c.domicile ? 'VS' : '@'}</span></td><td class="nom">${esc(c.adversaire || '')}</td>
    <td>${inp(`type="time" data-orgaH="${esc(c.id)}"`, c.heure || '', '18:00', '88px')}</td>
    <td class="orga-sa">${c.domicile ? `<span class="mut">${esc(o.salle || '—')}</span>${o.adresse ? `<small class="mut">${esc(o.adresse)}</small>` : ''}` : `${inp(`data-orgaS="${esc(c.id)}"`, o.salle, 'Nom de la salle')}${ed ? `<input class="in-t ad" data-orgaA="${esc(k)}" value="${esc(o.adresse)}" ${k ? 'placeholder="Adresse (rue, code postal)"' : 'disabled placeholder="Adresse : écrivez d’abord la salle"'}>` : o.adresse ? `<small class="mut">${esc(o.adresse)}</small>` : ''}`}${lienMaps(o) ? `<a class="maps" href="${esc(lienMaps(o))}" target="_blank" rel="noopener">Itinéraire Google Maps ↗</a>` : ''}</td>
    <td>${c.domicile ? `<span class="mut">${esc(o.ville)}</span>` : inp(`data-orgaV="${esc(k)}"`, o.ville, 'Ville')}</td>
    <td>${c.domicile ? '<span class="mut">—</span>' : `${inp(`inputmode="numeric" data-orgaM="${esc(k)}"`, o.min == null ? '' : fhm(o.min), '0h45', '76px')}${o.auto ? '<small class="mut">calculé</small>' : ''}`}</td>
    <td>${c.domicile ? '<span class="mut">—</span>' : inp(`data-orgaT="${esc(k)}"`, o.peage, 'Péage ?')}</td>
    <td class="big"><b>${fhm(o.rdv)}</b></td><td class="big">${fhm(o.depart)}</td><td class="big">${c.domicile ? '—' : fhm(o.surPlace)}</td></tr>`; };
  h += `<div class="deco scroll orga-t"><table><thead><tr><th class="g">Date</th><th></th><th class="g">Adversaire</th><th>Match</th><th class="g">Salle · adresse</th><th class="g">Ville</th><th>Trajet</th><th class="g">Péage</th><th>Rendez-vous</th><th>Départ</th><th>Sur place</th></tr></thead><tbody>${L.map(lig).join('')}</tbody></table></div>
  <p class="mut leg-ext">Salle et ville sont reprises du calendrier de la ligue quand il les donne ; tout reste modifiable, et l’appli retient chaque salle (ville, adresse, trajet, péage) pour les matchs suivants. « Calculer trajets et adresses » cherche chaque salle sur la carte (OpenStreetMap) : temps de route depuis notre salle, et adresse quand la case est vide ; si la salle n’est pas trouvée, c’est le centre de la ville qui sert pour le trajet et l’adresse reste à écrire. Le lien Google Maps donne l’itinéraire vers la salle depuis là où l’on se trouve. « Message pour les parents » copie le programme avec les adresses et les liens d’itinéraire, à coller dans WhatsApp ou un mail (l’image, elle, ne peut pas contenir de lien cliquable).</p>`;
  if (st.tab.orgaImg) h += `<div id="vis"><div class="card"><h3>Image pour les parents</h3><canvas id="cv-orga" data-nom="Organisation ${esc(st.tab.orgaP.map(libG).join(' + '))}" width="${OW}" height="${orgaH(L.length)}" style="width:100%;border-radius:8px;margin-top:8px"></canvas><div class="row" style="margin-top:12px"><button data-act="dl" data-cv="cv-orga">Télécharger l’image</button><button class="ghost" data-act="share" data-cv="cv-orga">Partager</button><button class="ghost" data-act="pdfShare" data-sel="#cv-orga" data-nom="Organisation">Partager le PDF</button></div><p class="mut" style="margin:8px 0 0">Dans le PDF, l’adresse de chaque salle est un lien : un clic ouvre l’itinéraire dans Google Maps. Dans l’image, les liens ne sont pas cliquables.</p></div></div>`;
  return h;
}
// visuel de l'organisation : ni temps de route, ni horaire d'arrivée sur place ; péage affiché seulement s'il n'est pas nul
const peageVisuel = p => { const t = String(p ?? '').trim(); if (!t) return 'Péage : à préciser'; return /^0+([.,]0+)?\s*(€|euros?)?$/i.test(t) ? '' : t; };
async function dessinerOrga() {
  const cv = $('#cv-orga'); if (!cv) return;
  await polices(); const logos = await chargeLogos(); if (!st.cfg.logos?.u18) logos.u18d = await img('img/u18-detoure.png'); const fond = await img('img/fond-match.jpg');
  const L = lignesOrga(calComp());
  const jours = ['DIMANCHE', 'LUNDI', 'MARDI', 'MERCREDI', 'JEUDI', 'VENDREDI', 'SAMEDI'];
  const R = L.map(c => { const o = infoOrga(c), d = new Date(c.date + 'T12:00'); return { jour: jours[d.getDay()], date: frDate(c.date).slice(0, 5), dom: c.domicile, lieu: titre_(o.ville) || '—', adv: c.adversaire || '', match: fhm(o.match), rdv: fhm(o.rdv), rdvLieu: o.rdvLieu, depart: c.domicile ? '—' : fhm(o.depart), arrivee: c.domicile ? '—' : fhm(o.surPlace), transport: c.domicile ? 'Sur place' : ['3 voitures minimum', '10 joueurs + 1 coach', peageVisuel(o.peage)].filter(Boolean).join('\n'), salle: o.salle || '', adresse: o.adresse || titre_(o.ville), lien: lienMaps(o) }; });
  const libs = st.tab.orgaP.map(g => phN(g).toUpperCase()).join(' + ');
  cv.__liens = drawOrga(cv.getContext('2d'), { rows: R, logos, fond, titre: 'ORGANISATION DES MATCHS', sous: `${(st.cfg.categorieEquipe || st.cfg.equipe || 'U18M').toUpperCase()} · ${libs} · SAISON ${saisonActive() || ''}`, pied: 'Horaires donnés à titre indicatif', equipe: st.cfg.equipe });
}
// texte pour les parents (WhatsApp, mail) : programme des matchs avec adresse et lien d'itinéraire
async function messageParents() {
  const L = lignesOrga(calComp());
  const jours = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const bloc = c => { const o = infoOrga(c), d = new Date(c.date + 'T12:00');
    return [`📅 ${jours[d.getDay()]} ${frDate(c.date).slice(0, 5)} · ${c.domicile ? 'à domicile contre' : 'à l’extérieur, à'} ${c.adversaire || ''}`,
      `🏀 Match ${o.match == null ? 'horaire à préciser' : fhm(o.match)}${o.rdv == null ? ' · rendez-vous à préciser' : ` · rendez-vous ${fhm(o.rdv)} à ${o.rdvLieu}${c.domicile || o.depart == null ? '' : ` · départ ${fhm(o.depart)}`}`}`,
      `📍 ${[o.salle, o.adresse || titre_(o.ville)].filter(Boolean).join(', ')}`, lienMaps(o) ? `🧭 Itinéraire : ${lienMaps(o)}` : ''].filter(Boolean).join('\n'); };
  const txt = `${(st.cfg.categorieEquipe || st.cfg.equipe || 'U18M')} · organisation des matchs (${st.tab.orgaP.map(phN).join(' + ')})\n\n${L.map(bloc).join('\n\n')}\n\nHoraires donnés à titre indicatif.`;
  try { await navigator.clipboard.writeText(txt); toast('Message copié : collez-le dans WhatsApp ou un mail'); } catch (e) { prompt('Copiez le message :', txt); }
}
// temps de trajet : salle trouvée sur la carte (Nominatim / OpenStreetMap), puis itinéraire en voiture (OSRM)
async function geo(q, avecAdresse) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&countrycodes=fr&q=' + encodeURIComponent(q), { headers: { 'Accept-Language': 'fr' } });
  const j = await r.json(); if (!j[0]) return null; const pt = [+j[0].lon, +j[0].lat];
  if (!avecAdresse) return pt;
  const a = j[0].address || {}, rue = a.road ? (a.house_number ? a.house_number + ' ' : '') + a.road : '', ville = a.city || a.town || a.village || a.municipality || '';
  return { pt, adresse: rue ? [rue, [a.postcode, ville].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '' };
}
const pause = ms => new Promise(r => setTimeout(r, ms));
async function calculerTrajets() {
  const ms = maSalle(); if (!ms.ville) { toast('Indiquez la ville de notre salle'); return; }
  const cibles = new Map(); for (const c of calComp().filter(c => !c.domicile && st.tab.orgaP.includes(grpOrga(c)))) { const o = infoOrga(c); if (o.ville) cibles.set(cleSalle(o.salle) || 'v:' + S.norm(o.ville), o); }
  if (!cibles.size) { toast('Aucun déplacement à calculer'); return; }
  toast('Calcul des trajets…');
  try {
    const gs = ms.nom ? await geo(`${ms.nom}, ${ms.ville}`, true) : null; const dep = gs?.pt || await geo(ms.ville); if (!dep) { toast('Notre salle est introuvable sur la carte'); return; }
    if (gs?.adresse && !ms.adresse) st.cfg.maSalle = { ...maSalle(), adresse: gs.adresse };
    let n = 0, na = 0;
    for (const [k, o] of cibles) {
      await pause(1100); // la carte libre demande au plus une recherche par seconde
      const gx = o.salle ? await geo(`${o.salle}, ${o.ville}`, true) : null; let pt = gx?.pt; if (!pt) { await pause(1100); pt = await geo(o.ville); }
      if (!pt) continue;
      const r = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${dep[0]},${dep[1]};${pt[0]},${pt[1]}?overview=false`)).json();
      const sec = r.routes?.[0]?.duration; if (sec == null) continue;
      const cle = k.startsWith('v:') ? cleSalle(o.salle) : k;
      const av = (st.cfg.sallesInfo || {})[cle] || {}, adr = !av.adresse && gx?.adresse ? gx.adresse : null; if (adr) na++;
      st.cfg.sallesInfo = { ...(st.cfg.sallesInfo || {}), [cle]: { ...av, ville: o.ville, min: Math.ceil(sec / 60), auto: true, ...(adr ? { adresse: adr } : {}) } }; n++;
    }
    saveCfg(); render(); toast(`${n} trajet(s) calculé(s) sur ${cibles.size}${na ? ` · ${na} adresse(s) trouvée(s)` : ''}`);
  } catch (e) { console.error(e); toast('Calcul impossible (connexion ?) : saisissez les minutes à la main'); }
}
function formCal() {
  return `<section class="grp" style="margin-bottom:16px"><h4><span>Ajouter un match</span><span>Coupe de l’Oise : un tour à la fois (T1, T2… 1/4, 1/2, F)</span></h4><div class="row" style="padding:14px;gap:12px;align-items:flex-end;flex-wrap:wrap">
   <label>Date<br><input id="c-date" type="date"></label>
   <label>Heure<br><input id="c-heure" type="time"></label>
   <label>Compétition<br><select id="c-comp"><option value="REG">Championnat régional</option><option value="COUPE">${esc(phN('COUPE'))}</option></select></label>
   <label>Phase<br><select id="c-phase">${optsPh('P2')}</select></label>
   <label>Journée / tour<br><input id="c-code" list="codes3" size="6" placeholder="A1"><datalist id="codes3">${[...S.CODES, ...S.CODES_COUPE].map(x => `<option>${x}</option>`).join('')}</datalist></label>
   <label class="grow">Adversaire<br><input id="c-adv" style="width:100%"></label>
   <label>Lieu<br><select id="c-dom"><option value="1">Domicile</option><option value="0">Extérieur</option></select></label>
   <button data-act="calAdd">Ajouter</button></div></section>`;
}
// Calendrier sur le téléphone : prochain match, filtres en pastilles, liste par phase ; Organisation en cartes
function vCalendrierTel(rows, cv) {
  const ed = canEdit(), auj = new Date().toLocaleDateString('fr-CA');
  const lie = c => st.matchs.find(x => x.calId === c.id || (x.id === matchId(c.competition || 'REG', c.phase, c.code)));
  const grpK = c => (c.competition || 'REG') === 'COUPE' ? 'COUPE' : c.phase;
  let h = `<div class="t-ong">${[['cal', 'Calendrier'], ...(masque('orga') ? [] : [['orga', 'Organisation (parents)']])].map(([k, l]) => `<button class="${cv === k ? 'on' : ''}" data-act="ptab" data-v="calV" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (cv === 'orga') return h + vOrgaTel(rows);
  const pro = rows.filter(c => c.date >= auj && !lie(c)).sort((x, y) => x.date.localeCompare(y.date))[0];
  const joues = rows.filter(c => c.date && c.date < auj).length;
  if (pro) { const j = Math.round((new Date(pro.date + 'T12:00') - new Date(auj + 'T12:00')) / 864e5), d = new Date(pro.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    h += `<div class="t-per"><div style="min-width:0"><p class="t-lab">Prochain match · ${j <= 0 ? 'aujourd’hui' : j === 1 ? 'demain' : 'dans ' + j + ' jours'}</p><b style="display:block;margin-top:2px">${esc(d)}${pro.heure ? ' · ' + esc(pro.heure) : ''}</b><small style="color:#ccc;font-size:12px">${esc(pro.adversaire || '')} · ${pro.domicile ? 'domicile' : 'extérieur'} · ${esc(pro.code || '')}</small></div><div style="text-align:right;flex:none"><b style="font:800 26px 'Cond'">${joues}</b><small style="display:block;color:#ccc;font-size:11px">joués · ${rows.length - joues} à venir</small></div></div>`; }
  const grs = [...new Set(rows.map(grpK))].sort((a, b) => (a === 'COUPE' ? 90 : S.PHASES.indexOf(a)) - (b === 'COUPE' ? 90 : S.PHASES.indexOf(b)));
  const etat = c => lie(c) ? 'J' : c.date && c.date < auj ? 'M' : 'A';
  st.tf = st.tf || {}; if (!st.tf.cal) st.tf.cal = { et: ['A'] }; // au départ : les matchs à venir
  const fam = [{ k: 'ph', lab: 'Phase et compétition', opts: grs.map(g => [g, phN(g)]) }, { k: 'et', lab: 'Matchs', opts: [['A', 'À venir'], ['J', 'Joués'], ['M', 'Joués sans stats']] }, { k: 'lieu', lab: 'Lieu', opts: [['D', 'Domicile'], ['E', 'Extérieur']] }];
  const V = rows.filter(c => passeTF('cal', 'ph', grpK(c)) && passeTF('cal', 'et', etat(c)) && passeTF('cal', 'lieu', c.domicile ? 'D' : 'E'));
  h += `<div class="t-fl">${filtresTel('cal', fam, V.length)}${ed ? `<button class="tf-plus t-aj" data-act="ptab" data-v="calAj" data-k="${st.tab.calAj ? '' : '1'}">⋯ Ajouter</button>` : ''}</div>`;
  if (ed && st.tab.calAj) h += `<div class="t-liste" style="margin-bottom:10px"><button class="t-li" onclick="location.hash='import'"><span class="t-ic">${ict('envoi')}</span><span class="t-lt"><b>Importer un calendrier (PDF)</b><small>celui de la ligue ou du comité</small></span><i class="t-chev">›</i></button><button class="t-li" data-act="calForm"><span class="t-ic">${ict('cal')}</span><span class="t-lt"><b>${st.tab.calForm ? 'Fermer le formulaire' : 'Ajouter un match'}</b><small>un tour de coupe, un match amical…</small></span><i class="t-chev">›</i></button></div>`;
  if (ed && st.tab.calForm) h += formCal();
  const ordre = grs, ligne = c => { const m = lie(c), e = m?.stats?.equipe, passe = c.date && c.date < auj;
    const droite = m && e ? `<span class="t-sc ${e.pts > e.ptsAdv ? 'v' : e.pts < e.ptsAdv ? 'd' : ''}">${e.pts}-${e.ptsAdv}</span>` : passe ? (ed ? `<button class="mini" data-act="impCal" data-id="${esc(c.id)}">Importer</button>` : '<span class="t-av">sans stats</span>') : `<span class="t-av${c === pro ? ' pro' : ''}">${c === pro ? 'Prochain' : esc(c.heure || 'À venir')}</span>`;
    const tag = m ? 'a' : 'div';
    return `<${tag} class="t-m ${m ? '' : passe ? 'manque' : 'avenir'}"${m ? ` href="#m-${esc(m.id)}"` : ''}><span class="t-code"><b>${esc(c.code || '')}</b><span>${esc(frDate(c.date).slice(0, 5))}</span></span><span class="t-adv"><b>${esc(c.adversaire || '')}</b><span>${c.domicile ? 'Domicile' : 'Extérieur'}${m && c.heure ? ' · ' + esc(c.heure) : ''}</span></span>${droite}</${tag}>`; };
  const corps = ordre.map(g => { const L = V.filter(c => grpK(c) === g).sort((x, y) => (x.date || '').localeCompare(y.date || '')); return L.length ? `<div class="t-sep">${esc(phN(g))}</div>${L.map(ligne).join('')}` : ''; }).join('');
  return h + `<div class="t-liste">${corps || '<p class="mut" style="padding:14px">Aucun match pour ces filtres.</p>'}</div>`;
}
function vOrgaTel(rows) {
  if (st.tab.orgaEd) return `<button class="ghost" data-act="ptab" data-v="orgaEd" data-k="" style="width:100%;margin-bottom:10px">Terminé</button>` + vOrga(rows);
  const ed = canEdit(), auj = new Date().toLocaleDateString('fr-CA');
  const groupes = groupesOrga(rows);
  if (!groupes.length) return '<div class="card"><p class="mut">Aucun match au calendrier.</p></div>';
  const L = lignesOrga(rows);
  let h = `<div class="selj"><span class="lab">Phases</span><span class="chips">${groupes.map(g => `<button class="chip ${st.tab.orgaP.includes(g) ? 'on' : ''}" data-act="orgaP" data-k="${esc(g)}">${esc(phN(g))}</button>`).join('')}</span></div>`;
  const li = (ic, html) => `<p class="t-ol">${ict(ic)}<span>${html}</span></p>`;
  h += L.map(c => { const o = infoOrga(c), d = new Date(c.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    return `<div class="t-c t-org${c.date < auj ? ' passe' : ''}"><div class="t-org-h"><div><p class="t-lab">${esc(c.code || '')} · ${esc(d)}</p><b>${esc(c.adversaire || '')}</b></div><b class="t-org-m">${fhm(o.match)}</b></div>
      ${li('lieu', `${esc(o.salle || 'salle à préciser')}${o.ville ? ' · <b>' + esc(titre_(o.ville)) + '</b>' : ''}${lienMaps(o) ? ` · <a href="${esc(lienMaps(o))}" target="_blank" rel="noopener">itinéraire</a>` : ''}`)}
      ${li('heure', c.domicile ? `Rendez-vous <b>${fhm(o.rdv)}</b> sur place` : `Rendez-vous <b>${fhm(o.rdv)}</b> à ${esc(o.rdvLieu)} · départ <b>${fhm(o.depart)}</b>`)}
      ${c.domicile ? '' : li('auto', `Trajet <b>${o.min == null ? 'à calculer' : fhm(o.min)}</b>${peageVisuel(o.peage) && o.peage ? ' · péage ' + esc(o.peage) : ''} · sur place <b>${fhm(o.surPlace)}</b>`)}</div>`; }).join('');
  h += `<div class="t-bts"><button data-act="orgaImg">Image pour les parents</button><button class="ghost" data-act="orgaTxt">Copier le message</button>${ed ? `<button class="ghost" data-act="ptab" data-v="orgaEd" data-k="1">Modifier salles, horaires, trajets</button>` : ''}</div>`;
  if (st.tab.orgaImg) h += `<div id="vis"><div class="card"><canvas id="cv-orga" data-nom="Organisation ${esc(st.tab.orgaP.map(phN).join(' + '))}" width="${OW}" height="${orgaH(L.length)}" style="width:100%;border-radius:8px"></canvas><div class="row" style="margin-top:10px"><button data-act="share" data-cv="cv-orga">Partager</button><button class="ghost" data-act="dl" data-cv="cv-orga">Télécharger</button></div></div></div>`;
  return h + legTel('<li>Sur place 1h15 avant le match ; départ = sur place moins le trajet (+ 10 min, arrondi aux 5 min) ; rendez-vous 15 min avant le départ, à notre salle.</li><li>À domicile : rendez-vous 1h15 avant le match.</li>');
}
function vCalendrier() {
  const rows = calComp();
  const ed = canEdit(), auj = new Date().toLocaleDateString('fr-CA');
  const lie = c => st.matchs.find(x => x.calId === c.id || (x.id === matchId(c.competition || 'REG', c.phase, c.code)));
  const joues = rows.filter(c => c.date && c.date < auj).length;
  let h = `<div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">${esc(st.cfg.equipe || '')} · saison ${esc(saisonActive())}</span><h2>Calendrier</h2></div>
   <div class="fj-k"><div class="fj-mj"><b>${rows.length}</b><span>match${rows.length > 1 ? 's' : ''}</span></div><div class="fj-s"><span><b>${joues}</b> joué${joues > 1 ? 's' : ''}</span><span><b>${rows.length - joues}</b> à venir</span></div></div></div>`;
  const cv = st.tab.calV === 'orga' && !masque('orga') ? 'orga' : 'cal';
  if (TELV()) return vCalendrierTel(rows, cv);
  h += `<div class="row barre-c"><span class="seg2">${[['cal', 'Calendrier'], ...(masque('orga') ? [] : [['orga', 'Organisation (parents)']])].map(([k, l]) => `<button class="${cv === k ? 'on' : ''}" data-act="ptab" data-v="calV" data-k="${k}">${l}</button>`).join('')}</span><span class="grow"></span>${ed && cv === 'cal' ? `<button onclick="location.hash='import'">Importer un calendrier (PDF)</button><button class="ghost" data-act="calForm">${st.tab.calForm ? 'Fermer' : 'Ajouter un match'}</button>` : ''}</div>`;
  if (cv === 'orga') return h + vOrga(rows);
  if (ed && st.tab.calForm) h += formCal();
  if (!rows.length) return h + `<div class="card"><p class="mut">Aucun match au calendrier.${ed ? ' Importez le PDF de la ligue ou ajoutez les matchs un par un.' : ''}</p></div>`;
  const ordreG = c => (c.competition || 'REG') === 'COUPE' ? 90 : Math.max(0, S.PHASES.indexOf(c.phase));
  const L = rows.slice().sort((x, y) => ordreG(x) - ordreG(y) || (x.date || '').localeCompare(y.date || ''));
  const prochain = L.filter(c => c.date >= auj && !lie(c)).sort((x, y) => x.date.localeCompare(y.date))[0];
  let grp = '', corps = '';
  for (const c of L) {
    const g = (c.competition || 'REG') === 'COUPE' ? phN('COUPE') : phN(c.phase);
    if (g !== grp) { grp = g; corps += `<tr class="sec"><td colspan="${ed ? 6 : 5}">${esc(g)}</td></tr>`; }
    const m = lie(c), e = m?.stats?.equipe, passe = c.date && c.date < auj;
    const res = m && e ? `<button class="res ${e.pts > e.ptsAdv ? 'v' : e.pts < e.ptsAdv ? 'd' : ''}" data-go="m-${esc(m.id)}">${e.pts > e.ptsAdv ? 'V' : e.pts < e.ptsAdv ? 'D' : 'N'} · ${e.pts} - ${e.ptsAdv}</button>`
      : passe ? (ed ? `<button class="mini" data-act="impCal" data-id="${esc(c.id)}">Importer</button>` : '<span class="mut">stats à venir</span>')
      : c === prochain ? '<span class="pill">Prochain match</span>' : '<span class="mut">À venir</span>';
    corps += `<tr class="${m ? '' : passe ? 'manque' : 'avenir'}"><td class="nom">${esc(frDate(c.date))}<small>${esc(c.heure || '')}</small></td><td><span class="code-j">${esc(c.code || '')}</span></td><td><span class="vs ${c.domicile ? 'dom' : 'ext'}" title="${c.domicile ? 'À domicile' : 'À l’extérieur'}">${c.domicile ? 'VS' : '@'}</span></td><td class="nom">${esc(c.adversaire || '')}${c.equipeLigue && c.equipeLigue !== c.adversaire ? `<small>${esc(c.equipeLigue)}</small>` : ''}</td><td>${res}</td>${ed ? `<td><button class="x-del" data-act="calDel" data-id="${esc(c.id)}" title="Retirer du calendrier" aria-label="Retirer du calendrier">✕</button></td>` : ''}</tr>`;
  }
  h += `<div class="deco scroll cal-t"><table><colgroup><col style="width:150px"><col style="width:90px"><col style="width:60px"><col><col style="width:200px">${ed ? '<col style="width:50px">' : ''}</colgroup><thead><tr><th class="g">Date</th><th>Journée</th><th></th><th class="g">Adversaire</th><th>Résultat</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${corps}</tbody></table></div>`;
  return h;
}
function lierCalendrier(c) {
  // complète les matchs déjà enregistrés à la même place (adversaire, date)
  const id = matchId(c.competition || 'REG', c.phase, c.code); const m = st.matchs.find(x => x.id === id);
  if (m && (!m.adversaire || !m.date || !m.calId)) { m.adversaire = m.adversaire || c.adversaire; m.date = m.date || c.date; m.calId = c.id; m.competition = m.competition || c.competition || 'REG'; saveMatch(m); }
}

// ---------------- vue : réglages ----------------
const noticeSauvegarde = () => `<div class="not">
  <div class="not-t">Notice</div>
  <div class="not-g">
    <div class="not-b"><h5>Deux choses différentes</h5><p><b>Le code</b> : l’interface (onglets, tableaux, visuels). C’est lui qui porte le numéro de version, affiché en bas à droite de l’écran.</p><p><b>Vos données</b> : joueurs, matchs, calendrier, réglages. Elles sont rangées dans Firebase et ne changent pas quand la version change.</p><p>Le bouton Sauvegarde ne concerne que <b>vos données</b>.</p></div>
    <div class="not-b"><h5>Ce que contient le fichier</h5><ul><li>les joueurs, avec leur photo et leur numéro ;</li><li>tous les matchs importés, avec leurs statistiques, les types de pertes et les corrections faites à la main ;</li><li>le calendrier, avec les salles et les temps de trajet ;</li><li>les réglages : objectifs, logos, tags Donkidunk, tâches ignorées.</li><li>l’équipe NM3 : effectif et abréviations, calendrier, matchs, logos des adversaires ;</li><li>l’équipe U13M Espoir : joueurs et matchs.</li></ul><p class="not-n">Il ne contient pas la liste des personnes en lecture seule : en cas de besoin, il faut leur redonner l’accès.</p></div>
    <div class="not-b"><h5>Télécharger une sauvegarde</h5><p>Crée un fichier <code>sauvegarde-stats-bbco-AAAA-MM-JJ.json</code>, daté du jour, dans le dossier Téléchargements. C’est une photo de toutes vos données à cet instant.</p><p>Firebase ne garde <b>aucun historique</b> : ce fichier est la seule façon de revenir à l’état d’une date donnée.</p><p><b>Conseil</b> : en faire une après chaque série d’imports, et garder les fichiers sur l’ordinateur ou dans un drive.</p></div>
    <div class="not-b"><h5>Restaurer une sauvegarde</h5><p>Choisissez un fichier <code>.json</code> : chaque joueur, match ou réglage qu’il contient reprend l’état qu’il avait dans le fichier.</p><ul><li>Un match <b>modifié</b> depuis retrouve son ancien état.</li><li>Un match <b>supprimé</b> depuis réapparaît.</li><li>Un match <b>ajouté après</b> la date du fichier est conservé : il n’est pas effacé.</li></ul><p>À utiliser après une mauvaise manipulation, ou pour copier toutes les données sur un autre compte.</p></div>
    <div class="not-b not-l"><h5>Retrouver une ancienne version de l’appli</h5><p>Chaque version mise en ligne est conservée (sur GitHub). Une ancienne version, par exemple la 0.2.4, peut donc être remise en ligne, en entier ou pour un seul élément (la présentation d’un tableau, d’un visuel…) : il suffit de le demander à Claude.</p><p>Attention : une ancienne version affiche vos <b>données actuelles</b> avec l’ancienne présentation. Pour retrouver les <b>données d’une date précise</b>, il faut la sauvegarde <code>.json</code> faite ce jour-là.</p></div>
  </div>
</div>`;
// Réglages sur le téléphone : une liste rangée par familles ; chaque réglage s'ouvre sur sa page
function menuReglagesTel(onglets) {
  const c = st.cfg, dem = st.acc.demandes.length;
  const I = {
    equipe: [ict('ballon'), `${c.equipe || ''} · ${c.saison || ''}`], logos: ['<img src="img/bbco.png" alt="">', 'club, championnat, ligue'],
    obj: [ict('coeur'), `${OBJ_DEF.length} objectifs · QT ≥ ${qtObj('off')} / ≤ ${qtObj('def')}`], phases: [ict('cal'), 'noms et ordre des phases'],
    motifs: [ict('pansement'), 'blessure, malade, école…'], partage: [ict('gens'), dem ? `${dem} demande${dem > 1 ? 's' : ''} en attente` : 'qui peut voir ou modifier'],
    sauve: [ict('disque'), 'sauvegarder ou restaurer'], tags: ['<img src="img/donkidunk.png" alt="">', 'ce que compte chaque tag'], ign: [ict('oeil'), 'tâches ignorées sur tous les matchs'],
    n3eff: [ict('gens'), 'joueurs et abréviations'], o13eff: [ict('gens'), 'numéros et noms dans Donkidunk'], journal: [ict('cal'), 'les modifications, avec Annuler'], o13res: [ict('cal'), 'scores reçus, correction à la main'], n3logos: [ict('bouclier'), 'logos des adversaires'] };
  const fam = estU13() ? [['L’équipe', ['o13eff', 'o13res']], ['Les personnes', ['partage', 'journal']], ['Les données', ['sauve']]] : estNM3() ? [['L’équipe', ['n3eff', 'n3logos']], ['Les personnes', ['partage', 'journal']], ['Les données', ['sauve']]]
    : [['L’équipe', ['equipe', 'logos', 'phases', 'obj']], ['Les données', ['tags', 'motifs', 'sauve', 'ign']], ['Les personnes', ['partage', 'journal']]];
  const lab = k => (onglets.find(o => o[0] === k) || [, ''])[1].replace(/ \(\d+\)$/, '');
  let h = `<p class="t-titre">Réglages</p>`;
  for (const [f, ks] of fam) { const L = ks.filter(k => onglets.some(o => o[0] === k)); if (!L.length) continue;
    h += `<p class="pv-g">${f}</p><div class="t-liste">${L.map(k => `<button class="t-li" data-act="telRg" data-k="${k}"><span class="t-ic">${(I[k] || [ict('ballon')])[0]}</span><span class="t-lt"><b>${esc(lab(k))}</b><small>${esc((I[k] || [, ''])[1])}</small></span>${k === 'partage' && dem ? `<span class="tb-badge t-bd">${dem}</span>` : ''}<i class="t-chev">›</i></button>`).join('')}</div>`; }
  return h + `<button class="ghost t-out" data-act="logout">Se déconnecter</button>`;
}
function vReglages() {
  const c = st.cfg, L = c.logos || {}, ed = canEdit();
  const champ = (k, l, type = 'text', extra = '') => `<label class="rg-f"><span>${l}</span><input data-cfg="${k}" type="${type}" value="${esc(c[k] ?? '')}" ${extra} ${ed ? '' : 'disabled'}></label>`;
  const roles = { ...S.DEFAULT_ROLES, ...(c.roles || {}) };
  // téléphone : l'explication en tête de chaque bloc passe dans un petit « ? »
  const sec = (titre, sous, corps) => { let aide = ''; if (TELV()) corps = corps.replace(/^<p class="mut"[^>]*>([\s\S]*?)<\/p>/, (_, t) => { aide = legTel(phrasesTel(t)); return ''; });
    return `<section class="grp rg-s"><h4><span>${titre}</span>${sous ? `<span>${sous}</span>` : ''}</h4>${aide}<div class="rg-c">${corps}</div></section>`; };
  const logo = (k, l, def) => `<div class="rg-logo"><span class="rg-ll">${l}</span><div class="rg-lim">${L[k] || def ? `<img src="${esc(L[k] || def)}" alt="${esc(l)}">` : '<span class="mut">Aucun logo</span>'}</div>${ed ? `<div class="row" style="gap:6px;justify-content:center"><label class="btn-up">${L[k] || def ? 'Changer' : 'Ajouter'}<input type="file" accept="image/*" data-logo="${k}" hidden></label>${L[k] ? `<button class="mini ghost" data-act="logoX" data-k="${k}">Retirer</button>` : ''}</div>` : ''}</div>`;
  const groupes = [...new Set(OBJ_DEF.map(o => o[0]))];
  const ign = Object.keys(c.ignTypes || {}).length;
  const onglets = estU13() ? [['o13eff', 'Effectif'], ['o13res', 'Résultats TIC'], ['partage', `Accès${st.acc.demandes.length ? ` (${st.acc.demandes.length})` : ''}`], ['sauve', 'Sauvegarde']] : estNM3() ? [['n3eff', 'Effectif'], ['n3logos', 'Logos des adversaires'], ['partage', `Accès${st.acc.demandes.length ? ` (${st.acc.demandes.length})` : ''}`], ['sauve', 'Sauvegarde']] : [['equipe', 'Équipe et saison'], ['logos', 'Logos'], ['obj', 'Cœur de perf'], ['phases', 'Phases'], ['motifs', 'Motifs d’absence'], ['partage', `Accès${st.acc.demandes.length ? ` (${st.acc.demandes.length})` : ''}`], ['sauve', 'Sauvegarde'], ['tags', 'Tags Donkidunk'], ...(ign ? [['ign', 'Tâches ignorées']] : [])];
  if (plein()) { const i = onglets.findIndex(o => o[0] === 'partage'); onglets.splice(i, 1, ['journal', 'Journal']); onglets.splice(onglets.findIndex(o => o[0] === 'sauve'), 1); } // accès et sauvegarde : propriétaire seul
  const vue = onglets.some(o => o[0] === st.tab.rgV) ? st.tab.rgV : onglets[0][0];
  if (TELV() && !st.tab.rgTel) return menuReglagesTel(onglets);
  let h = TELV() ? `<button class="t-sub" data-act="ptab" data-v="rgTel" data-k=""><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span>Réglages · ${esc(onglets.find(o => o[0] === vue)[1].replace(/ \(\d+\)$/, ''))}</span></button><div class="rg rg-une">` : `<div class="bloc"><div class="grow"><span class="lab" style="color:#e9bd6c">${esc(estU13() ? 'U13M Espoir' : estNM3() ? 'NM3 BBCO' : c.equipe || '')} · saison ${esc(estNM3() || estU13() ? '2026-2027' : c.saison || '')}</span><h2>Réglages</h2></div><div style="text-align:right"><span class="lab" style="color:#ccc">Connecté</span><div style="font:600 15px 'Sans';margin-top:4px">${esc(st.user?.email || '')}</div></div></div>
  <div class="tabs rg-tabs">${onglets.map(([k, l]) => `<button class="${k === vue ? 'on' : ''}" data-act="ptab" data-v="rgV" data-k="${k}">${l}</button>`).join('')}<button class="rg-out" data-act="logout" title="Se déconnecter de ${esc(st.user?.email || '')}">⏻ Se déconnecter</button></div>
  <div class="rg rg-une">`;
  if (vue === 'o13eff') h += sec('Effectif U13M Espoir', O13.nbJoueurs(), O13.corpsEffectif());
  if (vue === 'o13res') h += sec('Résultats du TIC', '28 au 30 décembre 2026', O13.corpsResultats());
  if (vue === 'n3eff') h += sec('Effectif NM3', `${N3.nbJoueurs()} joueur(s) · abréviations des tags de cinq`, N3.corpsEffectif());
  if (vue === 'n3logos') h += sec('Logos des adversaires', 'repris du calendrier FFBB', N3.corpsLogos());
  if (vue === 'equipe') h += sec('Équipe et saison', 'textes des fiches', `<div class="rg-g">${champ('equipe', 'Nom d’équipe (fiches)')}${champ('categorie', 'Catégorie (fiche joueur)')}${champ('categorieEquipe', 'Catégorie (fiche équipe)')}${champ('saison', 'Saison')}${champ('motCle', 'Mot-clé du club sur la feuille')}${champ('tolMin', 'Tolérance temps de jeu (± min)', 'number', 'min="0"')}</div>`);
  if (vue === 'logos') h += sec('Logos des fiches', 'bilans, visuels, organisation', `<div class="rg-logos">${logo('bbco', 'Club (BBCO)', 'img/bbco.png')}${logo('u18', 'Championnat (U18 FFBB)', 'img/u18.png')}${logo('ligue', 'Ligue Hauts-de-France')}</div><p class="mut" style="margin:10px 0 0">Image PNG à fond transparent de préférence. Elle est réduite automatiquement avant d’être enregistrée.</p>`);
  if (vue === 'obj') h += sec('Cœur de perf · objectifs du match', '≥ : au moins · ≤ : au plus', `<div class="rg-obj">${groupes.map(g => `<div class="rg-og"><span class="rg-ot">${esc(g)}</span>${OBJ_DEF.filter(o => o[0] === g).map(([, k, lab, sens, , pc]) => `<label class="rg-o"><span>${esc(lab)}</span><b>${sens === 'min' ? '≥' : '≤'}</b><input data-obj="${k}" type="number" min="0" step="1" value="${esc(cibleObj(k))}" ${ed ? '' : 'disabled'}>${pc ? '<i>%</i>' : '<i></i>'}</label>`).join('')}</div>`).join('')}<div class="rg-og"><span class="rg-ot">Par quart-temps</span><label class="rg-o"><span>Points marqués</span><b>≥</b><input data-obj="qtOff" type="number" min="0" value="${esc(c.objectifs?.qtOff ?? OBJ_QT.off)}" ${ed ? '' : 'disabled'}><i></i></label><label class="rg-o"><span>Points encaissés</span><b>≤</b><input data-obj="qtDef" type="number" min="0" value="${esc(c.objectifs?.qtDef ?? OBJ_QT.def)}" ${ed ? '' : 'disabled'}><i></i></label></div></div>`);
  if (vue === 'obj') h += sec('Écart à sa moyenne', 'tableau Joueurs d’un match', `<p class="mut" style="margin:0 0 12px">Une case se colore (vert : mieux que d’habitude, rose : moins bien) quand l’écart avec la moyenne du joueur sur ses autres matchs de la saison atteint au moins :</p><div class="rg-obj"><div class="rg-og">${[['pts', 'Points', ''], ['ev', 'Éval', ''], ['min', 'Minutes', 'min'], ['n', 'Rebonds, ballons, pertes, fautes', ''], ['pct', 'Pourcentages aux tirs (en points)', '']].map(([k, lab, u]) => `<label class="rg-o"><span>${lab}</span><b>±</b><input data-ecm="${k}" type="number" min="0" step="1" value="${esc(seuilEcm(k))}" ${ed ? '' : 'disabled'}><i>${u}</i></label>`).join('')}</div></div>`);
  if (vue === 'phases') {
    const ligne = (k, i, n) => { const u = usagePh(k); return `<tr><td class="ph-n">${i + 1}</td><td class="ph-i" data-l="Nom complet"><input data-ph="${k}" data-f="nom" value="${esc(phN(k))}" ${ed ? '' : 'disabled'}></td><td class="ph-k" data-l="Acronyme"><input data-ph="${k}" data-f="acr" value="${esc(phA(k))}" maxlength="10" ${ed ? '' : 'disabled'}></td><td class="ph-u">${u.m || u.c ? `${u.m} match(s)<small>${u.c} au calendrier</small>` : '<span class="mut">vide</span>'}</td>${ed ? `<td class="ph-a"><button class="mini ghost" data-act="phMv" data-k="${k}" data-d="-1" ${i ? '' : 'disabled'} title="Monter" aria-label="Monter">↑</button><button class="mini ghost" data-act="phMv" data-k="${k}" data-d="1" ${i < n - 1 ? '' : 'disabled'} title="Descendre" aria-label="Descendre">↓</button><button class="x-del" data-act="phDel" data-k="${k}" title="Supprimer cette phase" aria-label="Supprimer cette phase">✕</button></td>` : ''}</tr>`; };
    const autre = (k, l) => `<tr><td class="g ph-e"><b>${l}</b></td><td class="ph-i" data-l="Nom complet"><input data-ph="${k}" data-f="nom" value="${esc(phN(k))}" ${ed ? '' : 'disabled'}></td><td class="ph-k" data-l="Acronyme"><input data-ph="${k}" data-f="acr" value="${esc(phA(k))}" maxlength="10" ${ed ? '' : 'disabled'}></td></tr>`;
    h += sec('Phases du championnat', `${S.PHASES.length} phase(s) · dans l’ordre de la saison`, `<p class="mut" style="margin:0 0 12px">Le nom complet s’affiche sur les boutons de période, les titres et les en-têtes du calendrier. L’acronyme sert dans les codes de match (« A1 ${esc(phA(S.PHASES[0]))} ») et sur la bande verticale des fiches. Effacer un champ remet le nom par défaut. Une phase qui contient des matchs ne peut pas être supprimée : changez d’abord la phase de ces matchs.</p><div class="deco"><table class="rg-ph"><thead><tr><th>#</th><th class="g">Nom complet</th><th class="g">Acronyme</th><th class="g">Contenu</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${S.PHASES.map((k, i) => ligne(k, i, S.PHASES.length)).join('')}</tbody></table></div>${ed ? `<div class="row" style="margin-top:12px"><button data-act="phAdd">+ Ajouter une phase</button></div>` : ''}`);
    h += sec('Autres noms', 'coupe et regroupement', `<div class="deco"><table class="rg-ph rg-ph2"><thead><tr><th class="g">Élément</th><th class="g">Nom complet</th><th class="g">Acronyme</th></tr></thead><tbody>${autre('COUPE', 'Coupe')}${autre('CHAMP', 'Championnat (toutes phases)')}</tbody></table></div>`);
  }
  if (vue === 'motifs') h += sec('Motifs d’absence', `${raisons().length} motif(s) · dans l’ordre des menus`, `<p class="mut" style="margin:0 0 12px">Ces motifs sont proposés dans le menu de chaque absence (page du match, onglet « À traiter », fiche joueur). Renommer un motif met aussi à jour les absences déjà notées avec ce motif. Supprimer un motif le retire du menu, sans toucher aux absences déjà notées.</p><div class="deco"><table class="rg-ph"><thead><tr><th>#</th><th class="g">Motif</th><th class="g">Utilisé</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${raisons().map((r, i, L) => { const u = usageRaison(r); return `<tr><td class="ph-n">${i + 1}</td><td class="ph-i"><input data-raison="${i}" value="${esc(r)}" ${ed ? '' : 'disabled'}></td><td class="ph-u">${u ? `${u} absence(s)` : '<span class="mut">jamais</span>'}</td>${ed ? `<td class="ph-a"><button class="mini ghost" data-act="raiMv" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} title="Monter" aria-label="Monter">↑</button><button class="mini ghost" data-act="raiMv" data-i="${i}" data-d="1" ${i < L.length - 1 ? '' : 'disabled'} title="Descendre" aria-label="Descendre">↓</button><button class="x-del" data-act="raiDel" data-i="${i}" title="Supprimer ce motif" aria-label="Supprimer ce motif">✕</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>${ed ? `<div class="row" style="margin-top:12px;gap:8px"><input id="rai-new" placeholder="Nouveau motif (ex. Suspendu)" class="grow" style="max-width:360px"><button data-act="raiAdd">+ Ajouter</button></div>` : ''}`);
  if (vue === 'journal') h += `</div>${ACC.vJournalSeul()}<div class="rg rg-une">`;
  if (vue === 'partage') h += `</div>${ACC.vAcces()}<div class="rg rg-une">`;
  if (vue === 'sauve') h += sec('Sauvegarde', 'U18, NM3 et U13M · joueurs, matchs, calendrier, réglages', `<p class="mut" style="margin:0 0 10px">Un fichier .json avec toutes les données des trois équipes, à garder de côté ou à restaurer sur un autre compte. Chaque fichier va toujours dans la bonne équipe, quelle que soit l’équipe affichée : un fichier NM3, par exemple, ne touche ni aux U18 ni aux U13M. La VFC (données de santé) n’y est pas : elle a sa propre sauvegarde dans NM3 › VFC › Réglages.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button data-act="backup">Télécharger une sauvegarde</button>${ed ? `<label class="btn-up ghost-up">Restaurer une sauvegarde<input type="file" accept=".json,application/json" data-restore hidden></label>` : ''}</div>${noticeSauvegarde()}`);
  if (vue === 'ign') h += sec('Tâches « À traiter » ignorées', 'sur tous les matchs', Object.keys(c.ignTypes).map(t => `<div class="rg-li"><span class="grow">${esc(TYPES_TACHE[t] || t)}</span><button class="mini ghost" data-act="ignTypeTous" data-k="${esc(t)}" data-on="0">Rétablir</button></div>`).join(''));
  if (vue === 'tags') { const inc = tagsInconnus(st.all.m);
    if (Object.keys(inc).length) h += `<section class="grp rg-s rg-full" style="grid-column:1/-1"><div class="rg-c">${blocTagsInconnus(inc, 'Tags non reconnus dans les matchs enregistrés.')}</div></section>`;
    h += sec('Joueurs : noms dans Donkidunk', 'un joueur peut avoir plusieurs noms (orthographes, surnoms)', `<p class="mut" style="margin:0 0 10px">Si vous changez l’orthographe d’un joueur dans Donkidunk, ajoutez ici le nouveau nom : les matchs déjà enregistrés avec ce nom sont mis à jour.</p><div class="rg-al">${st.joueurs.map(j => `<div class="row rg-al-l"><b class="grow">${j.num != null ? esc(j.num) + ' · ' : ''}${esc(nomJ(j))}</b><span class="chips">${(j.alias || []).map(a => `<span class="chip">${esc(a)}${ed ? ` <button class="x-del" data-act="aliasDel" data-j="${esc(j.id)}" data-k="${esc(a)}" title="Retirer" aria-label="Retirer">✕</button>` : ''}</span>`).join('') || '<span class="mut">aucun</span>'}</span>${ed ? `<input id="al-${esc(j.id)}" placeholder="Nouveau nom" style="width:130px"><button class="mini" data-act="aliasAdd" data-j="${esc(j.id)}" aria-label="Ajouter ce nom">+</button>` : ''}</div>`).join('')}</div>`);
    if (ed) h += sec('Ajouter un tag', 'nouveau play, nouvelle défense…', `<p class="mut" style="margin:0 0 10px">Pour préparer un bouton que vous allez créer dans Donkidunk. Sinon, l’appli le repère toute seule au prochain import et vous demande ce qu’il représente.</p><div class="row" style="gap:8px;flex-wrap:wrap"><input id="tg-new" placeholder="Nom exact dans Donkidunk"><select id="tg-role"><option value="">Ce que c’est…</option>${Object.entries(S.ROLES).map(([r, l]) => `<option value="${r}">${esc(l)}</option>`).join('')}</select><button data-act="tagAdd">+ Ajouter</button></div>`);
  }
  if (vue === 'tags') h += sec('Tags Donkidunk', `${Object.keys(roles).length} tags · signification de chaque colonne du CSV`, `<div class="rg-tags">${Object.keys(roles).sort((a, b) => a.localeCompare(b)).map(k => `<label class="rg-tag"><span>${esc(k)}</span><select data-rolecfg="${esc(k)}" ${ed ? '' : 'disabled'}>${Object.entries(S.ROLES).map(([r, l]) => `<option value="${r}" ${roles[k] === r ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div>`);
  h += `</div>`;
  return h;
}
function compresse(file, max, type = 'image/jpeg', q = .82) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => { const r = Math.min(1, max / Math.max(i.width, i.height)); const c = document.createElement('canvas'); c.width = Math.round(i.width * r); c.height = Math.round(i.height * r); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL(type, q)); URL.revokeObjectURL(i.src); }; i.onerror = rej; i.src = URL.createObjectURL(file); });
}

// ---------------- recadrage de la photo d'un joueur ----------------
// même format que le cadre photo du bilan joueur (608 × 610, cards.js)
const CROP_W = 608, CROP_H = 610;
function recadrer(file, id) {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => ouvrirCrop(img, id, url); img.onerror = () => { URL.revokeObjectURL(url); toast('Image illisible'); }; img.src = url;
}
function ouvrirCrop(img, id, url) {
  const j0 = jById(id); const F = Math.min(340, innerWidth - 72), FH = Math.round(F * CROP_H / CROP_W);
  const ov = document.createElement('div'); ov.id = 'crop';
  ov.innerHTML = `<div class="crop-b"><span class="lab">Photo du bilan</span><h3>${esc(j0 ? nomJ(j0) : '')}</h3><p class="mut">Faites glisser la photo pour placer le joueur dans le cadre. Zoomez avec le curseur, la molette ou deux doigts.</p>
    <div class="crop-f" style="width:${F}px;height:${FH}px;border-radius:${Math.round(F * 40 / CROP_W)}px"><canvas width="${F * 2}" height="${FH * 2}"></canvas></div>
    <div class="crop-zr"><span>−</span><input type="range" min="1" max="8" step="0.01" value="1" class="crop-z" aria-label="Zoom"><span>+</span></div>
    <div class="row crop-a"><button class="ghost" data-c="non">Annuler</button><button data-c="ok">Enregistrer</button></div></div>`;
  document.body.append(ov);
  const cv = ov.querySelector('canvas'), ctx = cv.getContext('2d'), z = ov.querySelector('.crop-z'), W = cv.width, H = cv.height;
  let s = 1, cx = img.width / 2, cy = img.height / 2; // s : zoom ; (cx, cy) : centre du cadre, en pixels de l'image
  const k = (w, h) => Math.max(w / img.width, h / img.height) * s;
  const borne = () => { const kk = k(W, H), hw = W / 2 / kk, hh = H / 2 / kk; cx = Math.min(Math.max(cx, hw), img.width - hw); cy = Math.min(Math.max(cy, hh), img.height - hh); };
  const peint = (c, w, h) => { const kk = k(w, h); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(img, w / 2 - cx * kk, h / 2 - cy * kk, img.width * kk, img.height * kk); };
  const draw = () => { borne(); peint(ctx, W, H); z.value = s; };
  const zoom = v => { s = Math.min(8, Math.max(1, v)); draw(); };
  draw();
  z.addEventListener('input', () => zoom(+z.value));
  const fr = ov.querySelector('.crop-f'), pts = new Map(); let d0 = 0, s0 = 1;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  fr.addEventListener('pointerdown', e => { fr.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { d0 = dist(); s0 = s; } fr.classList.add('tient'); });
  fr.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 1) { const kk = k(W, H) / (W / F); cx -= (e.clientX - p.x) / kk; cy -= (e.clientY - p.y) / kk; }
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2 && d0) { s = Math.min(8, Math.max(1, s0 * dist() / d0)); }
    draw();
  });
  const lache = e => { pts.delete(e.pointerId); d0 = 0; if (!pts.size) fr.classList.remove('tient'); };
  fr.addEventListener('pointerup', lache); fr.addEventListener('pointercancel', lache);
  fr.addEventListener('wheel', e => { e.preventDefault(); zoom(s * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  const fermer = () => { ov.remove(); URL.revokeObjectURL(url); document.removeEventListener('keydown', clavier); };
  const clavier = e => { if (e.key === 'Escape') fermer(); };
  document.addEventListener('keydown', clavier);
  ov.addEventListener('click', e => {
    const c = e.target.closest('[data-c]')?.dataset.c; if (e.target === ov || c === 'non') { fermer(); return; }
    if (c !== 'ok') return;
    const oc = document.createElement('canvas'); oc.width = CROP_W; oc.height = CROP_H; peint(oc.getContext('2d'), CROP_W, CROP_H);
    const j = { ...jById(id), photo: oc.toDataURL('image/jpeg', .85) }; const i = st.joueurs.findIndex(x => x.id === j.id); if (i >= 0) st.joueurs[i] = j;
    saveJoueur(j); fermer(); st.pending = false; render(); toast('Photo enregistrée');
  });
}

// ---------------- interactions ----------------

app.addEventListener('change', async ev => {
  const t = ev.target, d = t.dataset;
  if (d.partielnote !== undefined) { const m = matchPartiel(d); if (m?.partiel) { m.partiel = { ...m.partiel, note: t.value.trim() }; savePartiel(m, d.eq); } return; }
  if (Object.keys(d).some(k => k.startsWith('n3')) && await N3.change(d, t)) return;
  if (VFC && Object.keys(d).some(k => k.startsWith('vf')) && VFC.change(d, t)) return;
  if (ENT && Object.keys(d).some(k => k.startsWith('ent')) && await ENT.change(d, t)) return;
  if (Object.keys(d).some(k => k.startsWith('acc')) && ACC.change(d, t)) return;
  if (d.lotin !== undefined && t.files.length) { const ok = f => /\.pdf$/i.test(f.name) ? peut('emarqueU18') : peut('csvU18'); const L = [...t.files].filter(ok); if (L.length < t.files.length) toast(`${t.files.length - L.length} fichier(s) ignoré(s) : type non autorisé pour vous`); if (L.length) analyserLot(L); return; }
  if (d.masalle !== undefined) { st.cfg.maSalle = { ...maSalle(), [d.masalle]: t.value.trim() }; saveCfg(); render(); return; }
  if (d.orgah !== undefined) { const c = st.cal.find(x => x.id === d.orgah); if (c) { c.heure = t.value; ecrire('calendrier/' + c.id, c); render(); } return; }
  if (d.orgas !== undefined) { const c = st.cal.find(x => x.id === d.orgas); if (c) { c.salle = t.value.trim(); ecrire('calendrier/' + c.id, c); render(); } return; }
  if (d.orgaa !== undefined) { const k = d.orgaa; if (!k) { toast('Écrivez d’abord le nom de la salle'); return; } st.cfg.sallesInfo = { ...(st.cfg.sallesInfo || {}), [k]: { ...((st.cfg.sallesInfo || {})[k] || {}), adresse: t.value.trim() } }; saveCfg(); render(); return; }
  if (d.orgav !== undefined || d.orgam !== undefined || d.orgat !== undefined) {
    const k = d.orgav ?? d.orgam ?? d.orgat, I = { ...((st.cfg.sallesInfo || {})[k] || {}) };
    if (d.orgav !== undefined) I.ville = t.value.trim(); if (d.orgat !== undefined) I.peage = t.value.trim(); if (d.orgam !== undefined) { const v = dureeMin(t.value); if (t.value.trim() && v == null) { toast('Durée non comprise : écrivez par exemple 0h45 ou 1h10'); return; } I.min = v; I.auto = false; }
    st.cfg.sallesInfo = { ...(st.cfg.sallesInfo || {}), [k]: I }; saveCfg(); render(); return;
  }
  if (d.callieu !== undefined) {
    const c = st.cal.find(x => x.id === d.callieu); if (!c) return; const v = t.value.trim();
    c.lieu = v; ecrire('calendrier/' + c.id, c);
    // retenu pour les autres matchs : votre salle (domicile) ou celle de l'adversaire (extérieur)
    if (v) { if (c.domicile) st.cfg.salleDom = v; else st.cfg.salles = { ...(st.cfg.salles || {}), [advNorm(c.adversaire || '')]: v }; saveCfg(); }
    toast('Adresse enregistrée'); render(); return;
  }
  if (d.calin !== undefined && t.files.length) { lireCalendrier(t.files[0]); return; }
  if (d.calok !== undefined) { const x = st.calImp?.matchs[+d.calok]; if (x) x.ok = t.checked; render(); return; }
  if (d.calnom !== undefined) { if (st.calImp) st.calImp.noms[d.calnom] = t.value; render(); return; }
  if (d.calphase !== undefined) { if (st.calImp) st.calImp.phase = t.value; render(); return; }
  if (d.calcomp !== undefined) { if (st.calImp) st.calImp.comp = t.value; render(); return; }
  if (d.lot !== undefined) { const it = st.lot?.items[+d.lot]; if (it) it.ok = t.checked; render(); return; }
  if (d.in === 'csv' || d.in === 'pdfs') {
    st.files = { ...(st.files || {}), [d.in]: d.in === 'csv' ? t.files[0] : [...t.files], comp: $('#i-comp').value, phase: $('#i-phase').value, code: $('#i-code').value }; st.draft = null; render();
  } else if (d.role !== undefined) {
    const m = st.draft, col = d.role, v = t.value; if (!v) return;
    if (v === 'new') { const j = joueurDuTag(col); m.roles[col] = 'j:' + j.id; }
    else if (v.startsWith('j:')) { const j = { ...jById(v.slice(2)) }; j.alias = [...(j.alias || []), col]; saveJoueur(j); m.roles[col] = v; }
    else { st.cfg.roles = { ...(st.cfg.roles || {}), [col]: v }; saveCfg(); m.roles[col] = v; }
    render();
  } else if (d.map !== undefined) {
    const m = st.draft; const p = m.officiel.joueurs.find(x => String(x.num) === d.map); p.id = t.value || null;
    m.presents = m.officiel.joueurs.filter(x => x.id).map(x => x.id); m.minutes = {}; m.officiel.joueurs.forEach(x => { if (x.id) m.minutes[x.id] = x.sec; });
    m.absences = {}; for (const j of st.joueurs) if (j.actif !== false && !m.presents.includes(j.id)) m.absences[j.id] = { raison: '' }; render();
  } else if (d.tojoueur !== undefined) { const m = curMatch(); if (!t.value) return; const ev = m.events[+d.tojoueur]; let tag = t.value;
    if (tag.startsWith('+')) { // nouvelle colonne joueur
      const id = tag.slice(1), j = jById(id); let nom = (j?.prenom || id).split(' ')[0]; while ((m.cols || []).includes(nom) || m.roles?.[nom]) nom += ' ';
      m.cols = [...(m.cols || []), nom]; m.roles = { ...(m.roles || {}), [nom]: 'j:' + id }; tag = nom;
    }
    ev.t.push(tag);
    // joueur dont les tirs ont été corrigés d'après l'Excel : le tir tagué prend la place d'une partie de la correction (le total reste celui de l'Excel)
    const pid = (m.roles || {})[tag]?.slice(2), c = pid && m.corrTirs?.[pid];
    if (c && ev.c === 'Attaque') {
      const r = ev.t.map(x => m.roles[x]), d_ = { m2: 0, a2: 0, m3: 0, a3: 0, lfm: 0, lfa: 0 };
      for (const x of r) { if (x === 'r2m') { d_.m2++; d_.a2++; } if (x === 'r2r') d_.a2++; if (x === 'r3m') { d_.m3++; d_.a3++; } if (x === 'r3r') d_.a3++; if (/^lf\dm$/.test(x || '')) { d_.lfm++; d_.lfa++; } if (/^lf\dr$/.test(x || '')) d_.lfa++; }
      const n = { ...c }; for (const k in d_) { n[k] = (n[k] || 0) - d_[k]; if (!n[k]) delete n[k]; }
      m.corrTirs = { ...m.corrTirs, [pid]: n }; if (!Object.keys(n).length) delete m.corrTirs[pid]; if (!Object.keys(m.corrTirs).length) delete m.corrTirs;
    }
    afterEdit(m);
  } else if (d.totype !== undefined) { const m = curMatch(); if (!t.value) return; ajouteCol(m, t.value); m.events[+d.totype].t.push(t.value); afterEdit(m); }
  else if (d.bless !== undefined) {
    const [mid, id] = d.bless.split('|'); const m = st.matchs.find(x => x.id === mid); if (!m) return;
    let v = t.value;
    if (v === '__new') { v = (prompt('Quelle blessure ?') || '').trim(); if (!v) { t.blur(); st.pending = false; render(); return; } if (!blessures().includes(v)) { st.cfg.blessures = [...blessures(), v]; saveCfg(); } }
    m.absences = m.absences || {}; m.absences[id] = { ...m.absences[id], blessure: v }; saveMatch(m); t.blur(); st.pending = false; render(); toast('Blessure enregistrée');
  }
  else if (d.abs !== undefined || d.absnote !== undefined) {
    const [mid, id] = (d.abs ?? d.absnote).split('|'); const m = st.matchs.find(x => x.id === mid); if (!m) return;
    let v = t.value;
    if (d.abs !== undefined && v === '__new') {
      v = (prompt('Nouveau motif d’absence :') || '').trim(); if (!v) { t.blur(); st.pending = false; render(); return; }
      if (!raisons().includes(v)) { st.cfg.raisons = [...raisons(), v]; saveCfg(); }
    }
    m.absences = m.absences || {}; m.absences[id] = { ...m.absences[id], [d.abs !== undefined ? 'raison' : 'note']: v }; saveMatch(m); t.blur(); st.pending = false; render(); toast('Absence mise à jour');
  } else if (d.jf) {
    const [id, k] = d.jf.split('|'); const j = { ...jById(id) };
    j[k] = k === 'num' ? (t.value === '' ? null : +t.value) : k === 'alias' ? t.value.split(',').map(s => s.trim()).filter(Boolean) : k === 'actif' ? t.checked : t.value;
    saveJoueur(j);
  } else if (d.pman) {
    const [mid, id, k] = d.pman.split('|'), m = st.matchs.find(x => x.id === mid); if (!m) return;
    const v = Math.max(0, Math.round(+t.value || 0)); m.pertesMan = m.pertesMan || {};
    if (!m.pertesMan[id] && v) m.pertesMan[id] = {};
    if (m.pertesMan[id]) { if (v) m.pertesMan[id][k] = v; else delete m.pertesMan[id][k]; if (!Object.keys(m.pertesMan[id]).length) delete m.pertesMan[id]; }
    if (!Object.keys(m.pertesMan).length) delete m.pertesMan;
    saveMatch(m); st.pending = true;
    const P = m.pertesMan || {}, q = sel => app.querySelector(sel);
    app.querySelectorAll('[data-pmt]').forEach(b => { b.textContent = Object.keys(P).length ? Object.values(P[b.dataset.pmt] || {}).reduce((a, x) => a + x, 0) : '–'; });
    app.querySelectorAll('[data-pmc]').forEach(b => { b.textContent = Object.values(P).reduce((a, T) => a + (T[b.dataset.pmc] || 0), 0); });
    const T = q('[data-pmT]'); if (T) T.textContent = Object.values(P).reduce((a, T_) => a + Object.values(T_).reduce((x, y) => x + y, 0), 0);
  } else if (d.photo && t.files[0]) { const f = t.files[0]; t.value = ''; t.blur(); recadrer(f, d.photo); }
  else if (d.logo && t.files[0]) {
    try {
      // WebP garde la transparence et pèse bien moins lourd que le PNG ; à défaut, PNG plus petit
      let u = await compresse(t.files[0], 520, 'image/webp', .9); if (!u.startsWith('data:image/webp')) u = await compresse(t.files[0], 420, 'image/png');
      if (u.length > 350000) u = await compresse(t.files[0], 320, u.startsWith('data:image/webp') ? 'image/webp' : 'image/png', .8);
      st.cfg.logos = { ...(st.cfg.logos || {}), [d.logo]: u };
      if (JSON.stringify(st.cfg).length > 950000) { toast('Réglages trop lourds : retirez un logo ou choisissez une image plus légère'); return; }
      saveCfg(); t.value = ''; t.blur(); st.pending = false; render(); toast('Logo enregistré');
    } catch (e) { console.error(e); toast('Image illisible'); }
  }
  else if (d.ph) { const P = { ...(cfgS(true).phases || {}) }; P[d.ph] = { ...(P[d.ph] || {}), [d.f]: t.value.trim() }; cfgS(true).phases = P; saveCfg(); if (!t.value.trim()) t.value = d.f === 'nom' ? phN(d.ph) : phA(d.ph); }
  else if (d.numj) { const i = d.numj.lastIndexOf('|'), m = st.matchs.find(x => x.id === d.numj.slice(0, i)), v = t.value; t.blur(); st.pending = false; if (m && v) { m.nums = { ...(m.nums || {}), [d.numj.slice(i + 1)]: v }; m.stats = S.statsMatch(m); saveMatch(m); render(); toast(`N° ${d.numj.slice(i + 1)} = ${nomJ(jById(v))} sur ce match`); } }
  else if (d.statpm !== undefined) { st.tab.statPM = t.value; t.blur(); st.pending = false; render(); }
  else if (d.raison !== undefined) {
    const L = [...raisons()], i = +d.raison, ancien = L[i], v = t.value.trim();
    if (!v) { t.value = ancien; toast('Un motif ne peut pas être vide : utilisez ✕ pour le supprimer'); return; }
    if (v === ancien) return;
    if (L.includes(v)) { t.value = ancien; toast(`« ${v} » existe déjà`); return; }
    L[i] = v; st.cfg.raisons = L; saveCfg();
    let n = 0; for (const m of st.matchs) { let ch = false; for (const a of Object.values(m.absences || {})) if (a.raison === ancien) { a.raison = v; ch = true; n++; } if (ch) saveMatch(m); }
    toast(`Motif renommé${n ? ` · ${n} absence(s) mise(s) à jour` : ''}`);
  }
  else if (d.cfg) { st.cfg[d.cfg] = d.cfg === 'tolMin' ? +t.value : t.value; saveCfg(); }
  else if (d.obj) { st.cfg.objectifs = { ...(st.cfg.objectifs || {}), [d.obj]: t.value === '' ? null : +t.value }; saveCfg(); }
  else if (d.ecm) { st.cfg.ecartMoy = { ...(st.cfg.ecartMoy || {}), [d.ecm]: t.value === '' ? null : +t.value }; saveCfg(); }
  else if (d.rolecfg) { const c = d.rolecfg, v = t.value, ms = st.all.m.filter(m => m.cols?.includes(c) && m.roles?.[c] !== v);
    if (ms.length && confirm(`« ${c} » = ${S.ROLES[v] || v}. Appliquer aussi aux ${ms.length} match(s) déjà enregistré(s) qui ont ce tag ?`)) { t.blur(); st.pending = false; attribuerTag(c, v); }
    else { st.cfg.roles = { ...(st.cfg.roles || {}), [c]: v }; saveCfg(); } }
  else if (d.tagfix !== undefined) { if (t.value) { t.blur(); st.pending = false; attribuerTag(d.tagfix, t.value); } }
  else if (d.restore !== undefined && t.files[0]) restaurer(t.files[0]);
  else if (d.cm) { const [s, id] = d.cm.split('|'); const L = st.cmp[s]; st.cmp[s] = t.checked ? [...new Set([...L, id])] : L.filter(x => x !== id); render(); }
  else if (d.cset) { st.cmp[d.cset] = t.value; render(); }
  else if (d.cduel) { st.cmp['d' + d.cduel] = t.value; t.blur(); st.pending = false; render(); }
  else if (d.cadvsel) { const sa = saisonsConnues().includes(st.cmp['s' + d.cadvsel]) ? st.cmp['s' + d.cadvsel] : saisonActive(); if (t.value) st.cmp[d.cadvsel] = msSaison(sa).filter(m => m.adversaire && advNorm(m.adversaire) === t.value).map(m => m.id); render(); }
  else if (t.id === 'd-adv') st.draft.adversaire = t.value;
  else if (t.id === 'd-date') st.draft.date = t.value;
});
app.addEventListener('input', ev => { if (ev.target.dataset.min !== undefined) { let s = 0; app.querySelectorAll('[data-min]').forEach(i => s += parseMin(i.value) || 0); const o = $('#mintot'); if (o) o.textContent = mmss(s); } });
const parseMin = v => { const m = /^\s*(\d{1,3})(?::(\d{1,2}))?\s*$/.exec(v); return m ? (+m[1]) * 60 + (+(m[2] || 0)) : null; };
function curMatch() { const [v, id] = route(); return v === 'm' ? st.matchs.find(x => x.id === id) : st.draft; }
function afterEdit(m) { if (m !== st.draft) saveMatch(m); render(); }
function restaurer(file) {
  file.text().then(txt => {
    const d = JSON.parse(txt); let n = 0;
    if (d.type === 'vfc') { toast('Sauvegarde de la VFC : à restaurer dans NM3 › VFC › Réglages'); return; }
    if (d.type === 'nm3-joueurs') { chargerN3().then(m => m.completerJoueurs(d)); return; } // complète les stats des joueurs NM3, sans remplacer les matchs
    if (d.nm3) { // données NM3 : collections à part, rien n'est effacé côté U18 ; joueurs fusionnés (abréviations ajoutées)
      const x = d.nm3; if (x.config) { st.n3.cfg = { ...st.n3.cfg, ...x.config, logos: { ...(st.n3.cfg.logos || {}), ...(x.config.logos || {}) } }; ecrire('config/nm3', st.n3.cfg); n++; }
      for (const j of x.joueurs || []) { const ex = st.n3.joueurs.find(y => y.id === j.id); ecrire('nm3_joueurs/' + j.id, ex ? { ...ex, ...j, alias: [...new Set([...(ex.alias || []), ...(j.alias || [])])] } : j); n++; }
      for (const c of x.calendrier || []) { ecrire('nm3_cal/' + c.id, c); n++; }
      for (const m of x.matchs || []) { const { stats, ...sauve } = m; ecrire('nm3_matchs/' + m.id, sauve); n++; } }
    if (d.u13) for (const c of ['joueurs', 'matchs']) for (const x of d.u13[c] || []) if (x.id) { ecrire(`o13_${c}/${x.id}`, x); n++; } // U13M Espoir
    if (d.acces) { // fiches d'accès et profils
      for (const p of d.acces.profils || []) { ecrire('profils/' + p.id, p); n++; }
      for (const p of d.acces.personnes || []) { if (p.email) { ecrire('acces/' + p.email, p); n++; } }
      for (const i of d.acces.invitations || []) { if (i.id) { ecrire('invitations/' + i.id, i); n++; } } }
    if (d.entrainement) { // séances et thématiques d'entraînement (U18)
      const x = d.entrainement; if (x.config && Object.keys(x.config).length) { st.ent.cfg = { ...st.ent.cfg, ...x.config, connus: { ...(st.ent.cfg.connus || {}), ...(x.config.connus || {}) } }; ecrire('config/entrainement', st.ent.cfg); n++; }
      for (const se of x.seances || []) { ecrire('seances/' + se.id, se); n++; } }
    if (d.config) { st.cfg = { ...DEF_CFG, ...d.config }; saveCfg(); n++; }
    if (d.configSaison) { // ajout d'une saison : réglages de cette saison seulement
      st.cfg.parSaison = { ...(st.cfg.parSaison || {}), ...d.configSaison }; st.cfg.saisons = [...new Set([...(st.cfg.saisons || []), ...Object.keys(d.configSaison)])]; saveCfg(); }
    for (const j of d.joueurs || []) {
      const ex = d.fusion && st.all.j.find(x => x.id === j.id);
      const out = ex ? { ...ex, saisons: [...new Set([...(ex.saisons?.length ? ex.saisons : [SAISON_1]), ...(j.saisons || [])])], nums: { ...(ex.nums || {}), ...(j.nums || {}) }, actifs: { ...(ex.actifs || {}), ...(j.actifs || {}) }, alias: [...new Set([...(ex.alias || []), ...(j.alias || [])])] } : j;
      ecrire('joueurs/' + j.id, out); n++; }
    for (const m of d.matchs || []) { if (m.officiel?.qt) m.officiel.qt = m.officiel.qt.map(q => Array.isArray(q) ? { n: q[0], e: q[1] } : q); m.saison = m.saison || SAISON_1; ecrire('matchs/' + m.id, m); n++; }
    for (const c of d.calendrier || []) { c.saison = c.saison || SAISON_1; ecrire('calendrier/' + c.id, c); n++; }
    // fichier de corrections : n'ajoute que les écarts de points et de tirs aux matchs existants, le reste du match est gardé
    for (const [id, js] of Object.entries(d.retirer || {})) {
      const m = st.all.m.find(x => x.id === id); if (!m) continue; const out = clone(m);
      for (const j of js) if (out.presents?.includes(j)) retirerJoueur(out, j);
      if (out.source === 'feuille') { out.minutesOK = minutesOK(out); out.stats = statsFeuille(out); } else if (out.source !== 'excel') { out.minutesOK = minutesOK(out); out.stats = S.statsMatch(out); }
      ecrire('matchs/' + id, out); n++; }
    for (const [id, pm] of Object.entries(d.pertesMan || {})) {
      const m = st.all.m.find(x => x.id === id); if (!m || m.source !== 'feuille') continue;
      const out = { ...m, pertesMan: pm }; out.stats = statsFeuille(out); ecrire('matchs/' + id, out); n++; }
    for (const [id, corr] of Object.entries(d.corrTirs || {})) {
      const m = st.all.m.find(x => x.id === id); if (!m || m.source === 'excel' || m.source === 'feuille') continue;
      const out = { ...m, corrTirs: corr }; delete out.stats; out.stats = S.statsMatch(out); ecrire('matchs/' + id, out); n++; }
    toast(`${n} élément(s) restauré(s)`);
  }).catch(() => toast('Fichier de sauvegarde illisible'));
}
matchMedia('(max-width: 700px)').addEventListener('change', () => render());
document.addEventListener('click', async ev => {
  if (st.menuS && !ev.target.closest('.sais-w')) { st.menuS = false; render(); }
  if (st.menuE && !ev.target.closest('.eq-w')) { st.menuE = false; render(); }
  const cvz = ev.target.closest('#cards canvas, #vis canvas'); if (cvz) { ouvrirVue(cvz); return; }
  const r3 = ev.target.closest('#app tr[data-n3ev]'); if (r3) { N3.ouvrirLigne(r3.dataset.id, r3.dataset.n3ev); return; }
  const row = ev.target.closest('#app tr[data-ev], #app .issue[data-ev]');
  if (row && peutEv() && !(row.matches('.issue') && ev.target.closest('select, option, button, input, label'))) { openEvent(row.dataset.draft ? st.draft : curMatch(), +row.dataset.ev, !!row.dataset.draft); return; }
  // lignes et boutons qui ouvrent un match : data-go="m-<id>" plutôt qu'un onclick écrit dans la page (un identifiant ne peut pas devenir du code)
  const go = ev.target.closest('[data-act], [data-go]'); if (go && go.dataset.go != null && go.dataset.act == null) { location.hash = go.dataset.go; return; }
  const b = ev.target.closest('[data-act]'); if (!b) return; const d = b.dataset;
  if (d.act.startsWith('n3') && N3.clic(d)) return;
  if (VFC && d.act.startsWith('vfc') && VFC.clic(d)) return;
  if (d.act.startsWith('o13') && O13.clic(d, b, ev)) return;
  if (ENT && d.act.startsWith('ent') && ENT.clic(d)) return;
  if (d.act.startsWith('acc') && ACC.clic(d)) return;
  switch (d.act) {
    case 'login': connexion(); break;
    case 'logout': deconnecter(); break;
    case 'oubli': oubli(); break;
    case 'oublierMail': { try { localStorage.removeItem('bbco-mail'); } catch (e) { } const i = $('#lg-mail'); if (i) i.value = ''; b.remove(); toast('Adresse oubliée sur cet appareil'); break; }
    case 'creer': st.creer = true; render(); break;
    case 'allerTags': st.tab.rgV = 'tags'; location.hash = 'reglages'; break;
    case 'tagOk': attribuerTag(d.k, d.r); break;
    case 'aliasDel': { const j = { ...jById(d.j) }; if (!confirm(`Retirer « ${d.k} » des noms de ${nomJ(j)} ? Les matchs déjà enregistrés gardent ce joueur.`)) break; j.alias = (j.alias || []).filter(a => a !== d.k); saveJoueur(j); render(); break; }
    case 'aliasAdd': { const v = ($('#al-' + d.j)?.value || '').trim(); if (!v) { toast('Écrivez le nom tel qu’il est dans Donkidunk'); break; } const r = S.roleOf(v, st.cfg, st.joueurs); if (r && r !== 'j:' + d.j) { toast(`« ${v} » est déjà utilisé (${r.startsWith('j:') ? nomJ(jById(r.slice(2))) : S.ROLES[r] || r})`); break; } attribuerTag(v, 'j:' + d.j); break; }
    case 'tagAdd': { const v = ($('#tg-new')?.value || '').trim(), r = $('#tg-role')?.value; if (!v || !r) { toast('Écrivez le tag et choisissez ce qu’il représente'); break; } const ex = S.roleOf(v, st.cfg, st.joueurs); if (ex) { toast(`« ${v} » existe déjà (${ex.startsWith('j:') ? nomJ(jById(ex.slice(2))) : S.ROLES[ex] || ex})`); break; } attribuerTag(v, r); break; }
    case 'creerX': st.creer = false; render(); break;
    case 'accVerifie': verifie(); break;
    case 'accRenvoi': envoyerConfirmation(auth.currentUser).then(() => { st.envoiKo = ''; render(); toast('E-mail de confirmation renvoyé : utilisez seulement le dernier reçu'); }, e => toast('Envoi impossible : ' + msgAuth(e))); break;
    case 'mdp': definirMdp(); break;
    case 'evDraft': evEditor(st.draft, true); $('#evzone').scrollIntoView({ behavior: 'smooth' }); break;
    case 'evAdd': openEvent(d.draft ? st.draft : curMatch(), -1, !!d.draft); break;
    case 'minChoix': st.draft.minutesChoix = st.draft.minutesChoix === d.k ? null : d.k; render(); break;
    case 'minChoixM': { const m = curMatch(); m.minutesChoix = d.k; saveMatch(m); render(); break; }
    case 'saveDraft': {
      const m = st.draft; delete m.autoFix; delete m.fusion;
      if (m.calId && !st.cal.some(c => c.id === m.calId)) delete m.calId;
      saveMatch(m); st.draft = null; st.files = null; toast('Match enregistré');
      const it = st.lot?.items.find(x => x.m === m); if (it) { it.saved = true; render(); break; }
      location.hash = 'm-' + m.id; break;
    }
    case 'lotVoir': { const it = st.lot.items[+d.i]; st.draft = it.m; st.files = { csv: it.csv, pdfs: it.pdfs }; render(); scrollTo(0, 0); break; }
    case 'impCal': {
      const c = st.cal.find(x => x.id === d.id); if (!c) break;
      const comp = c.competition || 'REG';
      st.files = { comp, phase: comp === 'COUPE' ? (st.files?.phase || 'P2') : c.phase, code: c.code, cible: c.id }; st.draft = null;
      location.hash = 'import'; render(); scrollTo(0, 0); break;
    }
    case 'calImpSave': enregistrerCalendrier(); break;
    case 'calImpX': st.calImp = null; render(); break;
    case 'cibleX': if (st.files) { delete st.files.cible; } render(); break;
    case 'lotRetour': st.draft = null; render(); break;
    case 'lotVider': if (confirm('Vider la liste des fichiers ? (les matchs déjà enregistrés restent enregistrés)')) { st.lot = null; st.draft = null; render(); } break;
    case 'lotSave': {
      let n = 0;
      for (const it of st.lot.items) if (it.ok && !it.saved) { const m = it.m; delete m.autoFix; delete m.fusion; if (m.calId && !st.cal.some(c => c.id === m.calId)) delete m.calId; saveMatch(m); it.saved = true; n++; }
      toast(`${n} match(s) enregistré(s)`); render(); break;
    }
    case 'tab': st.tab[d.id] = d.k; render(); break;
    case 'annuler': annuler(); break;
    case 'retablir': retablir(); break;
    case 'tacheEv': evF = { c: '', b: '', j: '', t: '', g: '', k: d.k, km: d.id }; st.tab[d.id] = 'events'; render(); setTimeout(() => $('#evzone')?.scrollIntoView({ behavior: 'smooth' }), 100); break;
    case 'saisonMenu': st.menuS = !st.menuS; render(); break;
    case 'partielOn': { const m = matchPartiel(d); if (!m) break; if (d.k === '1') m.partiel = m.partiel || { qt: [], note: '' }; else delete m.partiel; savePartiel(m, d.eq); render(); break; }
    case 'partielQt': { const m = matchPartiel(d); if (!m?.partiel) break; const q = +d.q, L = m.partiel.qt || []; m.partiel = { ...m.partiel, qt: (L.includes(q) ? L.filter(x => x !== q) : [...L, q]).sort() }; savePartiel(m, d.eq); render(); break; }
    case 'equipeMenu': st.menuE = !st.menuE; st.menuS = false; render(); break;
    case 'equipeGo': st.menuE = false; if (st.eq !== d.k) { st.eq = d.k; LS.set('equipe', d.k); location.hash = 'matchs'; toast(d.k === 'U13' ? 'Équipe U13M Espoir' : d.k === 'NM3' ? 'Équipe NM3 BBCO' : 'Équipe ' + (st.cfg.equipe || 'U18')); } render(); break;
    case 'saisonGo': changerSaison(d.k); break;
    case 'saisonNew': { const L = saisonsConnues(), der = L[0], a0 = +(der || SAISON_1).slice(0, 4) + 1, n = `${a0}-${a0 + 1}`;
      if (!confirm(`Créer la saison ${n} ? Elle commencera vide (calendrier, matchs) ; les joueurs se rajoutent depuis l’onglet Joueurs.`)) break;
      st.cfg.saisons = [...new Set([...(st.cfg.saisons || []), ...L, n])]; saveCfg(); changerSaison(n); break; }
    case 'ptab': st.tab[d.v] = d.k; render(); break;
    case 'telFo': st.tfo = d.c; render(); break;
    case 'telFf': if (b.classList.contains('t-voile') && ev.target.closest('.t-volet')) break; st.tfo = null; render(); break;
    case 'telFt': { st.tf = st.tf || {}; const F = st.tf[d.c] || (st.tf[d.c] = {}), L = F[d.f] || (F[d.f] = []), i = L.indexOf(d.v); if (i < 0) { if (d.un) L.length = 0; L.push(d.v); } else L.splice(i, 1); render(); break; }
    case 'telFx': { const L = st.tf?.[d.c]?.[d.f]; if (L) { const i = L.indexOf(d.v); if (i >= 0) L.splice(i, 1); } render(); break; }
    case 'telFr': if (st.tf) st.tf[d.c] = {}; render(); break;
    case 'telRecap': st.telRecap = d.id; render(); break;
    case 'telClic': document.getElementById(d.id)?.click(); setTimeout(render, 50); break;
    case 'telCmpX': if (b.classList.contains('t-voile') && ev.target.closest('.t-volet')) break; st.tab.cmpVol = ''; render(); break;
    case 'telCmpJ': if (b.classList.contains('t-voile') && ev.target.closest('.t-volet')) break; st.tab.cmpJsO = ''; render(); break;
    case 'telCmpJs': st.cmp.telJs = d.k; st.tab.cmpJsO = ''; render(); break;
    case 'telEntS': st.ent.tab = 'seances'; location.hash = 'entrainement'; break;
    case 'telRg': st.tab.rgV = d.k; st.tab.rgTel = 1; render(); scrollTo(0, 0); break;
    case 'telStO': st.tab.telStO = 1; render(); break;
    case 'telStF': if (b.classList.contains('t-voile') && ev.target.closest('.t-volet')) break; st.tab.telStO = 0; render(); break;
    case 'telStR': st.tab.telSt = []; render(); break;
    case 'telStT': case 'telStX': { const L = (st.tab.telSt || ['pts', 'ev']).slice(), i = L.indexOf(d.k); if (i < 0) L.push(d.k); else L.splice(i, 1); st.tab.telSt = L; render(); break; }
    case 'telRecapX': if (b.classList.contains('t-voile') && ev.target.closest('.t-volet')) break; st.telRecap = null; render(); break;
    case 'phAdd': { const L = [...S.PHASES]; let n = 1; while (L.includes('P' + n) || st.matchs.some(m => m.phase === 'P' + n) || st.cal.some(c => c.phase === 'P' + n)) n++;
      const k = 'P' + n, iF = L.indexOf('PF'); if (iF >= 0) L.splice(iF, 0, k); else L.push(k);
      cfgS(true).phasesListe = L; cfgS(true).phases = { ...(cfgS(true).phases || {}), [k]: { nom: 'Phase ' + n, acr: 'P' + n } }; saveCfg(); render(); toast(`« Phase ${n} » ajoutée : renommez-la si besoin`); break; }
    case 'phDel': { const u = usagePh(d.k); if (u.m || u.c) { toast(`Impossible : ${u.m} match(s) et ${u.c} date(s) du calendrier sont dans « ${phN(d.k)} »`); break; }
      if (S.PHASES.length <= 1) { toast('Il faut garder au moins une phase'); break; }
      const nom = phN(d.k); cfgS(true).phasesListe = S.PHASES.filter(x => x !== d.k); const P = { ...(cfgS(true).phases || {}) }; delete P[d.k]; cfgS(true).phases = P; saveCfg(); render(); toast(`« ${nom} » supprimée`); break; }
    case 'raiAdd': { const v = ($('#rai-new')?.value || '').trim(); if (!v) { toast('Écrivez le motif à ajouter'); break; } if (raisons().includes(v)) { toast(`« ${v} » existe déjà`); break; } st.cfg.raisons = [...raisons(), v]; saveCfg(); render(); toast(`« ${v} » ajouté`); break; }
    case 'raiDel': { const L = [...raisons()], r = L[+d.i]; if (L.length <= 1) { toast('Il faut garder au moins un motif'); break; } L.splice(+d.i, 1); st.cfg.raisons = L; saveCfg(); render(); toast(`« ${r} » retiré du menu`); break; }
    case 'raiMv': { const L = [...raisons()], i = +d.i, j2 = i + +d.d; if (j2 < 0 || j2 >= L.length) break; [L[i], L[j2]] = [L[j2], L[i]]; st.cfg.raisons = L; saveCfg(); render(); break; }
    case 'phMv': { const L = [...S.PHASES], i = L.indexOf(d.k), j = i + +d.d; if (i < 0 || j < 0 || j >= L.length) break; [L[i], L[j]] = [L[j], L[i]]; cfgS(true).phasesListe = L; saveCfg(); render(); break; }
    case 'selJ': if (!d.id) selJ.clear(); else if (selJ.has(d.id)) selJ.delete(d.id); else selJ.add(d.id); garderSelJ(); render(); break;
    case 'cmode': { const C = st.cmp;
      // le mode Victoires / Défaites remplit A et B lui-même : on garde de côté les sélections faites à la main
      if (C.mode !== 'vd' && d.k === 'vd') { C.selA = C.A; C.selB = C.B; }
      if (C.mode === 'vd' && d.k !== 'vd') { C.A = C.selA || []; C.B = C.selB || []; }
      C.mode = d.k; render(); break; }
    case 'csais': st.cmp['s' + d.s] = d.k; st.cmp[d.s] = []; st.cmp.ouvert = ''; render(); break;
    case 'cracc': { const pa = periodesS(d.a).find(x => x.k === 'SAISON'), pb = periodesS(d.b).find(x => x.k === 'SAISON'); st.cmp.sA = d.a; st.cmp.sB = d.b; st.cmp.A = pa ? pa.ms.map(m => m.id) : []; st.cmp.B = pb ? pb.ms.map(m => m.id) : []; st.cmp.ouvert = ''; render(); break; }
    case 'cduel': st.cmp.duel = +d.k; render(); break;
    case 'cadvT': st.cmp.advTout = +d.k === 1; render(); break;
    case 'cpre': { const sa = saisonsConnues().includes(st.cmp['s' + d.s]) ? st.cmp['s' + d.s] : saisonActive(); const ps = periodesS(sa), p = ps.find(x => x.k === d.k); if (!p) break;
      // phases : un clic ajoute ou retire la phase (pour combiner, ex. P1 + P2) ; Toute la saison / Championnat remplacent la sélection
      const cur = st.cmp[d.s] || [], ids = p.ms.map(m => m.id);
      const agg = ps.some(x => ['SAISON', 'CHAMP'].includes(x.k) && x.ms.length === cur.length && x.ms.every(m => cur.includes(m.id))), cb = agg ? null : comboPhases(ps, cur);
      if (['SAISON', 'CHAMP'].includes(p.k) || !cb) st.cmp[d.s] = ids;
      else if (cb.some(x => x.k === p.k)) st.cmp[d.s] = cur.filter(id => !ids.includes(id));
      else st.cmp[d.s] = [...cur, ...ids];
      st.cmp.ouvert = ''; render(); break; }
    case 'cclr': st.cmp[d.s] = []; render(); break;
    case 'csvPour': { const m = st.matchs.find(x => x.id === d.id); if (!m) break;
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.xlsx,.xlsm';
      inp.onchange = () => { if (inp.files[0]) importerCsvPour(m, inp.files[0]); }; inp.click(); break; }
    case 'retirerJ': { const m = st.matchs.find(x => x.id === d.id), j = jById(d.j); if (!m || !confirm(`Retirer ${j ? j.prenom : d.j} de ce match et le mettre dans les absences ?`)) break;
      const err = retirerJoueur(m, d.j); if (err) { toast(err); break; } saveMatch(m); render(); toast('Joueur retiré du match, ajouté aux absences'); break; }
    case 'pmanClr': { const m = st.matchs.find(x => x.id === d.id); if (m && confirm('Effacer les balles perdues saisies pour ce match ?')) { delete m.pertesMan; saveMatch(m); render(); toast('Saisie effacée'); } break; }
    case 'cdd': ev.preventDefault(); st.cmp.ouvert = st.cmp.ouvert === d.s ? '' : d.s; render(); break;
    case 'cvue': st.cmp.vue = d.k; render(); break;
    case 'cadvs': { const all = adversaires(filtre(st.matchs)).map(([k]) => k), L = st.cmp.advs || []; st.cmp.advs = d.k === '*' ? (L.length === all.length ? all.slice(0, 1) : all) : L.includes(d.k) ? L.filter(x => x !== d.k) : [...L, d.k]; render(); break; }
    case 'csub': st.cmp[d.s] = d.k; render(); break;
    case 'cgm': st.cmp.gm = d.k; render(); break;
    case 'cpko': st.cmp.pkO = { ...(st.cmp.pkO || {}), [d.c]: d.k }; render(); break;
    case 'cpkx': st.cmp[d.c] = []; render(); break;
    case 'cpk': { const ks = d.ks.split(','), L = st.cmp[d.c] || [], tous = ks.every(k => L.includes(k)); st.cmp[d.c] = tous ? L.filter(k => !ks.includes(k)) : [...new Set([...L, ...ks])]; render(); break; }
    case 'cm': st.cmp.m = d.k; render(); break;
    case 'ceffb': st.cmp.effBase = +d.k; render(); break;
    case 'cevo': st.cmp.evo = !st.cmp.evo; render(); break;
    case 'cdepl': { const ks = d.ids.split(',').filter(Boolean).map(id => d.cle + '|' + id), tous = ks.every(k => ouvert.has(k)); ks.forEach(k => tous ? ouvert.delete(k) : ouvert.add(k)); render(); break; }
    case 'cmet': st.cmp.met = d.k; render(); break;
    case 'cjs': { const L = st.cmp.js || []; st.cmp.js = !d.id ? [] : L.includes(d.id) ? L.filter(x => x !== d.id) : [...L, d.id]; render(); break; }
    case 'keepT': { const m = curMatch(); const e = m.events[+d.i]; const r = m.roles; e.t = e.t.filter(x => r[x] !== 'to' || x === d.t); afterEdit(m); break; }
    case 'keepJ': { const m = curMatch(); const e = m.events[+d.i]; const r = m.roles; e.t = e.t.filter(x => !r[x]?.startsWith('j:') || x === d.t); afterEdit(m); break; }
    case 'keepShot': { const m = curMatch(); const e = m.events[+d.i]; const r = m.roles; e.t = e.t.filter(x => !['r2m', 'r2r', 'r3m', 'r3r'].includes(r[x]) || x === d.t); afterEdit(m); break; }
    case 'ignX': { const m = st.matchs.find(x => x.id === d.id); if (!m) break; m.ignores = { ...(m.ignores || {}) }; if (d.on === '1') m.ignores[d.key] = 1; else delete m.ignores[d.key]; saveMatch(m); render(); break; }
    case 'ignType': { const m = st.matchs.find(x => x.id === d.id); if (!m) break; m.ignTypes = { ...(m.ignTypes || {}) };
      if (d.on === '1') m.ignTypes[d.k] = 1; else { delete m.ignTypes[d.k]; if (m.ignores) for (const key of Object.keys(m.ignores)) if (key === d.k || key.startsWith(d.k + ':')) delete m.ignores[key]; }
      saveMatch(m); render(); toast(d.on === '1' ? `${TYPES_TACHE[d.k]} : ignorées sur ce match` : `${TYPES_TACHE[d.k]} : rétablies sur ce match`); break; }
    case 'ignTypeTous': {
      const lib = TYPES_TACHE[d.k];
      if (d.on === '1' && !confirm(`Ignorer « ${lib} » sur tous les matchs, y compris les prochains ?\nVous pourrez les rétablir ici ou dans Réglages.`)) break;
      st.cfg.ignTypes = { ...(st.cfg.ignTypes || {}) }; if (d.on === '1') st.cfg.ignTypes[d.k] = 1; else delete st.cfg.ignTypes[d.k];
      saveCfg(); render(); toast(d.on === '1' ? `${lib} : ignorées sur tous les matchs` : `${lib} : rétablies sur tous les matchs`); break; }
    case 'ecartOk': { const m = curMatch(); m.ecartOk = true; m.ecartSig = sigEcart(m); saveMatch(m); render(); break; }
    case 'saveMin': {
      const m = curMatch(); const mins = {}; let tot = 0;
      app.querySelectorAll('[data-min]').forEach(i => { const s = parseMin(i.value); if (s != null) { mins[i.dataset.min] = s; tot += s; } });
      m.minutes = mins; m.minutesTotal = tot; m.minutesChoix = 'manuel'; saveMatch(m); render(); toast('Minutes enregistrées'); break;
    }
    case 'saveInfos': {
      const m = curMatch(); const old = m.id;
      m.competition = $('#mi-comp').value; m.phase = m.competition === 'COUPE' ? 'COUPE' : $('#mi-phase').value; m.code = $('#mi-code').value.trim(); m.adversaire = $('#mi-adv').value.trim(); m.date = $('#mi-date').value;
      if (m.source === 'excel') { m.stats.equipe.pts = +$('#mi-pts').value; m.stats.equipe.ptsAdv = +$('#mi-adv-pts').value; }
      m.id = matchId(m.competition, m.phase, m.code);
      if (m.id !== old && st.matchs.some(x => x.id === m.id)) { toast('Un match existe déjà à cette place'); m.id = old; break; }
      saveMatch(m); if (m.id !== old) { effacer('matchs/' + old); st.matchs = st.matchs.filter(x => x.id !== old || x === m); location.hash = 'm-' + m.id; } toast('Enregistré'); render(); break;
    }
    case 'delMatch': {
      const dlg = $('#dlg'); dlg.innerHTML = `<h3>Supprimer ce match ?</h3><p>Toutes ses données seront perdues.</p><div class="row"><button id="dx-ok">Supprimer</button><button class="ghost" id="dx-no">Annuler</button></div>`;
      dlg.querySelector('#dx-no').onclick = () => dlg.close();
      dlg.querySelector('#dx-ok').onclick = () => { dlg.close(); effacer('matchs/' + d.id); st.matchs = st.matchs.filter(x => x.id !== d.id); location.hash = 'matchs'; };
      dlg.showModal(); break;
    }
    case 'addJ': { const j = { id: 'j' + Date.now().toString(36), prenom: 'Nouveau', nom: 'JOUEUR', num: null, alias: [], actif: true }; st.joueurs.push(j); saveJoueur(j); render(); break; }
    case 'dl': { const cv = document.getElementById(d.cv); if (cv) telecharger(cv, d.nom || cv.dataset.nom || 'fiche'); break; }
    case 'share': { const cv = document.getElementById(d.cv); if (cv) partager(cv, d.nom || cv.dataset.nom || 'fiche'); break; }
    case 'pack': toutEnUne(d.k, d.sel, d.nom); break;
    case 'pdfShare': (async () => { const cvs = [...document.querySelectorAll(d.sel)]; if (!cvs.length) return; const f = new File([await pdfDe(cvs)], nomFichier(d.nom).replace(/\.png$/, '') + '.pdf', { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: d.nom }); } catch (e) { } } else { enregistrer(f, f.name); toast('Partage direct indisponible ici : le PDF est téléchargé'); } })(); break;
    case 'deplie': { if (ouvert.has(d.g)) ouvert.delete(d.g); else ouvert.add(d.g); const y = scrollY; render(); scrollTo(0, y); break; }
    case 'orgaP': { const L = st.tab.orgaP || []; st.tab.orgaP = L.includes(d.k) ? (L.length > 1 ? L.filter(x => x !== d.k) : L) : [...L, d.k]; render(); break; }
    case 'orgaImg': st.tab.orgaImg = true; render(); setTimeout(() => $('#cv-orga')?.scrollIntoView({ behavior: 'smooth' }), 300); break;
    case 'orgaCalc': calculerTrajets(); break;
    case 'orgaTxt': messageParents(); break;
    case 'logoX': { const L = { ...(st.cfg.logos || {}) }; delete L[d.k]; st.cfg.logos = L; saveCfg(); render(); break; }
    case 'calForm': st.tab.calForm = !st.tab.calForm; render(); break;
    case 'calAdd': {
      const date = $('#c-date').value, adv = $('#c-adv').value.trim(), code = $('#c-code').value.trim(); if (!date || !adv || !code) { toast('Date, journée et adversaire sont nécessaires'); break; }
      const comp = $('#c-comp').value; const c = { id: date + '-' + S.norm(adv).toLowerCase().slice(0, 20), date, heure: $('#c-heure')?.value || '', competition: comp, phase: comp === 'COUPE' ? 'COUPE' : $('#c-phase').value, code, adversaire: adv, domicile: $('#c-dom').value === '1' };
      ecrire('calendrier/' + c.id, c); st.cal.push(c); lierCalendrier(c); toast('Ajouté au calendrier'); render(); break;
    }
    case 'calDel': effacer('calendrier/' + d.id); break;
    case 'backup': {
      const data = { version: 2, exporte: new Date().toISOString(), u13: { joueurs: st.o13.joueurs, matchs: st.o13.matchs }, config: st.cfg, joueurs: st.all.j, matchs: st.all.m, calendrier: st.all.c, entrainement: { config: st.ent.cfg, seances: st.ent.seances }, acces: { personnes: st.acc.personnes, profils: st.acc.profils, invitations: st.acc.invitations }, nm3: { config: st.n3.cfg, joueurs: st.n3.joueurs, calendrier: st.n3.cal, matchs: st.n3.matchs.map(({ stats, ...m }) => m) } };
      const u = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); const a = document.createElement('a'); a.href = u; a.download = `sauvegarde-stats-bbco-${new Date().toLocaleDateString('fr-CA')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); break;
    }
  }
});
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') $('#dlg').close(); });
window.addEventListener('online', render); window.addEventListener('offline', render);
render(); initFirebase();
