import { GOLDEN_HOUR, Look } from '../kit/Stage';
import type { V3 } from '../kit/camera';

// Lumières des scènes « géo » (en attendant les looks partagés du kit : on ne modifie pas le kit).

const rad = (d: number) => (d * Math.PI) / 180;
/** Direction vers le soleil à partir d'un azimut (0 = vers +Z, 90 = vers +X) et d'une hauteur, en degrés. */
export const soleil = (azimut: number, hauteur: number): V3 => [
  Math.cos(rad(hauteur)) * Math.sin(rad(azimut)),
  Math.sin(rad(hauteur)),
  Math.cos(rad(hauteur)) * Math.cos(rad(azimut)),
];

/**
 * Espace : ciel noir bleuté, soleil blanc chaud qui vient de la gauche et un peu de face
 * (la Terre est éclairée aux trois quarts, le terminateur se voit sur le bord droit), pas de brume.
 */
export const LOOK_ESPACE: Look = {
  ...GOLDEN_HOUR,
  sunDir: soleil(-62, 22),
  sunColor: '#fff1dc',
  sunIntensity: 3.1,
  skyLight: '#9db8e8',
  groundLight: '#1a2238',
  hemiIntensity: 0.42,
  horizon: '#070b1c',
  zenith: '#02030a',
  fog: '#02030a',
  fogNear: 3500,
  fogFar: 4000,
  exposure: 1.0,
  bloom: 0.55,
  vignette: 0.5,
  saturation: 0.12,
  contrast: 0.1,
};

/**
 * Maquette posée sur une table : soleil de fin d'après-midi venant de l'ouest-sud-ouest
 * (les Rocheuses jettent leur ombre vers les prairies), ombres bleutées, légère brume au loin.
 */
export const LOOK_MAQUETTE: Look = {
  ...GOLDEN_HOUR,
  sunDir: soleil(-118, 30),
  sunColor: '#ffd9a8',
  sunIntensity: 2.6,
  skyLight: '#a9c6f0',
  groundLight: '#4a3a2a',
  hemiIntensity: 0.62,
  horizon: '#e9d2b4',
  zenith: '#6f8fc4',
  fog: '#d9c4a8',
  fogNear: 700,
  fogFar: 2200,
  exposure: 0.98,
  bloom: 0.4,
  vignette: 0.42,
  saturation: 0.12,
  contrast: 0.08,
};
