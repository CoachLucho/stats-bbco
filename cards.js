// Visuels à télécharger : fiches Team / Player Stats (1600 x 2000) et feuille de match (1920 x 1080)
const RED = '#b5121b', DARK = '#8b0d17', BROWN = '#5B3423', NOIR = '#141414', GRIS = '#f4f0f0', BORD = '#e2d8d8';
const CO = '"Cond", "Roboto Condensed", Arial Narrow, sans-serif', SA = '"Sans", Arial, sans-serif', NA = '"Narrow", "Arial Narrow", sans-serif';
export const W = 1600, H = 2000, MW = 1920, MH = 1080;
const f1 = x => (x == null || isNaN(x)) ? '-' : (Math.round(x * 10) / 10).toFixed(1);
const pc = (m, a) => a ? Math.round(100 * m / a) + '%' : '-';
export const mmss = s => { if (s == null) return '-'; const t = Math.round(s); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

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
  fit(c, img, cx - r * .62, cy - r * .7, r * 1.24, r * 1.4);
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
  txt(c, f1(pb), cx, y + 232, `${px(k, 84)} ${CO}`, RED); txt(c, 'PB', cx, y + 292, `${px(k, 60)} ${CO}`, NOIR);
}
function grid(c, x0, x1, cols, cells) {
  const ys = [915, 1222, 1530], cw = (x1 - x0) / cols, k = Math.min(1, cw / 250);
  c.strokeStyle = BORD; c.lineWidth = 4;
  for (let i = 1; i < cols; i++) { c.beginPath(); c.moveTo(x0 + i * cw, 925); c.lineTo(x0 + i * cw, 1825); c.stroke(); }
  for (const y of [1220, 1527]) { c.beginPath(); c.moveTo(x0 + 15, y); c.lineTo(x1 - 15, y); c.stroke(); }
  cells.forEach((cell, ix) => {
    const cx = x0 + cw * (ix % cols) + cw / 2, y = ys[Math.floor(ix / cols)];
    if (!cell) return; const [t, ...a] = cell;
    if (t === 'v') cellVal(c, k, cx, y, ...a); else if (t === 'f') cellFrac(c, k, cx, y, ...a); else if (t === 'rb') cellRB(c, k, cx, y, ...a); else if (t === 'bp') cellBGPB(c, k, cx, y, ...a);
  });
}
function cadre(c, d, titre) {
  if (d.fond) c.drawImage(d.fond, 0, 0, W, H); else { c.fillStyle = RED; c.fillRect(0, 0, W, H); }
  txt(c, titre, W / 2, 182, `178px ${CO}`, '#fff', 'center', 1420);
  c.save(); c.translate(118, 1838); c.rotate(-Math.PI / 2); txt(c, d.periode, 0, 0, `110px ${CO}`, '#fff', 'left', 1000); c.restore();
  c.fillStyle = NOIR; c.fillRect(0, 1868, W, 132);
  txt(c, `${d.e.v}V - ${d.e.d}D`, 1555, 1925, `62px ${CO}`, '#fff', 'right');
  txt(c, (d.cfg.equipe || '').toUpperCase(), 1555, 1980, `bold 34px ${SA}`, '#e9bd6c', 'right', 640, 4);
}
function badge(c, s, x, y) { c.font = `bold 34px ${SA}`; c.letterSpacing = '3px'; const w = c.measureText(s).width + 40; c.fillStyle = RED; rr(c, x - w, y - 44, w, 58, 10); c.fill(); txt(c, s, x - 20, y, `bold 34px ${SA}`, '#fff', 'right', 0, 3); return w; }
function teamCells(e, small) {
  return small ? [
    ['v', f1(e.pts), 'PTS', 'MARQUÉS'], ['v', f1(e.ptsAdv), 'PTS', 'ENCAISSÉS'], ['f', e.avg.lfm, e.avg.lfa, 'LF'],
    ['f', e.avg.m2, e.avg.a2, '2 PTS'], ['f', e.avg.m3, e.avg.a3, '3 PTS'], ['v', f1(e.ev), 'ÉVAL'],
    ['rb', e.avg.ro, e.avg.rd, e.roPct, e.rdPct], ['bp', e.avg.bg, e.avg.pb], ['v', f1(e.avg.fp), 'FP']
  ] : [
    ['v', f1(e.pts), 'PTS', 'MARQUÉS'], ['v', f1(e.ptsAdv), 'PTS', 'ENCAISSÉS'], ['v', f1(e.ptsJR), 'PTS', 'ENCAISSÉS SUR\nJEU RAPIDE'], ['v', f1(e.rendOff), 'OFF', 'RENDEMENT', true], ['v', f1(e.rendDef), 'DEF', 'RENDEMENT', true],
    ['f', e.avg.m2, e.avg.a2, '2 PTS'], ['f', e.avg.m3, e.avg.a3, '3 PTS'], ['f', e.avg.m2 + e.avg.m3, e.avg.a2 + e.avg.a3, 'TOTAL'], ['f', e.avg.lfm, e.avg.lfa, 'LF'], ['v', f1(e.ev), 'ÉVAL'],
    ['rb', e.avg.ro, e.avg.rd, e.roPct, e.rdPct], ['v', f1(e.avg.fp), 'FP'], ['bp', e.avg.bg, e.avg.pb], ['v', f1(e.pbPoss), 'PB', 'PAR POSSESSION'], ['v', f1(e.bgPb), 'BG/PB', 'RATIO', true]
  ];
}
const nbm = n => n + ' MATCH' + (n > 1 ? 'S' : '');
export function drawTeam(c, d) {
  const { e, logos, cfg } = d;
  cadre(c, d, 'TEAM STATS');
  c.fillStyle = '#fff'; rr(c, 160, 230, 1280, 1610, 40); c.fill();
  fit(c, logos.u18, 230, 280, 250, 400); fit(c, logos.bbco, 560, 265, 440, 560); fit(c, logos.ligue, 1010, 270, 400, 340);
  txt(c, cfg.categorieEquipe || 'U18', 1215, 770, `120px ${CO}`, RED, 'center', 400);
  badge(c, nbm(e.n), 1410, 880);
  grid(c, 190, 1440, 5, teamCells(e, false));
  txt(c, 'ÉQUIPE', 40, 1968, `86px ${CO}`, '#fff', 'left');
}
export function drawPlayer(c, d) {
  const { j, a, e, logos, photo, cfg } = d;
  cadre(c, d, 'PLAYER STATS');
  c.fillStyle = '#fff'; rr(c, 160, 222, 606, 1618, 40); c.fill(); rr(c, 835, 230, 605, 1610, 40); c.fill();
  cover(c, photo, 160, 222, 608, 610, 40);
  fit(c, logos.bbco, 875, 255, 290, 360); txt(c, cfg.categorie || 'U18', 1300, 480, `130px ${CO}`, RED, 'center', 260);
  fit(c, logos.u18, 930, 630, 170, 265); fit(c, logos.ligue, 1130, 600, 290, 240);
  badge(c, nbm(a.n), 750, 905); badge(c, 'ÉQUIPE · ' + nbm(e.n), 1420, 905);
  grid(c, 160, 765, 3, [
    ['v', mmss(a.sec), 'MIN'], ['v', f1(a.pts), 'PTS'], ['f', a.avg.lfm, a.avg.lfa, 'LF'],
    ['f', a.avg.m2, a.avg.a2, '2 PTS'], ['f', a.avg.m3, a.avg.a3, '3 PTS'], ['v', f1(a.ev), 'ÉVAL'],
    ['rb', a.avg.ro, a.avg.rd], ['bp', a.avg.bg, a.avg.pb], ['v', f1(a.avg.fp), 'FP']
  ]);
  grid(c, 835, 1440, 3, teamCells(e, true));
  txt(c, '#' + (j.num ?? ''), 40, 1972, `100px ${CO}`, '#fff', 'left');
  txt(c, (j.prenom || '').toUpperCase(), 250, 1922, `bold 40px ${SA}`, '#e9bd6c', 'left', 560, 8);
  txt(c, (j.nom || '').toUpperCase(), 250, 1982, `60px ${CO}`, '#fff', 'left', 600);
}
// ---- feuille de match (paysage, à projeter ou envoyer) ----
export function drawMatch(c, d) {
  const { m, joueurs, logos, cfg, adv } = d; const e = m.stats.equipe, o = m.officiel || {};
  c.fillStyle = GRIS; c.fillRect(0, 0, MW, MH);
  if (d.fondMatch) c.drawImage(d.fondMatch, 0, 0, MW, 300); else { c.fillStyle = RED; c.fillRect(0, 0, MW, 300); }
  rond(c, logos.bbco, 150, 150, 110);
  txt(c, (d.sousTitre || '').toUpperCase(), 300, 82, `bold 26px ${SA}`, '#fff', 'left', 1100, 6);
  const gagne = e.pts > e.ptsAdv;
  txt(c, `BBCO  ${e.pts} – ${e.ptsAdv}  ${(adv || 'ADVERSAIRE').toUpperCase()}`, 296, 182, `100px ${CO}`, '#fff', 'left', 1250);
  c.font = `bold 30px ${SA}`; c.letterSpacing = '4px';
  const res = gagne ? 'VICTOIRE' : e.pts < e.ptsAdv ? 'DÉFAITE' : 'NUL'; const rw = c.measureText(res).width + 44;
  c.fillStyle = gagne ? '#fff' : NOIR; rr(c, 300, 214, rw, 54, 10); c.fill(); txt(c, res, 322, 252, `bold 30px ${SA}`, gagne ? RED : '#fff', 'left', 0, 4);
  (o.qt || []).forEach((q, i) => { if (!q) return; const x = 1500 + i * 102; c.fillStyle = 'rgba(0,0,0,.28)'; rr(c, x, 70, 92, 150, 12); c.fill(); txt(c, 'QT' + (i + 1), x + 46, 110, `bold 24px ${SA}`, '#e9bd6c', 'center', 0, 2); txt(c, String(q.n), x + 46, 160, `48px ${CO}`, '#fff'); txt(c, String(q.e), x + 46, 205, `36px ${CO}`, 'rgba(255,255,255,.75)'); });
  // tuiles équipe
  const tiles = [
    ['2 PTS', `${e.m2}/${e.a2}`, pc(e.m2, e.a2)], ['3 PTS', `${e.m3}/${e.a3}`, pc(e.m3, e.a3)], ['LANCERS FRANCS', `${e.lfm}/${e.lfa}`, pc(e.lfm, e.lfa)],
    ['REBONDS DÉF.', String(e.rd), e.rdPct != null ? Math.round(e.rdPct * 100) + '%' : ''], ['REBONDS OFF.', String(e.ro), e.roPct != null ? Math.round(e.roPct * 100) + '%' : ''],
    ['BALLONS GAGNÉS', String(e.bg), ''], ['BALLES PERDUES', String(e.pb), e.poss ? f1(e.pb / e.poss) + ' / poss.' : ''],
    ['PTS / POSSESSION', f1(e.poss ? e.pts / e.poss : null), 'déf. ' + f1((e.possDef || e.poss) ? e.ptsAdv / (e.possDef || e.poss) : null)],
    ['ENCAISSÉS JEU RAPIDE', String(e.ptsJR ?? '-'), ''], ['ENCAISSÉS 2E CHANCE', String(e.pts2c ?? '-'), ''], ['FAUTES PROVOQUÉES', String(e.fp), ''], ['ÉVAL ÉQUIPE', String(e.ev), '']
  ];
  tiles.forEach((t, i) => {
    const x = 40 + (i % 2) * 318, y = 330 + Math.floor(i / 2) * 116;
    c.fillStyle = '#fff'; rr(c, x, y, 302, 104, 14); c.fill(); c.strokeStyle = BORD; c.lineWidth = 2; c.stroke();
    c.fillStyle = RED; c.fillRect(x, y + 16, 6, 72);
    txt(c, t[0], x + 24, y + 34, `bold 18px ${SA}`, BROWN, 'left', 270, 2);
    txt(c, t[1], x + 24, y + 88, `52px ${CO}`, NOIR, 'left');
    if (t[2]) txt(c, t[2], x + 284, y + 88, `40px ${CO}`, RED, 'right');
  });
  // tableau joueurs
  const cols = [['#', 50, 'num'], ['JOUEUR', 250, 'nom'], ['MIN', 90, 'min'], ['PTS', 80, 'pts'], ['2 PTS', 100, 'p2'], ['3 PTS', 100, 'p3'], ['LF', 100, 'lf'], ['RO', 64, 'ro'], ['RD', 64, 'rd'], ['BG', 64, 'bg'], ['PB', 64, 'pb'], ['FP', 64, 'fp'], ['ÉVAL', 90, 'ev']];
  const X0 = 690, Y0 = 330; let x = X0;
  c.fillStyle = NOIR; rr(c, X0, Y0, 1190, 56, 12); c.fill();
  const xs = cols.map(([l, w]) => { const r = x; x += w; return r; });
  cols.forEach(([l, w], i) => txt(c, l, xs[i] + (i === 1 ? 14 : w / 2), Y0 + 37, `bold 20px ${SA}`, '#fff', i === 1 ? 'left' : 'center', w, 2));
  const rows = joueurs.slice().sort((a, b) => b.s.pts - a.s.pts || b.s.ev - a.s.ev);
  const maxP = Math.max(...rows.map(r => r.s.pts)), maxE = Math.max(...rows.map(r => r.s.ev));
  const rh = Math.min(54, Math.floor(650 / Math.max(rows.length, 1)));
  rows.forEach((r, k) => {
    const y = Y0 + 64 + k * rh; c.fillStyle = k % 2 ? '#fff' : '#faf6f6'; c.fillRect(X0, y, 1190, rh - 4);
    const s = r.s; const vals = { num: String(r.j?.num ?? ''), nom: r.nom, min: mmss(s.sec), pts: String(s.pts), p2: `${s.m2}/${s.a2}`, p3: `${s.m3}/${s.a3}`, lf: `${s.lfm}/${s.lfa}`, ro: s.ro, rd: s.rd, bg: s.bg, pb: s.pb, fp: s.fp, ev: String(s.ev) };
    cols.forEach(([l, w, k2], i) => {
      const hot = (k2 === 'pts' && s.pts === maxP && maxP > 0) || (k2 === 'ev' && s.ev === maxE && maxE > 0);
      const font = k2 === 'nom' ? `bold 24px ${NA}` : k2 === 'pts' || k2 === 'ev' ? `34px ${CO}` : `26px ${NA}`;
      txt(c, String(vals[k2]), xs[i] + (i === 1 ? 14 : w / 2), y + rh / 2 + 9, font, hot ? RED : NOIR, i === 1 ? 'left' : 'center', w - 8);
    });
  });
  c.fillStyle = NOIR; c.fillRect(0, MH - 46, MW, 46);
  txt(c, 'BEAUVAIS BASKET CLUB OISE · BBCO', 40, MH - 15, `bold 20px ${SA}`, '#fff', 'left', 0, 6);
  txt(c, (cfg.equipe || '').toUpperCase() + ' · ' + (cfg.saison || ''), MW - 40, MH - 15, `bold 20px ${SA}`, '#e9bd6c', 'right', 0, 4);
}
