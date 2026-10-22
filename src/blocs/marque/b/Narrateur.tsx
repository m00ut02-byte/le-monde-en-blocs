import React, { useMemo } from 'react';
import type { Cam } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { B, Grid } from '../../kit/voxel';
import { VoxelWorld } from '../../kit/World';
import { wobble } from '../../../anim/motion';
import { boucheParole, Memo } from './Mascotte';

// Piste B — essai « narrateur » : Mémo posé dans le monde des vidéos (blocs du kit, heure dorée),
// pour vérifier qu'il tient dans la même lumière que le castor, et qu'il PARLE : la bouche change de forme
// pendant les mots (minutage factice ici ; plus tard, celui des mots de la voix), le corps ponctue chaque
// début de mot d'un petit rebond et la main accompagne. Fonction pure de f.

function clairiere(): Grid {
  const g = new Grid(48, 20, 64);
  for (let z = 0; z < 64; z++)
    for (let x = 0; x < 48; x++) {
      g.fill(x, 0, z, x, 1, z, B.dirt);
      g.set(x, 2, z, hash2(x, z, 21) > 0.93 ? B.coarse : B.grass);
    }
  // lisière au fond : épicéas et trembles dorés
  for (let i = 0; i < 26; i++) {
    const x = 2 + Math.floor(hash2(i, 1, 33) * 44), z = 2 + Math.floor(hash2(i, 2, 33) * 14);
    const h = 5 + Math.floor(hash2(i, 3, 33) * 5);
    const feuille = i % 3 ? B.spruce : B.aspen;
    g.fill(x, 3, z, x, 3 + h, z, i % 3 ? B.log : B.birch);
    for (let k = 2; k <= h + 1; k++) {
      const r = Math.max(0, Math.floor((h + 2 - k) / 2));
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > h)) g.set(x + dx, 3 + k, z + dz, feuille);
    }
  }
  // une bûche couchée près de lui
  g.fill(21, 3, 45, 23, 3, 45, B.log);
  return g;
}

const LOOK: Look = { ...GOLDEN_HOUR, sunDir: [-0.7, 0.34, 0.3], fogNear: 30, fogFar: 160 };
const CAM: Cam = { pos: [25.6, 3.5, 54.6], target: [24.58, 4.0, 48], fov: 30, bokeh: 2.6, focus: 6.7 };

/** Minutage factice de 2 s de parole : [début, fin] de chaque mot, en images. */
export const MOTS_DEMO: [number, number][] = [
  [0, 9],
  [11, 19],
  [21, 33],
  [38, 46],
  [48, 59],
];

export const NarrateurScene: React.FC<{ f: number; width: number; height: number }> = ({ f, width, height }) => {
  const grille = useMemo(clairiere, []);
  const bouche = boucheParole(f, MOTS_DEMO) ?? 'sourire';
  // chaque début de mot donne un petit élan (écrasement puis étirement amorti) et un hochement
  const elan = MOTS_DEMO.reduce((s, [a]) => s + wobble(f, a, 1, 3.2, 9), 0);
  const geste = Math.sin((f / 21) * 2 * Math.PI);
  return (
    <Stage width={width} height={height} cam={CAM} look={LOOK} shadowSize={9} shadowCenter={[24.5, 3, 48]}>
      <VoxelWorld grid={grille} />
      <Memo
        f={f}
        at={[24.5, 3, 48]}
        yaw={14}
        pose={{ expr: 'neutre', bouche, penche: [2.5 * elan, 0, -4 + 1.5 * geste], etire: 1 + 0.035 * elan, mainD: [0.08 + 0.03 * geste, 0.46 + 0.05 * geste, 0.05], mainG: [0, 0.03 * elan, 0] }}
      />
    </Stage>
  );
};
