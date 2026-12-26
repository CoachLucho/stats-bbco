import { extremes, pctMin } from './outils.js';
import { MODE } from './stats.js';
// Visuels à télécharger : fiches Team / Player Stats (1600 x 2000) et feuille de match (1920 x 1080)
const RED = '#b5121b', DARK = '#8b0d17', BROWN = '#5B3423', NOIR = '#141414', GRIS = '#f4f0f0', BORD = '#e2d8d8';
const CO = '"Cond", "Roboto Condensed", Arial Narrow, sans-serif', SA = '"Sans", Arial, sans-serif', NA = '"Narrow", "Arial Narrow", sans-serif';
export const W = 1600, H = 2000, MW = 1920, MH = 1080;
// valeur inconnue : « – » (jamais « null », « NaN » ou 0) ; virgule décimale comme dans l'appli
const f1 = x => (x == null || isNaN(x)) ? '–' : (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
const f2 = x => (x == null || isNaN(x)) ? '–' : x.toFixed(2).replace('.', ',');
const pc = (m, a) => a && m != null ? Math.round(100 * m / a) + '%' : '–';
const nz = v => v == null || (typeof v === 'number' && isNaN(v)) ? '–' : String(v);
const somme = (...v) => v.some(x => x == null || isNaN(x)) ? null : v.reduce((a, b) => a + b, 0);
// tirs « réussis/tentés » ; tentatives inconnues (match sans CSV) : les réussis seuls, sans « /null »
const frac = (m, a) => a == null ? nz(m) : `${nz(m)}/${a}`;
export const mmss = s => { if (s == null) return '–'; const t = Math.round(s); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function txt(c, s, x, y, font, color, align = 'center', max, sp = 0) {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.letterSpacing = sp + 'px';
  if (max) { let size = +(/(\d+)px/.exec(font) || [0, 40])[1]; while (c.measureText(s).width > max && size > 14) { size -= 2; c.font = font.replace(/\d+px/, size + 'px'); } }
  c.fillText(s, x, y); c.letterSpacing = '0px';
}
function fit(c, img, x, y, w, h) { if (!img) return; const r = Math.min(w / img.width, h / img.height); const iw = img.width * r, ih = img.height * r; c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
function cover(c, img, x, y, w, h, rad) {
  c.save(); rr(c, x, y, w, h, rad); c.clip();
  if (img) { const r = Math.max(w / img.width, h / img.height); const iw = img.width * r, ih = img.height * r; c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2.6, iw, ih); }
  else { c.fillStyle = '#efe4e1'; c.fillRect(x, y, w, h); txt(c, 'PHOTO', x + w / 2, y + h / 2 + 20, `60px ${CO}`, '#cbb6ae'); }
  c.restore();
}
function rond(c, img, cx, cy, r) {
  c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.restore();
  // logo agrandi au maximum dans le rond (les coins blancs de l'image sont rognés par le cercle)
  c.save(); c.beginPath(); c.arc(cx, cy, r * .98, 0, 7); c.clip(); fit(c, img, cx - r * .75, cy - r * .84, r * 1.5, r * 1.7); c.restore();
}
const px = (k, n) => Math.round(n * k) + 'px';
function cellVal(c, k, cx, y, v, big, small, smallFirst) {
  const w = 235 * k;
  txt(c, v, cx, y + 140, `${px(k, 110)} ${CO}`, RED, 'center', w);
  if (smallFirst) { if (small) txt(c, small, cx, y + 200, `bold ${px(k, 30)} ${SA}`, BROWN, 'center', w, 2); txt(c, big, cx, y + 262, `${px(k, 76)} ${CO}`, NOIR, 'center', w); }
  else { txt(c, big, cx, y + 215, `${px(k, 76)} ${CO}`, NOIR, 'center', w); if (small) small.split('\n').forEach((l, i) => txt(c, l, cx, y + 258 + i * 34, `bold ${px(k, 28)} ${SA}`, BROWN, 'center', w, 2)); }
}
function cellFrac(c, k, cx, y, m, a, label) {
  txt(c, f1(m), cx - 30 * k, y + 70, `${px(k, 52)} ${CO}`, DARK, 'right');
  c.strokeStyle = NOIR; c.lineWidth = 5 * k; c.beginPath(); c.moveTo(cx - 60 * k, y + 125); c.lineTo(cx + 10 * k, y + 45); c.stroke();
  txt(c, f1(a), cx + 5 * k, y + 115, `${px(k, 52)} ${CO}`, DARK, 'left');
  txt(c, pc(m, a), cx, y + 205, `${px(k, 100)} ${CO}`, RED, 'center', 230 * k);
  txt(c, label, cx, y + 280, `${px(k, 72)} ${CO}`, NOIR, 'center', 235 * k);
}
function cellRB(c, k, cx, y, off, def, offPct, defPct) {
  txt(c, 'OFF' + (offPct != null ? ' ' + Math.round(offPct * 100) + '%' : ''), cx, y + 48, `bold ${px(k, 34)} ${SA}`, BROWN, 'center', 230 * k, 1);
  txt(c, f1(off), cx, y + 120, `${px(k, 84)} ${CO}`, RED);
  txt(c, 'DEF' + (defPct != null ? ' ' + Math.round(defPct * 100) + '%' : ''), cx, y + 168, `bold ${px(k, 34)} ${SA}`, BROWN, 'center', 230 * k, 1);
  txt(c, f1(def), cx, y + 240, `${px(k, 84)} ${CO}`, RED);
  txt(c, 'RB', cx, y + 292, `${px(k, 60)} ${CO}`, NOIR);
}
function cellBGPB(c, k, cx, y, bg, pb) {
  txt(c, f1(bg), cx, y + 85, `${px(k, 84)} ${CO}`, RED); txt(c, 'BG', cx, y + 148, `${px(k, 60)} ${CO}`, NOIR);
  txt(c, f1(pb), cx, y + 232, `${px(k, 84)} ${CO}`, RED); txt(c, 'TO', cx, y + 292, `${px(k, 60)} ${CO}`, NOIR);
}
// flèche de progression (vs la phase précédente) : sens = la valeur monte ou baisse, couleur = mieux (vert) ou moins bien (rouge)
const VERT = '#1d8a4a', ROUGE = '#c62828';
function fleche(c, x, y, s, haut, coul) { c.fillStyle = coul; c.beginPath(); if (haut) { c.moveTo(x, y - s); c.lineTo(x + s, y + s * .8); c.lineTo(x - s, y + s * .8); } else { c.moveTo(x, y + s); c.lineTo(x + s, y - s * .8); c.lineTo(x - s, y - s * .8); } c.closePath(); c.fill(); }
function marqueProg(c, v, x, y, k) { if (!v) return; if (!v.bon) { c.fillStyle = '#b8b0b0'; c.fillRect(x - 13 * k, y - 3, 26 * k, 7); return; } fleche(c, x, y, 15 * k, v.p > 0, v.bon > 0 ? VERT : ROUGE); }
// petite légende : flèche verte = amélioration, flèche rouge = régression par rapport à la phase précédente
function legendeProg(c, x, y, ref, court) {
  c.save(); c.font = `bold 22px ${SA}`; c.textBaseline = 'middle'; c.textAlign = 'left';
  const t1 = 'AMÉLIORATION', t2 = 'RÉGRESSION', t3 = 'PAR RAPPORT À LA ' + ref.toUpperCase();
  const w1 = c.measureText(t1).width, w2 = c.measureText(t2).width, w3 = c.measureText(t3).width, wa = 28 + w1 + 22 + 28 + w2;
  const w = 44 + (court ? Math.max(wa, w3) : wa + 18 + w3), h = court ? 74 : 42, y0 = court ? y - 37 : y - 21;
  c.fillStyle = '#fff'; rr(c, x, y0, w, h, 21); c.fill(); c.strokeStyle = BORD; c.lineWidth = 3; c.stroke();
  const ya = court ? y - 15 : y; let xx = x + 22;
  fleche(c, xx + 10, ya, 10, true, VERT); xx += 28; c.fillStyle = VERT; c.fillText(t1, xx, ya + 1); xx += w1 + 22;
  fleche(c, xx + 10, ya, 10, false, ROUGE); xx += 28; c.fillStyle = ROUGE; c.fillText(t2, xx, ya + 1); xx += w2 + 18;
  c.fillStyle = BROWN; if (court) c.fillText(t3, x + 22, y + 18); else c.fillText(t3, xx, y + 1); c.restore();
}
// légende en bloc (fiche joueur, à côté du logo de la Ligue) : une ligne par flèche, puis la phase de référence
function legendeBloc(c, x, y, ref) {
  c.save(); c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `bold 26px ${SA}`;
  fleche(c, x + 12, y, 12, true, VERT); c.fillStyle = VERT; c.fillText('AMÉLIORATION', x + 34, y + 1);
  fleche(c, x + 12, y + 46, 12, false, ROUGE); c.fillStyle = ROUGE; c.fillText('RÉGRESSION', x + 34, y + 47);
  c.font = `bold 21px ${SA}`; c.fillStyle = BROWN; c.fillText('PAR RAPPORT', x, y + 94, 265); c.fillText('À LA ' + ref.toUpperCase(), x, y + 122, 265); c.restore();
}
function grid(c, x0, x1, cols, cells, prog) {
  const ys = [915, 1222, 1530], cw = (x1 - x0) / cols, k = Math.min(1, cw / 250);
  c.strokeStyle = BORD; c.lineWidth = 4;
  for (let i = 1; i < cols; i++) { c.beginPath(); c.moveTo(x0 + i * cw, 925); c.lineTo(x0 + i * cw, 1825); c.stroke(); }
  for (const y of [1220, 1527]) { c.beginPath(); c.moveTo(x0 + 15, y); c.lineTo(x1 - 15, y); c.stroke(); }
  cells.forEach((cell, ix) => {
    const cx = x0 + cw * (ix % cols) + cw / 2, y = ys[Math.floor(ix / cols)];
    if (!cell) return; const [t, ...a] = cell;
    if (t === 'v') cellVal(c, k, cx, y, ...a); else if (t === 'f') cellFrac(c, k, cx, y, ...a); else if (t === 'rb') cellRB(c, k, cx, y, ...a); else if (t === 'bp') cellBGPB(c, k, cx, y, ...a);
    const v = prog?.[ix], xf = cx + cw / 2 - 8 - 16 * k;
    if (Array.isArray(v)) v.forEach((u, j) => marqueProg(c, u, xf, y + 42 + j * 150, k)); else marqueProg(c, v, xf, y + 46, k);
  });
}
// ---- décorations des fiches : trames de points, griffes, titre ombré (dans l'esprit des fiches Canva du club)
// trame de points : les points rétrécissent dans le sens indiqué (dx, dy : -1, 0 ou 1)
function trame(c, x, y, cols, rows, pas, r, dx, dy, alpha = .9) {
  c.save(); c.fillStyle = '#fff';
  for (let i = 0; i < cols; i++) for (let k = 0; k < rows; k++) {
    const fx = dx ? (dx > 0 ? i / (cols - 1 || 1) : 1 - i / (cols - 1 || 1)) : 0, fy = dy ? (dy > 0 ? k / (rows - 1 || 1) : 1 - k / (rows - 1 || 1)) : 0;
    const rr_ = r * (1 - .78 * Math.max(fx, fy)); if (rr_ < 1.2) continue;
    c.globalAlpha = alpha * (1 - .45 * Math.max(fx, fy)); c.beginPath(); c.arc(x + i * pas, y + k * pas, rr_, 0, 2 * Math.PI); c.fill();
  }
  c.restore();
}
// griffes reprises du bandeau de l'appli (img/entete.svg) : trois entailles sombres et translucides
const GRIFFES = ["M339.6 141.0 L342.0 139.1 L344.2 137.0 L346.4 135.0 L349.4 133.4 L350.7 130.8 L353.3 129.0 L355.6 127.0 L358.0 125.1 L359.5 122.7 L361.7 120.6 L363.5 118.4 L364.8 115.8 L366.6 113.5 L369.0 111.6 L370.2 109.0 L372.6 107.1 L374.3 104.7 L375.6 102.2 L379.5 101.1 L379.3 97.6 L382.4 96.2 L381.8 92.5 L382.6 89.6 L383.8 87.0 L385.2 84.5 L386.3 81.8 L387.9 79.4 L390.9 77.9 L392.1 75.3 L391.8 71.8 L391.9 68.5 L392.3 65.4 L393.1 62.6 L393.9 59.7 L395.0 57.1 L396.6 54.6 L395.9 50.9 L396.4 47.9 L396.9 44.9 L397.0 41.6 L397.0 41.6 L395.1 43.9 L393.6 46.3 L392.2 48.8 L390.8 51.3 L389.6 53.9 L388.1 56.4 L386.8 59.0 L384.4 60.9 L383.7 63.8 L383.2 66.8 L381.5 69.1 L380.3 71.8 L379.2 74.4 L376.6 76.3 L376.9 79.7 L375.6 82.3 L374.1 84.7 L372.1 86.9 L371.6 89.9 L369.3 91.9 L368.3 94.6 L367.3 97.4 L365.7 99.7 L364.5 102.4 L361.6 104.0 L361.2 107.1 L360.0 109.7 L358.4 112.1 L357.0 114.6 L355.4 117.0 L353.3 119.1 L351.5 121.4 L350.6 124.2 L348.6 126.4 L346.9 128.6 L345.5 131.1 L344.2 133.7 L342.6 136.1 L341.0 138.5 L339.6 141.0Z", "M361.5 145.0 L364.5 142.6 L367.2 140.1 L369.9 137.5 L372.7 135.0 L375.6 132.6 L377.9 129.7 L380.5 127.1 L383.0 124.4 L385.5 121.8 L388.0 119.1 L391.4 116.9 L395.2 115.0 L395.0 110.8 L397.5 108.1 L402.2 106.7 L402.1 102.5 L404.9 100.0 L408.8 98.2 L408.4 93.8 L410.4 90.9 L411.4 87.3 L413.7 84.5 L415.1 81.2 L416.8 78.1 L418.7 75.1 L421.1 72.3 L424.3 70.1 L423.6 65.5 L423.5 61.4 L426.2 58.8 L426.0 54.6 L427.9 51.5 L428.5 47.8 L430.0 44.5 L429.9 40.4 L432.2 37.5 L431.5 33.0 L432.2 29.3 L432.7 25.5 L432.9 21.5 L432.9 21.5 L430.6 24.3 L428.7 27.3 L427.0 30.4 L424.4 33.1 L422.2 35.9 L422.1 39.9 L420.0 42.9 L418.6 46.2 L417.3 49.6 L415.3 52.5 L412.6 55.1 L412.6 59.2 L409.0 61.2 L409.2 65.4 L407.7 68.7 L406.3 72.0 L403.9 74.8 L403.0 78.4 L401.4 81.5 L399.4 84.5 L397.9 87.8 L394.9 90.1 L394.2 93.9 L390.8 96.0 L390.8 100.1 L388.7 103.1 L385.6 105.4 L383.6 108.3 L383.2 112.2 L380.1 114.6 L378.7 117.8 L377.4 121.2 L375.4 124.2 L372.9 126.9 L371.2 130.0 L369.3 133.0 L367.3 136.0 L365.3 138.9 L363.3 141.9 L361.5 145.0Z", "M379.7 155.5 L382.4 153.3 L384.9 150.9 L387.4 148.5 L389.8 146.1 L392.5 143.9 L394.8 141.4 L396.9 138.9 L399.5 136.6 L401.6 134.0 L403.8 131.4 L406.9 129.4 L408.2 126.3 L411.5 124.5 L413.5 121.8 L414.6 118.6 L417.7 116.7 L419.0 113.6 L420.2 110.5 L423.1 108.4 L423.9 105.0 L425.3 102.1 L426.9 99.2 L429.0 96.6 L430.9 93.9 L432.8 91.2 L432.8 87.4 L434.1 84.3 L436.4 81.9 L436.6 78.2 L437.8 75.1 L438.9 71.9 L440.6 69.1 L442.4 66.4 L443.2 63.0 L443.5 59.4 L443.4 55.5 L444.1 52.1 L444.7 48.7 L445.3 45.2 L445.5 41.6 L445.5 41.6 L443.5 44.2 L441.8 47.0 L440.3 49.9 L438.7 52.8 L437.3 55.8 L435.7 58.7 L433.1 61.0 L432.7 64.5 L431.5 67.7 L429.4 70.2 L428.7 73.6 L426.6 76.2 L425.8 79.5 L423.8 82.2 L422.9 85.5 L421.4 88.4 L419.7 91.2 L418.4 94.3 L415.4 96.4 L415.2 100.0 L412.1 102.0 L411.7 105.6 L408.5 107.6 L408.7 111.4 L407.0 114.3 L405.3 117.1 L403.2 119.7 L401.8 122.7 L399.2 124.9 L398.2 128.2 L396.2 130.9 L394.2 133.5 L392.3 136.2 L390.8 139.1 L388.9 141.8 L387.0 144.5 L385.1 147.2 L383.2 149.9 L381.4 152.7 L379.7 155.5Z"].map(d => new Path2D(d)); // repère : x 340-446, y 22-156
function griffes(c, x, y, k = 2.4) {
  const trace = (dx, dy, coul) => { c.save(); c.translate(x + dx, y + dy); c.scale(k, k); c.translate(-340, -22); c.fillStyle = coul; GRIFFES.forEach(p => c.fill(p)); c.restore(); };
  trace(9, 7, BROWN);   // l'« ongle » : la même griffe décalée, en marron
  trace(0, 0, RED);
}
function cadre(c, d, titre) {
  if (d.fond) c.drawImage(d.fond, 0, 0, W, H); else { c.fillStyle = RED; c.fillRect(0, 0, W, H); }
  // trames de points : en haut à gauche, sur le bord droit, en bas à droite
  trame(c, 26, 34, 5, 6, 30, 9, 1, 1); trame(c, 1474, 1010, 4, 9, 30, 8.5, -1, 0); trame(c, 1474, 34, 4, 5, 30, 8, -1, 1, .6);
  c.save(); c.shadowColor = 'rgba(70,0,6,.55)'; c.shadowOffsetX = 9; c.shadowOffsetY = 9;
  txt(c, titre, W / 2, 182, `178px ${CO}`, '#fff', 'center', 1420);
  c.restore();
  c.save(); c.translate(118, 1838); c.rotate(-Math.PI / 2); txt(c, d.periode, 0, 0, `110px ${CO}`, '#fff', 'left', 1000); c.restore();
  c.fillStyle = NOIR; c.fillRect(0, 1868, W, 132);
  txt(c, `${d.e.v}V - ${d.e.d}D`, 1555, 1925, `62px ${CO}`, '#fff', 'right');
  if (d.manque > 0) { // données manquantes : on le dit, sans rien inventer
    c.fillStyle = '#e9bd6c'; rr(c, 690, 1893, 520, 82, 14); c.fill();
    txt(c, '⚠ DONNÉES MANQUANTES', 950, 1928, `bold 30px ${SA}`, NOIR, 'center', 490, 2);
    txt(c, `${d.nImp} MATCH${d.nImp > 1 ? 'S' : ''} IMPORTÉ${d.nImp > 1 ? 'S' : ''} SUR ${d.nJ} JOUÉS`, 950, 1964, `bold 24px ${SA}`, NOIR, 'center', 490, 1);
  }
  txt(c, (d.cfg.equipe || '').toUpperCase(), 1555, 1980, `bold 34px ${SA}`, '#e9bd6c', 'right', 640, 4);
}
function badge(c, s, x, y) { c.font = `bold 34px ${SA}`; c.letterSpacing = '3px'; const w = c.measureText(s).width + 40; c.fillStyle = RED; rr(c, x - w, y - 44, w, 58, 10); c.fill(); txt(c, s, x - 20, y, `bold 34px ${SA}`, '#fff', 'right', 0, 3); return w; }
// « Eff » (Efficiency Rating) quand tous les matchs de la saison ont les passes et les contres, sinon « Éval »
const NOTE = () => MODE.er ? 'Eff' : 'ÉVAL';
function teamCells(e, small) {
  return small ? [
    ['v', f1(e.pts), 'PTS', 'MARQUÉS'], ['v', f1(e.ptsAdv), 'PTS', 'ENCAISSÉS'], ['f', e.avg.lfm, e.avg.lfa, 'LF'],
    ['f', e.avg.m2, e.avg.a2, '2 PTS'], ['f', e.avg.m3, e.avg.a3, '3 PTS'], ['v', f1(e.ev), NOTE()],
    ['rb', e.avg.ro, e.avg.rd, e.roPct, e.rdPct], ['bp', e.avg.bg, e.avg.pb], ['v', f1(e.avg.fp), 'FP']
  ] : [
    ['v', f1(e.pts), 'PTS', 'MARQUÉS'], ['v', f1(e.ptsAdv), 'PTS', 'ENCAISSÉS'], ['v', f1(e.ptsJR), 'PTS', 'ENCAISSÉS SUR\nJEU RAPIDE'], ['v', f2(e.rendOff), 'OFF', 'RENDEMENT', true], ['v', f2(e.rendDef), 'DEF', 'RENDEMENT', true],
    ['f', e.avg.m2, e.avg.a2, '2 PTS'], ['f', e.avg.m3, e.avg.a3, '3 PTS'], ['f', somme(e.avg.m2, e.avg.m3), somme(e.avg.a2, e.avg.a3), 'TOTAL'], ['f', e.avg.lfm, e.avg.lfa, 'LF'], ['v', f1(e.ev), NOTE()],
    ['rb', e.avg.ro, e.avg.rd, e.roPct, e.rdPct], ['v', f1(e.avg.fp), 'FP'], ['bp', e.avg.bg, e.avg.pb], ['v', f2(e.pbPoss), 'TO', 'PAR POSSESSION'], ['v', f2(e.bgPb), 'BG/TO', 'RATIO', true]
  ];
}
const nbm = n => n + ' MATCH' + (n > 1 ? 'S' : '');
export function drawTeam(c, d) {
  const { e, logos, cfg } = d;
  cadre(c, d, 'TEAM STATS');
  c.fillStyle = '#fff'; rr(c, 160, 230, 1280, 1610, 40); c.fill();
  fit(c, logos.u18, 230, 280, 250, 400); fit(c, logos.bbco, 560, 265, 440, 560); fit(c, logos.ligue, 1010, 270, 400, 340);

  txt(c, cfg.categorieEquipe || 'U18', 1215, 770, `120px ${CO}`, RED, 'center', 400);
  badge(c, nbm(d.nJ ?? e.n), 1410, 880);
  grid(c, 190, 1440, 5, teamCells(e, false), d.prog?.eb);
  if (d.prog) legendeProg(c, 205, 880, d.prog.ref);
  txt(c, 'ÉQUIPE', 40, 1968, `86px ${CO}`, '#fff', 'left');
}
export function drawPlayer(c, d) {
  const { j, a, e, logos, photo, cfg } = d;
  cadre(c, d, 'PLAYER STATS');
  c.fillStyle = '#fff'; rr(c, 160, 222, 606, 1618, 40); c.fill(); rr(c, 835, 230, 605, 1610, 40); c.fill();
  cover(c, photo, 160, 222, 608, 610, 40);
  griffes(c, 95, 640, 2.4);
  // logo du club à gauche, logo du championnat en grand à droite ; logo de la Ligue (ou la catégorie) en dessous
  fit(c, logos.bbco, 865, 250, 300, 370); fit(c, logos.u18, 1190, 250, 225, 370);
  // avec les flèches de progression : logo de la Ligue décalé à droite, légende à sa gauche
  const lx = d.prog ? 1150 : 930, lw = d.prog ? 270 : 440;
  if (logos.ligue) fit(c, logos.ligue, lx, 645, lw, 190); else txt(c, cfg.categorie || 'U18', lx + lw / 2, 790, `${d.prog ? 90 : 120}px ${CO}`, RED, 'center', lw + 80);
  if (d.prog) legendeBloc(c, 875, 690, d.prog.ref);
  badge(c, nbm(a.n), 750, 905); badge(c, 'ÉQUIPE · ' + nbm(d.nJ ?? e.n), 1420, 905);
  grid(c, 160, 765, 3, [
    ['v', mmss(a.sec), 'MIN'], ['v', f1(a.pts), 'PTS'], ['f', a.avg.lfm, a.avg.lfa, 'LF'],
    ['f', a.avg.m2, a.avg.a2, '2 PTS'], ['f', a.avg.m3, a.avg.a3, '3 PTS'], ['v', f1(a.ev), NOTE()],
    ['rb', a.avg.ro, a.avg.rd], ['bp', a.avg.bg, a.avg.pb], ['v', f1(a.avg.fp), 'FP']
  ], d.prog?.j);
  grid(c, 835, 1440, 3, teamCells(e, true), d.prog?.es);
  txt(c, '#' + (j.num ?? ''), 40, 1972, `100px ${CO}`, '#fff', 'left');
  txt(c, (j.prenom || '').toUpperCase(), 250, 1922, `bold 40px ${SA}`, '#e9bd6c', 'left', 560, 8);
  txt(c, (j.nom || '').toUpperCase(), 250, 1982, `60px ${CO}`, '#fff', 'left', 600);
}
// 2e fiche du joueur, même format : comment il perd les ballons (types de balles perdues, en camembert)
export function drawPlayerPertes(c, d) {
  const { j, pertes } = d;
  cadre(c, d, 'BALLES PERDUES');
  // un seul grand rectangle blanc : le graphique en grand en haut, les chiffres en bas
  c.fillStyle = '#fff'; rr(c, 160, 222, 1280, 1618, 40); c.fill();
  const L = pertes.types.filter(t => t.v > 0), tot = L.reduce((s, t) => s + t.v, 0);
  const cx = 800, cy = 830, R = 500;
  txt(c, j ? 'COMMENT IL PERD LES BALLONS' : 'COMMENT ON PERD LES BALLONS', cx, 300, `bold 34px ${SA}`, BROWN, 'center', 1100, 4);
  if (!tot) { txt(c, 'AUCUN TYPE DE PERTE SAISI', cx, cy, `90px ${CO}`, '#bbb', 'center', 1100); }
  else {
    let a0 = -Math.PI / 2;
    for (const t of L) {
      const a1 = a0 + 2 * Math.PI * t.v / tot;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a0, a1); c.closePath(); c.fillStyle = t.coul; c.fill(); c.lineWidth = 8; c.strokeStyle = '#fff'; c.stroke();
      const f = t.v / tot; if (f >= .06) { const am = (a0 + a1) / 2; txt(c, Math.round(100 * f) + '%', cx + R * .72 * Math.cos(am), cy + R * .72 * Math.sin(am) + 34, `100px ${CO}`, t.coul === '#e9bd6c' ? NOIR : '#fff'); }
      a0 = a1;
    }
    c.beginPath(); c.arc(cx, cy, R * .44, 0, 7); c.fillStyle = '#fff'; c.fill();
    txt(c, pertes.parMatch == null ? '–' : f1(pertes.parMatch), cx, cy + 40, `170px ${CO}`, NOIR);
    txt(c, 'PAR MATCH', cx, cy + 100, `bold 30px ${SA}`, BROWN, 'center', 0, 3);
  }
  // chiffres : une colonne par type
  c.fillStyle = '#efe7e7'; c.fillRect(220, 1400, 1160, 3);
  const n = Math.max(L.length, 1), w = 1160 / n;
  L.forEach((t, i) => { const x = 220 + w * i + w / 2;
    c.fillStyle = t.coul; rr(c, x - 60, 1440, 120, 16, 8); c.fill();
    txt(c, t.lab.replace(/transmition/i, 'Transmission').toUpperCase(), x, 1530, `54px ${CO}`, NOIR, 'center', w - 20);
    txt(c, Math.round(100 * t.v / tot) + '%', x, 1640, `100px ${CO}`, RED, 'center', w - 20);
    txt(c, `${t.v} perte${t.v > 1 ? 's' : ''}`, x, 1700, `30px ${NA}`, '#8a8a8a', 'center', w - 20);
  });
  txt(c, `Types saisis sur ${pertes.nT} match${pertes.nT > 1 ? 's' : ''} · ${tot} pertes de type connu sur ${pertes.total} balles perdues`, cx, 1790, `28px ${NA}`, '#8a8a8a', 'center', 1150);
  if (!j) { txt(c, 'ÉQUIPE', 40, 1968, `86px ${CO}`, '#fff', 'left'); return; }
  txt(c, '#' + (j.num ?? ''), 40, 1972, `100px ${CO}`, '#fff', 'left');
  txt(c, (j.prenom || '').toUpperCase(), 250, 1922, `bold 40px ${SA}`, '#e9bd6c', 'left', 560, 8);
  txt(c, (j.nom || '').toUpperCase(), 250, 1982, `60px ${CO}`, '#fff', 'left', 600);
}
// ---- feuille de match (paysage, à projeter ou envoyer) ----
const VERT_C = '#7fe0a4', ROUGE_C = '#ff8a8f';
const OB_BLEU = '#185FA5', OB_BLEU_J = '#378ADD', OB_OR = '#BA7517', OB_OR_J = '#EF9F27';
function lisereQT(c, d, x, y, w, h, r, q) {
  if (d.qtOff == null) return;
  const moitie = (y0, hh, ok) => { c.save(); c.beginPath(); c.rect(x - 6, y0, w + 12, hh); c.clip(); rr(c, x, y, w, h, r); c.lineWidth = 4; c.strokeStyle = ok ? OB_BLEU_J : OB_OR_J; c.stroke(); c.restore(); };
  moitie(y - 6, h / 2 + 6, q.n >= d.qtOff); moitie(y + h / 2, h / 2 + 6, q.e <= d.qtDef);
}
function piedMatch(c, d) {
  const HH = c.canvas.height; c.fillStyle = NOIR; c.fillRect(0, HH - 46, MW, 46);
  txt(c, 'BEAUVAIS BASKET CLUB OISE · BBCO', 40, HH - 15, `bold 20px ${SA}`, '#fff', 'left', 0, 6);
  txt(c, (d.cfg.equipe || '').toUpperCase() + ' · ' + (d.cfg.saison || ''), MW - 40, HH - 15, `bold 20px ${SA}`, '#e9bd6c', 'right', 0, 4);
}
function titreBloc(c, x, y, w, t, extra) {
  c.fillStyle = NOIR; rr(c, x, y, w, 44, 12); c.fill(); c.fillRect(x, y + 20, w, 24); c.fillStyle = RED; c.fillRect(x, y + 40, w, 4);
  txt(c, t, x + 16, y + 29, `bold 17px ${SA}`, '#fff', 'left', w - 32, 3);
  if (extra) txt(c, extra, x + w - 16, y + 29, `bold 15px ${SA}`, '#e9bd6c', 'right', 0, 2);
}
function barreC(c, x, y, w, f, coul) { c.fillStyle = '#ece6e6'; rr(c, x, y, w, 9, 4.5); c.fill(); if (f > 0) { c.fillStyle = coul || RED; rr(c, x, y, Math.max(9, w * Math.min(1, f)), 9, 4.5); c.fill(); } }
// bloc : titre noir + lignes { lab, val, sous, frac, bar, coul }
function blocC(c, x, y, w, titre, lignes, extra) {
  const obs = l => (Array.isArray(l.ob) ? l.ob : [l.ob]).filter(o => o && o.ok != null);
  const hs = lignes.map(l => (l.frac != null ? 74 : l.duo ? 66 : 56) + (obs(l).length ? 24 : 0)), h = 44 + hs.reduce((a, b) => a + b, 0) + 6;
  c.fillStyle = '#fff'; rr(c, x, y, w, h, 12); c.fill(); c.strokeStyle = BORD; c.lineWidth = 2; c.stroke(); titreBloc(c, x, y, w, titre, extra);
  let yy = y + 44;
  lignes.forEach((l, i) => {
    if (i) { c.fillStyle = '#eee'; c.fillRect(x + 12, yy, w - 24, 2); }
    if (l.duo) { // ballons gagnés / balles perdues
      txt(c, nz(l.duo[0]), x + 16, yy + 38, `40px ${CO}`, RED, 'left'); c.font = `40px ${CO}`; const wa = c.measureText(nz(l.duo[0])).width;
      txt(c, 'GAGNÉS', x + 24 + wa, yy + 36, `bold 14px ${SA}`, BROWN, 'left', 0, 2);
      txt(c, 'PERDUS', x + w - 16, yy + 36, `bold 14px ${SA}`, BROWN, 'right', 0, 2); c.font = `bold 14px ${SA}`; c.letterSpacing = '2px'; const wp = c.measureText('PERDUS').width; c.letterSpacing = '0px';
      txt(c, nz(l.duo[1]), x + w - 24 - wp, yy + 38, `40px ${CO}`, NOIR, 'right');
      // barre gagnés / perdus : seulement si les deux sont connus (sinon barre grise vide)
      const t = somme(l.duo[0], l.duo[1]); c.fillStyle = t == null ? '#ddd' : NOIR; rr(c, x + 16, yy + 48, w - 32, 10, 5); c.fill(); if (t) { c.fillStyle = RED; rr(c, x + 16, yy + 48, (w - 32) * l.duo[0] / t, 10, 5); c.fill(); }
    } else if (l.frac != null) { // libellé, puis « 14/68 » en grand + barre, valeur à droite
      c.font = `46px ${CO}`; const vw = c.measureText(l.val).width;
      txt(c, l.lab, x + 16, yy + 28, `bold 19px ${SA}`, NOIR, 'left', w - 40 - vw);
      txt(c, l.frac, x + 16, yy + 62, `30px ${CO}`, NOIR, 'left'); c.font = `30px ${CO}`; const fw = c.measureText(l.frac).width;
      if (l.bar != null && !isNaN(l.bar)) barreC(c, x + 28 + fw, yy + 48, w - 56 - fw - vw, l.bar, l.barCoul);
      txt(c, l.val, x + w - 16, yy + 57, `46px ${CO}`, l.coul || RED, 'right');
    } else {
      c.font = `42px ${CO}`; const vw = c.measureText(l.val).width;
      txt(c, l.lab, x + 16, yy + (l.sous ? 26 : 35), `bold 19px ${SA}`, NOIR, 'left', w - 44 - vw);
      if (l.sous) txt(c, l.sous, x + 16, yy + 46, `16px ${NA}`, '#8a8a8a', 'left', w - 44 - vw);
      txt(c, l.val, x + w - 16, yy + 42, `42px ${CO}`, l.coul || RED, 'right');
    }
    // objectifs : pastille (bleue cochée = atteint, cercle orange = raté), cible et écart
    let ox = x + 16; const oy = yy + hs[i] - 14;
    for (const o of obs(l)) {
      c.beginPath(); c.arc(ox + 7, oy - 5, 7, 0, 7);
      if (o.ok) { c.fillStyle = OB_BLEU; c.fill(); txt(c, '✓', ox + 7, oy - 1, `bold 10px ${SA}`, '#fff'); } else { c.lineWidth = 2.5; c.strokeStyle = OB_OR_J; c.stroke(); }
      const cible = `${o.pre ? o.pre + ' ' : ''}${o.sens === 'min' ? '≥' : '≤'} ${o.c}${o.pc ? '%' : ''} · `;
      txt(c, cible, ox + 20, oy, `15px ${NA}`, '#888', 'left'); c.font = `15px ${NA}`; const wc = c.measureText(cible).width;
      txt(c, o.ecart || '', ox + 20 + wc, oy, `bold 15px ${NA}`, o.ok ? OB_BLEU : OB_OR, 'left'); c.font = `bold 15px ${NA}`; ox += 20 + wc + c.measureText(o.ecart || '').width + 16;
    }
    yy += hs[i];
  });
  return y + h;
}
export function drawMatch(c, d) {
  const { m, joueurs } = d; const e = m.stats.equipe;
  c.canvas.height = MH;
  const L = d.objectifs || [], nOk = L.filter(o => o.ok).length, nMes = L.filter(o => o.ok != null).length;
  enteteCompact(c, d, L.length ? `OBJECTIFS DU MATCH : ${nOk} / ${nMes} ATTEINTS` : '');
  const ob = k => L.find(o => o.k === k), obP = (k, pre) => { const o = ob(k); return o ? { ...o, pre } : null; };
  // valeur inconnue (match sans CSV : feuille et résumé seulement) : « – », et jamais de pastille d'objectif (objectif non mesuré)
  const pc0 = (a, b) => b && a != null ? Math.round(100 * a / b) + ' %' : '–', fr = (a, b) => b && a != null ? a / b : null;
  // vidéo partielle : rendements et parts calculés sur la partie filmée (points notés dans les tags)
  const pR = e.ptsR ?? e.pts, paR = e.ptsAdvR ?? e.ptsAdv;
  const GW = 296, X1 = 16, X2 = 324, G = 10, YB = 186;
  let y = YB;
  y = blocC(c, X1, y, GW, 'TIRS', [
    { lab: '2 points', frac: frac(e.m2, e.a2), val: pc0(e.m2, e.a2), bar: fr(e.m2, e.a2) }, { lab: '3 points', frac: frac(e.m3, e.a3), val: pc0(e.m3, e.a3), bar: fr(e.m3, e.a3) },
    { lab: 'Lancers francs', frac: frac(e.lfm, e.lfa), val: pc0(e.lfm, e.lfa), bar: fr(e.lfm, e.lfa), ob: [obP('lfa', 'tentés'), obP('lfp')] }]) + G;
  y = blocC(c, X1, y, GW, 'REBONDS', [
    { lab: 'Défensifs', sous: e.rdPct != null ? Math.round(e.rdPct * 100) + ' % des rebonds déf.' : '', val: nz(e.rd), ob: ob('rd') },
    { lab: 'Offensifs', sous: e.roPct != null ? Math.round(e.roPct * 100) + ' % des tirs ratés' : '', val: nz(e.ro), ob: ob('ro') }], 'TOTAL ' + nz(somme(e.rd, e.ro))) + G;
  blocC(c, X1, y, GW, 'ACTIONS SUPPL.', [{ lab: 'Fautes provoquées', val: nz(e.fp), ob: ob('fp') }, { lab: e.er == null ? 'Éval équipe' : 'Efficiency Rating', val: nz(e.er ?? e.ev) }]);
  y = YB;
  const jro = ob('jro');
  y = blocC(c, X2, y, GW, 'POINTS', [
    { lab: 'Marqués', val: nz(e.pts), ob: ob('off') }, { lab: 'Encaissés', val: nz(e.ptsAdv), coul: NOIR, ob: ob('def') },
    ...(jro && jro.v != null ? [{ lab: 'Marqués jeu rapide', sous: pR ? pc0(jro.v, pR) + ' des points' : '', val: String(jro.v), ob: jro }] : []),
    { lab: 'Encaissés jeu rapide', sous: paR && e.ptsJR != null ? pc0(e.ptsJR, paR) + ' des encaissés' : '', val: nz(e.ptsJR), coul: NOIR, ob: ob('jrd') },
    { lab: 'Encaissés 2e chance', sous: paR && e.pts2c != null ? pc0(e.pts2c, paR) + ' des encaissés' : '', val: nz(e.pts2c), coul: NOIR }]) + G;
  const pd = e.possDef || e.poss;
  y = blocC(c, X2, y, GW, 'POSSESSIONS · ' + nz(e.poss), [
    { lab: 'Rendement off.', sous: 'points / possession', val: f2(e.poss ? pR / e.poss : null) },
    { lab: 'Rendement déf.', sous: 'encaissés / possession', val: f2(pd ? paR / pd : null), coul: NOIR }]) + G;
  blocC(c, X2, y, GW, 'BALLONS GAGNÉS / PERDUS', [{ duo: [e.bg, e.pb], ob: [obP('bg', 'BG'), obP('pb', 'TO')] }, { lab: 'Rendement BG / TO', val: f2(e.pb && e.bg != null ? e.bg / e.pb : null) }]);
  // tableau joueurs
  const pc = e && (e.pd != null || e.ct != null); // passes décisives et contres : colonnes ajoutées seulement si le match les a
  const cols = pc ? [['#', 46, 'num'], ['JOUEUR', 222, 'nom'], ['MIN', 76, 'min'], ['PTS', 62, 'pts'], ['2 PTS', 82, 'p2'], ['%', 62, 'q2'], ['3 PTS', 72, 'p3'], ['%', 62, 'q3'], ['LF', 74, 'lf'], ['%', 62, 'ql'], ['RO', 52, 'ro'], ['RD', 52, 'rd'], ['PD', 52, 'pd'], ['CT', 52, 'ct'], ['BG', 52, 'bg'], ['TO', 52, 'pb'], ['FP', 52, 'fp'], [e.er == null ? 'ÉVAL' : 'Eff', 72, 'ev']] : [['#', 50, 'num'], ['JOUEUR', 250, 'nom'], ['MIN', 82, 'min'], ['PTS', 70, 'pts'], ['2 PTS', 88, 'p2'], ['%', 68, 'q2'], ['3 PTS', 78, 'p3'], ['%', 68, 'q3'], ['LF', 82, 'lf'], ['%', 68, 'ql'], ['RO', 56, 'ro'], ['RD', 56, 'rd'], ['BG', 56, 'bg'], ['TO', 56, 'pb'], ['FP', 56, 'fp'], ['ÉVAL', 74, 'ev']];
  const X0 = 636, Y0 = 186, TW = 1268; let x = X0;
  const rows = joueurs.slice().sort((a, b) => (a.j?.num ?? 999) - (b.j?.num ?? 999));
  const rh = Math.min(68, Math.floor((MH - 46 - 44 - Y0 - 60) / Math.max(rows.length + 1, 1)));
  c.fillStyle = '#fff'; rr(c, X0, Y0, TW, 52 + (rows.length + 1) * rh + 8, 12); c.fill(); c.strokeStyle = BORD; c.lineWidth = 2; c.stroke();
  titreBloc(c, X0, Y0, TW, ''); const xs = cols.map(([l, w]) => { const r = x; x += w; return r; });
  cols.forEach(([l, w], i) => txt(c, l, xs[i] + (i === 1 ? 8 : w / 2), Y0 + 29, `bold 17px ${SA}`, l === '%' ? '#e9bd6c' : '#fff', i === 1 ? 'left' : 'center', w, 1));
  const MET = { min: [s => s.sec, 1], pts: [s => s.pts, 1], q2: [s => pctMin(s.m2, s.a2, 3), 1], q3: [s => pctMin(s.m3, s.a3, 2), 1], ql: [s => pctMin(s.lfm, s.lfa, 2), 1], ro: [s => s.ro, 1], rd: [s => s.rd, 1], bg: [s => s.bg, 1], pb: [s => s.pb, -1], fp: [s => s.fp, 1], pd: [s => s.pd, 1], ct: [s => s.ct, 1], ev: [s => e?.er == null ? s.ev : s.er, 1] };
  const EX = {}; for (const k in MET) { const g = extremes(rows.map(r => MET[k][0](r.s)), MET[k][1]); EX[k] = s => g(MET[k][0](s)); }
  rows.forEach((r, k) => {
    const y = Y0 + 48 + k * rh; c.fillStyle = k % 2 ? '#fff' : '#faf6f6'; c.fillRect(X0 + 2, y, TW - 4, rh);
    const pq = (m, a) => a && m != null ? Math.round(100 * m / a) + '%' : '–';
    const s = r.s; const vals = { num: String(r.j?.num ?? ''), nom: r.nom, min: mmss(s.sec), pts: nz(s.pts), p2: frac(s.m2, s.a2), q2: pq(s.m2, s.a2), p3: frac(s.m3, s.a3), q3: pq(s.m3, s.a3), lf: frac(s.lfm, s.lfa), ql: pq(s.lfm, s.lfa), ro: nz(s.ro), rd: nz(s.rd), bg: nz(s.bg), pb: nz(s.pb), fp: nz(s.fp), pd: nz(s.pd), ct: nz(s.ct), ev: nz(e?.er == null ? s.ev : s.er) };
    cols.forEach(([l, w, k2], i) => {
      const cx = xs[i] + (i === 1 ? 8 : w / 2), cy = y + rh / 2;
      if (k2 === 'num') { c.fillStyle = NOIR; c.beginPath(); c.arc(cx, cy, 17, 0, 7); c.fill(); txt(c, vals.num, cx, cy + 8, `22px ${CO}`, '#fff'); return; }
      const font = k2 === 'nom' ? `bold 23px ${NA}` : k2 === 'pts' || k2 === 'ev' ? `38px ${CO}` : k2[0] === 'q' ? `28px ${CO}` : `32px ${CO}`;
      txtX(c, String(vals[k2]), cx, cy + 11, font, EX[k2] ? EX[k2](s) : '', i === 1 ? 'left' : 'center', i === 1 ? w - 14 : w - 12);
    });
  });
  // ligne Équipe : stats de l'équipe du match (score et fautes provoquées de la feuille, comme la Synthèse de l'appli : même couleur d'objectif) ;
  // une stat absente des stats d'équipe = somme des joueurs ; une stat inconnue reste « – » et n'a pas de pastille
  { const t = {}, eq = e || {}; for (const k of ['m2', 'a2', 'm3', 'a3', 'lfm', 'lfa', 'ro', 'rd', 'bg', 'pb', 'fp', 'pd', 'ct', 'pts', 'ev', 'er']) { const sm = rows.reduce((a, r) => r.s[k] == null ? a : (a || 0) + r.s[k], null); t[k] = eq[k] !== undefined ? eq[k] : sm; }
    const sec = rows.reduce((a, r) => a + (r.s.sec || 0), 0), yE = Y0 + 48 + rows.length * rh, Cb = d.cibles || {};
    const ob = (k, v) => { const o = Cb[k]; if (!o || v == null || isNaN(v)) return ''; return (o[0] === 'min' ? v >= o[1] : v <= o[1]) ? 'obok' : 'obko'; };
    c.fillStyle = '#ece6e6'; c.fillRect(X0 + 2, yE, TW - 4, rh); c.fillStyle = NOIR; c.fillRect(X0 + 2, yE, TW - 4, 2);
    const pq = (m, a) => a && m != null ? Math.round(100 * m / a) + '%' : '–';
    const vals = { nom: 'Équipe', min: sec ? Math.round(sec / 60) + ' min' : '–', pts: nz(t.pts), p2: frac(t.m2, t.a2), q2: pq(t.m2, t.a2), p3: frac(t.m3, t.a3), q3: pq(t.m3, t.a3), lf: frac(t.lfm, t.lfa), ql: pq(t.lfm, t.lfa), ro: nz(t.ro), rd: nz(t.rd), bg: nz(t.bg), pb: nz(t.pb), fp: nz(t.fp), pd: nz(t.pd), ct: nz(t.ct), ev: nz(e?.er == null ? t.ev : t.er) };
    const exo = { pts: ob('off', t.pts), lf: ob('lfa', t.lfa), ql: ob('lfp', t.lfa && t.lfm != null ? 100 * t.lfm / t.lfa : null), bg: ob('bg', t.bg), pb: ob('pb', t.pb), fp: ob('fp', t.fp) };
    cols.forEach(([l, w, k2], i) => { if (k2 === 'num') return; const cx = xs[i] + (i === 1 ? 8 : w / 2), cy = yE + rh / 2;
      txtX(c, String(vals[k2]), cx, cy + 11, k2 === 'nom' ? `bold 23px ${NA}` : k2 === 'pts' || k2 === 'ev' ? `38px ${CO}` : `28px ${CO}`, exo[k2] || '', i === 1 ? 'left' : 'center', i === 1 ? w - 14 : w - 12); }); }
  const yL = Y0 + 64 + (rows.length + 1) * rh + 16;
  c.fillStyle = JAUNE; rr(c, X0, yL - 17, 20, 20, 5); c.fill(); txt(c, 'meilleur', X0 + 26, yL, `17px ${NA}`, '#555', 'left');
  c.fillStyle = ROUGE_X; rr(c, X0 + 100, yL - 17, 20, 20, 5); c.fill(); txt(c, 'moins bon', X0 + 126, yL, `17px ${NA}`, '#555', 'left');
  c.fillStyle = OB_BLEU; rr(c, X0 + 220, yL - 17, 20, 20, 5); c.fill(); txt(c, 'objectif atteint', X0 + 246, yL, `17px ${NA}`, '#555', 'left');
  c.fillStyle = OB_OR_J; rr(c, X0 + 380, yL - 17, 20, 20, 5); c.fill(); txt(c, 'objectif raté (cases, ligne Équipe, cartons QT)', X0 + 406, yL, `17px ${NA}`, '#555', 'left');
  piedMatch(c, d);
}
// meilleur (jaune) / moins bon (rouge) d'une colonne
const JAUNE = '#ffd43b', ROUGE_X = '#e03131';
// texte avec, si besoin, une pastille arrondie jaune (meilleur) ou rouge (moins bon) juste autour du chiffre
function txtX(c, s, x, y, font, e, align = 'center', max) {
  if (e) {
    c.font = font; c.letterSpacing = '0px'; let w = c.measureText(s).width; if (max) w = Math.min(w, max);
    const size = +(/(\d+)px/.exec(font) || [0, 30])[1], h = size * 1.08, px = size * .32;
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    c.fillStyle = e === 'best' ? JAUNE : e === 'worst' ? ROUGE_X : e === 'obok' ? OB_BLEU : OB_OR_J; rr(c, x0 - px, y - size * .86, w + 2 * px, h, h / 2); c.fill();
  }
  txt(c, s, x, y, font, e === 'worst' || e === 'obok' ? '#fff' : e === 'obko' ? '#3a2400' : NOIR, align, max);
}
// en-tête compact (170 px) pour laisser la place aux tableaux sur un écran 1920 × 1080
function enteteCompact(c, d, titre) {
  const { m, logos, adv } = d; const e = m.stats.equipe, o = m.officiel || {};
  c.fillStyle = GRIS; c.fillRect(0, 0, MW, MH);
  if (d.fondMatch) c.drawImage(d.fondMatch, 0, 0, MW, 300, 0, 0, MW, 170); else { c.fillStyle = RED; c.fillRect(0, 0, MW, 170); }
  rond(c, logos.bbco, 100, 85, 66);
  txt(c, (d.sousTitre || '').toUpperCase(), 196, 52, `bold 20px ${SA}`, '#fff', 'left', 760, 5);
  txt(c, `BBCO – ${(adv || 'ADVERSAIRE').toUpperCase()}`, 194, 118, `62px ${CO}`, '#fff', 'left', 820);
  txt(c, titre, 196, 152, `bold 19px ${SA}`, '#e9bd6c', 'left', 820, 4);
  const qts = (o.qt || []).filter(Boolean), sw = 300, sx = MW - 40 - sw - (qts.length ? qts.length * 82 + 12 : 0);
  c.fillStyle = NOIR; rr(c, sx, 26, sw, 118, 16); c.fill();
  const col = e.pts > e.ptsAdv ? VERT_C : e.pts < e.ptsAdv ? ROUGE_C : '#fff', a = String(e.pts), b = String(e.ptsAdv), sep = ' – ';
  let fs = 92, wa, ws, wb; do { c.font = `${fs}px ${CO}`; wa = c.measureText(a).width; ws = c.measureText(sep).width; wb = c.measureText(b).width; fs -= 4; } while (wa + ws + wb > sw - 40 && fs > 40);
  const FF = `${fs + 4}px ${CO}`, x0 = sx + (sw - (wa + ws + wb)) / 2;
  txt(c, a, x0, 118, FF, col, 'left'); txt(c, sep, x0 + wa, 118, FF, '#fff', 'left'); txt(c, b, x0 + wa + ws, 118, FF, '#fff', 'left');
  (o.qt || []).forEach((q, i) => {
    if (!q) return; const x = sx + sw + 12 + i * 82; c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x, 26, 74, 118, 12); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.stroke(); lisereQT(c, d, x, 26, 74, 118, 12, q);
    txt(c, 'QT' + (i + 1), x + 37, 54, `bold 18px ${SA}`, '#e9bd6c', 'center', 0, 1);
    txt(c, String(q.n), x + 37, 96, `38px ${CO}`, q.n > q.e ? VERT_C : q.n < q.e ? ROUGE_C : '#fff'); txt(c, String(q.e), x + 37, 132, `30px ${CO}`, '#fff');
  });
}
// visuel « formes de jeu et systèmes » au format écran (1920 × 1080) : attaque à gauche, défense à droite.
// % poss. : ligne principale / total de son tableau, sous-ligne « – » / sa ligne principale.
export function drawSystemes(c, d, S) {
  const ptsOf = S.ptsOf; const { m } = d; const F = m.stats.formes || {};
  c.canvas.height = MH;
  const prepare = def => {
    const sections = def
      ? [["FORMES DE JEU DE L'ADVERSAIRE", S.arbreFormes(F, true), true], ['ZONES', S.arbreSys(F.defSys, {}), false]]
      : [['FORMES DE JEU', S.arbreFormes(F, false), true], ['SYSTÈMES (PLAYS)', S.arbreSys(F.attSys, d.groupes || S.GROUPES_SYS), false]];
    const sg = def ? -1 : 1;
    const M = { poss: [f => f.poss, 1], p2: [f => pctMin(f.m2, f.a2, 3), sg], p3: [f => pctMin(f.m3, f.a3, 2), sg], lf: [f => pctMin(f.lfm, f.lfa, 2), sg], pts: [f => ptsOf({ ...f }), sg], rp: [f => f.poss ? ptsOf({ ...f }) / f.poss : null, sg], pbp: [f => f.poss ? f.to / f.poss : null, -sg] };
    const classe = rows => { const E = {}; for (const k in M) E[k] = extremes(rows.map(l => M[k][0](l.f)), M[k][1]); return rows.map(l => { const x = {}; for (const k in M) x[k] = E[k](M[k][0](l.f)); return x; }); };
    const lignes = [];
    for (const [st, arbre, avecTotal] of sections) {
      if (!arbre.length) continue; lignes.push({ sub: st });
      const eh = classe(arbre), tot = arbre.reduce((t, l) => t + (l.f.poss || 0), 0);
      arbre.forEach((l, i) => { lignes.push({ k: l.k, f: l.f, ext: eh[i], ref: tot }); if (l.enfants?.length) { const ee = classe(l.enfants); l.enfants.forEach((x, j) => lignes.push({ k: x.k, f: x.f, ext: ee[j], ref: l.f.poss, enf: true, der: j === l.enfants.length - 1 })); } });
      if (avecTotal && arbre.length > 1) { const t = {}; arbre.forEach(l => { for (const z in l.f) t[z] = (t[z] || 0) + (l.f[z] || 0); }); lignes.push({ k: 'Total', f: t, tot: true, ext: {}, ref: tot }); }
    }
    return lignes;
  };
  const P = [['ATTAQUE', prepare(false), false, 24], ['DÉFENSE', prepare(true), true, 968]];
  enteteCompact(c, d, 'FORMES DE JEU ET SYSTÈMES · ATTAQUE ET DÉFENSE');
  // hauteur de ligne commune aux deux panneaux, calculée pour tout faire tenir entre l'en-tête et la légende
  const Y0 = 190, TH = 46, SH = 34, BAS = MH - 46 - 44;
  const besoin = P.map(([, l]) => ({ r: l.filter(x => !x.sub).length, s: l.filter(x => x.sub).length }));
  const RH = Math.max(26, Math.min(54, Math.floor(Math.min(...besoin.map(b => (BAS - Y0 - TH - 8 - b.s * SH) / Math.max(b.r, 1))))));
  const fN = Math.min(28, RH - 10), fL = Math.min(22, RH - 14);
  for (const [nom, lignes, def, X] of P) {
    if (!lignes.length) continue;
    const PW = 928, cols = [[nom, 186], ['POSS.', 62], ['%', 56], ['2 PTS', 78], ['%', 60], ['3 PTS', 72], ['%', 60], ['LF', 72], ['%', 60], ['PTS', 58], ['PTS/POSS', 84], ['TO/POSS', 80]];
    let cx = X; const xs = cols.map(([, w]) => { const r = cx; cx += w; return r; }), mid = i => xs[i] + cols[i][1] / 2;
    const H = TH + lignes.filter(x => x.sub).length * SH + lignes.filter(x => !x.sub).length * RH + 8;
    c.fillStyle = '#fff'; rr(c, X, Y0, PW, H, 14); c.fill(); c.strokeStyle = BORD; c.lineWidth = 2; c.stroke();
    c.fillStyle = NOIR; rr(c, X, Y0, PW, TH, 14); c.fill(); c.fillRect(X, Y0 + 20, PW, TH - 20); c.fillStyle = RED; c.fillRect(X, Y0 + TH - 4, PW, 4);
    cols.forEach(([l, w], i) => txt(c, l, i ? mid(i) : xs[0] + 18, Y0 + 30, i ? `bold 14px ${SA}` : `bold 20px ${SA}`, i ? (l === '%' && i > 2 ? '#e9bd6c' : '#fff') : '#e9bd6c', i ? 'center' : 'left', w - 4, i ? 0 : 4));
    let y = Y0 + TH, k = 0;
    for (const l of lignes) {
      if (l.sub) { c.fillStyle = '#f1ecec'; c.fillRect(X + 2, y, PW - 4, SH); txt(c, l.sub, X + 18, y + 23, `bold 15px ${SA}`, RED, 'left', PW - 36, 3); y += SH; k = 0; continue; }
      const f = l.f, p = ptsOf({ ...f }), r = f.poss ? p / f.poss : 0, cy = y + RH / 2 + fN * .36, FN = `${fN}px ${CO}`;
      c.fillStyle = l.tot ? '#ece6e6' : l.enf ? '#f4ece1' : k++ % 2 ? '#fff' : '#faf6f6'; c.fillRect(X + 2, y, PW - 4, RH);
      if (l.enf) { c.fillStyle = RED; c.fillRect(X + 2, y, 5, RH); if (l.der) c.fillRect(X + 2, y + RH - 2, PW - 4, 2); }
      txt(c, (l.enf ? '– ' : '') + l.k, xs[0] + (l.enf ? 30 : 18), y + RH / 2 + fL * .36, `${l.enf ? '' : 'bold '}${fL}px ${SA}`, l.enf ? '#444' : NOIR, 'left', l.enf ? 150 : 166);
      txtX(c, String(f.poss), mid(1), cy, FN, l.ext.poss);
      txt(c, l.ref ? Math.round(100 * f.poss / l.ref) + '%' : '–', mid(2), cy, `${fN - 5}px ${CO}`, '#555');
      [['p2', f.m2, f.a2], ['p3', f.m3, f.a3], ['lf', f.lfm, f.lfa]].forEach(([kk, a, b], i) => { txt(c, `${a}/${b}`, mid(3 + 2 * i), cy, FN, NOIR); txtX(c, b ? Math.round(100 * a / b) + '%' : '–', mid(4 + 2 * i), cy, `${fN - 3}px ${CO}`, l.ext[kk]); });
      txtX(c, String(p), mid(9), cy, FN, l.ext.pts); txtX(c, f2(r), mid(10), cy, FN, l.ext.rp); txtX(c, f2(f.poss ? f.to / f.poss : 0), mid(11), cy, FN, l.ext.pbp);
      y += RH;
    }
  }
  const yl = MH - 46 - 16;
  c.fillStyle = JAUNE; rr(c, 24, yl - 17, 22, 22, 5); c.fill(); txt(c, 'meilleur / plus jouée', 54, yl, `18px ${NA}`, '#555', 'left');
  c.fillStyle = ROUGE_X; rr(c, 240, yl - 17, 22, 22, 5); c.fill();
  txt(c, 'moins bon / moins jouée · lignes principales entre elles, sous-lignes « – » entre elles · défense : moins encaissé = meilleur · % : du tableau, ou de la ligne principale pour « – »', 270, yl, `18px ${NA}`, '#555', 'left', 1610);
  piedMatch(c, d);
}


