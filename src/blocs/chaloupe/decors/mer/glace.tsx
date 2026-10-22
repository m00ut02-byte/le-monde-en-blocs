import React from 'react';
import type { V3 } from '../../../kit/camera';
import { VoxelWorld } from '../../../kit/World';
import { B, Grid } from '../../../kit/voxel';
import { fbm, hash2 } from '../../../kit/noise';
import { poseSurHoule } from '../houle';
import { geoPave, matPave, texGlace, texNeige } from './paves';

// L'ICEBERG (blocs de 1 m, ≈ 34 m au-dessus de l'eau, 8 m sous l'eau visibles à travers la mer) et LE GLAÇON de Mondo.

const SX = 46, SZ = 36, SOUS = 8, SY = 46;
let grilleIceberg: Grid | null = null;
let sommets: Int16Array | null = null;
let facettes: Uint8Array | null = null;
// Trois pics taillés par des PLANS (facettes) : hauteur = minimum de plans inclinés, d'azimuts et de pentes irréguliers.
// Les arêtes entre facettes donnent des crêtes franches et obliques, au lieu de gradins concentriques.
type Facette = { dx: number; dz: number; pente: number };
const pic = (n: number, graine: number): Facette[] =>
  Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2 + (hash2(k, 1, graine) - 0.5) * 0.9;
    return { dx: Math.cos(a), dz: Math.sin(a), pente: 1.1 + hash2(k, 2, graine) * 2.1 };
  });
const PICS = [
  { cx: -4, cz: -2, h: 36, f: pic(7, 411) },
  { cx: 10, cz: 4, h: 23, f: pic(6, 412) },
  { cx: -13, cz: 7, h: 14, f: pic(5, 413) },
];
function iceberg(): Grid {
  if (grilleIceberg) return grilleIceberg;
  const g = new Grid(SX, SY, SZ);
  const top = new Int16Array(SX * SZ).fill(-1);
  const fac = new Uint8Array(SX * SZ);
  for (let z = 0; z < SZ; z++)
    for (let x = 0; x < SX; x++) {
      const u = (x - SX / 2) / (SX / 2), v = (z - SZ / 2) / (SZ / 2);
      const r = Math.hypot(u, v * 1.1);
      if (r > 1.02) continue;
      const px = x - SX / 2, pz = z - SZ / 2;
      let best = -99, id = 0;
      PICS.forEach((p, ip) => {
        let hp = 999, kp = 0;
        p.f.forEach((fa, k) => {
          const hh = p.h - fa.pente * Math.max(0, (px - p.cx) * fa.dx + (pz - p.cz) * fa.dz);
          if (hh < hp) { hp = hh; kp = k; }
        });
        if (hp > best) { best = hp; id = ip * 8 + kp; }
      });
      // crêtes dentelées (bruit à gros grain) et petites ruptures de pente
      const n = fbm(x / 5, z / 5, 404, 3);
      let h = SOUS + Math.round(best + (n - 0.5) * 4 + (hash2(x >> 1, z >> 1, 415) - 0.5) * 1.6);
      if (r > 0.85) h = Math.min(h, SOUS + 1 + Math.round((1.02 - r) * 12));
      h = Math.max(h, SOUS - 1);
      const fond = Math.round(SOUS * Math.min(1, r * 0.8));
      for (let y = fond; y <= Math.min(SY - 1, h); y++) g.set(x, y, z, B.snow);
      top[x + z * SX] = Math.min(SY - 1, h);
      fac[x + z * SX] = id;
    }
  grilleIceberg = g;
  sommets = top;
  facettes = fac;
  return g;
}
/** chaque facette a sa nuance (blanc pur → bleu glacier) ; neige sur les dessus, bleu profond sous l'eau */
const nuanceIceberg = (x: number, y: number, z: number): readonly [number, number, number] => {
  const t = sommets ? sommets[x + z * SX] : SY;
  const fa = facettes ? facettes[x + z * SX] : 0;
  const tf = hash2(fa, 3, 416);
  const prof = Math.max(0, Math.min(1, (SOUS + 5 - y) / 9));
  if (y >= t && prof < 0.5) return [1.03, 1.03, 1.05];
  const veine = hash2(Math.floor(y / 4), fa, 417) > 0.75 ? 0.25 : 0;
  const k = Math.min(1, 0.55 * tf + veine + 0.6 * prof + 0.08 * hash2(x, y * 7 + z, 406));
  return [1 - 0.36 * k, 1 - 0.16 * k, 1.03 + 0.03 * k];
};
const teinteIceberg = (x: number, y: number, z: number) => 0.95 + 0.08 * hash2(Math.floor(x / 2), y, Math.floor(z / 2) + 407);

