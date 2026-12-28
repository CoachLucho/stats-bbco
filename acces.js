// Accès : fiches des personnes, profils prêts à l'emploi, demandes d'accès, invitation, journal des modifications.
// Tout ceci n'est visible que par le propriétaire (règles Firestore : collections acces, profils, demandes, journal).
let H = null;
export function init(h) { H = h; }
const esc = s => H.esc(s), st = () => H.st;

// ---------- ce que l'on peut régler ----------
export const EQUIPES = [['U18', 'U18'], ['NM3', 'NM3'], ['U13', 'U13M Espoir']];
// masquage : onglet caché (les chiffres viennent des mêmes données que d'autres onglets)
export const ONGLETS = [
  ['matchs', 'Matchs', 'U18'], ['saison', 'Saison', 'U18'], ['comparer', 'Comparer', 'U18'], ['joueurs', 'Joueurs', 'U18'], ['bilans', 'Bilans', 'U18'],
  ['calendrier', 'Calendrier', 'U18'], ['orga', 'Organisation (parents)', 'U18'], ['entrainement', 'Entraînement', 'U18'],
  ['n3matchs', 'Matchs', 'NM3'], ['n3saison', 'Saison', 'NM3'], ['n3comparer', 'Comparer', 'NM3'], ['n3joueurs', 'Stats des joueurs', 'NM3']];
// verrou : données refusées par la base elle-même
export const VERROUS = [['entrainement', 'Entraînement (séances, textes, schémas)']];
export const DROITS = [
  ['csvU18', 'Importer les CSV Donkidunk', 'U18'], ['emarqueU18', 'Importer les feuilles et résumés de match (e-Marque)', 'U18'], ['evU18', 'Corriger les événements des matchs', 'U18'],
  ['seances', 'Importer et classer les séances d’entraînement', 'U18'],
  ['csvNM3', 'Importer les CSV Donkidunk et le direct', 'NM3'], ['evNM3', 'Corriger les possessions', 'NM3'], ['statsNM3', 'Saisir les stats des joueurs (feuilles de stats)', 'NM3'],
  // lecture seule, mais jamais donnée par défaut : données de santé, refusées par la base sans ce droit (les autres indices restent au propriétaire)
  ['vfcLire', 'Voir la VFC des joueurs (données de santé, lecture seule)', 'NM3'],
  // consultant : tout, dans les équipes cochées, sauf la gestion des accès et la sauvegarde ; chaque changement va dans le journal
  ['tout', 'Tout modifier et supprimer, VFC comprise (sauf les accès et la sauvegarde)', '']];
export const PROFILS_DEPART = [
  { id: 'lecture', nom: 'Lecture complète', equipes: ['U18', 'NM3'], saisons: [], verrous: [], masques: [], droits: [] },
  { id: 'parent-u18', nom: 'Parent U18', equipes: ['U18'], saisons: ['courante'], verrous: ['entrainement'], masques: ['comparer', 'bilans', 'entrainement'], droits: [], restreintJ: true },
  { id: 'adjoint-u18', nom: 'Adjoint U18', equipes: ['U18'], saisons: [], verrous: [], masques: [], droits: ['csvU18', 'emarqueU18', 'evU18'] },
  { id: 'staff-nm3', nom: 'Staff NM3', equipes: ['NM3'], saisons: [], verrous: [], masques: [], droits: [] },
  { id: 'adjoint-nm3', nom: 'Adjoint NM3', equipes: ['NM3'], saisons: [], verrous: [], masques: [], droits: ['csvNM3', 'evNM3', 'statsNM3'] },
  { id: 'consultant', nom: 'Consultant', equipes: ['U18', 'NM3', 'U13'], saisons: [], verrous: [], masques: [], droits: ['tout'] }];
const CHAMPS = ['equipes', 'saisons', 'verrous', 'masques', 'droits'];
export const lienAppli = () => location.origin + location.pathname.replace(/index\.html$/, '');
// « courante » dans un profil = la saison en cours au moment où la fiche est créée
const saisonsDe = L => (L || []).map(s => s === 'courante' ? H.saisonCourante() : s);
export const depuisProfil = p => ({ ...Object.fromEntries(CHAMPS.map(k => [k, k === 'saisons' ? saisonsDe(p[k]) : [...(p[k] || [])]])), restreintJ: !!p.restreintJ });