// ---- organisation des matchs (à envoyer aux parents) : une ligne par match
export const OW = 1920;
export const orgaH = n => 300 + Math.max(1, n) * 104 + 110;
export function drawOrga(c, d) {
  const H_ = orgaH(d.rows.length);
  if (d.fond) { const r = Math.max(OW / d.fond.width, H_ / d.fond.height); c.drawImage(d.fond, (OW - d.fond.width * r) / 2, (H_ - d.fond.height * r) / 2, d.fond.width * r, d.fond.height * r); } else { c.fillStyle = RED; c.fillRect(0, 0, OW, H_); }
  trame(c, 28, 30, 6, 5, 28, 8, 1, 1); trame(c, OW - 170, 30, 6, 5, 28, 8, -1, 1);
  // logos dans un rond blanc (charte BBCO), plus de grand rectangle blanc
  if (d.logos?.bbco) rond(c, d.logos.bbco, 292, 112, 94);
  // logo U18 détouré, posé directement sur le fond rouge (logo par défaut) ; un logo importé dans Réglages garde son rond blanc
  if (d.logos?.u18d) { c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 16; c.shadowOffsetY = 6; fit(c, d.logos.u18d, OW - 292 - 75, 10, 150, 205); c.restore(); } else if (d.logos?.u18) rond(c, d.logos.u18, OW - 292, 112, 94);
  c.save(); c.shadowColor = 'rgba(70,0,6,.55)'; c.shadowOffsetX = 6; c.shadowOffsetY = 6;
  txt(c, d.titre, OW / 2, 118, `96px ${CO}`, '#fff', 'center', 1150);
  c.restore();
  txt(c, d.sous, OW / 2, 180, `bold 30px ${SA}`, '#e9bd6c', 'center', 1150, 4);
  // tableau
  const X = 40, Y = 236, Wt = OW - 80;
  const cols = [['DATE', 200], ['LIEU', 180], ['ADVERSAIRE', 320], ['MATCH', 140], ['RENDEZ-VOUS', 280], ['DÉPART', 140], ['TRANSPORT', 230], ['ADRESSE', 0]];
  const fixe = cols.reduce((s, x) => s + x[1], 0); cols[cols.length - 1][1] = Wt - fixe;
  // carte blanche arrondie aux 4 coins ; tout le tableau (bandeau noir, lignes, séparateurs) est découpé dans cette carte
  const Ht = 64 + d.rows.length * 104;
  c.save(); c.shadowColor = 'rgba(60,0,6,.35)'; c.shadowBlur = 24; c.shadowOffsetY = 8; c.fillStyle = '#fff'; rr(c, X, Y, Wt, Ht, 26); c.fill(); c.restore();
  c.save(); rr(c, X, Y, Wt, Ht, 26); c.clip();
  c.fillStyle = NOIR; c.fillRect(X, Y, Wt, 64); c.fillStyle = RED; c.fillRect(X, Y + 60, Wt, 4);
  let x = X; for (const [l, w] of cols) { txt(c, l, x + w / 2, Y + 42, `bold 22px ${SA}`, '#fff', 'center', w - 10, 3); x += w; }
  const liens = []; // zones cliquables (adresse → itinéraire Google Maps), reprises dans le PDF
  d.rows.forEach((r, i) => {
    const y = Y + 64 + i * 104, cy = y + 52;
    if (i % 2) { c.fillStyle = '#faf4f4'; c.fillRect(X, y, Wt, 104); }
    if (i < d.rows.length - 1) { c.strokeStyle = '#e6dcdc'; c.lineWidth = 2; c.beginPath(); c.moveTo(X, y + 104); c.lineTo(X + Wt, y + 104); c.stroke(); }
    let x = X; const cell = k => { const w = cols[k][1], x0 = x; x += w; return [x0, w]; };
    let [x0, w] = cell(0); txt(c, r.jour, x0 + w / 2, cy - 8, `bold 20px ${SA}`, '#8a8a8a', 'center', w - 10, 2); txt(c, r.date, x0 + w / 2, cy + 26, `40px ${CO}`, NOIR, 'center', w - 10);
    [x0, w] = cell(1); if (r.dom) { c.fillStyle = RED; rr(c, x0 + 10, y + 18, w - 20, 68, 12); c.fill(); txt(c, r.lieu, x0 + w / 2, cy + 12, `38px ${CO}`, '#fff', 'center', w - 34); } else txt(c, r.lieu, x0 + w / 2, cy + 12, `38px ${CO}`, NOIR, 'center', w - 20);
    [x0, w] = cell(2); txt(c, r.dom ? 'VS' : '@', x0 + 30, cy + 13, r.dom ? `38px ${CO}` : `bold 34px ${SA}`, r.dom ? RED : NOIR, 'center'); txt(c, r.adv, x0 + 60, cy + 12, `bold 28px ${SA}`, NOIR, 'left', w - 70);
    [x0, w] = cell(3); txt(c, r.match, x0 + w / 2, cy + 16, `50px ${CO}`, RED, 'center', w - 10);
    [x0, w] = cell(4); txt(c, r.rdv, x0 + w / 2, cy + 4, `46px ${CO}`, NOIR, 'center', w - 10); txt(c, r.rdvLieu, x0 + w / 2, cy + 36, `bold 20px ${SA}`, '#8a8a8a', 'center', w - 16);
    [x0, w] = cell(5); txt(c, r.depart, x0 + w / 2, cy + 16, `44px ${CO}`, r.depart === '—' ? '#bbb' : NOIR, 'center', w - 10);
    [x0, w] = cell(6); const tr = (r.transport || '').split('\n'); tr.forEach((l, k) => txt(c, l, x0 + w / 2, cy + 10 - (tr.length - 1) * 13 + k * 26, k ? `bold 19px ${SA}` : `bold 22px ${SA}`, l === '—' ? '#bbb' : k ? '#8a8a8a' : NOIR, 'center', w - 14));
    [x0, w] = cell(7); { // nom de la salle en gras, puis adresse (2 lignes au plus)
      // avec un lien : adresse en rouge soulignée (cliquable dans le PDF)
      const L = [...(r.salle ? coupe(c, r.salle, `bold 21px ${SA}`, w - 30, 1).map(t => [t, `bold 21px ${SA}`, NOIR, 0]) : []), ...coupe(c, r.adresse || '', `20px ${SA}`, w - 30, r.salle ? 2 : 3).map(t => [t, `20px ${SA}`, r.lien ? RED : '#555', !!r.lien])];
      L.forEach(([t, f, col, sl], k) => { const yy = cy + 8 - (L.length - 1) * 13 + k * 26; txt(c, t, x0 + 16, yy, f, col, 'left', w - 30); if (sl) { c.font = f; const lw = Math.min(c.measureText(t).width, w - 30); c.fillStyle = col; c.fillRect(x0 + 16, yy + 4, lw, 2); } });
      if (r.lien) liens.push({ x: x0, y, w, h: 104, url: r.lien }); }
  });
  c.restore();
  const yb = H_ - 96; c.fillStyle = NOIR; c.fillRect(0, yb, OW, 96);
  txt(c, d.pied, 40, yb + 58, `bold 24px ${SA}`, '#fff', 'left', OW - 600, 2);
  txt(c, (d.equipe || '').toUpperCase(), OW - 40, yb + 60, `bold 28px ${SA}`, '#e9bd6c', 'right', 520, 4);
  return liens;
}
// découpe un texte en lignes qui tiennent dans une largeur
function coupe(c, s, font, w, max) {
  c.font = font; const mots = s.split(/\s+/), L = []; let l = '';
  for (const m of mots) { const t = l ? l + ' ' + m : m; if (c.measureText(t).width > w && l) { L.push(l); l = m; } else l = t; }
  if (l) L.push(l); return L.slice(0, max);
}
