// ===== NM3 : carte des paniers, d'après le PDF e-Marque « positiontir » (positions de tirs réussis) =====
// Le PDF ne contient que les tirs RÉUSSIS : pas de tentatives, donc pas de pourcentage par zone. Les croix sont posées à la main par la table de marque.
// Données gardées dans le match : m.tirs = { le, j: { idJoueur: [x, y, x, y…] }, adv: [x, y…] }, x et y en millièmes du demi-terrain (15 m × 14 m, panier en haut).

// ---------- lecture d'une page du PDF ----------
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
// images de la page (terrains et croix) : { x0, y0, x1, y1 } en points, y vers le bas comme les mots
function images(ol, OPS, H = 842) {
  let T = [1, 0, 0, 1, 0, 0]; const pile = [], out = [];
  ol.fnArray.forEach((f, i) => { const a = ol.argsArray[i];
    if (f === OPS.save) pile.push(T); else if (f === OPS.restore) T = pile.pop() || T; else if (f === OPS.transform) T = mul(T, a);
    else if (f === OPS.paintImageXObject) { const X = [T[4], T[4] + T[0]], Y = [H - T[5], H - T[5] - T[3]]; out.push({ x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }); } });
  return out;
}
// un bloc par terrain : titre (« NOM P. - CLUB (A) » ou « ÉQUIPE CLUB (A) ») et positions des paniers
export function lirePage(ol, OPS, rows, H) {
  const I = images(ol, OPS, H), mots = rows.flatMap(r => r.w.map(w => ({ t: w.text, x: w.bb[0], x1: w.bb[2], y: (w.bb[1] + w.bb[3]) / 2 })));
  return I.filter(i => i.x1 - i.x0 > 200 && i.y1 - i.y0 > 180).sort((a, b) => a.y0 - b.y0).map(c => { const W = c.x1 - c.x0, h = c.y1 - c.y0;
    const titre = mots.filter(m => m.y < c.y0 + 1 && m.y > c.y0 - 13 && m.x < c.x1).sort((a, b) => a.x - b.x).map(m => m.t).join(' ');
    const n = +(mots.find(m => /^\d+$/.test(m.t) && m.x > c.x1 - 26 && m.x1 < c.x1 + 2 && m.y > c.y1 - 14 && m.y < c.y1 + 2)?.t ?? NaN), pos = [];
    for (const i of I) { if (i.x1 - i.x0 > 12) continue; const x = (i.x0 + i.x1) / 2, y = (i.y0 + i.y1) / 2; if (x > c.x0 - 6 && x < c.x1 + 2 && y > c.y0 - 6 && y < c.y1 + 6) pos.push(Math.round(1000 * (x - c.x0) / W), Math.round(1000 * (y - c.y0) / h)); }
    return { titre, n, pos }; });
}
export const enTete = rows => { const t = rows.flatMap(r => r.w.map(w => w.text)); return { ok: /POSITIONS?\s*DE\s*TIRS/i.test(t.join(' ')), date: (t.join(' ').match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/) || [''])[0] }; };

// ---------- zones ----------
export const ZONES = ['Au cercle', 'Raquette', 'Mi-distance', 'Angle gauche', 'Aile gauche', 'Axe', 'Aile droite', 'Angle droit'];
const metres = (x, y) => [x * .015 - 7.5, y * .014], PY = 1.575;
export const trois = (x, y) => { const [X, Y] = metres(x, y); return Y <= 2.99 ? Math.abs(X) >= 6.6 : Math.hypot(X, Y - PY) >= 6.75; };
export function zone(x, y) { const [X, Y] = metres(x, y);
  if (trois(x, y)) { if (Y <= 2.99) return X < 0 ? 'Angle gauche' : 'Angle droit'; const a = Math.atan2(X, Y - PY) * 180 / Math.PI; return Math.abs(a) < 25 ? 'Axe' : X < 0 ? 'Aile gauche' : 'Aile droite'; }
  return Math.hypot(X, Y - PY) <= 1.5 ? 'Au cercle' : Math.abs(X) <= 2.45 && Y <= 5.8 ? 'Raquette' : 'Mi-distance'; }

// ---------- données d'un ou plusieurs matchs ----------
const liste = L => { const o = []; if (Array.isArray(L)) for (let i = 0; i + 1 < L.length; i += 2) { const x = +L[i], y = +L[i + 1]; if (Number.isFinite(x) && Number.isFinite(y)) o.push([x, y]); } return o; };
export const aCarte = m => !!m?.tirs?.j && typeof m.tirs.j === 'object';
export const paniers = (ms, id) => ms.filter(aCarte).flatMap(m => id ? liste(m.tirs.j[id]) : Object.values(m.tirs.j).flatMap(liste));

