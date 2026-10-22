import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { fbm, hash2 } from '../../../kit/noise';
import { Cube, fusionnerCubes, matTerre, memo, tire } from './commun';

// Feuille morte de caatinga en blocs, ÉCHELLE MACRO (1 u = 1 cm) : 4 cm de long (taille 1), nervure centrale en relief,
// nervures latérales sombres, bords qui roulent, petits trous. Deux moitiés articulées sur la nervure (pli), le tout
// accroché au bout du pétiole : l'origine du groupe est le POINT DE PRISE (là où le termite la tient), la feuille
// s'étend vers +X.

const L = 4, W = 2.1, S = 0.14;
const PAL: [string, number][] = [['#b8874c', 4], ['#b2814a', 3], ['#bf8e52', 3], ['#ad7c45', 1]];

const demiLargeur = (u: number) => (u <= 0 || u >= 1 ? 0 : (W / 2) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.75) * (1 - 0.25 * u));

function moitie(sg: 1 | -1, graine: number, clair = 1): THREE.BufferGeometry {
  const c: Cube[] = [];
  for (let x = 0; x < L; x += S)
    for (let zz = S / 2; zz < W / 2; zz += S) {
      const u = (x + S / 2) / L, w = demiLargeur(u);
      if (zz > w) continue;
      const cx = 0.6 + x + S / 2;
      const e = zz / Math.max(0.01, w); // 0 au centre, 1 au bord
      // trous mangés (rares), jamais sur la nervure
      if (e > 0.25 && hash2(Math.round(cx / S), Math.round(zz / S) * sg, graine + 3) > 0.975) continue;
      // nervure latérale : bandes obliques
      const nerv = Math.abs(((cx * 0.9 - zz * 1.1) % 0.8 + 0.8) % 0.8 - 0.4) < 0.05 && e < 0.85;
      const tache = fbm(cx * 0.8, zz * sg * 0.8, graine + 5, 2);
      let col = tire(PAL, hash2(Math.round(cx / S), Math.round(zz / S) * sg, graine));
      if (tache > 0.64) col = '#946538';
      if (nerv) col = '#9a6a3c';
      if (e > 0.82) col = tire([['#6d4526', 2], ['#7a4f2c', 1]], hash2(Math.round(cx / S), sg, graine + 7));
      // le bord roule vers le haut, ondulation le long de la feuille
      const y = 0.1 * Math.pow(e, 3) + 0.05 * Math.sin(u * Math.PI * 2.2 + sg);
      const cc = new THREE.Color(col);
      if (clair !== 1) cc.lerp(new THREE.Color(e > 0.82 ? '#8a5a30' : '#e2bd82'), clair - 1);
      c.push({ p: [cx, y, sg * zz], s: [S * 1.02, 0.06, S * 1.02], c: cc, pied: 1 });
    }
  return fusionnerCubes(c);
}
const MOITIES = memo(() => [moitie(1, 210), moitie(-1, 230)] as const);
const MOITIES_CLAIRES = memo(() => [moitie(1, 210, 1.7), moitie(-1, 230, 1.7)] as const);
const NERVURE = memo(() => {
  const c: Cube[] = [];
  // pétiole (0 → 0,6) puis nervure centrale en relief qui s'affine
  for (let x = 0; x < 0.6 + L - 0.2; x += 0.12) {
    const k = x < 0.6 ? 1 : 1 - (x - 0.6) / L;
    c.push({ p: [x + 0.06, 0.03, 0], s: [0.13, 0.08 + 0.04 * k, 0.09 + 0.07 * k], c: x < 0.6 ? '#6b4628' : '#d3ad75', pied: 1 });
  }
  return fusionnerCubes(c);
});

export type PropsFeuilleMorte = {
  position?: V3;
  /** lacet (radians) : la feuille s'étend vers +X tourné de ce lacet */
  lacet?: number;
  /** inclinaison (radians) autour de son axe long, pour la poser sur une pente */
  roulis?: number;
  /** 1 = 4 cm */
  taille?: number;
  /** 0…1 : les deux moitiés se replient sur la nervure */
  pli?: number;
  /** image : la feuille frémit au vent */
  f?: number;
  /** 0…1 : elle est tirée par le pétiole (elle racle le sol et bat un peu) */
  traine?: number;
  /** feuille plus claire (celle qu'on tire : elle se détache du sol) */
  clair?: boolean;
};

/** point de prise (bout du pétiole) en coordonnées de la feuille : c'est l'origine */
export const PRISE_FEUILLE: V3 = [0, 0, 0];
/** longueur totale (pétiole compris) à la taille 1 */
export const LONGUEUR_FEUILLE = 0.6 + L;

export const FeuilleMorte: React.FC<PropsFeuilleMorte> = ({ position = [0, 0, 0], lacet = 0, roulis = 0, taille = 1, pli = 0.15, f = 0, traine = 0, clair = false }) => {
  const [a, b] = clair ? MOITIES_CLAIRES() : MOITIES();
  const fremi = 0.05 * Math.sin(f * 0.21 + position[0]) + traine * 0.12 * Math.sin(f * 0.9);
  const ang = 0.06 + pli * 0.7 + fremi;
  const tangage = traine * (0.08 + 0.05 * Math.sin(f * 0.7));
  return (
    <group position={position} rotation={[roulis, lacet, 0, 'YXZ']} scale={taille}>
      <group rotation={[0, 0, tangage]}>
        <mesh geometry={NERVURE()} material={matTerre()} castShadow receiveShadow />
        <mesh geometry={a} material={matTerre()} rotation={[-ang, 0, 0]} position={[0, 0.03, 0.02]} castShadow receiveShadow />
        <mesh geometry={b} material={matTerre()} rotation={[ang, 0, 0]} position={[0, 0.03, -0.02]} castShadow receiveShadow />
      </group>
    </group>
  );
};
