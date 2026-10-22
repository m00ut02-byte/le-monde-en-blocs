import React from 'react';
import * as THREE from 'three';
import { GOLDEN_HOUR, Look } from '../../../kit/Stage';
import { soleil } from '../../../kit/saisons';
import { pixelTexture } from '../../../kit/textures';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';

// Les trois lumières du bush. Convention : +X = est, +Z = sud ; soleil(azimut, hauteur) avec azimut 0 = sud,
// 90 = est, 180 = nord, −90 = ouest. La clairière court d'ouest en est : le soleil couchant (plein ouest) et le
// soleil levant (plein est) l'enfilent sans rencontrer d'arbre ; la lune est au nord, derrière les eucalyptus.

const BASE: Look = { ...GOLDEN_HOUR, feuillage: 0, neige: 0, glace: 0, etoiles: 0 };

/** CRÉPUSCULE doré (S01, S02) : soleil très bas à l'ouest (à gauche des caméras qui regardent le nord), ombres très longues vers l'est, brume dorée. */
export const CREPUSCULE: Look = {
  ...BASE,
  sunDir: soleil(-92, 10),
  sunColor: '#ffb672',
  sunIntensity: 3.6,
  skyLight: '#a9b8e6',
  groundLight: '#8a6240',
  hemiIntensity: 0.68,
  horizon: '#ffc98e',
  zenith: '#5b7fcb',
  fog: '#f2bd88',
  fogNear: 16,
  fogFar: 380,
  brumeCiel: 0.1,
  exposure: 0.92,
  bloom: 0.5,
  vignette: 0.46,
  saturation: 0.12,
  contrast: 0.1,
};

/** NUIT de lune claire (S03, S04) : lune au nord-nord-ouest, lumière bleutée franche, ciel étoilé, lointains fondus dans un bleu clair (jamais de masse noire). */
export const NUIT: Look = {
  ...BASE,
  sunDir: soleil(215, 34),
  sunColor: '#c6d6ff',
  sunIntensity: 2.5,
  skyLight: '#7f9de4',
  groundLight: '#52649a',
  hemiIntensity: 1.25,
  horizon: '#4668aa',
  zenith: '#0d1a48',
  fog: '#3b5c9c',
  fogNear: 14,
  fogFar: 300,
  exposure: 1.5,
  bloom: 0.7,
  vignette: 0.5,
  saturation: 0.05,
  contrast: 0.08,
  etoiles: 0.95,
};

/** AUBE rosée (S11) : soleil qui se lève plein est, au bout de la clairière, brume légère rose, ombres longues vers l'ouest. */
export const AUBE: Look = {
  ...BASE,
  sunDir: soleil(96, 8),
  sunColor: '#ffc4a2',
  sunIntensity: 3.0,
  skyLight: '#b6c2f0',
  groundLight: '#94707a',
  hemiIntensity: 0.66,
  horizon: '#ffd2c2',
  zenith: '#7da2e2',
  fog: '#f4d4cc',
  fogNear: 7,
  fogFar: 170,
  brumeCiel: 0.14,
  exposure: 0.98,
  bloom: 0.55,
  vignette: 0.42,
  saturation: 0.12,
  contrast: 0.08,
};

export const LOOKS_BUSH = { crepuscule: CREPUSCULE, nuit: NUIT, aube: AUBE };
export type LumiereBush = keyof typeof LOOKS_BUSH;

/** direction de la lune VISIBLE (plus basse que la lumière qu'elle donne : elle reste dans le cadre, entre les troncs) */
export const DIR_LUNE: V3 = soleil(187, 15);

let texLune: THREE.CanvasTexture | null = null;
let texHalo: THREE.CanvasTexture | null = null;
const MERS: [number, number][] = [[2, 2], [3, 2], [2, 3], [5, 4], [5, 5], [6, 5], [3, 6], [1, 5]];

/** La lune en blocs : un carré clair à cratères, avec son halo. `force` 0 → 1 (pour un fondu avec le crépuscule). */
export const Lune: React.FC<{ force?: number }> = ({ force = 1 }) => {
  texLune ??= pixelTexture(8, 8, (x, y) => (MERS.some(([a, b]) => a === x && b === y) ? '#c9cfdf' : hash2(x, y, 1201) > 0.8 ? '#e6e9f2' : '#f7f6ee'));
  if (!texHalo) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const gr = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(190,210,255,0.55)');
    gr.addColorStop(0.35, 'rgba(150,180,255,0.2)');
    gr.addColorStop(1, 'rgba(120,150,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);
    texHalo = new THREE.CanvasTexture(c);
  }
  if (force <= 0.001) return null;
  const D = 2300;
  const yaw = Math.atan2(-DIR_LUNE[0], -DIR_LUNE[2]), pitch = Math.asin(DIR_LUNE[1]);
  return (
    <group position={[DIR_LUNE[0] * D, DIR_LUNE[1] * D, DIR_LUNE[2] * D]} rotation={new THREE.Euler(pitch, yaw, 0, 'YXZ')}>
      <mesh renderOrder={-0.5}>
        <planeGeometry args={[900, 900]} />
        <meshBasicMaterial map={texHalo} transparent opacity={force} depthWrite={false} fog={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 2]}>
        <planeGeometry args={[170, 170]} />
        <meshBasicMaterial map={texLune} color={new THREE.Color(1.55, 1.5, 1.38)} transparent opacity={force} fog={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
};
