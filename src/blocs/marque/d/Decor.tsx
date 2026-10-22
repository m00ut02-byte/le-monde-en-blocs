import React from 'react';
import { AbsoluteFill } from 'remotion';
import { GOLDEN_HOUR, Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Castor } from '../../castor/Castor';
import { Dring } from './Dring';
import { STYLE_DRING, STYLE_EXTERIEUR } from './palette';

// Vue de contrôle « narrateur » : Dring posé dans un décor de vidéo (lumière dorée du kit,
// à côté du castor), pour vérifier qu'il tient la même lumière que les vidéos.
// Rendu : MarqueDPlanche avec --props='{"vue":"decor"}' (ou "decor-studio" pour comparer les deux styles).

let grille: Grid | null = null;
function decor(): Grid {
  if (grille) return grille;
  const g = new Grid(40, 14, 40);
  for (let z = 0; z < 40; z++)
    for (let x = 0; x < 40; x++) {
      g.fill(x, 0, z, x, 1, z, B.stone);
      g.set(x, 2, z, B.dirt);
      g.set(x, 3, z, hash2(x, z, 4) > 0.9 ? B.coarse : B.grass);
    }
  const arbre = (x: number, z: number, h: number, i: number) => {
    g.fill(x, 4, z, x, 4 + h, z, i % 2 ? B.birch : B.log);
    for (let k = 2; k <= h + 1; k++) {
      const r = Math.max(0, Math.floor((h + 2 - k) / 2));
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > h)) g.set(x + dx, 4 + k, z + dz, i % 3 ? B.spruce : B.aspen);
    }
  };
  for (let i = 0; i < 16; i++) arbre(2 + Math.floor(hash2(i, 1, 3) * 36), 1 + Math.floor(hash2(i, 2, 3) * 6), 4 + Math.floor(hash2(i, 3, 3) * 4), i);
  grille = g;
  return g;
}

export const VueDecor: React.FC<{ f: number; largeur: number; hauteur: number; studio?: boolean }> = ({ f, largeur, hauteur, studio = false }) => (
  <AbsoluteFill>
    <Stage width={largeur} height={hauteur} cam={{ pos: [20.5, 5.7, 28.5], target: [20, 4.75, 20], fov: 23, bokeh: 2 }} look={GOLDEN_HOUR} shadowSize={5} shadowCenter={[20, 4, 20]}>
      <VoxelWorld grid={decor()} />
      <Castor f={f} action="idle" at={[19.2, 4, 20]} yaw={18} graine="voisin" />
      <Dring f={f} at={[20.8, 4, 20.2]} rot={[0, -12, 0]} scale={0.85} expression="curieux" style={studio ? STYLE_DRING : STYLE_EXTERIEUR} />
    </Stage>
  </AbsoluteFill>
);