export type PropsIceberg = {
  /** centre de la base, à la flottaison (y ignoré) ; défaut REPERES_MER.iceberg.at */
  at?: V3;
  /** rotation en degrés autour de Y */
  lacet?: number;
  /** échelle (1 = ≈ 34 m au-dessus de l'eau) */
  echelle?: number;
};
/** Hauteur de l'iceberg au-dessus de l'eau à l'échelle 1 (m). */
export const HAUTEUR_ICEBERG = SY - SOUS;
export const Iceberg: React.FC<PropsIceberg> = ({ at = [14, 0, -104], lacet = 20, echelle = 1 }) => {
  const g = iceberg();
  return (
    <group position={[at[0], 0, at[2]]} rotation={[0, (lacet * Math.PI) / 180, 0]} scale={echelle}>
      <VoxelWorld grid={g} position={[-SX / 2, -SOUS, -SZ / 2]} tint={teinteIceberg} nuance={nuanceIceberg} />
    </group>
  );
};

// ——————————————————————————— GLAÇON ———————————————————————————
/** Le dessus du glaçon est à `GLACON.dessus` m au-dessus de son point de flottaison (× taille). */
export const GLACON = { dessus: 0.28, longueur: 1.4, largeur: 1.1 };
/** Pose du glaçon (pour poser Mondo dessus) : pied de Mondo = `pied`, plus roulis et tangage (rad). */
export function poseGlacon(at: V3, f: number, force = 0.55, taille = 1): { pied: V3; roulis: number; tangage: number } {
  const p = poseSurHoule(at[0], at[2], f / 30, force, GLACON.longueur * taille, GLACON.largeur * taille);
  return { pied: [at[0], p.y + GLACON.dessus * taille, at[2]], roulis: p.roulis, tangage: p.tangage };
}
export type PropsGlacon = { at: V3; f: number; force?: number; taille?: number };
/** Petit glaçon flottant (≈ 1,4 × 1,1 m) qui suit la houle ; Mondo se pose sur `poseGlacon(...).pied`. */
export const Glacon: React.FC<PropsGlacon> = ({ at, f, force = 0.55, taille = 1 }) => {
  const p = poseGlacon(at, f, force, taille);
  const mg = matPave('glacon', { map: texGlace(), roughness: 0.35, envMapIntensity: 0.8 });
  const mn = matPave('glaconNeige', { map: texNeige(), roughness: 0.8 });
  return (
    <group position={[at[0], p.pied[1] - GLACON.dessus * taille, at[2]]} rotation={[p.roulis, 0, p.tangage]} scale={taille}>
      <mesh geometry={geoPave([1.4, 0.62, 1.1], 1)} material={mg} position={[0, -0.07, 0]} castShadow receiveShadow />
      <mesh geometry={geoPave([1.0, 0.04, 0.8], 1)} material={mn} position={[-0.08, 0.26, 0.04]} receiveShadow />
      <mesh geometry={geoPave([0.5, 0.36, 0.42], 1)} material={mg} position={[0.42, 0.12, -0.3]} castShadow />
      <mesh geometry={geoPave([0.36, 0.5, 0.3], 1)} material={mg} position={[-0.5, -0.2, 0.42]} castShadow />
    </group>
  );
};