// ---------- textes d'invitation ----------
// message d'invitation : modèle modifiable par le propriétaire (Réglages › Accès › Inviter), enregistré dans config/acces
// {prenom}, {lien} et {notice} sont remplacés à l'envoi
export const SUJET_DEFAUT = 'Appli statistiques BBCO';
export const MODELE_DEFAUT = `Bonjour {prenom},

Voici l’appli des statistiques du BBCO : {lien}

1. Ouvrez le lien et touchez « Créer mon compte » : votre adresse e-mail habituelle suffit (pas besoin de Gmail), puis choisissez un mot de passe.
2. Confirmez votre adresse avec le lien reçu par e-mail.
3. Indiquez vos nom et prénom et envoyez la demande d’accès : je la valide de mon côté.

Pour l’avoir comme une application (sans repasser par ce lien) :
• iPhone : ouvrez le lien dans Safari › bouton Partager › « Sur l’écran d’accueil ».
• Android : dans Chrome, menu ⋮ › « Installer l’application » (ou « Ajouter à l’écran d’accueil »).
• Ordinateur : dans Chrome ou Edge, l’icône « Installer » au bout de la barre d’adresse.
Notice détaillée : {notice}

Une fois installée et ouverte une première fois avec Internet, l’appli fonctionne aussi sans connexion.`;
const modele = () => (st().acc?.msg?.texte || '').trim() ? st().acc.msg.texte : MODELE_DEFAUT;
export const sujetInvitation = () => (st().acc?.msg?.sujet || '').trim() || SUJET_DEFAUT;
export function messageInvitation(prenom, texte = modele(), lien = lienAppli()) {
  let t = prenom ? texte.replace(/\{prenom\}/g, prenom) : texte.replace(/[ \u00a0]?\{prenom\}/g, '');
  return t.replace(/\{lien\}/g, lien).replace(/\{notice\}/g, lienAppli() + '#installer');
}
// ---------- invitations préparées : un lien par personne, avec son accès réglé à l'avance ----------
// Le lien porte un code (?inv=…) ; l'appli le garde sur l'appareil et le joint à la demande d'accès (dans le message,
// marqué [inv:code]) : à l'acceptation, la demande est reliée à l'invitation et la personne reçoit l'accès préparé.
export const lienInvitation = code => lienAppli() + '?inv=' + code;
const RE_INV = /\s*\[inv:([a-z0-9]+)\]/i;
export const codeDemande = d => (String(d?.message || '').match(RE_INV) || [])[1] || '';
const sansCode = m => String(m || '').replace(RE_INV, '').trim();
const normNom = (p, n) => (String(p || '') + ' ' + String(n || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
// invitation liée à une demande : par le code du lien, sinon même e-mail, sinon même prénom et nom
function invitationDe(d) {
  const L = (A().invitations || []).filter(i => i.statut !== 'acceptee'), c = codeDemande(d);
  if (c) { const i = (A().invitations || []).find(x => x.id === c); if (i) return { i, par: 'lien' }; }
  const e = L.find(i => i.email && i.email === d.email); if (e) return { i: e, par: 'e-mail' };
  const nm = L.find(i => normNom(i.prenom, i.nom) && normNom(i.prenom, i.nom) === normNom(d.prenom, d.nom)); if (nm) return { i: nm, par: 'nom' };
  return null;
}
const etatInv = i => { if (i.statut === 'acceptee') return `<span class="pill pill-ok">accès donné${i.auto ? ' automatiquement' : ''}${i.demande ? ' · ' + esc(i.demande) : ''}</span>`;
  if (i.auto && i.email) return `<span class="pill or">accès automatique prêt</span>`;
  const d = (A().demandes || []).find(x => invitationDe(x)?.i.id === i.id); if (d) return `<span class="pill or">demande reçue</span>`;
  return i.envoyeLe ? `<span class="mut">envoyée le ${esc(H.frDate(i.envoyeLe.slice(0, 10)))}</span>` : '<span class="mut">préparée, pas encore envoyée</span>'; };
function vInvitations() {
  const a = A(), L = [...(a.invitations || [])].sort((x, y) => (x.statut === 'acceptee') - (y.statut === 'acceptee') || (y.creeLe || '').localeCompare(x.creeLe || ''));
  if (a.invOuv) { const i = L.find(x => x.id === a.invOuv); if (i) return vInvitation(i); a.invOuv = null; }
  return `<div class="card"><p class="mut" style="margin-top:0">Préparez l’accès d’une personne avant de lui envoyer le lien : chaque invitation a son propre lien. Quand la personne fait sa demande avec ce lien, la demande est reliée à l’invitation et vous l’acceptez en un clic avec l’accès préparé.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label>Prénom<br><input id="inv-p"></label><label>Nom<br><input id="inv-n"></label><label>E-mail (facultatif)<br><input id="inv-e" type="email" placeholder="si vous le connaissez"></label>
    <label>Profil de départ<br><select id="inv-pr">${optProfils(a.profils)}</select></label><button data-act="accInvNew">Préparer l’invitation</button></div></div>
  ${L.length ? `<div class="card scroll" style="padding:0"><table class="acc-t"><thead><tr><th class="g">Personne invitée</th><th class="g">Accès préparé</th><th class="g">État</th></tr></thead><tbody>${L.map(i => `<tr data-act="accInvOuv" data-k="${esc(i.id)}" style="cursor:pointer" class="${i.statut === 'acceptee' ? 'acc-off' : ''}"><td class="nom">${esc([i.prenom, i.nom].filter(Boolean).join(' ') || '(sans nom)')}<small>${esc(i.email || '')}${i.role ? (i.email ? ' · ' : '') + esc(i.role) : ''}</small></td><td>${esc(i.profilNom || '—')}${i.modifie ? ' <small class="mut">(ajusté)</small>' : ''}<small>${esc((i.equipes || []).join(' + ') || 'aucune équipe')}</small></td><td>${etatInv(i)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Aucune invitation préparée.</p>'}`;
}
function vInvitation(i) {
  const a = A(), e = esc(i.id), msg = messageInvitation(i.prenom, modele(), lienInvitation(i.id));
  return `<p><button class="ghost mini" data-act="accInvFermer">← Toutes les invitations</button></p>
  <div class="card"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">
    <label>Prénom<br><input data-accinv="prenom" value="${esc(i.prenom || '')}"></label><label>Nom<br><input data-accinv="nom" value="${esc(i.nom || '')}"></label>
    <label>E-mail (facultatif)<br><input data-accinv="email" type="email" value="${esc(i.email || '')}"></label><label>Rôle / précision<br><input data-accinv="role" value="${esc(i.role || '')}" placeholder="ex. parent d’un joueur"></label><span class="grow"></span>${etatInv(i)}</div>
    <p class="mut">Lien personnel : <b>${esc(lienInvitation(i.id))}</b></p>
    ${i.statut === 'acceptee' ? '' : `<label class="acc-auto${i.email ? '' : ' mut'}"><input type="checkbox" data-accinv="auto"${i.auto ? ' checked' : ''}${i.email ? '' : ' disabled'}><span><b>Accès automatique</b> : dès que <b>${esc(i.email || 'l’adresse e-mail de l’invitation')}</b> se connecte (adresse confirmée), elle reçoit l’accès préparé, sans demande à accepter. Une autre adresse qui utilise le lien n’obtient rien : elle fait une demande, comme d’habitude.${i.email ? '' : ' <i>Indiquez d’abord l’e-mail.</i>'}</span></label>`}
    ${i.statut === 'acceptee' ? '' : `<div class="row" style="gap:8px;flex-wrap:wrap"><button data-act="accInvEnv" data-k="${e}">Envoyer par e-mail</button><button class="ghost" data-act="accInvPart" data-k="${e}">Partager (WhatsApp, SMS…)</button><button class="ghost" data-act="accInvCop" data-k="${e}">Copier le message</button></div>`}
    <details style="margin-top:10px"><summary class="mut" style="cursor:pointer">Message envoyé</summary><pre class="acc-msg">${esc(msg)}</pre></details></div>
  <div class="card"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><h3 class="grow" style="margin:0">Accès préparé</h3><label>Profil de départ<br><select data-accinv="profil">${optProfils(a.profils, i.profil)}</select></label><button class="ghost mini" data-act="accInvRepro" data-k="${e}">Repartir de ce profil</button></div>
    <p class="mut">${i.modifie ? 'Accès ajusté pour cette personne (différent du profil).' : 'Accès identique au profil.'} Il lui sera donné tel quel quand vous accepterez sa demande${i.auto && i.email ? ', ou dès sa connexion (accès automatique coché)' : ''}.</p>${editeur(i, 'data-accinvc', true, 'data-accinv')}</div>
  <p><button class="ghost" data-act="accInvSuppr" data-k="${e}">Supprimer l’invitation</button></p>`;
}
// accès automatique (option d'une invitation) : réservé à l'adresse e-mail de l'invitation. Le propriétaire publie la fiche prête
// (invitAuto/<email>) ; quand cette adresse, confirmée, se connecte, l'appli copie la fiche telle quelle (la base refuse toute différence).
const LISTES_ACC = ['equipes', 'saisons', 'verrous', 'masques', 'droits', 'joueursU18', 'joueursNM3'];
const ficheInv = i => ({ email: i.email, prenom: i.prenom || '', nom: i.nom || '', role: i.role || '', profil: i.profil || '', profilNom: i.profilNom || '',
  ...Object.fromEntries(LISTES_ACC.map(k => [k, [...(i[k] || [])]])), restreintJ: !!i.restreintJ, actif: true, modifie: !!i.modifie, creeLe: i.creeLe || '', invitation: i.id, auto: true });
const ecrireInv = i => {
  const mailAuto = i.auto && i.email && i.statut !== 'acceptee' ? i.email : '';
  if (i.autoMail && i.autoMail !== mailAuto) H.effacer('invitAuto/' + i.autoMail);
  const n = { ...i, autoMail: mailAuto };
  if (mailAuto) H.ecrire('invitAuto/' + mailAuto, { fiche: ficheInv(n), inv: i.id });
  H.ecrire('invitations/' + i.id, n);
};
// propriétaire : une personne entrée par accès automatique → invitation marquée « accès donné », demande éventuelle effacée
const autoFaits = new Set();
export function rapprocherAuto() {
  const a = A(); if (!a?.personnes || !a.invitations) return;
  for (const i of a.invitations) {
    if (!i.auto || i.statut === 'acceptee' || autoFaits.has(i.id)) continue;
    const p = a.personnes.find(x => x.invitation === i.id && x.auto); if (!p) continue;
    autoFaits.add(i.id); ecrireInv({ ...i, statut: 'acceptee', demande: p.email, accepteLe: p.derniereCo || new Date().toISOString() });
    if ((a.demandes || []).some(d => d.email === p.email)) H.effacer('demandes/' + p.email);
    H.toast(`${[p.prenom, p.nom].filter(Boolean).join(' ') || p.email} a reçu son accès automatique`);
  }
}
const nouveauCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const mailto = (a, sujet, corps) => `mailto:${encodeURIComponent(a || '')}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
export async function partager(texte) {
  if (navigator.share) { try { await navigator.share({ title: 'Stats BBCO', text: texte }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(texte); H.toast('Message copié : collez-le dans WhatsApp, un SMS ou un mail'); } catch (e) { prompt('Copiez le message :', texte); }
}

// ---------- notice d'installation (page publique, aussi avant connexion) ----------
let invite = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; });
export function vInstaller() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/i.test(ua);
  const deja = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const bloc = (titre, on, etapes) => `<div class="card inst ${on ? 'on' : ''}"><h3>${titre}${on ? ' <span class="pill">votre appareil</span>' : ''}</h3><ol>${etapes.map(e => `<li>${e}</li>`).join('')}</ol></div>`;
  return `<h2 style="margin-bottom:6px">Installer l’appli</h2><p class="mut" style="margin-top:0">Une fois installée, l’appli a son icône sur l’écran d’accueil ou le bureau, s’ouvre comme une application et fonctionne sans Internet (il faut Internet la première fois, pour se connecter et télécharger les données, puis de temps en temps pour les mises à jour).</p>
  ${deja ? '<div class="issue ok">L’appli est déjà installée sur cet appareil.</div>' : invite ? '<p><button data-act="accInstaller">Installer l’appli maintenant</button></p>' : ''}
  ${bloc('iPhone ou iPad', ios, ['Ouvrez le lien de l’appli dans <b>Safari</b> (pas dans Gmail, WhatsApp ou Chrome : touchez « Ouvrir dans Safari » si besoin).', 'Touchez le bouton <b>Partager</b> (carré avec une flèche vers le haut).', 'Faites défiler et touchez <b>« Sur l’écran d’accueil »</b>, puis <b>Ajouter</b>.', 'Ouvrez ensuite l’appli depuis son icône « Stats BBCO ».'])}
  ${bloc('Android', android, ['Ouvrez le lien dans <b>Chrome</b>.', 'Touchez le menu <b>⋮</b> en haut à droite.', 'Touchez <b>« Installer l’application »</b> (ou « Ajouter à l’écran d’accueil »), puis confirmez.', 'L’icône « Stats BBCO » apparaît avec vos applications.'])}
  ${bloc('Ordinateur (Windows ou Mac)', !ios && !android, ['Ouvrez le lien dans <b>Chrome</b> ou <b>Edge</b>.', 'Cliquez sur l’icône <b>Installer</b> au bout de la barre d’adresse (un écran avec une flèche), ou menu ⋮ › « Installer Stats BBCO ».', 'L’appli s’ouvre dans sa propre fenêtre et se range dans le menu Démarrer / le Dock ; vous pouvez l’épingler sur le bureau.', 'Sur Mac avec Safari : menu Fichier › <b>« Ajouter au Dock »</b>.'])}
  <p><a href="#">← Retour à l’appli</a></p>`;
}
export async function installer() { if (!invite) return; invite.prompt(); try { await invite.userChoice; } catch (e) { } invite = null; H.render(); }

// ---------- côté personne : création de compte, confirmation, demande ----------
// identité donnée à la création du compte (gardée sur l'appareil jusqu'à l'envoi de la demande), sinon nom du compte Google
export function quiSuisJe() {
  const u = H.user(), mail = (u?.email || '').toLowerCase(); let q = null; try { q = JSON.parse(localStorage.getItem('bbco-qui') || 'null'); } catch (e) { }
  if (q && q.email === mail) return { ...q, saisi: true };
  const dn = (u?.displayName || '').trim().split(/\s+/); return dn[0] ? { prenom: dn[0], nom: dn.slice(1).join(' '), message: '' } : { prenom: '', nom: '', message: '' };
}
export function vDemande(etat) {
  const u = H.user(), d = st().maDemande, q = quiSuisJe();
  if (etat === 'verif') return `<div class="card login"><h2>Confirmez votre adresse</h2>${st().envoiKo ? `<div class="issue bad">L’e-mail n’est pas parti : ${esc(st().envoiKo)}. Touchez « Renvoyer l’e-mail » dans quelques minutes.</div>` : `<p>Un e-mail de confirmation a été envoyé à <b>${esc(u?.email)}</b>. Ouvrez-le et touchez le lien, puis revenez ici : votre demande d’accès partira vers l’entraîneur.</p>`}
    <div class="row" style="gap:8px;flex-wrap:wrap"><button data-act="accVerifie">J’ai confirmé</button><button class="ghost" data-act="accRenvoi">Renvoyer l’e-mail</button><button class="ghost" data-act="logout">Changer de compte</button></div><ul class="mut" style="padding-left:18px;margin:12px 0 0;text-align:left"><li><b>Rien reçu ?</b> Regardez dans les courriers indésirables : l’expéditeur est noreply@stats-bbco.firebaseapp.com.</li><li><b>La page dit que le lien a expiré ou a déjà servi ?</b> Votre adresse est peut-être déjà confirmée : touchez « J’ai confirmé ». Sinon, renvoyez l’e-mail et utilisez seulement le dernier reçu.</li><li><b>Adresse Gmail ?</b> « Changer de compte », puis « Se connecter avec Google » : il n’y a rien à confirmer.</li></ul></div>`;
  if (d) return `<div class="card login"><h2>Demande envoyée</h2><p>Votre demande d’accès (${esc(d.prenom)} ${esc(d.nom)}, ${esc(u?.email)}) a été envoyée le ${esc(H.frDate(String(d.le ?? '').slice(0, 10)))}. Dès qu’elle est acceptée, l’appli s’ouvre ici automatiquement.</p>
    <p class="mut">En attendant, vous pouvez <a href="#installer">installer l’appli</a> sur cet appareil.</p><button class="ghost" data-act="logout">Se déconnecter</button></div>`;
  return `<div class="card login"><h2>Demander l’accès</h2><p>Vous êtes connecté avec <b>${esc(u?.email)}</b>. Indiquez qui vous êtes : l’entraîneur valide votre demande.</p>
    <form id="dm" style="display:flex;flex-direction:column;gap:10px;margin:12px 0"><label>Prénom<br><input id="dm-p" required value="${esc(q.prenom)}" style="width:100%"></label><label>Nom<br><input id="dm-n" required value="${esc(q.nom)}" style="width:100%"></label>
    <label>Message (facultatif)<br><input id="dm-m" value="${esc(q.message || '')}" placeholder="ex. parent d’un joueur, kiné, adjoint NM3…" style="width:100%"></label><button type="submit">Envoyer la demande</button></form>
    <button class="ghost" data-act="logout">Changer de compte</button></div>`;
}

// ---------- côté propriétaire : page Accès ----------
const A = () => st().acc;
const libE = L => (L || []).length ? L.join(' + ') : 'aucune équipe';
const libS = L => (L || []).length ? L.join(', ') : 'toutes les saisons';
const nomP = p => [p.prenom, p.nom].filter(Boolean).join(' ') || p.email;
function cases(champ, opts, val, attr, desactive = false) {
  return `<div class="acc-cases">${opts.map(([k, l, eq]) => `<label class="acc-case"><input type="checkbox" ${attr}="${champ}|${esc(k)}" ${(val || []).includes(k) ? 'checked' : ''} ${desactive ? 'disabled' : ''}>${esc(l)}${eq && champ !== 'equipes' ? ` <small class="mut">${eq}</small>` : ''}</label>`).join('')}</div>`;
}
function editeur(x, attr, fiche, attrR) { // réglages communs à une fiche, une invitation et un profil
  const saisons = H.saisonsConnues(), JS = H.joueurs(), nomJ = j => [j.prenom, j.nom].filter(Boolean).join(' ') + (j.num != null ? ` (${j.num})` : '');
  const caseJ = `<label class="acc-case"><input type="checkbox" ${attrR || (fiche ? 'data-accp' : 'data-accpr')}="restreintJ" ${x.restreintJ ? 'checked' : ''}>Seulement certains joueurs${fiche ? '' : ' (choisis sur chaque fiche)'}</label>`;
  const listeJ = !fiche || !x.restreintJ ? '' : (x.equipes || []).map(e => `<div style="margin-top:6px"><span class="mut">${e}</span>${cases('joueurs' + e, (JS[e] || []).map(j => [j.id, nomJ(j)]), x['joueurs' + e], attr)}</div>`).join('');
  return `<div class="acc-ed">
    <div><b>Équipes</b>${cases('equipes', EQUIPES, x.equipes, attr)}</div>
    <div><b>Saisons</b> <span class="mut">(aucune cochée = toutes)</span>${cases('saisons', saisons.map(s => [s, s]), x.saisons, attr)}</div>
    <div><b>Verrous</b> <span class="mut">(données refusées par la base)</span>${cases('verrous', VERROUS, x.verrous, attr)}</div>
    <div><b>Joueurs</b> <span class="mut">(les stats collectives de l’équipe restent visibles ; les autres joueurs n’apparaissent pas)</span><div class="acc-cases">${caseJ}</div>${listeJ}</div>
    <div><b>Onglets masqués</b>${cases('masques', ONGLETS, x.masques, attr)}</div>
    <div><b>Droits</b> <span class="mut">(rien de coché = consultation seule, sans la VFC)</span>${cases('droits', DROITS, x.droits, attr)}</div></div>`;
}
export function vAcces() {
  const a = A(), dem = a.demandes, tab = a.tab || (dem.length ? 'demandes' : 'personnes');
  const tabs = [['demandes', `Demandes${dem.length ? ` (${dem.length})` : ''}`], ['personnes', `Personnes (${a.personnes.length})`], ['invitations', `Invitations${(a.invitations || []).filter(i => i.statut !== 'acceptee').length ? ` (${(a.invitations || []).filter(i => i.statut !== 'acceptee').length})` : ''}`], ['profils', 'Profils'], ['inviter', 'Inviter'], ['journal', 'Journal']];
  let h = `<div class="tabs acc-tabs">${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="accTab" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (tab === 'demandes') h += vDemandes(dem, a.profils);
  if (tab === 'personnes') h += a.ouvert ? vFiche(a.personnes.find(p => p.email === a.ouvert)) : vPersonnes(a.personnes);
  if (tab === 'profils') h += vProfils(a.profils);
  if (tab === 'inviter') h += vInviter(a.profils);
  if (tab === 'invitations') h += vInvitations();
  if (tab === 'journal') { a.voitJournal = true; h += vJournal(a.journal || []); } // le journal n'est lu que pendant qu'il est affiché
  return h;
}
function optProfils(L, sel) { return L.map(p => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.nom)}</option>`).join(''); }
function vDemandes(L, profils) {
  if (!L.length) return '<div class="card"><p class="mut" style="margin:0">Aucune demande en attente. Envoyez le lien de l’appli (onglet Inviter) : chacun crée son compte et fait sa demande, vous n’avez plus qu’à l’accepter ici.</p></div>';
  return L.map(d => { const iv = invitationDe(d), msg = sansCode(d.message);
    return `<div class="card acc-dem"><div class="row" style="align-items:flex-start;gap:12px;flex-wrap:wrap"><div class="grow"><b>${esc(d.prenom)} ${esc(d.nom)}</b> · ${esc(d.email)}${msg ? `<p class="mut" style="margin:4px 0 0">« ${esc(msg)} »</p>` : ''}<p class="mut" style="margin:4px 0 0">Demande du ${esc(H.frDate(String(d.le ?? '').slice(0, 10)))}</p></div>
    ${iv ? `<div class="acc-inv-l"><b>${iv.par === 'lien' ? 'Venue de l’invitation préparée' : `Ressemble à l’invitation préparée (même ${iv.par})`}</b> pour ${esc([iv.i.prenom, iv.i.nom].filter(Boolean).join(' '))} : ${esc(iv.i.profilNom || 'accès')}${iv.i.modifie ? ' ajusté' : ''} · ${esc((iv.i.equipes || []).join(' + '))}
      <div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap"><button data-act="accAccInv" data-k="${esc(d.email)}" data-i="${esc(iv.i.id)}">Accepter avec l’accès préparé</button><button class="ghost mini" data-act="accInvOuv" data-k="${esc(iv.i.id)}">Voir l’invitation</button></div></div>` : ''}
    <label>${iv ? 'Ou profil de départ' : 'Profil de départ'}<br><select data-accdemp="${esc(d.email)}">${optProfils(profils, d._profil || profils[0]?.id)}</select></label>
    <button class="${iv ? 'ghost' : ''}" data-act="accAccepter" data-k="${esc(d.email)}">Accepter${iv ? ' avec ce profil' : ''}</button><button class="ghost" data-act="accRefuser" data-k="${esc(d.email)}">Refuser</button></div></div>`; }).join('');
}
function vPersonnes(L) {
  const a = A();
  const telP = matchMedia('(max-width: 700px)').matches;
  let h = telP ? `<details class="card acc-aj"><summary>＋ Ajouter quelqu’un vous-même</summary><label>E-mail<input id="acc-ne" type="email" placeholder="adresse@exemple.fr"></label><div class="acc-2"><label>Prénom<input id="acc-np"></label><label>Nom<input id="acc-nn"></label></div><label>Profil<select id="acc-npr">${optProfils(a.profils)}</select></label><button data-act="accAjout">Ajouter</button><p class="mut" style="margin:6px 0 0">La personne crée ensuite son compte avec cette adresse : son accès est déjà prêt.</p></details>`
    : `<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><b class="grow">Ajouter quelqu’un vous-même</b>
    <label>E-mail<br><input id="acc-ne" type="email" placeholder="adresse@exemple.fr"></label><label>Prénom<br><input id="acc-np"></label><label>Nom<br><input id="acc-nn"></label>
    <label>Profil<br><select id="acc-npr">${optProfils(a.profils)}</select></label><button data-act="accAjout">Ajouter</button></div>
    <p class="mut" style="margin:6px 0 0">La personne crée ensuite son compte avec cette adresse (lien dans l’onglet Inviter ou bouton Envoyer de sa fiche) : son accès est déjà prêt.</p></div>`;
  if (!L.length) return h + '<p class="mut">Personne pour l’instant.</p>';
  return h + `<div class="card scroll" style="padding:0"><table class="acc-t"><thead><tr><th class="g">Personne</th><th class="g">Profil</th><th class="g">Équipes · saisons</th><th class="g">Droits</th><th class="g">Dernière connexion</th></tr></thead><tbody>${[...L].sort((x, y) => nomP(x).localeCompare(nomP(y))).map(p => `<tr data-act="accOuvrir" data-k="${esc(p.email)}" style="cursor:pointer" class="${p.actif === false ? 'acc-off' : ''}"><td class="nom">${esc(nomP(p))}<small>${esc(p.email)}${p.role ? ' · ' + esc(p.role) : ''}</small></td><td>${esc(p.profilNom || '—')}${p.modifie ? ' <small class="mut">(ajusté)</small>' : ''}${p.actif === false ? ' <span class="pill">suspendu</span>' : ''}</td><td>${esc(libE(p.equipes))}<small>${esc(libS(p.saisons))}</small></td><td>${(p.droits || []).length ? `${p.droits.length} droit(s)` : '<span class="mut">consultation</span>'}</td><td>${p.derniereCo ? esc(new Date(p.derniereCo).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })) : '<span class="mut">jamais</span>'}</td></tr>`).join('')}</tbody></table></div>`;
}
function vFiche(p) {
  if (!p) return '<p class="mut">Fiche introuvable.</p>';
  const a = A(), e = esc(p.email);
  return `<p><button class="ghost mini" data-act="accFermer">← Toutes les personnes</button></p>
  <div class="card"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">
    <label>Prénom<br><input data-accp="prenom" value="${esc(p.prenom || '')}"></label><label>Nom<br><input data-accp="nom" value="${esc(p.nom || '')}"></label>
    <label>Rôle / précision<br><input data-accp="role" value="${esc(p.role || '')}" placeholder="ex. parent d’un joueur"></label><span class="grow"></span>
    <label class="acc-case"><input type="checkbox" data-accp="actif" ${p.actif === false ? '' : 'checked'}>Accès actif</label></div>
    <p class="mut">${e} · ajouté le ${esc(H.frDate((p.creeLe || '').slice(0, 10)))} · dernière connexion : ${p.derniereCo ? esc(new Date(p.derniereCo).toLocaleString('fr-FR')) : 'jamais'}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn-lien" href="${mailto(p.email, sujetInvitation(), messageInvitation(p.prenom))}">Envoyer le lien par e-mail</a><button class="ghost" data-act="accPartager" data-k="${e}">Partager (WhatsApp, SMS…)</button><button class="ghost" data-act="accMdp" data-k="${e}">Envoyer un e-mail pour changer de mot de passe</button></div></div>
  <div class="card"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><h3 class="grow" style="margin:0">Accès</h3><label>Profil de départ<br><select data-accp="profil">${optProfils(a.profils, p.profil)}</select></label><button class="ghost mini" data-act="accReprofil" data-k="${e}">Repartir de ce profil</button></div>
    <p class="mut">${p.modifie ? 'Accès ajusté pour cette personne (différent du profil).' : 'Accès identique au profil.'} Toute case cochée ou décochée ici ne concerne que cette personne.</p>${editeur(p, 'data-accpc', true)}${p.restreintJ && !(p.joueursU18 || []).length && !(p.joueursNM3 || []).length ? '<p class="issue bad" style="margin-top:8px">Cochez le ou les joueurs que cette personne peut voir.</p>' : ''}</div>
  <p><button class="ghost" data-act="accSuppr" data-k="${e}">Supprimer cet accès</button></p>`;
}
function vProfils(L) {
  const a = A(), p = L.find(x => x.id === a.profil) || L[0] || null; if (p) a.profil = p.id;
  let h = `<div class="card"><p class="mut" style="margin-top:0">Un profil est un point de départ : à l’acceptation d’une demande, la fiche de la personne en reprend les réglages, puis vous pouvez l’ajuster pour elle seule. Modifier un profil ne change pas les fiches déjà créées (bouton « Appliquer à toutes » pour le faire).</p>
    <div class="chips">${L.map(x => `<button class="chip ${x.id === a.profil ? 'on' : ''}" data-act="accProfil" data-k="${esc(x.id)}">${esc(x.nom)} <small>${a.personnes.filter(q => q.profil === x.id).length}</small></button>`).join('')}<button class="chip" data-act="accProfilNew">+ Nouveau profil</button></div></div>`;
  if (p) { const n = a.personnes.filter(q => q.profil === p.id).length;
    h += `<div class="card"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><label>Nom du profil<br><input data-accpr="nom" value="${esc(p.nom)}"></label><span class="grow"></span>${n ? `<button class="ghost mini" data-act="accProfilTous" data-k="${esc(p.id)}">Appliquer aux ${n} personne(s) de ce profil</button>` : ''}<button class="ghost mini" data-act="accProfilSuppr" data-k="${esc(p.id)}">Supprimer le profil</button></div>${editeur(p, 'data-accprc')}
    <p class="mut">« Saisons » : la case de la saison en cours est enregistrée comme « saison en cours » pour les profils, c’est-à-dire la saison du jour où la fiche est créée.</p></div>`; }
  return h;
}
function vInviter(profils) {
  const a = A(), msg = messageInvitation(''), M = a.msg || {}, perso = !!(M.texte || '').trim() || !!(M.sujet || '').trim();
  const brouillon = a.msgEd ?? modele(), sujetB = a.sujetEd ?? sujetInvitation();
  return `<div class="card"><h3 style="margin-top:0">Lien de l’appli</h3><p><b>${esc(lienAppli())}</b></p>
    <p class="mut">Envoyez ce lien à qui vous voulez : la personne crée son compte avec son e-mail (Gmail ou non), confirme son adresse, indique ses nom et prénom et envoie sa demande. Elle apparaît dans « Demandes » : vous choisissez le profil et acceptez.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn-lien" href="${mailto('', sujetInvitation(), msg)}">Envoyer par e-mail</a><button class="ghost" data-act="accPartager" data-k="">Partager (WhatsApp, SMS…)</button><button class="ghost" data-act="accCopier">Copier le message</button><a class="btn-lien ghost" href="#installer">Voir la notice d’installation</a></div></div>
  <div class="card"><div class="row" style="align-items:center;gap:8px;flex-wrap:wrap"><h3 class="grow" style="margin:0">Message envoyé avec le lien</h3>${perso ? '<span class="pill">personnalisé</span>' : '<span class="mut">message d’origine</span>'}</div>
    <p class="mut">Utilisé par tous les boutons d’envoi (ici et sur chaque fiche). Ces mots sont remplacés à l’envoi : <b>{prenom}</b> (prénom de la personne, rien s’il n’est pas connu), <b>{lien}</b> (lien de l’appli), <b>{notice}</b> (lien de la notice d’installation).</p>
    <label class="rg-f" style="display:block;margin-bottom:8px">Objet de l’e-mail<br><input id="acc-sujet" value="${esc(sujetB)}" style="width:100%" data-accmsg="sujet"></label>
    <textarea id="acc-texte" class="acc-msg-ed" rows="18" data-accmsg="texte">${esc(brouillon)}</textarea>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button data-act="accMsgOk">Enregistrer le message</button><button class="ghost" data-act="accMsgVoir">Aperçu</button>${perso ? '<button class="ghost" data-act="accMsgDef">Revenir au message d’origine</button>' : ''}</div>
    ${a.msgVoir ? `<p class="lab" style="margin:12px 0 4px">Aperçu (pour « Marie »)</p><pre class="acc-msg">${esc(messageInvitation('Marie', a.msgEd ?? modele()))}</pre>` : ''}</div>`;
}
const LIB_CH = { num: 'numéro', nums: 'numéro', prenom: 'prénom', donki: 'nom Donkidunk', alias: 'nom Donkidunk', events: 'actions', evts: 'actions', cols: 'colonnes', nous: 'score', eux: 'score', officiel: 'score', heure: 'heure', absences: 'absences', indiv: 'stats des joueurs', mesures: 'mesures', minutesOK: 'minutes', roles: 'tags', scores: 'scores' };
const LIB_COLL = { joueurs: 'Joueur U18', calendrier: 'Calendrier U18', nm3_cal: 'Calendrier NM3', vfc: 'VFC NM3', vfc_prive: 'VFC NM3 (autres indices)', matchs: 'Match U18', nm3_matchs: 'Match NM3', nm3_joueurs: 'Joueur NM3', o13_matchs: 'Match U13M', o13_joueurs: 'Joueur U13M', seances: 'Séance', schemas: 'Schéma', config: 'Réglages', journal: 'Journal' };
// « Annuler » une ligne du journal : seulement là où son auteur avait le droit d'écrire (matchs, séances…), jamais sur les accès ni les réglages.
// La ligne est écrite par l'appareil de cette personne : sans ces contrôles, une ligne fabriquée ferait écrire n'importe quoi par le compte du propriétaire.
// Champs remis en place : seulement ceux que cette personne a le droit de modifier elle-même (mêmes listes que firestore.rules) ; TOUS = tout le document.
const TOUS = '*';
const DROITS_CHEMIN = {
  matchs: { eq: 'U18', droits: { csvU18: TOUS, emarqueU18: TOUS, evU18: ['events', 'cols', 'roles', 'stats', 'minutesOK', 'note'] }, creer: ['csvU18', 'emarqueU18'] },
  joueurs: { eq: 'U18', droits: { csvU18: ['alias'] } },
  calendrier: { eq: 'U18', droits: {} },
  nm3_matchs: { eq: 'NM3', droits: { csvNM3: TOUS, evNM3: ['events', 'cols', 'cinqs', 'acr'], statsNM3: ['indiv', 'indivSrc'] }, creer: ['csvNM3', 'statsNM3'] },
  nm3_joueurs: { eq: 'NM3', droits: { csvNM3: ['alias'] } },
  nm3_cal: { eq: 'NM3', droits: {} }, vfc: { eq: 'NM3', droits: {} }, vfc_prive: { eq: 'NM3', droits: {} },
  o13_joueurs: { eq: 'U13', droits: {} }, o13_matchs: { eq: 'U13', droits: {} },
  seances: { eq: 'U18', verrou: 'entrainement', droits: { seances: TOUS }, creer: ['seances'] },
  schemas: { eq: 'U18', verrou: 'entrainement', droits: { seances: TOUS }, creer: ['seances'] },
  'config/main': { eq: 'U18', droits: {} }, 'config/nm3': { eq: 'NM3', droits: {} },
  'config/entrainement': { eq: 'U18', verrou: 'entrainement', droits: { seances: ['connus', 'imgs'] } } };
const TRACE = ['modifiePar', 'modifieLe'];
const regleDe = j => { const c = String(j?.chemin ?? ''), seg = c.split('/'); if (seg.length !== 2 || !seg[0] || !seg[1]) return null; const k = seg[0] === 'config' ? c : seg[0]; return Object.hasOwn(DROITS_CHEMIN, k) ? DROITS_CHEMIN[k] : null; };
// champs que l'auteur de la ligne peut modifier lui-même sur ce document : TOUS, une liste, ou null (aucun droit)
function champsPermis(j) {
  const R = regleDe(j); if (!R) return null;
  // le propriétaire annule les lignes de tous ; un consultant, seulement les siennes
  const qui = String(j.qui ?? '').toLowerCase(), moi = H.proprio() ? null : H.moi(), p = moi ? (moi.email === qui ? moi : null) : (A().personnes || []).find(x => x.email === qui); if (!p || p.actif === false) return null;
  if (!(p.equipes || []).includes(R.eq) || (R.verrou && (p.verrous || []).includes(R.verrou))) return null;
  if ((p.droits || []).includes('tout')) return { tous: true, p, R };
  const L = new Set(); for (const [d, ch] of Object.entries(R.droits)) if ((p.droits || []).includes(d)) { if (ch === TOUS) return { tous: true, p, R }; ch.forEach(k => L.add(k)); }
  return L.size ? { tous: false, champs: L, p, R } : null;
}
function annulable(j) { return !!champsPermis(j) && (j.avant == null || (typeof j.avant === 'object' && !Array.isArray(j.avant))); }
// document à remettre en place : le document actuel, avec seulement les champs permis repris d'avant la modification
// - ligne récente (v 2) : « avant » ne contient que les champs modifiés, « absents » ceux qui n'existaient pas encore (à retirer) ;
// - ligne ancienne : « avant » est tout le document d'avant.
function remiseEnPlace(j, actuel, P) {
  const avant = j.avant, ok = k => !TRACE.includes(k) && (P.tous || P.champs.has(k));
  const saisonOk = s => !(P.p.saisons || []).length || (P.p.saisons || []).includes(s);
  if (actuel && actuel.saison != null && P.R.eq === 'U18' && !saisonOk(actuel.saison)) return 'saison'; // document d'une saison que cette personne ne peut pas modifier
  const n = { ...(actuel || {}) }; let fait = 0;
  const cles = j.v === 2 ? Object.keys(avant) : [...new Set([...Object.keys(avant), ...Object.keys(actuel || {})])];
  for (const k of cles) { if (!ok(k)) continue;
    if (k === 'saison' && Object.prototype.hasOwnProperty.call(avant, k) && !saisonOk(avant[k])) continue;
    if (Object.prototype.hasOwnProperty.call(avant, k)) { n[k] = avant[k]; fait++; } else if (Object.prototype.hasOwnProperty.call(n, k)) { delete n[k]; fait++; } }
  if (j.v === 2 && Array.isArray(j.absents)) for (const k of j.absents) if (typeof k === 'string' && ok(k) && Object.prototype.hasOwnProperty.call(n, k)) { delete n[k]; fait++; }
  return fait ? n : null;
}
export function vJournalSeul() { A().voitJournal = true; return vJournal(A().journal || []); } // page d'un consultant
function vJournal(L) {
  if (!A().journalLu) return '<div class="card"><p class="mut" style="margin:0">Chargement du journal…</p></div>';
  if (!L.length) return '<div class="card"><p class="mut" style="margin:0">Aucune modification faite par d’autres personnes. Chaque modification faite par quelqu’un à qui vous avez donné un droit apparaîtra ici (qui, quand, quoi), avec la possibilité de l’annuler.</p></div>';
  const quand = q => { const d = new Date(typeof q === 'string' ? q : NaN); return isNaN(d) ? '' : d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }); };
  return `<div class="card scroll" style="padding:0"><table class="acc-t"><thead><tr><th class="g">Quand</th><th class="g">Qui</th><th class="g">Quoi</th><th></th></tr></thead><tbody>${L.slice(0, 300).map(j => { const ch = String(j.chemin ?? ''), [c0, c1] = ch.split('/'); return `<tr class="${j.annule ? 'acc-off' : ''}"><td>${esc(quand(j.quand))}</td><td class="nom">${esc(j.nom || j.qui)}<small>${esc(j.qui)}</small></td>
    <td>${esc(LIB_COLL[c0] || c0)} <b>${esc(H.nomDoc(ch, j.avant) || c1 || '')}</b> · ${esc(j.action)}${Array.isArray(j.champs) && j.champs.length && j.action === 'modifié' ? `<small class="acc-ch">${esc([...new Set(j.champs.map(k => LIB_CH[k] || k))].join(', '))}</small>` : ''}</td>
    <td>${j.annule ? '<span class="mut">annulé</span>' : annulable(j) ? `<button class="mini ghost" data-act="accAnnuler" data-k="${esc(j.id)}">Annuler</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div><p class="mut leg-ext">« Annuler » remet les champs modifiés tels qu’ils étaient juste avant cette modification (les modifications faites ensuite sur ces champs sont aussi perdues). ${H.proprio() ? 'Par sécurité, il n’apparaît que là où la personne a un droit de modification (matchs, séances…), et ne touche qu’aux champs qu’elle a le droit de modifier.' : 'Il n’apparaît que sur vos propres modifications.'} Le journal montre les 300 dernières modifications.</p>`;
}
async function annulerLigne(j) {
  const P = champsPermis(j); if (!P || !annulable(j)) { H.toast('Annulation impossible pour cette ligne'); return; }
  let actuel = null; try { actuel = await H.lireDoc(j.chemin); } catch (e) { H.toast('Document illisible pour l’instant, réessayez avec Internet'); return; }
  if (j.avant == null) { // ligne « ajouté » : annuler = supprimer le document, seulement si cette personne pouvait le créer et en est le dernier auteur
    if (!actuel) { H.toast('Ce document n’existe plus'); return; }
    if (!['tout', ...(P.R.creer || [])].some(d => (P.p.droits || []).includes(d))) { H.toast('Annulation impossible pour cette ligne'); return; }
    if (actuel.modifiePar !== String(j.qui ?? '').toLowerCase()) { H.toast('Annulation impossible : ce document a été modifié depuis par quelqu’un d’autre'); return; }
    if (!confirm('Cette ligne est un ajout : l’annuler supprime ce document. Continuer ?')) return;
    H.effacer(j.chemin);
  } else {
    const suppr = !actuel && P.tous && j.action === 'supprimé'; // suppression : la ligne contient tout le document
    if (!actuel && !suppr && !(P.tous && j.v !== 2)) { H.toast('Ce document n’existe plus : rien à remettre en place'); return; }
    const n = remiseEnPlace(j, actuel, P); if (n === 'saison') { H.toast('Annulation impossible : cette personne n’a pas accès à la saison de ce document'); return; }
    if (!n) { H.toast('Rien à remettre en place dans ce que cette personne a le droit de modifier'); return; }
    if (!confirm(suppr ? 'Remettre ce document tel qu’il était avant sa suppression ?' : 'Remettre les champs modifiés tels qu’ils étaient avant cette modification ?')) return;
    H.ecrire(j.chemin, n);
  }
  if (H.proprio()) H.ecrire('journal/' + j.id, { ...j, annule: new Date().toISOString() }); else H.marquerAnnule(j.id); H.toast('Modification annulée');
}

// ---------- actions du propriétaire ----------
const ecrireAcces = p => H.ecrire('acces/' + p.email, p);
const differe = (p, prof) => !prof || !!p.restreintJ !== !!prof.restreintJ || CHAMPS.some(k => JSON.stringify([...(p[k] || [])].sort()) !== JSON.stringify([...(k === 'saisons' ? saisonsDe(prof[k]) : prof[k] || [])].sort()));
function nouvelleFiche(email, prenom, nom, prof, message) {
  return { email, prenom: prenom || '', nom: nom || '', role: message || '', profil: prof?.id || '', profilNom: prof?.nom || '', ...depuisProfil(prof || {}), actif: true, modifie: false, creeLe: new Date().toISOString() };
}
export function clic(d) {
  const a = A(); if (!a) return false;
  switch (d.act) {
    case 'accTab': a.tab = d.k; a.ouvert = null; H.render(); return true;
    case 'accOuvrir': a.tab = 'personnes'; a.ouvert = d.k; H.render(); scrollTo(0, 0); return true;
    case 'accFermer': a.ouvert = null; H.render(); return true;
    case 'accInstaller': installer(); return true;
    case 'accAccepter': { const dm = a.demandes.find(x => x.email === d.k); if (!dm) return true; const prof = a.profils.find(p => p.id === (dm._profil || a.profils[0]?.id));
      const ex = a.personnes.find(p => p.email === dm.email), f = ex ? { ...ex, prenom: dm.prenom, nom: dm.nom, actif: true } : nouvelleFiche(dm.email, dm.prenom, dm.nom, prof, sansCode(dm.message));
      ecrireAcces(f); H.effacer('demandes/' + dm.email); H.toast(`${dm.prenom} ${dm.nom} : accès accepté (${prof?.nom || 'profil'})`); a.tab = 'personnes'; a.ouvert = f.email; H.render(); return true; }
    case 'accRefuser': { const dm = a.demandes.find(x => x.email === d.k); if (dm && confirm(`Refuser la demande de ${dm.prenom} ${dm.nom} (${dm.email}) ?`)) { H.effacer('demandes/' + dm.email); H.toast('Demande refusée'); } return true; }
    case 'accAjout': { const em = (document.querySelector('#acc-ne')?.value || '').trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(em)) { H.toast('Adresse e-mail invalide'); return true; }
      if (a.personnes.some(p => p.email === em)) { H.toast('Cette personne a déjà une fiche'); a.ouvert = em; H.render(); return true; }
      const prof = a.profils.find(p => p.id === document.querySelector('#acc-npr')?.value); const f = nouvelleFiche(em, document.querySelector('#acc-np')?.value.trim(), document.querySelector('#acc-nn')?.value.trim(), prof);
      ecrireAcces(f); a.ouvert = em; H.toast('Fiche créée'); H.render(); return true; }
    case 'accAccInv': { const dm = a.demandes.find(x => x.email === d.k), i = (a.invitations || []).find(x => x.id === d.i); if (!dm || !i) return true;
      const ex = a.personnes.find(p => p.email === dm.email);
      if (ex && !confirm(`${dm.email} a déjà une fiche d’accès. La remplacer par l’accès préparé dans l’invitation ?`)) return true;
      const f = { ...(ex || {}), email: dm.email, prenom: dm.prenom || i.prenom || '', nom: dm.nom || i.nom || '', role: i.role || sansCode(dm.message), profil: i.profil || '', profilNom: i.profilNom || '',
        ...Object.fromEntries(['equipes', 'saisons', 'verrous', 'masques', 'droits', 'joueursU18', 'joueursNM3'].map(k => [k, [...(i[k] || [])]])), restreintJ: !!i.restreintJ, actif: true, modifie: !!i.modifie, creeLe: ex?.creeLe || new Date().toISOString(), invitation: i.id };
      ecrireAcces(f); ecrireInv({ ...i, statut: 'acceptee', demande: dm.email, accepteLe: new Date().toISOString() }); H.effacer('demandes/' + dm.email);
      H.toast(`${f.prenom} ${f.nom} : accès donné tel que préparé`); a.tab = 'personnes'; a.ouvert = f.email; H.render(); return true; }
    case 'accInvNew': { const pr = (document.querySelector('#inv-p')?.value || '').trim(), no = (document.querySelector('#inv-n')?.value || '').trim(), em = (document.querySelector('#inv-e')?.value || '').trim().toLowerCase();
      if (!pr && !no) { H.toast('Indiquez au moins le prénom ou le nom'); return true; } if (em && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(em)) { H.toast('Adresse e-mail invalide'); return true; }
      const prof = a.profils.find(p => p.id === document.querySelector('#inv-pr')?.value) || a.profils[0];
      const i = { id: nouveauCode(), prenom: pr, nom: no, email: em, role: '', profil: prof?.id || '', profilNom: prof?.nom || '', ...depuisProfil(prof || {}), joueursU18: [], joueursNM3: [], modifie: false, statut: 'preparee', creeLe: new Date().toISOString() };
      ecrireInv(i); a.invitations = [...(a.invitations || []), i]; a.invOuv = i.id; H.render(); return true; }
    case 'accInvOuv': a.tab = 'invitations'; a.invOuv = d.k; H.render(); scrollTo(0, 0); return true;
    case 'accInvFermer': a.invOuv = null; H.render(); return true;
    case 'accInvEnv': case 'accInvPart': case 'accInvCop': { const i = (a.invitations || []).find(x => x.id === d.k); if (!i) return true;
      const msg = messageInvitation(i.prenom, modele(), lienInvitation(i.id));
      if (d.act === 'accInvEnv') location.href = mailto(i.email, sujetInvitation(), msg); else if (d.act === 'accInvPart') partager(msg); else navigator.clipboard?.writeText(msg).then(() => H.toast('Message copié'), () => prompt('Copiez le message :', msg));
      if (!i.envoyeLe) ecrireInv({ ...i, envoyeLe: new Date().toISOString(), statut: 'envoyee' }); return true; }
    case 'accInvRepro': { const i = (a.invitations || []).find(x => x.id === d.k), prof = a.profils.find(x => x.id === i?.profil); if (!i || !prof) return true; ecrireInv({ ...i, ...depuisProfil(prof), profilNom: prof.nom, modifie: false }); H.render(); return true; }
    case 'accInvSuppr': { const i = (a.invitations || []).find(x => x.id === d.k); if (!i || !confirm(`Supprimer l’invitation de ${[i.prenom, i.nom].filter(Boolean).join(' ')} ? Son lien restera valable pour créer un compte et faire une demande, mais l’accès préparé sera perdu.`)) return true; if (i.autoMail) H.effacer('invitAuto/' + i.autoMail); H.effacer('invitations/' + i.id); a.invOuv = null; H.render(); return true; }
    case 'accPartager': { const p = a.personnes.find(x => x.email === d.k); partager(messageInvitation(p?.prenom)); return true; }
    case 'accMsgOk': { const t = document.querySelector('#acc-texte')?.value ?? '', sj = (document.querySelector('#acc-sujet')?.value || '').trim();
      if (!t.includes('{lien}') && !confirm('Le message ne contient pas {lien} : la personne ne recevra pas le lien de l’appli. Enregistrer quand même ?')) return true;
      const texte = t.trim() === MODELE_DEFAUT.trim() ? '' : t, sujet = sj === SUJET_DEFAUT ? '' : sj;
      a.msg = { texte, sujet }; H.ecrire('config/acces', { ...(a.cfgAcces || {}), msg: a.msg }); a.msgEd = a.sujetEd = undefined; H.toast('Message enregistré'); H.render(); return true; }
    case 'accMsgVoir': a.msgEd = document.querySelector('#acc-texte')?.value ?? a.msgEd; a.sujetEd = document.querySelector('#acc-sujet')?.value ?? a.sujetEd; a.msgVoir = !a.msgVoir; H.render(); return true;
    case 'accMsgDef': if (!confirm('Revenir au message d’origine ? Votre message personnalisé sera remplacé.')) return true; a.msg = { texte: '', sujet: '' }; H.ecrire('config/acces', { ...(a.cfgAcces || {}), msg: a.msg }); a.msgEd = a.sujetEd = undefined; H.render(); return true;
    case 'accCopier': navigator.clipboard?.writeText(messageInvitation('')).then(() => H.toast('Message copié'), () => prompt('Copiez le message :', messageInvitation(''))); return true;
    case 'accMdp': H.motDePasse(d.k); return true;
    case 'accReprofil': { const p = a.personnes.find(x => x.email === d.k), prof = a.profils.find(x => x.id === p?.profil); if (!p || !prof) return true; if (!confirm(`Remettre l’accès de ${nomP(p)} exactement comme le profil « ${prof.nom} » ?`)) return true; Object.assign(p, depuisProfil(prof), { modifie: false, profilNom: prof.nom }); ecrireAcces(p); H.render(); return true; }
    case 'accSuppr': { const p = a.personnes.find(x => x.email === d.k); if (!p || !confirm(`Supprimer l’accès de ${nomP(p)} ? Elle ne pourra plus rien voir (son compte reste, elle pourra refaire une demande).`)) return true; H.effacer('acces/' + p.email); a.ouvert = null; H.render(); return true; }
    case 'accProfil': a.profil = d.k; H.render(); return true;
    case 'accProfilNew': { const p = { id: 'p' + Date.now().toString(36), nom: 'Nouveau profil', equipes: ['U18'], saisons: [], verrous: [], masques: [], droits: [] }; H.ecrire('profils/' + p.id, p); a.profils.push(p); a.profil = p.id; H.render(); return true; }
    case 'accProfilSuppr': { const p = a.profils.find(x => x.id === d.k); if (!p || !confirm(`Supprimer le profil « ${p.nom} » ? Les fiches déjà créées gardent leurs réglages.`)) return true; H.effacer('profils/' + p.id); a.profil = null; H.render(); return true; }
    case 'accProfilTous': { const p = a.profils.find(x => x.id === d.k), L = a.personnes.filter(q => q.profil === d.k); if (!p || !confirm(`Appliquer le profil « ${p.nom} » aux ${L.length} personne(s) qui l’ont ? Leurs ajustements individuels seront remplacés.`)) return true; for (const q of L) { Object.assign(q, depuisProfil(p), { modifie: false, profilNom: p.nom }); ecrireAcces(q); } H.toast(`${L.length} fiche(s) mise(s) à jour`); H.render(); return true; }
    case 'accAnnuler': { const j = a.journal.find(x => x.id === d.k); if (!j) { H.toast('Annulation impossible pour cette ligne'); return true; } annulerLigne(j); return true; }
  }
  return false;
}
export function change(d, t) {
  const a = A(); if (!a) return false;
  if (d.accmsg !== undefined) { if (d.accmsg === 'texte') a.msgEd = t.value; else a.sujetEd = t.value; return true; }
  if (d.accdemp !== undefined) { const dm = a.demandes.find(x => x.email === d.accdemp); if (dm) dm._profil = t.value; return true; }
  if (d.accp !== undefined) { const p = a.personnes.find(x => x.email === a.ouvert); if (!p) return true;
    if (d.accp === 'actif') p.actif = t.checked;
    else if (d.accp === 'restreintJ') { p.restreintJ = t.checked; p.modifie = differe(p, a.profils.find(x => x.id === p.profil)); }
    else if (d.accp === 'profil') { const prof = a.profils.find(x => x.id === t.value); p.profil = t.value; p.profilNom = prof?.nom || ''; p.modifie = differe(p, prof); }
    else p[d.accp] = t.value.trim();
    ecrireAcces(p); H.render(); return true; }
  if (d.accinv !== undefined || d.accinvc !== undefined) { const i = (a.invitations || []).find(x => x.id === a.invOuv); if (!i) return true; const n = { ...i };
    if (d.accinvc !== undefined) { const [k, val] = d.accinvc.split('|'); const L = new Set(n[k] || []); if (t.checked) L.add(val); else L.delete(val); n[k] = [...L]; }
    else if (d.accinv === 'restreintJ') n.restreintJ = t.checked;
    else if (d.accinv === 'auto') n.auto = t.checked;
    else if (d.accinv === 'profil') { const prof = a.profils.find(x => x.id === t.value); n.profil = t.value; n.profilNom = prof?.nom || ''; }
    else n[d.accinv] = d.accinv === 'email' ? t.value.trim().toLowerCase() : t.value.trim();
    n.modifie = differe(n, a.profils.find(x => x.id === n.profil)); ecrireInv(n); H.render(); return true; }
  const coche = (x, v) => { const [k, val] = v.split('|'); const L = new Set(x[k] || []); if (t.checked) L.add(val); else L.delete(val); x[k] = [...L]; };
  if (d.accpc !== undefined) { const p = a.personnes.find(x => x.email === a.ouvert); if (!p) return true; coche(p, d.accpc); p.modifie = differe(p, a.profils.find(x => x.id === p.profil)); ecrireAcces(p); H.render(); return true; }
  if (d.accpr !== undefined || d.accprc !== undefined) { const p = a.profils.find(x => x.id === a.profil); if (!p) return true;
    if (d.accpr === 'restreintJ') p.restreintJ = t.checked; else if (d.accpr !== undefined) p.nom = t.value.trim() || p.nom; else { coche(p, d.accprc); if (d.accprc.startsWith('saisons|') && d.accprc.endsWith(H.saisonCourante())) p.saisons = p.saisons.map(s => s === H.saisonCourante() ? 'courante' : s); }
    H.ecrire('profils/' + p.id, p); H.render(); return true; }
  return false;
}
// envoi du formulaire de demande (côté personne)
export async function envoyerDemande(auto) {
  const p = auto ? auto.prenom : document.querySelector('#dm-p')?.value.trim(), n = auto ? auto.nom : document.querySelector('#dm-n')?.value.trim(), m = auto ? auto.message : document.querySelector('#dm-m')?.value.trim();
  if (!p || !n) { H.toast('Indiquez votre prénom et votre nom'); return; }
  const email = (H.user()?.email || '').toLowerCase(); let inv = ''; try { inv = (localStorage.getItem('bbco-inv') || '').replace(/[^a-z0-9]/gi, ''); } catch (e) { }
  // longueurs limitées comme dans firestore.rules (prénom et nom 120 caractères, message 1000)
  try { await H.ecrireDemande(email, { email, prenom: String(p).slice(0, 120), nom: String(n).slice(0, 120), message: (String(m || '').slice(0, 900) + (inv ? ` [inv:${inv.slice(0, 40)}]` : '')).trim(), le: new Date().toISOString() }); try { localStorage.removeItem('bbco-qui'); localStorage.removeItem('bbco-inv'); } catch (e) { } H.toast('Demande envoyée'); }
  catch (e) { H.toast('Envoi impossible : ' + (e.code || e.message)); }
}
