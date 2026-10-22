import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { Cube, geometrieCubes } from './plantes';
import { matiereCubesForet } from './mailleur';

// UNE grande fronde de fougère au premier plan, articulée en 12 segments (chaque segment tourne un peu par rapport au
// précédent : la fronde se courbe et ondule comme un fouet lent). Rachis brun-vert, pennes en peigne, découpées.

const N = 12;
const cacheSeg = new Map<string, THREE.BufferGeometry[]>();

function segments(longueur: number, graine: number): THREE.BufferGeometry[] {
  const cle = `${longueur}:${graine}`;
  let l = cacheSeg.get(cle);
  if (l) return l;
  const lg = longueur / N;
  l = [];
  for (let k = 0; k < N; k++) {
    const cubes: Cube[] = [];
    const t0 = k / N;
    cubes.push({ c: [0, 0, lg / 2], s: [0.035 * (1 - t0 * 0.6), 0.03, lg], col: '#5a6a2a', haut: '#6e7e34' });
    for (let j = 0; j < 3; j++) {
      const t = (k + (j + 0.5) / 3) / N;
      const Lf = longueur * 0.2 * Math.pow(Math.sin(Math.PI * (0.08 + 0.92 * t)), 0.8) + 0.03;
      const z = ((j + 0.5) / 3) * lg;
      const col = hash2(k, j, 1801) > 0.5 ? '#3e7a30' : '#468436';
      for (const cote of [-1, 1]) {
        // penne : 4 pavés qui s'amenuisent, légèrement retombante, pointe vers l'avant
        const nb = 4;
        for (let p = 0; p < nb; p++) {
          const u = (p + 0.5) / nb;
          const w = 0.07 * (1 - u * 0.6) * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.1)));
          cubes.push({ c: [cote * (0.02 + u * Lf), -u * u * Lf * 0.25, z + u * Lf * 0.25], s: [Lf / nb + 0.004, 0.012, w], col, haut: '#5a9a40' });
        }
      }
    }
    l.push(geometrieCubes(cubes, false));
  }
  cacheSeg.set(cle, l);
  return l;
}

export type PropsFronde = {
  /** point d'attache (pied de la fronde) */
  at: V3;
  /** lacet en degrés (0 = la fronde s'étend vers +Z) */
  yaw?: number;
  /** longueur (m), défaut 2,4 */
  longueur?: number;
  /** inclinaison de départ en degrés (positive = vers le haut), défaut 35 */
  inclinaison?: number;
  /** courbure (droop par segment, radians), défaut 0,1 */
  courbure?: number;
  /** amplitude de l'ondulation (0 = immobile), défaut 1 */
  amplitude?: number;
  /** roulis (degrés) : la fronde se présente de face (0) ou de chant */
  roulis?: number;
  graine?: number;
  /** image (défaut : image courante) */
  f?: number;
};

/** Une grande fronde au premier plan, qui oscille. */
export const Fronde: React.FC<PropsFronde> = ({ at, yaw = 0, longueur = 2.4, inclinaison = 35, courbure = 0.1, amplitude = 1, roulis = 0, graine = 0, f }) => {
  const fr = useCurrentFrame();
  const t = (f ?? fr) / 30;
  const segs = useMemo(() => segments(longueur, graine), [longueur, graine]);
  const mat = matiereCubesForet();
  const lg = longueur / N;
  let el: React.ReactNode = null;
  for (let k = N - 1; k >= 0; k--) {
    const bend = courbure + amplitude * 0.035 * Math.sin(t * 1.5 - k * 0.42 + graine);
    const sway = amplitude * 0.025 * Math.sin(t * 1.05 - k * 0.3 + graine * 2);
    el = (
      <group position={k === 0 ? [0, 0, 0] : [0, 0, lg]} rotation={[k === 0 ? 0 : bend, k === 0 ? 0 : sway, 0]}>
        <mesh geometry={segs[k]} material={mat} castShadow receiveShadow />
        {el}
      </group>
    );
  }
  return (
    <group position={at} rotation={new THREE.Euler((-inclinaison * Math.PI) / 180, (yaw * Math.PI) / 180, (roulis * Math.PI) / 180, 'YXZ')}>
      {el}
    </group>
  );
};
