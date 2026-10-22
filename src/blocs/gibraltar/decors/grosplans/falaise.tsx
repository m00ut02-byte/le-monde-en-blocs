import React from 'react';
import type { V3 } from '../../../kit/camera';
import { VoxelWorld } from '../../../kit/World';
import { B } from '../../../kit/voxel';
import { baseTuile, Boites, geoNappe, GrillePeinte, h, hash2, lerp, memo, Nappe, vnoise, clamp } from './commun';
import type { Boite } from './commun';

// FALAISE DU BASSIN ANCIEN (S11), 1 unité = 1 m : paroi de 40 m de strates franches (gypse blanc au pied, marnes,
// grès ocre, argiles rouges, calcaires crème ; bancs durs en saillie, bancs tendres en retrait), face au sud (plan z ≈ 0,
// le bassin vers +z), fond de bassin salé blanc. `niveau` 0 → 1 : l'Atlantique monte de FALAISE.yBas à FALAISE.yHaut
// (≈ 30 m), les strates disparaissent l'une après l'autre ; écume qui bat le pied, embruns, plaques d'écume qui filent.

export const FALAISE = { yBas: -2.5, yHaut: 28, pied: -4, sommet: 36 };
/** hauteur de l'eau pour `niveau` 0…1 */
export const niveauFalaise = (niveau: number) => lerp(FALAISE.yBas, FALAISE.yHaut, clamp(niveau, 0, 1));

/** strates de bas en haut : épaisseur (m), couleur, saillie (m) */
export const STRATES: [number, string, number][] = [
  [3, '#d8d4ca', 0.6],
  [4, '#8a867e', 0],
  [3, '#a88a62', 1.6],
  [4, '#86594a', 0.3],
  [3, '#c8bca2', 2.1],
  [4, '#6a5446', 0.2],
  [3, '#b49a6c', 1.4],
  [3, '#7a5e5c', 0.4],
  [4, '#a8a49a', 2.2],
  [4, '#946650', 0.8],
  [5, '#cdc2a6', 1.6],
];
const BASE = baseTuile('rocheStrate');
const X0 = -60, NX = 120, Z0 = -10, NZ = 15;
const NYF = FALAISE.sommet - FALAISE.pied + 1;
/** z de la face de la paroi par colonne i et rangée j (rempli avec la grille) */
const FACE = new Float32Array(NX * NYF);
const grilleFalaise = memo(() => {
  const ny = NYF;
  const g = new GrillePeinte(NX, ny, NZ);
  for (let i = 0; i < NX; i++) {
    const x = X0 + i + 0.5;
    // la paroi ondule en plan (avancées, rentrants)
    const plan = 2.2 * vnoise(x / 18, 0, 4) + 0.8 * vnoise(x / 6, 1, 9);
    let y = FALAISE.pied;
    STRATES.forEach(([ep, c, saillie], s) => {
      for (let e = 0; e < ep; e++, y++) {
        const j = y - FALAISE.pied;
        const ronge = 0.9 * hash2(i >> 1, s, 13) + 0.5 * vnoise(x / 4, y / 3, 2);
        const avant = Math.round(plan + saillie - ronge + (e === ep - 1 && saillie > 1 ? 0.6 : 0));
        const kMax = Math.min(NZ - 1, -Z0 + avant);
        const teinte = (hash2(i >> 2, j, 7) - 0.5) * 0.08;
        const col = '#' + mixHex(c, teinte);
        for (let k = 0; k <= kMax; k++) g.pose(i, j, k, B.roche, col, BASE);
        FACE[i + NX * j] = Z0 + kMax + 1;
      }
    });
    // plateau au sommet : un lit de croûte brune
    for (let k = 0; k < NZ - 4; k++) g.pose(i, FALAISE.sommet - FALAISE.pied, k, B.roche, '#8a6a4a', BASE);
  }
  return g;
});
function mixHex(c: string, d: number) {
  const n = parseInt(c.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + d)))).toString(16).padStart(2, '0');
  return f((n >> 16) & 255) + f((n >> 8) & 255) + f(n & 255);
}
// fond du bassin salé (croûte blanche, flaques), éboulis au pied
const grilleFond = memo(() => {
  const g = new GrillePeinte(NX, 3, 60);
  for (let k = 0; k < 60; k++)
    for (let i = 0; i < NX; i++) {
      const x = X0 + i + 0.5, z = k + 0.5;
      const eboulis = Math.max(0, 2.6 - z * 0.5 + 1.2 * vnoise(x / 3, z / 3, 6));
      const hh = 1 + Math.min(2, Math.round(eboulis));
      for (let j = 0; j < hh; j++) g.pose(i, j, k, B.roche, j > 0 ? '#9a8068' : hash2(i >> 1, k >> 1, 3) < 0.6 ? '#e8e2d4' : '#d8cfbc', BASE);
    }
  return g;
});
// buissons secs sur le plateau
const BUISSONS: V3[] = Array.from({ length: 26 }, (_, i) => [X0 + 4 + h(i, 91) * (NX - 8), FALAISE.sommet + 1, -9 + h(i, 92) * 6] as V3);
const nappeFalaise = memo(() => geoNappe(-500, -2, 500, 600, 4, (_x, z) => [10, Math.max(0, z + 1)]));


