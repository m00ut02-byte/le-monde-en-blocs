import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import type { Look } from '../../../kit/Stage';
import { LOOK_TABLE } from '../../../parachute/decors/TableStudio';
import { memo, texHalo } from '../../../parachute/decors/interieurs/outils';

// Ce que les plans du chapitre C4 partagent : petits outils, la lumière du studio, le fond en dégradé, les éclats 2D.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
/** secondes → images */
export const im = (s: number) => Math.round(s * 30);

export const JAUNE = '#ffd23f';
export const ENCRE = '#1b1630';

/**
 * Studio du chapitre : celui de la table (vidéo 3), fond prune sombre (le rose du tube et le bleu de Mondo s'en
 * détachent), un peu plus de lumière d'ambiance : le brun de la pâte sort sombre en studio.
 */
export const LOOK_C4: Look = {
  ...LOOK_TABLE,
  horizon: '#241a3a',
  zenith: '#0c0916',
  fog: '#140f24',
  fogNear: 60,
  fogFar: 220,
  hemiIntensity: 0.86,
  skyLight: '#cfd3fb',
  groundLight: '#5a4560',
  exposure: 1.04,
  bloom: 0.3,
  vignette: 0.46,
};

const matsFond = memo(() => ({
  nuit: new THREE.MeshBasicMaterial({ color: '#0f0b1c', fog: false, toneMapped: false }),
  halo: new THREE.MeshBasicMaterial({ map: texHalo('rgba(62,50,86,1)', 'rgba(36,28,56,0.8)', 'rgba(15,11,28,0)'), transparent: true, depthWrite: false, fog: false, toneMapped: false }),
}));
const planFond = memo(() => new THREE.PlaneGeometry(1, 1));

/** Fond de studio en dégradé sombre : un grand panneau prune et son halo, dressés derrière le sujet (ils cachent ce qu'il y a derrière). */
export const FondStudio: React.FC<{ z: number; centre: [number, number]; taille?: [number, number]; halo?: number }> = ({ z, centre, taille = [60, 40], halo = 13 }) => {
  const m = matsFond();
  return (
    <>
      <mesh geometry={planFond()} material={m.nuit} position={[centre[0], centre[1], z]} scale={[taille[0], taille[1], 1]} />
      <mesh geometry={planFond()} material={m.halo} position={[centre[0], centre[1], z + 0.02]} scale={[halo * 1.25, halo, 1]} />
    </>
  );
};

/** Petits traits qui giclent d'un point de l'écran (un « toc » muet) : `n` traits autour de la direction `angle` (degrés, 0 = droite, sens horaire à l'écran). */
export const Eclats2D: React.FC<{ f: number; a: number; x: number; y: number; angle?: number; ouverture?: number; n?: number; couleur?: string; longueur?: number; duree?: number }> = ({ f, a, x, y, angle = 0, ouverture = 110, n = 4, couleur = '#ffffff', longueur = 46, duree = 9 }) => {
  const t = (f - a) / duree;
  if (t < 0 || t >= 1) return null;
  const avance = 1 - (1 - t) * (1 - t);
  return (
    <AbsoluteFill>
      <svg width="100%" height="100%" viewBox="0 0 1080 1920">
        {Array.from({ length: n }, (_, i) => {
          const d = ((angle + (n === 1 ? 0 : (i / (n - 1) - 0.5) * ouverture)) * Math.PI) / 180;
          const r0 = 16 + avance * longueur * 0.9, r1 = r0 + longueur * (1 - t) * 0.8 + 6;
          const p = (r: number) => `${x + Math.cos(d) * r},${y + Math.sin(d) * r}`;
          return (
            <g key={i} opacity={1 - t * t}>
              <polyline points={`${p(r0)} ${p(r1)}`} stroke={ENCRE} strokeWidth={17} strokeLinecap="square" fill="none" />
              <polyline points={`${p(r0)} ${p(r1)}`} stroke={couleur} strokeWidth={9} strokeLinecap="square" fill="none" />
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
