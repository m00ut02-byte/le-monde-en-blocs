import { B, Grid, melangeBarrage } from '../../../kit/voxel';
import type { V3 } from '../../../kit/camera';
import { CREST, DAM_X0, DAM_X1, damZ, getMonde, MARSH, Monde } from '../../../castor/monde';

// Monde du chapitre C1 : le monde du test (castor/monde.ts) dont le barrage est « remixé »
// avec les blocs variés du kit (correction n° 4 : plus de « moquette » de boue sombre).
// La grille est une COPIE (la grille du test reste intacte pour qui l'utilise encore) ;
// elle est mémorisée au niveau du module : <VoxelWorld> met ses maillages en cache par grille,
// donc tous les plans (et le chapitre C2 qui continue la montée) doivent passer CETTE instance.

export type MondeC1 = Monde & {
  /** crête du barrage échantillonnée d'un bout à l'autre (dessus de la crête), pour la ligne de mesure */
  damPath: V3[];
  /** centre de la boîte englobante de la crête (cible des vues de dessus) */
  damMilieu: V3;
};

/** Le bloc appartient-il au corps du barrage (boue, branchages, bâtons) ? */
const estMatiereBarrage = (id: number) => id === B.mud || id === B.dam || id === B.branches;

/** Copie d'une grille (garde la classe d'origine : FloorGrid et son plancher virtuel). */
function copieGrille(g: Grid): Grid {
  const c = Object.create(Object.getPrototypeOf(g)) as Grid;
  Object.assign(c, g);
  (c as unknown as { d: Uint8Array }).d = g.d.slice();
  return c;
}

/**
 * Décalage (vers l'aval, −Z) du tracé de mesure : vu du ciel, la masse brune du barrage est surtout
 * son talus aval ; un tracé sur la crête exacte (bord du lac) se lisait « sur l'eau ».
 */
export const DECALAGE_TRACE = -4;

/** Tracé du barrage (n points, d'une extrémité à l'autre), au milieu de la bande brune vue du ciel. */
function tracerCrete(ends: [V3, V3], n = 41): V3[] {
  const x0 = ends[0][0], x1 = ends[1][0];
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    return [x, CREST + 0.5, damZ(x) + DECALAGE_TRACE] as V3;
  });
}

let cache: MondeC1 | null = null;

/** Monde de C1 (mémorisé). Même repère et mêmes constantes que castor/monde.ts. */
export function getMondeC1(): MondeC1 {
  if (cache) return cache;
  const m = getMonde();
  const g = copieGrille(m.grid);
  const air = (x: number, y: number, z: number) => {
    const v = g.get(x, y, z);
    return v === B.air || v === B.water || v === B.reeds;
  };
  // remixe : seulement dans la bande du barrage (au-dessus du fond de la vallée), hors lac profond
  for (let z = 120; z < 200; z++) {
    for (let x = DAM_X0 - 2; x <= DAM_X1 + 2; x++) {
      const sd = z + 0.5 - damZ(x + 0.5);
      if (sd < -12.5 || sd > 6.5) continue;
      for (let y = MARSH - 1; y <= CREST + 2; y++) {
        const id = g.get(x, y, z);
        if (!estMatiereBarrage(id)) continue;
        const surface = air(x, y + 1, z) || air(x + 1, y, z) || air(x - 1, y, z) || air(x, y, z + 1) || air(x, y, z - 1);
        // crête sous le héros : on garde une marche régulière (il y pose sa bûche), mais variée
        g.set(x, y, z, melangeBarrage(x, y, z, surface));
      }
    }
  }
  const damPath = tracerCrete(m.damEnds);
  const xs = damPath.map((p) => p[0]), zs = damPath.map((p) => p[2]);
  const damMilieu: V3 = [(Math.min(...xs) + Math.max(...xs)) / 2, CREST + 1, (Math.min(...zs) + Math.max(...zs)) / 2];
  cache = { ...m, grid: g, damPath, damMilieu };
  return cache;
}