export type FalaiseBassinProps = {
  f: number;
  /** 0 → 1 : l'eau monte de FALAISE.yBas à FALAISE.yHaut */
  niveau: number;
};

export const FalaiseBassin: React.FC<FalaiseBassinProps> = ({ f, niveau }) => {
  const y = niveauFalaise(niveau);
  const falaise = grilleFalaise(), fond = grilleFond();
  const jy = clamp(Math.round(y - FALAISE.pied), 0, NYF - 1);
  const faceZ = (x: number) => {
    const i = clamp(Math.floor(x - X0), 0, NX - 1);
    return Math.max(FACE[i + NX * jy], FACE[i + NX * Math.min(NYF - 1, jy + 1)]);
  };
  // écume qui bat le pied de la paroi (vagues qui montent et retombent), embruns
  const ecume: Boite[] = [];
  const embruns: Boite[] = [];
  for (let i = 0; i < 260; i++) {
    const x = -40 + (i / 260) * 80 + (h(i, 1) - 0.5) * 0.4;
    const z = faceZ(x) + 0.2 + h(i, 2) * 1.6;
    const vague = Math.max(0, Math.sin(f / 7 + i * 0.37 + Math.sin(i * 0.11) * 3));
    ecume.push({ p: [x, y + 0.15 + 0.9 * vague * (1 - (z - faceZ(x)) / 2), z], s: [0.45 + 0.4 * h(i, 3), 0.3 + 0.5 * vague, 0.4 + 0.3 * h(i, 4)], c: h(i, 5) < 0.3 ? '#dfe8e4' : '#f6faf8' });
    if (i % 3 === 0) {
      const P = 22 + Math.floor(h(i, 6) * 18);
      const t = ((f + i * 3) % P) / 30;
      const vy = 3 + 3 * h(i, 7);
      const yy = y + 0.5 + vy * t - 4.9 * t * t;
      if (yy > y) embruns.push({ p: [x + (h(i, 8) - 0.5) * t * 2, yy, faceZ(x) + 0.5 + t * 1.8], s: 0.18 + 0.2 * (1 - t), c: '#ffffff' });
    }
  }
  // plaques d'écume et remous qui filent vers +x sur la nappe
  const plaques: Boite[] = [];
  for (let i = 0; i < 250; i++) {
    const v = 0.25 + 0.35 * h(i, 11);
    const x = ((h(i, 12) * 140 + f * v) % 140) - 70;
    const z = 1.5 + Math.pow(h(i, 13), 2) * 40;
    plaques.push({ p: [x, y + 0.02, z], s: [0.5 + 1.1 * h(i, 14), 0.03, 0.3 + 0.5 * h(i, 15)], c: h(i, 16) < 0.5 ? '#d8e6e2' : '#c4d8d4', r: [0, h(i, 17) * 40 - 20, 0] });
  }
  const buissons: Boite[] = [];
  BUISSONS.forEach((b, i) => {
    for (let k = 0; k < 5; k++) buissons.push({ p: [b[0] + (h(i * 5 + k, 21) - 0.5) * 1.2, b[1] + 0.25 + h(i * 5 + k, 22) * 0.6, b[2] + (h(i * 5 + k, 23) - 0.5) * 1.2], s: 0.5 + 0.3 * h(i * 5 + k, 24), c: k % 2 ? '#6a6a3a' : '#7d7442', r: [0, 0.6 * k, 0] });
  });
  return (
    <group>
      <group position={[X0, FALAISE.pied, Z0]}>
        <VoxelWorld grid={falaise.grid} nuance={falaise.nuance} />
      </group>
      <group position={[X0, FALAISE.pied - 1, 0]}>
        <VoxelWorld grid={fond.grid} nuance={fond.nuance} />
      </group>
      <Boites boites={buissons} max={160} rugosite={0.9} ombres />
      <Boites boites={ecume} max={300} rugosite={0.55} />
      <Boites boites={embruns} max={128} rugosite={0.5} opacite={0.85} />
      <Boites boites={plaques} max={256} rugosite={0.6} />
      <Nappe geo={nappeFalaise()} y={y} />
    </group>
  );
};
