// Suivi VFC : note d'information et accord à signer par le joueur (propriétaire seul).
// Aucun nom n'est écrit ici (dépôt public) : les cases à compléter sont gardées dans la base, dans les réglages VFC de la saison.
// Dans les textes : **gras**, ⟦case à compléter⟧.
export const CHAMPS = [
  ['resp', 'Responsable du suivi (vous)', 'nom et fonction du responsable du suivi'],
  ['coach', 'Coach qui consulte les résultats', 'nom du coach'],
  ['pres', 'Président ou présidente du club', 'nom du président ou de la présidente'],
  ['adr', 'Adresse du club', 'adresse du club'],
  ['contact', 'Contact pour les joueurs', 'nom, téléphone, e-mail'],
  ['dpo', 'Délégué à la protection des données (s’il y en a un)', ''],
  ['kub', 'Version de Kubios', 'version utilisée'],
  ['fin', 'Données effacées au plus tard le', 'date, par exemple 31/07/2027'],
  ['delai', 'Délai d’effacement après un retrait', 'délai, un mois au plus'],
  ['hors', 'Transferts hors d’Europe (réponse du club)', 'transferts hors d’Europe et garanties : à confirmer par le club']];
const OBLIG = CHAMPS.filter(c => c[2]);
const net = v => String(v ?? '').replace(/[⟦⟧*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
export const manque = a => OBLIG.filter(([k]) => !net(a?.[k])).length;

// le texte : une liste de blocs, utilisée à la fois pour l'écran et pour le PDF
export function texte(a, saison) {
  const v = k => net(a?.[k]) || `⟦${CHAMPS.find(c => c[0] === k)[2]}⟧`, point = s => /[.!?]$/.test(s) ? s : s + '.';
  return [
    { t: 'h1', x: 'Suivi VFC NM3 : information et accord du joueur' },
    { t: 'h2', x: '1. Note d’information' },
    { t: 'p', x: 'Le club vous propose de suivre votre récupération grâce à une mesure du cœur, chaque matin au réveil. Vous êtes libre d’accepter ou de refuser. Un refus n’a aucune conséquence sur votre place dans l’équipe, votre temps de jeu ou votre relation avec le staff.' },
    { t: 'h3', x: 'À quoi ça sert' },
    { t: 'p', x: 'La variabilité de la fréquence cardiaque (VFC) aide à repérer la fatigue. Le staff s’en sert pour adapter l’entraînement et prévenir le surmenage. L’application signale une baisse par une couleur, mais c’est toujours le staff qui décide. Si vous participez, vos résultats peuvent donc conduire à alléger une séance ou à moduler votre temps de jeu. Ce n’est pas un examen médical et cela ne remplace pas l’avis d’un médecin.' },
    { t: 'h3', x: 'Ce que vous faites' },
    { t: 'p', x: 'Au réveil, allongé au calme, vous portez une ceinture Polar H10 pendant 5 minutes, en respirant 5 secondes à l’inspiration et 5 secondes à l’expiration. Vous envoyez ensuite le fichier par mail. Vous n’êtes mesuré à aucun autre moment.' },
    { t: 'h3', x: 'Ce qui est enregistré' },
    { t: 'ul', x: ['Votre prénom, votre nom et la date de chaque mesure.', 'Les indices de VFC : RMSSD, SDNN, pNN50, LF et HF.', 'Votre fréquence cardiaque de repos et la part de battements corrigés par le logiciel.', 'Si une mesure est écartée, la raison (endormissement, capteur mal placé…).', 'Vos minutes de jeu, affichées à côté de vos résultats.'] },
    { t: 'p', x: 'Ce sont des données de santé : la loi les protège plus que les autres.' },
    { t: 'h3', x: 'Qui les voit' },
    { t: 'tab', c: [.36, .64], x: [['Personne', 'Ce qu’elle voit'], [v('resp'), 'Tout. Cette personne est la seule à saisir et à modifier.'], [`${v('coach')}, coach`, 'RMSSD, fréquence cardiaque, battements corrigés, mesures écartées (avec la raison) et courbes, en lecture seule, si vous l’acceptez.'], ['Vous', 'Vos résultats, sur simple demande.']] },
    { t: 'p', x: 'Vos données ne sont ni vendues, ni publiées, ni transmises à un autre club, à un agent ou à un sponsor.' },
    { t: 'h3', x: 'Où elles sont gardées, et combien de temps' },
    { t: 'p', x: `Le fichier est analysé avec le logiciel Kubios (${v('kub')}), puis les résultats sont enregistrés dans l’application de statistiques du club. Chaque personne autorisée s’y connecte avec son propre compte. Les données sont hébergées en Europe par le service Firebase, de la société américaine Google. ${point(v('hors'))}` },
    { t: 'p', x: `Elles sont effacées au plus tard le ${v('fin')}, ou avant si vous le demandez. Cela comprend les mails, les fichiers et les sauvegardes.` },
    { t: 'h3', x: 'Vos droits' },
    { t: 'ul', x: ['Changer d’avis à tout moment, sans donner de raison.', 'Voir vos données, en recevoir une copie, les faire corriger ou les faire effacer.', 'Demander que leur utilisation soit limitée.', 'Déposer une réclamation auprès de la CNIL (cnil.fr).'] },
    { t: 'h3', x: 'Qui est responsable' },
    { t: 'p', x: `Le responsable est le Beauvais Basket Club Oise, ${v('adr')}, représenté par ${v('pres')}. L’utilisation de vos données repose sur votre accord explicite (articles 6.1.a et 9.2.a du RGPD). Pour toute question ou demande : ${point(v('contact'))}${net(a?.dpo) ? ` Délégué à la protection des données : ${point(net(a.dpo))}` : ''}` },
    { t: 'h2', x: '2. Accord du joueur', page: true },
    { t: 'p', x: 'J’ai lu la note d’information et j’ai pu poser mes questions. Je sais que je suis libre de refuser et que je peux changer d’avis à tout moment.' },
    { t: 'tab', c: [.72, .28], x: [['Entourez votre réponse sur chaque ligne', 'Réponse'], ['J’accepte que le club recueille et utilise mes données de VFC pour suivre ma récupération et adapter mon entraînement, comme expliqué dans la note.', 'OUI / NON'], [`J’accepte que ${v('coach')}, coach, consulte ces résultats, sans les indices SDNN, pNN50, LF et HF.`, 'OUI / NON']] },
    { t: 'p', x: `Cet accord vaut pour la saison ${saison}. Un nouvel accord sera demandé pour toute autre saison ou toute autre utilisation.` },
    { t: 'tab', c: [.24, .38, .38], h: [0, 70, 70, 190], x: [['', 'Joueur', 'Pour le club'], ['Nom et prénom', '', ''], ['Date', '', ''], ['Signature', '', '']] },
    { t: 'p', x: 'Si le joueur est mineur, nom et signature d’un parent :', apres: 130 },
    { t: 'p', x: 'Fait en deux exemplaires : un pour le joueur, un pour le club.' },
    { t: 'h2', x: '3. Si vous changez d’avis' },
    { t: 'p', x: `Un simple message à ${v('contact')} suffit, par exemple :` },
    { t: 'q', x: 'Je retire mon accord pour le suivi VFC. Merci d’effacer mes données et de me le confirmer.' },
    { t: 'p', x: `Les mesures s’arrêtent aussitôt et vos données sont effacées sous ${v('delai')}. L’utilisation faite avant votre message reste valable. Ce choix n’a aucune conséquence sur votre place dans l’équipe.` }];
}

// ---------- écran ----------
export function html(a, saison, esc) {
  const m = s => esc(s).replace(/⟦(.*?)⟧/g, '<mark>[$1]</mark>');
  return texte(a, saison).map(b => b.t === 'ul' ? `<ul>${b.x.map(x => `<li>${m(x)}</li>`).join('')}</ul>`
    : b.t === 'tab' ? `<table>${`<colgroup>${b.c.map(c => `<col style="width:${Math.round(c * 100)}%">`).join('')}</colgroup>`}${b.x.map((r, i) => `<tr>${r.map(c => i ? `<td>${m(c)}</td>` : `<th>${m(c)}</th>`).join('')}</tr>`).join('')}</table>`
    : b.t === 'q' ? `<blockquote>${m(b.x)}</blockquote>` : `<${b.t}>${m(b.x)}</${b.t}>`).join('');
}

// ---------- PDF : pages A4 dessinées (200 points par pouce, texte de 11 pt) ----------
export async function pages(a, saison) {
  await Promise.all(['400 30px Sans', '700 30px Sans', '400 60px Cond'].map(f => document.fonts.load(f, 'Aé')));
  const W = 1654, HT = 2339, M = 165, BAS = HT - 150, L = W - 2 * M, P = []; let cv, g, y;
  const page = () => { cv = document.createElement('canvas'); cv.width = W; cv.height = HT; g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, HT); g.fillStyle = '#b5121b'; g.fillRect(0, 0, W, 22); g.textBaseline = 'alphabetic'; P.push(cv); y = 130; };
  const F = { h1: ['400 58px Cond', 68, '#141414'], h2: ['400 46px Cond', 56, '#b5121b'], h3: ['700 32px Sans', 42, '#141414'], p: ['400 30.5px Sans', 42, '#141414'], th: ['700 28px Sans', 38, '#fff'], td: ['400 29px Sans', 39, '#141414'] };
  const plat = s => s.replace(/⟦(.*?)⟧/g, '[$1]');
  const lignes = (s, k, l) => { g.font = F[k][0]; const R = []; let c = ''; for (const mot of plat(s).split(' ')) { const e = c ? c + ' ' + mot : mot; if (c && g.measureText(e).width > l) { R.push(c); c = mot; } else c = e; } R.push(c); return R; };
  const ecrire = (T, k, x) => { g.font = F[k][0]; g.fillStyle = F[k][2]; for (const t of T) { g.fillText(t, x, y + F[k][1] * .74); y += F[k][1]; } };
  const place = h => { if (y + h > BAS) page(); };
  page();
  const B = texte(a, saison);
  B.forEach((b, i) => {
    if (b.page) page();
    if (b.t === 'ul') { for (const x of b.x) { const T = lignes(x, 'p', L - 40); place(T.length * 42); g.fillStyle = '#b5121b'; g.beginPath(); g.arc(M + 12, y + 21, 5, 0, 7); g.fill(); ecrire(T, 'p', M + 40); y += 6; } y += 14; return; }
    if (b.t === 'tab') {
      b.x.forEach((r, n) => { const k = n ? 'td' : 'th', C = r.map((c, q) => lignes(c, k, b.c[q] * L - 32)), h = Math.max(b.h?.[n] || 0, Math.max(...C.map(c => c.length)) * F[k][1] + 26); place(h + (n ? 0 : 120));
        const y0 = y; let x = M; if (!n) { g.fillStyle = '#141414'; g.fillRect(M, y0, L, h); }
        C.forEach((T, q) => { y = y0 + 12; ecrire(T, k, x + 16); g.strokeStyle = '#8a7f7f'; g.lineWidth = 2; g.strokeRect(x, y0, b.c[q] * L, h); x += b.c[q] * L; }); y = y0 + h; });
      y += 28; return; }
    if (b.t === 'q') { const T = lignes(b.x, 'p', L - 70), h = T.length * 42 + 24; place(h); g.fillStyle = '#f3efef'; g.fillRect(M, y, L, h); g.fillStyle = '#b5121b'; g.fillRect(M, y, 8, h); y += 12; ecrire(T, 'p', M + 36); y += 32; return; }
    const T = lignes(b.x, b.t, L), titre = b.t[0] === 'h'; if (titre && b.t !== 'h1' && y > 140) y += b.t === 'h2' ? 26 : 8;
    // un titre ne reste jamais seul en bas de page
    const s = B[i + 1], suite = titre && s ? (s.t === 'tab' ? 190 : s.t === 'ul' ? 90 : Math.min(3, lignes(s.x, s.t, L).length) * 42) : 0;
    place(T.length * F[b.t][1] + suite); ecrire(T, b.t, M); y += b.t === 'h1' ? 14 : b.t === 'h2' ? 12 : b.t === 'h3' ? (s?.t === 'tab' ? 12 : 4) : 18; y += b.apres || 0; });
  P.forEach((c, i) => { const q = c.getContext('2d'); q.font = '400 23px Sans'; q.fillStyle = '#6b6262'; q.fillText(`Beauvais Basket Club Oise · Suivi VFC NM3 · Saison ${saison}`, M, HT - 80); const t = `Page ${i + 1} sur ${P.length}`; q.fillText(t, W - M - q.measureText(t).width, HT - 80); });
  return P;
}
