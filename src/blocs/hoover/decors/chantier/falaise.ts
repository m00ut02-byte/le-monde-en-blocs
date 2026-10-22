import { fbm, hash2 } from '../../../kit/noise';
import { B, Grid } from '../../../kit/voxel';
import { memo } from '../../../parachute/decors/interieurs/outils';

// Falaise du Black Canyon vue depuis le chantier : une paroi de roche volcanique (blocs de 2 m) le long de Z,
// qui recule en montant (le canyon s'évase). Grille construite UNE fois ; posée deux fois (est, et ouest en miroir).
// Repère local du groupe : x = distance au milieu du canyon (m), y = hauteur par rapport au chantier, z = nord-sud.

export const FALAISE = { pas: 2, x0: 46, y0: -80, z0: -220, nx: 44, ny: 110, nz: 140 };
/** pose de la grille : <group position={POSE_FALAISE.position} scale={FALAISE.pas}> */
export const POSE_FALAISE = { position: [46, -80, -220] as [number, number, number] };

/** x de la paroi (m depuis l'axe du canyon) à la hauteur y et au z donnés */
export const faceFalaise = (y: number, z: number) =>
  76 + 0.36 * y + 14 * (fbm(z / 46, y / 34, 1201) - 0.5) + 5 * (fbm(z / 11, y / 9, 1202) - 0.5);

export const grilleFalaise = memo(() => {
  const { pas, x0, y0, z0, nx, ny, nz } = FALAISE;
  const g = new Grid(nx, ny, nz);
  for (let gz = 0; gz < nz; gz++) {
    const z = z0 + gz * pas;
    // sommet de la falaise : plateau à ≈ 150 m au-dessus du chantier, crénelé
    const sommet = 140 + 18 * fbm(z / 60, 3, 1203);
    for (let gy = 0; gy < ny; gy++) {
      const y = y0 + gy * pas;
      if (y > sommet) break;
      const fx = faceFalaise(y, z);
      for (let gx = 0; gx < nx; gx++) {
        const x = x0 + gx * pas;
        if (x < fx || x > fx + 12) continue;
        g.set(gx, gy, gz, B.roche);
      }
    }
  }
  return g;
});

/** teinte de la roche : sombre, par grandes plages et par lits */
export const tintFalaise = (x: number, y: number, z: number) => 0.34 + 0.12 * fbm(x / 6 + z / 9, y / 4, 1204) + 0.05 * hash2(x, y * 7 + z, 1205);
/** nuance brun-rouille (volcanique), plus rouge par endroits */
export const nuanceFalaise = (x: number, y: number, z: number): [number, number, number] => {
  const r = fbm(z / 14, y / 10, 1206);
  return [1.2 + 0.14 * r, 0.84 - 0.05 * r, 0.66 - 0.08 * r];
};
