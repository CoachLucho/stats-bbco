// Petits outils communs à plusieurs fichiers (écrits une seule fois ici, pour qu'une correction vaille partout)

// texte sûr dans une page (les caractères spéciaux du HTML sont neutralisés)
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// pourcentage [réussis ÷ tentés, tentés] seulement à partir de n tentatives (sinon null : pas classé)
export const pctMin = (m, a, n) => a >= n ? [m / a, a] : null;

// meilleur (« best », jaune) / moins bon (« worst », rouge) d'une colonne de valeurs ;
// une valeur peut être [%, tentés] : à égalité de %, le plus de tentés l'emporte ; 3 ex æquo ou plus : pas de couleur
export function extremes(vals, sens) {
  const it = x => x == null ? null : Array.isArray(x) ? x : [x, 0];
  const v = vals.map(it).filter(x => x && !isNaN(x[0])); if (v.length < 2) return () => '';
  const p = v.map(x => x[0]), mx = Math.max(...p), mn = Math.min(...p); if (mx === mn) return () => '';
  const choisir = cible => { const c = v.filter(x => x[0] === cible), ma = Math.max(...c.map(x => x[1])), sel = c.filter(x => x[1] === ma); return sel.length >= 3 ? null : [cible, ma]; };
  const B = choisir(sens > 0 ? mx : mn), Wo = choisir(sens > 0 ? mn : mx);
  return x => { const y = it(x); if (!y || isNaN(y[0])) return ''; if (B && y[0] === B[0] && y[1] === B[1]) return 'best'; if (Wo && y[0] === Wo[0] && y[1] === Wo[1]) return 'worst'; return ''; };
}

// distance entre deux mots (nombre de lettres à changer, ajouter ou retirer)
export const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };

// lecteur de PDF : chargé seulement à la première lecture d'un PDF (gros fichier)
let pdfjs = null;
export async function chargerPdf() {
  if (!pdfjs) { const p = await import('./pdf.min.js'); p.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.js', import.meta.url).href; pdfjs = p; }
  return pdfjs;
}
