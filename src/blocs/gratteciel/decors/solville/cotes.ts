import { deformePoint, EtatDeformation } from '../deformation';

// Cotes du sol, du radier, des pieux et de la ville (vidéo 17). 1 u = 1 m, sol à y = 0, coupe au plan z = 0 (vue depuis +Z).

export const COTES_SOL = {
  /** le bloc de sol s'étend loin (bords perdus dans la brume) ; la coupe détaillée utile est x ∈ [−80, 80] */
  etendue: 1500,
  fond: -60,
  remblai: -6,
  argile: -32,
  /** fosse réservée à la tour (le sol ne la traverse jamais) : x, z ∈ [−24, 24] (moitié z ≤ 0), y ∈ [−12, 0] */
  fosse: { demi: 24, bas: -12 },
  radier: { demi: 24, bas: -3, haut: 0, avant: 1.0 },
  pieux: { pas: 9, n: 5, diametre: 1.6, haut: -3, bas: -36, avant: 0.8 },
  /** l'esplanade de la tour, libre de bâtiments */
  esplanade: 34,
  /** rues : bandes de 12 m centrées à 40 + 70 k (en |x| et en −z), trottoirs de 3 m */
  rue: { debut: 34, pas: 70, largeur: 12, trottoir: 3 },
} as const;

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const seg = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const H = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Le parc d'un îlot (même règle entière que le shader du sol). i : colonne (0 = esplanade), j : rangée (0 = bord de coupe). */
export const estParc = (i: number, j: number) => j > 0 && (((i * 3 + j * 5) % 7) + 7) % 7 === 0;

/** Bornes d'un îlot (x0, x1, z0, z1), z négatifs. */
export function ilot(i: number, j: number): [number, number, number, number] {
  const R = COTES_SOL.rue;
  const bx = (k: number): [number, number] => {
    if (k === 0) return [-R.debut, R.debut];
    const a = R.debut + R.largeur + (Math.abs(k) - 1) * R.pas;
    const b = a + R.pas - R.largeur;
    return k > 0 ? [a, b] : [-b, -a];
  };
  const [x0, x1] = bx(i);
  if (j === 0) return [x0, x1, -R.debut, 0];
  const a = R.debut + R.largeur + (j - 1) * R.pas;
  return [x0, x1, -(a + R.pas - R.largeur), -a];
}

/** Polygone de la base de la tour (moitié basse, 20 premiers mètres) une fois déformée, dans le plan XY. */
export function polygoneTour(e?: EtatDeformation): [number, number][] | null {
  if (!e) return null;
  const pts: [number, number][] = [];
  const ys = [0, 5, 10, 20, 40];
  for (const y of [...ys].reverse()) pts.push(deformePoint([-20, y, 0], e).slice(0, 2) as [number, number]);
  for (const y of ys) pts.push(deformePoint([20, y, 0], e).slice(0, 2) as [number, number]);
  return pts; // contour : haut gauche → bas gauche → bas droit → haut droit
}

/** Ordonnée la plus basse de la tour dans la bande verticale [x0, x1] (Infinity si la tour n'y est pas). */
export function basTour(poly: [number, number][] | null, x0: number, x1: number, marge = 0.1): number {
  if (!poly) return Infinity;
  let m = Infinity;
  const a = x0 - marge, b = x1 + marge;
  const n = poly.length;
  for (let k = 0; k < n; k++) {
    const [px, py] = poly[k];
    if (px >= a && px <= b) m = Math.min(m, py);
    const [qx, qy] = poly[(k + 1) % n];
    for (const xs of [a, b]) {
      if ((px - xs) * (qx - xs) <= 0 && px !== qx) m = Math.min(m, py + ((qy - py) * (xs - px)) / (qx - px));
    }
  }
  return m - marge;
}
