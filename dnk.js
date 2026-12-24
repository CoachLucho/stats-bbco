// ===== Lecture d'un fichier Donkidunk (.dnk) =====
// Un .dnk est une petite base SQLite : chaque action y garde son moment dans la vidéo. Le CSV, lui, ne donne que l'ordre des clics.
// Ce module ne lit que les tables utiles (aucune bibliothèque, tout reste sur l'appareil).
const u8 = new TextDecoder('utf-8');
function sqlite(buf) {
  const B = new Uint8Array(buf), V = new DataView(B.buffer, B.byteOffset, B.byteLength);
  if (B.length < 512 || u8.decode(B.subarray(0, 15)) !== 'SQLite format 3') throw new Error('Ce fichier n’est pas un projet Donkidunk (.dnk).');
  const P = V.getUint16(16) === 1 ? 65536 : V.getUint16(16), U = P - B[20], enc = V.getUint32(56);
  const dec = enc === 2 ? new TextDecoder('utf-16le') : enc === 3 ? new TextDecoder('utf-16be') : u8;
  const abime = () => { throw new Error('Fichier .dnk incomplet ou abîmé : enregistrez-le de nouveau dans Donkidunk.'); };
  const vi = (A, o) => { let n = 0; for (let i = 0; i < 9; i++) { const x = A[o + i]; if (x === undefined) abime(); if (i === 8) return [n * 256 + x, 9]; n = n * 128 + (x & 127); if (x < 128) return [n, i + 1]; } };
  // contenu d'une ligne, avec ses pages de suite si elle est longue
  const contenu = (o, t) => { const X = U - 35; if (t <= X) return B.subarray(o, o + t);
    const M = Math.floor((U - 12) * 32 / 255) - 23, K = M + (t - M) % (U - 4), l = K <= X ? K : M, out = new Uint8Array(t); out.set(B.subarray(o, o + l)); let p = V.getUint32(o + l), f = l, g = 0;
    while (p && f < t && g++ < 1e5) { const d = (p - 1) * P; if (d + P > B.length) abime(); const n = Math.min(U - 4, t - f); out.set(B.subarray(d + 4, d + 4 + n), f); f += n; p = V.getUint32(d); }
    if (f < t) abime(); return out; };
  const ligne = (A, id) => { const D = new DataView(A.buffer, A.byteOffset, A.byteLength); let [h, o] = vi(A, 0), c = h; const L = [];
    while (o < h) { const [s, n] = vi(A, o); o += n; let v = null, t = 0;
      if (s >= 1 && s <= 6) { t = [0, 1, 2, 3, 4, 6, 8][s]; v = s === 1 ? D.getInt8(c) : s === 2 ? D.getInt16(c) : s === 3 ? (D.getInt8(c) * 65536 + D.getUint16(c + 1)) : s === 4 ? D.getInt32(c) : s === 5 ? D.getInt16(c) * 4294967296 + D.getUint32(c + 2) : Number(D.getBigInt64(c)); }
      else if (s === 7) { t = 8; v = D.getFloat64(c); } else if (s === 8) v = 0; else if (s === 9) v = 1;
      else if (s >= 12) { t = (s - 12) >> 1; v = s % 2 ? dec.decode(A.subarray(c, c + t)) : A.slice(c, c + t); }
      L.push(v); c += t; }
    return { id, L }; };
  const lire = racine => { const out = []; let g = 0;
    (function page(p) { if (g++ > 1e5 || p < 1 || p * P > B.length) abime(); const b = (p - 1) * P, h = b + (p === 1 ? 100 : 0), t = B[h], n = V.getUint16(h + 3);
      if (t === 13) for (let i = 0; i < n; i++) { let o = b + V.getUint16(h + 8 + 2 * i); const [s, x] = vi(B, o); o += x; const [id, y] = vi(B, o); out.push(ligne(contenu(o + y, s), id)); }
      else if (t === 5) { for (let i = 0; i < n; i++) page(V.getUint32(b + V.getUint16(h + 12 + 2 * i))); page(V.getUint32(h + 8)); } else abime(); })(racine);
    return out; };
  const T = Object.create(null); for (const { L } of lire(1)) if (L[0] === 'table') T[L[1]] = { r: L[3], sql: L[4] };
  return nom => { const t = T[nom]; if (!t) return []; const c = t.sql.slice(t.sql.indexOf('(') + 1, t.sql.lastIndexOf(')')).split(/,(?![^(]*\))/).map(x => x.trim().split(/[\s(]+/)[0].replace(/["'`\[\]]/g, '')).filter(x => !/^(FOREIGN|PRIMARY|UNIQUE|CHECK|CONSTRAINT)$/i.test(x));
    return lire(t.r).map(({ id, L }) => Object.assign(Object.create(null), { _r: id }, Object.fromEntries(c.map((k, i) => [k, L[i] ?? null])))); };
}
// Actions dans l'ordre du match : { c: catégorie, b: bouton, t: [tags], s: seconde du clic dans la vidéo }.
// Donkidunk enregistre le début de l'extrait vidéo, pris quelques secondes AVANT le clic, et ce recul change d'un bouton à l'autre
// (3 s pour un rebond, 10 s pour une défense…) : on rajoute donc ce recul pour ranger les actions selon le moment réel du clic.
// À égalité (vidéo arrêtée, saisie en direct), l'ordre de saisie est gardé.
export function lireDnk(buf) {
  const t = sqlite(buf), par = L => Object.fromEntries(L.map(x => [x.id, x])), C = par(t('category')), Bt = par(t('button')), G = par(t('tag')), E = t('timeline_entry').sort((a, b) => a._r - b._r), tags = {};
  for (const x of t('timeline_entry_tag').sort((a, b) => a._r - b._r)) if (G[x.tag_id]) (tags[x.timeline_entry_id] = tags[x.timeline_entry_id] || []).push(String(G[x.tag_id].name).trim());
  const L = E.map((e, i) => ({ c: String(C[e.category_id]?.name || '').trim(), b: String(Bt[e.button_id]?.name || '').trim(), t: tags[e.id] || [], s: Math.round(((+e.timestamp_start || 0) + (+Bt[e.button_id]?.before || 0)) * 10) / 10, i }));
  const deplacees = [...L].sort((a, b) => a.s - b.s || a.i - b.i), n = deplacees.filter((x, k) => k && x.i < deplacees[k - 1].i).length;
  return { events: deplacees.map(({ i, ...x }) => x), rangees: n };
}
