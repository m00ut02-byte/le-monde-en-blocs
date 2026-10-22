// La Grande-Bretagne (île principale) en [longitude, latitude], tracée à la main (≈ 15 km près), sens horaire
// depuis le nord de l'Écosse. Sert à poser sa silhouette en blocs À LA MÊME ÉCHELLE sur la zone des buttes.

export const GB_TRACE: [number, number][] = [
  [-3.37, 58.67], [-3.05, 58.64], [-3.09, 58.44], [-3.65, 58.12], [-4.0, 57.87], [-4.22, 57.5], [-3.87, 57.6], [-3.28, 57.72],
  [-2.0, 57.69], [-1.78, 57.5], [-2.08, 57.15], [-2.47, 56.7], [-2.97, 56.46], [-2.58, 56.28], [-3.19, 56.03], [-2.5, 56.0],
  [-2.0, 55.77], [-1.6, 55.4], [-1.43, 55.0], [-1.1, 54.6], [-0.61, 54.49], [-0.08, 54.12], [0.11, 53.6], [0.34, 53.14],
  [0.2, 52.88], [0.8, 52.97], [1.3, 52.93], [1.73, 52.6], [1.76, 52.45], [1.6, 52.1], [1.35, 51.96], [0.9, 51.75],
  [0.6, 51.5], [1.45, 51.38], [1.32, 51.13], [0.98, 50.91], [0.25, 50.73], [-0.14, 50.82], [-0.79, 50.72], [-1.1, 50.8],
  [-1.88, 50.71], [-2.45, 50.56], [-2.94, 50.71], [-3.4, 50.61], [-3.64, 50.22], [-4.14, 50.33], [-4.75, 50.33],
  [-5.2, 49.96], [-5.71, 50.07], [-5.48, 50.21], [-5.07, 50.42], [-4.52, 51.02], [-3.47, 51.2], [-2.98, 51.33], [-2.65, 51.6],
  [-3.17, 51.45], [-3.95, 51.58], [-4.3, 51.56], [-4.7, 51.65], [-5.3, 51.86], [-4.98, 52.02], [-4.08, 52.41], [-4.06, 52.72],
  [-4.77, 52.8], [-4.3, 53.15], [-4.6, 53.4], [-3.83, 53.33], [-3.1, 53.3], [-3.0, 53.45], [-3.0, 53.65], [-3.05, 53.85],
  [-2.9, 54.07], [-3.23, 54.1], [-3.64, 54.51], [-3.55, 54.64], [-3.3, 54.95], [-4.05, 54.83], [-4.86, 54.63], [-5.03, 54.95],
  [-4.63, 55.46], [-4.9, 55.85], [-5.3, 55.6], [-5.8, 55.3], [-5.6, 55.9], [-5.47, 56.41], [-6.23, 56.73], [-5.83, 57.0],
  [-5.71, 57.28], [-5.8, 57.5], [-5.7, 57.73], [-5.16, 57.9], [-5.24, 58.15], [-5.0, 58.62], [-4.42, 58.53],
  [-3.52, 58.6],
];
/** Centre de la silhouette (lat, lon) : il est posé sur le centre de la zone des buttes. */
export const GB_CENTRE: [number, number] = [54.2, -2.6];

const dansPolygone = (x: number, y: number, p: [number, number][]) => {
  let dedans = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
};

export type CaseGB = { x: number; z: number; bord: boolean; ordre: number };
let cases: CaseGB[] | null = null;
/** Taille d'une case de la silhouette (m). */
export const CASE_GB = 16000;
/**
 * Cases de la silhouette (centres en mètres dans le plan tangent : +x = est, +z = sud, centrées sur GB_CENTRE),
 * `bord` = case du contour, `ordre` 0 (nord) → 1 (sud) pour l'apparition.
 */
export function casesGB(): CaseGB[] {
  if (cases) return cases;
  const [lat0, lon0] = GB_CENTRE;
  const kx = 111195 * Math.cos((lat0 * Math.PI) / 180), kz = 111195;
  const pts = GB_TRACE.map(([lo, la]) => [(lo - lon0) * kx, -(la - lat0) * kz] as [number, number]);
  const dedans = (i: number, k: number) => dansPolygone(i * CASE_GB, k * CASE_GB, pts);
  const res: CaseGB[] = [];
  const n = 40;
  let zmin = Infinity, zmax = -Infinity;
  for (let k = -n; k <= n; k++)
    for (let i = -n; i <= n; i++) {
      if (!dedans(i, k)) continue;
      const bord = !dedans(i + 1, k) || !dedans(i - 1, k) || !dedans(i, k + 1) || !dedans(i, k - 1);
      res.push({ x: i * CASE_GB, z: k * CASE_GB, bord, ordre: 0 });
      zmin = Math.min(zmin, k * CASE_GB);
      zmax = Math.max(zmax, k * CASE_GB);
    }
  for (const c of res) c.ordre = (c.z - zmin) / (zmax - zmin);
  cases = res;
  return res;
}
