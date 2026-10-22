import React from 'react';
import { VoxelWorld } from '../../../kit/World';
import { B, Grid, MeshOptions, nuanceDesert } from '../../../kit/voxel';
import { hash2 } from '../../../kit/noise';
import { reliefPlateau, teinteMonde, ZONE } from '../../decors/plateau/terrain';

// AVANT-PLAN ROCHEUX des grands reculs de C2. Le Plateau n'est détaillé en cubes qu'entre z = 96 et 346 ; plus au
// sud (là où se tiennent les caméras de S03 et de S04) le sol n'est qu'un plan peint : vu de près il fait un tiers
// bas d'image flou et uni. On prolonge donc ici le RELIEF du plateau (les mêmes dalles rocheuses de +1 / +2 et les
// mêmes blocs épars, lus dans reliefPlateau : ils tombent pile sur les dalles peintes du sol lointain) par de vrais
// cubes, qui prennent le soleil rasant et portent de longues ombres. Aucune dune, rien d'autre que de la roche.
// Contournement local d'une limite de la brique « plateau » (signalée dans le rapport) : rien n'y est modifié.

const X0 = -420, X1 = 420, Z0 = 200, Z1 = 540;
const dansZone = (i: number, k: number) => i >= ZONE.x0 && i < ZONE.x0 + ZONE.sx && k >= ZONE.z0 && k < ZONE.z0 + ZONE.sz;

// Grille mémorisée au niveau du module : construite une fois, la même instance pour S03 et S04 (maillage en cache).
let grille: Grid | null = null;
function getGrille(): Grid {
  if (grille) return grille;
  const g = new Grid(X1 - X0, 2, Z1 - Z0);
  for (let k = Z0; k < Z1; k++)
    for (let i = X0; i < X1; i++) {
      if (dansZone(i, k)) continue;
      const r = reliefPlateau(i, k);
      for (let y = 0; y < r; y++) g.set(i - X0, y, k - Z0, hash2(i, k, 12) < 0.12 ? B.eclats : B.roche);
    }
  grille = g;
  return g;
}
const TEINTE: MeshOptions['tint'] = (x, y, z, id) => teinteMonde(x + X0, y, z + Z0, id);

/** Les dalles rocheuses au sud, à l'est et à l'ouest de la zone détaillée du plateau (monde : posées sur y = 0). */
export const RocherAvantPlan: React.FC = () => <VoxelWorld grid={getGrille()} position={[X0, 0, Z0]} tint={TEINTE} nuance={nuanceDesert} />;