// ---------- dessin ----------
const HAUT = 10.2, sombre = () => document.documentElement.classList.contains('sombre');
const LIGNES = (() => { const g = Math.asin((2.99 - PY) / 6.75), xa = 6.75 * Math.cos(g); return `<rect x=".03" y=".03" width="14.94" height="${HAUT - .06}"/><rect x="5.05" y=".03" width="4.9" height="5.77"/><path d="M5.7 5.8a1.8 1.8 0 0 0 3.6 0M.9 .03V2.99L${(7.5 - xa).toFixed(3)} 2.99A6.75 6.75 0 0 0 ${(7.5 + xa).toFixed(3)} 2.99L14.1 2.99V.03M6.6 1.2h1.8M6.25 1.575a1.25 1.25 0 0 0 2.5 0"/><circle cx="7.5" cy="1.575" r=".225"/>`; })();
const memo = new Map();
// carte de chaleur : chaque panier « chauffe » le terrain autour de lui ; la couleur la plus forte = l'endroit où il y en a le plus sur CETTE carte
function chaleur(L) {
  const S = sombre(), cle = (S ? 's' : 'c') + L.join(';'); if (memo.has(cle)) return memo.get(cle);
  const n = 120, m = Math.round(n * HAUT / 15), D = new Float64Array(n * m), sig = L.length > 150 ? .62 : .75, k = 1 / (2 * sig * sig), P = L.map(([x, y]) => [x * .015, y * .014]); let mx = 0;
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const X = (j + .5) * 15 / n, Y = (i + .5) * 15 / n; let s = 0; for (const [a, b] of P) { const d = (X - a) ** 2 + (Y - b) ** 2; if (d < 9) s += Math.exp(-d * k); } D[i * n + j] = s; if (s > mx) mx = s; }
  const R = S ? [[70, 12, 16], [140, 16, 24], [226, 60, 62], [255, 196, 170]] : [[253, 236, 235], [240, 162, 157], [181, 18, 27], [92, 6, 11]], cv = document.createElement('canvas'); cv.width = n; cv.height = m;
  const c = cv.getContext('2d'), I = c.createImageData(n, m);
  if (mx) for (let i = 0; i < n * m; i++) { const v = Math.pow(D[i] / mx, .55), t = Math.min(2.999, v * 3), a = Math.floor(t), f = t - a; for (let u = 0; u < 3; u++) I.data[4 * i + u] = R[a][u] + (R[a + 1][u] - R[a][u]) * f; I.data[4 * i + 3] = Math.min(255, v * 816); }
  c.putImageData(I, 0, 0); const u = cv.toDataURL(); if (memo.size > 40) memo.clear(); memo.set(cle, u); return u;
}
export function terrain(L, points) {
  return `<svg class="ct" viewBox="0 0 15 ${HAUT}" role="img" aria-label="Demi-terrain, ${L.length} paniers"><rect class="f" width="15" height="${HAUT}"/>${points || !L.length ? '' : `<image href="${chaleur(L)}" width="15" height="${HAUT}" preserveAspectRatio="none"/>`}<g class="l">${LIGNES}</g>${points ? L.map(([x, y]) => `<circle class="p${trois(x, y) ? 3 : 2}" cx="${(x * .015).toFixed(2)}" cy="${Math.min(y * .014, HAUT - .2).toFixed(2)}" r=".2"/>`).join('') : ''}</svg>`; }
export const legende = points => points ? '<div class="ct-l"><i class="p2"></i>2 pts<i class="p3"></i>3 pts</div>' : '<div class="ct-l">peu<u></u>beaucoup</div>';
export function tableZones(L) { const pts = Q => Q.reduce((s, [x, y]) => s + (trois(x, y) ? 3 : 2), 0);
  return `<table class="ct-z"><thead><tr><th>Zone</th><th>Paniers</th><th>Part</th><th>Points</th></tr></thead><tbody>${ZONES.map(z => { const Q = L.filter(([x, y]) => zone(x, y) === z); return `<tr class="${Q.length ? '' : 'z'}"><td>${z}</td><td>${Q.length}</td><td>${L.length ? Math.round(100 * Q.length / L.length) + ' %' : '–'}</td><td>${pts(Q)}</td></tr>`; }).join('')}</tbody></table>`; }
